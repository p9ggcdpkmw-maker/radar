import {pw, serve, ROOT, open, view, json, MARKET} from '../tests/browser/lib.mjs';
const srv = await serve(ROOT), b = await pw.chromium.launch();
const out = process.env.OUT || '/tmp/shots/';
const tag = process.argv[2] || 'a';
const ls = JSON.parse(process.argv[3] || '{}');
for (const prof of ['mobil', 'pc']) {
  const h = await open(b, prof, {base: srv.url, ls: {radar_theme_mode: '"dark"', radar_mapseen: 1, ...ls}, mocks: []});
  const p = h.page; await p.waitForTimeout(800);
  const shot = async n => { await p.waitForTimeout(500); await p.screenshot({path: out + `${tag}_${prof}_${n}.png`}); };
  await shot('feed'); await p.evaluate(()=>document.querySelector('#newsGrid').scrollIntoView()); await shot('grid');
  await p.locator('#newsGrid .nc').first().click(); await p.waitForTimeout(600); await shot('haber');
  await p.keyboard.press('Escape'); await p.evaluate(() => {document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); document.body.classList.remove('lock')});
  for (const v of ['market', 'radio', 'scores', 'saved', 'menu']) { try { await view(p, v); await shot(v); } catch (e) { console.log('yok', v, String(e).slice(0, 80)); } }
  await h.close();
}
await b.close(); await srv.close();
