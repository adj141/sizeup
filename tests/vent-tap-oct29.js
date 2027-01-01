const path=require('path');
// Oct 29 (AJ): "when picking where and how to ventilate, can we make so the user clicks on the window or door that they want to vent through
// instead a list of words?" Tap to vent: a Vent button on the drill picture (auto-picked company, same routing as Quick Order) and the
// company Horizontal / Vertical vent tasks pick the opening or the roof on the picture, with a confirm sheet and a List fallback.
global.window={};const B=require(require('path').resolve(__dirname,'..')+'/src/buildings.js');const M=require(require('path').resolve(__dirname,'..')+'/src/model.js');
const {chromium}=require('playwright-core');
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('  FAIL:',m);}};const sec=n=>console.log('# '+n);
const URL='file://'+require('path').resolve(__dirname,'..')+'/index.html#noautoplay#nowhatsnew';
const scn=(b,o={})=>({format:'sizeup-scenario',v:2,sceneId:b,origin:o.origin||(b==='house'?'br4':'a2L'),fuel:'modern',preburn:o.preburn||240,openings:o.openings||{},doors:o.doors||{},occupant:'none',wind:{dir:'calm',spd:0},glass:'fails',seed:o.seed||7,actions:[],tNow:0,mode:'solo',companies:M.PRESETS.generic.companies(),...(o.command?{command:o.command}:{})});

sec('model: autoPick export (Vent button routing)');
{ok(typeof M.autoPick==='function','model exports autoPick (the Vent button shows the company Quick Order would pick)');}

(async()=>{const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const VP={phone:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true},land:{viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true},desk:{viewport:{width:1280,height:800}}};
async function drill(vn,b='house',o={}){const p=await br.newPage(VP[vn||'phone']);p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));await p.goto(URL);await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready);await p.evaluate(()=>{const M=window.__sizeup&&window.__sizeup.M;if(M&&M.HGLASS)M.HGLASS.on=false;});
 await p.evaluate(async s=>{const z=window.__sizeup;await z.loadScenario(s);z.A.playing=false;z.advance(200);z.syncUI();z.renderBoard();scrollTo(0,0);},scn(b,o));await p.waitForTimeout(500);return p;}
const E=(p,f,a)=>p.evaluate(f,a);
const tapEl=async(p,s)=>{await p.locator(s).first().click();await p.waitForTimeout(250);};
const ctr=(p,id)=>E(p,id=>{const z=window.__sizeup;const o=z.A.B.openings.find(o=>o.id===id);return z.sceneToClient(o.x,o.y);},id);
const tapAt=async(p,c,touch=true)=>{if(touch&&p.touchscreen)await p.touchscreen.tap(c.x,c.y);else await p.mouse.click(c.x,c.y);await p.waitForTimeout(300);};
const sheet=p=>E(p,()=>{if(!document.querySelector('#sh-vt .sh'))return{on:false,title:'',sub:'',meth:[],cos:[{}],rooms:[]};const s=document.querySelector('#sh-vt');const g=s.getBoundingClientRect();return{on:s.classList.contains('on'),top:g.top,title:(s.querySelector('.sh b')||{}).childNodes?[...s.querySelector('.sh b').childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim():'',
 sub:(s.querySelector('.vtsub')||{}).textContent||'',meth:[...s.querySelectorAll('[data-m]')].map(b=>b.dataset.m),methOn:(s.querySelector('[data-m].on')||{dataset:{}}).dataset.m,cos:[...s.querySelectorAll('[data-co]')].map(b=>({id:b.dataset.co,on:b.classList.contains('on'),dis:b.disabled,sm:b.querySelector('small').textContent})),
 rooms:[...s.querySelectorAll('[data-room]')].map(b=>b.dataset.room),roomOn:(s.querySelector('[data-room].on')||{dataset:{}}).dataset.room,go:(s.querySelector('.vtgo')||{}).textContent,goDis:(s.querySelector('.vtgo')||{}).disabled,warn:(s.querySelector('.vtwarn')||{}).textContent||'',foot:/Training prototype · not for operational use/.test(s.textContent)};});
const lastAct=p=>E(p,()=>window.__sizeup.A.scn.actions.filter(a=>a.kind!=='view').slice(-1)[0]);
const label=p=>E(p,()=>{const n=document.querySelector('#vfoot .vnote');const r=n.getBoundingClientRect();return r.height>0&&r.top>=0&&r.bottom<=innerHeight&&/Training prototype · not for operational use/.test(n.textContent);});

sec('Vent button on the drill picture -> tap -> confirm -> Vent (Quick Order routing)');
{const p=await drill('phone');
 ok(await E(p,()=>{const f=document.querySelector('#ventFab');const r=f.getBoundingClientRect(),s=document.querySelector('#stage').getBoundingClientRect();return !f.hidden&&r.width>40&&r.height>=34&&r.left>=s.left&&r.bottom<=s.bottom+1;}),'Vent button shows on the drill picture (bottom left)');
 ok(await E(p,()=>{const f=document.querySelector('#ventFab').getBoundingClientRect(),i=document.querySelector('.sinfo').getBoundingClientRect();return f.right<i.left;}),'does not cover the scene-facts button');
 await tapEl(p,'#ventFab');
 const st=await E(p,()=>{const z=window.__sizeup;return{on:z.VT.on,bar:getComputedStyle(document.querySelector('#vtBar')).display,strip:getComputedStyle(document.querySelector('#updStrip')).display,msg:document.querySelector('#vtBar .vtmsg').textContent,
   n:document.querySelectorAll('#vtLayer .vto').length,roof:!!document.querySelector('#vtLayer .vtroof'),fab:getComputedStyle(document.querySelector('#ventFab')).display,badges:[...document.querySelectorAll('#sideTabs button[data-side]')].map(b=>b.dataset.side+(b.querySelector('.vtn')||{}).textContent).join(' ')};});
 ok(st.on&&st.bar==='flex'&&st.strip==='none'&&st.fab==='none','pick mode: bar replaces the update strip, Vent button hidden');ok(/Tap a window, door or the roof/.test(st.msg),'bar: '+st.msg);
 ok(st.n===8&&st.roof,`Side A: 8 outlined openings and the roof band (${st.n})`);ok(st.badges==='A8 B5 C8 D3',`side-tab badges ${st.badges}`);ok(await label(p),'training label visible in pick mode');
 // outlines sit on the openings
 const al=await E(p,()=>{const z=window.__sizeup;const s=document.querySelector('#stage').getBoundingClientRect();return[...document.querySelectorAll('#vtLayer .vto')].every(e=>{const o=z.A.B.openings.find(o=>o.id===e.dataset.id);const c=z.sceneToClient(o.x,o.y);const r=e.getBoundingClientRect();return Math.abs(r.left+r.width/2-c.x)<1.5&&Math.abs(r.top+r.height/2-c.y)<1.5;});});
 ok(al,'each outline is centred on its opening');
 // first look at Side C costs walk time like any side switch
 const t0=await E(p,()=>window.__sizeup.A.S.t);await tapEl(p,'#sideTabs [data-side="C"]');const t1=await E(p,()=>window.__sizeup.A.S.t);
 ok(await E(p,()=>window.__sizeup.VT.on&&document.querySelectorAll('#vtLayer .vto').length===8),'Side C: still picking, 8 openings (no hall window)');ok(t1>t0,'first look at Side C still costs 360 walk time');
 ok(await E(p,()=>!document.querySelector('#vtLayer .vto[data-id="w2h"]')),'the Side C hall window is not in the picker');
 await tapAt(p,await ctr(p,'w2s'));let sh=await sheet(p);
 ok(sh.on&&sh.title==='Bedroom 4 window, Side C'&&/Floor 2 · closed/.test(sh.sub),`sheet: ${sh.title} / ${sh.sub}`);ok(sh.meth.join()==='hvent'&&sh.methOn==='hvent','How: horizontal vent only');
 const auto=await E(p,()=>window.__sizeup.vtAuto('hvent',window.__sizeup.A.B.openings.find(o=>o.id==='w2s')));
 ok(sh.cos.find(c=>c.on).id===auto&&sh.cos.find(c=>c.on).sm==='soonest',`Who: the company Quick Order would send (${auto}) is picked and marked soonest`);
 ok(sh.cos.some(c=>c.id==='M1'&&c.dis&&/ladder/.test(c.sm)),'medic greyed out: needs a ladder for a floor-2 window');ok(sh.go==='Vent'&&!sh.goDis&&sh.foot,'Vent button ready, training label in the sheet');
 const g=await E(p,()=>{const e=document.querySelector('#vtLayer .vto.sel').getBoundingClientRect();return{b:e.bottom,dim:document.querySelector('#dim').classList.contains('on'),n:document.querySelectorAll('#vtLayer.has .vto:not(.sel)').length};});
 ok(g.b<sh.top&&!g.dim,`the sheet leaves the tapped window in view (window bottom ${Math.round(g.b)}, sheet top ${Math.round(sh.top)}), no dimming`);ok(g.n===7,'other outlines fade');
 await tapEl(p,'#sh-vt .vtgo');const a=await lastAct(p);
 ok(a.kind==='vent'&&a.type==='horizontal'&&a.opening==='w2s'&&!a.co,'Vent sends the Quick Order order (kind vent, no company)');
 ok(await E(p,auto=>window.__sizeup.A.S.tasks.some(t=>t.kind==='hvent'&&t.opening==='w2s'&&t.co===auto),auto),'the model gave it to the same company');
 ok(await E(p,()=>!window.__sizeup.VT.on&&!document.querySelector('#sh-vt').classList.contains('on')&&getComputedStyle(document.querySelector('#updStrip')).display!=='none'&&/Horizontal ventilation ordered: Side C floor 2 double window/.test(document.querySelector('#toast').textContent)),'pick mode ends, the update strip shows the order');
 // the assigned opening shows its company next time
 await tapEl(p,'#ventFab');ok(await E(p,()=>{const e=document.querySelector('#vtLayer .vto[data-id="w2s"]');return e&&e.classList.contains('asg')&&/L1|E|R/.test(e.textContent);}),'assigned window outlined green with the company');
 // change the company
 await tapAt(p,await ctr(p,'w2r'));sh=await sheet(p);ok(sh.title==='Primary bedroom window, Side C','Side C primary-bedroom window sheet: '+sh.title);
 const other=sh.cos.find(c=>!c.on&&!c.dis);await tapEl(p,`#sh-vt [data-co="${other.id}"]`);sh=await sheet(p);ok(sh.cos.find(c=>c.on).id===other.id,'tap another company to change it');
 await tapEl(p,'#sh-vt .vtgo');const b=await lastAct(p);ok(b.kind==='assign'&&b.co===other.id&&b.task==='hvent'&&b.opening==='w2r',`changed company: assigned to ${other.id} (${JSON.stringify(b)})`);
 // close and cancel
 await tapEl(p,'#ventFab');await tapAt(p,await ctr(p,'w1k'));await tapEl(p,'#sh-vt [data-close]');ok(await E(p,()=>window.__sizeup.VT.on&&!window.__sizeup.VT.sel&&!document.querySelector('#vtLayer.has')),'closing the sheet keeps picking, nothing selected');
 await tapEl(p,'#vtBar .vtx');ok(await E(p,()=>!window.__sizeup.VT.on&&!document.querySelector('#vtLayer .vto')&&!document.querySelector('#ventFab').hidden),'Cancel leaves pick mode');
 ok(p.errs.length===0,'no page errors '+p.errs.join(' | '));await p.close();}

sec('company Horizontal / Vertical vent: pick on the picture instead of the word list');
{const p=await drill('phone');await tapEl(p,'#tabbar [data-pane="units"]');await tapEl(p,'.corow2[data-co="L1"] .cohead');await tapEl(p,'.corow2[data-co="L1"] .copanel [data-k="hvent"]');
 const st=await E(p,()=>{const z=window.__sizeup;return{on:z.VT.on,co:z.VT.co,fixed:z.VT.fixed,chips:document.querySelectorAll('.corow2[data-co="L1"] .cowhere [data-tgt]').length,panel:z.A.coOpen,dim:document.querySelector('#dim').classList.contains('on'),msg:document.querySelector('#vtBar .vtmsg').textContent};});
 ok(st.on&&st.co==='L1'&&st.fixed&&!st.panel&&!st.dim,'Ladder 1 > Horizontal vent: the panel closes and the picture is in pick mode for L1');ok(st.chips===0,'no word list of windows');ok(/^L1 · Tap a window or door/.test(st.msg),'bar: '+st.msg);
 await tapAt(p,await ctr(p,'w2a'));let sh=await sheet(p);ok(sh.cos.find(c=>c.on).id==='L1','L1 is the company');await tapEl(p,'#sh-vt .vtgo');
 let a=await lastAct(p);ok(a.kind==='assign'&&a.co==='L1'&&a.task==='hvent'&&a.opening==='w2a','assigned L1 horizontal vent of the Bedroom 1 window');
 ok(await E(p,()=>window.__sizeup.A.S.tasks.some(t=>t.co==='L1'&&t.kind==='hvent'&&t.opening==='w2a')),'task in the model');
 // taps counted: Units, L1, Horizontal vent, window, Vent = 5
 // vertical vent: roof band, preselects the room under the tap
 await tapEl(p,'.corow2[data-co="R1"] .cohead');if(!await p.locator('.corow2[data-co="R1"] .copanel .coquick [data-k="vvent"]').count())await tapEl(p,'.corow2[data-co="R1"] .comore summary');await tapEl(p,'.corow2[data-co="R1"] .copanel [data-k="vvent"]');
 ok(await E(p,()=>/^R1 · Tap the roof/.test(document.querySelector('#vtBar .vtmsg').textContent)),'R1 > Vertical vent: "Tap the roof"');
 const rs=await E(p,()=>{const z=window.__sizeup;const p=z.sceneToClient(740,110);return p;});await tapAt(p,rs);sh=await sheet(p);
 ok(sh.title==='Roof, Side A'&&sh.meth.join()==='vvent','roof sheet: vertical vent');ok(sh.rooms.join()==='br1,br2,br3,attic','Over: the same roof areas the app already offers ('+sh.rooms+')');
 ok(sh.roomOn==='br3','tapped over the primary bedroom: it is preselected ('+sh.roomOn+')');
 await tapEl(p,'#sh-vt [data-room="br2"]');await tapEl(p,'#sh-vt .vtgo');a=await lastAct(p);
 ok(a.kind==='assign'&&a.co==='R1'&&a.task==='vvent'&&a.zone==='br2','R1 vertical vent over Bedroom 2');
 // busy company: Reassign
 await tapEl(p,'.corow2[data-co="L1"] .cohead');await tapEl(p,'.corow2[data-co="L1"] .copanel .comore summary').catch(()=>{});
 await p.evaluate(()=>window.__sizeup.vtEnter('L1','hvent'));await tapAt(p,await ctr(p,'w2b'));sh=await sheet(p);
 const free=await E(p,()=>window.__sizeup.M.freeCrew(window.__sizeup.A.S,window.__sizeup.A.S.cos.find(c=>c.id==='L1')));
 ok(free>=1?sh.go==='Vent':sh.go==='Reassign and vent',`L1 with ${free} free: button "${sh.go}"`);await tapEl(p,'#vtBar .vtx');
 ok(p.errs.length===0,'no page errors '+p.errs.join(' | '));await p.close();}

sec('what each opening offers (existing methods only)');
{const p=await drill('phone');await p.evaluate(()=>window.__sizeup.vtEnter(null,null));
 await tapAt(p,await ctr(p,'fd'));let sh=await sheet(p);ok(sh.meth.join()==='ppv,doorcontrol','front door: PPV fan at the entry, door control ('+sh.meth+')');
 await tapEl(p,'#sh-vt [data-m="doorcontrol"]');sh=await sheet(p);ok(sh.go==='Door control','door control button');await tapEl(p,'#sh-vt .vtgo');let a=await lastAct(p);ok(a.kind==='doorcontrol'&&a.on,'door control order, same as Quick Order');
 await p.evaluate(()=>{const z=window.__sizeup;z.advance(5);z.renderBoard();z.vtEnter(null,null);});await tapAt(p,await ctr(p,'fd'));sh=await sheet(p);ok(sh.meth.join()==='ppv,dcoff','with door control on: offers release');
 await tapAt(p,await ctr(p,'gd'));sh=await sheet(p);ok(sh.meth.join()==='forcegarage','garage door: force the garage door');await tapEl(p,'#sh-vt .vtgo');a=await lastAct(p);ok(a.kind==='assign'&&a.task==='forcegarage'&&a.opening==='gd'&&!!a.co,'force garage assigned to the soonest company '+(a&&a.co));
 // a window that is already open
 await p.evaluate(()=>{const z=window.__sizeup;z.A.S.o.w1a.state='failed';z.vtEnter(null,null);});await tapAt(p,await ctr(p,'w1a'));sh=await sheet(p);
 ok(await E(p,()=>document.querySelector('#vtLayer .vto[data-id="w1a"]').classList.contains('done')),'open window drawn dashed');ok(sh.go==='Already open'&&sh.goDis&&/already open/.test(sh.sub),'already open: no Vent');
 // power lines on Side B (teaching rule from the model): upper windows can't be vented from outside
 await tapEl(p,'#sideTabs [data-side="B"]');await tapAt(p,await ctr(p,'w2bB'));sh=await sheet(p);ok(sh.goDis&&/power lines on Side B/.test(sh.warn),'Side B floor-2 window: power lines, button off ('+sh.go+')');
 await tapAt(p,await ctr(p,'w1bB'));sh=await sheet(p);ok(!sh.goDis&&!/power/.test(sh.warn),'Side B floor-1 window: fine');
 const all=await E(p,()=>{const z=window.__sizeup;return z.vtAll().map(o=>z.vtMethods(o).map(m=>m[0]).join('+'));});ok(all.every(m=>['hvent','ppv+doorcontrol','ppv+dcoff','fanoff+doorcontrol','fanoff+dcoff','forcegarage'].includes(m)),'every opening offers only methods the app already has');
 ok(p.errs.length===0,'no page errors '+p.errs.join(' | '));await p.close();}

sec('snap to nearest: every opening on every picture, real taps at centre and edges');
for(const b of ['house','mixed']){const p=await drill('phone',b);await p.evaluate(()=>window.__sizeup.vtEnter(null,null));let n=0,bad=[];
 for(const s of ['A','B','C','D']){await p.evaluate(s=>{const z=window.__sizeup;z.A.S.walked[s]=z.A.S.walked[s]??0;z.setSide(s);z.syncUI();},s);await p.waitForTimeout(150);
  const ops=await E(p,s=>window.__sizeup.vtSideOps(s).map(o=>({id:o.id,b:window.__sizeup.vtOBox(o)})),s);
  for(const o of ops){for(const [dx,dy] of [[0,0],[o.b.w/2+8,0],[0,o.b.h/2+8],[-o.b.w/2-8,0]]){const r=await E(p,([id,dx,dy])=>{const z=window.__sizeup;const s=document.querySelector('#stage').getBoundingClientRect();const o=z.A.B.openings.find(o=>o.id===id);const b=z.vtOBox(o);const px=b.l+b.w/2+dx,py=b.t+b.h/2+dy;const h=z.vtHit(px,py);
   // expected: the opening whose outline is nearest to the tap point (an edge tap between two openings goes to the closer one)
   let best=null,bd=1e9;for(const q of z.vtSideOps(z.A.side)){const c=z.vtOBox(q);const d=Math.hypot(Math.max(c.l-px,0,px-(c.l+c.w)),Math.max(c.t-py,0,py-(c.t+c.h)));if(d<bd){bd=d;best=q.id;}}
   return [h&&h.id,best];},[o.id,dx,dy]);n++;const [got,exp]=r;if(!(dx===0&&dy===0)&&exp!==o.id){if(got!==exp)bad.push(`${o.id}@${dx|0},${dy|0}->${got} (nearest ${exp})`);continue;}if(got!==o.id)bad.push(`${o.id}@${dx|0},${dy|0}->${r}`);}}}
 ok(bad.length===0,`${b}: ${n} tap points land on the right opening ${bad.slice(0,6).join(' ')}`);
 await p.evaluate(()=>{const z=window.__sizeup;z.setSide('A');z.syncUI();});await tapAt(p,await ctr(p,b==='house'?'w2c':'w31'));const sh=await sheet(p);ok(sh.on&&sh.title===(b==='house'?'Bedroom 2 window (right), Side A':'Apartment 3A window (2), Side A'),`${b}: real tap opens ${sh.title}`);
 ok(p.errs.length===0,'no page errors '+p.errs.join(' | '));await p.close();}

sec('List fallback and sides with no picture');
{const p=await drill('phone','mixed');await p.evaluate(()=>window.__sizeup.vtEnter(null,null));const t0=await E(p,()=>window.__sizeup.A.S.t);
 await p.evaluate(()=>{window.__sizeup.A.S.walked.C=0;window.__sizeup.setSide('C');window.__sizeup.syncUI();});await p.waitForTimeout(200);
 const st=await E(p,()=>({msg:document.querySelector('#vtBar .vtmsg').textContent,n:document.querySelectorAll('#vtLayer .vto,#vtLayer .vtroof').length,desc:getComputedStyle(document.querySelector('#sideDesc')).display}));
 ok(/No picture of Side C: use List/.test(st.msg)&&st.n===0,'mixed Side C: "No picture of Side C: use List", nothing drawn over the description');
 await tapEl(p,'#vtBar .vtlistb');const L=await E(p,()=>{const s=document.querySelector('#sh-vtlist');return{on:s.classList.contains('on'),h:[...s.querySelectorAll('.sech')].map(e=>e.textContent),rows:[...s.querySelectorAll('[data-o]')].map(b=>b.dataset.o),foot:/Training prototype/.test(s.textContent)};});
 ok(L.on&&L.h.includes('Side C · no picture')&&L.rows.includes('rdL')&&L.rows.includes('roof')&&L.foot,'List: grouped by side, the rear store door (no picture) and the roof, training label');
 await tapEl(p,'#sh-vtlist [data-o="rdL"]');const sh=await sheet(p);ok(sh.on&&sh.title==='Store door, Side C'&&sh.meth.join()==='hvent','rear store door from the list: '+sh.title);
 await tapEl(p,'#sh-vt .vtgo');const a=await lastAct(p);ok(a.kind==='vent'&&a.opening==='rdL','vented from the list');ok(p.errs.length===0,'no page errors '+p.errs.join(' | '));await p.close();}
{const p=await drill('phone');await p.evaluate(()=>window.__sizeup.vtEnter(null,null));const t0=await E(p,()=>window.__sizeup.A.S.t);
 await tapEl(p,'#vtBar .vtlistb');ok(await E(p,()=>[...document.querySelectorAll('#sh-vtlist [data-o]')].length===25),'house list: all 24 openings + roof');
 await tapEl(p,'#sh-vtlist [data-o="w2r"]');let r=await E(p,()=>({side:window.__sizeup.A.side,t:window.__sizeup.A.S.t,on:document.querySelector('#sh-vt').classList.contains('on')}));
 ok(r.side==='A'&&r.t===t0&&r.on,'list pick on a side not yet walked: no side switch, no 360 time, sheet opens');
 await p.evaluate(()=>{const z=window.__sizeup;z.closeSheet();z.setSide('C');z.setSide('A');z.syncUI();});await tapEl(p,'#vtBar .vtlistb');await tapEl(p,'#sh-vtlist [data-o="w2r"]');
 r=await E(p,()=>({side:window.__sizeup.A.side,sel:document.querySelector('#vtLayer .vto.sel')&&document.querySelector('#vtLayer .vto.sel').dataset.id}));ok(r.side==='C'&&r.sel==='w2r','walked side: list switches to Side C and highlights the window');
 ok(await E(p,()=>[...document.querySelector('#ventSel').options].some(o=>o.value==='h:w2r')&&![...document.querySelector('#ventSel').options].some(o=>o.value==='h:w2h')),'Quick Order list still there, includes the Side C bedroom window, and has no hall window');ok(p.errs.length===0,'no page errors');await p.close();}

sec('command practice with tactical objectives: hand back to the company row');
{const p=await drill('phone','house',{command:{on:true,sub:{tlo:true},set:{},terms:{}}});await tapEl(p,'#tabbar [data-pane="units"]');await tapEl(p,'.corow2[data-co="L1"] .cohead');await tapEl(p,'.corow2[data-co="L1"] .copanel [data-k="hvent"]');
 ok(await E(p,()=>window.__sizeup.VT.on),'TLO on: still picks on the picture');await tapAt(p,await ctr(p,'w2d'));await tapEl(p,'#sh-vt .vtgo');
 const r=await E(p,()=>{const r=document.querySelector('.corow2[data-co="L1"]');return{open:window.__sizeup.A.coOpen,task:r.querySelector('.co-task').value,tgt:r.querySelector('.co-tgt').value,chips:[...r.querySelectorAll('.cowhere .cochip')].map(b=>b.textContent),go:!r.querySelector('.copick').hidden};});
 ok(r.open==='L1'&&r.task==='hvent'&&r.tgt==='w2d'&&r.go,'row reopens with the window filled in to finish the objective and Assign ('+JSON.stringify(r)+')');
 ok(r.chips.length===2&&/Primary/.test(r.chips[0])&&r.chips[1]==='Pick on the picture','no word list: the pick and "Pick on the picture"');
 await tapEl(p,'.corow2[data-co="L1"] .co-go');ok(await E(p,()=>window.__sizeup.A.S.tasks.some(t=>t.co==='L1'&&t.kind==='hvent'&&t.opening==='w2d')),'Assign completes it');ok(p.errs.length===0,'no page errors '+p.errs.join(' | '));await p.close();}

sec('landscape and desktop');
for(const vn of ['land','desk']){const p=await drill(vn);await tapEl(p,'#ventFab');
 const g=await E(p,()=>{const z=window.__sizeup;const e=document.querySelector('#vtLayer .vto[data-id="w2d"]').getBoundingClientRect();const c=z.sceneToClient(729,191);const bar=document.querySelector('#vtBar').getBoundingClientRect(),st=document.querySelector('#stage').getBoundingClientRect();
  return{al:Math.abs(e.left+e.width/2-c.x)<1.5&&Math.abs(e.top+e.height/2-c.y)<1.5,bar:bar.height>0&&(bar.bottom<=st.top+1||bar.top>=st.bottom-1)};});
 ok(g.al&&g.bar,`${vn}: outlines on the openings, bar outside the picture`);ok(await label(p),`${vn}: training label visible`);
 await tapAt(p,await ctr(p,'w2d'),false);const sh=await sheet(p);ok(sh.on&&sh.title==='Primary bedroom window, Side A',`${vn}: tap opens the sheet`);
 await p.setViewportSize(vn==='land'?{width:390,height:844}:{width:900,height:700});await p.waitForTimeout(400);
 ok(await E(p,()=>{const z=window.__sizeup;const e=document.querySelector('#vtLayer .vto[data-id="w2d"]').getBoundingClientRect();const c=z.sceneToClient(729,191);return Math.abs(e.left+e.width/2-c.x)<1.5;}),`${vn}: outlines follow a resize / rotation`);
 ok(p.errs.length===0,'no page errors '+p.errs.join(' | '));await p.close();}

sec('pick mode ends with the drill');
{const p=await drill('phone');await p.evaluate(()=>window.__sizeup.vtEnter(null,null));await p.evaluate(()=>window.__sizeup.show(3));await p.waitForTimeout(200);
 ok(await E(p,()=>!window.__sizeup.VT.on&&!document.body.classList.contains('vtpick')&&getComputedStyle(document.querySelector('#ventFab')).display==='none'),'leaving the drill screen ends pick mode and hides the Vent button');await p.close();}

await br.close();console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);})();
