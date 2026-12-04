// 16) Yeni Tarama görünümü (önizleme): varsayılan KAPALI (radar kutusu yok); ayar açılınca radar kutusu çıkar, en çok 12 nokta, nokta tıklanınca haber açılır, taşma yok.
import {withPage, expect} from './lib.mjs';

export default [{
  name: 'yeni görünüm: varsayılan kapalı — radar kutusu görünmez, gövde sınıfı yok',
  run: c => withPage(c, {}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    const r = await page.evaluate(() => ({hid: document.querySelector('#radBox').hidden, ui2: document.body.classList.contains('ui2')}));
    expect(r.hid === true && r.ui2 === false, 'varsayılanda görünür: ' + JSON.stringify(r));
  }),
}, {
  name: 'yeni görünüm: açıkken radar kutusu, ≤12 nokta, sayılar dolu, taşma yok; nokta haberi açar; diğer sekmede gizli',
  run: c => withPage(c, {ls: {radar_ui2: 1}}, async ({page}) => {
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
    await page.waitForSelector('#mNews.on, .modal.on', {timeout: 5000});
    await page.keyboard.press('Escape');
    // kategori seçilince gizlenir
    await page.evaluate(() => document.querySelectorAll('#cats .cat')[1].click());
    await page.waitForFunction(() => document.querySelector('#radBox').hidden, null, {timeout: 5000});
  }),
}, {
  name: 'yeni görünüm: ayar anahtarı açıp kapatınca radar kutusu gelir/gider',
  run: c => withPage(c, {}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    await page.evaluate(() => document.querySelector('#swUi2').click());
    await page.waitForSelector('#radBox:not([hidden])', {timeout: 5000});
    expect(await page.evaluate(() => localStorage.getItem('radar_ui2')) === '1', 'ayar kaydedilmedi');
    await page.evaluate(() => document.querySelector('#swUi2').click());
    await page.waitForFunction(() => document.querySelector('#radBox').hidden, null, {timeout: 5000});
  }),
}];
