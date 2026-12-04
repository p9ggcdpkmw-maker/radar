// radar-notify fiyat alarmı testi (ağ yok, sahte KV/fetch): node tests/worker_alarm.mjs
// Kural: Telegram mesajı kabul edilmeden alarm "fired" işaretlenmez (gönderilemezse sonraki taramada tekrar denenir).
import fs from 'fs';
import os from 'os';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-a-'));
fs.copyFileSync(path.join(root, 'workers', 'radar-notify.js'), path.join(tmp, 'w.mjs'));
const W = (await import(pathToFileURL(path.join(tmp, 'w.mjs')).href)).default;
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log((cond ? 'OK   ' : 'HATA ') + name + (extra ? '  ' + extra : '')); };
const mkKV = () => { const m = new Map(); return {m, get: async k => m.get(k) ?? null, put: async (k, v) => { m.set(k, v) }, delete: async k => m.delete(k), list: async ({prefix}) => ({keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({name}))})}; };
let tgStatus = 200, tgCalls = 0;
globalThis.fetch = async (u) => {
  u = String(u);
  if (u.includes('api.telegram.org')) { tgCalls++; return new Response(JSON.stringify({ok: tgStatus === 200}), {status: tgStatus}); }
  if (u.includes('radar-market')) return new Response(JSON.stringify({quotes: [{k: 'Gram Altın', v: 7000}, {k: 'USD/TRY', v: 40}]}), {status: 200});
  return new Response(JSON.stringify({items: [], leagues: []}), {status: 200});
};
const run = async (env) => { let p; await W.scheduled(null, env, {waitUntil: x => { p = x }}); await p; };
const KV = mkKV();
const env = {RADAR_KV: KV, TG_TOKEN: 't'};
const alarm = () => JSON.parse(KV.m.get('alarm:42'));
KV.m.set('chat:42', '1');
KV.m.set('alarm:42', JSON.stringify([{k: 'Gram Altın', n: 'Gram altın', op: '>', v: 6000, u: '₺'}]));

tgStatus = 429; tgCalls = 0;
await run(env);
ok('Telegram 429 verirse alarm "fired" İŞARETLENMEZ (kaybolmaz)', tgCalls >= 1 && !alarm()[0].fired, 'tgCalls=' + tgCalls);
tgStatus = 200; tgCalls = 0;
await run(env);
ok('sonraki taramada tekrar denenir ve gönderilince işaretlenir', tgCalls === 1 && !!alarm()[0].fired && alarm()[0].at === 7000, 'tgCalls=' + tgCalls);
tgCalls = 0;
await run(env);
ok('işaretlenen alarm bir daha gönderilmez', tgCalls === 0, 'tgCalls=' + tgCalls);
console.log(`\n${pass} geçti, ${fail} kaldı`);
process.exit(fail ? 1 : 0);
