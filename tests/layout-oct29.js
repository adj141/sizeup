const path=require('path');
// Oct 29 (AJ picked layout mockup A: "make the screen showing the structure bigger because it is obscured when the update text comes across").
// Drill screen: side tabs + Side/Floor chips in a row above the photo, photo fills the width with no black bands (zoomed up to 1.3x but the
// whole building stays in view), update line (#toast) in a strip below the photo, never over it, with More -> recent updates sheet.
// Fire Origin / Conditions keep the old fit, so tap-to-place is unchanged.
const {chromium}=require('playwright-core');
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('  FAIL:',m);}};const sec=n=>console.log('# '+n);
const URL='file://'+require('path').resolve(__dirname,'..')+'/index.html';
const VP={phone:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true},land:{viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true},desk:{viewport:{width:1280,height:800}}};
const I=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
(async()=>{const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
async function drill(vn,sample='house'){const p=await br.newPage(VP[vn]);p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
 await p.goto(URL+'#noautoplay#nowhatsnew');await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);
 await p.locator(`.sample[data-sample=${sample}]`).click();await p.waitForTimeout(300);
 const o=await p.$$eval('#roomSel option',o=>o.map(x=>x.value).filter(Boolean));await p.selectOption('#roomSel',o.includes('br4')?'br4':o[0]);
 await p.locator('#toDial').click();await p.waitForTimeout(250);await p.locator('#toBoard').click();await p.waitForTimeout(500);
 await p.evaluate(()=>{const z=window.__sizeup;z.A.playing=false;z.syncUI();scrollTo(0,0);});return p;}
const box=(p,s)=>p.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height};},s);
const geo=p=>p.evaluate(()=>{const z=window.__sizeup,R=s=>{const r=document.querySelector(s).getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}};
 const st=R('#stage'),q=z.photoRect();const vis={x:Math.max(q.x,st.x),y:Math.max(q.y,st.y)};vis.w=Math.min(q.x+q.w,st.x+st.w)-vis.x;vis.h=Math.min(q.y+q.h,st.y+st.h)-vis.y;
 return{st,q,vis,strip:R('#updStrip'),vb:R('#viewbar'),toast:R('#toast'),cv:R('#cv'),ov:R('#ov'),inStrip:!!document.querySelector('#updStrip #toast'),tabsUp:!!document.querySelector('#viewbar #sideTabs'),chipsUp:!!document.querySelector('#viewbar .chips'),
  note:(()=>{const n=document.querySelector('#vfoot .vnote');const r=n.getBoundingClientRect();return r.height>0&&r.top>=0&&r.bottom<=innerHeight&&/Training prototype · not for operational use/.test(n.textContent)&&getComputedStyle(n).visibility!=='hidden';})(),vw:innerWidth,vh:innerHeight};});
async function update(p){for(let i=0;i<10;i++){await p.locator('#adv1').first().click();await p.waitForTimeout(200);const t=await p.evaluate(()=>{const e=document.querySelector('#toast');return e.classList.contains('show')&&/^T\+\d+:\d\d · /.test(e.textContent)?e.textContent:''});if(t)return t;}return '';}

for(const vn of ['phone','land','desk']){sec(`${vn}: drill layout`);const p=await drill(vn);
 const n0=await p.evaluate(()=>(window.__sizeup.A.updLog||[]).length);const txt=await update(p);await p.evaluate(()=>scrollTo(0,0));
 ok(!!txt,`${vn}: an update appears in the update line (${txt.slice(0,60)})`);
 ok(await p.evaluate(()=>(window.__sizeup.A.updLog||[]).length)>n0,`${vn}: the update goes into the recent-updates list`);
 const g=await geo(p);
 ok(g.inStrip&&g.tabsUp&&g.chipsUp,`${vn}: update line in the strip, side tabs and chips in the row above the photo`);
 ok(I(g.strip,g.st)===0&&I(g.toast,g.st)===0,`${vn}: update strip never overlaps the photo (strip ${JSON.stringify(g.strip)} stage ${JSON.stringify(g.st)})`);
 ok(I(g.vb,g.st)===0,`${vn}: side-tab row is above the photo, not over it`);
 ok(g.note,`${vn}: "Training prototype · not for operational use" visible under the photo`);
 ok(Math.abs(g.cv.x-g.ov.x)<1&&Math.abs(g.cv.y-g.ov.y)<1&&Math.abs(g.cv.w-g.ov.w)<1&&Math.abs(g.cv.h-g.ov.h)<1,`${vn}: smoke/flow overlay canvas sits exactly on the photo canvas`);
 if(vn==='phone'){ok(Math.abs(g.vis.w-g.vw)<1&&Math.abs(g.vis.h-g.st.h)<1.5,`phone: photo fills the width with no black bands (${Math.round(g.vis.w)}x${Math.round(g.vis.h)} in ${Math.round(g.st.w)}x${Math.round(g.st.h)})`);
  ok(g.vis.h>=205&&g.vis.h<=230,`phone: house photo about 390x215 (was 390x165 between bands): ${Math.round(g.vis.h)}`);
  ok(g.strip.y>=g.st.y+g.st.h-1,'phone: strip is below the photo');}
 if(vn==='land'){ok(Math.abs((g.strip.y+g.strip.h/2)-(g.vb.y+g.vb.h/2))<8&&g.strip.y+g.strip.h<=g.st.y+1,'landscape: update strip sits in the row above the photo');
  ok(g.vis.h>=195&&g.vis.w>=460&&g.st.y+g.st.h<=g.vh-50,`landscape: photo ${Math.round(g.vis.w)}x${Math.round(g.vis.h)} fits above the tab bar`);
  ok(await p.evaluate(()=>getComputedStyle(document.querySelector('#s4 .board .left')).position)==='static','landscape: the scene scrolls away so the tabs below can be reached');}
 if(vn==='desk'){ok(g.vis.w>=600&&g.vis.h>=260&&g.strip.y>=g.st.y+g.st.h-1,`desktop: photo ${Math.round(g.vis.w)}x${Math.round(g.vis.h)}, strip below it`);}
 // More -> recent updates
 await p.locator('#updMore').click();await p.waitForTimeout(350);
 const sh=await p.evaluate(()=>{const s=document.querySelector('#sh-updates');const rows=[...s.querySelectorAll('.updrow')].map(r=>r.textContent);return{on:s.classList.contains('on'),rows,last:window.__sizeup.A.updLog.slice(-1)[0].m};});
 ok(sh.on&&sh.rows.length>=1,`${vn}: More opens the recent updates (${sh.rows.length} rows)`);
 ok(sh.rows.length&&sh.last.replace(/^T\+/,'').replace(' · ','')===sh.rows[0].replace(/^T\+/,''),`${vn}: newest update first (${(sh.rows[0]||'').slice(0,50)})`);
 await p.locator('#sh-updates [data-close]').click();await p.waitForTimeout(350);ok(await p.evaluate(()=>!document.querySelector('#sh-updates').classList.contains('on')),`${vn}: the updates sheet closes`);
 // new update while the strip is idle still shows; and the list grows
 await p.waitForTimeout(4700);ok(await p.evaluate(()=>!document.querySelector('#toast').classList.contains('show')&&document.querySelector('#toast').textContent.length>0),`${vn}: after a few seconds the last update stays readable in the strip (dimmed)`);
 const t2=await update(p);ok(!!t2,`${vn}: the next update shows again (${t2.slice(0,50)})`);
 ok(p.errs.length===0,`${vn}: no page errors ${p.errs.join(' | ')}`);await p.close();}

sec('whole building stays in view on every side with a picture, both sample buildings, all orientations');
for(const sample of ['house','mixed'])for(const vn of ['phone','land','desk']){const p=await drill(vn,sample);
 for(const sd of 'ABCD'){const r=await p.evaluate(sd=>{const z=window.__sizeup;z.setSide(sd);z.syncUI();const V=z.curView();if(!V||!V.has)return null;
   const st=document.querySelector('#stage').getBoundingClientRect(),q=z.photoRect(),a=z.sceneToClient(V.bldg.x0,V.H/2),b=z.sceneToClient(V.bldg.x1,V.H/2),top=z.sceneToClient(0,0),bot=z.sceneToClient(0,V.H);
   return{a:a.x,b:b.x,l:st.left,r:st.right,top:top.y,bot:bot.y,st:st.top,sb:st.bottom,bands:q.w>=st.width-1?Math.abs(q.h-st.height):0,zoom:q.w/st.width};},sd);
  if(!r)continue;ok(r.a>=r.l-1&&r.b<=r.r+1,`${sample} ${vn} Side ${sd}: building ${Math.round(r.a)}..${Math.round(r.b)} inside the view ${Math.round(r.l)}..${Math.round(r.r)} (zoom ${r.zoom.toFixed(2)})`);
  ok(r.top>=r.st-1&&r.bot<=r.sb+1,`${sample} ${vn} Side ${sd}: top and bottom of the picture not cropped`);
  ok(r.bands<1.5,`${sample} ${vn} Side ${sd}: no black bands above/below a width-filling photo (${r.bands.toFixed(1)})`);}
 await p.close();}

sec('photo pixels land where the model thinks they are (fire/smoke drawn from the same mapping)');
for(const vn of ['phone','land','desk']){const p=await drill(vn);await p.addStyleTag({content:'.sinfo,.fochip,.sidetag{display:none!important}'});
 for(const sd of 'AC'){const pts=await p.evaluate(sd=>{const z=window.__sizeup;z.setSide(sd);z.syncUI();const V=z.curView();const out=[];for(let i=0;i<7;i++)for(let j=0;j<6;j++){const x=V.bldg.x0+(V.bldg.x1-V.bldg.x0)*(i+.5)/7,y=V.H*(.25+.6*(j+.5)/6);const c=z.sceneToClient(x,y);out.push({x,y,cx:c.x,cy:c.y});}return{pts:out,W:V.W,H:V.H,img:V.img||null};},sd);
  await p.waitForTimeout(900);const png=(await p.screenshot()).toString('base64');
  const r=await p.evaluate(async([png,pts,sd])=>{const z=window.__sizeup;const im=new Image();im.src='data:image/png;base64,'+png;await im.decode();const k=im.width/innerWidth;
   const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
   const src=sd==='A'?z.A.img:z.A.sideImgs[sd];const c2=document.createElement('canvas');c2.width=pts.W;c2.height=pts.H;const g2=c2.getContext('2d');g2.drawImage(src,0,0,pts.W,pts.H);
   const L=d=>.299*d[0]+.587*d[1]+.114*d[2];const shot=(x,y)=>L(g.getImageData(Math.round(x*k),Math.round(y*k),1,1).data),orig=(x,y)=>L(g2.getImageData(Math.round(x),Math.round(y),1,1).data);
   const corr=(a,b)=>{const n=a.length,ma=a.reduce((s,v)=>s+v,0)/n,mb=b.reduce((s,v)=>s+v,0)/n;let sab=0,sa=0,sb=0;for(let i=0;i<n;i++){sab+=(a[i]-ma)*(b[i]-mb);sa+=(a[i]-ma)**2;sb+=(b[i]-mb)**2;}return sab/Math.sqrt(sa*sb);};
   const P=pts.pts;const o=P.map(q=>orig(q.x,q.y)),s=P.map(q=>shot(q.cx,q.cy));const dx=pts.W*.05;const sh=P.map(q=>orig(Math.min(pts.W-1,q.x+dx),q.y));return{c:corr(o,s),ctrl:corr(sh,s)};},[png,pts,sd]);
  ok(r.c>0.65&&r.c>r.ctrl+0.15,`${vn} Side ${sd}: screen pixels match the photo at the mapped points (r=${r.c.toFixed(2)}, shifted control r=${r.ctrl.toFixed(2)})`);}
 await p.close();}

sec('tap-to-place on Fire Origin is unchanged after visiting the drill (spot checks with real clicks)');
for(const vn of ['phone','desk']){const p=await drill(vn);await p.evaluate(()=>{const z=window.__sizeup;z.show(2);});await p.waitForTimeout(400);
 ok(await p.evaluate(()=>!!document.querySelector('#stage #sideTabs')&&!!document.querySelector('#stage #toast')&&!!document.querySelector('#stage .chips')),`${vn}: on Fire Origin the side tabs, chips and message line are back on the picture`);
 for(const [sd,x,y,want] of [['B',215,200,'br4'],['C',1000,200,'br4'],['C',640,200,'hall2'],['B',330,470,'bsmt'],['A',600,200,'br2'],['D',300,200,'br3'],['A',400,320,'liv']]){
  const r=await p.evaluate(([sd,x,y])=>{const z=window.__sizeup;z.setSide(sd);const V=z.curView();const c=document.querySelector('#cv').getBoundingClientRect();const sc=Math.min(c.width/V.W,c.height/V.H);
   const q=z.photoRect();return{cx:c.x+(c.width-V.W*sc)/2+x*sc,cy:c.y+(c.height-V.H*sc)/2+y*sc,same:Math.abs(q.w-V.W*sc)<1&&Math.abs(q.x-(c.x+(c.width-V.W*sc)/2))<1};},[sd,x,y]);
  await p.mouse.click(r.cx,r.cy);await p.waitForTimeout(120);const o=await p.evaluate(()=>window.__sizeup.A.scn.origin);
  ok(r.same&&o===want,`${vn}: tap Side ${sd} (${x},${y}) -> ${o} (want ${want}); Fire Origin keeps the plain fit (${r.same})`);}
 await p.close();}
await br.close();console.log(`layout-oct29 suite: ${pass} pass, ${fail} fail`);})();
