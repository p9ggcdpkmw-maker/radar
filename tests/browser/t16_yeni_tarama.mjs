// 16) Yeni görünüm (tarama kartları, haber penceresi, akış, tema, sekme düzenleri, PC cam kenar çubuğu): onaylandı, herkese açık (util.js LIVE).
// Radar kutusu kaldırıldı; cam çubuğu yalnız PC'de; yeni Ana Sayfa hâlâ yalnız yönetici önizlemesi (t17).
import {withPage, expect, json, view} from './lib.mjs';

const KEY = 'test-yonetici-anahtari-1';
const STATS = {day: '20261204', health: {}, hist: [], users: []};
const mocks = [[/radar-notify[^?]*\/admin\/stats/, json(STATS)], [/radar-notify[^?]*\/admin\/devices/, json({devices: []})]];

export default [{
  name: 'yeni görünüm herkese açık: sınıflar yönetici anahtarı olmadan da var; radar kutusu yok; ⚙️ düğmesi görünmez; Ana Sayfa önizlemesi kapalı',
  run: c => withPage(c, {}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    const r = await page.evaluate(() => ({ui2: document.body.classList.contains('ui2'), pvh: document.body.classList.contains('pvh'), pvt: document.body.classList.contains('pvt'), pva: document.body.classList.contains('pva'), pvs: document.body.classList.contains('pvs'),
      pvg: document.body.classList.contains('pvg'), pvn: document.body.classList.contains('pvn'), rad: !!document.querySelector('#radBox'), adm: [...document.querySelectorAll('.admtop')].some(b => b.offsetParent !== null), home: !!document.querySelector('#v-home'), mob: innerWidth <= 900, btn: !!document.querySelector('#pvgBtn,.pvgp,.pvgscrim')}));
    expect(r.ui2 && r.pvh && r.pvt && r.pva && r.pvs && !r.rad && !r.adm && !r.pvn && !r.home, 'canlı sınıflar: ' + JSON.stringify(r));
    expect(r.pvg === !r.mob && !r.btn, 'cam çubuğu yalnız PC\'de olmalı: ' + JSON.stringify(r));
  }),
}, {
  name: 'yönetici paneli: yalnız Ana Sayfa önizlemesi listelenir; anahtar kaydedilir',
  run: c => withPage(c, {mocks, ls: {radar_admin: KEY}}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    await page.locator('.admtop').filter({visible: true}).first().click();
    await page.waitForSelector('#mAdmin.on [data-pv="ana"]', {timeout: 8000});
    expect(await page.evaluate(() => [...document.querySelectorAll('#mAdmin [data-pv]')].map(b => b.dataset.pv).join()) === 'ana', 'panelde yalnız ana olmalı');
    await page.locator('[data-pv="ana"]').click();
    expect(await page.evaluate(() => localStorage.getItem('radar_pv_ana')) === '1', 'ayar kaydedilmedi');
  }),
}, {
  name: 'haber penceresi + tema: normal ziyaretçide de var; yatay taşma yok; Kaynakta oku düğmesi ekranda',
  run: c => withPage(c, {mocks}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    await page.locator('#newsGrid .nc').first().click();
    await page.waitForSelector('#mNews.on', {timeout: 5000});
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
    const x = await page.evaluate(() => { const r = document.querySelector('#mNews .mx').getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); });
    expect(x >= 44, 'kapat düğmesi ' + x + 'px');
    await page.keyboard.press('Escape');
    await page.evaluate(() => { document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); document.body.classList.remove('lock'); });
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(sw[0] <= sw[1] + 1, 'yatay taşma: ' + sw);
  }),
}, {
  name: 'cam kenar çubuğu: yalnız PC (herkese açık), daralır/genişler ve durum saklanır; simgeler SVG; mobilde hiç yok (⚡, cam şerit, panel)',
  run: c => withPage(c, {mocks}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    const mob = await page.evaluate(() => innerWidth <= 900);
    if (mob) {
      const r = await page.evaluate(() => ({pvg: document.body.classList.contains('pvg'), tg: !!document.querySelector('.pvgtg'), btn: !!document.querySelector('#pvgBtn,.pvgp,.pvgscrim'), tab: getComputedStyle(document.querySelector('#tabbar')).display, theme: getComputedStyle(document.querySelector('#btnThemeM')).display}));
      expect(!r.pvg && !r.tg && !r.btn && r.tab !== 'none' && r.theme !== 'none', 'mobilde cam kalıntısı: ' + JSON.stringify(r));
    } else {
      expect(await page.evaluate(() => document.body.classList.contains('pvg') && !!document.querySelector('.pvgtg')), 'PC\'de pvg/düğme yok');
      const ic = await page.evaluate(() => [...document.querySelectorAll('#sideNav .nav-i')].map(n => n.firstElementChild && n.firstElementChild.querySelector('svg') ? 1 : 0));
      expect(ic.length >= 6 && ic.every(Boolean), 'kenar çubuğu simgeleri SVG değil: ' + ic);
      await page.click('.pvgtg');
      expect(await page.evaluate(() => document.body.classList.contains('pvgmini') && localStorage.getItem('radar_pvg_mini') === 'true'), 'daralmadı/saklanmadı');
      const t = await page.evaluate(() => document.querySelector('#sideNav .nav-i').title);
      expect(t === 'Tarama', 'daralmış şeritte etiket (title) yok: ' + t);
      await page.click('.pvgtg');
      expect(await page.evaluate(() => !document.body.classList.contains('pvgmini')), 'genişlemedi');
    }
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(sw[0] <= sw[1] + 1, 'yatay taşma: ' + sw);
  }),
}, {
  name: 'cam menü (PC): kategori akordeonu + Görünüm alt sayfası (tema değişir, geri döner)',
  profiles: ['pc'],
  run: c => withPage(c, {mocks}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    const scope = '.side';
    await page.click(scope + ' [data-pva=cats]');
    expect(await page.evaluate(s => document.querySelectorAll(s + ' .pvgcats .pvgsubit').length, scope) >= 2, 'kategori listesi boş');
    await page.click(scope + ' [data-pva=look]');
    await page.click(scope + ' [data-pva=theme][data-val=light]');
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme')) === 'light', 'tema değişmedi');
    await page.click(scope + ' [data-pva=back]');
    expect(await page.evaluate(s => !document.querySelector(s + ' .pvgmain').hidden, scope), 'geri dönmedi');
  }),
}];
