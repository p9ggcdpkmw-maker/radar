// 10) CSP: satır içi işleyici/betik çalışmaz, http bağlantısı kapalı, kendi akışlarımız ihlal üretmez; görsel hata işleyicisi delege.
import {withPage, view, expect, sleep} from './lib.mjs';

export default [{
  name: 'CSP: meta var, satır içi işleyici engelli, http çıkışı kapalı, tüm sekmelerde ihlal yok',
  run: c => withPage(c, {allowCspViolations: true}, async ({page, cspErrors}) => {
    const pol = await page.$eval('meta[http-equiv="Content-Security-Policy"]', e => e.content).catch(() => '');
    expect(/script-src 'self' https:\/\/cdn\.jsdelivr\.net/.test(pol) && /object-src 'none'/.test(pol) && !/script-src[^;]*unsafe-inline/.test(pol), 'CSP politikası beklenen gibi değil: ' + pol.slice(0, 80));
    // gerçek akışlar: tüm sekmeler gezilir, hiç ihlal olmamalı (ağ çağrıları sahte/kesik ama CSP ağdan önce denetler)
    for (const v of ['market', 'radio', 'scores', 'saved', 'menu', 'feed']) { await view(page, v); await sleep(500); }
    expect(!cspErrors.length, 'normal kullanımda CSP ihlali: ' + cspErrors.slice(0, 2).join(' | '));
    const inl = await page.$$eval('[onerror],[onclick],[onload],[onmouseover]', e => e.length);
    expect(inl === 0, 'DOM\'da satır içi işleyici var: ' + inl);
    // saldırı simülasyonu: enjekte edilen satır içi işleyici ÇALIŞMAMALI
    await page.evaluate(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective)); });
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<img src="x" onerror="window.__ran=1">'));
    await sleep(300);
    const ran = await page.evaluate(() => window.__ran || 0);
    const viol = await page.evaluate(() => window.__csp.join(','));
    expect(!ran, 'satır içi onerror çalıştı (CSP etkisiz)');
    expect(/script-src/.test(viol), 'CSP ihlali olayı gelmedi: ' + viol);
    // izinli betik kaynağı (hls.js, jsdelivr) politikaya takılmaz
    const n0 = await page.evaluate(() => window.__csp.length);
    await page.evaluate(() => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js'; document.head.appendChild(s); });
    await sleep(800);
    expect((await page.evaluate(() => window.__csp.length)) === n0, 'hls.js (jsdelivr) CSP tarafından engellendi');
    // dış betik yüklenemez
    const ext = await page.evaluate(() => new Promise(r => { const s = document.createElement('script'); s.src = 'https://evil.example/x.js'; s.onload = () => r('yüklendi'); s.onerror = () => r('engellendi'); document.head.appendChild(s); }));
    expect(ext === 'engellendi', 'izinsiz alan adından betik yüklendi');
    // politika ayrıştırılır: şifresiz (http:) kaynak hiçbir direktifte yok; connect-src yalnız https/wss + kendi kaynağı
    const dir = Object.fromEntries(pol.split(';').map(x => x.trim()).filter(Boolean).map(x => { const [k, ...v] = x.split(/\s+/); return [k, v]; }));
    expect(!Object.values(dir).some(v => v.includes('http:') || v.includes('*')), 'http: veya * içeren direktif var');
    expect((dir['connect-src'] || []).every(t => ["'self'", 'https:', 'wss://stream.binance.com:9443'].includes(t)), 'connect-src beklenmeyen kaynak: ' + (dir['connect-src'] || []).join(' '));
    expect((dir['script-src'] || []).every(t => ["'self'", 'https://cdn.jsdelivr.net'].includes(t)), 'script-src beklenmeyen kaynak: ' + (dir['script-src'] || []).join(' '));
  }),
}, {
  name: 'görsel hata işleyicisi: data-ef="rm" resmi kaldırır, "hide" gizler (satır içi onerror olmadan)',
  run: c => withPage(c, {}, async ({page}) => {
    await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend', '<img id="ia" data-ef="rm" src="data:image/png;base64,AAAA"><img id="ib" data-ef="hide" src="data:image/png;base64,AAAA"><img id="ic" src="data:image/png;base64,AAAA">');
    });
    await sleep(400);
    const r = await page.evaluate(() => ({a: !!document.getElementById('ia'), b: document.getElementById('ib') && document.getElementById('ib').style.visibility, c: !!document.getElementById('ic')}));
    expect(r.a === false, 'rm: resim kaldırılmadı');
    expect(r.b === 'hidden', 'hide: resim gizlenmedi: ' + r.b);
    expect(r.c === true, 'işaretsiz resme dokunulmamalı');
  }),
}];
