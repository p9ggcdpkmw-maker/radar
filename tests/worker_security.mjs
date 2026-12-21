// radar-notify güvenlik testi (ağ yok, sahte KV): node tests/worker_security.mjs
import fs from 'fs';
import os from 'os';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-w-'));
fs.copyFileSync(path.join(root, 'workers', 'radar-notify.js'), path.join(tmp, 'w.mjs'));
const W = (await import(pathToFileURL(path.join(tmp, 'w.mjs')).href)).default;
globalThis.fetch = async () => ({ok: true, status: 200, json: async () => ({}), text: async () => ''});
const mkKV = () => { const m = new Map(); return {m, get: async k => m.get(k) ?? null, put: async (k, v) => { m.set(k, v) }, delete: async k => m.delete(k), list: async ({prefix}) => ({keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({name}))})}; };
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log((cond ? 'OK   ' : 'HATA ') + name + (extra ? '  ' + extra : '')); };
const call = async (env, path, method = 'POST', body, headers = {}) => { const r = await W.fetch(new Request('https://n.example' + path, {method, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)), headers}), env); let j = null; try { j = await r.clone().json() } catch (e) {} return [r.status, j, r]; };
const KV = mkKV(); const env = {RADAR_KV: KV, TG_TOKEN: 't'};
// --- /fav: ham chat kimliğiyle başkasının favorileri yazılamaz
KV.m.set('chatof:KURBAN1', '555'); KV.m.set('favs:555', '[{"t":"team","id":"1"}]');
let [st] = await call(env, '/fav', 'POST', {chat: '555', favs: [{t: 'x', id: 'KÖTÜ'}]});
ok('/fav ham chat ile yazma reddedilir', st === 400 && KV.m.get('favs:555') === '[{"t":"team","id":"1"}]', 'HTTP ' + st);
[st] = await call(env, '/fav', 'POST', {code: 'YOKYOK', favs: []});
ok('/fav eşleşmemiş kod 404', st === 404, 'HTTP ' + st);
[st] = await call(env, '/fav', 'POST', {code: 'KURBAN1', favs: [{t: 'team', id: '7', label: 'x'.repeat(500), junk: {a: 1}}, 'metin', null]});
const saved = JSON.parse(KV.m.get('favs:555'));
ok('/fav geçerli kod çalışır, alanlar temizlenir', st === 200 && saved.length === 1 && saved[0].label.length === 120 && !('junk' in saved[0]), JSON.stringify(saved).slice(0, 90));
[st] = await call(env, '/fav', 'POST', {code: "../x'; DROP", favs: []});
ok('/fav biçimsiz kod reddedilir', st === 400);
// --- /pair
[st] = await call(env, '/pair', 'POST', {code: 'AB', favs: []});
ok('/pair kısa kod reddedilir', st === 400);
[st] = await call(env, '/pair', 'POST', {code: 'İ4KX9Z', favs: Array.from({length: 400}, (_, i) => ({t: 'k', id: String(i)}))});
ok('/pair Türkçe İ içeren kod kabul, liste 300ile sınırlı', st === 200 && JSON.parse(KV.m.get('pend:İ4KX9Z')).favs.length === 300);
[st] = await call(env, '/pair', 'POST', 'x'.repeat(30000));
ok('/pair aşırı büyük gövde reddedilir', st === 400);
for (let i = 0; i < 10; i++) await call(env, '/pair', 'POST', {code: 'KOD' + String(i).padStart(3, '0'), favs: []}, {'cf-connecting-ip': '7.7.7.7'});
[st] = await call(env, '/pair', 'POST', {code: 'KODFAZLA', favs: []}, {'cf-connecting-ip': '7.7.7.7'});
ok('/pair aynı IP saatte 10 kayıttan sonra 429 (KV yazılmaz)', st === 429 && !KV.m.has('pend:KODFAZLA'), 'HTTP ' + st);
// --- /wd: GitHub API dakikada en çok bir kez
let gh = 0; const f0 = globalThis.fetch; globalThis.fetch = async u => { if (String(u).includes('api.github.com')) gh++; return f0(u); };
const env4 = {...env, GH_TOKEN: 'x'}; for (let i = 0; i < 5; i++) await call(env4, '/wd', 'GET');
ok('/wd önbellekli: 5 istek → 1 GitHub çağrısı', gh === 1, 'çağrı ' + gh); globalThis.fetch = f0;
// --- /sil: eşleşme kodu dahil her şey silinir; sonrasında senkron veriyi geri yazamaz
const envS = {...env, TG_WEBHOOK_SECRET: 's'};
for (const [k, v] of [['chat:42', '1'], ['favs:42', '[]'], ['alarm:42', '[]'], ['set:42', '{}'], ['ezs:42', 'x'], ['queue:42', '[]'], ['qsince:42', '1'], ['chatof:SILKOD', '42'], ['chatof:BASKA1', '555']]) KV.m.set(k, v);
await call(envS, '/tg', 'POST', {message: {chat: {id: 42}, text: '/sil'}}, {'x-telegram-bot-api-secret-token': 's'});
const kalan = [...KV.m.keys()].filter(k => /:42$/.test(k) || k === 'chatof:SILKOD');
ok('/sil sohbetin tüm kayıtlarını ve eşleşme kodunu siler, başkasınınkine dokunmaz', !kalan.length && KV.m.get('chatof:BASKA1') === '555', kalan.join(','));
[st] = await call(env, '/fav', 'POST', {code: 'SILKOD', favs: [{t: 'team', id: '1'}]});
ok('/sil sonrası senkron reddedilir, veri geri gelmez', st === 404 && !KV.m.has('favs:42'), 'HTTP ' + st);
// --- /scan
[st] = await call(env, '/scan', 'GET');
ok('/scan anahtarsız (SCAN_KEY tanımsız) kapalı', st === 404, 'HTTP ' + st);
const env2 = {...env, SCAN_KEY: 'gizli'};
[st] = await call(env2, '/scan', 'GET', undefined, {'x-scan-key': 'yanlis'});
ok('/scan yanlış anahtar 404', st === 404);
// --- /tg
const upd = {message: {chat: {id: 999}, text: '/yardim'}};
[st] = await call(env, '/tg', 'POST', upd);
ok('/tg secret tanımsızken KAPALI (503, komut işlenmez)', st === 503, 'HTTP ' + st);
const env3 = {...env, TG_WEBHOOK_SECRET: 's3cret'};
[st] = await call(env3, '/tg', 'POST', upd);
ok('/tg secret tanımlıyken başlıksız istek 403', st === 403, 'HTTP ' + st);
[st] = await call(env3, '/tg', 'POST', upd, {'x-telegram-bot-api-secret-token': 'yanlis'});
ok('/tg yanlış secret 403', st === 403);
[st] = await call(env3, '/tg', 'POST', upd, {'x-telegram-bot-api-secret-token': 's3cret'});
ok('/tg doğru secret 200', st === 200, 'HTTP ' + st);
// --- /presence
[st] = await call(env, '/presence', 'POST', {id: 'abc12345'});
ok('/presence geçerli kimlik', st === 200);
for (let i = 0; i < 30; i++) await call(env, '/presence', 'POST', {id: 'kimlik' + String(i).padStart(3, '0')}, {'cf-connecting-ip': '9.9.9.9'});
[st] = await call(env, '/presence', 'POST', {id: 'fazlalik31'}, {'cf-connecting-ip': '9.9.9.9'});
ok('/presence aynı IP 30 kimlikten sonra 429', st === 429, 'HTTP ' + st);
[st] = await call(env, '/presence', 'POST', {id: 'kimlik000'}, {'cf-connecting-ip': '9.9.9.9'});
ok('/presence mevcut kimlik yenilenebilir', st === 200, 'HTTP ' + st);
[st] = await call(env, '/presence', 'POST', {id: 'baskaip01'}, {'cf-connecting-ip': '8.8.8.8'});
ok('/presence başka IP etkilenmez', st === 200, 'HTTP ' + st);
[st] = await call(env, '/presence', 'POST', {id: '<script>'});
ok('/presence biçimsiz kimlik reddedilir', st === 400);
console.log(`\n${pass} geçti, ${fail} kaldı`);
process.exit(fail ? 1 : 0);
