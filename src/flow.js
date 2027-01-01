/* Guided path phase 2 (2027.01.02): drill frame, progress strip, Arrive / Size-up / Report steps, solo Transmit. */
const STEPS=['arrive','sizeup','report','assign','reassess'];
const STEP_NAME={arrive:'Arrive',sizeup:'Size-up',report:'Report',assign:'Assign',reassess:'Reassess'};
const STEP_PANE={arrive:'sizeup',sizeup:'sizeup',report:'report',assign:'units',reassess:'sizeup'};
A.step='arrive';
A.stepDone={};

function goStep(s){
  if(!STEPS.includes(s))return;
  A.step=s;
  pane(STEP_PANE[s]);
  if(innerWidth<960)scrollTo({top:0});
  flowSync();
}

function transmitReport(){
  const t=now();
  if(cmdOn()&&cmdSub('irr')){
    if(sendIRR()===false)return;
  }else{
    A.scn.reportTx={t};
    toast('T+'+fmt(t)+' · Initial report transmitted');
  }
  A.stepDone.report=true;
  goStep('assign');
}

function flowSync(){
  if(A.screen!==4)return;
  const i=STEPS.indexOf(A.step);
  $$('#gstrip [data-step]').forEach(el=>{
    const st=el.dataset.step,k=STEPS.indexOf(st);
    const on=k===i,done=k<i||!!A.stepDone[st];
    el.classList.toggle('on',on);
    el.classList.toggle('done',done&&!on);
    const ic=el.querySelector('i');
    if(ic){const txt=(done&&!on)?'✓':String(k+1);if(ic.textContent!==txt)ic.textContent=txt;}
  });
  const gs=$('#gstrip');
  if(gs)gs.setAttribute('aria-label','Step '+(i+1)+' of 5, '+STEP_NAME[A.step]);

  const tt=A.mode==='crew'?'Instructor · Crew drill':STEP_NAME[A.step];
  const te=$('#ttl');if(te&&te.textContent!==tt)te.textContent=tt;

  const cc=$('#callsCard'),ps=$('#pane-sizeup'),pr=$('#pane-report');
  if(cc&&ps&&pr){
    const showOnReport=A.step==='report'&&A.locked&&!isHidden()&&A.mode==='solo';
    if(showOnReport){
      if(cc.parentElement!==pr)pr.appendChild(cc);
      cc.hidden=false;
    }else{
      if(cc.parentElement!==ps)ps.appendChild(cc);
      cc.hidden=A.step!=='sizeup';
    }
    const lb=$('#lockBtn');if(lb)lb.hidden=true;
  }

  const pk=$('#pK'),ph=$('#pH'),pp=$('#pP');
  if(A.step==='arrive'){
    if(pk)pk.textContent='STEP 1 OF 5 · ARRIVE';
    if(ph)ph.textContent="You're first due.";
    if(pp)pp.textContent='Look at Side A. Tap B, C or D to walk the 360; each new side takes drill time. Then start your size-up.';
  }else if(A.step==='sizeup'){
    if(pk)pk.textContent='STEP 2 OF 5 · SIZE-UP';
    if(ph)ph.textContent=A.locked?'Your size-up':'What do you see?';
    if(pp)pp.textContent=A.locked?'Review your calls, then continue to your report.':'Pick what you see on the building, then lock in.';
  }else if(A.step==='reassess'){
    if(pk)pk.textContent='STEP 5 OF 5 · REASSESS';
  }

  const sb=$('#stepBar');
  if(sb){
    const onStepPane=A.pane===STEP_PANE[A.step];
    sb.hidden=!onStepPane;
    const M={
      arrive:'Start Size-Up',
      sizeup:A.locked?'Continue to Report':'Lock In & Go to Report',
      report:'Transmit & Go to Assign',
      assign:'Done Assigning · Reassess',
      reassess:'Assign Units'
    };
    if(A.mode==='crew'){M.arrive='Next: Size-Up';M.sizeup='Next: Report';M.report='Next: Assign';}
    const sm=$('#stepMain');if(sm&&sm.textContent!==M[A.step])sm.textContent=M[A.step];
    const sk=$('#stepSkip');if(sk)sk.hidden=!(A.step==='sizeup'&&!A.locked&&A.mode!=='crew');
    const bk=$('#stepBack');if(bk)bk.hidden=A.step!=='report';
  }

  const sp=$('#cbSpd');if(sp){const t=A.speed+'×';if(sp.textContent!==t)sp.textContent=t;}
  const cs=$('#cbS');if(cs){const t=A.playing?'since arrival · running':'since arrival · paused';if(cs.textContent!==t)cs.textContent=t;}
}

$('#stepMain').onclick=()=>{
  if(A.step==='arrive'){A.stepDone.arrive=true;goStep('sizeup');}
  else if(A.step==='sizeup'){if(!A.locked&&A.mode!=='crew')lockIn();A.stepDone.sizeup=true;goStep('report');}
  else if(A.step==='report'){transmitReport();}
  else if(A.step==='assign'){A.stepDone.assign=true;goStep('reassess');}
  else if(A.step==='reassess'){goStep('assign');}
};
$('#stepSkip').onclick=()=>goStep('report');
$('#stepBack').onclick=()=>goStep('sizeup');

{
  const _show=show;
  show=function(n){
    const prev=A.screen;
    if(n===4&&prev!==4){A.step='arrive';A.stepDone={};}
    _show(n);
    if(n===4){if(prev!==4)pane('sizeup');flowSync();}
  };
  const _clear=clearRun;
  clearRun=function(){
    _clear();
    if(A.scn)delete A.scn.reportTx;
    A.step='arrive';A.stepDone={};
    if(A.screen===4){pane('sizeup');flowSync();}
  };
  const _board=renderBoard;
  renderBoard=function(){_board();flowSync();};
  const _sync=syncUI;
  syncUI=function(){_sync();flowSync();};
  const _pane=pane;
  pane=function(n){_pane(n);if(A.screen===4)flowSync();};
  const _load=loadScenario;
  loadScenario=async function(o){
    const r=await _load(o);
    if((A.scn.actions&&A.scn.actions.length)||(A.scn.tNow&&A.scn.tNow>0)){
      A.stepDone={arrive:true,sizeup:true,report:true};
    }
    flowSync();
    return r;
  };
}
window.__sizeup.goStep=goStep;window.__sizeup.loadScenario=loadScenario;window.__sizeup.show=show;window.__sizeup.syncUI=syncUI;window.__sizeup.renderBoard=renderBoard;
window.__sizeup.transmitReport=transmitReport;

/* ---- Phase 3 (2027.01.03): Assign quick chips and target sheet ---- */
function soonestEngine(){
  if(!A.S)return null;
  const S=A.S;
  return S.cos.filter(c=>c.type==='engine'&&M.freeCrew(S,c)>=2).sort((a,b)=>Math.max(S.t,a.arriveAt)-Math.max(S.t,b.arriveAt))[0]
    || S.cos.filter(c=>c.type==='engine').sort((a,b)=>Math.max(S.t,a.arriveAt)-Math.max(S.t,b.arriveAt))[0] || null;
}
function openTargetSheet(kind){
  if(!A.S)return;
  const S=A.S,B=A.B;
  const title=$('#tgtTitle'),body=$('#tgtBody'),note=$('#tgtNote');
  if(kind==='line'){
    title.textContent='Line to…';
    const tmp=document.createElement('select');
    tmp.innerHTML=lineOptsHTML(lineTargets());
    const gs=[...tmp.querySelectorAll('optgroup')];
    const chip=o=>{const m=o.dataset.s?o.textContent.match(/[(](Line [0-9]+|force it first)[)]$/):null;return'<button class="tgtchip" data-lt="'+esc(o.value)+'"'+(o.disabled?' disabled':'')+'>'+esc(o.dataset.s||o.textContent)+(m?' '+esc(m[0]):'')+'</button>';};
    body.innerHTML=gs.length?gs.map(g=>{
      const os=[...g.querySelectorAll('option')];
      if(g.dataset.g==='floor')return'<section class="tgtgroup" data-group="floor"><div class="sech">'+esc(g.label)+'</div><div class="tgtchips">'+os.map(chip).join('')+'</div></section>';
      return'<details class="cogx" data-group="'+esc(g.dataset.g||'')+'"><summary>'+esc(g.label)+' <span>'+os.length+'</span></summary><div class="tgtchips">'+os.map(chip).join('')+'</div></details>';
    }).join(''):'<div class="tgtchips">'+[...tmp.options].filter(o=>o.value).map(chip).join('')+'</div>';
    const eng=soonestEngine();
    note.textContent=eng?`Goes to the soonest engine that can do it: ${eng.name}.`:'Goes to the soonest engine that can do it.';
  }else if(kind==='search'){
    title.textContent='Primary search';
    const floors=[...new Set(B.zones.filter(z=>!z.attic).map(z=>z.floor))].sort();
    body.innerHTML=`<div class="sech">Which floor?</div><div class="tgtchips">`+floors.map(f=>`<button class="tgtchip" data-sf="${esc(f)}">Floor ${esc(f)}</button>`).join('')+`</div>`;
    note.textContent='Goes to the soonest crew that can do it.';
  }
  openSheet('target');
}
if($('#lineQuick'))$('#lineQuick').onclick=e=>{const b=e.target.closest('button[data-t]');if(b)openTargetSheet('line');};
if($('#chipSupply'))$('#chipSupply').onclick=()=>order({kind:'supply'});
if($('#chipSearch'))$('#chipSearch').onclick=()=>openTargetSheet('search');
if($('#tgtBody'))$('#tgtBody').onclick=e=>{
  const lt=e.target.closest('[data-lt]');
  if(lt&&!lt.disabled){order({kind:'line',target:lt.dataset.lt});closeSheet();return;}
  const sf=e.target.closest('[data-sf]');
  if(sf&&!sf.disabled){order({kind:'search',floor:sf.dataset.sf});closeSheet();return;}
};
window.__sizeup.openTargetSheet=openTargetSheet;
/* ---- Phase 4 (2027.01.04): Reassess, nudges, Report & Command / Checklist & Timeline / End sheets ---- */
function openEndSheet(){
  const m=$('#endMain'),a=$('#endAsk');if(m)m.hidden=false;if(a)a.hidden=true;
  openSheet('end');
}
let endPending=null;
function askEnd(kind){
  endPending=kind;
  $('#endAskText').textContent=kind==='reset'?'Reset to arrival? Everything done in this drill so far is cleared.':'Leave this drill and pick a new building?';
  $('#endYes').textContent=kind==='reset'?'Reset to Arrival':'New Building';
  $('#endMain').hidden=true;$('#endAsk').hidden=false;
}
$('#endKeep').onclick=()=>closeSheet();
$('#resetBtn').addEventListener('click',e=>{if(e.suConfirmed)return;e.stopImmediatePropagation();askEnd('reset');},true);
$('#newBtn').addEventListener('click',e=>{if(e.suConfirmed)return;e.stopImmediatePropagation();askEnd('new');},true);
$('#endNo').onclick=()=>{$('#endMain').hidden=false;$('#endAsk').hidden=true;};
$('#endYes').onclick=()=>{const k=endPending;closeSheet();const b=$(k==='reset'?'#resetBtn':'#newBtn');const ev=new MouseEvent('click',{bubbles:true});ev.suConfirmed=true;b.dispatchEvent(ev);};
$('#finishBtn').addEventListener('click',()=>{if(SHEET==='end')closeSheet();});

function reportSent(){return !!((A.scn&&A.scn.reportTx)||(A.irr&&A.irr.t!=null)||(A.S&&A.S.cmd&&A.S.cmd.irr));}
function doneChipsHTML(){
  const out=[];
  const su=!!A.locked;
  out.push('<span class="dchip'+(su?' ok':'')+'">'+(su?'✓ ':'')+'Size-up</span>');
  const rp=reportSent()||!!A.stepDone.report;
  out.push('<span class="dchip'+(rp?' ok':'')+'">'+(rp?'✓ ':'')+'Report</span>');
  const S=A.S;
  if(S)for(const t of S.taskLog||[]){
    if(t.gpm!=null)out.push('<span class="dchip">Line '+t.id+' → '+esc(String(t.label||'').replace(/ via .*$/,''))+'</span>');
    else if(t.label)out.push('<span class="dchip">'+esc(t.label)+'</span>');
  }
  return out.join('');
}

/* Nudges: only the plan's events. They say what changed, never what to do, and never touch the clock. */
const NUDGE={q:[],cur:null,seen:new Set(),evN:0,scn:null,fuWas:false,bcWas:false};
const COND_KINDS=new Set(['spread','fail','flashover','collapse','change','vent','wind','inject','water','crew','control-lost']);
function nudgeReset(){NUDGE.q=[];NUDGE.cur=null;NUDGE.seen=new Set();NUDGE.evN=A.S?A.S.events.length:0;NUDGE.scn=A.scn;NUDGE.fuWas=false;NUDGE.bcWas=false;}
function nudgePush(n){
  if(NUDGE.seen.has(n.key))return;NUDGE.seen.add(n.key);
  if(n.kind==='cond'){
    // only the latest condition update is kept
    if(NUDGE.cur&&NUDGE.cur.kind==='cond')NUDGE.cur=n;
    else{NUDGE.q=NUDGE.q.filter(x=>x.kind!=='cond');NUDGE.q.push(n);}
    return;
  }
  NUDGE.q.push(n);
}
function nudgeCheck(){
  const S=A.S;const el=$('#nudge');if(!el)return;
  if(!S||A.screen!==4){el.hidden=true;return;}
  if(NUDGE.scn!==A.scn)nudgeReset();
  if(NUDGE.evN>S.events.length)NUDGE.evN=0;
  const fresh=S.events.slice(NUDGE.evN);NUDGE.evN=S.events.length;
  if(A.step==='reassess')for(const e of fresh)if(COND_KINDS.has(e.kind))nudgePush({key:'ev'+e.t+'|'+e.msg,kind:'cond',text:e.msg});
  const fuReady=!!(S.flags&&S.flags.lap360!=null&&S.flags.lap360<=S.t&&!(S.followups&&S.followups.length));
  if(fuReady&&!NUDGE.fuWas)nudgePush({key:'fu',kind:'fu',text:'Follow-up report ready.'});
  NUDGE.fuWas=fuReady;
  const C=S.cmd;
  const bcReady=!!(C&&cmdOn()&&C.sub&&C.sub.xfer&&C.xfer.avail!=null&&C.xfer.avail<=S.t&&!C.xfer.done);
  if(bcReady&&!NUDGE.bcWas){const bc=S.cos.find(c=>c.id===C.bc);nudgePush({key:'bc',kind:'bc',text:(bc?bc.name:'Chief')+' on scene.'});}
  NUDGE.bcWas=bcReady;
  const gone=n=>(n.kind==='fu'&&!fuReady)||(n.kind==='bc'&&!bcReady);
  if(NUDGE.cur&&gone(NUDGE.cur))NUDGE.cur=null;
  NUDGE.q=NUDGE.q.filter(n=>!gone(n));
  // follow-up and chief nudges go ahead of condition updates and keep their own order
  const next=NUDGE.q.findIndex(n=>n.kind!=='cond');
  if(next>=0&&NUDGE.cur&&NUDGE.cur.kind==='cond'){NUDGE.q.push(NUDGE.cur);NUDGE.cur=null;}
  if(!NUDGE.cur&&NUDGE.q.length)NUDGE.cur=NUDGE.q.splice(next>=0?next:0,1)[0];
  const show=!!NUDGE.cur&&A.step==='reassess'&&A.pane==='sizeup';
  el.hidden=!show;
  if(show&&$('#nudgeText').textContent!==NUDGE.cur.text)$('#nudgeText').textContent=NUDGE.cur.text;
}
function nudgeNext(){NUDGE.cur=null;nudgeCheck();}
$('#nudgeOpen').onclick=()=>{const n=NUDGE.cur;if(!n)return;nudgeNext();
  if(n.kind==='cond')openSheet('updates');else if(n.kind==='fu')openSheet('fu');else openSheet('reportcmd');};
$('#nudgeX').onclick=()=>nudgeNext();

function reassessSync(){
  if(A.screen!==4){const el=$('#nudge');if(el)el.hidden=true;return;}
  const on=A.step==='reassess'&&A.pane==='sizeup';
  const dc=$('#doneChips');if(dc){dc.hidden=!on;if(on){const h=doneChipsHTML();if(dc._h!==h){dc.innerHTML=h;dc._h=h;}}}
  const rr=$('#reassessRows');if(rr)rr.hidden=!on;
  const se=$('#stepEnd2');if(se)se.hidden=!on;
  const sa=$('#stepActs');if(sa)sa.classList.toggle('two',on);
  const vi=$('#vIrr');if(vi){const t=reportSent()?'Transmitted':'Not sent';if(vi.textContent!==t)vi.textContent=t;}
  nudgeCheck();
}
$('#rcRow').onclick=()=>openSheet('reportcmd');
$('#ckRow').onclick=()=>openSheet('checklist');
$('#stepEnd2').onclick=()=>openEndSheet();
$('#irrRow').onclick=()=>{closeSheet();goStep('report');};

{
  const _fs=flowSync;
  flowSync=function(){_fs();reassessSync();};
  const _show=show;
  show=function(n){const prev=A.screen;_show(n);if(n===4&&prev!==4)nudgeReset();reassessSync();};
  const _clear=clearRun;
  clearRun=function(){_clear();nudgeReset();reassessSync();};
  const _load=loadScenario;
  loadScenario=async function(o){
    const r=await _load(o);
    nudgeReset();
    if((A.scn.actions&&A.scn.actions.length)||(A.scn.tNow&&A.scn.tNow>0)){
      A.stepDone={arrive:true,sizeup:true,report:true,assign:true};
      A.step='reassess';pane('sizeup');
    }
    flowSync();
    return r;
  };
}
window.__sizeup.nudgeState=()=>({cur:NUDGE.cur?{...NUDGE.cur}:null,q:NUDGE.q.map(n=>({...n}))});
window.__sizeup.openEndSheet=openEndSheet;window.__sizeup.loadScenario=loadScenario;window.__sizeup.show=show;

/* ---- Phase 5 (2027.01.05): Instructor crew drill in the guided path ---- */
/* The instructor controls (#ibar) sit under the clock, so they show on every step and on every screen size. */
{
  const _fs=flowSync;
  flowSync=function(){
    _fs();
    if(A.mode==='crew'&&A.screen===4&&(A.step==='arrive'||A.step==='sizeup')&&A.S&&now()===0){
      const ph=$('#pH'),pp=$('#pP');
      if(ph&&ph.textContent!=='Crew: call out the size-up.')ph.textContent='Crew: call out the size-up.';
      if(pp&&pp.textContent!=='Instructor runs the clock.')pp.textContent='Instructor runs the clock.';
    }
    if(A.mode==='crew'&&A.screen===4&&A.step==='reassess'&&A.S){
      let h='Reassess.',t='No major change. Does your plan still fit?';
      if(now()!==0&&underControl()){h='Fire under control.';t='Nothing is still burning. Open the debrief, or keep going: a room with no line nearby can rekindle.';}
      else if(now()!==0&&A.latest.length){h='Conditions changing.';t=A.latest.slice(-3).join(' ');}
      const ph=$('#pH'),pp=$('#pP');
      if(ph&&ph.textContent!==h)ph.textContent=h;
      if(pp&&pp.textContent!==t)pp.textContent=t;
    }
  };
}
