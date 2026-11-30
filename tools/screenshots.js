// README ekran görüntülerini canlı siteden yeniler:  node tools/screenshots.js [site-url]
// Gerekir: playwright (npm i -g playwright) + pillow (pip install pillow). Çıktı: docs/img/*.jpg
const {chromium,devices}=require('playwright');
const {execFileSync}=require('child_process');
const path=require('path'),fs=require('fs');
const OUT=path.join(__dirname,'..','docs','img')+path.sep;
const U=process.argv[2]||'https://p9ggcdpkmw-maker.github.io/radar/';
(async()=>{fs.mkdirSync(OUT,{recursive:true});const b=await chromium.launch();
const m=await b.newContext(Object.assign({},devices['iPhone 13'],{serviceWorkers:'block',colorScheme:'dark',deviceScaleFactor:2}));
const p=await m.newPage();await p.goto(U+'?shot=1');await p.waitForTimeout(5000);
for(const [v,n] of [['feed','tarama'],['market','nabiz'],['scores','saha'],['saved','kasa'],['menu','araclar']]){
  await p.click('.tb[data-view="'+v+'"]');await p.waitForTimeout(v==='market'||v==='scores'?5000:2500);await p.screenshot({path:OUT+'mobil-'+n+'.png'});console.log(n)}
const d=await b.newContext({viewport:{width:1440,height:900},serviceWorkers:'block',colorScheme:'dark'});
const q=await d.newPage();await q.goto(U+'?shot=1');await q.waitForTimeout(5000);await q.screenshot({path:OUT+'pc-tarama.png'});
await q.click('[data-view="market"]');await q.waitForTimeout(5000);await q.screenshot({path:OUT+'pc-nabiz.png'});
await b.close();
execFileSync('python3',['-c',`
from PIL import Image;import glob,os
for f in glob.glob(${JSON.stringify(OUT)}+'*.png'):
    im=Image.open(f).convert('RGB');w=540 if os.path.basename(f).startswith('mobil') else 1100
    im.resize((w,int(im.height*w/im.width)),Image.LANCZOS).save(f[:-4]+'.jpg',quality=82,optimize=True);os.remove(f)`]);
console.log('docs/img/ güncellendi')})();
