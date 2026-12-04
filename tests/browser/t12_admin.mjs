// 12) Gizli yönetici paneli (#admin): anahtar ister, bu cihazda saklar, verileri gösterir, işaretleme isteği yollar; yanlış anahtar silinir; HTML basılmaz.
import {withPage, expect, sleep, json} from './lib.mjs';

const KEY = 'test-yonetici-anahtari-1';
const STATS = {day: '20261204', hist: [{d: '20261203', v: 4, sec: 900, op: 10}, {d: '20261204', v: 5, sec: 1200, op: 20}], users: [
  {id: 'abcd1234', sec: 1260, ses: 2, op: 9, rd: 7, tab: {feed: 900, market: 360}, h: (1 << 20) | (1 << 21), dv: 'm', mark: ''},
  {id: '"><img src=x onerror=window.__pwn=1>', sec: 600, op: 3, tab: {feed: 600}, h: 1 << 12, dv: 'd', mark: ''},
  {id: 'bot00001', sec: 5, op: 0, tab: {}, h: 0, dv: 'd', mark: 'skip'}]};
const mk = (status, body) => (route, u, req) => { mk.calls.push({u, key: req.headers()['x-admin-key'], body: req.postData()}); return route.fulfill({status, contentType: 'application/json', headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}, body: JSON.stringify(body)}); };
mk.calls = [];
const opts = ok => ({mocks: [[/radar-notify[^?]*\/admin\/stats/, ok ? mk(200, STATS) : mk(401, {error: 'anahtar yanlış'})], [/radar-notify[^?]*\/admin\/mark/, mk(200, {ok: true})], [/radar-notify[^?]*\/presence/, json({ok: true})]], path: '#admin'});

export default [{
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
}];
