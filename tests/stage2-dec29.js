// Dec 29 UI Stage 2: 44 pt targets, readable contrast, tab labels and the training label.
const {chromium,webkit}=require('playwright-core');
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=require('path').resolve(__dirname,'..');
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('  FAIL: '+m);}};
const audit=function audit(){
 const desc=e=>{let s=e.tagName.toLowerCase();if(e.id)s+='#'+e.id;if(e.classList.length)s+='.'+[...e.classList].join('.');return s;};
 const path=e=>{const a=[];for(let n=e,i=0;n&&n.nodeType===1&&i<3;n=n.parentElement,i++)a.unshift(desc(n));return a.join('>');};
 const visible=e=>{if(!e.getClientRects().length)return false;const r=e.getBoundingClientRect();if(r.width<2||r.height<2)return false;
   for(let n=e;n&&n.nodeType===1;n=n.parentElement){const c=getComputedStyle(n);if(c.display==='none'||c.visibility==='hidden'||+c.opacity===0||n.hidden)return false;}
   return true;};
 const sheet=[...document.querySelectorAll('.sheet.on')].pop();
 const detail=[...document.querySelectorAll('.detail.on,.detail.open')].filter(e=>getComputedStyle(e).position==='fixed'&&visible(e));
 let roots=null;
 const inScope=e=>!sheet||sheet.contains(e);
 const parse=s=>{if(!s)return null;let m=s.match(/rgba?\(([^)]+)\)/);if(!m){m=s.match(/color\(srgb ([^)]+)\)/);if(m){const p=m[1].split(/[ /]+/).map(Number);return [p[0]*255,p[1]*255,p[2]*255,p.length>3?p[3]:1];}return null;}
   const p=m[1].split(/[ ,/]+/).filter(Boolean).map(Number);return [p[0],p[1],p[2],p.length>3?p[3]:1];};
 const blend=(f,b)=>[0,1,2].map(i=>f[i]*f[3]+b[i]*(1-f[3])).concat([1]);
 const lum=c=>{const a=c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2];};
 const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
 const bgOf=e=>{let layers=[];let image=false;for(let n=e;n&&n.nodeType===1;n=n.parentElement){const c=getComputedStyle(n);const b=parse(c.backgroundColor);
   if(c.backgroundImage&&c.backgroundImage!=='none'&&/gradient/.test(c.backgroundImage))image=true;
   if(b&&b[3]>0){layers.push(b);if(b[3]>=.999)break;}
   if(n.id==='stage'){image=true;}
 } 
   let base=[0,0,0,1];for(let i=layers.length-1;i>=0;i--)base=blend(layers[i],base);return {base,image};};
 const out={targets:[],contrast:[],tabs:[],labels:[]};
 const sheetActive=!!sheet;
 let stageScroll=0;
 for(const e of document.querySelectorAll('button,a[href],select,textarea,input,summary,[role=button],[role=tab],[role=switch],[role=checkbox],.sinfo,.clock')){
   if(!visible(e)||!inScope(e))continue;
   if(e.matches('input[type=file],input[type=hidden]'))continue;
   if(e.closest('[aria-hidden=true]')&&!e.matches('button'))continue;
   // skip controls behind an open full-page detail
   const fixed=[...document.querySelectorAll('.modal.show,.tabp.detail.on')].find(d=>visible(d));
   if(fixed&&!sheet&&!fixed.contains(e))continue;
   const r=e.getBoundingClientRect();
   let w=r.width,h=r.height;
   // pseudo-element expanded hit area
   for(const ps of ['::before','::after']){const c=getComputedStyle(e,ps);if(c.content!=='none'&&c.content!=='normal'&&c.position==='absolute'&&c.pointerEvents!=='none'){
      const pw=parseFloat(c.width),ph=parseFloat(c.height);if(pw>w)w=pw;if(ph>h)h=ph;}}
   if(e.matches('input[type=checkbox],input[type=radio]')){const l=e.closest('label');if(l){const q=l.getBoundingClientRect();w=Math.max(w,q.width);h=Math.max(h,q.height);}}
   if(w<43.5||h<43.5)out.targets.push({el:path(e),text:(e.innerText||e.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,35),w:+w.toFixed(1),h:+h.toFixed(1),disabled:!!e.disabled});
 }
 for(const e of document.querySelectorAll('body *')){
   if(!visible(e)||!inScope(e))continue;
   const fixed=[...document.querySelectorAll('.modal.show,.tabp.detail.on')].find(d=>visible(d));
   if(fixed&&!sheet&&!fixed.contains(e))continue;
   if(e.closest('svg')||e.matches('script,style,option,canvas'))continue;
   const own=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
   const ph=(e.matches('select')?(e.selectedOptions[0]||{}).text:'');
   const text=own||ph;if(!text)continue;
   const c=getComputedStyle(e);
   let fg=parse(c.color);if(!fg)continue;
   let op=1;for(let n=e;n&&n.nodeType===1;n=n.parentElement)op*=+getComputedStyle(n).opacity;
   fg=[fg[0],fg[1],fg[2],fg[3]*op];
   const {base,image}=bgOf(e);
   const eff=blend(fg,base);const cr=ratio(eff,base);
   const fs=parseFloat(c.fontSize),fw=parseFloat(c.fontWeight);
   const need=(fs>=24||(fs>=18.66&&fw>=700))?3:4.5;
   const disabled=!!e.closest(':disabled,[aria-disabled=true],.cf-dim');
   const isLabel=text.includes('Training prototype · not for operational use');
   if(isLabel)out.labels.push({el:path(e),color:c.color,op,cr:+cr.toFixed(2)});
   if(cr<need-.02&&!disabled)out.contrast.push({el:path(e),text:text.replace(/\s+/g,' ').slice(0,40),color:c.color,op:+op.toFixed(2),bg:base.slice(0,3).map(Math.round).join(','),cr:+cr.toFixed(2),fs,image});
   if(e.closest('.tabbar,.sidetabs,#viewbar,[role=tablist],.tabs,.dtabs')){
     if(fs<10.99)out.tabs.push({el:path(e),text:text.slice(0,30),fs});
   }
 }
 return out;
};

const tour=async function tour(p,visit){
 const pause=()=>p.evaluate(()=>{document.getAnimations().forEach(a=>{try{if(a.effect&&a.effect.getTiming().iterations!==Infinity)a.finish();}catch(e){}});});
 const go=async(n,...a)=>{await p.waitForTimeout(180);await pause();await visit(n,...a);};
 await go('home');
 await p.evaluate(()=>{document.querySelector('.sample[data-sample=house]').click();const z=window.__sizeup;z.A.originSet=false;z.show(2);});
 await go('fire-origin');
 await p.evaluate(()=>{const z=window.__sizeup;z.A.originSet=true;z.A.maxScreen=Math.max(z.A.maxScreen,3);z.show(3);});
 await go('conditions');
 for(const t of ['arr','open','idoor','wx','disp','times','cmd']){
   // 2027.01.01: Scene setup groups these pages under Fire and openings / Dispatch and task times
   const par={arr:'fire',open:'fire',idoor:'fire',disp:'resp',times:'resp'}[t];
   await p.evaluate(([t,par])=>{if(par)document.querySelector(`#tab-cond [data-tab="${par}"]`).click();document.querySelector(`#tab-${par||'cond'} [data-tab="${t}"]`).click();},[t,par]);
   await go('conditions-'+t,true);
   await p.evaluate(([t,par])=>{document.querySelector(`#tab-${t} .dnav .back`).click();if(par)document.querySelector(`#tab-${par} .dnav .back`).click();},[t,par]);
 }
 await p.evaluate(()=>window.__sizeup.show(1));
 await p.locator('#fileUpload').setInputFiles(path.join(ROOT,'assets/house.jpg'));
 await p.waitForFunction(()=>window.__sizeup.Recognize&&window.__sizeup.Recognize.mode==='sug',{timeout:30000});
 await go('check-openings');
 await p.evaluate(()=>{const el=document.querySelector('.reco:not(.draft)');if(el){const r=el.getBoundingClientRect();el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2,pointerId:1,pointerType:'mouse',isPrimary:true,buttons:1}));window.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2,pointerId:1,pointerType:'mouse',isPrimary:true}));}});
 await go('check-selected',true);
 await p.evaluate(()=>window.__sizeup.Recognize.looksRight());
 await go('photo-fire-origin',true);
 await p.evaluate(async()=>{const z=window.__sizeup,M=z.M;await z.loadScenario({format:'sizeup-scenario',v:2,sceneId:'house',origin:'br2',fuel:'modern',preburn:300,openings:{},doors:{},occupant:'random',wind:{dir:'calm',spd:0},glass:'fails',seed:7,actions:[],tNow:0,mode:'solo',companies:M.PRESETS.generic.companies(),command:{on:true,sub:{},set:{},terms:{}}});z.A.playing=false;z.syncUI();});
// Phase 4 (2027.01.04): bottom tabs removed; steps come from the guided path, Command and Checklist are sheets on Reassess
for(const t of ['sizeup','report','units']){
  await p.evaluate(t=>window.__sizeup.goStep({sizeup:'sizeup',report:'report',units:'assign'}[t]),t);
  await p.evaluate(()=>scrollTo(0,0));
  await go('drill-'+t);
}
await p.evaluate(()=>window.__sizeup.goStep('reassess'));
for(const [t,row] of [['command','#rcRow'],['check','#ckRow']]){
  await p.evaluate(r=>document.querySelector(r).click(),row);
  await p.waitForTimeout(400);
  await go('drill-'+t);
  await p.evaluate(()=>window.__sizeup.closeSheet());
  await p.waitForTimeout(300);
}
 // Phase 5 (2027.01.05): start sheets, Arrive, Reassess, the End sheet and the Instructor crew drill
 await p.evaluate(()=>window.__sizeup.show(1));
 for(const s of ['role','whatsnew']){
   await p.evaluate(s=>window.__sizeup.openSheet(s),s);
   await go('sheet-'+s,true);
   await p.evaluate(()=>window.__sizeup.closeSheet());
   await p.waitForTimeout(300);
 }
 await p.evaluate(async()=>{const z=window.__sizeup,M=z.M;await z.loadScenario({format:'sizeup-scenario',v:2,sceneId:'house',origin:'br2',fuel:'modern',preburn:300,openings:{},doors:{},occupant:'random',wind:{dir:'calm',spd:0},glass:'fails',seed:7,actions:[],tNow:0,mode:'solo',companies:M.PRESETS.generic.companies(),command:{on:true,sub:{},set:{},terms:{}}});z.A.playing=false;z.goStep('arrive');z.syncUI();});
 await go('drill-arrive');
 await p.evaluate(()=>{window.__sizeup.goStep('reassess');scrollTo(0,document.scrollingElement.scrollHeight);});
 await go('drill-reassess');
 await p.evaluate(()=>window.__sizeup.openEndSheet());
 await p.waitForTimeout(400);
 await go('sheet-end',true);
 await p.evaluate(()=>window.__sizeup.closeSheet());
 await p.waitForTimeout(300);
 await p.evaluate(async()=>{const z=window.__sizeup,M=z.M;await z.loadScenario({format:'sizeup-scenario',v:2,sceneId:'house',origin:'br2',fuel:'modern',preburn:300,openings:{},doors:{},occupant:'random',wind:{dir:'calm',spd:0},glass:'fails',seed:7,actions:[],tNow:0,mode:'crew',hideAnswers:false,companies:M.PRESETS.generic.companies(),command:{on:true,sub:{},set:{},terms:{}}});z.A.playing=false;z.syncUI();});
 for(const t of ['arrive','sizeup','report','assign','reassess']){
   await p.evaluate(t=>{window.__sizeup.goStep(t);scrollTo(0,document.scrollingElement.scrollHeight);},t);
   await go('crew-'+t);
 }
 await p.evaluate(()=>window.__sizeup.show(1));
 for(const s of ['mode','preview','mark','clock','facts','target','vt','vtlist','fu','updates','log','about','whatsnew']){
   await p.evaluate(s=>{document.querySelectorAll('.sheet.on').forEach(e=>e.classList.remove('on'));document.querySelector('#dim')&&document.querySelector('#dim').classList.remove('on');if(s==='target')window.__sizeup.openTargetSheet('line');else window.__sizeup.openSheet(s);},s);
   await go('sheet-'+s,true);
 }
 await p.evaluate(()=>{document.querySelectorAll('.sheet.on').forEach(e=>e.classList.remove('on'));window.__sizeup.showTab&&0;});
};

(async()=>{
 const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.jpg':'image/jpeg','.png':'image/png'};
 const srv=http.createServer((req,r)=>{let u=decodeURIComponent((req.url||'/').split('?')[0]);if(u==='/')u='/index.html';
   const f=path.join(ROOT,u);if(!f.startsWith(ROOT+path.sep)){r.statusCode=403;return r.end();}
   fs.readFile(f,(e,b)=>{if(e){r.statusCode=404;return r.end();}r.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');r.end(b);});});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const URL=`http://127.0.0.1:${srv.address().port}/index.html#noautoplay#nowhatsnew`;
 const engines={chromium:()=>chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}),webkit:()=>webkit.launch()};
 for(const name of Object.keys(engines)){
   // WebKit is required: a missing browser is a failure, not a skipped check.
   const br=await engines[name]();
   try{
     const p=await br.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
     p.setDefaultTimeout(15000);
     const errs=[];p.on('pageerror',e=>{if(!/ResizeObserver loop/.test(e.message))errs.push(e.message);});
     await p.goto(URL);await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);
     let labels=0,screens=0;
     const check=async n=>{
       screens++;
       const a=await p.evaluate(audit);
       const fmt=x=>`${x.el} "${x.text}" `+(x.w!=null?`${x.w}x${x.h}`:x.cr!=null?`${x.cr}:1 ${x.color} on ${x.bg}`:`${x.fs}px`);
       ok(!a.targets.length,`${name} ${n}: targets at least 44x44: ${[...new Set(a.targets.map(fmt))].join('; ')}`);
       ok(!a.contrast.length,`${name} ${n}: text meets WCAG AA: ${[...new Set(a.contrast.map(fmt))].join('; ')}`);
       ok(!a.tabs.length,`${name} ${n}: tab labels at least 11px: ${[...new Set(a.tabs.map(fmt))].join('; ')}`);
       labels+=a.labels.length;
       ok(a.labels.every(l=>l.color==='rgb(142, 142, 147)'&&l.op===1),`${name} ${n}: training label color ${JSON.stringify(a.labels)}`);
       if(['home','check-openings','drill-sizeup','drill-report'].includes(n))ok(a.labels.length>0,`${name} ${n}: training label is visible`);
       const extra=await p.evaluate(()=>{
         const vis=e=>e.getClientRects().length&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden';
         const tabs=[...document.querySelectorAll('#tabbar button,#sideTabs button,#chipSide small')].filter(vis).map(e=>({t:e.textContent.trim(),fs:parseFloat(getComputedStyle(e).fontSize)}));
         // Expanded invisible targets must receive a real hit near their edges.
         const probes=[];
         const sheet=document.querySelector('.sheet.on,.modal.show,.tabp.detail.on');
         if(!sheet)for(const sel of ['#steps button','#sideTabs button','#verStart','.vfoot .vnote','.sinfo','#ventFab','#updMore','#speedPill','#adv1','#playBtn']){
           for(const e of document.querySelectorAll(sel)){
             if(!vis(e)||e.disabled)continue;
             const r=e.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;
             if(x<0||x>innerWidth||y-21<0||y+21>innerHeight)continue;
             const matches=el=>!!el&&(el===e||e.contains(el));
             const top=document.elementFromPoint(x,y-19),bot=document.elementFromPoint(x,y+19);
             if(sel==='#steps button'&&!matches(document.elementFromPoint(x,y)))continue; // covered by something else
             probes.push({sel,ok:matches(top)&&matches(bot),top:top&&(top.id||top.className||top.tagName),bot:bot&&(bot.id||bot.className||bot.tagName)});
           }
         }
         return {tabs,probes,hover:document.documentElement.scrollWidth>innerWidth+1};
       });
       ok(extra.tabs.every(t=>t.fs>=11),`${name} ${n}: side/bottom tab font sizes ${JSON.stringify(extra.tabs)}`);
       const bad=extra.probes.filter(q=>!q.ok);
       ok(!bad.length,`${name} ${n}: expanded targets receive hits ${JSON.stringify(bad)}`);
       ok(!extra.hover,`${name} ${n}: no sideways scroll`);
     };
     await tour(p,async n=>{
       await check(n);
       if(n==='drill-check'){
         await p.evaluate(()=>window.__sizeup.openEndSheet());await p.waitForTimeout(400);
         await p.evaluate(()=>document.querySelector('#finishBtn').click());
         await p.waitForTimeout(300);
         await check('debrief');
         await p.evaluate(()=>{document.querySelector('#modal').classList.remove('show');window.__sizeup.A.finished=false;window.__sizeup.syncUI();});
       }
     });
     ok(screens>=28,`${name}: checked all main screens (${screens})`);
     ok(labels>=6,`${name}: training labels found (${labels})`);
     ok(!errs.length,`${name}: no page errors ${errs.join(' | ')}`);
   }finally{await br.close();}
 }
 srv.close();
 console.log(`stage2-dec29: chromium + webkit; ${pass} passed, ${fail} failed`);
 process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
