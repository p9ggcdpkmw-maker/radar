// radar-notify /presence KV yazma azaltma testi (sahte KV, ağ yok): node tests/worker_presence.mjs
import fs from 'fs';
import os from 'os';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-p-'));
fs.copyFileSync(path.join(root, 'workers', 'radar-notify.js'), path.join(tmp, 'w.mjs'));
const W = (await import(pathToFileURL(path.join(tmp, 'w.mjs')).href)).default;
globalThis.fetch = async () => ({ok: true, status: 200, json: async () => ({}), text: async () => ''});
const puts = [], m = new Map();
const KV = {get: async k => m.get(k) ?? null, put: async (k, v, o) => { puts.push([k, o]); m.set(k, v); }, delete: async k => m.delete(k),
  list: async ({prefix}) => ({keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({name}))})};
const env = {RADAR_KV: KV, TG_TOKEN: 't'};
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log((cond ? 'OK   ' : 'HATA ') + name + (extra ? '  ' + extra : '')); };
const beat = id => W.fetch(new Request('https://n.example/presence', {method: 'POST', body: JSON.stringify({id})}), env);
const realNow = Date.now; let t = realNow(); Date.now = () => t;
for (let i = 0; i < 5; i++) { await beat('abc12345'); t += 60000; }
ok('aynı kimlik 5 beat / 5 dk → 1 KV yazma', puts.length === 1, 'yazma: ' + puts.length);
ok('TTL 1320 sn', puts[0][1].expirationTtl === 1320);
t += 4 * 60000;
await beat('abc12345');
ok('8 dk sonra yeniden yazılır', puts.length === 2, 'yazma: ' + puts.length);
await beat('xyz98765');
ok('farklı kimlik ayrıca yazılır', puts.length === 3);
t += 16 * 60000;
const r = await W.fetch(new Request('https://n.example/presence'), env);
ok('okuma (presN) 15 dk sonra yenilenir: 2 kişi', (await r.json()).n === 2);
Date.now = realNow;
console.log(`${pass} geçti, ${fail} başarısız`);
process.exit(fail ? 1 : 0);
