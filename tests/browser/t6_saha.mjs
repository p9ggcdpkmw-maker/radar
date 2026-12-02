// 6) Saha + canlı şerit (sahte /live ve /scores).
import {withPage, view, expect, sleep, json} from './lib.mjs';

const now = new Date().toISOString();
const M = {
  football: {id: 'f1', home: 'Galatasaray', away: 'Fenerbahçe', hs: 1, as: 0, state: 'in', start: now, clock: "55'"},
  basketball: {id: 'b1', home: 'Anadolu Efes', away: 'Fenerbahçe Beko', hs: 70, as: 68, state: 'in', start: now, clock: 'Q3 4:12'},
  volleyball: {id: 'v1', home: 'VakıfBank', away: 'Eczacıbaşı', hs: 2, as: 1, state: 'in', start: now, clock: '4. set'},
};
const LIVE = {total: 9, live: Object.entries(M).map(([sport, m]) => ({sport, lid: sport + '.1', m}))};
const scores = (route, u) => {
  const sp = new URL(u).searchParams.get('sport') || 'football';
  const m = M[sp];
  return route.fulfill(json({leagues: m ? [{id: sp + '.1', name: sp + ' ligi', flag: '🏁', matches: [m]}] : []}));
};
const liveIds = page => page.$$eval('#liveRow .trend.live', a => [...new Set(a.map(e => e.dataset.live))].sort().join(','));

export default [{
  name: 'canlı şerit 3 spor, kayar; voleybol seçimi şeridi değiştirmez; şeritten basket detayı',
  run: c => withPage(c, {mocks: [[/radar-scores[^?]*\/live/, json(LIVE)], [/radar-scores[^?]*\/scores/, scores], ['radar-scores', 'abort']]}, async ({page}) => {
    await page.waitForSelector('#liveRow .trend.live', {timeout: 10000});
    expect(await liveIds(page) === 'b1,f1,v1', 'şerit: ' + await liveIds(page));
    await page.waitForSelector('#liveRow .mqt.run', {timeout: 8000});
    await view(page, 'scores');
    await page.click('#scSport [data-s="volleyball"]');
    await page.waitForSelector('#scList .scm', {timeout: 8000});
    expect((await page.locator('#scList').innerText()).includes('VakıfBank'), 'voleybol listesi gelmedi');
    expect(await liveIds(page) === 'b1,f1,v1', 'voleybol seçince şerit değişti: ' + await liveIds(page));
    await view(page, 'feed');
    // şerit sürekli kaydığından (animasyon) Playwright'ın "kararlı" beklemesi yerine olay doğrudan verilir
    await page.locator('#liveRow [data-live="b1"]').first().dispatchEvent('click');
    await page.waitForSelector('#v-scores.on', {timeout: 5000});
    await page.waitForSelector('#mMatch.on', {timeout: 8000});
    expect(await page.locator('#scSport [data-s="basketball"].on').count() === 1, 'Saha basketbola geçmedi');
    expect((await page.locator('#mtName').innerText()).includes('Anadolu Efes'), 'detay modalı yanlış maç');
  }),
}, {
  name: '/live 404 → futbol yedeği',
  run: c => withPage(c, {mocks: [[/radar-scores[^?]*\/live/, json({error: 'yok'}, 404)], [/radar-scores[^?]*\/scores/, scores], ['radar-scores', 'abort']]}, async ({page}) => {
    await page.waitForSelector('#liveRow .trend.live', {timeout: 10000});
    expect(await liveIds(page) === 'f1', 'yedek şerit: ' + await liveIds(page));
    await sleep(200);
  }),
}];
