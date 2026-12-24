// 5) Service Worker yeni sürüm: sw.js'de radar-vN değişince bant (#swBar) çıkar, sayfa kendiliğinden yenilenmez;
// "Yenile" → sayfa yenilenir, yeni SW devralır. Site geçici dizine kopyalanır (repo dosyası değişmez).
import fs from 'fs';
import os from 'os';
import path from 'path';
import {ROOT, serve, open, expect, sleep} from './lib.mjs';

function copySite() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-sw-'));
  for (const f of fs.readdirSync(ROOT)) {
    const s = path.join(ROOT, f);
    if (fs.statSync(s).isFile() && /\.(html|js|css|json|png|svg|xml|ico)$/.test(f)) fs.copyFileSync(s, path.join(tmp, f));
  }
  if (fs.existsSync(path.join(ROOT, 'js'))) fs.cpSync(path.join(ROOT, 'js'), path.join(tmp, 'js'), {recursive: true});
  return tmp;
}

export default [{
  name: 'ilk kurulumdan hemen sonra çevrimdışı açılış: kabukta tüm modüller var, uygulama başlar',
  run: async ({browser, profile}) => {
    const dir = copySite();
    const srv = await serve(dir);
    const h = await open(browser, profile, {base: srv.url, sw: true, path: ''});
    const {page} = h;
    let closed = false;
    try {
      await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, {timeout: 15000});
      // sayfanın istediği her modül/stil, aynı ?v= adresiyle önbellekte olmalı
      const eksik = await page.evaluate(async () => {
        const c = await caches.open((await caches.keys())[0]);
        const urls = performance.getEntriesByType('resource').map(e => e.name).filter(u => u.startsWith(location.origin) && /\.(js|css)\?v=/.test(u) && !/admin/.test(u));
        const out = [];
        for (const u of urls) if (!(await c.match(u))) out.push(u.replace(location.origin, ''));
        return out;
      });
      expect(!eksik.length, 'kabukta eksik: ' + eksik.join(', '));
      // paylaşım sayfasına gitmek çevrimdışı açılış sayfasının üstüne yazmamalı
      fs.mkdirSync(path.join(dir, 's')); fs.writeFileSync(path.join(dir, 's', 'x.html'), '<!doctype html><title>paylasim</title>');
      await page.goto(srv.url + 's/x.html'); await page.goto(srv.url);
      await srv.close(); closed = true;
      await page.reload();
      await page.waitForSelector('#v-home.on', {timeout: 10000});
    } finally {
      await h.close();
      if (!closed) await srv.close();
      fs.rmSync(dir, {recursive: true, force: true});
    }
  },
}, {
  name: 'yeni sürüm bandı + Yenile ile devralma',
  run: async ({browser, profile}) => {
    const dir = copySite();
    const srv = await serve(dir);
    const h = await open(browser, profile, {base: srv.url, sw: true});
    const {page} = h;
    try {
      await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, {timeout: 15000});
      const v0 = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8').match(/radar-v\d+/)[0];
      expect(await page.locator('#swBar').isHidden(), 'ilk açılışta bant görünüyor');
      fs.writeFileSync(path.join(dir, 'sw.js'), fs.readFileSync(path.join(dir, 'sw.js'), 'utf8').replace(v0, 'radar-v99999'));
      await page.evaluate(() => { window.__mark = 1; return navigator.serviceWorker.getRegistration().then(r => r.update()); });
      await page.waitForSelector('#swBar', {state: 'visible', timeout: 15000});
      await sleep(1500);
      expect(await page.evaluate(() => window.__mark === 1), 'sayfa kendiliğinden yenilendi');
      const nav = page.waitForEvent('load', {timeout: 15000});
      await page.click('#swReload');
      await nav;
      expect(await page.evaluate(() => window.__mark === undefined), '"Yenile" sayfayı yenilemedi');
      await page.waitForFunction(() => caches.keys().then(k => k.includes('radar-v99999')), null, {timeout: 10000});
      const keys = await page.evaluate(() => caches.keys());
      expect(!keys.includes(v0), 'eski önbellek silinmedi: ' + keys.join(','));
      expect(!h.errors.length, 'sayfa hatası: ' + h.errors.join(' | '));
    } finally {
      await h.close();
      await srv.close();
      fs.rmSync(dir, {recursive: true, force: true});
    }
  },
}];
