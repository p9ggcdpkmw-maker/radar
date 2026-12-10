/* RADAR — js/settings.js (tools/split_app.mjs ile app.js'ten taşındı) */
import {G,H} from './state.js?v=140';
import {$,$$,LS,esc,jget,pv,redrawSparks,toast} from './util.js?v=140';
import {CATS,MT,ORDER,S} from './state.js?v=140';
import {renderFeed} from './feed.js?v=140';
import {wkAll} from './market.js?v=140';
export var mq=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;
export function applyTheme(){var dark=S.theme==='dark'||(S.theme==='auto'&&!!(mq&&mq.matches));
var mode=S.theme==='sepia'?'sepia':(dark?'dark':'light');
document.documentElement.setAttribute('data-theme',mode);
var mt=$('meta[name=theme-color]');if(mt)mt.content=mode==='dark'?'#0B1020':mode==='sepia'?'#F3EAD3':'#FAF7F2';
document.body.classList.toggle('noimg',S.noimg);document.body.classList.toggle('compact',S.dens==='comp');
document.body.classList.toggle('nomotion',S.nomotion);document.body.classList.toggle('ui2',pv('tarama'));document.body.classList.toggle('pvh',pv('haber'));document.body.classList.toggle('pvt',pv('tema'));document.body.classList.toggle('pva',pv('akis'));document.body.classList.toggle('pvs',pv('sekme'));pvFold();document.body.classList.toggle('pvg',pv('cam')&&!pv('ana'));document.body.classList.toggle('pvn',pv('ana'));if(H.homeInit)H.homeInit(pv('ana'));pvGlass();
document.documentElement.style.setProperty('--fs',String(S.fs/100));
var g=mode==='dark'?'☀️':mode==='sepia'?'🌙':'📜';$('#btnTheme').textContent=g;$('#btnThemeM').textContent=g;
$('#audio').muted=S.muted;syncCtl();redrawSparks()}
function syncCtl(){
$$('#themeSeg button,#themeSegSide button').forEach(function(b){b.classList.toggle('on',b.dataset.theme===S.theme)});
$$('#densSeg button,#densSegSide button').forEach(function(b){b.classList.toggle('on',b.dataset.d===S.dens)});
['fontRange','fontRange2'].forEach(function(id){var e=$('#'+id);if(e)e.value=S.fs});
$('#fsVal').textContent=S.fs+'%';$('#fsVal2').textContent=S.fs+'%';
var m={swImg:S.noimg,swImgSide:!S.noimg,swMotion:S.nomotion,swMotionSide:!S.nomotion,sw12:S.h12,swBias:S.biasOff,swCalm:S.calm,swAlert:S.alert,swStat:LS.g('radar_stat_off',0)!==1};
Object.keys(m).forEach(function(id){var e=$('#'+id);if(e)e.classList.toggle('on',!!m[id])});
$('#thRange').value=S.th;$('#thVal').textContent='%'+S.th}
export function setTheme(t){S.theme=t;LS.s('radar_theme_mode',t);applyTheme()}
/* ================= MENÜ ================= */
export function renderPrefs(){var box=$('#prefs');box.innerHTML=ORDER.filter(function(k){return k!=='all'}).map(function(k){var on=!S.prefs||S.prefs.indexOf(k)>=0;
return '<div class="pref'+(on?' on':'')+'" role="button" tabindex="0" data-k="'+k+'"><i style="background:'+CATS[k].c+'"></i>'+CATS[k].l+'<span class="bx">✓</span></div>'}).join('');
var st=$('#prefsState');if(st)st.textContent=S.prefs?S.prefs.length+' seçili':'hepsi'}
export function togglePref(k){var base=ORDER.filter(function(x){return x!=='all'});var c=S.prefs?S.prefs.slice():base.slice();
c.indexOf(k)>=0?c=c.filter(function(x){return x!==k}):c.push(k);
if(!c.length){toast('En az bir kategori seçili olmalı','warn');return}
S.prefs=c.length===base.length?null:c;
S.prefs?LS.s('radar_prefs',S.prefs):LS.d('radar_prefs');
renderPrefs();renderFeed()}
// Kaynaklarımız: seçim kriteri + kaynak başına 7 günlük tıklama tuzağı oranı (bot ölçer).
export function renderSources(){var box=$('#srcList');if(!box)return;
if(!G.SRCS.length){box.innerHTML='<p class="hint" style="margin:0">Kaynak istatistiği botun bir sonraki turunda oluşur.</p>';return}
box.innerHTML='<p class="hint" style="margin:0 0 8px">RADAR yalnız tıklama tuzağı yapmayan kaynakları kullanır. Her başlık "kimdir, kaç yaşında", "işte…", "şok", BÜYÜK HARF ünlem gibi kalıplara göre taranır; tuzak başlıklar akışa hiç girmez. Etiket sahiplik türüdür (Kamu · Özel · Uluslararası), yorum değildir.</p>'+
'<div class="srct">'+G.SRCS.map(function(r){var pc=Math.round((r.rate||0)*100);return '<div class="srcr'+(r.flag?' bad':'')+'"><b>'+esc(r.source)+'</b><span class="own o-'+esc(r.owner)+'">'+esc(r.owner)+'</span><span>'+r.n+' haber</span><span class="'+(pc?'w':'g')+'">'+(pc?'%'+pc+' tuzak'+(r.flag?' ⚠️':''):'✓ temiz')+'</span><button class="mini hsb" data-hsrc="'+esc(r.source)+'" title="Bu kaynağı akışta gizle/göster">'+(S.hideSrc.indexOf(r.source)>=0?'👁':'🚫')+'</button></div>'}).join('')+'</div><p class="hint" style="margin:8px 0 0">Son 7 gün · oran = kaynağın akıştan çıkarılan başlıkları. ⚠️ = %15 üstü, kaynak gözden geçirilir.</p>'}
export function renderAbout(){$('#about').innerHTML='<p><b>RADAR</b> · sunucusuz haber &amp; piyasa terminali.</p>'+
'<p style="margin-top:8px">Model: <code>'+esc(G.META&&G.META.model||'—')+'</code><br>Haber: <code>'+G.NEWS.length+'</code> · Kripto çifti: <code>'+MT.bin.length+'</code><br>Üretim: <code>'+(G.META&&G.META.generated_at?new Date(G.META.generated_at).toLocaleString('tr-TR'):'—')+'</code></p>'+
'<p style="margin-top:8px">📊 <b>Gizlilik:</b> RADAR kullanımı <b>anonim</b> ölçer: rastgele cihaz kimliği, ne kadar süre kaldığın, kaç haber açtığın, hangi sekme ve kategoriye baktığın. Ad, e-posta, IP, konum ya da okuduğun başlıklar toplanmaz. Araçlar → Verilerim\'den kapatabilirsin.</p>'+
'<p style="margin-top:8px">Özetler AI ürünüdür, hata içerebilir; kaynak bağlantısı her zaman verilir. Kripto verisi Binance\'ten canlıdır. Hisseler ücretsiz kaynaklardan ~15 dk gecikmelidir. Altın fiyatları <b>truncgil</b>\'den gelir (alış/satış); has/gram altın uluslararası spot bazlıdır, Kapalıçarşı primi dahil değildir. Kuyumcu tahmini işçilik primiyle hesaplanır, gerçek kuyumcu fiyatı değildir. Piyasa saatleri resmî tatilleri içermez.</p>'}
export function exportSaved(){var items=G.NEWS.filter(function(n){return S.savedSet.has(n.link)});
var missing=Array.from(S.savedSet).filter(function(l){return !G.NEWS.some(function(n){return n.link===l})});
if(!items.length&&!missing.length){toast('Kaydedilmiş haber yok','warn');return}
var blob=new Blob([JSON.stringify({exported_at:new Date().toISOString(),count:items.length,items:items,not_in_feed:missing},null,2)],{type:'application/json'});
var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='radar-kayit-'+new Date().toISOString().slice(0,10)+'.json';
document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},2000);toast('JSON indirildi')}
export function exportCSV(){var wk=wkAll();
if(!MT.bin.length&&!wk.length){toast('Piyasa verisi yok — önce Piyasa sekmesini aç','warn');return}
var rows=[['Tur','Sembol','Ad','Fiyat','Degisim_Yuzde','Hacim','Piyasa_Degeri','Kaynak']];
MT.bin.slice().sort(function(a,b){return b.vol-a.vol}).slice(0,100).forEach(function(x){rows.push(['kripto',x.sym,x.base+'/'+x.quote,x.v,x.p==null?'':x.p.toFixed(2),x.vol,'','Binance'])});
wk.forEach(function(q){if(['st','bist','us','idx','fx','metal'].indexOf(q.grp)>=0)rows.push([q.grp,q.k,q.n||q.k,q.v,q.p==null?'':Number(q.p).toFixed(2),q.vol||'',q.mcap||'',q.src||'worker'])});
var csv='\uFEFF'+rows.map(function(r){return r.map(function(c){c=String(c==null?'':c);return /[";\n\r]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c}).join(';')}).join('\r\n');
var blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='radar-piyasa-'+new Date().toISOString().slice(0,10)+'.csv';
document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},2000);
toast('CSV indirildi (Excel uyumlu)')}
export function doTranslate(){var txt=$('#trIn').value.trim(),out=$('#trOut');
if(!txt){out.textContent='Bir metin gir.';return}
if(txt.length>500){out.textContent='En fazla 500 karakter çevrilebilir.';return}
var f=$('#trFrom').value,t=$('#trTo').value;out.textContent='Çevriliyor…';
jget('https://api.mymemory.translated.net/get?q='+encodeURIComponent(txt)+'&langpair='+(f==='auto'?'Autodetect':f)+'|'+t,10000).then(function(d){
var r=d&&d.responseData&&d.responseData.translatedText;
if(r&&r.indexOf('MYMEMORY WARNING')<0){out.textContent=r;return}throw 0
}).catch(function(){return jget('https://lingva.ml/api/v1/'+(f==='auto'?'auto':f)+'/'+t+'/'+encodeURIComponent(txt),10000).then(function(d){
if(d&&d.translation){out.textContent=d.translation;return}throw 0})
}).catch(function(){out.textContent='Çeviri yapılamadı. Metni kısaltıp tekrar dene.'})}
// Alt katmanların çağırdığı fonksiyonlar (H kancası)
Object.assign(H,{syncCtl,renderSources,renderAbout});
// Önizleme (sekme): Kasa başlıkları katlanır; Podcast ve Etkinlikler ilk açılışta kapalı. Yalnız body.pvs iken etkin.
var pvFoldDone=false;
function pvFold(){if(!pv('sekme')||pvFoldDone)return;pvFoldDone=true;
$$('#v-saved h3.st:not(#favHd)').forEach(function(h){h.setAttribute('role','button');h.tabIndex=0;h.dataset.pvf='1';if(/Podcast|Etkinlik/.test(h.textContent))h.classList.add('pvfold')});
var tg=function(e){var h=e.target.closest&&e.target.closest('#v-saved h3[data-pvf]');if(!h||!document.body.classList.contains('pvs'))return;if(e.type==='keydown'&&e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();h.classList.toggle('pvfold')};
document.addEventListener('click',tg);document.addEventListener('keydown',tg)}
// Önizleme (cam): PC kenar çubuğu daralt/genişlet düğmesi (durum bu cihazda saklanır); daralınca etiket title ile görünür. Yalnız body.pvg iken etkin.
var pvGlassDone=false;
function pvGlass(){if(!pv('cam')||pv('ana')||pvGlassDone)return;pvGlassDone=true;
var side=$('.side'),b=document.createElement('button');b.className='pvgtg';b.type='button';b.setAttribute('aria-label','Kenar çubuğunu daralt/genişlet');
var set=function(m){document.body.classList.toggle('pvgmini',m);b.textContent=m?'›':'‹';LS.s('radar_pvg_mini',!!m)};
b.addEventListener('click',function(){set(!document.body.classList.contains('pvgmini'))});
$$('#sideNav .nav-i').forEach(function(n){n.title=(n.lastChild.textContent||'').trim()});
if(side)side.appendChild(b);set(LS.g('radar_pvg_mini',false)===true);pvGlassMenu();pvGlassMobile()}
// Önizleme (cam) menüsü: arama, kategori akordeonu, Görünüm alt sayfası, gece anahtarı. PC'de .side içinde, mobilde RADAR işaretine basınca açılan cam sayfada. Mevcut denetimleri tetikler (yeni ayar/durum yok).
// Önizleme (cam) menüsü ortak yardımcıları: PC kenar çubuğu menüsü (data-pva) ve mobil hızlı menü (data-pvq) mevcut denetimleri tetikler; yeni ayar/durum yok.
var pvgMk=function(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
var pvgItem=function(at,act,ic,txt,end){var b=pvgMk('button','pvgit');b.type='button';b.dataset[at]=act;b.appendChild(pvgMk('i',null,ic));b.appendChild(document.createTextNode(txt));if(end)b.appendChild(end);return b};
var pvgSeg=function(at,lbl,key,items){var r=pvgMk('div','pvgrow');r.appendChild(pvgMk('span',null,lbl));var s=pvgMk('div','pvgseg');items.forEach(function(it){var b=pvgMk('button',null,it[1]);b.type='button';b.dataset[at]=key;b.dataset.val=it[0];s.appendChild(b)});r.appendChild(s);return r};
var pvgSw=function(at,lbl,key){var r=pvgMk('div','pvgrow');r.appendChild(pvgMk('span',null,lbl));var b=pvgMk('button','pvgtgl');b.type='button';b.dataset[at]=key;b.setAttribute('aria-label',lbl);r.appendChild(b);return r};
var pvgLook=function(at){return [pvgSeg(at,'Tema','theme',[['auto','Sistem'],['light','Açık'],['sepia','Sepia'],['dark','Koyu']]),pvgSeg(at,'Yoğunluk','dens',[['comf','Rahat'],['comp','Sıkı']]),pvgSeg(at,'Yazı','fs',[['90','A−'],['100','A'],['115','A+'],['130','A++']]),pvgSw(at,'Görseller','img'),pvgSw(at,'Hareket','motion')]};
var pvgClickCtl=function(sel){var q=$(sel);if(q)q.click()};
function pvgDo(a,t){
if(a==='night')pvgClickCtl('#themeSegSide [data-theme="'+(document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark')+'"]');
else if(a==='theme')pvgClickCtl('#themeSegSide [data-theme="'+t.dataset.val+'"]');
else if(a==='dens')pvgClickCtl('#densSegSide [data-d="'+t.dataset.val+'"]');
else if(a==='fs'){var q=$('#fontRange');if(q){q.value=t.dataset.val;q.dispatchEvent(new Event('input',{bubbles:true}))}}
else if(a==='img'||a==='motion')pvgClickCtl(a==='img'?'#swImgSide':'#swMotionSide');
requestAnimationFrame(pvgSync)}
function pvgSync(){var on=function(k,f){$$('[data-pva="'+k+'"],[data-pvq="'+k+'"]').forEach(f)};
on('theme',function(b){var o=$('#themeSegSide [data-theme="'+b.dataset.val+'"]');b.classList.toggle('on',!!o&&o.classList.contains('on'))});
on('dens',function(b){var o=$('#densSegSide [data-d="'+b.dataset.val+'"]');b.classList.toggle('on',!!o&&o.classList.contains('on'))});
on('fs',function(b){b.classList.toggle('on',String(S.fs)===b.dataset.val)});
on('img',function(b){b.classList.toggle('on',!S.noimg)});on('motion',function(b){b.classList.toggle('on',!S.nomotion)});
on('night',function(b){var n=$('.pvgtgl',b);if(n)n.classList.toggle('on',document.documentElement.getAttribute('data-theme')==='dark')})}
var pvgCatNames=function(){return $$('#cats .cat').map(function(c){return Array.prototype.filter.call(c.childNodes,function(n){return n.nodeType===3}).map(function(n){return n.textContent}).join('').trim()})};
var pvgPickCat=function(i){pvgClickCtl('#sideNav [data-view="feed"]');var q=$$('#cats .cat')[i];if(q)q.click()};

// PC: kenar çubuğuna arama, kategori akordeonu, Görünüm alt sayfası, gece anahtarı
function pvGlassMenu(){var side=$('.side'),nav=$('#sideNav');if(!side||!nav)return;
var m=pvgMk('div','pvgm'),main=pvgMk('div','pvgmain'),sub=pvgMk('div','pvgsub');sub.hidden=true;
var sr=pvgItem('pva','search','🔍','Ara…',pvgMk('kbd',null,'Ctrl K'));sr.classList.add('pvgsr');main.appendChild(sr);
main.appendChild(pvgMk('div','pvgsec','Keşfet'));
var ct=pvgItem('pva','cats','📰','Kategoriler',pvgMk('span','pvgch','⌄')),cl=pvgMk('div','pvgcats');cl.hidden=true;main.appendChild(ct);main.appendChild(cl);
main.appendChild(pvgItem('pva','look','🎨','Görünüm',pvgMk('span','pvgch','›')));
main.appendChild(pvgItem('pva','night','🌙','Gece modu',pvgMk('span','pvgtgl')));
var bk=pvgMk('button','pvgback');bk.type='button';bk.dataset.pva='back';bk.appendChild(pvgMk('span',null,'‹'));bk.appendChild(pvgMk('b',null,'Görünüm'));sub.appendChild(bk);
pvgLook('pva').forEach(function(e){sub.appendChild(e)});
m.appendChild(main);m.appendChild(sub);nav.insertAdjacentElement('afterend',m);pvgSync();
m.addEventListener('click',function(e){if(!document.body.classList.contains('pvg'))return;var t=e.target.closest('[data-pva]');if(!t)return;var a=t.dataset.pva;
if(a==='search')pvgClickCtl('#btnPalette');
else if(a==='cats'){if(!cl.childNodes.length)pvgCatNames().forEach(function(n,i){var b=pvgMk('button','pvgit pvgsubit',n);b.type='button';b.dataset.pva='cat';b.dataset.i=i;cl.appendChild(b)});cl.hidden=!cl.hidden;t.classList.toggle('open',!cl.hidden)}
else if(a==='cat')pvgPickCat(+t.dataset.i);
else if(a==='look'){main.hidden=true;sub.hidden=false;pvgSync()}
else if(a==='back'){sub.hidden=true;main.hidden=false}
else pvgDo(a,t)})}

// Mobil: üst çubukta tema düğmesinin yerine ⚡ düğmesi; daralmış cam şerit → genişleyen hızlı erişim paneli
function pvGlassMobile(){var old=$('#btnThemeM');if(!old)return;
var btn=pvgMk('button','pib pvgbtn','⚡');btn.id='pvgBtn';btn.type='button';btn.title='Hızlı menü';btn.setAttribute('aria-label','Hızlı menü');btn.setAttribute('aria-haspopup','dialog');old.insertAdjacentElement('afterend',btn);
var scrim=pvgMk('div','pvgscrim'),P=pvgMk('div','pvgp');scrim.hidden=true;P.hidden=true;P.dataset.s='rail';P.setAttribute('role','dialog');P.setAttribute('aria-label','Hızlı menü');
var rb=function(act,ic,lbl,v){var b=pvgMk('button','pvgrb');b.type='button';b.dataset.pvq=act;if(v)b.dataset.v=v;b.title=lbl;b.setAttribute('aria-label',lbl);b.appendChild(pvgMk('i',null,ic));return b};
var tabs=$$('#sideNav .nav-i').map(function(n){return {v:n.dataset.view,ic:n.firstChild.textContent,t:n.lastChild.textContent.trim()}});
var rl=pvgMk('div','pvgrl');rl.appendChild(pvgMk('span','pvglg2','⚡'));rl.appendChild(rb('expand','›','Menüyü genişlet'));rl.appendChild(rb('search','🔍','Ara'));
tabs.forEach(function(t){rl.appendChild(rb('view',t.ic,t.t,t.v))});rl.appendChild(pvgMk('span','pvgdiv'));
rl.appendChild(rb('pg','☀️','Hava ve namaz','wx'));rl.appendChild(rb('pg','🌐','Çeviri','tr'));rl.appendChild(rb('night','🌙','Gece modu'));
var fl=pvgMk('div','pvgfl'),hd=pvgMk('div','pvghd');hd.appendChild(pvgMk('span','pvglg2','⚡'));var ht=pvgMk('div');ht.appendChild(pvgMk('b',null,'RADAR'));ht.appendChild(pvgMk('small',null,'hızlı erişim'));hd.appendChild(ht);
var cb=pvgMk('button','pvgx','‹');cb.type='button';cb.dataset.pvq='collapse';cb.setAttribute('aria-label','Daralt');var xb=pvgMk('button','pvgx','✕');xb.type='button';xb.dataset.pvq='close';xb.setAttribute('aria-label','Kapat');hd.appendChild(cb);hd.appendChild(xb);fl.appendChild(hd);
var pgs=pvgMk('div','pvgpgs'),page=function(k){var d=pvgMk('div','pvgpg');d.dataset.pg=k;d.hidden=k!=='main';pgs.appendChild(d);return d},sub=function(k,title){var d=page(k),b=pvgMk('button','pvgback');b.type='button';b.dataset.pvq='pg';b.dataset.v='main';b.appendChild(pvgMk('span',null,'‹'));b.appendChild(pvgMk('b',null,title));d.appendChild(b);return d};
var main=page('main'),sr=pvgItem('pvq','search','🔍','Ara…',pvgMk('kbd',null,'Ctrl K'));sr.classList.add('pvgsr');main.appendChild(sr);
main.appendChild(pvgMk('div','pvgsec','Hızlı erişim'));var qg=pvgMk('div','pvggrid');
[['pg','market','📈','Piyasa'],['pg','wx','☀️','Hava ve namaz'],['pg','tr','🌐','Çeviri'],['refresh',null,'↻','Haberleri yenile']].forEach(function(q){var b=pvgMk('button','pvgq');b.type='button';b.dataset.pvq=q[0];if(q[1])b.dataset.v=q[1];b.appendChild(pvgMk('i',null,q[2]));b.appendChild(document.createTextNode(q[3]));qg.appendChild(b)});main.appendChild(qg);
main.appendChild(pvgMk('div','pvgsec','Sekmeler'));var tg=pvgMk('div','pvggrid g3');tabs.forEach(function(t){var b=pvgMk('button','pvgq');b.type='button';b.dataset.pvq='view';b.dataset.v=t.v;b.appendChild(pvgMk('i',null,t.ic));b.appendChild(document.createTextNode(t.t));tg.appendChild(b)});main.appendChild(tg);
main.appendChild(pvgMk('div','pvgsec','Keşfet'));var ct=pvgItem('pvq','cats','📰','Kategoriler',pvgMk('span','pvgch','⌄')),cl=pvgMk('div','pvgcats');cl.hidden=true;main.appendChild(ct);main.appendChild(cl);
main.appendChild(pvgItem('pvq','pg','🎨','Görünüm',pvgMk('span','pvgch','›'))).dataset.v='look';
main.appendChild(pvgItem('pvq','night','🌙','Gece modu',pvgMk('span','pvgtgl')));
var look=sub('look','Görünüm');pvgLook('pvq').forEach(function(e){look.appendChild(e)});
var mk=sub('market','Piyasa'),mkb=pvgMk('div','pvgcl');mk.appendChild(mkb);var mgo=pvgItem('pvq','view','📈','Nabız sekmesini aç');mgo.dataset.v='market';mk.appendChild(mgo);
var wx=sub('wx','Hava ve namaz'),wxb=pvgMk('div','pvgcl');wx.appendChild(wxb);var wgo=pvgItem('pvq','view','⚙️','Tüm araçları aç');wgo.dataset.v='menu';wx.appendChild(wgo);
var tr=sub('tr','Çeviri'),lr=pvgMk('div','pvgrow'),ll=pvgMk('span',null,'');lr.appendChild(ll);var sw=pvgMk('button','pvgseg2','⇄');sw.type='button';sw.dataset.pvq='trswap';sw.setAttribute('aria-label','Dilleri değiştir');lr.appendChild(sw);tr.appendChild(lr);
var ta=pvgMk('textarea','pvgta');ta.maxLength=500;ta.placeholder='Çevrilecek metin (en fazla 500 karakter)';ta.setAttribute('aria-label','Çevrilecek metin');tr.appendChild(ta);var go=pvgMk('button','pvgpri','Çevir');go.type='button';go.dataset.pvq='trgo';tr.appendChild(go);var to=pvgMk('div','pvgtro','');to.setAttribute('aria-live','polite');tr.appendChild(to);
fl.appendChild(pgs);P.appendChild(rl);P.appendChild(fl);document.body.appendChild(scrim);document.body.appendChild(P);
var cur='main',lang=function(){var f=$('#trFrom'),t=$('#trTo');ll.textContent=f&&t&&f.selectedOptions[0]&&t.selectedOptions[0]?f.selectedOptions[0].textContent+' → '+t.selectedOptions[0].textContent:'Dil'};
var clone=function(box,src){box.textContent='';(Array.isArray(src)?src:[src]).forEach(function(s){if(!s)return;var c=s.cloneNode(true);$$('[id]',c).forEach(function(e){e.removeAttribute('id')});Array.prototype.slice.call(c.childNodes).forEach(function(n){box.appendChild(n)})});if(!box.childNodes.length)box.appendChild(pvgMk('p','hint','Veri bekleniyor…'))};
var go2=function(k){if(k===cur)return;var from=$('[data-pg="'+cur+'"]',pgs),to2=$('[data-pg="'+k+'"]',pgs);if(!to2)return;
if(k==='market')clone(mkb,$('#railMk'));if(k==='wx')clone(wxb,[$('#railWx'),$('#wgPray .wgb')]);if(k==='tr')lang();if(k==='look')pvgSync();
from.classList.add('out');setTimeout(function(){from.hidden=true;from.classList.remove('out');to2.hidden=false;cur=k;pgs.scrollTop=0},150)};
var sz=function(){var r=$('.pvgrl',P);P.style.setProperty('--rh',Math.min(r.scrollHeight+4,innerHeight-150)+'px')};
var setS=function(s,k){P.dataset.s=s;if(s==='full'){if(cur!=='main'){$('[data-pg="'+cur+'"]',pgs).hidden=true;$('[data-pg="main"]',pgs).hidden=false;cur='main'}if(k)go2(k);pvgSync();cb.focus()}else{var e=$('[data-pvq="expand"]',P);if(e)e.focus()}};
var mark=function(){var c=$('#sideNav .nav-i.on'),v=c&&c.dataset.view;$$('[data-pvq="view"]',P).forEach(function(b){b.classList.toggle('on',b.dataset.v===v)})};
var open=function(o,s){if(o){mark();P.hidden=false;scrim.hidden=false;P.dataset.s='rail';sz();setS(s||'rail');btn.setAttribute('aria-expanded','true');if(!s)$('[data-pvq="expand"]',P).focus()}else{P.hidden=true;scrim.hidden=true;btn.setAttribute('aria-expanded','false');btn.focus()}};
btn.addEventListener('click',function(){open(P.hidden)});window.dispatchEvent(new Event('resize'));
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!P.hidden){if(P.dataset.s==='full'&&cur!=='main')go2('main');else open(false)}});
scrim.addEventListener('click',function(){open(false)});
P.addEventListener('click',function(e){var t=e.target.closest('[data-pvq]');if(!t)return;var a=t.dataset.pvq;
if(a==='expand'){setS('full')}
else if(a==='collapse'){setS('rail')}
else if(a==='close')open(false);
else if(a==='search'){open(false);pvgClickCtl('#btnPaletteM')}
else if(a==='view'){open(false);pvgClickCtl('#sideNav [data-view="'+t.dataset.v+'"]')}
else if(a==='refresh'){open(false);pvgClickCtl('#btnRefreshM')}
else if(a==='pg'){if(P.dataset.s==='rail'){setS('full',t.dataset.v)}else go2(t.dataset.v)}
else if(a==='cats'){if(!cl.childNodes.length)pvgCatNames().forEach(function(n,i){var b=pvgMk('button','pvgit pvgsubit',n);b.type='button';b.dataset.pvq='cat';b.dataset.i=i;cl.appendChild(b)});cl.hidden=!cl.hidden;t.classList.toggle('open',!cl.hidden)}
else if(a==='cat'){open(false);pvgPickCat(+t.dataset.i)}
else if(a==='trswap'){pvgClickCtl('#trSwap');lang()}
else if(a==='trgo'){var v=ta.value.trim();if(!v)return;$('#trIn').value=v;to.textContent='Çevriliyor…';pvgClickCtl('#trGo');var n=0,iv=setInterval(function(){var c=$('#trOut').textContent;if(c!=='Çevriliyor…'||++n>66){clearInterval(iv);to.textContent=c}},150)}
else pvgDo(a,t)})}
