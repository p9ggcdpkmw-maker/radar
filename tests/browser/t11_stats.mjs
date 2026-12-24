// 11) Anonim kullanım ölçümü: etkin süre/haber/sekme sayaçları cihazda toplanır, presence ile gider; kapatılınca ve DNT'de durur.
import {withPage, view, expect, sleep, json} from './lib.mjs';

const TEST_BEAT = () => { window.__RADAR_TEST_BEAT = 1; };           // localhost'ta da presence/ölçüm gönderilsin
const MOCKS = [[/radar-notify[^?]*\/presence/, json({ok: true, n: 2})]];
const ALLOWED = ['id', 'st', 'fin'];
const ST_KEYS = ['sec', 'ses', 'op', 'rd', 'sv', 'lt', 'pd', 'tab', 'cat', 'h', 'fd', 'dv', 'ss', 'fl', 'src', 'ft', 'rf', 'dys', 'ld', 'ly'];
const bodies = calls => calls.filter(c => /\/presence/.test(c.url) && c.method === 'POST').map(c => { try { return JSON.parse(c.body); } catch (e) { return null; } }).filter(Boolean);
const stat = page => page.evaluate(() => JSON.parse(localStorage.getItem('radar_stat') || 'null'));

export default [{
  name: 'ölçüm: etkin süre, açılan/okunan haber, sekme ve kategori sayaçları; presence + son sinyal ile gider; kimlik dışı alan yok',
  run: c => withPage(c, {mocks: MOCKS, init: TEST_BEAT}, async ({page, calls}) => {
    await page.waitForSelector('#newsGrid .nc');
    await page.locator('#newsGrid .nc').first().click({position: {x: 30, y: 30}});
    await page.waitForSelector('#mNews.on');
    await sleep(5700);                                    // 3 sn kalınca "okundu" sayılır; sayaç 5 sn'lik tikle işler
    await page.keyboard.press('Escape');
    await view(page, 'market');
    await sleep(5600);
    const s = await stat(page);
    expect(s && s.op >= 1, 'açılan haber sayılmadı: ' + JSON.stringify(s));
    expect(s.rd >= 1, 'okunan (3 sn) sayılmadı');
    expect(Object.keys(s.cat).length >= 1, 'kategori sayılmadı');
    expect(s.sec >= 5 && (s.tab.feed || 0) >= 5, 'Tarama süresi sayılmadı: ' + JSON.stringify(s.tab));
    expect((s.tab.market || 0) >= 5, 'Nabız süresi sayılmadı: ' + JSON.stringify(s.tab));
    expect(s.d && /^\d{8}$/.test(s.d) && s.ses >= 1, 'gün/oturum yok');
    // haber açma ve sekme değiştirme "tema değiştirdi" sayılmaz; gerçek özellik kendi adıyla sayılır
    expect(!(s.ft || {}).th, 'her dokunuş tema değişikliği sayılıyor: ' + JSON.stringify(s.ft));
    await page.evaluate(() => { document.querySelector('#themeSeg [data-theme="dark"]').click(); document.querySelector('#plToggle').click(); });
    const f2 = (await stat(page)).ft || {};
    expect(f2.th === 1 && f2.rp === 1, 'özellik sayacı yanlış: ' + JSON.stringify(f2));
    // sekme kapanırken son sinyal (sendBeacon): hidden + visibilitychange
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', {value: true, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(600);
    const bs = bodies(calls), fin = bs.find(b => b.fin === 1);
    expect(bs.length >= 2 && bs[0].id && !bs[0].fin, 'ilk presence sinyali yok');
    expect(fin && fin.st && fin.st.op >= 1 && fin.st.sec >= 5, 'son sinyalde (fin) istatistik yok: ' + JSON.stringify(fin).slice(0, 120));
    for (const b of bs) {
      expect(Object.keys(b).every(k => ALLOWED.includes(k)), 'beklenmeyen üst alan: ' + Object.keys(b).join(','));
      if (b.st) expect(Object.keys(b.st).every(k => ST_KEYS.includes(k)), 'beklenmeyen istatistik alanı: ' + Object.keys(b.st).join(','));
    }
    expect(!/title|link|summary|email|mail/i.test(JSON.stringify(bs)), 'gönderimde kişisel/içerik alanı var');
    const last = fin.st;
    expect(/^[hfmrsku]*$/.test(last.fl || ''), 'iz yalnız sekme harfi olmalı: ' + last.fl);
    expect(['', 'dr', 'gg', 'se', 'tg', 'tw', 'fb', 'ig', 'wa', 'yt', 'rd', 'li', 'ot'].includes(last.rf || ''), 'yönlendiren kategori dışı: ' + last.rf);
    expect(!/https?:|\.com|\.org/i.test(JSON.stringify(last)), 'adres/alan adı gönderildi');
    expect(Object.keys(last.ft || {}).every(k => /^[a-z]{2}$/.test(k)) && (last.ss || []).every(x => Number.isInteger(x)), 'özellik/oturum biçimi bozuk');
  }),
}, {
  name: 'ölçüm: Verilerim anahtarı kapatınca sayaç ve gönderim durur; herkese açık "bu cihaz benim" anahtarı yok; Do Not Track saygı görür',
  run: async c => {
    // kapatma anahtarı
    await withPage(c, {mocks: MOCKS, init: TEST_BEAT}, async ({page, calls}) => {
      await view(page, 'menu');
      await page.locator('#mnTabs [data-mn="ay"]').click();
      await page.locator('details[data-fold="veri"] > summary').click();
      expect(await page.locator('#swMe').count() === 0, 'herkese açık "bu cihaz benim" anahtarı geri gelmiş');
      await page.locator('#swStat').click();
      expect(await page.evaluate(() => localStorage.getItem('radar_stat_off')) === '1', 'ölçüm kapatılmadı');
      const before = await stat(page);
      await view(page, 'feed'); await page.locator('#newsGrid .nc').first().click({position: {x: 30, y: 30}}); await sleep(5600);
      const after = await stat(page);
      expect((after ? after.sec : 0) === (before ? before.sec : 0) && (after ? after.op : 0) === (before ? before.op : 0), 'kapalıyken sayaç arttı');
      calls.length = 0;
      await page.evaluate(() => { Object.defineProperty(document, 'hidden', {value: true, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); });
      await sleep(500);
      const bs = bodies(calls);
      expect(bs.length >= 1 && bs.every(b => !('st' in b)), 'kapalıyken istatistik gönderildi');
    });
    // Do Not Track
    await withPage(c, {mocks: MOCKS, init: () => { window.__RADAR_TEST_BEAT = 1; Object.defineProperty(navigator, 'doNotTrack', {value: '1'}); }}, async ({page, calls}) => {
      await page.waitForSelector('#newsGrid .nc');
      await page.locator('#newsGrid .nc').first().click({position: {x: 30, y: 30}}); await sleep(5600);
      expect(!(await stat(page)) || (await stat(page)).op === 0, 'DNT açıkken sayaç tutuldu');
      expect(bodies(calls).every(b => !('st' in b)), 'DNT açıkken istatistik gönderildi');
    });
  },
}];
