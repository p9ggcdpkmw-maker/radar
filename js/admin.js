/* RADAR — js/admin.js: gizli yönetici paneli (adres sonuna #admin). Anahtar (ADMIN_KEY) yalnız bu cihazda tutulur, her istekte x-admin-key başlığıyla gider.
   Panel: bugünün ziyaretçileri, saat/sekme dağılımı, son günler; ziyaretçi işaretleme (benim / yok say). Kullanıcı verisi yalnız esc() ile basılır. */
import {$, $$, esc, LS, NOTIFY_URL, PV, pv, toast} from './util.js?v=186';
import {openM,renderFeed} from './feed.js?v=186';
import {G} from './state.js?v=186';
var KEY='radar_admin',TAB={feed:'📰 Tarama',market:'📈 Nabız',radio:'📻 Dalga',scores:'⚽ Saha',saved:'🔖 Kasa',menu:'🧰 Araçlar'};
var TC={h:'🏠 Ana Sayfa',f:'📰 Tarama',m:'📈 Nabız',r:'📻 Dalga',s:'⚽ Saha',k:'🔖 Kasa',u:'🧰 Araçlar'},
RF={dr:'Doğrudan / uygulama',gg:'Google',se:'Diğer arama',tg:'Telegram',tw:'X / Twitter',fb:'Facebook',ig:'Instagram',wa:'WhatsApp',yt:'YouTube',rd:'Reddit',li:'LinkedIn',ot:'Diğer site'},
FT={th:'Tema değiştirdi',se:'Arama açtı',ls:'Haberi dinledi',sh:'Paylaştı',sv:'Kaydetti',rp:'Radyo çaldı',mp:'Site haritası',cv:'Çevirici',nm:'Namaz',hv:'Hava',et:'Etkinlik',ks:'Kasa',rm:'Okuma modu',ts:'Kaynak takip/gizle'};
var DATA=null,PID='',BAR=null,INFO=LS.g('radar_admin_info',0)===1,HOOK=false;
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
L.push('Son 14 günde toplam '+tot+' ziyaretçi, günde ortalama '+(Math.round(tot/14*10)/10)+'. Son 7 gün '+sw+', önceki 7 gün '+sp+(sw>sp?' (artıyor)':sw<sp?' (azalıyor)':' (aynı)')+'.');
var rt=days.reduce(function(a,x){return a+x.ret},0);L.push('Dönenlerin payı %'+Math.round(rt/tot*100)+' (toplamda '+rt+' dönen ziyaret). '+(rt/tot<0.3?'Çoğu ilk kez geliyor: kullanıcıyı geri getiren bir alışkanlık (bildirim, bülten, Telegram) yok ya da henüz etkisiz.':'Kitle tekrar tekrar geliyor, bu iyi bir işaret.'));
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
bugun_sekme_sn:tb,bugun_saatler_TR:hc,bugun_haber_kaynaklari:sc,bugun_ozellikler:ft,
ziyaretciler:us.slice(0,100).map(function(u,j){return {etiket:u.mark==='me'?'Sen':'Ziyaretçi '+String.fromCharCode(65+j%26),cihaz:u.dv==='m'?'mobil':'pc',ulke:u.c||'',yeni:u.fd===d.day,gun_sayisi:u.dys||1,gelis:RF[u.rf]||'',sure_sn:u.sec||0,oturum_sn:u.ss||[],haber:u.op||0,iz:flowTxt(u.fl),sekme_sn:u.tab||{},kaynaklar:u.src||{},ozellikler:nm(u.ft||{},FT)}})}}
function exportMd(E){var L=['# RADAR kullanım raporu — '+E.gun,'','_Anonim ölçüm; kimlik yok. Oluşturulma: '+E.olusturulma+'_','','## Bugün'],o=E.ozet,kv=function(t){var k=Object.keys(t).sort(function(a,b){return t[b]-t[a]});return k.length?k.map(function(x){return '- '+x+': '+t[x]}):['- (veri yok)']};
L.push('- Ziyaretçi: '+o.ziyaretci+' (yeni '+o.yeni+' / dönen '+o.donen+', mobil '+o.mobil+' / PC '+o.pc+')','- Toplam etkin süre: '+Math.round(o.toplam_sn/60)+' dk, ortalama kalış '+Math.round(o.ort_kalis_sn)+' sn, oturum '+o.oturum,'- Açılan haber '+o.acilan_haber+', okunan '+o.okunan_haber+', kaydedilen '+o.kaydedilen+', sonra oku '+o.sonra_oku,'','## Yorum');
E.yorum.forEach(function(x){L.push('- '+x)});
L.push('','## Son 14 gün (gün · ziyaretçi · yeni/dönen · dk · haber)');E.son_14_gun.forEach(function(x){L.push('- '+x.d+' · '+x.v+' · '+x.nw+'/'+x.ret+' · '+Math.round(x.sec/60)+' · '+x.op)});
L.push('','## Nereden geldiler (14 gün)');kv(E.gelis_kaynagi_14gun).forEach(function(x){L.push(x)});L.push('','## Ülke (14 gün)');kv(E.ulke_14gun).forEach(function(x){L.push(x)});
L.push('','## Dönüş (bugünkü ziyaretçiler son 30 günde kaç gün gelmiş)');kv(E.bugun_donus).forEach(function(x){L.push(x)});
L.push('','## Nereden başladılar');kv(E.bugun_baslangic).forEach(function(x){L.push(x)});L.push('','## Geçişler');kv(E.bugun_gecisler).forEach(function(x){L.push(x)});
L.push('','## Sekme süresi (sn)');kv(E.bugun_sekme_sn).forEach(function(x){L.push(x)});L.push('','## Açılan haber kaynakları');kv(E.bugun_haber_kaynaklari).forEach(function(x){L.push(x)});L.push('','## Özellik kullanımı');kv(E.bugun_ozellikler).forEach(function(x){L.push(x)});
L.push('','## Saat saat (TR, kişi)','- '+E.bugun_saatler_TR.map(function(v,i){return ('0'+i).slice(-2)+':'+v}).join(' '));
L.push('','## Ziyaretçiler');E.ziyaretciler.forEach(function(u){L.push('- **'+u.etiket+'** · '+u.cihaz+(u.ulke?' · '+u.ulke:'')+' · '+(u.yeni?'yeni':'dönen')+' · '+u.gun_sayisi+' gün geldi'+(u.gelis?' · '+u.gelis:'')+' · '+u.sure_sn+' sn · oturum ['+u.oturum_sn.join(', ')+'] · '+u.haber+' haber'+(u.iz?' · iz: '+u.iz:'')+(Object.keys(u.kaynaklar).length?' · kaynak: '+JSON.stringify(u.kaynaklar):'')+(Object.keys(u.ozellikler).length?' · yaptığı: '+JSON.stringify(u.ozellikler):''))});
return L.join('\n')}
function saveFile(name,text,type){var a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type:type}));a.href=u;a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){a.remove();URL.revokeObjectURL(u)},1500)}
function doExport(kind){if(!DATA)return;var E=exportData(),day=E.gun;
if(kind==='json')saveFile('radar-analiz-'+day+'.json',JSON.stringify(E,null,1),'application/json');
else if(kind==='md')saveFile('radar-analiz-'+day+'.md',exportMd(E),'text/markdown');
else{var t=exportMd(E);if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){toast('Rapor kopyalandı, yapıştırıp paylaşabilirsin')},function(){saveFile('radar-analiz-'+day+'.md',t,'text/markdown');toast('Kopyalanamadı, dosya indirildi','warn')});else{saveFile('radar-analiz-'+day+'.md',t,'text/markdown');toast('Dosya indirildi')}}}
function render(){var d=DATA,us=d.users,vs=us.filter(function(u){return!u.mark}),me=us.filter(function(u){return u.mark==='me'});
var sum=function(k){return vs.reduce(function(a,u){return a+(u[k]||0)},0)},n=vs.length,tsec=sum('sec'),hc=[],i,tb={};
for(i=0;i<24;i++)hc.push(vs.filter(function(u){return(u.h||0)&(1<<i)}).length);
vs.forEach(function(u){Object.keys(u.tab||{}).forEach(function(k){tb[k]=(tb[k]||0)+u.tab[k]})});
var tt=Object.keys(tb).reduce(function(a,k){return a+tb[k]},0)||1;
var hl=d.health||{},nw=hl.news,h='';
if(PV.length)h+='<div class="adm-c"><h3>🧪 Önizlemeler (yalnız bu cihazda)</h3>'+PV.map(function(p){return '<div class="adm-r"><span class="g">'+esc(p[1])+'<small> · '+esc(p[2])+'</small></span><button class="sw mini'+(pv(p[0])?' on':'')+'" data-pv="'+esc(p[0])+'" aria-label="'+esc(p[1])+'"></button></div>'}).join('')+'</div>';
h+='<div class="adm-c"><h3>Sağlık</h3>'
+(nw?'<div class="adm-r"><span class="g">'+(nw.age>240?'⚠️':'✅')+' Haber botu</span><span class="v">'+esc(nw.age<60?nw.age+' dk':Math.round(nw.age/60)+' sa')+' önce · '+nw.items+' haber</span></div><div class="adm-r"><span class="g">🧠 Yapay zekâ çağrısı (son tur)</span><span class="v">Groq '+nw.groq+' · Gemini '+nw.gemini+' · CF '+nw.cf+'</span></div><div class="adm-r"><span class="g">'+(nw.flagged?'⚠️':'✅')+' Kaynaklar</span><span class="v">'+nw.src+(nw.flagged?' · '+nw.flagged+' işaretli (tıklama tuzağı)':'')+'</span></div>':'<div class="adm-r"><span class="g">⚠️ news.json okunamadı</span></div>')
+'<div class="adm-r"><span class="g">'+(hl.wd==null||hl.wd>15?'⚠️':'✅')+' Bekçi (worker)</span><span class="v">'+(hl.wd==null?'—':hl.wd+' dk önce')+'</span></div>'
+'<div class="adm-r"><span class="g">📲 Telegram kayıtlı sohbet</span><span class="v">'+(hl.chats==null?'—':hl.chats)+'</span></div></div>';
h+='<div class="adm-c"><h3>📤 Analizi dışa aktar</h3><div class="adm-r" style="border:0;gap:6px;flex-wrap:wrap"><button data-adm-exp="copy">📋 Kopyala</button><button data-adm-exp="md">⬇ Rapor (.md)</button><button data-adm-exp="json">⬇ Ham veri (.json)</button></div><p class="adm-m">Kimlik yok: ziyaretçiler Ziyaretçi A, B… diye çıkar.</p></div>';
h+='<div class="adm-k"><div><small>Ziyaretçi</small><b>'+n+'</b></div><div><small>Toplam süre</small><b>'+dk(tsec)+' dk</b></div><div><small>Ort. kalış</small><b>'+(n?Math.round(dk(tsec)/n*10)/10:0)+' dk</b></div><div><small>Açılan haber</small><b>'+sum('op')+'</b></div><div><small>Okunan (3 sn+)</small><b>'+sum('rd')+'</b></div><div><small>Yeni / dönen</small><b>'+vs.filter(function(u){return u.fd===d.day}).length+' / '+vs.filter(function(u){return u.fd!==d.day}).length+'</b></div><div><small>📱 mobil / 🖥 PC</small><b>'+vs.filter(function(u){return u.dv==='m'}).length+' / '+vs.filter(function(u){return u.dv!=='m'}).length+'</b></div><div><small>Kaydet · sonra oku</small><b>'+sum('sv')+' · '+sum('lt')+'</b></div></div>';
h+='<div class="adm-c"><h3>Saat saat (TR)</h3>'+bars(hc)+'<div class="adm-ax"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div></div>';
h+='<div class="adm-c"><h3>Nereye bakıldı</h3>'+Object.keys(TAB).filter(function(k){return tb[k]}).sort(function(a,b){return tb[b]-tb[a]}).map(function(k){var p=Math.round(tb[k]/tt*100);return '<div class="adm-r"><span class="g">'+esc(TAB[k])+'</span><div class="adm-hb"><u style="width:'+p+'%"></u></div><span class="v">%'+p+'</span></div>'}).join('')+(tt>1?'':'<p class="adm-m">Henüz veri yok.</p>')+'</div>';
var days=d.days||[],all=vs.concat(me);
h+='<div class="adm-c"><h3>💡 Trafik yorumu</h3>'+insights(vs,days,d).map(function(x){return '<p class="adm-m" style="margin:6px 0">• '+esc(x)+'</p>'}).join('')+'</div>';
if(days.length){var mxv=Math.max.apply(null,days.map(function(x){return x.v}).concat([1]));
h+='<div class="adm-c"><h3>Son 14 gün</h3>'+bars(days.map(function(x){return x.v}),'g')+'<div class="adm-ax"><span>'+esc(dstr(days[0].d))+'</span><span>'+esc(dstr(days[days.length-1].d))+'</span></div>'
+days.slice().reverse().map(function(x){return '<div class="adm-r"><span class="g">'+esc(dstr(x.d))+'</span><span class="v">'+x.v+' kişi · '+x.nw+' yeni / '+x.ret+' dönen · '+dk(x.sec)+' dk · '+x.op+' haber</span></div>'}).join('')+'</div>';
var rf={},cc={};days.forEach(function(x){Object.keys(x.rf||{}).forEach(function(k){rf[k]=(rf[k]||0)+x.rf[k]});Object.keys(x.c||{}).forEach(function(k){cc[k]=(cc[k]||0)+x.c[k]})});
h+='<div class="adm-c"><h3>🌐 Nereden geldiler (14 gün)</h3>'+hbars(rf,RF,8)+'</div><div class="adm-c"><h3>🌍 Ülke (14 gün)</h3>'+hbars(cc,null,8)+'</div>'}
var dys=tally(vs,function(u){var y=u.dys||0;return y?(y<2?'1 gün':y<4?'2–3 gün':y<8?'4–7 gün':'8+ gün'):null});
var yst=new Date(Date.now()+3*36e5-864e5).toISOString().slice(0,10).replace(/-/g,''),yd=vs.filter(function(u){return u.ld===yst}).length;
h+='<div class="adm-c"><h3>🔁 Dönüş (bugünkü ziyaretçiler son 30 günde kaç gün gelmiş)</h3>'+hbars(dys,null,4)+'<div class="adm-r"><span class="g">Dün de gelenler</span><span class="v">'+yd+'</span></div></div>';
var fi=tally(vs,function(u){return u.fl?u.fl[0]:null});
h+='<div class="adm-c"><h3>🚪 Nereden başladılar / nereye geçtiler</h3>'+hbars(fi,TC,7)+'<h3 style="margin-top:10px">Geçişler</h3>'+(topPairs(vs).length?topPairs(vs).map(function(p){return '<div class="adm-r"><span class="g">'+esc(p[0])+'</span><span class="v">'+p[1]+'</span></div>'}).join(''):'<p class="adm-m">Henüz geçiş yok.</p>')+'</div>';
var sc={};vs.forEach(function(u){Object.keys(u.src||{}).forEach(function(k){sc[k]=(sc[k]||0)+u.src[k]})});
h+='<div class="adm-c"><h3>📰 En çok açılan kaynaklar</h3>'+hbars(sc,null,10)+'</div>';
var ft={};vs.forEach(function(u){Object.keys(u.ft||{}).forEach(function(k){ft[k]=(ft[k]||0)+u.ft[k]})});
h+='<div class="adm-c"><h3>🧩 Özellik kullanımı (tıklama)</h3>'+hbars(ft,FT,12)+'</div>';
h+='<div class="adm-c"><h3>Ziyaretçiler · ayrıntı</h3>';
if(!us.length)h+='<p class="adm-m">Bugün kayıtlı ziyaret yok.</p>';
us.slice(0,40).forEach(function(u,j){var id=esc(u.id),lbl=u.mark==='me'?'👤 Sen':u.mark==='skip'?'🚫 Yok sayıldı':'Ziyaretçi '+String.fromCharCode(65+j%26),
ft2=Object.keys(u.ft||{}).map(function(k){return esc(FT[k]||k)+' ×'+u.ft[k]}).join(', '),sr=Object.keys(u.src||{}).map(function(k){return esc(k)+' ×'+u.src[k]}).join(', '),
tbs=Object.keys(u.tab||{}).sort(function(a,b){return u.tab[b]-u.tab[a]}).map(function(k){return esc((TAB[k]||k).replace(/^\S+ /,''))+' '+u.tab[k]+' sn'}).join(' · ');
h+='<div class="adm-r'+(u.mark==='skip'?' off':'')+'" style="flex-wrap:wrap"><span class="g">'+lbl+' <small>'+(u.dv==='m'?'📱':'🖥')+' '+(u.c?esc(u.c)+' · ':'')+id.slice(0,4)+'</small></span><span class="v">'+u.sec+' sn ('+dk(u.sec)+' dk) · '+(u.op||0)+' haber</span>'
+(u.mark?'<button data-adm="" data-id="'+id+'">Geri al</button>':'<button data-adm="me" data-id="'+id+'">Ben</button><button data-adm="skip" data-id="'+id+'">Yok say</button>')
+'<small class="adm-m" style="flex:0 0 100%;margin:2px 0 0">'+(u.fd===d.day?'yeni':'dönen')+' · '+(u.dys||1)+' gün geldi'+(u.rf?' · '+esc(RF[u.rf]||u.rf):'')+' · '+(u.ses||1)+' oturum'+((u.ss||[]).length?' ('+u.ss.map(function(x){return x+' sn'}).join(', ')+')':'')
+(u.fl?'<br>İz: '+esc(flowTxt(u.fl)):'')+(tbs?'<br>Sekme: '+tbs:'')+(sr?'<br>Kaynak: '+sr:'')+(ft2?'<br>Yaptıkları: '+ft2:'')+'</small></div>'});
if(us.length>40)h+='<p class="adm-m">… +'+(us.length-40)+' kişi daha</p>';
h+='</div><div class="adm-c"><h3>🔑 Cihazlar</h3><div id="admDevL"><p class="adm-m">Yükleniyor…</p></div><div class="adm-r" style="border:0"><button data-adm-pair>📲 Başka cihaza ekle</button><button data-adm-revoke="all">Hepsini iptal et</button></div><p class="adm-m" id="admPair"></p></div><div class="adm-c"><h3>📢 Duyuru bandı (sitenin en üstünde)</h3><input id="admAnnTx" maxlength="200" placeholder="Örn. Bazı kaynaklar geç güncelleniyor" class="adm-in"><div class="adm-r" style="border:0"><select id="admAnnHr" class="adm-in" style="width:auto"><option value="6">6 saat</option><option value="24" selected>24 saat</option><option value="72">3 gün</option></select><button data-ann="set">Yayınla</button><button data-ann="clear">Kaldır</button></div></div><button class="adm-out" data-close>Kapat</button><button class="adm-out" data-adm-out>Çıkış (anahtarı bu cihazdan sil)</button>';
$('#admBody').innerHTML=h;devices()}
function myId(){var k=LS.raw(KEY)||'';if(!/^[0-9a-f]{48}$/.test(k)||!(window.crypto&&crypto.subtle))return Promise.resolve('');
return crypto.subtle.digest('SHA-256',new TextEncoder().encode(k)).then(function(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return('0'+x.toString(16)).slice(-2)}).join('').slice(0,12)},function(){return ''})}
function devices(){Promise.all([call('devices'),myId()]).then(function(r){var ds=r[0].devices||[],me=r[1],b=$('#admDevL');if(!b)return;
b.innerHTML=ds.length?ds.map(function(d){return '<div class="adm-r"><span class="g">'+esc(d.l||'Cihaz')+(d.id===me?' <small>· bu cihaz</small>':'')+'<small> · '+esc(new Date(d.t).toLocaleDateString('tr-TR'))+'</small></span><button data-adm-revoke="'+esc(d.id)+'">İptal</button></div>'}).join(''):'<p class="adm-m">Eşleşmiş cihaz yok (bu cihaz ana anahtarla giriş yaptı).</p>'}).catch(function(){})}
function load(){return call('stats').then(function(j){DATA=j;render()})}
function fail(e){if(e&&e.status===401){LS.d(KEY);LS.d('radar_admin_me');adminOff();toast('Yönetici girişi geçersiz (anahtar değişmiş ya da iptal edilmiş). Yeniden gir.','err')}else if(e&&e.status===429)toast('Çok fazla deneme, bir saat sonra dene','err');else if(e&&e.status===503)toast('Worker\'da ADMIN_KEY tanımlı değil','err');else toast('Yönetici verisi alınamadı','err')}
function label(){var sa=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone,ua=navigator.userAgent;return (sa?'Uygulama':'Tarayıcı')+' · '+(/iPhone|iPad/.test(ua)?'iOS':/Android/.test(ua)?'Android':'PC')}
function redeem(code){fetch(NOTIFY_URL+'/admin/redeem',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({code:code,label:label()})})
.then(function(r){return r.json().then(function(j){if(!r.ok)throw{status:r.status,msg:j.error};return j})})
.then(function(j){LS.set(KEY,j.token);toast('Bu cihaz eklendi');adminOpen(PID)}).catch(function(e){toast(e&&e.status===429?'Çok fazla deneme, bir saat sonra dene':'Kod yanlış ya da süresi dolmuş','err')})}
export function adminOpen(presId){PID=presId;
if(!LS.raw(KEY)){var k=prompt('Yönetici anahtarı ya da eşleşme kodu (XXXX-XXXX)');if(!k)return;k=k.trim();
if(/^[A-Za-z2-9]{4}[- ]?[A-Za-z2-9]{4}$/.test(k)){redeem(k);return}LS.set(KEY,k)}
admRow();openM('#mAdmin');$('#admBody').innerHTML='<p class="adm-m">Yükleniyor…</p>';
load().then(function(){LS.set('radar_admin_on','1');adminInit(PID);if(!LS.raw('radar_admin_me')){LS.set('radar_admin_me','1');call('mark',{id:PID,flag:'me'}).then(load,function(){})}}).catch(function(e){fail(e);$('#mAdmin').classList.remove('on');document.body.classList.remove('lock')})}
export function admRow(){var b=$('#admOpen');if(b)b.hidden=!LS.raw(KEY);$$('.admtop').forEach(function(x){x.hidden=!LS.raw(KEY)})}
export function adminBind(){admRow();$('#admBody').addEventListener('click',function(e){
if(e.target.closest('[data-adm-out]')){LS.d(KEY);LS.d('radar_admin_me');adminOff();admRow();$('#mAdmin').classList.remove('on');document.body.classList.remove('lock');return}
if(e.target.closest('[data-close]')){$('#mAdmin').classList.remove('on');document.body.classList.remove('lock');return}
var ex=e.target.closest('[data-adm-exp]');if(ex){doExport(ex.dataset.admExp);return}
if(e.target.closest('[data-adm-pair]')){call('pair').then(function(j){$('#admPair').textContent='Yeni cihazda logoya 5 kez dokun, şu kodu yaz: '+j.code+' (2 dk geçerli, tek kullanımlık)'}).catch(fail);return}
var rv=e.target.closest('[data-adm-revoke]');if(rv){var all=rv.dataset.admRevoke==='all';if(all&&!confirm('Eşleşmiş tüm cihazların erişimi kapansın mı?'))return;call('revoke',{id:rv.dataset.admRevoke}).then(function(){toast('İptal edildi');devices()}).catch(fail);return}
var pb=e.target.closest('[data-pv]');if(pb){var kk='radar_pv_'+pb.dataset.pv;LS.s(kk,pv(pb.dataset.pv)?0:1);pb.classList.toggle('on',pv(pb.dataset.pv));document.dispatchEvent(new Event('radar:pv'));return}
var an=e.target.closest('[data-ann]');
if(an){an.disabled=true;var tx=an.dataset.ann==='set'?$('#admAnnTx').value.trim():'';if(an.dataset.ann==='set'&&!tx){toast('Duyuru metni boş','warn');an.disabled=false;return}
call('announce',{text:tx,hours:+$('#admAnnHr').value}).then(function(){toast(tx?'Duyuru yayında (birkaç dk içinde herkese)':'Duyuru kaldırıldı');load()}).catch(function(x){fail(x);an.disabled=false});return}
var b=e.target.closest('[data-adm]');if(!b)return;b.disabled=true;
call('mark',{id:b.dataset.id,flag:b.dataset.adm}).then(load).catch(function(x){fail(x);b.disabled=false})})}

/* ===== Yönetici modu: siteyi gezerken müdahale. Giriş yapılan cihazda kalıcıdır (radar_admin_on); çıkış çubuktan.
   Her işlem sunucuda anahtarla doğrulanır; burası yalnız arayüzdür. ===== */
function ovr(){return G.OVR||{hide:[],pin:[],src:[]}}
function cls(n){var o=ovr(),c='';if(o.hide.indexOf(n.link)>=0||o.src.indexOf(n.source)>=0)c+=' admh';if(o.pin.indexOf(n.link)>=0)c+=' admp';return c}
function tools(n){var o=ovr(),hid=o.hide.indexOf(n.link)>=0,pin=o.pin.indexOf(n.link)>=0,sh=o.src.indexOf(n.source)>=0,l=esc(n.link),s=esc(n.source||'');
return '<div class="admt" data-admt>'+(INFO?'<small>★'+(n.score||5)+' · '+esc(n.catId||'')+' · '+esc(String(n.source||'').slice(0,16))+'</small>':'')
+'<button data-adm-op="'+(hid?'unhide':'hide')+'" data-v="'+l+'">'+(hid?'↩ Geri getir':'🙈 Gizle')+'</button>'
+'<button data-adm-op="'+(pin?'unpin':'pin')+'" data-v="'+l+'">'+(pin?'📌 Çöz':'📌 Sabitle')+'</button>'
+'<button data-adm-op="'+(sh?'ushsrc':'hsrc')+'" data-v="'+s+'">'+(sh?'↩ Kaynak':'🚫 Kaynak')+'</button></div>'}
function bar(){if(BAR)return;BAR=document.createElement('div');BAR.id='admBar';
BAR.innerHTML='<button data-b="t" aria-label="Yönetici araçları">🛠</button><div class="admm" hidden><button data-b="p">📊 Panel</button><button data-b="i">🏷 Kart bilgisi</button><button data-b="x">🚪 Admin modundan çık</button></div>';
document.body.appendChild(BAR);
BAR.addEventListener('click',function(e){var b=e.target.closest('[data-b]');if(!b)return;var m=BAR.querySelector('.admm');
if(b.dataset.b==='t')m.hidden=!m.hidden;
else if(b.dataset.b==='p'){m.hidden=true;adminOpen(PID)}
else if(b.dataset.b==='i'){INFO=!INFO;LS.s('radar_admin_info',INFO?1:0);m.hidden=true;renderFeed()}
else adminOff()})}
export function adminInit(presId){PID=presId||PID;G.ADM={cls:cls,tools:tools};bar();
if(!HOOK){HOOK=true;document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-adm-op]');
if(b){e.stopPropagation();e.preventDefault();b.disabled=true;
call('ovr',{op:b.dataset.admOp,v:b.dataset.v}).then(function(o){G.OVR=o;renderFeed()}).catch(function(x){fail(x);b.disabled=false});return}
if(e.target.closest&&e.target.closest('[data-admt]')){e.stopPropagation();e.preventDefault()}},true)}
renderFeed()}
export function adminOff(){LS.s('radar_admin_on',0);G.ADM=null;if(BAR){BAR.remove();BAR=null}renderFeed()}
adminBind();
