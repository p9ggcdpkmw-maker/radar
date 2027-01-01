// radar-notify yayın zamanlayıcısı testi (ağ yok): node tests/worker_yayin.mjs
import fs from 'fs';
import os from 'os';
import path from 'path';
import assert from 'assert';
import {fileURLToPath, pathToFileURL} from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-y-'));
fs.copyFileSync(path.join(root, 'workers', 'radar-notify.js'), path.join(tmp, 'w.mjs'));
const W = (await import(pathToFileURL(path.join(tmp, 'w.mjs')).href)).default;
const m = new Map();
const KV = {get: async k => m.get(k) ?? null, put: async (k, v) => { m.set(k, v) }, delete: async k => m.delete(k), list: async () => ({keys: [], list_complete: true})};
let status = 204, n = 0, body = null;
globalThis.fetch = async (u, o) => {
  if (String(u).includes('/kisavetuhaf/') && o?.method === 'POST') { n++; body = JSON.parse(o.body); return new Response(status === 204 ? null : '{}', {status}); }
  return new Response(JSON.stringify({items: [], leagues: []}), {status: 200});
};
const now = Date.now;
const tur = async utc => { n = 0; Date.now = () => Date.parse(utc); let p; await W.scheduled(null, {RADAR_KV: KV, GH_TOKEN: 'x'}, {waitUntil: x => { p = x }}); await p; Date.now = now; return n; };
assert.equal(await tur('2026-12-28T08:44:00Z'), 0);
assert.equal(await tur('2026-12-28T08:45:00Z'), 1);            // 11:45 TR (12:00 dizi bölümü)
assert.equal(await tur('2026-12-28T14:44:00Z'), 0);
assert.equal(await tur('2026-12-28T14:45:00Z'), 1);            // 17:45 TR
assert.deepEqual(body, {ref: 'main', inputs: {mode: 'zamanli'}});
assert.equal(await tur('2026-12-28T14:50:00Z'), 0);            // aynı saat ikinci kez başlatılmaz
assert.equal(await tur('2026-12-28T18:20:00Z'), 0);
status = 403; assert.equal(await tur('2026-12-28T18:25:00Z'), 1);  // 21:25 TR, GitHub reddetti
status = 204; assert.equal(await tur('2026-12-28T18:30:00Z'), 1);  // yeniden denenir
assert.equal(await tur('2026-12-28T18:35:00Z'), 0);
assert.equal(await tur('2026-12-28T18:55:00Z'), 0);
assert.equal(await tur('2026-12-29T14:45:00Z'), 1);            // ertesi gün
assert.equal(await tur('2026-12-29T20:59:00Z'), 0);
assert.equal(await tur('2026-12-29T21:00:00Z'), 1);            // 00:00 TR (İngilizce 00:15)
assert.equal(await tur('2026-12-29T21:10:00Z'), 0);
// Denetim: yayından 20 dk sonra başarısız/eksik çalışma yeniden başlatılır ve sahibine yazılır
let runs = [], tg = [];
const eski = globalThis.fetch;
globalThis.fetch = async (u, o) => {
  if (String(u).includes('api.telegram.org')) { tg.push(JSON.parse(o.body)); return new Response('{}', {status: 200}); }
  if (String(u).includes('daily.yml/runs')) return runs === null ? new Response('{}', {status: 401}) : new Response(JSON.stringify({workflow_runs: runs}), {status: 200});
  return eski(u, o);
};
const R = (conclusion, ad = 'zamanli', st = 'completed') => ({display_title: 'Kısa ve Tuhaf: ' + ad, status: st, conclusion});
const den = async utc => { n = 0; tg = []; Date.now = () => Date.parse(utc); let p; await W.scheduled(null, {RADAR_KV: KV, GH_TOKEN: 'x', TG_TOKEN: 't', OWNER_CHAT: '5'}, {waitUntil: x => { p = x }}); await p; Date.now = now; return [n, tg.length]; };
runs = [R('success')];
assert.deepEqual(await den('2027-01-01T18:55:00Z'), [0, 0]);   // 21:55: denetim saati değil
assert.deepEqual(await den('2027-01-01T19:00:00Z'), [0, 0]);   // 22:00: çıktı, sessiz
runs = [R('failure')];
assert.deepEqual(await den('2027-01-01T19:05:00Z'), [0, 0]);   // bir kez denetlenir
assert.deepEqual(await den('2027-01-02T19:00:00Z'), [1, 1]);   // hata: yeniden başlat + yaz
assert.equal(tg[0].chat_id, '5'); assert.match(tg[0].text, /21:40.*Yeniden başlattım/);
assert.deepEqual(await den('2027-01-02T19:05:00Z'), [0, 0]);
runs = [R('success')]; assert.deepEqual(await den('2027-01-02T19:25:00Z'), [0, 1]); assert.match(tg[0].text, /yeniden denemede tamamlandı/);
assert.deepEqual(await den('2027-01-02T19:30:00Z'), [0, 0]);
runs = [R('success', 'ig-rapor')];                              // rapor çalışması yayın sayılmaz
assert.deepEqual(await den('2027-01-03T21:35:00Z'), [1, 1]); assert.match(tg[0].text, /00:15/);
runs = [R('failure')]; assert.deepEqual(await den('2027-01-03T22:00:00Z'), [0, 1]); assert.match(tg[0].text, /hâlâ tamamlanmadı/);
assert.deepEqual(await den('2027-01-03T22:05:00Z'), [0, 0]);
runs = [R(null, 'zamanli', 'in_progress')]; assert.deepEqual(await den('2027-01-04T15:20:00Z'), [0, 0]);   // sürüyor: bekle
runs = null; assert.deepEqual(await den('2027-01-04T15:25:00Z'), [1, 1]);   // GitHub okunamıyor: sessiz kalma
console.log('OK   yayın zamanlayıcısı');
process.exit(0);
