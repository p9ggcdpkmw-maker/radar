// app.js (tek IIFE) → ES modülleri. Kod yeniden yazılmaz: deyimler olduğu gibi kopyalanır; yalnız
//  - modüller arası başvurular için import/export eklenir,
//  - başka modülden yeniden atanan ya da alt katmandan okunan üst düzey `var`lar state.js'teki G nesnesine taşınır (X → G.X),
//  - alt katmandan çağrılan üst katman fonksiyonları H kancasıyla çağrılır (f() → H.f(); tanımlayan modül H'ye kaydeder).
// Katmanlar (alttaki üsttekini import etmez): util → state → feed → market → scores → radio → tools → settings → app.
// Kullanım (bağımlılıklar: npm i acorn@8 eslint-scope@8):
//   node tools/split_app.mjs <monolit.js> <adım-sayısı> <sürüm> <çıkış-kökü>
// adım-sayısı k: PLAN'daki ilk k modül ayrılır, kalan her şey app.js'te kalır.
import fs from 'fs';
import path from 'path';
import {createRequire} from 'module';
const require = createRequire(process.env.SPLIT_DEPS || import.meta.url);
const acorn = require('acorn');
const escope = require('eslint-scope');

const [, , SRC, STEPS, VER, OUT] = process.argv;
const ORDER = ['util', 'state', 'feed', 'market', 'scores', 'radio', 'tools', 'settings', 'app'];
// Modül → [satır aralıkları (deyimin başladığı satır)], adlar (aralıktan önceliklidir)
const PLAN = {
  util: {ranges: [[3, 30]], names: ['toast', 'spark', 'redrawSparks', 'jpost', 'jget', 'errTR', 'copyTxt']},
  state: {ranges: [[31, 77]], names: ['SC', 'LV', 'VL', 'FV']},
  feed: {ranges: [[78, 302], [709, 740], [1049, 1106], [1230, 1242]], names: []},
  market: {ranges: [[330, 707]], names: ['haRow', 'mrHead', 'rebuildHist', 'hist']},
  scores: {ranges: [[741, 988]], names: []},
  radio: {ranges: [[1107, 1229]], names: []},
  tools: {ranges: [[303, 329], [989, 1048], [1686, 1712]], names: []},
  settings: {ranges: [[1289, 1333]], names: ['applyTheme', 'syncCtl', 'setTheme', 'mq']},
};
const active = ORDER.slice(0, Number(STEPS)).filter(m => m !== 'app');

const src = fs.readFileSync(SRC, 'utf8');
const ast = acorn.parse(src, {ecmaVersion: 2020, sourceType: 'script', ranges: true, locations: true});
const iife = ast.body[0].expression.callee;
const body = iife.body.body.filter(s => !(s.type === 'ExpressionStatement' && s.directive));
const declNames = s => s.type === 'FunctionDeclaration' ? [s.id.name] : s.type === 'VariableDeclaration' ? s.declarations.map(d => d.id.name) : [];

// Deyim → modül
const modOf = new Map();
for (const s of body) {
  let m = 'app';
  const line = s.loc.start.line, names = declNames(s);
  for (const k of active) if (PLAN[k].ranges.some(([a, b]) => line >= a && line <= b)) m = k;
  for (const k of active) if (names.some(n => PLAN[k].names.includes(n))) m = k;
  modOf.set(s, m);
}
const rank = m => ORDER.indexOf(m);
const stmtAt = off => body.find(s => s.range[0] <= off && off < s.range[1]);

// Kapsam analizi
const sm = escope.analyze(ast, {ecmaVersion: 2020, sourceType: 'script'});
const top = sm.acquire(iife);
const info = new Map(); // ad → {kind, mod, stmt, refs:[{id, mod, write, init, evalTime}]}
for (const v of top.variables) {
  if (v.name === 'arguments' || !v.defs.length) continue;
  const d = v.defs[0];
  const stmt = d.type === 'FunctionName' ? d.node : d.parent;
  if (!body.includes(stmt)) continue;
  info.set(v.name, {name: v.name, kind: d.type === 'FunctionName' ? 'fn' : 'var', mod: modOf.get(stmt), stmt,
    refs: v.references.map(r => ({id: r.identifier, mod: modOf.get(stmtAt(r.identifier.range[0])), write: r.isWrite(), init: !!r.init,
      evalTime: r.from === top}))});
}
// Sınıflandırma
const G = new Set(), H = new Set(), problems = [];
for (const v of info.values()) {
  const other = v.refs.filter(r => r.mod !== v.mod);
  if (v.kind === 'var' && (other.some(r => r.write && !r.init) || other.some(r => rank(r.mod) < rank(v.mod)))) G.add(v.name);
  if (v.kind === 'fn' && other.some(r => rank(r.mod) < rank(v.mod))) H.add(v.name);
}
for (const v of info.values()) for (const r of v.refs) {
  if (r.mod === v.mod || !r.evalTime) continue;
  if (H.has(v.name) && rank(r.mod) < rank(v.mod)) problems.push(`yükleme anında üst katman çağrısı: ${v.name} (${v.mod}) ← ${r.mod}`);
  if (G.has(v.name) && rank(r.mod) < rank(v.mod)) problems.push(`yükleme anında henüz atanmamış durum: ${v.name} (${v.mod}) ← ${r.mod}`);
}
if (problems.length) { console.error('SORUN:\n' + [...new Set(problems)].join('\n')); process.exit(2); }

// Kimlik düzenlemeleri (konum → yeni metin)
const edits = [];
for (const v of info.values()) for (const r of v.refs) {
  if (r.init && G.has(v.name)) continue; // bildirim deyimi ayrıca yazılır
  if (G.has(v.name)) edits.push([r.id.range[0], r.id.range[1], 'G.' + v.name]);
  else if (H.has(v.name) && rank(r.mod) < rank(v.mod)) edits.push([r.id.range[0], r.id.range[1], 'H.' + v.name]);
}
edits.sort((a, b) => a[0] - b[0]);
const text = (a, b) => {
  let out = '', p = a;
  for (const [s, e, t] of edits) { if (s < a || e > b) continue; out += src.slice(p, s) + t; p = e; }
  return out + src.slice(p, b);
};

// Hangi ad başka modülde kullanılıyor (export gerekir) / modül hangi adları import eder
const usedBy = new Map(); // mod → Map(defMod → Set(name))
const exported = new Set();
for (const v of info.values()) {
  if (G.has(v.name)) continue;
  for (const r of v.refs) {
    if (r.mod === v.mod) continue;
    if (H.has(v.name) && rank(r.mod) < rank(v.mod)) continue;
    if (!usedBy.has(r.mod)) usedBy.set(r.mod, new Map());
    const u = usedBy.get(r.mod);
    if (!u.has(v.mod)) u.set(v.mod, new Set());
    u.get(v.mod).add(v.name);
    exported.add(v.name);
  }
}

// Deyim metni (baştaki yorum/boşluklarla birlikte)
function stmtText(s, i) {
  const all = iife.body.body, k = all.indexOf(s);
  const lead = src.slice(k === 0 ? iife.body.range[0] + 1 : all[k - 1].range[1], s.range[0]).replace(/^[ \t]*\n/, '');
  if (s.type === 'VariableDeclaration' && s.declarations.some(d => G.has(d.id.name))) {
    const parts = [];
    let plain = [];
    const flush = () => { if (plain.length) { const ex = plain.some(d => exported.has(d.id.name)) ? 'export ' : ''; parts.push(ex + 'var ' + plain.map(d => text(d.range[0], d.range[1])).join(',') + ';'); plain = []; } };
    for (const d of s.declarations) {
      if (!G.has(d.id.name)) { plain.push(d); continue; }
      flush();
      parts.push('G.' + d.id.name + '=' + (d.init ? text(d.init.range[0], d.init.range[1]) : 'undefined') + ';');
    }
    flush();
    return lead + parts.join('');
  }
  const ex = declNames(s).some(n => exported.has(n)) ? 'export ' : '';
  return lead + ex + text(s.range[0], s.range[1]);
}

const files = {};
const usesGH = new Map();
for (const m of [...active, 'app']) {
  const own = body.map((s, i) => [s, i]).filter(([s]) => modOf.get(s) === m);
  let code = own.map(([s, i]) => stmtText(s, i)).join('\n');
  const reg = [...H].filter(n => info.get(n).mod === m);
  if (reg.length) code += `\n// Alt katmanların çağırdığı fonksiyonlar (H kancası)\nObject.assign(H,{${reg.join(',')}});`;
  const needG = [...G].some(n => info.get(n).mod === m || info.get(n).refs.some(r => r.mod === m));
  const needH = reg.length > 0 || [...H].some(n => info.get(n).refs.some(r => r.mod === m && rank(r.mod) < rank(info.get(n).mod)));
  const dir = m === 'app' ? './js/' : './';
  const imps = [];
  if (m !== 'state' && (needG || needH)) imps.push(`import {${[needG && 'G', needH && 'H'].filter(Boolean).join(',')}} from '${dir}state.js?v=${VER}';`);
  const u = usedBy.get(m) || new Map();
  for (const d of ORDER) if (u.has(d)) {
    if (rank(d) > rank(m)) { console.error(`HATA: ${m} üst katmandan import ediyor: ${d}`); process.exit(3); }
    imps.push(`import {${[...u.get(d)].sort().join(',')}} from '${dir}${d}.js?v=${VER}';`);
  }
  const head = m === 'state' ? '// Paylaşılan durum: G (yeniden atanan değişkenler), H (alt katmanların çağırdığı üst katman fonksiyonları)\nexport const G={},H={};\n' : '';
  const name = m === 'app' ? 'app.js' : `js/${m}.js`;
  files[name] = `/* RADAR — ${name} (tools/split_app.mjs ile app.js'ten taşındı) */\n` + imps.join('\n') + (imps.length ? '\n' : '') + head + code.replace(/^\n+/, '') + '\n';
}
fs.mkdirSync(path.join(OUT, 'js'), {recursive: true});
for (const [n, t] of Object.entries(files)) fs.writeFileSync(path.join(OUT, n), t);
console.log(`modüller: ${Object.entries(files).map(([n, t]) => n + ' ' + t.split('\n').length).join(', ')}`);
console.log(`G (${G.size}): ${[...G].join(' ')}`);
console.log(`H (${H.size}): ${[...H].join(' ')}`);
