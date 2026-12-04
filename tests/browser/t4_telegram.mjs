// 4) Telegram eşleştirme (sahte radar-notify): /pair gövdesinde code+favs; favori değişince /fav yalnız code ile gider.
import {withPage, view, expect, json} from './lib.mjs';

export default [{
  name: 'eşleştirme kodu, /pair ve /fav gövdeleri',
  run: c => withPage(c, {mocks: [['radar-notify', json({ok: true})], ['t.me', {status: 200, body: 'tg'}]]}, async ({page, calls}) => {
    await view(page, 'saved');
    await page.click('#fvTgBind');
    await page.waitForFunction(() => /Eşleşme kodu:/.test(document.querySelector('#fvTgState').innerText), null, {timeout: 5000});
    const code = (await page.locator('#fvTgState b').innerText()).trim();
    expect(/^[0-9A-ZÇĞİÖŞÜ]{6}$/.test(code), 'kod 6 haneli değil: ' + code);
    const pair = calls.find(x => x.url.includes('/pair'));
    expect(pair && pair.method === 'POST', '/pair çağrılmadı');
    const pb = JSON.parse(pair.body);
    expect(pb.code === code && Array.isArray(pb.favs), '/pair gövdesi: ' + pair.body);
    await page.fill('#fvKw', 'faiz');
    await page.click('#fvKwAdd');
    await page.waitForFunction(() => /faiz/.test(document.querySelector('#favUnivBox').innerText), null, {timeout: 3000});
    const t0 = Date.now();
    while (!calls.some(x => x.url.includes('/fav')) && Date.now() - t0 < 7000) await page.waitForTimeout(250);
    const fav = calls.find(x => x.url.includes('/fav'));
    expect(fav, '/fav 7 sn içinde gitmedi');
    const fb = JSON.parse(fav.body);
    expect(fb.code === code && !('chat' in fb), '/fav gövdesi: ' + fav.body);
    expect(fb.favs.some(f => f.t === 'kw' && f.id === 'faiz'), '/fav favori listesinde "faiz" yok');
  }),
}];
