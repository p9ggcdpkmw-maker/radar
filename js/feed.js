/* RADAR — js/feed.js (tools/split_app.mjs ile app.js'ten taşındı) */
import {G,H} from './state.js?v=146';
import {$,$$,LS,NOTIFY_URL,TG_BOT_USER,pv,ago,errTR,esc,hhmm,jget,jpost,safeUrl,toast} from './util.js?v=146';
import {CATS,FV,MT,ORDER,S,SC} from './state.js?v=146';
import {statAdd} from './stats.js?v=146';
export function openM(id){$(id).classList.add('on');document.body.classList.add('lock')}
export function openMap(){LS.s('radar_mapseen',1);var mh=$('#mapHint');if(mh)mh.hidden=true;openM('#mGuide')}
export function closeM(){var coin=$('#mCoin').classList.contains('on');clearTimeout(window._rdT);if(window._rdDirty){window._rdDirty=false;setTimeout(renderFeed,0)}
$$('.modal.on').forEach(function(m){m.classList.remove('on')});document.body.classList.remove('lock');stopSpeak();hidePop();
if(coin){MT.detail=null;if(S.view==='market')H.wsSet(null)}}
export function ask(t,x,fn){$('#cfTitle').textContent=t;$('#cfText').textContent=x;G.cfFn=fn;openM('#mConfirm')}
function biasBadge(it){var r=it&&it.bias_score;if(r==null||r==='')return'';var v=Number(r);if(!isFinite(v))return'';
var b=v>=7?['bhi','⚠️ Sansasyonel']:v>=4?['bmd','⚡ Hafif abartılı']:['blo','✅ Tarafsız dil'];
return '<span class="badge '+b[0]+'" title="AI dil analizi '+v+'/10 · kesin değildir">'+b[1]+'</span>'}
var DL_DONE=false;
// Derin link parametreleri yüklemede yakalanır: syncUrl() veri gelmeden URL'den news/match/sym'i siliyordu.
var DL_Q=new URLSearchParams(location.search);
function deepLink(){if(DL_DONE)return;var p=DL_Q;
var nl=p.get('news'),mid=p.get('match'),sym=p.get('sym');
if(!nl&&!mid&&!sym)return;DL_DONE=true;
if(nl){H.setView('feed');
// Tek kimlik: haberi aç. Virgüllü (TG "Tümünü aç"): o haberlerin listesi.
var ids=nl.indexOf('http')===0?[nl]:nl.split(',').filter(Boolean);
dlResolve(ids).then(function(found){
if(!found.length){toast('Haber artık akışta yok','warn');return}
if(ids.length===1)openNews(found[0]);else openList(found,ids.length)})}
else if(mid){var sp=p.get('sport'),dt=p.get('date');
if(sp&&['football','basketball','volleyball'].indexOf(sp)>=0)SC.sport=sp;
if(dt&&/^\d{8}$/.test(dt))SC.date=dt;
H.setView('scores');H.scLoad(true).then(function(){H.scOpen(mid)})}
else if(sym){H.setView('market');setTimeout(function(){if(MT.bin.some(function(x){return x.sym===sym}))H.openCoin(sym);else H.openStock(sym)},2500)}
try{var u=new URL(location.href);u.searchParams.delete('news');u.searchParams.delete('match');u.searchParams.delete('sym');history.replaceState(null,'',u.toString())}catch(e){}}
// Kimlikleri (nid/link) önce akışta, bulunamayanları son 12 günün arşivinde arar; sırayı korur.
function dlResolve(ids){var res={},miss=[];
ids.forEach(function(id){var it=findNews(id);if(it)res[id]=it;else miss.push(id)});
var done=function(){return ids.map(function(id){return res[id]}).filter(Boolean)};
if(!miss.length)return Promise.resolve(done());
toast('Haber arşivde aranıyor…');
return loadArch(12).then(function(a){(a||[]).slice().reverse().forEach(function(x){((x.data&&x.data.items)||[]).forEach(function(n){
miss.forEach(function(id){if(!res[id]&&(n.nid===id||n.link===id))res[id]=n})})});return done()})}
function openList(items,asked){var L=$('#mListBody');DL_LIST=items;
$('#mListTitle').textContent='📲 Telegram\'dan gelen '+items.length+' haber';
L.innerHTML=items.map(function(n,i){return '<button class="lrow" data-li="'+i+'"><small>'+esc(n.source||'')+'</small><b>'+esc(n.title||'')+'</b></button>'}).join('')+
(items.length<asked?'<p class="hint">'+(asked-items.length)+' haber artık akışta ve arşivde yok.</p>':'');
openM('#mList')}
export var DL_LIST=[];
function ovrLoad(){if(G.ovrP)return;G.ovrP=1;jget(NOTIFY_URL+'/ovr',8000).then(function(o){if(o&&o.hide){G.OVR=o;renderFeed()}}).catch(function(){})}
export function loadData(path){var p=path||S.arch||'news.json';
return jget(p+'?t='+Date.now(),12000).then(function(d){
G.NEWS=Array.isArray(d.items)?d.items:[];G.HORO=d.horoscope||null;G.HORP=d.horoscope_periods||{};G.SRCS=Array.isArray(d.sources)?d.sources:[];H.renderSources();G.META=d.meta||null;G.BRIEF=d.briefings||{};
G.MK=d.market||null;G.CR=Array.isArray(d.crypto)?d.crypto:[];G.ST=Array.isArray(d.stocks)?d.stocks:[];
H.rebuildHist();G.booting=false;S.limit=24;
seenTouch();renderCats();renderFeed();renderBrief();ovrLoad();H.renderRail();H.renderMarket();renderSaved();renderLater();renderEvents();renderUsage();H.renderAbout();
$('#sideMeta').textContent=(G.META&&G.META.model?String(G.META.model).split('/').pop():'—')+' · '+G.NEWS.length+' haber';
deepLink();if(H.home)H.home();
}).catch(function(e){G.booting=false;
$('#newsGrid').innerHTML='<div class="empty"><b>📡</b><p>Veri alınamadı: '+esc(errTR(e))+'. Bağlantını kontrol edip biraz sonra tekrar dene.</p></div>';
toast('Veri alınamadı','err')})}
export function loadArch(n){if(G.ARCH)return Promise.resolve(G.ARCH);if(G.archLoading)return G.archLoading;
G.archLoading=jget('archive/index.json?t='+Date.now(),9000).then(function(ix){
var ds=(ix.dates||[]).slice().sort(function(a,b){return String(b.date).localeCompare(String(a.date))}).slice(0,n||12);
return Promise.allSettled(ds.map(function(d){return jget(d.path+'?t='+Date.now(),12000)})).then(function(res){
G.ARCH=[];res.forEach(function(r,i){if(r.status==='fulfilled'&&r.value)G.ARCH.push({date:ds[i].date,data:r.value})});
G.ARCH.sort(function(a,b){return String(a.date).localeCompare(String(b.date))});H.rebuildHist();return G.ARCH})
}).catch(function(){G.ARCH=[];return G.ARCH}).then(function(r){G.archLoading=null;return r});
return G.archLoading}
/* ================= AKIŞ ================= */
export function findNews(l){for(var i=0;i<G.NEWS.length;i++)if(G.NEWS[i].nid===l||G.NEWS[i].link===l)return G.NEWS[i];return null}
function filtered(){var a=G.NEWS;
if(S.saved)a=a.filter(function(n){return S.savedSet.has(n.link)});
else if(S.cat==='all'){if(S.prefs&&S.prefs.length)a=a.filter(function(n){return S.prefs.indexOf(n.catId)>=0})}
else a=a.filter(function(n){return n.catId===S.cat});
if(!S.saved&&!G.ADM&&G.OVR){var ov=G.OVR;if(ov.hide&&ov.hide.length)a=a.filter(function(n){return ov.hide.indexOf(n.link)<0});if(ov.src&&ov.src.length)a=a.filter(function(n){return ov.src.indexOf(n.source)<0})}
if(S.tone!=='all')a=a.filter(function(n){return n.tone===S.tone});
if(S.biasOff)a=a.filter(function(n){return !(Number(n.bias_score)>=7)});
// Sakin mod: olumsuz tonlu haberler gizlenir (AI ton etiketi). Kaynak gizleme: kullanıcının seçtiği kaynaklar hiç görünmez.
if(S.calm)a=a.filter(function(n){return n.tone!=='negatif'});
if(S.hideSrc.length)a=a.filter(function(n){return S.hideSrc.indexOf(n.source)<0});
if(S.h12){var t=Date.now()-432e5;a=a.filter(function(n){return new Date(n.pubDate).getTime()>t})}
if(S.q){var q=S.q.toLocaleLowerCase('tr');a=a.filter(function(n){return [n.title,n.summary,n.source,n.cat].some(function(x){return x&&String(x).toLocaleLowerCase('tr').indexOf(q)>=0})})}
var now=Date.now(),seen=LS.g('radar_seen',{}),rk=function(n){return (n.score||0)-Math.min(Math.max(0,now-new Date(n.pubDate))/288e5,6)-Math.min(seen[n.link]||0,3)};
var pin=(!S.saved&&G.OVR&&G.OVR.pin)||[],pn=function(n){return pin.indexOf(n.link)>=0?1:0};
return a.slice().sort(function(x,y){return (pn(y)-pn(x))||(S.read.has(x.link)-S.read.has(y.link))||rk(y)-rk(x)||new Date(y.pubDate)-new Date(x.pubDate)})}
/* Aynı haberler saatlerce tepede kalmasın: yeni oturumda (30 dk boşluk) tepedeki 15 okunmamış haberin "görüldü" sayısı artar, sıralamada puanı 1'er düşer (en çok 3). */
var NEW_SINCE=LS.g('radar_new_since',0);
export function seenTouch(){var t=LS.g('radar_seen_t',0);if(Date.now()-t<18e5)return;NEW_SINCE=t;LS.s('radar_new_since',t);LS.s('radar_seen_t',Date.now());
var seen=LS.g('radar_seen',{}),live={};G.NEWS.forEach(function(n){live[n.link]=1});Object.keys(seen).forEach(function(k){if(!live[k])delete seen[k]});
filtered().filter(function(n){return!S.read.has(n.link)}).slice(0,15).forEach(function(n){seen[n.link]=(seen[n.link]||0)+1});LS.s('radar_seen',seen)}
function cardHTML(n,i){var c=CATS[n.catId]||{l:'Haber',c:'#64748B'},sc=n.score||5,scC=sc>=8?'var(--gold)':sc>=6?'var(--cy)':'var(--ink3)';
var sum=n.summary||'Özet yok — kaynaktan okuyabilirsin.',bad=sum.indexOf('ulaşılamadı')>=0;
var multi=n.other_sources&&n.other_sources.length?'<span class="multi" title="Bu haberi '+(n.other_sources.length+1)+' kaynak verdi">'+(n.other_sources.length+1)+' kaynak</span>':'';
var img=n.image?'<img class="nci" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="'+esc(n.image)+'" alt="" data-ef="rm">':'';
return '<article class="nc'+(S.read.has(n.link)?' read':'')+(G.ADM?G.ADM.cls(n):'')+'" style="--cc:'+c.c+';animation-delay:'+Math.min(i,12)*35+'ms" data-link="'+esc(n.link)+'" tabindex="0"><div class="ncb">'+
'<div class="nct"><span class="dot"></span><span class="src">'+esc(n.source||'Kaynak')+'</span>'+multi+
'<span class="score" style="color:'+scC+';border-color:'+scC+';--n:'+Math.max(1,Math.min(5,Math.ceil(sc/2)))+'">★ '+sc+'</span></div>'+
'<h3 class="nch">'+esc(n.title||'')+'</h3><p class="ncs'+(bad?' bad':'')+'">'+esc(sum)+'</p>'+
(n.why_important?'<div class="ncw">💡 '+esc(n.why_important)+'</div>':'')+
'<div class="ncf"><span>'+ago(n.pubDate)+'</span>'+(NEW_SINCE&&!S.read.has(n.link)&&new Date(n.pubDate).getTime()>NEW_SINCE?'<span class="nwk">🆕 Yeni</span>':'')+(S.read.has(n.link)?'<span class="rdk" title="Okundu">✓<i> Okundu</i></span>':'')+(n.ai&&n.ai.model?'<span class="badge bai" data-ai role="button" tabindex="0">✦ AI</span>':'')+biasBadge(n)+
'<span class="acts"><span class="act lt'+(S.later.has(n.link)?' on':'')+'" role="button" tabindex="0" aria-label="Sonra oku">🕑</span><span class="act sv'+(S.savedSet.has(n.link)?' on':'')+'" role="button" tabindex="0" aria-label="Kaydet">📌</span><span class="act lk'+(S.liked.has(n.link)?' liked':'')+'" role="button" tabindex="0" aria-label="Beğen">'+(S.liked.has(n.link)?'♥':'♡')+'</span></span></div>'+
(G.ADM?G.ADM.tools(n):'')+'</div>'+img+'</article>'}
function paintGrid(host,arr,limit){
if(!arr.length){host.innerHTML='<div class="empty"><b>🔍</b><p>Bu filtreyle haber yok. Kategoriyi ya da ton filtresini değiştirmeyi dene.</p></div>';return}
host.innerHTML=(limit?arr.slice(0,limit):arr).map(cardHTML).join('')}
export function maybeMore(){requestAnimationFrame(function(){if(S.view!=='feed'||G.booting)return;
var a=filtered();if(a.length<=S.limit)return;
var r=$('#ioSentinel').getBoundingClientRect();
if(r.top<innerHeight+600){S.limit+=24;renderFeed()}})}
// Burçlar: haber kartı değil, 12 burçluk ayrı ızgara; seçilen "burcum" en üstte.
var SIGNS=[['koc','Koç','♈','21 Mar – 19 Nis'],['boga','Boğa','♉','20 Nis – 20 May'],['ikizler','İkizler','♊','21 May – 20 Haz'],['yengec','Yengeç','♋','21 Haz – 22 Tem'],['aslan','Aslan','♌','23 Tem – 22 Ağu'],['basak','Başak','♍','23 Ağu – 22 Eyl'],['terazi','Terazi','♎','23 Eyl – 22 Eki'],['akrep','Akrep','♏','23 Eki – 21 Kas'],['yay','Yay','♐','22 Kas – 21 Ara'],['oglak','Oğlak','♑','22 Ara – 19 Oca'],['kova','Kova','♒','20 Oca – 18 Şub'],['balik','Balık','♓','19 Şub – 20 Mar']];
// Günlük / Haftalık / Aylık: haftalık-aylık metinler bot tarafında dönem başına bir kez çekilir (Milliyet).
var HORO_URL={haftalik:'https://www.milliyet.com.tr/pembenar/astroloji/{k}-burcu-haftalik-yorum/',aylik:'https://www.milliyet.com.tr/pembenar/astroloji/{k}-burcu-aylik-yorum/'};
function renderHoro(){var tab=LS.g('radar_horo_tab','gunluk'),txt={};
if(tab!=='gunluk'&&!(G.HORP[tab]&&G.HORP[tab].signs&&Object.keys(G.HORP[tab].signs).length))tab='gunluk';
if(tab==='gunluk')((G.HORO&&G.HORO.signs)||[]).forEach(function(x){txt[x.k]=x});
else Object.keys(G.HORP[tab].signs).forEach(function(k){txt[k]={text:G.HORP[tab].signs[k],link:HORO_URL[tab].replace('{k}',k)}});
var me=LS.g('radar_burc','');
var seg='<div class="seg sm horoseg">'+[['gunluk','Günlük'],['haftalik','Haftalık'],['aylik','Aylık']].map(function(t){return '<button data-htab="'+t[0]+'"'+(t[0]===tab?' class="on"':'')+'>'+t[1]+'</button>'}).join('')+'</div>';
var list=SIGNS.slice().sort(function(a,b){return (b[0]===me)-(a[0]===me)});
if(!G.HORO||!G.HORO.signs||!G.HORO.signs.length)return '<div class="empty"><b>♈</b><p>Bugünün burç yorumları henüz hazır değil. Bot bir sonraki turda ekler.</p></div>';
return '<div class="horo">'+seg+'<p class="hint horoh">'+(tab==='gunluk'?esc(G.HORO.date_label||''):tab==='haftalik'?'Bu haftanın burç yorumları':'Bu ayın burç yorumları')+(G.HORO.source?' · Kaynak: '+esc(G.HORO.source):'')+' · Kendi burcuna ☆ ile işaret koy, en üstte görünsün.</p>'+
list.map(function(s){var x=txt[s[0]]||{},on=s[0]===me;return '<article class="hz'+(on?' me':'')+'"><div class="hzh"><span class="hzi">'+s[2]+'</span><div><b>'+s[1]+'</b><small>'+s[3]+'</small></div>'+
'<button class="hzs" data-burc="'+s[0]+'" aria-label="Burcum olarak işaretle">'+(on?'★':'☆')+'</button></div><p class="hzt">'+esc(x.text||'Yorum yok.')+'</p>'+
(x.link?'<a class="hzl" href="'+esc(safeUrl(x.link))+'" target="_blank" rel="noopener">Kaynakta oku ↗</a>':'')+'</article>'}).join('')+'</div>'}
// Yeni Tarama görünümü (önizleme, yönetici panelinden: radar_pv_tarama): en önemli 12 haber radar üstünde nokta; yakın = yüksek puan.
function renderRad(a){var box=$('#radBox');if(!box)return;
var on=pv('tarama')&&S.cat==='all'&&!S.arch&&!S.saved&&S.view==='feed'&&a.length;
box.hidden=!on;if(!on){box.innerHTML='';return}
var top=a.slice().sort(function(x,y){return(y.score||0)-(x.score||0)}).slice(0,12);
var dots=top.map(function(n,i){var s=Math.max(0,Math.min(10,n.score||5)),r=140-Math.max(0,Math.min(1,(s-4)/6))*120,g=(i*47+20)*Math.PI/180,
x=(150+r*Math.cos(g)).toFixed(1),y=(150+r*Math.sin(g)).toFixed(1),c=s>=9?'var(--gold)':'var(--cy)';
return '<g class="rdb" data-rad="'+esc(n.link)+'"><circle cx="'+x+'" cy="'+y+'" r="16" fill="transparent"/><circle cx="'+x+'" cy="'+y+'" r="'+(s>=9?7:5)+'" fill="'+c+'"/><circle cx="'+x+'" cy="'+y+'" r="13" fill="none" stroke="'+c+'" opacity=".4"/></g>'}).join('');
var crit=a.filter(function(n){return(n.score||0)>=9}).length,imp=a.filter(function(n){var s=n.score||0;return s>=6&&s<9}).length;
var rings=[30,60,90,120,145].map(function(r){return '<circle cx="150" cy="150" r="'+r+'" fill="none" stroke="var(--rln)"/>'}).join('');
box.innerHTML='<svg viewBox="0 0 300 300" role="img" aria-label="Haber radarı: en önemli '+top.length+' haber">'+rings+
'<line x1="150" y1="4" x2="150" y2="296" stroke="var(--rln)"/><line x1="4" y1="150" x2="296" y2="150" stroke="var(--rln)"/>'+
'<g class="radsw"><path d="M150 150 L150 5 A145 145 0 0 1 252 48 Z" fill="var(--cy)" opacity=".22"/><line x1="150" y1="150" x2="252" y2="48" stroke="var(--cy)" stroke-width="2"/></g>'+
dots+'<circle cx="150" cy="150" r="3.5" fill="var(--cy)"/></svg>'+
'<div class="rst"><b>● CANLI RADAR</b><div class="g"><span>Kritik (9+)</span><em>'+crit+'</em></div><div><span>Önemli (6–8)</span><em>'+imp+'</em></div><div><span>Toplam sinyal</span><em>'+a.length+'</em></div>'+
(G.META&&G.META.generated_at?'<div><span>Son tarama</span><em>'+esc(ago(G.META.generated_at))+'</em></div>':'')+'</div>'}
export function renderFeed(){if(S.cat==='burc'&&!S.saved&&!G.booting){$('#newsGrid').innerHTML=renderHoro();$('#feedCount').textContent='12 burç';$('#more').classList.remove('show');$('#brief').style.display='none';renderFilterBar();H.syncUrl();return}
if(G.booting){$('#newsGrid').innerHTML=new Array(9).join('x').split('x').map(function(){return '<div class="sk"></div>'}).join('');return}
var a=filtered();paintGrid($('#newsGrid'),a,S.limit);renderRad(a);$('#feedCount').textContent=a.length+' haber';
$('#more').classList.toggle('show',a.length>S.limit);$('#moreBtn').textContent='Daha fazla ('+(a.length-S.limit)+' kaldı)';
$('#brief').style.display=(S.cat==='all'&&!S.arch&&S.view==='feed')?'':'none';
renderFilterBar();H.syncUrl();maybeMore()}
export function renderSaved(){var a=G.NEWS.filter(function(n){return S.savedSet.has(n.link)});
$('#savedSub').textContent=S.savedSet.size+' kayıt · '+a.length+' tanesi güncel akışta';
if(!S.savedSet.size){$('#savedGrid').innerHTML='<div class="empty"><b>📌</b><p>Henüz kayıt yok. Bir haberin altındaki 📌 düğmesine bas, burada birikir.</p></div>';return}
paintGrid($('#savedGrid'),a,0)}
export function renderCats(){var co={};G.NEWS.forEach(function(n){co[n.catId]=(co[n.catId]||0)+1});
$('#cats').innerHTML=ORDER.map(function(k){var c=k==='all'?{l:'Senin İçin',i:'✨',c:'var(--pri)'}:CATS[k],n=k==='all'?G.NEWS.length:k==='burc'?(G.HORO&&G.HORO.signs?G.HORO.signs.length:0):(co[k]||0);
return '<div class="cat'+(S.cat===k&&!S.saved?' on':'')+'" role="button" tabindex="0" data-cat="'+k+'" style="--cc:'+c.c+'"><span class="cic">'+(c.i||'•')+'</span>'+c.l+'<b>'+n+'</b></div>'}).join('');
requestAnimationFrame(catArrows)}
// Yatay şeritlerde (kategoriler, canlı maçlar) taşma varsa ‹ › okları göster.
export function rowArrows(id){var w=$('#'+id);if(!w)return;var over=!w.hidden&&w.scrollWidth-w.clientWidth>6;
$('#'+id+'L').classList.toggle('show',over&&w.scrollLeft>4);
$('#'+id+'R').classList.toggle('show',over&&w.scrollLeft<w.scrollWidth-w.clientWidth-4)}
export function catArrows(){rowArrows('cats');rowArrows('liveRow')}
// 60 saniyede gündem: Özet sekmesi 5 madde; uzun paragraf "Devamını oku" ile. Maddeler yoksa (eski veri) en önemli 5 başlık.
export function briefItems(){var m=Array.isArray(G.BRIEF.maddeler)?G.BRIEF.maddeler:null;if(m&&m.length)return m;
return G.NEWS.filter(function(n){return n.catId!=='oyun'}).slice().sort(function(a,b){return (b.score||0)-(a.score||0)}).slice(0,5).map(function(n){return n.title})}
export function renderBrief(){var bt=$('#briefText'),txt=G.BRIEF[S.brief]||'Analiz hazırlanamadı.';
if(S.brief==='genel'){var it=briefItems();if(it.length){bt.innerHTML='<span class="b60h">⏱️ 60 saniyede gündem</span><ul class="b60">'+it.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul>'+
(S.briefOpen?'<span class="b60p">'+esc(txt)+'</span>':'')+'<button class="mini b60m" data-briefmore>'+(S.briefOpen?'Daha az ▲':'Devamını oku ▼')+'</button>'}else bt.textContent=txt}
else bt.textContent=txt;
$$('#briefTabs button').forEach(function(b){b.classList.toggle('on',b.dataset.b===S.brief)})}
function fchip(label,val,key){return '<span class="fchip">'+label+': <b>'+esc(val)+'</b><span data-fc="'+key+'" role="button" tabindex="0" title="Bu filtreyi kaldır">✕</span></span>'}
function renderFilterBar(){var b=$('#filterBar'),c=$('#filterChips');if(!b||!c)return;var p=[];
if(S.q)p.push(fchip('Arama',S.q,'q'));
if(S.tone!=='all')p.push(fchip('Ton',S.tone,'tone'));
if(S.saved)p.push(fchip('Görünüm','Kaydedilenler','saved'));
else if(S.cat!=='all')p.push(fchip('Kategori',(CATS[S.cat]||{l:S.cat}).l,'cat'));
if(S.h12)p.push(fchip('Zaman','Son 12 saat','h12'));
if(S.biasOff)p.push(fchip('Gizlenen','Sansasyonel','bias'));
if(S.calm)p.push(fchip('Mod','😌 Sakin','calm'));
c.innerHTML=p.join('');b.classList.toggle('show',p.length>0)}
export function clearFilters(k){
if(k==='q'){S.q='';$('#paIn').value=''}
else if(k==='tone'){S.tone='all';$$('#toneSeg button').forEach(function(x){x.classList.toggle('on',x.dataset.tone==='all')})}
else if(k==='cat'){S.cat='all';renderCats()}
else if(k==='saved'){S.saved=false}
else if(k==='h12'){S.h12=false;LS.set('radar_age_12h',false)}
else if(k==='bias'){S.biasOff=false;LS.set('radar_bias_filter',false)}
else if(k==='calm'){S.calm=false;LS.set('radar_calm',false)}
else if(k==='all'){S.q='';S.tone='all';S.cat='all';S.saved=false;S.h12=false;S.biasOff=false;
LS.set('radar_age_12h',false);LS.set('radar_bias_filter',false);$('#paIn').value='';
$$('#toneSeg button').forEach(function(x){x.classList.toggle('on',x.dataset.tone==='all')});renderCats()}
H.syncCtl();S.limit=24;renderFeed()}
export function toggleSave(l){trackUsage('Kaydet');S.savedSet.has(l)?S.savedSet.delete(l):S.savedSet.add(l);LS.s('radar_saved',Array.from(S.savedSet));renderSaved();renderUsage()}
export function toggleLater(l){trackUsage('Sonra oku');S.later.has(l)?S.later.delete(l):S.later.add(l);LS.s('radar_later',Array.from(S.later));renderLater();renderUsage()}
export function trackUsage(action){var u=LS.g('radar_usage',{});u[action]=(u[action]||0)+1;LS.s('radar_usage',u);
var f={'Haber açıldı':'op','Kaydet':'sv','Sonra oku':'lt','Podcast':'pd'}[action];if(f)statAdd(f)}
export function renderUsage(){var u=LS.g('radar_usage',{}),box=$('#usageBox');if(!box)return;
if(!Object.keys(u).length){box.innerHTML='<p class="hint">Kullanım verisi yok.</p>';return}
box.innerHTML=Object.entries(u).sort(function(a,b){return b[1]-a[1]}).map(function(e){
return '<div class="kv"><span>'+esc(e[0])+'</span><b>'+e[1]+' kez</b></div>'}).join('')}
var EVKEY=['festival','konser','fuar','sergi','tiyatro','maç','turnuva','vizyon','etkinlik','sahne','prömiyer','bienal','karnaval'];
function renderEvents(){var box=$('#eventsGrid');if(!box)return;
var now=Date.now(),week=7*864e5;
var events=G.NEWS.filter(function(n){var t=new Date(n.pubDate).getTime();if(!(t>now-week&&t<now+week))return false;
var s=(n.title+' '+(n.summary||'')).toLocaleLowerCase('tr');return EVKEY.some(function(k){return s.indexOf(k)>=0})}).slice(0,6);
if(!events.length){box.innerHTML='<div class="empty"><b>📅</b><p>Bu hafta etkinlik haberi yok.</p></div>';return}
box.innerHTML=events.map(function(n){var d=new Date(n.pubDate);
return '<div class="nc" data-link="'+esc(n.link)+'"><div class="ncb"><div class="nct"><span class="dot" style="background:var(--warn)"></span><span class="src">Etkinlik</span></div><h3 class="nch">'+esc(n.title)+'</h3><div class="ncf"><span>'+d.toLocaleDateString('tr-TR',{day:'2-digit',month:'long'})+' · '+ago(n.pubDate)+'</span></div></div></div>'}).join('')}
export function renderLater(){var a=G.NEWS.filter(function(n){return S.later.has(n.link)});
var lc=$('#laterCount');if(lc)lc.textContent=a.length+' haber';
if(!S.later.size){$('#laterGrid').innerHTML='<div class="empty"><b>🕑</b><p>Listen boş. Haber kartındaki 🕑 simgesine bas, burada birikir.</p></div>';return}
paintGrid($('#laterGrid'),a,0)}
export function toggleLike(l,el){var on=!S.liked.has(l);on?S.liked.add(l):S.liked.delete(l);
LS.s('radar_liked',Array.from(S.liked));if(el){el.classList.toggle('liked',on);el.textContent=on?'♥':'♡'}}
export function fvSyncTeam(team,added){var a=FV.all(),i=-1;a.forEach(function(x,k){if(x.t==='team'&&x.id===team)i=k});
if(added&&i<0)a.push({t:'team',id:team,label:team});
if(!added&&i>=0)a.splice(i,1);
FV.save(a);renderFavUniv()}
var fvSyncT=0;
export function fvPush(silent){var code=LS.g('radar_tg_code','');if(!code)return;
jpost(NOTIFY_URL+'/fav',{code:code,favs:FV.all()}).then(function(){if(!silent)toast('🔄 Favoriler Telegram\'a itildi')}).catch(function(){if(!silent)toast('Senkron başarısız — worker/KV açık mı?','warn')})}
function fvQueueSync(){if(!LS.g('radar_tg_code',''))return;clearTimeout(fvSyncT);fvSyncT=setTimeout(function(){fvPush(true)},4000)}
export function fvBind(){var code=Math.random().toString(36).slice(2,8).toLocaleUpperCase('tr');
LS.s('radar_tg_code',code);
jpost(NOTIFY_URL+'/pair',{code:code,favs:FV.all()}).then(function(){
window.open('https://t.me/'+TG_BOT_USER+'?start='+code,'_blank');
toast('📲 Kod: '+code+' — Telegram\'da /start\'a bas');renderFavUniv();
}).catch(function(){toast('Pairing başarısız — worker + KV binding kontrol','err')})}
export function renderFavUniv(){var box=$('#favUnivBox');if(!box)return;
var a=FV.all(),T={team:'🏟️ Takım',src:'📰 Kaynak',kw:'🔑 Kelime',coin:'🪙 Coin',hisse:'📈 Hisse',radyo:'📻 Radyo'};
var h='<div class="cph">⭐ Takip edilenler <em>'+a.length+'</em></div>';
if(!a.length)h+='<p class="hint">Henüz takip yok. Haber modalında "★ Kaynağı takip et", Saha\'da takım yıldızı, ya da aşağıya kelime ekle.</p>';
else h+=a.map(function(x){return '<div class="kv"><span>'+(T[x.t]||x.t)+' · '+esc(x.label)+'</span><b><span data-fvdel="'+esc(x.t)+'|'+esc(x.id)+'" role="button" tabindex="0" style="color:var(--dn);cursor:pointer">✕</span></b></div>'}).join('');
h+='<div class="cvr" style="margin-top:10px"><input id="fvKw" placeholder="Kelime ekle (ör. faiz)"><button class="btn gh" id="fvKwAdd">🔑 Ekle</button></div>';
h+='<div class="cvr" style="margin-top:8px"><button class="btn pri" id="fvTgBind">📲 Telegram\'a bağla</button><button class="btn gh" id="fvTgSync">🔄 Favorileri senkronla</button></div>';
h+='<p class="hint" id="fvTgState">'+(LS.g('radar_tg_code','')?'🔗 Eşleşme kodu: <b>'+esc(LS.g('radar_tg_code',''))+'</b> — bu cihazı Telegram hesabına bağlar; kodu yazman gerekmez, Telegram\'da botta /start\'a basman yeter. Bağlıyken takip ettiklerin (kaynak, takım, kelime) Telegram\'a bildirim olarak gider. Favori değişince 4 sn içinde kendiliğinden yollanır, 🔄 ile elle de yollarsın.':'Bağlı değil. Butona bas → Telegram açılır → /start ile onayla.')+'</p>';
box.innerHTML=h}
/* ================= HABER MODAL / SES ================= */
export function updateNSave(){if(!G.cur)return;var on=S.savedSet.has(G.cur.link),b=$('#nSave');
b.className='btn '+(on?'pri':'gh');b.innerHTML='📌<span> '+(on?'Kaydedildi':'Kaydet')+'</span>';b.setAttribute('aria-label',on?'Kaydedildi':'Kaydet')}
export function openNews(n){G.cur=n;
trackUsage('Haber açıldı');statAdd('cat',n.catId)                     
// Haber penceresinde 3 sn kalınca okundu say; kart pencere kapanınca akışın sonuna iner.
clearTimeout(window._rdT);window._rdT=setTimeout(function(){if(G.cur===n&&$('#mNews').classList.contains('on')&&!S.read.has(n.link)){S.read.add(n.link);statAdd('rd');LS.s('radar_read',Array.from(S.read));window._rdDirty=true}},3000);
if(S.later.has(n.link)){S.later.delete(n.link);LS.s('radar_later',Array.from(S.later));renderLater()}
var c=CATS[n.catId]||{l:'Haber',c:'var(--pri)'};
$('#nKicker').textContent=c.l;$('#nKicker').style.color=c.c;$('#nTitle').textContent=n.title||'';
var others=(n.other_sources||[]).map(function(s){return '<a href="'+esc(safeUrl(s.link))+'" target="_blank" rel="noopener">'+esc(s.source||'kaynak')+'</a>'}).join(', ');
$('#nMeta').innerHTML='<span>'+esc(n.source||'')+'</span><span>·</span><span>'+ago(n.pubDate)+' önce</span>'+
(n.ai&&n.ai.model?'<span>·</span><span class="badge bai" data-ai role="button" tabindex="0">✦ AI</span>':'')+(others?'<span>·</span><span>'+others+'</span>':'');
var bb=$('#nBias'),bh=biasBadge(n);
if(bh){bb.className='mb show';bb.innerHTML=bh+'<span>Dil analizi '+Number(n.bias_score)+'/10 · AI değerlendirmesi, kesin değildir.</span>'}else bb.className='mb';
var wh=$('#nWhy');if(n.why_important){wh.className='mw show';wh.innerHTML='💡 <b>Neden önemli?</b><br>'+esc(n.why_important)}else wh.className='mw';
$('#nBody').textContent=n.summary||'Bu haber için özet hazırlanmadı. Kaynakta tamamını okuyabilirsin.';
$('#nLink').href=safeUrl(n.link);
$('#readBox').hidden=true;$('#nRead').textContent='📖 Okuma modu';
updateNSave();var hs=$('#nHideSrc');if(hs)hs.textContent=S.hideSrc.indexOf(n.source)>=0?'👁 Kaynağı göster':'🚫 Kaynağı gizle';var fs=$('#nFollowSrc');if(fs){var fon=FV.has('src',n.source||'');fs.textContent=fon?'★ Takip ediliyor':'★ Kaynağı takip et';fs.classList.toggle('pri',fon)}
timeline(n);stopSpeak();openM('#mNews');renderFeed()}
function ownerOf(src){for(var i=0;i<G.SRCS.length;i++)if(G.SRCS[i].source===src)return G.SRCS[i].owner;return ''}
function timeline(n){var box=$('#nTL'),rows=[{s:n.source,l:n.link,t:n.pubDate,h:n.title,o:n.owner||ownerOf(n.source)}];
(n.other_sources||[]).forEach(function(o){if(o&&o.link)rows.push({s:o.source,l:o.link,t:o.pubDate,h:o.title||'',o:o.owner||ownerOf(o.source)})});
if(rows.length<2){box.className='tl';box.innerHTML='';return}
rows.sort(function(a,b){return new Date(a.t||0)-new Date(b.t||0)});
var t0=new Date(rows[0].t||0).getTime();
var h='<div class="tlh">🔎 Bu haberi '+rows.length+' kaynak verdi</div><div class="tls">'+(n.event_title?esc(n.event_title)+' — ':'')+'Her kaynağın kendi başlığı; ilk kim verdi, diğerleri ne kadar sonra?</div>';
rows.forEach(function(r,i){var d=new Date(r.t||0),ok=!isNaN(d.getTime()),tag;
if(i===0)tag='<span class="tlg f">İLK</span>';
else if(ok&&isFinite(t0)){var g=Math.max(0,Math.round((d.getTime()-t0)/6e4));tag='<span class="tlg">+'+(g<60?g+' dk':Math.round(g/60)+' sa')+'</span>'}
else tag='<span class="tlg">—</span>';
h+='<div class="tlr"><span class="tlt">'+(ok?hhmm(d):'--:--')+'</span><a class="tln" href="'+esc(safeUrl(r.l))+'" target="_blank" rel="noopener">'+esc(r.s||'Kaynak')+'</a>'+(r.o?'<span class="own o-'+esc(r.o)+'">'+esc(r.o)+'</span>':'')+tag+'</div>'+(r.h?'<div class="tlq">“'+esc(r.h)+'”</div>':'')});
box.className='tl show';box.innerHTML=h}
export function showAI(anchor,ai){var p=$('#pop');
var srcs=(ai.source_urls||[]).map(function(u){return '<a href="'+esc(safeUrl(u))+'" target="_blank" rel="noopener" style="color:var(--pri)">kaynak</a>'}).join(', ');
p.innerHTML='<h4>🤖 AI şeffaflığı</h4>'+[['Model',ai.model||'—'],['Sıcaklık',ai.temperature!=null?ai.temperature:'—'],['Prompt',ai.prompt_version||'—'],
['Üretim',ai.generated_at?new Date(ai.generated_at).toLocaleString('tr-TR'):'—'],['Yöntem',ai.method||'—']]
.map(function(r){return '<div class="pr"><span>'+r[0]+'</span><b>'+esc(r[1])+'</b></div>'}).join('')+(srcs?'<div class="pr"><span>Kaynak</span><b>'+srcs+'</b></div>':'');
p.classList.add('on');var r=anchor.getBoundingClientRect(),pr=p.getBoundingClientRect();
p.style.left=Math.max(8,Math.min(r.left,innerWidth-pr.width-10))+'px';
p.style.top=(r.bottom+8+pr.height>innerHeight-8?Math.max(8,r.top-pr.height-8):r.bottom+8)+'px'}
export function hidePop(){$('#pop').classList.remove('on')}
export function stopSpeak(){try{if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}G.speaking=null;
$('#nSpeak').textContent='🔊 Dinle';var b=$('#briefSpeak');b.textContent='🔊';b.classList.remove('on')}
export function speak(text,btn,kind){if(!window.speechSynthesis){toast('Tarayıcı sesli okumayı desteklemiyor','warn');return}
if(G.speaking===kind){stopSpeak();return}
stopSpeak();var u=new SpeechSynthesisUtterance(text);u.lang='tr-TR'; u.rate=Number(($('#nRate')||{}).value||1); var vv=$('#nVoice');if(vv&&vv.value){var vc=speechSynthesis.getVoices().filter(function(x){return x.voiceURI===vv.value})[0];if(vc)u.voice=vc}
u.onend=u.onerror=function(){if(G.speaking===kind)stopSpeak()};
G.speaking=kind;if(kind==='news')btn.textContent='⏹ Durdur';else{btn.textContent='⏹';btn.classList.add('on')}
speechSynthesis.speak(u)}
export function fillVoices(){var vv=$('#nVoice');if(!vv||!window.speechSynthesis)return;
var vs=speechSynthesis.getVoices()||[],tr=vs.filter(function(x){return (x.lang||'').indexOf('tr')===0});
var list=tr.length?tr:vs.slice(0,8);
vv.innerHTML='<option value="">Varsayılan ses</option>'+list.map(function(x){return '<option value="'+esc(x.voiceURI)+'">'+esc(String(x.name).slice(0,22))+'</option>'}).join('');
vv.style.display=list.length?'':'none'}
if(window.speechSynthesis&&speechSynthesis.onvoiceschanged!==undefined)speechSynthesis.onvoiceschanged=fillVoices;
/* ================= PALET ================= */
export function openPal(){$('#palette').classList.add('on');document.body.classList.add('lock');$('#paIn').value=S.q;palFill(S.q);$('#paIn').focus()}
export function closePal(){$('#palette').classList.remove('on');document.body.classList.remove('lock')}
function hl(text,q){var raw=String(text||'');if(!q)return esc(raw);
var i=raw.toLocaleLowerCase('tr').indexOf(q);if(i<0)return esc(raw);
return esc(raw.slice(0,i))+'<mark>'+esc(raw.slice(i,i+q.length))+'</mark>'+esc(raw.slice(i+q.length))}
export function palFill(q){var s=String(q||'').toLocaleLowerCase('tr');
G.palRows=G.NEWS.filter(function(n){return !s||[n.title,n.source,n.summary].some(function(x){return x&&String(x).toLocaleLowerCase('tr').indexOf(s)>=0})}).slice(0,40);G.palIdx=0;
$('#paList').innerHTML=G.palRows.length?G.palRows.map(function(n,i){var c=CATS[n.catId]||{c:'#64748B'};
return '<div class="pai'+(i===0?' sel':'')+'" data-i="'+i+'"><i style="background:'+c.c+'"></i></i><span>'+hl(n.title,s)+'</span><em>★'+(n.score||5)+'</em></div>'}).join(''):'<div class="pai"><span>Eşleşme yok</span></div>'}
export function palMove(d){if(!G.palRows.length)return;G.palIdx=(G.palIdx+d+G.palRows.length)%G.palRows.length;
$$('#paList .pai').forEach(function(e,i){e.classList.toggle('sel',i===G.palIdx)});
var el=$$('#paList .pai')[G.palIdx];if(el)el.scrollIntoView({block:'nearest'})}
// Alt katmanların çağırdığı fonksiyonlar (H kancası)
Object.assign(H,{fvQueueSync,renderFavUniv});
