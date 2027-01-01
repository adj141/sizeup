/* Tap to vent (Oct 29, v2026.10.29.3). AJ: "when picking where and how to ventilate, can we make so the user clicks on the window or door
   that they want to vent through instead a list of words?" Two ways in: the Vent button on the drill picture (auto-picks the soonest capable
   company, same routing as Quick Order) and a company's Horizontal / Vertical vent task (that company). Tap an opening or the roof band on the
   picture, then confirm in a small sheet. A List button keeps a word list for sides with no picture. Only methods the app already has are offered
   (horizontal vent, vertical vent, PPV at the entry, door control, force the garage door, fan off); no new tactics. Same scope as app.js. */
const VT={on:false,co:null,fixed:false,k:null,sel:null,meth:null,room:null,pick:null,size:'4x4',tap:null};
const vtFmt=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
const vtZ=id=>(A.B.zones.find(z=>z.id===id)||{name:id}).name,vtShort=id=>vtZ(id).replace(/\s*\(.*\)$/,'');
const vtState=o=>((A.S&&A.S.o[o.id])||{}).state||'closed',vtOpen=o=>!['closed','controlled'].includes(vtState(o));
const vtFloor=o=>{const z=A.B.zones.find(z=>z.id===o.zone);return o.level==='B'||(z&&z.floor==='B')?'Basement':z?'Floor '+z.floor:'';};
const vtUpper=o=>{const z=A.B.zones.find(z=>z.id===o.zone);return !!z&&/^[2-9]$/.test(z.floor);};
function vtTitle0(o){if(o.front||o.type==='garage')return o.name;const w=/slider/i.test(o.name)?'slider':o.type;return`${vtShort(o.zone)} ${w}`;}
function vtTitle(o){const t=vtTitle0(o);const same=A.B.openings.filter(x=>x.side===o.side&&vtTitle0(x)===t);if(same.length<2)return t;
  const m=o.name.match(/\b(left|right)\b/i)||o.name.match(/window (\d+)/);return`${t} (${m?m[1]:same.indexOf(o)+1})`;}
const vtAll=()=>A.B.openings.filter(o=>['window','door','garage'].includes(o.type));
function vtSideOps(s){if(!sideHas(s))return[];return M.viewOf(A.B,s).openings.filter(o=>o.side===s&&o.x!=null&&['window','door','garage'].includes(o.type));}
// the roof areas the app already offers for vertical vent (same list as the company task and Quick Order)
const vtRooms=()=>A.B.zones.filter(z=>M.topZ(A.B,z)&&!z.hidden||z.attic);
// what the app already offers for each kind of opening (no new tactics)
function vtMethods(o){const S=A.S;if(o.roof)return[['vvent','Vertical vent (roof)','Open the roof over the area below']];
  if(o.type==='garage')return[['forcegarage','Force the garage door','Opens the garage door']];
  if(o.front){const r=[];r.push(S.fan&&S.fan.on?['fanoff','Fan off','Shut the PPV fan down']:['ppv','PPV fan at the entry','Fan at this door (opens it)']);
    r.push(S.doorControl||S.tasks.some(t=>t.kind==='doorcontrol'&&t.active)?['dcoff','Release door control','Door fully open']:['doorcontrol','Door control at the entry','Hold the door to hose width']);return r;}
  return[['hvent','Horizontal vent',o.type==='window'?'Takes this window out':'Opens this door']];}
const vtNoCo=k=>k==='fanoff'||k==='dcoff';
function vtPower(o){return !o.roof&&vtUpper(o)&&M.feats(A.B,o.side,'power').length&&!A.S.laddered[o.side];}
// why a company can't take it (null = it can; 'busy' = it can if its current task is released)
function vtWhy(c,k,o){const S=A.S;const w=M.canDo(c,k);if(w)return w;
  if(k==='hvent'&&o&&!o.roof&&vtUpper(o)&&!(c.eq.groundLadders||c.eq.aerial||S.laddered[o.side]))return'needs a ladder';
  return M.freeCrew(S,c)<M.TASKDEF[k].need?'busy':null;}
// the company Quick Order would send: the model's own pick (soonest, then preferred type)
function vtAuto(k,o){const S=A.S;if(vtNoCo(k))return null;const need=M.TASKDEF[k].need;
  const b=M.autoPick(S,k,c=>M.freeCrew(S,c)>=need&&(k!=='hvent'||!o||!vtUpper(o)||c.eq.groundLadders||c.eq.aerial||S.laddered[o.side])?true:null);return b?b.c.id:null;}
/* ---- overlay on the picture ---- */
function vtLayer(){let L=$('#vtLayer');if(!L){L=document.createElement('div');L.id='vtLayer';L.addEventListener('click',vtTap);}if(L.parentNode!==stage)stage.appendChild(L);return L;}
function vtBox(x0,y0,x1,y1){const s=stage.getBoundingClientRect(),a=window.__sizeup.sceneToClient(x0,y0),b=window.__sizeup.sceneToClient(x1,y1);return{l:a.x-s.left,t:a.y-s.top,w:b.x-a.x,h:b.y-a.y};}
const vtOBox=o=>vtBox(o.x-o.w/2,o.y-o.h/2,o.x+o.w/2,o.y+o.h/2);
// one roof band, or one per section on a split-level photo (Dec 24)
function vtRoofBoxes(){const V=curView();if(A.side==='A'&&A.B.sections&&vtRooms().length)return A.B.sections.map(s=>{const r=s.floors.filter(f=>f.f==='Roof'||f.f==='Attic'),y1=Math.max(...r.map(f=>f.y1));
    return vtBox(Math.max(s.x0,A.B.bldg.x0),Math.max(2,y1-V.H*.16),Math.min(s.x1,A.B.bldg.x1),y1);});const b=vtRoofBox();return b?[b]:[];}
function vtRoofBox(){const V=curView();if(!V||!sideHas(A.side)||!vtRooms().length)return null;const r=(V.floors||A.B.floors||[]).filter(f=>f.f==='Roof'||f.f==='Attic');if(!r.length)return null;
  const bx=V.bldg||{x0:0,x1:V.W};return vtBox(bx.x0,Math.max(2,Math.min(...r.map(f=>f.y0))),bx.x1,Math.max(...r.map(f=>f.y1)));}
function vtDraw(){const L=vtLayer();document.body.classList.toggle('vtpick',VT.on);if(!VT.on){if(L._h!==''){L.innerHTML='';L._h='';}L.hidden=true;vtBadges();return;}L.hidden=false;
  if(VT.sel&&SHEET!=='vt'&&SHEET!=='vtlist')VT.sel=null;
  const s=A.side;let h='';
  if(sideHas(s)){for(const rb of vtRoofBoxes())h+=`<div class="vtroof${VT.sel&&VT.sel.roof?' sel':''}" style="left:${rb.l}px;top:${rb.t}px;width:${rb.w}px;height:${rb.h}px"><span>Roof</span></div>`;
    for(const o of vtSideOps(s)){const b=vtOBox(o);const t=A.S.tasks.find(t=>t.active&&!t.done&&t.opening===o.id);
      h+=`<div class="vto ${o.type}${vtOpen(o)?' done':''}${t?' asg':''}${VT.sel&&VT.sel.id===o.id?' sel':''}" data-id="${o.id}" style="left:${b.l}px;top:${b.t}px;width:${b.w}px;height:${b.h}px">${t?`<span class="tg">${esc(t.co)}</span>`:''}</div>`;}}
  if(L._h!==h){L.innerHTML=h;L._h=h;}L.classList.toggle('has',!!VT.sel);
  const who=VT.co&&VT.fixed?`<b>${esc(VT.co)}</b> · `:'';const what=VT.k==='vvent'?'Tap the roof':VT.k==='hvent'?'Tap a window or door':'Tap a window, door or the roof';
  const m=sideHas(s)?`${who}${what}`:`${who}No picture of Side ${s}: use List`;const me=$('#vtBar .vtmsg');if(me._h!==m){me.innerHTML=m;me._h=m;}
  vtBadges();}
function vtBadges(){$$('#sideTabs button[data-side]').forEach(b=>{let e=b.querySelector('.vtn');if(!e){e=document.createElement('span');e.className='vtn';e.setAttribute('aria-hidden','true');b.appendChild(e);}
  const n=VT.on?vtSideOps(b.dataset.side).length:0;const t=n?String(n):'';if(e.textContent!==t)e.textContent=t;});}
// snap to the nearest opening within 22 px of its outline (outlines are small on a phone), else the roof band
const VT_SNAP=22;
function vtHit(px,py){const rbs=vtRoofBoxes();const inRoof=(m,b)=>rbs.some(rb=>px>=rb.l-m&&px<=rb.l+rb.w+m&&py>=rb.t-6&&py<=rb.t+rb.h+b);const roof={roof:true,id:'roof',side:A.side,px,py};
  // a company sent to vertical vent: the roof only; to horizontal vent: openings only
  if(VT.k==='vvent')return inRoof(10,14)?roof:null;
  let best=null,bd=1e9;for(const o of vtSideOps(A.side)){const b=vtOBox(o);const d=Math.hypot(Math.max(b.l-px,0,px-(b.l+b.w)),Math.max(b.t-py,0,py-(b.t+b.h)));if(d<bd){bd=d;best=o;}}
  // inside the roof band the roof wins unless the tap is on (or within 6 px of) an opening
  if(VT.k!=='hvent'&&inRoof(0,0)&&!(best&&bd<=6))return roof;
  if(best&&bd<=VT_SNAP)return best;if(VT.k!=='hvent'&&inRoof(10,10))return roof;return null;}
function vtTap(e){e.stopPropagation();if(!VT.on||!sideHas(A.side))return;const s=stage.getBoundingClientRect();const o=vtHit(e.clientX-s.left,e.clientY-s.top);if(o)vtPick(o);}
// the roof area under the tapped spot: the offered room whose span on this side's picture is nearest, else the attic
function vtRoomAt(px){const rs=vtRooms();if(px==null)return null;const V=curView();const s=stage.getBoundingClientRect();
  let best=null,bd=1e9;for(const z of rs){if(z.attic)continue;const span=(V.zx&&V.zx[z.id])||(A.side==='A'?[z.x0,z.x1]:null);if(!span)continue;const b=vtBox(span[0],0,span[1],1);
    const d=px<b.l?b.l-px:px>b.l+b.w?px-(b.l+b.w):0;if(d<bd){bd=d;best=z;}}
  return best&&bd<12?best.id:(rs.filter(z=>z.attic).sort((p,q)=>{const d=z=>{const b=vtBox(z.x0,0,z.x1,1);return Math.max(b.l-px,px-b.l-b.w);};return A.side==='A'?d(p)-d(q):0;})[0]||rs[0]||{}).id;}
function vtPick(o){VT.sel=o;const ms=vtMethods(o);VT.meth=(ms.find(m=>m[0]===VT.k)||ms[0])[0];VT.room=o.roof?vtRoomAt(o.px):null;
  if(o.roof&&o.px!=null&&o.py!=null&&window.__sizeup.clientToScene){const st=stage.getBoundingClientRect();VT.tap=Object.assign({side:o.side},window.__sizeup.clientToScene(st.left+o.px,st.top+o.py));}
  else if(o.roof)VT.tap=null;
  if(o.roof&&!VT.size)VT.size='4x4';
  if(!VT.fixed)VT.co=null;vtSheet();openSheet('vt');vtDraw();}
/* ---- the confirm sheet ---- */
function vtCos(k,o){const S=A.S;if(vtNoCo(k))return[];return S.cos.filter(c=>!M.canDo(c,k)).sort((a,b)=>a.arriveAt-b.arriveAt);}
function vtChosen(){const k=VT.meth,o=VT.sel;if(vtNoCo(k))return{co:null};if(VT.co)return{co:VT.co,auto:false};const a=vtAuto(k,o);return{co:a,auto:true};}
function vtSheet(){const o=VT.sel,S=A.S;if(!o)return;const k=VT.meth;const ms=vtMethods(o);const open=!o.roof&&vtOpen(o)&&(k==='hvent'||k==='forcegarage');
  const t=o.roof?`Roof, Side ${o.side}`:`${esc(vtTitle(o))}, Side ${o.side}`;const sub=o.roof?'Vertical ventilation':`${vtFloor(o)} · ${open?'already open':vtState(o)==='controlled'?'door control on':vtOpen(o)?'open':'closed'}`;
  const ch=vtChosen();const auto=vtAuto(k,o);
  const cob=vtCos(k,o).map(c=>{const why=vtWhy(c,k,o);const hard=why&&why!=='busy';const on=ch.co===c.id;
    const sm=hard?why:why==='busy'?'busy':S.t<c.arriveAt?'on arrival':c.id===auto?'soonest':`${M.freeCrew(S,c)} free`;
    return`<button data-co="${esc(c.id)}" class="${on?'on':''}"${hard?' disabled':''} aria-pressed="${on}">${esc(c.id)}<small>${esc(sm)}</small></button>`;}).join('');
  const rooms=o.roof?`<div class="sech">Over</div><div class="vtrooms">${vtRooms().map(z=>`<button data-room="${z.id}" class="${VT.room===z.id?'on':''}">${esc(vtShort(z.id))}</button>`).join('')}</div>`:'';
  const st=A.S&&A.S.set||{};const cutA=Math.round((st.vertical||300)*(st.aerialFactor||.8)),cutG=st.vertical||300;
  const size=o.roof?`<div class="sech">Hole size</div><div class="vtrooms vtsize">${[['4x4','4×4 ft'],['4x8','4×8 ft']].map(([v,lab])=>`<button data-size="${v}" class="${(VT.size||'4x4')===v?'on':''}">${lab}</button>`).join('')}</div>`:'';
  const rhnote=o.roof?`<div class="rhnote"><b>${(VT.size||'4x4')==='4x8'?'4×8':'4×4'} ft</b> hole: about <b>${vtFmt(cutA)}</b> from the aerial, ${vtFmt(cutG)} off ground ladders (TV). Without water, the hole adds air: expect more fire, not less.</div>`:'';
  const pw=vtPower(o)&&k==='hvent';const busy=ch.co&&vtWhy(S.cos.find(c=>c.id===ch.co),k,o)==='busy';
  const needRoom=!!o.roof&&!VT.room;const lab=open?'Already open':needRoom?'Pick where to open the roof':pw?'Can’t vent from outside':k==='doorcontrol'?'Door control':k==='fanoff'?'Fan off':k==='dcoff'?'Release door control':busy?'Reassign and vent':'Vent';
  const dis=open||pw||needRoom||(!vtNoCo(k)&&!ch.co);
  $('#sh-vt').innerHTML=`<div class="grab"></div><div class="sh"><b>${t}<small class="vtsub">${esc(sub)}</small></b><button class="x" data-close aria-label="Close">✕</button></div>
   ${rooms}<div class="sech">How</div><div class="sec"><div class="list">${ms.map(m=>`<button class="row vtm${k===m[0]?' on':''}" data-m="${m[0]}"${open?' disabled':''}>${esc(m[1])}<small>${esc(m[2])}</small></button>`).join('')}</div></div>
   ${vtNoCo(k)?'':`<div class="sech">Who</div><div class="vtco">${cob||'<span class="muted tiny">No company on this assignment can do this.</span>'}</div>`}
   ${pw?`<div class="vtwarn">Overhead power lines on Side ${o.side}: no ladder goes up on this side, so this window can’t be vented from outside (teaching rule).</div>`:''}
   ${size}${rhnote}${!dis||open||pw||(needRoom&&ch.co)?'':`<div class="vtwarn">No company is free for this right now. Pick one to reassign, or release a task first.</div>`}
   <button class="cta vtgo"${dis?' disabled':''}>${lab}</button><div class="vtfoot">Training prototype · not for operational use</div>`;}
function vtGo(){const o=VT.sel,k=VT.meth,S=A.S;if(!o||(o.roof&&!VT.room))return;const ch=vtChosen();const tgt=o.roof?{zone:VT.room,size:VT.size||'4x4',...(VT.tap?{tap:VT.tap}:{})}:k==='hvent'||k==='forcegarage'?{opening:o.id}:{};
  if(k==='fanoff'){vtExit();order({kind:'vent',type:'none'});return;}
  if(k==='dcoff'){vtExit();order({kind:'doorcontrol',on:false});return;}
  // Vent button with the auto pick kept: exactly what Quick Order sends (the model picks the soonest unit)
  if(ch.auto&&k!=='forcegarage'){vtExit();if(k==='doorcontrol')order({kind:'doorcontrol',on:true});else order({kind:'vent',type:k==='hvent'?'horizontal':k==='vvent'?'vertical':'ppv',...tgt});return;}
  const c=S.cos.find(x=>x.id===ch.co);if(!c)return;
  // Command practice with tactical-objective pickers: hand back to the company row with the target filled in, to finish there
  if(cmdOn()&&cmdSub('tlo')&&!vtNoCo(k)){vtExit();const r=$(`#coList .corow2[data-co="${CSS.escape(c.id)}"]`);if(r){A.coOpen=c.id;const ts=r.querySelector('.co-task');ts.value=k;ts._touched=true;renderCompanies();
      const tg=r.querySelector('.co-tgt');const v=tgt.opening||tgt.zone;if(v&&!tg.hidden){tg.value=v;tg._touched=true;}renderCompanies();pane('units');r.scrollIntoView({block:'nearest'});}return;}
  const a={kind:'assign',co:c.id,task:k,...tgt};if(M.freeCrew(S,c)<M.TASKDEF[k].need)a.replace=true;vtExit();order(a);}
$('#sh-vt').addEventListener('click',e=>{const m=e.target.closest('[data-m]');if(m&&!m.disabled){VT.meth=m.dataset.m;if(!VT.fixed)VT.co=null;vtSheet();return;}
  const c=e.target.closest('[data-co]');if(c&&!c.disabled){VT.co=c.dataset.co;vtSheet();return;}
  const r=e.target.closest('[data-room]');if(r){VT.room=r.dataset.room;vtSheet();return;}
  const sz=e.target.closest('[data-size]');if(sz){VT.size=sz.dataset.size;vtSheet();return;}
  if(e.target.closest('.vtgo')){vtGo();return;}
  if(e.target.closest('[data-close]'))setTimeout(vtDraw,0);});
/* ---- List fallback (sides with no picture, or when the outlines are too small) ---- */
function vtList(){const S=A.S;let h=`<div class="grab"></div><div class="sh"><b>Openings<small>All sides · tap one</small></b><button class="x" data-close aria-label="Close">✕</button></div>`;
  for(const s of SIDE_ORDER){const os=vtAll().filter(o=>o.side===s);if(!os.length)continue;
    h+=`<div class="sech">Side ${s}${sideHas(s)?'':' · no picture'}</div><div class="sec"><div class="list">${os.map(o=>`<button class="row vtl" data-o="${o.id}"><span>${esc(vtTitle(o))}</span><small>${esc(vtFloor(o))}${vtOpen(o)?' · open':''}</small></button>`).join('')}</div></div>`;}
  if(vtRooms().length)h+=`<div class="sech">Roof</div><div class="sec"><div class="list"><button class="row vtl" data-o="roof"><span>Vertical vent (roof)</span><small>${vtRooms().length} areas</small></button></div></div>`;
  h+='<div class="vtfoot">Training prototype · not for operational use</div>';$('#sh-vtlist').innerHTML=h;openSheet('vtlist');}
$('#sh-vtlist').addEventListener('click',e=>{const b=e.target.closest('[data-o]');if(!b)return;const id=b.dataset.o;if(id==='roof'){vtPick({roof:true,id:'roof',side:A.side});return;}
  const o=A.B.openings.find(x=>x.id===id);if(!o)return;
  // switch to that side only if it has a picture and was already walked (the list never spends 360 time)
  if(o.side!==A.side&&sideHas(o.side)&&(o.side==='A'||A.S.walked[o.side]!=null))setSide(o.side);vtPick(o);});
/* ---- entering and leaving ---- */
function vtCan(){return A.screen===4&&!!A.S&&!A.finished&&!!A.B;}
function vtEnter(co,k){if(!vtCan())return;VT.on=true;VT.co=co||null;VT.fixed=!!co;VT.k=k||null;VT.sel=null;VT.tap=null;VT.size='4x4';if(A.coOpen){A.coOpen=null;renderCompanies();}closeSheet();dimSync();
  const sc=$('#s4 .left');if(sc&&getComputedStyle(sc).position==='static')stage.scrollIntoView({block:'nearest'});else scrollTo({top:0});vtDraw();}
function vtExit(){if(!VT.on&&!VT.sel)return;VT.on=false;VT.sel=null;if(SHEET==='vt'||SHEET==='vtlist')closeSheet();vtDraw();}
$('#vtBar').addEventListener('click',e=>{if(e.target.closest('.vtlistb'))vtList();if(e.target.closest('.vtx'))vtExit();});
$('#ventFab').addEventListener('click',e=>{e.stopPropagation();VT.on?vtExit():vtEnter(null,null);});
function vtSync(){if(VT.on&&!vtCan())vtExit();const f=$('#ventFab');const sh=vtCan()&&!VT.on;if(f.hidden===sh)f.hidden=!sh;if(VT.on)vtDraw();}

/* Roof-hole drawing (Nov 12, R4-R6): a dashed outline and countdown while the saw crew cuts (TV),
   then a dark hole at the tapped spot on the near slope; smoke and flame come from that spot (visual.js).
   On the far side the column rises behind the ridge and the hole is not drawn on that slope. */
function rhLayer(){let L=$('#rhLayer');if(!L){L=document.createElement('div');L.id='rhLayer';L.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:5';stage.appendChild(L);}return L;}
function rhPoly(sp,wf,hf){const P=(dx,dy)=>window.__sizeup.sceneToClient(sp.x+dx,sp.y+dy);const st=stage.getBoundingClientRect();const w=34*wf,h=13*hf,k=6;
  return[P(-w+k,-h),P(w+k,-h),P(w-k,h),P(-w-k,h)].map(p=>`${(p.x-st.left).toFixed(1)},${(p.y-st.top).toFixed(1)}`).join(' ');}
function rhInfo(){const S=A.S;if(!S)return null;const open=Object.values(S.o).find(o=>o.type==='roof'&&o.dyn&&!o.burn&&o.state!=='closed');
  const t=(S.tasks||[]).find(x=>x.kind==='vvent'&&!x.done)||null;
  if(!open&&!t)return null;const size=(open&&open.size)||(t&&t.size)||'4x4';const spots=(open&&open.spots)||(t&&t.spots)||M.roofHoleSpots(A.B,(open&&open.tap)||(t&&t.tap),(open&&open.over)||(t&&t.zone));
  return{open:!!open,size,spots,t0:t?t.start:(open&&open.openedAt),dur:t?t.end-t.start:0,t};}
function rhDraw(){const L=rhLayer();if(!A.S||A.screen!==4||!sideHas(A.side)){if(L._h){L.innerHTML='';L._h='';}L.hidden=true;return;}
  const info=rhInfo();if(!info){if(L._h){L.innerHTML='';L._h='';}L.hidden=true;return;}
  const sp=info.spots&&info.spots[A.side];if(!sp){if(L._h){L.innerHTML='';L._h='';}L.hidden=true;return;}L.hidden=false;
  const st=stage.getBoundingClientRect(),wf=info.size==='4x8'?2:1;let h='';
  if(sp.hole&&!info.open&&info.t0!=null){const left=info.t0+info.dur-A.S.t;const started=A.S.t>=info.t0;const c=window.__sizeup.sceneToClient(sp.x,sp.y);
    h+=`<svg width="100%" height="100%" style="position:absolute;inset:0"><polygon points="${rhPoly(sp,wf,1)}" fill="none" stroke="#ff9f0a" stroke-width="2" stroke-dasharray="5 4"/></svg>`;
    const lx=Math.min(st.width-110,Math.max(110,c.x-st.left));
    h+=`<div class="rhlab" style="left:${lx}px;top:${c.y-st.top-12}px">${started?`Saw crew cutting · <b>${vtFmt(left)}</b> left`:'Crew going to the roof'} <span>(TV)</span></div>`;}
  if(sp.hole&&info.open){h+=`<svg width="100%" height="100%" style="position:absolute;inset:0"><polygon points="${rhPoly(sp,wf*1.25,1.3)}" fill="rgba(20,12,8,.55)"/><polygon points="${rhPoly(sp,wf,1)}" fill="#0b0807" stroke="#3a2a20" stroke-width="1.5"/></svg>`;}
  if(L._h!==h){L.innerHTML=h;L._h=h;}}
{const _b=renderBoard;renderBoard=function(){_b();vtSync();rhDraw();};const _w=show;show=function(n){_w(n);vtSync();};const _s=syncUI;syncUI=function(){_s();vtSync();};
 if(window.ResizeObserver)new ResizeObserver(()=>{if(VT.on)vtDraw();}).observe(stage);addEventListener('resize',()=>{if(VT.on)setTimeout(vtDraw,50);});}
window.__sizeup.renderBoard=renderBoard;window.__sizeup.syncUI=syncUI;window.__sizeup.show=show;
Object.assign(window.__sizeup,{VT,vtEnter,vtExit,vtPick,vtHit,vtTitle,vtMethods,vtAll,vtSideOps,vtRooms,vtAuto,vtOBox,vtRoofBox,vtList,VT_SNAP,rhDraw,rhInfo});
