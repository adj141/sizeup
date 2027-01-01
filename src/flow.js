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
