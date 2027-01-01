const path=require('path');
// Oct 29 (AJ): "When I click end and then go to the next screen I can't reset the sim."
// Root cause: Reset to Arrival (and Start Drill) rebuilt the clock and fire but left the locked-in size-up (calls, score, revealed
// answers), the checklist ticks, the typed radio report and (Start Drill) the ended flag. After End -> Done -> Reset the Size-Up tab
// still showed the old locked result and no way to make new calls. clearRun() now clears all of it. Phone (390x844) and desktop.
const {chromium}=require('playwright-core');
const URL='file://'+require('path').resolve(__dirname,'..')+'/index.html#noautoplay#nowhatsnew'.replace('#noautoplay','');
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('  FAIL:',m);}};const sec=n=>console.log('# '+n);
(async()=>{const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for(const [vn,vp,phone] of [['phone',{width:390,height:844},true],['desktop',{width:1280,height:800},false]]){
 sec(`${vn}: End -> Done -> Reset to Arrival clears the whole drill, twice; then Start Drill and New Building`);
 const p=await br.newPage({viewport:vp,deviceScaleFactor:phone?2:1,isMobile:phone,hasTouch:phone});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(URL);await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);await p.waitForTimeout(300);if(await p.isVisible('#wnContinue'))await p.click('#wnContinue');
 const T=async sel=>{await p.locator(sel).first().click({timeout:8000});await p.waitForTimeout(250);};
 // fingerprint of everything a fresh drill shows; taken in the same task as the click so the clock cannot tick in between
 const FP=`()=>{const z=window.__sizeup,A=z.A,S=A.S,f=x=>Math.round(x*1e4)/1e4;return JSON.stringify({t:S.t,z:Object.fromEntries(Object.entries(S.z).map(([k,v])=>[k,[f(v.q),f(v.T),f(v.s),f(v.R),!!v.ign,!!v.flashed]])),
   cos:S.cos.map(c=>[c.id,M2(c)]),ev:S.events.length,walked:JSON.stringify(S.walked),side:A.side,acts:A.scn.actions.length,key:z.smokeText(),fin:A.finished,locked:A.locked,lock:A.lockResult,calls:A.calls,
   checks:Object.values(A.checks).filter(Boolean).length,radio:document.querySelector('#radio').value,irr:A.irr,fu:A.fu.findings.length,lockBtn:!!document.querySelector('#lockBtn')});
   function M2(c){try{return z.M.coStatus(S,c);}catch(e){return c.at!=null?c.at:'';}}}`;
 const snap=sel=>p.evaluate(`(()=>{${sel?`document.querySelector('${sel}').click();`:''}return (${FP})();})()`).then(JSON.parse);
 await T('text=2-Story House');await p.selectOption('#roomSel','br4');await T('#toDial');
 const fresh=await snap('#toBoard');
 ok(fresh.t===210&&fresh.acts===0&&!fresh.locked&&fresh.lockBtn,`fresh drill at T+0 (t ${fresh.t}), size-up unlocked`);
 const dirty=async()=>{await T('#adv1');await p.evaluate(()=>{const z=window.__sizeup;z.setSide('B');z.setSide('C');z.A.calls.vol=2;z.A.calls.col='gray';z.renderBoard();document.querySelector('#radio').value='Engine 1 on scene, two-story, smoke showing';});
   await T('#adv1');await p.evaluate(()=>window.__sizeup.goStep('sizeup'));await p.waitForTimeout(200);await T('#stepMain');await p.evaluate(()=>window.__sizeup.goStep('reassess'));await T('#ckRow');await T('#checks .check');await p.evaluate(()=>window.__sizeup.closeSheet());await p.waitForTimeout(300);const d=await snap();
   ok(d.t>300&&d.acts>0&&d.locked&&d.checks===1&&d.radio&&d.walked!==fresh.walked,`drill played: t ${d.t}, ${d.acts} actions, size-up locked ${d.lock&&d.lock.score}, 1 check, radio typed, sides walked`);
   await T('#navEnd');await p.waitForTimeout(300);ok(await p.isVisible('#sh-end')&&!(await p.isVisible('#modal.show')),'End opens the End sheet, not the debrief');await T('#finishBtn');ok(await p.isVisible('#modal.show'),'Finish & Debrief opens the debrief');const fin=await p.evaluate(()=>window.__sizeup.A.finished);ok(fin,'drill marked ended');
   await T('#mClose');ok(!(await p.isVisible('#modal.show')),'Done closes the debrief');};
 const same=(a,label)=>{const keys=['t','z','cos','ev','walked','side','acts','key','fin','locked','lock','calls','checks','radio','irr','fu','lockBtn'];
   const bad=keys.filter(k=>JSON.stringify(a[k])!==JSON.stringify(fresh[k]));ok(bad.length===0,`${label}: state identical to a fresh drill (${bad.map(k=>k+'='+JSON.stringify(a[k]).slice(0,60)+' vs '+JSON.stringify(fresh[k]).slice(0,60)).join('; ')||'clock, fire, companies, answer key, size-up, checklist, radio'})`);};
 for(const r of [1,2]){await dirty();await T('#navEnd');await p.waitForTimeout(300);await T('#resetBtn');await p.waitForTimeout(200);ok(await p.isVisible('#endAsk'),'round '+r+': Reset to Arrival asks first');const a=await snap('#endYes');same(a,`Reset to Arrival, round ${r}`);
   ok(await p.evaluate(()=>window.__sizeup.A.playing),`round ${r}: clock running after reset`);
   await p.evaluate(()=>window.__sizeup.goStep('sizeup'));await p.waitForTimeout(200);const panel=await p.evaluate(()=>document.querySelector('#pane-sizeup').innerText);const lv=await p.isVisible('#stepMain')&&/Lock In/.test(await p.textContent('#stepMain'));ok(!/You: .*Model: /.test(panel)&&lv,`round ${r}: Size-Up step shows fresh calls and Lock In again, no old result (lock button visible ${lv}; panel: ${panel.slice(0,160).replace(/\n/g,' | ')})`);
   // the clock keeps running after a modal now that the ended flag is clear
   await p.evaluate(()=>{const z=window.__sizeup;z.A.playing=true;});await T('[data-info]').catch(()=>{});if(await p.isVisible('#modal.show')){await T('#mClose');ok(await p.evaluate(()=>window.__sizeup.A.playing),`round ${r}: clock resumes after closing an info card`);}}
 // End -> Edit Conditions -> Start Drill
 await dirty();await p.evaluate(()=>window.__sizeup.goStep('reassess'));await T('#ckRow');await T('#editCond');ok(await p.evaluate(()=>window.__sizeup.A.screen===3),'Edit Conditions opens Conditions');const b=await snap('#toBoard');same(b,'End -> Edit Conditions -> Start Drill');
 // End -> New Building -> same house and room -> Start Drill
 await dirty();await T('#navEnd');await p.waitForTimeout(300);await T('#newBtn');await p.waitForTimeout(200);ok(await p.isVisible('#endAsk'),'New Building asks first');await T('#endYes');await T('text=2-Story House');await p.selectOption('#roomSel','br4');await T('#toDial');const c=await snap('#toBoard');same(c,'End -> New Building -> Start Drill');
 ok(errs.length===0,`${vn}: no page errors (${errs.join(' | ')})`);await p.close();}
await br.close();console.log(`reset-oct29 suite: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);})();
