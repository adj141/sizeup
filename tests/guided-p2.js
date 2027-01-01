const path=require('path');
// Guided path phase 2 (2027.01.02): progress strip, Arrive / Size-up / Report, solo Transmit, Facts pill, clock speed under T+, saved drills.
const {webkit,chromium}=require('playwright-core');
const ROOT=path.resolve(__dirname,'..');
const URL='file://'+ROOT+'/index.html#noautoplay#nowhatsnew';
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('  FAIL: '+m);}};const sec=t=>console.log('\n# '+t);
const engines=[['webkit',()=>webkit.launch({executablePath:'/home/box/.cache/ms-playwright/webkit-2272/pw_run.sh'})],['chromium',()=>chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})]];
(async()=>{
for(const [vn,launch] of engines){
 const br=await launch();
 const ctx=await br.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>{if(!/ResizeObserver/.test(e.message))errs.push(e.message);});
 const ev=f=>p.evaluate(f);
 const tap=async s=>{await p.locator(s).first().tap();await p.waitForTimeout(300);};
 const startDrill=async()=>{
  await p.goto('about:blank');await p.goto(URL);
  await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);await p.waitForTimeout(400);
  await tap('#heroHouse');await p.selectOption('#roomSel','liv');await tap('#toDial');await tap('#toBoard');await p.waitForTimeout(500);
 };

 sec(vn+': progress strip, Arrive, Size-up, Report, Transmit');
 await startDrill();
 const labels=await ev(()=>[...document.querySelectorAll('#gstrip [data-step] span')].map(x=>x.textContent.trim()));
 ok(labels.join(',')==='Arrive,Size-up,Report,Assign,Reassess',vn+' progress strip has 5 labels ('+labels.join(',')+')');
 ok(await ev(()=>window.__sizeup.A.step==='arrive'&&document.querySelector('#gstrip [data-step=arrive]').classList.contains('on')),vn+' starts on Arrive');
 ok((await p.textContent('#ttl')).trim()==='Arrive',vn+' nav title is Arrive');
 ok((await p.textContent('#pH')).trim()==="You're first due.",vn+' Arrive heading is You\'re first due.');
 ok(!(await p.isVisible('#callsCard')),vn+' Arrive hides #callsCard');
 ok((await p.textContent('#stepMain')).trim()==='Start Size-Up',vn+' Arrive main button is Start Size-Up');
 ok(!(await p.isVisible('#stepSkip'))&&!(await p.isVisible('#stepBack')),vn+' Arrive hides Skip and Back');
 ok(!(await p.isVisible('#tabbar [data-pane=sizeup]'))&&!(await p.isVisible('#tabbar [data-pane=report]')),vn+' Size-Up and Report tabs hidden in tabbar');
 ok(!(await p.isVisible('#tabbar [data-pane=units]'))&&await p.isVisible('#tabbar [data-pane=command]')&&await p.isVisible('#tabbar [data-pane=check]'),vn+' Units tab hidden (Phase 3), Command and Checklist remain visible');
 ok((await p.textContent('.sinfo')).trim()==='Facts',vn+' photo pill reads Facts instead of i');
 ok(!(await p.isVisible('#speedPill')),vn+' old #speedPill is hidden');
 ok(/1×/.test(await p.textContent('#cbClock')),vn+' clock speed shown under T+ time');
 const t44=await ev(()=>['#stepMain','.sinfo','#cbClock','#playBtn','#adv1','#navEnd','#navFacts'].filter(s=>{const e=document.querySelector(s);if(!e)return true;const r=e.getBoundingClientRect();return r.width<43.5||r.height<43.5;}));
 ok(!t44.length,vn+' key drill controls at least 44pt: '+t44.join());
 ok(await p.isVisible('#vfoot .vnote'),vn+' prototype label visible on Arrive');

 // Facts pill and navFacts open sh-facts; cbClock opens sh-clock
 await tap('.sinfo');ok(await ev(()=>document.querySelector('#sh-facts').classList.contains('on')),vn+' Facts pill opens sh-facts');
 await tap('#sh-facts [data-close]');
 await tap('#navFacts');ok(await ev(()=>document.querySelector('#sh-facts').classList.contains('on')),vn+' nav Facts opens sh-facts');
 await tap('#sh-facts [data-close]');
 await tap('#cbClock');ok(await ev(()=>document.querySelector('#sh-clock').classList.contains('on')),vn+' tapping T+ clock opens sh-clock');
 await tap('#sh-clock [data-key=speed] [data-v="2"]');
 ok(/2×/.test(await p.textContent('#cbSpd')),vn+' changing speed updates text under T+');
 await tap('#sh-clock [data-close]');

 // Arrive -> Size-up
 await tap('#stepMain');
 ok(await ev(()=>window.__sizeup.A.step==='sizeup'),vn+' Start Size-Up moves to Size-up');
 ok((await p.textContent('#ttl')).trim()==='Size-up',vn+' nav title is Size-up');
 ok(await p.isVisible('#callsCard'),vn+' Size-up shows #callsCard');
 ok((await p.textContent('#stepMain')).trim()==='Lock In & Go to Report',vn+' Size-up main button is Lock In & Go to Report');
 ok(await p.isVisible('#stepSkip')&&(await p.textContent('#stepSkip')).trim()==='Skip Size-Up',vn+' Skip Size-Up visible on Size-up');
 // tapping past step in strip does nothing
 await p.locator('#gstrip [data-step=arrive]').tap({force:true});await p.waitForTimeout(200);
 ok(await ev(()=>window.__sizeup.A.step==='sizeup'),vn+' tapping past step in strip does not change A.step');

 // Lock In & Go to Report
 await tap('#stepMain');
 ok(await ev(()=>window.__sizeup.A.step==='report'&&window.__sizeup.A.locked),vn+' Lock In & Go to Report locks size-up and opens Report');
 ok(await p.isVisible('#radio'),vn+' Report shows #radio');
 ok(await p.isVisible('#pane-report [data-key=strategy]'),vn+' Report shows Strategy');
 ok(await p.isVisible('#callsCard'),vn+' Report shows scored size-up comparison when answers not hidden');
 ok((await p.textContent('#stepMain')).trim()==='Transmit & Go to Assign',vn+' Report main button is Transmit & Go to Assign');
 ok(await p.isVisible('#stepBack'),vn+' Back to Size-Up link visible on Report');

 // Back to Size-Up shows locked result read-only
 await tap('#stepBack');
 ok(await ev(()=>window.__sizeup.A.step==='sizeup'&&window.__sizeup.A.locked),vn+' Back to Size-Up returns to Size-up with locked result');
 ok(await p.isVisible('#callsCard')&&!(await p.isVisible('#stepSkip')),vn+' locked Size-up shows result and hides Skip');
 await tap('#stepMain');
 ok(await ev(()=>window.__sizeup.A.step==='report'),vn+' Continue to Report returns to Report');

 // Solo Transmit logs Initial report transmitted and sets reportTx.t
 await p.fill('#radio','Engine 1 on scene, two-story house, smoke showing Side A.');
 await tap('#stepMain');
 const tx=await ev(()=>({step:window.__sizeup.A.step,tx:window.__sizeup.A.scn.reportTx,log:(window.__sizeup.A.updLog||[]).map(u=>u.m)}));
 ok(tx.step==='assign',vn+' Transmit moves to Assign');
 ok(tx.tx&&typeof tx.tx.t==='number',vn+' solo Transmit sets A.scn.reportTx.t');
 ok(tx.log.some(m=>/Initial report transmitted/.test(m)),vn+' solo Transmit logs Initial report transmitted');

 sec(vn+': Skip Size-Up leaves unlocked and debrief notes it');
 await startDrill();
 await tap('#stepMain'); // -> sizeup
 await tap('#stepSkip'); // -> report without locking
 ok(await ev(()=>window.__sizeup.A.step==='report'&&!window.__sizeup.A.locked),vn+' Skip Size-Up goes to Report with A.locked false');
 await tap('#navEnd');await p.waitForTimeout(300);
 ok(/not locked in/i.test(await p.textContent('#mBody')),vn+' debrief notes size-up was not locked in');

 sec(vn+': saved drill from 2026.12.31 opens at Arrive');
 await p.goto('about:blank');await p.goto(URL);await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);await p.waitForTimeout(400);
 await p.setInputFiles('#fileScn',ROOT+'/tests/fixtures/saved-2026.12.31.json');
 await p.waitForFunction(()=>window.__sizeup.A.screen===4,null,{timeout:20000});await p.waitForTimeout(400);
 ok(await ev(()=>window.__sizeup.A.screen===4&&window.__sizeup.A.step==='arrive'),vn+' saved 2026.12.31 drill opens at Arrive');
 // saved drill with reportTx preserves it on load
 const loaded=await ev(async()=>{const z=window.__sizeup,M=z.M;await z.loadScenario({format:'sizeup-scenario',v:2,sceneId:'house',origin:'liv',fuel:'modern',preburn:210,openings:{},doors:{},occupant:'none',wind:{dir:'calm',spd:0},glass:'fails',seed:1,actions:[],tNow:65,mode:'solo',reportTx:{t:42},companies:M.PRESETS.generic.companies()});return{tx:z.A.scn.reportTx,done:z.A.stepDone,step:z.A.step};});
 ok(loaded.tx&&loaded.tx.t===42,vn+' loadScenario preserves reportTx');
 ok(loaded.step==='arrive'&&loaded.done.arrive&&loaded.done.sizeup&&loaded.done.report,vn+' loaded drill with time marks steps 1-3 done on strip');

 ok(!errs.length,vn+' no page errors: '+errs.join(' | '));
 await br.close();
}
console.log('guided-p2: '+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
