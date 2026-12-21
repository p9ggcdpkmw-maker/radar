/* RADAR — js/util.js (tools/split_app.mjs ile app.js'ten taşındı) */
/* ================= AYARLAR: servis adresleri (Worker URL'leri yalnız burada değişir) ================= */
export var MKT_URL='https://radar-market.69sygknn4y.workers.dev/market';
export var PROXY='https://radar-hls-proxy.69sygknn4y.workers.dev/?url=';
export var SCORES_URL='https://radar-scores.69sygknn4y.workers.dev/scores',LIVE_URL=SCORES_URL.replace('/scores','/live');
export var CLEAN_URL='https://radar-scores.69sygknn4y.workers.dev/clean';
export var NOTIFY_URL='https://radar-notify.69sygknn4y.workers.dev';
export var TG_BOT_USER='Radarhaber_bot';
export var LAT=41.1601,LON=27.8055,TZ='Europe/Istanbul';
/* ================= YARDIMCILAR ($, esc, LS, biçimleyiciler) ================= */
export var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
export var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(m){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]})};
export var clamp=function(v,a,b){return v<a?a:v>b?b:v};
// Önizleme anahtarları (yönetici panelinden açılır): yalnız yönetici cihazında etkin, diğer ziyaretçide hiçbir zaman.
// Önizlemeler: LIVE'dakiler herkese açık (onaylandı); PV'dekiler yalnız yönetici cihazında, panelden açılır.
export var LIVE=['tarama','haber','akis','tema','sekme','ana'];
export var PV=[];
export function pv(k){var on=LIVE.indexOf(k)>=0;try{return on||(!!localStorage.getItem('radar_admin')&&localStorage.getItem('radar_pv_'+k)==='1')}catch(e){return on}}
export var LS={g:function(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},
s:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},
raw:function(k){try{return localStorage.getItem(k)}catch(e){return null}},
set:function(k,v){try{localStorage.setItem(k,String(v))}catch(e){}},
d:function(k){try{localStorage.removeItem(k)}catch(e){}}};
export var nf=function(v,d){var n=Number(v||0);return n.toLocaleString('tr-TR',{minimumFractionDigits:d==null?2:d,maximumFractionDigits:d==null?2:d})};
export var price=function(v){var n=Number(v||0);return nf(n,n>=1000?0:n>=100?2:n>=1?3:4)};
export var fmtC=function(v){var n=Number(v||0);if(!isFinite(n))return'—';if(n>=1000)return nf(n,0);if(n>=1)return nf(n,2);if(n>=0.01)return nf(n,4);return nf(n,6)};
export var vol=function(v){try{return Number(v||0).toLocaleString('tr-TR',{notation:'compact',maximumFractionDigits:1})}catch(e){return nf(v,0)}};
export var pct=function(v){var n=Number(v||0);return (n>0.001?'+':n<-0.001?'−':'')+Math.abs(n).toFixed(2).replace('.',',')+'%'};
export var cls=function(v){return Number(v||0)>0.001?'up':Number(v||0)<-0.001?'dn':'fl'};
export var arw=function(v){return Number(v||0)>0.001?'▲':Number(v||0)<-0.001?'▼':'●'};
export var safeUrl=function(u){return /^https?:\/\//i.test(String(u||'').trim())?String(u).trim():'#'};
export var ago=function(d){var t=new Date(d).getTime();if(isNaN(t))return'—';var m=(Date.now()-t)/6e4;if(m<0)return'az önce';if(m<60)return Math.round(m)+' dk';if(m<1440)return Math.round(m/60)+' sa';return Math.round(m/1440)+' gün'};
export var hhmm=function(d){var t=new Date(d);return isNaN(t.getTime())?'--:--':t.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})};
export var normK=function(s){return String(s||'').toLowerCase().replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ı/g,'i').replace(/ö/g,'o').replace(/ş/g,'s').replace(/ü/g,'u').replace(/[^a-z0-9]/g,'').toUpperCase()};
export function toast(m,k){var t=document.createElement('div');t.className='toast'+(k?' '+k:'');t.textContent=m;$('#toasts').appendChild(t);
setTimeout(function(){t.style.transition='opacity .3s,transform .3s';t.style.opacity='0';t.style.transform='translateX(18px)';setTimeout(function(){t.remove()},320)},3000)}
export function spark(cv,vals,color){if(!cv)return;var w=cv.clientWidth||84,h=cv.clientHeight||28,dpr=Math.min(2,window.devicePixelRatio||1);
cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);var x=cv.getContext('2d');if(!x)return;
x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
var v=(vals||[]).filter(function(n){return isFinite(n)});
if(v.length<2){x.strokeStyle='rgba(130,145,175,.35)';x.lineWidth=1;x.beginPath();x.moveTo(2,h-4);x.lineTo(w-2,h-4);x.stroke();return}
var mn=Math.min.apply(null,v),mx=Math.max.apply(null,v),rg=(mx-mn)||1,p=3;
var X=function(i){return 2+i*(w-4)/(v.length-1)},Y=function(n){return h-p-((n-mn)/rg)*(h-p*2)};
var cs=getComputedStyle(document.documentElement),c=(color||(v[v.length-1]>=v[0]?cs.getPropertyValue('--up'):cs.getPropertyValue('--dn'))).trim();
var g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,c+'55');g.addColorStop(1,c+'00');
x.beginPath();x.moveTo(X(0),Y(v[0]));v.forEach(function(n,i){x.lineTo(X(i),Y(n))});x.lineTo(X(v.length-1),h);x.lineTo(X(0),h);x.closePath();x.fillStyle=g;x.fill();
x.beginPath();x.moveTo(X(0),Y(v[0]));v.forEach(function(n,i){x.lineTo(X(i),Y(n))});x.strokeStyle=c;x.lineWidth=1.7;x.lineJoin='round';x.stroke();
x.beginPath();x.arc(X(v.length-1),Y(v[v.length-1]),2.4,0,7);x.fillStyle=c;x.fill()}
export function redrawSparks(){$$('canvas[data-spark]').forEach(function(cv){try{spark(cv,JSON.parse(cv.dataset.spark),cv.dataset.color||null)}catch(e){}})}
export function jpost(u,body,opt){opt=opt||{};var c=new AbortController(),t=setTimeout(function(){c.abort()},opt.ms||10000);
return fetch(u,{method:'POST',signal:c.signal,cache:'no-store',headers:opt.headers||{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(function(r){clearTimeout(t);if(!r.ok)throw new Error('HTTP '+r.status);return r.json().catch(function(){return{}})}).catch(function(e){clearTimeout(t);throw e})}
/* ================= AĞ YARDIMCILARI (jget/jpost) ================= */
export function jget(u,ms){var c=new AbortController(),t=setTimeout(function(){c.abort()},ms||9000);
return fetch(u,{signal:c.signal,cache:'no-store'}).then(function(r){clearTimeout(t);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).catch(function(e){clearTimeout(t);throw e})}
// Tarayıcı ağ hataları İngilizce gelir ('Failed to fetch'): kullanıcıya Türkçe göster.
export function errTR(e){var m=String((e&&e.message)||e||'');return /^HTTP \d+/.test(m)?'sunucu hatası ('+m+')':'bağlantı hatası'}
export function copyTxt(t){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){toast('Bağlantı kopyalandı')}).catch(function(){prompt('Bağlantı:',t)});else prompt('Bağlantı:',t)}
// 24x24 çizgi simgeleri (currentColor): Ana Sayfa ve kenar çubuğu
export var P={
radar:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><path d="M12 12L19 5"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
bell:'<path d="M6 9a6 6 0 0112 0c0 6 2 7 2 8H4c0-1 2-2 2-8zM10 20a2 2 0 004 0"/>',
gear:'<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
mosque:'<path d="M3 21V9l1.5-2L6 9v12M18 21V9l1.5-2L21 9v12M7 21v-8a5 5 0 0110 0v8M12 5V3M2 21h20"/>',
pulse:'<path d="M2 12h5l2-6 4 12 3-9 1.5 3H22"/>',
cloud:'<circle cx="16.5" cy="8" r="3.2" stroke="#FFC83D"/><path d="M6.5 19a4 4 0 010-8 5 5 0 019.4 1.2A3.4 3.4 0 0116.5 19z" style="stroke:var(--hs)"/>',
pin:'<path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/>',
clock:'<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
live:'<circle cx="12" cy="12" r="1.8" fill="currentColor"/><path d="M8 8a5.6 5.6 0 000 8M16 8a5.6 5.6 0 010 8M5 5a9.8 9.8 0 000 14M19 5a9.8 9.8 0 010 14"/>',
news:'<rect x="3" y="4" width="14" height="16" rx="2"/><path d="M17 9h2.5A1.5 1.5 0 0121 10.5V18a2 2 0 01-2 2M7 8.5h6M7 12h6M7 15.5h6"/>',
home:'<path d="M3 11l9-8 9 8M5 9.5V20h5v-6h4v6h5V9.5"/>',
grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
football:'<circle cx="12" cy="12" r="9"/><path d="M12 8.2l3.4 2.4-1.3 4H9.9l-1.3-4zM12 3v5.2M20.3 9.5l-4.9 1.1M17 19l-2.9-4.4M7 19l2.9-4.4M3.7 9.5l4.9 1.1"/>',
basketball:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3.8 3 3.8 10.8 0 12.8M18.4 5.6c-3.8 3-3.8 10.8 0 12.8"/>',
volleyball:'<circle cx="12" cy="12" r="9"/><path d="M12 3c0 6 3 9 8.5 10M12 3c-3 5-3 9 0 18M3.5 13C9 12 12 9 12 3"/>',
prev:'<path d="M6 5v14M19 6v12L9 12z" fill="currentColor"/>',
next:'<path d="M18 5v14M5 6v12l10-6z" fill="currentColor"/>',
play:'<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
pause:'<path d="M8 5v14M16 5v14" stroke-width="3.2"/>',
cal:'<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
calc:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>',
globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.2 3 3.2 15 0 18M12 3c-3.2 3-3.2 15 0 18"/>',
compass:'<circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2 5.2-5.2 2 2-5.2z"/>',
star:'<path d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 16.8 6.7 19.7l1.1-6L3.4 9.5l6-.8z"/>',
chart:'<path d="M4 20V11M10 20V5M16 20v-6M22 20H2"/>',
arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
box:'<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 002 2h10a2 2 0 002-2V9M10 13h4"/>',
x:'<path d="M6 6l12 12M18 6L6 18"/>',
monitor:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
vol:'<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/>',
book:'<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5"/>',
stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',
moon:'<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>',
chev:'<path d="M9 5l7 7-7 7"/>',chevl:'<path d="M15 5l-7 7 7 7"/>'};
export var ico=function(n,c){return '<svg class="hi'+(c?' '+c:'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+P[n]+'</svg>'};
