// 19) Paylaşım sayfası (s/*.html): anonim sayaç siteyle aynı kayda yazar, geldiği yer sayılır, ölçüm kapalıysa gönderilmez; SW kabuğun üstüne yazmaz.
import {withPage, expect, sleep, json} from './lib.mjs';

const HTML = '<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>x</title><link rel="stylesheet" href="../paylas.css"></head><body><main id="pg"><article data-cat="dunya"><h1>Başlık</h1></article></main><script type="module" src="../js/paylas.js"></script></body></html>';
const MOCKS = [[/\/s\/[0-9a-f]+\.html/, {status: 200, contentType: 'text/html; charset=utf-8', body: HTML}], [/radar-notify[^?]*\/presence/, json({ok: true, n: 1})]];
const BEAT = () => { window.__RADAR_TEST_BEAT = 1; };

export default [{
  name: 'paylaşım sayfası: açılış ve kategori sayılır, kaynak (utm) işlenir, presence gider',
  run: c => withPage(c, {path: 's/abcdef0123.html?utm_source=twitter', mocks: MOCKS, init: BEAT, wait: '#pg'}, async ({page, calls}) => {
    await sleep(700);
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem('radar_stat')));
    expect(s.op === 1 && s.cat.dunya === 1 && s.rf === 'tw', 'sayaç: ' + JSON.stringify(s));
    const b = calls.filter(x => /\/presence/.test(x.url)).map(x => JSON.parse(x.body || '{}'))[0];
    expect(b && /^[0-9a-z]{4,40}$/i.test(b.id) && b.st.op === 1, 'presence gitmedi: ' + JSON.stringify(b));
  }),
}, {
  name: 'paylaşım sayfası: ölçüm kapalıysa hiçbir şey yazılmaz ve gönderilmez',
  run: c => withPage(c, {path: 's/abcdef0123.html', mocks: MOCKS, init: BEAT, wait: '#pg', ls: {radar_stat_off: 1}}, async ({page, calls}) => {
    await sleep(700);
    expect(!calls.some(x => /\/presence/.test(x.url)) && !(await page.evaluate(() => (JSON.parse(localStorage.getItem('radar_stat') || '{}').op))), 'kapalıyken ölçüm yapıldı');
  }),
}];
