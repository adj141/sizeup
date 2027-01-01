const path=require('path');
// Nov 12 2026 (AJ): remove the Side C hall window (w2h); build the approved roof-hole rules R1–R7
// (not R8 cut-and-hold). Fire behavior is cited to the UL FSRI vertical ventilation study (Kerber 2013)
// and the FSRI attic study. Cut times are teaching values (TV).
// Run: node roof-hole-nov12.js
global.window={};const B=require(require('path').resolve(__dirname,'..')+'/src/buildings.js');const M=require(require('path').resolve(__dirname,'..')+'/src/model.js');
const fs=require('fs');const V=eval(fs.readFileSync(require('path').resolve(__dirname,'..')+'/src/visual.js','utf8')+';SizeupVisual');
const {chromium}=require('playwright-core');
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('  FAIL:',m);}};const sec=n=>console.log('# '+n);
const URL='file://'+require('path').resolve(__dirname,'..')+'/index.html#noautoplay#nowhatsnew';
const scn=(o={})=>({format:'sizeup-scenario',v:2,sceneId:'house',origin:o.origin||'br3',fuel:o.fuel||'modern',preburn:o.preburn||360,openings:o.openings||{fd:'open'},doors:o.doors||{},occupant:'none',wind:{dir:'calm',spd:0},glass:'fails',seed:o.seed||7,actions:[],tNow:0,mode:'solo',companies:M.PRESETS.generic.companies()});
const mk=(o={})=>{const S=M.create(B.house,scn(o));M.run(S,S.tArr);return S;};
const openRoof=(S,zone,extra={})=>{M.act(S,{kind:'_roofdone',zone,t:S.t,...extra});M.run(S,1);};

sec('w2h is gone; kitchen-fire Side C at 2:05 matches AJ\'s original timeline');
{ok(!B.house.openings.some(o=>o.id==='w2h'),'buildings.js has no opening w2h');
 ok(!M.viewOf(B.house,'C').openings.some(o=>o.id==='w2h'),'Side C view has no w2h');
 const ug=M.UGLASS.on,vf=M.VFO.on;M.UGLASS.on=false;M.VFO.on=false;if(M.GARAGE)M.GARAGE.on=false;if(M.HGLASS)M.HGLASS.on=false;
 const S=M.create(B.house,{sceneId:'house',origin:'kit',fuel:'modern',preburn:210,openings:{},doors:{},occupant:'none',wind:{dir:'calm',spd:0},glass:'fails',seed:10,actions:[],tNow:0,companies:M.PRESETS.generic.companies()});
 for(let t=0;t<210+125;t++)M.step(S);const ov=M.openingVis(S);
 ok(['w1k','rd','w1bk'].every(k=>S.o[k].state==='closed'&&ov[k].vol<=1&&ov[k].vel<=1),`T+2:05: kitchen glass intact, gap smoke only (w1k vol ${ov.w1k.vol} vel ${ov.w1k.vel})`);
 ok(Object.keys(ov).filter(k=>/^w2/.test(k)).every(k=>ov[k].rate<=.01),'T+2:05: no smoke from the 2nd-floor windows yet');
 const vC=V.build(S,B.house,M,'C');ok(vC.emitters.every(e=>e.kind!=='leak'||e.y>=262),'T+2:05 Side C: the only smoke is gap seepage at the 1st-floor kitchen glass');
 ok(!S.o.w2h,'model state has no w2h');
 M.UGLASS.on=ug;M.VFO.on=vf;}

sec('R4: cut time 4:00 from the aerial, 5:00 off ground ladders (TV)');
{ok(M.DEF_SET.vertical===300&&M.DEF_SET.aerialFactor===.8,'DEF_SET still 300 s × 0.8 aerial (TV)');
 const S=mk();M.act(S,{kind:'assign',co:'L1',task:'vvent',zone:'br3',t:S.t});M.run(S,1);
 const t=S.tasks.find(x=>x.kind==='vvent');ok(t&&t.end-t.start===240,`L1 from the aerial cuts in 4:00 (${t&&t.end-t.start} s)`);
 ok(t.size==='4x4','default hole size is 4×4');ok(t.spots&&t.spots.A&&t.spots.C&&t.spots.B&&t.spots.D,'task stores spots for A, B, C and D');
 const ev=S.events.filter(e=>e.kind==='order').pop();ok(ev&&/\(TV\)/.test(ev.msg)&&/4x4/.test(ev.msg),'order names the 4×4 hole and marks the cut time as TV: '+ev.msg);
 const S2=mk();M.act(S2,{kind:'assign',co:'R1',task:'vvent',zone:'br3',size:'4x8',t:S2.t});M.run(S2,1);
 const t2=S2.tasks.find(x=>x.kind==='vvent');const f=M.DEF_SET.vertical*(1+M.DEF_SET.shortStaff*Math.max(0,M.DEF_SET.refStaff-S2.cos.find(c=>c.id==='R1').staff));
 ok(t2&&Math.abs((t2.end-t2.start)-f)<1,`R1 off ground ladders: 5:00 TV, times the existing short-staff factor (${t2&&t2.end-t2.start} s, expected ${f})`);
 ok(t2.size==='4x8','4×8 can be ordered');}

sec('R1: hole over the fire, inlet open, no water: flashover and flame at the hole in 15–30 s [FSRI-VV Exp 5/6]');
{const rows=[];
 for(const seed of [1,3,7,10,42]){const S=mk({seed});const t0=S.t;openRoof(S,'br3');let fo=null,flame=null,att=null;
  for(let i=0;i<90;i++){M.step(S);if(!fo&&S.z.br3.flashed)fo=S.t-t0;const v=M.openingVis(S)['roof:br3'];if(!flame&&v&&v.flame>.04)flame=S.t-t0;if(!att&&S.z.attic.ign)att=S.t-t0;if(fo&&flame&&att)break;}
  rows.push({seed,fo,flame,att});ok(fo>=15&&fo<=30,`seed ${seed}: fire room flashes ${fo} s after the hole opens (15–30)`);
  ok(flame>=15&&flame<=30,`seed ${seed}: flame at the hole at ${flame} s`);
  ok(S.events.some(e=>e.kind==='flashover'&&e.zone==='br3'&&e.src==='FSRI-VV'&&e.roof==='over'),`seed ${seed}: flashover event cites FSRI-VV / over the fire`);}
 ok(rows.every(r=>r.att!=null&&r.att<=60),'R7: attic ignites within a minute of pushing the ceiling over the fire (TV rate; FSRI-VV: fire will extend into the attic)');
 console.log('  R1 times',rows);}

sec('R1 does not apply without an inlet, or when ROOFV is off');
{const S=mk({openings:{}});const t0=S.t;openRoof(S,'br3');let fo=null;for(let i=0;i<200;i++){M.step(S);if(S.z.br3.flashed){fo=S.t-t0;break;}}
 ok(!fo||fo>30,`front door closed: not the 15–30 s clock (FO ${fo})`);
 const on=M.ROOFV.on;M.ROOFV.on=false;const S2=mk({seed:7});const t1=S2.t;openRoof(S2,'br3');let fo2=null;for(let i=0;i<300;i++){M.step(S2);if(S2.z.br3.flashed){fo2=S2.t-t1;break;}}
 ok(fo2>30,`ROOFV.off: existing VFO clock is unchanged (${fo2} s, not 15–30)`);M.ROOFV.on=on;}

sec('R2: hole away from the fire: fire room takes more than 3 min; room under the hole may heat but is not forced to flash [FSRI-VV Exp 10]');
{const rows=[];
 for(const seed of [1,7,10]){const S=mk({seed});const t0=S.t;openRoof(S,'br1');let fo=null,fo1=null;
  for(let i=0;i<300;i++){M.step(S);if(!fo&&S.z.br3.flashed)fo=S.t-t0;if(!fo1&&S.z.br1.flashed)fo1=S.t-t0;if(fo)break;}
  rows.push({seed,fo,fo1,Tbr1:+S.z.br1.T.toFixed(2)});
  ok(fo>180&&fo<=240,`seed ${seed}: fire room flashes ${fo} s after a remote hole (more than 3 min, ≤ 4:00 TV)`);
  ok(S.events.some(e=>e.kind==='flashover'&&e.zone==='br3'&&e.roof==='remote'),`seed ${seed}: marked as a remote roof vent`);}
 ok(rows.every(r=>!r.fo1),'Exp 9/10: the room under the remote hole is not forced to flash (it may, if fire is pulled along the path)');
 console.log('  R2 times',rows);}

sec('R3: 4×4 and 4×8 — neither slows flashover without water [FSRI-VVR]');
{const foOf=size=>{const S=mk({seed:7});const t0=S.t;openRoof(S,'br3',{size});for(let i=0;i<90;i++){M.step(S);if(S.z.br3.flashed)return S.t-t0;}return null;};
 const a=foOf('4x4'),b=foOf('4x8');ok(a>=15&&a<=30&&b>=15&&b<=30,`both sizes still flash in 15–30 s without water (4×4 ${a} s, 4×8 ${b} s)`);
 const S=mk();openRoof(S,'br3',{size:'4x8',tap:{side:'A',x:745,y:108}});ok(S.o['roof:br3'].size==='4x8'&&S.o['roof:br3'].spots.A.hole,'4×8 opening stores size and a visible hole on Side A');}

sec('R5/R6: hole at the tapped spot; far-side column behind the ridge; spots on B and D');
{const tap={side:'A',x:745,y:108};const sp=M.roofHoleSpots(B.house,tap,'br3');
 ok(sp.A&&sp.A.hole&&sp.A.x===745&&sp.A.y===108,'Side A (tapped): hole at the tap');
 ok(sp.C&&!sp.C.hole&&Math.abs(sp.C.y-(B.house.views.C.ridge.y+6))<1,'Side C: no hole on that slope, column at the ridge (y '+sp.C.y+')');
 ok(sp.B&&!sp.B.hole&&sp.D&&!sp.D.hole,'Sides B and D have roof spots (column at the gable peak)');
 const S=mk();openRoof(S,'br3',{tap});
 const vA=V.build(S,B.house,M,'A'),vC=V.build(S,B.house,M,'C'),vB=V.build(S,B.house,M,'B'),vD=V.build(S,B.house,M,'D');
 const eA=vA.emitters.find(e=>e.kind==='roof'),eC=vC.emitters.find(e=>e.kind==='roof');
 ok(eA&&Math.abs(eA.x-745)<1&&Math.abs(eA.y-108)<1,'Side A smoke comes from the tapped spot');
 ok(eC&&Math.abs(eC.y-(B.house.views.C.ridge.y+6))<1,'Side C smoke rises behind the ridge');
 ok(vB.emitters.some(e=>e.kind==='roof')&&vD.emitters.some(e=>e.kind==='roof'),'Sides B and D draw a roof column');
 // no tap (Quick Order): still gets spots from the default Side A roof mark
 const S2=mk();openRoof(S2,'br3');ok(S2.o['roof:br3'].spots.A.hole&&S2.o['roof:br3'].spots.C&&!S2.o['roof:br3'].spots.C.hole,'untapped (Quick Order) hole uses the default room spot and still hides the hole on Side C');}

sec('R7: opening the roof and pushing the ceiling extends fire into the attic [FSRI-VV]');
{const S=mk({seed:7});ok(!S.z.attic.ign,'attic not yet involved at arrival');
 const ceil=Object.values(S.c).find(c=>c.type==='ceiling'&&(c.a==='br3'||c.b==='br3'));
 ok(ceil&&ceil.state!=='breached','ceiling over the fire room is still intact');
 openRoof(S,'br3');ok(ceil.state==='breached','ceiling is pushed when the roof opens');
 let att=null;for(let i=0;i<90;i++){M.step(S);if(S.z.attic.ign){att=i+1;break;}}
 ok(att!=null&&att<=60,`attic ignites ${att} s after the ceiling is pushed over the fire`);
 ok(S.events.some(e=>e.kind==='spread'&&/Attic/.test(e.msg)),'event: fire has extended into the attic');}

sec('UI: hole size, TV cut-time note, countdown, hole on Side A, column behind the ridge on C, no hall window');
(async()=>{
 const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await br.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
 await p.goto(URL);await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);
 await p.evaluate(async s=>{const z=window.__sizeup;await z.loadScenario(s);z.A.playing=false;z.advance(30);z.syncUI();z.renderBoard();scrollTo(0,0);},scn());
 await p.waitForTimeout(400);
 await p.locator('#ventFab').tap();await p.waitForTimeout(200);
 const nC=await p.evaluate(()=>{const z=window.__sizeup;z.A.S.walked.C=z.A.S.t;z.setSide('C');z.syncUI();return{n:document.querySelectorAll('#vtLayer .vto').length,w2h:!!document.querySelector('#vtLayer .vto[data-id="w2h"]')};});
 ok(!nC.w2h&&nC.n===8,'pick mode on Side C: 8 openings and no hall window');
 await p.evaluate(()=>{const z=window.__sizeup;z.setSide('A');z.syncUI();});await p.waitForTimeout(200);
 const c=await p.evaluate(()=>window.__sizeup.sceneToClient(745,108));
 await p.touchscreen.tap(c.x,c.y);await p.waitForTimeout(400);
 const sh=await p.evaluate(()=>{const s=document.querySelector('#sh-vt');return{title:(s.querySelector('.sh b')||{}).childNodes?[...s.querySelector('.sh b').childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim():'',sizes:[...s.querySelectorAll('[data-size]')].map(b=>b.dataset.size),on:(s.querySelector('[data-size].on')||{}).dataset.size,note:(s.querySelector('.rhnote')||{}).textContent||'',tap:window.__sizeup.VT.tap,room:window.__sizeup.VT.room,foot:/Training prototype · not for operational use/.test(s.textContent)};});
 ok(sh.title==='Roof, Side A','roof sheet opens');ok(sh.sizes.join()==='4x4,4x8'&&sh.on==='4x4','hole size 4×4 or 4×8, default 4×4');
 ok(/4:00/.test(sh.note)&&/5:00/.test(sh.note)&&/\(TV\)/.test(sh.note),'note: 4:00 aerial / 5:00 ground ladders, marked TV');
 ok(/Without water/.test(sh.note),'note: without water the hole adds air');
 ok(sh.tap&&Math.abs(sh.tap.x-745)<30&&sh.room==='br3',`tap stored near 745,108 and preselects the primary bedroom (${JSON.stringify(sh.tap)}, ${sh.room})`);
 ok(sh.foot,'training label in the sheet');
 await p.locator('#sh-vt .vtgo').tap();await p.waitForTimeout(400);
 const a=await p.evaluate(()=>window.__sizeup.A.scn.actions.filter(x=>x.kind==='vent'||x.kind==='assign').slice(-1)[0]);
 ok(a&&(a.type==='vertical'||a.task==='vvent')&&a.zone==='br3'&&a.size==='4x4'&&a.tap,'Vent sends size and tap with the existing vertical-vent order');
 // jump to mid-cut: L1 arrives at 540, cuts 240 s
 await p.evaluate(()=>{const z=window.__sizeup,S=z.A.S;const t=S.tasks.find(t=>t.kind==='vvent');z.advance(Math.max(1,Math.round(t.start+120-S.t)));z.syncUI();z.renderBoard();z.rhDraw();});
 await p.waitForTimeout(300);
 const cut=await p.evaluate(()=>{const L=document.querySelector('#rhLayer');return{html:L&&L.innerHTML||'',lab:(L&&L.textContent)||'',poly:!!(L&&L.querySelector('polygon'))};});
 ok(cut.poly&&/Saw crew cutting/.test(cut.lab)&&/\(TV\)/.test(cut.lab),'Side A while cutting: dashed hole and a TV countdown ('+cut.lab.trim()+')');
 await p.evaluate(()=>{const z=window.__sizeup,S=z.A.S;const t=S.tasks.find(t=>t.kind==='vvent');z.advance(Math.round(t.end-S.t)+2);z.syncUI();z.renderBoard();z.rhDraw();});
 await p.waitForTimeout(300);
 const openA=await p.evaluate(()=>{const L=document.querySelector('#rhLayer');const z=window.__sizeup;const v=z.M.openingVis(z.A.S)['roof:br3'];return{hole:!!(L&&L.querySelector('polygon')),lab:L&&L.textContent||'',fill:(L&&[...L.querySelectorAll('polygon')].some(p=>(p.getAttribute('fill')||'').includes('0b0807')))||false,open:!!v,side:z.A.side};});
 ok(openA.hole&&openA.fill&&openA.open,'Side A after the cut: a dark hole is drawn at the tapped spot');
 await p.evaluate(()=>{const z=window.__sizeup;z.A.S.walked.C=z.A.S.t;z.setSide('C');z.syncUI();z.renderBoard();z.rhDraw();});
 await p.waitForTimeout(300);
 const openC=await p.evaluate(()=>{const z=window.__sizeup;const L=document.querySelector('#rhLayer');const vis=z.A.vis||{};const e=(vis.emitters||[]).find(e=>e.kind==='roof');const ridge=z.M.viewOf(z.A.B,'C').ridge;return{polys:(L&&L.querySelectorAll('polygon').length)||0,ey:e&&e.y,ridge:ridge.y,has:!!e};});
 ok(openC.polys===0,'Side C: the hole is not drawn on the near slope');
 ok(openC.has&&Math.abs(openC.ey-(openC.ridge+6))<2,'Side C: the smoke column rises behind the ridge');
 ok(p.errs.length===0,'no page errors '+p.errs.join(' | '));
 await br.close();
 console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
