// 16) Önizleme (Yeni Tarama görünümü): yalnız yönetici cihazında; varsayılan kapalı; yönetici panelinden açılıp kapanır; normal ziyaretçi anahtar kaydetmiş olsa bile görmez.
import {withPage, expect, json, view} from './lib.mjs';

const KEY = 'test-yonetici-anahtari-1';
const STATS = {day: '20261204', health: {}, hist: [], users: []};
const mocks = [[/radar-notify[^?]*\/admin\/stats/, json(STATS)], [/radar-notify[^?]*\/admin\/devices/, json({devices: []})]];

export default [{
  name: 'önizleme: normal ziyaretçide kapalı (anahtar kaydedilmiş olsa bile); ⚙️ düğmesi görünmez',
  run: c => withPage(c, {ls: {radar_pv_tarama: 1}}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    const r = await page.evaluate(() => ({hid: document.querySelector('#radBox').hidden, ui2: document.body.classList.contains('ui2'), adm: [...document.querySelectorAll('.admtop')].some(b => b.offsetParent !== null)}));
    expect(r.hid === true && r.ui2 === false && r.adm === false, 'normal ziyaretçi görüyor: ' + JSON.stringify(r));
  }),
}, {
  name: 'önizleme: yönetici cihazında anahtar açıksa radar kutusu, ≤12 nokta, taşma yok; nokta haberi açar; kategori seçince gizlenir',
  run: c => withPage(c, {mocks, ls: {radar_admin: KEY, radar_pv_tarama: 1}}, async ({page}) => {
    await page.waitForSelector('#radBox:not([hidden]) .rdb', {timeout: 8000});
    const r = await page.evaluate(() => {
      const b = document.querySelector('#radBox'), w = document.documentElement.clientWidth, br = b.getBoundingClientRect();
      return {n: b.querySelectorAll('.rdb').length, txt: b.innerText, r: br.right, w, sw: document.documentElement.scrollWidth, ui2: document.body.classList.contains('ui2')};
    });
    expect(r.ui2, 'gövde sınıfı yok');
    expect(r.n >= 1 && r.n <= 12, 'nokta sayısı: ' + r.n);
    expect(/CANLI RADAR/.test(r.txt) && /Toplam sinyal\s*\d+/.test(r.txt), 'istatistik eksik: ' + r.txt);
    expect(r.r <= r.w + 1 && r.sw <= r.w + 1, 'yatay taşma: ' + JSON.stringify(r));
    await page.locator('#radBox .rdb').first().dispatchEvent('click');
    await page.waitForSelector('.modal.on', {timeout: 5000});
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelectorAll('#cats .cat')[1].click());
    await page.waitForFunction(() => document.querySelector('#radBox').hidden, null, {timeout: 5000});
  }),
}, {
  name: 'önizleme: ⚙️ düğmesi paneli açar; panelden anahtar açılıp kapanınca radar kutusu gelir/gider',
  run: c => withPage(c, {mocks, ls: {radar_admin: KEY}}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    expect(await page.evaluate(() => document.querySelector('#radBox').hidden), 'varsayılan açık');
    await page.locator('.admtop').filter({visible: true}).first().click();
    await page.waitForSelector('#mAdmin.on [data-pv="tarama"]', {timeout: 8000});
    await page.locator('[data-pv="tarama"]').click();
    expect(await page.evaluate(() => localStorage.getItem('radar_pv_tarama')) === '1', 'ayar kaydedilmedi');
    await page.keyboard.press('Escape');
    await page.evaluate(() => { document.querySelector('#mAdmin').classList.remove('on'); document.body.classList.remove('lock'); });
    await page.waitForSelector('#radBox:not([hidden])', {timeout: 5000});
    await page.evaluate(() => { document.querySelector('#mAdmin').classList.add('on'); });
    await page.locator('[data-pv="tarama"]').click();
    await page.evaluate(() => document.querySelector('#mAdmin').classList.remove('on'));
    await page.waitForFunction(() => document.querySelector('#radBox').hidden, null, {timeout: 5000});
  }),
}, {
  name: 'önizleme: haber penceresi + yeni tema yalnız yönetici cihazında sınıf alır; normal ziyaretçide almaz; yatay taşma yok',
  run: async c => {
    await withPage(c, {mocks, ls: {radar_admin: KEY, radar_pv_haber: 1, radar_pv_tema: 1}}, async ({page}) => {
      await page.waitForSelector('#newsGrid .nc');
      expect(await page.evaluate(() => document.body.classList.contains('pvh') && document.body.classList.contains('pvt')), 'yönetici cihazında sınıflar yok');
      await page.locator('#newsGrid .nc').first().click();
      await page.waitForSelector('#mNews.on', {timeout: 5000});
      const r = await page.evaluate(() => ({sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth, link: document.querySelector('#nLink').getBoundingClientRect().bottom, h: innerHeight}));
      expect(r.sw <= r.w + 1, 'yatay taşma: ' + JSON.stringify(r));
      expect(r.link <= r.h + 1, 'Kaynakta oku düğmesi ekran dışında: ' + JSON.stringify(r));
    });
    await withPage(c, {ls: {radar_pv_haber: 1, radar_pv_tema: 1}}, async ({page}) => {
      await page.waitForSelector('#newsGrid .nc');
      expect(await page.evaluate(() => !document.body.classList.contains('pvh') && !document.body.classList.contains('pvt')), 'normal ziyaretçi önizleme sınıfı aldı');
    });
  },
}, {
  name: 'önizleme haber penceresi: eylem çubuğu ekranda sabit; ⋯ ikincil düğmeleri açar; Aa yazı boyutunu döndürür',
  run: c => withPage(c, {mocks, ls: {radar_admin: KEY, radar_pv_haber: 1}}, async ({page}) => {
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
  name: 'önizleme sekme düzenleri: yalnız yönetici cihazında pvs sınıfı; 5 sekmede yatay taşma yok; dokunma alanı ≥44px; Kasa başlıkları katlanır',
  run: async c => {
    await withPage(c, {ls: {radar_pv_sekme: 1}}, async ({page}) => {
      await page.waitForSelector('#newsGrid .nc');
      expect(await page.evaluate(() => !document.body.classList.contains('pvs') && !document.querySelector('#v-saved h3[data-pvf]')), 'normal ziyaretçi sekme önizlemesi aldı');
    });
    await withPage(c, {mocks, ls: {radar_admin: KEY, radar_pv_sekme: 1}}, async ({page}) => {
      await page.waitForSelector('#newsGrid .nc');
      expect(await page.evaluate(() => document.body.classList.contains('pvs')), 'yönetici cihazında pvs yok');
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
    });
  },
}, {
  name: 'önizleme sekme düzenleri: kategori çipi ve modal kapatma düğmesi ≥44px; arama paleti açılır; taşma yok',
  run: c => withPage(c, {mocks, ls: {radar_admin: KEY, radar_pv_sekme: 1}}, async ({page}) => {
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
  name: 'önizleme cam: normal ziyaretçide yok; yönetici cihazında pvg sınıfı, kenar çubuğu daralır/genişler ve durum saklanır; taşma yok',
  run: async c => {
    await withPage(c, {ls: {radar_pv_cam: 1}}, async ({page}) => {
      await page.waitForSelector('#newsGrid .nc');
      expect(await page.evaluate(() => !document.body.classList.contains('pvg') && !document.querySelector('.pvgtg')), 'normal ziyaretçi cam önizlemesi aldı');
    });
    await withPage(c, {mocks, ls: {radar_admin: KEY, radar_pv_cam: 1}}, async ({page}) => {
      await page.waitForSelector('#newsGrid .nc');
      expect(await page.evaluate(() => document.body.classList.contains('pvg') && !!document.querySelector('.pvgtg')), 'yönetici cihazında pvg/düğme yok');
      const mob = await page.evaluate(() => innerWidth <= 900);
      if (!mob) {
        await page.click('.pvgtg');
        expect(await page.evaluate(() => document.body.classList.contains('pvgmini') && localStorage.getItem('radar_pvg_mini') === 'true'), 'daralmadı/saklanmadı');
        const t = await page.evaluate(() => document.querySelector('#sideNav .nav-i').title);
        expect(t === 'Tarama', 'daralmış şeritte etiket (title) yok: ' + t);
        await page.click('.pvgtg');
        expect(await page.evaluate(() => !document.body.classList.contains('pvgmini')), 'genişlemedi');
      }
      const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(sw[0] <= sw[1] + 1, 'yatay taşma: ' + sw);
    });
  },
}, {
  name: 'önizleme cam menü: PC kenar çubuğunda kategori akordeonu + Görünüm alt sayfası (tema değişir, geri döner); mobilde ⚡ düğmesi (tema düğmesinin yerine) şerit → genişleyen panel; alt sayfalar, sekme seçme, Esc; normal ziyaretçide yok',
  run: async c => {
    await withPage(c, {ls: {radar_pv_cam: 1}}, async ({page}) => {
      await page.waitForSelector('#newsGrid .nc');
      expect(await page.evaluate(() => !document.querySelector('#pvgSheet') && !document.querySelector('.pvgm')), 'normal ziyaretçide cam menü var');
    });
    await withPage(c, {mocks, ls: {radar_admin: KEY, radar_pv_cam: 1}}, async ({page}) => {
      await page.waitForSelector('#newsGrid .nc');
      const mob = await page.evaluate(() => innerWidth <= 900);
      if (!mob) {
        const scope = '.side';
        await page.click(scope + ' [data-pva=cats]');
        expect(await page.evaluate(s => document.querySelectorAll(s + ' .pvgcats .pvgsubit').length, scope) >= 2, 'kategori listesi boş');
        await page.click(scope + ' [data-pva=look]');
        await page.click(scope + ' [data-pva=theme][data-val=light]');
        expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme')) === 'light', 'tema değişmedi');
        await page.click(scope + ' [data-pva=back]');
        expect(await page.evaluate(s => !document.querySelector(s + ' .pvgmain').hidden, scope), 'geri dönmedi');
      } else {
        expect(await page.evaluate(() => getComputedStyle(document.querySelector('#btnThemeM')).display === 'none' && getComputedStyle(document.querySelector('#pvgBtn')).display !== 'none'), 'tema düğmesi gizlenmedi / ⚡ düğmesi yok');
        const lay = await page.evaluate(() => { const r = s => { const e = document.querySelector(s); return e && e.offsetParent !== null ? e.getBoundingClientRect() : null; }, ids = ['#pvgBtn', '#btnRefreshM', '#calW', '#btnPaletteM'].map(r), br = r('.tbrand'), mp = r('.mpill'); return {tab: getComputedStyle(document.querySelector('#tabbar')).display, xs: ids.map(b => b && Math.round(b.left)), brand: br && Math.round(br.left), pill: mp && Math.round(mp.left)}; });
        expect(lay.tab === 'none', 'alt sekme çubuğu hâlâ görünüyor');
        expect(lay.xs.every(x => x != null) && lay.xs.every((x, i) => i === 0 || x > lay.xs[i - 1]), 'üst çubuk sırası ⚡ → yenile → takvim → arama değil: ' + JSON.stringify(lay.xs));
        expect(lay.brand > lay.pill, 'RADAR yazısı sağda, panel solda değil: ' + JSON.stringify(lay));
        await page.click('#pvgBtn');
        await page.waitForSelector('.pvgp:not([hidden])[data-s=rail]');
        expect(await page.evaluate(() => document.querySelectorAll('.pvgrl .pvgrb').length >= 9), 'şerit düğmeleri eksik');
        await page.click('.pvgrl [data-pvq=expand]');
        await page.waitForSelector('.pvgp[data-s=full] .pvgfl .pvgq[data-v=market]', {state: 'visible'});
        await page.click('.pvgfl .pvgq[data-v=wx]');
        await page.waitForSelector('.pvgfl [data-pg=wx]:not([hidden])');
        await page.click('.pvgfl [data-pg=wx] .pvgback');
        await page.waitForSelector('.pvgfl [data-pg=main]:not([hidden])');
        await page.click('.pvgfl [data-pvq=pg][data-v=look]');
        await page.click('.pvgfl [data-pg=look] [data-pvq=theme][data-val=light]');
        expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme')) === 'light', 'tema değişmedi');
        await page.click('.pvgfl [data-pg=look] .pvgback');
        await page.click('.pvgfl [data-pvq=cats]');
        expect(await page.evaluate(() => document.querySelectorAll('.pvgfl .pvgcats .pvgsubit').length >= 2), 'kategori listesi boş');
        await page.click('.pvgfl .pvgq[data-pvq=view][data-v=market]');
        await page.waitForFunction(() => document.querySelector('.pvgp').hidden && document.querySelector('#v-market').classList.contains('on'), null, {timeout: 5000});
        await page.click('#pvgBtn'); await page.waitForSelector('.pvgp:not([hidden])');
        await page.keyboard.press('Escape');
        expect(await page.evaluate(() => document.querySelector('.pvgp').hidden), 'Esc kapatmadı');
      }
      const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(sw[0] <= sw[1] + 1, 'yatay taşma: ' + sw);
    });
  },
}];
