// 9) Genel: tüm alt sekmeler açılır, içerik boş değil; sayfa hatası ve beklenmeyen konsol hatası yok (withPage denetler).
import {withPage, view, expect, sleep} from './lib.mjs';

const VIEWS = ['feed', 'market', 'radio', 'scores', 'saved', 'menu'];

export default [{
  name: 'tüm sekmeler açılır, hata yok',
  run: c => withPage(c, {}, async ({page}) => {
    for (const v of [...VIEWS, 'feed']) {
      await view(page, v);
      await sleep(350);
      const txt = (await page.locator(`#v-${v}`).innerText()).trim();
      expect(txt.length > 40, `#v-${v} boş görünüyor`);
      const on = await page.$$eval('.view.on', a => a.map(e => e.id));
      expect(on.length === 1 && on[0] === `v-${v}`, `açık görünüm: ${on.join(',')}`);
    }
  }),
}];
