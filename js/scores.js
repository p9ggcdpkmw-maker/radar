/* RADAR — js/scores.js (tools/split_app.mjs ile app.js'ten taşındı) */
import {H} from './state.js?v=168';
import {$,$$,LIVE_URL,LS,SCORES_URL,copyTxt,errTR,esc,hhmm,jget,normK,toast} from './util.js?v=168';
import {LV,SC,SPE} from './state.js?v=168';
import {fvSyncTeam,openM,rowArrows} from './feed.js?v=168';
function scPad(n){return (n<10?'0':'')+n}
export function scKey(d){return ''+d.getFullYear()+scPad(d.getMonth()+1)+scPad(d.getDate())}
function scToInput(k){return k.slice(0,4)+'-'+k.slice(4,6)+'-'+k.slice(6,8)}
export function scFromInput(v){var p=String(v||'').split('-');return p.length===3?p[0]+p[1]+p[2]:scKey(new Date())}
export function scShift(dn){var k=SC.date,d=new Date(+k.slice(0,4),+k.slice(4,6)-1,+k.slice(6,8));d.setDate(d.getDate()+dn);SC.date=scKey(d);scLoad(true)}
function scTot(sig){var a=String(sig).split(':');return (+a[0]||0)+(+a[1]||0)}
function scFlash(d){var prev=SC.prev;SC.prev={};(d.leagues||[]).forEach(function(l){(l.matches||[]).forEach(function(m){var sig=(m.hs==null?'-':m.hs)+':'+(m.as==null?'-':m.as);SC.prev[m.id]=sig;var old=prev[m.id];if(old&&old!==sig&&m.state==='in')SC.flash[m.id]=scTot(sig)>scTot(old)?'fu':'fd'})});setTimeout(function(){SC.flash={}},900)}
function scMatches(){var out=[];if(!SC.data||!SC.data.leagues)return out;
SC.data.leagues.forEach(function(l){if(SC.league!=='all'&&l.id!==SC.league)return;(l.matches||[]).forEach(function(m){
if(SC.status!=='all'&&m.state!==SC.status)return;
if(SC.favOnly&&!(SC.fav.has(m.home)||SC.fav.has(m.away)))return;
if(SC.q){var q=SC.q.toLocaleLowerCase('tr');if((m.home+' '+m.away+' '+l.name).toLocaleLowerCase('tr').indexOf(q)<0)return}
out.push({l:l,m:m})})});return out}
function scRow(m){var st=m.state==='in'?scClock(m):m.state==='post'?'MS':hhmm(m.start),cd=m.state==='pre'?cdTxt(m.start):'';
var fH=SC.fav.has(m.home),fA=SC.fav.has(m.away);
return '<div class="scm'+(SC.flash[m.id]?' '+SC.flash[m.id]:'')+'" data-scm="'+esc(m.id)+'" role="button" tabindex="0">'+
'<span class="scst '+esc(m.state)+'">'+esc(st)+(cd?'<small>'+esc(cd)+'</small>':'')+'</span>'+
'<span class="scteams"><b>'+esc(m.home)+'<span class="scfav'+(fH?' on':'')+'" data-scf="'+esc(m.home)+'" role="button" tabindex="0" aria-label="Favori">'+(fH?'★':'☆')+'</span></b>'+
'<b>'+esc(m.away)+'<span class="scfav'+(fA?' on':'')+'" data-scf="'+esc(m.away)+'" role="button" tabindex="0" aria-label="Favori">'+(fA?'★':'☆')+'</span></b>'+
(scMicroRaw(m)?'<span class="scmicro">'+scMicroRaw(m)+'</span>':'')+'</span>'+
'<span class="scscore">'+(m.state==='pre'?'–':(m.hs==null?'–':esc(m.hs)))+'<i>:</i>'+(m.state==='pre'?'–':(m.as==null?'–':esc(m.as)))+'</span></div>'}
function cdTxt(t){var d=new Date(t).getTime()-Date.now();if(!(d>0))return'';var h=Math.floor(d/36e5),m=Math.floor((d%36e5)/6e4);return h>0?(h+' sa '+m+' dk'):(m+' dk')}
function scMicroRaw(m){var mi=m.micro;if(!mi)return'';
var L=[],R=[];
(mi.hg||[]).forEach(function(g){L.push('⚽ '+esc(g))});
if(mi.hy||mi.hr)L.push((mi.hy?'🟨'+esc(mi.hy):'')+(mi.hr?'🟥'+esc(mi.hr):''));
(mi.ag||[]).forEach(function(g){R.push('⚽ '+esc(g))});
if(mi.ay||mi.ar)R.push((mi.ay?'🟨'+esc(mi.ay):'')+(mi.ar?'🟥'+esc(mi.ar):''));
var l=L.join(', '),r=R.join(', ');
if(!l&&!r)return'';
return (l||'—')+' │ '+(r||'—')}
function scWeight(l,m){var LW={'uefa.champions':10,'tur.1':9,'eng.1':9,'esp.1':9,'nba':9,'ita.1':8,'ger.1':8,'euroleague':8,'uefa.europa':8,'fra.1':7,'uefa.europa.conf':7,'tur.cup':6,'tur.2':5};
var w=LW[l.id]||4;
if(m.state==='in')w+=6;else if(m.state==='pre'){var d=new Date(m.start).getTime()-Date.now();w+=(d>0&&d<6*36e5)?4:2}else w+=1;
if(SC.fav.has(m.home)||SC.fav.has(m.away))w+=3;
return w}
function renderScHero(){var box=$('#scHero');if(!box)return;
if(!SC.data||SC.err){box.innerHTML='';return}
var best=null,bw=-1;
(SC.data.leagues||[]).forEach(function(l){(l.matches||[]).forEach(function(m){var w=scWeight(l,m);if(w>bw){bw=w;best={l:l,m:m}}})});
if(!best){box.innerHTML='';return}
var m=best.m,l=best.l;
var state=m.state==='in'?'<span class="pill dn">'+esc(scClock(m))+'</span>':m.state==='post'?'<span class="pill fl">MS</span>':'<span class="pill up">'+hhmm(m.start)+(cdTxt(m.start)?' · '+cdTxt(m.start):'')+'</span>';
box.innerHTML='<div class="schero" data-scm="'+esc(m.id)+'" role="button" tabindex="0">'+
'<div class="schk">'+esc(l.flag)+' '+esc(l.name)+' · Günün Maçı</div>'+
'<div class="scht">'+esc(m.home)+' <b>'+(m.state==='pre'?'–':(m.hs==null?'–':esc(m.hs)))+' : '+(m.state==='pre'?'–':(m.as==null?'–':esc(m.as)))+'</b> '+esc(m.away)+'</div>'+
'<div class="schs">'+state+(m.venue?'<span style="color:var(--ink3)">· '+esc(m.venue)+'</span>':'')+'<span style="margin-left:auto;color:var(--pri)">Detay ›</span></div>'+
(scMicroRaw(m)?'<span class="scmicro" style="margin-top:6px">'+scMicroRaw(m)+'</span>':'')+
'</div>'}
function renderScSum(){var box=$('#scSum');if(!box)return;
if(!SC.data||SC.err){box.innerHTML='';return}
var live=0,pre=0,post=0;(SC.data.leagues||[]).forEach(function(l){(l.matches||[]).forEach(function(m){if(m.state==='in')live++;else if(m.state==='pre')pre++;else post++})});
box.innerHTML='<div class="scard"><b>🔴 Canlı</b><span>'+live+'</span></div>'+
'<div class="scard"><b>⏳ Başlamadı</b><span>'+pre+'</span></div>'+
'<div class="scard"><b>✅ Bitti</b><span>'+post+'</span></div>'}
// Gün şeridi: 📅 (başka tarih) + bugünün 2 gün öncesi/sonrası. Durum düğmelerinde maç sayıları.
function renderScDays(){var box=$('#scDaysL');if(!box)return;var t=new Date(),tk=scKey(t),ks=[],h='';
for(var d=-2;d<=2;d++){var x=new Date(t.getFullYear(),t.getMonth(),t.getDate()+d),k=scKey(x);ks.push(k);
h+='<button class="scday'+(SC.date===k?' on':'')+'" data-scday="'+k+'">'+(d===0?'Bugün':x.toLocaleDateString('tr-TR',{weekday:'short'}).replace('.',''))+'<b>'+x.getDate()+'</b></button>'}
if(box.innerHTML!==h)box.innerHTML=h;var out=ks.indexOf(SC.date)<0,c=$('#scCal');c.classList.toggle('on',out);
$('#scCalD').textContent=out&&SC.date?(+SC.date.slice(6,8))+'.'+SC.date.slice(4,6):''}
function scCounts(){var n={all:0,in:0,pre:0,post:0};((SC.data&&SC.data.leagues)||[]).forEach(function(l){(l.matches||[]).forEach(function(m){n.all++;if(n[m.state]!=null)n[m.state]++})});
var L={in:'● Canlı',all:'Tümü',pre:'Başlamadı',post:'Bitti'};$$('#scStatusSeg button').forEach(function(b){var t=L[b.dataset.t]+(SC.data?' '+n[b.dataset.t]:'');if(b.textContent!==t)b.textContent=t})}
export function renderScores(){var box=$('#scList');if(!box)return;
var di=$('#scDate');if(di&&di.value!==scToInput(SC.date))di.value=scToInput(SC.date);
$$('#scSport button').forEach(function(b){b.classList.toggle('on',b.dataset.s===SC.sport)});
$$('#scStatusSeg button').forEach(function(b){b.classList.toggle('on',b.dataset.t===SC.status)});
var fo=$('#scFavOnly');if(fo)fo.classList.toggle('pri',SC.favOnly);
var sel=$('#scLeague');if(sel){var opts='<option value="all">Lig: Tümü</option>'+((SC.data&&SC.data.leagues)||[]).map(function(l){return '<option value="'+esc(l.id)+'">'+esc(l.flag+' '+l.name)+'</option>'}).join('');if(sel.innerHTML!==opts)sel.innerHTML=opts;sel.value=SC.league}
var src=$('#scSrc');if(src){var age=SC.ts?Math.round((Date.now()-SC.ts)/1000):null,fresh=SC.data&&!SC.err&&age!=null&&age<120;
src.className='scdot'+(fresh?' ok':'');src.title=SC.err?'Veri alınamadı: '+SC.err:SC.data?('Son güncelleme '+(age<60?age+' sn':Math.round(age/60)+' dk')+' önce'):'Yükleniyor…'}
renderScDays();scCounts();
var rows=scMatches();renderScTeam();renderScHero();renderScSum();var vbN=$('#scVbNote');if(vbN)vbN.hidden=SC.sport!=='volleyball'; var sh=$('#scHint');if(sh)sh.textContent=SC.sport==='volleyball'?'Voleybol TheSportsDB\'den gelir; canlı dakika ve diziliş yok, skorlar maç sonunda düşer. ★ ile takım favorile. Geçmiş tarih = sonuç arşivi.':'Skorlar ESPN\'den gelir; canlı maçlar ~45 sn\'de bir yenilenir. ★ ile takım favorile, "Takımlarım" onların tüm tarihlerdeki maçlarını da gösterir; takım aramak da tarihten bağımsız çalışır. Geçmiş tarih = sonuç arşivi.';var st=$('#scStatus');if(st)st.textContent=(SC.data?((SC.data.leagues||[]).length+' lig · '+rows.length+' maç'):'—')+(SC.err?' · veri alınamadı':'');
if(SC.loading&&!SC.data){box.innerHTML=new Array(7).join('x').split('x').map(function(){return '<div class="skb" style="margin-bottom:8px"></div>'}).join('');return}
if(SC.err&&!SC.data){box.innerHTML='<div class="empty"><b>📡</b><p>Skor verisi alınamadı: '+esc(SC.err)+'</p><button class="btn gh" data-scretry style="margin-top:10px">↻ Tekrar dene</button></div>';return}
if(!rows.length){box.innerHTML='<div class="empty"><b>🏟️</b><p>'+(SC.status==='in'?'Şu an canlı maç yok.':SC.favOnly?'Bu tarihte favori takımının maçı yok — yukarıda tüm tarihler.':SC.q.trim().length>=3?'Bu tarihte maçı yok — yukarıda tüm tarihler.':'Bu günde bu filtreyle maç yok.')+'</p></div>';return}
var html='',curL=null;
rows.forEach(function(r){if(r.l.id!==curL){if(curL!==null)html+='</div>';curL=r.l.id;var col=SC.collapsed[curL];
html+='<div class="scgh" data-lc="'+esc(curL)+'" role="button" tabindex="0">'+esc(r.l.flag)+' '+esc(r.l.name)+'<span>'+r.l.matches.length+' maç</span><i>'+(col?'˄':'˅')+'</i></div><div class="scgrp"'+(col?' hidden':'')+'>'}
html+=scRow(r.m)});
if(curL!==null)html+='</div>';
box.innerHTML=html}
// Takım paneli: arama (≥3 harf) veya "Takımlarım" açıkken seçili tarihten bağımsız son sonuç + sıradaki maçlar (worker /team).
var TEAM_URL=SCORES_URL.replace('/scores','/team');
SC.tm={};
SC.qT='';
function scTeamGet(n){var k=SC.sport+'|'+n.toLocaleLowerCase('tr');var h=SC.tm[k];if(h&&(h.p||Date.now()-h.ts<600000))return h;h=SC.tm[k]={ts:Date.now(),d:null,p:true};
jget(TEAM_URL+'?sport='+SC.sport+'&q='+encodeURIComponent(n),15000).then(function(d){h.d=d}).catch(function(){h.d=null}).then(function(){h.p=false;h.ts=Date.now();renderScTeam()});return h}
export function renderScTeam(){var box=$('#scTeam');if(!box)return;var q=(SC.qT||'').trim(),names=[];
if(SC.sport!=='volleyball'){if(q.length>=3)names=[q];else if(SC.favOnly)names=Array.from(SC.fav).slice(0,8)}
box.innerHTML=names.map(function(n){var h=scTeamGet(n),d=h.d;
if(h.p)return '<div class="tmc"><div class="skb"></div></div>';
if(!d||!d.team)return q?'<div class="tmc"><p class="hint" style="margin:0">“'+esc(n)+'” adında takım bulunamadı.</p></div>':'';
var ms=d.matches||[];if(!q){var po=ms.filter(function(m){return m.state==='post'});ms=po.slice(-1).concat(ms.filter(function(m){return m.state!=='post'}).slice(0,2))}
var rows=ms.map(function(m){var dt=new Date(m.start),res=m.state==='post'?(esc(m.hs)+' - '+esc(m.as)):m.state==='in'?'CANLI':hhmm(m.start);
return '<div class="tmr'+(m.state==='post'?' done':'')+'" data-scjump="'+scKey(dt)+'" role="button" tabindex="0" title="O günün maçlarına git"><span>'+esc(dt.toLocaleDateString('tr-TR',{day:'2-digit',month:'short'}))+'</span><b>'+esc(m.home)+'</b><em>'+esc(res)+'</em><b>'+esc(m.away)+'</b></div>'}).join('')||'<p class="hint" style="margin:0">Fikstür yok.</p>';
var oth=q&&d.others&&d.others.length?'<div class="tmo">Bunu mu aradın: '+d.others.map(function(o){return '<button class="chip" data-scq="'+esc(o)+'">'+esc(o)+'</button>'}).join('')+'</div>':'';
return '<div class="tmc"><div class="tmh">📅 <b>'+esc(d.team.name)+'</b><span>'+esc(d.team.flag+' '+d.team.lname)+' · tüm tarihler</span></div>'+rows+oth+'</div>'}).join('')}
export function liveLoad(force){if(LV.loading||(!force&&Date.now()-LV.ts<30000))return;LV.loading=true;
jget(LIVE_URL+'?t='+Date.now(),12000).then(function(d){LV.d=d;LV.err=false}).catch(function(){LV.err=true}).then(function(){LV.loading=false;LV.ts=Date.now();renderLiveRow()})}
export function liveSrc(){if(LV.d&&!LV.err&&Array.isArray(LV.d.live))return{tot:LV.d.total||0,live:LV.d.live.map(function(x){return{sport:x.sport,m:x.m,ln:x.lname}})};
if(SC.data&&!SC.err&&SC.date===scKey(new Date())){var live=[],tot=0;(SC.data.leagues||[]).forEach(function(l){(l.matches||[]).forEach(function(m){tot++;if(m.state==='in')live.push({sport:SC.sport,m:m,ln:l.name})})});return{tot:tot,live:live}}
return null}
function renderLiveRow(){if(H.home)H.home();var box=$('#liveRow');if(!box)return;requestAnimationFrame(function(){rowArrows('liveRow')});
var src=liveSrc();if(!src){box.hidden=true;box.innerHTML='';return}
var live=src.live,tot=src.tot;
if(!live.length){box.classList.remove('mq');if(!tot){box.hidden=true;box.innerHTML='';return}
box.hidden=false;box.innerHTML='<div class="trend" data-gotoscores role="button" tabindex="0">🏟️ Bugün '+tot+' maç · sonuçlar ›</div>';return}
var items=live.map(function(x){var m=x.m;return '<div class="trend live" data-live="'+esc(m.id)+'" data-lsport="'+esc(x.sport)+'" role="button" tabindex="0">'+(SPE[x.sport]||'')+' '+esc(m.home)+' <b>'+esc(m.hs)+'–'+esc(m.as)+'</b> '+esc(m.away)+' <b>'+esc(scClock(m))+'</b></div>'}).join('');
var tag='<span class="lvtag">🔴 CANLI</span>';
box.hidden=false;box.classList.add('mq');
box.innerHTML=tag+'<div class="mqv"><div class="mqt">'+items+'</div></div>';
mqStart(box,items,0)}
function mqStart(box,items,tries){requestAnimationFrame(function(){var v=box.querySelector('.mqv'),t=box.querySelector('.mqt');if(!v||!t)return;
if(!v.clientWidth){if(tries<20)setTimeout(function(){mqStart(box,items,tries+1)},300);return}
t.innerHTML=items;var u=t.scrollWidth+8,k=Math.max(1,Math.ceil(v.clientWidth/u)),one=new Array(k+1).join(items);
t.innerHTML=one+one;var w=t.scrollWidth/2,dur=Math.max(12,w/45);
window._mq0=window._mq0||Date.now();t.style.setProperty('--mqd',dur+'s');t.style.animationDuration=dur+'s';t.style.animationDelay=(-((Date.now()-window._mq0)/1000%dur))+'s';t.classList.add('run')})}
export function scOpen(id){var found=null;((SC.data&&SC.data.leagues)||[]).forEach(function(l){(l.matches||[]).forEach(function(m){if(m.id===id)found={l:l,m:m}})});if(!found)return;SC.detail=found;
$('#mtKick').textContent=found.l.flag+' '+found.l.name;
$('#mtName').textContent=found.m.home+' – '+found.m.away;
var pre=found.m.state==='pre';$('#mtScore').textContent=(pre||found.m.hs==null?'–':found.m.hs)+' : '+(pre||found.m.as==null?'–':found.m.as);
$('#mtState').innerHTML='<span class="pill '+(found.m.state==='in'?'dn':found.m.state==='post'?'fl':'up')+'">'+esc(found.m.state==='in'?scClock(found.m):found.m.state==='post'?'MS':hhmm(found.m.start))+'</span> <span style="color:var(--ink3)">'+esc(pre?'':scDet(found.m.detail))+'</span>';
$('#mtInfo').innerHTML='<div class="kv"><span>Başlangıç</span><b>'+new Date(found.m.start).toLocaleString('tr-TR')+'</b></div>'+(found.m.venue?'<div class="kv"><span>Stadyum</span><b>'+esc(found.m.venue)+'</b></div>':'')+'<div class="kv"><span>Lig</span><b>'+esc(found.l.name)+'</b></div>';
$('#mtFavH').textContent=(SC.fav.has(found.m.home)?'★ ':'☆ ')+found.m.home;
$('#mtFavA').textContent=(SC.fav.has(found.m.away)?'★ ':'☆ ')+found.m.away;
openM('#mMatch');scDetail()}
export function scToggleFav(team){var added=!SC.fav.has(team);SC.fav.has(team)?SC.fav.delete(team):SC.fav.add(team);fvSyncTeam(team,added);LS.s('radar_sc_fav',Array.from(SC.fav));renderScores();renderLiveRow();
if(SC.detail){$('#mtFavH').textContent=(SC.fav.has(SC.detail.m.home)?'★ ':'☆ ')+SC.detail.m.home;$('#mtFavA').textContent=(SC.fav.has(SC.detail.m.away)?'★ ':'☆ ')+SC.detail.m.away}}
var MATCH_URL=SCORES_URL.replace('/scores','/match');
function mtLabel(side){if(!SC.detail)return'';return side==='home'?SC.detail.m.home:side==='away'?SC.detail.m.away:''}
function renderMtEvents(ev){var box=$('#mtEv');if(!box)return;
if(!ev||!ev.length){box.innerHTML='';return}
box.innerHTML='<div class="mth3">⚽ Olaylar</div>'+ev.map(function(e){var tag=e.kind==='goal'?'GOL':e.kind==='pen'?'PEN':e.kind==='og'?'K.KALE':e.kind==='yellow'?'🟨':e.kind==='red'?'🟥':'⇄';
return '<div class="mtev '+(e.side||'')+'"><span class="mn">'+esc(e.min||'—')+'</span><span class="mp">'+esc(e.player||'')+(e.assist?' <span style="color:var(--ink3)">· asist '+esc(e.assist)+'</span>':'')+'</span><span class="mt2">'+tag+'</span></div>'}).join('')}
function renderMtQ(q){var box=$('#mtQ');if(!box)return;
if(SC.sport!=='basketball'){box.innerHTML='';return}
var sumQ=function(a){return (a||[]).reduce(function(x,y){return x+y},0)};
if(!q||(!q.h.length&&!q.a.length)||(!sumQ(q.h)&&!sumQ(q.a))){box.innerHTML='';return}
var n=Math.max(q.h.length,q.a.length),head='<th></th>';for(var i=0;i<n;i++)head+='<th>Q'+(i+1)+'</th>';
box.innerHTML='<div class="mth3">🏀 Çeyrekler</div><table class="mtq"><tr>'+head+'<th>T</th></tr>'+
'<tr><td>'+esc(mtLabel('home'))+'</td>'+q.h.map(function(v){return '<td>'+esc(v)+'</td>'}).join('')+'<td><b>'+(SC.detail&&SC.detail.m.hs!=null?esc(SC.detail.m.hs):'—')+'</b></td></tr>'+
'<tr><td>'+esc(mtLabel('away'))+'</td>'+q.a.map(function(v){return '<td>'+esc(v)+'</td>'}).join('')+'<td><b>'+(SC.detail&&SC.detail.m.as!=null?esc(SC.detail.m.as):'—')+'</b></td></tr></table>'}
function renderMtLead(l){var box=$('#mtLead');if(!box)return;
if(!l||(!l.home.length&&!l.away.length)){box.innerHTML='';return}
var row=function(s){return l[s].map(function(x){return '<div class="mtl"><span>'+esc(x.n)+'</span><b>'+esc(x.c)+' '+esc(x.v)+'</b></div>'}).join('')};
box.innerHTML='<div class="mth3">⭐ '+esc(mtLabel('home'))+'</div>'+row('home')+'<div class="mth3">⭐ '+esc(mtLabel('away'))+'</div>'+row('away')}
function renderMtStats(st){var box=$('#mtStats');if(!box)return;
if(!st||!st.length){box.innerHTML='';return}
var NAME={possession:'Topla oynama %',possessionPct:'Topla oynama %',shots:'Şut',totalShots:'Şut',shotsOnTarget:'İsabetli şut',cornerKicks:'Korner',foulsCommitted:'Faul',offsides:'Ofsayt',yellowCards:'Sarı kart',saves:'Kurtarış',passes:'Pas'};
box.innerHTML='<div class="mth3">📊 İstatistik</div>'+st.map(function(s){var h=parseFloat(String(s.h).replace('%',''))||0,a=parseFloat(String(s.a).replace('%',''))||0,t=(h+a)||1;
return '<div class="mts"><div class="lb"><span>'+esc(s.h||'—')+'</span><span>'+esc(NAME[s.k]||s.k)+'</span><span>'+esc(s.a||'—')+'</span></div><div class="bb"><i class="h" style="width:'+(h/t*100).toFixed(0)+'%"></i><i class="a" style="width:'+(a/t*100).toFixed(0)+'%"></i></div></div>'}).join('')}
function pitchRows(formation){var rows=[1];String(formation||'').split('-').forEach(function(n){var k=parseInt(n,10);if(k>0)rows.push(k)});if(rows.reduce(function(a,b){return a+b},0)!==11)rows=[1,4,4,2];return rows}
function pitchDots(side,lu){var xi=(lu.xi||[]).slice().sort(function(a,b){return (a.fp||0)-(b.fp||0)}).slice(0,11);
var rows=pitchRows(lu.formation),out=[],i=0;
for(var r=0;r<rows.length&&i<xi.length;r++){var size=rows[r];
for(var c=0;c<size&&i<xi.length;c++,i++){var x=((c+1)/(size+1))*84+8;
var yb=5+(rows.length>1?(r/(rows.length-1))*36:0);
out.push({x:x,y:side==='away'?yb:95-yb,w:84/(size+1),p:xi[i]})}}
return out}
function renderMtLine(lu){var box=$('#mtLine');if(!box)return;
if(!lu||(!lu.home&&!lu.away)){box.innerHTML='<div class="mth3">📋 Kadro</div><p class="hint">Kadro verisi bu maç için yok veya henüz açıklanmadı.'+'</p>';return}
var html='<div class="mth3">📋 Kadro</div><div class="plg"><span><i class="home"></i>'+esc(mtLabel('home'))+'</span><span><i class="away"></i>'+esc(mtLabel('away'))+'</span></div><div class="pitch"><div class="half"></div><div class="circ"></div>';
['away','home'].forEach(function(sd){var L=lu[sd];if(!L)return;
pitchDots(sd,L).forEach(function(d){html+='<div class="pdot '+sd+'" style="left:'+d.x.toFixed(1)+'%;top:'+d.y.toFixed(1)+'%;width:'+d.w.toFixed(1)+'%"><i>'+esc(d.p.n||'')+'</i><b>'+esc(String(d.p.nm||'').split(' ').pop())+'</b></div>'})});
html+='</div>';
['home','away'].forEach(function(sd){var L=lu[sd];if(!L)return;
html+='<div style="margin-top:8px"><b style="font:800 12px var(--sans)">'+esc(mtLabel(sd))+'</b> <span class="chip">'+esc(L.formation||'—')+'</span>'+(L.coach?' <span class="hint" style="display:inline">· '+esc(L.coach)+'</span>':'');
if(L.subs&&L.subs.length)html+='<div class="lsub">'+L.subs.map(function(s){return '<span>'+esc(s.n||'')+' '+esc(s.nm||'')+'</span>'}).join('')+'</div>';
html+='</div>'});
box.innerHTML=html}
function formBadges(f){var s=String(f||'').toUpperCase().slice(0,5);if(!s)return'<span class="hint">—</span>';
return '<span class="formb">'+s.split('').map(function(ch){return (ch==='W'||ch==='D'||ch==='L')?'<i class="'+ch+'">'+ch+'</i>':''}).join('')+'</span>'}
function renderMtPre(pre){var box=$('#mtPre');if(!box)return;
if(!pre||(!pre.form.home&&!pre.form.away&&!pre.h2h.length&&!pre.odds)){box.innerHTML='';return}
var h='<div class="mth3">🔮 Ön Bilgi</div>';
if(pre.form.home||pre.form.away){h+='<div class="kv"><span>Form · '+esc(mtLabel('home'))+'</span><b>'+formBadges(pre.form.home)+'</b></div>';
h+='<div class="kv"><span>Form · '+esc(mtLabel('away'))+'</span><b>'+formBadges(pre.form.away)+'</b></div>'}
if(pre.h2h&&pre.h2h.length)h+='<div class="kv"><span>Son karşılaşmalar</span><b style="text-align:right">'+pre.h2h.map(function(g){return esc(g.h)+' '+(g.hs!=null?esc(g.hs)+'-'+esc(g.as):'?')+' '+esc(g.a)}).join(' · ')+'</b></div>';
if(pre.odds)h+='<div class="kv"><span>Bahis favorisi</span><b>'+esc(oddsTxt(pre.odds))+'</b></div>';
box.innerHTML=h}
function remindKey(){return SC.detail?(SC.detail.l.id+'|'+SC.detail.m.id):''}
function renderMtActions(){var b=$('#mtRemind');if(!b||!SC.detail)return;
var R=LS.g('radar_remind',{});b.textContent=R[remindKey()]?'🔕 Hatırlatma':'🔔 Hatırlat'}
export function scheduleReminders(){var R=LS.g('radar_remind',{}),now=Date.now();if(!window._remH)window._remH={};
Object.keys(R).forEach(function(k){var rec=R[k];if(!rec)return;var fire=rec.at-900000;
if(fire<now-60000){delete R[k];LS.s('radar_remind',R);return}
if(window._remH[k])return;
if(fire<=now){window._remH[k]=1;toast('🔔 Başlamak üzere: '+esc(rec.label));
try{if('Notification'in window&&Notification.permission==='granted')new Notification('RADAR · Maç başlıyor',{body:rec.label})}catch(e){}}
else window._remH[k]=setTimeout(function(){window._remH[k]=1;toast('🔔 Başlamak üzere: '+esc(rec.label));
try{if('Notification'in window&&Notification.permission==='granted')new Notification('RADAR · Maç başlıyor',{body:rec.label})}catch(e){}},fire-now)})}
export function remindSet(){var R=LS.g('radar_remind',{}),k=remindKey();if(!k||!SC.detail)return;
if(R[k]){delete R[k];toast('🔕 Hatırlatma kaldırıldı')}
else{R[k]={at:new Date(SC.detail.m.start).getTime(),label:SC.detail.m.home+' – '+SC.detail.m.away};
toast('🔔 Maçtan 15 dk önce haber vereceğim (sayfa açıksa)');
if('Notification'in window&&Notification.permission==='default')Notification.requestPermission().catch(function(){})}
LS.s('radar_remind',R);renderMtActions();scheduleReminders()}
function icsStamp(ms){return new Date(ms).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'}
export function mtIcs(){if(!SC.detail)return;var m=SC.detail.m,start=new Date(m.start).getTime();
var ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//RADAR//TR','BEGIN:VEVENT','UID:'+m.id+'@radar',
'DTSTAMP:'+icsStamp(Date.now()),'DTSTART:'+icsStamp(start),'DTEND:'+icsStamp(start+7200000),
'SUMMARY:'+(m.home+' - '+m.away),'LOCATION:'+((m.venue||'').replace(/,/g,'\\,')),'DESCRIPTION:'+SC.detail.l.name,'END:VEVENT','END:VCALENDAR'].join('\r\n');
var blob=new Blob([ics],{type:'text/calendar'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='radar-mac.ics';
document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},2000);toast('📅 Takvim dosyası indirildi')}
export function mtShare(){if(!SC.detail)return;var m=SC.detail.m;
var txt=m.home+' '+(m.hs!=null?m.hs:'-')+(m.as!=null?':'+m.as:'')+' '+m.away+' · '+SC.detail.l.name+' · '+(m.state==='in'?scClock(m):m.state==='post'?'MS':hhmm(m.start));
if(navigator.share){navigator.share({title:'RADAR Saha',text:txt,url:location.href}).catch(function(){copyTxt(txt)});return}copyTxt(txt)}
function scDetail(){if(!SC.detail)return;
if(SC.sport==='volleyball'){['#mtEv','#mtQ','#mtLead','#mtStats','#mtLine','#mtPre'].forEach(function(s){var e=$(s);if(e)e.innerHTML=''});
var vb=$('#mtLoad');if(vb){vb.hidden=false;vb.textContent='🏐 Voleybol için olay/diziliş detayı şu an yok — skor ve durum yukarıda.'}return}
['#mtEv','#mtQ','#mtLead','#mtStats','#mtLine','#mtPre'].forEach(function(s){var e=$(s);if(e)e.innerHTML=''});
var box=$('#mtLoad'),m=SC.detail.m,l=SC.detail.l;box.hidden=false;box.textContent='⏳ Maç detayı yükleniyor…';
jget(MATCH_URL+'?sport='+SC.sport+'&lg='+encodeURIComponent(l.id)+'&id='+encodeURIComponent(m.id)+'&t='+Date.now(),12000).then(function(d){
box.hidden=true;SC.lineups=d.lineups||null;SC.preInfo=d.info||null;SC.dbgKeys=d.debugKeys||null;
renderMtEvents(d.events);renderMtQ(d.linescores);renderMtLead(d.leaders);renderMtStats(d.stats);renderMtLine(d.lineups);renderMtPre(d.pre);renderMtActions();
if(d.info&&(d.info.venue||d.info.referee)){var mi=$('#mtInfo');if(mi)mi.innerHTML=mi.innerHTML+(d.info.referee?'<div class="kv"><span>Hakem</span><b>'+esc(d.info.referee)+'</b></div>':'')+(d.info.attendance?'<div class="kv"><span>Seyirci</span><b>'+esc(String(d.info.attendance))+'</b></div>':'')}
}).catch(function(){box.hidden=false;box.textContent='⚠️ Detay alınamadı — skor ve durum yukarıda.'})}
export function scLoad(force){var key=SC.sport+'|'+SC.date;
if(SC.loading)return SC.loadP||Promise.resolve();
if(!force&&SC.data&&SC.dataKey===key&&(Date.now()-SC.ts)<45000)return Promise.resolve();
SC.loading=true;SC.err=null;if(!SC.data)renderScores();
return SC.loadP=jget(SCORES_URL+'?sport='+SC.sport+'&date='+SC.date+'&t='+Date.now(),15000).then(function(d){
if(SC.data&&SC.dataKey===key)d=scKeep(SC.data,d);else SC.miss={};
SC.data=d;SC.dataKey=key;SC.ts=Date.now();SC.loading=false;scFlash(d);renderScores();renderLiveRow();
}).catch(function(e){SC.loading=false;SC.err=errTR(e);renderScores();renderLiveRow();})}
// C1: ESPN gol/durum geçişinde maçı (veya ligi) bir-iki tur düşürebiliyor; satır kaybolmasın.
// Önceki veride olup yenide olmayan maç 2 tura kadar korunur, sonra düşer.
function scKeep(prev,d){var miss=SC.miss||{},seen={},nm={};
((d&&d.leagues)||[]).forEach(function(l){(l.matches||[]).forEach(function(m){seen[m.id]=1;delete miss[m.id]})});
((prev&&prev.leagues)||[]).forEach(function(pl){(pl.matches||[]).forEach(function(m){if(seen[m.id])return;
var n=(miss[m.id]||0)+1;if(n>2){delete miss[m.id];return}miss[m.id]=n;
var tl=null;(d.leagues=d.leagues||[]).forEach(function(l){if(l.id===pl.id)tl=l});
if(!tl){tl={id:pl.id,flag:pl.flag,name:pl.name,matches:[]};d.leagues.push(tl)}tl.matches=tl.matches||[];tl.matches.push(m)})});
SC.miss=miss;return d}
// ESPN durum metni İngilizce gelir; bilinenleri çevir, bilinmeyeni olduğu gibi bırak.
function scDet(d){d=String(d||'').trim();var T={'Scheduled':'Planlandı','FT':'Maç sonu','Final':'Maç sonu','Full Time':'Maç sonu','HT':'Devre arası','Halftime':'Devre arası','Postponed':'Ertelendi','Delayed':'Ertelendi','Canceled':'İptal','Cancelled':'İptal','Suspended':'Durduruldu','Abandoned':'Tatil edildi','AET':'Uzatmalar sonrası','FT-Pens':'Penaltılar sonrası','Final/OT':'Uzatmalar sonrası'};return T[d]||d}
// ESPN oranı 'BES -425' biçiminde (kısaltma + Amerikan oranı): eksi = o takım favori.
function oddsTxt(o){var m=String(o||'').trim().match(/^([A-Za-z]{2,5})\s*([-+])\d/);if(!m||!SC.detail)return o;
var up=function(t){return normK(t)},ab=up(m[1]),H=SC.detail.m.home,A=SC.detail.m.away;
var who=up(H).indexOf(ab)===0?'h':up(A).indexOf(ab)===0?'a':null;if(!who)return o;
var fav=(m[2]==='-')===(who==='h')?H:A;return fav}
export function scClock(m){var c=String(m.clock||''),dt=String(m.detail||'');
if(/^(HT|Halftime|Half Time)$/i.test(dt))return 'İY';
return (dt.indexOf('+')>=0&&c.indexOf('+')<0)?dt:(c||dt||'CANLI')}
export function scInit(){SC.date=scKey(new Date());var di=$('#scDate');if(di)di.value=scToInput(SC.date);scLoad(true);liveLoad(true)}
export function scEnter(){renderScores();scLoad(false)}
// Alt katmanların çağırdığı fonksiyonlar (H kancası)
Object.assign(H,{scOpen,scLoad});
