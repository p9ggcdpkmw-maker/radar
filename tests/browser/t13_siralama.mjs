// 13) Akış sırası: okunmamış önce; güncel puan = önem − yaşa göre düşüş; önceki ziyaretlerde tepede görülen haber puan kaybeder; yeni oturumda görüldü sayısı artar.
import {withPage, expect, json, NEWS} from './lib.mjs';

const H = 36e5, iso = h => new Date(Date.now() - h * H).toISOString();
const mk = (id, score, ageH) => ({id, nid: id, cat: 'Gündem', catId: 'gundem', title: 'Haber ' + id, source: 'Test', link: 'https://example.com/' + id, pubDate: iso(ageH), summary: 'özet ' + id, score: String(score), tone: 'nötr', ai: {model: 'x'}});
// A: eski ama çok önemli (9, 40 sa → 9−5=4) · B: taze orta (6, 1 sa → ~5,9) · C: taze orta, ikinci (6, 2 sa)
const FEED = () => ({...NEWS, items: [mk('A', 9, 40), mk('B', 6, 1), mk('C', 6, 2), mk('D', 5, 3)]});
const order = page => page.evaluate(() => [...document.querySelectorAll('#newsGrid .nc')].map(e => e.dataset.link.split('/').pop()));
const base = {mocks: [[/news\.json/, (route) => route.fulfill(json(FEED()))]]};

export default [{
  name: 'akış sırası: eski ama yüksek puanlı haber, taze orta puanlının altına iner',
  run: c => withPage(c, base, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    const o = await order(page);
    expect(o.indexOf('B') < o.indexOf('A') && o.indexOf('C') < o.indexOf('A'), 'yaş düşüşü uygulanmadı: ' + o.join(','));
    expect(o.indexOf('B') < o.indexOf('C'), 'eşit puanda yeni olan önce gelmedi: ' + o.join(','));
  }),
}, {
  name: 'akış sırası: önceki ziyaretlerde tepede görülen okunmamış haber aşağı kayar; yeni oturumda görüldü sayısı artar',
  run: async c => {
    await withPage(c, {...base, ls: {radar_seen: {'https://example.com/B': 3}, radar_seen_t: Date.now()}}, async ({page}) => {
      await page.waitForSelector('#newsGrid .nc');
      const o = await order(page);
      expect(o.indexOf('C') < o.indexOf('B'), 'görüldü cezası uygulanmadı: ' + o.join(','));
      const seen = await page.evaluate(() => JSON.parse(localStorage.getItem('radar_seen') || '{}'));
      expect(seen['https://example.com/B'] === 3, 'oturum içinde (30 dk dolmadan) sayaç artmamalı: ' + JSON.stringify(seen));
    });
    await withPage(c, {...base, ls: {radar_seen: {'https://example.com/gone': 2}, radar_seen_t: Date.now() - 40 * 60000}}, async ({page}) => {
      await page.waitForSelector('#newsGrid .nc');
      const seen = await page.evaluate(() => JSON.parse(localStorage.getItem('radar_seen') || '{}'));
      expect(seen['https://example.com/B'] === 1 && seen['https://example.com/C'] === 1, 'yeni oturumda görüldü sayacı artmadı: ' + JSON.stringify(seen));
      expect(!('https://example.com/gone' in seen), 'akıştan kalkan haberin kaydı temizlenmedi');
    });
  },
}, {
  name: '"Yeni" etiketi: son ziyaretten sonra çıkan okunmamış haberde görünür; ilk ziyarette ve eski haberde yok',
  run: async c => {
    await withPage(c, {...base, ls: {radar_seen_t: Date.now() - 5 * H}}, async ({page}) => {
      await page.waitForSelector('#newsGrid .nc');
      const nw = await page.evaluate(() => [...document.querySelectorAll('#newsGrid .nc')].filter(e => e.querySelector('.nwk')).map(e => e.dataset.link.split('/').pop()).sort());
      expect(nw.join() === 'B,C,D', 'Yeni etiketi yanlış haberlerde: ' + nw.join());
    });
    await withPage(c, base, async ({page}) => {
      await page.waitForSelector('#newsGrid .nc');
      expect(await page.locator('#newsGrid .nwk').count() === 0, 'ilk ziyarette Yeni etiketi çıktı');
    });
  },
}];
