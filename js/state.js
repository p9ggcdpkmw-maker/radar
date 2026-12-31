/* RADAR — js/state.js (tools/split_app.mjs ile app.js'ten taşındı) */
import {LAT,LON,LS,esc,toast} from './util.js?v=218';
// Paylaşılan durum: G (yeniden atanan değişkenler), H (alt katmanların çağırdığı üst katman fonksiyonları)
export const G={},H={};
/* ================= KATEGORİLER ================= */
export var CATS={gundem:{l:'Gündem',i:'📰',c:'#64748B'},ekonomi:{l:'Ekonomi',i:'💹',c:'#F5A524'},teknoloji:{l:'Teknoloji',i:'💻',c:'#3B82F6'},bilim:{l:'Bilim',i:'🔬',c:'#16C784'},dunya:{l:'Dünya',i:'🌍',c:'#8B5CF6'},oyun:{l:'Oyun',i:'🎮',c:'#EC4899'},yasam:{l:'Yaşam',i:'🌿',c:'#14B8A6'},burc:{l:'Burçlar',i:'♈',c:'#A855F7'},sanat:{l:'Sanat',c:'#F97316'},doga:{l:'Doğa',c:'#84CC16'}};
export var ORDER=['all','gundem','ekonomi','teknoloji','bilim','dunya','yasam','oyun','burc'];
/* Kişiselleştirme (LS radar_layout): yalnız varsayılandan farklı olanlar saklanır. Liste ayarı = {o:sıra, off:[kapalılar]}; eksik/bilinmeyen anahtar güvenle yok sayılır. */
export var LY=LS.g('radar_layout',null);if(!LY||typeof LY!=='object'||Array.isArray(LY))LY={};
export var LYD={tabs:['home','feed','market','radio','scores','saved'],boxes:['pray','eq','wx','live','radio','news','market','tools'],mk:['bist','usd','eur','gold','btc','eth'],tl:['evt','calc','burc','map','kasa'],
 cats:ORDER.filter(function(k){return k!=='all'}),nbTabs:['stocks','crypto','heat'],nbCards:['vl','alert','prim','conv','pf'],wg:['wx','pray','air','eq','tr']};
/* eski ayar (bölüm grupları top/bot/cards + noRadio) → tek kutu listesi */
export function lyMigrate(o){if(!o||o.boxes||!(o.top||o.bot||o.cards||o.noRadio))return o;
var g=function(n,d){var c=o[n]||{},a=(c.o||[]).filter(function(k){return d.indexOf(k)>=0});d.forEach(function(k){if(a.indexOf(k)<0)a.push(k)});return {o:a,off:c.off||[]}},
T=g('top',['cards','live','news']),B=g('bot',['market','tools']),C=g('cards',['pray','eq','wx']),ord=[],off=[];
T.o.forEach(function(k){var ks=k==='cards'?C.o:k==='live'?['live','radio']:[k];ord=ord.concat(ks);if(T.off.indexOf(k)>=0)off=off.concat(k==='cards'?C.o:[k])});
C.off.concat(B.off,o.noRadio?['radio']:[]).forEach(function(k){if(off.indexOf(k)<0)off.push(k)});
o.boxes={o:ord.concat(B.o),off:off};delete o.top;delete o.bot;delete o.cards;delete o.noRadio;return o}
LY=lyMigrate(LY);
export function lySet(o){LY=o&&typeof o==='object'?o:{};LS.s('radar_layout',LY)}
export function lySave(){LS.s('radar_layout',LY)}
export function lyOff(g,k){var c=LY[g];return !!(c&&Array.isArray(c.off)&&c.off.indexOf(k)>=0)}
export function lyOrd(g){var d=LYD[g],c=LY[g]||{},o=(Array.isArray(c.o)?c.o:[]).filter(function(k,i,a){return d.indexOf(k)>=0&&a.indexOf(k)===i});d.forEach(function(k){if(o.indexOf(k)<0)o.push(k)});return o}
export function lyVis(g){return lyOrd(g).filter(function(k){return !lyOff(g,k)})}
var WC={0:['Açık','☀️'],1:['Az bulutlu','🌤️'],2:['Parçalı bulutlu','⛅'],3:['Kapalı','☁️'],45:['Sisli','🌫️'],48:['Kırağı','🌫️'],51:['Hafif çisenti','🌦️'],53:['Çisenti','🌦️'],55:['Yoğun çisenti','🌧️'],61:['Hafif yağmur','🌦️'],63:['Yağmur','🌧️'],65:['Şiddetli yağmur','⛈️'],66:['Dondurucu yağmur','🌧️'],67:['Dondurucu yağmur','🌧️'],71:['Hafif kar','🌨️'],73:['Kar','🌨️'],75:['Yoğun kar','❄️'],77:['Kar taneleri','❄️'],80:['Sağanak','🌦️'],81:['Sağanak','🌧️'],82:['Şiddetli sağanak','⛈️'],85:['Kar sağanağı','🌨️'],86:['Kar sağanağı','🌨️'],95:['Gök gürültülü','⛈️'],96:['Dolu','⛈️'],99:['Şiddetli dolu','⛈️']};
export var wx=function(c){return WC[c]||['Bilinmiyor','🌡️']};
export var GOLD=[['Gram Altın',1,'24 ayar · 1 g','calc'],['Çeyrek Altın',1.603,'22 ayar · saf karşılığı','calc'],['Yarım Altın',3.206,'22 ayar · saf karşılığı','calc'],['Tam Altın',6.412,'22 ayar · saf karşılığı','calc'],['Cumhuriyet Altını',6.611,'22 ayar · saf karşılığı','calc'],['Ata Altın',6.611,'22 ayar · saf karşılığı','calc'],['Ons Altın',31.1035,'31,1035 g · saf','ons'],['Ons Gümüş',0,'ons · saf','silver'],['22 Ayar Bilezik',0.916,'1 g · 22 ayar','calc']];
export var LANGS=[['auto','Otomatik'],['tr','Türkçe'],['en','İngilizce'],['de','Almanca'],['fr','Fransızca'],['es','İspanyolca'],['ar','Arapça'],['ru','Rusça']];
export var BIST_SET=new Set('THYAO ASELS GARAN BIMAS KCHOL SASA PETKM EREGL TUPRS AKBNK YKBNK ISCTR FROTO TCELL HALKB VAKBN KOZAL KOZAA IPEKE EKGYO ARCLK TOASO SAHOL SISE ENKAI TAVHL PGSUS DOHOL ULKER MGROS CCOLA AEFES OTKAR KORDS ALARK GLYHO TKFEN ZOREN ODAS ENJSA AKSEN AYDEM GWIND SMRTG KONTR ASTOR ALFAS EUPWR HEKTS GUBRF BAGFS KLSER CANTE BERA DOAS MAVI TTRAK AKSA CIMSA BRISA ANHYT SOKE'.split(' '));
export var US_SET=new Set('AAPL MSFT NVDA TSLA AMZN GOOGL GOOG META AMD INTC NFLX AVGO ORCL CRM ADBE QCOM TXN IBM GE BA JPM V MA WMT DIS PFE KO PEP XOM CVX PLTR COIN UBER ABNB SHOP SQ PYPL BABA NKE MCD CSCO T MU LRCX AMAT ASML TSM ARM SMCI DELL HPQ GS MS BAC WFC C BLK SCHW UNH JNJ LLY MRK ABBV COST HD LOW SBUX CAT DE MMM HON VZ TMUS CMCSA PDD JD NIO RIVN LCID SOFI HOOD MARA RIOT MSTR'.split(' '));
export var BASE=[
{n:'Kafa Radyo',d:'Alternatif ve eğlenceli',g:'Alternatif',urls:['https://moondigitalmaster.radyotvonline.net/kafaradyo/playlist.m3u8']},
{n:'Kral Türk FM',d:'Türkü ve halk müziği',g:'Halk',urls:['https://live.radyositesihazir.com/8032/stream']},
{n:'Süper FM',d:'Türkçe pop',g:'Pop',urls:['https://playerservices.streamtheworld.com/api/livestream-redirect/SUPER_FM.mp3']},
{n:'Metro FM',d:'Yabancı hitler',g:'Yabancı',urls:['https://playerservices.streamtheworld.com/api/livestream-redirect/METRO_FM.mp3']},
{n:'Joy Türk',d:'Türkçe slow pop',g:'Slow',urls:['https://playerservices.streamtheworld.com/api/livestream-redirect/JOY_TURK.mp3']},
{n:'PowerTürk',d:'Türkçe pop',g:'Pop',urls:['https://live.powerapp.com.tr/powerturk/mpeg/icecast.audio']},
{n:'Best FM',d:'Türkçe pop',g:'Pop',urls:['https://bestfm.radyotvonline.net/bestfm/playlist.m3u8','https://radyo.duhnet.tv/bestfm']}];
var legacy=LS.raw('radar_theme');
/* ================= UYGULAMA DURUMU (S) ================= */
export var S={view:LS.g('radar_view','feed'),cat:'all',tone:'all',q:'',saved:false,arch:'',
theme:LS.g('radar_theme_mode',legacy==='dark'?'dark':legacy==='light'?'light':'auto'),
renk:LS.g('radar_renk',''),dens:LS.g('radar_dens','comf'),fs:Number(LS.g('radar_fs',100)),
noimg:LS.raw('radar_hide_images')==='true',nomotion:LS.g('radar_nomotion',false),
h12:LS.raw('radar_age_12h')==='true',biasOff:LS.raw('radar_bias_filter')==='true',calm:LS.raw('radar_calm')==='true',hideSrc:LS.g('radar_hidesrc',[]),
prefs:LS.g('radar_prefs',null),alert:LS.g('radar_alert_on',false),th:Number(LS.g('radar_alert_th',3)),
muted:false,  // genel ses düğmesi kaldırıldı; eski 'sessiz' kaydı radyoyu kilitlemesin
vol:Number(LS.raw('radar_radio_volume')||0.8),
read:new Set(LS.g('radar_read',[])),liked:new Set(LS.g('radar_liked',[])),savedSet:new Set(LS.g('radar_saved',[])),fav:new Set(LS.g('radar_fav',[])),
brief:'genel',limit:24};
if(['feed','market','radio','scores','saved','menu'].indexOf(S.view)<0)S.view='feed';
S.later=new Set(LS.g('radar_later',[]));
G.GPRIM=Number(LS.g('radar_gold_prim',3));
G.HORO=null;G.HORP={};G.SRCS=[];G.NEWS=[];G.META=null;G.BRIEF={};G.MK=null;G.CR=[];G.ST=[];G.ARCH=null;G.archLoading=null;G.HIST={};G.booting=true;
G.cur=null;G.hls=null;G.sleepT=0;G.curSt=-1;G.mIdx=0;G.playTok=0;G.wd=0;G.attOk=null;G.attErr=null;G.radioBusy=false;
G.palIdx=0;G.palRows=[];G.cfFn=null;G.FXR=null;G.CVR=null;G.wgDone=false;G.speaking=null;var lastErrT=0;G.tightOn=false;
export var STATIONS=[],OFF=new Set(LS.g('radar_radio_off',[])),EXTRA=[];
(function(){var ex=LS.g('radar_radio_extra',[]);if(Array.isArray(ex))ex.forEach(function(x){if(x&&x.n&&Array.isArray(x.urls)&&x.urls.length)EXTRA.push(x)})})();
G.CITY=LS.g('radar_city',{n:'Çorlu',la:LAT,lo:LON});
try{localStorage.removeItem('radar_buttondown_token')}catch(e){}
export var BD_USER='radarhaber';
/* ================= PİYASA DURUMU (MT) ================= */
export var MT={tab:(function(t){return ['fx','stocks','crypto','heat'].indexOf(t)>=0?t:'fx'})(LS.g('radar_mk_tab','fx')),wk:{},wkOK:false,wkFail:0,wkAsOf:0,bin:[],binTS:0,binOK:false,binFail:0,ws:null,wsExtra:null,ticks:{},live:{},
cg:null,fng:null,cf:'TRY',cs:'vol',cq:'',clim:100,cfav:new Set(LS.g('radar_cfav',[])),
stq:'',stSort:'vol',stMkt:'all',stDir:'all',stfav:new Set(LS.g('radar_stfav',[])),
detail:null,detailKind:null,detailKey:null,alr:{},timer:0,rtest:{},playedOk:new Set(),toastOnce:{},radioAuto:false,testing:false};
// "Script error." = başka alan adındaki script (hls.js CDN, Safari eklentisi); tarayıcı detayı gizler, gösterilecek bir şey yok.
window.onerror=function(msg,src){if(/^Script error\.?$/i.test(String(msg))||(src&&src.indexOf(location.origin)!==0))return false;var n=Date.now();if(n-lastErrT>30000){lastErrT=n;try{toast('⚠️ Script hatası: '+(String(msg).slice(0,90)),'err')}catch(e){}}return false};
/* ================= VARLIKLARIM =================
Girilen miktarlar yalnız bu tarayıcıda (localStorage). Değer = bozdurma: altında kuyumcu alış (truncgil),
dövizde piyasa kuru (kaynak alış vermiyor; fark binde birkaç). Fiyatı olmayan kalem toplama katılmaz, not düşülür. */
export var VL=LS.g('radar_varlik',{g:0,c:0,u:0,e:0}),VLK=[['g','g gram','Gram altın',2],['c','çeyrek','Çeyrek',0],['y','yarım','Yarım',0],['r','cumhuriyet','Cumhuriyet',0],['s','g gümüş','Gümüş (gram)',2],['u','$','Dolar',0],['e','€','Euro',0],['b','BTC','Bitcoin',4]];
/* ================= EVRENSEL FAVORİ ================= */
export var FV={all:function(){return LS.g('radar_fav_univ',[])},
save:function(a){LS.s('radar_fav_univ',a)},
has:function(t,id){return FV.all().some(function(x){return x.t===t&&x.id===id})},
toggle:function(t,id,label){var a=FV.all(),i=-1;
a.forEach(function(x,k){if(x.t===t&&x.id===id)i=k});
if(i>=0){a.splice(i,1);toast('☆ Takipten çıkıldı: '+(label))}
else{a.push({t:t,id:id,label:label||id});toast('★ Takibe alındı: '+(label))}
FV.save(a);H.renderFavUniv();H.fvQueueSync();return i<0},
del:function(t,id){FV.save(FV.all().filter(function(x){return !(x.t===t&&x.id===id)}));H.renderFavUniv();H.fvQueueSync()}};
/* ================= SKORLAR ================= */
export var SC={sport:LS.g('radar_sc_sport','football'),date:'',status:'all',q:'',league:'all',favOnly:false,data:null,dataKey:'',ts:0,loading:false,err:null,fav:new Set(LS.g('radar_sc_fav',[])),collapsed:{},flash:{},prev:{},detail:null};
export var LV={d:null,ts:0,err:false,loading:false},SPE={football:'⚽',basketball:'🏀',volleyball:'🏐'};
