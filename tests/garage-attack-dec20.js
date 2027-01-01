// Dec 20 (Aaron): a garage fire on the sample house. Ladder forces the Side A garage door, then Engine 1 attacks through it, once going in and
// once with exterior water (which stays off while the door is shut). Also checks the where? list folds into groups and fits a phone.
// Run after build.py: node tests/garage-attack-dec20.js
const path=require('path');const {chromium}=require('playwright-core');let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m);}};
(async()=>{const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for(const mode of ['inside','exterior']){const p=await (await br.newContext({viewport:{width:390,height:844}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+path.resolve(__dirname,'../index.html')+'#noautoplay#nowhatsnew');await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);
await p.evaluate(()=>{const b=document.querySelector('#wnContinue');b&&b.click();document.querySelector('[data-sample=house]').click();});
await p.selectOption('#roomSel','gar');await p.evaluate(()=>{document.querySelector('#toDial').click();document.querySelector('#toBoard').click();document.querySelector('#tabbar button[data-pane=units]').click();});await p.waitForTimeout(500);
const adv=async n=>{for(let i=0;i<n;i++){await p.evaluate(()=>document.querySelector('#adv1').click());await p.waitForTimeout(60);}};
const assign=async(co,k,tgt)=>p.evaluate(([co,k,tgt])=>{const r=document.querySelector(`.corow2[data-co="${co}"]`);if(!r.classList.contains('open'))r.querySelector('.cohead').click();const lab={forcegarage:'Force the garage door',line:'Stretch a hoseline'}[k];const mo=r.querySelector('.comore');if(mo)mo.open=true;const b=[...r.querySelectorAll('button')].find(x=>x.textContent.trim().startsWith(lab));if(!b)return{nobtn:lab};b.click();
  const chips=[...r.querySelectorAll('.cowhere .cochip')];const c=chips.find(x=>x.dataset.tgt===tgt);const info={chips:chips.map(x=>x.dataset.tgt+(x.disabled?'(off)':'')).join(' ')};if(!c||c.disabled)return info;c.click();r.querySelector('.co-go').click();info.ok=true;return info;},[co,k,tgt]);
const st=()=>p.evaluate(()=>{const S=window.__sizeup.A.S,g=S.z.gar;return{t:S.t|0,T:+g.T.toFixed(2),q:+g.q.toFixed(2),out:!!g.out,gd:S.o.gd&&S.o.gd.state,cos:S.cos.filter(c=>c.arriveAt<=S.t).map(c=>c.id).join(',')};});
const ids=await p.evaluate(()=>({gd:window.__sizeup.A.B.openings.filter(o=>o.type==='garage').map(o=>o.id+':'+o.side+':'+o.name)}));ok(ids.gd.length===1,'sample house has one garage door');
let s=await st();while(!/L|T/.test(s.cos)||!/E1/.test(s.cos)){await adv(1);s=await st();if(s.t>1500)break;}
const truck=s.cos.split(',').find(x=>/^[LT]/.test(x));
ok((await assign(truck,'forcegarage','gd')).ok,mode+': force the Side A garage door');
const fit=await p.evaluate(()=>{const r=document.querySelector('.corow2[data-co="E1"]');r.querySelector('.cohead').click();const b=[...r.querySelectorAll('button')].find(x=>x.textContent.trim().startsWith('Stretch a hoseline'));b.click();
  return{floor1:[...r.querySelectorAll('.cowhere > .cochips .cochip')].filter(b=>['liv','kit','foy','gar'].includes(b.dataset.tgt)).length,first:r.querySelectorAll('.cowhere > .cochips .cochip').length,groups:[...r.querySelectorAll('.cowhere .cogx')].map(g=>g.open),over:[...r.querySelectorAll('.copanel *')].some(e=>e.getBoundingClientRect().right>innerWidth+1)};});
ok(fit.first>0&&fit.floor1===4,mode+': every room is available, starting with floor 1 ('+fit.first+')');ok(fit.groups.length===2&&fit.groups.every(o=>!o),mode+': attic and exterior are folded');ok(!fit.over,mode+': the company sheet fits a 390 px phone');
await p.evaluate(()=>document.querySelector('.corow2[data-co="E1"] .cohead').click());
if(mode==='inside')ok((await assign('E1','line','gar@gd')).ok,'inside: line in through the garage door');
else{ok(!(await assign('E1','line','ext:gd')).ok,'exterior: water through the garage door is off while it is shut');await adv(1);ok((await assign('E1','line','ext:gd')).ok,'exterior: available once forced');}
for(let i=0;i<10;i++){await adv(1);s=await st();if(s.out)break;}
ok(s.out,mode+': garage fire knocked down');const evs=await p.evaluate(()=>window.__sizeup.A.S.events.filter(e=>/garage|Line|knock|out|control/i.test(e.msg)).slice(-8).map(e=>(e.t|0)+' '+e.msg.slice(0,120)));
ok(!errs.length,mode+': no page errors '+errs);await p.close();}
await br.close();console.log(`garage-attack-dec20 suite: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);})();
