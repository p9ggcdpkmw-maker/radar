// radar-hls-proxy izin listesi testi (ağ yok, sahte fetch): node tests/worker_hls.mjs
import fs from 'fs';
import os from 'os';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-h-'));
fs.copyFileSync(path.join(root, 'workers', 'radar-hls-proxy.js'), path.join(tmp, 'w.mjs'));
const M = await import(pathToFileURL(path.join(tmp, 'w.mjs')).href);
const W = M.default;
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log((cond ? 'OK   ' : 'HATA ') + name + (extra ? '  ' + extra : '')); };

// Sahte ağ: yönlendirme tablosu + içerik
const REDIR = {
  'https://playerservices.streamtheworld.com/api/livestream-redirect/SUPER_FM.mp3': 'https://25643.live.streamtheworld.com:443/SUPER_FM.mp3',
  'https://www.ntv.com.tr/kotu': 'https://example.com/x',
  'https://www.ntv.com.tr/r0': '/r1', 'https://www.ntv.com.tr/r1': '/r2', 'https://www.ntv.com.tr/r2': '/r3', 'https://www.ntv.com.tr/r3': '/r4',
};
const calls = [];
globalThis.fetch = async (u, opt = {}) => {
  calls.push(u);
  if (opt.redirect !== 'manual') throw new Error('redirect manual değil');
  if (REDIR[u]) return new Response(null, {status: 302, headers: {location: REDIR[u]}});
  if (u.includes('keyed.m3u8')) {
    const kb = '#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="key.bin",IV=0x1\n#EXT-X-MAP:URI="https://moondigitalmaster.radyotvonline.net/k/init.mp4"\n#EXT-X-KEY:METHOD=NONE\n#EXT-X-MEDIA:TYPE=AUDIO,URI="data:text/plain;base64,QQ=="\n#EXTINF:10,\nseg1.aac\n';
    return new Response(kb, {status: 200, headers: {'content-type': 'application/vnd.apple.mpegurl'}});
  }
  if (u.includes('.m3u8')) {
    const body = u.includes('dev') ? '#EXTM3U\n' + 'x'.repeat(2 * 1024 * 1024 + 10) : '#EXTM3U\n#EXTINF:10,\nseg1.aac\nhttps://moondigitalmaster.radyotvonline.net/a/seg2.aac\n';
    return new Response(body, {status: 200, headers: {'content-type': 'application/vnd.apple.mpegurl'}});
  }
  return new Response('<html>haber</html>', {status: 200, headers: {'content-type': 'text/html'}});
};
const P = 'https://radar-hls-proxy.example/?url=';
const call = (u, method = 'GET') => W.fetch(new Request(P + encodeURIComponent(u), {method}));

// 1) Kilit: tüm radyo istasyonları ve haber kaynakları izinli
const jsDir = path.join(root, 'js');
const app = [path.join(root, 'app.js'), ...(fs.existsSync(jsDir) ? fs.readdirSync(jsDir).map(f => path.join(jsDir, f)) : [])]
  .map(f => fs.readFileSync(f, 'utf8')).join('\n');
const bi = app.search(/var BASE=\[/);
const base = app.slice(bi, app.indexOf('];', bi));
const stations = [...base.matchAll(/'(https?:\/\/[^']+)'/g)].map(m => m[1]);
const cfg = fs.readFileSync(path.join(root, 'radar', 'config.py'), 'utf8');
const feeds = [...cfg.slice(cfg.indexOf('CATEGORIES')).matchAll(/"(https?:\/\/[^"]+)"/g)].map(m => m[1]);
let links = [];
try { links = JSON.parse(fs.readFileSync(path.join(root, 'news.json'), 'utf8')).items.map(i => i.link); } catch (e) {}
const VIDEO = /^https?:\/\/(www\.)?(youtu\.be|youtube\.com)\//; // video bağlantısı okuma moduna açılmaz
const bad = [...stations, ...feeds, ...links].filter(u => !VIDEO.test(u) && !M.allowed(u));
ok(`izin listesi: ${stations.length} istasyon + ${feeds.length} feed + ${links.length} haber linki`, stations.length >= 5 && feeds.length >= 10 && bad.length === 0, bad.slice(0, 5).join(' '));
ok('alt alan adı ve www farkı', M.allowed('https://25643.live.streamtheworld.com/x') && M.allowed('https://ntv.com.tr/a') && M.allowed('https://www.ntv.com.tr/a'));
ok('benzer ama farklı alan adı reddedilir', !M.allowed('https://kotuntv.com.tr/a') && !M.allowed('https://ntv.com.tr.example.com/a') && !M.allowed('https://github.io/x'));

// 2) Uç davranışları
let r = await call('https://www.ntv.com.tr/gundem/haber');
ok('izinli haber 200', r.status === 200 && r.headers.get('access-control-allow-origin') === '*', 'HTTP ' + r.status);
r = await call('https://example.com/');
ok('izinsiz host 403', r.status === 403, 'HTTP ' + r.status);
for (const u of ['file:///etc/passwd', 'ftp://ntv.com.tr/x', 'javascript:alert(1)', 'nonsense']) {
  calls.length = 0; r = await call(u);
  ok('şema reddi ' + u.split(':')[0], r.status === 403 && calls.length === 0, 'HTTP ' + r.status);
}
r = await call('https://playerservices.streamtheworld.com/api/livestream-redirect/SUPER_FM.mp3');
ok('izinli yönlendirme izlenir (radyo)', r.status === 200 && calls.at(-1).includes('25643.live.streamtheworld.com'), 'HTTP ' + r.status);
calls.length = 0; r = await call('https://www.ntv.com.tr/kotu');
ok('izinsiz hedefe yönlendirme 403', r.status === 403 && !calls.some(c => c.includes('example.com')), 'HTTP ' + r.status);
r = await call('https://www.ntv.com.tr/r0');
ok('3ten fazla yönlendirme 502', r.status === 502, 'HTTP ' + r.status);
r = await call('https://moondigitalmaster.radyotvonline.net/kafaradyo/playlist.m3u8');
const txt = await r.text();
ok('m3u8 segmentleri proxy üzerinden yazılır', r.status === 200 && txt.includes(P + encodeURIComponent('https://moondigitalmaster.radyotvonline.net/kafaradyo/seg1.aac')) && txt.includes(encodeURIComponent('https://moondigitalmaster.radyotvonline.net/a/seg2.aac')));
r = await call('https://moondigitalmaster.radyotvonline.net/k/keyed.m3u8');
const kt = await r.text();
ok('EXT-X-KEY URI proxy üzerinden yazılır (göreli → mutlak)', kt.includes('URI="' + P + encodeURIComponent('https://moondigitalmaster.radyotvonline.net/k/key.bin') + '",IV=0x1'), kt.split('\n')[1]);
ok('EXT-X-MAP URI proxy üzerinden yazılır (mutlak)', kt.includes('URI="' + P + encodeURIComponent('https://moondigitalmaster.radyotvonline.net/k/init.mp4') + '"'));
ok('URI içermeyen EXT-X satırı ve data: URI olduğu gibi kalır', kt.includes('#EXT-X-KEY:METHOD=NONE') && kt.includes('URI="data:text/plain;base64,QQ=="'));
r = await call('https://moondigitalmaster.radyotvonline.net/dev/playlist.m3u8');
ok('2 MB üstü m3u8 413', r.status === 413, 'HTTP ' + r.status);
r = await call('https://www.ntv.com.tr/x', 'POST');
ok('POST 405', r.status === 405, 'HTTP ' + r.status);
r = await call('https://www.ntv.com.tr/x', 'OPTIONS');
ok('OPTIONS CORS', r.status === 200 && r.headers.get('access-control-allow-methods') === 'GET,HEAD,OPTIONS');

console.log(`${pass} geçti, ${fail} başarısız`);
process.exit(fail ? 1 : 0);
