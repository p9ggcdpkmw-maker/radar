/* RADAR — js/settings.js (tools/split_app.mjs ile app.js'ten taşındı) */
import {G,H} from './state.js?v=123';
import {$,$$,LS,esc,jget,pv,redrawSparks,toast} from './util.js?v=123';
import {CATS,MT,ORDER,S} from './state.js?v=123';
import {renderFeed} from './feed.js?v=123';
import {wkAll} from './market.js?v=123';
export var mq=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;
export function applyTheme(){var dark=S.theme==='dark'||(S.theme==='auto'&&!!(mq&&mq.matches));
var mode=S.theme==='sepia'?'sepia':(dark?'dark':'light');
document.documentElement.setAttribute('data-theme',mode);
var mt=$('meta[name=theme-color]');if(mt)mt.content=mode==='dark'?'#0B1020':mode==='sepia'?'#F3EAD3':'#FAF7F2';
document.body.classList.toggle('noimg',S.noimg);document.body.classList.toggle('compact',S.dens==='comp');
document.body.classList.toggle('nomotion',S.nomotion);document.body.classList.toggle('ui2',pv('tarama'));document.body.classList.toggle('pvh',pv('haber'));document.body.classList.toggle('pvt',pv('tema'));document.body.classList.toggle('pva',pv('akis'));document.body.classList.toggle('pvs',pv('sekme'));pvFold();document.body.classList.toggle('pvg',pv('cam'));pvGlass();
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
function pvGlass(){if(!pv('cam')||pvGlassDone)return;pvGlassDone=true;
var side=$('.side'),b=document.createElement('button');b.className='pvgtg';b.type='button';b.setAttribute('aria-label','Kenar çubuğunu daralt/genişlet');
var set=function(m){document.body.classList.toggle('pvgmini',m);b.textContent=m?'›':'‹';LS.s('radar_pvg_mini',!!m)};
b.addEventListener('click',function(){set(!document.body.classList.contains('pvgmini'))});
$$('#sideNav .nav-i').forEach(function(n){n.title=(n.lastChild.textContent||'').trim()});
if(side)side.appendChild(b);set(LS.g('radar_pvg_mini',false)===true);pvGlassMenu()}
// Önizleme (cam) menüsü: arama, kategori akordeonu, Görünüm alt sayfası, gece anahtarı. PC'de .side içinde, mobilde RADAR işaretine basınca açılan cam sayfada. Mevcut denetimleri tetikler (yeni ayar/durum yok).
function pvGlassMenu(){var side=$('.side'),nav=$('#sideNav');if(!side||!nav)return;
var mk=function(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
var item=function(act,ic,txt,end){var b=mk('button','pvgit');b.type='button';b.dataset.pva=act;b.appendChild(mk('i',null,ic));b.appendChild(document.createTextNode(txt));if(end)b.appendChild(end);return b};
var seg=function(lbl,key,items){var r=mk('div','pvgrow');r.appendChild(mk('span',null,lbl));var s=mk('div','pvgseg');items.forEach(function(it){var b=mk('button',null,it[1]);b.type='button';b.dataset.pva=key;b.dataset.val=it[0];s.appendChild(b)});r.appendChild(s);return r};
var sw=function(lbl,key){var r=mk('div','pvgrow');r.appendChild(mk('span',null,lbl));var b=mk('button','pvgtgl');b.type='button';b.dataset.pva=key;b.setAttribute('aria-label',lbl);r.appendChild(b);return r};
function build(sheet){var m=mk('div','pvgm'),main=mk('div','pvgmain'),sub=mk('div','pvgsub');sub.hidden=true;
var sr=item('search','🔍','Ara…',mk('kbd',null,'Ctrl K'));sr.classList.add('pvgsr');main.appendChild(sr);
if(sheet){main.appendChild(mk('div','pvgsec','Sekmeler'));$$('#sideNav .nav-i').forEach(function(n){var b=item('view',n.firstChild.textContent,n.lastChild.textContent.trim());b.dataset.v=n.dataset.view;main.appendChild(b)})}
main.appendChild(mk('div','pvgsec','Keşfet'));
var ct=item('cats','📰','Kategoriler',mk('span','pvgch','⌄')),cl=mk('div','pvgcats');cl.hidden=true;main.appendChild(ct);main.appendChild(cl);
main.appendChild(item('look','🎨','Görünüm',mk('span','pvgch','›')));
main.appendChild(item('night','🌙','Gece modu',mk('span','pvgtgl')));
var bk=mk('button','pvgback');bk.type='button';bk.dataset.pva='back';bk.appendChild(mk('span',null,'‹'));bk.appendChild(mk('b',null,'Görünüm'));sub.appendChild(bk);
sub.appendChild(seg('Tema','theme',[['auto','Sistem'],['light','Açık'],['sepia','Sepia'],['dark','Koyu']]));
sub.appendChild(seg('Yoğunluk','dens',[['comf','Rahat'],['comp','Sıkı']]));
sub.appendChild(seg('Yazı','fs',[['90','A−'],['100','A'],['115','A+'],['130','A++']]));
sub.appendChild(sw('Görseller','img'));sub.appendChild(sw('Hareket','motion'));
m.appendChild(main);m.appendChild(sub);return m}
function sync(){$$('.pvgm').forEach(function(m){
$$('[data-pva=theme]',m).forEach(function(b){var o=$('#themeSegSide [data-theme="'+b.dataset.val+'"]');b.classList.toggle('on',!!o&&o.classList.contains('on'))});
$$('[data-pva=dens]',m).forEach(function(b){var o=$('#densSegSide [data-d="'+b.dataset.val+'"]');b.classList.toggle('on',!!o&&o.classList.contains('on'))});
$$('[data-pva=fs]',m).forEach(function(b){b.classList.toggle('on',String(S.fs)===b.dataset.val)});
$$('[data-pva=img]',m).forEach(function(b){b.classList.toggle('on',!S.noimg)});$$('[data-pva=motion]',m).forEach(function(b){b.classList.toggle('on',!S.nomotion)});
var n=$('[data-pva=night] .pvgtgl',m);if(n)n.classList.toggle('on',document.documentElement.getAttribute('data-theme')==='dark')})}
var sheet=mk('div','pvgsheet glass');sheet.id='pvgSheet';sheet.hidden=true;sheet.setAttribute('role','dialog');sheet.setAttribute('aria-label','Menü');
var hd=mk('div','pvghd');hd.appendChild(mk('span','pvglg','📡'));var t=mk('div');t.appendChild(mk('b',null,'RADAR'));t.appendChild(mk('small',null,'akıllı gündem'));hd.appendChild(t);var cx=mk('button','pvgx','✕');cx.type='button';cx.dataset.pva='close';cx.setAttribute('aria-label','Kapat');hd.appendChild(cx);
sheet.appendChild(hd);sheet.appendChild(build(true));var scrim=mk('div','pvgscrim');scrim.id='pvgScrim';scrim.hidden=true;
document.body.appendChild(scrim);document.body.appendChild(sheet);nav.insertAdjacentElement('afterend',build(false));sync();
var open=function(o){sheet.hidden=!o;scrim.hidden=!o;if(o){sync();$$('.pvgm',sheet).forEach(function(m){$('.pvgmain',m).hidden=false;$('.pvgsub',m).hidden=true});var cur=$('#sideNav .nav-i.on');$$('[data-pva=view]',sheet).forEach(function(b){b.classList.toggle('on',!!cur&&cur.dataset.view===b.dataset.v)});cx.focus()}};
var tb=$('.tbrand');if(tb){tb.setAttribute('role','button');tb.tabIndex=0;tb.addEventListener('click',function(){if(document.body.classList.contains('pvg')&&innerWidth<=900)open(sheet.hidden)})}
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!sheet.hidden)open(false);if((e.key==='Enter'||e.key===' ')&&e.target===tb&&document.body.classList.contains('pvg')&&innerWidth<=900){e.preventDefault();open(sheet.hidden)}});
document.addEventListener('click',function(e){if(e.target===scrim){open(false);return}
var t=e.target.closest&&e.target.closest('[data-pva]');if(!t||!document.body.classList.contains('pvg'))return;var m=t.closest('.pvgm'),a=t.dataset.pva,main=m&&$('.pvgmain',m),sub=m&&$('.pvgsub',m),q;
var done=function(){if(!sheet.hidden)open(false)};
if(a==='close')open(false);
else if(a==='search'){done();q=$('#btnPalette');if(q)q.click()}
else if(a==='view'){done();q=$('#sideNav [data-view="'+t.dataset.v+'"]');if(q)q.click()}
else if(a==='cats'){var l=$('.pvgcats',m);if(!l.childNodes.length)$$('#cats .cat').forEach(function(c,i){var b=mk('button','pvgit pvgsubit',Array.prototype.filter.call(c.childNodes,function(n){return n.nodeType===3}).map(function(n){return n.textContent}).join('').trim());b.type='button';b.dataset.pva='cat';b.dataset.i=i;l.appendChild(b)});l.hidden=!l.hidden;t.classList.toggle('open',!l.hidden)}
else if(a==='cat'){done();q=$('#sideNav [data-view="feed"]');if(q)q.click();q=$$('#cats .cat')[+t.dataset.i];if(q)q.click()}
else if(a==='look'){main.hidden=true;sub.hidden=false;sync()}
else if(a==='back'){sub.hidden=true;main.hidden=false}
else if(a==='night'){q=$('#themeSegSide [data-theme="'+(document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark')+'"]');if(q)q.click();requestAnimationFrame(sync)}
else if(a==='theme'){q=$('#themeSegSide [data-theme="'+t.dataset.val+'"]');if(q)q.click();requestAnimationFrame(sync)}
else if(a==='dens'){q=$('#densSegSide [data-d="'+t.dataset.val+'"]');if(q)q.click();requestAnimationFrame(sync)}
else if(a==='fs'){q=$('#fontRange');if(q){q.value=t.dataset.val;q.dispatchEvent(new Event('input',{bubbles:true}))}requestAnimationFrame(sync)}
else if(a==='img'||a==='motion'){q=$(a==='img'?'#swImgSide':'#swMotionSide');if(q)q.click();requestAnimationFrame(sync)}})}
