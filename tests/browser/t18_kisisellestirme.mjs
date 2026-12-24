// 18) Kişiselleştirme ("Görünümümü düzenle", js/layout.js): sekmeler, Ana Sayfa kartları/bölümleri/satırları, Tarama (sıra, kelime susturma, analiz), Nabız, Araçlar, profiller, dışa/içe aktarma; kalıcılık; ölçüm özeti.
import {withPage, expect, json, NEWS, sleep} from './lib.mjs';

const mocks = [
  [/radar-notify[^?]*\/admin\/stats/, json({day: '20261210', health: {}, hist: [], users: []})],
  [/radar-notify[^?]*\/admin\/devices/, json({devices: []})],
  [/api\.aladhan\.com/, json({data: {timings: {Fajr: '00:01', Sunrise: '00:02', Dhuhr: '00:03', Asr: '00:04', Maghrib: '00:05', Isha: '23:59'}}})],
  [/radar-notify[^?]*\/deprem/, json({items: [{mag: 4.1, prov: 'Malatya', place: 'Malatya', t: Date.now() - 5 * 60000, depth: 7}]})],
  [/api\.open-meteo\.com/, json({current: {temperature_2m: 12, weather_code: 2, apparent_temperature: 10, relative_humidity_2m: 70, wind_speed_10m: 8}, hourly: {time: [], temperature_2m: [], weather_code: []}, daily: {time: [], weather_code: [], temperature_2m_max: [], temperature_2m_min: [], sunrise: [], sunset: []}})],
  [/radar-scores[^?]*\/live/, json({as_of: Date.now(), date: '20261210', total: 9, live: [
    {sport: 'football', lname: 'Süper Lig', m: {id: '1', home: 'Galatasaray', away: 'Beşiktaş', hs: 2, as: 1, state: 'in', clock: "72'", detail: ''}},
    {sport: 'basketball', lname: 'Basketbol', m: {id: '2', home: 'Fenerbahçe', away: 'Anadolu Efes', hs: 78, as: 72, state: 'in', clock: '02:14', detail: '4. Çeyrek'}}]})],
  [/radar-market[^?]*\/market/, json({as_of: Date.now(), quotes: [{grp: 'idx', k: 'BIST 100', n: 'BIST 100', v: 11245.32, p: 1.87}, {grp: 'fx', k: 'USDTRY', v: 34.71, p: 0.12}, {grp: 'fx', k: 'EURTRY', v: 36.48, p: 0.24}, {grp: 'metal', k: 'Gram Altın', v: 4124.5, alis: 4120, satis: 4124.5, p: 0.36}]})],
];

const open = async page => { await page.evaluate(() => document.querySelector('[data-ly-open]').click()); await page.waitForSelector('#mLayout.on #lyBody details', {timeout: 5000}); await page.evaluate(() => document.querySelectorAll('#lyBody details').forEach(d => { d.open = true; })); await page.waitForSelector('#lyBody .lyr', {timeout: 3000}); };
const tg = (page, g, k) => page.locator(`#lyBody .lyr[data-g="${g}"][data-k="${k}"] [data-ly-tg]`).click();
const mv = (page, g, k, d) => page.locator(`#lyBody .lyr[data-g="${g}"][data-k="${k}"] [data-ly-mv="${d}"]`).click();
const close = page => page.evaluate(() => { document.querySelector('#mLayout .mx').click(); });

export default [{
  name: 'kişiselleştirme: küçük kutu özet, büyük kutu ayrıntı gösterir (namaz vakitleri, son depremler, saatlik hava, hızlı istasyon, başlık listesi)',
  run: c => withPage(c, {path: '', mocks}, async ({page}) => {
    const set = async sz => { await page.evaluate(s => localStorage.setItem('radar_layout', JSON.stringify({sz: s})), sz); await page.reload(); await page.waitForSelector('#v-home.on #hRadio .hr'); await sleep(900); };
    const say = () => page.evaluate(() => { const n = q => document.querySelectorAll('#v-home ' + q).length; return {vakit: n('.hpr>span'), deprem: n('.hql>span'), hava: n('.hwd'), ist: n('.hrq button'), baslik: n('.hnl button'), etiket: n('.hxc.zs .hct'), mk: n('.hmk .hmr'), tasma: document.documentElement.scrollWidth > document.documentElement.clientWidth}; });
    await set({pray: 'b', eq: 'b', wx: 'b', radio: 'b', news: 'b'});
    const b = await say();
    expect(b.vakit === 6 && b.deprem >= 1 && b.hava === 1 && b.ist === 4 && b.baslik >= 1 && !b.tasma, 'büyük: ayrıntı eksik: ' + JSON.stringify(b));
    await set({pray: 's', eq: 's', wx: 's', radio: 's', market: 's'});
    const s = await say();
    await set({tools: 's'});
    const bos = await page.evaluate(() => { if (innerWidth > 900) return 0; const k = document.querySelector('#v-home .htl').getBoundingClientRect(); return k.bottom - Math.max(...[...document.querySelectorAll('#v-home .htl .hxt')].map(e => e.getBoundingClientRect().bottom)); });
    expect(bos <= 16, 'küçük araçlar kutusunun altı boş: ' + bos);
    expect(!s.vakit && !s.deprem && !s.hava && !s.ist && !s.etiket && s.mk === 3 && !s.tasma, 'küçük: özet değil: ' + JSON.stringify(s));
  }),
}, {
  name: 'kişiselleştirme: kutu boyutu Küçük / Normal / Büyük (düğme döner, kalıcı; Gündem ve maçlarda Küçük yok)',
  run: c => withPage(c, {path: '', mocks}, async ({page}) => {
    await page.waitForSelector('#v-home.on #hRadio .hr');
    const size = k => page.locator(`#lyBody .lyr[data-g="boxes"][data-k="${k}"] [data-ly-size]`);
    const box = k => page.evaluate(k => { const e = document.querySelector(`#v-home [data-bx="${k}"]`), r = e.getBoundingClientRect(), w = document.querySelector('#v-home .hgrid').parentElement.getBoundingClientRect(); return {h: Math.round(r.height), w: Math.round(r.width), tam: w.width, sz: (JSON.parse(localStorage.getItem('radar_layout') || '{}').sz || {})[k] || 'n'}; }, k);
    const n = await box('wx');
    await open(page); await size('wx').click(); await close(page); await sleep(200);
    const s = await box('wx');
    expect(s.sz === 's' && s.h < n.h - 15, 'küçük kutu alçalmadı: ' + JSON.stringify([n, s]));
    await open(page); await size('wx').click(); expect((await size('wx').textContent()) === 'Büyük', 'düğme Büyük yazmalı'); await close(page); await sleep(200);
    const b = await box('wx');
    expect(b.sz === 'b' && b.h > n.h + 20, 'büyük kutu büyümedi: ' + JSON.stringify([n, b]));
    if (await page.evaluate(() => innerWidth <= 900)) expect(b.w >= b.tam - 2, 'büyük kutu satırı doldurmuyor: ' + JSON.stringify(b));
    await open(page); await size('news').click(); expect((await size('news').textContent()) === 'Büyük', 'Gündem: Normal sonrası Büyük'); await size('news').click(); expect((await size('news').textContent()) === 'Normal', 'Gündem: Küçük olmamalı'); await size('wx').click(); await close(page);
    expect((await box('wx')).sz === 'n', 'üçüncü dokunuş Normal’e dönmeli');
    for (const k of ['pray', 'eq', 'wx', 'radio', 'market', 'tools']) { await open(page); await size(k).click(); await close(page); }
    await page.reload(); await page.waitForSelector('#v-home.on #hRadio .hr'); await sleep(500);
    const r = await page.evaluate(() => ({zs: document.querySelectorAll('#v-home .zs').length, tasma: document.documentElement.scrollWidth > document.documentElement.clientWidth}));
    expect(r.zs === 6 && !r.tasma, 'küçük boylar kalıcı/taşmasız değil: ' + JSON.stringify(r));
  }),
}, {
  name: 'kişiselleştirme: her dizilimde satırlar dolu (boşluk/basamak yok); tek küçük kutu şerit; ≤3 kutuda büyütme',
  run: c => withPage(c, {path: '', mocks}, async ({page}) => {
    await page.waitForSelector('#v-home.on #hRadio .hr');
    const ALL = ['pray', 'eq', 'wx', 'live', 'radio', 'news', 'market', 'tools'];
    for (const on of [['radio', 'market'], ['pray', 'radio', 'market'], ['pray', 'live', 'radio', 'market'], ['news', 'radio', 'pray', 'market', 'wx'], ['eq', 'news', 'tools'], ALL]) {
      await page.evaluate(l => localStorage.setItem('radar_layout', JSON.stringify(l)), {boxes: {o: [...on, ...ALL.filter(k => !on.includes(k))], off: ALL.filter(k => !on.includes(k))}});
      await page.reload(); await page.waitForSelector('#v-home.on [data-bx]', {state: 'attached'}); await page.waitForTimeout(800);
      const r = await page.evaluate(() => {
        if (innerWidth > 900) return null; // PC iki sütun: satır kuralı telefon/tablet içindir
        const boxes = [...document.querySelectorAll('#v-home [data-bx]')].filter(e => e.offsetParent).map(e => { const b = e.getBoundingClientRect(); return {k: e.dataset.bx, l: b.left, r: b.right, t: b.top, b: b.bottom}; });
        const full = document.querySelector('#v-home .hgrid').parentElement.getBoundingClientRect();
        const rows = [];
        boxes.sort((a, b) => a.b - b.b).forEach(x => { const row = rows.find(y => Math.abs(y.b - x.b) <= 2); if (row) row.i.push(x); else rows.push({b: x.b, i: [x]}); });
        return {bad: rows.filter(y => Math.min(...y.i.map(x => x.l)) > full.left + 2 || Math.max(...y.i.map(x => x.r)) < full.right - 2).map(y => y.i.map(x => x.k).join('+')),
          az: document.querySelector('#v-home').classList.contains('az'), tasma: document.documentElement.scrollWidth > document.documentElement.clientWidth};
      });
      if (!r) return;
      expect(!r.bad.length, `${on.join('+')}: genişliği doldurmayan satır: ${r.bad.join(' | ')}`);
      expect(!r.tasma, on.join('+') + ': yatay taşma');
      expect(r.az === (on.length <= 3), on.join('+') + ': büyütme sınıfı yanlış');
    }
  }),
}, {
  name: 'kişiselleştirme: her kutu tek tek kapanır ve serbestçe sıralanır (radyo, maçlardan bağımsız); gizli kutu boşluk bırakmaz; eski ayar taşınır',
  run: c => withPage(c, {path: '', mocks}, async ({page}) => {
    await page.waitForSelector('#v-home.on #hRadio .hr');
    // ekrandaki sıra (yukarıdan aşağı, soldan sağa) ve genişlik
    const kutular = () => page.evaluate(() => [...document.querySelectorAll('#v-home [data-bx]')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return {k: e.dataset.bx, x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), o: +e.style.order}; }).sort((a, b) => a.o - b.o));
    expect((await kutular()).map(x => x.k).join() === 'pray,eq,wx,live,radio,news,market,tools', 'varsayılan sıra: ' + (await kutular()).map(x => x.k).join());
    await open(page); await tg(page, 'boxes', 'live'); await close(page); await sleep(200);
    let r = await kutular();
    expect(!r.some(x => x.k === 'live') && r.some(x => x.k === 'radio'), 'maçlar kapanınca radyo kalmalı');
    await open(page); await tg(page, 'boxes', 'live'); await tg(page, 'boxes', 'radio'); await close(page); await sleep(200);
    r = await kutular();
    expect(r.some(x => x.k === 'live') && !r.some(x => x.k === 'radio'), 'radyo tek başına kapanmalı');
    // deprem kapalıyken radyo kartların satırına gelir: onlarla aynı hizada ve aynı yükseklikte
    await open(page); await tg(page, 'boxes', 'radio'); await tg(page, 'boxes', 'eq'); await tg(page, 'boxes', 'live'); await close(page); await sleep(200);
    const hz = await page.evaluate(() => ['.hcn', '#hRadio .hm'].map(s => { const b = document.querySelector('#v-home ' + s).getBoundingClientRect(); return {y: Math.round(b.top), h: Math.round(b.height)}; }));
    expect(Math.abs(hz[0].y - hz[1].y) <= 1 && Math.abs(hz[0].h - hz[1].h) <= 1, 'radyo kartla hizalı değil: ' + JSON.stringify(hz));
    await open(page); await tg(page, 'boxes', 'eq'); await tg(page, 'boxes', 'live'); await tg(page, 'boxes', 'radio'); await close(page); await sleep(200);
    // radyoyu en başa al, depremi kapat
    await open(page); await tg(page, 'boxes', 'radio'); for (let i = 0; i < 4; i++) await mv(page, 'boxes', 'radio', '-1'); await tg(page, 'boxes', 'eq'); await close(page); await sleep(200);
    r = await kutular();
    expect(r.map(x => x.k).join() === 'radio,pray,wx,live,news,market,tools', 'serbest sıra uygulanmadı: ' + r.map(x => x.k).join());
    // kartlar maçlardan sonra da durabilir
    await open(page); await mv(page, 'boxes', 'pray', '1'); await mv(page, 'boxes', 'pray', '1'); await mv(page, 'boxes', 'pray', '1'); await close(page); await sleep(200);
    r = await kutular();
    const y = k => r.find(x => x.k === k).y;
    expect(y('live') < y('pray') || y('news') < y('pray'), 'namaz kartı aşağı taşınmadı: ' + JSON.stringify(r));
    expect(r.every(x => x.w > 90), 'ezilen kutu var: ' + JSON.stringify(r));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'yatay taşma');
    await page.reload(); await page.waitForSelector('#v-home.on #hRadio .hr');
    expect((await kutular())[0].k === 'radio', 'sıra yenilemede korunmadı');
    // eski biçimdeki ayar (top/cards/noRadio) kutu listesine taşınır
    await page.evaluate(() => localStorage.setItem('radar_layout', JSON.stringify({top: {o: ['news', 'cards', 'live']}, cards: {off: ['eq']}, noRadio: 1})));
    await page.reload(); await page.waitForSelector('#v-home.on #hCards .hxc');
    r = await kutular();
    expect(r.map(x => x.k).join() === 'news,pray,wx,live,market,tools', 'eski ayar taşınmadı: ' + r.map(x => x.k).join());
  }),
}, {
  name: 'kişiselleştirme: piyasa satırları, araç kısayolları, slayt sayısı',
  run: c => withPage(c, {path: '', mocks}, async ({page}) => {
    await page.waitForSelector('#v-home.on #hCards .hxc');
    await open(page);
    await tg(page, 'mk', 'btc'); await tg(page, 'mk', 'eth'); await tg(page, 'tl', 'kasa'); await page.locator('[data-ly-sl="3"]').click(); await close(page); await sleep(300);
    const r = await page.evaluate(() => ({mk: document.querySelectorAll('#hMk .hmr').length, tl: document.querySelectorAll('.htg .hxt').length, sl: document.querySelectorAll('#hsl .hs').length}));
    expect(r.mk === 4 && r.tl === 4 && r.sl > 0 && r.sl <= 3, 'satır/kısayol/slayt yanlış: ' + JSON.stringify(r));
    await page.reload(); await page.waitForSelector('#v-home.on #hMk .hmr');
    expect(await page.locator('#hMk .hmr').count() === 4, 'ayar yenilemede korunmadı');
  }),
}, {
  name: 'kişiselleştirme: sekmeler kapanır (alt çubuk/kenar çubuğu/kısayollar gizli, adresle yine açılır); Canlı düğmesi; Ana Sayfa kapalıyken açılış',
  run: c => withPage(c, {path: '', mocks}, async ({page}) => {
    await page.waitForSelector('#v-home.on');
    await open(page);
    await tg(page, 'tabs', 'market'); await tg(page, 'tabs', 'scores'); await tg(page, 'tabs', 'saved');
    await close(page); await sleep(200);
    const r = await page.evaluate(() => { const shown = s => [...document.querySelectorAll(s)].filter(e => getComputedStyle(e).display !== 'none').length;
      return {cls: document.body.className, side: shown('#sideNav [data-view="market"]'), sideSaved: shown('#sideNav [data-view="saved"]'), live: shown('#tabbar .tbn[data-view="scores"]'), bell: shown('#v-home [data-hn="saved"]'), mkAll: shown('#v-home [data-hn="market"]')}; });
    expect(/lyx-tab-market/.test(r.cls) && /lyx-tab-saved/.test(r.cls) && !/lyx-tab-live/.test(r.cls), 'sınıflar yanlış: ' + r.cls);
    expect(r.side === 0 && r.sideSaved === 0 && r.bell === 0 && r.mkAll === 0, 'kapalı sekme kısayolları görünüyor: ' + JSON.stringify(r));
    expect(r.live === 1, 'Dalga açıkken Canlı düğmesi kaybolmamalı');
    const base = page.url().split('?')[0].split('#')[0];
    await page.goto(base + '?v=market'); await page.waitForSelector('#v-market.on', {timeout: 8000});
    await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('radar_layout')); l.tabs.off.push('home'); localStorage.setItem('radar_layout', JSON.stringify(l)); });
    await page.goto(base); await page.waitForSelector('.view.on', {timeout: 8000});
    expect(await page.evaluate(() => document.querySelector('.view.on').id) === 'v-feed', 'Ana Sayfa kapalıyken açılış Tarama olmalı');
  }),
}, {
  name: 'kişiselleştirme: Tarama (kategori sırası, kelime susturma, Günün Analizi), Nabız sekme/kart, Araçlar kartı',
  run: c => withPage(c, {mocks}, async ({page}) => {
    await page.waitForSelector('#newsGrid .nc');
    const word = await page.evaluate(() => { const t = document.querySelector('#newsGrid .nc .nch').textContent.split(/\s+/).find(w => w.length > 6); return t.replace(/[^\wğüşıöçĞÜŞİÖÇ]/g, ''); });
    const has = () => page.evaluate(w => [...document.querySelectorAll('#newsGrid .nc')].filter(e => ((e.querySelector('.nch') || {}).textContent + ' ' + ((e.querySelector('.ncs') || {}).textContent || '')).toLocaleLowerCase('tr').includes(w.toLocaleLowerCase('tr'))).length, word);
    const before = await has();
    expect(before > 0, 'test kelimesi kartlarda yok: ' + word);
    await open(page);
    await mv(page, 'cats', 'ekonomi', '1');
    await page.fill('#lyMute', word); await page.locator('[data-ly-mute]').click();
    await page.locator('[data-ly-flag="brief"]').click();
    await tg(page, 'nbTabs', 'stocks'); await tg(page, 'nbCards', 'pf'); await tg(page, 'wg', 'wx');
    await close(page); await sleep(400);
    const r = await page.evaluate(() => ({cats: [...document.querySelectorAll('#cats .cat')].map(e => e.dataset.cat), brief: getComputedStyle(document.querySelector('#brief')).display, stocks: getComputedStyle(document.querySelector('#mkTabs [data-m="stocks"]')).display, pf: getComputedStyle(document.querySelector('[data-lyk="pf"]')).display, wx: getComputedStyle(document.querySelector('[data-lyk="wx"]')).display}));
    expect(r.cats.indexOf('ekonomi') > r.cats.indexOf('teknoloji'), 'kategori sırası değişmedi: ' + r.cats.join());
    expect(r.brief === 'none' && r.stocks === 'none' && r.pf === 'none' && r.wx === 'none', 'kapatılanlar hâlâ görünüyor: ' + JSON.stringify(r));
    const after = await has();
    expect(after === 0, `susturulan kelime ("${word}") hâlâ kartlarda: ${before} → ${after}`);
  }),
}, {
  name: 'kişiselleştirme: hazır profil, sıfırla, dışa/içe aktarma kodu; ölçüm özeti (ly) yalnız harf kodları, kelime/ayar içeriği yok',
  run: c => withPage(c, {path: '', mocks}, async ({page}) => {
    await page.waitForSelector('#v-home.on');
    await open(page);
    await page.locator('[data-ly-prof="sade"]').click(); await sleep(200);
    const cls = await page.evaluate(() => document.body.className);
    expect(/lyx-tab-market/.test(cls) && /lyx-nobrief/.test(cls), 'sade profil uygulanmadı: ' + cls);
    await page.fill('#lyMute', 'gizlikelime'); await page.locator('[data-ly-mute]').click();
    const code = await page.inputValue('#lyCode');
    const v = await page.evaluate(() => document.querySelector('script[src*="app.js"]').src.match(/v=(\d+)/)[1]);
    const st = await page.evaluate(async v => (await import('./js/stats.js?v=' + v)).statPayload(), v);
    expect(st.ly && /m/.test(st.ly.t) && st.ly.mw === 1 && !JSON.stringify(st).includes('gizlikelime'), 'ölçüm özeti yanlış/kelime sızdı: ' + JSON.stringify(st.ly));
    expect(Object.values(st.ly).every(x => typeof x === 'number' || /^[a-z]{1,10}$/.test(x)), 'ly yalnız harf kodu/sayı olmalı: ' + JSON.stringify(st.ly));
    page.once('dialog', d => d.accept());
    await page.locator('[data-ly-reset]').click(); await sleep(200);
    expect(await page.evaluate(() => !/lyx-/.test(document.body.className) && localStorage.getItem('radar_layout') === '{}'), 'sıfırlama çalışmadı');
    const st2 = await page.evaluate(async v => (await import('./js/stats.js?v=' + v)).statPayload(), v);
    expect(st2.ly === null, 'sıfırlanınca ly boş olmalı');
    await page.fill('#lyCode', code); await page.locator('[data-ly-import]').click(); await sleep(200);
    expect(await page.evaluate(() => /lyx-tab-market/.test(document.body.className)), 'içe aktarma çalışmadı');
    await page.fill('#lyCode', 'bozuk!!'); await page.locator('[data-ly-import]').click(); await sleep(200);
    expect(await page.evaluate(() => /lyx-tab-market/.test(document.body.className)), 'bozuk kod ayarı bozmamalı');
  }),
}];
