/* RADAR — js/stats.js: anonim günlük kullanım ölçümü.
   Sayaçlar bu cihazda tutulur (LS radar_stat, günlük); presence sinyaliyle (10 dk) ve sekme kapanırken radar-notify'a gider.
   Kimlik: rastgele cihaz kimliği (radar_pres_id). Ad, e-posta, IP, konum, okunan içerik başlıkları toplanmaz; yalnız süre, sayılar, sekme ve kategori adları.
   Kapatma: Araçlar → Verilerim → "Anonim kullanım ölçümü" ya da tarayıcının "Do Not Track" ayarı. */
import {LS} from './util.js?v=217';
var KEY='radar_stat',lastAct=Date.now(),view='feed';
function trDay(){return new Date(Date.now()+3*36e5).toISOString().slice(0,10).replace(/-/g,'')}
function trHour(){return new Date(Date.now()+3*36e5).getUTCHours()}
function fresh(){return {d:trDay(),sec:0,ses:0,op:0,rd:0,sv:0,lt:0,pd:0,tab:{},cat:{},h:0,ss:[],fl:'',src:{},ft:{},rf:''}}
function load(){var s=LS.g(KEY,null);return s&&s.d===trDay()?s:fresh()}
export function statOn(){return LS.g('radar_stat_off',0)!==1&&navigator.doNotTrack!=='1'&&window.doNotTrack!=='1'}
export function statAdd(f,k){if(!statOn())return;var s=load();if(k){s[f]=s[f]||{};s[f][k]=(s[f][k]||0)+1}else s[f]=(s[f]||0)+1;LS.s(KEY,s)}
/* gezinti izi: sekme harfleri (h ana, f tarama, m nabız, r dalga, s saha, k kasa, u araçlar), art arda aynısı yazılmaz, son 40 */
var CODE={home:'h',feed:'f',market:'m',radio:'r',scores:'s',saved:'k',menu:'u'};
export function statView(v){view=v;if(!statOn()||!CODE[v])return;var s=load();s.fl=s.fl||'';if(s.fl.slice(-1)!==CODE[v]){s.fl=(s.fl+CODE[v]).slice(-40);LS.s(KEY,s)}}
/* yönlendiren: yalnız kategori (adres/alan adı saklanmaz). utm_source ya da ?ref= öncelikli */
function refCat(){var q=new URLSearchParams(location.search),u=(q.get('utm_source')||q.get('ref')||'').toLowerCase(),h='';try{h=document.referrer?new URL(document.referrer).hostname.toLowerCase():''}catch(e){}
var t=u||h;if(!t||h===location.hostname)return 'dr';
var M=[['google','gg'],['bing','se'],['yandex','se'],['duckduckgo','se'],['yahoo','se'],['t.me','tg'],['telegram','tg'],['twitter','tw'],['t.co','tw'],['x.com','tw'],['facebook','fb'],['fb.','fb'],['instagram','ig'],['whatsapp','wa'],['youtube','yt'],['reddit','rd'],['linkedin','li']];
for(var i=0;i<M.length;i++)if(t.indexOf(M[i][0])>=0)return M[i][1];return 'ot'}
/* kişiselleştirme özeti (LS radar_layout → harf kodları; ayar içeriği/kelimeler gönderilmez, yalnız hangi bölümlerin kapalı olduğu) */
function layoutStat(){var L=LS.g('radar_layout',null);if(!L||typeof L!=='object')return null;
function off(g,M){var c=L[g],o=c&&Array.isArray(c.off)?c.off:[];return o.map(function(k){return M[k]||''}).join('')}
function ord(g){return L[g]&&Array.isArray(L[g].o)&&L[g].o.length?1:0}
var o={t:off('tabs',{home:'h',feed:'f',market:'m',radio:'r',scores:'s',saved:'k'}),hs:off('boxes',{live:'l',radio:'r',news:'n'}),hb:off('boxes',{market:'m',tools:'t'}),hc:off('boxes',{pray:'p',eq:'e',wx:'w'}),
mr:off('mk',{bist:'b',usd:'u',eur:'e',gold:'g',btc:'c',eth:'h'}),tl:off('tl',{evt:'e',calc:'c',burc:'b',map:'m',kasa:'k'}),nt:off('nbTabs',{stocks:'s',crypto:'c',heat:'h'}),nc:off('nbCards',{vl:'v',alert:'a',prim:'p',conv:'c',pf:'f'}),wg:off('wg',{wx:'w',pray:'p',air:'a',eq:'e',tr:'t'}),
fg:(L.noBrief?'b':'')+(ord('cats')?'o':'')+(ord('boxes')?'t':'')+(ord('mk')?'v':'')+(ord('tl')?'x':'')+(L.sz?'z':'')};
if(L.slides===3||L.slides===8)o.sl=L.slides;if(Array.isArray(L.mute)&&L.mute.length)o.mw=Math.min(20,L.mute.length);if(L.p)o.p=String(L.p).charAt(0);
Object.keys(o).forEach(function(k){if(!o[k])delete o[k]});return Object.keys(o).length?o:null}
export function statPayload(){if(!statOn())return null;var s=load();
var src=s.src||{},top=Object.keys(src).sort(function(a,b){return src[b]-src[a]}).slice(0,6),ts={};top.forEach(function(k){ts[k]=src[k]});
return {sec:s.sec,ses:s.ses,op:s.op,rd:s.rd,sv:s.sv,lt:s.lt,pd:s.pd,tab:s.tab,cat:s.cat,h:s.h,fd:LS.g('radar_first_day',trDay()),dv:matchMedia('(max-width:900px)').matches?'m':'d',
ss:s.ss||[],fl:s.fl||'',src:ts,ft:s.ft||{},rf:s.rf||'',dys:LS.g('radar_days',[]).length,ld:LS.g('radar_prev_day',''),ly:layoutStat()}}
/* özellik kullanımı: tek tıklama dinleyicisi; yalnız özellik anahtarı sayılır */
var FT=[['#btnTheme,#btnThemeM,#themeSeg button,#themeSegSide button,.rk','th'],['#btnPalette,#btnPaletteM,[data-openpal]','se'],['#nSpeak,#briefSpeak','ls'],['#nShare','sh'],['#nSave,[data-save]','sv'],['.rsp,#plToggle,[data-rn]','rp'],['[data-hmap],[data-openmap]','mp'],['[data-hmod="mCalc"]','cv'],['[data-hmod="mPray"]','nm'],['[data-hmod="mWx"]','hv'],['[data-hmod="mEvt"]','et'],['[data-hn="saved"]','ks'],['#nRead','rm'],['[data-ly-open]','ed'],['[data-hgec="m"]','kc'],['[data-hgec="w"]','hf'],['#nFollowSrc,#nHideSrc','ts']];
document.addEventListener('click',function(e){if(!statOn()||!e.target.closest)return;
for(var i=0;i<FT.length;i++)if(e.target.closest(FT[i][0])){var s=load();s.ft=s.ft||{};s.ft[FT[i][1]]=(s.ft[FT[i][1]]||0)+1;LS.s(KEY,s);return}},true)
/* ilk ziyaret günü + oturum sayımı (30 dk'dan uzun boşluktan sonra yeni oturum) */
if(!LS.g('radar_first_day',''))LS.s('radar_first_day',trDay());
if(statOn()){var s0=load();if(Date.now()-LS.g('radar_stat_last',0)>30*60*1000||!s0.ses){s0.ses++;s0.ss=(s0.ss||[]).concat([0]).slice(-6);if(!s0.rf)s0.rf=refCat();LS.s(KEY,s0)}LS.s('radar_stat_last',Date.now())}
/* gün sayısı: son 30 günde kaç farklı gün gelmiş + önceki ziyaret günü (dönüş analizi) */
if(statOn()){var dd=LS.g('radar_days',[]),td=trDay();if(dd.indexOf(td)<0){LS.s('radar_prev_day',dd.length?dd[dd.length-1]:'');dd.push(td);dd=dd.slice(-30);LS.s('radar_days',dd)}}
['pointerdown','keydown','scroll','touchstart','wheel'].forEach(function(e){addEventListener(e,function(){lastAct=Date.now()},{passive:true,capture:true})});
/* etkin süre: sekme görünür ve son 60 sn içinde etkileşim varsa 5 sn eklenir (her turda yerel kayıt yeniden okunur: iki sekme çift saymasın) */
setInterval(function(){if(!statOn()||document.hidden||Date.now()-lastAct>60000)return;
var s=load();s.sec+=5;s.tab[view]=(s.tab[view]||0)+5;s.h|=1<<trHour();if(s.ss&&s.ss.length)s.ss[s.ss.length-1]+=5;LS.s(KEY,s);LS.s('radar_stat_last',Date.now())},5000);
