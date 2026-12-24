// radar-notify Web Push (ağ yok): node tests/worker_push.mjs — şifreleme gerçekten çözülür, VAPID imzası doğrulanır, kurallar ve sınırlar.
import fs from 'fs';
import os from 'os';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-p-'));
fs.copyFileSync(path.join(root, 'workers', 'radar-notify.js'), path.join(tmp, 'w.mjs'));
const W = (await import(pathToFileURL(path.join(tmp, 'w.mjs')).href)).default;
let fail = 0;
const ok = (name, cond, extra = '') => { if (!cond) fail++; console.log((cond ? 'OK   ' : 'HATA ') + name + (extra ? '  ' + extra : '')); };
const S = crypto.subtle, te = new TextEncoder(), un = s => new Uint8Array(Buffer.from(s, 'base64url')), b64 = b => Buffer.from(b).toString('base64url');
let t = Date.UTC(2026, 11, 24, 9, 0, 0); Date.now = () => t;   // TR 12:00
const m = new Map(), md = new Map(); let lists = 0;
const KV = {get: async k => m.get(k) ?? null, put: async (k, v, o) => { m.set(k, v); md.set(k, o && o.metadata); }, delete: async k => { m.delete(k); md.delete(k); },
  getWithMetadata: async k => ({value: m.get(k) ?? null, metadata: md.get(k) ?? null}),
  list: async ({prefix}) => { if (prefix === 'psub:') lists++; return {keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({name, metadata: md.get(name)})), list_complete: true}; }};
const env = {RADAR_KV: KV, TG_TOKEN: 't'};
let items = [], quakes = [], code = 201; const out = [];
globalThis.fetch = async (u, o) => {
  u = String(u);
  if (/push\.apple\.com|fcm\.googleapis/.test(u)) { out.push({u, h: o.headers, body: o.body}); return new Response('', {status: u.includes('olu') ? 410 : code}); }
  if (u.includes('afad')) return Response.json(quakes);
  return Response.json({items, leagues: [], updated: new Date(t).toISOString()});
};
const cron = async () => { let p; await W.scheduled(null, env, {waitUntil: x => { p = x; }}); await p; };
let ip = 0;
const post = async (body, addr) => { const r = await W.fetch(new Request('https://n.example/push/sub', {method: 'POST', headers: {'cf-connecting-ip': addr || 'ip' + ip++}, body: JSON.stringify(body)}), env); return {s: r.status, j: await r.json()}; };
const dev = async name => { const k = await S.generateKey({name: 'ECDH', namedCurve: 'P-256'}, true, ['deriveBits']), a = crypto.getRandomValues(new Uint8Array(16)), p = new Uint8Array(await S.exportKey('raw', k.publicKey));
  return {k, a, p, sub: {endpoint: 'https://web.push.apple.com/' + name, keys: {p256dh: b64(p), auth: b64(a)}}}; };
const hk = async (salt, ikm, info, n) => new Uint8Array(await S.deriveBits({name: 'HKDF', hash: 'SHA-256', salt, info}, await S.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
const open = async (d, b) => { const salt = b.slice(0, 16), as = b.slice(21, 86), ct = b.slice(86);
  const ss = await S.deriveBits({name: 'ECDH', public: await S.importKey('raw', as, {name: 'ECDH', namedCurve: 'P-256'}, false, [])}, d.k.privateKey, 256);
  const ikm = await hk(d.a, ss, Buffer.concat([te.encode('WebPush: info\0'), d.p, as]), 32);
  const key = await S.importKey('raw', await hk(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt']);
  const pt = new Uint8Array(await S.decrypt({name: 'AES-GCM', iv: await hk(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12)}, key, ct));
  return pt[pt.length - 1] === 2 ? JSON.parse(new TextDecoder().decode(pt.slice(0, -1))) : null; };
const keyReq = () => W.fetch(new Request('https://n.example/push/key'), env);

ok('anahtar üretilmeden /push/key 503', (await keyReq()).status === 503);
await cron();
const pub = (await (await keyReq()).json()).key, kj = await (await keyReq()).text();
ok('ilk turda VAPID anahtarı üretilir, yalnız açık yarısı çıkar', un(pub).length === 65 && !/"d"|jwk/.test(kj));

const A = await dev('a'), B = await dev('olu');
let r = await post({sub: A.sub, n: 1, q: 1, test: 1});
ok('abonelik + deneme bildirimi', r.s === 200 && r.j.ok && out.length === 1, JSON.stringify(r.j));
const msg = await open(A, out[0].body);
ok('şifreli içerik abonenin anahtarıyla açılır', msg && /RADAR bildirimleri açık/.test(msg.t));
const [, jwt, k] = out[0].h.authorization.match(/^vapid t=([^,]+), k=(.+)$/), [h, p, s] = jwt.split('.'), cl = JSON.parse(Buffer.from(p, 'base64url'));
ok('VAPID imzası ve alanları geçerli', k === pub && cl.aud === 'https://web.push.apple.com' && cl.exp - t / 1000 <= 86400 && /^https:/.test(cl.sub) &&
  await S.verify({name: 'ECDSA', hash: 'SHA-256'}, await S.importKey('raw', un(pub), {name: 'ECDSA', namedCurve: 'P-256'}, false, ['verify']), un(s), te.encode(h + '.' + p)));

for (const e of ['https://evil.example/x', 'http://web.push.apple.com/x', 'https://web.push.apple.com.evil.example/x', 'https://127.0.0.1/x', 'https://web.push.apple.com:8443/x'])
  ok('izinsiz adres reddedilir: ' + e, (await post({sub: {...A.sub, endpoint: e}, n: 1})).s === 400);
ok('bozuk anahtar reddedilir', (await post({sub: {...A.sub, keys: {p256dh: 'x', auth: 'y'}}, n: 1})).s === 400);

const N = (id, o = {}) => ({nid: id, link: 'https://x/' + id, title: 'Başlık ' + id, summary: 'Özet.', score: 9, catId: 'gundem', source: 'NTV', ai: {model: 'm'}, pubDate: new Date(t - 36e5).toISOString(), ...o});
out.length = 0; lists = 0;
items = [N('dusuk', {score: 8}), N('oyun', {catId: 'oyun'}), N('ham', {ai: {model: 'extractive'}}), N('eski', {pubDate: new Date(t - 9 * 36e5).toISOString()})];
await cron();
ok('ölçüte uymayan haber gitmez, abone listesi okunmaz', out.length === 0 && lists === 0);
await post({sub: B.sub, n: 1}); lists = 0;
items = [N('h1'), N('h2'), N('h3'), N('h4'), N('h5')];
await cron();
ok('önemli haber aboneye gider, doğru bağlantıyla', out.length === 2 && (await open(A, out.find(x => x.u.endsWith('/a')).body)).u === './?v=feed&news=h1');
ok('ölü abonelik (410) silinir', [...m.keys()].filter(x => x.startsWith('psub:')).length === 1);
await cron();
ok('3 saat dolmadan ikinci haber gitmez', out.length === 2);
for (let i = 0; i < 3; i++) { t += 3 * 36e5 + 1000; items.forEach(x => { x.pubDate = new Date(t - 36e5).toISOString(); }); await cron(); }
ok('günde en çok 3 haber, aynısı tekrar gitmez', out.length === 4, 'gönderim=' + (out.length - 1));
t = Date.UTC(2026, 11, 25, 1, 0, 0); items.forEach(x => { x.pubDate = new Date(t - 36e5).toISOString(); });
await cron();
ok('gece haber gitmez', out.length === 4);

const Q = (id, mag) => ({eventID: id, magnitude: mag, location: 'Sındırgı (Balıkesir)', province: 'Balıkesir', depth: 8, date: new Date(t - 6e4).toISOString().slice(0, 19)});
out.length = 0; quakes = [Q(1, 4.3)]; t += 61e3; await cron();
ok('gece 4.3 deprem uyandırmaz', out.length === 0);
quakes = [Q(2, 5.2)]; t += 61e3; await cron();
ok('gece 5+ deprem gider (acil)', out.length === 1 && out[0].h.urgency === 'high' && /Deprem 5\.2/.test((await open(A, out[0].body)).t));
t = Date.UTC(2026, 11, 25, 7, 0, 0); items = []; quakes = [Q(3, 4.4)]; await cron();
t += 5 * 6e4; quakes = [Q(4, 4.1)]; await cron();
ok('gündüz 4+ gider, bir saat içinde daha küçük artçı gitmez', out.length === 2);
t += 5 * 6e4; quakes = [Q(5, 4.9)]; await cron();
ok('daha büyüğü gelirse gider', out.length === 3);
await post({sub: A.sub, n: 1, q: 0}); t += 2 * 36e5; quakes = [Q(6, 4.6)]; await cron();
ok('deprem kapatılınca gitmez', out.length === 3);
r = await post({sub: A.sub, n: 0, q: 0});
ok('ikisi de kapanınca abonelik silinir', r.j.off && ![...m.keys()].some(x => x.startsWith('psub:')));

env.MAX_PUSH = '2';
await post({sub: (await dev('1')).sub, n: 1}); await post({sub: (await dev('2')).sub, n: 1});
ok('kontenjan dolunca yeni abone alınmaz', (await post({sub: (await dev('3')).sub, n: 1})).s === 409);
let son; for (let i = 0; i < 12; i++) son = await post({sub: A.sub, n: 0, q: 0}, 'ayni');
ok('aynı adresten çok deneme 429', son.s === 429);
fs.rmSync(tmp, {recursive: true, force: true});
console.log(fail ? fail + ' HATA' : 'worker_push: hepsi geçti');
process.exit(fail ? 1 : 0);
