// Dec 31 (AJ approved garage diagnosis fixes):
//  - a burned-through overhead door is drawn as an open doorway (dark opening, door face gone); a closed door is unchanged
//  - late updates report flames no longer showing and a fire dying down
//  - the FLASHOVER badge clears once visible flames in the flashed room die down, and returns only at flashover conditions
//  - the closed garage-to-house door burns through after garageEntryDoor (TV, default 1200 s) of hot-garage exposure, then the kitchen ignites;
//    a knocked-down garage fire, or the door opened by crews, does not burn it through
// Model checks run in node; picture checks run in Chromium and WebKit at 390x844 with touch.
const {chromium,webkit}=require('playwright-core');
const path=require('path'),fs=require('fs');const ROOT=path.resolve(__dirname,'..');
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
  await load();let b=await box();const closed0=await pixels(await shot(p),b);
  await adv(270);b=await box();const closed270=await pixels(await shot(p),b);
  ok(b.state==='closed',`${en}: door still closed at T+4:30`);
  ok(closed270.mid>120,`${en}: closed door face stays light at T+4:30 (mid ${closed270.mid.toFixed(0)})`);
  ok(Math.abs(closed270.mid-closed0.mid)<45,`${en}: closed door unchanged from arrival (${closed0.mid.toFixed(0)} -> ${closed270.mid.toFixed(0)})`);
  await adv(330);b=await box();const t10=await pixels(await shot(p),b);
  ok(b.state==='failed',`${en}: door burned through by T+10`);
  ok(t10.mid<45,`${en}: burned-through door is a dark opening at T+10 (mid ${t10.mid.toFixed(0)})`);
  ok(t10.low>t10.mid+8,`${en}: broken panel pieces remain along the bottom at T+10 (bottom ${t10.low.toFixed(0)} vs middle ${t10.mid.toFixed(0)})`);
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
