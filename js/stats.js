/* RADAR — js/stats.js: anonim günlük kullanım ölçümü.
   Sayaçlar bu cihazda tutulur (LS radar_stat, günlük); presence sinyaliyle (10 dk) ve sekme kapanırken radar-notify'a gider.
   Kimlik: rastgele cihaz kimliği (radar_pres_id). Ad, e-posta, IP, konum, okunan içerik başlıkları toplanmaz; yalnız süre, sayılar, sekme ve kategori adları.
   Kapatma: Araçlar → Verilerim → "Anonim kullanım ölçümü" ya da tarayıcının "Do Not Track" ayarı. */
import {LS} from './util.js?v=91';
var KEY='radar_stat',lastAct=Date.now(),view='feed';
function trDay(){return new Date(Date.now()+3*36e5).toISOString().slice(0,10).replace(/-/g,'')}
function trHour(){return new Date(Date.now()+3*36e5).getUTCHours()}
function fresh(){return {d:trDay(),sec:0,ses:0,op:0,rd:0,sv:0,lt:0,pd:0,tab:{},cat:{},h:0}}
function load(){var s=LS.g(KEY,null);return s&&s.d===trDay()?s:fresh()}
export function statOn(){return LS.g('radar_stat_off',0)!==1&&navigator.doNotTrack!=='1'&&window.doNotTrack!=='1'}
export function statMe(){return LS.g('radar_me',0)===1}
export function statAdd(f,k){if(!statOn())return;var s=load();if(k){s[f]=s[f]||{};s[f][k]=(s[f][k]||0)+1}else s[f]=(s[f]||0)+1;LS.s(KEY,s)}
export function statView(v){view=v}
export function statPayload(){if(!statOn())return null;var s=load();
return {sec:s.sec,ses:s.ses,op:s.op,rd:s.rd,sv:s.sv,lt:s.lt,pd:s.pd,tab:s.tab,cat:s.cat,h:s.h,fd:LS.g('radar_first_day',trDay()),me:statMe()?1:0,dv:matchMedia('(max-width:900px)').matches?'m':'d'}}
/* ilk ziyaret günü + oturum sayımı (30 dk'dan uzun boşluktan sonra yeni oturum) */
if(!LS.g('radar_first_day',''))LS.s('radar_first_day',trDay());
if(statOn()){var s0=load();if(Date.now()-LS.g('radar_stat_last',0)>30*60*1000||!s0.ses){s0.ses++;LS.s(KEY,s0)}LS.s('radar_stat_last',Date.now())}
['pointerdown','keydown','scroll','touchstart','wheel'].forEach(function(e){addEventListener(e,function(){lastAct=Date.now()},{passive:true,capture:true})});
/* etkin süre: sekme görünür ve son 60 sn içinde etkileşim varsa 5 sn eklenir (her turda yerel kayıt yeniden okunur: iki sekme çift saymasın) */
setInterval(function(){if(!statOn()||document.hidden||Date.now()-lastAct>60000)return;
var s=load();s.sec+=5;s.tab[view]=(s.tab[view]||0)+5;s.h|=1<<trHour();LS.s(KEY,s);LS.s('radar_stat_last',Date.now())},5000);
