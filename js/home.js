/* RADAR — js/home.js: Ana Sayfa (mobil: kart panosu + 4 sekmeli alt çubuk; PC: iki sütun + kenar çubuğunda "Ana Sayfa").
   settings.js applyTheme → H.homeInit(pv('ana')) ile kurulur. Yeni ağ çağrısı yok: namaz, deprem, hava, canlı skor, piyasa, haber ve radyo
   mevcut modüllerden okunur; haberler akışla aynı gizleme kurallarını kullanır (feed.js homeNews). */
import {G,H} from './state.js?v=212';
import {$,$$,LS,P,arw,cls,esc,ico,jget,nf,pct} from './util.js?v=212';
import {CATS,LV,LY,MT,S,STATIONS,lyOff,lyOrd,lyVis} from './state.js?v=212';
import {closeM,homeNews,missed,missedDone,openList,openM,openMap,openNews,openPal,renderCats,renderFeed,findNews} from './feed.js?v=212';
import {findFx,gramBase,wkAll,wkLoad} from './market.js?v=212';
import {liveLoad,liveSrc,scClock} from './scores.js?v=212';
import {agoMin,converterCalc,eqs,prayAll,prayNext} from './tools.js?v=212';

var TORD=['gundem','dunya','teknoloji','bilim','ekonomi','yasam','oyun'],SPN={football:'Futbol',basketball:'Basketbol',volleyball:'Voleybol'};
var HS={tab:'gundem',on:false,bound:false,timer:0};
function greet(){var h=new Date().getHours(),g=h<5?'İyi geceler':h<12?'Günaydın':h<18?'İyi günler':h<22?'İyi akşamlar':'İyi geceler',n=LS.g('radar_name','');
 return n?'Merhaba <span>'+esc(n)+',</span>':'<span>'+g+',</span>'}
function dateTxt(){var d=new Date();return d.toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'})+' • '+d.toLocaleDateString('tr-TR',{weekday:'long'})}
function setHTML(sel,h){var b=$(sel);if(b&&b._h!==h){b.innerHTML=h;b._h=h}}

/* selamlamanın altı: "Kaçırdıkların" (son girişten beri) ve "Haftanın özeti" (bot: s/hafta.json) */
function back(){var m=missed(),w=HS.week;
 if(!HS.weekQ){HS.weekQ=1;jget('s/hafta.json',8000).then(function(d){if(d&&Array.isArray(d.items)&&d.items.length>=5){HS.week=d;soft()}}).catch(function(){})}
 return (m.length>=3?'<button class="hgb on" data-hgec="m">'+ico('clock')+'<span><b>Kaçırdıkların</b><small>'+m.length+' önemli haber</small></span></button>':'')+
 (w?'<button class="hgb" data-hgec="w">'+ico('news')+'<span><b>Haftanın özeti</b><small>'+esc(w.range)+'</small></span></button>':'')}
/* kutu boyutu: LY.sz (s/b); seçilmemişse telefonda ≤3 kutu açıkken büyük. Küçük = özet, Büyük = ayrıntı (widget) */
var PH=matchMedia('(max-width:599px)');
function eff(k){return (LY.sz||{})[k]||(PH.matches&&lyVis('boxes').length<=3?'b':'n')}
function card(k,cls0,attr,label,body){return '<button class="hxc '+cls0+'" data-bx="'+k+'" '+attr+' aria-label="'+label+'">'+body+'</button>'}
function cards(){var p=prayNext(),q=eqs(),w=G.WXN,left=p&&p.left!=null?(p.left>=60?Math.floor(p.left/60)+' sa '+(p.left%60)+' dk':p.left+' dk'):'yarın';
 var big=q&&q.filter(function(x){return x.mag>=4&&Date.now()-x.t<3*36e5})[0],e=big||(q&&q[0]);
 var qmsg=q===false?'veri alınamadı':q&&!q.length?'son 24 saatte deprem yok':'yükleniyor',wmsg=w===false?'veri alınamadı':'yükleniyor';
 var M={pray:function(z){var t=ico('mosque','hic'),v='<b class="hcv">'+(p?esc(p.h):'—')+'</b>';
   if(z==='s')return card('pray','hcn','data-hmod="mPray"','Namaz Vakitleri',t+v+'<span class="hcf">'+(p?esc(p.n)+' · ':'')+esc(left)+'</span>');
   var all=z==='b'&&prayAll();
   if(all)return card('pray','hcn','data-hmod="mPray"','Namaz Vakitleri',t+'<span class="hct">Namaz Vakitleri</span><span class="hcs">'+(p?esc(p.n)+' · '+esc(left):'')+'</span><span class="hpr">'+all.map(function(x){return '<span'+(p&&x[0]===p.n?' class="on"':'')+'><i>'+x[0]+'</i><b>'+esc(x[1])+'</b></span>'}).join('')+'</span>');
   return card('pray','hcn','data-hmod="mPray"','Namaz Vakitleri',t+'<span class="hct">Namaz Vakitleri</span>'+v+'<span class="hcs">Sonraki: '+(p?esc(p.n):'—')+'</span><span class="hcf">'+ico('clock')+esc(left)+'</span>')},
 eq:function(z){var c='hce'+(big?' warn':''),t='<i class="hdot"></i>'+ico('pulse','hic'),v='<b class="hcv">'+(e?e.mag.toFixed(1):'—')+'</b>';
   if(z==='s')return card('eq',c,'data-eq','Deprem Takibi',t+v+'<span class="hcf"><em>'+(e?esc(e.prov||e.place):qmsg)+'</em></span>');
   if(z==='b'&&q&&q.length)return card('eq',c,'data-eq','Deprem Takibi',t+'<span class="hct">Son Depremler</span><span class="hql">'+q.slice(0,4).map(function(x){return '<span'+(x.mag>=4?' class="on"':'')+'><b>'+x.mag.toFixed(1)+'</b><em>'+esc(x.prov||x.place)+'</em><i>'+esc(agoMin(x.t).replace(' önce',''))+'</i></span>'}).join('')+'</span>');
   return card('eq',c,'data-eq','Deprem Takibi',t+'<span class="hct">Deprem Takibi</span><span class="hcs w">Son Deprem</span>'+v+'<span class="hcf">'+ico('pin')+(e?'<em>'+esc(e.prov||e.place)+'</em><u>'+esc(agoMin(e.t).replace(' önce',''))+'</u>':'<em>'+qmsg+'</em>')+'</span>')},
 wx:function(z){var v='<b class="hcv">'+(w?w.t+'°C':'—')+'</b>',c='<span class="hcf">'+ico('pin')+'<em>'+esc(G.CITY.n)+'</em></span>';
   if(z==='s')return card('wx','hcw','data-hmod="mWx"','Hava Durumu',(w?'<span class="hic hwi">'+w.i+'</span>':ico('cloud','hic hicw'))+v+c);
   var h=ico('cloud','hic hicw')+'<span class="hct">Hava Durumu</span>'+v+'<span class="hcs">'+esc(w?w.d:wmsg)+'</span>';
   if(z==='b'&&w&&w.hr)h+='<span class="hwd">Hissedilen '+w.f+'° · nem %'+w.h+' · rüzgâr '+w.w+' km/s</span><span class="hwh">'+w.hr.map(function(x){return '<span><i>'+x[0]+'</i><em>'+x[1]+'</em><b>'+x[2]+'°</b></span>'}).join('')+'</span>';
   return card('wx','hcw','data-hmod="mWx"','Hava Durumu',h+c)}};
 return lyVis('boxes').map(function(k){return M[k]?M[k](eff(k)):''}).join('')}

function crest(n){var t=String(n||'?').trim().split(/\s+/).map(function(w){return w[0]}).join('').slice(0,2).toLocaleUpperCase('tr');return '<i class="hcr">'+esc(t)+'</i>'}
function match(x){var m=x.m,sp=x.sport;
 return '<button class="hm" data-live="'+esc(m.id)+'" data-lsport="'+esc(sp)+'"><span class="hmh">'+ico(P[sp]?sp:'football')+'<em>'+esc(x.ln||SPN[sp]||'Canlı')+'</em></span>'+
 '<span class="hmb">'+crest(m.home)+'<b class="hms'+((String(m.hs)+String(m.as)).length>3?' lg':'')+'">'+esc(m.hs)+' - '+esc(m.as)+'</b>'+crest(m.away)+'</span><span class="hmn"><small>'+esc(m.home)+'</small><small>'+esc(m.away)+'</small></span>'+
 '<span class="hmf"><i class="hdot"></i>Canlı • '+esc(scClock(m))+'</span></button>'}
function live(){var src=liveSrc(),L=src?src.live.slice():[],o={football:0,basketball:1,volleyball:2};
 L.sort(function(a,b){return (o[a.sport]||0)-(o[b.sport]||0)});
 var max=eff('live')==='b'?6:2,pick=[];L.forEach(function(x){if(!pick.some(function(y){return y.sport===x.sport})&&pick.length<max)pick.push(x)});L.forEach(function(x){if(pick.length<max&&pick.indexOf(x)<0)pick.push(x)});
 var h=pick.map(match).join('');
 if(!h)h='<button class="hm hme" data-hn="scores"><span class="hmh">'+ico('football')+'<em>Saha</em></span><span class="hmb"><b class="hms sm">'+(src?'Canlı maç yok':LV.err?'Skor verisi alınamadı':'Skorlar yükleniyor…')+'</b></span><span class="hmf">'+(src&&src.tot?'Bugün '+src.tot+' maç ›':'Sonuçlar ›')+'</span></button>';
 return h}
function radio(){var a=$('#audio'),pl=a&&!a.paused,st=G.curSt>=0&&STATIONS[G.curSt]?STATIONS[G.curSt].n:'Canlı Yayın',bars='',q='';
 if(eff('radio')==='b')q='<div class="hrq">'+STATIONS.slice().sort(function(x,y){return (S.fav.has(y.n)?1:0)-(S.fav.has(x.n)?1:0)}).slice(0,4).map(function(x){return '<button data-rn="'+esc(x.n)+'"'+(pl&&x.n===st?' class="on"':'')+'>'+esc(x.n)+'</button>'}).join('')+'</div>';
 for(var i=0;i<26;i++)bars+='<s style="--i:'+i+';height:'+(18+Math.abs(Math.sin(i*1.7)*70))+'%"></s>';
 return '<button class="hm hr'+(pl?' on':'')+'" data-hr><span class="hmh">'+ico('live')+'<em>RADAR Radyo</em></span><span class="hmb"><span class="hpl">'+ico(pl?'pause':'play')+'</span></span><span class="hmf rf">'+esc(st)+'</span><span class="hbars" aria-hidden="true">'+bars+'</span></button>'+q}

function tabs(){var al=homeNews(),to=LY.cats&&LY.cats.o?lyOrd('cats').filter(function(k){return TORD.indexOf(k)>=0}):TORD,t=to.filter(function(k){return al.some(function(n){return n.catId===k})});return t.length?t:['gundem']}
function newsAll(){var all=homeNews(),a=all.filter(function(n){return n.catId===HS.tab});if(!a.length)a=all.slice();var pin=(G.OVR&&G.OVR.pin)||[],pn=function(n){return pin.indexOf(n.link)>=0?1:0};
 a.sort(function(x,y){return (pn(y)-pn(x))||(+y.score||0)-(+x.score||0)||String(y.pubDate).localeCompare(String(x.pubDate))});
 return a}
function newsItems(a){var nsl=Math.min(10,Math.max(3,+LY.slides||5)),top=a.slice(0,nsl+3),im=top.filter(function(n){return n.image});return im.concat(top.filter(function(n){return !n.image})).slice(0,nsl)}
function newsSec(){var tl=tabs();if(tl.indexOf(HS.tab)<0)HS.tab=tl[0];var all=newsAll(),it=newsItems(all),more=eff('news')==='b'?all.filter(function(n){return it.indexOf(n)<0}).slice(0,4):[],tb=tl.map(function(k){return '<button class="hnt'+(HS.tab===k?' on':'')+'" data-ht="'+k+'">'+esc((CATS[k]||{l:k}).l)+'</button>'}).join('');
 var sl=it.map(function(n){var c=CATS[n.catId]||{l:'Haber'},age=(Date.now()-new Date(n.pubDate).getTime())/36e5,hot=age<3&&(+n.score||0)>=7;
  return '<article class="hs" data-hl="'+esc(n.link)+'" role="button" tabindex="0">'+(n.image?'<img src="'+esc(n.image)+'" alt="" decoding="async" referrerpolicy="no-referrer" data-ef="rm">':'')+'<div class="hxg"></div><div class="hst"><span class="htag'+(hot?' hot':'')+'">'+(hot?'SON DAKİKA':esc(c.l).toLocaleUpperCase('tr'))+'</span><h3>'+esc(n.title||'')+'</h3><p>'+esc(n.summary||'')+'</p></div></article>'}).join('');
 return '<div class="hsh">'+ico('news')+'<h2>GÜNDEM</h2><div class="hnts" id="hnts">'+tb+'</div></div><div class="hsw"><div class="hsl" id="hsl">'+(sl||'<p class="hnone">'+(G.booting?'Haber yükleniyor…':'Haber bulunamadı')+'</p>')+'</div>'+
 (it.length?'<button class="hsn l" data-hsc="-1" aria-label="Önceki haber">'+ico('chevl')+'</button><button class="hsn r" data-hsc="1" aria-label="Sonraki haber">'+ico('chev')+'</button><div class="hsc"><b id="hscn">1 / '+it.length+'</b><button data-hsc="-1" aria-label="Önceki">'+ico('chevl')+'</button><button data-hsc="1" aria-label="Sonraki">'+ico('chev')+'</button></div>':'')+'</div>'+
 '<div class="hdots" id="hdots">'+it.map(function(_,i){return '<i'+(i?'':' class="on"')+'></i>'}).join('')+'</div>'+
 (more.length?'<div class="hnl">'+more.map(function(n){return '<button data-hl="'+esc(n.link)+'"><span>'+esc(n.title||'')+'</span></button>'}).join('')+'</div>':'')}

function mrow(l,v,p,d){return '<div class="hmr"><span>'+l+'</span><b>'+(v!=null&&isFinite(v)?nf(v,d==null?2:d):'—')+'</b><em class="'+(p==null?'fl':cls(p))+'">'+(p==null?'':arw(p)+' '+pct(p).replace('+','').replace('−',''))+'</em></div>'}
function market(){var q=null;wkAll().forEach(function(x){if(x.k==='BIST 100'||x.k==='XU100')q=x});var b=G.ST&&G.ST.filter(function(s){return s.label==='BIST 100'})[0],
 u=findFx('USDTRY'),e=findFx('EURTRY'),g=gramBase(),mk=G.MK||{};
 var M={bist:function(){return mrow('BIST 100',q?q.v:b&&b.price,q?q.p:b&&b.change_pct)},usd:function(){return mrow('Dolar',u?u.v:mk.usdtry,u?u.p:null)},eur:function(){return mrow('Euro',e?e.v:mk.eurtry,e?e.p:null)},gold:function(){return mrow('Altın',g.v,g.p)},btc:function(){return crow('Bitcoin','BTCTRY',0)},eth:function(){return crow('Ethereum','ETHTRY',1)}};
 var z=eff('market'),keys=lyVis('mk');
 if(z==='s'){var k3=keys.filter(function(k){return k==='usd'||k==='gold'||k==='bist'});keys=k3.length?k3:keys.slice(0,3)}
 var h=keys.map(function(k){return M[k]()}).join('')||'<p class="hnone">Satır seçilmedi</p>';
 if(z==='b')h+=movers();
 return h}
function movers(){var a=wkAll().filter(function(x){return x.grp==='bist'&&x.p!=null&&isFinite(x.p)}).sort(function(x,y){return y.p-x.p});
 if(a.length<2)return '';var up=a[0],dn=a[a.length-1];
 return '<div class="hmv"><div><i>En çok yükselen</i>'+mrow(esc(up.n||up.k),up.v,up.p)+'</div><div><i>En çok düşen</i>'+mrow(esc(dn.n||dn.k),dn.v,dn.p)+'</div></div>'}
function crow(l,sy,i){var c=MT.live[sy]||MT.bin.filter(function(x){return x.sym===sy})[0],f=G.CR&&G.CR[i];return mrow(l,c?c.v:f&&f.price,c?c.p:f&&f.change_pct,0)}

function tool(i,t,a){return '<button class="hxt" aria-label="'+t+'" title="'+t+'" '+a+'>'+ico(i)+'<span>'+t+'</span></button>'}
function tools(){var M={evt:function(){return tool('cal','Etkinlikler','data-hmod="mEvt"')},calc:function(){return tool('calc','Çevirici','data-hmod="mCalc"')},burc:function(){return tool('star','Burçlar','data-hcat="burc"')},map:function(){return tool('compass','Keşfet','data-hmap')},kasa:function(){return tool('box','Kasa · kayıtlarım','data-hn="saved" data-w="1"')}};
 return lyVis('tl').map(function(k){return M[k]()}).join('')||'<p class="hnone">Kısayol seçilmedi</p>'}

/* kişiselleştirme: her kutu (data-bx) tek listeden aç/kapat ve sıra (CSS order). Radyo, maçların hemen ardındaysa yanlarında durur (.pair). */
function lyApply(){var v=$('#v-home');if(!v)return;var vis=lyVis('boxes');
 lyOrd('boxes').forEach(function(k,i){var e=v.querySelector('[data-bx="'+k+'"]');if(!e)return;e.style.order=i;e.hidden=lyOff('boxes',k)});
 var pair=vis.indexOf('live')>=0&&vis[vis.indexOf('live')+1]==='radio'&&eff('live')==='n'&&eff('radio')==='n',l=v.querySelector('.hlive'),r=$('#hRadio'),all=l&&l.querySelector('.hall');
 if(l)l.classList.toggle('pair',pair);if(r)r.classList.toggle('pair',pair);if(all&&all.firstChild)all.firstChild.nodeValue=pair&&innerWidth<=600?'Tümü ':'Tümünü Gör ';
 // düzgün satırlar: art arda aynı boydaki küçük kutular (namaz/deprem/hava/tek radyo) 3'erli bölünür (hn3/hn2/hn1=şerit); Piyasalar ve Araçlar yalnız yan yanaysa yarım; büyük = tam satır (zf)
 var run=[],last,bit=function(){while(run.length){var g=run.splice(0,3);g.forEach(function(e){e.classList.add('hn'+g.length)})}};
 $$('#v-home [data-bx]').forEach(function(e){e.classList.remove('hn1','hn2','hn3','hfull','zs','zb','zf')});
 vis.forEach(function(k,i){var e=v.querySelector('[data-bx="'+k+'"]');if(!e)return;var z=eff(k),mt=k==='market'||k==='tools';
  if(z!=='n')e.classList.add('z'+z);if(z==='b'&&!mt)e.classList.add('zf');
  if(z!=='b'&&(k==='pray'||k==='eq'||k==='wx'||(k==='radio'&&!pair))){if(z!==last)bit();last=z;run.push(e)}else bit();
  if(mt){var o=k==='market'?'tools':'market';if(z==='b'||eff(o)==='b'||(vis[i-1]!==o&&vis[i+1]!==o))e.classList.add('hfull')}});
 bit();v.classList.toggle('az',vis.length<=3);
 var hr=v.querySelector('.hrow2');if(hr)hr.hidden=lyOff('boxes','market')&&lyOff('boxes','tools')}
H.homeLy=function(){if(HS.on)render()};
PH.addEventListener('change',function(){if(HS.on)render()});
function render(){if(!HS.on||!$('#v-home'))return;setHTML('.htg',tools());
 var ts=$('#hnts'),sx=ts?ts.scrollLeft:0;
 setHTML('#hCards',cards());setHTML('#hLive',live());setHTML('#hRadio',radio());setHTML('#hMk',market());setHTML('#hNews',newsSec());lyApply();ts=$('#hnts');if(ts&&sx)ts.scrollLeft=sx;
 var n=S.later.size,bd=$('#hbd');if(bd){bd.textContent=n;bd.hidden=!n}
 var hl=$('#hhello');if(hl)setHTML('#hhello',greet());setHTML('#hdate',esc(dateTxt()));setHTML('#hGec',back());
 var sl=$('#hsl');if(sl&&!sl._b){sl._b=1;drag(sl);sl.addEventListener('scroll',function(){var w=sl.clientWidth||1,i=Math.round(sl.scrollLeft/w),c=$('#hscn');
  if(c)c.textContent=(i+1)+' / '+sl.children.length;$$('#hdots i').forEach(function(d,k){d.classList.toggle('on',k===i)})},{passive:true})}}
// PC: fareyle sürükleyerek kaydır (dokunmatikte zaten kayar); sürüklemeden sonraki tıklama haberi açmaz
function drag(sl){var x0=0,s0=0,moved=false;
function mv(e){var d=e.clientX-x0;if(Math.abs(d)>5&&!moved){moved=true;sl.classList.add('drag')}if(moved)sl.scrollLeft=s0-d}
function up(){window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);if(moved){var w=sl.clientWidth||1;sl.classList.remove('drag');sl.scrollTo({left:Math.round(sl.scrollLeft/w)*w,behavior:'smooth'});setTimeout(function(){moved=false},0)}}
sl.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse'||e.button)return;moved=false;x0=e.clientX;s0=sl.scrollLeft;window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up)});
sl.addEventListener('click',function(e){if(moved){e.stopPropagation();e.preventDefault()}},true)}
var soft=function(){if(HS.on&&!HS.q){HS.q=requestAnimationFrame(function(){HS.q=0;render()})}};

function nav(v){var c=(v==='radio')?'scores':v;$$('#tabbar .tbn').forEach(function(b){var on=b.dataset.view===c;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 $$('.hlv button').forEach(function(b){b.classList.toggle('on',b.dataset.hn===v)});
 if(!HS.on)return;if(v==='home'){render();if(Date.now()-(MT.wkAsOf||0)>30000)wkLoad().then(render,render);liveLoad(false)}}

function click(e){if(HS.on&&e.target.closest('#v-home [data-rn]'))setTimeout(soft,400);
 if(HS.on&&e.target.closest('.hlogo')){var tl=$('.tbrand');if(tl)tl.click();return}
 var sv=e.target.closest('#sideNav .nav-i[data-view="home"]');if(sv&&HS.on){H.setView('home');return}
 if(HS.on&&(e.target.closest('.hmod .mx')||e.target.classList.contains('hmod'))){closeM();return}
 var tb=e.target.closest('.tbn');if(tb&&HS.on){var tv=tb.dataset.view;if(tv==='scores'&&lyOff('tabs','scores')&&!lyOff('tabs','radio'))tv='radio';H.setView(tv);return}
 var t=e.target.closest('[data-hn],[data-hp],[data-hr],[data-hmap],[data-hmod],[data-hcat],[data-ht],[data-hsc],[data-hl],[data-hgec],#hhello');if(!t||!HS.on||!t.closest('#v-home,.hlv'))return;
 if(t.dataset.hn){H.setView(t.dataset.hn);return}
 if(t.dataset.hgec==='m'){var ms=missed();if(ms.length){openList(ms,ms.length,'🕘 Son girişinden beri');missedDone();setTimeout(soft,300)}return}
 if(t.dataset.hgec==='w'){openList(HS.week.items,HS.week.items.length,'🗓️ Haftanın özeti · '+HS.week.range);return}
 if(t.dataset.hp!=null){openPal();return}
 if(t.dataset.hr!=null){var p=$('#plToggle');if(p)p.click();setTimeout(soft,400);return}
 if(t.dataset.hmap!=null){openMap();return}
 if(t.dataset.hmod){modal(t.dataset.hmod);return}
 if(t.dataset.hcat!=null){S.cat=t.dataset.hcat||'all';S.saved=false;S.limit=24;H.setView('feed');renderCats();renderFeed();return}
 if(t.dataset.ht){HS.tab=t.dataset.ht;render();return}
 if(t.dataset.hsc){var s=$('#hsl');if(s){var n=s.children.length,i=Math.round(s.scrollLeft/(s.clientWidth||1))+(+t.dataset.hsc);if(i>=n)i=0;if(i<0)i=n-1;s.scrollTo({left:i*s.clientWidth,behavior:'smooth'})}return}
 if(t.dataset.hl){var n=findNews(t.dataset.hl);if(n)openNews(n);return}
 if(t.id==='hhello'){var nm=prompt('Adın (boş bırakırsan gizlenir):',LS.g('radar_name',''));if(nm!=null){LS.s('radar_name',nm.trim().slice(0,24));render()}}}
function key(e){if(e.key!=='Enter'&&e.key!==' ')return;var t=e.target.closest&&e.target.closest('.hs[data-hl],#hhello');if(t&&HS.on){e.preventDefault();click({target:t})}}

var MOD={mPray:['🕌 Namaz Vakitleri',function(b){var w=$('#wgPray'),s=$('#wgSun');return (w?w.innerHTML:'')+(s?s.innerHTML:'')}],
 mWx:['☀️ Hava Durumu',function(b){var w=$('#wgWeather');return w?w.innerHTML.replace(/<div class="wxcity">[\s\S]*$/,''):''}],
 mEvt:['📅 Yaklaşan Etkinlikler',function(b){var g=$('#eventsGrid');return g&&g.innerHTML?g.innerHTML:'<p class="hint">Yaklaşan etkinlik yok.</p>'}]};
function modal(id){var m=$('#'+id);if(!m)return;
 if(id==='mCalc'){var w=$('#wgConv');if(!w)return;if(!m._ph){m._ph=document.createComment('conv');w.parentNode.insertBefore(m._ph,w)}$('.hmb2',m).appendChild(w);w.hidden=false;converterCalc()}
 else{$('.hmb2',m).innerHTML='<div class="wg">'+MOD[id][1]().replace(/ id="[^"]*"/g,'')+'</div>'}
 openM('#'+id)}
function modBuild(){var h='';Object.keys(MOD).concat('mCalc').forEach(function(id){var t=id==='mCalc'?'💱 Çevirici':MOD[id][0];
  h+='<div class="modal hmod" id="'+id+'" role="dialog" aria-modal="true" aria-label="'+esc(t.replace(/^\S+\s/,''))+'"><div class="moc"><button class="mx" data-close aria-label="Kapat">'+ico('x')+'</button><h2 class="mt">'+t+'</h2><div class="hmb2"></div></div></div>'});
 var d=document.createElement('div');d.id='hMods';d.innerHTML=h;document.body.appendChild(d);
 var m=$('#mCalc');new MutationObserver(function(){if(!m.classList.contains('on')&&m._ph&&m._ph.parentNode){var w=$('#wgConv');if(w)m._ph.parentNode.insertBefore(w,m._ph.nextSibling)}}).observe(m,{attributes:true,attributeFilter:['class']})}
function build(){if($('#v-home'))return;modBuild();var s=document.createElement('section');s.className='view';s.id='v-home';
 s.innerHTML='<div class="hbg" aria-hidden="true"><img src="img/dunya.jpg" alt="" width="800" height="611" decoding="async"></div><header class="hh"><div class="hlogo"><svg class="hi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">'+P.radar+'</svg><b>RADAR</b></div>'+
 '<div class="hbt"><button data-hp aria-label="Ara">'+ico('search')+'</button><button data-hn="saved" aria-label="Kasa ve bildirimler">'+ico('bell')+'<i class="hbd" id="hbd" hidden></i></button><button data-hn="menu" data-mn="ay" aria-label="Ayarlar">'+ico('gear')+'</button></div></header>'+
 '<div class="hdate" id="hdate">'+esc(dateTxt())+'</div><h1 class="hhello" id="hhello" role="button" tabindex="0"></h1><p class="hsub">Dünyanın nabzı, senin ekranında.</p><div class="hgec" id="hGec"></div>'+
 '<div class="hwrap"><div class="hgrid"><div class="hcs3" id="hCards"></div>'+
 '<section class="hsec hlive" data-bx="live"><div class="hsh">'+ico('live')+'<h2>CANLI TAKİP</h2><button class="hall" data-hn="scores">Tümünü Gör '+ico('arrow')+'</button></div><div class="hlr" id="hLive"></div></section>'+
 '<div class="hradio" id="hRadio" data-bx="radio"></div>'+
 '<section class="hsec hnews" id="hNews" data-bx="news"></section></div>'+
 '<div class="hrow2"><section class="hbox hmk" data-bx="market"><div class="hsh">'+ico('chart')+'<h2>PİYASALAR</h2><button class="hall" data-hn="market">Tüm Veriler '+ico('arrow')+'</button></div><div id="hMk"></div></section>'+
 '<section class="hbox htl" data-bx="tools"><div class="hsh">'+ico('grid')+'<h2 data-hn="menu" data-mn="ara">DİĞER ARAÇLAR</h2></div><div class="htg">'+tools()+'</div></section></div></div><button class="hedit" data-ly-open>🎛 Ana Sayfayı düzenle</button>';
 $('#v-feed').parentNode.insertBefore(s,$('#v-feed'));
 var sn=$('#sideNav');if(sn){var ni=document.createElement('button');ni.className='nav-i';ni.dataset.view='home';ni.title='Ana Sayfa';ni.innerHTML='<span>🏠</span>Ana Sayfa';sn.insertBefore(ni,sn.firstChild)}
 var tb=$('#tabbar');[['home','home','Ana Sayfa'],['feed','news','Gündem'],['scores','live','Canlı'],['menu','grid','Araçlar']].forEach(function(t,i){var b=document.createElement('button');b.className='tbn';b.dataset.view=t[0];b.innerHTML=ico(t[1])+t[2];tb.insertBefore(b,tb.children[i])});
 ['scores','radio'].forEach(function(v){var sec=$('#v-'+v);if(!sec)return;var d=document.createElement('div');d.className='hlv';d.innerHTML='<button data-hn="scores">Saha</button><button data-hn="radio">Dalga</button>';sec.insertBefore(d,sec.firstChild)});
 var pv=$('#plPrev'),nx=$('#plNext');if(pv)pv.innerHTML=ico('prev');if(nx)nx.innerHTML=ico('next');
 if(!HS.bound){HS.bound=true;document.addEventListener('click',click);document.addEventListener('keydown',key);
  HS.timer=setInterval(function(){if(HS.on&&S.view==='home'&&!document.hidden){if(Date.now()-(MT.wkAsOf||0)>25000)wkLoad().then(render,render);liveLoad(false);render()}},30000)}}
function destroy(){['#v-home'].forEach(function(q){var e=$(q);if(e)e.remove()});$$('.tbn,.hlv,#sideNav .nav-i[data-view="home"]').forEach(function(e){e.remove()});
 var m=$('#mCalc'),w=$('#wgConv');if(m&&w&&m._ph&&m._ph.parentNode&&m.contains(w))m._ph.parentNode.insertBefore(w,m._ph.nextSibling);if($('#hMods'))$('#hMods').remove();
 var pv=$('#plPrev'),nx=$('#plNext');if(pv)pv.textContent='⏮';if(nx)nx.textContent='⏭'}
H.homeNav=nav;
H.homeInit=function(on){if(on===HS.on)return;HS.on=on;
 if(on){build();H.home=soft;render();nav(S.view)}
 else{H.home=null;var was=S.view==='home';destroy();if(was)H.setView('feed')}};
