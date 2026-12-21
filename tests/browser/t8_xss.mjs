// 8) XSS: dış veriye (news.json, skor worker'ı, e-posta girdisi) <img onerror> yükü konur; hiçbir yük çalışmamalı.
import {withPage, view, expect, sleep, json, NEWS} from './lib.mjs';

const X = n => `<img src=x onerror="window.__xss=(window.__xss||[]).concat('${n}')">`;
const news = {...NEWS, sources: [{source: X('srcrep'), owner: X('own'), n: 3, bait: 0, rate: 0, flag: false}],
  items: NEWS.items.slice(0, 6).map((it, i) => ({...it, title: X('title' + i) + it.title, summary: X('sum' + i), source: X('src' + i),
    why_important: X('why' + i), other_sources: [{source: X('os' + i), link: 'https://www.ntv.com.tr/x', title: X('ost' + i)}]}))};
const now = new Date().toISOString();
const scores = {leagues: [{id: 'tur.1', name: X('lname'), flag: '⚽', matches: [
  {id: 'm1', state: 'in', start: now, clock: "45'", home: X('home'), away: X('away'), hs: X('hs'), as: X('as'),
    micro: {hg: [X('golcu')], ag: [X('golcu2')], hy: X('hy'), ay: 0, hr: 0, ar: 0}}]}]};
const MOCKS = [[/\/news\.json/, json(news)], [/radar-scores[^?]*\/scores/, json(scores)], [/radar-scores[^?]*\/live/, json({live: []})],
  ['buttondown.com', json({})]];

async function clean(page, dialogs, where) {
  const x = await page.evaluate(() => window.__xss || []);
  expect(!x.length && !dialogs.length, `${where}: çalışan yük: ${x.join(',')} ${dialogs.join(',')}`);
}

export default [{
  name: 'akış, modal, skorlar, maç detayı, e-posta toast',
  run: c => withPage(c, {mocks: MOCKS, bypassCSP: true}, async ({page}) => {
    const dialogs = [];
    page.on('dialog', d => { dialogs.push(d.message()); d.dismiss(); });
    await page.waitForSelector('#newsGrid .nc');
    await sleep(500);
    await clean(page, dialogs, 'haber akışı');
    await page.locator('#newsGrid .nc').first().click({position: {x: 30, y: 30}});
    await page.waitForSelector('#mNews.on');
    await sleep(300);
    await clean(page, dialogs, 'haber modalı');
    // kaynağı gizle bildirimi: kaynak adı dış veriden gelir, HTML olarak yorumlanmamalı
    await page.evaluate(() => document.querySelector('#nHideSrc').click());
    await page.waitForFunction(() => document.querySelector('#toasts').textContent.includes('gizlendi'), null, {timeout: 5000});
    expect(await page.locator('#toasts img').count() === 0, 'kaynak adı bildirimde HTML olarak işlendi');
    await clean(page, dialogs, 'kaynak gizleme bildirimi');
    await page.evaluate(() => document.querySelector('#nHideSrc').click());
    await page.keyboard.press('Escape');
    await view(page, 'scores');
    await page.waitForSelector('#scList .scm', {timeout: 8000});
    await sleep(300);
    const micro = await page.locator('.scmicro').first().innerHTML();
    expect(micro.includes('&lt;img'), 'golcü metni kaçışlı değil: ' + micro.slice(0, 60));
    await clean(page, dialogs, 'skorlar');
    await page.locator('#scList .scm .scscore').first().click();
    await page.waitForSelector('#mMatch.on');
    await sleep(300);
    await clean(page, dialogs, 'maç detayı');
    await page.keyboard.press('Escape');
    // mobilde yük metni (uzun, bölünmez) sayfayı genişletip alt menüyü görünür alanın dışına itebiliyor: düğmeye doğrudan tıkla
    await page.evaluate(() => document.querySelector('#tabbar [data-view="menu"]').click());
    await page.waitForSelector('#v-menu.on');
    await page.evaluate(v => { document.querySelector('#nlEmail').value = v; document.querySelector('#nlSub').click(); }, "<img/src=x/onerror=window.__xss=['email']>@a.bc");
    await page.waitForFunction(() => document.querySelector('#toasts').innerHTML.includes('Abone'), null, {timeout: 5000});
    expect((await page.locator('#toasts').innerHTML()).includes('&lt;img'), 'toast e-postayı kaçışsız bastı');
    await clean(page, dialogs, 'e-posta toast');
  }),
}];
