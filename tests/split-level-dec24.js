// Dec 24 (Aaron): split-level photos. Each side of a divider has its own eave and level count; the lower side becomes a wing with its own rooms and
// roof line. Uses assets/house.jpg with synthetic marks. Run after build.py: node tests/split-level-dec24.js
const {chromium}=require('playwright-core');const http=require('http'),fs=require('fs'),path=require('path');const ROOT=path.resolve(__dirname,'..');
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const f=path.join(ROOT,path.normalize(u));if(!f.startsWith(ROOT)){r.statusCode=403;return r.end();}fs.readFile(f,(e,b)=>{if(e){r.statusCode=404;return r.end();}r.setHeader('Content-Type',{'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'}[path.extname(f)]||'application/octet-stream');r.end(b);});}).listen(8802);
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m);}};
(async()=>{const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const w=(x,y,e)=>({type:'window',x,y,w:.05,h:.08,...e});
// left: 2 levels; right: 1-level wing with the door, a picture window and two garage windows. 'mirror' flips it.
const base=[w(.15,.42),w(.26,.42),w(.26,.62),{type:'door',x:.42,y:.58,w:.03,h:.14},w(.52,.56),w(.68,.56,{gar:true}),w(.82,.56,{gar:true})];
const open=async ops=>{const p=await (await br.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})).newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
 await p.goto('http://127.0.0.1:8802/index.html#noautoplay#nowhatsnew');await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);
 await p.setInputFiles('#fileUpload',path.join(ROOT,'assets/house.jpg'));await p.waitForFunction(()=>window.__sizeup.Recognize.mode==='sug',null,{timeout:40000});await p.waitForTimeout(300);
 await p.evaluate(ops=>{const z=window.__sizeup,R=z.Recognize,W=z.A.B.W,H=z.A.B.H;R.REC.grade=Math.round(H*.7);R.ops.length=0;ops.forEach(o=>R.ops.push({...o,x:o.x*W,y:o.y*H,w:o.w*W,h:o.h*H}));R.draw();},ops);return p;};
const split=p=>p.evaluate(()=>JSON.parse(JSON.stringify(window.__sizeup.Recognize.REC.split)));
const drag=async(p,line,dx,dy)=>{const b=await p.locator(`.recknob[data-line="${line}"]`).boundingBox();const x=b.x+b.width/2,y=b.y+b.height/2;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx/2,y+dy/2);await p.mouse.move(x+dx,y+dy);await p.mouse.up();await p.waitForTimeout(100);};
for(const mirror of [false,true]){const t=mirror?'mirrored':'normal',ops=mirror?base.map(o=>({...o,x:1-o.x})):base,p=await open(ops),tall=mirror?'R':'L',low=mirror?'L':'R';
 await p.tap('#recSplit');await p.waitForTimeout(200);let s=await split(p);const W=await p.evaluate(()=>window.__sizeup.A.B.W);
 ok(s&&s[tall].stories===2&&s[low].stories===1,`${t}: guesses 2 levels on the tall side, 1 on the wing (${JSON.stringify(s)})`);const gx=mirror?1-s.x/W:s.x/W;ok(gx>.285&&gx<.405,`${t}: divider lands between the sections (${gx.toFixed(2)})`);
 ok(await p.locator('.recline[data-line=eaveL]').count()===1&&await p.locator('.recline[data-line=eaveR]').count()===1&&await p.locator('.recline[data-line=eave]').count()===0,`${t}: one eave line per side`);
 const hit=await p.evaluate(()=>['split','eaveL','eaveR','grade'].filter(k=>{const e=document.querySelector(`.recknob[data-line="${k}"]`),b=e.getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)!==e;}));ok(!hit.length,`${t}: every handle can be reached (${hit})`);
 const s0=s;await drag(p,'eave'+low,0,14);s=await split(p);ok(s[low].eave>s0[low].eave&&s[tall].eave===s0[tall].eave,`${t}: dragging one eave leaves the other alone`);
 await drag(p,'split',6,0);s=await split(p);ok(s.x>s0.x&&s[low].eave>s0[low].eave,`${t}: divider drags sideways`);
 await p.tap('#recUndo');await p.tap('#recUndo');s=await split(p);ok(JSON.stringify(s)===JSON.stringify(s0),`${t}: undo restores both`);
 await p.evaluate(()=>{const R=window.__sizeup.Recognize.REC,H=window.__sizeup.A.B.H;R.split.L.eave=R.split.R.eave=0;});await p.evaluate(([a,b])=>{const R=window.__sizeup.Recognize.REC,H=window.__sizeup.A.B.H;R.split[a].eave=Math.round(H*.36);R.split[b].eave=Math.round(H*.49);},[tall,low]);
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${t}: fits a 390 px phone`);await p.tap('#recGo');await p.waitForTimeout(300);
 const B=await p.evaluate(()=>{const B=window.__sizeup.A.B;return{z:B.zones,o:B.openings,c:B.conns,e:B.eaves,st:B.stories,f:window.__sizeup.A.facts.stories};});const Z=id=>B.z.find(z=>z.id===id),ids=new Set(B.z.map(z=>z.id));
 ok(B.c.every(c=>ids.has(c.a)&&ids.has(c.b))&&B.o.every(o=>ids.has(o.zone)),`${t}: every door and opening leads to a real room`);
 ok(Z('W1')&&Z('W1').top&&!B.z.some(z=>z.wing&&z.floor!=='1'),`${t}: the wing is one level, right under its roof`);ok(Z('L2')&&Z('R2')&&B.st===2,`${t}: the tall side keeps 2 floors`);
 ok(B.o.find(o=>o.front).zone==='W1',`${t}: the front door opens into the wing`);ok(B.o.filter(o=>o.zone==='gar').length===3&&B.o.find(o=>o.id==='pgd').side===(mirror?'B':'D'),`${t}: garage in the wing, its door on the end wall`);
 ok(B.c.some(c=>c.id==='gar-h1'&&c.b==='W1')&&B.c.some(c=>c.a==='W1'&&c.b==='attic'),`${t}: garage and attic connect to the wing`);ok(B.e.length===2&&B.e[0].y<B.e[1].y,`${t}: two eave heights`);ok(/2 (left|right).*1 (left|right)|1 (left|right).*2 (left|right)/.test(B.f),`${t}: story note names both sides (${B.f})`);
 // tapping: the wing wall above floor-1 windows is roof, not a second floor
 const at=await p.evaluate(([m])=>{const z=window.__sizeup,B=z.A.B,x=u=>B.W*(m?1-u:u),r=(u,v)=>{const c=z.sceneToClient(x(u),B.H*v),b=document.querySelector('#cv').getBoundingClientRect();document.querySelector('#cv').dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:c.x,clientY:c.y}));return z.A.scn.origin;};return{wingRoof:r(.56,.45),wing:r(.56,.55),up:r(.2,.47),gar:r(.75,.6)};},[mirror]);
 ok(at.wingRoof==='attic'&&at.wing==='W1'&&/^[LR]2$/.test(at.up)&&at.gar==='gar',`${t}: taps pick the right rooms ${JSON.stringify(at)}`);
 for(const z of ['W1','gar','L2','attic','h1']){const r=await p.evaluate(([z,low])=>{const Q=window.__sizeup;Q.show(2);const e=document.querySelector('#roomSel');e.value=z;e.onchange({target:e});if(z==='attic')Q.A.scn.atticU=low==='R'?.8:.2;Q.A.scn.preburn=600;document.querySelector('#toDial').click();document.querySelector('#toBoard').click();const S=Q.A.S,E=Q.M.eavesVis(S,'A');for(let i=0;i<5;i++)document.querySelector('#adv1').click();
   const low_=Q.A.B.eaves[1];return{nan:Object.values(Q.A.S.z).some(q=>!isFinite(q.T)||!isFinite(q.s)),lowSeg:E&&E.segs.some(g=>g.y===low_.y&&g.x0>=low_.x0-1&&g.x1<=low_.x1+1),bad:E&&E.segs.some(g=>g.src!=='ridge'&&!Q.A.B.eaves.some(e=>e.y===g.y&&g.x0>=e.x0-1&&g.x1<=e.x1+1))};},[z,low]);
  ok(!r.nan&&!r.bad,`${t}: fire in ${z} runs cleanly ${JSON.stringify(r)}`);if(z==='attic')ok(r.lowSeg,`${t}: attic smoke comes from the wing's own eave`);}
 const v=await p.evaluate(()=>{const Q=window.__sizeup;return Q.A.B.zones.filter(z=>Q.M.topZ(Q.A.B,z)&&!z.hidden).map(z=>z.id).sort().join();});ok(v==='L2,R2,W1,gar',`${t}: roof vents offered over top rooms only (${v})`);
 ok(!p.errs.length,`${t}: no page errors ${p.errs}`);await p.context().close();}
// a garage that fills the whole wing, a garage under the bedrooms, a two-room wing, and one-level houses
for(const [t,ops,spl,chk] of [
 ['garage wing',[w(.15,.42),w(.3,.42),w(.15,.62),w(.3,.62),{type:'garage',x:.7,y:.6,w:.2,h:.14}],{x:.45,L:[.36,2],R:[.5,1]},B=>!B.z.some(z=>z.startsWith('W'))&&B.o['Garage door']==='gar'],
 ['garage under bedrooms',[w(.15,.42),w(.3,.42),{type:'garage',x:.2,y:.62,w:.2,h:.12},w(.6,.56),w(.8,.56)],{x:.45,L:[.36,2],R:[.5,1]},B=>B.z.includes('WL1')&&B.z.includes('WR1')&&B.c.some(c=>/^gar>(L2|R2)$/.test(c))&&!B.c.includes('gar>attic')],
 ['two 1-level wings',[w(.15,.56),w(.6,.56),w(.8,.56)],{x:.45,L:[.45,1],R:[.5,1]},B=>B.z.includes('L1')&&!B.z.includes('L2')&&B.z.includes('WL1')]]){
 const p=await open(ops);await p.tap('#recSplit');await p.evaluate(s=>{const z=window.__sizeup,W=z.A.B.W,H=z.A.B.H,q=k=>({eave:Math.round(s[k][0]*H),stories:s[k][1]});z.Recognize.REC.split={x:Math.round(s.x*W),L:q('L'),R:q('R')};},spl);await p.tap('#recGo');await p.waitForTimeout(200);
 const B=await p.evaluate(()=>{const B=window.__sizeup.A.B,ids=B.zones.map(z=>z.id);return{z:ids,o:Object.fromEntries(B.openings.map(o=>[o.name,o.zone])),c:B.conns.map(c=>c.a+'>'+c.b),dangling:B.conns.some(c=>!ids.includes(c.a)||!ids.includes(c.b))||B.openings.some(o=>!ids.includes(o.zone))};});ok(chk(B)&&!B.dangling,`${t}: ${JSON.stringify(B)}`);
 ok(await p.evaluate(()=>{const Q=window.__sizeup,o=JSON.parse(JSON.stringify(Q.A.photoMarks));return o.split&&o.split.x>0;}),`${t}: the split is saved with the drill`);ok(!p.errs.length,`${t}: no page errors ${p.errs}`);await p.context().close();}
// levels without a split, and turning the split off again
{const p=await open([w(.2,.56),w(.5,.56),w(.8,.56)]);await p.tap('.reclv[data-lv=all] button[data-n="1"]');await p.tap('#recSplit');await p.tap('#recSplit');ok(await split(p)==null,'split turns off again');await p.tap('#recGo');ok(await p.evaluate(()=>window.__sizeup.A.B.stories===1&&!window.__sizeup.A.B.wing),'a ranch can be set to one level');await p.context().close();}
await br.close();srv.close();console.log(`split-level-dec24 suite: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);})();
