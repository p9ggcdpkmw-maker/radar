/* RADAR — js/tools.js (tools/split_app.mjs ile app.js'ten taşındı) */
import {G,H} from './state.js?v=214';
import {$,$$,LS,NOTIFY_URL,TZ,clamp,esc,hhmm,jget,nf} from './util.js?v=214';
import {wx} from './state.js?v=214';
import {closeM,openM} from './feed.js?v=214';
import {findFx,gramBase} from './market.js?v=214';
/* ================= GÜNLÜK ŞERİT: sıradaki namaz vakti + son deprem =================
Namaz: aladhan (Diyanet yöntemi, hava şehri). Deprem: AFAD, radar-notify /deprem üzerinden (60 sn önbellek). */
var PRAY=null,EQS=null,EQ4=false,PMAP=[['İmsak','Fajr'],['Güneş','Sunrise'],['Öğle','Dhuhr'],['İkindi','Asr'],['Akşam','Maghrib'],['Yatsı','Isha']];
var PRAY_P=null;
function prayGet(){if(PRAY&&PRAY.day===new Date().toDateString()&&PRAY.city===G.CITY.n)return Promise.resolve({data:{timings:PRAY.t}});
if(PRAY_P&&PRAY_P.city===G.CITY.n)return PRAY_P;PRAY_P=jget('https://api.aladhan.com/v1/timings?latitude='+G.CITY.la+'&longitude='+G.CITY.lo+'&method=13',10000);PRAY_P.city=G.CITY.n;PRAY_P.catch(function(){PRAY_P=null});return PRAY_P}
export function prayLoad(){if(PRAY&&PRAY.day===new Date().toDateString()&&PRAY.city===G.CITY.n)return renderDay();
prayGet().then(function(d){PRAY={t:(d.data&&d.data.timings)||{},city:G.CITY.n,day:new Date().toDateString()};renderDay()},function(){})}
export function eqLoad(){jget(NOTIFY_URL+'/deprem',10000).then(function(d){EQS=Array.isArray(d.items)?d.items:[];renderDay();renderEqW();if($('#mEq').classList.contains('on'))renderEqList()},function(){if(!EQS){EQS=false;if(H.home)H.home()}})}
export function eqs(){return EQS}
export function prayAll(){return PRAY?PMAP.map(function(m){return[m[0],String(PRAY.t[m[1]]||'').slice(0,5)]}):null}
export function prayNext(){if(!PRAY)return null;var now=new Date(),nm=now.getHours()*60+now.getMinutes();
for(var i=0;i<PMAP.length;i++){var v=String(PRAY.t[PMAP[i][1]]||'').split(':'),mm=(+v[0])*60+(+v[1]);if(isFinite(mm)&&mm>nm)return{n:PMAP[i][0],h:String(PRAY.t[PMAP[i][1]]).slice(0,5),left:mm-nm}}
return{n:'İmsak',h:String(PRAY.t.Fajr||'').slice(0,5),left:null}}
export function agoMin(t){var m=Math.max(0,Math.round((Date.now()-t)/6e4));return m<60?m+' dk önce':m<1440?Math.round(m/60)+' sa önce':Math.round(m/1440)+' gün önce'}
function eqRow(q){return '<div class="eqr'+(q.mag>=4?' big':'')+'"><b>'+q.mag.toFixed(1)+'</b><span>'+esc(q.place)+'<small>'+agoMin(q.t)+' · '+Math.round(q.depth)+' km derinlik</small></span></div>'}
export function renderDay(){var b=$('#dayStrip');if(!b)return;var p=prayNext(),h='';
if(p)h+='<button class="dchip" data-gopray>🕌 '+p.n+' '+esc(p.h)+(p.left!=null?' <i>'+(p.left>=60?Math.floor(p.left/60)+' sa '+(p.left%60)+' dk':p.left+' dk')+'</i>':' <i>yarın</i>')+'</button>';
if(EQS&&EQS.length){var q=EQS[0],big=EQS.filter(function(x){return x.mag>=4&&Date.now()-x.t<3*3600e3})[0];if(big)q=big;
h+='<button class="dchip'+(big?' warn':'')+'" data-eq><span class="dt">🌍 '+(big?'Deprem ':'Son deprem ')+'M'+q.mag.toFixed(1)+' · '+esc(q.prov||q.place)+'</span> <i>'+agoMin(q.t)+'</i></button>'}
b.innerHTML=h;b.hidden=!h;if(H.home)H.home()}
function renderEqW(){var b=$('#wgEqB');if(!b||!EQS)return;b.className='wgb';b.innerHTML=EQS.length?EQS.slice(0,6).map(eqRow).join('')+'<button class="btn gh w" data-eq style="margin-top:8px">Tümü ›</button><p class="hint">Kaynak: AFAD · son 24 saat, 2.0+</p>':'<p class="hint">Son 24 saatte 2.0+ deprem yok.</p>'}
function renderEqList(){var a=(EQS||[]).filter(function(q){return !EQ4||q.mag>=4});
$('#eqList').innerHTML=a.length?a.map(eqRow).join(''):'<p class="hint">Bu filtreyle deprem yok.</p>';$('#eq4').classList.toggle('pri',EQ4)}
export function openEq(){openM('#mEq');if(!EQS)$('#eqList').innerHTML='<div class="skb"></div>';else renderEqList();eqLoad()}
document.addEventListener('click',function(e){var t=e.target.closest('[data-eq],[data-gopray],#eq4');if(!t)return;
if(t.id==='eq4'){EQ4=!EQ4;renderEqList();return}
if(t.dataset.gopray!=null){H.setView('menu');setTimeout(function(){var w=$('#wgPray');if(w)w.scrollIntoView({behavior:'smooth',block:'center'})},200);return}
closeM();openEq()});
/* ================= YAŞAM WIDGET'LARI ================= */
function wgb(id){return $('#'+id+' .wgb')}
export function widgets(retry){var wn=$('#wxName');if(wn)wn.textContent=G.CITY.n;var rb=$('#wxRetry');if(rb)rb.hidden=!retry;
jget('https://api.open-meteo.com/v1/forecast?latitude='+G.CITY.la+'&longitude='+G.CITY.lo+'&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone='+encodeURIComponent(TZ)+'&forecast_days=7',11000).then(function(d){
var c=d.current||{},hr=d.hourly||{},dy=d.daily||{},w=wx(c.weather_code);var nx=[];(hr.time||[]).forEach(function(t,i){if(nx.length<6&&new Date(t).getTime()>=Date.now()-36e5)nx.push([hhmm(t),wx(hr.weather_code[i])[1],Math.round(hr.temperature_2m[i])])});
G.WXN={t:Math.round(c.temperature_2m||0),d:w[0],i:w[1],c:G.CITY.n,f:Math.round(c.apparent_temperature||0),h:Math.round(c.relative_humidity_2m||0),w:Math.round(c.wind_speed_10m||0),hr:nx};if(H.home)H.home();
var h='<div class="wgn"><div class="wt">'+Math.round(c.temperature_2m||0)+'°</div><div class="wm"><b>'+w[1]+' '+w[0]+'</b>Hissedilen '+Math.round(c.apparent_temperature||0)+'° · nem %'+Math.round(c.relative_humidity_2m||0)+' · rüzgâr '+Math.round(c.wind_speed_10m||0)+' km/s</div></div>';
var now=Date.now(),cnt=0,hs='';
(hr.time||[]).forEach(function(t,i){if(cnt>=12)return;if(new Date(t).getTime()<now-36e5)return;cnt++;
var ww=wx(hr.weather_code[i]);hs+='<div class="wh"><span>'+hhmm(t)+'</span><i>'+ww[1]+'</i><b>'+Math.round(hr.temperature_2m[i])+'°</b></div>'});
h+='<div class="whrs">'+hs+'</div><div class="wds">';
var mins=dy.temperature_2m_min||[],maxs=dy.temperature_2m_max||[];
var lo=mins.length?Math.min.apply(null,mins):0,hi=maxs.length?Math.max.apply(null,maxs):1,rg=(hi-lo)||1;
(dy.time||[]).forEach(function(t,i){var ww=wx(dy.weather_code[i]),a=(mins[i]-lo)/rg*100,b=(maxs[i]-lo)/rg*100;
h+='<div class="wd"><span>'+(i===0?'Bugün':new Date(t).toLocaleDateString('tr-TR',{weekday:'short'}))+'</span><i style="font-style:normal">'+ww[1]+'</i>'+
'<div class="bar"><i style="left:'+a+'%;width:'+Math.max(6,b-a)+'%;background:linear-gradient(90deg,var(--cy),var(--warn))"></i></div><b>'+Math.round(mins[i])+'° / '+Math.round(maxs[i])+'°</b></div>'});
wgb('wgWeather').className='wgb';wgb('wgWeather').innerHTML=h;if(rb)rb.hidden=true;
$('#railWx').innerHTML='<div class="wgn"><div class="wt">'+Math.round(c.temperature_2m||0)+'°</div><div class="wm"><b>'+w[1]+' '+w[0]+'</b>'+esc(G.CITY.n)+' · nem %'+Math.round(c.relative_humidity_2m||0)+'</div></div>';
var sr=(dy.sunrise||[])[0],ss=(dy.sunset||[])[0];
if(sr&&ss){var A=new Date(sr).getTime(),B=new Date(ss).getTime(),len=Math.max(1,B-A),p=clamp((Date.now()-A)/len,0,1);
wgb('wgSun').className='wgb';wgb('wgSun').innerHTML='<div class="kv"><span>🌅 Doğuş</span><b>'+hhmm(sr)+'</b></div><div class="kv"><span>🌇 Batış</span><b>'+hhmm(ss)+'</b></div>'+
'<div class="kv"><span>Gün uzunluğu</span><b>'+Math.floor(len/36e5)+' sa '+Math.round(len%36e5/6e4)+' dk</b></div>'+
'<div class="bar" style="margin-top:10px"><i style="left:0;width:'+(p*100)+'%;background:linear-gradient(90deg,var(--gold),var(--warn))"></i></div>'+
'<p class="hint">'+(Date.now()<A?'Gün henüz başlamadı':Date.now()>B?'Gün battı':'Günün %'+Math.round(p*100)+"'i geçti")+'</p>'}
}).catch(function(){
    G.WXN=false;if(H.home)H.home();
    wgb('wgWeather').className='wgb';
    wgb('wgWeather').innerHTML='<p class="hint">Hava servisi yanıt vermedi.</p>';
    $('#railWx').innerHTML='<p class="hint">Hava verisi alınamadı.</p>';if(rb)rb.hidden=false});
jget('https://air-quality-api.open-meteo.com/v1/air-quality?latitude='+G.CITY.la+'&longitude='+G.CITY.lo+'&current=european_aqi,pm2_5,pm10&timezone='+encodeURIComponent(TZ),10000).then(function(d){
var c=d.current||{},a=Number(c.european_aqi||0);
var lv=a<=20?['İyi','var(--up)']:a<=40?['Orta','#84CC16']:a<=60?['Hassas','var(--warn)']:a<=80?['Kötü','#F97316']:['Çok kötü','var(--dn)'];
wgb('wgAir').className='wgb';wgb('wgAir').innerHTML='<div class="aqi"><div class="aqn" style="background:'+lv[1]+'">'+Math.round(a)+'</div><div class="aql"><b>'+lv[0]+'</b><span>Avrupa AQI</span></div></div>'+
'<p class="hint" style="margin:8px 0">'+({'İyi':'Hava temiz, dışarıda her şey serbest.','Orta':'Kabul edilebilir; çok hassas kişiler uzun süre dışarıda kalmasın.','Hassas':'Astım, kalp ve solunum hastaları dışarıda yorulmasın.','Kötü':'Herkes için sağlıksız; dışarıda uzun egzersizden kaçın.','Çok kötü':'Tehlikeli; mümkünse dışarı çıkma.'}[lv[0]]||'')+'</p>'+
'<div class="kv"><span>PM2.5 <small style="color:var(--ink3)">ince toz</small></span><b>'+nf(c.pm2_5,1)+' µg/m³</b></div><div class="kv"><span>PM10 <small style="color:var(--ink3)">kaba toz</small></span><b>'+nf(c.pm10,1)+' µg/m³</b></div>'+
'<p class="hint" style="margin:6px 0 0">Avrupa AQI: 0-20 iyi · 21-40 orta · 41-60 hassas · 61-80 kötü · 80+ çok kötü.</p>'
}).catch(function(){wgb('wgAir').className='wgb';wgb('wgAir').innerHTML='<p class="hint">Hava kalitesi verisi alınamadı.</p>'});
prayGet().then(function(d){
var t=(d.data&&d.data.timings)||{},map=[['İmsak','Fajr'],['Güneş','Sunrise'],['Öğle','Dhuhr'],['İkindi','Asr'],['Akşam','Maghrib'],['Yatsı','Isha']];PRAY={t:t,city:G.CITY.n,day:new Date().toDateString()};renderDay();
var nm=new Date().getHours()*60+new Date().getMinutes(),nx=-1;
map.forEach(function(m,i){var v=String(t[m[1]]||'').split(':'),mm=(+v[0])*60+(+v[1]);if(nx<0&&mm>nm)nx=i});
wgb('wgPray').className='wgb';wgb('wgPray').innerHTML=map.map(function(m,i){
return '<div class="kv'+(i===nx?' now':'')+'"><span>'+m[0]+(i===nx?' · sıradaki':'')+'</span><b>'+esc(String(t[m[1]]||'—').slice(0,5))+'</b></div>'}).join('')+'<p class="hint">Diyanet yöntemi · '+esc(G.CITY.n)+' · Vakitte bildirim: Telegram botuna <b>/ezan '+esc(G.CITY.n)+'</b></p>'
}).catch(function(){wgb('wgPray').className='wgb';wgb('wgPray').innerHTML='<p class="hint">Vakit servisi yanıt vermedi.</p>'});
converterFill()}
function converterFill(){
jget('https://open.er-api.com/v6/latest/USD',10000).then(function(d){G.FXR=d.rates||null}).catch(function(){G.FXR=null}).then(function(){
var gb=gramBase(),usd=gb.usdV,eur=(findFx('EURTRY')&&findFx('EURTRY').v)||(G.MK&&G.MK.eurtry);
G.CVR={TRY:1,USD:usd||null,EUR:eur||null,GBP:(G.FXR&&G.FXR.TRY&&G.FXR.GBP)?G.FXR.TRY/G.FXR.GBP:null};
var opts=Object.keys(G.CVR).filter(function(k){return G.CVR[k]});
var f=$('#cvF'),t=$('#cvT'),of=f.value||'USD',ot=t.value||'TRY';
f.innerHTML=opts.map(function(k){return '<option value="'+k+'"'+(k===of?' selected':'')+'>'+k+'</option>'}).join('');
t.innerHTML=opts.map(function(k){return '<option value="'+k+'"'+(k===ot?' selected':'')+'>'+k+'</option>'}).join('');
if(opts.indexOf(of)<0)f.value=opts.indexOf('USD')>=0?'USD':opts[0];
if(opts.indexOf(ot)<0)t.value='TRY';
$('#cvHint').textContent=G.FXR?'Kur: open.er-api (günlük) + worker USD/TRY':'Kur: bot/worker verisi (günlük)';
converterCalc()})}
export function converterCalc(){if(!G.CVR)return;
var a=Number($('#cvA').value||0),f=$('#cvF').value,t=$('#cvT').value;
if(!G.CVR[f]||!G.CVR[t]){$('#cvO').textContent='—';return}
var v=a*G.CVR[f]/G.CVR[t];
$('#cvO').textContent=isFinite(v)?nf(v,v>=1000?2:4)+' '+t:'—'}
/* ===== Araçlar: masonry (kart en kısa sütuna konur; ölü alan kalmaz) ===== */
var masoT=null,masoLock=false;
function masonry(){$$('#v-menu .wgs,#v-menu .mcols').forEach(function(box){
if(!box._items)box._items=Array.prototype.slice.call(box.children);
var w=box.clientWidth;if(!w)return;var n=Math.max(1,Math.min(3,Math.floor((w+13)/303)));
if(masoLock&&box._n===n)return;box._n=n;
box.classList.add('mas');while(box.firstChild)box.removeChild(box.firstChild);
var cols=[];for(var i=0;i<n;i++){var c=document.createElement('div');c.className='mcol';box.appendChild(c);cols.push(c)}
box._items.forEach(function(it){cols[0].appendChild(it)});
var hs=box._items.map(function(it){return it.offsetHeight+13}),k=box._items.length,best=null,bm=1e9,as=new Array(k).fill(0);
if(n>1){(function go(i,sums){if(i===k){var m=Math.max.apply(null,sums);if(m<bm-1){bm=m;best=as.slice()}return}
for(var c=0;c<n;c++){as[i]=c;sums[c]+=hs[i];if(Math.max.apply(null,sums)<bm)go(i+1,sums);sums[c]-=hs[i]}})(0,new Array(n).fill(0))}
box._items.forEach(function(it,i){cols[best?best[i]:0].appendChild(it)})})}
function masonryLater(){clearTimeout(masoT);masoT=setTimeout(masonry,120)}
if(window.ResizeObserver){var mro=new ResizeObserver(masonryLater);$$('#v-menu .wgs>*,#v-menu .mcols>*').forEach(function(e){mro.observe(e)})}
window.addEventListener('resize',masonryLater);
$('#v-menu').addEventListener('click',function(e){if(e.target.closest('summary'))masoLock=true},true);
masonryLater();
/* Araçlar iki bölüm: Günlük araçlar | Ayarlar. Alt çubuktan/namazdan gelince araçlar, ⚙ düğmesinden gelince ayarlar açılır */
document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-mn],[data-view="menu"],[data-gopray]');if(!t)return;var ay=t.dataset.mn==='ay';
$('#v-menu').classList.toggle('ay',ay);$$('#mnTabs button').forEach(function(b){b.classList.toggle('on',(b.dataset.mn==='ay')===ay)});masoLock=false;masonryLater()});
/* ===== mobil: Araçlar kartlarının hepsi açılır-kapanır (PC'de yalnız <details> olanlar) ===== */
(function(){var MQ=window.matchMedia('(max-width:900px)'),S2=LS.g('radar_mfold',{});
var defs=[['#wgWeather','w','.wgh'],['.wgstack','p','#wgPray>.wgh'],['#wgAir','a','.wgh'],['#v-menu .cp:not(.fold):not(.sitemap)','t','.cph']];
function setup(card,key,hs){var h=card.querySelector(hs.charAt(0)==='#'?hs:':scope>'+hs)||card.querySelector(hs);if(!h)return;card.classList.add('mfold');card.dataset.mk=key;h.classList.add('mh');if(h.parentElement!==card)h.parentElement.classList.add('mhd');
if(S2[key])card.classList.add('mclosed');h.addEventListener('click',function(e){if(!MQ.matches||e.target.closest('button,a,input,select'))return;
card.classList.toggle('mclosed');S2[key]=card.classList.contains('mclosed')?1:0;LS.s('radar_mfold',S2);masonryLater()})}
var seen=0;defs.forEach(function(d){$$(d[0]).forEach(function(c){setup(c,d[1]+(seen++),d[2])})});
/* çeviri + görünüm kartları aynı seçiciyle geliyor: anahtarlar sıra numarasıyla benzersiz */
})();
/* ===== açılır-kapanır paneller (durum bu cihazda saklanır) ===== */
(function(){var F=LS.g('radar_fold',{});$$('details.fold').forEach(function(d){var k=d.dataset.fold;if(F[k])d.open=true;d.addEventListener('toggle',function(){masoLock=true;F[k]=d.open?1:0;LS.s('radar_fold',F)})})})();
// Alt katmanların çağırdığı fonksiyonlar (H kancası)
Object.assign(H,{prayLoad,widgets});
