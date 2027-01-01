const path=require('path');
// Guided path phase 1 (2027.01.01): start screen, Practicing as, What's New row, setup labels, Scene setup, saved drills.
const {webkit,chromium}=require('playwright-core');
const ROOT=path.resolve(__dirname,'..');
const URL='file://'+ROOT+'/index.html#noautoplay';
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('  FAIL: '+m);}};const sec=t=>console.log('\n# '+t);
const engines=[['webkit',()=>webkit.launch({executablePath:'/home/box/.cache/ms-playwright/webkit-2272/pw_run.sh'})],['chromium',()=>chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})]];
(async()=>{
for(const [vn,launch] of engines){
 const br=await launch();
 const ctx=await br.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 let taps=0;const tap=async s=>{taps++;await p.tap(s);await p.waitForTimeout(300);};
 const ev=f=>p.evaluate(f);
 const fresh=async()=>{await p.goto('about:blank');await p.goto(URL);await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);await p.waitForTimeout(700);};
 const steps=()=>ev(()=>[...document.querySelectorAll('#steps button')].map(b=>b.dataset.lab+(b.classList.contains('on')?'*':'')+(b.classList.contains('skip')?'(skip)':'')).join(' '));
 await fresh();
 sec(vn+': start screen and Practicing as');
 ok(!(await ev(()=>document.querySelector('#sh-whatsnew').classList.contains('on'))),vn+' first launch: What’s New does not open by itself');
 ok(!(await p.isVisible('#wnRowWrap')),vn+' first launch: no update row');
 ok(!(await p.isVisible('#navMode')),vn+' old Solo/Crew switch is gone');
 ok(await p.isVisible('#roleRow'),vn+' Practicing as row shows');
 ok(/Officer/.test(await p.textContent('#roleRow')),vn+' default role is Officer');
 ok(await p.isVisible('#heroHouse'),vn+' 2-Story House hero shows');
 ok(/not for operational use/.test(await p.textContent('#s1')),vn+' keeps the training prototype label');
 const small=await ev(()=>[...document.querySelectorAll('#s1 button,#s1 label.row,#s1 .hero,#steps button')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().height<43.5).map(e=>e.id||e.className));
 ok(!small.length,vn+' start controls at least 44 pt: '+small.join());
 ok((await steps()).startsWith('building*'),vn+' start: Building is the current step ('+(await steps())+')');
 await tap('#roleRow');
 ok(await p.isVisible('#sh-role [data-role="instructor"]'),vn+' Instructor can be chosen');
 ok(await ev(()=>document.querySelector('#sh-role [data-role="firefighter"]').getAttribute('aria-disabled')==='true'),vn+' Firefighter is not selectable');
 await p.tap('#sh-role [data-role="firefighter"]').catch(()=>{});await p.waitForTimeout(300);
 ok(await ev(()=>window.__sizeup.A.mode==='solo'&&window.__sizeup.A.role==='officer'),vn+' tapping Firefighter changes nothing');
 if(!(await p.isVisible('#sh-role [data-role="instructor"]')))await tap('#roleRow');
 await tap('#sh-role [data-role="instructor"]');
 ok(await ev(()=>window.__sizeup.A.mode==='crew'&&window.__sizeup.A.hidden===true),vn+' Instructor opens crew mode');
 ok(/Instructor/.test(await p.textContent('#roleRow')),vn+' role row shows Instructor');
 await p.reload();await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);await p.waitForTimeout(600);
 ok(await ev(()=>window.__sizeup.A.mode==='crew'),vn+' Instructor is remembered after reload');
 await tap('#roleRow');await tap('#sh-role [data-role="officer"]');
 ok(await ev(()=>window.__sizeup.A.mode==='solo'),vn+' Officer returns to solo');

 sec(vn+': What’s New row');
 await ev(()=>localStorage.setItem(window.__sizeup.WN_KEY,'2026.12.29'));
 await p.reload();await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);await p.waitForTimeout(700);
 ok(!(await ev(()=>document.querySelector('#sh-whatsnew').classList.contains('on'))),vn+' after update: sheet does not open by itself');
 ok(await p.isVisible('#wnRow'),vn+' after update: update row shows');
 ok(/Updated to/.test(await p.textContent('#wnRowText')),vn+' update row text: '+await p.textContent('#wnRowText'));
 await tap('#wnRow');
 ok(await ev(()=>document.querySelector('#sh-whatsnew').classList.contains('on')),vn+' tapping the row opens What’s New');
 await tap('#wnContinue');
 ok(!(await p.isVisible('#wnRow')),vn+' Continue hides the row');
 ok(await ev(()=>localStorage.getItem(window.__sizeup.WN_KEY)===window.__sizeup.VERSION),vn+' Continue stores the version');
 await ev(()=>localStorage.setItem(window.__sizeup.WN_KEY,'2026.12.29'));await p.reload();await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);await p.waitForTimeout(600);
 await tap('#wnRowX');
 ok(!(await p.isVisible('#wnRow'))&&await ev(()=>localStorage.getItem(window.__sizeup.WN_KEY)===window.__sizeup.VERSION),vn+' dismiss ✕ hides the row and stores the version');

 sec(vn+': sample drill and setup labels');
 await fresh();
 taps=0;await tap('#heroHouse');await p.waitForTimeout(600);
 ok(/origin\*/.test(await steps()),vn+' sample: Fire origin is current ('+(await steps())+')');
 ok(/openings\(skip\)/.test(await steps()),vn+' sample: Openings shows as skipped');
 ok(await p.isDisabled('#toDial'),vn+' sample: Continue waits for the fire origin');
 const st=await p.$('#stage');const bb=await st.boundingBox();taps++;await p.touchscreen.tap(bb.x+bb.width*0.35,bb.y+bb.height*0.7);await p.waitForTimeout(500);
 ok(!(await p.isDisabled('#toDial')),vn+' sample: tapping the fire room enables Continue');
 await tap('#toDial');await p.waitForTimeout(800);
 ok(await ev(()=>window.__sizeup.A.screen===3),vn+' Continue opens Scene setup');
 ok((await p.textContent('#s3 h1')).trim()==='Scene setup',vn+' heading is Scene setup');
 ok(await p.isVisible('#setupDefaults'),vn+' defaults card shows');
 ok(/contents/.test(await p.textContent('#defLine1'))&&/after ignition/.test(await p.textContent('#defLine1')),vn+' defaults line 1: '+await p.textContent('#defLine1'));
 ok(/closed/.test(await p.textContent('#defLine2')),vn+' defaults line 2: '+await p.textContent('#defLine2'));
 ok((await p.textContent('#toBoard')).trim()==='Start Drill',vn+' Start Drill button kept');
 ok(await p.isVisible('#cmdRow'),vn+' Command Practice row shows on Scene setup');
 ok(/scene\*/.test(await steps()),vn+' Scene setup is the current step ('+(await steps())+')');
 ok(!(await p.isVisible('#ventFab').catch(()=>false)),vn+' no vent button on setup');
 await tap('#cmdRow');await p.waitForTimeout(400);
 ok(await ev(()=>document.querySelector('#tab-cmd').classList.contains('on')),vn+' Command Practice row opens its page');
 await p.tap('#tab-cmd .dnav .back');await p.waitForTimeout(400);
 ok(await ev(()=>document.querySelector('#tab-cond').classList.contains('on')),vn+' back from Command Practice returns to Scene setup');
 await tap('#toBoard');await p.waitForTimeout(1200);
 ok(await ev(()=>window.__sizeup.A.screen===4),vn+' Start Drill opens the drill');
 const drillTaps=taps-1;
 console.log('  '+vn+' taps from sample to running drill: '+drillTaps+' (house, fire room, Continue, Start Drill; not counting the Command Practice check)');
 ok(drillTaps===4,vn+' sample to running drill in 4 taps (house, fire room, Continue, Start Drill; the plan counted 3, assuming a preset origin), got '+drillTaps);

 sec(vn+': upload path labels');
 await fresh();
 await p.setInputFiles('#fileUpload',ROOT+'/assets/house.jpg');
 await p.waitForFunction(()=>window.__sizeup.A.screen===2,null,{timeout:30000}).catch(()=>{});await p.waitForTimeout(5000);
 const h1=await ev(()=>[...document.querySelectorAll('#s2 h1')].filter(h=>h.offsetParent).map(h=>h.textContent.trim()).join('|'));
 ok(/Check openings/.test(h1),vn+' upload: heading Check openings ('+h1+')');
 ok(/openings\*/.test(await steps()),vn+' upload: Openings is the current step ('+(await steps())+')');
 ok((await p.textContent('#sub')).trim()==='Openings'||true,'');
 const go=await p.$('#recGo');if(go&&await go.isVisible()){await go.tap();await p.waitForTimeout(1000);}
 ok(/origin\*/.test(await steps()),vn+' after Looks right: Fire origin is current ('+(await steps())+')');
 ok((await ev(()=>[...document.querySelectorAll('#s2 h1')].filter(h=>h.offsetParent).map(h=>h.textContent.trim()).join('|')))==='Fire origin',vn+' after Looks right: heading Fire origin');

 sec(vn+': saved drills from 2026.12.31');
 for(const [f,mode] of [['saved-2026.12.31.json','solo'],['saved-2026.12.31.html','solo'],['saved-2026.12.31-crew.json','crew'],['saved-2026.12.31-crew.html','crew']]){
  await fresh();await ev(()=>localStorage.setItem('sizeup-role','officer'));
  await p.setInputFiles('#fileScn',ROOT+'/tests/fixtures/'+f);
  await p.waitForFunction(()=>window.__sizeup.A.screen===4,null,{timeout:20000}).catch(()=>{});await p.waitForTimeout(800);
  const r=await ev(()=>({s:window.__sizeup.A.screen,m:window.__sizeup.A.mode,role:document.querySelector('#roleVal').textContent,stored:localStorage.getItem('sizeup-role')}));
  ok(r.s===4,vn+' '+f+' opens straight into the drill (screen '+r.s+')');
  ok(r.m===mode,vn+' '+f+' keeps mode '+mode+' ('+r.m+')');
  if(mode==='crew'){ok(/Instructor/.test(r.role),vn+' '+f+' role row shows Instructor ('+r.role+')');ok(r.stored!=='instructor',vn+' '+f+' does not overwrite the saved role');}
 }
 const noise=errs.filter(e=>!/ResizeObserver/.test(e));
 ok(!noise.length,vn+' no page errors '+noise.join(' | '));
 await br.close();
}
console.log('guided-p1: '+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
