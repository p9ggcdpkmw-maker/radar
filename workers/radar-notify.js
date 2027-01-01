/* RADAR radar-notify v1 — Binding: RADAR_KV · Secret: TG_TOKEN */
function json(o,s){return new Response(JSON.stringify(o),{status:s||200,headers:{"content-type":"application/json; charset=utf-8","access-control-allow-origin":"*","cache-control":"no-store"}})}
function cors(){return{"access-control-allow-origin":"*","access-control-allow-methods":"POST,GET,OPTIONS","access-control-allow-headers":"*"}}
const SITE="https://p9ggcdpkmw-maker.github.io/radar/";
const SCURL="https://radar-scores.69sygknn4y.workers.dev/scores";
// Aynı hesaptaki worker'a workers.dev üzerinden fetch engelli (Cloudflare 1042): Service binding (MARKET, SCORES) varsa onu kullan.
async function gj(u,env){try{const b=env&&(u.indexOf("radar-market")>=0?env.MARKET:u.indexOf("radar-scores")>=0?env.SCORES:null);
const r=await (b?b.fetch(u,{headers:{"user-agent":"RADAR"}}):fetch(u,{headers:{"user-agent":"RADAR"}}));
if(!r.ok){console.log("gj HTTP",r.status,u.split("?")[0]);return null}return await r.json()}catch(e){console.log("gj hata",u.split("?")[0],String(e));return null}}
// KV list günde 1000 ile sınırlı: çevrimiçi sayısı isolate belleğinde 15 dk tutulur (presN).
let PRES={t:0,n:0};
// Aynı kimlik için son KV yazma zamanı (isolate belleği): <8 dk ise put atlanır (ücretsiz KV yazma kotası).
const PRES_W=new Map();
// Ücretsiz KV list kotası günde 1000 ve tarama (5 dk) 288'ini kullanıyor: çevrimiçi sayısı 15 dk'da bir okunur;
// hata/kota dolunca son bilinen değer döner (başarısız denemede de 15 dk beklenir, kota zorlanmaz).
async function presN(env){if(Date.now()-PRES.t<900000)return PRES.n;PRES.t=Date.now();
try{let n=0,cur,pg=0;const now=Date.now(),pre="u:"+uDay(now)+":";
do{const l=await env.RADAR_KV.list({prefix:pre,cursor:cur});(l.keys||[]).forEach(k=>{if(k.metadata&&now-k.metadata.t<660000)n++});cur=l.list_complete?undefined:l.cursor}while(cur&&++pg<3);PRES.n=n}
catch(e){console.log("presN KV.list hata: "+e.message)}return PRES.n}
// Özet: üst sınır içinde son cümle sonunda kes; cümle sonu yoksa kelimede kes.
function cutSent(s,n){s=String(s||"").replace(/\s+/g," ").trim();if(s.length<=n)return s;
const part=s.slice(0,n),re=/[.!?…](\s|$)/g;let end=-1,m;while((m=re.exec(part)))end=m.index+1;
return end>=60?part.slice(0,end):part.replace(/\s+\S*$/,"")+"…"}
// Buton etiketi: emoji + kısa başlık, toplam ≤28 karakter.
function btnLabel(em,t){t=String(t||"").replace(/\s+/g," ").trim();const max=28-em.length-1;
return em+" "+(t.length>max?t.slice(0,max-1).trim()+"…":t)}
function trlow(s){return String(s||"").toLocaleLowerCase("tr")}
// ---- Faz F: fiyat alarmları (truncgil/radar-market verisi) ----
const MKT="https://radar-market.69sygknn4y.workers.dev/market?g=fx,metal,idx";
// Komuttaki kısa ad → [worker quote anahtarı, görünen ad, birim]
const ASSETS={gram:["Gram Altın","Gram Altın","₺"],ceyrek:["CEYREKALTIN","Çeyrek Altın","₺"],yarim:["YARIMALTIN","Yarım Altın","₺"],
tam:["TAMALTIN","Tam Altın","₺"],cumhuriyet:["CUMHURIYETALTINI","Cumhuriyet Altını","₺"],ata:["ATAALTIN","Ata Altın","₺"],
bilezik:["22 Ayar Bilezik","22 Ayar Bilezik","₺"],has:["Has Altın","Has Altın","₺"],gumus:["Gram Gümüş","Gram Gümüş","₺"],
ons:["Ons Altın","Ons Altın","$"],dolar:["USD/TRY","Dolar","₺"],usd:["USD/TRY","Dolar","₺"],euro:["EUR/TRY","Euro","₺"],eur:["EUR/TRY","Euro","₺"],
sterlin:["GBP/TRY","Sterlin","₺"],gbp:["GBP/TRY","Sterlin","₺"],bist:["BIST 100","BIST 100",""]};
function ascii(s){return trlow(s).replace(/ç/g,"c").replace(/ğ/g,"g").replace(/ı/g,"i").replace(/ö/g,"o").replace(/ş/g,"s").replace(/ü/g,"u")}
// "6000", "6.000", "6.000,50", "50,7" → sayı
function trNum(t){t=String(t||"").trim();if(t.indexOf(",")>=0)t=t.replace(/\./g,"").replace(",",".");else if(/^\d{1,3}(\.\d{3})+$/.test(t))t=t.replace(/\./g,"");const v=parseFloat(t);return isFinite(v)&&v>0?v:null}
function fmtN(v){return Number(v).toLocaleString("tr-TR",{maximumFractionDigits:v<100?2:0})}
async function quotes(env){const d=await gj(MKT,env);const m={};((d&&d.quotes)||[]).forEach(q=>{if(q&&q.k&&isFinite(q.v)&&q.v>0)m[q.k]=q.v});return m}
async function getAlarms(KV,chat){try{return JSON.parse(await KV.get("alarm:"+chat)||"[]")}catch(e){return[]}}
// Asıl zamanlayıcı: GitHub zamanlanmış turları sık atlıyor (28 Kasım'da 3 tur). news.json 3 sa 10 dk'dan eskiyse
// haber botunu workflow_dispatch ile başlat (en fazla 60 dk'da bir). GH_TOKEN yoksa sessizce atlanır.
async function watchdog(env,news){
if(!env.GH_TOKEN||!news||!news.updated)return;
const age=Date.now()-Date.parse(news.updated);if(!(age>190*60e3))return;
const KV=env.RADAR_KV,last=+(await KV.get("wd:last")||0);if(Date.now()-last<60*60e3)return;
await KV.put("wd:last",String(Date.now()));
try{const r=await fetch("https://api.github.com/repos/p9ggcdpkmw-maker/radar/actions/workflows/update-news.yml/dispatches",{method:"POST",
headers:{"authorization":"Bearer "+env.GH_TOKEN,"accept":"application/vnd.github+json","user-agent":"radar-notify","content-type":"application/json"},body:JSON.stringify({ref:"main"})});
console.log("watchdog: haber "+Math.round(age/36e5)+" sa eski, bot başlatıldı → HTTP "+r.status)}catch(e){console.log("watchdog hata: "+e.message)}
// 4 saati aşan gecikme gerçek arıza: sahibine (yalnız TELEGRAM_CHAT) Telegram uyarısı için health.yml'yi çalıştır; 6 saatte bir.
if(age>4*36e5){const la=+(await KV.get("wd:alert")||0);if(Date.now()-la>6*36e5){await KV.put("wd:alert",String(Date.now()));
try{const r2=await fetch("https://api.github.com/repos/p9ggcdpkmw-maker/radar/actions/workflows/health.yml/dispatches",{method:"POST",
headers:{"authorization":"Bearer "+env.GH_TOKEN,"accept":"application/vnd.github+json","user-agent":"radar-notify","content-type":"application/json"},body:JSON.stringify({ref:"main"})});
console.log("watchdog: sahibe sağlık uyarısı → HTTP "+r2.status)}catch(e){console.log("watchdog uyarı hata: "+e.message)}}}}
// Son depremler (AFAD, resmi). Saatler UTC gelir. Bellekte 60 sn önbellek; site /deprem ile okur.
let EQ={t:0,d:[]};
async function quakes(){if(Date.now()-EQ.t<60e3&&EQ.d.length)return EQ.d;
const iso=d=>d.toISOString().slice(0,19),now=new Date();
const u="https://deprem.afad.gov.tr/apiv2/event/filter?start="+iso(new Date(now-24*3600e3))+"&end="+iso(new Date(+now+3600e3))+"&minmag=2&orderby=timedesc&limit=40";
try{const ac=new AbortController(),to=setTimeout(()=>ac.abort(),8000);const r=await fetch(u,{signal:ac.signal,headers:{"user-agent":"Mozilla/5.0"}});clearTimeout(to);
const a=await r.json();if(Array.isArray(a)){EQ={t:Date.now(),d:a.map(x=>({id:String(x.eventID),mag:+x.magnitude,place:x.location||"",prov:x.province||"",depth:+x.depth,t:Date.parse(x.date+"Z")})).filter(x=>isFinite(x.mag)&&isFinite(x.t))}}}catch(e){}
return EQ.d}
// Ezan bildirimi: /ezan <şehir>. Vakitler aladhan (Diyanet yöntemi, method=13); şehir+gün başına bir kez çekilir
// (bellek + KV). Cron 5 dk'da bir döner: vakit girdikten sonraki ilk turda (0-5 dk) tek mesaj.
const EZ_V=[["İmsak","Fajr"],["Öğle","Dhuhr"],["İkindi","Asr"],["Akşam","Maghrib"],["Yatsı","Isha"]];const EZM={};
function trDay(){return new Date(Date.now()+3*3600e3).toISOString().slice(0,10)}
async function ezTimes(env,city){const k="ezt:"+trDay()+":"+city.toLocaleLowerCase("tr");if(EZM[k])return EZM[k];
let t=null;try{t=JSON.parse(await env.RADAR_KV.get(k)||"null")}catch(e){}
if(!t){try{const r=await fetch("https://api.aladhan.com/v1/timingsByCity?city="+encodeURIComponent(city)+"&country=Turkey&method=13");const d=await r.json();
const x=d&&d.data&&d.data.timings;if(x){t={};EZ_V.forEach(v=>t[v[1]]=String(x[v[1]]||"").slice(0,5));await env.RADAR_KV.put(k,JSON.stringify(t),{expirationTtl:172800})}}catch(e){}}
if(t)EZM[k]=t;return t}
async function ezanCheck(env,chat,set){if(!set.ezan)return;const t=await ezTimes(env,set.ezan);if(!t)return;
const now=new Date(Date.now()+3*3600e3),nm=now.getUTCHours()*60+now.getUTCMinutes();
for(const v of EZ_V){const p=String(t[v[1]]||"").split(":"),mm=(+p[0])*60+(+p[1]);if(!isFinite(mm)||nm<mm||nm-mm>=6)continue;
const key=trDay()+"-"+v[1],done=await env.RADAR_KV.get("ezs:"+chat);if(done===key)return;
await env.RADAR_KV.put("ezs:"+chat,key,{expirationTtl:86400});
await fetch("https://api.telegram.org/bot"+env.TG_TOKEN+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},
body:JSON.stringify({chat_id:chat,text:"🕌 "+v[0]+" vakti · "+set.ezan+" "+t[v[1]]+"\nKapatmak için: /ezan"})});return}}
// Sabah bülteni: 08:00-08:30 TR arasında, gün başına bir kez morning-briefing.yml'ı başlat (KV ile çift gönderim yok).
async function briefingKick(env){if(!env.GH_TOKEN)return;const tr=new Date(Date.now()+3*3600e3);if(tr.getUTCHours()!==8||tr.getUTCMinutes()>30)return;
const k="mb:"+tr.toISOString().slice(0,10);if(await env.RADAR_KV.get(k))return;await env.RADAR_KV.put(k,"1",{expirationTtl:172800});
try{const r=await fetch("https://api.github.com/repos/p9ggcdpkmw-maker/radar/actions/workflows/morning-briefing.yml/dispatches",{method:"POST",
headers:{"authorization":"Bearer "+env.GH_TOKEN,"accept":"application/vnd.github+json","user-agent":"radar-notify","content-type":"application/json"},body:JSON.stringify({ref:"main"})});
console.log("sabah bülteni başlatıldı → HTTP "+r.status)}catch(e){console.log("sabah bülteni hata: "+e.message)}}
// Kısa ve Tuhaf yayını: 11:45, 17:45, 19:45, 21:25 ve 00:00 (TR) turunda daily.yml'ı "zamanli" kipinde başlat (yayın 12:00/18:00/20:00/21:40/00:15'te; çalışma hazırlanıp saati bekler, en çok 15 dk erken kabul eder); ne yayınlanacağına oradaki kapı karar verir.
// GitHub 204 vermezse 30 dk boyunca her turda yeniden dener (GitHub'ın kendi zamanlayıcısı yedek).
const KVT="https://api.github.com/repos/p9ggcdpkmw-maker/kisavetuhaf/actions/workflows/daily.yml";
const ghH=env=>({"authorization":"Bearer "+env.GH_TOKEN,"accept":"application/vnd.github+json","user-agent":"radar-notify","content-type":"application/json"});
async function yayinKick(env){if(!env.GH_TOKEN)return;const tr=new Date(Date.now()+3*3600e3),m=tr.getUTCHours()*60+tr.getUTCMinutes();
const s=[705,1065,1185,1285,0].find(x=>m>=x&&m<x+30);if(s===undefined)return;
const k="kvt:"+tr.toISOString().slice(0,10)+":"+s;if(await env.RADAR_KV.get(k))return;
const r=await fetch(KVT+"/dispatches",{method:"POST",headers:ghH(env),body:JSON.stringify({ref:"main",inputs:{mode:"zamanli"}})});
if(r.status===204)await env.RADAR_KV.put(k,"1",{expirationTtl:172800});
await env.RADAR_KV.put("kvt:last",tr.toISOString().slice(0,16)+" HTTP "+r.status);
console.log("yayın başlatma → HTTP "+r.status)}
// Yayın denetimi: yayın saatinden 20 dk sonra o saatin çalışması başarılı mı? Değilse yeniden başlatır ve sahibine (OWNER_CHAT) yazar; 45 dk sonra sonucu bildirir.
// Eksik platform ya da kaydedilemeyen yayın çalışmayı hatalı bitirir; çalışma adının sonu kipidir (daily.yml run-name), rapor gibi işler sayılmaz.
const YAYIN=[[705,720],[1065,1080],[1185,1200],[1285,1300],[0,15]];   // [başlatma, yayın] TR dakikası
const saatTR=x=>String(x/60|0).padStart(2,"0")+":"+String(x%60).padStart(2,"0");
async function yayinDenetle(env){if(!env.GH_TOKEN||!env.OWNER_CHAT||!env.TG_TOKEN)return;const now=Date.now(),tr=new Date(now+3*3600e3),m=tr.getUTCHours()*60+tr.getUTCMinutes();
const y=YAYIN.find(([,h])=>m>=h+20&&m<h+75);if(!y)return;const [s,h]=y,son=m>=h+45,KV=env.RADAR_KV;
const k="kvd:"+tr.toISOString().slice(0,10)+":"+s,d=await KV.get(k);if(d==="ok"||d==="bitti"||(d==="hata"&&!son))return;
const yaz=t=>fetch("https://api.telegram.org/bot"+env.TG_TOKEN+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:String(env.OWNER_CHAT),text:t,disable_web_page_preview:true})});
const bas=new Date(now-(m-s)*60e3-60e3).toISOString().slice(0,19)+"Z";
const r=await fetch(KVT+"/runs?per_page=20&created="+encodeURIComponent(">="+bas),{headers:ghH(env)}).catch(()=>null);
const runs=r&&r.ok?((await r.json()).workflow_runs||[]).filter(x=>/: (zamanli|publish-file)$/.test(x.display_title||"")):[];
const sonuc=runs[0]?(runs[0].status!=="completed"?"suruyor":runs[0].conclusion==="success"?"ok":"hata"):"yok";
if(sonuc==="ok"){await KV.put(k,"ok",{expirationTtl:172800});if(d==="hata")await yaz("✅ Kısa ve Tuhaf: "+saatTR(h)+" yayını yeniden denemede tamamlandı.");return}
if(sonuc==="suruyor"&&m<h+(son?70:40))return;   // bitmesini bekle
await KV.put(k,son?"bitti":"hata",{expirationTtl:172800});
if(son){await yaz("⚠️ Kısa ve Tuhaf: "+saatTR(h)+" yayını hâlâ tamamlanmadı. Claude'a \"yayın çıkmadı\" yaz, baksın.");return}
let b=null;if(sonuc!=="suruyor")b=await fetch(KVT+"/dispatches",{method:"POST",headers:ghH(env),body:JSON.stringify({ref:"main",inputs:{mode:"zamanli"}})}).catch(()=>null);
await yaz("⚠️ Kısa ve Tuhaf: "+saatTR(h)+" yayını tamamlanmadı. "+(sonuc==="suruyor"?"Çalışma hâlâ sürüyor":b&&b.status===204?"Yeniden başlattım":"Yeniden başlatamadım")+", sonucu birazdan yazacağım.")}
// ===== Web Push (telefon bildirimi, Telegram'sız): önemli haber + deprem =====
// Abonelik: psub:<sha256(endpoint) ilk 32> → bilgi KV metadata'sında ({e:endpoint,p:p256dh,a:auth,n:haber,q:deprem}); tek KV.list ile hepsi okunur,
// liste yalnız gönderilecek bir şey varken çekilir. VAPID anahtarı ilk cron turunda burada üretilir (push:vapid), dışarı yalnız açık yarısı çıkar.
// Ücretsiz katman: bir turda en çok 50 dış istek → abone sınırı MAX_PUSH (varsayılan 25).
const te=new TextEncoder();
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64u=s=>Uint8Array.from(atob(String(s).replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
function cat(...a){const o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let i=0;a.forEach(x=>{o.set(x,i);i+=x.length});return o}
let VAPID=null;const VJWT=new Map();
async function vapid(env,make){if(VAPID)return VAPID;const KV=env.RADAR_KV;let v=null;try{v=JSON.parse(await KV.get("push:vapid")||"null")}catch(e){return null}
if(!v&&make){const k=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
v={pub:b64u(await crypto.subtle.exportKey("raw",k.publicKey)),jwk:await crypto.subtle.exportKey("jwk",k.privateKey)};await KV.put("push:vapid",JSON.stringify(v))}
if(v)VAPID=v;return v}
async function vapidAuth(v,origin){const now=Math.floor(Date.now()/1000),c=VJWT.get(origin);if(c&&c.pub===v.pub&&c.exp-now>3600)return c.h;
const exp=now+12*3600,body=b64u(te.encode('{"typ":"JWT","alg":"ES256"}'))+"."+b64u(te.encode(JSON.stringify({aud:origin,exp,sub:SITE})));
const key=await crypto.subtle.importKey("jwk",v.jwk,{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
const h="vapid t="+body+"."+b64u(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},key,te.encode(body)))+", k="+v.pub;VJWT.set(origin,{pub:v.pub,exp,h});return h}
async function hkdf(salt,ikm,info,n){const k=await crypto.subtle.importKey("raw",ikm,"HKDF",false,["deriveBits"]);
return new Uint8Array(await crypto.subtle.deriveBits({name:"HKDF",hash:"SHA-256",salt,info},k,n*8))}
// RFC 8291 (aes128gcm): içerik yalnız abonenin cihazında açılır, itme servisi (Apple/Google) göremez.
async function pushEnc(s,text){const ua=unb64u(s.p),salt=crypto.getRandomValues(new Uint8Array(16));
const kp=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]),as=new Uint8Array(await crypto.subtle.exportKey("raw",kp.publicKey));
const pk=await crypto.subtle.importKey("raw",ua,{name:"ECDH",namedCurve:"P-256"},false,[]);
const ss=new Uint8Array(await crypto.subtle.deriveBits({name:"ECDH",public:pk},kp.privateKey,256));
const ikm=await hkdf(unb64u(s.a),ss,cat(te.encode("WebPush: info\0"),ua,as),32);
const key=await crypto.subtle.importKey("raw",await hkdf(salt,ikm,te.encode("Content-Encoding: aes128gcm\0"),16),"AES-GCM",false,["encrypt"]);
const iv=await hkdf(salt,ikm,te.encode("Content-Encoding: nonce\0"),12);
return cat(salt,new Uint8Array([0,0,16,0,65]),as,new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,cat(te.encode(text),new Uint8Array([2])))))}
// Dönen: HTTP kodu (0 = ağ hatası). 404/410 = abonelik ölmüş, çağıran siler.
async function pushSend(env,s,msg,urgent){const v=await vapid(env);if(!v)return 0;
try{const r=await fetch(s.e,{method:"POST",headers:{authorization:await vapidAuth(v,new URL(s.e).origin),"content-encoding":"aes128gcm","content-type":"application/octet-stream",ttl:urgent?"3600":"14400",urgency:urgent?"high":"normal"},body:await pushEnc(s,JSON.stringify(msg))});
return r.status}catch(e){console.log("push hata: "+e.message);return 0}}
async function pushSubs(KV){const l=await KV.list({prefix:"psub:"});return(l.keys||[]).filter(k=>k.metadata&&k.metadata.e).map(k=>({...k.metadata,key:k.name}))}
async function pushAll(env,kind,msg,urgent){const KV=env.RADAR_KV,subs=(await pushSubs(KV)).filter(s=>s[kind]).slice(0,+env.MAX_PUSH||25);
const st=await Promise.all(subs.map(s=>pushSend(env,s,msg,urgent)));let ok=0;
for(let i=0;i<subs.length;i++){if(st[i]>=200&&st[i]<300)ok++;else if(st[i]===404||st[i]===410)await KV.delete(subs[i].key)}
if(subs.length)console.log("push "+kind+": "+ok+"/"+subs.length+" gönderildi"+(ok<subs.length?" (kodlar "+st.join(",")+")":""));return ok}
async function pushState(KV){try{return JSON.parse(await KV.get("push:st")||"{}")||{}}catch(e){return{}}}
// Deprem: 4.0+ (gece 23-08 yalnız 5.0+). Artçı yağmuruna karşı: bir saat içinde yalnız öncekinden büyük olan bildirilir.
async function pushQuake(env,list){const h=new Date(Date.now()+3*36e5).getUTCHours(),min=h>=23||h<8?5:4,q=list.filter(x=>x.mag>=min).sort((a,b)=>b.mag-a.mag)[0];if(!q)return false;
const KV=env.RADAR_KV,st=await pushState(KV);if(st.eq&&Date.now()-st.eq.t<36e5&&q.mag<=st.eq.m)return false;
st.eq={t:Date.now(),m:q.mag};await KV.put("push:st",JSON.stringify(st));
await pushAll(env,"q",{t:"🌍 Deprem "+q.mag.toFixed(1),b:q.place+" · "+new Date(q.t+3*36e5).toISOString().slice(11,16)+" · derinlik "+Math.round(q.depth)+" km (AFAD)",u:"./?deprem=1",g:"deprem"},true);return true}
// Önemli haber: AI puanı 9+, son 6 saat; 09-22 TR arası, en az 3 saat arayla, günde en çok 3. Yöneticinin gizlediği haber/kaynak gitmez.
async function pushNews(env,news){const tr=new Date(Date.now()+3*36e5),h=tr.getUTCHours();if(h<9||h>=22)return false;
const now=Date.now();let c=((news&&news.items)||[]).filter(i=>i&&i.nid&&i.title&&i.score>=9&&i.catId!=="oyun"&&i.ai&&i.ai.model!=="extractive"&&now-Date.parse(i.pubDate)<6*36e5);if(!c.length)return false;
const KV=env.RADAR_KV,st=await pushState(KV),day=trDay(),N=st.n&&st.n.d===day?st.n:{d:day,c:0,t:(st.n&&st.n.t)||0,ids:(st.n&&st.n.ids)||[]};
if(N.c>=3||now-N.t<3*36e5)return false;
const o=await ovrGet(KV);c=c.filter(i=>N.ids.indexOf(i.nid)<0&&o.hide.indexOf(i.link)<0&&o.src.indexOf(i.source)<0)
.sort((a,b)=>b.score-a.score||((b.other_sources||[]).length-(a.other_sources||[]).length)||Date.parse(b.pubDate)-Date.parse(a.pubDate));
const i=c[0];if(!i)return false;
N.c++;N.t=now;N.ids=N.ids.concat(i.nid).slice(-20);st.n=N;await KV.put("push:st",JSON.stringify(st));
await pushAll(env,"n",{t:"📰 "+cutSent(i.title,110),b:cutSent(i.summary,160)+(i.source?" ("+i.source+")":""),u:"./?v=feed&news="+i.nid,g:"haber"},false);return true}
// Yalnız bilinen itme servisleri (aksi halde Worker keyfi adrese istek atan bir araca dönüşür).
const PUSH_HOST=/^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com)$/;
function cleanSub(d){const s=d&&d.sub,k=s&&s.keys;if(!k||typeof s.endpoint!=="string"||s.endpoint.length>600)return null;
let u;try{u=new URL(s.endpoint)}catch(e){return null}if(u.protocol!=="https:"||u.port||u.username||!PUSH_HOST.test(u.hostname))return null;
if(!/^[\w-]{87}=?$/.test(k.p256dh||"")||!/^[\w-]{22}(==)?$/.test(k.auth||""))return null;
return{e:s.endpoint,p:k.p256dh.replace(/=/g,""),a:k.auth.replace(/=/g,""),n:d.n?1:0,q:d.q?1:0}}
async function pushRoute(req,env,url){const KV=env.RADAR_KV;
if(url.pathname==="/push/key"&&req.method==="GET"){const v=await vapid(env);return v?json({key:v.pub}):json({error:"hazirlaniyor"},503)}
if(url.pathname!=="/push/sub"||req.method!=="POST")return json({error:"endpoint yok"},404);
const d=await readJson(req,2000),s=cleanSub(d);if(!s)return json({error:"abonelik gecersiz"},400);
if(!pairOk(req,PUSH_LIM))return json({error:"cok fazla deneme"},429);
const key="psub:"+(await sha(s.e)).slice(0,32);
if(!s.n&&!s.q){await KV.delete(key);return json({ok:true,off:true})}
const old=(await KV.getWithMetadata(key)).metadata;
if(!old&&(await pushSubs(KV)).length>=(+env.MAX_PUSH||25))return json({error:"kontenjan dolu"},409);
if(JSON.stringify(s).length>1000)return json({error:"abonelik gecersiz"},400);
if(!old||JSON.stringify(old)!==JSON.stringify(s))await KV.put(key,"1",{metadata:s});
if(d.test){const c=await pushSend(env,s,{t:"🔔 RADAR bildirimleri açık",b:"Bu bir deneme. "+(s.n&&s.q?"Önemli haber ve deprem":s.n?"Önemli haber":"Deprem")+" olunca buradan haber vereceğim.",u:"./",g:"deneme"},true);
if(c===404||c===410)await KV.delete(key);return json({ok:c>=200&&c<300,push:c})}
return json({ok:true})}
async function scan(env){
try{await yayinKick(env)}catch(e){console.log("yayın hata: "+e.message)}   // önce yayın: aşağıdaki bir hata saatini kaçırtmasın
try{await yayinDenetle(env)}catch(e){console.log("yayın denetimi hata: "+e.message)}
try{await vapid(env,true)}catch(e){console.log("vapid hata: "+e.message)}
const KV=env.RADAR_KV;
const rawN=await KV.get("seen:news"),rawS=await KV.get("seen:sc");
const firstN=!rawN,firstS=!rawS;
const news=await gj(SITE+"news.json?t="+Date.now());
await watchdog(env,news);
await briefingKick(env);
try{await dailyReport(env)}catch(e){console.log("günlük rapor hata: "+e.message)}
const chats=await chatList(KV);
if(!chats){console.log("chat listesi alınamadı: tarama atlandı, olaylar sonraki turda işlenir");return}
const today=new Date().toISOString().slice(0,10).replace(/-/g,"");
const scF=await gj(SCURL+"?sport=football&date="+today,env);
const scB=await gj(SCURL+"?sport=basketball&date="+today,env);
const scV=await gj(SCURL+"?sport=volleyball&date="+today,env);
let seenN=[];try{seenN=JSON.parse(rawN||"[]")}catch(e){}
const seenSet=new Set(seenN);
const newItems=firstN?[]:(((news&&news.items)||[]).filter(it=>it&&it.link&&!seenSet.has(it.link)));
let seenS={};try{seenS=JSON.parse(rawS||"{}")}catch(e){}
const events=[];
const proc=(d,sport)=>{((d&&d.leagues)||[]).forEach(l=>(l.matches||[]).forEach(m=>{
const sig=m.state+":"+(m.hs==null?"-":m.hs)+":"+(m.as==null?"-":m.as);
const old=seenS[m.id];
if(!firstS&&old&&old!==sig){
if(m.state==="in"&&old.indexOf("pre")===0)events.push({k:"start",m,l,sport});
else if(m.state==="in"&&old.indexOf("in")===0)events.push({k:"goal",m,l,sport});
else if(m.state==="post"&&old.indexOf("in")===0)events.push({k:"end",m,l,sport});}
seenS[m.id]=sig;
// Maça 15 dk kala bir kez "başlıyor" bildirimi (yalnız favori takımı olanlara gider, aşağıda süzülür).
const left=Date.parse(m.start)-Date.now();
if(m.state==="pre"&&left>0&&left<=15*60e3&&!seenS["s:"+m.id]){seenS["s:"+m.id]=Date.now();if(!firstS)events.push({k:"soon",m,l,sport})}}))};
proc(scF,"football");proc(scB,"basketball");proc(scV,"volleyball");
const eqAll=(await quakes()).filter(q=>q.mag>=4&&Date.now()-q.t<30*60e3);let eqNew=[];
if(eqAll.length){let seenE=[];const rawE=await KV.get("seen:eq");try{seenE=JSON.parse(rawE||"[]")}catch(e){}
eqNew=eqAll.filter(q=>seenE.indexOf(q.id)<0);if(eqNew.length)await KV.put("seen:eq",JSON.stringify(seenE.concat(eqNew.map(q=>q.id)).slice(-50)));}
// Aynı turda ikisi birden gitmez (dış istek sınırı): deprem öncelikli, haber sonraki tura kalır.
try{if(!(eqNew.length&&await pushQuake(env,eqNew)))await pushNews(env,news)}catch(e){console.log("push tur hata: "+e.message)}
const hour=new Date(Date.now()+3*3600*1000).getUTCHours();
let Q=null; // piyasa verisi: yalnız bekleyen alarm varsa, turda bir kez çekilir
for(const chat of chats){
let favs=[];try{favs=JSON.parse(await KV.get("favs:"+chat)||"[]")}catch(e){}
let set={};try{set=JSON.parse(await KV.get("set:"+chat)||"{}")}catch(e){}
if(set.off)continue;
await ezanCheck(env,chat,set);
const quiet=set.quiet&&(hour>=23||hour<8);
const alarms=await getAlarms(KV,chat);
if(alarms.some(a=>!a.fired)&&!quiet){if(!Q)Q=await quotes(env);
const hits=alarms.filter(a=>!a.fired&&Q[a.k]!=null&&(a.op===">"?Q[a.k]>=a.v:Q[a.k]<=a.v));
if(hits.length){const snap=hits.map(a=>({a:a,at:Q[a.k]}));
// Tek bildirim: Telegram mesajı kabul edince alarm "fired" işaretlenir ve bir daha gönderilmez.
// Gönderim başarısızsa işaret konmaz: sonraki taramada (5 dk) tekrar denenir. Gönder → işaretle sırası: en kötü durum çift bildirim, kayıp alarm değil.
const t="🔔 Fiyat alarmı\n"+snap.map(h=>"• "+h.a.n+" "+fmtN(h.at)+" "+h.a.u+" → "+(h.a.op===">"?"▲ ":"▼ ")+fmtN(h.a.v)+" "+h.a.u+(h.a.op===">"?" üstüne çıktı":" altına indi")).join("\n")+"\n\nYeni alarm: /alarm gram 6000 · liste: /alarmlar";
const rs=await fetch("https://api.telegram.org/bot"+env.TG_TOKEN+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chat,text:t,disable_web_page_preview:true,reply_markup:{inline_keyboard:[[{text:"📈 Nabız'da aç",url:SITE+"?v=market"}]]}})}).catch(()=>null);
if(rs&&rs.ok){snap.forEach(h=>{h.a.fired=Date.now();h.a.at=h.at});await KV.put("alarm:"+chat,JSON.stringify(alarms))}
else console.log("fiyat alarmı gönderilemedi (HTTP "+(rs?rs.status:0)+"), sonraki taramada tekrar denenecek")}}
const matched=[];
if(set.eq!==false)eqNew.forEach(q=>{const hm=new Date(q.t+3*3600e3).toISOString().slice(11,16);
matched.push({urgent:true,text:"🌍 Deprem M"+q.mag.toFixed(1)+" · "+q.place+" · derinlik "+Math.round(q.depth)+" km · "+hm+" (AFAD)",url:SITE+"?deprem=1",all:SITE+"?deprem=1",btn:"🌍 Son depremler"})});
newItems.forEach(it=>{const hay=trlow(it.title+" "+(it.summary||""));
if(favs.some(f=>(f.t==="src"&&f.id===it.source)||(f.t==="kw"&&hay.indexOf(trlow(f.id))>=0)))
matched.push({text:"📰 "+(it.source||"")+" · "+it.title+"\n"+cutSent(it.summary,320),url:SITE+"?v=feed&news="+encodeURIComponent(it.nid||it.link),btn:btnLabel("📰",it.title),all:SITE+"?v=feed",nid:it.nid||null});});
events.forEach(e=>{const m=e.m;
if(!favs.some(f=>f.t==="team"&&(f.id===m.home||f.id===m.away)))return;
const score=(m.hs==null?"-":m.hs)+"-"+(m.as==null?"-":m.as);
const url=SITE+"?v=scores&match="+encodeURIComponent(m.id)+"&sport="+e.sport+"&date="+today;
const all=SITE+"?v=scores";
if(e.k==="soon")matched.push({text:"⏰ 15 dk sonra: "+m.home+" – "+m.away+" ("+((e.l&&e.l.name)||"")+")",url,all,btn:btnLabel("⏰",m.home+" – "+m.away)});
else if(e.k==="start")matched.push({text:"🔴 Başladı: "+m.home+" – "+m.away,url,all,btn:btnLabel("🔴",m.home+" – "+m.away)});
else if(e.k==="goal")matched.push({text:"⚽ GOL! "+m.home+" "+score+" "+m.away+(m.clock?" ("+m.clock+")":""),url,all,btn:btnLabel("⚽",m.home+" "+score+" "+m.away)});
else matched.push({text:"🏁 Bitti: "+m.home+" "+score+" "+m.away,url,all,btn:btnLabel("🏁",m.home+" "+score+" "+m.away)});});
if(!matched.length)continue;
let q=[];try{q=JSON.parse(await KV.get("queue:"+chat)||"[]")}catch(e){}
q=q.concat(matched).slice(-20);
await KV.put("queue:"+chat,JSON.stringify(q));
if(quiet)continue;
let since=+(await KV.get("qsince:"+chat)||0);
if(!since){since=Date.now();await KV.put("qsince:"+chat,String(since))}
const slot=new Date(Date.now()+3*3600e3).toISOString().slice(0,10)+"-"+hour;
let due=set.digest==="2x"?((hour===8||hour===20)&&set.slot!==slot):set.digest?(Date.now()-since>=30*60*1000):true;
if(matched.some(m=>m.urgent))due=true;
if(due&&set.digest==="2x"){set.slot=slot;await KV.put("set:"+chat,JSON.stringify(set))}
if(!due)continue;
const batch=q.slice(0,set.digest==="2x"?10:5);
const text=batch.map(b=>b.text).join("\n\n").slice(0,3800);
// ≤3 öğe: her birine ayrı buton. >3: tek "Tümünü aç" (hepsi aynı türdeyse o sekmeye).
let allU=batch.every(b=>b.all&&b.all===batch[0].all)?batch[0].all:SITE;
// Hepsi haberse ve kimlikleri varsa: tam o haberlerin listesini aç.
if(batch.every(b=>b.nid))allU=SITE+"?v=feed&news="+batch.map(b=>b.nid).join(",");
const kb={inline_keyboard:batch.length>3?[[{text:"📡 Tümünü RADAR'da aç",url:allU}]]:batch.map(b=>[{text:b.btn||"📡 RADAR'da aç",url:b.url}])};
await fetch("https://api.telegram.org/bot"+env.TG_TOKEN+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chat,text,disable_web_page_preview:true,reply_markup:kb})});
await KV.put("queue:"+chat,JSON.stringify(q.slice(batch.length)));
await KV.delete("qsince:"+chat);}
// KV free tier: günde 1000 yazma. Sadece değişince yaz. İlk çalıştırmada mevcut haberlerle tohumla (yoksa sonraki tur hepsini "yeni" sayar).
const addN=firstN?((news&&news.items)||[]).filter(it=>it&&it.link):newItems;
if(addN.length)await KV.put("seen:news",JSON.stringify(seenN.concat(addN.map(i=>i.link)).slice(-400)));
const ks=Object.keys(seenS);if(ks.length>400){const t={};ks.slice(-400).forEach(k=>t[k]=seenS[k]);seenS=t}
Object.keys(seenS).forEach(k=>{if(k.indexOf("s:")===0&&Date.now()-seenS[k]>864e5)delete seenS[k]});
const outS=JSON.stringify(seenS);if(outS!==rawS)await KV.put("seen:sc",outS);}
// Güvenlik yardımcıları: gövde boyutu sınırı, eşleşme kodu biçimi, favori listesi temizliği.
// Chat listesi: tarama her turda yeniler; KV.list hata verirse son bilinen liste kullanılır, hiç yoksa null.
let CHATS={t:0,l:[]};
async function chatList(KV){try{const l=await KV.list({prefix:"chat:"});CHATS={t:Date.now(),l:(l.keys||[]).map(k=>k.name.slice(5))};return CHATS.l}
catch(e){console.log("chat KV.list hata: "+e.message);return CHATS.t?CHATS.l:null}}
// Yeni kullanıcı kaydı üst sınırı (MAX_CHATS değişkeni, varsayılan 40): her chat taramada ~3 KV okuması yer (günlük 100 bin kota).
// Kayıtlı chat'ler etkilenmez; yazma komutları kayıtsız ve kapasite doluyken reddedilir.
async function regOk(env,KV,chat){if(await KV.get("chat:"+chat))return true;
const n=(CHATS.t&&Date.now()-CHATS.t<600000)?CHATS.l.length:(await chatList(KV)||{length:Infinity}).length;
return n<(+env.MAX_CHATS||40)}
const GATED=/^\/(start|ezan|alarm|alarmsil|ozet|sessiz|durdur|devam|deprem|kopar|sil)(\s|$|@)/i;
// Chat başına dakikada en çok 20 mesaj işlenir (KV yazma kotasını komut yağmuruyla tüketmeyi önler).
const TG_RATE=new Map();
function tgRateOk(chat){const now=Date.now();const a=(TG_RATE.get(chat)||[]).filter(x=>now-x<60000);if(a.length>=20){TG_RATE.set(chat,a);return false}a.push(now);TG_RATE.set(chat,a);
if(TG_RATE.size>2000){for(const[k,v]of TG_RATE){if(!v.some(x=>now-x<60000))TG_RATE.delete(k)}}return true}
// ===== Anonim günlük kullanım ölçümü =====
// İstemci (rastgele kimlik, kişisel veri yok) bu cihazda toplanan günlük sayaçları presence sinyaliyle gönderir. Anahtar u:<TR günü>:<kimlik>,
// değer "1", veri KV metadata'sında (≤1 KB): tek KV.list ile hepsi okunur. Yazma sıklığı eski presence ile aynı (kimlik başına ≤8 dk'da bir).
const U_FT=["th","se","ls","sh","sv","rp","mp","cv","nm","hv","et","ks","rm","ts","ed","kc","hf"];
const U_TABS=["feed","market","radio","scores","saved","menu","home"],U_CATS=["gundem","ekonomi","teknoloji","bilim","dunya","yasam","oyun","burc"];
function uDay(ms){return new Date((ms||Date.now())+3*36e5).toISOString().slice(0,10).replace(/-/g,"")}
function unum(v,max){v=Math.floor(+v);return isFinite(v)&&v>0?Math.min(v,max):0}
function cleanStat(st){const o={};if(!st||typeof st!=="object")return o;
o.sec=unum(st.sec,86400);o.ses=unum(st.ses,200);o.op=unum(st.op,5000);o.rd=unum(st.rd,5000);o.sv=unum(st.sv,2000);o.lt=unum(st.lt,2000);o.pd=unum(st.pd,500);o.h=unum(st.h,16777215);
const tab={};U_TABS.forEach(k=>{const v=unum(st.tab&&st.tab[k],86400);if(v)tab[k]=v});o.tab=tab;
const cat={};U_CATS.forEach(k=>{const v=unum(st.cat&&st.cat[k],5000);if(v)cat[k]=v});o.cat=cat;
o.fd=/^\d{8}$/.test(String(st.fd||""))?String(st.fd):"";o.dv=st.dv==="m"?"m":"d";
o.ss=Array.isArray(st.ss)?st.ss.slice(-6).map(v=>unum(v,86400)):[];
o.fl=/^[hfmrsku]{1,40}$/.test(String(st.fl||""))?String(st.fl):"";
o.rf=/^(dr|gg|se|tg|tw|fb|ig|wa|yt|rd|li|ot)$/.test(String(st.rf||""))?String(st.rf):"";
const src={};if(st.src&&typeof st.src==="object")Object.keys(st.src).slice(0,6).forEach(k=>{const n=String(k).replace(/[^\wğüşıöçĞÜŞİÖÇ .\-]/g,"").slice(0,18).trim(),v=unum(st.src[k],5000);if(n&&v)src[n]=v});o.src=src;
const ft={};if(st.ft&&typeof st.ft==="object")U_FT.forEach(k=>{const v=unum(st.ft[k],5000);if(v)ft[k]=v});o.ft=ft;
o.dys=unum(st.dys,31);o.ld=/^\d{8}$/.test(String(st.ld||""))?String(st.ld):"";
if(Object.prototype.hasOwnProperty.call(st,"ly"))o.lyr=1;   // istemci özeti gönderdi (boşsa = ayarlar sıfırlandı)
// kişiselleştirme özeti: yalnız küçük harf kodları (hangi sekme/bölüm kapalı), sayılar ve profil harfi
if(st.ly&&typeof st.ly==="object"){const ly={};["t","hs","hb","hc","mr","tl","nt","nc","wg","fg"].forEach(k=>{const v=String(st.ly[k]||"");if(/^[a-z]{1,10}$/.test(v))ly[k]=v});
const sl=+st.ly.sl;if(sl===3||sl===8)ly.sl=sl;const mw=unum(st.ly.mw,20);if(mw)ly.mw=mw;if(/^[a-z]$/.test(String(st.ly.p||"")))ly.p=String(st.ly.p);if(Object.keys(ly).length)o.ly=ly}
return o}
function mergeStat(a,b){const o={};["sec","ses","op","rd","sv","lt","pd"].forEach(k=>o[k]=Math.max(a[k]||0,b[k]||0));o.h=(a.h||0)|(b.h||0);
o.tab={};U_TABS.forEach(k=>{const v=Math.max(a.tab&&a.tab[k]||0,b.tab&&b.tab[k]||0);if(v)o.tab[k]=v});
o.cat={};U_CATS.forEach(k=>{const v=Math.max(a.cat&&a.cat[k]||0,b.cat&&b.cat[k]||0);if(v)o.cat[k]=v});
o.fd=(a.fd&&b.fd)?(a.fd<b.fd?a.fd:b.fd):(a.fd||b.fd||"");o.dv=b.dv||a.dv;
o.ss=((b.ss||[]).length>=(a.ss||[]).length?b.ss:a.ss)||[];o.fl=((b.fl||"").length>=(a.fl||"").length?b.fl:a.fl)||"";o.rf=a.rf||b.rf||"";
o.src={};[a.src||{},b.src||{}].forEach(x=>Object.keys(x).forEach(k=>{o.src[k]=Math.max(o.src[k]||0,x[k])}));
o.ft={};U_FT.forEach(k=>{const v=Math.max(a.ft&&a.ft[k]||0,b.ft&&b.ft[k]||0);if(v)o.ft[k]=v});
o.dys=Math.max(a.dys||0,b.dys||0);o.ld=a.ld||b.ld||"";o.c=a.c||b.c||"";o.ly=b.lyr?b.ly:(b.ly||a.ly);if(!o.ly)delete o.ly;return o}
async function presWrite(env,id,st,country){const KV=env.RADAR_KV,key="u:"+uDay()+":"+id;let old=null;
try{const r=await KV.getWithMetadata(key);old=r&&r.metadata}catch(e){}
const nw=cleanStat(st);const m=old&&old.t?mergeStat(old,nw):nw;delete m.lyr;m.t=Date.now();
if(/^[A-Z]{2}$/.test(String(country||"")))m.c=String(country);else if(old&&old.c)m.c=old.c;
// KV metadata sınırı 1 KB: sığmazsa en az değerli alanları sırayla at
for(const k of ["src","cat","ft","fl","ly"]){if(JSON.stringify(m).length<=950)break;if(k==="ly")delete m.ly;else m[k]=k==="fl"?"":{}}
await KV.put(key,"1",{expirationTtl:35*86400,metadata:m})}
async function getMarks(KV){try{const m=JSON.parse(await KV.get("adm:marks")||"{}");return m&&typeof m==="object"?m:{}}catch(e){return{}}}
async function dayUsersRaw(KV,day){const out=[];let cur,pg=0;
do{const l=await KV.list({prefix:"u:"+day+":",cursor:cur});(l.keys||[]).forEach(k=>{if(k.metadata)out.push({...k.metadata,id:k.name.split(":")[2]})});cur=l.list_complete?undefined:l.cursor}while(cur&&++pg<3);return out}
// Yönetici işaretleri: "me" = benim cihazım (raporda "Sen"), "skip" = yok say (test/bot). İstemci kendini işaretleyemez.
function applyMarks(us,marks){return us.filter(u=>marks[u.id]!=="skip").map(u=>({...u,me:marks[u.id]==="me"?1:0}))}
async function dayUsers(KV,day){return applyMarks(await dayUsersRaw(KV,day),await getMarks(KV))}
const TAB_N={home:"Ana Sayfa",feed:"Tarama",market:"Nabız",radio:"Dalga",scores:"Saha",saved:"Kasa",menu:"Araçlar"},CAT_N={gundem:"Gündem",ekonomi:"Ekonomi",teknoloji:"Teknoloji",bilim:"Bilim",dunya:"Dünya",yasam:"Yaşam",oyun:"Oyun",burc:"Burç"};
const AYLAR=["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const dk=s=>Math.round((s||0)/60);
function hrRange(h){let a=-1,b=-1;for(let i=0;i<24;i++)if(h&(1<<i)){if(a<0)a=i;b=i}return a<0?"—":String(a).padStart(2,"0")+":00–"+String((b+1)%24).padStart(2,"0")+":00"}
function dlt(a,b){return b==null?"":a>b?" ▲"+(a-b):a<b?" ▼"+(b-a):" ="}
function topKV(us,key,names,n){const t={};us.forEach(u=>Object.entries(u[key]||{}).forEach(([k,v])=>t[k]=(t[k]||0)+v));return Object.entries(t).sort((x,y)=>y[1]-x[1]).slice(0,n).map(([k,v])=>[names[k]||k,v])}
// Rapor metni (saf fonksiyon): kimlikler gösterilmez, ziyaretçiler A, B, C… diye anonim etiketlenir; "ben" ayrı satırda.
function reportText(day,us,prev,partial){const me=us.filter(u=>u.me),vs=us.filter(u=>!u.me).sort((a,b)=>(b.sec||0)-(a.sec||0));const L=[];
L.push("📊 RADAR günlük rapor · "+(+day.slice(6,8))+" "+AYLAR[+day.slice(4,6)-1]+(partial?" (gün içi)":""));
if(!us.length){L.push("Bugün kayıtlı ziyaret yok.");return L.join("\n")}
const sum=k=>vs.reduce((a,u)=>a+(u[k]||0),0),n=vs.length,tsec=sum("sec"),nw=vs.filter(u=>u.fd===day).length,mob=vs.filter(u=>u.dv==="m").length;
if(n){L.push("👥 Ziyaretçi: "+n+dlt(n,prev&&prev.v)+" (yeni "+nw+" · dönen "+(n-nw)+") · mobil "+mob+" · PC "+(n-mob));
L.push("⏱ Toplam "+dk(tsec)+" dk"+dlt(dk(tsec),prev&&prev.m)+" · ortalama "+dk(tsec/n)+" dk · en uzun "+dk(Math.max(...vs.map(u=>u.sec||0)))+" dk · oturum "+sum("ses"));
L.push("📰 Haber açılan "+sum("op")+dlt(sum("op"),prev&&prev.o)+" · okunan "+sum("rd")+" · kaydedilen "+sum("sv")+" · sonra oku "+sum("lt")+" · podcast "+sum("pd"));
const tb=topKV(vs,"tab",TAB_N,3).map(([k,v])=>k+" "+dk(v)+" dk");if(tb.length)L.push("🧭 En çok bakılan: "+tb.join(" · "));
const ct=topKV(vs,"cat",CAT_N,3).map(([k,v])=>k+" "+v);if(ct.length)L.push("🏷 Kategoriler: "+ct.join(" · "));
const RF={dr:"Doğrudan",gg:"Google",se:"Arama",tg:"Telegram",tw:"X/Twitter",fb:"Facebook",ig:"Instagram",wa:"WhatsApp",yt:"YouTube",rd:"Reddit",li:"LinkedIn",ot:"Diğer"},rfc={},cc={};
vs.forEach(u=>{if(u.rf)rfc[u.rf]=(rfc[u.rf]||0)+1;if(u.c)cc[u.c]=(cc[u.c]||0)+1});
const rl=Object.entries(rfc).sort((x,y)=>y[1]-x[1]).slice(0,4).map(([k,v])=>(RF[k]||k)+" "+v),cl=Object.entries(cc).sort((x,y)=>y[1]-x[1]).slice(0,4).map(([k,v])=>k+" "+v);
if(rl.length)L.push("🌐 Geldikleri yer: "+rl.join(" · "));if(cl.length)L.push("🌍 Ülke: "+cl.join(" · "));
const hc=Array(24).fill(0);vs.forEach(u=>{for(let i=0;i<24;i++)if((u.h||0)&(1<<i))hc[i]++});const mx=Math.max(...hc);
if(mx>0){const hh=hc.indexOf(mx);L.push("🕒 En yoğun saat: "+String(hh).padStart(2,"0")+":00 ("+mx+" kişi)")}}
else L.push("👥 Ziyaretçi yok (yalnız sen)");
if(me.length){const t=me.reduce((a,u)=>a+(u.sec||0),0),o=me.reduce((a,u)=>a+(u.op||0),0),ss=me.reduce((a,u)=>a+(u.ses||0),0),h=me.reduce((a,u)=>a|(u.h||0),0);
L.push("👤 Sen: "+dk(t)+" dk · "+o+" haber · "+ss+" oturum · "+hrRange(h))}
if(n){L.push("");L.push("Ziyaretçiler:");
vs.slice(0,8).forEach((u,i)=>L.push(String.fromCharCode(65+i)+" · "+(u.dv==="m"?"mobil":"PC")+" · "+dk(u.sec)+" dk · "+(u.op||0)+" haber · "+(u.fd===day?"yeni":"dönen")+" · "+hrRange(u.h)));
if(n>8)L.push("… +"+(n-8)+" kişi daha")}
return L.join("\n")}
// Günlük rapor: TR 23:50'den sonra bir kez (gönderim başarılıysa işaretlenir; başarısızsa sonraki taramada tekrar). Alıcı yalnız OWNER_CHAT.
async function dailyReport(env,force){if(!env.OWNER_CHAT||!env.TG_TOKEN)return null;
const now=Date.now(),tr=new Date(now+3*36e5),day=uDay(now);
if(!force&&!(tr.getUTCHours()===23&&tr.getUTCMinutes()>=50))return null;
const KV=env.RADAR_KV;if(!force&&await KV.get("rep:"+day))return null;
const us=await dayUsers(KV,day);let prev=null;try{prev=JSON.parse(await KV.get("rep:"+uDay(now-864e5))||"null")}catch(e){}
const text=reportText(day,us,prev,!!force);
const r=await fetch("https://api.telegram.org/bot"+env.TG_TOKEN+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:String(env.OWNER_CHAT),text:text.slice(0,4000),disable_web_page_preview:true})}).catch(()=>null);
if(r&&r.ok&&!force){const vs=us.filter(u=>!u.me);
try{await KV.put("agg:"+day,"1",{expirationTtl:60*864e5,metadata:{v:vs.length,sec:vs.reduce((a,u)=>a+(u.sec||0),0),op:vs.reduce((a,u)=>a+(u.op||0),0),rd:vs.reduce((a,u)=>a+(u.rd||0),0),ses:vs.reduce((a,u)=>a+(u.ses||0),0),mob:vs.filter(u=>u.dv==="m").length,nw:vs.filter(u=>u.fd===day).length}})}catch(e){}
await KV.put("rep:"+day,JSON.stringify({v:vs.length,m:dk(vs.reduce((a,u)=>a+(u.sec||0),0)),o:vs.reduce((a,u)=>a+(u.op||0),0)}),{expirationTtl:4*864e5})}
return text}
// ===== Yönetici (ADMIN_KEY gizli anahtar; başlıkta x-admin-key). Yanlış anahtar: IP başına saatte 10 deneme. =====
const ADM_FAIL=new Map();
// Cihaz belirteci: eşleşme koduyla (2 dk, tek kullanımlık) verilir; ana anahtar cihaza hiç geçmez, belirteç tek tek iptal edilebilir (adm:tok:<sha256>, 180 gün).
async function sha(s){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
const PAIR_AB="ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function pairCode(){const a=crypto.getRandomValues(new Uint8Array(8));return[...a].map(x=>PAIR_AB[x%PAIR_AB.length]).join("")}
function tokNew(){return[...crypto.getRandomValues(new Uint8Array(24))].map(x=>x.toString(16).padStart(2,"0")).join("")}
function ipFail(req){const ip=req.headers.get("cf-connecting-ip")||"?",now=Date.now();let f=ADM_FAIL.get(ip);
if(!f||now-f.t>3600e3){f={t:now,n:0};ADM_FAIL.set(ip,f)}
if(ADM_FAIL.size>1000){for(const[a,v]of ADM_FAIL){if(now-v.t>3600e3)ADM_FAIL.delete(a)}}return f}
async function adminCheck(req,env,KV){const k=env.ADMIN_KEY;if(!k||k.length<12)return 503;
const f=ipFail(req);if(f.n>=10)return 429;
const g=req.headers.get("x-admin-key")||"";let d=g.length^k.length;for(let i=0;i<k.length;i++)d|=(g.charCodeAt(i)||0)^k.charCodeAt(i);
if(d===0)return 200;
if(/^[0-9a-f]{48}$/.test(g)){try{const fp=await KV.get("adm:tok:"+await sha(g));if(fp&&fp===(await sha(k)).slice(0,16))return 200}catch(e){}}
f.n++;return 401}
// Son N günün özeti (canlı hesap: u:<gün>:* anahtarlarından; Telegram raporuna bağlı değil). İşaretliler ("ben"/"yok say") hariç.
async function daysAgg(KV,marks,n){const out=[],now=Date.now();
for(let i=n-1;i>=0;i--){const d=uDay(now-i*864e5);let us=[];try{us=(await dayUsersRaw(KV,d)).filter(u=>!marks[u.id])}catch(e){}
const a={d,v:us.length,sec:0,op:0,rd:0,ses:0,mob:0,nw:0,ret:0,rf:{},c:{}};
us.forEach(u=>{a.sec+=u.sec||0;a.op+=u.op||0;a.rd+=u.rd||0;a.ses+=u.ses||0;if(u.dv==="m")a.mob++;if(u.fd===d)a.nw++;else a.ret++;
if(u.rf)a.rf[u.rf]=(a.rf[u.rf]||0)+1;if(u.c)a.c[u.c]=(a.c[u.c]||0)+1});out.push(a)}
return out}
async function adminStats(KV){const day=uDay(),marks=await getMarks(KV);
const users=(await dayUsersRaw(KV,day)).map(u=>({...u,mark:marks[u.id]||""})).sort((a,b)=>(b.sec||0)-(a.sec||0));
const hist=[];try{const l=await KV.list({prefix:"agg:"});(l.keys||[]).forEach(k=>{if(k.metadata)hist.push({d:k.name.slice(4),...k.metadata})});hist.sort((a,b)=>a.d<b.d?-1:1)}catch(e){}
return{day,users,hist:hist.slice(-30),days:await daysAgg(KV,marks,14),health:await adminHealth(KV)}}
// Sağlık kartı: yayındaki news.json'un yaşı + bot sayaçları, bekçi (wd:last) ve kayıtlı sohbet sayısı. Her parça ayrı try: biri düşse kalanı gelir.
async function adminHealth(KV){const h={};
try{const r=await fetch(SITE+"news.json",{cf:{cacheTtl:300}});const d=await r.json();const m=d.meta||{};
h.news={updated:d.updated||"",age:Math.round((Date.now()-Date.parse(d.updated||0))/60000),items:m.item_count||0,groq:m.groq_calls||0,gemini:m.gemini_calls||0,cf:m.cf_calls||0,src:(d.sources||[]).length,flagged:(d.sources||[]).filter(x=>x.flag).length}}catch(e){h.news=null}
try{const w=+(await KV.get("wd:last")||0);h.wd=w?Math.round((Date.now()-w)/60000):null}catch(e){h.wd=null}
try{const l=await KV.list({prefix:"chat:"});h.chats=(l.keys||[]).length}catch(e){h.chats=null}
return h}
// Duyuru bandı: yönetici yazar (adm:ann, süreli), herkes okur (GET /ann; isolate'ta 60 sn önbellek: KV okuması kotayı yemesin).
// Müdahaleler (adm:ovr): herkesten gizlenen haberler (hide), sabitlenenler (pin), gizlenen kaynaklar (src). Herkes GET /ovr ile okur (60 sn önbellek).
let OVR={t:0,v:null};
const OVR_CAP={hide:300,pin:20,src:50};
async function ovrGet(KV){if(OVR.v&&Date.now()-OVR.t<60000)return OVR.v;let v={hide:[],pin:[],src:[]};
try{const r=JSON.parse(await KV.get("adm:ovr")||"null");if(r&&typeof r==="object")["hide","pin","src"].forEach(k=>{if(Array.isArray(r[k]))v[k]=r[k].filter(x=>typeof x==="string").slice(-OVR_CAP[k])})}catch(e){}
OVR={t:Date.now(),v};return v}
function ovrApply(o,op,val){const M={hide:["hide",1],unhide:["hide",0],pin:["pin",1],unpin:["pin",0],hsrc:["src",1],ushsrc:["src",0]}[op];if(!M)return false;
if(typeof val!=="string"||!val||val.length>(M[0]==="src"?80:400)||(M[0]!=="src"&&!/^https?:\/\//i.test(val)))return false;
const k=M[0];o[k]=o[k].filter(x=>x!==val);if(M[1])o[k].push(val);o[k]=o[k].slice(-OVR_CAP[k]);return true}
let ANN={t:0,v:{}};
async function annGet(KV){if(Date.now()-ANN.t<60000)return ANN.v;let v={};try{const r=JSON.parse(await KV.get("adm:ann")||"null");if(r&&r.text&&(!r.exp||r.exp>Date.now()))v={text:String(r.text),id:r.id}}catch(e){}ANN={t:Date.now(),v};return v}
// /pair ve /push/sub her çağrıda KV'ye yazabilir: IP başına saatte 10, isolate başına günde 200 (kota tüketme saldırısına karşı).
const PAIR_LIM={ip:new Map(),day:{d:"",n:0}},PUSH_LIM={ip:new Map(),day:{d:"",n:0}};
function pairOk(req,L=PAIR_LIM){const PAIR_IP=L.ip,PAIR_DAY=L.day,ip=req.headers.get("cf-connecting-ip")||"?",now=Date.now(),d=new Date(now).toISOString().slice(0,10);
if(PAIR_DAY.d!==d){PAIR_DAY.d=d;PAIR_DAY.n=0}let r=PAIR_IP.get(ip);if(!r||now-r.t>3600e3){r={t:now,n:0};PAIR_IP.set(ip,r)}
if(PAIR_IP.size>1000){for(const[k,v]of PAIR_IP){if(now-v.t>3600e3)PAIR_IP.delete(k)}}
if(r.n>=10||PAIR_DAY.n>=200)return false;r.n++;PAIR_DAY.n++;return true}
let WD={t:0,v:null};
// /sil ve /kopar: sohbete ait eşleşme kodları da silinir; kalırsa sitedeki senkron favorileri geri yazar.
async function unlinkCodes(KV,chat){let cur,pg=0;
do{const l=await KV.list({prefix:"chatof:",cursor:cur});for(const k of(l.keys||[])){if(await KV.get(k.name)===chat)await KV.delete(k.name)}cur=l.list_complete?undefined:l.cursor}while(cur&&++pg<5)}
const PRES_IP=new Map();
function presIpOk(req,id){const ip=req.headers.get("cf-connecting-ip")||"?",now=Date.now();let r=PRES_IP.get(ip);
if(!r||now-r.t>3600e3){r={t:now,ids:new Set()};PRES_IP.set(ip,r)}
if(!r.ids.has(id)&&r.ids.size>=30)return false;r.ids.add(id);
if(PRES_IP.size>1000){for(const[k,v]of PRES_IP){if(now-v.t>3600e3)PRES_IP.delete(k)}}return true}
async function readJson(req,max){const raw=await req.text().catch(()=>"");if(raw.length>(max||20000))return null;try{return JSON.parse(raw)}catch(e){return null}}
const CODE_RE=/^[0-9A-Za-zİı]{4,16}$/;
function cleanFavs(a){if(!Array.isArray(a))return[];return a.slice(0,300).filter(o=>o&&typeof o==="object"&&!Array.isArray(o)).map(o=>{const r={};Object.keys(o).slice(0,10).forEach(k=>{const v=o[k];if(typeof v==="string")r[k]=v.slice(0,120);else if(typeof v==="number"||typeof v==="boolean")r[k]=v});return r})}
export default{async scheduled(ev,env,ctx){ctx.waitUntil(scan(env))},async fetch(req,env){
const url=new URL(req.url);
if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors()});
const KV=env.RADAR_KV;
if(url.pathname==="/ovr"&&req.method==="GET"){const r=json(await ovrGet(KV));r.headers.set("cache-control","public, max-age=120");return r}
if(url.pathname==="/ann"&&req.method==="GET"){const r=json(await annGet(KV));r.headers.set("cache-control","public, max-age=120");return r}
if(url.pathname==="/admin/redeem"&&req.method==="POST"){
if(!env.ADMIN_KEY||env.ADMIN_KEY.length<12)return json({error:"yönetici anahtarı tanımlı değil"},503);
const f=ipFail(req);if(f.n>=10)return json({error:"çok fazla deneme"},429);
const d=await readJson(req,500);const code=String(d&&d.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
if(!/^[A-Z2-9]{8}$/.test(code)||!await KV.get("adm:pair:"+code)){f.n++;return json({error:"kod yanlış ya da süresi dolmuş"},401)}
await KV.delete("adm:pair:"+code);const tok=tokNew();
await KV.put("adm:tok:"+await sha(tok),(await sha(env.ADMIN_KEY)).slice(0,16),{expirationTtl:180*86400,metadata:{t:Date.now(),l:String(d.label||"").replace(/[^\p{L}\p{N} ·.-]/gu,"").slice(0,30)}});
return json({token:tok})}
if(url.pathname==="/admin/stats"||url.pathname==="/admin/mark"||url.pathname==="/admin/announce"||url.pathname==="/admin/ovr"||url.pathname==="/admin/pair"||url.pathname==="/admin/devices"||url.pathname==="/admin/revoke"){
if(req.method!=="POST")return json({error:"POST"},405);
const a=await adminCheck(req,env,KV);if(a!==200)return json({error:a===401?"anahtar yanlış":a===429?"çok fazla deneme":"yönetici anahtarı tanımlı değil"},a);
if(url.pathname==="/admin/stats")return json(await adminStats(KV));
if(url.pathname==="/admin/pair"){const code=pairCode();await KV.put("adm:pair:"+code,"1",{expirationTtl:120});return json({code:code.slice(0,4)+"-"+code.slice(4),ttl:120})}
if(url.pathname==="/admin/devices"){let ds=[];try{const l=await KV.list({prefix:"adm:tok:"});ds=(l.keys||[]).map(k=>({id:k.name.slice(8,20),t:k.metadata&&k.metadata.t||0,l:k.metadata&&k.metadata.l||""})).sort((a,b)=>b.t-a.t)}catch(e){}return json({devices:ds})}
if(url.pathname==="/admin/revoke"){const d=await readJson(req,300);const id=String(d&&d.id||"");if(!/^([0-9a-f]{12}|all)$/.test(id))return json({error:"geçersiz"},400);
const l=await KV.list({prefix:"adm:tok:"+(id==="all"?"":id)});let n=0;for(const k of(l.keys||[])){await KV.delete(k.name);n++}return json({ok:true,n})}
if(url.pathname==="/admin/ovr"){const d=await readJson(req,1500);OVR={t:0,v:null};const o=await ovrGet(KV);
if(!d||!ovrApply(o,String(d.op||""),d.v))return json({error:"geçersiz"},400);
await KV.put("adm:ovr",JSON.stringify(o));OVR={t:Date.now(),v:o};return json(o)}
if(url.pathname==="/admin/announce"){const d=await readJson(req,1000);const tx=d&&typeof d.text==="string"?d.text.trim().slice(0,200):null;if(tx===null)return json({error:"geçersiz"},400);
if(!tx){await KV.delete("adm:ann");ANN={t:0,v:{}};return json({ok:true})}
const hr=Math.min(Math.max(Math.floor(+d.hours)||24,1),168);await KV.put("adm:ann",JSON.stringify({text:tx,id:Date.now(),exp:Date.now()+hr*36e5}),{expirationTtl:hr*3600});ANN={t:0,v:{}};return json({ok:true})}
const d=await readJson(req,1000);
if(!d||!/^[0-9a-z]{4,40}$/i.test(String(d.id||""))||!["me","skip",""].includes(d.flag))return json({error:"geçersiz"},400);
const mk=await getMarks(KV);if(d.flag)mk[d.id]=d.flag;else delete mk[d.id];
if(Object.keys(mk).length>200)return json({error:"en çok 200 işaret"},400);
await KV.put("adm:marks",JSON.stringify(mk));return json({ok:true})}
if(url.pathname==="/presence"&&req.method==="POST"){const d=await readJson(req,4000);
if(!d||!/^[0-9a-z]{4,40}$/i.test(String(d.id||"")))return json({error:"id yok"},400);
if(!presIpOk(req,String(d.id)))return json({error:"cok fazla kimlik"},429);
// TTL, istemci aralığının (600 sn) 2 katından fazla: bir kaçan beat kullanıcıyı düşürmez.
const pid=String(d.id).slice(0,40),now=Date.now(),gap=d.fin?120000:480000;
if(!(now-(PRES_W.get(pid)||0)<gap)){if(PRES_W.size>5000)PRES_W.clear();PRES_W.set(pid,now);
try{await presWrite(env,pid,d.st,req.cf&&req.cf.country)}catch(e){console.log("presWrite hata: "+e.message)}}
return json({ok:true,n:await presN(env)})}
if(url.pathname==="/presence")return json({n:await presN(env)});
if(url.pathname==="/deprem")return json({as_of:Date.now(),items:await quakes()});
// Yedek plan kontrolü: anahtar var mı ve GitHub kabul ediyor mu (yalnız okuma; botu başlatmaz, anahtarı göstermez).
if(url.pathname==="/wd"){if(!env.GH_TOKEN)return json({token:false});
if(WD.v&&Date.now()-WD.t<60000)return json(WD.v);   // herkese açık uç: GitHub API en çok dakikada bir
WD={t:Date.now(),v:{token:true,github:0,ok:false,last:null}};
const yy=url.searchParams.has("yayin");   // ?yayin: aynı kontrol Kısa ve Tuhaf deposu için
const r=await fetch(yy?KVT:"https://api.github.com/repos/p9ggcdpkmw-maker/radar/actions/workflows/update-news.yml",{headers:ghH(env)}).catch(()=>null);
WD={t:Date.now(),v:{token:true,github:r?r.status:0,ok:!!(r&&r.ok),last:await env.RADAR_KV.get(yy?"kvt:last":"wd:last"),yayin:yy}};return json(WD.v)}
// Tarama ağır ve bildirim gönderir: dışarıdan çağrı yalnız SCAN_KEY secret'ı tanımlı ve başlık eşleşirse (yoksa uç yok sayılır).
if(url.pathname==="/scan"){if(!env.SCAN_KEY||req.headers.get("x-scan-key")!==env.SCAN_KEY)return json({error:"yok"},404);await scan(env);return json({ok:true,scanned:true})}
if(url.pathname.startsWith("/push/"))return pushRoute(req,env,url);
if(url.pathname==="/pair"&&req.method==="POST"){
const d=await readJson(req);
if(!d||!CODE_RE.test(String(d.code||"")))return json({error:"code gerekli"},400);
if(!pairOk(req))return json({error:"cok fazla deneme"},429);
await KV.put("pend:"+d.code,JSON.stringify({favs:cleanFavs(d.favs),ts:Date.now()}),{expirationTtl:900});
return json({ok:true});}
if(url.pathname==="/fav"&&req.method==="POST"){
const d=await readJson(req);if(!d)return json({error:"body yok"},400);
if(!CODE_RE.test(String(d.code||"")))return json({error:"code gerekli"},400);
const chat=(await KV.get("chatof:"+d.code))||"";
if(!chat)return json({error:"eslesme yok - once Telegram'da /start"},404);
await KV.put("favs:"+chat,JSON.stringify(cleanFavs(d.favs)));
return json({ok:true});}
if(url.pathname==="/tg"){
// Secret yoksa uç kapalı (503): doğrulamasız webhook kabul edilmez. Secret: Cloudflare Variables → TG_WEBHOOK_SECRET.
if(!env.TG_WEBHOOK_SECRET)return new Response("webhook secret tanimli degil",{status:503});
if(req.headers.get("x-telegram-bot-api-secret-token")!==env.TG_WEBHOOK_SECRET)return new Response("forbidden",{status:403});
const up=await readJson(req,65000);
if(!up||!up.message)return new Response("ok");
const msg=up.message,chat=String(msg.chat.id),text=String(msg.text||"");
const send=t=>fetch("https://api.telegram.org/bot"+env.TG_TOKEN+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chat,text:t,disable_web_page_preview:true})});
if(!tgRateOk(chat))return new Response("ok");
if(/^\/chatid(@\w+)?$/i.test(text)){await send("🆔 Chat ID'n: "+chat);return new Response("ok")}
if(/^\/rapor(@\w+)?$/i.test(text)){if(env.OWNER_CHAT&&chat===String(env.OWNER_CHAT)){const t=await dailyReport(env,true);if(!t)await send("Rapor üretilemedi.")}return new Response("ok")}
if(GATED.test(text)&&!(await regOk(env,KV,chat))){await send("⛔ RADAR şu an yeni kullanıcı kabul etmiyor (kapasite dolu).");return new Response("ok")}
if(text.indexOf("/start")===0){
const code=(text.split(" ")[1]||"").trim();
const pend=code?await KV.get("pend:"+code):null;
if(pend){const p=JSON.parse(pend);
await KV.put("favs:"+chat,JSON.stringify(cleanFavs(p.favs)));
await KV.put("chat:"+chat,"1");
await KV.put("chatof:"+code,chat);
await KV.delete("pend:"+code);
await send("✅ RADAR'a bağlandın · "+(p.favs||[]).length+" favorin takipte.\nKomutlar: /favoriler /ozet /sessiz /durdur /devam /kopar /sil");
}else await send("🔗 Kod geçersiz veya süresi dolmuş (15 dk). Sitede Kasa → 📲 Telegram'a bağla ile yeni kod üret.");
return new Response("ok");}
if(text.indexOf("/alarmlar")===0){const L=await getAlarms(KV,chat);
await send(L.length?"🔔 Alarmların:\n"+L.map((a,i)=>(i+1)+". "+a.n+" "+(a.op===">"?"▲ ":"▼ ")+fmtN(a.v)+" "+a.u+(a.fired?" · ✅ tetiklendi ("+fmtN(a.at)+")":" · bekliyor")).join("\n")+"\n\nSilmek: /alarmsil 2 · hepsi: /alarmsil hepsi":"Alarm yok. Örnek: /alarm gram 6000");return new Response("ok")}
if(text.indexOf("/alarmsil")===0){const L=await getAlarms(KV,chat),arg=trlow(text.split(/\s+/)[1]||"");
if(arg==="hepsi"){await KV.delete("alarm:"+chat);await send("🗑 Tüm alarmlar silindi.");return new Response("ok")}
const i=parseInt(arg,10)-1;if(!(i>=0&&i<L.length)){await send("Numara geçersiz. Liste: /alarmlar");return new Response("ok")}
const g=L.splice(i,1)[0];if(L.length)await KV.put("alarm:"+chat,JSON.stringify(L));else await KV.delete("alarm:"+chat);
await send("🗑 Silindi: "+g.n+" "+fmtN(g.v)+" "+g.u);return new Response("ok")}
if(text.indexOf("/ezan")===0){let city=text.slice(5).trim().replace(/\s+/g," ").slice(0,40);
// "çorlu" bulunamıyor, "Çorlu" bulunuyor: Türkçe baş harf büyüt; yine yoksa ASCII ("Corlu") dene.
city=city.split(" ").map(w=>w.charAt(0).toLocaleUpperCase("tr")+w.slice(1).toLocaleLowerCase("tr")).join(" ");const s=JSON.parse((await KV.get("set:"+chat))||"{}");
if(!city){if(s.ezan){const old=s.ezan;delete s.ezan;await KV.put("set:"+chat,JSON.stringify(s));await send("🔕 Ezan bildirimi kapatıldı ("+old+"). Açmak için: /ezan Şehir");}
else await send("🕌 Ezan vaktinde bildirim için şehrini yaz:\n/ezan İstanbul\nİmsak, öğle, ikindi, akşam ve yatsıda mesaj gelir (Diyanet vakitleri).");return new Response("ok")}
let t=await ezTimes(env,city);if((!t||!t.Dhuhr)&&city){const a2=city.replace(/[çÇ]/g,m=>m==="ç"?"c":"C").replace(/[ğĞ]/g,m=>m==="ğ"?"g":"G").replace(/ı/g,"i").replace(/İ/g,"I").replace(/[öÖ]/g,m=>m==="ö"?"o":"O").replace(/[şŞ]/g,m=>m==="ş"?"s":"S").replace(/[üÜ]/g,m=>m==="ü"?"u":"U");if(a2!==city){const t2=await ezTimes(env,a2);if(t2&&t2.Dhuhr)t=t2}}
if(!t||!t.Dhuhr){await send("❓ \""+city+"\" için vakit bulunamadı. Şehir adını kontrol et: /ezan Ankara");return new Response("ok")}
s.ezan=city;await KV.put("set:"+chat,JSON.stringify(s));await KV.put("chat:"+chat,"1");
await send("🕌 Ezan bildirimi AÇIK · "+city+"\nBugün: "+EZ_V.map(v=>v[0]+" "+t[v[1]]).join(" · ")+"\nVakit girince (en geç 5 dk içinde) mesaj gelir. Kapatmak: /ezan");return new Response("ok")}
if(text.indexOf("/alarm")===0){const parts=text.trim().split(/\s+/),key=ascii(parts[1]||""),A=ASSETS[key],v=trNum(parts[2]);
if(!A||!v){await send("Kullanım: /alarm <varlık> <fiyat>\nÖrnek: /alarm gram 6000 · /alarm dolar 52 · /alarm ceyrek 9500\nVarlıklar: gram, ceyrek, yarim, tam, cumhuriyet, ata, bilezik, has, gumus, ons, dolar, euro, sterlin, bist");return new Response("ok")}
const L=await getAlarms(KV,chat);if(L.filter(a=>!a.fired).length>=10){await send("En fazla 10 bekleyen alarm. Liste: /alarmlar");return new Response("ok")}
const Q=await quotes(env),now=Q[A[0]];if(now==null){await send("⚠️ "+A[1]+" fiyatı şu an alınamadı, birazdan tekrar dene.");return new Response("ok")}
const op=v>now?">":"<";L.push({k:A[0],n:A[1],u:A[2],op,v,ts:Date.now()});
await KV.put("alarm:"+chat,JSON.stringify(L));await KV.put("chat:"+chat,"1"); // site eşleşmesi olmadan da taransın
await send("✅ Alarm kuruldu: "+A[1]+" şu an "+fmtN(now)+" "+A[2]+". "+fmtN(v)+" "+A[2]+(op===">"?" üstüne çıkınca":" altına inince")+" bir kez haber vereceğim (5 dk'da bir kontrol, truncgil verisi).");return new Response("ok")}
if(text==="/favoriler"){const f=JSON.parse((await KV.get("favs:"+chat))||"[]");
await send(f.length?"⭐ Favorilerin:\n"+f.map(x=>"• "+(x.label||x.id)).join("\n"):"Henüz favori yok. Sitede ★ ekle, sonra Kasa → 📲 Telegram'a bağla.");return new Response("ok")}
// Sadece off alanı değişir; sessiz saat / özet ayarları korunur.
if(text==="/durdur"||text==="/devam"){const s=JSON.parse((await KV.get("set:"+chat))||"{}");s.off=text==="/durdur";await KV.put("set:"+chat,JSON.stringify(s));
await send(s.off?"⏸ Bildirimler durduruldu. Açmak için: /devam":"▶ Bildirimler açık.");return new Response("ok")}
if(text==="/ozet"){const s=JSON.parse((await KV.get("set:"+chat))||"{}");s.digest=!s.digest?true:s.digest===true?"2x":false;await KV.put("set:"+chat,JSON.stringify(s));
await send(s.digest==="2x"?"🗞 Günde 2 özet: bildirimler 08:00 ve 20:00'de tek mesajda gelir (deprem uyarısı hemen). Değiştirmek için /ozet":s.digest?"📬 Özet modu: bildirimler 30 dk'da bir toplu gelir. Günde 2 için tekrar /ozet":"⚡ Anında mod: olay olunca hemen gelir.");return new Response("ok")}
if(text==="/deprem"){const s=JSON.parse((await KV.get("set:"+chat))||"{}");s.eq=s.eq===false;await KV.put("set:"+chat,JSON.stringify(s));await KV.put("chat:"+chat,"1");
await send(s.eq?"🌍 Deprem uyarısı AÇIK: Türkiye ve çevresinde 4.0+ deprem olunca hemen haber vereceğim (AFAD).":"🔕 Deprem uyarısı kapalı. Açmak için /deprem");return new Response("ok")}
if(text==="/sessiz"){const s=JSON.parse((await KV.get("set:"+chat))||"{}");s.quiet=!s.quiet;await KV.put("set:"+chat,JSON.stringify(s));
await send(s.quiet?"🌙 Sessiz saat AÇIK: 23:00-08:00 arası bildirim yok.":"🔔 Sessiz saat kapalı.");return new Response("ok")}
if(text==="/kopar"||text==="/sil"){if(text==="/sil")await KV.delete("alarm:"+chat);await KV.delete("favs:"+chat);await KV.delete("chat:"+chat);await KV.delete("set:"+chat);for(const p of["ezs:","queue:","qsince:"])await KV.delete(p+chat);await unlinkCodes(KV,chat);
await send(text==="/sil"?"🗑 Tüm RADAR verilerin silindi.":"🔌 Bağlantı koparıldı; bildirim gelmeyecek.");return new Response("ok")}
if(text==="/yardim"||text==="/help"){await send("🤖 RADAR komutları:\n⭐ /favoriler · takip listemi göster\n📬 /ozet · anında → 30 dk → günde 2 kez\n🌍 /deprem · 4.0+ deprem uyarısı aç/kapat\n🕌 /ezan Şehir · ezan vaktinde bildirim (kapatmak: /ezan)\n🌙 /sessiz · 23:00-08:00 sustur/aç\n⏸️ /durdur · bildirimleri durdur\n▶️ /devam · bildirimleri aç\n🔌 /kopar · bağlantıyı kes\n🗑️ /sil · tüm RADAR verimi sil\n🔔 /alarm gram 6000 · fiyat alarmı kur\n📋 /alarmlar · alarmları göster · /alarmsil 2\n📲 /start KOD · siteden yeni kodla bağlan");return new Response("ok")}
if(text==="/test"){await fetch("https://api.telegram.org/bot"+env.TG_TOKEN+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chat,text:"🧪 RADAR test bildirimi: bağlantı, KV ve butonlar çalışıyor.",reply_markup:{inline_keyboard:[[{text:"📡 RADAR'ı aç",url:SITE}]]}})});return new Response("ok")}
await send("Bilmiyorum 🤖 /yardim yaz.");return new Response("ok");}
return json({error:"endpoint yok"},404);
}}