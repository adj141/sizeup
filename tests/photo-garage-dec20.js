// Dec 20: an uploaded photo can have an Attached garage. Windows/doors ticked "In the garage" (or a marked garage door) become their own
// room at that end of the building; with no garage marks the rooms are unchanged. Uses assets/house.jpg with synthetic marks.
// Serves the repo over HTTP. Run after build.py: node tests/photo-garage-dec20.js
const {chromium}=require('playwright-core');const http=require('http'),fs=require('fs'),path=require('path');const ROOT=path.resolve(__dirname,'..');
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0].split('#')[0]);if(u==='/')u='/index.html';const f=path.join(ROOT,path.normalize(u));if(!f.startsWith(ROOT)){r.statusCode=403;return r.end();}fs.readFile(f,(e,b)=>{if(e){r.statusCode=404;return r.end();}r.setHeader('Content-Type',{'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'}[path.extname(f)]||'application/octet-stream');r.end(b);});}).listen(8794);
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m);}};
(async()=>{const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const run=async(ops,label)=>{const p=await (await br.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://127.0.0.1:8794/index.html#noautoplay#nowhatsnew');await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);
 await p.setInputFiles('#fileUpload',path.join(ROOT,'assets/house.jpg'));await p.waitForFunction(()=>{const b=document.querySelector('#recGo');return b&&!b.hidden&&window.__sizeup.Recognize.status!=='busy';},null,{timeout:30000});await p.waitForTimeout(800);
 await p.evaluate(ops=>{const R=window.__sizeup.Recognize,W=window.__sizeup.A.B.W,H=window.__sizeup.A.B.H;R.ops.length=0;ops.forEach(o=>R.ops.push({...o,x:o.x*W,y:o.y*H,w:o.w*W,h:o.h*H}));},ops);
 if(ops.some(o=>o.tick)){const i=ops.findIndex(o=>o.tick);const b=await p.evaluate(i=>{window.__sizeup.Recognize.setView&&window.__sizeup.Recognize.setView({zoom:1});return null;},i);await p.waitForTimeout(200);
  await p.evaluate(i=>{window.__sizeup.Recognize.ops.forEach(()=>{});},i);
  const c=await p.evaluate(i=>{const r=document.querySelector(`.reco[data-i="${i}"]`);if(!r)return null;const b=r.getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2};},i);
  if(c){await p.touchscreen.tap(c.x,c.y);await p.waitForTimeout(250);}ok(await p.isVisible('#recGar'),`${label}: In the garage shows for the selected box`);await p.tap('#recGar');await p.waitForTimeout(150);}
 await p.evaluate(()=>document.querySelector('#recGo').click());await p.waitForTimeout(400);
 const B=await p.evaluate(()=>{const B=window.__sizeup.A.B;return{z:B.zones.map(z=>({id:z.id,x0:z.x0,x1:z.x1})),o:B.openings.map(o=>({id:o.id,zone:o.zone,side:o.side,type:o.type,hidden:!!o.hidden})),bldg:B.bldg,W:B.W}});
 let fire=null;if(B.z.some(z=>z.id==='gar')){await p.selectOption('#roomSel','gar');await p.evaluate(()=>{window.__sizeup.A.scn.preburn=480;document.querySelector('#toDial').click();document.querySelector('#toBoard').click();});await p.waitForTimeout(800);
  fire=await p.evaluate(()=>document.querySelector('#facts').innerText.replace(/\s+/g,' '));}
 ok(!errs.length,`${label}: no page errors ${errs}`);await p.close();return{B,fire};};
const win=(x,y,extra)=>({type:'window',x,y,w:.05,h:.08,...extra});
{const {B}=await run([win(.25,.35),win(.45,.35),win(.25,.6),win(.6,.6),win(.75,.6),win(.88,.6)],'no garage');ok(B.z.map(z=>z.id).join()==='L1,R1,h1,L2,R2,h2,attic','no garage marks: rooms unchanged');}
{const {B,fire}=await run([win(.25,.35),win(.45,.35),win(.25,.6),win(.45,.6),win(.75,.6,{gar:true}),win(.88,.6,{tick:true})],'garage right');
 const g=B.z.find(z=>z.id==='gar');ok(!!g,'garage room made');const gs=B.o.filter(o=>o.zone==='gar');ok(gs.length===3,`two garage windows and the unmarked garage door (${gs.length})`);
 ok(B.o.some(o=>o.id==='pgd'&&o.side==='D'&&o.hidden),'garage on the right: its door is on Side D');const r1=B.z.find(z=>z.id==='R1');ok(r1.x1<=g.x0+1,'house rooms stop where the garage starts');
 ok(B.bldg.x1>=g.x1-1&&B.bldg.x0<=B.z.find(z=>z.id==='L1').x0+1,'building spans house and garage');ok(/Garage window/.test(fire||''),'garage fire reads smoke at the garage windows');}
{const {B}=await run([{type:'garage',x:.2,y:.62,w:.18,h:.12},win(.5,.35),win(.7,.35),win(.5,.6),win(.7,.6)],'garage door left');
 ok(B.z.some(z=>z.id==='gar'),'marked garage door makes a garage');ok(!B.o.some(o=>o.id==='pgd'),'no extra hidden garage door when one is marked');ok(B.o.find(o=>o.type==='garage').zone==='gar','garage door is in the garage');}
await br.close();srv.close();console.log(`photo-garage-dec20 suite: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);})();
