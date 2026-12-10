// 15) Yönetici modu: giriş yapılan cihazda kalıcı, kartlarda gizle/sabitle/kaynak araçları, çubuktan çıkış.
// Sıradan ziyaretçi: yönetici kodu hiç indirilmez, araç yok; ama sunucudaki müdahaleler (gizli/sabit/kaynak) herkese uygulanır.
import {withPage, expect, sleep, json, view, NEWS} from './lib.mjs';

const KEY = 'test-yonetici-anahtari-1';
const it = NEWS.items;
const L0 = it[0].link, LP = it[it.length - 1].link, SRC = it.find(x => x.source !== it[0].source).source;
const calls = [];
const cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'};
const ovrBody = {hide: [L0], pin: [], src: []};
const mocks = [
  [/radar-notify[^?]*\/admin\/stats/, (r, u, q) => r.fulfill({status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({day: '20261204', users: [], hist: [], health: {}})})],
  [/radar-notify[^?]*\/admin\/mark/, json({ok: true})],
  [/radar-notify[^?]*\/admin\/ovr/, (r, u, q) => { calls.push({u, key: q.headers()['x-admin-key'], body: q.postData()}); return r.fulfill({status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(ovrBody)}); }],
  [/radar-notify[^?]*\/ovr(\?|$)/, json({hide: [], pin: [], src: []})],
  [/radar-notify[^?]*\/presence/, json({ok: true})],
];
const adminLs = {radar_admin: KEY, radar_admin_on: 1, radar_admin_me: 1};

export default [{
  name: 'yönetici modu: kalıcı çubuk + kart araçları; Gizle isteği anahtarla gider, kart soluk kalır ve "Geri getir" çıkar; çıkış modu kapatır',
  run: async c => {
    calls.length = 0;
    await withPage(c, {mocks, ls: adminLs}, async ({page}) => {
      await page.waitForSelector('#admBar', {timeout: 8000});
      await page.waitForSelector('#newsGrid .nc .admt');
      const first = page.locator('#newsGrid .nc').first(), link = await first.getAttribute('data-link');
      await first.locator('[data-adm-op="hide"]').click();
      await sleep(400);
      expect(calls.length === 1 && calls[0].key === KEY && /"op":"hide"/.test(calls[0].body) && calls[0].body.includes(JSON.stringify(link).slice(1, 40)), 'gizle isteği yanlış: ' + JSON.stringify(calls));
      expect(await page.locator('#mNews.on').count() === 0, 'araç düğmesi haber modalını açtı');
      // sunucu yanıtı (hide: [L0]) uygulanır: L0 kartı soluk ve "Geri getir"
      const dim = page.locator('#newsGrid .nc.admh');
      expect(await dim.count() >= 1, 'gizli kart soluk işaretlenmedi');
      expect(/Geri getir/.test(await dim.first().locator('.admt').innerText()), '"Geri getir" düğmesi yok');
      // mod yenilemede de açık
      await page.reload(); await page.waitForSelector('#v-home.on'); await view(page, 'feed'); await page.waitForSelector('#admBar', {timeout: 8000});
      // çubuk → çıkış
      await page.locator('#admBar [data-b="t"]').click();
      await page.locator('#admBar [data-b="x"]').click();
      expect(await page.locator('#admBar').count() === 0 && await page.locator('#newsGrid .admt').count() === 0, 'çıkış sonrası araçlar kaldı');
      expect(await page.evaluate(() => localStorage.getItem('radar_admin_on')) === '0', 'mod kapatılmadı');
      expect(await page.evaluate(() => localStorage.getItem('radar_admin')) !== null, 'çıkış anahtarı silmemeli (yalnız modu kapatır)');
    });
  },
}, {
  name: 'sıradan ziyaretçi: yönetici kodu indirilmez, araç yok; sunucudaki gizli haber/kaynak çıkmaz, sabitlenen en üstte',
  run: async c => {
    const pub = {hide: [L0], pin: [LP], src: [SRC]};
    const m = [[/radar-notify[^?]*\/ovr(\?|$)/, json(pub)], [/radar-notify[^?]*\/presence/, json({ok: true})]];
    await withPage(c, {mocks: m}, async ({page}) => {
      await page.waitForSelector('#newsGrid .nc');
      await sleep(800);
      const r = await page.evaluate(([l0, lp, src]) => ({
        hidden: !!document.querySelector('[data-link="' + l0 + '"]'),
        first: document.querySelector('#newsGrid .nc').dataset.link === lp,
        srcShown: [...document.querySelectorAll('#newsGrid .nc .src')].some(e => e.textContent === src),
        tools: document.querySelectorAll('.admt,#admBar').length,
        loaded: performance.getEntriesByType('resource').some(e => /\/js\/admin\.js/.test(e.name)),
      }), [L0, LP, SRC]);
      expect(!r.hidden, 'herkesten gizlenen haber göründü');
      expect(r.first, 'sabitlenen haber en üstte değil');
      expect(!r.srcShown, 'gizlenen kaynağın haberi göründü');
      expect(r.tools === 0, 'sıradan ziyaretçide yönetici araçları var');
      expect(!r.loaded, 'sıradan ziyaretçiye yönetici kodu indirildi');
    });
  },
}];
