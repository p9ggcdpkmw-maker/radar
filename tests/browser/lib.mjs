// Tarayıcı testleri ortak yardımcıları: statik sunucu, sahte ağ, profiller, sayfa açma + hata toplama.
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {createRequire} from 'module';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(import.meta.url);
export const pw = require('playwright');

export const PROFILES = {
  mobil: {...pw.devices['iPhone 13']},
  pc: {viewport: {width: 1440, height: 900}, deviceScaleFactor: 1},
};

const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.xml': 'application/xml', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon'};

// Statik sunucu (python gerekmez). port 0 → boş port.
export function serve(dir = ROOT, port = 0) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dir, path.normalize(p));
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('yok'); return; }
    res.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store'});
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(ok => srv.listen(port, '127.0.0.1', () => ok({url: `http://localhost:${srv.address().port}/`, close: () => new Promise(r => srv.close(r))})));
}

export const NEWS = JSON.parse(fs.readFileSync(path.join(ROOT, 'news.json'), 'utf8'));
const CORS = {'access-control-allow-origin': '*'};
export const json = (body, status = 200) => ({status, contentType: 'application/json', headers: CORS, body: JSON.stringify(body)});

// Sahte piyasa verisi (Nabız "veri var" senaryosu)
export const MARKET = {as_of: Date.now(), quotes: [
  {grp: 'metal', k: 'Gram Altın', v: 3050, alis: 3000, satis: 3050, p: 1.2},
  {grp: 'metal', k: 'Çeyrek Altın', v: 5000, alis: 4900, satis: 5000, p: 1.1},
  {grp: 'fx', k: 'USDTRY', v: 40, p: 0.1}, {grp: 'fx', k: 'EURTRY', v: 45, p: -0.2},
  {grp: 'st', k: 'BIST:THYAO', n: 'Türk Hava Yolları', v: 300, p: 2.5, vol: 1e9, logo: 'turk-hava-yollari'},
  {grp: 'st', k: 'NASDAQ:AAPL', n: 'Apple', v: 230, p: -1.1, vol: 5e9, logo: 'apple'},
  {grp: 'idx', k: 'XU100', n: 'BIST 100', v: 10000, p: 0.5}]};
export const BINANCE = [['BTCUSDT', 95000, 2.1, 9e8], ['ETHUSDT', 3200, -1.4, 5e8], ['BTCTRY', 3900000, 2.0, 2e8], ['SOLUSDT', 180, 5.3, 3e8]]
  .map(([symbol, v, p, qv]) => ({symbol, lastPrice: String(v), priceChangePercent: String(p), quoteVolume: String(qv), highPrice: String(v * 1.02), lowPrice: String(v * 0.98), count: 1000}));

// Varsayılan: yerel dosyalar sunucudan (news.json repodaki); tüm dış istekler kesilir (abort). Mock'lar yerel adresleri de ezebilir.
// mocks: [[RegExp|string, handler(route, url) | fulfill-nesnesi | 'abort']] — ilk eşleşen kazanır.
export async function routeAll(ctx, base, mocks = [], calls = []) {
  await ctx.route('**/*', async route => {
    const req = route.request(), u = req.url(), local = u.startsWith(base);
    if (!local) calls.push({url: u, method: req.method(), body: req.postData()});
    for (const [pat, h] of mocks) {
      if (typeof pat === 'string' ? u.includes(pat) : pat.test(u)) {
        if (h === 'abort') return route.abort();
        if (typeof h === 'function') return h(route, u, req);
        return route.fulfill(h);
      }
    }
    return local ? route.continue() : route.abort();
  });
}

// Bilinen (beklenen) konsol hataları: kesilen istekler, WebSocket, favicon vb.
const KNOWN = /Failed to load resource|net::ERR_|WebSocket|SW kayıt hatası|ERR_BLOCKED/i;

export async function open(browser, profile, {base, mocks = [], sw = false, ls = {}, path: p = '?v=feed', wait = '#newsGrid', bypassCSP = false, init = null} = {}) {
  const ctx = await browser.newContext({...PROFILES[profile], serviceWorkers: sw ? 'allow' : 'block', locale: 'tr-TR', timezoneId: 'Europe/Istanbul', bypassCSP});
  const calls = [];
  await routeAll(ctx, base, mocks, calls);
  if (init) await ctx.addInitScript(init);
  if (Object.keys(ls).length) {
    await ctx.addInitScript(seed => {
      if (sessionStorage.getItem('__seed')) return;
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      sessionStorage.setItem('__seed', '1');
    }, ls);
  }
  const page = await ctx.newPage();
  const errors = [], consoleErrors = [], cspErrors = [];
  page.on('pageerror', e => errors.push(String(e && e.message || e)));
  page.on('console', m => { const t = m.text(); if (/Content Security Policy|Refused to/i.test(t)) cspErrors.push(t.slice(0, 160)); else if (m.type() === 'error' && !KNOWN.test(t)) consoleErrors.push(t); });
  page.on('popup', pop => pop.close().catch(() => {}));
  await page.goto(base + p);
  if (wait) await page.waitForSelector(wait, {state: 'attached', timeout: 15000});
  return {ctx, page, errors, consoleErrors, cspErrors, calls, close: () => ctx.close()};
}

export async function view(page, v) {
  // Mobilde Ana Sayfa alt çubuğunda yalnız 4 sekme var (Nabız/Dalga/Kasa başka yoldan açılır): görünür düğme yoksa gizli asıl sekme düğmesi tetiklenir.
  const vis = page.locator(`#sideNav [data-view="${v}"], #tabbar [data-view="${v}"]`).filter({visible: true});
  if (await vis.count()) await vis.first().click();
  else await page.locator(`#tabbar .tb[data-view="${v}"]`).first().dispatchEvent('click');
  await page.waitForSelector(`#v-${v}.on`, {timeout: 5000});
}

// Sayfayı aç, fn'i çalıştır, sonunda sayfa hatası (pageerror) ve beklenmeyen konsol hatası olmadığını denetle.
export async function withPage(ctx0, opts, fn) {
  const h = await open(ctx0.browser, ctx0.profile, {base: ctx0.base, ...opts});
  try {
    await fn(h);
    expect(!h.errors.length, 'sayfa hatası: ' + h.errors.slice(0, 2).join(' | '));
    expect(!h.consoleErrors.length, 'konsol hatası: ' + h.consoleErrors.slice(0, 2).join(' | '));
    if (!opts.bypassCSP && !opts.allowCspViolations) expect(!h.cspErrors.length, 'CSP ihlali: ' + h.cspErrors.slice(0, 2).join(' | '));
  } finally { await h.close(); }
}

export class Fail extends Error {}
export function expect(cond, msg) { if (!cond) throw new Fail(msg); }
export const sleep = ms => new Promise(r => setTimeout(r, ms));
