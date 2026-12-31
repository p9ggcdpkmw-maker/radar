/* RADAR — js/paylas.js: paylaşılan haber sayfalarının (s/*.html) anonim ölçümü. Sayaçlar siteyle aynı (stats.js); kapatma ayarı ve DNT geçerli. */
import {LS,NOTIFY_URL} from './util.js?v=218';
import {statAdd,statOn,statPayload,statView} from './stats.js?v=218';
var de=document.documentElement,tm=LS.g('radar_theme_mode','auto'),rk=LS.g('radar_renk','');
if(rk==='mercan'||rk==='bej'){de.dataset.renk=rk;if(tm==='dark'||(tm==='auto'&&matchMedia('(prefers-color-scheme:dark)').matches))de.dataset.koyu=''}
var LOCAL=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&!window.__RADAR_TEST_BEAT,a=document.querySelector('article');
if(statOn()){
 statView('feed');if(a){statAdd('op');if(a.dataset.cat)statAdd('cat',a.dataset.cat)}
 var id=LS.g('radar_pres_id','');if(!id){id=Math.random().toString(36).slice(2,12)+Date.now().toString(36);LS.s('radar_pres_id',id)}
 var son=0,send=function(fin){if(LOCAL||!navigator.sendBeacon||Date.now()-son<3000)return;son=Date.now();var b={id:id,st:statPayload()};if(fin)b.fin=1;
  try{navigator.sendBeacon(NOTIFY_URL+'/presence',new Blob([JSON.stringify(b)],{type:'text/plain'}))}catch(e){}};
 send();document.addEventListener('visibilitychange',function(){if(document.hidden)send(1)})}
