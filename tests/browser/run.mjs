// Tarayıcı regresyon testleri: node tests/browser/run.mjs [ad-filtresi]
// Ortam: PROFILES=mobil,pc (varsayılan ikisi); SHARD=1/4 testlerin dörtte biri (parçalar aynı anda koşabilir). Hata varsa çıkış 1.
import fs from 'fs';
import path from 'path';
import {fileURLToPath, pathToFileURL} from 'url';
import {pw, serve, Fail} from './lib.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const filter = process.argv[2] || '';
const profiles = (process.env.PROFILES || 'mobil,pc').split(',');
const files = fs.readdirSync(dir).filter(f => /^t\d+_.*\.mjs$/.test(f)).sort();
const [shard, shards] = (process.env.SHARD || '1/1').split('/').map(Number);
let no = 0;
const srv = await serve();
const browser = await pw.chromium.launch();
const t0 = Date.now();
let pass = 0, fail = 0;
const fails = [];
for (const f of files) {
  const tests = (await import(pathToFileURL(path.join(dir, f)).href)).default;
  for (const t of tests) {
    for (const profile of (t.profiles || profiles)) {
      if (!profiles.includes(profile)) continue;
      const name = `${f.replace(/\.mjs$/, '')} › ${t.name} [${profile}]`;
      if (filter && !name.includes(filter)) continue;
      if (no++ % shards !== shard - 1) continue;
      const s = Date.now();
      try {
        await t.run({browser, profile, base: srv.url});
        pass++;
        console.log(`OK   ${name} (${((Date.now() - s) / 1000).toFixed(1)} sn)`);
      } catch (e) {
        fail++;
        fails.push(name);
        console.log(`HATA ${name}: ${e instanceof Fail ? e.message : (e && e.stack || e).toString().split('\n').slice(0, 3).join(' | ')}`);
      }
    }
  }
}
await browser.close();
await srv.close();
console.log(`Tarayıcı testleri: ${pass} geçti, ${fail} başarısız (${((Date.now() - t0) / 1000).toFixed(0)} sn)` + (fail ? ' → ' + fails.join('; ') : ''));
process.exit(fail ? 1 : 0);
