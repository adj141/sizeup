// Dec 20: (1) solo drill hides the FLOOR chip until the size-up is locked in or the drill is finished; crew mode still follows Hide/Reveal.
// (2) the debrief headline counts the same rows as the Fix / Watch / Good lists. Run after build.py: node tests/debrief-floor-dec20.js
const path=require('path');const {chromium}=require('playwright-core');const URL='file://'+path.resolve(__dirname,'../index.html')+'#noautoplay#nowhatsnew';
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m);}};
(async()=>{const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for(const [vn,vp] of [['iPhone',{width:390,height:844}],['desktop',{width:1280,height:850}]])for(const sample of ['house','mixed']){
  const cx=await br.newContext({viewport:vp});const p=await cx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  const J=s=>p.evaluate(s=>{document.querySelector(s).click();},s);const chip=()=>p.evaluate(()=>!document.querySelector('#chipFloor').hidden);
  const start=async i=>{await p.goto('about:blank');await p.goto(URL);await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);if(await p.isVisible('#wnContinue'))await J('#wnContinue');
    await J(`[data-sample=${sample}]`);const v=await p.$$eval('#roomSel option',o=>o.map(x=>x.value).filter(Boolean));if(i>=v.length)return null;await p.selectOption('#roomSel',v[i]);ok(await chip(),`${vn} ${sample} ${v[i]}: chip shows while setting up`);await J('#toDial');await J('#toBoard');return v[i];};
  const count=async t=>{await J('#finishBtn');const d=await p.evaluate(()=>{const b=document.querySelector('.debrief');const m=b.querySelector('.ring b').textContent.match(/(\d+) of (\d+)/).slice(1).map(Number);const n=[...b.querySelectorAll('.dbseg button')].map(x=>+x.textContent.match(/\((\d+)\)/)[1]);return{m,n,rows:b.querySelectorAll('.dbrow').length};});
    ok(d.m[0]===d.n[2]&&d.m[1]===d.n[0]+d.n[1]+d.n[2]&&d.m[1]===d.rows,`${t}: headline ${d.m} vs lists ${d.n}, rows ${d.rows}`);};
  for(let i=0;i<30;i++){const z=await start(i);if(!z)break;const t=`${vn} ${sample} ${z}`;ok(!(await chip()),`${t}: chip hidden before lock-in`);
    if(i%2){await J('#adv1');ok(!(await chip()),`${t}: still hidden after +1 min`);}await count(t);ok(await chip(),`${t}: chip back once finished`);}
  // lock in, then crew mode
  await start(0);await p.evaluate(()=>{const c=document.querySelector('#callsCard');for(const s of c.querySelectorAll('.seg'))s.querySelector('button').click();});
  const lock=await p.evaluate(()=>{const b=[...document.querySelectorAll('#callsCard button')].find(x=>/lock/i.test(x.textContent));if(!b)return false;b.click();return window.__sizeup.A.locked;});
  ok(lock,`${vn} ${sample}: size-up locks`);ok(await chip(),`${vn} ${sample}: chip shows right after lock-in`);
  await start(0);await p.evaluate(()=>document.querySelector('.modesw button[data-mode=crew],[data-mode=crew]').click());const crew=await p.evaluate(()=>window.__sizeup.A.mode);ok(crew==='crew',`${vn} ${sample}: crew mode on`);
  ok(!(await chip()),`${vn} ${sample}: crew, answers hidden: no chip`);
  ok(!errs.length,`${vn} ${sample}: no page errors ${errs}`);await cx.close();}
await br.close();console.log(`debrief-floor-dec20 suite: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);})();
