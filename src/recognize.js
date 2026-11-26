/* Window/door recognition (Nov 26): on-device ArchiVision YOLO via ONNX Runtime Web,
   with a classical-vision fallback. Photos never leave the device. */
const REC={CONF:0.35,mode:null,ops:[],sel:-1,eave:0,grade:0,undo:[],timing:null,session:null,status:'idle',ready:null,forceClassical:false};
const REC_NAMES={0:'window',1:'door',2:'column',3:'wall',4:'beam'};

function recBase(){try{const u=new URL('.',location.href);let s=u.href;if(!s.endsWith('/'))s+='/';return s;}catch(e){return './';}}
function recLoadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=()=>res();s.onerror=()=>rej(new Error('Could not load '+src));document.head.appendChild(s);});}

async function recLoadModel(){
  if(REC.session)return REC.session;
  if(REC.ready)return REC.ready;
  REC.status='loading';
  REC.ready=(async()=>{
    const base=recBase();
    const t0=performance.now();
    await recLoadScript(base+'models/ort/ort.wasm.min.js');
    if(typeof ort==='undefined')throw new Error('ONNX Runtime did not load');
    ort.env.wasm.numThreads=1;
    ort.env.wasm.simd=true;
    ort.env.wasm.wasmPaths=base+'models/ort/';
    const sess=await ort.InferenceSession.create(base+'models/archivision-yolov8n-seg.onnx',{executionProviders:['wasm']});
    REC.session=sess;REC.status='ready';REC.loadMs=performance.now()-t0;
    return sess;
  })();
  try{return await REC.ready;}catch(e){REC.status='failed';REC.ready=null;REC.err=String(e&&e.message||e);console.warn('Recognize: model unavailable, using fallback.',e);throw e;}
}

function recPhotoCanvas(){const im=A.img;if(!im)return null;const c=document.createElement('canvas');c.width=im.naturalWidth||im.width;c.height=im.naturalHeight||im.height;c.getContext('2d').drawImage(im,0,0);return c;}

function recLetterbox(canvas){
  const W=640,w=canvas.width,h=canvas.height,r=Math.min(W/w,W/h);
  const nw=Math.round(w*r),nh=Math.round(h*r),dx=Math.floor((W-nw)/2),dy=Math.floor((W-nh)/2);
  const c=document.createElement('canvas');c.width=W;c.height=W;
  const ctx=c.getContext('2d');ctx.fillStyle='rgb(114,114,114)';ctx.fillRect(0,0,W,W);
  ctx.drawImage(canvas,0,0,w,h,dx,dy,nw,nh);
  const img=ctx.getImageData(0,0,W,W).data;
  const t=new Float32Array(3*W*W),n=W*W;
  for(let i=0;i<n;i++){t[i]=img[i*4]/255;t[n+i]=img[i*4+1]/255;t[2*n+i]=img[i*4+2]/255;}
  return {t,r,dx,dy,W};
}

function recIou(a,b){const ax0=a.x-a.w/2,ay0=a.y-a.h/2,ax1=a.x+a.w/2,ay1=a.y+a.h/2;
  const bx0=b.x-b.w/2,by0=b.y-b.h/2,bx1=b.x+b.w/2,by1=b.y+b.h/2;
  const ix0=Math.max(ax0,bx0),iy0=Math.max(ay0,by0),ix1=Math.min(ax1,bx1),iy1=Math.min(ay1,by1);
  const iw=Math.max(0,ix1-ix0),ih=Math.max(0,iy1-iy0),inter=iw*ih;
  const area=Math.max(0,ax1-ax0)*Math.max(0,ay1-ay0)+Math.max(0,bx1-bx0)*Math.max(0,by1-by0)-inter;
  return area?inter/area:0;}

function recNms(ops,iou){
  const a=ops.slice().sort((p,q)=>q.conf-p.conf),keep=[];
  for(const o of a){if(keep.some(k=>recIou(o,k)>(iou||.5)&&(o.type===k.type||k.type==='door'||k.type==='garage'||o.type==='door'||o.type==='garage')))continue;keep.push(o);}
  // prefer door/garage over an overlapping window
  return keep.filter(o=>{if(o.type!=='window')return true;return !keep.some(k=>(k.type==='door'||k.type==='garage')&&recIou(o,k)>.45);});}

function recDecode(pred,meta,W,H){
  // pred: Float32Array or nested [41][8400]
  const C=41,N=8400;let at=(c,i)=>pred[c*N+i];
  if(pred.length!==C*N&&pred[0]&&pred[0].length===N)at=(c,i)=>pred[c][i];
  const raw=[];
  for(let i=0;i<N;i++){
    let best=0,cls=0;for(let c=0;c<5;c++){const s=at(4+c,i);if(s>best){best=s;cls=c;}}
    if(best<REC.CONF)continue;if(cls>1)continue;
    const cx=at(0,i),cy=at(1,i),bw=at(2,i),bh=at(3,i);
    const x0=(cx-bw/2-meta.dx)/meta.r,y0=(cy-bh/2-meta.dy)/meta.r,x1=(cx+bw/2-meta.dx)/meta.r,y1=(cy+bh/2-meta.dy)/meta.r;
    const x=(x0+x1)/2,y=(y0+y1)/2,w=x1-x0,h=y1-y0;
    if(w<8||h<8)continue;
    if(((x-w/2<8||x+w/2>W-8)&&w<W*.08)||((y-h/2<8||y+h/2>H-8)&&h<H*.08))continue;
    raw.push({type:REC_NAMES[cls]||'window',conf:best,x,y,w,h});
  }
  return recNms(raw,.5);
}

function recMaybeGarage(o,eave,grade){
  if(o.type!=='door')return o;
  const wall=Math.max(40,grade-eave);
  if(o.w/Math.max(1,o.h)>=1.35&&(o.y+o.h/2)>grade-wall*.28)o.type='garage';
  return o;}

function recClassicalLines(canvas){
  const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d'),d=ctx.getImageData(0,0,w,h).data;
  const g=new Float32Array(w*h);for(let i=0;i<w*h;i++)g[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;
  const row=new Float32Array(h);
  for(let y=1;y<h-1;y++){let s=0;for(let x=1;x<w-1;x++)s+=Math.abs(g[(y+1)*w+x]-g[(y-1)*w+x]);row[y]=s;}
  const sm=new Float32Array(h);
  for(let y=2;y<h-2;y++)sm[y]=(row[y-2]+row[y-1]*2+row[y]*3+row[y+1]*2+row[y+2])/9;
  let eave=Math.round(h*.25),best=-1;
  for(let y=Math.round(h*.08);y<Math.round(h*.48);y++)if(sm[y]>best){best=sm[y];eave=y;}
  let grade=Math.round(h*.86),bestG=-1;
  for(let y=Math.round(h*.55);y<Math.round(h*.96);y++){
    let green=0,n=0;for(let x=0;x<w;x+=4){const i=(y*w+x)*4,r=d[i],gg=d[i+1],b=d[i+2];if(gg>r*1.05&&gg>b*.9)green++;n++;}
    const score=sm[y]*(1+green/Math.max(1,n));if(score>bestG){bestG=score;grade=y;}
  }
  if(grade<eave+40)grade=Math.min(h-4,eave+Math.round(h*.4));
  return {eave,grade,source:'classical'};
}

function recRefineGrade(eave,grade,ops,H){
  if(!ops||!ops.length)return grade;
  let lo=-Infinity;for(const o of ops)lo=Math.max(lo,o.y+o.h/2);
  if(!isFinite(lo))return grade;
  const g=Math.round(Math.min(H-4,Math.max(eave+40,lo+Math.max(8,H*.02))));
  return g;
}

function recSnap(canvas,x,y,eave,grade,stories){
  const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d'),img=ctx.getImageData(0,0,w,h);
  const lum=(ix,iy)=>{iy=Math.max(0,Math.min(h-1,iy|0));ix=Math.max(0,Math.min(w-1,ix|0));const i=(iy*w+ix)*4;return img.data[i]*.299+img.data[i+1]*.587+img.data[i+2]*.114;};
  const edgeAt=(ix,iy)=>Math.abs(lum(ix+1,iy)-lum(ix-1,iy))+Math.abs(lum(ix,iy+1)-lum(ix,iy-1));
  const bh=Math.max(20,(grade-eave)/Math.max(1,stories||2));
  const maxW=Math.round(bh*.9),maxH=Math.round(bh*.7),thresh=18;
  const walk=(dx,dy,max)=>{let i=1;for(;i<max;i++){if(edgeAt(x+dx*i,y+dy*i)>thresh)break;}return i;};
  const L=walk(-1,0,maxW),R=walk(1,0,maxW),U=walk(0,-1,maxH),D=walk(0,1,maxH);
  let ww=L+R,hh=U+D;
  if(ww<10||hh<10){ww=Math.round(bh*.7);hh=Math.round(bh*.5);return {type:'window',x:Math.round(x),y:Math.round(y),w:ww,h:hh,conf:0,snapped:false};}
  return {type:'window',x:Math.round(x-L+ww/2),y:Math.round(y-U+hh/2),w:ww,h:hh,conf:0,snapped:true};
}

async function recRun(){
  const canvas=recPhotoCanvas();if(!canvas)throw new Error('No photo');
  const W=canvas.width,H=canvas.height;
  const lines=recClassicalLines(canvas);
  let eave=lines.eave,grade=lines.grade,ops=[],source='classical',inferMs=0,loadMs=REC.loadMs||0,err=null;
  const tAll=performance.now();
  if(!REC.forceClassical){
    try{
      const tLoad=performance.now();
      const sess=await recLoadModel();
      loadMs=REC.loadMs||(performance.now()-tLoad);
      const meta=recLetterbox(canvas);
      const tInf=performance.now();
      const out=await sess.run({images:new ort.Tensor('float32',meta.t,[1,3,640,640])});
      inferMs=performance.now()-tInf;
      const pred=out.output0.data||out.output0;
      ops=recDecode(pred,meta,W,H);
      source='onnx';
    }catch(e){err=String(e&&e.message||e);source='classical';ops=[];}
  }
  if(ops.length){
    const top=Math.min(...ops.map(o=>o.y-o.h/2));
    if(eave>top-2)eave=Math.max(4,Math.round(top-Math.max(8,H*.03)));
  }
  grade=recRefineGrade(eave,grade,ops,H);
  ops=ops.map(o=>recMaybeGarage({...o,x:Math.round(o.x),y:Math.round(o.y),w:Math.round(o.w),h:Math.round(o.h)},eave,grade));
  const timing={ok:source==='onnx',source,loadMs:Math.round(loadMs),inferMs:Math.round(inferMs),totalMs:Math.round(performance.now()-tAll),n:ops.length,err,eave,grade};
  console.log('Recognize',timing);
  return {eave,grade,ops,timing};
}

/* ---------- UI (matches the Nov 14 approved mockup) ---------- */
function recEnsureUI(){
  if(REC.ui)return REC.ui;
  if(!document.getElementById('recCss')){
    const st=document.createElement('style');st.id='recCss';st.textContent=`
#ov.rechide{opacity:0!important}
.recfind{position:absolute;left:12px;right:12px;bottom:12px;z-index:8;display:none;align-items:center;gap:10px;
  background:rgba(0,0,0,.72);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);
  color:#fff;border-radius:14px;padding:10px 14px;font-size:15px;font-weight:600}
body.szrec-find .recfind{display:flex}
.recspin{width:22px;height:22px;border:2.5px solid rgba(255,255,255,.25);border-top-color:#64d2ff;border-radius:50%;animation:recsp .8s linear infinite;flex:none}
@keyframes recsp{to{transform:rotate(360deg)}}
.recbar{display:none;padding:10px 16px 16px;gap:8px;flex-direction:column}
body.szrec-sug .recbar,body.szrec-fire .recbar{display:flex}
body.szrec-sug #markCtl,body.szrec-sug #storiesCtl,body.szrec-sug #markRow,
body.szrec-find #markCtl,body.szrec-find #storiesCtl,body.szrec-find #markRow,
body.szrec-sug #taphint,body.szrec-find #taphint,body.szrec-fire #storiesCtl,body.szrec-fire #markRow,
body.szrec-fire #markCtl .feats{display:none!important}
body.szrec-sug #s2 .selrow,body.szrec-find #s2 .selrow{display:none!important}
body.szrec-sug .ventfab,body.szrec-find .ventfab,body.szrec-fire .ventfab,
body.szrec-sug #s2 > .note,body.szrec-find #s2 > .note,body.szrec-fire #s2 > .note{display:none!important}
body.szrec-sug #ventFab,body.szrec-find #ventFab,body.szrec-fire #ventFab,
body.szrec-sug .sinfo,body.szrec-find .sinfo,body.szrec-fire .sinfo{display:none!important}
body.szrec-sug #toDial,body.szrec-find #toDial{visibility:hidden;position:absolute}
body.szrec-fire #toDial{visibility:hidden}
.recmsg{font-size:14px;color:var(--sec);font-weight:400;text-align:center;line-height:1.35}
.recmsg b{color:#fff;font-weight:600}
.recrow{display:flex;align-items:center;gap:10px}
.recrow .cta{flex:1}
.recundo{background:none;border:0;color:var(--sec);font:inherit;font-size:15px;font-weight:600;padding:8px 6px;min-width:52px}
.rectime{font-size:11px;color:var(--ter);text-align:center}
.recnote{font-size:11px;color:var(--ter);text-align:center;padding-top:2px;background:none;border:0;width:100%}
.reclines{position:absolute;inset:0;z-index:6;pointer-events:none}
.recline{position:absolute;left:0;right:0;height:22px;margin-top:-11px;cursor:ns-resize;pointer-events:auto}
.recline i{position:absolute;left:0;right:0;top:10px;height:0;border-top:2px dashed #ffb300;box-shadow:0 0 0 .5px rgba(0,0,0,.4)}
.recline.grade i{border-top-color:#90caf9}
.recline span{position:absolute;left:8px;top:-2px;font-size:11px;font-weight:700;color:#ffb300;text-shadow:0 1px 2px #000}
.recline.grade span{color:#90caf9}
#recLayer{position:absolute;inset:0;z-index:7}
.reco{position:absolute;border:1.6px solid rgba(255,204,0,.9);border-radius:3px;background:rgba(255,204,0,.10);
  box-shadow:0 0 0 1px rgba(0,0,0,.35);pointer-events:auto}
.reco.door{border-color:rgba(100,210,255,.9);background:rgba(100,210,255,.10)}
.reco.garage{border-color:rgba(191,90,242,.9);background:rgba(191,90,242,.10)}
.reco .tg{position:absolute;left:50%;top:-16px;transform:translateX(-50%);font-size:10px;font-weight:700;
  background:#ffcc00;color:#000;border-radius:5px;padding:0 5px;line-height:15px;white-space:nowrap;pointer-events:auto;cursor:pointer}
.reco.door .tg{background:#64d2ff}
.reco.garage .tg{background:#bf5af2;color:#fff}
.reco.sel{border-width:2.5px;box-shadow:0 0 0 3px rgba(255,159,10,.85),0 0 12px rgba(255,159,10,.55);background:rgba(255,159,10,.16);z-index:2}
.reco .h{position:absolute;width:14px;height:14px;border-radius:3px;background:#fff;border:1.5px solid #ff9f0a;
  box-shadow:0 0 0 1px rgba(0,0,0,.35);display:none;pointer-events:auto;touch-action:none}
.reco.sel .h{display:block}
.reco .h.tl{left:-7px;top:-7px;cursor:nwse-resize}.reco .h.tr{right:-7px;top:-7px;cursor:nesw-resize}
.reco .h.bl{left:-7px;bottom:-7px;cursor:nesw-resize}.reco .h.br{right:-7px;bottom:-7px;cursor:nwse-resize}
`;document.head.appendChild(st);}
  const stage=$('#stage');
  const find=document.createElement('div');find.className='recfind';find.innerHTML='<div class="recspin" aria-hidden="true"></div><span>Finding windows…</span>';
  if(stage)stage.appendChild(find);
  const bar=document.createElement('div');bar.className='recbar';bar.innerHTML=`
    <div class="recmsg" id="recMsg"></div>
    <div class="recrow"><button type="button" class="recundo" id="recUndo">Undo</button><button type="button" class="cta" id="recGo">Looks right</button></div>
    <div class="rectime" id="recTime"></div>
    <button type="button" class="recnote" id="recNote" data-info="openings">Training prototype · not for operational use</button>`;
  const pane=$('#s2 .pane2')||$('#s2');
  if(pane&&$('#toDial')&&$('#toDial').parentNode===pane)pane.insertBefore(bar,$('#toDial'));else pane.appendChild(bar);
  const lines=document.createElement('div');lines.className='reclines';lines.id='recLines';
  const layer=document.createElement('div');layer.id='recLayer';
  if(stage){stage.appendChild(lines);stage.appendChild(layer);}
  $('#recGo').onclick=()=>recPrimary();
  $('#recUndo').onclick=()=>recUndo();
  layer.addEventListener('pointerdown',recPointerDown);
  lines.addEventListener('pointerdown',recLineDown);
  REC.ui={find,bar,lines,layer};
  return REC.ui;
}

function recBoxOf(o){const s=$('#stage').getBoundingClientRect();const a=window.__sizeup.sceneToClient(o.x-o.w/2,o.y-o.h/2),b=window.__sizeup.sceneToClient(o.x+o.w/2,o.y+o.h/2);
  return {l:a.x-s.left,t:a.y-s.top,w:b.x-a.x,h:b.y-a.y};}
function recLineY(y){const s=$('#stage').getBoundingClientRect();return window.__sizeup.sceneToClient(0,y).y-s.top;}

function recDraw(){
  const ui=recEnsureUI();
  const ov=$('#ov');if(ov)ov.classList.toggle('rechide',REC.mode==='sug'||REC.mode==='find');
  if(REC.mode==='sug'||REC.mode==='fire'){
    const ey=recLineY(REC.eave),gy=recLineY(REC.grade);
    ui.lines.innerHTML=`<div class="recline" data-line="eave" style="top:${ey}px"><i></i><span>EAVE</span></div>
                        <div class="recline grade" data-line="grade" style="top:${gy}px"><i></i><span>GRADE</span></div>`;
  }else ui.lines.innerHTML='';
  if(REC.mode!=='sug'&&REC.mode!=='fire'){ui.layer.innerHTML='';return;}
  let h='';
  REC.ops.forEach((o,i)=>{
    const b=recBoxOf(o);
    const lab=o.type==='garage'?'Garage':o.type==='door'?'Door':'Window';
    const tag=(REC.mode==='sug'&&REC.sel===i)?`<span class="tg" data-act="type">${lab}</span>`:'';
    const handles=REC.mode==='sug'?`<i class="h tl" data-h="tl"></i><i class="h tr" data-h="tr"></i><i class="h bl" data-h="bl"></i><i class="h br" data-h="br"></i>`:'';
    h+=`<div class="reco ${o.type}${REC.sel===i&&REC.mode==='sug'?' sel':''}" data-i="${i}" style="left:${b.l}px;top:${b.t}px;width:${Math.max(4,b.w)}px;height:${Math.max(4,b.h)}px">${tag}${handles}</div>`;
  });
  ui.layer.innerHTML=h;
  ui.layer.style.pointerEvents=REC.mode==='sug'?'auto':'none';
}

function recPushUndo(){REC.undo.push({ops:REC.ops.map(o=>({...o})),eave:REC.eave,grade:REC.grade,sel:REC.sel});if(REC.undo.length>40)REC.undo.shift();}
function recUndo(){const s=REC.undo.pop();if(!s)return;REC.ops=s.ops;REC.eave=s.eave;REC.grade=s.grade;REC.sel=s.sel;recDraw();recFillMsg();}
function recCountParts(){const nW=REC.ops.filter(o=>o.type==='window').length,nD=REC.ops.filter(o=>o.type==='door').length,nG=REC.ops.filter(o=>o.type==='garage').length;
  const p=[];if(nW)p.push(nW+' window'+(nW===1?'':'s'));if(nD)p.push(nD+' door'+(nD===1?'':'s'));if(nG)p.push(nG+' garage door'+(nG===1?'':'s'));return p;}
function recTimeText(){const t=REC.timing;if(!t)return'';
  if(t.source==='onnx'){const s=(t.inferMs/1000).toFixed(t.inferMs>=1000?1:2);return `Found in ${s} s on this device`;}
  return t.err?'Finder unavailable — eave and grade suggested. Mark openings by hand.':'Suggested eave and grade. Mark openings by hand.';}

function recFillMsg(){
  const recGo=$('#recGo'),recMsg=$('#recMsg'),recNote=$('#recNote'),recTime=$('#recTime'),recUndoBtn=$('#recUndo');
  const h1=$('#s2 h1.large');
  if(REC.mode==='find'){if(h1)h1.textContent='Your photo';if(recTime)recTime.textContent='';return;}
  if(REC.mode==='sug'){
    if(h1)h1.textContent='Check openings';
    {const parts=recCountParts();recMsg.innerHTML=parts.length?`<b>${parts.join(', ')} found.</b> Tap a box to remove it. Tap empty glass to add one. Drag a corner to adjust.`:`<b>No openings found.</b> Tap glass to add one. Drag the eave and grade if you need to.`;}
    recGo.textContent='Looks right';recGo.hidden=false;if(recUndoBtn)recUndoBtn.hidden=false;
    recNote.textContent='Training prototype · not for operational use';
    if(recTime)recTime.textContent=recTimeText();
  }else if(REC.mode==='fire'){
    if(h1)h1.textContent='Fire origin';
    recMsg.innerHTML='<b>Tap the fire room</b> on the photo, then continue.';
    recGo.textContent='Continue';recGo.hidden=false;if(recUndoBtn)recUndoBtn.hidden=true;
    recNote.textContent='Training prototype · not for operational use';
    if(recTime)recTime.textContent='';
  }
}

function recSetMode(m){
  REC.mode=m;
  recEnsureUI();
  document.body.classList.toggle('szrec-find',m==='find');
  document.body.classList.toggle('szrec-sug',m==='sug');
  document.body.classList.toggle('szrec-fire',m==='fire');
  recFillMsg();recDraw();
}

function recClear(){
  REC.mode=null;REC.sel=-1;
  document.body.classList.remove('szrec-find','szrec-sug','szrec-fire');
  const ov=$('#ov');if(ov)ov.classList.remove('rechide');
  if(REC.ui){REC.ui.lines.innerHTML='';REC.ui.layer.innerHTML='';}
  const h1=$('#s2 h1.large');if(h1&&A.screen===2)h1.textContent='Fire Origin';
}

function recApplyMarks(){
  const mk=A.photoMarks;if(!mk)return;
  mk.eave=REC.eave;mk.grade=REC.grade;
  mk.openings=REC.ops.map(o=>({type:o.type,x:o.x,y:o.y,w:o.w,h:o.h}));
  const keep=A.scn&&A.scn.origin;
  A.B=photoBuilding(A.B.W,A.B.H,mk);
  buildRoomSel();
  if(keep&&A.B.zones.some(z=>z.id===keep))A.scn.origin=keep;
  A.S=null;setTexture();
}

function recLooksRight(){
  recApplyMarks();
  A.markMode='origin';A.originSet=false;A.originPt=null;
  recSetMode('fire');syncUI();
}

function recPrimary(){if(REC.mode==='sug')recLooksRight();else if(REC.mode==='fire'){if(!A.originSet){toast('Tap the fire room on the photo, then continue.');return;}$('#toDial').click();}}

function recClientToScene(cx,cy){return window.__sizeup.clientToScene(cx,cy);}

function recPointerDown(e){
  if(REC.mode!=='sug')return;
  const t=e.target;
  if(t.dataset&&t.dataset.act==='type'){e.preventDefault();e.stopPropagation();recPushUndo();const o=REC.ops[REC.sel];if(o){o.type=o.type==='window'?'door':o.type==='door'?'garage':'window';recDraw();recFillMsg();}return;}
  if(t.dataset&&t.dataset.h){e.preventDefault();e.stopPropagation();recStartResize(e,t.dataset.h);return;}
  const box=t.closest&&t.closest('.reco');
  const p=recClientToScene(e.clientX,e.clientY);
  if(box){e.preventDefault();e.stopPropagation();const i=+box.dataset.i;if(REC.sel===i){recPushUndo();REC.ops.splice(i,1);REC.sel=-1;recDraw();recFillMsg();}else{REC.sel=i;recDraw();}return;}
  // tap empty: add, snapped to glass
  e.preventDefault();e.stopPropagation();
  recPushUndo();
  const canvas=recPhotoCanvas();
  const o=canvas?recSnap(canvas,p.x,p.y,REC.eave,REC.grade,A.photoMarks&&A.photoMarks.stories):{type:'window',x:p.x,y:p.y,w:40,h:30,conf:0};
  REC.ops.push(o);REC.sel=REC.ops.length-1;recDraw();recFillMsg();
}

function recStartResize(e,corner){
  const i=REC.sel;if(i<0)return;recPushUndo();
  const o=REC.ops[i];
  const start=recClientToScene(e.clientX,e.clientY);
  const orig={...o};
  const move=ev=>{
    const p=recClientToScene(ev.clientX,ev.clientY);
    const dx=p.x-start.x,dy=p.y-start.y;
    let x0=orig.x-orig.w/2,y0=orig.y-orig.h/2,x1=orig.x+orig.w/2,y1=orig.y+orig.h/2;
    if(corner.includes('l'))x0=Math.min(x1-8,x0+dx);if(corner.includes('r'))x1=Math.max(x0+8,x1+dx);
    if(corner.includes('t'))y0=Math.min(y1-8,y0+dy);if(corner.includes('b'))y1=Math.max(y0+8,y1+dy);
    o.x=(x0+x1)/2;o.y=(y0+y1)/2;o.w=x1-x0;o.h=y1-y0;recDraw();
  };
  const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);recFillMsg();};
  addEventListener('pointermove',move);addEventListener('pointerup',up);
}

function recLineDown(e){
  if(REC.mode!=='sug'&&REC.mode!=='fire')return;
  const line=e.target.closest&&e.target.closest('[data-line]');if(!line)return;
  e.preventDefault();e.stopPropagation();recPushUndo();
  const key=line.dataset.line;
  const move=ev=>{const p=recClientToScene(ev.clientX,ev.clientY);if(key==='eave')REC.eave=Math.round(Math.min(p.y,REC.grade-40));else REC.grade=Math.round(Math.max(p.y,REC.eave+40));recDraw();};
  const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);};
  addEventListener('pointermove',move);addEventListener('pointerup',up);
}

function recSyncChrome(){
  if(!REC.mode||A.screen!==2)return;
  recFillMsg();
  const h1=$('#s2 h1.large');
  if(REC.mode==='find'&&h1)h1.textContent='Your photo';
  if(REC.mode==='sug'&&h1)h1.textContent='Check openings';
  if(REC.mode==='fire'&&h1)h1.textContent='Fire origin';
}

function recOnTap(p){
  if(!REC.mode||A.screen!==2)return false;
  if(REC.mode==='find')return true;
  if(REC.mode==='sug')return true; // layer handles it
  return false; // fire: let origin tap proceed
}

function recHideOverlay(){return REC.mode==='find'||REC.mode==='sug'||REC.mode==='fire';}

let recDone=null,recDoneResolve=null;
function recWaitDone(){return recDone||Promise.resolve(REC);}

async function recAfterUpload(){
  recEnsureUI();
  recDone=new Promise(r=>{recDoneResolve=r;});
  recSetMode('find');
  const minWait=new Promise(r=>setTimeout(r,500));
  let result;
  try{result=await recRun();}catch(e){const c=recPhotoCanvas();const L=c?recClassicalLines(c):{eave:A.photoMarks.eave,grade:A.photoMarks.grade};
    result={eave:L.eave,grade:L.grade,ops:[],timing:{ok:false,source:'classical',loadMs:0,inferMs:0,totalMs:0,n:0,err:String(e&&e.message||e)}};}
  await minWait;
  REC.eave=result.eave;REC.grade=result.grade;REC.ops=result.ops.slice();REC.sel=-1;REC.undo=[];REC.timing=result.timing;
  recApplyMarks(); // keep building in sync (openings confirmed only after Looks right — still apply so eave/grade exist)
  // Wait: applying openings before Looks right would confirm them early if the user hits Continue somehow.
  // We apply eave/grade/openings into photoMarks for preview geometry, but interiors are not painted until screen 3+.
  // Looks right is what leaves Check openings. If they never confirm, they shouldn't reach drill with unconfirmed marks...
  // Actually the approved flow requires Looks right before fire room. Do not leave openings in photoMarks until Looks right,
  // so a skipped confirm can't paint interiors. Keep eave/grade in marks for the building envelope.
  A.photoMarks.eave=REC.eave;A.photoMarks.grade=REC.grade;A.photoMarks.openings=[];
  A.B=photoBuilding(A.B.W,A.B.H,A.photoMarks);buildRoomSel();A.S=null;setTexture();
  recSetMode('sug');syncUI();
  if(recDoneResolve)recDoneResolve(REC);
}

// wrap existing helpers (same scope; inserted after shell.js)
{const _s=syncUI;syncUI=function(){_s();recSyncChrome();};window.__sizeup.syncUI=syncUI;
 const _w=show;show=function(n){if(n!==2&&REC.mode)recClear();_w(n);};window.__sizeup.show=show;}

window.__sizeup.Recognize={
  get mode(){return REC.mode;},get ops(){return REC.ops;},get timing(){return REC.timing;},get status(){return REC.status;},
  CONF:REC.CONF,REC,
  afterUpload:recAfterUpload,waitDone:recWaitDone,run:recRun,classical:recClassicalLines,snap:recSnap,
  looksRight:recLooksRight,setMode:recSetMode,undo:recUndo,clear:recClear,draw:recDraw,loadModel:recLoadModel,
  forceClassical(v){REC.forceClassical=!!v;}
};
