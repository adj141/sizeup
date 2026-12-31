// Dec 31 (AJ approved garage diagnosis fixes):
//  - a burned-through overhead door is drawn as an open doorway (dark opening, door face gone); a closed door is unchanged
//  - late updates report flames no longer showing and a fire dying down
//  - the FLASHOVER badge clears once visible flames in the flashed room die down, and returns only at flashover conditions
//  - the closed garage-to-house door burns through after garageEntryDoor (TV, default 1200 s) of hot-garage exposure, then the kitchen ignites;
//    a knocked-down garage fire, or the door opened by crews, does not burn it through
// Model checks run in node; picture checks run in Chromium and WebKit at 390x844 with touch.
const {chromium,webkit}=require('playwright-core');
const path=require('path'),fs=require('fs'),http=require('http');const ROOT=path.resolve(__dirname,'..');
global.window={};const M=require(ROOT+'/src/model.js'),BLD=require(ROOT+'/src/buildings.js');
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m);}};
const fmt=t=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
const mk=(o={},set={})=>M.create(JSON.parse(JSON.stringify(BLD.house)),{sceneId:'house',origin:'gar',fuel:'modern',preburn:210,openings:{},doors:{},occupant:'none',wind:{dir:'calm',spd:0},glass:'fails',seed:7,actions:[],tNow:0,companies:M.PRESETS.generic.companies(),settings:{...M.DEF_SET,...set},...o});
const start=S=>{M.run(S,S.scn.preburn);S.tArr=S.scn.preburn;return S;};
const now=S=>S.t-S.tArr;

// ---- garage-to-house door
ok(M.DEF_SET.garageEntryDoor===1200,'default garageEntryDoor is 1200 s');
{const S=start(mk());let bt=null,kit=null,gd=null,att=null;
 for(let i=0;i<70*60;i++){M.step(S);if(bt==null&&S.c['gar-kit'].burnedThrough)bt=now(S);if(kit==null&&S.z.kit.ign)kit=now(S);if(gd==null&&S.o.gd.state==='failed')gd=now(S);if(att==null&&S.z.attic.ign)att=now(S);}
 ok(bt!=null&&bt>gd&&bt>att,`gar-kit burns through (${fmt(bt)}) after the overhead door (${fmt(gd)}) and the attic extension (${fmt(att)})`);
 ok(bt>17*60&&bt<23*60,`gar-kit burns through around T+20 (${fmt(bt)})`);
 ok(S.c['gar-kit'].state==='open','burned-through gar-kit stands open');
 ok(kit!=null&&kit>bt,`kitchen ignites after the door burns through (door ${fmt(bt)}, kitchen ${fmt(kit)})`);
 ok(S.events.some(e=>/Garage entry door has burned through/.test(e.msg)),'burn-through event logged');}
{const a=start(mk({}, {garageEntryDoor:600})),b=start(mk());let ta=null,tb=null;
 for(let i=0;i<40*60;i++){M.step(a);M.step(b);if(ta==null&&a.c['gar-kit'].burnedThrough)ta=now(a);if(tb==null&&b.c['gar-kit'].burnedThrough)tb=now(b);}
 ok(ta!=null&&tb!=null&&ta<tb-120,`the setting moves the time (600 s: ${fmt(ta)}, 1200 s: ${fmt(tb)})`);}
{// knocked-down garage fire: put the garage out early and keep it out
 const S=start(mk());for(let i=0;i<120;i++)M.step(S);
 for(let i=0;i<60*60;i++){const g=S.z.gar;g.wet=1;g.q=0;g.out=true;M.step(S);}
 ok(!S.c['gar-kit'].burnedThrough&&S.c['gar-kit'].state==='closed','knocked-down garage fire: gar-kit does not burn through');}
{// door opened by crews, then closed again by crews: an opened door is not "burned through"; once closed again it can burn through later
 const S=start(mk());for(let i=0;i<60;i++)M.step(S);M.act(S,{kind:'idoor',conn:'gar-kit',state:'open',t:S.t});
 for(let i=0;i<60;i++)M.step(S);ok(S.c['gar-kit'].state==='open'&&!S.c['gar-kit'].burnedThrough,'door opened by crews is open, not burned through');
 M.act(S,{kind:'idoor',conn:'gar-kit',state:'closed',t:S.t});for(let i=0;i<30;i++)M.step(S);
 ok(S.c['gar-kit'].state==='closed'&&!S.c['gar-kit'].burnedThrough,'door closed again by crews is closed, not marked burned through');
 let tb=null;for(let i=0;i<60*60;i++){M.step(S);if(tb==null&&S.c['gar-kit'].burnedThrough)tb=now(S);}
 ok(tb!=null,`closed again by crews, it is still a closed garage-to-house door and can burn through after sustained exposure (${fmt(tb)})`);}
{// other interior doors never burn through
 const S=start(mk({origin:'liv'}));for(let i=0;i<60*60;i++)M.step(S);
 const others=Object.values(S.c).filter(c=>c.type==='door'&&c.id!=='gar-kit'&&c.burnedThrough);ok(others.length===0,'no other interior door burns through');}

// ---- late updates and badge (garage-to-house door held shut so the garage fire decays alone, as in AJ's run)
{const S=start(mk({}, {garageEntryDoor:1e9}));let badgeOff=null,badgeOnAt=null,evFlame=null,evDecay=null,reShow=false;
 for(let i=0;i<80*60;i++){M.step(S);const t=now(S);
  if(badgeOnAt==null&&M.flashoverBadge(S))badgeOnAt=t;
  if(badgeOnAt!=null&&badgeOff==null&&!M.flashoverBadge(S))badgeOff=t;
  if(badgeOff!=null&&M.flashoverBadge(S))reShow=true;
  for(const e of S.events){if(evFlame==null&&/Flames are no longer showing from Attached garage/.test(e.msg))evFlame=e.t-S.tArr;if(evDecay==null&&/^Attached garage: the fire is dying down/.test(e.msg))evDecay=e.t-S.tArr;}}
 ok(badgeOnAt!=null&&badgeOnAt<5*60,`badge on after garage flashover (${fmt(badgeOnAt)})`);
 ok(badgeOff!=null&&badgeOff>50*60&&badgeOff<70*60,`badge clears after the garage flames die down (${fmt(badgeOff)})`);
 ok(S.z.gar.flashed,'internal flashed state kept');
 ok(!reShow,'badge does not re-show while the fire keeps dying');
 ok(evDecay!=null&&evDecay>45*60,`"fire is dying down" update logged (${fmt(evDecay)})`);
 ok(evFlame!=null&&badgeOff!=null&&Math.abs(evFlame-badgeOff)<=2,`"flames no longer showing" update logged when flames die (${fmt(evFlame)}, badge off ${fmt(badgeOff)})`);
 // badge off agrees with the renderer: no opening of the garage has flame above 0.04
 const ov=M.openingVis(S);const fl=Math.max(0,...BLD.house.openings.filter(o=>o.zone==='gar').map(o=>ov[o.id]?ov[o.id].flame:0));
 ok(fl<=.04||S.z.gar.out||!S.z.gar.foDim,`no visible garage flame while the badge is cleared by the garage (flame ${fl.toFixed(2)})`);}

// ---- pictures
const shot=async(p,label)=>{await p.waitForTimeout(900);return p.screenshot();};
(async()=>{
 const engines={chromium:()=>chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}),webkit:()=>webkit.launch()};
 for(const [en,launch] of Object.entries(engines)){const br=await launch();
  const p=await br.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+ROOT+'/index.html#noautoplay#nowhatsnew');await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);
  const load=async(set={})=>{await p.evaluate(async set=>{const z=window.__sizeup,M=z.M;await z.loadScenario({format:'sizeup-scenario',v:2,sceneId:'house',origin:'gar',fuel:'modern',preburn:210,openings:{},doors:{},occupant:'none',wind:{dir:'calm',spd:0},glass:'fails',seed:7,actions:[],tNow:0,mode:'solo',companies:M.PRESETS.generic.companies(),settings:set});z.A.playing=false;z.syncUI();},set);};
  // door pixels: map scene coords of the garage door to the screenshot
  const doorStats=async()=>{const r=await p.evaluate(()=>{const z=window.__sizeup;const o=z.A.B.openings.find(o=>o.id==='gd');const pr=z.photoRect();
    const sx=x=>pr.x+(x/z.A.B.W)*pr.w, sy=y=>pr.y+(y/z.A.B.H)*pr.h;return{x0:sx(o.x-o.w/2),x1:sx(o.x+o.w/2),y0:sy(o.y-o.h/2),y1:sy(o.y+o.h/2),state:z.A.S.o.gd.state,chip:document.querySelector('#foChip').classList.contains('show')};});
   const buf=await shot(p);return{r,buf};};
  // decode PNG with the browser itself
  const pixels=async(buf,box)=>{const b64=buf.toString('base64');return p.evaluate(async({b64,box})=>{const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();
    const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);const d=2;
    const x0=Math.round(box.x0*d),x1=Math.round(box.x1*d),y0=Math.round(box.y0*d),y1=Math.round(box.y1*d);const w=x1-x0,h=y1-y0;const px=g.getImageData(x0,y0,w,h).data;
    const band=(a,b)=>{let s=0,n=0;for(let y=Math.round(h*a);y<Math.round(h*b);y++)for(let x=Math.round(w*.15);x<Math.round(w*.85);x++){const i=(y*w+x)*4;s+=(px[i]+px[i+1]+px[i+2])/3;n++;}return s/n;};
    return{mid:band(.45,.7),low:band(.86,.97),all:band(.1,.97)};},{b64,box});};
  const adv=async s=>{await p.evaluate(s=>{const z=window.__sizeup;z.advance(s);z.syncUI();},s);};
  const box=async()=>(await doorStats()).r;
  await load();await adv(270);let b=await box();
  ok(b.state==='closed',`${en}: door still closed at T+4:30`);
  await adv(330);b=await box();const t10=await pixels(await shot(p),b);
  ok(b.state==='failed',`${en}: door burned through by T+10`);
  ok(t10.mid<45,`${en}: burned-through door is a dark opening at T+10 (mid ${t10.mid.toFixed(0)})`);
  // Dec 31.2: sharp charred edge. Just inside the left and right sides the burned-through door must already be dark.
  {const bx=b, img=await p.screenshot();const edges=await p.evaluate(async({b64,box})=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();
    const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
    return [[.025,.065],[.935,.975]].map(([a,z])=>{const x0=Math.round((box.x0+(box.x1-box.x0)*a)*2),x1=Math.round((box.x0+(box.x1-box.x0)*z)*2);
      const y0=Math.round((box.y0+(box.y1-box.y0)*.25)*2),y1=Math.round((box.y0+(box.y1-box.y0)*.85)*2);const d=g.getImageData(x0,y0,Math.max(1,x1-x0),y1-y0).data;
      let sum=0;for(let i=0;i<d.length;i+=4)sum+=(d[i]+d[i+1]+d[i+2])/3;return sum/(d.length/4);});},{b64:img.toString("base64"),box:bx});
   ok(edges.every(v=>v<55),`${en}: burned-through door has sharp edges, dark just inside both sides (${edges.map(v=>v.toFixed(0)).join(', ')})`);}

  // Dec 31.2: closed doors match the unburned photo, on the sample house and on an uploaded photo
  for(const kind of ['sample','photo']){
   const q=await br.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
   q.on('pageerror',e=>errs.push(e.message));
   const srv=http.createServer((req,res)=>{let u=decodeURIComponent(req.url.split('?')[0]);if(u==='/')u='/index.html';const f=path.join(ROOT,path.normalize(u));
     fs.readFile(f,(e,data)=>{if(e){res.statusCode=404;return res.end();}res.setHeader('Content-Type',{'.html':'text/html','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp'}[path.extname(f)]||'application/octet-stream');res.end(data);});});
   await new Promise(r=>srv.listen(0,'127.0.0.1',r));
   try{
    await q.goto(`http://127.0.0.1:${srv.address().port}/index.html#noautoplay#nowhatsnew`);await q.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);
    if(kind==='sample'){
      await q.evaluate(async()=>{const z=window.__sizeup,M=z.M;await z.loadScenario({format:'sizeup-scenario',v:2,sceneId:'house',origin:'gar',fuel:'modern',preburn:210,openings:{},doors:{},occupant:'none',wind:{dir:'calm',spd:0},glass:'fails',seed:7,actions:[],tNow:0,mode:'solo',companies:M.PRESETS.generic.companies(),settings:{garageDoor:1e9}});z.A.playing=false;z.syncUI();});
    }else{
      await q.setInputFiles('#fileUpload',path.join(ROOT,'assets/house.jpg'));await q.waitForFunction(()=>{const b=document.querySelector('#recGo');return b&&!b.hidden&&window.__sizeup.Recognize.mode==='sug';},null,{timeout:30000});
      await q.evaluate(()=>{const R=window.__sizeup.Recognize,W=window.__sizeup.A.B.W,H=window.__sizeup.A.B.H;R.ops.length=0;
       [{type:'garage',x:.68,y:.72,w:.24,h:.2},{type:'window',x:.25,y:.35,w:.05,h:.08},{type:'door',x:.36,y:.7,w:.04,h:.12}].forEach(o=>R.ops.push({...o,x:o.x*W,y:o.y*H,w:o.w*W,h:o.h*H}));
       document.querySelector('#recGo').click();});
      await q.waitForTimeout(500);await q.selectOption('#roomSel','gar');
      await q.evaluate(()=>{window.__sizeup.A.scn.preburn=210;window.__sizeup.A.scn.seed=7;document.querySelector('#toDial').click();document.querySelector('#toBoard').click();});
      await q.waitForTimeout(800);
      await q.evaluate(()=>{const z=window.__sizeup;z.A.S.set.garageDoor=1e9;z.A.playing=false;});
    }
    let elapsed=0;
    for(const t of [0,120,270,600]){
      if(t>elapsed)await q.evaluate(n=>{const z=window.__sizeup;z.advance(n);z.syncUI();},t-elapsed);elapsed=t;
      await q.waitForTimeout(t===0?1000:400);
      const r=await q.evaluate(()=>{const z=window.__sizeup,R=z.R(),cv=document.getElementById('cv'),V=z.curView();
        const o=V.openings.find(o=>o.type==='garage'&&!o.hidden),pr=z.photoRect();
        const view={x:pr.x-pr.canvas.x,y:pr.y-pr.canvas.y,w:pr.w,h:pr.h},d=cv.width/pr.canvas.w;
        const c=document.createElement('canvas');c.width=cv.width;c.height=cv.height;const g=c.getContext('2d');
        const x0=Math.round((view.x+(o.x-o.w/2)/V.W*view.w)*d),y0=Math.round((view.y+(o.y-o.h/2)/V.H*view.h)*d);
        const w=Math.round(o.w/V.W*view.w*d),h=Math.round(o.h/V.H*view.h*d);
        const vis=R.vis,sm=R.smoke.slice();
        const grab=v=>{R.vis=v;R.smoke.length=0;R.draw(view,d);g.clearRect(0,0,c.width,c.height);g.drawImage(cv,0,0);return g.getImageData(x0+2,y0+2,Math.max(1,w-4),Math.max(1,h-4)).data;};
        // unburned photo with the same time-of-day lighting and overall smoke darkening, and no fire effects
        const actual=grab(vis),photo=grab({...vis,lights:[],windows:[],flames:[]});
        R.vis=vis;R.smoke.push(...sm);R.draw(view,d);
        let max=0,changed=0,n=0;
        for(let i=0;i<actual.length;i+=4){const df=Math.max(Math.abs(actual[i]-photo[i]),Math.abs(actual[i+1]-photo[i+1]),Math.abs(actual[i+2]-photo[i+2]));if(df>max)max=df;if(df>4)changed++;n++;}
        const em=vis.emitters.filter(e=>e.key===o.id);
        return{state:z.A.S.o[o.id].state,max,changed,n,doorLight:vis.lights.some(l=>Math.abs(l.x-o.x)<1),smokeGlow:em.some(e=>e.glow>0),leak:em.length>0,rate:z.M.openingVis(z.A.S)[o.id].rate};
      });
      ok(r.state==='closed'&&r.changed===0&&!r.doorLight,`${en}: ${kind} closed garage door at T+${fmt(t)} matches the unburned photo (${r.changed}/${r.n} pixels differ, max ${r.max})`);
      if(r.rate>.01)ok(r.leak&&!r.smokeGlow,`${en}: ${kind} closed garage door at T+${fmt(t)} still leaks smoke, without glow`);
    }
   }finally{await q.close();await new Promise(r=>srv.close(r));}
  }

  // late stage, garage-to-house door held shut (setting) so the run matches AJ's: flames gone, badge cleared
  await load({garageEntryDoor:1e9});await adv(63*60);b=await box();const t63=await pixels(await shot(p),b);
  const st=await p.evaluate(()=>{const z=window.__sizeup,S=z.A.S;return{badge:z.M.flashoverBadge(S),chip:document.querySelector('#foChip').classList.contains('show'),flashed:S.z.gar.flashed,state:S.o.gd.state};});
  ok(st.state==='failed'&&t63.mid<40,`${en}: T+63 burned-through door is a dark opening (mid ${t63.mid.toFixed(0)})`);
  ok(!st.badge&&!st.chip&&st.flashed,`${en}: T+63 badge cleared while garage still marked flashed`);
  // updates via the +1 min button around the decay
  await load({garageEntryDoor:1e9});await adv(53*60);
  const toasts=[];for(let i=0;i<12;i++){await p.tap('#adv1');await p.waitForTimeout(150);toasts.push(await p.evaluate(()=>document.querySelector('#toast').textContent+' | '+document.querySelector('#prompt').innerText.replace(/\s+/g,' ')));}
  ok(toasts.some(t=>/dying down|no longer showing/.test(t)),`${en}: late +1 min updates report the fire dying down or flames no longer showing`);
  ok(!toasts.every(t=>/no major change/.test(t)),`${en}: late updates are not all "no major change"`);
  // default settings: fire enters the house
  await load();await adv(28*60);const k=await p.evaluate(()=>{const S=window.__sizeup.A.S;return{kit:S.z.kit.ign,door:S.c['gar-kit'].state,bt:!!S.c['gar-kit'].burnedThrough};});
  ok(k.kit&&k.bt&&k.door==='open',`${en}: with default settings the kitchen is burning by T+28 after gar-kit burned through`);
  ok(!errs.length,`${en}: no page errors ${errs}`);await p.close();await br.close();}
 console.log(`garage-late-dec31 suite: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);})();
