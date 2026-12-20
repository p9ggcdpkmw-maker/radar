// 12) Yönetici sayfası (admin.html, ayrı sayfa + alt sekmeler): giriş formu, anahtar bu cihazda, veriler, işaretleme, analiz kartları, dışa aktarma, eşleşme; yanlış anahtar silinir; HTML basılmaz.
import {withPage, expect, sleep, json} from './lib.mjs';

const KEY = 'test-yonetici-anahtari-1';
const STATS = {day: '20261204', health: {news: {age: 20, items: 114, groq: 3, gemini: 1, cf: 0, src: 19, flagged: 1}, wd: 4, chats: 2}, hist: [{d: '20261203', v: 4, sec: 900, op: 10}, {d: '20261204', v: 5, sec: 1200, op: 20}], users: [
  {id: 'abcd1234', sec: 1260, ses: 2, op: 9, rd: 7, tab: {feed: 900, market: 360}, h: (1 << 20) | (1 << 21), dv: 'm', mark: ''},
  {id: '"><img src=x onerror=window.__pwn=1>', sec: 600, op: 3, tab: {feed: 600}, h: 1 << 12, dv: 'd', mark: ''},
  {id: 'bot00001', sec: 5, op: 0, tab: {}, h: 0, dv: 'd', mark: 'skip'}]};
const mk = (status, body) => (route, u, req) => { mk.calls.push({u, key: req.headers()['x-admin-key'], body: req.postData()}); return route.fulfill({status, contentType: 'application/json', headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}, body: JSON.stringify(body)}); };
mk.calls = [];
const opts = ok => ({mocks: [[/radar-notify[^?]*\/admin\/stats/, ok ? mk(200, STATS) : mk(401, {error: 'anahtar yanlış'})], [/radar-notify[^?]*\/admin\/mark/, mk(200, {ok: true})], [/radar-notify[^?]*\/admin\/announce/, mk(200, {ok: true})], [/radar-notify[^?]*\/presence/, json({ok: true})]], path: 'admin.html', wait: '#admBody'});

const dy = (i, v) => { const d = new Date(Date.UTC(2026, 11, 4) - (13 - i) * 864e5).toISOString().slice(0, 10).replace(/-/g, ''); return {d, v, sec: v * 300, op: v * 3, rd: v, ses: v, mob: v, nw: Math.ceil(v / 2), ret: Math.floor(v / 2), rf: v ? {dr: v - 1, gg: 1} : {}, c: v ? {TR: v} : {}}; };
const STATS2 = {day: '20261204', health: {}, hist: [], days: Array.from({length: 14}, (_, i) => dy(i, i % 4)), users: [
  {id: 'rich0001', sec: 640, ses: 2, op: 5, rd: 3, tab: {home: 100, feed: 400, market: 140}, h: 1 << 20, dv: 'm', mark: '', fd: '20261201', dys: 3, ld: '20261203', rf: 'gg', c: 'TR', fl: 'hffmf', ss: [300, 340],
    src: {'BBC Türkçe': 3, '<img src=x onerror=window.__pwn2=1>': 1}, ft: {th: 2, ls: 1, sh: 1}},
  {id: 'rich0003', sec: 30, ses: 1, op: 0, tab: {home: 30}, h: 1, dv: 'm', mark: '', fd: '20261204', dys: 1, ft: {ed: 2}, ly: {t: 'mr', hs: 'c', mr: 'cu', fg: 'b', mw: 2, p: 'd'}},
  {id: 'rich0002', sec: 90, ses: 1, op: 1, tab: {home: 90}, h: 1 << 9, dv: 'd', mark: '', fd: '20261204', dys: 1, ld: '', rf: 'dr', c: 'DE', fl: 'hk', ss: [90], src: {'BBC Türkçe': 1}, ft: {ks: 1}}]};

const LS_KEY = {radar_admin: KEY};
const ADM = {path: 'admin.html', wait: '#admBody'};
const tab = async (page, sec) => { await page.locator(`#admNav [data-sec="${sec}"]`).click(); await sleep(150); };
const MAIN = [{
  name: 'yönetici sayfası: anahtar ister (giriş formu), girince bölümleri doldurur, ziyaretçiyi işaretler; HTML kaçışlı; anahtar başlıkla gider',
  run: async c => {
    mk.calls = [];
    await withPage(c, {...opts(true), ...ADM}, async ({page}) => {
      await page.waitForSelector('#admKey', {timeout: 5000});
      expect(await page.locator('#admNav a').count() === 5, 'alt sekmeler yok');
      await page.fill('#admKey', KEY); await page.locator('[data-adm-login]').click();
      await page.waitForSelector('#admBody .adm-k', {timeout: 8000});
      let txt = await page.locator('#admBody').textContent();
      expect(/Ziyaretçi \(bugün\)\s*2/i.test(txt) && /Toplam süre/i.test(txt), 'özet kartları yok: ' + txt.slice(0, 120));
      expect(await page.evaluate(() => localStorage.getItem('radar_admin')) === KEY, 'anahtar cihazda saklanmadı');
      expect(mk.calls.length >= 1 && mk.calls.every(x => x.key === KEY), 'x-admin-key başlığı gitmedi');
      expect(!mk.calls.some(x => /admin\/stats/.test(x.u) && /[?&]key=/.test(x.u)), 'anahtar adreste');
      await sleep(400);
      expect(mk.calls.some(x => /admin\/mark/.test(x.u) && /"flag":"me"/.test(x.body || '')), 'bu cihaz otomatik "ben" işaretlenmedi');
      await tab(page, 'trafik'); txt = await page.locator('#admBody').textContent();
      expect(/Tarama/.test(txt) && /Nabız/.test(txt), 'sekme dağılımı (Trafik) yok');
      await tab(page, 'ziyaret');
      expect(await page.locator('#admBody img').count() === 0 && await page.evaluate(() => !window.__pwn), 'kimlikteki HTML işlendi (XSS)');
      mk.calls.length = 0;
      await page.locator('#admBody [data-adm="skip"]').first().click(); await sleep(400);
      expect(mk.calls.some(x => /admin\/mark/.test(x.u) && /"flag":"skip"/.test(x.body || '') && /abcd1234/.test(x.body || '')), 'yok say isteği gitmedi: ' + JSON.stringify(mk.calls.map(x => x.body)));
      await tab(page, 'ziyaret'); expect(await page.locator('#admBody [data-adm=""]').count() >= 1, 'işaretli satırda "Geri al" yok');
      await tab(page, 'sistem'); const txt2 = await page.locator('#admBody').textContent();
      expect(/Haber botu/.test(txt2) && /Groq 3/.test(txt2) && /Telegram kayıtlı sohbet/.test(txt2) && /Bekçi/.test(txt2), 'sağlık kartı (Sistem) eksik: ' + txt2.slice(0, 160));
      await tab(page, 'icerik'); mk.calls.length = 0;
      await page.fill('#admAnnTx', 'Kaynak X bozuk <b>x</b>');
      await page.locator('[data-ann="set"]').click(); await sleep(300);
      const ac = mk.calls.find(x => /admin\/announce/.test(x.u));
      expect(ac && /Kaynak X bozuk/.test(ac.body) && /"hours":24/.test(ac.body) && ac.key === KEY, 'duyuru isteği gitmedi: ' + JSON.stringify(ac));
      mk.calls.length = 0;
      await page.locator('[data-ann="clear"]').click(); await sleep(300);
      expect(mk.calls.some(x => /admin\/announce/.test(x.u) && /"text":""/.test(x.body || '')), 'duyuru kaldırma isteği gitmedi');
      await tab(page, 'sistem'); await page.locator('[data-adm-out]').click();
      expect(await page.evaluate(() => localStorage.getItem('radar_admin')) === null && await page.locator('#admKey').count() === 1, 'çıkışta anahtar silinmedi / giriş formu dönmedi');
    });
  },
}, {
  name: 'yönetici sayfası: yanlış anahtar (401) cihazdan silinir, giriş formu döner; anahtarsız açılış giriş formu gösterir (veri yok)',
  run: async c => {
    await withPage(c, {...opts(false), ...ADM, ls: {radar_admin: 'yanlis-anahtar-123456'}}, async ({page}) => {
      await page.waitForSelector('#admKey', {timeout: 6000});
      expect(await page.evaluate(() => localStorage.getItem('radar_admin')) === null, 'yanlış anahtar silinmedi');
      expect(await page.locator('#admBody .adm-k').count() === 0, 'yanlış anahtarla veri gösterildi');
    });
    mk.calls = [];
    await withPage(c, {...opts(true), ...ADM}, async ({page}) => {
      await sleep(600);
      expect(await page.locator('#admKey').count() === 1 && mk.calls.length === 0, 'anahtarsız açılışta veri istendi: ' + mk.calls.length);
    });
  },
}, {
  name: 'yönetici sayfası: ayrıntılı analiz kartları (Trafik: 14 gün, kaynak, ülke, dönüş, akış; İçerik: kaynak, özellik; Ziyaretçiler: iz); HTML kaçışlı; dışa aktarma',
  run: async c => {
    await withPage(c, {mocks: [[/radar-notify[^?]*\/admin\/stats/, mk(200, STATS2)], [/radar-notify[^?]*\/admin\/mark/, mk(200, {ok: true})], [/radar-notify[^?]*\/admin\/devices/, mk(200, {devices: []})], [/radar-notify[^?]*\/ovr/, json({hide: ['https://x.example/gizli-haber'], pin: [], src: []})]], ...ADM, ls: LS_KEY}, async ({page}) => {
      await page.waitForSelector('#admBody .adm-k', {timeout: 8000});
      const need = async (sec, keys) => { await tab(page, sec); const t = await page.locator('#admBody').textContent(); for (const k of keys) expect(t.includes(k), `eksik (${sec}): ${k} · ${t.slice(0, 80)}`); };
      await need('ozet', ['Trafik yorumu', 'Analizi dışa aktar']);
      await need('trafik', ['Son 14 gün', 'Nereden geldiler', 'Google', 'Ülke', 'Dönüş', 'Dün de gelenler', 'Nereden başladılar', 'Ana Sayfa → Tarama']);
      await need('icerik', ['Kişiselleştirme (bugün)', 'Kişiselleştiren', '1 / 3', 'Kapatılan sekmeler', 'Nabız', 'Dalga', 'Kapatılan piyasa satırları', 'Bitcoin', 'Dolar', 'Günün Analizi kapalı', 'Sade', 'En çok açılan kaynaklar', 'BBC Türkçe', 'Özellik kullanımı', 'Tema değiştirdi', 'Herkesten gizlenen haberler (1)', 'gizli-haber', 'Duyuru bandı']);
      await need('ziyaret', ['DE', 'İz: Ana Sayfa → Tarama', '2 oturum (300 sn, 340 sn)']);
      expect(await page.locator('#admBody img').count() === 0 && await page.evaluate(() => !window.__pwn2), 'kaynak adındaki HTML işlendi (XSS)');
      await tab(page, 'ozet');
      const rd = async dl => { const p = await dl.path(); return (await import('fs')).readFileSync(p, 'utf8'); };
      let [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-adm-exp="md"]').click()]);
      const md = await rd(dl);
      expect(/\.md$/.test(dl.suggestedFilename()) && /# RADAR kullanım raporu/.test(md) && /## Son 14 gün/.test(md) && /Ziyaretçi A/.test(md) && /iz: Ana Sayfa → Tarama/.test(md), 'md raporu eksik: ' + md.slice(0, 200));
      expect(!/rich0001|rich0002/.test(md), 'md raporunda kimlik var');
      [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-adm-exp="json"]').click()]);
      const js = JSON.parse(await rd(dl));
      expect(js.ozet.ziyaretci === 3 && js.kisisellestirme && js.kisisellestirme.kisisellestiren === 1 && js.son_14_gun.length === 14 && js.ziyaretciler[0].etiket === 'Ziyaretçi A' && !JSON.stringify(js).match(/rich000/), 'json eksik/kimlikli');
    });
  }
}, {
  name: 'yönetici sayfası: adres #trafik doğrudan o sekmeyi açar; sekmeler arası geçiş ve aktif işaret',
  run: async c => {
    await withPage(c, {...opts(true), path: 'admin.html#trafik', wait: '#admBody', ls: LS_KEY}, async ({page}) => {
      await page.waitForSelector('#admBody .adm-c', {timeout: 8000});
      expect(/Nereye bakıldı/.test(await page.locator('#admBody').textContent()) && await page.locator('#admNav a.on').getAttribute('data-sec') === 'trafik', '#trafik açılmadı');
      await tab(page, 'sistem');
      expect(await page.locator('#admNav a.on').getAttribute('data-sec') === 'sistem' && /#sistem$/.test(page.url()), 'sekme geçişi/adres güncellenmedi');
    });
  }
}];

const ANN = {text: 'Bazı kaynaklar geç güncelleniyor <img src=x>', id: 777};
const annMocks = [[/radar-notify[^?]*\/ann(\?|$)/, json(ANN)], [/radar-notify[^?]*\/presence/, json({ok: true})]];
const more = [];
more.push({
  name: 'yönetici girişi: sitede logoya 5 kez dokunmak yönetici sayfasına götürür; anahtar varken Araçlar\'da düğme çıkar; anahtarsızken düğme gizli; sıradan ziyaretçiye sayfa açılmaz',
  run: async c => {
    mk.calls = [];
    await withPage(c, {...opts(true), path: '', wait: 'body'}, async ({page}) => {
      expect(await page.locator('#admOpen').isHidden(), 'anahtarsızken yönetici düğmesi görünüyor');
      await sleep(600);
      expect(!/admin\.html/.test(page.url()), 'sıradan ziyaretçi yönetici sayfasına gitti');
      for (let i = 0; i < 4; i++) await page.locator('.brand:visible, .tbrand:visible, .hlogo:visible').first().click();
      await sleep(300);
      expect(!/admin\.html/.test(page.url()), '4 dokunuşta sayfa açılmamalı');
      await page.locator('.brand:visible, .tbrand:visible, .hlogo:visible').first().click();
      await page.waitForURL(/admin\.html/, {timeout: 6000});
    });
    await withPage(c, {...opts(true), path: '', wait: 'body', ls: LS_KEY}, async ({page}) => {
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
    await withPage(c, {mocks: m, ...ADM}, async ({page}) => {
      await page.fill('#admKey', 'qwer-ty23'); await page.locator('[data-adm-login]').click();
      await page.waitForSelector('#admBody .adm-k', {timeout: 8000});
      expect(rd.length === 1 && /"code":"qwer-ty23"/.test(rd[0]) && /"label":"[^"]+"/.test(rd[0]), 'kod gönderilmedi: ' + rd[0]);
      expect(await page.evaluate(() => localStorage.getItem('radar_admin')) === TOK, 'belirteç saklanmadı');
      expect(mk.calls.length >= 1 && mk.calls.every(x => x.key === TOK), 'sonraki istekler belirteçle gitmedi');
      await tab(page, 'sistem');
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
    await withPage(c, {mocks: [[/radar-notify[^?]*\/admin\/redeem/, {status: 401, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: '{"error":"x"}'}], [/radar-notify[^?]*\/presence/, json({ok: true})]], ...ADM}, async ({page}) => {
      await page.fill('#admKey', 'QWER-TY23'); await page.locator('[data-adm-login]').click();
      await sleep(1200);
      expect(await page.evaluate(() => localStorage.getItem('radar_admin')) === null && await page.locator('#admBody .adm-k').count() === 0, 'yanlış kodla giriş oldu');
    });
  },
});
export default [...MAIN, ...more];
