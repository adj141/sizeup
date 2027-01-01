/* 2027.01.05.1: a debrief item replaces the debrief list with a readable detail. */
const {webkit,chromium}=require('playwright-core');
const path=require('path');
const ROOT=path.resolve(__dirname,'..');
let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('  FAIL: '+m);}};
(async()=>{
for(const [name,launch] of [
 ['chromium',()=>chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})],
 ['webkit',()=>webkit.launch({executablePath:'/home/box/.cache/ms-playwright/webkit-2272/pw_run.sh'})]]){
 const br=await launch();
 for(const [w,h] of [[390,844],[1280,800],[1440,900]]){
  const label=name+' '+w+'x'+h;
  const ctx=await br.newContext({viewport:{width:w,height:h},...(w<500?{isMobile:true,hasTouch:true}:{})});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>{if(!/ResizeObserver/.test(e.message))errs.push(e.message);});
  await p.goto('file://'+ROOT+'/index.html#noautoplay#nowhatsnew');
  await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);
  await p.click('#heroHouse');await p.selectOption('#roomSel','liv');await p.click('#toDial');await p.click('#toBoard');await p.waitForTimeout(300);
  for(let i=0;i<3;i++)await p.click('#stepMain');
  await p.click('#chipSupply');
  await p.click('#chipSearch');await p.waitForTimeout(250);await p.click('#tgtBody [data-sf="1"]');
  await p.click('#lineQuick button');await p.waitForTimeout(250);await p.click('#tgtBody [data-lt=liv]');
  await p.evaluate(()=>{window.__sizeup.advance(90);window.__sizeup.renderBoard();});
  await p.click('#navEnd');await p.waitForTimeout(250);await p.click('#finishBtn');await p.waitForTimeout(400);
  const all=await p.evaluate(()=>[...document.querySelectorAll('#modal .dbrow')].map(e=>e.dataset.i));
  const units=await p.evaluate(()=>[...document.querySelectorAll('#modal .dbrow .k')].filter(e=>/^(Engine|Ladder|Truck|Medic|Battalion|Rescue)/.test(e.textContent.trim())).length);
  ok(units>=2,label+' debrief lists units ('+units+')');
  const problems=[];
  for(const i of all){
   await p.evaluate(i=>document.querySelector('#modal .dbrow[data-i="'+i+'"]').click(),i);
   const r=await p.evaluate(i=>{
    const det=document.querySelector('#dbDet'),item=det.querySelector('.dbd[data-i="'+i+'"]');
    const visible=e=>{for(let n=e;n&&n.nodeType===1;n=n.parentElement){const c=getComputedStyle(n);if(c.display==='none'||c.visibility==='hidden'||n.hidden)return false;}return e.getClientRects().length>0;};
    const bg=getComputedStyle(det).backgroundColor;
    const title=item.querySelector('b'),tr=title.getBoundingClientRect(),dr=det.getBoundingClientRect(),cs=getComputedStyle(item);
    const nav=det.querySelector('.dnav').getBoundingClientRect();
    const modalBox=document.querySelector('#modal .box');
    const hit=document.elementFromPoint(tr.left+Math.min(20,tr.width/2),tr.top+tr.height/2);
    const note=det.querySelector(':scope > .note');
    const bad=[];
    if(det.hidden||!visible(item))bad.push('detail not visible');
    if(bg==='transparent'||/^rgba\(.*,\s*0\)$/.test(bg))bad.push('transparent detail');
    if([...document.querySelectorAll('.debrief > :not(#dbDet)')].some(visible))bad.push('debrief list remains visible');
    if(parseFloat(cs.paddingLeft)<16||parseFloat(cs.paddingRight)<16||tr.left<dr.left+16||tr.right>dr.right-16)bad.push('missing side padding');
    if(tr.top<nav.bottom-1)bad.push('title overlaps header');
    if(!hit||!det.contains(hit))bad.push('title covered');
    if(Math.abs(dr.height-modalBox.clientHeight)>2||Math.abs(dr.width-modalBox.clientWidth)>2)bad.push('detail does not fill the debrief window');
    const navTitle=det.querySelector('.dnav b').getBoundingClientRect();
    if(Math.abs((navTitle.left+navTitle.right)/2-(dr.left+dr.right)/2)>4)bad.push('header title not centered');
    if(!note||!visible(note)||note.textContent.trim()!=='Training prototype · not for operational use')bad.push('training label missing');
    return bad.map(b=>i+': '+b);
   },i);
   problems.push(...r);
   if(i===all[0]){
    const back=await p.locator('#dbBack').boundingBox();
    ok(back&&back.width>=43.5&&back.height>=43.5,label+' back button at least 44 pt');
   }
   await p.click('#dbBack');
   if(!(await p.isVisible('.debrief .ring')))problems.push(i+': back did not restore list');
  }
  ok(!problems.length,label+' every debrief detail is readable and returns to the list '+problems.slice(0,12).join('; '));
  ok(await p.isVisible('.debrief .dbl.on'),label+' debrief list visible after returning');
  await p.click('#mClose');
  ok(!(await p.isVisible('#modal.show')),label+' Done closes the debrief');
  ok(!errs.length,label+' no page errors: '+errs.join(' | '));
  await ctx.close();
 }
 await br.close();
}
console.log('debrief-unit: '+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
