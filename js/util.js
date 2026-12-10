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
export var PV=[['tarama','🧪 Yeni Tarama görünümü','radar kutusu, yeni kart ve çipler'],['haber','🧪 Yeni haber penceresi','önce metin; eylemler altta sabit çubukta, Aa ile büyük yazı'],['akis','🧪 Yeni haber akışı','gazete düzeni: büyük başlık, sinyal çubuğu, ince ayraç'],['tema','🧪 Yeni tema (tüm site)','kartlar, sekmeler, alt çubuk, Nabız, Saha, Araçlar'],['sekme','🧪 Yeni sekme düzenleri','Nabız, Saha, Dalga, Kasa, Araçlar: sıkı kontroller, büyük dokunma alanı, kısa listeler'],['ana','🧪 Yeni Ana Sayfa (mobil)','referans tasarım: kart panosu, canlı takip, gündem kaydırıcısı, 4 sekmeli alt çubuk; açıkken Cam kapanır'],['cam','🧪 Cam kenar çubuğu','buzlu cam panel: PC\'de daralan kenar çubuğu, mobilde cam alt çubuk ve Araçlar kartları']];
export function pv(k){try{return !!localStorage.getItem('radar_admin')&&localStorage.getItem('radar_pv_'+k)==='1'}catch(e){return false}}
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
export function toast(m,k){var t=document.createElement('div');t.className='toast'+(k?' '+k:'');t.innerHTML=m;$('#toasts').appendChild(t);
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
