/* RADAR — js/admin.js: sitedeki yönetici modu (haber gizle/sabitle araçları, 🛠 çubuğu). Panelin kendisi artık ayrı sayfa: admin.html (js/adminpage.js).
   Anahtar (ADMIN_KEY) yalnız bu cihazda tutulur (LS radar_admin), her istekte x-admin-key başlığıyla gider. Kullanıcı verisi yalnız esc() ile basılır. */
import {$, $$, esc, LS, NOTIFY_URL, toast} from './util.js?v=205';
import {renderFeed} from './feed.js?v=205';
import {G} from './state.js?v=205';
var KEY='radar_admin';
var BAR=null,INFO=LS.g('radar_admin_info',0)===1,HOOK=false,PID='';
function call(path,body){return fetch(NOTIFY_URL+'/admin/'+path,{method:'POST',headers:{'x-admin-key':LS.raw(KEY)||'','content-type':'text/plain'},body:JSON.stringify(body||{})})
.then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw{status:r.status,msg:j.error||'hata'};return j})})}
function fail(e){if(e&&e.status===401){LS.d(KEY);LS.d('radar_admin_me');adminOff();admRow();toast('Yönetici girişi geçersiz (anahtar değişmiş ya da iptal edilmiş). Yeniden gir.','err')}else if(e&&e.status===429)toast('Çok fazla deneme, bir saat sonra dene','err');else if(e&&e.status===503)toast("Worker'da ADMIN_KEY tanımlı değil",'err');else toast('Yönetici işlemi yapılamadı','err')}
/* panel ayrı sayfa; anahtar yoksa orada giriş formu çıkar */
export function adminOpen(presId){PID=presId||PID;location.href='admin.html'}
export function admRow(){var b=$('#admOpen');if(b)b.hidden=!LS.raw(KEY);$$('.admtop').forEach(function(x){x.hidden=!LS.raw(KEY)})}
admRow();

/* ===== Yönetici modu: siteyi gezerken müdahale. Giriş yapılan cihazda kalıcıdır (radar_admin_on); çıkış çubuktan.
   Her işlem sunucuda anahtarla doğrulanır; burası yalnız arayüzdür. ===== */
function ovr(){return G.OVR||{hide:[],pin:[],src:[]}}
function cls(n){var o=ovr(),c='';if(o.hide.indexOf(n.link)>=0||o.src.indexOf(n.source)>=0)c+=' admh';if(o.pin.indexOf(n.link)>=0)c+=' admp';return c}
function tools(n){var o=ovr(),hid=o.hide.indexOf(n.link)>=0,pin=o.pin.indexOf(n.link)>=0,sh=o.src.indexOf(n.source)>=0,l=esc(n.link),s=esc(n.source||'');
return '<div class="admt" data-admt>'+(INFO?'<small>★'+(n.score||5)+' · '+esc(n.catId||'')+' · '+esc(String(n.source||'').slice(0,16))+'</small>':'')
+'<button data-adm-op="'+(hid?'unhide':'hide')+'" data-v="'+l+'">'+(hid?'↩ Geri getir':'🙈 Gizle')+'</button>'
+'<button data-adm-op="'+(pin?'unpin':'pin')+'" data-v="'+l+'">'+(pin?'📌 Çöz':'📌 Sabitle')+'</button>'
+'<button data-adm-op="'+(sh?'ushsrc':'hsrc')+'" data-v="'+s+'">'+(sh?'↩ Kaynak':'🚫 Kaynak')+'</button></div>'}
function bar(){if(BAR)return;BAR=document.createElement('div');BAR.id='admBar';
BAR.innerHTML='<button data-b="t" aria-label="Yönetici araçları">🛠</button><div class="admm" hidden><button data-b="p">📊 Panel</button><button data-b="i">🏷 Kart bilgisi</button><button data-b="x">🚪 Admin modundan çık</button></div>';
document.body.appendChild(BAR);
BAR.addEventListener('click',function(e){var b=e.target.closest('[data-b]');if(!b)return;var m=BAR.querySelector('.admm');
if(b.dataset.b==='t')m.hidden=!m.hidden;
else if(b.dataset.b==='p'){m.hidden=true;adminOpen(PID)}
else if(b.dataset.b==='i'){INFO=!INFO;LS.s('radar_admin_info',INFO?1:0);m.hidden=true;renderFeed()}
else adminOff()})}
export function adminInit(presId){PID=presId||PID;G.ADM={cls:cls,tools:tools};bar();
if(!HOOK){HOOK=true;document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-adm-op]');
if(b){e.stopPropagation();e.preventDefault();b.disabled=true;
call('ovr',{op:b.dataset.admOp,v:b.dataset.v}).then(function(o){G.OVR=o;renderFeed()}).catch(function(x){fail(x);b.disabled=false});return}
if(e.target.closest&&e.target.closest('[data-admt]')){e.stopPropagation();e.preventDefault()}},true)}
renderFeed()}
export function adminOff(){LS.s('radar_admin_on',0);G.ADM=null;if(BAR){BAR.remove();BAR=null}renderFeed()}

