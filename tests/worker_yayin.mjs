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
console.log('OK   yayın zamanlayıcısı');
process.exit(0);
