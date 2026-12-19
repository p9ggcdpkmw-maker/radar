// 12) Gizli yönetici paneli (#admin): anahtar ister, bu cihazda saklar, verileri gösterir, işaretleme isteği yollar; yanlış anahtar silinir; HTML basılmaz.
import {withPage, expect, sleep, json} from './lib.mjs';

const KEY = 'test-yonetici-anahtari-1';
const STATS = {day: '20261204', health: {news: {age: 20, items: 114, groq: 3, gemini: 1, cf: 0, src: 19, flagged: 1}, wd: 4, chats: 2}, hist: [{d: '20261203', v: 4, sec: 900, op: 10}, {d: '20261204', v: 5, sec: 1200, op: 20}], users: [
  {id: 'abcd1234', sec: 1260, ses: 2, op: 9, rd: 7, tab: {feed: 900, market: 360}, h: (1 << 20) | (1 << 21), dv: 'm', mark: ''},
  {id: '"><img src=x onerror=window.__pwn=1>', sec: 600, op: 3, tab: {feed: 600}, h: 1 << 12, dv: 'd', mark: ''},
  {id: 'bot00001', sec: 5, op: 0, tab: {}, h: 0, dv: 'd', mark: 'skip'}]};
const mk = (status, body) => (route, u, req) => { mk.calls.push({u, key: req.headers()['x-admin-key'], body: req.postData()}); return route.fulfill({status, contentType: 'application/json', headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}, body: JSON.stringify(body)}); };
mk.calls = [];
const opts = ok => ({mocks: [[/radar-notify[^?]*\/admin\/stats/, ok ? mk(200, STATS) : mk(401, {error: 'anahtar yanlış'})], [/radar-notify[^?]*\/admin\/mark/, mk(200, {ok: true})], [/radar-notify[^?]*\/admin\/announce/, mk(200, {ok: true})], [/radar-notify[^?]*\/presence/, json({ok: true})]], path: '#admin'});

const dy = (i, v) => { const d = new Date(Date.UTC(2026, 11, 4) - (13 - i) * 864e5).toISOString().slice(0, 10).replace(/-/g, ''); return {d, v, sec: v * 300, op: v * 3, rd: v, ses: v, mob: v, nw: Math.ceil(v / 2), ret: Math.floor(v / 2), rf: v ? {dr: v - 1, gg: 1} : {}, c: v ? {TR: v} : {}}; };
const STATS2 = {day: '20261204', health: {}, hist: [], days: Array.from({length: 14}, (_, i) => dy(i, i % 4)), users: [
  {id: 'rich0001', sec: 640, ses: 2, op: 5, rd: 3, tab: {home: 100, feed: 400, market: 140}, h: 1 << 20, dv: 'm', mark: '', fd: '20261201', dys: 3, ld: '20261203', rf: 'gg', c: 'TR', fl: 'hffmf', ss: [300, 340],
    src: {'BBC Türkçe': 3, '<img src=x onerror=window.__pwn2=1>': 1}, ft: {th: 2, ls: 1, sh: 1}},
  {id: 'rich0002', sec: 90, ses: 1, op: 1, tab: {home: 90}, h: 1 << 9, dv: 'd', mark: '', fd: '20261204', dys: 1, ld: '', rf: 'dr', c: 'DE', fl: 'hk', ss: [90], src: {'BBC Türkçe': 1}, ft: {ks: 1}}]};
const MAIN = [{
  name: 'yönetici: #admin anahtarı ister, paneli doldurur, ziyaretçiyi işaretler; HTML kaçışlı; anahtar başlıkla gider',
  run: async c => {
    mk.calls = [];
    await withPage(c, {...opts(true), init: () => { window.prompt = () => 'test-yonetici-anahtari-1'; }}, async ({page}) => {
      await page.waitForSelector('#mAdmin.on #admBody .adm-k', {timeout: 8000});
      const txt = await page.locator('#admBody').textContent();
      expect(/Ziyaretçi\s*2/i.test(txt) && /Toplam süre/i.test(txt), 'özet kartları yok: ' + txt.slice(0, 120));
      expect(/Tarama/.test(txt) && /Nabız/.test(txt), 'sekme dağılımı yok');
      expect(await page.locator('#admBody img').count() === 0 && await page.evaluate(() => !window.__pwn), 'kimlikteki HTML işlendi (XSS)');
      expect(await page.evaluate(() => localStorage.getItem('radar_admin')) === KEY, 'anahtar cihazda saklanmadı');
      expect(mk.calls.length >= 1 && mk.calls.every(x => x.key === KEY), 'x-admin-key başlığı gitmedi');
      expect(!mk.calls.some(x => /admin\/stats/.test(x.u) && /[?&]key=/.test(x.u)), 'anahtar adreste');
      // ilk girişte bu cihaz otomatik "benim" işaretlenir
      await sleep(400);
      expect(mk.calls.some(x => /admin\/mark/.test(x.u) && /"flag":"me"/.test(x.body || '')), 'bu cihaz otomatik "ben" işaretlenmedi');
      // "Yok say" düğmesi
      mk.calls.length = 0;
      await page.locator('#admBody [data-adm="skip"]').first().click();
      await sleep(300);
      expect(mk.calls.some(x => /admin\/mark/.test(x.u) && /"flag":"skip"/.test(x.body || '') && /abcd1234/.test(x.body || '')), 'yok say isteği gitmedi: ' + JSON.stringify(mk.calls.map(x => x.body)));
      // işaretli satırda "Geri al"
      expect(await page.locator('#admBody [data-adm=""]').count() >= 1, 'işaretli satırda "Geri al" yok');
      const txt2 = await page.locator('#admBody').textContent();
      expect(/Haber botu/.test(txt2) && /Groq 3/.test(txt2) && /Telegram kayıtlı sohbet/.test(txt2) && /Bekçi/.test(txt2), 'sağlık kartı eksik: ' + txt2.slice(0, 160));
      mk.calls.length = 0;
      await page.fill('#admAnnTx', 'Kaynak X bozuk <b>x</b>');
      await page.locator('[data-ann="set"]').click(); await sleep(300);
      const ac = mk.calls.find(x => /admin\/announce/.test(x.u));
      expect(ac && /Kaynak X bozuk/.test(ac.body) && /"hours":24/.test(ac.body) && ac.key === KEY, 'duyuru isteği gitmedi: ' + JSON.stringify(ac));
      mk.calls.length = 0;
      await page.locator('[data-ann="clear"]').click(); await sleep(300);
      expect(mk.calls.some(x => /admin\/announce/.test(x.u) && /"text":""/.test(x.body || '')), 'duyuru kaldırma isteği gitmedi');
      // kapat düğmesi içerik kaydırılınca da görünür; alttaki "Kapat" paneli kapatır
      await page.evaluate(() => { const b = document.querySelector('#admBody'); b.scrollTop = b.scrollHeight; });
      const vis = await page.evaluate(() => { const r = document.querySelector('#mAdmin .adm-hd .mx').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > 30; });
      expect(vis, 'kaydırınca kapat düğmesi ekrandan çıktı');
      await page.locator('#admBody [data-close]').click();
      expect(await page.locator('#mAdmin.on').count() === 0, 'alttaki Kapat paneli kapatmadı');
      await page.locator('.brand:visible, .tbrand:visible, .hlogo:visible').first().click({clickCount: 5});
      await page.waitForSelector('#mAdmin.on #admBody .adm-k');
      // çıkış anahtarı siler
      await page.locator('#admBody [data-adm-out]').click();
      expect(await page.evaluate(() => localStorage.getItem('radar_admin')) === null, 'çıkışta anahtar silinmedi');
    });
  },
}, {
  name: 'yönetici: yanlış anahtar (401) panelde kalmaz ve cihazdan silinir; anahtarsız ziyaretçi panel görmez',
  run: async c => {
    await withPage(c, {...opts(false), init: () => { window.prompt = () => 'yanlis-anahtar-123456'; }}, async ({page}) => {
      await sleep(1500);
      expect(await page.evaluate(() => localStorage.getItem('radar_admin')) === null, 'yanlış anahtar silinmedi');
      expect(await page.locator('#mAdmin.on').count() === 0, 'yanlış anahtarla panel açık kaldı');
    });
    // #admin yok: panel açılmaz, prompt sorulmaz
    let asked = 0;
    await withPage(c, {mocks: [[/radar-notify/, json({ok: true})]], init: () => { window.__asked = 0; window.prompt = () => { window.__asked++; return null; }; }}, async ({page}) => {
      await sleep(800);
      asked = await page.evaluate(() => window.__asked);
      expect(asked === 0 && await page.locator('#mAdmin.on').count() === 0, 'sıradan ziyaretçiye yönetici penceresi açıldı');
    });
  },
}, {
  name: 'yönetici: ayrıntılı analiz kartları (14 gün, kaynak, ülke, dönüş, akış, haber kaynağı, özellik, ziyaretçi izi); HTML kaçışlı',
  run: async c => {
    await withPage(c, {mocks: [[/radar-notify[^?]*\/admin\/stats/, mk(200, STATS2)], [/radar-notify[^?]*\/admin\/mark/, mk(200, {ok: true})], [/radar-notify[^?]*\/admin\/devices/, mk(200, {devices: []})], [/radar-notify[^?]*\/presence/, json({ok: true})]], path: '#admin', init: () => { window.prompt = () => 'test-yonetici-anahtari-1'; }}, async ({page}) => {
      await page.waitForSelector('#mAdmin.on #admBody .adm-k', {timeout: 8000});
      const txt = await page.locator('#admBody').textContent();
      for (const k of ['Trafik yorumu', 'Son 14 gün', 'Nereden geldiler', 'Google', 'Ülke', 'DE', 'Dönüş', 'Dün de gelenler', 'Nereden başladılar', 'Ana Sayfa → Tarama', 'En çok açılan kaynaklar', 'BBC Türkçe', 'Özellik kullanımı', 'Tema değiştirdi', 'İz: Ana Sayfa → Tarama', 'Oturum (300 sn, 340 sn)'.replace('Oturum', '2 oturum')])
        expect(txt.includes(k), 'eksik: ' + k + ' · ' + txt.slice(0, 80));
      expect(await page.locator('#admBody img').count() === 0 && await page.evaluate(() => !window.__pwn2), 'kaynak adındaki HTML işlendi (XSS)');
      // dışa aktarma: .md ve .json indirilir; kimlik yok, etiketler anonim
      const rd = async dl => { const p = await dl.path(); return (await import('fs')).readFileSync(p, 'utf8'); };
      let [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-adm-exp="md"]').click()]);
      const md = await rd(dl);
      expect(/\.md$/.test(dl.suggestedFilename()) && /# RADAR kullanım raporu/.test(md) && /## Son 14 gün/.test(md) && /Ziyaretçi A/.test(md) && /iz: Ana Sayfa → Tarama/.test(md), 'md raporu eksik: ' + md.slice(0, 200));
      expect(!/rich0001|rich0002/.test(md), 'md raporunda kimlik var');
      [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-adm-exp="json"]').click()]);
      const js = JSON.parse(await rd(dl));
      expect(js.ozet.ziyaretci === 2 && js.son_14_gun.length === 14 && js.ziyaretciler[0].etiket === 'Ziyaretçi A' && !JSON.stringify(js).match(/rich000/), 'json eksik/kimlikli');
    });
  }
}];

const ANN = {text: 'Bazı kaynaklar geç güncelleniyor <img src=x>', id: 777};
const annMocks = [[/radar-notify[^?]*\/ann(\?|$)/, json(ANN)], [/radar-notify[^?]*\/presence/, json({ok: true})]];
const more = [];
more.push({
  name: 'yönetici girişi: logoya 5 kez dokunmak paneli açar; anahtar varken Araçlar\'da düğme çıkar; anahtarsızken düğme gizli',
  run: async c => {
    mk.calls = [];
    await withPage(c, {...opts(true), path: '', init: () => { window.prompt = () => 'test-yonetici-anahtari-1'; }}, async ({page}) => {
      expect(await page.locator('#admOpen').isHidden(), 'anahtarsızken yönetici düğmesi görünüyor');
      for (let i = 0; i < 4; i++) await page.locator('.brand:visible, .tbrand:visible, .hlogo:visible').first().click();
      await sleep(300);
      expect(await page.locator('#mAdmin.on').count() === 0, '4 dokunuşta panel açılmamalı');
      await page.locator('.brand:visible, .tbrand:visible, .hlogo:visible').first().click();
      await page.waitForSelector('#mAdmin.on #admBody .adm-k', {timeout: 8000});
      await page.keyboard.press('Escape'); await page.evaluate(() => document.querySelector('#mAdmin [data-close]').click());
      await page.evaluate(() => { document.querySelector('#v-menu').scrollIntoView(); });
      expect(await page.evaluate(() => !document.querySelector('#admOpen').hidden), 'anahtar varken Araçlar düğmesi çıkmadı');
    });
  },
});
more.push({
  name: 'duyuru bandı: herkese gösterilir (metin kaçışlı), kapatınca aynı duyuru bir daha çıkmaz',
  run: async c => {
    await withPage(c, {mocks: annMocks}, async ({page}) => {
      await page.waitForSelector('#ann:not([hidden])', {timeout: 8000});
      expect(/Bazı kaynaklar/.test(await page.locator('#annTx').textContent()) && await page.locator('#ann img').count() === 0, 'duyuru metni yanlış/kaçışsız');
      await page.locator('#annX').click();
      expect(await page.locator('#ann').isHidden(), 'kapatılmadı');
      await page.reload(); await page.waitForSelector('#newsGrid .nc'); await sleep(800);
      expect(await page.locator('#ann').isHidden(), 'kapatılan duyuru yeniden çıktı');
    });
  },
});

const TOK = 'ab12'.repeat(12);
more.push({
  name: 'eşleşme: kod yazılınca belirteç alınır ve saklanır (ana anahtar sorulmaz); sonraki istekler belirteçle gider; cihazlar kartı ve "başka cihaza ekle" kodu',
  run: async c => {
    mk.calls = [];
    const rd = [];
    const m = [
      [/radar-notify[^?]*\/admin\/redeem/, (r, u, q) => { rd.push(q.postData()); return r.fulfill({status: 200, contentType: 'application/json', headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}, body: JSON.stringify({token: TOK})}); }],
      [/radar-notify[^?]*\/admin\/devices/, mk(200, {devices: [{id: 'abcdef012345', t: Date.now(), l: 'Uygulama · iOS'}]})],
      [/radar-notify[^?]*\/admin\/pair/, mk(200, {code: 'QWER-TY23', ttl: 120})],
      ...opts(true).mocks];
    await withPage(c, {mocks: m, path: '#admin', init: () => { window.prompt = () => 'qwer-ty23'; }}, async ({page}) => {
      await page.waitForSelector('#mAdmin.on #admBody .adm-k', {timeout: 8000});
      expect(rd.length === 1 && /"code":"qwer-ty23"/.test(rd[0]) && /"label":"[^"]+"/.test(rd[0]), 'kod gönderilmedi: ' + rd[0]);
      expect(await page.evaluate(() => localStorage.getItem('radar_admin')) === TOK, 'belirteç saklanmadı');
      expect(mk.calls.length >= 1 && mk.calls.every(x => x.key === TOK), 'sonraki istekler belirteçle gitmedi');
      await page.waitForSelector('#admDevL .adm-r', {timeout: 5000});
      expect(/Uygulama · iOS/.test(await page.locator('#admDevL').textContent()), 'cihaz listesi yok');
      await page.locator('[data-adm-pair]').click();
      await page.waitForFunction(() => /QWER-TY23/.test(document.querySelector('#admPair').textContent), null, {timeout: 4000});
    });
  },
});
more.push({
  name: 'eşleşme: yanlış/süresi dolmuş kod belirteç vermez, panel açılmaz',
  run: async c => {
    await withPage(c, {mocks: [[/radar-notify[^?]*\/admin\/redeem/, {status: 401, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: '{"error":"x"}'}], [/radar-notify[^?]*\/presence/, json({ok: true})]], path: '#admin', init: () => { window.prompt = () => 'QWER-TY23'; }}, async ({page}) => {
      await sleep(1500);
      expect(await page.evaluate(() => localStorage.getItem('radar_admin')) === null && await page.locator('#mAdmin.on').count() === 0, 'yanlış kodla giriş oldu');
    });
  },
});
export default [...MAIN, ...more];
