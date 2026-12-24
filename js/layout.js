/* RADAR — js/layout.js: kişiselleştirme ("Görünümümü düzenle"). Ayar LS radar_layout (state.js: LY, yalnız varsayılandan farklılar).
   Sekmeleri, Ana Sayfa bölümlerini/kartlarını/satırlarını, Tarama kategori sırasını, Nabız ve Araçlar kartlarını aç-kapat/sırala; hazır profiller; dışa/içe aktarma.
   Kapatılan şey silinmez, yalnız gizlenir (adresle açılan sekme yine açılır). Yönetici ölçümü: js/stats.js layoutStat (kimliksiz özet). */
import {$, $$, esc, toast} from './util.js?v=207';
import {CATS, H, LY, LYD, MT, S, lyMigrate, lyOff, lyOrd, lySet, lySave} from './state.js?v=207';
import {openM, renderCats, renderFeed} from './feed.js?v=207';

var NAME = {
  tabs: {home: 'Ana Sayfa', feed: 'Tarama (Gündem)', market: 'Nabız (piyasa)', radio: 'Dalga (radyo)', scores: 'Saha (skor)', saved: 'Kasa'},
  boxes: {pray: 'Namaz Vakitleri', eq: 'Deprem Takibi', wx: 'Hava Durumu', live: 'Canlı maçlar', radio: 'Radyo', news: 'Gündem kaydırıcısı', market: 'Piyasalar', tools: 'Diğer Araçlar'},
  mk: {bist: 'BIST 100', usd: 'Dolar', eur: 'Euro', gold: 'Altın', btc: 'Bitcoin', eth: 'Ethereum'},
  tl: {evt: 'Etkinlikler', calc: 'Çevirici', burc: 'Burçlar', map: 'Keşfet', kasa: 'Kasa kısayolu'},
  nbTabs: {stocks: 'Hisseler', crypto: 'Kripto', heat: 'Isı Haritası'},
  nbCards: {vl: 'Varlıklarım', alert: 'Piyasa uyarısı', prim: 'Kuyumcu primi', conv: 'Çevirici', pf: 'Portföyüm'},
  wg: {wx: 'Hava', pray: 'Namaz Vakitleri', air: 'Hava Kalitesi', eq: 'Son Depremler', tr: 'Çeviri'}
};
var NOSMALL = {live: 1, news: 1}; // yarım genişlikte sıkışan kutular: yalnız Normal / Büyük
var SZ = {s: 'Küçük', n: 'Normal', b: 'Büyük'};
function nm(g, k) { return g === 'cats' ? (CATS[k] ? (CATS[k].i || '') + ' ' + CATS[k].l : k) : (NAME[g] || {})[k] || k; }

/* hazır profiller: yalnız kapatılanlar/sıra; ek ayarlar (susturulan kelimeler) korunur */
var PROF = {
  haber: {label: '📰 Haber', tabs: {off: ['market', 'radio', 'scores']}, boxes: {o: ['news', 'pray', 'eq', 'wx', 'live', 'radio', 'market', 'tools'], off: ['live', 'radio', 'market']}},
  piyasa: {label: '📈 Piyasa', tabs: {off: ['radio', 'scores']}, boxes: {o: ['pray', 'eq', 'wx', 'market', 'news', 'tools', 'live', 'radio'], off: ['live', 'radio']}},
  spor: {label: '⚽ Spor', tabs: {off: ['market']}, boxes: {o: ['live', 'radio', 'pray', 'eq', 'wx', 'news', 'market', 'tools'], off: ['market']}},
  sade: {label: '🌿 Sade', tabs: {off: ['market', 'radio', 'scores', 'saved']}, boxes: {off: ['pray', 'eq', 'wx', 'live', 'radio', 'market', 'tools']}, noBrief: 1}
};

/* LY → gövde sınıfları ve yeniden çizim */
export function applyLayout() {
  var cls = document.body.className.split(/\s+/).filter(function (c) { return c && !/^lyx-/.test(c); });
  LYD.tabs.forEach(function (k) { if (lyOff('tabs', k)) cls.push('lyx-tab-' + k); });
  if (lyOff('tabs', 'scores') && lyOff('tabs', 'radio')) cls.push('lyx-tab-live');
  ['nbTabs', 'nbCards', 'wg'].forEach(function (g) { LYD[g].forEach(function (k) { if (lyOff(g, k)) cls.push('lyx-' + g + '-' + k); }); });
  if (LY.noBrief) cls.push('lyx-nobrief');
  document.body.className = cls.join(' ');
  if (LYD.nbTabs.indexOf(MT.tab) >= 0 && lyOff('nbTabs', MT.tab)) { var b = $('#mkTabs [data-m="fx"]'); if (b) b.click(); }
  if (H.homeLy) H.homeLy();
  window.dispatchEvent(new Event('resize'));
}

function clean(o) {
  var r = {}, isA = Array.isArray;
  if (!o || typeof o !== 'object' || isA(o)) return r;
  o = lyMigrate(o);
  Object.keys(LYD).forEach(function (g) {
    var c = o[g]; if (!c || typeof c !== 'object') return;
    var out = {}, d = LYD[g];
    if (isA(c.o)) { var seen = c.o.filter(function (k, i, a) { return d.indexOf(k) >= 0 && a.indexOf(k) === i; }); if (seen.length) out.o = seen; }
    if (isA(c.off)) { var off = c.off.filter(function (k, i, a) { return d.indexOf(k) >= 0 && a.indexOf(k) === i; }); if (off.length) out.off = off; }
    if (out.o || out.off) r[g] = out;
  });
  if (o.sz && typeof o.sz === 'object') { var sz = {}; LYD.boxes.forEach(function (k) { var x = o.sz[k]; if (x === 'b' || (x === 's' && !NOSMALL[k])) sz[k] = x; }); if (Object.keys(sz).length) r.sz = sz; }
  if (o.noBrief) r.noBrief = 1;
  var sl = +o.slides; if (sl === 3 || sl === 8) r.slides = sl;
  if (isA(o.mute)) { var m = o.mute.map(function (x) { return String(x).trim().slice(0, 30); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).slice(0, 20); if (m.length) r.mute = m; }
  if (PROF[o.p]) r.p = o.p;
  return r;
}

function commit(soft) {
  lySave(); applyLayout();
  if (!soft) { renderCats(); renderFeed(); }
  draw();
}
function setList(g, fn) { var c = LY[g] || (LY[g] = {}); fn(c); if (!(c.o && c.o.length) && !(c.off && c.off.length)) delete LY[g]; delete LY.p; }

function listRow(g, k, opt) {
  var on = !lyOff(g, k), id = g + '·' + k;
  return '<div class="row lyr" data-g="' + g + '" data-k="' + k + '"><span>' + esc(nm(g, k)) + '</span><span class="lyc">'
    + (opt.size ? '<button class="lyz' + ((LY.sz || {})[k] ? ' on' : '') + '" data-ly-size aria-label="' + esc(nm(g, k)) + ' boyutu">' + SZ[(LY.sz || {})[k] || 'n'] + '</button>' : '')
    + (opt.move ? '<button class="lyb" data-ly-mv="-1" aria-label="' + esc(nm(g, k)) + ' yukarı">↑</button><button class="lyb" data-ly-mv="1" aria-label="' + esc(nm(g, k)) + ' aşağı">↓</button>' : '')
    + (opt.toggle === false ? '' : '<button class="sw' + (on ? ' on' : '') + '" data-ly-tg aria-label="' + esc(nm(g, k)) + (on ? ' açık' : ' kapalı') + '" title="' + id + '"></button>') + '</span></div>';
}
function listBox(g, opt) { return lyOrd(g).map(function (k) { return listRow(g, k, opt || {}); }).join(''); }
function sw(id, on, label) { return '<div class="row"><span>' + esc(label) + '</span><button class="sw' + (on ? ' on' : '') + '" data-ly-flag="' + id + '" aria-label="' + esc(label) + '"></button></div>'; }
function box(t, inner, open) { return '<details class="cp fold"' + (open ? ' open' : '') + '><summary class="cph">' + t + '</summary>' + inner + '</details>'; }

function draw() {
  var b = $('#lyBody'); if (!b) return;
  var was = $$('#lyBody details').map(function (d) { return d.open; });
  var sl = +LY.slides || 5, code = '';
  try { code = btoa(unescape(encodeURIComponent(JSON.stringify(clean(LY))))); } catch (e) {}
  b.innerHTML =
    box('✨ Hazır profiller', '<p class="hint">Tek dokunuşla düzen kurar (susturulan kelimelerin korunur). Sonra ince ayar yapabilirsin.</p><div class="lyp">' + Object.keys(PROF).map(function (k) { return '<button class="btn gh' + (LY.p === k ? ' pri' : '') + '" data-ly-prof="' + k + '">' + PROF[k].label + '</button>'; }).join('') + '</div><button class="btn gh w" data-ly-reset style="margin-top:8px">↺ Hepsini varsayılana döndür</button>', true)
    + box('🧭 Sekmeler', '<p class="hint">Kapalı sekme menülerden kalkar. Araçlar her zaman açık kalır (ayarlara dönüş yolu).</p>' + listBox('tabs') + '<div class="row"><span>Araçlar &amp; Ayarlar</span><span class="lyc"><small>kilitli</small></span></div>')
    + box('🏠 Ana Sayfa · kutular', '<p class="hint">Her kutuyu ayrı ayrı aç/kapat, oklarla istediğin sıraya koy. Yan yana sığanlar aynı satıra gelir (PC’de Piyasalar ve Diğer Araçlar sağ sütunda kalır). Boyut düğmesi: Küçük / Normal / Büyük.</p>' + listBox('boxes', {move: 1, size: 1}), true)
    + box('🏠 Ana Sayfa · Piyasalar satırları', listBox('mk', {move: 1}))
    + box('🏠 Ana Sayfa · Diğer Araçlar kısayolları', listBox('tl', {move: 1}))
    + box('🏠 Ana Sayfa · Gündem kaydırıcısı', '<div class="row"><span>Haber sayısı</span><div class="seg sm" id="lySl">' + [3, 5, 8].map(function (n) { return '<button data-ly-sl="' + n + '"' + (sl === n ? ' class="on"' : '') + '>' + n + '</button>'; }).join('') + '</div></div>')
    + box('📡 Tarama', '<p class="hint">Kategori sırası:</p>' + listBox('cats', {move: 1, toggle: false}) + sw('brief', !LY.noBrief, 'Günün Analizi kartı')
      + '<p class="hint" style="margin-top:8px">Susturulan kelimeler (başlık/özette geçen haberler gizlenir):</p><div class="cvr"><input id="lyMute" class="inp" maxlength="30" placeholder="örn. magazin" aria-label="Susturulacak kelime"><button class="btn gh" data-ly-mute>Ekle</button></div><div class="lych">'
      + (LY.mute || []).map(function (w, i) { return '<span class="fchip">' + esc(w) + ' <span data-ly-unmute="' + i + '" role="button" tabindex="0" aria-label="Kaldır">✕</span></span>'; }).join('') + '</div>')
    + box('📈 Nabız', '<p class="hint">Sekmeler (Döviz &amp; Altın her zaman açık):</p>' + listBox('nbTabs') + '<p class="hint">Kartlar:</p>' + listBox('nbCards'))
    + box('🧰 Araçlar', listBox('wg'))
    + box('📤 Yedekle / taşı', '<p class="hint">Bu kodu başka cihaza yapıştırarak düzenini taşıyabilirsin.</p><textarea class="ta" id="lyCode" rows="3" aria-label="Düzen kodu">' + esc(code) + '</textarea><div class="cvr"><button class="btn gh" data-ly-copy>📋 Kopyala</button><button class="btn gh" data-ly-import>⬇ İçe aktar</button></div>');
  if (was.length) $$('#lyBody details').forEach(function (d, i) { if (was[i] !== undefined) d.open = was[i]; });
}

export function layoutOpen() { draw(); openM('#mLayout'); }

function onClick(e) {
  var t = e.target, el;
  if (t.closest('[data-ly-open]')) { layoutOpen(); return; }
  var body = t.closest('#lyBody'); if (!body) return;
  if (el = t.closest('[data-ly-prof]')) { var id = el.dataset.lyProf, p = PROF[id], mute = LY.mute, nx = {p: id}; Object.keys(p).forEach(function (k) { if (k !== 'label') nx[k] = JSON.parse(JSON.stringify(p[k])); }); if (mute) nx.mute = mute; lySet(nx); commit(); return; }
  if (t.closest('[data-ly-reset]')) { if (confirm('Tüm kişiselleştirme varsayılana dönsün mü?')) { lySet({}); commit(); } return; }
  var row = t.closest('.lyr');
  if (row && (el = t.closest('[data-ly-mv]'))) {
    var g = row.dataset.g, k = row.dataset.k, o = lyOrd(g), i = o.indexOf(k), j = i + (+el.dataset.lyMv);
    if (j < 0 || j >= o.length) return;
    o.splice(i, 1); o.splice(j, 0, k); setList(g, function (c) { c.o = o; }); commit(g !== 'cats' ? true : false); return;
  }
  if (row && t.closest('[data-ly-size]')) {
    var k3 = row.dataset.k, sz = LY.sz || {}, seq = NOSMALL[k3] ? ['n', 'b'] : ['n', 's', 'b'], nx3 = seq[(seq.indexOf(sz[k3] || 'n') + 1) % seq.length];
    if (nx3 === 'n') delete sz[k3]; else sz[k3] = nx3;
    if (Object.keys(sz).length) LY.sz = sz; else delete LY.sz;
    delete LY.p; commit(true); return;
  }
  if (row && t.closest('[data-ly-tg]')) {
    var g2 = row.dataset.g, k2 = row.dataset.k;
    setList(g2, function (c) { var off = (c.off || []).slice(), x = off.indexOf(k2); if (x >= 0) off.splice(x, 1); else off.push(k2); c.off = off; });
    commit(true); return;
  }
  if (el = t.closest('[data-ly-flag]')) {
    var f = el.dataset.lyFlag; if (f === 'brief') { if (LY.noBrief) delete LY.noBrief; else LY.noBrief = 1; }
    delete LY.p; commit(true); return;
  }
  if (el = t.closest('[data-ly-sl]')) { var n = +el.dataset.lySl; if (n === 5) delete LY.slides; else LY.slides = n; delete LY.p; commit(true); return; }
  if (t.closest('[data-ly-mute]')) { addMute(); return; }
  if (el = t.closest('[data-ly-unmute]')) { var m = (LY.mute || []).slice(); m.splice(+el.dataset.lyUnmute, 1); if (m.length) LY.mute = m; else delete LY.mute; commit(); return; }
  if (t.closest('[data-ly-copy]')) { var ta = $('#lyCode'); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(function () { toast('Düzen kodu kopyalandı'); }, function () { ta.select(); }); else ta.select(); return; }
  if (t.closest('[data-ly-import]')) {
    var v = ($('#lyCode').value || '').trim(), o2;
    try { o2 = clean(JSON.parse(decodeURIComponent(escape(atob(v))))); } catch (err) { toast('Kod okunamadı', 'err'); return; }
    lySet(o2); commit(); toast('Düzen içe aktarıldı'); return;
  }
}
function addMute() {
  var inp = $('#lyMute'), w = (inp.value || '').trim().slice(0, 30);
  if (!w) return;
  var m = (LY.mute || []).slice();
  if (m.length >= 20) { toast('En fazla 20 kelime', 'warn'); return; }
  if (m.indexOf(w) < 0) m.push(w);
  LY.mute = m; delete LY.p; commit();
}
document.addEventListener('click', onClick);
document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'lyMute') { e.preventDefault(); addMute(); } });
