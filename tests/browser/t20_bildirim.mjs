// 20) Telefon bildirimi (js/push.js + sw.js): kart yalnız yönetici cihazında; aç/kapat akışı ve sunucuya giden istek; SW gelen bildirimi gösterir.
import fs from 'fs';
import os from 'os';
import path from 'path';
import {ROOT, NEWS, serve, open, view, withPage, expect, sleep, json} from './lib.mjs';

// Tarayıcıda gerçek itme servisi yok: Push API sahte (abonelik nesnesi bellekte), sunucu istekleri route ile yakalanır.
const SAHTE = () => {
  const E = 'https://web.push.apple.com/test'; let sub = null, izin = 'default'; window.__p = {ask: 0};
  const mk = () => ({endpoint: E, toJSON: () => ({endpoint: E, keys: {p256dh: 'p'.repeat(87), auth: 'a'.repeat(22)}}), unsubscribe: async () => { sub = null; return true; }});
  const reg = {update: async () => {}, installing: null, waiting: null, addEventListener() {}, pushManager: {getSubscription: async () => sub, subscribe: async o => { window.__p.key = o.applicationServerKey.length; return (sub = mk()); }}};
  window.__reg = reg;
  Object.defineProperty(navigator, 'serviceWorker', {configurable: true, value: {ready: Promise.resolve(reg), register: async () => reg, getRegistration: async () => reg, addEventListener() {}, controller: null}});
  window.PushManager = function () {};
  window.Notification = class { static get permission() { return izin; } static async requestPermission() { window.__p.ask++; return (izin = window.__red ? 'denied' : 'granted'); } };
};
const KEY = Buffer.alloc(65, 4).toString('base64url');
const MOCKS = [[/radar-notify[^?]*\/push\/key/, json({key: KEY})], [/radar-notify[^?]*\/push\/sub/, json({ok: true, push: 201})]];
const subs = calls => calls.filter(c => /\/push\/sub/.test(c.url) && c.method === 'POST').map(c => JSON.parse(c.body));
const sw = (page, k) => page.locator(`#pushBox [data-push="${k}"]`);

export default [{
  name: 'bildirim kartı normal ziyaretçide görünmez, izin penceresi kendiliğinden çıkmaz',
  run: c => withPage(c, {init: SAHTE, mocks: MOCKS}, async ({page, calls}) => {
    await view(page, 'saved');
    expect(await page.locator('#pushBox').isHidden(), 'kart herkese görünüyor');
    expect(await page.evaluate(() => window.__p.ask) === 0 && !calls.some(x => /\/push\//.test(x.url)), 'dokunmadan istek/izin');
  }),
}, {
  name: 'bildirim: aç → izin + abonelik + deneme; ikinci tür eklenir; kapatınca sunucudan silinir; durum yenilemede kalır',
  run: c => withPage(c, {init: SAHTE, mocks: MOCKS, ls: {radar_admin: 'x'.repeat(48)}}, async ({page, calls}) => {
    await view(page, 'saved');
    await sw(page, 'n').click();
    await page.waitForSelector('#pushBox [data-push="test"]');
    let s = subs(calls);
    expect(s.length === 1 && s[0].n === 1 && s[0].q === 0 && s[0].test === 1 && s[0].sub.endpoint.includes('push.apple.com'), 'ilk istek: ' + JSON.stringify(s));
    expect(await page.evaluate(() => window.__p.key) === 65, 'VAPID anahtarı 65 bayt olmalı');
    await sw(page, 'q').click(); await sleep(300);
    s = subs(calls);
    expect(s.length === 2 && s[1].n === 1 && s[1].q === 1 && !s[1].test, 'ikinci tür: ' + JSON.stringify(s[1]));
    await sw(page, 'n').click(); await sleep(300); await sw(page, 'q').click(); await sleep(300);
    s = subs(calls);
    expect(s.length === 4 && s[3].n === 0 && s[3].q === 0, 'kapatma isteği gitmedi: ' + JSON.stringify(s[3]));
    expect(await page.evaluate(() => navigator.serviceWorker.ready.then(r => r.pushManager.getSubscription())) === null, 'abonelik kalktı mı');
    expect(await sw(page, 'test').count() === 0, 'kapalıyken deneme düğmesi olmamalı');
  }),
}, {
  name: 'bildirim: izin reddedilirse ya da yeni sürüm bekliyorsa abone edilmez, anahtar geri kapanır',
  run: c => withPage(c, {init: SAHTE, mocks: MOCKS, ls: {radar_admin: 'x'.repeat(48)}}, async ({page, calls}) => {
    await view(page, 'saved');
    await page.evaluate(() => { window.__reg.waiting = {}; });
    await sw(page, 'n').click(); await sleep(400);
    expect(!subs(calls).length && await sw(page, 'n').getAttribute('aria-checked') === 'false', 'eski sürümle abone edildi');
    await page.evaluate(() => { window.__reg.waiting = null; window.__red = 1; window.Notification = class { static get permission() { return window.__iz || 'default'; } static async requestPermission() { return (window.__iz = 'denied'); } }; });
    await sw(page, 'q').click(); await sleep(400);
    expect(!subs(calls).length && /Bildirim izni kapalı/.test(await page.locator('#pushBox').innerText()), 'red sonrası yönlendirme yok');
  }),
}, {
  name: 'Service Worker: gelen bildirim gösterilir; dokununca açık sayfada haber açılır',
  run: async ({browser, profile}) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-push-'));
    for (const f of fs.readdirSync(ROOT)) if (/\.(html|js|css|json|png)$/.test(f)) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
    fs.cpSync(path.join(ROOT, 'js'), path.join(dir, 'js'), {recursive: true});
    const nid = NEWS.items.find(i => i.nid).nid;
    // Başsız Chromium bildirim iznini vermiyor: test kopyasında yalnız gösterme adımı kaydedilir, dokunma mesajla tetiklenir; push olayı gerçek (CDP).
    fs.appendFileSync(path.join(dir, 'sw.js'), `
let N=null;self.registration.showNotification=async(t,o)=>{N={title:t,...o,close(){}}};
self.addEventListener('message',e=>{if(e.data==='NE')e.source.postMessage({ne:N&&[N.title,N.body,N.tag]});
if(e.data==='TIKLA'){const v=new Event('notificationclick');v.notification=N;v.waitUntil=p=>p.catch(()=>{});self.dispatchEvent(v)}});`);
    const srv = await serve(dir), h = await open(browser, profile, {base: srv.url, sw: true, path: ''}), {page, ctx} = h;
    try {
      await page.waitForFunction(() => navigator.serviceWorker.controller, null, {timeout: 15000});
      const cdp = await ctx.newCDPSession(page); let id = '';
      cdp.on('ServiceWorker.workerRegistrationUpdated', e => { for (const r of e.registrations) if (!r.isDeleted) id = r.registrationId; });
      await cdp.send('ServiceWorker.enable'); await sleep(400);
      await cdp.send('ServiceWorker.deliverPushMessage', {origin: srv.url.replace(/\/$/, ''), registrationId: id, data: JSON.stringify({t: '📰 Deneme', b: 'metin', u: './?v=feed&news=' + nid, g: 'haber'})});
      await page.evaluate(() => navigator.serviceWorker.addEventListener('message', e => { if (e.data && 'ne' in e.data) window.__ne = e.data.ne; }));
      let n = null;
      for (let i = 0; i < 20 && !n; i++) { await page.evaluate(() => navigator.serviceWorker.controller.postMessage('NE')); await sleep(150); n = await page.evaluate(() => window.__ne); }
      expect(JSON.stringify(n) === JSON.stringify(['📰 Deneme', 'metin', 'haber']), 'bildirim gösterilmedi: ' + JSON.stringify(n));
      await page.evaluate(() => { window.__ayni = 1; navigator.serviceWorker.controller.postMessage('TIKLA'); });
      await page.waitForSelector('#mNews.on', {timeout: 8000});
      expect(await page.evaluate(() => window.__ayni) === 1, 'sayfa yenilendi (radyo kesilirdi)');
      expect(!h.errors.length, 'sayfa hatası: ' + h.errors.join('|'));
    } finally { await h.close(); await srv.close(); fs.rmSync(dir, {recursive: true, force: true}); }
  },
}];
