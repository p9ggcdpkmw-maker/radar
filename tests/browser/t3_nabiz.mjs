// 3) Nabız: verisiz (piyasa API'leri kesik) 4 sekme hatasız ve boş durum metniyle açılır;
// veri varken Döviz&Altın'a özel kartlar yalnız orada görünür, Varlıklarım toplamı doğru.
import {withPage, view, expect, sleep, json, MARKET, BINANCE} from './lib.mjs';

const TABS = ['fx', 'stocks', 'crypto', 'heat'];
const visible = (page, sel) => page.$$eval(sel, a => a.filter(e => e.offsetParent !== null && !e.closest('[hidden]')).length);

export default [{
  name: 'verisiz: 4 sekme açılır, boş durum',
  run: c => withPage(c, {mocks: [['radar-market', 'abort'], ['binance', 'abort'], ['coingecko', 'abort']]}, async ({page}) => {
    await view(page, 'market');
    for (const t of TABS) {
      await page.click(`#mkTabs [data-m="${t}"]`);
      await sleep(400);
      expect(await page.locator(`#mkTabs [data-m="${t}"].on`).count() === 1, `${t} sekmesi seçilmedi`);
      const txt = (await page.locator('#mkPane').innerText()).trim();
      expect(txt.length > 0, `${t}: bölme boş`);
    }
    await page.click('#mkTabs [data-m="crypto"]');
    await sleep(300);
    const t = await page.locator('#mkPane .empty').innerText().catch(() => '');
    expect(/bekleniyor|yok|alınamadı/i.test(t), 'kripto boş durum metni yok: ' + t.slice(0, 60));
  }),
}, {
  name: 'veri var: fx-özel kartlar + Varlıklarım toplamı',
  run: c => withPage(c, {
    mocks: [['radar-market', json(MARKET)], ['api.binance.com', json(BINANCE)], ['coingecko', 'abort']],
    ls: {radar_varlik: {g: 2, c: 0, u: 100, e: 0}},
  }, async ({page}) => {
    await view(page, 'market');
    await page.click('#mkTabs [data-m="fx"]');
    await page.waitForFunction(() => /₺/.test((document.querySelector('#vlMain') || {}).innerText || ''), null, {timeout: 8000});
    for (const id of ['#vlMain', '#swAlert', '#goldPrim', '#wgConv']) {
      expect(await visible(page, id) === 1, `Döviz&Altın'da ${id} görünmüyor`);
    }
    // 2 g × 3000 (kuyumcu alış) + 100 $ × 40 = 10.000 ₺
    const tot = (await page.locator('#vlMain .vlt b').innerText()).replace(/\s/g, '');
    expect(tot === '10.000₺', 'Varlıklarım toplamı ' + tot + ' ≠ 10.000 ₺');
    await page.click('#mkTabs [data-m="stocks"]');
    await sleep(400);
    for (const id of ['#vlMain', '#swAlert', '#goldPrim', '#wgConv']) {
      expect(await visible(page, id) === 0, `Hisseler'de ${id} görünüyor`);
    }
    const st = await page.locator('#mkPane').innerText();
    expect(/THYAO|Türk Hava/i.test(st), 'Hisseler sahte veriyi göstermiyor');
    await page.click('#mkTabs [data-m="crypto"]');
    await page.waitForFunction(() => /BTC/.test(document.querySelector('#mkPane').innerText), null, {timeout: 8000});
  }),
}];
