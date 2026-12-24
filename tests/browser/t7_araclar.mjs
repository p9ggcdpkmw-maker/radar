// 7) Araçlar: masonry PC'de 3 sütun / mobilde tek sütun, taşma yok, PC'de sütun boyları yakın;
// mobilde .mfold başlığı kartı kapatır/açar ve durum yenilemede kalır; details.fold açılınca kart sütun değiştirmez.
import {withPage, view, expect, sleep} from './lib.mjs';

const layout = page => page.evaluate(() => [...document.querySelectorAll('#v-menu .mas')].map(b => {
  const cols = [...b.querySelectorAll(':scope>.mcol')];
  return {n: cols.length, h: cols.map(c => c.getBoundingClientRect().height), items: cols.map(c => c.children.length)};
}));
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const colOf = (page, sel) => page.evaluate(s => { const e = document.querySelector(s), col = e && e.closest('.mcol'); return col ? [...col.parentElement.children].indexOf(col) : -1; }, sel);

export default [{
  name: 'Araçlar iki bölüm: günlük araçlar / ayarlar; seçilen bölüm dışındaki kartlar gizli',
  run: c => withPage(c, {}, async ({page}) => {
    await view(page, 'menu');
    const gor = () => page.evaluate(() => [...document.querySelectorAll('#v-menu [data-mg]')].filter(e => e.offsetParent).map(e => e.dataset.mg));
    let g = await gor();
    expect(g.length >= 5 && g.every(x => x === 'ara'), 'varsayılan günlük araçlar olmalı: ' + g);
    await page.locator('#mnTabs [data-mn="ay"]').click(); await sleep(300);
    g = await gor();
    expect(g.length >= 6 && g.every(x => x === 'ay'), 'ayarlar: ' + g);
    await view(page, 'market'); await view(page, 'menu');
    g = await gor();
    expect(g.every(x => x === 'ara'), 'menüden gelince günlük araçlar açılmalı: ' + g);
  }),
}, {
  name: 'masonry sütunları ve taşma',
  run: c => withPage(c, {}, async ({page}) => {
    await view(page, 'menu');
    await sleep(700);
    const L = await layout(page);
    expect(L.length >= 1, 'masonry kutusu yok');
    const want = c.profile === 'pc' ? 3 : 1;
    const main = L.reduce((a, b) => (b.items.reduce((x, y) => x + y, 0) > a.items.reduce((x, y) => x + y, 0) ? b : a));
    expect(main.n === want, `sütun sayısı ${main.n} ≠ ${want} (${JSON.stringify(L.map(x => x.n))})`);
    expect(await overflow(page) <= 0, 'yatay taşma: ' + await overflow(page) + ' px');
    if (c.profile === 'pc') {
      const hs = main.h, span = Math.max(...hs) - Math.min(...hs);
      expect(span <= 0.35 * Math.max(...hs), `sütun boyları dengesiz: ${hs.map(Math.round).join('/')}`);
    }
  }),
}, {
  name: 'mobil .mfold kapat/aç + yenilemede kalır',
  profiles: ['mobil'],
  run: c => withPage(c, {}, async ({page}) => {
    await view(page, 'menu');
    await sleep(400);
    const card = page.locator('#v-menu .mfold').first();
    const key = await card.getAttribute('data-mk');
    expect(key, '.mfold kart yok');
    const sel = `#v-menu .mfold[data-mk="${key}"]`;
    const closed = () => page.$eval(sel, e => e.classList.contains('mclosed'));
    const before = await closed();
    await page.locator(`${sel} .mh`).first().click({position: {x: 10, y: 8}});
    expect(await closed() !== before, 'başlık tıklaması kartı değiştirmedi');
    await page.reload();
    await page.waitForSelector('#newsGrid', {state: 'attached'});
    await view(page, 'menu');
    expect(await closed() !== before, 'durum yenilemede korunmadı');
    await page.locator(`${sel} .mh`).first().click({position: {x: 10, y: 8}});
    expect(await closed() === before, 'ikinci tıklama geri açmadı');
  }),
}, {
  name: 'details.fold açılınca kart sütun değiştirmez',
  profiles: ['pc'],
  run: c => withPage(c, {}, async ({page}) => {
    await view(page, 'menu');
    await sleep(700);
    // anahtarlar baştan alınır: bölüm değişince kartlar yeniden dizilir, sıra numarası başka karta kayar
    const folds = await page.evaluate(() => [...document.querySelectorAll('#v-menu details.fold')].map(d => [d.dataset.fold, d.dataset.mg]));
    expect(folds.length >= 1, 'details.fold yok');
    for (const [k, mg] of folds) {
      const sel = `#v-menu details.fold[data-fold="${k}"]`;
      await page.locator(`#mnTabs [data-mn="${mg}"]`).click(); await sleep(300);
      const d = page.locator(sel);
      const c0 = await colOf(page, sel);
      await d.locator('summary').first().click();
      await sleep(400);
      const c1 = await colOf(page, sel);
      expect(c0 === c1, `${k}: sütun ${c0} → ${c1}`);
    }
  }),
}];
