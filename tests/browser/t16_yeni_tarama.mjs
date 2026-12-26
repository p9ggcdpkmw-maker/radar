// 16) Yeni görünüm (tarama kartları, haber penceresi, akış, tema, sekme düzenleri): onaylandı, herkese açık (util.js LIVE).
// Radar kutusu ve cam kenar çubuğu tamamen kaldırıldı; yeni Ana Sayfa hâlâ yalnız yönetici önizlemesi (t17).
import {withPage, expect, json, view} from './lib.mjs';

const KEY = 'test-yonetici-anahtari-1';
const STATS = {day: '20261204', health: {}, hist: [], users: []};
const mocks = [[/radar-notify[^?]*\/admin\/stats/, json(STATS)], [/radar-notify[^?]*\/admin\/devices/, json({devices: []})]];

export default [{
  name: 'tüm pencereler (statik, Ana Sayfa pencereleri, arama) aşağı çekince kapanır',
  profiles: ['mobil'],
  run: c => withPage(c, {mocks, path: ''}, async ({page}) => {
    await page.waitForSelector('#v-home.on');
    await page.waitForSelector('#mPray', {state: 'attached'});
    const sonuc = await page.evaluate(async () => {
      const cek = async el => { const ev = (type, y) => { const t = new Touch({identifier: 1, target: el, clientX: 100, clientY: y}); el.dispatchEvent(new TouchEvent(type, {bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [t], changedTouches: [t]})); };
        ev('touchstart', 200); ev('touchmove', 300); ev('touchmove', 420); ev('touchend', 420); };
      const acik = [];
      for (const m of [...document.querySelectorAll('.modal'), document.querySelector('#palette')]) {
        m.classList.add('on'); m.querySelectorAll('*').forEach(x => { x.scrollTop = 0; });
        const box = m.querySelector('.moc,.pac'); box.scrollTop = 0; await cek(box);
        if (m.classList.contains('on')) acik.push(m.id);
        m.classList.remove('on');
      }
      return {n: document.querySelectorAll('.modal').length, acik};
    });
    expect(sonuc.n >= 12, 'pencere sayısı beklenenden az: ' + sonuc.n);
    expect(!sonuc.acik.length, 'aşağı çekince kapanmayan: ' + sonuc.acik.join(', '));
  }),
}, {
  name: 'haber penceresi: aşağı çekince kapanır; kısa çekme ve içerik kaydırılmışken kapanmaz',
  profiles: ['mobil'],
  run: c => withPage(c, {mocks}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    const ac = async () => { await page.locator('#newsGrid .nc').first().click(); await page.waitForSelector('#mNews.on'); await page.waitForTimeout(350); };
    const cek = (dy, ms) => page.evaluate(async ([dy, ms]) => {
      const el = document.querySelector('#nTitle');
      const ev = (type, y) => { const t = new Touch({identifier: 1, target: el, clientX: 100, clientY: y}); el.dispatchEvent(new TouchEvent(type, {bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [t], changedTouches: [t]})); };
      ev('touchstart', 200); for (let i = 1; i <= 4; i++) { await new Promise(r => setTimeout(r, ms / 4)); ev('touchmove', 200 + dy * i / 4); } ev('touchend', 200 + dy);
    }, [dy, ms]);
    const acik = () => page.locator('#mNews.on').count();
    await ac();
    await cek(60, 500); expect(await acik() === 1, 'kısa ve yavaş çekme kapatmamalı');
    await page.evaluate(() => { const s = document.querySelector('#mNews .mscr'); s.style.maxHeight = '120px'; s.scrollTop = 40; });
    await cek(200, 200); expect(await acik() === 1, 'içerik kaydırılmışken kapanmamalı');
    await page.evaluate(() => { const s = document.querySelector('#mNews .mscr'); s.style.maxHeight = ''; s.scrollTop = 0; });
    await cek(200, 200); expect(await acik() === 0, 'aşağı çekince kapanmadı');
    await ac();
    expect(await page.evaluate(() => !document.querySelector('#mNews .moc').style.transform), 'yeniden açılışta pencere kaymış kaldı');
  }),
}, {
  name: 'yeni görünüm herkese açık: sınıflar yönetici anahtarı olmadan da var; Ana Sayfa kuruldu; radar kutusu ve cam çubuğu yok; ⚙️ düğmesi görünmez',
  run: c => withPage(c, {path: ''}, async ({page}) => {
    await page.waitForSelector('#v-home.on');
    const r = await page.evaluate(() => ({ui2: document.body.classList.contains('ui2'), pvh: document.body.classList.contains('pvh'), pvt: document.body.classList.contains('pvt'), pva: document.body.classList.contains('pva'), pvs: document.body.classList.contains('pvs'),
      pvg: document.body.classList.contains('pvg') || !!document.querySelector('.pvgtg,.pvgm,#pvgBtn,.pvgp,.pvgscrim'), pvn: document.body.classList.contains('pvn'), rad: !!document.querySelector('#radBox'), adm: [...document.querySelectorAll('.admtop')].some(b => b.offsetParent !== null), home: !!document.querySelector('#v-home')}));
    expect(r.ui2 && r.pvh && r.pvt && r.pva && r.pvs && r.pvn && r.home && !r.rad && !r.adm && !r.pvg, 'canlı sınıflar / kaldırılanlar: ' + JSON.stringify(r));
  }),
}, {
  name: 'yönetici paneli: siteden ayrı sayfaya (admin.html) gider; panelde önizleme bölümü yok (hepsi canlıda)',
  run: c => withPage(c, {mocks, ls: {radar_admin: KEY}}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    await page.locator('.admtop').filter({visible: true}).first().click();
    await page.waitForURL(/admin\.html/, {timeout: 8000});
    await page.waitForSelector('#admBody .adm-c', {timeout: 8000});
    expect(await page.evaluate(() => document.querySelectorAll('#admBody [data-pv]').length) === 0, 'panelde önizleme anahtarı kalmamalı');
  }),
}, {
  name: 'haber penceresi + tema: normal ziyaretçide de var; yatay taşma yok; Kaynakta oku düğmesi ekranda',
  run: c => withPage(c, {mocks}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    await page.locator('#newsGrid .nc').first().click();
    await page.waitForSelector('#mNews.on', {timeout: 5000});
    await page.locator('#nLink').scrollIntoViewIfNeeded();   // uzun haberde (çok kaynaklı) pencere içinde kaydırarak ulaşılır
    const r = await page.evaluate(() => ({sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth, link: document.querySelector('#nLink').getBoundingClientRect().bottom, h: innerHeight}));
    expect(r.sw <= r.w + 1, 'yatay taşma: ' + JSON.stringify(r));
    expect(r.link <= r.h + 1, 'Kaynakta oku düğmesi ekran dışında: ' + JSON.stringify(r));
  }),
}, {
  name: 'haber penceresi: eylem çubuğu ekranda sabit; ⋯ Aa ve hız seçimini açar; simgeler küçük; basılı tutunca ipucu',
  run: c => withPage(c, {mocks}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    await page.locator('#newsGrid .nc').first().click();
    await page.waitForSelector('#mNews.on', {timeout: 5000});
    const vis = sel => page.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return e.offsetParent !== null && r.bottom <= innerHeight + 1 && r.top >= 0; }, sel);
    expect(await vis('#nSpeak'), 'Dinle çubuğu görünmüyor');
    for (const id of ['#nSave', '#nShare', '#nRead', '#nHideSrc', '#nFollowSrc', '#nMore']) expect(await vis(id), id + ' ilk ekranda yok');
    const w = await page.evaluate(() => ['#nSpeak', '#nRead', '#nHideSrc', '#nFollowSrc'].map(s => document.querySelector(s).getBoundingClientRect().width));
    expect(w.every(x => x <= 40), 'düğmeler küçük değil: ' + w);
    await page.locator('#nSpeak').dispatchEvent('pointerdown');
    await page.waitForSelector('.nTip', {timeout: 3000});
    expect(/Dinle/.test(await page.locator('.nTip').innerText()), 'ipucu yanlış');
    await page.locator('#nSpeak').dispatchEvent('pointerup');
    await page.waitForFunction(() => !document.querySelector('.nTip'));
    await page.waitForTimeout(120);
    expect(!(await page.evaluate(() => document.querySelector('#nFs').offsetParent !== null)), 'Aa baştan açık');
    await page.click('#nMore');
    expect(await page.evaluate(() => document.querySelector('#nFs').offsetParent !== null), '⋯ Aa düğmesini açmadı');
    expect(await vis('#nSpeak'), 'çubuk açılınca taştı');
    await page.click('#nFs');
    expect(await page.evaluate(() => localStorage.getItem('radar_fs')) === '115', 'Aa boyutu 115 yapmadı');
  }),
}, {
  name: 'modal kapatma düğmesi uzun içerikte kaydırınca da görünür (Site Haritası)',
  run: c => withPage(c, {}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    await page.evaluate(() => document.querySelector('[data-openmap]').click());
    await page.waitForSelector('#mGuide.on');
    await page.evaluate(() => { document.querySelector('#mGuide .moc').scrollTop = 600; });
    const r = await page.evaluate(() => { const b = document.querySelector('#mGuide .mx').getBoundingClientRect(), m = document.querySelector('#mGuide .moc').getBoundingClientRect(); return {top: b.top, mt: m.top, bot: b.bottom, mb: m.bottom}; });
    expect(r.top >= r.mt - 1 && r.bot <= r.mb + 1, 'kapat düğmesi kayboldu: ' + JSON.stringify(r));
  }),
}, {
  name: 'sekme düzenleri herkese açık: 5 sekmede yatay taşma yok; dokunma alanı ≥44px; Kasa başlıkları katlanır',
  run: c => withPage(c, {mocks}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    expect(await page.evaluate(() => document.body.classList.contains('pvs')), 'pvs yok');
    for (const v of ['market', 'scores', 'radio', 'saved', 'menu']) {
      await view(page, v);
      const r = await page.evaluate(() => ({sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth}));
      expect(r.sw <= r.w + 1, v + ' yatay taşma: ' + JSON.stringify(r));
    }
    await view(page, 'market');
    const h = await page.evaluate(() => Math.round(document.querySelector('#mkTabs button').getBoundingClientRect().height));
    expect(h >= 44, 'Nabız sekme düğmesi ' + h + 'px');
    await view(page, 'saved');
    const st = await page.evaluate(() => { const h = [...document.querySelectorAll('#v-saved h3[data-pvf]')].find(x => /Podcast/.test(x.textContent)); return {fold: h.classList.contains('pvfold'), vis: h.nextElementSibling.offsetParent !== null}; });
    expect(st.fold && !st.vis, 'Podcast başlangıçta kapalı olmalı: ' + JSON.stringify(st));
    await page.locator('#v-saved h3[data-pvf]').filter({hasText: 'Podcast'}).click();
    expect(await page.evaluate(() => { const h = [...document.querySelectorAll('#v-saved h3[data-pvf]')].find(x => /Podcast/.test(x.textContent)); return h.nextElementSibling.offsetParent !== null; }), 'Podcast başlığına dokunmak açmadı');
  }),
}, {
  name: 'sekme düzenleri: kategori çipi ve modal kapatma düğmesi ≥44px; taşma yok',
  run: c => withPage(c, {mocks}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    const h = await page.evaluate(() => Math.round(document.querySelector('#cats .cat').getBoundingClientRect().height));
    expect(h >= 44, 'kategori çipi ' + h + 'px');
    await page.locator('#newsGrid .nc').first().click();
    await page.waitForSelector('#mNews.on', {timeout: 5000});
    await page.waitForTimeout(500);
    const x = await page.evaluate(() => { const r = document.querySelector('#mNews .mx').getBoundingClientRect(); return Math.round(Math.min(r.width, r.height) + 16); });
    expect(x >= 44, 'kapat düğmesi ' + x + 'px (görünür + dokunma payı)');
    await page.keyboard.press('Escape');
    await page.evaluate(() => { document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); document.body.classList.remove('lock'); });
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(sw[0] <= sw[1] + 1, 'yatay taşma: ' + sw);
  }),
}];
