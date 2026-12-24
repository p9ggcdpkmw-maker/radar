// 2) Kategori + arama: her kategori yalnız kendi haberlerini gösterir (burç: 12 burç kartı); Ctrl+K paleti sonuç bulur.
import {withPage, expect, NEWS, sleep} from './lib.mjs';

const COUNT = {};
for (const it of NEWS.items) COUNT[it.catId] = (COUNT[it.catId] || 0) + 1;

export default [{
  name: 'kategori düğmeleri + Ctrl+K arama',
  run: c => withPage(c, {}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    const all = await page.locator('#newsGrid .nc').count();
    const cats = await page.$$eval('#cats [data-cat]', a => a.map(e => e.dataset.cat));
    expect(cats.includes('oyun') && cats.includes('burc'), 'oyun/burç düğmesi yok: ' + cats.join(','));
    for (const k of cats) {
      if (k === 'all') continue;
      await page.locator(`#cats [data-cat="${k}"]`).click();
      await sleep(150);
      if (k === 'burc') {
        const hz = await page.locator('#newsGrid .hz').count();
        expect(hz === 12, `burç kartı ${hz} ≠ 12`);
        continue;
      }
      const n = await page.locator('#newsGrid .nc').count();
      const exp = Math.min(24, COUNT[k] || 0);
      expect(n === exp, `${k}: kart ${n}, beklenen ${exp}`);
      const hrefs = await page.$$eval('#newsGrid .nc', a => a.map(e => e.dataset.link || (e.querySelector('a[href^="http"]') || {}).href || ''));
      const bad = hrefs.filter(h => h && !NEWS.items.some(i => i.catId === k && i.link === h));
      expect(!bad.length, `${k}: başka kategoriden kart: ${bad[0]}`);
    }
    await page.locator('#cats [data-cat="all"]').click();
    await sleep(150);
    expect(await page.locator('#newsGrid .nc').count() === all, 'Tümü\'ne dönünce kart sayısı değişti');
    // Ctrl+K arama
    await page.keyboard.press('Control+k');
    await page.waitForSelector('#palette.on', {timeout: 3000});
    const word = NEWS.items[0].title.split(/\s+/).map(w => w.split(/['’]/)[0].replace(/[^\wçğıöşüÇĞİÖŞÜ]/g, '')).find(w => w.length >= 5);
    await page.fill('#paIn', word);
    await sleep(300);
    const res = await page.locator('#paList > *').count();
    expect(res >= 1, `palet "${word}" için sonuç yok`);
    const txt = (await page.locator('#paList').innerText()).toLocaleLowerCase('tr');
    expect(txt.includes(word.toLocaleLowerCase('tr')), 'palet sonucu aranan kelimeyi içermiyor');
    await page.keyboard.press('Escape');
  }),
}];
