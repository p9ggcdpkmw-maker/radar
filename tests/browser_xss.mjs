// Tarayıcı XSS testi (elle çalıştırılır; Playwright + Chromium gerekir, check.sh'te değil):
//   python3 -m http.server 8765 &  node tests/browser_xss.mjs
// Dış veriye (news.json, skor worker'ı, e-posta girdisi) <img onerror> yükü konur; JS çalışmamalı.
import fs from 'fs';
import {createRequire} from 'module';
const require = createRequire(import.meta.url);
let chromium;
try { ({chromium} = require('playwright')); } catch (e) { ({chromium} = await import('playwright')); }

const BASE = process.env.BASE || 'http://localhost:8765/';
const X = n => `<img src=x onerror="window.__xss=(window.__xss||[]).concat('${n}')">`;
const news = JSON.parse(fs.readFileSync(new URL('../news.json', import.meta.url), 'utf8'));
news.items = news.items.slice(0, 6).map((it, i) => ({...it, title: X('title' + i) + it.title, summary: X('sum' + i), source: X('src' + i),
  why_important: X('why' + i), other_sources: [{source: X('os' + i), link: 'https://www.ntv.com.tr/x', title: X('ost' + i)}]}));
news.sources = [{source: X('srcrep'), owner: X('own'), n: 3, bait: 0, rate: 0, flag: false}];
const now = new Date().toISOString();
const scores = {leagues: [{id: 'tur.1', name: X('lname'), flag: '⚽', matches: [
  {id: 'm1', state: 'in', start: now, clock: "45'", home: X('home'), away: X('away'), hs: X('hs'), as: X('as'),
   micro: {hg: [X('golcu')], ag: [X('golcu2')], hy: X('hy'), ay: 0, hr: 0, ar: 0}}]}]};

const browser = await chromium.launch();
const ctx = await browser.newContext({serviceWorkers: 'block'});
const page = await ctx.newPage();
const dialogs = [], errors = [];
page.on('dialog', d => { dialogs.push(d.message()); d.dismiss(); });
page.on('pageerror', e => errors.push(String(e)));
await page.route('**/*', route => {
  const u = route.request().url();
  if (u.startsWith(BASE)) {
    if (u.includes('news.json')) return route.fulfill({contentType: 'application/json', body: JSON.stringify(news)});
    return route.continue();
  }
  if (u.includes('radar-scores') && u.includes('/scores')) return route.fulfill({contentType: 'application/json', body: JSON.stringify(scores), headers: {'access-control-allow-origin': '*'}});
  if (u.includes('radar-scores') && u.includes('/live')) return route.fulfill({contentType: 'application/json', body: JSON.stringify({live: []}), headers: {'access-control-allow-origin': '*'}});
  if (u.includes('buttondown.com')) return route.fulfill({status: 200, body: '{}', headers: {'access-control-allow-origin': '*'}});
  return route.fulfill({status: 503, body: ''});
});
let fail = 0;
const check = async (name) => {
  const x = await page.evaluate(() => window.__xss || []);
  const okk = x.length === 0 && dialogs.length === 0;
  if (!okk) fail++;
  console.log((okk ? 'OK   ' : 'HATA ') + name + (okk ? '' : '  çalışan yük: ' + x.join(',')));
};
await page.goto(BASE + '?v=feed');
await page.waitForSelector('.nc', {timeout: 15000});
await page.waitForTimeout(800);
await check('haber akışı (başlık/özet/kaynak)');
await page.click('.nc');
await page.waitForTimeout(600);
await check('haber modalı');
await page.keyboard.press('Escape');
await page.goto(BASE + '?v=scores');
await page.waitForSelector('.scm', {timeout: 15000});
await page.waitForTimeout(800);
const micro = await page.locator('.scmicro').first().innerHTML();
await check('skorlar (takım/skor/golcü)' + (micro.includes('&lt;img') ? '' : ' — golcü metni beklenmedik: ' + micro.slice(0, 60)));
await page.click('.scm');
await page.waitForTimeout(800);
await check('maç detayı');
await page.goto(BASE + '?v=menu');
await page.waitForTimeout(500);
await page.evaluate((v) => { const i = document.querySelector('#nlEmail'); i.value = v; document.querySelector('#nlSub').click(); }, "<img/src=x/onerror=window.__xss=['email']>@a.bc");
await page.waitForFunction(() => document.querySelector('#toasts').innerHTML.includes('Abone'), null, {timeout: 5000}).catch(() => {});
const toastHtml = await page.locator('#toasts').innerHTML();
await check('e-posta abonelik toast' + (toastHtml.includes('&lt;img') ? '' : ' — toast bulunamadı'));
console.log('sayfa hataları:', errors.length ? errors.slice(0, 3).join(' | ') : 'yok');
await browser.close();
console.log(fail ? `${fail} başarısız` : 'Tümü geçti');
process.exit(fail ? 1 : 0);
