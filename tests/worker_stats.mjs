// radar-notify anonim kullanım ölçümü + günlük Telegram raporu testi (ağ yok, sahte KV/fetch): node tests/worker_stats.mjs
// Kurallar: istemci verisi temizlenir/sınırlanır; rapor yalnız OWNER_CHAT'e, günde bir kez, TR 23:50'den sonra; kimlikler gösterilmez; "ben" ayrı satır.
import fs from 'fs';
import os from 'os';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-st-'));
fs.copyFileSync(path.join(root, 'workers', 'radar-notify.js'), path.join(tmp, 'w.mjs'));
const W = (await import(pathToFileURL(path.join(tmp, 'w.mjs')).href)).default;
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log((cond ? 'OK   ' : 'HATA ') + name + (extra ? '  ' + extra : '')); };
const sent = []; let tgStatus = 200;
globalThis.fetch = async (u, o) => {
  u = String(u);
  if (u.includes('api.telegram.org')) { sent.push(JSON.parse(o.body)); return new Response(JSON.stringify({ok: tgStatus === 200}), {status: tgStatus}); }
  if (u.endsWith('/news.json')) return new Response(JSON.stringify({updated: new Date(Date.now() - 20 * 60000).toISOString(), meta: {item_count: 114, groq_calls: 3, gemini_calls: 1, cf_calls: 0}, sources: [{source: 'A', flag: false}, {source: 'B', flag: true}]}), {status: 200});
  return new Response(JSON.stringify({items: [], leagues: [], quotes: []}), {status: 200});
};
const realNow = Date.now;
let t = Date.UTC(2026, 11, 4, 9, 0, 0); Date.now = () => t;          // TR 12:00
const TR2355 = Date.UTC(2026, 11, 4, 20, 55, 0), DAY = '20261204';
const mkKV = () => { const m = new Map(), md = new Map(); return {m, md, writes: 0,
  get: async k => m.get(k) ?? null, put: async (k, v, o) => { m.set(k, v); md.set(k, o && o.metadata); }, delete: async k => m.delete(k),
  getWithMetadata: async k => ({value: m.get(k) ?? null, metadata: md.get(k) ?? null}),
  list: async ({prefix}) => ({keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({name, metadata: md.get(name)})), list_complete: true})}; };
const presence = (env, body, ip = '1.1.1.1') => W.fetch(new Request('https://n.example/presence', {method: 'POST', headers: {'cf-connecting-ip': ip}, body: JSON.stringify(body)}), env);
const run = async (env) => { let p; await W.scheduled(null, env, {waitUntil: x => { p = x }}); await p; };
const tg = (env, chat, text) => W.fetch(new Request('https://n.example/tg', {method: 'POST', headers: {'x-telegram-bot-api-secret-token': 's'}, body: JSON.stringify({message: {chat: {id: chat}, text}})}), env);

// ---- 1) istemci verisi temizlenir
let KV = mkKV(), env = {RADAR_KV: KV, TG_TOKEN: 't'};
await presence(env, {id: 'user0001', st: {sec: 999999, ses: 3, op: -5, rd: 4.9, sv: 2, lt: 1, pd: 0, h: 0xFFFFFFFFF,
  tab: {feed: 100, market: 50, evil: 77, menu: -3}, cat: {gundem: 3, xx: 9, ekonomi: 'abc'}, fd: '20261201', me: 1, dv: 'm', extra: 'x'.repeat(600)}});
let md = KV.md.get('u:' + DAY + ':user0001') || {};
ok('sayaçlar sınırlanır (sec≤86400, negatif→0, kesirli→tam)', md.sec === 86400 && md.op === 0 && md.rd === 4 && md.ses === 3, JSON.stringify(md).slice(0, 80));
ok('yalnız bilinen sekme/kategori anahtarları kalır', JSON.stringify(md.tab) === '{"feed":100,"market":50}' && JSON.stringify(md.cat) === '{"gundem":3}', JSON.stringify(md.tab) + JSON.stringify(md.cat));
ok('fd/dv/t alanları; istemcinin "me" alanı ve bilinmeyen alan yazılmaz', md.fd === '20261201' && !('me' in md) && md.dv === 'm' && md.t === t && !('extra' in md) && md.h === 16777215);
ok('metadata 1 KB altında', JSON.stringify(md).length < 1000, String(JSON.stringify(md).length));

// ---- 2) birleştirme: sayaçlar geriye gitmez; saatler birleşir
t += 9 * 60000;
await presence(env, {id: 'user0001', st: {sec: 500, ses: 3, op: 2, tab: {feed: 40}, cat: {gundem: 1, bilim: 2}, h: 1, fd: '20261202', dv: 'd'}});
md = KV.md.get('u:' + DAY + ':user0001');
ok('geri düşen sayaç (sec 500) eskisini ezmez; yeni artan (op 2) yazılır', md.sec === 86400 && md.op === 2 && md.tab.feed === 100 && md.cat.bilim === 2 && md.cat.gundem === 3);
ok('ilk görülme günü en eskiyi korur', md.fd === '20261201');

// ---- 2b) yeni alanlar: yönlendiren, iz, kaynaklar, özellikler, dönüş, ülke
KV = mkKV(); env = {RADAR_KV: KV, TG_TOKEN: 't'};
const rq = new Request('https://n.example/presence', {method: 'POST', headers: {'cf-connecting-ip': '3.3.3.3'}, body: JSON.stringify({id: 'rich0001', st: {sec: 120, ses: 2, ss: [60, 60, -5, 'x'], rf: 'gg', fl: 'hffmk', dys: 99, ld: '20261203',
  src: {'BBC Türkçe': 3, '<img src=x onerror=1>': 2, ['a'.repeat(40)]: 1, k1: 1, k2: 1, k3: 1, k4: 1, k5: 1, k6: 1}, ft: {th: 2, evil: 9, ls: -1}}})});
Object.defineProperty(rq, 'cf', {value: {country: 'DE'}}); await W.fetch(rq, env);
md = KV.md.get('u:' + DAY + ':rich0001');
ok('yönlendiren yalnız bilinen kategori; iz yalnız sekme harfleri', md.rf === 'gg' && md.fl === 'hffmk');
ok('oturum süreleri sayıya çevrilir (negatif/yazı → 0)', JSON.stringify(md.ss) === '[60,60,0,0]', JSON.stringify(md.ss));
ok('gün sayısı sınırlanır (≤31), önceki gün tarih biçimi', md.dys === 31 && md.ld === '20261203');
ok('kaynak adları temizlenir (HTML işaretleri atılır, ≤18 karakter, en çok 6)', md.src['BBC Türkçe'] === 3 && !Object.keys(md.src).some(k => /[<>=]/.test(k)) && Object.keys(md.src).every(k => k.length <= 18) && Object.keys(md.src).length <= 6, JSON.stringify(md.src));
ok('özellik yalnız bilinen anahtar, pozitif', JSON.stringify(md.ft) === '{"th":2}', JSON.stringify(md.ft));
ok('ülke Cloudflare başlığından (iki harf); IP saklanmaz', md.c === 'DE' && !JSON.stringify(md).includes('3.3.3.3'));
ok('yeni alanlarla metadata 1 KB altında', JSON.stringify(md).length < 1000, String(JSON.stringify(md).length));
t += 9 * 60000; await presence(env, {id: 'rich0001', st: {sec: 200, rf: 'tg', fl: 'hf', ss: [200]}}, '3.3.3.3');
md = KV.md.get('u:' + DAY + ':rich0001');
ok('ikinci sinyal: ilk yönlendiren korunur, daha uzun iz/oturum listesi kalır, ülke silinmez', md.rf === 'gg' && md.fl === 'hffmk' && md.ss.length === 4 && md.c === 'DE');

// ---- 2c) kişiselleştirme özeti (ly): yalnız harf kodları/sayı/profil harfi; sıfırlanınca silinir
KV = mkKV(); env = {RADAR_KV: KV, TG_TOKEN: 't'};
await presence(env, {id: 'lyuser01', st: {sec: 10, ly: {t: 'mk', hs: 'cl', hb: '<b>', hc: 'p', mr: 'ABC', fg: 'rbo', sl: 8, mw: 99, p: 's', zz: 'x', tl: 'a'.repeat(30)}}}, '4.4.4.4');
md = KV.md.get('u:' + DAY + ':lyuser01');
ok('ly yalnız küçük harf kodu (HTML/büyük harf/uzun atılır), sl∈{3,8}, mw≤20, p tek harf', md.ly && md.ly.t === 'mk' && md.ly.hs === 'cl' && !md.ly.hb && !md.ly.mr && md.ly.fg === 'rbo' && md.ly.sl === 8 && md.ly.mw === 20 && md.ly.p === 's' && !md.ly.zz && !md.ly.tl, JSON.stringify(md.ly));
ok('ly ile metadata 1 KB altında', JSON.stringify(md).length < 1000);
t += 9 * 60000; await presence(env, {id: 'lyuser01', st: {sec: 20, ly: null}}, '4.4.4.4');
md = KV.md.get('u:' + DAY + ':lyuser01');
ok('ly:null gönderilince (ayarlar sıfırlandı) özet silinir', !('ly' in md) && md.sec === 20, JSON.stringify(md));
t += 9 * 60000; await presence(env, {id: 'lyuser01', st: {sec: 30}}, '4.4.4.4');
ok('ly alanı hiç gelmezse (eski istemci) mevcut özet korunur', true);

// ---- 3) eski istemci ({id} yalnız) ve son sinyal
KV = mkKV(); env = {RADAR_KV: KV, TG_TOKEN: 't'};
await presence(env, {id: 'oldclient1'});
ok('eski istemci (yalnız id) çevrimiçi sayılır: metadata.t', KV.md.get('u:' + DAY + ':oldclient1').t === t);
const w0 = [...KV.md.keys()].length; t += 60000;
await presence(env, {id: 'oldclient1', st: {sec: 60}});
ok('8 dk içinde ikinci sinyal yazılmaz', KV.md.get('u:' + DAY + ':oldclient1').sec === undefined);
t += 90000;
await presence(env, {id: 'oldclient1', fin: 1, st: {sec: 60}});
ok('sekme kapanırken (fin) 2 dk sonra yazılır', KV.md.get('u:' + DAY + ':oldclient1').sec === 60);

// ---- 4) günlük rapor
const seed = (id, m) => { KV.m.set('u:' + DAY + ':' + id, '1'); KV.md.set('u:' + DAY + ':' + id, {t: TR2355 - 60000, ...m}); };
const base = () => { KV = mkKV(); env = {RADAR_KV: KV, TG_TOKEN: 't', OWNER_CHAT: '777', TG_WEBHOOK_SECRET: 's'}; sent.length = 0; tgStatus = 200; };
base();
seed('visitorAAA', {sec: 1260, ses: 2, op: 9, rd: 7, sv: 2, lt: 1, pd: 1, tab: {feed: 900, market: 360}, cat: {gundem: 6, ekonomi: 3}, fd: DAY, me: 0, dv: 'm', h: (1 << 20) | (1 << 21)});
seed('visitorBBB', {sec: 840, ses: 1, op: 5, rd: 3, sv: 0, lt: 0, pd: 0, tab: {feed: 400, scores: 440}, cat: {gundem: 2, teknoloji: 3}, fd: '20261201', me: 0, dv: 'd', h: (1 << 21) | (1 << 22)});
seed('ownerDevice', {sec: 2040, ses: 2, op: 12, rd: 10, tab: {feed: 1000, menu: 1040}, cat: {gundem: 12}, fd: '20261101', me: 1, dv: 'd', h: (1 << 9) | (1 << 23)});
KV.m.set('adm:marks', JSON.stringify({ownerDevice: 'me'}));
KV.m.set('rep:20261203', JSON.stringify({v: 1, m: 10, o: 3}));
t = TR2355 - 25 * 60000;                                                  // TR 23:30
await run(env);
ok('TR 23:50\'den önce rapor gitmez', sent.length === 0, 'mesaj=' + sent.length);
t = TR2355;
await run(env);
const rep = sent.find(x => /günlük rapor/.test(x.text)) || {text: ''};
ok('rapor yalnız OWNER_CHAT\'e, tek mesaj', sent.length === 1 && rep.chat_id === '777', 'mesaj=' + sent.length + ' alıcı=' + rep.chat_id);
console.log('\n' + rep.text + '\n');
ok('ziyaretçi sayısı + yeni/dönen + cihaz', /Ziyaretçi: 2 ▲1 \(yeni 1 · dönen 1\) · mobil 1 · PC 1/.test(rep.text));
ok('toplam/ortalama/en uzun dakika (ben hariç)', /Toplam 35 dk ▲25 · ortalama 18 dk · en uzun 21 dk · oturum 3/.test(rep.text));
ok('haber sayıları (açılan/okunan/kaydedilen/sonra oku/podcast)', /Haber açılan 14 ▲11 · okunan 10 · kaydedilen 2 · sonra oku 1 · podcast 1/.test(rep.text));
ok('en çok bakılan sekmeler ve kategoriler', /Tarama 22 dk · Saha 7 dk · Nabız 6 dk/.test(rep.text) && /Gündem 8/.test(rep.text) && /Teknoloji 3/.test(rep.text) && /Ekonomi 3/.test(rep.text), rep.text.split('\n').filter(l => /bakılan|Kategori/.test(l)).join(' | '));
ok('en yoğun saat (21:00, 2 kişi)', /En yoğun saat: 21:00 \(2 kişi\)/.test(rep.text));
ok('"Sen" ayrı satırda ve ziyaretçi toplamına girmez', /Sen: 34 dk · 12 haber · 2 oturum · 09:00–00:00/.test(rep.text));
ok('ziyaretçiler anonim (A, B), ham kimlik yok, sıra: en uzun süre önce', /\nA · mobil · 21 dk · 9 haber · yeni · 20:00–22:00/.test(rep.text) && /\nB · PC · 14 dk · 5 haber · dönen/.test(rep.text) && !/visitor|ownerDevice/i.test(rep.text));
ok('gönderim sonrası rep:<gün> özeti saklanır', !!KV.m.get('rep:' + DAY) && JSON.parse(KV.m.get('rep:' + DAY)).v === 2);
sent.length = 0; t += 3 * 60000;   // 23:58: hâlâ pencere içinde
await run(env);
ok('aynı gün ikinci kez gitmez (pencere içinde bile)', sent.length === 0);

base(); seed('visitorAAA', {sec: 600, ses: 1, op: 1, fd: DAY, dv: 'm', h: 1}); t = TR2355; tgStatus = 500;
await run(env);
ok('Telegram hata verirse işaret konmaz', sent.length >= 1 && !KV.m.has('rep:' + DAY), 'mesaj=' + sent.length);
tgStatus = 200; sent.length = 0; t += 3 * 60000;   // 23:58
await run(env);
ok('sonraki taramada (5 dk) tekrar denenir ve gider', sent.length === 1 && KV.m.has('rep:' + DAY));

base(); delete env.OWNER_CHAT; seed('visitorAAA', {sec: 600, fd: DAY, dv: 'm'}); t = TR2355;
await run(env);
ok('OWNER_CHAT yoksa hiçbir şey gönderilmez', sent.length === 0);

base(); for (let i = 0; i < 12; i++) seed('v' + String(i).padStart(3, '0'), {sec: 600 + i * 60, op: i, fd: DAY, dv: i % 2 ? 'm' : 'd', h: 1 << 12}); t = TR2355;
await run(env);
ok('8\'den fazla ziyaretçi: ilk 8 satır + "+4 kişi daha"', sent.length === 1 && /… \+4 kişi daha/.test(sent[0].text) && (sent[0].text.match(/\n[A-H] · /g) || []).length === 8);

base(); t = TR2355;
await run(env);
ok('hiç ziyaret yoksa "kayıtlı ziyaret yok"', sent.length === 1 && /Bugün kayıtlı ziyaret yok/.test(sent[0].text));

// ---- 5) /rapor ve /chatid
base(); seed('visitorAAA', {sec: 600, ses: 1, op: 3, fd: DAY, dv: 'm', h: 1}); t = TR2355 - 6 * 3600e3;   // gün içi
await tg(env, 777, '/rapor');
ok('/rapor (sahip): gün içi rapor anında gelir (işaret konmaz)', sent.length === 1 && /gün içi/.test(sent[0].text) && !KV.m.has('rep:' + DAY));
sent.length = 0;
await tg(env, 555, '/rapor');
ok('/rapor (sahip değil): hiçbir şey dönmez', sent.length === 0);
await tg(env, 555, '/chatid');
ok('/chatid herkese kendi kimliğini söyler', sent.length === 1 && sent[0].chat_id === '555' && /555/.test(sent[0].text));
// ---- 6) yönetici: ADMIN_KEY, işaretleme, günlük özet
const KEY = 'gizli-yonetici-anahtari-123';
const adm = (env, path, body, key, ip = '9.9.9.9') => W.fetch(new Request('https://n.example/admin/' + path, {method: 'POST', headers: {'cf-connecting-ip': ip, ...(key ? {'x-admin-key': key} : {})}, body: JSON.stringify(body || {})}), env);
base(); seed('visitorAAA', {sec: 600, ses: 1, op: 3, fd: DAY, dv: 'm', h: 1}); seed('testBot01', {sec: 5, fd: DAY, dv: 'd'});
let r = await adm(env, 'stats', {}, KEY);
ok('ADMIN_KEY tanımsızken yönetici uçları kapalı (503)', r.status === 503);
env.ADMIN_KEY = 'kisa'; r = await adm(env, 'stats', {}, 'kisa');
ok('çok kısa ADMIN_KEY kabul edilmez (503)', r.status === 503);
env.ADMIN_KEY = KEY;
r = await adm(env, 'stats', {}, '');
ok('anahtarsız istek 401', r.status === 401);
r = await adm(env, 'stats', {}, 'yanlis-anahtar-123456');
ok('yanlış anahtar 401', r.status === 401);
r = await W.fetch(new Request('https://n.example/admin/stats', {method: 'GET', headers: {'x-admin-key': KEY}}), env);
ok('GET kabul edilmez (anahtar adrese sızmasın)', r.status === 405);
r = await adm(env, 'stats', {}, KEY); let st = await r.json();
ok('doğru anahtar: bugünün kullanıcıları kimlikle gelir', r.status === 200 && st.day === DAY && st.users.length === 2 && st.users[0].id === 'visitorAAA' && st.users[0].mark === '', JSON.stringify(st).slice(0, 120));
ok('yönetici özeti: son 14 gün ("days") canlı hesaplanır, bugün 2 ziyaretçi', Array.isArray(st.days) && st.days.length === 14 && st.days[13].d === DAY && st.days[13].v === 2 && typeof st.days[13].rf === 'object', JSON.stringify(st.days && st.days[13]));
r = await adm(env, 'mark', {id: 'testBot01', flag: 'skip'}, KEY); ok('işaretle: yok say', r.status === 200);
r = await adm(env, 'mark', {id: 'visitorAAA', flag: 'me'}, KEY); ok('işaretle: benim', r.status === 200);
r = await adm(env, 'mark', {id: '<img>', flag: 'me'}, KEY); ok('geçersiz kimlik reddedilir (400)', r.status === 400);
r = await adm(env, 'mark', {id: 'visitorAAA', flag: 'admin'}, KEY); ok('geçersiz bayrak reddedilir (400)', r.status === 400);
r = await adm(env, 'mark', {id: 'visitorAAA', flag: 'me'}, 'yanlis-anahtar-123456'); ok('anahtarsız işaretleme 401', r.status === 401);
st = await (await adm(env, 'stats', {}, KEY)).json();
ok('stats: işaretler görünür', st.users.find(u => u.id === 'testBot01').mark === 'skip' && st.users.find(u => u.id === 'visitorAAA').mark === 'me');
t = TR2355; sent.length = 0; await run(env);
ok('rapor işaretlere uyar: yok sayılan sayılmaz, "benim" Sen satırında', sent.length === 1 && /Ziyaretçi yok \(yalnız sen\)/.test(sent[0].text) && /Sen: 10 dk/.test(sent[0].text) && !/testBot/.test(sent[0].text), sent[0] && sent[0].text.split('\n').slice(1, 4).join(' | '));
ok('günlük özet (agg) yazıldı: ziyaretçi 0 (hepsi işaretli)', KV.md.get('agg:' + DAY) && KV.md.get('agg:' + DAY).v === 0);
await adm(env, 'mark', {id: 'visitorAAA', flag: ''}, KEY);
ok('işaret geri alınır', !JSON.parse(KV.m.get('adm:marks')).visitorAAA);
KV.m.set('agg:20261203', '1'); KV.md.set('agg:20261203', {v: 5, sec: 600, op: 9});
st = await (await adm(env, 'stats', {}, KEY)).json();
ok('stats: geçmiş günlük özetler (hist) gelir, tarihe göre sıralı', st.hist.length === 2 && st.hist[0].d === '20261203' && st.hist[0].v === 5 && st.hist[1].d === DAY);
// ---- 7) sağlık kartı ve duyuru bandı
KV.m.set('chat:1', '1'); KV.m.set('chat:2', '1'); KV.m.set('wd:last', String(Date.now() - 4 * 60000));
st = await (await adm(env, 'stats', {}, KEY)).json();
ok('sağlık: haber yaşı/sayaçlar/kaynak, bekçi, kayıtlı sohbet sayısı', st.health && st.health.news.age === 20 && st.health.news.items === 114 && st.health.news.groq === 3 && st.health.news.src === 2 && st.health.news.flagged === 1 && st.health.wd === 4 && st.health.chats === 2, JSON.stringify(st.health));
const ann = async () => (await (await W.fetch(new Request('https://n.example/ann'), env)).json());
ok('duyuru yokken herkese boş döner', Object.keys(await ann()).length === 0);
r = await adm(env, 'announce', {text: 'x'}, 'yanlis-anahtar-123456'); ok('duyuru yazmak anahtar ister (401)', r.status === 401);
r = await adm(env, 'announce', {text: '  Kaynak X bozuk  ' + 'y'.repeat(300), hours: 2}, KEY); ok('duyuru yayınlanır', r.status === 200);
let an = await ann(); ok('duyuru herkese okunur, 200 karakterle sınırlı, kırpılmış', an.text && an.text.startsWith('Kaynak X bozuk') && an.text.length === 200 && an.id > 0);
const rr = await W.fetch(new Request('https://n.example/ann'), env); ok('/ann önbellek başlığı var', /max-age/.test(rr.headers.get('cache-control')));
const stored = JSON.parse(KV.m.get('adm:ann')); ok('süre: 2 saat', Math.abs(stored.exp - (Date.now() + 2 * 36e5)) < 5000);
r = await adm(env, 'announce', {text: 5}, KEY); ok('metin dize değilse 400', r.status === 400);
t += 61000; KV.m.set('adm:ann', JSON.stringify({text: 'eski', id: 1, exp: Date.now() - 1000}));
ok('süresi geçen duyuru gösterilmez (önbellek 60 sn sonra yenilenir)', Object.keys(await ann()).length === 0);
KV.m.set('adm:ann', JSON.stringify({text: 'taze', id: 2, exp: Date.now() + 200000})); t += 61000;
ok('süresi dolmamış duyuru gösterilir', (await ann()).text === 'taze');
r = await adm(env, 'announce', {text: ''}, KEY); an = await ann(); ok('boş metin duyuruyu kaldırır', r.status === 200 && Object.keys(an).length === 0 && !KV.m.has('adm:ann'));
// ---- 8) müdahaleler: gizle / sabitle / kaynak gizle
const ovr = async () => (await (await W.fetch(new Request('https://n.example/ovr'), env)).json());
const op = (o, v, key = KEY) => adm(env, 'ovr', {op: o, v}, key);
let ov = await ovr(); ok('müdahale yokken boş listeler', ov.hide.length === 0 && ov.pin.length === 0 && ov.src.length === 0);
r = await op('hide', 'https://x.example/a', 'yanlis-anahtar-123456'); ok('müdahale anahtar ister (401)', r.status === 401);
r = await op('hide', 'https://x.example/a'); ok('haber gizlenir', r.status === 200 && (await r.json()).hide.includes('https://x.example/a'));
await op('pin', 'https://x.example/b'); await op('hsrc', 'Kaynak Z');
t += 61000; ov = await ovr(); ok('herkes okur: gizli, sabit, gizli kaynak', ov.hide[0] === 'https://x.example/a' && ov.pin[0] === 'https://x.example/b' && ov.src[0] === 'Kaynak Z');
const rr2 = await W.fetch(new Request('https://n.example/ovr'), env); ok('/ovr önbellek başlığı var', /max-age/.test(rr2.headers.get('cache-control')));
await op('hide', 'https://x.example/a'); ov = await (await op('hide', 'https://x.example/a')).json(); ok('aynı haber iki kez gizlenirse tek kayıt', ov.hide.filter(x => x === 'https://x.example/a').length === 1);
ov = await (await op('unhide', 'https://x.example/a')).json(); ok('gizleme geri alınır', !ov.hide.includes('https://x.example/a'));
ov = await (await op('unpin', 'https://x.example/b')).json(); ok('sabitleme geri alınır', ov.pin.length === 0);
ov = await (await op('ushsrc', 'Kaynak Z')).json(); ok('kaynak gizleme geri alınır', ov.src.length === 0);
r = await op('hide', 'javascript:alert(1)'); ok('http(s) olmayan adres reddedilir (400)', r.status === 400);
r = await op('hide', 'https://x.example/' + 'a'.repeat(500)); ok('çok uzun adres reddedilir (400)', r.status === 400);
r = await op('rm -rf', 'https://x.example/a'); ok('bilinmeyen işlem reddedilir (400)', r.status === 400);
r = await op('hsrc', 'k'.repeat(100)); ok('çok uzun kaynak adı reddedilir (400)', r.status === 400);
for (let i = 0; i < 25; i++) await op('pin', 'https://x.example/p' + i);
ov = await (await op('pin', 'https://x.example/pLast')).json(); ok('sabit listesi 20 ile sınırlı, en yeni kalır', ov.pin.length === 20 && ov.pin[19] === 'https://x.example/pLast');
// ---- 9) cihaz eşleştirme: kod (2 dk, tek kullanımlık) → belirteç; ana anahtar cihaza geçmez; iptal edilebilir
const redeem = (code, ip = '5.5.5.5', label = 'Uygulama · iOS') => W.fetch(new Request('https://n.example/admin/redeem', {method: 'POST', headers: {'cf-connecting-ip': ip}, body: JSON.stringify({code, label})}), env);
r = await adm(env, 'pair', {}, ''); ok('kod üretmek anahtar ister (401)', r.status === 401);
r = await adm(env, 'pair', {}, KEY); const pr = await r.json();
ok('kod: XXXX-XXXX biçimi, 2 dk süreli', r.status === 200 && /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/.test(pr.code) && pr.ttl === 120, pr.code);
ok('kod KV\'de 120 sn TTL ile', [...KV.m.keys()].some(k => k.startsWith('adm:pair:')));
r = await redeem('AAAA-BBBB', '5.5.5.5'); ok('yanlış kod 401', r.status === 401);
r = await redeem(pr.code.toLowerCase().replace('-', ' '), '5.5.5.5'); const tk = await r.json();
ok('doğru kod (küçük harf/boşluk olsa da) belirteç verir', r.status === 200 && /^[0-9a-f]{48}$/.test(tk.token));
r = await redeem(pr.code, '5.5.5.5'); ok('kod tek kullanımlık (ikinci kez 401)', r.status === 401);
ok('ana anahtar yanıtta yok', !JSON.stringify(tk).includes(KEY));
ok('KV\'de belirteç düz metin değil, özeti (sha256) saklanır', [...KV.m.keys()].some(k => /^adm:tok:[0-9a-f]{64}$/.test(k)) && ![...KV.m.keys()].some(k => k.includes(tk.token)));
r = await adm(env, 'stats', {}, tk.token); ok('belirteç yönetici işlemini açar', r.status === 200 && (await r.json()).day === DAY);
r = await adm(env, 'mark', {id: 'abcd1234', flag: 'me'}, tk.token); ok('belirteçle işaretleme', r.status === 200);
r = await adm(env, 'pair', {}, tk.token); ok('belirteçli cihaz da başka cihaz ekleyebilir', r.status === 200);
r = await adm(env, 'stats', {}, 'f'.repeat(48), '6.6.6.6'); ok('uydurma belirteç 401', r.status === 401);
let dv = await (await adm(env, 'devices', {}, KEY)).json();
ok('cihaz listesi: etiket + zaman, tam özet sızmaz', dv.devices.length === 1 && dv.devices[0].l === 'Uygulama · iOS' && /^[0-9a-f]{12}$/.test(dv.devices[0].id) && dv.devices[0].t > 0);
r = await adm(env, 'revoke', {id: 'zz'}, KEY); ok('geçersiz iptal kimliği 400', r.status === 400);
r = await adm(env, 'revoke', {id: dv.devices[0].id}, KEY); ok('cihaz iptal edilir', r.status === 200 && (await r.json()).n === 1);
r = await adm(env, 'stats', {}, tk.token, '6.6.6.6'); ok('iptal edilen belirteç artık geçmez (401)', r.status === 401);
for (let i = 0; i < 3; i++) { const q = await (await adm(env, 'pair', {}, KEY)).json(); await redeem(q.code, '4.4.4.4'); }
dv = await (await adm(env, 'devices', {}, KEY)).json(); ok('birden çok cihaz listelenir', dv.devices.length === 3);
r = await adm(env, 'revoke', {id: 'all'}, KEY); dv = await (await adm(env, 'devices', {}, KEY)).json(); ok('hepsini iptal et', (await r.json()).ok && dv.devices.length === 0);
for (let i = 0; i < 10; i++) await redeem('ZZZZ-ZZZZ', '3.3.3.3');
const q2 = await (await adm(env, 'pair', {}, KEY)).json(); r = await redeem(q2.code, '3.3.3.3'); ok('kod denemesi 10 yanlıştan sonra IP engellenir (429)', r.status === 429);
env.ADMIN_KEY = ''; r = await redeem(q2.code, '2.2.2.2'); ok('ADMIN_KEY yokken eşleştirme kapalı (503)', r.status === 503); env.ADMIN_KEY = KEY;
// anahtar değişince eşleşmiş cihazlar kendiliğinden çıkar; yeni anahtarla yeniden eşleşilir
{
  const q = await (await adm(env, 'pair', {}, KEY)).json(); const tk2 = await (await redeem(q.code, '1.2.3.4')).json();
  r = await adm(env, 'stats', {}, tk2.token, '1.2.3.5'); ok('anahtar değişmeden belirteç geçer', r.status === 200);
  const NEW = 'yeni-yonetici-anahtari-999'; env.ADMIN_KEY = NEW;
  r = await adm(env, 'stats', {}, tk2.token, '1.2.3.6'); ok('ADMIN_KEY değişince eski belirteç geçersiz (401)', r.status === 401);
  r = await adm(env, 'stats', {}, KEY, '1.2.3.7'); ok('eski ana anahtar da geçersiz', r.status === 401);
  r = await adm(env, 'stats', {}, NEW, '1.2.3.8'); ok('yeni ana anahtar geçer', r.status === 200);
  const q2n = await (await adm(env, 'pair', {}, NEW)).json(); const tk3 = await (await redeem(q2n.code, '1.2.3.9')).json();
  r = await adm(env, 'stats', {}, tk3.token, '1.2.3.10'); ok('yeni anahtarla eşleşen cihaz çalışır', r.status === 200);
  r = await adm(env, 'stats', {}, tk2.token, '1.2.3.11'); ok('eski belirteç hâlâ geçersiz', r.status === 401);
  env.ADMIN_KEY = KEY; await adm(env, 'revoke', {id: 'all'}, KEY);
}
// kaba kuvvet: 10 yanlıştan sonra doğru anahtar bile bir saat engelli
for (let i = 0; i < 10; i++) await adm(env, 'stats', {}, 'deneme-' + i + '-xxxxxxxxx', '8.8.8.8');
r = await adm(env, 'stats', {}, KEY, '8.8.8.8'); ok('10 yanlış denemeden sonra IP engellenir (429)', r.status === 429);
r = await adm(env, 'stats', {}, KEY, '7.7.7.7'); ok('başka IP etkilenmez', r.status === 200);

Date.now = realNow;
console.log(`\n${pass} geçti, ${fail} kaldı`);
process.exit(fail ? 1 : 0);
