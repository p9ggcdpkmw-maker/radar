/* RADAR — js/radio.js (tools/split_app.mjs ile app.js'ten taşındı) */
import {G,H} from './state.js?v=185';
import {$,LS,PROXY,esc,ico,jget,toast} from './util.js?v=185';
import {BASE,EXTRA,MT,OFF,S,STATIONS} from './state.js?v=185';
/* ================= RADYO ================= */
export function buildStations(){STATIONS.length=0;
BASE.forEach(function(s){if(!OFF.has(s.n))STATIONS.push(s)});
EXTRA.forEach(function(x){if(!OFF.has(x.n)&&!STATIONS.some(function(s){return s.n===x.n}))STATIONS.push(x)})}
function rebuildStations(){var nm=G.curSt>=0&&STATIONS[G.curSt]?STATIONS[G.curSt].n:null;
buildStations();G.curSt=-1;
if(nm)STATIONS.forEach(function(s,i){if(s.n===nm)G.curSt=i});
renderRadio();renderHealth()}
export function renderRadio(){var order=STATIONS.map(function(s,i){return i}).sort(function(a,b){return (S.fav.has(STATIONS[b].n)?1:0)-(S.fav.has(STATIONS[a].n)?1:0)});
$('#radioGrid').innerHTML=order.map(function(i){var s=STATIONS[i],playing=G.curSt===i&&!$('#audio').paused,t=MT.rtest[s.n];
var badge=t==='ok'?'<span class="rsg ok">✓ çalışıyor</span>':t==='bad'?'<span class="rsg bad">✗ yanıt yok</span>':t==='busy'?'<span class="rsg">test…</span>':'';
return '<div class="rs'+(G.curSt===i?' on':'')+'" data-i="'+i+'"><div class="rsp" role="button" tabindex="0" aria-label="Oynat">'+ico(playing?'pause':'play')+'</div>'+
'<div class="rsb"><b>'+esc(s.n)+'</b><span>'+esc(s.d)+'</span><br><span class="rsg">'+esc(s.g)+'</span>'+
(s.urls.length>1?'<span class="rsg mir">'+s.urls.length+' mirror</span>':'')+badge+'</div>'+
'<span class="rsf'+(S.fav.has(s.n)?' on':'')+'" role="button" tabindex="0" data-f="'+esc(s.n)+'" aria-label="Favori">'+(S.fav.has(s.n)?'★':'☆')+'</span></div>'}).join('')}
export function renderHealth(){var ok=0,bad=0;
STATIONS.forEach(function(s){if(MT.rtest[s.n]==='ok')ok++;else if(MT.rtest[s.n]==='bad')bad++});
$('#rhStat').textContent=ok+' çalışıyor · '+bad+' yanıt yok · '+(STATIONS.length-ok-bad)+' bekliyor';
$('#rHide').hidden=bad===0;$('#rShow').hidden=OFF.size===0}
export function reallyPlaying(){var a=$('#audio');
return !!a&&!a.paused&&(a.readyState>=2||a.currentTime>0||(a.buffered&&a.buffered.length>0))}
export function cleanupAttempt(){var a=$('#audio');
if(G.attOk){a.removeEventListener('playing',G.attOk);G.attOk=null}
if(G.attErr){a.removeEventListener('error',G.attErr);G.attErr=null}}
export function destroyHls(){if(G.hls){try{G.hls.destroy()}catch(e){}G.hls=null}}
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
export function play(i){var a=$('#audio'),s=STATIONS[i];if(!s)return;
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
export async function testAll(){if(MT.testing)return;MT.testing=true;
var btn=$('#rTest');btn.disabled=true;var ok=0;
for(var i=0;i<STATIONS.length;i++){var s=STATIONS[i];
MT.rtest[s.n]='busy';renderHealth();
var good=false;
for(var m=0;m<s.urls.length;m++){if(await probe(s.urls[m])){good=true;break}}
if(good||MT.playedOk.has(s.n)){MT.rtest[s.n]='ok';ok++}else MT.rtest[s.n]='bad';
renderRadio();renderHealth()}
MT.testing=false;btn.disabled=false;
toast('🩺 Test bitti: '+ok+'/'+STATIONS.length+' kanal çalışıyor')}
export function hideBad(){STATIONS.forEach(function(s){if(MT.rtest[s.n]==='bad')OFF.add(s.n)});
LS.s('radar_radio_off',Array.from(OFF));rebuildStations()}
export function showHidden(){OFF.clear();LS.s('radar_radio_off',[]);rebuildStations()}
function pushRecent(n){var r=LS.g('radar_radio_recent',[]);r=[n].concat(r.filter(function(x){return x!==n})).slice(0,5);LS.s('radar_radio_recent',r);renderRecent()}
export function renderRecent(){var r=LS.g('radar_radio_recent',[]),box=$('#recentRow');if(!box)return;
if(!r.length){box.innerHTML='';box.style.display='none';return}
box.style.display='';box.innerHTML='<span style="font:900 10px var(--sans);letter-spacing:1.2px;color:var(--ink3);align-self:center">SON:</span>'+r.map(function(n){return '<div class="trend" role="button" tabindex="0" data-rn="'+esc(n)+'">📻 '+esc(n)+'</div>'}).join('')}
export function stationStep(d){if(!STATIONS.length)return;var i=G.curSt<0?(d>0?0:STATIONS.length-1):(G.curSt+d+STATIONS.length)%STATIONS.length;play(i);toast('📻 '+esc(STATIONS[i].n))}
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
export function plSync(){var a=$('#audio'),on=!a.paused;
if('mediaSession'in navigator){try{navigator.mediaSession.playbackState=on?'playing':'paused'}catch(e){}}
$('#player').classList.toggle('playing',on);
$('#plToggle').innerHTML=ico(on?'pause':'play');
if(G.curSt>=0&&!G.radioBusy)$('#plState').textContent=on?(S.muted?'sessiz · çalıyor':'canlı çalıyor'):'duraklatıldı';
if(S.view==='radio')renderRadio()}
export function citySet(){var q=$('#cityIn').value.trim();if(!q)return;
jget('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(q)+'&count=1&language=tr',8000).then(function(d){
var r=(d.results||[])[0];if(!r){toast('Şehir bulunamadı','warn');return}
G.CITY={n:r.name,la:r.latitude,lo:r.longitude};LS.s('radar_city',G.CITY);
$('#cityNow').textContent=G.CITY.n;$('#cityIn').value='';H.widgets();H.prayLoad();toast('📍 '+esc(G.CITY.n))
}).catch(function(){toast('Şehir araması başarısız','err')})}
export function measure(){var tb=$('#tabbar'),pl=$('#player');
var tH=(tb&&getComputedStyle(tb).display!=='none')?tb.offsetHeight:0;
var pH=(pl&&pl.classList.contains('on'))?pl.offsetHeight:0;
document.documentElement.style.setProperty('--tab',tH+'px');
document.documentElement.style.setProperty('--pl',pH+'px')}
