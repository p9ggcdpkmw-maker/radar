/* RADAR — js/home.js: Önizleme (ana): mobil "Ana Sayfa" panosu.
   Yalnız yönetici cihazında ve body.pvn iken kurulur (settings.js applyTheme → H.homeInit); normal ziyaretçide DOM'a hiçbir şey eklenmez.
   Yeni ağ çağrısı yok: namaz, deprem, hava, canlı skor, piyasa, haber ve radyo mevcut modüllerden okunur; Ana Sayfa yalnız bunları gösterir. */
import {G,H} from './state.js?v=138';
import {$,$$,LS,arw,cls,esc,nf,pct} from './util.js?v=138';
import {CATS,S,STATIONS,SPE} from './state.js?v=138';
import {closeM,openM,openMap,openNews,openPal,renderCats,renderFeed,findNews} from './feed.js?v=138';
import {findFx,gramBase,wkAll,wkLoad} from './market.js?v=138';
import {liveLoad,liveSrc,scClock} from './scores.js?v=138';
import {measure} from './radio.js?v=138';
import {agoMin,converterCalc,eqs,prayNext} from './tools.js?v=138';

var P={ // 24x24 çizgi simgeleri (currentColor)
radar:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><path d="M12 12L19 5"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
bell:'<path d="M6 9a6 6 0 0112 0c0 6 2 7 2 8H4c0-1 2-2 2-8zM10 20a2 2 0 004 0"/>',
gear:'<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
mosque:'<path d="M3 21V9l1.5-2L6 9v12M18 21V9l1.5-2L21 9v12M7 21v-8a5 5 0 0110 0v8M12 5V3M2 21h20"/>',
pulse:'<path d="M2 12h5l2-6 4 12 3-9 1.5 3H22"/>',
cloud:'<circle cx="16.5" cy="8" r="3.2" stroke="#FFC83D"/><path d="M6.5 19a4 4 0 010-8 5 5 0 019.4 1.2A3.4 3.4 0 0116.5 19z" style="stroke:var(--hs)"/>',
pin:'<path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/>',
clock:'<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
live:'<circle cx="12" cy="12" r="1.8" fill="currentColor"/><path d="M8 8a5.6 5.6 0 000 8M16 8a5.6 5.6 0 010 8M5 5a9.8 9.8 0 000 14M19 5a9.8 9.8 0 010 14"/>',
news:'<rect x="3" y="4" width="14" height="16" rx="2"/><path d="M17 9h2.5A1.5 1.5 0 0121 10.5V18a2 2 0 01-2 2M7 8.5h6M7 12h6M7 15.5h6"/>',
home:'<path d="M3 11l9-8 9 8M5 9.5V20h5v-6h4v6h5V9.5"/>',
grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
football:'<circle cx="12" cy="12" r="9"/><path d="M12 8.2l3.4 2.4-1.3 4H9.9l-1.3-4zM12 3v5.2M20.3 9.5l-4.9 1.1M17 19l-2.9-4.4M7 19l2.9-4.4M3.7 9.5l4.9 1.1"/>',
basketball:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3.8 3 3.8 10.8 0 12.8M18.4 5.6c-3.8 3-3.8 10.8 0 12.8"/>',
volleyball:'<circle cx="12" cy="12" r="9"/><path d="M12 3c0 6 3 9 8.5 10M12 3c-3 5-3 9 0 18M3.5 13C9 12 12 9 12 3"/>',
prev:'<path d="M6 5v14M19 6v12L9 12z" fill="currentColor"/>',
next:'<path d="M18 5v14M5 6v12l10-6z" fill="currentColor"/>',
play:'<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
pause:'<path d="M8 5v14M16 5v14" stroke-width="3.2"/>',
cal:'<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
calc:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>',
globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.2 3 3.2 15 0 18M12 3c-3.2 3-3.2 15 0 18"/>',
compass:'<circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2 5.2-5.2 2 2-5.2z"/>',
star:'<path d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 16.8 6.7 19.7l1.1-6L3.4 9.5l6-.8z"/>',
chart:'<path d="M4 20V11M10 20V5M16 20v-6M22 20H2"/>',
arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
chev:'<path d="M9 5l7 7-7 7"/>',chevl:'<path d="M15 5l-7 7 7 7"/>'};
var ico=function(n,c){return '<svg class="hi'+(c?' '+c:'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+P[n]+'</svg>'};
var TORD=['gundem','dunya','teknoloji','bilim','ekonomi','yasam','oyun'],SPN={football:'Futbol',basketball:'Basketbol',volleyball:'Voleybol'};
var HS={tab:'gundem',on:false,bound:false,timer:0};
var NIGHT=(function(){var d=[],x=7;for(var i=0;i<150;i++){x=(x*9301+49297)%233280;var a=x/233280;x=(x*9301+49297)%233280;var b=x/233280;
 var px=40+a*120,py=60+b*110,dx=px-100,dy=py-100;if(dx*dx+dy*dy<92*92)d.push([px.toFixed(1),py.toFixed(1),(0.5+((i*7)%5)*0.28).toFixed(1)])}return d})();
var globe=function(){return '<svg class="hglobe" viewBox="0 0 200 200" aria-hidden="true"><defs><radialGradient id="hgb" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#14407e"/><stop offset=".55" stop-color="#071b3d"/><stop offset="1" stop-color="#020a1c"/></radialGradient><radialGradient id="hgr" cx="50%" cy="50%" r="50%"><stop offset=".86" stop-color="#2c8cff" stop-opacity="0"/><stop offset=".97" stop-color="#4ab4ff" stop-opacity=".75"/><stop offset="1" stop-color="#8fe6ff" stop-opacity=".95"/></radialGradient></defs><circle cx="100" cy="100" r="92" fill="url(#hgb)"/>'+
 NIGHT.map(function(p){return '<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+p[2]+'" fill="#ffc15a" opacity=".85"/>'}).join('')+'<circle cx="100" cy="100" r="92" fill="url(#hgr)"/></svg>'};
var rings='<svg class="hrings" viewBox="0 0 300 300" aria-hidden="true"><g fill="none" stroke="#2fd9d0" stroke-opacity=".28"><circle cx="150" cy="150" r="148"/><circle cx="150" cy="150" r="110"/><circle cx="150" cy="150" r="72"/><path d="M150 2v296M2 150h296"/></g></svg>';

function greet(){var h=new Date().getHours(),g=h<5?'İyi geceler':h<12?'Günaydın':h<18?'İyi günler':h<22?'İyi akşamlar':'İyi geceler',n=LS.g('radar_name','');
 return n?'Merhaba <span>'+esc(n)+',</span>':'<span>'+g+',</span>'}
function dateTxt(){var d=new Date();return d.toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'})+' • '+d.toLocaleDateString('tr-TR',{weekday:'long'})}
function setHTML(sel,h){var b=$(sel);if(b&&b._h!==h){b.innerHTML=h;b._h=h}}

function cards(){var p=prayNext(),q=eqs(),w=G.WXN,left=p&&p.left!=null?(p.left>=60?Math.floor(p.left/60)+' sa '+(p.left%60)+' dk':p.left+' dk'):'yarın';
 var big=q&&q.filter(function(x){return x.mag>=4&&Date.now()-x.t<3*36e5})[0],e=big||(q&&q[0]);
 return '<button class="hxc hcn" data-hmod="mPray">'+ico('mosque','hic')+'<span class="hct">Namaz Vakitleri</span><b class="hcv">'+(p?esc(p.h):'—')+'</b><span class="hcs">Sonraki: '+(p?esc(p.n):'…')+'</span><span class="hcf">'+ico('clock')+esc(left)+'</span></button>'+
 '<button class="hxc hce'+(big?' warn':'')+'" data-eq><i class="hdot"></i>'+ico('pulse','hic')+'<span class="hct">Deprem Takibi</span><span class="hcs w">Son Deprem</span><b class="hcv">'+(e?e.mag.toFixed(1):'—')+'</b><span class="hcf">'+ico('pin')+(e?'<em>'+esc(e.prov||e.place)+'</em><u>'+esc(agoMin(e.t))+'</u>':'<em>veri bekleniyor</em>')+'</span></button>'+
 '<button class="hxc hcw" data-hmod="mWx">'+ico('cloud','hic hicw')+'<span class="hct">Hava Durumu</span><b class="hcv">'+(w?w.t+'°C':'—')+'</b><span class="hcs">'+esc(w?w.d:'yükleniyor')+'</span><span class="hcf">'+ico('pin')+'<em>'+esc(G.CITY.n)+'</em></span></button>'}

function crest(n){var t=String(n||'?').trim().split(/\s+/).map(function(w){return w[0]}).join('').slice(0,2).toLocaleUpperCase('tr');return '<i class="hcr">'+esc(t)+'</i>'}
function match(x){var m=x.m,sp=x.sport;
 return '<button class="hm" data-live="'+esc(m.id)+'" data-lsport="'+esc(sp)+'"><span class="hmh">'+ico(P[sp]?sp:'football')+'<em>'+esc(x.ln||SPN[sp]||'Canlı')+'</em></span>'+
 '<span class="hmb">'+crest(m.home)+'<b class="hms'+((String(m.hs)+String(m.as)).length>3?' lg':'')+'">'+esc(m.hs)+' - '+esc(m.as)+'</b>'+crest(m.away)+'</span><span class="hmn"><small>'+esc(m.home)+'</small><small>'+esc(m.away)+'</small></span>'+
 '<span class="hmf"><i class="hdot"></i>Canlı • '+esc(scClock(m))+'</span></button>'}
function live(){var src=liveSrc(),L=src?src.live.slice():[],o={football:0,basketball:1,volleyball:2};
 L.sort(function(a,b){return (o[a.sport]||0)-(o[b.sport]||0)});
 var pick=[];L.forEach(function(x){if(!pick.some(function(y){return y.sport===x.sport})&&pick.length<2)pick.push(x)});L.forEach(function(x){if(pick.length<2&&pick.indexOf(x)<0)pick.push(x)});
 var h=pick.map(match).join('');
 if(!h)h='<button class="hm hme" data-hn="scores"><span class="hmh">'+ico('football')+'<em>Saha</em></span><span class="hmb"><b class="hms sm">'+(src?'Canlı maç yok':'Skorlar yükleniyor…')+'</b></span><span class="hmf">'+(src&&src.tot?'Bugün '+src.tot+' maç ›':'Sonuçlar ›')+'</span></button>';
 var a=$('#audio'),pl=a&&!a.paused,st=G.curSt>=0&&STATIONS[G.curSt]?STATIONS[G.curSt].n:'Canlı Yayın',bars='';
 for(var i=0;i<26;i++)bars+='<s style="--i:'+i+';height:'+(18+Math.abs(Math.sin(i*1.7)*70))+'%"></s>';
 return h+'<button class="hm hr'+(pl?' on':'')+'" data-hr><span class="hmh">'+ico('live')+'<em>RADAR Radyo</em></span><span class="hmb"><span class="hpl">'+ico(pl?'pause':'play')+'</span></span><span class="hmf rf">'+esc(st)+'</span><span class="hbars" aria-hidden="true">'+bars+'</span></button>'}

function tabs(){var t=TORD.filter(function(k){return G.NEWS.some(function(n){return n.catId===k})});return t.length?t:['gundem']}
function newsItems(){var a=G.NEWS.filter(function(n){return n.catId===HS.tab});if(!a.length)a=G.NEWS.slice();
 a.sort(function(x,y){return (+y.score||0)-(+x.score||0)||String(y.pubDate).localeCompare(String(x.pubDate))});
 var im=a.filter(function(n){return n.image}).slice(0,5);return im.length?im:a.slice(0,5)}
function newsSec(){var tl=tabs();if(tl.indexOf(HS.tab)<0)HS.tab=tl[0];var it=newsItems(),tb=tl.map(function(k){return '<button class="hnt'+(HS.tab===k?' on':'')+'" data-ht="'+k+'">'+esc((CATS[k]||{l:k}).l)+'</button>'}).join('');
 var sl=it.map(function(n){var c=CATS[n.catId]||{l:'Haber'},age=(Date.now()-new Date(n.pubDate).getTime())/36e5,hot=age<3&&(+n.score||0)>=7;
  return '<article class="hs" data-hl="'+esc(n.link)+'" role="button" tabindex="0">'+(n.image?'<img src="'+esc(n.image)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-ef="rm">':'')+'<div class="hxg"></div><div class="hst"><span class="htag'+(hot?' hot':'')+'">'+(hot?'SON DAKİKA':esc(c.l).toLocaleUpperCase('tr'))+'</span><h3>'+esc(n.title||'')+'</h3><p>'+esc(n.summary||'')+'</p></div></article>'}).join('');
 return '<div class="hsh">'+ico('news')+'<h2>GÜNDEM</h2><div class="hnts" id="hnts">'+tb+'</div></div><div class="hsw"><div class="hsl" id="hsl">'+(sl||'<p class="hnone">Haber yükleniyor…</p>')+'</div>'+
 (it.length?'<div class="hsc"><b id="hscn">1 / '+it.length+'</b><button data-hsc="-1" aria-label="Önceki">'+ico('chevl')+'</button><button data-hsc="1" aria-label="Sonraki">'+ico('chev')+'</button></div>':'')+'</div>'+
 '<div class="hdots" id="hdots">'+it.map(function(_,i){return '<i'+(i?'':' class="on"')+'></i>'}).join('')+'</div>'}

function mrow(l,v,p){return '<div class="hmr"><span>'+l+'</span><b>'+(v!=null&&isFinite(v)?nf(v,2):'—')+'</b><em class="'+(p==null?'fl':cls(p))+'">'+(p==null?'':arw(p)+' '+pct(p).replace('+','').replace('−',''))+'</em></div>'}
function market(){var q=null;wkAll().forEach(function(x){if(x.k==='BIST 100'||x.k==='XU100')q=x});var b=G.ST&&G.ST.filter(function(s){return s.label==='BIST 100'})[0],
 u=findFx('USDTRY'),e=findFx('EURTRY'),g=gramBase(),mk=G.MK||{};
 return mrow('BIST 100',q?q.v:b&&b.price,q?q.p:b&&b.change_pct)+mrow('Dolar',u?u.v:mk.usdtry,u?u.p:null)+mrow('Euro',e?e.v:mk.eurtry,e?e.p:null)+mrow('Altın',g.v,g.p)}

function tool(i,t,a){return '<button class="hxt" '+a+'>'+ico(i)+'<span>'+t+'</span></button>'}
function tools(){return tool('cal','Etkinlikler','data-hmod="mEvt"')+tool('calc','Çevirici','data-hmod="mCalc"')+tool('star','Burçlar','data-hcat="burc"')+tool('compass','Keşfet','data-hmap')}

function render(){if(!HS.on||!$('#v-home'))return;
 var ts=$('#hnts'),sx=ts?ts.scrollLeft:0;
 setHTML('#hCards',cards());setHTML('#hLive',live());setHTML('#hMk',market());setHTML('#hNews',newsSec());ts=$('#hnts');if(ts&&sx)ts.scrollLeft=sx;
 var n=S.later.size,bd=$('#hbd');if(bd){bd.textContent=n;bd.hidden=!n}
 var hl=$('#hhello');if(hl)setHTML('#hhello',greet());
 var sl=$('#hsl');if(sl&&!sl._b){sl._b=1;sl.addEventListener('scroll',function(){var w=sl.clientWidth||1,i=Math.round(sl.scrollLeft/w),c=$('#hscn');
  if(c)c.textContent=(i+1)+' / '+sl.children.length;$$('#hdots i').forEach(function(d,k){d.classList.toggle('on',k===i)})},{passive:true})}}
var soft=function(){if(HS.on&&!HS.q){HS.q=requestAnimationFrame(function(){HS.q=0;render()})}};

function player(v){var pl=$('#player');if(!pl)return;
 if(v==='home'&&!pl.classList.contains('on')){pl.classList.add('on','hpre');$('#plName').textContent='RADAR Radyo';$('#plState').textContent='Kesintisiz Yayın';measure()}
 else if(v!=='home'&&pl.classList.contains('hpre')&&G.curSt<0){pl.classList.remove('on','hpre');measure()}}
function nav(v){var c=(v==='radio')?'scores':v;$$('#tabbar .tbn').forEach(function(b){b.classList.toggle('on',b.dataset.view===c)});
 $$('.hlv button').forEach(function(b){b.classList.toggle('on',b.dataset.hn===v)});
 if(!HS.on)return;player(v);if(v==='home'){render();wkLoad().then(render,render);liveLoad(false)}}

function click(e){if(HS.on&&(e.target.closest('.hmod .mx')||e.target.classList.contains('hmod'))){closeM();return}
 var tb=e.target.closest('.tbn');if(tb&&HS.on){H.setView(tb.dataset.view);return}
 var t=e.target.closest('[data-hn],[data-hp],[data-hr],[data-hmap],[data-hmod],[data-hcat],[data-ht],[data-hsc],[data-hl],#hhello');if(!t||!HS.on||!t.closest('#v-home,.hlv'))return;
 if(t.dataset.hn){H.setView(t.dataset.hn);return}
 if(t.dataset.hp!=null){openPal();return}
 if(t.dataset.hr!=null){var p=$('#plToggle');if(p)p.click();setTimeout(soft,400);return}
 if(t.dataset.hmap!=null){openMap();return}
 if(t.dataset.hmod){modal(t.dataset.hmod);return}
 if(t.dataset.hcat!=null){S.cat=t.dataset.hcat||'all';S.saved=false;S.limit=24;H.setView('feed');renderCats();renderFeed();return}
 if(t.dataset.ht){HS.tab=t.dataset.ht;render();return}
 if(t.dataset.hsc){var s=$('#hsl');if(s)s.scrollBy({left:s.clientWidth*(+t.dataset.hsc),behavior:'smooth'});return}
 if(t.dataset.hl){var n=findNews(t.dataset.hl);if(n)openNews(n);return}
 if(t.id==='hhello'){var nm=prompt('Adın (boş bırakırsan gizlenir):',LS.g('radar_name',''));if(nm!=null){LS.s('radar_name',nm.trim().slice(0,24));render()}}}
function key(e){if(e.key!=='Enter'&&e.key!==' ')return;var t=e.target.closest&&e.target.closest('.hs[data-hl]');if(t){e.preventDefault();click({target:t})}}

var MOD={mPray:['🕌 Namaz Vakitleri',function(b){var w=$('#wgPray'),s=$('#wgSun');return (w?w.innerHTML:'')+(s?s.innerHTML:'')}],
 mWx:['☀️ Hava Durumu',function(b){var w=$('#wgWeather');return w?w.innerHTML.replace(/<div class="wxcity">[\s\S]*$/,''):''}],
 mEvt:['📅 Yaklaşan Etkinlikler',function(b){var g=$('#eventsGrid');return g&&g.innerHTML?g.innerHTML:'<p class="hint">Yaklaşan etkinlik yok.</p>'}]};
function modal(id){var m=$('#'+id);if(!m)return;
 if(id==='mCalc'){var w=$('#wgConv');if(!w)return;if(!m._ph){m._ph=document.createComment('conv');w.parentNode.insertBefore(m._ph,w)}$('.hmb2',m).appendChild(w);w.hidden=false;converterCalc()}
 else{$('.hmb2',m).innerHTML='<div class="wg">'+MOD[id][1]().replace(/ id="[^"]*"/g,'')+'</div>'}
 openM('#'+id)}
function modBuild(){var h='';Object.keys(MOD).concat('mCalc').forEach(function(id){var t=id==='mCalc'?'💱 Çevirici':MOD[id][0];
  h+='<div class="modal hmod" id="'+id+'" role="dialog" aria-modal="true"><div class="moc"><button class="mx" data-close aria-label="Kapat">✕</button><h2 class="mt">'+t+'</h2><div class="hmb2"></div></div></div>'});
 var d=document.createElement('div');d.id='hMods';d.innerHTML=h;document.body.appendChild(d);
 var m=$('#mCalc');new MutationObserver(function(){if(!m.classList.contains('on')&&m._ph&&m._ph.parentNode){var w=$('#wgConv');if(w)m._ph.parentNode.insertBefore(w,m._ph.nextSibling)}}).observe(m,{attributes:true,attributeFilter:['class']})}
function build(){if($('#v-home'))return;modBuild();var s=document.createElement('section');s.className='view';s.id='v-home';
 s.innerHTML='<div class="hbg" aria-hidden="true">'+rings+globe()+'</div><header class="hh"><div class="hlogo"><svg class="hi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">'+P.radar+'</svg><b>RADAR</b></div>'+
 '<div class="hbt"><button data-hp aria-label="Ara">'+ico('search')+'</button><button data-hn="saved" aria-label="Kasa ve bildirimler">'+ico('bell')+'<i class="hbd" id="hbd" hidden></i></button><button data-hn="menu" aria-label="Araçlar ve ayarlar">'+ico('gear')+'</button></div></header>'+
 '<div class="hdate" id="hdate">'+esc(dateTxt())+'</div><h1 class="hhello" id="hhello" role="button" tabindex="0"></h1><p class="hsub">Dünyanın nabzı, senin ekranında.</p>'+
 '<div class="hcs3" id="hCards"></div>'+
 '<section class="hsec hlive"><div class="hsh">'+ico('live')+'<h2>CANLI TAKİP</h2><button class="hall" data-hn="scores">Tümünü Gör '+ico('arrow')+'</button></div><div class="hlr" id="hLive"></div></section>'+
 '<section class="hsec hnews" id="hNews"></section>'+
 '<div class="hrow2"><section class="hbox hmk"><div class="hsh">'+ico('chart')+'<h2>PİYASALAR</h2><button class="hall" data-hn="market">Tüm Veriler '+ico('arrow')+'</button></div><div id="hMk"></div></section>'+
 '<section class="hbox htl"><div class="hsh">'+ico('grid')+'<h2 data-hn="menu">DİĞER ARAÇLAR</h2></div><div class="htg">'+tools()+'</div></section></div>';
 $('#v-feed').parentNode.insertBefore(s,$('#v-feed'));
 var tb=$('#tabbar');[['home','home','Ana Sayfa'],['feed','news','Gündem'],['scores','live','Canlı'],['menu','grid','Araçlar']].forEach(function(t,i){var b=document.createElement('button');b.className='tbn';b.dataset.view=t[0];b.innerHTML=ico(t[1])+t[2];tb.insertBefore(b,tb.children[i])});
 ['scores','radio'].forEach(function(v){var sec=$('#v-'+v);if(!sec)return;var d=document.createElement('div');d.className='hlv';d.innerHTML='<button data-hn="scores">Saha</button><button data-hn="radio">Dalga</button>';sec.insertBefore(d,sec.firstChild)});
 var pv=$('#plPrev'),nx=$('#plNext');if(pv)pv.innerHTML=ico('prev');if(nx)nx.innerHTML=ico('next');
 if(!HS.bound){HS.bound=true;document.addEventListener('click',click);document.addEventListener('keydown',key);
  HS.timer=setInterval(function(){if(HS.on&&S.view==='home'&&!document.hidden){wkLoad().then(render,render);liveLoad(false);render()}},30000)}}
function destroy(){['#v-home'].forEach(function(q){var e=$(q);if(e)e.remove()});$$('.tbn,.hlv').forEach(function(e){e.remove()});
 var pl=$('#player');if(pl&&pl.classList.contains('hpre')&&G.curSt<0){pl.classList.remove('on','hpre');measure()}
 var m=$('#mCalc'),w=$('#wgConv');if(m&&w&&m._ph&&m._ph.parentNode&&m.contains(w))m._ph.parentNode.insertBefore(w,m._ph.nextSibling);if($('#hMods'))$('#hMods').remove();
 var pv=$('#plPrev'),nx=$('#plNext');if(pv)pv.textContent='⏮';if(nx)nx.textContent='⏭'}
H.homeNav=nav;
H.homeInit=function(on){if(on===HS.on)return;HS.on=on;
 if(on){build();H.home=soft;render();nav(S.view)}
 else{H.home=null;var was=S.view==='home';destroy();if(was)H.setView('feed')}};
