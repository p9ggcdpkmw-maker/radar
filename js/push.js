/* RADAR — js/push.js: telefon bildirimi (Web Push, Telegram'sız). Kasa → Bildirim kanalları'ndaki kart; app.js'ten yüklenir.
   Deneme aşaması: kart yalnız yönetici cihazında (radar_admin) ya da zaten abone olan cihazda görünür. Gönderen: workers/radar-notify.js (/push/*); gösteren: sw.js. */
import {$, LS, NOTIFY_URL, jget, jpost, toast} from './util.js?v=214';

var KEY = 'radar_push', st = LS.g(KEY, null) || {n: 0, q: 0}, vkey = null, busy = false;   // st.e: sunucuya bildirilen abonelik adresi
var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
var OK = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function sw(k, label, hint) { return '<div class="row"><span>' + label + ' <small style="color:var(--ink3)">' + hint + '</small></span><button class="sw' + (st[k] ? ' on' : '') + '" data-push="' + k + '" role="switch" aria-checked="' + !!st[k] + '" aria-label="' + label + '"></button></div>'; }
function draw() {
  var b = $('#pushBox'); if (!b) return;
  b.hidden = !(LS.raw('radar_admin') || st.e); if (b.hidden) return;
  var h = '<div class="cph">🔔 Telefon bildirimi <em>deneme</em></div>';
  if (!OK) h += '<p class="hint">' + (ios ? 'iPhone’da bildirim için RADAR’ı ana ekrana ekle: Safari’de <b>Paylaş → Ana Ekrana Ekle</b>. Sonra RADAR’ı oradan açıp bu sayfaya dön.' : 'Bu tarayıcı bildirim göndermeyi desteklemiyor.') + '</p>';
  else if (Notification.permission === 'denied') h += '<p class="hint">Bildirim izni kapalı. Cihazının <b>Ayarlar → Bildirimler → RADAR</b> bölümünden (ya da tarayıcının site izinlerinden) açıp tekrar gel.</p>';
  else h += sw('n', '📰 Önemli haber', 'günde en çok 3 · 09.00–22.00') + sw('q', '🌍 Deprem 4.0+', 'gece yalnız 5.0+')
    + (st.e ? '<button class="btn gh w" data-push="test">Deneme bildirimi gönder</button>' : '')
    + '<p class="hint">Deprem bilgisi AFAD’dan, olaydan birkaç dakika sonra gelir; erken uyarı değildir. Kapatınca kaydın silinir.</p>';
  b.innerHTML = h;
}
function u8(s) { return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); }); }
function send(sub, test) { var o = {sub: sub.toJSON(), n: st.n, q: st.q}; if (test) o.test = 1; return jpost(NOTIFY_URL + '/push/sub', o).then(function (r) { st.e = st.n || st.q ? sub.endpoint : ''; LS.s(KEY, st); return r; }); }
function key() { return vkey ? Promise.resolve(vkey) : jget(NOTIFY_URL + '/push/key', 8000).then(function (d) { return (vkey = d.key); }); }
/* Bildirimi gösterecek kod yeni sw.js'te: eski sürüm hâlâ çalışıyorsa abone etme (gelen bildirim gösterilemezse Safari izni geri alır). */
function ready() {
  return navigator.serviceWorker.ready.then(function (reg) {
    return reg.update().catch(function () {}).then(function () { if (reg.installing || reg.waiting) throw new Error('surum'); return reg; });
  });
}
function err(e) {
  var m = String(e && e.message || e);
  toast(m === 'surum' ? 'Önce yeni sürümü yükle: uygulamayı kapatıp aç ya da "Yenile"ye bas' : m === 'izin' ? 'Bildirim izni verilmedi' : /409/.test(m) ? 'Deneme kontenjanı dolu' : /503/.test(m) ? 'Sunucu hazırlanıyor, 5 dakika sonra dene' : 'Bildirim açılamadı: ' + m.slice(0, 60), 'err');
}
function toggle(k) {
  var old = {n: st.n, q: st.q, e: st.e}; st[k] = st[k] ? 0 : 1; busy = true;
  // izin penceresi dokunuşla aynı anda istenmeli (Safari)
  var p = st[k] && Notification.permission !== 'granted' ? Notification.requestPermission() : Promise.resolve(Notification.permission);
  p.then(function (x) { if (st[k] && x !== 'granted') throw new Error('izin'); return st[k] ? ready() : navigator.serviceWorker.ready; })
    .then(function (reg) { return reg.pushManager.getSubscription().then(function (s) {
      if (s) return s; if (!st.n && !st.q) return null;
      return key().then(function (v) { return reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: u8(v)}); }); }); })
    .then(function (s) { if (!s) { st.e = ''; LS.s(KEY, st); return; }
      return send(s, !old.e && (st.n || st.q)).then(function (r) { if (!st.n && !st.q) return s.unsubscribe(); if (!old.e) toast(r.ok ? 'Bildirim açıldı, deneme bildirimi geliyor' : 'Açıldı ama deneme gönderilemedi (kod ' + r.push + ')', r.ok ? '' : 'warn'); }); })
    .catch(function (e) { st = old; err(e); }).then(function () { busy = false; draw(); });
}
function test() { busy = true; ready().then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (s) { if (!s) throw new Error('abonelik yok'); return send(s, 1); })
  .then(function (r) { toast(r.ok ? 'Gönderildi, birkaç saniyede gelir' : 'Gönderilemedi (kod ' + r.push + ')', r.ok ? '' : 'warn'); }).catch(err).then(function () { busy = false; }); }

document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-push]'); if (!b || busy) return;
  if (b.dataset.push === 'test') test(); else toggle(b.dataset.push);
});
document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-view="saved"],[data-hn="saved"]')) draw(); });
/* Açılışta eşitle: sistem aboneliği yenilediyse sunucuya bildir, silmişse kartı kapalı göster */
if (OK && st.e) navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (s) {
  if (!s || Notification.permission !== 'granted') { st = {n: 0, q: 0}; LS.s(KEY, st); draw(); } else if (s.endpoint !== st.e) return send(s); }).catch(function () {});
if (OK && LS.raw('radar_admin')) key().catch(function () {});
draw();
