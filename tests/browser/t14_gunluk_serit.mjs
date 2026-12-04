// 14) Günlük şerit (namaz + deprem): dar ekranda taşmaz, kaydırma gerektirmez; uzun yer adı kırpılır, süre bilgisi görünür kalır.
import {withPage, expect, json} from './lib.mjs';

const T = {Fajr: '06:40', Sunrise: '08:05', Dhuhr: '13:00', Asr: '15:40', Maghrib: '18:10', Isha: '19:40'};
const EQ = {items: [{mag: 2.1, place: 'Ege Denizi Açıkları Çok Uzun Bir Yer Adı Örneği - Datça (Muğla)', prov: 'Ege Denizi Açıkları Çok Uzun Bir Yer Adı Örneği', t: Date.now() - 12 * 60000, depth: 7}]};
const mocks = [[/aladhan/, json({data: {timings: T}})], [/radar-notify[^?]*\/deprem/, json(EQ)]];

export default [{
  name: 'günlük şerit: imsak ve son deprem yan yana taşmadan görünür (kaydırma yok)',
  profiles: ['mobil'],
  run: c => withPage(c, {mocks}, async ({page}) => {
    await page.waitForSelector('#dayStrip [data-eq]', {timeout: 8000});
    const r = await page.evaluate(() => {
      const s = document.querySelector('#dayStrip'), w = document.documentElement.clientWidth, sr = s.getBoundingClientRect();
      const chips = [...s.querySelectorAll('.dchip')].map(e => { const b = e.getBoundingClientRect(); return {l: b.left, r: b.right, t: e.innerText}; });
      return {w, sr: sr.right, sw: s.scrollWidth, cw: s.clientWidth, chips};
    });
    expect(r.chips.length === 2, 'iki çip bekleniyordu: ' + JSON.stringify(r.chips));
    expect(r.sw <= r.cw + 1, 'şerit yatay kaydırma istiyor: ' + r.sw + ' > ' + r.cw);
    expect(r.chips.every(x => x.l >= 0 && x.r <= r.w + 1), 'çip ekran dışına taşıyor: ' + JSON.stringify(r.chips));
    expect(/12 dk önce/.test(r.chips[1].t), 'deprem süresi kırpılmış: ' + r.chips[1].t);
  }),
}];
