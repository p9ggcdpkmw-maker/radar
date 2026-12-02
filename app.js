/* RADAR — app.js (tools/split_app.mjs ile app.js'ten taşındı) */
import {G,H} from './js/state.js?v=85';
import {$,$$,CLEAN_URL,LS,NOTIFY_URL,PROXY,TZ,clamp,copyTxt,esc,hhmm,jget,jpost,nf,redrawSparks,toast} from './js/util.js?v=85';
import {BASE,BD_USER,CATS,EXTRA,FV,LANGS,MT,OFF,ORDER,S,SC,STATIONS,wx} from './js/state.js?v=85';
import {DL_LIST,applyTheme,ask,briefItems,catArrows,clearFilters,closeM,closePal,fillVoices,findNews,fvBind,fvPush,hidePop,loadData,maybeMore,mq,openM,openMap,openNews,openPal,palFill,palMove,renderBrief,renderCats,renderFavUniv,renderFeed,renderLater,renderSaved,renderUsage,rowArrows,setTheme,showAI,speak,stopSpeak,toggleLater,toggleLike,toggleSave,trackUsage,updateNSave} from './js/feed.js?v=85';
import {binLoad,cgLoad,cgMktLoad,findFx,fngLoad,gramBase,heatCoins,mkEnter,mkLeave,mkTickers,openCoin,openHist,openStock,pfLoad,pfSave,renderFav,renderMarket,renderPf,renderRail,renderVL,sentiment,stPool,treemap,vlHas,wkAll,wkLoad,wsSet} from './js/market.js?v=85';
import {liveLoad,mtIcs,mtShare,remindSet,renderScTeam,renderScores,scEnter,scFromInput,scInit,scKey,scLoad,scOpen,scShift,scToggleFav,scheduleReminders} from './js/scores.js?v=85';
/* ================= GÜNLÜK ŞERİT: sıradaki namaz vakti + son deprem =================
Namaz: aladhan (Diyanet yöntemi, hava şehri). Deprem: AFAD, radar-notify /deprem üzerinden (60 sn önbellek). */
var PRAY=null,EQS=null,EQ4=false,PMAP=[['İmsak','Fajr'],['Güneş','Sunrise'],['Öğle','Dhuhr'],['İkindi','Asr'],['Akşam','Maghrib'],['Yatsı','Isha']];
var PRAY_P=null;
function prayGet(){if(PRAY&&PRAY.day===new Date().toDateString()&&PRAY.city===G.CITY.n)return Promise.resolve({data:{timings:PRAY.t}});
if(PRAY_P&&PRAY_P.city===G.CITY.n)return PRAY_P;PRAY_P=jget('https://api.aladhan.com/v1/timings?latitude='+G.CITY.la+'&longitude='+G.CITY.lo+'&method=13',10000);PRAY_P.city=G.CITY.n;PRAY_P.catch(function(){PRAY_P=null});return PRAY_P}
function prayLoad(){if(PRAY&&PRAY.day===new Date().toDateString()&&PRAY.city===G.CITY.n)return renderDay();
prayGet().then(function(d){PRAY={t:(d.data&&d.data.timings)||{},city:G.CITY.n,day:new Date().toDateString()};renderDay()},function(){})}
function eqLoad(){jget(NOTIFY_URL+'/deprem',10000).then(function(d){EQS=Array.isArray(d.items)?d.items:[];renderDay();renderEqW();if($('#mEq').classList.contains('on'))renderEqList()},function(){})}
function prayNext(){if(!PRAY)return null;var now=new Date(),nm=now.getHours()*60+now.getMinutes();
for(var i=0;i<PMAP.length;i++){var v=String(PRAY.t[PMAP[i][1]]||'').split(':'),mm=(+v[0])*60+(+v[1]);if(isFinite(mm)&&mm>nm)return{n:PMAP[i][0],h:String(PRAY.t[PMAP[i][1]]).slice(0,5),left:mm-nm}}
return{n:'İmsak',h:String(PRAY.t.Fajr||'').slice(0,5),left:null}}
function agoMin(t){var m=Math.max(0,Math.round((Date.now()-t)/6e4));return m<60?m+' dk önce':m<1440?Math.round(m/60)+' sa önce':Math.round(m/1440)+' gün önce'}
function eqRow(q){return '<div class="eqr'+(q.mag>=4?' big':'')+'"><b>'+q.mag.toFixed(1)+'</b><span>'+esc(q.place)+'<small>'+agoMin(q.t)+' · '+Math.round(q.depth)+' km derinlik</small></span></div>'}
function renderDay(){var b=$('#dayStrip');if(!b)return;var p=prayNext(),h='';
if(p)h+='<button class="dchip" data-gopray>🕌 '+p.n+' '+esc(p.h)+(p.left!=null?' <i>'+(p.left>=60?Math.floor(p.left/60)+' sa '+(p.left%60)+' dk':p.left+' dk')+'</i>':' <i>yarın</i>')+'</button>';
if(EQS&&EQS.length){var q=EQS[0],big=EQS.filter(function(x){return x.mag>=4&&Date.now()-x.t<3*3600e3})[0];if(big)q=big;
h+='<button class="dchip'+(big?' warn':'')+'" data-eq>🌍 '+(big?'Deprem ':'Son deprem ')+'M'+q.mag.toFixed(1)+' · '+esc(q.prov||q.place)+' <i>'+agoMin(q.t)+'</i></button>'}
b.innerHTML=h;b.hidden=!h}
function renderEqW(){var b=$('#wgEqB');if(!b||!EQS)return;b.className='wgb';b.innerHTML=EQS.length?EQS.slice(0,6).map(eqRow).join('')+'<button class="btn gh w" data-eq style="margin-top:8px">Tümü ›</button><p class="hint">Kaynak: AFAD · son 24 saat, 2.0+</p>':'<p class="hint">Son 24 saatte 2.0+ deprem yok.</p>'}
function renderEqList(){var a=(EQS||[]).filter(function(q){return !EQ4||q.mag>=4});
$('#eqList').innerHTML=a.length?a.map(eqRow).join(''):'<p class="hint">Bu filtreyle deprem yok.</p>';$('#eq4').classList.toggle('pri',EQ4)}
function openEq(){openM('#mEq');if(!EQS)$('#eqList').innerHTML='<div class="skb"></div>';else renderEqList();eqLoad()}
document.addEventListener('click',function(e){var t=e.target.closest('[data-eq],[data-gopray],#eq4');if(!t)return;
if(t.id==='eq4'){EQ4=!EQ4;renderEqList();return}
if(t.dataset.gopray!=null){setView('menu');setTimeout(function(){var w=$('#wgPray');if(w)w.scrollIntoView({behavior:'smooth',block:'center'})},200);return}
closeM();openEq()});
/* ================= YAŞAM WIDGET'LARI ================= */
function wgb(id){return $('#'+id+' .wgb')}
function widgets(retry){var wn=$('#wxName');if(wn)wn.textContent=G.CITY.n;var rb=$('#wxRetry');if(rb)rb.hidden=!retry;
jget('https://api.open-meteo.com/v1/forecast?latitude='+G.CITY.la+'&longitude='+G.CITY.lo+'&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone='+encodeURIComponent(TZ)+'&forecast_days=7',11000).then(function(d){
var c=d.current||{},hr=d.hourly||{},dy=d.daily||{},w=wx(c.weather_code);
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
function converterCalc(){if(!G.CVR)return;
var a=Number($('#cvA').value||0),f=$('#cvF').value,t=$('#cvT').value;
if(!G.CVR[f]||!G.CVR[t]){$('#cvO').textContent='—';return}
var v=a*G.CVR[f]/G.CVR[t];
$('#cvO').textContent=isFinite(v)?nf(v,v>=1000?2:4)+' '+t:'—'}
/* ================= RADYO ================= */
function buildStations(){STATIONS.length=0;
BASE.forEach(function(s){if(!OFF.has(s.n))STATIONS.push(s)});
EXTRA.forEach(function(x){if(!OFF.has(x.n)&&!STATIONS.some(function(s){return s.n===x.n}))STATIONS.push(x)})}
function rebuildStations(){var nm=G.curSt>=0&&STATIONS[G.curSt]?STATIONS[G.curSt].n:null;
buildStations();G.curSt=-1;
if(nm)STATIONS.forEach(function(s,i){if(s.n===nm)G.curSt=i});
renderRadio();renderHealth()}
function renderRadio(){var order=STATIONS.map(function(s,i){return i}).sort(function(a,b){return (S.fav.has(STATIONS[b].n)?1:0)-(S.fav.has(STATIONS[a].n)?1:0)});
$('#radioGrid').innerHTML=order.map(function(i){var s=STATIONS[i],playing=G.curSt===i&&!$('#audio').paused,t=MT.rtest[s.n];
var badge=t==='ok'?'<span class="rsg ok">✓ çalışıyor</span>':t==='bad'?'<span class="rsg bad">✗ yanıt yok</span>':t==='busy'?'<span class="rsg">test…</span>':'';
return '<div class="rs'+(G.curSt===i?' on':'')+'" data-i="'+i+'"><div class="rsp" role="button" tabindex="0" aria-label="Oynat">'+(playing?'❚❚':'▶')+'</div>'+
'<div class="rsb"><b>'+esc(s.n)+'</b><span>'+esc(s.d)+'</span><br><span class="rsg">'+esc(s.g)+'</span>'+
(s.urls.length>1?'<span class="rsg mir">'+s.urls.length+' mirror</span>':'')+badge+'</div>'+
'<span class="rsf'+(S.fav.has(s.n)?' on':'')+'" role="button" tabindex="0" data-f="'+esc(s.n)+'" aria-label="Favori">'+(S.fav.has(s.n)?'★':'☆')+'</span></div>'}).join('')}
function renderHealth(){var ok=0,bad=0;
STATIONS.forEach(function(s){if(MT.rtest[s.n]==='ok')ok++;else if(MT.rtest[s.n]==='bad')bad++});
$('#rhStat').textContent=ok+' çalışıyor · '+bad+' yanıt yok · '+(STATIONS.length-ok-bad)+' bekliyor';
$('#rHide').hidden=bad===0;$('#rShow').hidden=OFF.size===0}
function reallyPlaying(){var a=$('#audio');
return !!a&&!a.paused&&(a.readyState>=2||a.currentTime>0||(a.buffered&&a.buffered.length>0))}
function cleanupAttempt(){var a=$('#audio');
if(G.attOk){a.removeEventListener('playing',G.attOk);G.attOk=null}
if(G.attErr){a.removeEventListener('error',G.attErr);G.attErr=null}}
function destroyHls(){if(G.hls){try{G.hls.destroy()}catch(e){}G.hls=null}}
var HLS_P=null;
function loadHls(){return HLS_P||(HLS_P=new Promise(function(ok,no){var x=document.createElement('script');x.src='https://cdn.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js';x.crossOrigin='anonymous';x.onload=ok;x.onerror=function(){HLS_P=null;no()};document.head.appendChild(x)}))}
function attempt(s,tok){cleanupAttempt();destroyHls();
var a=$('#audio');a.volume=S.vol;a.muted=S.muted;
var u=s.urls[G.mIdx]||s.urls[0],isH=u.indexOf('.m3u8')>=0,url=isH?PROXY+encodeURIComponent(u):u;
clearTimeout(G.wd);
G.wd=setTimeout(function(){if(tok!==G.playTok)return;reallyPlaying()?radioSuccess(s):radioFail(s,tok)},25000);
$('#plState').textContent='bağlanıyor… ('+(G.mIdx+1)+'/'+s.urls.length+')';
G.attOk=function(){if(tok===G.playTok)radioSuccess(s)};
G.attErr=function(){if(tok===G.playTok)radioFail(s,tok)};
a.addEventListener('playing',G.attOk);a.addEventListener('error',G.attErr);
var go=function(){if(tok===G.playTok)radioFail(s,tok)};
if(isH&&!window.Hls&&!a.canPlayType('application/vnd.apple.mpegurl')){loadHls().then(function(){if(tok===G.playTok)attempt(s,tok)},go);return}
if(isH&&window.Hls&&window.Hls.isSupported()){
G.hls=new window.Hls({maxBufferLength:20});G.hls.loadSource(url);G.hls.attachMedia(a);
G.hls.on(window.Hls.Events.MANIFEST_PARSED,function(){if(tok===G.playTok)a.play().catch(go)});
G.hls.on(window.Hls.Events.ERROR,function(ev,d){if(d&&d.fatal)go()})}
else{a.src=url;a.play().catch(go)}}
function radioSuccess(s){clearTimeout(G.wd);cleanupAttempt();G.radioBusy=false;
MT.playedOk.add(s.n);MT.rtest[s.n]='ok';
$('#plState').textContent=S.muted?'sessiz · çalıyor':'canlı çalıyor';
renderRadio();renderHealth();plSync()}
function radioFail(s,tok){if(tok!==G.playTok)return;
if(reallyPlaying()){radioSuccess(s);return}
clearTimeout(G.wd);cleanupAttempt();G.mIdx++;
if(G.mIdx<s.urls.length){attempt(s,tok);return}
G.radioBusy=false;
if(!MT.playedOk.has(s.n))MT.rtest[s.n]='bad';
$('#plState').textContent='açılamadı ('+s.urls.length+' mirror denendi)';
var now=Date.now();
if(!MT.toastOnce[s.n]||now-MT.toastOnce[s.n]>600000){MT.toastOnce[s.n]=now;
toast('⚠️ '+esc(s.n)+' şu an açılamadı — tüm mirrorlar denendi','err')}
renderRadio();renderHealth()}
function play(i){var a=$('#audio'),s=STATIONS[i];if(!s)return;
if(G.curSt===i&&!a.paused){a.pause();return}
G.curSt=i;G.mIdx=0;G.playTok++;G.radioBusy=true;pushRecent(s.n);
$('#plName').textContent=s.n;$('#plState').textContent='bağlanıyor…';mediaSync(s);
$('#player').classList.add('on');measure();
attempt(s,G.playTok);renderRadio()}
function probe(u){return new Promise(function(res){
var done=false,fin=function(v){if(!done){done=true;res(v)}};
var isH=u.indexOf('.m3u8')>=0;
var ac=new AbortController(),t1=setTimeout(function(){ac.abort()},9000);
fetch(PROXY+encodeURIComponent(u),{cache:'no-store',signal:ac.signal}).then(function(r){
clearTimeout(t1);if(!r.ok)throw 0;
if(isH)return r.text().then(function(tx){if(tx.indexOf('#EXT')<0)throw 0;fin(true)});
var ct=(r.headers.get('content-type')||'').toLowerCase();
if(ct&&ct.indexOf('audio')<0&&ct.indexOf('mpeg')<0&&ct.indexOf('octet-stream')<0&&ct.indexOf('mp4')<0)throw 0;
fin(true)}).catch(function(){
clearTimeout(t1);
var ac2=new AbortController(),t2=setTimeout(function(){ac2.abort()},6000);
fetch(u,{mode:'no-cors',cache:'no-store',signal:ac2.signal}).then(function(){clearTimeout(t2);fin(true)}).catch(function(){clearTimeout(t2);fin(false)})});
setTimeout(function(){fin(false)},17000)})}
async function testAll(){if(MT.testing)return;MT.testing=true;
var btn=$('#rTest');btn.disabled=true;var ok=0;
for(var i=0;i<STATIONS.length;i++){var s=STATIONS[i];
MT.rtest[s.n]='busy';renderHealth();
var good=false;
for(var m=0;m<s.urls.length;m++){if(await probe(s.urls[m])){good=true;break}}
if(good||MT.playedOk.has(s.n)){MT.rtest[s.n]='ok';ok++}else MT.rtest[s.n]='bad';
renderRadio();renderHealth()}
MT.testing=false;btn.disabled=false;
toast('🩺 Test bitti: '+ok+'/'+STATIONS.length+' kanal çalışıyor')}
function hideBad(){STATIONS.forEach(function(s){if(MT.rtest[s.n]==='bad')OFF.add(s.n)});
LS.s('radar_radio_off',Array.from(OFF));rebuildStations()}
function showHidden(){OFF.clear();LS.s('radar_radio_off',[]);rebuildStations()}
function pushRecent(n){var r=LS.g('radar_radio_recent',[]);r=[n].concat(r.filter(function(x){return x!==n})).slice(0,5);LS.s('radar_radio_recent',r);renderRecent()}
function renderRecent(){var r=LS.g('radar_radio_recent',[]),box=$('#recentRow');if(!box)return;
if(!r.length){box.innerHTML='';box.style.display='none';return}
box.style.display='';box.innerHTML='<span style="font:900 10px var(--sans);letter-spacing:1.2px;color:var(--ink3);align-self:center">SON:</span>'+r.map(function(n){return '<div class="trend" role="button" tabindex="0" data-rn="'+esc(n)+'">📻 '+esc(n)+'</div>'}).join('')}
function stationStep(d){if(!STATIONS.length)return;var i=G.curSt<0?(d>0?0:STATIONS.length-1):(G.curSt+d+STATIONS.length)%STATIONS.length;play(i);toast('📻 '+esc(STATIONS[i].n))}
function mediaSync(s){if(!('mediaSession'in navigator))return;try{
navigator.mediaSession.metadata=new MediaMetadata({title:s.n,artist:'RADAR Radyo · canlı',album:'RADAR',artwork:[{src:'icon-192.png',sizes:'192x192',type:'image/png'},{src:'icon-512.png',sizes:'512x512',type:'image/png'}]});
navigator.mediaSession.setActionHandler('play',function(){var a=$('#audio');if(G.curSt<0)play(0);else a.play().catch(function(){})});
navigator.mediaSession.setActionHandler('pause',function(){$('#audio').pause()});
navigator.mediaSession.setActionHandler('previoustrack',function(){stationStep(-1)});
navigator.mediaSession.setActionHandler('nexttrack',function(){stationStep(1)});
navigator.mediaSession.setActionHandler('seekbackward',null);
navigator.mediaSession.setActionHandler('seekforward',null);
navigator.mediaSession.setActionHandler('seekto',null);
}catch(e){}}
function plSync(){var a=$('#audio'),on=!a.paused;
if('mediaSession'in navigator){try{navigator.mediaSession.playbackState=on?'playing':'paused'}catch(e){}}
$('#player').classList.toggle('playing',on);
$('#plToggle').textContent=on?'❚❚':'▶';
if(G.curSt>=0&&!G.radioBusy)$('#plState').textContent=on?(S.muted?'sessiz · çalıyor':'canlı çalıyor'):'duraklatıldı';
if(S.view==='radio')renderRadio()}
function citySet(){var q=$('#cityIn').value.trim();if(!q)return;
jget('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(q)+'&count=1&language=tr',8000).then(function(d){
var r=(d.results||[])[0];if(!r){toast('Şehir bulunamadı','warn');return}
G.CITY={n:r.name,la:r.latitude,lo:r.longitude};LS.s('radar_city',G.CITY);
$('#cityNow').textContent=G.CITY.n;$('#cityIn').value='';widgets();prayLoad();toast('📍 '+esc(G.CITY.n))
}).catch(function(){toast('Şehir araması başarısız','err')})}
function measure(){var tb=$('#tabbar'),pl=$('#player');
var tH=(tb&&getComputedStyle(tb).display!=='none')?tb.offsetHeight:0;
var pH=(pl&&pl.classList.contains('on'))?pl.offsetHeight:0;
document.documentElement.style.setProperty('--tab',tH+'px');
document.documentElement.style.setProperty('--pl',pH+'px')}
/* ================= NAV / URL ================= */
function setView(v){S.view=v;LS.s('radar_view',v);
$$('.view').forEach(function(s){s.classList.toggle('on',s.id==='v-'+v)});
$$('#sideNav .nav-i,#tabbar .tb').forEach(function(b){b.classList.toggle('on',b.dataset.view===v)});
$('#app').dataset.rail=v==='feed'?'1':'0';
if(v==='market')mkEnter();else mkLeave();
if(v==='radio'){renderRadio();renderHealth();if(!MT.radioAuto){MT.radioAuto=true;setTimeout(testAll,500)}}
if(v==='scores')scEnter();
if(v==='saved'){renderSaved();renderFavUniv()}
if(v==='menu'){renderUsage();renderAbout()}
if(v==='feed'){renderCats();renderFeed()}
scrollTo({top:0,behavior:'auto'});syncUrl();measure()}
function hello(){var h=new Date().getHours(),g='İyi geceler',i='🌙';
if(h>=5&&h<12){g='Günaydın';i='☀️'}else if(h>=12&&h<18){g='İyi günler';i='🌤️'}else if(h>=18&&h<22){g='İyi akşamlar';i='🌆'}
$('#hello').textContent=g+' '+i}
function calMark(){var c=$('#calW');if(c){c.classList.toggle('on',!!S.arch);c.title=S.arch?'Arşiv: '+S.arch+' (dokun: bugüne dön)':'Geçmiş günler'}}
function tickClock(){var c=$('#clockM');if(c)c.textContent=hhmm(new Date())}
function fromURL(){try{var p=new URLSearchParams(location.search),v=p.get('v'),c=p.get('cat'),t=p.get('tone'),q=p.get('q');
if(c&&(c==='all'||CATS[c]))S.cat=c;if(t&&['pozitif','nötr','negatif'].indexOf(t)>=0)S.tone=t;if(q)S.q=q;
if(v&&['feed','market','radio','scores','saved','menu'].indexOf(v)>=0)S.view=v;if(v==='harita')S.openMap=true;if(p.get('deprem'))S.openEq=true;
$$('#toneSeg button').forEach(function(b){b.classList.toggle('on',b.dataset.tone===S.tone)})}catch(e){}}
function filterURL(){var p=new URLSearchParams();if(S.view!=='feed')p.set('v',S.view);if(S.cat!=='all')p.set('cat',S.cat);
if(S.tone!=='all')p.set('tone',S.tone);if(S.q)p.set('q',S.q);var q=p.toString();return location.origin+location.pathname+(q?'?'+q:'')}
function syncUrl(){try{if(location.protocol!=='file:')history.replaceState(null,'',filterURL())}catch(e){}}
function archInit(){jget('archive/index.json?t='+Date.now(),9000).then(function(d){
var ds=(d.dates||[]).slice().sort(function(a,b){return String(b.date).localeCompare(String(a.date))});
var html='<option value="">📅 Bugün</option>'+ds.map(function(x){return '<option value="'+esc(x.path)+'">📅 '+esc(x.date)+'</option>'}).join('');
$('#archSel').innerHTML=html;$('#archSelM').innerHTML=html;
$('#archSel').value=S.arch;$('#archSelM').value=S.arch;calMark()}).catch(function(){})}
function applyArch(path){S.arch=path||'';
$('#archSel').value=S.arch;$('#archSelM').value=S.arch;calMark();
var b=$('#archBanner');
if(S.arch){var m=S.arch.match(/(\d{4}-\d{2}-\d{2})/);b.className='note arch show';
b.innerHTML='📅 <b>Arşiv:</b> '+(m?m[1]:esc(S.arch))+' — dondurulmuş geçmiş veri. Canlı akış için “Bugün” seç.';
$('#helloSub').textContent='Arşiv görüntüleniyor'}
else{b.className='note';$('#helloSub').textContent='Bugün dünyada neler oluyor?'}
G.booting=true;renderFeed();loadData()}
// Ana ekrandan (uygulama modu) açıldığında tarayıcının yenile tuşu yok: yeni sürümü al, yoksa sayfayı baştan yükle.
function isApp(){return (window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true}
function refreshAll(){if(isApp()&&'serviceWorker' in navigator){toast('Güncelleniyor…');
navigator.serviceWorker.getRegistration().then(function(reg){if(!reg)return location.reload();
return reg.update().then(function(){if(reg.waiting)reg.waiting.postMessage('SKIP_WAITING');else location.reload()})}).catch(function(){location.reload()});return}
toast('Yenileniyor…');loadData();
if(S.view==='market')Promise.all([binLoad(),wkLoad(),cgLoad(),fngLoad()]).then(renderMarket)}
function toggleMute(){S.muted=!S.muted;LS.s('radar_muted',S.muted);$('#audio').muted=S.muted;
plSync();toast(S.muted?'Tüm sesler kapatıldı':'Ses açık')}
/* ================= MENÜ ================= */
var PREFS_OPEN=LS.g('radar_prefs_open',false);
function renderPrefs(){var box=$('#prefs');box.innerHTML=ORDER.filter(function(k){return k!=='all'}).map(function(k){var on=!S.prefs||S.prefs.indexOf(k)>=0;
return '<div class="pref'+(on?' on':'')+'" role="button" tabindex="0" data-k="'+k+'"><i style="background:'+CATS[k].c+'"></i>'+CATS[k].l+'<span class="bx">✓</span></div>'}).join('');
box.hidden=!PREFS_OPEN;var st=$('#prefsState');if(st)st.textContent=PREFS_OPEN?'açık':'kapalı'}
function togglePref(k){var base=ORDER.filter(function(x){return x!=='all'});var c=S.prefs?S.prefs.slice():base.slice();
c.indexOf(k)>=0?c=c.filter(function(x){return x!==k}):c.push(k);
if(!c.length){toast('En az bir kategori seçili olmalı','warn');return}
S.prefs=c.length===base.length?null:c;
S.prefs?LS.s('radar_prefs',S.prefs):LS.d('radar_prefs');
renderPrefs();renderFeed()}
// Kaynaklarımız: seçim kriteri + kaynak başına 7 günlük tıklama tuzağı oranı (bot ölçer).
function renderSources(){var box=$('#srcList');if(!box)return;
if(!G.SRCS.length){box.innerHTML='<p class="hint" style="margin:0">Kaynak istatistiği botun bir sonraki turunda oluşur.</p>';return}
box.innerHTML='<p class="hint" style="margin:0 0 8px">RADAR yalnız tıklama tuzağı yapmayan kaynakları kullanır. Her başlık "kimdir, kaç yaşında", "işte…", "şok", BÜYÜK HARF ünlem gibi kalıplara göre taranır; tuzak başlıklar akışa hiç girmez. Etiket sahiplik türüdür (Kamu · Özel · Uluslararası), yorum değildir.</p>'+
'<div class="srct">'+G.SRCS.map(function(r){var pc=Math.round((r.rate||0)*100);return '<div class="srcr'+(r.flag?' bad':'')+'"><b>'+esc(r.source)+'</b><span class="own o-'+esc(r.owner)+'">'+esc(r.owner)+'</span><span>'+r.n+' haber</span><span class="'+(pc?'w':'g')+'">'+(pc?'%'+pc+' tuzak'+(r.flag?' ⚠️':''):'✓ temiz')+'</span><button class="mini hsb" data-hsrc="'+esc(r.source)+'" title="Bu kaynağı akışta gizle/göster">'+(S.hideSrc.indexOf(r.source)>=0?'👁':'🚫')+'</button></div>'}).join('')+'</div><p class="hint" style="margin:8px 0 0">Son 7 gün · oran = kaynağın akıştan çıkarılan başlıkları. ⚠️ = %15 üstü, kaynak gözden geçirilir.</p>'}
function renderAbout(){$('#about').innerHTML='<p><b>RADAR</b> · sunucusuz haber &amp; piyasa terminali.</p>'+
'<p style="margin-top:8px">Model: <code>'+esc(G.META&&G.META.model||'—')+'</code><br>Haber: <code>'+G.NEWS.length+'</code> · Kripto çifti: <code>'+MT.bin.length+'</code><br>Üretim: <code>'+(G.META&&G.META.generated_at?new Date(G.META.generated_at).toLocaleString('tr-TR'):'—')+'</code></p>'+
'<p style="margin-top:8px">Özetler AI ürünüdür, hata içerebilir; kaynak bağlantısı her zaman verilir. Kripto verisi Binance\'ten canlıdır. Hisseler ücretsiz kaynaklardan ~15 dk gecikmelidir. Altın fiyatları <b>truncgil</b>\'den gelir (alış/satış); has/gram altın uluslararası spot bazlıdır, Kapalıçarşı primi dahil değildir. Kuyumcu tahmini işçilik primiyle hesaplanır, gerçek kuyumcu fiyatı değildir. Piyasa saatleri resmî tatilleri içermez.</p>'}
function exportSaved(){var items=G.NEWS.filter(function(n){return S.savedSet.has(n.link)});
var missing=Array.from(S.savedSet).filter(function(l){return !G.NEWS.some(function(n){return n.link===l})});
if(!items.length&&!missing.length){toast('Kaydedilmiş haber yok','warn');return}
var blob=new Blob([JSON.stringify({exported_at:new Date().toISOString(),count:items.length,items:items,not_in_feed:missing},null,2)],{type:'application/json'});
var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='radar-kayit-'+new Date().toISOString().slice(0,10)+'.json';
document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},2000);toast('JSON indirildi')}
function exportCSV(){var wk=wkAll();
if(!MT.bin.length&&!wk.length){toast('Piyasa verisi yok — önce Piyasa sekmesini aç','warn');return}
var rows=[['Tur','Sembol','Ad','Fiyat','Degisim_Yuzde','Hacim','Piyasa_Degeri','Kaynak']];
MT.bin.slice().sort(function(a,b){return b.vol-a.vol}).slice(0,100).forEach(function(x){rows.push(['kripto',x.sym,x.base+'/'+x.quote,x.v,x.p==null?'':x.p.toFixed(2),x.vol,'','Binance'])});
wk.forEach(function(q){if(['st','bist','us','idx','fx','metal'].indexOf(q.grp)>=0)rows.push([q.grp,q.k,q.n||q.k,q.v,q.p==null?'':Number(q.p).toFixed(2),q.vol||'',q.mcap||'',q.src||'worker'])});
var csv='\uFEFF'+rows.map(function(r){return r.map(function(c){c=String(c==null?'':c);return /[";\n\r]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c}).join(';')}).join('\r\n');
var blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='radar-piyasa-'+new Date().toISOString().slice(0,10)+'.csv';
document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},2000);
toast('CSV indirildi (Excel uyumlu)')}
function doTranslate(){var txt=$('#trIn').value.trim(),out=$('#trOut');
if(!txt){out.textContent='Bir metin gir.';return}
if(txt.length>500){out.textContent='En fazla 500 karakter çevrilebilir.';return}
var f=$('#trFrom').value,t=$('#trTo').value;out.textContent='Çevriliyor…';
jget('https://api.mymemory.translated.net/get?q='+encodeURIComponent(txt)+'&langpair='+(f==='auto'?'Autodetect':f)+'|'+t,10000).then(function(d){
var r=d&&d.responseData&&d.responseData.translatedText;
if(r&&r.indexOf('MYMEMORY WARNING')<0){out.textContent=r;return}throw 0
}).catch(function(){return jget('https://lingva.ml/api/v1/'+(f==='auto'?'auto':f)+'/'+t+'/'+encodeURIComponent(txt),10000).then(function(d){
if(d&&d.translation){out.textContent=d.translation;return}throw 0})
}).catch(function(){out.textContent='Çeviri yapılamadı. Metni kısaltıp tekrar dene.'})}
/* ================= OLAY BAĞLAMA (en sonda, DOM hazır) ================= */
function bindEvents(){
$$('#sideNav .nav-i,#tabbar .tb').forEach(function(b){b.addEventListener('click',function(){setView(b.dataset.view)})});
$$('[data-goto]').forEach(function(b){b.addEventListener('click',function(){setView(b.dataset.goto)})});
$$('#themeSeg button,#themeSegSide button').forEach(function(b){b.addEventListener('click',function(){setTheme(b.dataset.theme)})});
var THEME_CYCLE=['dark','light','sepia'];
var thToggle=function(){var cur=document.documentElement.getAttribute('data-theme');
var i=THEME_CYCLE.indexOf(cur);setTheme(THEME_CYCLE[(i+1)%THEME_CYCLE.length])};
$('#btnTheme').addEventListener('click',thToggle);$('#btnThemeM').addEventListener('click',thToggle);
$$('#densSeg button,#densSegSide button').forEach(function(b){b.addEventListener('click',function(){S.dens=b.dataset.d;LS.s('radar_dens',S.dens);applyTheme()})});
['fontRange','fontRange2'].forEach(function(id){$('#'+id).addEventListener('input',function(e){S.fs=Number(e.target.value);LS.s('radar_fs',S.fs);applyTheme()})});
var bindSw=function(id,get,set){$('#'+id).addEventListener('click',function(){set(!get());applyTheme();renderFeed()})};
bindSw('swImg',function(){return S.noimg},function(v){S.noimg=v;LS.set('radar_hide_images',v)});
bindSw('swImgSide',function(){return !S.noimg},function(v){S.noimg=!v;LS.set('radar_hide_images',!v)});
bindSw('swMotion',function(){return S.nomotion},function(v){S.nomotion=v;LS.s('radar_nomotion',v)});
bindSw('swMotionSide',function(){return !S.nomotion},function(v){S.nomotion=!v;LS.s('radar_nomotion',!v)});
bindSw('sw12',function(){return S.h12},function(v){S.h12=v;LS.set('radar_age_12h',v)});
bindSw('swBias',function(){return S.biasOff},function(v){S.biasOff=v;LS.set('radar_bias_filter',v)});
bindSw('swCalm',function(){return S.calm},function(v){S.calm=v;LS.set('radar_calm',v)});
bindSw('swAlert',function(){return S.alert},function(v){S.alert=v;LS.s('radar_alert_on',v);MT.alr={};
if(v&&'Notification'in window&&Notification.permission==='default')Notification.requestPermission().catch(function(){})});
$('#toTop').addEventListener('click',function(){scrollTo({top:0,behavior:S.nomotion?'auto':'smooth'})});
$('#prefsToggle').addEventListener('click',function(){PREFS_OPEN=!PREFS_OPEN;LS.s('radar_prefs_open',PREFS_OPEN);renderPrefs()});
$('#thRange').addEventListener('input',function(e){S.th=Number(e.target.value);$('#thVal').textContent='%'+S.th;LS.s('radar_alert_th',S.th);MT.alr={}});
$$('#briefTabs button').forEach(function(b){b.addEventListener('click',function(){S.brief=b.dataset.b;stopSpeak();renderBrief()})});
$('#briefText').addEventListener('click',function(e){if(e.target.closest('[data-briefmore]')){S.briefOpen=!S.briefOpen;renderBrief()}});
$('#briefAI').addEventListener('click',function(e){e.stopPropagation();showAI($('#briefAI'),{model:G.META&&G.META.model,temperature:G.META&&G.META.temperature,prompt_version:G.META&&G.META.prompt_version,generated_at:G.META&&G.META.generated_at,method:'günlük analiz'})});
$('#briefSpeak').addEventListener('click',function(){speak('Günün analizi. '+(S.brief==='genel'?briefItems().join('. ')+'. ':'')+(G.BRIEF[S.brief]||''),$('#briefSpeak'),'brief')});
$$('#toneSeg button').forEach(function(b){b.addEventListener('click',function(){S.tone=b.dataset.tone;S.limit=24;
$$('#toneSeg button').forEach(function(x){x.classList.toggle('on',x===b)});renderFeed()})});
$('#moreBtn').addEventListener('click',function(){S.limit+=24;renderFeed()});
$('#filterClear').addEventListener('click',function(){clearFilters('all')});
$('#catsL').addEventListener('click',function(){$('#cats').scrollBy({left:-220,behavior:'smooth'})});
$('#catsR').addEventListener('click',function(){$('#cats').scrollBy({left:220,behavior:'smooth'})});
$('#liveRowL').addEventListener('click',function(){$('#liveRow').scrollBy({left:-260,behavior:'smooth'})});
$('#liveRowR').addEventListener('click',function(){$('#liveRow').scrollBy({left:260,behavior:'smooth'})});
$('#liveRow').addEventListener('scroll',function(){rowArrows('liveRow')},{passive:true});
$('#cats').addEventListener('scroll',catArrows,{passive:true});
$$('#mkTabs button').forEach(function(b){b.addEventListener('click',function(){MT.tab=b.dataset.m;MT.clim=100;LS.s('radar_mk_tab',MT.tab);renderMarket()})});
$('#mkRefresh').addEventListener('click',function(){toast('Piyasa yenileniyor…');Promise.all([binLoad(),wkLoad(),cgLoad(),fngLoad(),cgMktLoad()]).then(renderMarket)});
$('#cq').addEventListener('input',function(e){MT.cq=e.target.value;MT.clim=100;renderMarket()})
$$('#cfSeg button').forEach(function(b){b.addEventListener('click',function(){MT.cf=b.dataset.f;MT.clim=100;renderMarket()})});
$('#csSel').addEventListener('change',function(e){MT.cs=e.target.value;renderMarket()});
$('#cMore').addEventListener('click',function(){MT.clim=10000;renderMarket()});
// Site haritası: ?v=harita ile paylaşılabilir; ilk ziyarette akışın üstünde bir kez önerilir.
$('#guideBtn').addEventListener('click',openMap);
document.addEventListener('click',function(e){var t=e.target.closest('[data-hgo],[data-openmap],[data-maphide],#mapCopy');if(!t)return;
if(t.id==='mapCopy'){var u=location.origin+location.pathname+'?v=harita';(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(function(){toast('Link kopyalandı','ok')},function(){prompt('Linki kopyala:',u)});return}
if(t.dataset.openmap!=null){openMap();return}
if(t.dataset.maphide!=null){LS.s('radar_mapseen',1);$('#mapHint').hidden=true;return}
closeM();if(t.dataset.hcat){S.cat=t.dataset.hcat;S.saved=false;S.limit=24}else if(t.dataset.hgo==='feed'){S.cat='all'}
setView(t.dataset.hgo);if(t.dataset.hgo==='feed'){renderCats();renderFeed()}window.scrollTo(0,0)});
$('#mListBody').addEventListener('click',function(e){var b=e.target.closest('[data-li]');if(!b)return;var n=DL_LIST[+b.dataset.li];closeM();if(n)openNews(n)});
$('#nlSub').addEventListener('click',function(){
var email=$('#nlEmail').value.trim();
if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){toast('Geçerli email gir','warn');return}
var fd=new URLSearchParams();fd.append('email',email);
fetch('https://buttondown.com/api/emails/embed-subscribe/'+BD_USER,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:fd.toString()}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);toast('✅ Abone olundu: '+esc(email));$('#nlEmail').value=''}).catch(function(){toast('Abonelik başarısız','err')});
});
$('#pfAdd').addEventListener('click',function(){
var kind=$('#pfKind').value,raw=$('#pfSym').value.trim().toLocaleUpperCase('tr'),amt=Number($('#pfAmt').value),buy=Number($('#pfBuy').value);
if(!raw||!isFinite(amt)||amt<=0||!isFinite(buy)||buy<=0){toast('Sembol, adet ve alış fiyatı gir','warn');return}
var sym=raw,cur='₺';
if(kind==='coin'){var m=MT.bin.filter(function(x){return (x.sym===raw||x.base===raw)&&x.quote==='TRY'})[0]||MT.bin.filter(function(x){return x.sym===raw||x.base===raw})[0];
if(!m){toast('Coin bulunamadı: '+esc(raw)+' (örn. BTC, ETH)','warn');return}
sym=m.sym;cur=m.quote==='TRY'?'₺':'$'}else{
var q=stPool().filter(function(x){return x.k===raw||x.disp===raw})[0];
if(!q){toast('Hisse bulunamadı: '+esc(raw)+' (örn. THYAO, AAPL)','warn');return}
sym=q.k;cur=q.grp==='bist'?'₺':'$'}
var a=pfLoad();a.push({kind:kind,sym:sym,amt:amt,buy:buy,cur:cur});pfSave(a);
$('#pfSym').value='';$('#pfAmt').value='';$('#pfBuy').value='';
renderPf();toast('💼 Eklendi: '+esc(sym))});
$('#goldPrim').addEventListener('input',function(e){G.GPRIM=Number(e.target.value);$('#gpVal').textContent='%'+G.GPRIM;LS.s('radar_gold_prim',G.GPRIM);if(MT.tab==='fx')renderMarket()});
$('#stq').addEventListener('input',function(e){MT.stq=e.target.value;renderMarket()});
$$('#stmSeg button').forEach(function(b){b.addEventListener('click',function(){MT.stMkt=b.dataset.m;renderMarket()})});
$$('#stDirSeg button').forEach(function(b){b.addEventListener('click',function(){MT.stDir=b.dataset.d;renderMarket()})});
$('#stSort').addEventListener('change',function(e){MT.stSort=e.target.value;renderMarket()});
['cvA','cvF','cvT'].forEach(function(id){var e=$('#'+id);e.addEventListener('input',converterCalc);e.addEventListener('change',converterCalc)});
$('#rTest').addEventListener('click',testAll);
$('#rHide').addEventListener('click',hideBad);
$('#rShow').addEventListener('click',showHidden);
$('#expSaved2').addEventListener('click',exportSaved);
$('#expCsv').addEventListener('click',exportCSV);
$('#copyLink').addEventListener('click',function(){copyTxt(filterURL())});
$('#wipe').addEventListener('click',function(){ask('Geçmiş sıfırlansın mı?','Okundu, beğeni ve kayıtlar silinir. Geri alınamaz.',function(){
S.read.clear();S.liked.clear();S.savedSet.clear();S.later.clear();LS.d('radar_read');LS.d('radar_liked');LS.d('radar_saved');LS.d('radar_later');
renderFeed();renderSaved();renderLater();toast('Geçmiş temizlendi')})});
$('#trSwap').addEventListener('click',function(){var f=$('#trFrom'),t=$('#trTo');if(f.value==='auto'){toast('Otomatik algılama çevrilemez','warn');return}var a=f.value;f.value=t.value;t.value=a});
$('#trGo').addEventListener('click',doTranslate);
// Sesle çeviri: tarayıcının kendi ses tanıması (Chrome, Edge, Safari 14.5+). Desteklemeyen tarayıcıda düğme gizli kalır.
(function(){var SR=window.SpeechRecognition||window.webkitSpeechRecognition,b=$('#trMic'),rec=null;if(!SR||!b)return;b.hidden=false;
var LOC={tr:'tr-TR',en:'en-US',de:'de-DE',fr:'fr-FR',es:'es-ES',ar:'ar-SA',ru:'ru-RU'};
b.addEventListener('click',function(){if(rec){rec.stop();return}
var f=$('#trFrom').value;rec=new SR();rec.lang=LOC[f]||'tr-TR';rec.interimResults=true;rec.continuous=false;
b.textContent='⏺ Dinliyor…';b.classList.add('on');
rec.onresult=function(e){var t='',fin=false;for(var i=0;i<e.results.length;i++){t+=e.results[i][0].transcript;if(e.results[i].isFinal)fin=true}
$('#trIn').value=t.slice(0,500);if(fin)doTranslate()};
rec.onerror=function(e){toast(e.error==='not-allowed'||e.error==='service-not-allowed'?'Mikrofon izni verilmedi':e.error==='no-speech'?'Ses algılanamadı, tekrar dene':'Ses tanıma çalışmadı','warn')};
rec.onend=function(){rec=null;b.textContent='🎙️ Konuş';b.classList.remove('on')};
try{rec.start()}catch(e){rec.onend()}})})();
$('#sentGo').addEventListener('click',sentiment);
$('#scRefresh').addEventListener('click',function(){scLoad(true)});
$('#scDaysL').addEventListener('click',function(e){var b=e.target.closest('[data-scday]');if(b){SC.date=b.dataset.scday;scLoad(true)}});
$('#scSrc').addEventListener('click',function(){toast(this.title)});
$('#scPrev').addEventListener('click',function(){scShift(-1)});
$('#scNext').addEventListener('click',function(){scShift(1)});
$('#scToday').addEventListener('click',function(){SC.date=scKey(new Date());scLoad(true)});
$('#scCal').addEventListener('click',function(e){var i=$('#scDate');if(i.showPicker){try{i.showPicker()}catch(x){}}});
$('#scDate').addEventListener('change',function(e){SC.date=scFromInput(e.target.value);scLoad(true)});
$$('#scSport button').forEach(function(b){b.addEventListener('click',function(){SC.sport=b.dataset.s;LS.s('radar_sc_sport',SC.sport);SC.league='all';SC.data=null;scLoad(true)})});
$$('#scStatusSeg button').forEach(function(b){b.addEventListener('click',function(){SC.status=b.dataset.t;renderScores()})});
$('#scQ').addEventListener('input',function(e){SC.q=e.target.value;renderScores();clearTimeout(SC.qTm);SC.qTm=setTimeout(function(){SC.qT=SC.q;renderScTeam()},500)});
$('#scTeam').addEventListener('click',function(e){var t=e.target.closest('[data-scjump],[data-scq]');if(!t)return;if(t.dataset.scq){var i=$('#scQ');i.value=SC.q=SC.qT=t.dataset.scq;renderScores();return}SC.date=t.dataset.scjump;scLoad(true);var l=$('#scList');if(l)l.scrollIntoView({behavior:'smooth',block:'start'})});
$('#scLeague').addEventListener('change',function(e){SC.league=e.target.value;renderScores()});
$('#scFavOnly').addEventListener('click',function(){SC.favOnly=!SC.favOnly;renderScores()});
$('#mtFavH').addEventListener('click',function(){if(SC.detail)scToggleFav(SC.detail.m.home)});
$('#mtFavA').addEventListener('click',function(){if(SC.detail)scToggleFav(SC.detail.m.away)});
$('#mtRemind').addEventListener('click',remindSet);
$('#mtIcs').addEventListener('click',mtIcs);
$('#mtShare2').addEventListener('click',mtShare);
$('#cityGo').addEventListener('click',citySet);
$('#wxRetry').addEventListener('click',function(){toast('Hava güncelleniyor…');widgets(true)});
$('#cityIn').addEventListener('keydown',function(e){if(e.key==='Enter')citySet()});
function toggleSrc(src){var i=S.hideSrc.indexOf(src);if(i>=0)S.hideSrc.splice(i,1);else S.hideSrc.push(src);LS.s('radar_hidesrc',S.hideSrc);toast(i>=0?src+' yeniden gösteriliyor':src+' gizlendi · Konsol → Kaynaklarımız\'dan geri açabilirsin','ok');renderSources();renderFeed();return i<0}
$('#nHideSrc').addEventListener('click',function(){if(!G.cur||!G.cur.source)return;var h=toggleSrc(G.cur.source);this.textContent=h?'👁 Kaynağı göster':'🚫 Kaynağı gizle'});
$('#srcList').addEventListener('click',function(e){var b=e.target.closest('[data-hsrc]');if(b)toggleSrc(b.dataset.hsrc)});
$('#nFollowSrc').addEventListener('click',function(){if(!G.cur)return;var on=FV.toggle('src',G.cur.source||'Kaynak',G.cur.source||'Kaynak');
$('#nFollowSrc').textContent=on?'★ Takip ediliyor':'★ Kaynağı takip et';$('#nFollowSrc').classList.toggle('pri',on)});
document.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target&&e.target.id==='fvKw'){var b=$('#fvKwAdd');if(b)b.click()}});
$('#btnPalette').addEventListener('click',openPal);
$('#palette').addEventListener('click',function(e){if(e.target===$('#palette'))closePal()});
$('#paIn').addEventListener('input',function(e){palFill(e.target.value);S.q=e.target.value.trim();S.limit=24;renderFeed()});
$('#paIn').addEventListener('keydown',function(e){
if(e.key==='ArrowDown'){e.preventDefault();palMove(1)}
else if(e.key==='ArrowUp'){e.preventDefault();palMove(-1)}
else if(e.key==='Enter'){e.preventDefault();if(G.palRows[G.palIdx]){closePal();openNews(G.palRows[G.palIdx])}}
else if(e.key==='Escape')closePal()});
$('#btnRefresh').addEventListener('click',refreshAll);
$('#btnRefreshM').addEventListener('click',refreshAll);
$('#btnPaletteM').addEventListener('click',openPal);
$('#archSel').addEventListener('change',function(e){applyArch(e.target.value)});
$('#archSelM').addEventListener('change',function(e){applyArch(e.target.value)});
$('#nSpeak').addEventListener('click',function(){if(!G.cur)return;speak(G.cur.title+'. '+(G.cur.why_important?'Neden önemli? '+G.cur.why_important+'. ':'')+(G.cur.summary||''),$('#nSpeak'),'news')});
$('#nSave').addEventListener('click',function(){if(!G.cur)return;toggleSave(G.cur.link);updateNSave();renderFeed()});
function readMode(){var box=$('#readBox');if(!G.cur||!box)return;
if(!box.hidden){box.hidden=true;$('#nRead').textContent='📖 Okuma modu';return}
box.hidden=false;$('#nRead').textContent='⏳ Yükleniyor…';box.textContent='';
fetch(PROXY+encodeURIComponent(G.cur.link),{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(html){
var doc=new DOMParser().parseFromString(html,'text/html');
$$('script,style,noscript,nav,footer,aside,form,iframe,button,[class*="related"],[class*="ilgili"],[class*="author"],[class*="yazar"],[class*="bio"],[class*="social"],[class*="sosyal"],[class*="share"],[class*="paylas"],[class*="comment"],[class*="yorum"],[class*="tags"],[class*="etiket"],[class*="breadcrumb"],[class*="sidebar"],[class*="widget"],[class*="newsletter"],[class*="bulten"],[class*="promo"],[class*="reklam"],[class*="advert"],[id*="related"],[id*="author"],[id*="comments"],[id*="sidebar"]',doc).forEach(function(n){n.remove()});
var root=doc.querySelector('article')||doc.querySelector('[class*="content"]')||doc.querySelector('[class*="detail"]')||doc.querySelector('main')||doc.body;
var brand=String(G.cur.source||'').toLocaleLowerCase('tr').split(' ')[0].replace(/[^a-zçğıöşü0-9]/gi,'');
var BOIL=['okuyucuları ile paylaşır','okuyucularıyla paylaşır','takip etmekten','zevk alan','öğrendiklerini','yazarı','editörü','muhabiri','mezunu','bizi takip','takip edin','abone ol','bülten','google news','google haberler','telegram','twitter','instagram','facebook','youtube','tiktok','linkedin','whatsapp','sosyal medya','ilginizi çekebilir','ayrıca bakınız','önceki haber','sonraki haber','sıradaki haber','okumaya devam','tıklayın','tıklayarak','kaynak:','fotoğraf:','getty images','reuters'];
var ps=$$('p',root).map(function(p){return (p.textContent||'').replace(/\s+/g,' ').trim()}).filter(function(t){
if(t.length<60)return false;
var low=t.toLocaleLowerCase('tr');
if(BOIL.some(function(k){return low.indexOf(k)>=0}))return false;
if(brand&&low.indexOf(brand)>=0&&t.length<260&&!/\d/.test(t))return false;
return true}).slice(0,14);
if(!ps.length)throw 0;
box.innerHTML=ps.map(function(t){return '<p style="margin-bottom:12px">'+esc(t)+'</p>'}).join('')+
'<div class="ma" style="margin:6px 0 0"><button class="btn gh" id="rdClean">🤖 AI ile daha da sadeleştir</button></div>';
$('#rdClean').addEventListener('click',aiClean);
$('#nRead').textContent='📖 Okuma modunu kapat';
}).catch(function(){
box.hidden=true;$('#nRead').textContent='📖 Okuma modu';toast('Okuma modu bu kaynak için açılamadı','warn')})}
function aiClean(){var box=$('#readBox');if(!box||!G.cur)return;
var key='radar_clean_'+G.cur.link;
var draw=function(t){box.innerHTML=t.split(/\n{2,}/).map(function(p){return '<p style="margin-bottom:12px">'+esc(p.trim())+'</p>'}).filter(function(h){return h.length>12}).join('')+
'<div class="ma" style="margin:6px 0 0"><button class="btn gh" id="rdClean">🤖 AI ile daha da sadeleştir</button></div>';
$('#rdClean').addEventListener('click',aiClean)};
var cached=LS.g(key,null);
if(cached&&cached.text&&Date.now()-cached.at<7*864e5){draw(cached.text);toast('✨ Önbellekten sadeleştirildi');return}
var b=$('#rdClean');b.disabled=true;b.textContent='⏳ Sadeleştiriliyor…';
var raw=$$('p',box).map(function(p){return p.textContent}).filter(function(t){return t&&t.indexOf('AI ile')<0}).join('\n');
jpost(CLEAN_URL,{text:raw},{ms:45000}).then(function(d){if(!d||!d.clean)throw 0;
LS.s(key,{text:d.clean,at:Date.now()});draw(d.clean);toast('✨ Sadeleştirildi (7 gün önbellek)')}).catch(function(){
b.disabled=false;b.textContent='🤖 AI ile daha da sadeleştir';toast('Sadeleştirme başarısız — worker/GROQ secret kontrol','warn')})}
$('#nRead').addEventListener('click',readMode);
$('#podcastPlay').addEventListener('click',function(){
trackUsage('Podcast')
if(!G.NEWS||!G.NEWS.length){toast('Haber yok','warn');return}
$('#podcastStatus').textContent='⏳ AI sesi hazırlanıyor…';
var top10=G.NEWS.slice(0,10).map(function(n,i){return (i+1)+'. '+n.title+'. '+n.summary}).join(' ');
var u=new SpeechSynthesisUtterance(top10);u.lang='tr-TR';u.rate=1.1;
u.onstart=function(){$('#podcastStatus').textContent='🔊 Çalıyor… ('+Math.ceil(top10.length/15)+' sn)'};
u.onend=function(){$('#podcastStatus').textContent='✅ Bitti. Tekrar dinlemek için tıkla.'};
speechSynthesis.speak(u)});
// Paylaşım linki RADAR'ın önizleme sayfası (s/<nid>.html): WhatsApp'ta başlık + özet + görsel kartı çıkar, tıklayan RADAR'da habere gelir.
$('#nShare').addEventListener('click',function(){if(!G.cur)return;var u=/^[0-9a-f]{6,40}$/.test(G.cur.nid||'')?location.origin+location.pathname.replace(/[^/]*$/,'')+'s/'+G.cur.nid+'.html':G.cur.link;
var d={title:G.cur.title,text:G.cur.title+' · RADAR',url:u};
if(navigator.share){navigator.share(d).catch(function(e){if(e&&e.name!=='AbortError')copyTxt(u)});return}copyTxt(u)});
$('#cFav').addEventListener('click',function(){var kind=MT.detailKind,key=MT.detailKey;if(!key)return;
var set=kind==='coin'?MT.cfav:MT.stfav;
set.has(key)?set.delete(key):set.add(key);
LS.s(kind==='coin'?'radar_cfav':'radar_stfav',Array.from(set));
$('#cFav').textContent=set.has(key)?'★ Favorilerde':'★ Favorilere ekle';
renderMarket()});
$('#cfOk').addEventListener('click',function(){if(G.cfFn)G.cfFn();G.cfFn=null;closeM()});
$$('[data-close]').forEach(function(b){b.addEventListener('click',closeM)});
$$('.modal').forEach(function(m){m.addEventListener('click',function(e){if(e.target===m)closeM()})});
$('#plToggle').addEventListener('click',function(){var a=$('#audio');if(a.paused){if(G.curSt<0)play(0);else a.play().catch(function(){toast('Yayın açılamadı','err')})}else a.pause()});
$('#plClose').addEventListener('click',function(){G.playTok++;clearTimeout(G.wd);cleanupAttempt();
var a=$('#audio');a.pause();a.removeAttribute('src');try{a.load()}catch(e){}
destroyHls();G.curSt=-1;G.radioBusy=false;clearTimeout(G.sleepT);$('#plSleep').value='0';
$('#player').classList.remove('on','playing');measure();renderRadio()});
$('#plPrev').addEventListener('click',function(){stationStep(-1)});
$('#plNext').addEventListener('click',function(){stationStep(1)});
$('#plVol').addEventListener('input',function(e){S.vol=Number(e.target.value);$('#audio').volume=S.vol;LS.set('radar_radio_volume',S.vol)});
$('#plSleep').addEventListener('change',function(e){clearTimeout(G.sleepT);var m=+e.target.value;if(!m)return;
toast('⏱ '+m+' dk sonra duracak');G.sleepT=setTimeout(function(){$('#audio').pause();$('#plSleep').value='0';toast('⏱ Uyku zamanlayıcı: durduruldu')},m*6e4)});
['play','pause','playing','waiting','error'].forEach(function(ev){$('#audio').addEventListener(ev,function(){
if(ev==='waiting')$('#plState').textContent='tamponlanıyor…';plSync()})});
/* --- dinamik içerik: tek delege --- */
document.addEventListener('click',function(e){
var t=e.target,el;
if(!t.closest('#pop')&&!t.closest('[data-ai]')&&!t.closest('#briefAI'))hidePop();
if(el=t.closest('[data-fc]')){clearFilters(el.dataset.fc);return}
if(el=t.closest('[data-htab]')){LS.s('radar_horo_tab',el.dataset.htab);renderFeed();return}
if(el=t.closest('[data-burc]')){var bk=el.dataset.burc;LS.s('radar_burc',LS.g('radar_burc','')===bk?'':bk);renderFeed();return}
if(el=t.closest('[data-cat]')){S.cat=el.dataset.cat;S.saved=false;S.limit=24;setView('feed');renderCats();renderFeed();return}
if(el=t.closest('.pref[data-k]')){togglePref(el.dataset.k);return}
if(el=t.closest('.pai[data-i]')){closePal();var pn=G.palRows[+el.dataset.i];if(pn)openNews(pn);return}
if(el=t.closest('[data-ai]')){var ac=el.closest('.nc');var ai=ac?((findNews(ac.dataset.link)||{}).ai):(G.cur?G.cur.ai:null);showAI(el,ai||{});return}
if(el=t.closest('.act')){var c2=el.closest('.nc');if(!c2)return;var l=c2.dataset.link;
if(el.classList.contains('sv')){toggleSave(l);el.classList.toggle('on',S.savedSet.has(l));if(G.cur&&G.cur.link===l)updateNSave();if(S.view==='saved')renderSaved()}
else if(el.classList.contains('lk'))toggleLike(l,el);
else if(el.classList.contains('lt')){toggleLater(l);el.classList.toggle('on',S.later.has(l));if(S.view==='saved')renderLater()}
return}
if(el=t.closest('[data-hist]')){openHist(el.dataset.hist);return}
if(el=t.closest('.nc')){var nn=findNews(el.dataset.link);if(nn)openNews(nn);return}
if(el=t.closest('[data-f]')){var nm=el.dataset.f;S.fav.has(nm)?S.fav.delete(nm):S.fav.add(nm);LS.s('radar_fav',Array.from(S.fav));renderRadio();return}
if(el=t.closest('.rs')){play(+el.dataset.i);return}
if(el=t.closest('[data-fav]')){var sy=el.dataset.fav;MT.cfav.has(sy)?MT.cfav.delete(sy):MT.cfav.add(sy);LS.s('radar_cfav',Array.from(MT.cfav));renderMarket();return}
if(el=t.closest('[data-stfav]')){var sk=el.dataset.stfav;MT.stfav.has(sk)?MT.stfav.delete(sk):MT.stfav.add(sk);LS.s('radar_stfav',Array.from(MT.stfav));renderMarket();return}
if(el=t.closest('tr[data-sym],.lr[data-sym],.hsq[data-sym]')){openCoin(el.dataset.sym);return}
if(el=t.closest('tr[data-stk],.lr[data-stk]')){openStock(el.dataset.stk);return}
if(el=t.closest('th[data-s]')){MT.cs=el.dataset.s;renderMarket();return}
if(el=t.closest('.tc[data-sym]')){openCoin(el.dataset.sym);return}
if(el=t.closest('.ht[data-hk],.hsq[data-hk]')){openStock(el.dataset.hk);return}
if(el=t.closest('[data-pfd]')){var pa=pfLoad();pa.splice(+el.dataset.pfd,1);pfSave(pa);renderPf();return}
if(el=t.closest('[data-rn]')){var nm=el.dataset.rn;for(var ri=0;ri<STATIONS.length;ri++){if(STATIONS[ri].n===nm){play(ri);break}}return}
if(el=t.closest('[data-scf]')){scToggleFav(el.dataset.scf);return}
if(el=t.closest('[data-lc]')){var lk2=el.dataset.lc;SC.collapsed[lk2]=!SC.collapsed[lk2];renderScores();return}
if(el=t.closest('[data-scretry]')){scLoad(true);return}
if(el=t.closest('[data-live]')){var mid=el.dataset.live,lsp=el.dataset.lsport||SC.sport,lday=scKey(new Date());setView('scores');SC.status='in';
if(lsp===SC.sport&&SC.date===lday){renderScores();scOpen(mid);return}
SC.sport=lsp;LS.s('radar_sc_sport',lsp);SC.date=lday;SC.league='all';SC.data=null;SC.dataKey='';
scLoad(true).then(function(){if(SC.dataKey!==lsp+'|'+lday)return scLoad(true)}).then(function(){scOpen(mid)});return}
if(el=t.closest('[data-gotoscores]')){setView('scores');return}
if(el=t.closest('[data-scm]')){scOpen(el.dataset.scm);return}
if(el=t.closest('[data-fvdel]')){var fp=el.dataset.fvdel.split('|');FV.del(fp[0],fp[1]);return}
if(el=t.closest('#fvTgBind')){fvBind();return}
if(el=t.closest('#fvTgSync')){fvPush(false);return}
if(el=t.closest('#fvKwAdd')){var fi=$('#fvKw'),fv=fi?fi.value.trim():'';if(!fv){toast('Kelime gir','warn');return}FV.toggle('kw',fv.toLocaleLowerCase('tr'),fv);if(fi)fi.value='';return}
if(el=t.closest('[data-favrow]')){var pp=el.dataset.favrow.split('|');if(pp[0]==='coin')openCoin(pp[1]);else openStock(pp[1]);return}
});
addEventListener('keydown',function(e){
var ae=document.activeElement,typing=ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName);
if((e.ctrlKey||e.metaKey)&&String(e.key).toLowerCase()==='k'){e.preventDefault();openPal();return}
if(e.key==='Escape'){closePal();closeM();hidePop();return}
if(typing)return;
var cards=$$('#newsGrid .nc');
if(e.key==='j'||e.key==='k'){if(!cards.length)return;e.preventDefault();
var i=cards.indexOf(ae),n2=e.key==='j'?Math.min(cards.length-1,i+1):Math.max(0,i<0?0:i-1);
cards[n2].focus();cards[n2].scrollIntoView({block:'center',behavior:'auto'});return}
if(ae&&ae.classList&&ae.classList.contains('nc')){var lk=ae.dataset.link;
if(e.key==='o'||e.key==='Enter'){e.preventDefault();var n3=findNews(lk);if(n3)openNews(n3);return}
if(e.key==='s'){e.preventDefault();toggleSave(lk);var b2=$('.sv',ae);if(b2)b2.classList.toggle('on',S.savedSet.has(lk));return}
if(e.key==='l'||e.key===' '){e.preventDefault();var b3=$('.lk',ae);toggleLike(lk,b3);return}
if(e.key==='t'){e.preventDefault();toggleLater(lk);var b4=$('.lt',ae);if(b4)b4.classList.toggle('on',S.later.has(lk));return}}
if(e.key==='/'){e.preventDefault();openPal();return}
if((e.key==='Enter'||e.key===' ')&&ae&&ae.getAttribute&&ae.getAttribute('role')==='button'){e.preventDefault();ae.click()}});
addEventListener('scroll',function(){hidePop()},{passive:true,capture:true});
// Masaüstünde dikey tekerlek, yatay şeritte (canlı maçlar vb.) yatay kaydırır.
document.addEventListener('wheel',function(e){var p=e.target.closest&&e.target.closest('.pulse');if(!p||Math.abs(e.deltaX)>Math.abs(e.deltaY)||p.scrollWidth<=p.clientWidth)return;
var max=p.scrollWidth-p.clientWidth;if((e.deltaY<0&&p.scrollLeft<=0)||(e.deltaY>0&&p.scrollLeft>=max-1))return;e.preventDefault();p.scrollLeft+=e.deltaY},{passive:false});
addEventListener('scroll',function(){var y=scrollY||pageYOffset||0;
if(innerWidth>900){if(!G.tightOn&&y>140)G.tightOn=true;else if(G.tightOn&&y<60)G.tightOn=false;
$('#topbar').classList.toggle('tight',G.tightOn)}
else{if(G.tightOn){G.tightOn=false;$('#topbar').classList.remove('tight')}
// Mobil: üst panel ekranın ~%25'ini kaplıyordu; aşağı kaydırınca gizle, yukarı kaydırınca göster.
var dy=y-(window._lastY||0);if(Math.abs(dy)>6){$('#topbar').classList.toggle('hid',dy>0&&y>120);window._lastY=y}}
var tt=$('#toTop');if(tt)tt.classList.toggle('show',y>600)},{passive:true});
addEventListener('resize',function(){catArrows();redrawSparks();measure();
if(MT.tab==='heat'&&S.view==='market')treemap(heatCoins());
if(innerWidth<=900&&G.tightOn){G.tightOn=false;$('#topbar').classList.remove('tight')}});
addEventListener('orientationchange',function(){setTimeout(measure,200)});
// iOS: klavye açıkken sabit alt panel kaydırınca ekranın ortasına çıkıyordu; yazı alanı odaktayken gizle.
document.addEventListener('focusin',function(e){if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)&&e.target.type!=='range'&&e.target.type!=='checkbox')document.body.classList.add('kb')});
document.addEventListener('focusout',function(){document.body.classList.remove('kb')});
if(mq){var mh=function(){if(S.theme==='auto')applyTheme()};mq.addEventListener?mq.addEventListener('change',mh):mq.addListener(mh)}
document.addEventListener('visibilitychange',function(){
if(document.hidden){clearInterval(MT.timer);MT.timer=0}
else{hello();tickClock();
if(S.view==='market'){mkTickers();clearInterval(MT.timer);MT.timer=setInterval(mkTickers,10000);
if(!MT.ws||MT.ws.readyState>1)wsSet(MT.wsExtra)}}});
if('IntersectionObserver'in window){
var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting)maybeMore()})},{rootMargin:'600px 0px'});
io.observe($('#ioSentinel'))}
if(window.MutationObserver){var mo=new MutationObserver(measure);mo.observe($('#player'),{attributes:true,attributeFilter:['class']})}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(measure);
addEventListener('load',measure)}
/* ================= BAŞLAT ================= */
var PRES_ID=LS.g('radar_pres_id','');
if(!PRES_ID){PRES_ID=Math.random().toString(36).slice(2,10);LS.s('radar_pres_id',PRES_ID)}
var PRES_LAST=0;
function presRender(n){if(n==null)n=PRES_LAST;else PRES_LAST=n;$$('.pres').forEach(function(e){if(!(n>0)){e.hidden=true;return}
e.hidden=false;var h='<span class="pav"></span><b>'+n+'</b><small>çevrimiçi</small>';if(e.innerHTML!==h)e.innerHTML=h;e.title=n>1?(n+' kişi şu an RADAR\'da'):'Şu an yalnız sen'})}
// Yerel test (localhost) çevrimiçi sayısını şişirmesin: otomatik testler her pencerede yeni ziyaretçi sayılıyordu.
var PRES_LOCAL=/^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(location.hostname);
function presBeat(){if(PRES_LOCAL||document.hidden)return;jpost(NOTIFY_URL+'/presence',{id:PRES_ID}).then(function(d){return d&&d.n!=null?d:jget(NOTIFY_URL+'/presence',8000)}).then(function(d){presRender(d.n||0)}).catch(function(){presRender(null)})}
function init(){
buildStations();
applyTheme();hello();tickClock();renderPrefs();renderAbout();
$('#trFrom').innerHTML=LANGS.map(function(l){return '<option value="'+l[0]+'">'+l[1]+'</option>'}).join('');
$('#trTo').innerHTML=LANGS.filter(function(l){return l[0]!=='auto'}).map(function(l){return '<option value="'+l[0]+'"'+(l[0]==='en'?' selected':'')+'>'+l[1]+'</option>'}).join('');
$('#plVol').value=S.vol;$('#goldPrim').value=G.GPRIM;$('#gpVal').textContent='%'+G.GPRIM;fillVoices();
$('#cityNow').textContent=G.CITY.n;fromURL();renderCats();renderFeed();setView(S.view);archInit();loadData();prayLoad();eqLoad();setInterval(function(){if(!document.hidden)eqLoad()},180000);setInterval(renderDay,60000);
if(S.openEq)openEq();if(S.openMap)openMap();else if(!LS.g('radar_mapseen',0)){var mh=$('#mapHint');if(mh)mh.hidden=false}
if(!G.wgDone){G.wgDone=true;widgets()}
if(S.view!=='market')Promise.all([binLoad(),cgLoad(),fngLoad()]).then(function(){renderRail();renderFav()});
// Varlık girilmişse altın alış fiyatı için worker'ı açılışta da çek (girilmemişse Nabız'a girilene kadar ertelenir).
if(S.view!=='market'&&vlHas())wkLoad().then(renderVL,function(){});
setInterval(function(){if(!S.arch&&!document.hidden)loadData()},3e5);
setInterval(hello,6e4);
setInterval(tickClock,10000);
setInterval(function(){if(G.curSt>=0&&STATIONS[G.curSt]&&reallyPlaying()){var n=STATIONS[G.curSt].n;
MT.playedOk.add(n);if(MT.rtest[n]!=='ok'){MT.rtest[n]='ok';if(S.view==='radio'){renderRadio();renderHealth()}}}},2000);
renderRecent();measure();setTimeout(measure,300);setTimeout(measure,1200);
scInit();scheduleReminders();
setInterval(function(){if(!document.hidden&&(S.view==='scores'||S.view==='feed')){scLoad(false);liveLoad(false)}},45000);
if('serviceWorker'in navigator&&location.protocol!=='file:'){
var swReg=null,swWait=null;
var showBar=function(){var b=$('#swBar');if(b)b.hidden=false};
var hook=function(reg){swReg=reg;
if(reg.waiting&&navigator.serviceWorker.controller){swWait=reg.waiting;showBar()}
reg.addEventListener('updatefound',function(){var nw=reg.installing;if(!nw)return;
nw.addEventListener('statechange',function(){if(nw.state==='installed'&&navigator.serviceWorker.controller){swWait=nw;showBar()}})});};
var go=function(){navigator.serviceWorker.register('sw.js').then(hook).catch(function(e){console.warn('SW kayıt hatası:', e)})};
document.readyState==='complete'?go():addEventListener('load',go);
var swGo=false;navigator.serviceWorker.addEventListener('controllerchange',function(){if(swGo)location.reload()});
$('#swReload').addEventListener('click',function(){var w=swWait||(swReg&&swReg.waiting);swGo=true;if(w)w.postMessage('SKIP_WAITING');else location.reload()});
setInterval(function(){if(swReg&&!document.hidden)swReg.update().catch(function(){})},1800000);}
presBeat();setInterval(presBeat,600000);}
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
$('#v-menu').addEventListener('click',function(e){if(e.target.closest('summary,#prefsToggle'))masoLock=true},true);
masonryLater();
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
bindEvents();
init();
// Alt katmanların çağırdığı fonksiyonlar (H kancası)
Object.assign(H,{widgets,setView,syncUrl,renderSources,renderAbout});
