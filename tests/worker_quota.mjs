// radar-notify KV kota dayanıklılığı (ağ yok, sahte KV/fetch): node tests/worker_quota.mjs
// Kurallar: KV.list kotası dolsa bile tarama/presence çökmez; presence 15 dk'da bir list yapar; yeni kullanıcı sayısı sınırlı; chat başına dakikada 20 mesaj.
import fs from 'fs';
import os from 'os';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-q-'));
fs.copyFileSync(path.join(root, 'workers', 'radar-notify.js'), path.join(tmp, 'w.mjs'));
const W = (await import(pathToFileURL(path.join(tmp, 'w.mjs')).href)).default;
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log((cond ? 'OK   ' : 'HATA ') + name + (extra ? '  ' + extra : '')); };
const sent = [];
globalThis.fetch = async (u, o) => {
  u = String(u);
  if (u.includes('api.telegram.org')) { sent.push(JSON.parse(o.body)); return new Response('{"ok":true}', {status: 200}); }
  return new Response(JSON.stringify({items: [{link: 'https://x/1', title: 'a'}], leagues: [], updated: new Date().toISOString()}), {status: 200});
};
const realNow = Date.now; let t = Date.UTC(2026, 11, 4, 9, 0, 0); Date.now = () => t;  // sabit öğle (TR 12:00): gece yarısı sınırına takılmasın
const mkKV = () => { const m = new Map(), md = new Map(); const kv = {m, md, lists: 0, failList: false, writes: 0,
  get: async k => m.get(k) ?? null, put: async (k, v, o) => { kv.writes++; m.set(k, v); md.set(k, o && o.metadata) }, delete: async k => m.delete(k),
  getWithMetadata: async k => ({value: m.get(k) ?? null, metadata: md.get(k) ?? null}),
  list: async ({prefix}) => { kv.lists++; if (kv.failList) throw new Error('KV list limit exceeded'); return {keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({name, metadata: md.get(name)})), list_complete: true}; }}; return kv; };
const run = async (env) => { let p; await W.scheduled(null, env, {waitUntil: x => { p = x }}); await p; };
const tg = (env, chat, text) => W.fetch(new Request('https://n.example/tg', {method: 'POST', headers: {'x-telegram-bot-api-secret-token': 's'}, body: JSON.stringify({message: {chat: {id: chat}, text}})}), env);

// 1) presence: 15 dk içinde çok sayıda okuma = 1 KV.list; hata olunca çökmez
let KV = mkKV(); let env = {RADAR_KV: KV, TG_TOKEN: 't'};
const U = 'u:' + new Date(t + 3 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '') + ':';
KV.m.set(U + 'a', '1'); KV.md.set(U + 'a', {t}); KV.m.set(U + 'b', '1'); KV.md.set(U + 'b', {t});
for (let i = 0; i < 50; i++) { await W.fetch(new Request('https://n.example/presence'), env); t += 10000; }
ok('50 okuma / ~8 dk → en çok 1 KV.list', KV.lists <= 1, 'list=' + KV.lists);
t += 20 * 60000; KV.failList = true;
const r = await W.fetch(new Request('https://n.example/presence'), env);
const j = await r.json();
ok('KV.list kota hatası: /presence 200 ve son bilinen sayı', r.status === 200 && j.n === 2, 'HTTP ' + r.status + ' n=' + j.n);
const before = KV.lists;
for (let i = 0; i < 20; i++) await W.fetch(new Request('https://n.example/presence'), env);
ok('hatadan sonra 15 dk boyunca tekrar denenmez (kota zorlanmaz)', KV.lists === before, 'list=' + (KV.lists - before));

// 2) tarama: chat listesi alınamıyorsa tur atlanır, olaylar "görüldü" işaretlenmez; önbellek varsa devam eder
KV = mkKV(); env = {RADAR_KV: KV, TG_TOKEN: 't'};
KV.m.set('chat:42', '1'); KV.m.set('seen:news', '[]'); KV.m.set('seen:sc', '{}');
KV.failList = true;
let threw = false; try { await run(env); } catch (e) { threw = true; }
const seenAfter = KV.m.get('seen:news');
ok('list hatası + önbellek yok: tarama çökmez ve seen:news değişmez', !threw && seenAfter === '[]', 'seen=' + seenAfter + ' threw=' + threw);
KV.failList = false; await run(env);
ok('list düzelince tarama normal çalışır (seen:news güncellenir)', KV.m.get('seen:news') !== '[]');
KV.failList = true; sent.length = 0; threw = false;
try { await run(env); } catch (e) { threw = true; }
ok('list sonradan bozulursa önbellekteki chat listesiyle devam eder', !threw);

// 3) yeni kullanıcı üst sınırı + chat başına hız sınırı
KV = mkKV(); env = {RADAR_KV: KV, TG_TOKEN: 't', TG_WEBHOOK_SECRET: 's', MAX_CHATS: '3'};
for (const c of ['1', '2', '3']) KV.m.set('chat:' + c, '1');
t += 11 * 60000;  // chat önbelleği tazelensin
sent.length = 0;
await tg(env, 999, '/alarm gram 6000');
ok('kapasite doluyken yeni kullanıcı reddedilir (alarm/chat yazılmaz)', sent.some(x => /kapasite dolu/.test(x.text)) && !KV.m.has('alarm:999') && !KV.m.has('chat:999'), sent.map(x => x.text).join('|').slice(0, 60));
sent.length = 0; const w0 = KV.writes;
await tg(env, 999, '/sessiz');
ok('reddedilen kullanıcı başka yazma komutuyla da KV yazamaz', KV.writes === w0 && sent.some(x => /kapasite dolu/.test(x.text)));
sent.length = 0;
await tg(env, 2, '/favoriler');
ok('kayıtlı kullanıcı etkilenmez', sent.length === 1 && !/kapasite/.test(sent[0].text));
sent.length = 0;
await tg(env, 999, '/yardim');
ok('salt okunur komut (/yardim) kapasite dolu olsa da çalışır', !sent.some(x => /kapasite dolu/.test(x.text)));
sent.length = 0;
KV.m.set('chat:5', '1');
for (let i = 0; i < 30; i++) await tg(env, 5, '/favoriler');
ok('aynı chat dakikada 20 mesajdan fazlası yok sayılır', sent.length === 20, 'cevap=' + sent.length);
t += 61000; sent.length = 0;
await tg(env, 5, '/favoriler');
ok('1 dk sonra tekrar işlenir', sent.length === 1);
Date.now = realNow;
console.log(`\n${pass} geçti, ${fail} kaldı`);
process.exit(fail ? 1 : 0);
