// 1) Haber: news.json yüklenir, ≥10 kart; modal açılır/kapanır; kaydet ve sonra oku Kasa'ya yansır.
import {withPage, view, expect, NEWS} from './lib.mjs';

export default [{
  name: 'akış, modal, kaydet + sonra oku → Kasa',
  run: c => withPage(c, {}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    const n = await page.locator('#newsGrid .nc').count();
    expect(n >= 10, `kart sayısı ${n} < 10`);
    const first = page.locator('#newsGrid .nc').first();
    const title = (await first.locator('h3, .nt, b').first().innerText()).trim();
    await first.click({position: {x: 30, y: 30}});
    await page.waitForSelector('#mNews.on', {timeout: 5000});
    const mt = (await page.locator('#nTitle').innerText()).trim();
    expect(mt.length > 5 && NEWS.items.some(i => i.title.trim() === mt), 'modal başlığı news.json\'da yok: ' + mt.slice(0, 60));
    await page.click('#nSave');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('#mNews').classList.contains('on'), null, {timeout: 5000});
    // ikinci kart: sonra oku (🕑)
    const second = page.locator('#newsGrid .nc').nth(1);
    await second.locator('.act.lt').click();
    await view(page, 'saved');
    const saved = await page.locator('#savedGrid .nc').count();
    const later = await page.locator('#laterGrid .nc').count();
    expect(saved === 1, `Kasa kayıtlı ${saved} ≠ 1`);
    expect(later === 1, `Kasa sonra oku ${later} ≠ 1`);
    const st = (await page.locator('#savedGrid .nc').first().innerText());
    expect(st.includes(mt.slice(0, 20)), 'kaydedilen haber Kasa\'da değil (' + title.slice(0, 20) + ')');
  }),
}];
