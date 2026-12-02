/* RADAR — js/market.js (tools/split_app.mjs ile app.js'ten taşındı) */
import {G,H} from './state.js?v=88';
import {$,$$,LS,MKT_URL,TZ,arw,clamp,cls,esc,fmtC,jget,nf,normK,pct,price,redrawSparks,spark,toast,vol} from './util.js?v=88';
import {BIST_SET,GOLD,MT,S,US_SET,VL,VLK} from './state.js?v=88';
import {loadArch,openM} from './feed.js?v=88';
function rebuildHist(){G.HIST={};if(!G.ARCH)return;
G.ARCH.forEach(function(a){var d=a.data,push=function(k,v){if(v==null||!isFinite(v))return;(G.HIST[k]=G.HIST[k]||[]).push({t:a.date,v:Number(v)})};
if(d.market){push('USD/TRY',d.market.usdtry);push('EUR/TRY',d.market.eurtry);push('Gram Altın',d.market.gold_gram_try)}
(d.crypto||[]).forEach(function(c){push(c.label,c.price)});(d.stocks||[]).forEach(function(s){push(s.label,s.price)})})}
function hist(k){return (G.HIST[k]||[]).map(function(p){return p.v})}
export function vlHas(){return VLK.some(function(k){return +VL[k[0]]>0})}
function vlPrices(){var hb={};wkAll().forEach(function(q){if(q.grp==='metal'&&q.alis>0)hb[normK(q.k)]=q});
var gr=hb[normK('Gram Altın')],ce=hb[normK('Çeyrek Altın')],u=findFx('USDTRY'),e=findFx('EURTRY');
var ye=hb[normK('Yarım Altın')],cu=hb[normK('Cumhuriyet Altını')],sv=findMetal(['ONSGUMUS','XAGUSD','XAG','SILVER']),bt=MT.live.BTCTRY||MT.bin.filter(function(x){return x.sym==='BTCTRY'})[0];
return{g:gr?{v:gr.alis,p:gr.p}:null,c:ce?{v:ce.alis,p:ce.p}:null,y:ye?{v:ye.alis,p:ye.p}:(gr?{v:gr.alis*3.206,p:gr.p}:null),r:cu?{v:cu.alis,p:cu.p}:(gr?{v:gr.alis*6.611,p:gr.p}:null),
s:(sv&&u)?{v:sv.v*u.v/31.1035,p:sv.p}:null,b:bt?{v:bt.v,p:bt.p}:null,
u:u?{v:u.v,p:u.p}:(G.MK&&G.MK.usdtry?{v:G.MK.usdtry,p:null}:null),e:e?{v:e.v,p:e.p}:(G.MK&&G.MK.eurtry?{v:G.MK.eurtry,p:null}:null)}}
function vlHTML(id){var P=vlPrices(),tot=0,chg=0,miss=[],parts=[],edit=VL._edit===id;
if(edit)return '<div class="vlf">'+VLK.map(function(k){return '<label><span>'+k[2]+'</span><input class="inp" type="number" inputmode="decimal" min="0" step="any" data-vl="'+k[0]+'" value="'+(+VL[k[0]]||'')+'" placeholder="0"></label>'}).join('')+
'<div class="vlb"><button class="btn pri" data-vlsave="'+id+'">Kaydet</button><button class="btn gh" data-vledit="">Vazgeç</button></div><p class="hint" style="margin:0">Yalnız bu cihazda saklanır, hiçbir yere gönderilmez.</p></div>';
VLK.forEach(function(k){var q=+VL[k[0]]||0;if(!q)return;parts.push(nf(q,k[3]&&q%1?k[3]:0)+' '+k[1]);var pr=P[k[0]];if(!pr){miss.push(k[2]);return}
var val=q*pr.v;tot+=val;if(pr.p!=null&&isFinite(pr.p))chg+=val-val/(1+pr.p/100)});
if(!parts.length)return '<p class="hint" style="margin:0 0 8px">Altının ve dövizin bugün kaç TL ettiğini gör.</p><button class="btn gh" data-vledit="'+id+'">＋ Varlık ekle</button>';
var c=Math.round(chg);
return '<div class="vlt"><span>Bozdurursan</span><b>'+nf(tot,0)+' ₺</b>'+(c?'<i class="'+cls(c)+'">bugün '+(c>0?'+':'−')+nf(Math.abs(c),0)+' ₺</i>':'')+'</div>'+
'<div class="vls">'+esc(parts.join(' · '))+'</div>'+(miss.length?'<p class="hint" style="margin:4px 0 0">⚠️ Fiyat yok, toplama katılmadı: '+esc(miss.join(', '))+'</p>':'')}
export function renderVL(){[['vlMain','m'],['vlRail','r']].forEach(function(x){var b=$('#'+x[0]);if(b)b.innerHTML=vlHTML(x[1])})}
document.addEventListener('click',function(ev){var t=ev.target.closest('[data-vledit],[data-vlsave]');if(!t)return;
if(t.dataset.vlsave!=null){var box=t.closest('.vlf');box.querySelectorAll('[data-vl]').forEach(function(i){var n=parseFloat(String(i.value).replace(',','.'));VL[i.dataset.vl]=isFinite(n)&&n>0?n:0});
VL._edit='';LS.s('radar_varlik',{g:VL.g,c:VL.c,u:VL.u,e:VL.e});if(vlHas()&&!Object.keys(MT.wk).length)wkLoad().then(renderVL,renderVL);renderVL();toast('Varlıklar kaydedildi','ok');return}
VL._edit=t.dataset.vledit;renderVL();var f=document.querySelector('.vlf input');if(f)f.focus()});
/* ================= SAĞ RAY ================= */
export function renderRail(){var rows=[];
var u=findFx('USDTRY');rows.push(['USD/TRY',u?u.v:(G.MK&&G.MK.usdtry),u?u.p:null,null]);
var gbr=gramBase();rows.push(['Gram Altın',gbr.v,gbr.p,gbr.ha?gbr.ha.alis:null]);
var b=MT.live.BTCTRY||MT.bin.filter(function(x){return x.sym==='BTCTRY'})[0];rows.push(['Bitcoin',b?b.v:(G.CR[0]&&G.CR[0].price),b?b.p:(G.CR[0]&&G.CR[0].change_pct),null]);
var e=MT.live.ETHTRY||MT.bin.filter(function(x){return x.sym==='ETHTRY'})[0];rows.push(['Ethereum',e?e.v:(G.CR[1]&&G.CR[1].price),e?e.p:(G.CR[1]&&G.CR[1].change_pct),null]);
renderVL();$('#railMk').innerHTML=rows.map(function(r){return '<div class="kv"><span>'+r[0]+'</span><b>'+(r[3]!=null?fmtC(r[3])+' / ':'')+(r[1]!=null?fmtC(r[1]):'—')+(r[2]!=null?' <i class="'+cls(r[2])+'" style="font-style:normal;font-size:11px">'+pct(r[2])+'</i>':'')+'</b></div>'}).join('')}
function favList(){var out=[];
MT.bin.forEach(function(x){if(MT.cfav.has(x.sym))out.push({kind:'coin',r:x})});
stPool().forEach(function(q){if(MT.stfav.has(q.k))out.push({kind:'stk',r:q})});
return out}
export function renderFav(){var body=$('#favBody');if(!body)return;var L=favList();
if(!L.length){body.innerHTML='<p class="hint">Henüz favori yok. Kripto veya hisse tablosunda ★ simgesine dokun.</p>';return}
body.innerHTML=L.slice(0,10).map(function(x){var r=x.r,live=x.kind==='coin'&&MT.live[r.sym];
var v=live?live.v:r.v,p=live?live.p:r.p;
var cs=x.kind==='coin'?(r.quote==='TRY'?' ₺':' $'):(r.grp==='bist'?' ₺':' $');
return '<div class="kv" data-favrow="'+x.kind+'|'+esc(x.kind==='coin'?r.sym:r.k)+'" role="button" tabindex="0"><span>'+esc(x.kind==='coin'?r.base:r.disp)+'</span><b>'+price(v)+cs+' <i class="'+cls(p)+'" style="font-style:normal">'+pct(p)+'</i></b></div>'}).join('')}
export function sentiment(){var box=$('#sentBody');box.innerHTML='<div class="skb"></div>';
loadArch(10).then(function(arch){
var seen=new Map(),add=function(it){(it||[]).forEach(function(x){if(x&&x.link&&x.pubDate&&!seen.has(x.link))seen.set(x.link,x)})};
add(G.NEWS);arch.forEach(function(a){add(a.data.items)});
var days=[],i,d;for(i=6;i>=0;i--){d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-i);
days.push({k:d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2),l:d.toLocaleDateString('tr-TR',{day:'2-digit',month:'2-digit'}),p:0,n:0,g:0,t:0})}
var idx={};days.forEach(function(x){idx[x.k]=x});
seen.forEach(function(x){var t=new Date(x.pubDate);if(isNaN(t.getTime()))return;
var k=t.getFullYear()+'-'+('0'+(t.getMonth()+1)).slice(-2)+'-'+('0'+t.getDate()).slice(-2),dd=idx[k];if(!dd)return;
dd.t++;if(x.tone==='pozitif')dd.p++;else if(x.tone==='negatif')dd.g++;else dd.n++});
var has=days.filter(function(x){return x.t});
if(!has.length){box.innerHTML='<p class="hint">Arşivde yeterli veri yok. Bot birkaç gün çalışınca dolar.</p>';return}
var tp=0,tg=0,tt=0;has.forEach(function(x){tp+=x.p;tg+=x.g;tt+=x.t});
var h='<div style="font:800 12.5px var(--sans);margin-bottom:10px">'+(tg>tp?'Ton olumsuza yakın':tp>tg?'Ton olumluya yakın':'Ton dengeli')+' · '+tt+' haber</div>';
days.forEach(function(x){h+='<div class="sr"><span class="srd">'+x.l+'</span><div class="srb">'+
(x.t?'<i style="width:'+(x.p/x.t*100)+'%;background:var(--up)"></i><i style="width:'+(x.n/x.t*100)+'%;background:var(--ink3)"></i><i style="width:'+(x.g/x.t*100)+'%;background:var(--dn)"></i>':'')+
'</div><span class="srn">'+x.t+'</span></div>'});
h+='<div class="slg"><span>🟩 olumlu</span><span>⬜ nötr</span><span>🟥 olumsuz</span></div><p class="hint">Arşiv anlıktır; aynı haber tek sayılır. Ton etiketi AI tahminidir.</p>';
box.innerHTML=h;$('#sentGo').textContent='↻ Yeniden hesapla'})}
/* ================= PİYASA MOTORU ================= */
export function wkAll(){return Object.keys(MT.wk).map(function(k){return MT.wk[k]})}
export function findFx(n){var r=null;wkAll().forEach(function(q){if(q.grp==='fx'&&normK(q.k)===n)r=q});return r}
function findMetal(cands){var r=null;wkAll().forEach(function(q){if(q.grp==='metal'&&cands.indexOf(normK(q.k))>=0)r=q});return r}
export function gramBase(){var g=findMetal(['GRAMALTIN','GRAMALTINTL','XAUTRY']),o=findMetal(['ONSALTIN','XAUUSD','XAU','GOLD','ALTINONS']),u=findFx('USDTRY');
var ha=(g&&g.alis!=null)?g:((G.MK&&G.MK.gram_altin&&G.MK.gram_altin.satis)?{alis:G.MK.gram_altin.alis,satis:G.MK.gram_altin.satis,p:G.MK.gram_altin.change_pct}:null);
var usd=u?u.v:(G.MK&&G.MK.usdtry);
var v=g?g.v:(ha?ha.satis:(o&&usd?o.v/31.1035*usd:(G.MK&&G.MK.gold_gram_try)));
var p=g?g.p:(ha?ha.p:(o&&u?(o.p||0)+(u.p||0):null));
return{v:v,p:p,ons:o,usd:u,usdV:usd,direct:!!g,ha:ha}}
function dispSym(k){var s=String(k||''),i=s.indexOf(':');if(i>=0)s=s.slice(i+1);return s.replace(/\.IS$/i,'')}
function stClassify(q){var g=q.grp;if(g==='bist'||g==='us')return g;
var k=String(q.k||''),i=k.indexOf(':'),pfx=i>=0?k.slice(0,i).toUpperCase():'',b=dispSym(k).toUpperCase();
if(pfx==='BIST')return'bist';if(pfx)return'us';if(/\.IS$/i.test(k))return'bist';
if(US_SET.has(b))return'us';if(BIST_SET.has(b))return'bist';
if(/[ÇĞİÖŞÜçğıöşü]/.test(String(q.n||'')))return'bist';
return /^[A-Z]{5}$/.test(b)?'bist':'us'}
export function stPool(){var w=wkAll().filter(function(q){return (q.grp==='st'||q.grp==='bist'||q.grp==='us')&&isFinite(q.v)&&q.v>0});
if(w.length)return w.map(function(q){return{k:q.k,disp:dispSym(q.k),n:q.n||dispSym(q.k),v:q.v,p:q.p,vol:q.vol||0,mcap:q.mcap||0,logo:/^[a-z0-9-]+$/i.test(q.logo||'')?q.logo:'',grp:stClassify(q),src:q.src||'tv',s:Array.isArray(q.s)?q.s:[]}});
var bn=['BIST 100','THY','Aselsan','Garanti BBVA','BİM'];
return G.ST.map(function(s){return{k:s.label,disp:s.label,n:s.label,v:s.price,p:s.change_pct,vol:0,mcap:0,grp:bn.indexOf(s.label)>=0?'bist':'us',src:'bot',s:hist(s.label)}})}
function idxRows(){return wkAll().filter(function(q){return q.grp==='idx'&&isFinite(q.v)&&q.v>0})}
export function wkLoad(){return jget(MKT_URL+'?g=fx,metal,st,idx',10000).then(function(d){
MT.wk={};(d.quotes||[]).forEach(function(q){if(q&&q.k&&isFinite(q.v)&&q.v>0)MT.wk[(q.grp||'?')+':'+q.k]=q});
MT.wkOK=true;MT.wkFail=0;MT.wkAsOf=typeof d.as_of==='number'?d.as_of:(Date.parse(d.as_of)||Date.now());MT.ha=d.ha||null;
}).catch(function(){MT.wkFail++;if(MT.wkFail>=3)MT.wkOK=false})}
export function binLoad(){return jget('https://api.binance.com/api/v3/ticker/24hr',15000).then(function(d){
var ok=['TRY','USDT','FDUSD','USDC'];
MT.bin=(Array.isArray(d)?d:[]).filter(function(x){return ok.indexOf((x.symbol||'').slice(-4))>=0||ok.indexOf((x.symbol||'').slice(-3))>=0})
.filter(function(x){return +x.lastPrice>0&&+x.quoteVolume>0})
.map(function(x){var q='TRY';['USDT','FDUSD','USDC'].forEach(function(s){if(x.symbol.slice(-s.length)===s)q=s});
if(x.symbol.slice(-3)==='TRY')q='TRY';
return{sym:x.symbol,base:x.symbol.slice(0,x.symbol.length-q.length),quote:q,v:+x.lastPrice,p:+x.priceChangePercent,
vol:+x.quoteVolume,hi:+x.highPrice,lo:+x.lowPrice,tr:+x.count}});
MT.binTS=Date.now();MT.binOK=true;MT.binFail=0;
}).catch(function(){MT.binFail++;if(MT.binFail>=3)MT.binOK=false})}
function pctS(v){return v==null||!isFinite(v)?'—':pct(v)}
export function cgMktLoad(){return jget('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=volume_desc&per_page=250&page=1&price_change_percentage=1h%2C24h%2C7d%2C30d',12000).then(function(d){
MT.cgm={};(Array.isArray(d)?d:[]).forEach(function(c){if(c&&c.symbol)MT.cgm[String(c.symbol).toUpperCase()]={img:c.image||'',h1:c.price_change_percentage_1h_in_currency,d7:c.price_change_percentage_7d_in_currency,d30:c.price_change_percentage_30d_in_currency}});
MT.cgmTS=Date.now();}).catch(function(){})}
export function cgLoad(){return jget('https://api.coingecko.com/api/v3/global',10000).then(function(d){MT.cg=d.data||null}).catch(function(){})}
export function fngLoad(){return jget('https://api.alternative.me/fng/?limit=1',8000).then(function(d){MT.fng=(d.data||[])[0]||null}).catch(function(){})}
function setBinChip(live){var c=$('#mkBin');if(!c)return;if(typeof mkHeader==='function')mkHeader();
c.className='srcc'+(live?' live':'');
c.innerHTML='<span class="pd"></span>kripto: '+(live?'CANLI · tik':MT.binOK?'60 sn':'bot')}
export function wsSet(extra){MT.wsExtra=extra||null;
try{if(MT.ws){MT.ws.onclose=null;MT.ws.close()}}catch(e){}
var streams=['btctry@miniTicker','ethtry@miniTicker'];if(extra&&streams.indexOf(extra)<0)streams.push(extra);
var ws;try{ws=new WebSocket('wss://stream.binance.com:9443/stream?streams='+streams.join('/'))}catch(e){setBinChip(false);return}
MT.ws=ws;
ws.onopen=function(){setBinChip(true)};
ws.onmessage=function(e){try{var d=JSON.parse(e.data),t=d.data;if(t)onTick(t)}catch(err){}};
ws.onclose=function(){setBinChip(false);if(S.view==='market'&&!document.hidden)setTimeout(function(){if(S.view==='market')wsSet(MT.wsExtra)},3000)};
ws.onerror=function(){setBinChip(false)}}
function onTick(t){var sym=t.s,v=+t.c,o=+t.o;if(!isFinite(v))return;
var p=o?((v-o)/o*100):null,prev=MT.live[sym]?MT.live[sym].v:null;
MT.live[sym]={v:v,p:p,t:Date.now()};
(MT.ticks[sym]=MT.ticks[sym]||[]).push(v);if(MT.ticks[sym].length>140)MT.ticks[sym].shift();
var row=document.querySelector('tr[data-sym="'+sym+'"]');
if(row){var pc=row.querySelector('.cv'),pp=row.querySelector('.cp');
if(pc){pc.textContent=fmtC(v)+(sym.slice(-3)==='TRY'?' ₺':' $');if(prev!=null&&v!==prev){row.classList.remove('fu','fd');void row.offsetWidth;row.classList.add(v>prev?'fu':'fd')}}
if(pp&&p!=null){pp.className='cp '+cls(p);pp.textContent=arw(p)+' '+pct(p)}}
var lr=document.querySelector('.lr[data-sym="'+sym+'"]');if(lr){var lv=lr.querySelector('.lv'),lp=lr.querySelector('.pill');if(lv)lv.textContent=fmtC(v)+(sym.slice(-3)==='TRY'?' ₺':' $');if(lp&&p!=null){lp.className='pill '+cls(p);lp.textContent=arw(p)+' '+pct(p)}}
var hero=document.querySelector('[data-hero="'+sym+'"] .hv');
if(hero){hero.textContent=fmtC(v)+' ₺';if(prev!=null&&v!==prev){hero.parentNode.classList.remove('fu','fd');void hero.parentNode.offsetWidth;hero.parentNode.classList.add(v>prev?'fu':'fd')}}
var hp=document.querySelector('[data-hero="'+sym+'"] .pill');
if(hp&&p!=null){hp.className='pill '+cls(p);hp.textContent=arw(p)+' '+pct(p)}
if(MT.detail===sym){$('#cPrice').textContent=fmtC(v)+(sym.slice(-3)==='TRY'?' ₺':' $');
var cc=$('#cChg');if(cc&&p!=null)cc.innerHTML='<span class="pill '+cls(p)+'">'+arw(p)+' '+pct(p)+'</span> <span style="color:var(--ink3)">24 saat</span>';
spark($('#cSpark'),MT.ticks[sym])}
if(S.alert&&p!=null&&Math.abs(p)>=S.th){var key=sym+Math.sign(p);if(!MT.alr[key]){MT.alr[key]=1;notify({n:sym,p:p,v:v})}}}
function notify(r){toast('🔔 '+esc(r.n)+' '+pct(r.p)+' · '+fmtC(r.v),'warn');
try{if('Notification'in window&&Notification.permission==='granted')new Notification('RADAR · '+r.n,{body:pct(r.p),icon:'icon-192.png'})}catch(e){}}
function hlBar(v,lo,hi){if(!isFinite(lo)||!isFinite(hi)||hi<=lo)return'';
var p=clamp((v-lo)/(hi-lo)*100,0,100);
return '<span class="hlb" title="Gün içi aralık"><i style="left:calc('+p.toFixed(1)+'% - 1px)"></i></span>'}
function binRows(){var q=MT.cf==='all'?MT.bin:MT.bin.filter(function(x){return x.quote===MT.cf});
if(MT.cq){var s=MT.cq.toLocaleUpperCase('tr');q=q.filter(function(x){return x.base.indexOf(s)>=0||x.sym.indexOf(s)>=0})}
q=q.slice();q.sort(function(a,b){
var fa=MT.cfav.has(a.sym)?0:1,fb=MT.cfav.has(b.sym)?0:1;if(fa!==fb)return fa-fb;
if(MT.cs==='chg')return b.p-a.p;if(MT.cs==='price')return b.v-a.v;return b.vol-a.vol});
return q}
function gauge(v){var a=clamp(Number(v||0),0,100),ang=a/100*180-90;
var col=a<25?'var(--dn)':a<45?'var(--warn)':a<55?'var(--ink3)':a<75?'#84CC16':'var(--up)';
return '<div class="gauge"><svg width="120" height="70" viewBox="0 0 120 70">'+
'<path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="var(--ln2)" stroke-width="9" stroke-linecap="round"/>'+
'<path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="'+col+'" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+(a/100*157).toFixed(0)+' 200"/>'+
'<line x1="60" y1="62" x2="60" y2="24" stroke="'+col+'" stroke-width="3" stroke-linecap="round" transform="rotate('+ang.toFixed(1)+' 60 62)"/>'+
'<circle cx="60" cy="62" r="5" fill="'+col+'"/></svg>'+
'<div><b style="color:'+col+'">'+Math.round(a)+'/100</b><br><span>'+esc((MT.fng&&MT.fng.value_classification)||'—')+'</span></div></div>'}
function hero(n,v,p,tag,series){return '<div class="hero" data-hero="'+(n.indexOf('Bitcoin')>=0?'BTCTRY':'')+'"><div class="hhh">'+esc(n)+
'<span class="tg'+(tag&&tag.indexOf('CANLI')===0?' live':'')+'">'+esc(tag||'BOT')+'</span></div>'+
'<div class="hv '+cls(p)+'">'+(v!=null?fmtC(v):'—')+'</div>'+
'<div class="hd">'+(p!=null?'<span class="pill '+cls(p)+'">'+arw(p)+' '+pct(p)+'</span>':'<span class="pill fl">—</span>')+'</div>'+
'<canvas class="spark" data-spark=\''+JSON.stringify(series||[])+'\'></canvas></div>'}
function mGen(){var h=[],gb=gramBase(),usd=gb.usdV,usdP=gb.usd?gb.usd.p:null;
var btc=MT.live.BTCTRY?{v:MT.live.BTCTRY.v,p:MT.live.BTCTRY.p,live:1}:(MT.bin.filter(function(x){return x.sym==='BTCTRY'})[0]||(G.CR[0]&&G.CR[0].label==='Bitcoin'?{v:G.CR[0].price,p:G.CR[0].change_pct}:null));
h.push(hero('USD/TRY',usd,usdP,MT.wkOK?'CANLI':'BOT',hist('USD/TRY')));
h.push(hero('Gram Altın',gb.v,gb.p,MT.wkOK?'CANLI':'BOT',hist('Gram Altın')));
h.push(hero('Bitcoin',btc&&btc.v,btc&&btc.p,btc&&btc.live?'CANLI · tik':MT.binOK?'60 sn':'BOT',MT.ticks.BTCTRY&&MT.ticks.BTCTRY.length>2?MT.ticks.BTCTRY:hist('Bitcoin')));
var strip='';
if(MT.cg){var mc=MT.cg.total_market_cap&&MT.cg.total_market_cap.usd,dom=MT.cg.market_cap_percentage&&MT.cg.market_cap_percentage.btc,ch=MT.cg.market_cap_change_percentage_24h_usd;
strip+='<div class="scard"><b>Küresel piyasa</b><span>$'+vol(mc)+'</span><i>24s '+pct(ch)+'</i></div>';
strip+='<div class="scard"><b>BTC hakimiyeti</b><span>%'+nf(dom,1)+'</span><i>ETH %'+nf(MT.cg.market_cap_percentage&&MT.cg.market_cap_percentage.eth,1)+'</i></div>'}
if(MT.fng)strip+='<div class="scard"><b>Korku &amp; Açgözlülük</b><span>'+esc(MT.fng.value)+'</span><i>'+esc(MT.fng.value_classification||'')+'</i></div>';
var ix=idxRows().slice(0,4);
if(!ix.length){var b100=G.ST.filter(function(s){return s.label==='BIST 100'})[0];if(b100)ix=[{n:'BIST 100',v:b100.price,p:b100.change_pct}]}
var idx=ix.map(function(q){return '<div class="scard"><b>'+esc(q.n||q.k)+'</b><span>'+price(q.v)+'</span><i class="'+cls(q.p)+'">'+pct(q.p)+'</i></div>'}).join('');
return '<div class="heroes">'+h.join('')+'</div>'+(strip?'<div class="strip">'+strip+'</div>':'')+
(MT.fng?'<div class="mkb" style="padding:14px 16px;margin-bottom:12px;border-top:1px solid var(--ln);border-radius:var(--r3)">'+gauge(MT.fng.value)+'</div>':'')+
(idx?'<div class="strip">'+idx+'</div>':'')}
/* ===== Nabız sekmeleri (Genel kaldırıldı; içeriği ilgili sekmelere dağıtıldı) ===== */
// Başlık: sekmenin veri kaynağı noktası (canlı: döviz/altın sarı, hisse kırmızı, kripto yeşil; eski: gri) + piyasa durumu çipi
function mkFresh(ms){return MT.wkOK&&MT.wkAsOf&&Date.now()-MT.wkAsOf<(ms||180000)}
function mkHeader(){var d=$('#mkDot'),c=$('#mkChip');if(!d||!c)return;var ses=sessions(),t=MT.tab,col='',tip='',chip='',open=false;
var binLive=!!(MT.ws&&MT.ws.readyState===1)||(MT.binOK&&Date.now()-(MT.binTS||0)<180000);
if(t==='fx'){col=mkFresh()&&MT.ha&&MT.ha.src==='truncgil'?'#f5c518':'';tip='Döviz/altın verisi';chip='Döviz · '+(ses.fx.open?'açık':'kapalı');open=ses.fx.open}
else if(t==='stocks'){col=mkFresh()?'#ef4444':'';tip='Hisse verisi';open=ses.bist.open||ses.us.open;chip=ses.bist.open===ses.us.open?('BIST · ABD '+(open?'açık':'kapalı')):('BIST '+(ses.bist.open?'açık':'kapalı')+' · ABD '+(ses.us.open?'açık':'kapalı'))}
else if(t==='crypto'){col=binLive?'#22c55e':'';tip='Binance verisi';chip='Kripto · 7/24 açık';open=true}
else{col=binLive?'#22c55e':'';tip='Binance + hisse verisi'}
d.style.setProperty('--dc',col||'var(--ink3)');d.title=tip+(col?' canlı':' eski / bekleniyor');c.textContent=chip;c.hidden=!chip;c.classList.toggle('open',open)}
function closedNote(t){var ses=sessions();
if(t==='fx'&&!ses.fx.open)return '<div class="mknote">🌙 Döviz piyasası kapalı · son kapanış fiyatları gösteriliyor</div>';
if(t==='stocks'&&!ses.bist.open&&!ses.us.open)return '<div class="mknote">🌙 Borsalar kapalı · son kapanış fiyatları (BIST 18:00, ABD 16:00 New York)</div>';
if(t==='stocks'&&!ses.bist.open)return '<div class="mknote">🌙 BIST kapalı · BIST hisselerinde kapanış fiyatı gösteriliyor</div>';
if(t==='stocks'&&!ses.us.open)return '<div class="mknote">🌙 ABD borsaları kapalı · ABD hisselerinde kapanış fiyatı gösteriliyor</div>';return ''}
function hoursChip(keys){var ses=sessions(),N={bist:'BIST',us:'ABD',fx:'Döviz',crypto:'Kripto'};
return '<div class="mkhrs">'+keys.map(function(k){var x=ses[k];return '<span class="hrc'+(x.open?' open':'')+'">● '+N[k]+' · '+(x.open?'AÇIK':'KAPALI')+' <i>'+esc(x.label)+'</i></span>'}).join('')+'</div>'}
function chgPill(p){return p!=null&&isFinite(p)?'<span class="pill '+cls(p)+'">'+arw(p)+' '+pct(p)+'</span>':'<span class="pill fl">—</span>'}
function lrow(attr,icon,name,sub,val,p,extra){return '<div class="lr"'+attr+'>'+icon+'<span class="ln"><b>'+esc(name)+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span><span class="lv">'+val+'</span>'+chgPill(p)+(extra||'')+'</div>'}
function stIc(r){return /^[a-z0-9._-]+$/i.test(r.logo||'')?'<img class="lic" src="https://s3-symbol-logo.tradingview.com/'+r.logo+'.svg" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">':coinIc(r.disp)}
function coinIc(b){var cg=MT.cgm&&MT.cgm[String(b).toUpperCase()];if(cg&&cg.img&&/^https:\/\//.test(cg.img))return '<img class="lic" src="'+esc(cg.img)+'" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">';var h=0;for(var i=0;i<b.length;i++)h=(h*31+b.charCodeAt(i))%360;return '<span class="lic" style="background:hsl('+h+',70%,62%)">'+esc(b.charAt(0))+'</span>'}
function fngCard(){if(!MT.fng)return '';var a=+MT.fng.value,col=a<25?'var(--dn)':a<45?'var(--warn)':a<55?'var(--ink3)':a<75?'#84CC16':'var(--up)';
var tr={'Extreme Fear':'Aşırı korku','Fear':'Korku','Neutral':'Nötr','Greed':'Açgözlülük','Extreme Greed':'Aşırı açgözlülük'}[MT.fng.value_classification]||MT.fng.value_classification||'';
return '<div class="hero fngc"><div class="hhh">😨 Korku &amp; Açgözlülük</div><div class="hv" style="color:'+col+'">'+esc(MT.fng.value)+'</div><div class="hd"><span style="color:var(--ink3);font:700 12px var(--sans)">'+esc(tr)+'</span></div><div class="fbar"><i style="left:'+Math.max(0,Math.min(100,a))+'%"></i></div></div>'}
function cap2(v,grp){if(!isFinite(v)||v<=0)return'—';var s=grp==='bist'?' ₺':' $',n=Number(v);
if(n>=1e12)return nf(n/1e12,2)+' Tn'+s;if(n>=1e9)return nf(n/1e9,1)+' Mr'+s;if(n>=1e6)return nf(n/1e6,1)+' Mn'+s;return nf(n,0)+s}

// Döviz & Altın (A): Dolar + Gram Altın büyük kartlar, diğer dövizler listesi, altın alış/satış/gün tablosu
function mFx(){var gb=gramBase(),FL={'EUR/TRY':['🇪🇺','Euro'],'GBP/TRY':['🇬🇧','Sterlin'],'CHF/TRY':['🇨🇭','İsviçre Frangı'],'JPY/TRY':['🇯🇵','Japon Yeni']};
var usd=findFx('USDTRY'),uv=usd?usd.v:(G.MK&&G.MK.usdtry),up=usd?usd.p:null;
var heroes='<div class="heroes h2"><div'+histAttr('USD/TRY')+'>'+hero('🇺🇸 Dolar',uv,up,MT.wkOK?'CANLI':'BOT',hist('USD/TRY'))+'</div><div'+histAttr('Gram Altın')+'>'+hero('🥇 Gram Altın',gb.v,gb.p,MT.wkOK?'CANLI':'BOT',hist('Gram Altın'))+'</div></div>';
var fx=[['EURTRY','EUR/TRY'],['GBPTRY','GBP/TRY'],['CHFTRY','CHF/TRY'],['JPYTRY','JPY/TRY']].map(function(p){var q=findFx(p[0]),v=q?q.v:(p[0]==='EURTRY'&&G.MK?G.MK.eurtry:null);if(v==null)return '';
return lrow(histAttr(p[1]),'<span class="lic fl">'+FL[p[1]][0]+'</span>',FL[p[1]][1],p[1],price(v),q?q.p:null)}).join('');
var g=gb.v,haByName={};wkAll().forEach(function(q){if(q.grp==='metal'&&q.alis!=null)haByName[normK(q.k)]=q});
var gold=GOLD.map(function(x){var hq=haByName[normK(x[0])],v,al=null,p;
if(hq){v=hq.satis;al=hq.alis;p=hq.p}else if(x[3]==='calc'&&g!=null){v=g*x[1];p=gb.p}else if(x[3]==='ons'){v=gb.ons?gb.ons.v:null;p=gb.ons?gb.ons.p:null}else return '';
if(v==null)return '';var usdq=x[3]==='ons'||x[3]==='silver';
return '<div class="gr"'+histAttr(x[0])+'><b>'+esc(x[0])+'</b><span class="ga">'+(al!=null?price(al):'—')+'</span><span class="gs">'+price(v)+(usdq?' $':'')+'</span>'+chgPill(p)+'</div>'}).join('');
return closedNote('fx')+heroes+'<div class="sec2">Diğer dövizler</div><div class="lst">'+fx+'</div>'+
'<div class="sec2">Altın · alış / satış</div><div class="lst gt"><div class="gr gh"><b></b><span class="ga">ALIŞ</span><span class="gs">SATIŞ</span><span>GÜN</span></div>'+gold+'</div>'+
'<p class="hint">Altın fiyatları truncgil\'den (Kapalıçarşı primi dahil değil). Satıra dokun → son günlerin grafiği.</p>'}
// Hisseler (B): endeksler, en çok yükselen/düşen, tam liste
function mStocks(){var all=stPool(),rows=all.filter(function(r){return MT.stMkt==='all'||r.grp===MT.stMkt});
var q=(MT.stq||'').toLocaleUpperCase('tr');if(q)rows=rows.filter(function(r){return (r.disp+' '+(r.n||'')).toLocaleUpperCase('tr').indexOf(q)>=0});
if(MT.stDir==='up')rows=rows.filter(function(r){return (r.p||0)>0});if(MT.stDir==='dn')rows=rows.filter(function(r){return (r.p||0)<0});
rows.sort(function(a,b){var fa=MT.stfav.has(a.k)?0:1,fb=MT.stfav.has(b.k)?0:1;if(fa!==fb)return fa-fb;
if(MT.stSort==='chg')return (b.p||0)-(a.p||0);if(MT.stSort==='price')return (b.v||0)-(a.v||0);if(MT.stSort==='name')return String(a.disp).localeCompare(String(b.disp),'tr');return (b.vol||0)-(a.vol||0)});
var ix=idxRows().slice(0,4),idx=ix.length?'<div class="heroes h2 idx">'+ix.map(function(r){return '<div class="hero sm"><div class="hhh">'+esc(r.n||r.k)+'</div><div class="hv">'+price(r.v)+'</div><div class="hd">'+chgPill(r.p)+'</div></div>'}).join('')+'</div>':'';
var row=function(r){var cs=r.grp==='bist'?' ₺':' $';return lrow(' data-stk="'+esc(r.k)+'" role="button" tabindex="0"',stIc(r),r.n||r.disp,esc(r.disp)+' · '+(r.grp==='bist'?'BIST':'ABD'),price(r.v)+cs,r.p,
'<span class="stx'+(MT.stfav.has(r.k)?' on':'')+'" role="button" tabindex="0" data-stfav="'+esc(r.k)+'">'+(MT.stfav.has(r.k)?'★':'☆')+'</span>')};
var wp=all.filter(function(x){return x.p!=null}),mv='';
if(wp.length>=6){var upL=wp.filter(function(x){return x.p>0}).sort(function(a,b){return b.p-a.p}).slice(0,5),dnL=wp.filter(function(x){return x.p<0}).sort(function(a,b){return a.p-b.p}).slice(0,5);
mv=(upL.length?'<div class="sec2">🚀 En çok yükselenler</div><div class="lst">'+upL.map(row).join('')+'</div>':'')+(dnL.length?'<div class="sec2">🔻 En çok düşenler</div><div class="lst">'+dnL.map(row).join('')+'</div>':'')}
return closedNote('stocks')+idx+mv+'<div class="sec2">Tüm hisseler <em>'+rows.length+' / '+all.length+'</em></div>'+
(rows.length?'<div class="lst">'+rows.map(row).join('')+'</div>':'<p class="hint" style="padding:14px">Filtreyle eşleşen hisse yok.</p>')+
'<p class="hint">BIST verisi ~15 dk gecikmeli olabilir. Satıra dokun → detay. ★ favoriler üste çıkar.</p>'}
// Kripto (A): Bitcoin kartı + Korku & Açgözlülük, piyasa büyüklüğü / BTC hakimiyeti, coin listesi
function mCrypto(){var rows=binRows(),show=rows.slice(0,MT.clim);
var btc=MT.live.BTCTRY?{v:MT.live.BTCTRY.v,p:MT.live.BTCTRY.p,live:1}:(MT.bin.filter(function(x){return x.sym==='BTCTRY'})[0]||null);
var heroes='<div class="heroes h2">'+hero('₿ Bitcoin',btc&&btc.v,btc&&btc.p,btc&&btc.live?'CANLI':'60 sn',MT.ticks.BTCTRY&&MT.ticks.BTCTRY.length>2?MT.ticks.BTCTRY:hist('Bitcoin'))+fngCard()+'</div>';
var chips=MT.cg?'<div class="mkhrs"><span class="hrc">Piyasa <b>$'+vol(MT.cg.total_market_cap&&MT.cg.total_market_cap.usd)+'</b> <i>24s '+pct(MT.cg.market_cap_change_percentage_24h_usd)+'</i></span><span class="hrc">BTC hakimiyeti <b>%'+nf(MT.cg.market_cap_percentage&&MT.cg.market_cap_percentage.btc,1)+'</b></span></div>':'';
var list=show.map(function(x){var live=MT.live[x.sym],v=live?live.v:x.v,p=live?live.p:x.p,cs=x.quote==='TRY'?' ₺':' $';
return lrow(' data-sym="'+esc(x.sym)+'" role="button" tabindex="0"',coinIc(x.base),x.base,esc(x.base)+'/'+esc(x.quote)+' · hacim '+vol(x.vol)+cs,fmtC(v)+cs,p)}).join('');
return heroes+chips+'<div class="lst">'+list+'</div><p class="hint">Fiyatlar Binance\'ten. Satıra dokun → detay.</p>'}
// Isı haritası (B): eşit kareler, renk koyuluğu = hareket; Kripto · BIST · ABD bölümleri
function mHeat(){var sq=function(attr,name,p,v,ic){var c=clamp(p,-6,6),a=Math.abs(c)/6;
var col=c>=0?'color-mix(in srgb,var(--up) '+(18+a*72)+'%,var(--sf2))':'color-mix(in srgb,var(--dn) '+(18+a*72)+'%,var(--sf2))';
return '<div class="hsq" role="button" tabindex="0"'+attr+' style="background:'+col+'"><b>'+(ic||'')+esc(name)+'</b><i>'+pct(p)+'</i><span>'+v+'</span></div>'};
var st=stPool().filter(function(r){return r.p!=null}),bi=st.filter(function(r){return r.grp==='bist'}),us=st.filter(function(r){return r.grp!=='bist'});
var co=heatCoins().slice(0,12);
var sec=function(t,arr){return arr.length?'<div class="sec2">'+t+'</div><div class="hsg">'+arr.join('')+'</div>':''};
return sec('🪙 Kripto',co.map(function(x){var l=MT.live[x.sym];return sq(' data-sym="'+esc(x.sym)+'"',x.base,l?l.p:x.p,fmtC(l?l.v:x.v)+' $',coinIc(x.base))}))+
sec('🇹🇷 BIST',bi.map(function(r){return sq(' data-hk="'+esc(r.k)+'"',r.disp,r.p,price(r.v)+' ₺',stIc(r))}))+
sec('🇺🇸 ABD',us.map(function(r){return sq(' data-hk="'+esc(r.k)+'"',r.disp,r.p,price(r.v)+' $',stIc(r))}))+
'<p class="hint">Yeşil yükseliş, kırmızı düşüş; renk koyuluğu hareketin büyüklüğü. Kareye dokun → detay.</p>'}
export function treemap(items){var box=$('#treeBox');if(!box)return;var W=box.clientWidth,H=box.clientHeight||340;
if(!items.length){box.innerHTML='<p class="hint" style="padding:14px">Binance verisi bekleniyor…</p>';return}
function layout(list,x,y,w,h,out){if(!list.length)return out;
if(list.length===1){out.push({it:list[0],x:x,y:y,w:w,h:h});return out}
var s=list.reduce(function(a,b){return a+b.vol},0),acc=0,i=0;
if(s<=0){i=Math.ceil(list.length/2);acc=s/2}else{while(i<list.length-1&&acc<s/2){acc+=list[i].vol;i++}}
var a=list.slice(0,i),b=list.slice(i),r=s>0?acc/s:i/list.length;
if(w>=h){var wa=w*r;layout(a,x,y,wa,h,out);layout(b,x+wa,y,w-wa,h,out)}
else{var ha=h*r;layout(a,x,y,w,ha,out);layout(b,x,y+ha,w,h-ha,out)}
return out}
var cells=layout(items.slice(),0,0,W,H,[]);
box.innerHTML=cells.map(function(c){var p=clamp(c.it.p,-8,8),mag=Math.abs(p)/8;
var col=p>=0?'rgba(22,199,132,'+(0.25+mag*0.6)+')':'rgba(255,77,77,'+(0.25+mag*0.6)+')';
var show=c.w>64&&c.h>44,show2=c.w>84&&c.h>64;
return '<div class="tc" role="button" tabindex="0" data-sym="'+esc(c.it.sym)+'" style="left:'+c.x.toFixed(1)+'px;top:'+c.y.toFixed(1)+'px;width:'+(c.w-2).toFixed(1)+'px;height:'+(c.h-2).toFixed(1)+'px;background:'+col+'">'+
(show?'<b>'+esc(c.it.base)+'</b><i>'+pct(c.it.p)+'</i>'+(show2?'<span>'+fmtC(c.it.v)+'</span>':''):'')+'</div>'}).join('')}
var STABLE=/^(USDT|USDC|USD1|FDUSD|TUSD|DAI|BUSD|USDE|PYUSD|USDP|EUR|EURI|AEUR|BFUSD|XUSD|USDS|RLUSD)$/;
export function heatCoins(){return MT.bin.filter(function(x){return x.quote==='USDT'&&!STABLE.test(x.base)}).sort(function(a,b){return b.vol-a.vol}).slice(0,40)}
export function pfLoad(){return LS.g('radar_pf',[])}
export function pfSave(a){LS.s('radar_pf',a)}
function pfPrice(kind,sym){
if(kind==='coin'){var l=MT.live[sym];if(l)return l.v;
var b=MT.bin.filter(function(x){return x.sym===sym})[0];return b?b.v:null}
var q=stPool().filter(function(x){return x.k===sym||x.disp===sym})[0];return q?q.v:null}
export function renderPf(){var a=pfLoad(),body=$('#pfBody');if(!body)return;
if(!a.length){body.innerHTML='<p class="hint">Henüz kayıt yok. Coin/hisse, adet ve alış fiyatı ekle; güncel değer ve kâr/zarar burada görünür.</p>';return}
body.innerHTML=a.map(function(x,i){var v=pfPrice(x.kind,x.sym);var cur=v==null?null:v*x.amt;var cost=x.buy*x.amt;
var pl=cur!=null&&cost>0?((cur-cost)/cost*100):null;
return '<div class="kv"><span>'+esc(x.sym)+' <i style="font:700 10px var(--mono);color:var(--ink3);font-style:normal">'+nf(x.amt,4)+' adet · alış '+nf(x.buy,2)+'</i></span>'+
'<b>'+(cur!=null?fmtC(cur)+' '+(x.cur||'₺'):'—')+' <i class="'+cls(pl)+'" style="font-style:normal">'+(pl==null?'':pct(pl))+'</i> <span data-pfd="'+i+'" role="button" tabindex="0" style="color:var(--dn)" title="Sil">✕</span></b></div>'}).join('')}
function syncMarketBars(){
$('#mktBarCrypto').hidden=MT.tab!=='crypto';
$('#mktBarStocks').hidden=MT.tab!=='stocks';
$$('#cfSeg button').forEach(function(b){b.classList.toggle('on',b.dataset.f===MT.cf)});
$('#csSel').value=MT.cs;
$$('#stmSeg button').forEach(function(b){b.classList.toggle('on',b.dataset.m===MT.stMkt)});
$$('#stDirSeg button').forEach(function(b){b.classList.toggle('on',b.dataset.d===MT.stDir)});
$('#stSort').value=MT.stSort;
var cq=$('#cq'),stq=$('#stq');
if(cq.value!==MT.cq)cq.value=MT.cq;
if(stq.value!==MT.stq)stq.value=MT.stq;
var live=MT.wkOK&&wkAll().length>0,age='—';
if(MT.wkAsOf){var s=Math.round((Date.now()-MT.wkAsOf)/1000);age=s<5?'az önce':s<60?s+' sn önce':Math.round(s/60)+' dk önce'}
var el=$('#stLive');el.className='srcc'+(live?' live':'');
el.innerHTML='<span class="pd"></span>'+(live?'worker · '+age:'bot · 2 saat');
var rows=MT.tab==='crypto'?binRows():[];
var cm=$('#cMore');cm.hidden=!(MT.tab==='crypto'&&rows.length>MT.clim);
if(!cm.hidden)cm.textContent='Tümünü göster ('+rows.length+')'}
export function renderMarket(){var pane=$('#mkPane');if(!pane)return;
var ses=sessions(),wrap=$('.tblwrap',pane),sl=wrap?wrap.scrollLeft:0;
$('#mkStatus').textContent='BIST '+(ses.bist.open?'açık':'kapalı')+' · ABD '+(ses.us.open?'açık':'kapalı')+' · kripto 7/24';
var sc=$('#mkSrc'),hs=MT.ha&&MT.ha.src;
sc.className='srcc'+(hs==='truncgil'&&MT.ha.open?' live':'');
sc.innerHTML='<span class="pd"></span>'+(hs==='truncgil'?('altın: truncgil · '+(MT.ha.open?'canlı '+MT.ha.at:'kapanış '+MT.ha.at)):hs==='gold'?'altın: spot':hs==='hesap'?'altın: hesaplanmış':(MT.wkOK?'worker 30 sn':'bot'));
sc.title=(MT.ha&&MT.ha.debug)||'';
setBinChip(!!(MT.ws&&MT.ws.readyState===1));
syncMarketBars();mkHeader();
if(MT.tab==='crypto')pane.innerHTML=MT.bin.length?mCrypto():'<div class="empty"><b>🪙</b><p>Binance verisi bekleniyor…</p></div>';
else if(MT.tab==='stocks')pane.innerHTML=mStocks();
else if(MT.tab==='fx')pane.innerHTML=mFx();
else pane.innerHTML=mHeat();
var w2=$('.tblwrap',pane);if(w2&&sl)w2.scrollLeft=sl;
$('#mkHours').innerHTML='';if(0)[].map(function(x){
return '<div class="hc'+(x[1].open?' open':'')+'"><b>'+x[0]+' · '+(x[1].open?'AÇIK':'KAPALI')+'</b><span>'+x[1].hours+' · '+x[1].label+'</span></div>'}).join('');
$$('#mkTabs button').forEach(function(b){b.classList.toggle('on',b.dataset.m===MT.tab)});
$$('.fxonly').forEach(function(e){e.hidden=MT.tab!=='fx'});var pfc=$('#pfAdd')&&$('#pfAdd').closest('.cp');if(pfc)pfc.hidden=!(MT.tab==='crypto'||MT.tab==='stocks');
if(MT.tab==='heat')requestAnimationFrame(function(){treemap(heatCoins())});
redrawSparks();renderFav();renderRail()}
// Arşivde ≥2 günlük kaydı olan satır (USD/TRY, EUR/TRY, Gram Altın) tıklanınca geçmiş grafiği açılır.
function histAttr(k){return G.HIST[k]&&G.HIST[k].length>1?' data-hist="'+esc(k)+'" role="button" tabindex="0" title="Geçmişi göster"':''}
export function openHist(k){var H=G.HIST[k]||[];if(H.length<2)return;MT.detail=null;MT.detailKind=null;MT.detailKey=null;
var a=H[0],z=H[H.length-1],ch=(z.v-a.v)/a.v*100,dm=function(t){var p=String(t).split('-');return p[2]+'.'+p[1]};
$('#cKick').textContent='GEÇMİŞ · SON '+H.length+' GÜN';$('#cName').textContent=k;$('#cPrice').textContent=price(z.v)+' ₺';
$('#cChg').innerHTML='<span class="pill '+cls(ch)+'">'+arw(ch)+' '+pct(ch)+'</span> <span style="color:var(--ink3)">'+dm(a.t)+' → '+dm(z.t)+'</span>';
var cv=$('#cSpark');cv.style.display='block';$('#cFav').hidden=true;
$('#cStats').innerHTML=H.slice().reverse().map(function(p){return '<div class="kv"><span>'+dm(p.t)+'</span><b>'+price(p.v)+' ₺</b></div>'}).join('')+
'<div class="kv"><span>Kaynak</span><b style="font:600 10.5px/1.4 var(--sans);text-align:right;max-width:62%">Günlük arşiv (her gün botun son kaydı)</b></div>';
openM('#mCoin');requestAnimationFrame(function(){spark(cv,H.map(function(p){return p.v}))})}
function fillDetail(r,kind){var isCoin=kind==='coin';$('#cFav').hidden=false;
var cs=isCoin?(r.quote==='TRY'?' ₺':' $'):(r.grp==='bist'?' ₺':' $');
var live=isCoin?MT.live[r.sym]:null,v=live?live.v:r.v,p=live?live.p:r.p;
$('#cKick').textContent=isCoin?('KRİPTO · '+r.quote):((r.grp==='bist'?'BORSA İSTANBUL':'ABD')+' · '+(r.src==='tv'?'TradingView':r.src==='yahoo'?'Yahoo':'bot'));
$('#cName').textContent=isCoin?(r.base+' / '+r.quote):(r.n||r.disp);
$('#cPrice').textContent=(isCoin?fmtC(v):price(v))+cs;
$('#cChg').innerHTML=(p!=null?'<span class="pill '+cls(p)+'">'+arw(p)+' '+pct(p)+'</span>':'')+' <span style="color:var(--ink3)">'+(isCoin?'24 saat':'günlük değişim')+'</span>';
var cv=$('#cSpark'),series=isCoin?(MT.ticks[r.sym]||[]):(r.s||[]);
if(series.length>2){cv.style.display='block';spark(cv,series)}else{cv.style.display='none'}
var cm2=MT.cgm[(r.base||'').toUpperCase()]||{},st;
if(isCoin){st='<div class="kv"><span>24s en yüksek</span><b>'+fmtC(r.hi)+'</b></div>'+
'<div class="kv"><span>24s en düşük</span><b>'+fmtC(r.lo)+'</b></div>'+
'<div class="kv"><span>Gün aralığı</span><b>'+hlBar(v,r.lo,r.hi)+'</b></div>'+
'<div class="kv"><span>24s hacim</span><b>'+vol(r.vol)+' '+esc(r.quote)+'</b></div>'+
'<div class="kv"><span>24s işlem sayısı</span><b>'+vol(r.tr)+'</b></div>'+
'<div class="kv"><span>1s / 7g / 30g</span><b>'+pctS(cm2.h1)+' · '+pctS(cm2.d7)+' · '+pctS(cm2.d30)+'</b></div>'+
'<div class="kv"><span>Kaynak</span><b>Binance · '+(live?'canlı':'60 sn')+'</b></div>'}
else{st='<div class="kv"><span>Hacim</span><b>'+((r.vol||0)>0?vol(r.vol)+cs:'—')+'</b></div>'+
'<div class="kv"><span>Piyasa değeri</span><b>'+cap2(r.mcap,r.grp)+'</b></div>'+
'<div class="kv"><span>Sembol</span><b>'+esc(r.disp)+'</b></div>'+
'<div class="kv"><span>Gecikme</span><b>'+(r.src==='tv'?'~15 dk olabilir':r.src==='yahoo'?'~1 dk':'2 saat (bot)')+'</b></div>'}
st+='<div class="kv"><span>Not</span><b style="font:600 10.5px/1.4 var(--sans);text-align:right;max-width:62%">'+
(isCoin?'Binance son işlem fiyatı; aracı uygulamalar makas/USDT farkı nedeniyle ±%0,5 sapabilir.':'Ücretsiz kaynaklar BIST için ~15 dk gecikmeli olabilir; kapanış sonrası son değer korunur.')+'</b></div>';
$('#cStats').innerHTML=st;
var key=isCoin?r.sym:r.k,set=isCoin?MT.cfav:MT.stfav;
$('#cFav').textContent=set.has(key)?'★ Favorilerde':'★ Favorilere ekle'}
export function openCoin(sym){var x=MT.bin.filter(function(b){return b.sym===sym})[0];if(!x)return;
MT.detail=sym;MT.detailKind='coin';MT.detailKey=sym;
wsSet(sym.toLowerCase()+'@miniTicker');
fillDetail(x,'coin');openM('#mCoin')}
export function openStock(k){var q=stPool().filter(function(x){return x.k===k})[0];if(!q)return;
MT.detail=null;MT.detailKind='stk';MT.detailKey=k;
fillDetail(q,'stk');openM('#mCoin')}
export function mkTickers(){if(S.view!=='market'||document.hidden)return;
var age=Date.now()-MT.binTS;
[age>60000?binLoad:null,wkLoad,(Date.now()-(MT.cgmTS||0))>600000?cgMktLoad:null].forEach(function(f){if(f)f().then(renderMarket,renderMarket)})}
export function mkEnter(){renderMarket();
loadArch(12).then(function(){renderMarket()});
if(!G.wgDone){G.wgDone=true;H.widgets()}
[binLoad,wkLoad,cgLoad,fngLoad,cgMktLoad].forEach(function(f){f().then(renderMarket,renderMarket)});  // her kaynak gelince çiz: 27 hisse → 319 gecikmesi CoinGecko'yu beklemekten geliyordu
wsSet(null);
clearInterval(MT.timer);MT.timer=setInterval(mkTickers,10000)}
export function mkLeave(){clearInterval(MT.timer);MT.timer=0;MT.detail=null;
try{if(MT.ws){MT.ws.onclose=null;MT.ws.close();MT.ws=null}}catch(e){}
setBinChip(false)}
function zparts(tz){try{var f=new Intl.DateTimeFormat('en-GB',{timeZone:tz,hour:'2-digit',minute:'2-digit',weekday:'short',hour12:false}),p={};
f.formatToParts(new Date()).forEach(function(x){p[x.type]=x.value});
return{h:(+p.hour)%24,m:+p.minute,w:['Mon','Tue','Wed','Thu','Fri'].indexOf(p.weekday)>=0}}catch(e){var d=new Date();return{h:d.getHours(),m:d.getMinutes(),w:d.getDay()>0&&d.getDay()<6}}}
function sess(tz,oh,om,ch,cm){var z=zparts(tz),now=z.h*60+z.m,o=oh*60+om,c=ch*60+cm;
return{open:z.w&&now>=o&&now<c,label:z.w?(now<o?'açılışa '+(o-now)+' dk':now<c?'kapanışa '+(c-now)+' dk':'kapandı'):'hafta sonu',
hours:('0'+oh).slice(-2)+':'+('0'+om).slice(-2)+'–'+('0'+ch).slice(-2)+':'+('0'+cm).slice(-2)}}
function sessions(){var z=zparts(TZ);return{bist:sess(TZ,10,0,18,0),us:sess('America/New_York',9,30,16,0),
fx:{open:z.w,label:z.w?'24 saat · hafta içi':'hafta sonu',hours:'Pzt–Cum'},crypto:{open:true,label:'kesintisiz',hours:'7/24'}}}
/* --- Altın tablosu yardımcıları (haRow, mrHead) --- */
// Altın satırı: Alış | Satış | Fark sütunları; makas ve kuyumcu tahmini alt satırda.
function haRow(r){var h=r.h&&r.h.length>1?r.h:[];
return '<div class="mr ha"'+histAttr(r.n)+'><div class="mrn"><b>'+esc(r.n)+'</b><span>'+esc(r.s||'')+(r.kuy?'<em class="kuy">'+(r.s?' · ':'')+esc(r.kuy)+'</em>':'')+'</span></div>'+
(h.length?'<canvas class="mrs" data-spark=\''+JSON.stringify(h)+'\'></canvas>':'<span class="mrs"></span>')+
'<div class="mrv al">'+(r.al!=null?price(r.al):'—')+'</div><div class="mrv">'+price(r.v)+'</div>'+
'<div class="mrp">'+(r.p!=null?'<span class="pill '+cls(r.p)+'">'+arw(r.p)+' '+pct(r.p)+'</span>':'<span class="pill fl">—</span>')+'</div></div>'}
function mrHead(ha,cols){return '<div class="mr mrh'+(ha?' ha':'')+'"><span class="mrn"></span><span class="mrs"></span>'+cols.map(function(c,i){return '<span class="'+(i===cols.length-1?'mrp':'mrv')+'">'+c+'</span>'}).join('')+'</div>'}
// Alt katmanların çağırdığı fonksiyonlar (H kancası)
Object.assign(H,{rebuildHist,renderRail,wsSet,renderMarket,openCoin,openStock});
