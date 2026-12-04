// radar-scores girdi doğrulama + istek bütçesi testi (ağ yok, sahte fetch): node tests/worker_scores.mjs
// Kurallar: /scores?date= yalnız gerçek takvim günü (400 gün geri ~ 60 gün ileri), ESPN'e sorgu enjekte edilemez;
// /match lg/id biçimi doğrulanır; yeni gün yapısı IP başına dakikada 12, isolate başına 60 ile sınırlı.
import fs from 'fs';
import os from 'os';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-s-'));
fs.copyFileSync(path.join(root, 'workers', 'radar-scores.js'), path.join(tmp, 'w.mjs'));
const W = (await import(pathToFileURL(path.join(tmp, 'w.mjs')).href)).default;
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log((cond ? 'OK   ' : 'HATA ') + name + (extra ? '  ' + extra : '')); };
const urls = [];
globalThis.fetch = async (u) => { urls.push(String(u)); return new Response('{"events":[]}', {status: 200}); };
const call = async (p, ip = '1.1.1.1') => { urls.length = 0; const r = await W.fetch(new Request('https://s.example' + p, {headers: {'cf-connecting-ip': ip}}), {}); return [r.status, urls.length, urls.slice()]; };
const d8 = (off = 0) => { const d = new Date(Date.now() + off * 864e5); return d.getUTCFullYear() + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0'); };

// --- tarih doğrulama
let [st, n] = await call('/scores?sport=football&date=' + encodeURIComponent(d8() + '&limit=9999&x='));
ok('date\'e sorgu enjeksiyonu → 400, ESPN\'e hiç istek yok', st === 400 && n === 0, `HTTP ${st} istek=${n}`);
[st, n] = await call('/scores?sport=football&date=ABCDEFGH');
ok('saçma tarih → 400', st === 400 && n === 0);
[st, n] = await call('/scores?sport=football&date=20261399');
ok('geçersiz takvim günü (ay 13) → 400', st === 400 && n === 0);
[st, n] = await call('/scores?sport=football&date=20990101');
ok('çok ilerideki tarih → 400', st === 400 && n === 0);
[st, n] = await call('/scores?sport=football&date=20150101');
ok('çok eski tarih → 400', st === 400 && n === 0);
[st, n] = await call('/scores?sport=football&date=' + d8());
ok('bugün çalışır (ESPN\'e çağrı gider)', st === 200 && n > 0, `HTTP ${st} istek=${n}`);
[st, n] = await call('/scores?sport=basketball&date=' + d8(-30), '2.2.2.2');
ok('30 gün önceki tarih (takvim seçimi) çalışır', st === 200 && n > 0);
[st, n] = await call('/scores?sport=football&date=' + d8().replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'), '2.2.2.2');
ok('YYYY-MM-DD biçimi (tire) hâlâ kabul edilir', st === 200);

// --- /match
for (const lg of ['../../../evil/path?x=', 'a/b', 'x..y', 'ab%2fcd', 'eng.1&x=1']) {
  [st, n] = await call('/match?sport=football&id=12345&lg=' + encodeURIComponent(lg), '3.3.3.3');
  ok('/match kötü lg reddedilir: ' + lg.slice(0, 18), st === 400 && n === 0, `HTTP ${st}`);
}
[st, n] = await call('/match?sport=football&lg=eng.1&id=' + encodeURIComponent('1/../x'), '3.3.3.3');
ok('/match kötü id reddedilir', st === 400 && n === 0);
let u;
[st, n, u] = await call('/match?sport=football&lg=eng.1&id=12345', '3.3.3.3');
ok('/match geçerli lg+id: doğru ESPN adresi', n >= 1 && u[0] === 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/summary?event=12345', u[0]);
[st, n, u] = await call('/match?sport=football&lg=uefa.champions&id=9', '3.3.3.3');
ok('/match kupa kodu (CAT dışı, nokta içeren) çalışır', n >= 1 && u[0].includes('/uefa.champions/summary?event=9'));

// --- istek bütçesi
const ip = '7.7.7.7'; const codes = [];
for (let i = 1; i <= 14; i++) { const [c] = await call('/scores?sport=football&date=' + d8(-i - 40), ip); codes.push(c); }
ok('aynı IP dakikada 12 yeni gün; 13. ve sonrası 429', codes.slice(0, 12).every(c => c === 200) && codes.slice(12).every(c => c === 429), codes.join(','));
const [cc, cn] = await call('/scores?sport=football&date=' + d8(-41), ip);
ok('önbellekteki gün bütçeyi harcamaz (200, ESPN\'e yeni istek yok)', cc === 200 && cn === 0, `HTTP ${cc} istek=${cn}`);
[st] = await call('/scores?sport=football&date=' + d8(-200), '8.8.8.8');
ok('başka IP etkilenmez', st === 200);
// isolate genel tavanı: farklı IP'lerden 60 yapı
let g429 = 0, g200 = 0;
for (let i = 0; i < 70; i++) { const [c] = await call('/scores?sport=basketball&date=' + d8(-100 - i), '10.0.0.' + i); c === 429 ? g429++ : g200++; }
ok('isolate başına dakikada 60 yapı tavanı (sonrası 429)', g429 > 0 && g200 < 70, `200=${g200} 429=${g429}`);
[st] = await call('/live');
ok('/live bütçe dolsa da yanıt verir (200)', st === 200, 'HTTP ' + st);
console.log(`\n${pass} geçti, ${fail} kaldı`);
process.exit(fail ? 1 : 0);
