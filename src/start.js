/* Guided path phase 1 (2027.01.01): start screen, Practicing as, What's New row, setup labels, Scene setup.
   It only moves and labels existing controls; settings, the model and saved drills are unchanged. */
const ROLE_KEY='sizeup-role';
A.role='officer';
try{if(localStorage.getItem(ROLE_KEY)==='instructor')A.role='instructor';}catch(e){}
function applyMode(mode){const b=document.querySelector('.modesw [data-mode="'+mode+'"]');if(b)b.click();}
function setRole(role,remember){if(role!=='officer'&&role!=='instructor')return;A.role=role;
  if(remember!==false){try{localStorage.setItem(ROLE_KEY,role);}catch(e){}}
  applyMode(role==='instructor'?'crew':'solo');roleSync();}
function roleSync(){const r=$('#roleVal');if(!r)return;
  r.textContent=A.role==='instructor'?'Instructor · crew drill, instructor runs the clock':'Officer · size-up, report, assignments';
  $$('#sh-role [data-role]').forEach(x=>{const on=x.dataset.role===A.role;x.classList.toggle('on',on);if(x.dataset.role!=='firefighter')x.setAttribute('aria-pressed',on);});}
$('#roleRow').onclick=()=>openSheet('role');
$$('#sh-role [data-role]').forEach(x=>x.onclick=()=>{if(x.getAttribute('aria-disabled')==='true')return;setRole(x.dataset.role);closeSheet();});
setRole(A.role,false);

/* ---- What's New: never opens by itself. Returning users see a row after an update. ---- */
function wnSeen(){try{localStorage.setItem(WN_KEY,VERSION);}catch(e){}checkWhatsNew();}
$('#wnRow').onclick=()=>{const seen0=(()=>{try{return localStorage.getItem(WN_KEY);}catch(e){return null;}})();const i0=CHANGELOG.findIndex(r=>r.v===seen0);const list=CHANGELOG.slice(0,i0>0?i0:1);$('#wnVer').textContent=VER_LABEL;$('#wnOnce').innerHTML=wnHTML(list.slice(0,3));openSheet('whatsnew');};
$('#wnRowX').onclick=()=>wnSeen();
$('#wnContinue').onclick=()=>{wnSeen();closeSheet();};

/* ---- setup labels: Building · Openings · Fire origin · Scene setup ---- */
function openingsShowing(){return A.screen===2&&document.body.classList.contains('szrec-sug');}
function setupLabel(){if(A.screen===1)return 'building';if(A.screen===2)return openingsShowing()?'openings':'origin';if(A.screen===3)return 'scene';return '';}
function stepsSync(){const cur=setupLabel();const order=['building','openings','origin','scene'];const ci=order.indexOf(cur);
  const photo=A.B&&A.B.id==='photo';
  $$('#steps button').forEach(x=>{const k=x.dataset.lab,i=order.indexOf(k);
    x.classList.toggle('on',k===cur);
    x.classList.toggle('done',ci>=0&&i<ci&&!(k==='openings'&&!photo));
    x.classList.toggle('skip',k==='openings'&&!photo&&ci>1);
    const n=+x.dataset.go;x.disabled=n>A.maxScreen||(ci>=0&&i>ci);});
  const names={building:'Building',openings:'Openings',origin:'Fire origin',scene:'Scene setup'};
  if(A.screen>=1&&A.screen<=3){const t=names[cur];if($('#sub').textContent!==t)$('#sub').textContent=t;}}

/* ---- Scene setup defaults card ---- */
function preburnTxt(sec){const b=document.querySelector('#tab-arr [data-key="preburn"] [data-v="'+sec+'"]');return b?b.textContent.trim():+(sec/60).toFixed(1)+' min';}
function defaultsSync(){if(!A.scn)return;const sc=A.scn;
  const fuel=sc.fuel==='legacy'?'Legacy':'Modern';
  const l1=fuel+' contents · '+preburnTxt(sc.preburn)+' after ignition';
  const open=$('#vOpen')?$('#vOpen').textContent:'';
  const l2=[open==='All closed'?'All doors and windows closed':'Openings: '+open.toLowerCase(),$('#vWx')?$('#vWx').textContent:'',$('#vDisp')?$('#vDisp').textContent:''].filter(Boolean).join(' · ');
  if($('#defLine1').textContent!==l1)$('#defLine1').textContent=l1;
  if($('#defLine2').textContent!==l2)$('#defLine2').textContent=l2;
  const f=[fuel,$('#vPre')?$('#vPre').textContent:''].filter(Boolean).join(' · ');if($('#vFire')&&$('#vFire').textContent!==f)$('#vFire').textContent=f;}

{const _c=checkWhatsNew;checkWhatsNew=function(){const row=$('#wnRowWrap');if(!row)return _c();
  let seen=null;try{seen=localStorage.getItem(WN_KEY);}catch(e){}
  // The row is not tied to the noautoplay/nowhatsnew flags (those only ever stopped the sheet opening by itself).
  const embedded=!!document.getElementById('sizeup-scenario');
  const show=!embedded&&seen!=null&&seen!==VERSION;row.hidden=!show;
  if(show){const t=$('#wnRowText');const txt='Updated to '+VERSION+' · See what’s new';if(t&&t.textContent!==txt)t.textContent=txt;
   const i=CHANGELOG.findIndex(r=>r.v===seen);$('#wnVer').textContent=VER_LABEL;$('#wnOnce').innerHTML=wnHTML(CHANGELOG.slice(0,i>0?i:1).slice(0,3));}};
 const _s=shellSync;shellSync=function(){_s();stepsSync();roleSync();
  const nm=$('#navMode');if(nm)nm.hidden=true;};
 const _u=renderSetup;renderSetup=function(){_u();defaultsSync();};
 const _h=shellSetup;shellSetup=function(){_h();defaultsSync();if($('#vDisp2')&&$('#vDisp'))$('#vDisp2').textContent=$('#vDisp').textContent;if($('#vWx2')&&$('#vWx'))$('#vWx2').textContent=$('#vWx').textContent;};
 const _l=loadScenario;loadScenario=async function(o){const r=await _l(o);A.role=A.mode==='crew'?'instructor':'officer';roleSync();return r;};
}
checkWhatsNew();syncUI();
