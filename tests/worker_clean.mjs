// radar-scores /clean koruma testi (ağ yok, sahte fetch): node tests/worker_clean.mjs
// Kural: yalnız site kaynağından (Origin), IP başına dakikada 6, isolate başına günde 400 AI çağrısı; önbellek isabeti sayılmaz.
import fs from 'fs';
import os from 'os';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-c-'));
fs.copyFileSync(path.join(root, 'workers', 'radar-scores.js'), path.join(tmp, 'w.mjs'));
const W = (await import(pathToFileURL(path.join(tmp, 'w.mjs')).href)).default;
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log((cond ? 'OK   ' : 'HATA ') + name + (extra ? '  ' + extra : '')); };
let aiCalls = 0;
globalThis.fetch = async (u) => {
  u = String(u);
  if (u.includes('groq.com') || u.includes('googleapis') || u.includes('cloudflare')) { aiCalls++; return new Response(JSON.stringify({choices: [{message: {content: 'temiz metin'}}]}), {status: 200}); }
  return new Response('{}', {status: 200});
};
const env = {GROQ_API_KEY: 'x'};
const SITE = 'https://p9ggcdpkmw-maker.github.io';
const txt = (i) => 'Bu uzun bir haber metnidir ve sadeleştirilecektir, numara ' + i + ' ' + 'a'.repeat(100);
const post = async (body, origin, ip = '1.1.1.1') => {
  const h = {'content-type': 'application/json', 'cf-connecting-ip': ip};
  if (origin) h.origin = origin;
  const r = await W.fetch(new Request('https://s.example/clean', {method: 'POST', headers: h, body: JSON.stringify({text: body})}), env);
  return r.status;
};
ok('Origin yok (curl vb.) → 403', await post(txt(1), null) === 403);
ok('yabancı Origin → 403', await post(txt(2), 'https://kotu.example') === 403);
ok('Origin benzeri (alt alan adı taklidi) → 403', await post(txt(3), 'https://p9ggcdpkmw-maker.github.io.kotu.example') === 403);
const before = aiCalls;
const s1 = await post(txt(4), SITE);
ok('site Origin\'i ile çalışır (200)', s1 === 200 && aiCalls > before, 'HTTP ' + s1);
const mid = aiCalls;
ok('aynı metin önbellekten gelir, AI çağrısı yok', await post(txt(4), SITE) === 200 && aiCalls === mid);
const codes = [];
for (let i = 10; i < 20; i++) codes.push(await post(txt(i), SITE, '2.2.2.2'));
ok('aynı IP dakikada 6 AI isteğinden sonra 429', codes.slice(0, 6).every(c => c === 200) && codes.slice(6).every(c => c === 429), codes.join(','));
ok('başka IP etkilenmez', await post(txt(30), SITE, '3.3.3.3') === 200);
let total = 0, hitDaily = false;
for (let i = 100; i < 520; i++) { const c = await post(txt(i), SITE, '10.0.' + (i >> 4) + '.' + (i % 16)); if (c === 429) { hitDaily = true; break; } total++; }
ok('isolate günlük tavanı (400) aşılınca 429', hitDaily && total < 420, 'geçen istek=' + total);
console.log(`\n${pass} geçti, ${fail} kaldı`);
process.exit(fail ? 1 : 0);
