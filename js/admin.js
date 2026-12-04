/* RADAR — js/admin.js: gizli yönetici paneli (adres sonuna #admin). Anahtar (ADMIN_KEY) yalnız bu cihazda tutulur, her istekte x-admin-key başlığıyla gider.
   Panel: bugünün ziyaretçileri, saat/sekme dağılımı, son günler; ziyaretçi işaretleme (benim / yok say). Kullanıcı verisi yalnız esc() ile basılır. */
import {$, esc, LS, NOTIFY_URL, toast} from './util.js?v=94';
import {openM} from './feed.js?v=94';
var KEY='radar_admin',TAB={feed:'📰 Tarama',market:'📈 Nabız',radio:'📻 Dalga',scores:'⚽ Saha',saved:'🔖 Kasa',menu:'🧰 Araçlar'};
var DATA=null,PID='';
function dk(s){return Math.round((s||0)/60)}
function call(path,body){return fetch(NOTIFY_URL+'/admin/'+path,{method:'POST',headers:{'x-admin-key':LS.raw(KEY)||'','content-type':'text/plain'},body:JSON.stringify(body||{})})
.then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw{status:r.status,msg:j.error||'hata'};return j})})}
function bars(a,cls){var m=Math.max.apply(null,a.concat([1]));return '<div class="adm-bars">'+a.map(function(v){return '<i class="'+(cls||'')+'" style="height:'+Math.max(3,Math.round(v/m*100))+'%"></i>'}).join('')+'</div>'}
function render(){var d=DATA,us=d.users,vs=us.filter(function(u){return!u.mark}),me=us.filter(function(u){return u.mark==='me'});
var sum=function(k){return vs.reduce(function(a,u){return a+(u[k]||0)},0)},n=vs.length,tsec=sum('sec'),hc=[],i,tb={};
for(i=0;i<24;i++)hc.push(vs.filter(function(u){return(u.h||0)&(1<<i)}).length);
vs.forEach(function(u){Object.keys(u.tab||{}).forEach(function(k){tb[k]=(tb[k]||0)+u.tab[k]})});
var tt=Object.keys(tb).reduce(function(a,k){return a+tb[k]},0)||1;
var h='<div class="adm-k"><div><small>Ziyaretçi</small><b>'+n+'</b></div><div><small>Toplam süre</small><b>'+dk(tsec)+' dk</b></div><div><small>Ort. kalış</small><b>'+(n?Math.round(dk(tsec)/n*10)/10:0)+' dk</b></div><div><small>Açılan haber</small><b>'+sum('op')+'</b></div></div>';
h+='<div class="adm-c"><h3>Saat saat (TR)</h3>'+bars(hc)+'<div class="adm-ax"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div></div>';
h+='<div class="adm-c"><h3>Nereye bakıldı</h3>'+Object.keys(TAB).filter(function(k){return tb[k]}).sort(function(a,b){return tb[b]-tb[a]}).map(function(k){var p=Math.round(tb[k]/tt*100);return '<div class="adm-r"><span class="g">'+esc(TAB[k])+'</span><div class="adm-hb"><u style="width:'+p+'%"></u></div><span class="v">%'+p+'</span></div>'}).join('')+(tt>1?'':'<p class="adm-m">Henüz veri yok.</p>')+'</div>';
if(d.hist&&d.hist.length)h+='<div class="adm-c"><h3>Son günler · ziyaretçi</h3>'+bars(d.hist.map(function(x){return x.v||0}),'g')+'<div class="adm-ax"><span>'+esc(d.hist[0].d.slice(6)+'.'+d.hist[0].d.slice(4,6))+'</span><span>'+esc(d.hist[d.hist.length-1].d.slice(6)+'.'+d.hist[d.hist.length-1].d.slice(4,6))+'</span></div></div>';
h+='<div class="adm-c"><h3>Ziyaretçiler · düzelt</h3>';
if(!us.length)h+='<p class="adm-m">Bugün kayıtlı ziyaret yok.</p>';
us.slice(0,40).forEach(function(u,j){var id=esc(u.id),lbl=u.mark==='me'?'👤 Sen':u.mark==='skip'?'🚫 Yok sayıldı':'Ziyaretçi '+String.fromCharCode(65+j%26);
h+='<div class="adm-r'+(u.mark==='skip'?' off':'')+'"><span class="g">'+lbl+' <small>'+(u.dv==='m'?'📱':'🖥')+' '+id.slice(0,4)+'</small></span><span class="v">'+dk(u.sec)+' dk · '+(u.op||0)+' haber</span>'
+(u.mark?'<button data-adm="" data-id="'+id+'">Geri al</button>':'<button data-adm="me" data-id="'+id+'">Ben</button><button data-adm="skip" data-id="'+id+'">Yok say</button>')+'</div>'});
if(us.length>40)h+='<p class="adm-m">… +'+(us.length-40)+' kişi daha</p>';
h+='</div><button class="adm-out" data-adm-out>Çıkış (anahtarı bu cihazdan sil)</button>';
$('#admBody').innerHTML=h}
function load(){return call('stats').then(function(j){DATA=j;render()})}
function fail(e){if(e&&e.status===401){LS.d(KEY);toast('Yönetici anahtarı yanlış','err')}else if(e&&e.status===429)toast('Çok fazla deneme, bir saat sonra dene','err');else if(e&&e.status===503)toast('Worker\'da ADMIN_KEY tanımlı değil','err');else toast('Yönetici verisi alınamadı','err')}
export function adminOpen(presId){PID=presId;
if(!LS.raw(KEY)){var k=prompt('Yönetici anahtarı');if(!k)return;LS.set(KEY,k.trim())}
openM('#mAdmin');$('#admBody').innerHTML='<p class="adm-m">Yükleniyor…</p>';
load().then(function(){if(!LS.raw('radar_admin_me')){LS.set('radar_admin_me','1');call('mark',{id:PID,flag:'me'}).then(load,function(){})}}).catch(function(e){fail(e);$('#mAdmin').classList.remove('on');document.body.classList.remove('lock')})}
export function adminBind(){$('#admBody').addEventListener('click',function(e){
if(e.target.closest('[data-adm-out]')){LS.d(KEY);LS.d('radar_admin_me');$('#mAdmin').classList.remove('on');document.body.classList.remove('lock');return}
var b=e.target.closest('[data-adm]');if(!b)return;b.disabled=true;
call('mark',{id:b.dataset.id,flag:b.dataset.adm}).then(load).catch(function(x){fail(x);b.disabled=false})})}
