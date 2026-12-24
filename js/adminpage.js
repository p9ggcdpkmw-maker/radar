/* RADAR — js/adminpage.js: yönetici paneli (admin.html), siteden bağımsız ayrı sayfa. Anahtar (ADMIN_KEY) yalnız bu cihazda (LS radar_admin), her istekte x-admin-key başlığıyla gider.
   Bölümler (alt sekmeler): Özet · Trafik · Ziyaretçiler · İçerik · Sistem. Kullanıcı verisi yalnız esc() ile basılır. Siteye yalnız util.js'i paylaşır. */
import {$, $$, esc, LS, NOTIFY_URL, toast} from './util.js?v=214';
(function(){var m='auto';try{m=JSON.parse(localStorage.getItem('radar_theme_mode')||'"auto"')}catch(e){}var dark=m==='dark'||(m==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-theme',m==='sepia'?'sepia':dark?'dark':'light')})();
var KEY='radar_admin',TAB={home:'🏠 Ana Sayfa',feed:'📰 Tarama',market:'📈 Nabız',radio:'📻 Dalga',scores:'⚽ Saha',saved:'🔖 Kasa',menu:'🧰 Araçlar'};
var SECS=[['ozet','📊 Özet'],['trafik','📈 Trafik'],['ziyaret','👥 Ziyaretçiler'],['icerik','📰 İçerik'],['sistem','🛠 Sistem']];
var DATA=null,OVR=null,PID=LS.g('radar_pres_id',''),SEC=SECS.some(function(x){return x[0]===location.hash.slice(1)})?location.hash.slice(1):'ozet',BUSY=false;

var TC={h:'🏠 Ana Sayfa',f:'📰 Tarama',m:'📈 Nabız',r:'📻 Dalga',s:'⚽ Saha',k:'🔖 Kasa',u:'🧰 Araçlar'},
RF={dr:'Doğrudan / uygulama',gg:'Google',se:'Diğer arama',tg:'Telegram',tw:'X / Twitter',fb:'Facebook',ig:'Instagram',wa:'WhatsApp',yt:'YouTube',rd:'Reddit',li:'LinkedIn',ot:'Diğer site'},
FT={th:'Tema değiştirdi',se:'Arama açtı',ls:'Haberi dinledi',sh:'Paylaştı',sv:'Kaydetti',rp:'Radyo çaldı',mp:'Site haritası',cv:'Çevirici',nm:'Namaz',hv:'Hava',et:'Etkinlik',ks:'Kasa',rm:'Okuma modu',ts:'Kaynak takip/gizle',ed:'Görünüm düzenleme ekranı',kc:'Kaçırdıkların',hf:'Haftanın özeti'};
function dk(s){return Math.round((s||0)/60)}
function call(path,body){return fetch(NOTIFY_URL+'/admin/'+path,{method:'POST',headers:{'x-admin-key':LS.raw(KEY)||'','content-type':'text/plain'},body:JSON.stringify(body||{})})
.then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw{status:r.status,msg:j.error||'hata'};return j})})}
function bars(a,cls){var m=Math.max.apply(null,a.concat([1]));return '<div class="adm-bars">'+a.map(function(v){return '<i class="'+(cls||'')+'" style="height:'+Math.max(3,Math.round(v/m*100))+'%"></i>'}).join('')+'</div>'}
function tally(us,get){var t={};us.forEach(function(u){var v=get(u);if(v==null)return;(Array.isArray(v)?v:[v]).forEach(function(k){if(k!=='')t[k]=(t[k]||0)+1})});return t}
function sorted(t,n){return Object.keys(t).sort(function(a,b){return t[b]-t[a]}).slice(0,n||10)}
function hbars(t,names,n){var ks=sorted(t,n),m=Math.max.apply(null,ks.map(function(k){return t[k]}).concat([1]));
return ks.length?ks.map(function(k){return '<div class="adm-r"><span class="g">'+esc(names&&names[k]||k)+'</span><div class="adm-hb"><u style="width:'+Math.round(t[k]/m*100)+'%"></u></div><span class="v">'+t[k]+'</span></div>'}).join(''):'<p class="adm-m">Henüz veri yok.</p>'}
function dstr(d){return d.slice(6)+'.'+d.slice(4,6)}
function flowTxt(fl){return String(fl||'').split('').map(function(c){return (TC[c]||c).replace(/^\S+ /,'')}).join(' → ')}
function insights(vs,days,tdy){var L=[],tot=days.reduce(function(a,x){return a+x.v},0),w=days.slice(-7),p=days.slice(0,7),sw=w.reduce(function(a,x){return a+x.v},0),sp=p.reduce(function(a,x){return a+x.v},0);
if(!tot)return ['Son 14 günde kayıtlı ziyaretçi yok. Ölçüm yeni başladıysa veriler gün gün birikir.'];
var bs=days.findIndex(function(x){return x.v}),ng=days.length-bs;L.push((bs?'Ölçülen '+ng+' günde':'Son 14 günde')+' toplam '+tot+' günlük ziyaret, günde ortalama '+(Math.round(tot/ng*10)/10)+'. '+(bs?'Artış/azalış karşılaştırması 14 gün veri birikince çıkar.':'Son 7 gün '+sw+', önceki 7 gün '+sp+(sw>sp?' (artıyor)':sw<sp?' (azalıyor)':' (aynı)')+'.'));
var rt=days.reduce(function(a,x){return a+x.ret},0);L.push('Dönenlerin payı %'+Math.round(rt/tot*100)+' (toplamda '+rt+' dönen ziyaret; aynı kişi her gün yeniden sayılır, senin girişlerin de işaretlemediysen içindedir). '+(rt/tot<0.3?'Çoğu ilk kez geliyor: kullanıcıyı geri getiren bir alışkanlık (bildirim, bülten, Telegram) yok ya da henüz etkisiz.':'Geri gelen bir çekirdek kitle var.'));
var rf={};days.forEach(function(x){Object.keys(x.rf||{}).forEach(function(k){rf[k]=(rf[k]||0)+x.rf[k]})});var rk=sorted(rf,1)[0];
if(rk){var rs=Object.keys(rf).reduce(function(a,k){return a+rf[k]},0);L.push('En çok gelen kaynak: '+RF[rk]+' (%'+Math.round(rf[rk]/rs*100)+'). '+(rk==='dr'?'Doğrudan gelenlerin çokluğu paylaşım/arama trafiğinin az olduğunu gösterir; bulunabilirlik (Google, sosyal paylaşım) iyileştirilmeli.':''))}
var n=vs.length;if(n){var avg=vs.reduce(function(a,u){return a+(u.sec||0)},0)/n;L.push('Bugün ortalama kalış '+(Math.round(avg/6)/10)+' dk, bugün '+vs.reduce(function(a,u){return a+(u.op||0)},0)+' haber açıldı'+(n?' (kişi başı '+(Math.round(vs.reduce(function(a,u){return a+(u.op||0)},0)/n*10)/10)+').':'.'));
var fi=tally(vs,function(u){return u.fl?u.fl[0]:null}),fk=sorted(fi,1)[0];if(fk)L.push('En sık ilk bakılan yer: '+(TC[fk]||fk)+'. En çok geçiş: '+(topPairs(vs)[0]||['—'])[0]+'.')}
L.push('Not: ölçümü kapatanlar ve "Do Not Track" açık olanlar görünmez; gerçek ziyaretçi sayısı bunun biraz üstündedir.');return L}
function topPairs(vs){var t={};vs.forEach(function(u){var f=u.fl||'';for(var i=0;i<f.length-1;i++){var k=(TC[f[i]]||f[i]).replace(/^\S+ /,'')+' → '+(TC[f[i+1]]||f[i+1]).replace(/^\S+ /,'');t[k]=(t[k]||0)+1}});return sorted(t,8).map(function(k){return [k,t[k]]})}
/* Dışa aktarma: kimlik yok (ziyaretçiler "Ziyaretçi A, B…"), kişisel veri yok. Markdown rapor + ham JSON. */
function exportData(){var d=DATA,us=d.users.filter(function(u){return u.mark!=='skip'}),vs=us.filter(function(u){return!u.mark}),days=d.days||[],n=vs.length,sum=function(k){return vs.reduce(function(a,u){return a+(u[k]||0)},0)},
rf={},cc={};days.forEach(function(x){Object.keys(x.rf||{}).forEach(function(k){rf[k]=(rf[k]||0)+x.rf[k]});Object.keys(x.c||{}).forEach(function(k){cc[k]=(cc[k]||0)+x.c[k]})});
var nm=function(t,N){var o={};Object.keys(t).forEach(function(k){o[N&&N[k]||k]=t[k]});return o},tb={},sc={},ft={},hc=[],i;
vs.forEach(function(u){Object.keys(u.tab||{}).forEach(function(k){tb[(TAB[k]||k).replace(/^\S+ /,'')]=(tb[(TAB[k]||k).replace(/^\S+ /,'')]||0)+u.tab[k]});Object.keys(u.src||{}).forEach(function(k){sc[k]=(sc[k]||0)+u.src[k]});Object.keys(u.ft||{}).forEach(function(k){ft[FT[k]||k]=(ft[FT[k]||k]||0)+u.ft[k]})});
for(i=0;i<24;i++)hc.push(vs.filter(function(u){return(u.h||0)&(1<<i)}).length);
var dys=tally(vs,function(u){var y=u.dys||0;return y?(y<2?'1 gün':y<4?'2–3 gün':y<8?'4–7 gün':'8+ gün'):null});
return {olusturulma:new Date().toISOString(),gun:d.day,
ozet:{ziyaretci:n,toplam_sn:sum('sec'),ort_kalis_sn:n?Math.round(sum('sec')/n):0,oturum:sum('ses'),acilan_haber:sum('op'),okunan_haber:sum('rd'),kaydedilen:sum('sv'),sonra_oku:sum('lt'),yeni:vs.filter(function(u){return u.fd===d.day}).length,donen:vs.filter(function(u){return u.fd!==d.day}).length,mobil:vs.filter(function(u){return u.dv==='m'}).length,pc:vs.filter(function(u){return u.dv!=='m'}).length},
yorum:insights(vs,days),son_14_gun:days,gelis_kaynagi_14gun:nm(rf,RF),ulke_14gun:cc,bugun_donus:dys,bugun_baslangic:nm(tally(vs,function(u){return u.fl?u.fl[0]:null}),TC),bugun_gecisler:topPairs(vs).reduce(function(o,p){o[p[0]]=p[1];return o},{}),
bugun_sekme_sn:tb,bugun_saatler_TR:hc,bugun_haber_kaynaklari:sc,bugun_ozellikler:ft,kisisellestirme:lyStat(vs),
ziyaretciler:us.slice(0,100).map(function(u,j){return {duzen:u.ly||null,etiket:u.mark==='me'?'Sen':'Ziyaretçi '+String.fromCharCode(65+j%26),cihaz:u.dv==='m'?'mobil':'pc',ulke:u.c||'',yeni:u.fd===d.day,gun_sayisi:u.dys||1,gelis:RF[u.rf]||'',sure_sn:u.sec||0,oturum_sn:u.ss||[],haber:u.op||0,iz:flowTxt(u.fl),sekme_sn:u.tab||{},kaynaklar:u.src||{},ozellikler:nm(u.ft||{},FT)}})}}
function exportMd(E){var L=['# RADAR kullanım raporu — '+E.gun,'','_Anonim ölçüm; kimlik yok. Oluşturulma: '+E.olusturulma+'_','','## Bugün'],o=E.ozet,kv=function(t){var k=Object.keys(t).sort(function(a,b){return t[b]-t[a]});return k.length?k.map(function(x){return '- '+x+': '+t[x]}):['- (veri yok)']};
L.push('- Ziyaretçi: '+o.ziyaretci+' (yeni '+o.yeni+' / dönen '+o.donen+', mobil '+o.mobil+' / PC '+o.pc+')','- Toplam etkin süre: '+Math.round(o.toplam_sn/60)+' dk, ortalama kalış '+Math.round(o.ort_kalis_sn)+' sn, oturum '+o.oturum,'- Açılan haber '+o.acilan_haber+', okunan '+o.okunan_haber+', kaydedilen '+o.kaydedilen+', sonra oku '+o.sonra_oku,'','## Yorum');
E.yorum.forEach(function(x){L.push('- '+x)});
L.push('','## Son 14 gün (gün · ziyaretçi · yeni/dönen · dk · haber)');E.son_14_gun.forEach(function(x){L.push('- '+x.d+' · '+x.v+' · '+x.nw+'/'+x.ret+' · '+Math.round(x.sec/60)+' · '+x.op)});
L.push('','## Nereden geldiler (14 gün)');kv(E.gelis_kaynagi_14gun).forEach(function(x){L.push(x)});L.push('','## Ülke (14 gün)');kv(E.ulke_14gun).forEach(function(x){L.push(x)});
L.push('','## Dönüş (bugünkü ziyaretçiler son 30 günde kaç gün gelmiş)');kv(E.bugun_donus).forEach(function(x){L.push(x)});
L.push('','## Nereden başladılar');kv(E.bugun_baslangic).forEach(function(x){L.push(x)});L.push('','## Geçişler');kv(E.bugun_gecisler).forEach(function(x){L.push(x)});
L.push('','## Sekme süresi (sn)');kv(E.bugun_sekme_sn).forEach(function(x){L.push(x)});L.push('','## Açılan haber kaynakları');kv(E.bugun_haber_kaynaklari).forEach(function(x){L.push(x)});L.push('','## Özellik kullanımı');kv(E.bugun_ozellikler).forEach(function(x){L.push(x)});
var K=E.kisisellestirme;if(K){L.push('','## Kişiselleştirme','- Kişiselleştiren: '+K.kisisellestiren+' / '+K.kisi+', düzenleme ekranını açan: '+K.duzenleme_ekrani_acan+', kelime susturan: '+K.kelime_susturan);Object.keys(K.alanlar).forEach(function(a){var t=K.alanlar[a];if(Object.keys(t).length)L.push('- '+a+': '+Object.keys(t).map(function(x){return x+' '+t[x]}).join(', '))})}
L.push('','## Saat saat (TR, kişi)','- '+E.bugun_saatler_TR.map(function(v,i){return ('0'+i).slice(-2)+':'+v}).join(' '));
L.push('','## Ziyaretçiler');E.ziyaretciler.forEach(function(u){L.push('- **'+u.etiket+'** · '+u.cihaz+(u.ulke?' · '+u.ulke:'')+' · '+(u.yeni?'yeni':'dönen')+' · '+u.gun_sayisi+' gün geldi'+(u.gelis?' · '+u.gelis:'')+' · '+u.sure_sn+' sn · oturum ['+u.oturum_sn.join(', ')+'] · '+u.haber+' haber'+(u.iz?' · iz: '+u.iz:'')+(Object.keys(u.kaynaklar).length?' · kaynak: '+JSON.stringify(u.kaynaklar):'')+(Object.keys(u.ozellikler).length?' · yaptığı: '+JSON.stringify(u.ozellikler):''))});
return L.join('\n')}
function saveFile(name,text,type){var a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type:type}));a.href=u;a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){a.remove();URL.revokeObjectURL(u)},1500)}
function doExport(kind){if(!DATA)return;var E=exportData(),day=E.gun;
if(kind==='json')saveFile('radar-analiz-'+day+'.json',JSON.stringify(E,null,1),'application/json');
else if(kind==='md')saveFile('radar-analiz-'+day+'.md',exportMd(E),'text/markdown');
else{var t=exportMd(E);if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){toast('Rapor kopyalandı, yapıştırıp paylaşabilirsin')},function(){saveFile('radar-analiz-'+day+'.md',t,'text/markdown');toast('Kopyalanamadı, dosya indirildi','warn')});else{saveFile('radar-analiz-'+day+'.md',t,'text/markdown');toast('Dosya indirildi')}}}

function card(t,inner){return '<div class="adm-c"><h3>'+t+'</h3>'+inner+'</div>'}
function ctx(){var d=DATA,us=d.users||[],vs=us.filter(function(u){return!u.mark}),me=us.filter(function(u){return u.mark==='me'}),tb={},hc=[],i;
vs.forEach(function(u){Object.keys(u.tab||{}).forEach(function(k){tb[k]=(tb[k]||0)+u.tab[k]})});
for(i=0;i<24;i++)hc.push(vs.filter(function(u){return(u.h||0)&(1<<i)}).length);
return {d:d,us:us,vs:vs,me:me,n:vs.length,tb:tb,tt:Object.keys(tb).reduce(function(a,k){return a+tb[k]},0)||1,hc:hc,days:d.days||[],sum:function(k){return vs.reduce(function(a,u){return a+(u[k]||0)},0)}}}
function secOzet(C){var n=C.n,tsec=C.sum('sec'),h='';
h+=card('📤 Analizi dışa aktar','<div class="adm-r" style="border:0;gap:6px;flex-wrap:wrap"><button data-adm-exp="copy">📋 Kopyala</button><button data-adm-exp="md">⬇ Rapor (.md)</button><button data-adm-exp="json">⬇ Ham veri (.json)</button></div><p class="adm-m">Kimlik yok: ziyaretçiler Ziyaretçi A, B… diye çıkar.</p>');
h+='<div class="adm-k"><div><small>Ziyaretçi (bugün)</small><b>'+n+'</b></div><div><small>Toplam süre</small><b>'+dk(tsec)+' dk</b></div><div><small>Ort. kalış</small><b>'+(n?Math.round(dk(tsec)/n*10)/10:0)+' dk</b></div><div><small>Açılan haber</small><b>'+C.sum('op')+'</b></div><div><small>Okunan (3 sn+)</small><b>'+C.sum('rd')+'</b></div><div><small>Yeni / dönen</small><b>'+C.vs.filter(function(u){return u.fd===C.d.day}).length+' / '+C.vs.filter(function(u){return u.fd!==C.d.day}).length+'</b></div><div><small>📱 mobil / 🖥 PC</small><b>'+C.vs.filter(function(u){return u.dv==='m'}).length+' / '+C.vs.filter(function(u){return u.dv!=='m'}).length+'</b></div><div><small>Kaydet · sonra oku</small><b>'+C.sum('sv')+' · '+C.sum('lt')+'</b></div></div>';
h+='<div class="admgrid">'+card('💡 Trafik yorumu',insights(C.vs,C.days).map(function(x){return '<p class="adm-m" style="margin:6px 0">• '+esc(x)+'</p>'}).join(''));
if(C.days.length)h+=card('Son 14 gün · ziyaretçi',bars(C.days.map(function(x){return x.v}),'g')+'<div class="adm-ax"><span>'+esc(dstr(C.days[0].d))+'</span><span>'+esc(dstr(C.days[C.days.length-1].d))+'</span></div>');
return h+'</div>'}
function secTrafik(C){var days=C.days,h='<div class="admgrid">';
if(days.length){h+=card('Son 14 gün',bars(days.map(function(x){return x.v}),'g')+'<div class="adm-ax"><span>'+esc(dstr(days[0].d))+'</span><span>'+esc(dstr(days[days.length-1].d))+'</span></div>'
+days.slice().reverse().map(function(x){return '<div class="adm-r"><span class="g">'+esc(dstr(x.d))+'</span><span class="v">'+x.v+' kişi · '+x.nw+' yeni / '+x.ret+' dönen · '+dk(x.sec)+' dk · '+x.op+' haber</span></div>'}).join(''));
var rf={},cc={};days.forEach(function(x){Object.keys(x.rf||{}).forEach(function(k){rf[k]=(rf[k]||0)+x.rf[k]});Object.keys(x.c||{}).forEach(function(k){cc[k]=(cc[k]||0)+x.c[k]})});
h+=card('🌐 Nereden geldiler (14 gün)',hbars(rf,RF,8))+card('🌍 Ülke (14 gün)',hbars(cc,null,8))}
var vs=C.vs,dys=tally(vs,function(u){var y=u.dys||0;return y?(y<2?'1 gün':y<4?'2–3 gün':y<8?'4–7 gün':'8+ gün'):null}),
yst=new Date(Date.now()+3*36e5-864e5).toISOString().slice(0,10).replace(/-/g,''),yd=vs.filter(function(u){return u.ld===yst}).length;
h+=card('🔁 Dönüş (bugünkü ziyaretçiler son 30 günde kaç gün gelmiş)',hbars(dys,null,4)+'<div class="adm-r"><span class="g">Dün de gelenler</span><span class="v">'+yd+'</span></div>');
h+=card('🚪 Nereden başladılar / nereye geçtiler',hbars(tally(vs,function(u){return u.fl?u.fl[0]:null}),TC,7)+'<h3 style="margin-top:10px">Geçişler</h3>'+(topPairs(vs).length?topPairs(vs).map(function(p){return '<div class="adm-r"><span class="g">'+esc(p[0])+'</span><span class="v">'+p[1]+'</span></div>'}).join(''):'<p class="adm-m">Henüz geçiş yok.</p>'));
h+=card('Nereye bakıldı (süre payı)',Object.keys(TAB).filter(function(k){return C.tb[k]}).sort(function(a,b){return C.tb[b]-C.tb[a]}).map(function(k){var p=Math.round(C.tb[k]/C.tt*100);return '<div class="adm-r"><span class="g">'+esc(TAB[k])+'</span><div class="adm-hb"><u style="width:'+p+'%"></u></div><span class="v">%'+p+'</span></div>'}).join('')+(C.tt>1?'':'<p class="adm-m">Henüz veri yok.</p>'));
h+=card('Saat saat (TR)',bars(C.hc)+'<div class="adm-ax"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>');
return h+'</div>'}
function secZiyaret(C){var d=C.d,us=C.us,h='<div class="adm-c"><h3>Ziyaretçiler · ayrıntı ('+us.length+')</h3>';
if(!us.length)h+='<p class="adm-m">Bugün kayıtlı ziyaret yok.</p>';
us.slice(0,60).forEach(function(u,j){var id=esc(u.id),lbl=u.mark==='me'?'👤 Sen':u.mark==='skip'?'🚫 Yok sayıldı':'Ziyaretçi '+String.fromCharCode(65+j%26),
ft2=Object.keys(u.ft||{}).map(function(k){return esc(FT[k]||k)+' ×'+u.ft[k]}).join(', '),sr=Object.keys(u.src||{}).map(function(k){return esc(k)+' ×'+u.src[k]}).join(', '),
tbs=Object.keys(u.tab||{}).sort(function(a,b){return u.tab[b]-u.tab[a]}).map(function(k){return esc((TAB[k]||k).replace(/^\S+ /,''))+' '+u.tab[k]+' sn'}).join(' · ');
h+='<div class="adm-r'+(u.mark==='skip'?' off':'')+'" style="flex-wrap:wrap"><span class="g">'+lbl+' <small>'+(u.dv==='m'?'📱':'🖥')+' '+(u.c?esc(u.c)+' · ':'')+id.slice(0,4)+'</small></span><span class="v">'+u.sec+' sn ('+dk(u.sec)+' dk) · '+(u.op||0)+' haber</span>'
+(u.mark?'<button data-adm="" data-id="'+id+'">Geri al</button>':'<button data-adm="me" data-id="'+id+'">Ben</button><button data-adm="skip" data-id="'+id+'">Yok say</button>')
+'<small class="adm-m" style="flex:0 0 100%;margin:2px 0 0">'+(u.fd===d.day?'yeni':'dönen')+' · '+(u.dys||1)+' gün geldi'+(u.rf?' · '+esc(RF[u.rf]||u.rf):'')+' · '+(u.ses||1)+' oturum'+((u.ss||[]).length?' ('+u.ss.map(function(x){return x+' sn'}).join(', ')+')':'')
+(u.fl?'<br>İz: '+esc(flowTxt(u.fl)):'')+(tbs?'<br>Sekme: '+tbs:'')+(sr?'<br>Kaynak: '+sr:'')+(ft2?'<br>Yaptıkları: '+ft2:'')+(u.ly?'<br>Düzen: '+lyLine(u):'')+'</small></div>'});
if(us.length>60)h+='<p class="adm-m">… +'+(us.length-60)+' kişi daha</p>';
return h+'</div>'}
function ovrList(t,arr,op){return arr&&arr.length?arr.map(function(v){var s=String(v);return '<div class="adm-r"><span class="g" style="word-break:break-all">'+esc(s.length>70?s.slice(0,34)+'…'+s.slice(-30):s)+'</span><button data-ovr-op="'+op+'" data-v="'+esc(s)+'">Geri al</button></div>'}).join(''):'<p class="adm-m">Yok.</p>'}
/* kişiselleştirme istatistiği: istemci özeti (ly) harf kodlarından */
var LYN={t:{h:'Ana Sayfa',f:'Tarama',m:'Nabız',r:'Dalga',s:'Saha',k:'Kasa'},hs:{l:'Canlı maçlar',r:'Radyo',n:'Gündem kaydırıcısı'},hb:{m:'Piyasalar kutusu',t:'Diğer Araçlar kutusu'},hc:{p:'Namaz kartı',e:'Deprem kartı',w:'Hava kartı'},
mr:{b:'BIST 100',u:'Dolar',e:'Euro',g:'Altın',c:'Bitcoin',h:'Ethereum'},tl:{e:'Etkinlikler',c:'Çevirici',b:'Burçlar',m:'Keşfet',k:'Kasa kısayolu'},nt:{s:'Hisseler',c:'Kripto',h:'Isı Haritası'},nc:{v:'Varlıklarım',a:'Piyasa uyarısı',p:'Kuyumcu primi',c:'Çevirici',f:'Portföyüm'},
wg:{w:'Hava',p:'Namaz',a:'Hava Kalitesi',e:'Son Depremler',t:'Çeviri'},fg:{r:'Radyo kartı kapalı',b:'Günün Analizi kapalı',o:'Kategori sırası değişti',t:'Ana Sayfa kutu sırası',v:'Piyasa satır sırası',x:'Kısayol sırası',z:'Kutu boyutu değişti'},p:{h:'Haber',p:'Piyasa',s:'Spor',d:'Sade'}};
var LYT=[['t','Kapatılan sekmeler'],['hs','Gizlenen Ana Sayfa bölümleri'],['hb','Gizlenen Ana Sayfa kutuları'],['hc','Kapatılan bilgi kartları'],['mr','Kapatılan piyasa satırları'],['tl','Kapatılan araç kısayolları'],['nt','Kapatılan Nabız sekmeleri'],['nc','Kapatılan Nabız kartları'],['wg','Kapatılan Araçlar kartları'],['fg','Diğer değişiklikler'],['p','Hazır profil']];
function lyStat(vs){var cu=vs.filter(function(u){return u.ly}),o={kisi:vs.length,kisisellestiren:cu.length,duzenleme_ekrani_acan:vs.filter(function(u){return u.ft&&u.ft.ed}).length,alanlar:{}};
LYT.forEach(function(x){var t={};cu.forEach(function(u){var v=u.ly[x[0]];if(!v)return;String(v).split('').forEach(function(c){var n=LYN[x[0]][c]||c;t[n]=(t[n]||0)+1})});o.alanlar[x[1]]=t});
var sl={},mw=0;cu.forEach(function(u){if(u.ly.sl)sl[u.ly.sl+' haber']=(sl[u.ly.sl+' haber']||0)+1;if(u.ly.mw)mw++});o.alanlar['Kaydırıcı haber sayısı']=sl;o.kelime_susturan=mw;return o}
function lyLine(u){if(!u.ly)return '';return LYT.map(function(x){var v=u.ly[x[0]];return v?esc(x[1])+': '+String(v).split('').map(function(c){return esc(LYN[x[0]][c]||c)}).join(', '):''}).filter(Boolean).join(' · ')+(u.ly.sl?' · kaydırıcı '+u.ly.sl:'')+(u.ly.mw?' · '+u.ly.mw+' kelime susturdu':'')}
function lyCard(vs){var L=lyStat(vs),h='<div class="adm-r"><span class="g">Kişiselleştiren</span><span class="v">'+L.kisisellestiren+' / '+L.kisi+(L.kisi?' (%'+Math.round(L.kisisellestiren/L.kisi*100)+')':'')+'</span></div><div class="adm-r"><span class="g">Düzenleme ekranını açan</span><span class="v">'+L.duzenleme_ekrani_acan+'</span></div><div class="adm-r"><span class="g">Kelime susturan</span><span class="v">'+L.kelime_susturan+'</span></div>';
Object.keys(L.alanlar).forEach(function(k){var t=L.alanlar[k];if(Object.keys(t).length)h+='<h3 style="margin-top:10px">'+esc(k)+'</h3>'+hbars(t,null,8)});
if(!L.kisisellestiren)h+='<p class="adm-m">Henüz kimse bir şeyi kapatmadı/sıralamadı. Veri yeni özellikle birlikte birikmeye başlar.</p>';return h}
function secIcerik(C){var vs=C.vs,sc={},ft={},o=OVR||{hide:[],pin:[],src:[]};
vs.forEach(function(u){Object.keys(u.src||{}).forEach(function(k){sc[k]=(sc[k]||0)+u.src[k]});Object.keys(u.ft||{}).forEach(function(k){ft[k]=(ft[k]||0)+u.ft[k]})});
return '<div class="admgrid">'+card('🎛 Kişiselleştirme (bugün)',lyCard(vs))+card('📰 En çok açılan kaynaklar (bugün)',hbars(sc,null,10))+card('🧩 Özellik kullanımı (bugün, tıklama)',hbars(ft,FT,12))
+card('🙈 Herkesten gizlenen haberler ('+o.hide.length+')',ovrList('',o.hide,'unhide'))+card('📌 Sabitlenen haberler ('+o.pin.length+')',ovrList('',o.pin,'unpin'))+card('🚫 Gizlenen kaynaklar ('+o.src.length+')',ovrList('',o.src,'ushsrc'))
+card('📢 Duyuru bandı (sitenin en üstünde)','<input id="admAnnTx" maxlength="200" placeholder="Örn. Bazı kaynaklar geç güncelleniyor" class="adm-in"><div class="adm-r" style="border:0"><select id="admAnnHr" class="adm-in" style="width:auto"><option value="6">6 saat</option><option value="24" selected>24 saat</option><option value="72">3 gün</option></select><button data-ann="set">Yayınla</button><button data-ann="clear">Kaldır</button></div>')+'</div>'}
function secSistem(C){var hl=C.d.health||{},nw=hl.news;
return '<div class="admgrid">'+card('Sağlık',(nw?'<div class="adm-r"><span class="g">'+(nw.age>240?'⚠️':'✅')+' Haber botu</span><span class="v">'+esc(nw.age<60?nw.age+' dk':Math.round(nw.age/60)+' sa')+' önce · '+nw.items+' haber</span></div><div class="adm-r"><span class="g">🧠 Yapay zekâ çağrısı (son tur)</span><span class="v">Groq '+nw.groq+' · Gemini '+nw.gemini+' · CF '+nw.cf+'</span></div><div class="adm-r"><span class="g">'+(nw.flagged?'⚠️':'✅')+' Kaynaklar</span><span class="v">'+nw.src+(nw.flagged?' · '+nw.flagged+' işaretli (tıklama tuzağı)':'')+'</span></div>':'<div class="adm-r"><span class="g">⚠️ news.json okunamadı</span></div>')
+'<div class="adm-r"><span class="g">'+(hl.wd==null||hl.wd>15?'⚠️':'✅')+' Bekçi (worker)</span><span class="v">'+(hl.wd==null?'—':hl.wd+' dk önce')+'</span></div><div class="adm-r"><span class="g">📲 Telegram kayıtlı sohbet</span><span class="v">'+(hl.chats==null?'—':hl.chats)+'</span></div>')
+card('🔑 Cihazlar','<div id="admDevL"><p class="adm-m">Yükleniyor…</p></div><div class="adm-r" style="border:0"><button data-adm-pair>📲 Başka cihaza ekle</button><button data-adm-revoke="all">Hepsini iptal et</button></div><p class="adm-m" id="admPair"></p>')
+card('Oturum','<button class="adm-out" data-adm-out>Çıkış (anahtarı bu cihazda unut)</button>')+'</div>'}
function nav(){$('#admNav').innerHTML=SECS.map(function(x){return '<a href="#'+x[0]+'" data-sec="'+x[0]+'"'+(x[0]===SEC?' class="on" aria-current="page"':'')+'>'+x[1]+'</a>'}).join('')}
function show(){nav();var b=$('#admBody');if(!LS.raw(KEY)){b.innerHTML=loginHtml();return}
if(!DATA){b.innerHTML='<p class="adm-m">Yükleniyor…</p>';return}
var C=ctx();b.innerHTML=({ozet:secOzet,trafik:secTrafik,ziyaret:secZiyaret,icerik:secIcerik,sistem:secSistem})[SEC](C);
if(SEC==='sistem')devices()}
function loginHtml(){return '<div class="adm-c" style="max-width:460px;margin:30px auto"><h3>🔐 Yönetici girişi</h3><p class="adm-m" style="margin:6px 0 10px">Yönetici anahtarını ya da başka cihazdan aldığın eşleşme kodunu (XXXX-XXXX) yaz. Anahtar yalnız bu cihazda tutulur.</p><input id="admKey" class="adm-in" type="password" autocomplete="off" placeholder="Anahtar ya da XXXX-XXXX"><div class="adm-r" style="border:0"><button data-adm-login>Giriş</button></div></div>'}
function load(){if(BUSY)return Promise.resolve();BUSY=true;return call('stats').then(function(j){DATA=j;BUSY=false;
LS.set('radar_admin_on','1');if(!LS.raw('radar_admin_me')){LS.set('radar_admin_me','1');call('mark',{id:PID,flag:'me'}).then(function(){BUSY=false;return load()},function(){})}
return jget(NOTIFY_URL+'/ovr').then(function(o){OVR=o},function(){})}).then(function(){show()},function(e){BUSY=false;fail(e)})}
function jget(u){return fetch(u).then(function(r){return r.json()})}
function fail(e){if(e&&e.status===401){LS.d(KEY);LS.d('radar_admin_me');LS.s('radar_admin_on',0);DATA=null;toast('Yönetici girişi geçersiz (anahtar değişmiş ya da iptal edilmiş). Yeniden gir.','err');show()}else if(e&&e.status===429)toast('Çok fazla deneme, bir saat sonra dene','err');else if(e&&e.status===503)toast('Worker\'da ADMIN_KEY tanımlı değil','err');else toast('Yönetici verisi alınamadı','err')}
function myId(){var k=LS.raw(KEY)||'';if(!/^[0-9a-f]{48}$/.test(k)||!(window.crypto&&crypto.subtle))return Promise.resolve('');
return crypto.subtle.digest('SHA-256',new TextEncoder().encode(k)).then(function(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return('0'+x.toString(16)).slice(-2)}).join('').slice(0,12)},function(){return ''})}
function devices(){Promise.all([call('devices'),myId()]).then(function(r){var ds=r[0].devices||[],me=r[1],b=$('#admDevL');if(!b)return;
b.innerHTML=ds.length?ds.map(function(d){return '<div class="adm-r"><span class="g">'+esc(d.l||'Cihaz')+(d.id===me?' <small>· bu cihaz</small>':'')+'<small> · '+esc(new Date(d.t).toLocaleDateString('tr-TR'))+'</small></span><button data-adm-revoke="'+esc(d.id)+'">İptal</button></div>'}).join(''):'<p class="adm-m">Eşleşmiş cihaz yok (bu cihaz ana anahtarla giriş yaptı).</p>'}).catch(function(){})}
function label(){var sa=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone,ua=navigator.userAgent;return (sa?'Uygulama':'Tarayıcı')+' · '+(/iPhone|iPad/.test(ua)?'iOS':/Android/.test(ua)?'Android':'PC')}
function redeem(code){fetch(NOTIFY_URL+'/admin/redeem',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({code:code,label:label()})})
.then(function(r){return r.json().then(function(j){if(!r.ok)throw{status:r.status,msg:j.error};return j})})
.then(function(j){LS.set(KEY,j.token);toast('Bu cihaz eklendi');load()}).catch(function(e){toast(e&&e.status===429?'Çok fazla deneme, bir saat sonra dene':'Kod yanlış ya da süresi dolmuş','err')})}
function login(){var k=($('#admKey').value||'').trim();if(!k)return;
if(/^[A-Za-z2-9]{4}[- ]?[A-Za-z2-9]{4}$/.test(k)){redeem(k);return}LS.set(KEY,k);DATA=null;show();load()}
function go(sec){if(!SECS.some(function(x){return x[0]===sec}))return;SEC=sec;try{history.replaceState(null,'','#'+sec)}catch(e){}show();window.scrollTo(0,0)}
document.addEventListener('click',function(e){var t=e.target,b;
if(b=t.closest('[data-sec]')){e.preventDefault();go(b.dataset.sec);return}
if(t.closest('[data-adm-login]')){login();return}
if(t.closest('[data-adm-refresh]')){DATA&&(DATA=null);show();load();return}
if(t.closest('[data-adm-out]')){LS.d(KEY);LS.d('radar_admin_me');LS.s('radar_admin_on',0);DATA=null;show();return}
if(b=t.closest('[data-adm-exp]')){doExport(b.dataset.admExp);return}
if(t.closest('[data-adm-pair]')){call('pair').then(function(j){$('#admPair').textContent='Yeni cihazda yönetici sayfasını aç, şu kodu yaz: '+j.code+' (2 dk geçerli, tek kullanımlık)'}).catch(fail);return}
if(b=t.closest('[data-adm-revoke]')){var all=b.dataset.admRevoke==='all';if(all&&!confirm('Eşleşmiş tüm cihazların erişimi kapansın mı?'))return;call('revoke',{id:b.dataset.admRevoke}).then(function(){toast('İptal edildi');devices()}).catch(fail);return}
if(b=t.closest('[data-ovr-op]')){b.disabled=true;call('ovr',{op:b.dataset.ovrOp,v:b.dataset.v}).then(function(o){OVR=o;show()}).catch(function(x){fail(x);b.disabled=false});return}
if(b=t.closest('[data-ann]')){b.disabled=true;var tx=b.dataset.ann==='set'?$('#admAnnTx').value.trim():'';if(b.dataset.ann==='set'&&!tx){toast('Duyuru metni boş','warn');b.disabled=false;return}
call('announce',{text:tx,hours:+$('#admAnnHr').value}).then(function(){toast(tx?'Duyuru yayında (birkaç dk içinde herkese)':'Duyuru kaldırıldı');b.disabled=false}).catch(function(x){fail(x);b.disabled=false});return}
if(b=t.closest('[data-adm]')){b.disabled=true;call('mark',{id:b.dataset.id,flag:b.dataset.adm}).then(function(){BUSY=false;load()}).catch(function(x){fail(x);b.disabled=false})}});
document.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.id==='admKey')login()});
addEventListener('hashchange',function(){var s=location.hash.slice(1);if(s!==SEC)go(s)});
setInterval(function(){if(!document.hidden&&LS.raw(KEY)&&DATA)load()},60000);
show();if(LS.raw(KEY))load();
