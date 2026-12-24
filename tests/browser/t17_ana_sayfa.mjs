// 17) Yeni Ana Sayfa (mobil + PC): herkese açık (util.js LIVE); açılış sayfası; ?v=/cat=/q= bağlantıları eski gibi çalışır.
import {withPage, expect, json, NEWS} from './lib.mjs';

const KEY = 'test-yonetici-anahtari-1';
const hm = m => { const d = new Date(Date.now() + m * 60000); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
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
const ADM = {radar_admin: KEY, radar_pv_ana: 1};
const on = (page, id) => page.waitForSelector(`#v-${id}.on`, {timeout: 5000});
const tap = (page, v) => page.locator(`#tabbar .tbn[data-view="${v}"]`).click();

export default [{
  name: 'ana sayfa: Kaçırdıkların yalnız uzun aradan sonra çıkar, açılınca kalkar; Haftanın özeti listesi haber açar',
  run: async c => {
    const taze = {...NEWS, items: NEWS.items.map((n, i) => ({...n, score: i < 6 ? 8 : 3, catId: i < 6 ? 'dunya' : n.catId, pubDate: new Date(Date.now() - 36e5).toISOString()}))};
    const hafta = {range: '18–24 Aralık', items: NEWS.items.slice(10, 16)};
    const mk = [[/\/news\.json/, json(taze)], [/\/s\/hafta\.json/, json(hafta)], ...mocks];
    await withPage(c, {path: '', mocks: mk, ls: {radar_seen_t: Date.now() - 10 * 36e5}}, async ({page}) => {
      await page.waitForSelector('[data-hgec="w"]');
      expect(/6 önemli haber/.test(await page.locator('[data-hgec="m"]').innerText()), 'kaçırılan sayısı yanlış');
      await page.locator('[data-hgec="m"]').click();
      await page.waitForSelector('#mList.on [data-li]');
      expect(await page.locator('#mListBody [data-li]').count() === 6, 'liste 6 haber olmalı');
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-hgec="m"]', {state: 'detached', timeout: 3000});
      await page.locator('[data-hgec="w"]').click();
      await page.waitForSelector('#mList.on [data-li]');
      expect(/18–24 Aralık/.test(await page.locator('#mListTitle').innerText()), 'başlıkta tarih aralığı yok');
      await page.locator('#mListBody [data-li]').first().click();
      await page.waitForSelector('#mNews.on');
    });
    await withPage(c, {path: '', mocks: mk, ls: {radar_seen_t: Date.now() - 36e5}}, async ({page}) => {
      await page.waitForSelector('[data-hgec="w"]');
      expect(await page.locator('[data-hgec="m"]').count() === 0, 'kısa arada Kaçırdıkların çıkmamalı');
    });
  },
}, {
  name: 'radyo çubuğuna dokunmak tüm radyo listesini açar (düğmeler açmaz)',
  run: c => withPage(c, {mocks, path: ''}, async ({page}) => {
    await on(page, 'home');
    await page.locator('#hRadio .hr').click();
    await page.waitForSelector('#player.on', {timeout: 5000});
    await page.locator('#plToggle').click();
    expect(await page.evaluate(() => document.querySelector('.view.on').id) === 'v-home', 'duraklat düğmesi sayfa değiştirmemeli');
    await page.locator('#player .pli').click();
    await on(page, 'radio');
  }),
}, {
  name: 'ana sayfa: normal ziyaretçide de açılış sayfası; ?v=feed ve ?cat= bağlantıları Tarama\'yı açar',
  run: async c => {
    await withPage(c, {path: ''}, async ({page}) => {
      await page.waitForSelector('#v-home.on');
      const r = await page.evaluate(() => ({home: !!document.querySelector('#v-home'), pvn: document.body.classList.contains('pvn'), view: document.querySelector('.view.on').id}));
      expect(r.home && r.pvn && r.view === 'v-home', 'açılış Ana Sayfa değil: ' + JSON.stringify(r));
    });
    await withPage(c, {path: ''}, async ({page}) => {
      await page.waitForSelector('#v-home.on');
      expect(!/[?&]v=/.test(await page.evaluate(() => location.search)), 'Ana Sayfa adresinde v= olmamalı: ' + await page.evaluate(() => location.search));
      await page.locator('#sideNav [data-view="feed"], #tabbar .tbn[data-view="feed"]').filter({visible: true}).first().click(); await on(page, 'feed');
      expect(/[?&]v=feed/.test(await page.evaluate(() => location.search)), 'Tarama adresinde v=feed olmalı');
      await page.reload(); await page.waitForSelector('#v-feed.on', {timeout: 5000});
    });
    await withPage(c, {path: '?cat=teknoloji'}, async ({page}) => {
      await page.waitForSelector('#v-feed.on', {timeout: 5000});
    });
    await withPage(c, {path: '?v=market'}, async ({page}) => {
      await page.waitForSelector('#v-market.on', {timeout: 5000});
    });
  },
}, {
  name: 'ana sayfa önizlemesi: açılışta Ana Sayfa; 3 bilgi kartı, canlı takip, gündem kaydırıcısı, piyasa, araçlar, 4 sekme; taşma yok',
  profiles: ['mobil'],
  run: c => withPage(c, {mocks, path: '', ls: ADM}, async ({page}) => {
    await on(page, 'home');
    await page.waitForSelector('#hLive .hm[data-live]', {timeout: 8000});
    await page.waitForSelector('#hMk .hmr em.up', {timeout: 8000});
    const r = await page.evaluate(() => {
      const q = s => [...document.querySelectorAll(s)], t = s => (document.querySelector(s) || {}).innerText || '';
      return {cards: q('#hCards .hxc').length, cardTx: t('#hCards'), live: q('#hLive .hm[data-live]').length, radio: q('#hRadio .hr').length, slides: q('#hsl .hs').length, mk: q('#hMk .hmr').length, mkTx: t('#hMk'),
        tools: q('.hxt').length, tbn: q('#tabbar .tbn').length, orig: q('#tabbar .tb').filter(b => b.offsetParent).length, on: (document.querySelector('#tabbar .tbn.on') || {}).dataset?.view,
        sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, vh: innerHeight, topHidden: getComputedStyle(document.querySelector('.top')).display, player: document.querySelector('#player').classList.contains('on')};
    });
    expect(r.cards === 3 && /Namaz Vakitleri/.test(r.cardTx) && /Deprem Takibi/.test(r.cardTx) && /4\.1/.test(r.cardTx) && /Hava Durumu/.test(r.cardTx) && /12°C/.test(r.cardTx), 'kartlar: ' + r.cardTx);
    expect(r.live === 2 && r.radio === 1, 'canlı takip: ' + JSON.stringify([r.live, r.radio]));
    expect(r.slides >= 1 && r.slides <= 5, 'kaydırıcı: ' + r.slides);
    expect(r.mk === 6 && /Bitcoin/.test(r.mkTx) && /Ethereum/.test(r.mkTx) && /11\.245,32/.test(r.mkTx) && /34,71/.test(r.mkTx) && /36,48/.test(r.mkTx) && /4\.124,50/.test(r.mkTx), 'piyasa: ' + r.mkTx);
    expect(r.tools === 5 && r.tbn === 4 && r.orig === 0 && r.on === 'home', 'araçlar/sekme: ' + JSON.stringify(r));
    expect(r.topHidden === 'none' && !r.player, 'üst çubuk gizli, radyo kendiliğinden açılmamalı: ' + JSON.stringify(r));
    expect(r.sw <= r.w + 1, 'yatay taşma: ' + JSON.stringify(r));
  }),
}, {
  name: 'ana sayfa önizlemesi: sekmeler (Gündem, Canlı + Saha/Dalga, Araçlar), zil → Kasa, haber kartı modal açar, gündem sekmesi değişir',
  profiles: ['mobil'],
  run: c => withPage(c, {mocks, path: '', ls: ADM}, async ({page}) => {
    await on(page, 'home');
    await page.waitForSelector('#hsl .hs');
    const nt = await page.evaluate(() => ({tabs: document.querySelectorAll('#hnts .hnt').length, more: document.querySelectorAll('.hmore').length, h3: parseFloat(getComputedStyle(document.querySelector('#hsl h3')).fontSize)}));
    expect(nt.tabs >= 4 && nt.more === 0 && nt.h3 <= 16.5, 'sekmeler/başlık: ' + JSON.stringify(nt));
    for (const [sel, id, rx] of [['.hcn', 'mPray', /Namaz|İmsak|Yatsı/], ['.hcw', 'mWx', /Hava/], ['[data-hmod="mEvt"]', 'mEvt', /Etkinlik/]]) {
      await page.locator('#v-home ' + sel).click();
      await page.waitForSelector('#' + id + '.on', {timeout: 5000});
      const r = await page.evaluate(i => ({tx: document.querySelector('#' + i).innerText, view: document.querySelector('.view.on').id, close: document.querySelector('#' + i + ' .mx').getBoundingClientRect().top}), id);
      expect(rx.test(r.tx) && r.view === 'v-home' && r.close >= 0 && r.close < 120, id + ': ' + JSON.stringify(r).slice(0, 200));
      await page.locator('#' + id + ' .mx').click();
      await page.waitForFunction(i => !document.querySelector('#' + i).classList.contains('on'), id);
    }
    await page.locator('[data-hmod="mCalc"]').click();
    await page.waitForSelector('#mCalc.on #wgConv #cvA', {timeout: 5000});
    await page.locator('#mCalc .mx').click();
    await page.waitForFunction(() => !document.querySelector('#mCalc').classList.contains('on') && document.querySelector('#v-market #wgConv'));
    await page.locator('#hNews .hnt[data-ht="dunya"]').click();
    await page.waitForSelector('#hNews .hnt.on[data-ht="dunya"]');
    await page.locator('#hsl .hs').first().click();
    await page.waitForSelector('.modal.on', {timeout: 5000});
    await page.keyboard.press('Escape');
    await page.evaluate(() => { document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); document.body.classList.remove('lock'); });
    await tap(page, 'feed'); await on(page, 'feed');
    await tap(page, 'scores'); await on(page, 'scores');
    expect(await page.locator('#v-scores .hlv button.on').innerText() === 'Saha', 'Saha seçili olmalı');
    await page.locator('#v-scores .hlv button[data-hn="radio"]').click(); await on(page, 'radio');
    expect(await page.evaluate(() => document.querySelector('#tabbar .tbn.on').dataset.view) === 'scores', 'Dalga açıkken Canlı sekmesi seçili kalmalı');
    await tap(page, 'menu'); await on(page, 'menu');
    await tap(page, 'home'); await on(page, 'home');
    await page.locator('.hbt button[data-hn="saved"]').click(); await on(page, 'saved');
    await tap(page, 'home'); await on(page, 'home');
    await page.locator('#hLive .hme, #hLive .hm[data-live]').first().waitFor();
    await page.locator('.hall[data-hn="market"]').click(); await on(page, 'market');
  }),
}, {
  name: 'ana sayfa önizlemesi (PC): iki sütun, kenar çubuğunda Ana Sayfa ilk sırada; taşma yok; Tarama sekmesi açılır',
  profiles: ['pc'],
  run: c => withPage(c, {mocks, path: '', ls: ADM}, async ({page}) => {
    await on(page, 'home');
    await page.waitForSelector('#hLive .hm[data-live]', {timeout: 8000});
    const r = await page.evaluate(() => {
      const q = s => document.querySelector(s).getBoundingClientRect(), side = document.querySelector('#sideNav .nav-i');
      return {first: side.dataset.view, on: side.classList.contains('on'), cards: q('#hCards').right, box: q('.hrow2').left, sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth, top: getComputedStyle(document.querySelector('.top')).display, tbn: [...document.querySelectorAll('.tbn')].some(b => b.offsetParent)};
    });
    expect(r.first === 'home' && r.on, 'kenar çubuğu: ' + JSON.stringify(r));
    expect(r.box > r.cards && r.sw <= r.w + 1 && r.top === 'none' && !r.tbn, 'PC düzeni: ' + JSON.stringify(r));
    const cnt = () => page.locator('#hscn').innerText();
    expect(/^1 \/ \d+$/.test(await cnt()), 'sayaç: ' + await cnt());
    await page.locator('.hsn.r').click();
    await page.waitForFunction(() => /^2 \//.test(document.querySelector('#hscn').innerText));
    await page.locator('.hsn.l').click();
    await page.waitForFunction(() => /^1 \//.test(document.querySelector('#hscn').innerText));
    await page.locator('.hsn.l').click();
    await page.waitForFunction(() => { const t = document.querySelector('#hscn').innerText.split(' / '); return t[0] === t[1]; });
    await page.locator('.hsn.r').click();
    await page.waitForFunction(() => /^1 \//.test(document.querySelector('#hscn').innerText));
    const bx = await page.locator('#hsl').boundingBox();
    await page.mouse.move(bx.x + bx.width * 0.8, bx.y + bx.height * 0.3);
    await page.mouse.down(); await page.mouse.move(bx.x + bx.width * 0.2, bx.y + bx.height * 0.3, {steps: 8}); await page.mouse.up();
    await page.waitForFunction(() => /^2 \//.test(document.querySelector('#hscn').innerText), null, {timeout: 4000});
    expect(await page.evaluate(() => !document.querySelector('.modal.on')), 'sürükleme haberi açtı');
    await page.locator('#sideNav [data-view="feed"]').click();
    await on(page, 'feed');
    await page.locator('#sideNav [data-view="home"]').click();
    await on(page, 'home');
  }),
}, {
  name: 'ana sayfa önizlemesi: tema değişince renkler değişir (koyu → açık → sepia)',
  profiles: ['mobil'],
  run: c => {
    const lum = css => { const m = css.match(/\d+(\.\d+)?/g).map(Number); return (m[0] * 299 + m[1] * 587 + m[2] * 114) / 1000; };
    return withPage(c, {mocks, path: '', ls: {...ADM, radar_theme_mode: '"dark"'}}, async ({page}) => {
      await on(page, 'home');
      const read = () => page.evaluate(() => ({ink: getComputedStyle(document.querySelector('.hhello')).color, bg: getComputedStyle(document.body).backgroundImage, tab: getComputedStyle(document.querySelector('#tabbar')).backgroundColor, th: document.documentElement.dataset.theme}));
      const d = await read();
      for (const t of ['light', 'sepia']) {
        await page.evaluate(m => document.querySelector('#themeSegSide [data-theme="' + m + '"]').click(), t);
        await page.waitForFunction(m => document.documentElement.dataset.theme === m, t);
        const r = await read();
        expect(lum(r.ink) < 120 && r.bg !== d.bg && r.tab !== d.tab, t + ': ' + JSON.stringify([d, r]));
      }
    });
  },
}];
