// 21) Renk seçimi (Turkuaz / Mercan / Bej): tüm sayfaya uygulanır, yenilemede kalır, açık/koyu ile birlikte çalışır; varsayılan değişmez; paylaşım sayfası da izler.
import {withPage, expect, view, sleep} from './lib.mjs';

const al = page => page.evaluate(() => { const d = document.documentElement, c = getComputedStyle(d); return {renk: d.getAttribute('data-renk'), tema: d.getAttribute('data-theme'), bg: c.getPropertyValue('--bg').trim(), meta: document.querySelector('meta[name=theme-color]').content, ls: localStorage.getItem('radar_renk')}; });
const ayar = async page => { await view(page, 'menu'); await page.locator('#mnTabs [data-mn="ay"]').click(); await page.locator('.rkr .rk').first().scrollIntoViewIfNeeded(); };

export default [{
  name: 'renk: seçim tüm siteye uygulanır ve kalır; sepia düğmesi gizlenir; Turkuaz\'a dönünce eski tema gelir',
  run: c => withPage(c, {ls: {radar_theme_mode: '"sepia"'}}, async ({page}) => {
    let r = await al(page);
    expect(r.renk === null && r.tema === 'sepia' && r.bg === '#F3EAD3' && r.meta === r.bg, 'varsayılan bozuldu: ' + JSON.stringify(r));
    await ayar(page);
    await page.locator('.rkr [data-rk="mercan"]').click();
    r = await al(page);
    expect(r.renk === 'mercan' && r.tema === 'light' && r.bg === '#E3F2F8' && r.meta === r.bg, 'mercan: ' + JSON.stringify(r));
    expect(await page.locator('#themeSeg [data-theme="sepia"]').isHidden(), 'renk seçiliyken sepia görünmemeli');
    expect(await page.locator('.rkr .rk.on').count() === 1 && await page.locator('.rkr [data-rk="mercan"]').getAttribute('aria-pressed') === 'true', 'seçili düğme işaretli değil');
    await page.locator('#themeSeg [data-theme="dark"]').click();
    expect((await al(page)).bg === '#002033', 'mercan koyu uygulanmadı');
    await page.reload(); await page.waitForSelector('#newsGrid', {state: 'attached'});
    r = await al(page);
    expect(r.renk === 'mercan' && r.tema === 'dark', 'yenilemede kalmadı: ' + JSON.stringify(r));
    // üstteki tema düğmesi yalnız açık/koyu arasında gezer
    const sira = [];
    for (let i = 0; i < 3; i++) { await page.evaluate(() => document.querySelector('#btnTheme').click()); sira.push((await al(page)).tema); }
    expect(sira.join() === 'light,dark,light', 'tema düğmesi sırası: ' + sira);
    await ayar(page);
    await page.locator('.rkr [data-rk=""]').click();
    r = await al(page);
    expect(r.renk === null && r.tema === 'light' && r.bg === '#FAF7F2', 'Turkuaz\'a dönmedi: ' + JSON.stringify(r));
  }),
}, {
  name: 'renk: her palette vurgu üstündeki yazı okunur (seçili düğmeler, deprem kutusu); 4.0+ deprem kırmızı',
  run: async c => {
    for (const renk of ['mercan', 'bej']) for (const tema of ['light', 'dark']) await withPage(c, {path: '', ls: {radar_renk: JSON.stringify(renk), radar_theme_mode: JSON.stringify(tema)}}, async ({page}) => {
      await page.waitForSelector('#v-home.on .hce'); await sleep(200);
      const kotu = await page.evaluate(() => {
        const rgb = s => (s.match(/[\d.]+/g) || []).map(Number), L = c => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
        const k = (e, z) => { const a = L(rgb(getComputedStyle(e).color)), b = L(rgb(getComputedStyle(z).backgroundColor)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
        const q = s => document.querySelector('#v-home ' + s), out = [], bak = (ad, e, z) => { if (e && k(e, z || e) < 4.5) out.push(ad + ' ' + k(e, z || e).toFixed(2)); };
        bak('sekme', q('.hnt.on')); bak('deprem', q('.hce .hcv'), q('.hce')); q('.hce').classList.add('warn'); bak('deprem4', q('.hce .hcv'), q('.hce'));
        if (rgb(getComputedStyle(q('.hce')).backgroundColor).slice(0, 3).join() !== '200,30,51') out.push('4.0+ kırmızı değil');
        return out;
      });
      expect(!kotu.length, `${renk}/${tema}: ${kotu.join(', ')}`);
    });
  },
}, {
  name: 'renk: paylaşım sayfası sitede seçilen rengi kullanır',
  run: c => withPage(c, {path: 's/abcdef0123.html', wait: '#pg', ls: {radar_renk: '"bej"', radar_theme_mode: '"dark"'},
    mocks: [[/\/s\/[0-9a-f]+\.html/, {status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><link rel="stylesheet" href="../paylas.css"><main id="pg">x</main><script type="module" src="../js/paylas.js"></script>'}]]}, async ({page}) => {
    await sleep(500);
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(43, 3, 4)', 'paylaşım sayfası bej koyu değil');
  }),
}];
