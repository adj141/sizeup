/* Window/door recognition (Nov 26): on-device ArchiVision YOLO via ONNX Runtime Web,
   with a classical-vision fallback. Photos never leave the device. */
const REC={CONF:0.35,mode:null,ops:[],sel:-1,eave:0,grade:0,undo:[],redo:[],add:false,zoom:1,cx:null,cy:null,timing:null,session:null,status:'idle',ready:null,forceClassical:false};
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
  const wall=Math.max(40,grade-eave);
  // Dec 24: a tall, narrow opening that reaches down to the ground is a door (the finder can report a front door as a window)
  if(o.type==='window'&&o.h/Math.max(1,o.w)>=2.1&&(o.y+o.h/2)>grade-wall*.2)o.type='door';
  if(o.type!=='door')return o;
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

/* ---------- UI (Nov 29 Check openings: Add, zoom, Delete, Undo/Redo) ---------- */
function recActive(){return A.screen===2&&(REC.mode==='sug'||REC.mode==='find'||REC.mode==='fire');}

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
.recbar{display:none;padding:8px max(16px,env(safe-area-inset-left,0px)) max(12px,env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-right,0px));gap:8px;flex-direction:column}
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
body.szrec-sug #recLayer,body.szrec-find #recLayer,body.szrec-fire #recLayer,
body.szrec-sug #recLines,body.szrec-find #recLines,body.szrec-fire #recLines{touch-action:none}
body.szrec-sug #sideTabs,body.szrec-find #sideTabs,body.szrec-fire #sideTabs{z-index:10;touch-action:manipulation}
body.szrec-sug #recZctl,body.szrec-find #recZctl,body.szrec-fire #recZctl,
#recZctl button{touch-action:manipulation;-webkit-user-select:none;user-select:none}
.recstat{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-height:18px}
.recstat b,#recMsg{font-size:15px;font-weight:600;color:#fff;text-align:left;line-height:1.3;flex:1}
.rectime,#recTime{font-size:12px;color:var(--sec);white-space:nowrap;text-align:right;flex:none}
.rectools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.recsel{flex:1;display:flex;flex-direction:column;gap:8px;min-width:0}.recsel .recseg{width:100%}.recsel .rectools{justify-content:flex-end}
.recbtn{min-height:44px;min-width:44px;border-radius:12px;padding:0 14px;font:inherit;font-weight:600;font-size:16px;
  display:inline-flex;align-items:center;justify-content:center;gap:6px;background:#2c2c2e;color:#fff;border:0}
.recbtn.recadd{background:#0062cc;color:#fff;flex:1}
.recbtn.recadd.on{background:#0050c7;box-shadow:inset 0 0 0 2px #7ab8ff}
.recbtn.recghost{background:transparent;color:#fff;padding:0;font-size:20px}
.recbtn.recghost[disabled]{opacity:.35}
.recbtn.recdel{background:#3a1a19;color:#ff7b73;padding:0 12px}
.recseg{display:flex;flex:1;background:#2c2c2e;border-radius:10px;padding:2px;min-height:44px}
.recseg button{flex:1;border:0;background:none;border-radius:8px;font:inherit;font-size:14px;font-weight:600;color:#ddd;min-height:44px;min-width:44px}
.recseg button.on{background:#ffcc00;color:#000}
.recseg.door button.on{background:#64d2ff}
.recseg.garage button.on{background:#bf5af2;color:#000}
.recrow .cta,#recGo{flex:none;width:100%;margin:0}
.recnote{font-size:11px;color:#8e8e93;text-align:center;padding:0;background:none;border:0;width:100%;min-height:44px}
.reclines{position:absolute;inset:0;z-index:6;pointer-events:none}
.recline{position:absolute;left:0;right:0;height:44px;margin-top:-22px;cursor:ns-resize;pointer-events:auto;touch-action:none}
.recline i{position:absolute;left:0;right:0;top:21px;height:0;border-top:2px dashed #ffb300;box-shadow:0 0 0 .5px rgba(0,0,0,.4)}
.recline.grade i{border-top-color:#90caf9}
.recline span{position:absolute;right:42px;left:auto;top:4px;font-size:11px;font-weight:700;color:#ffb300;text-shadow:0 1px 2px #000}
.recline.grade span{color:#90caf9}
#recLayer{position:absolute;inset:0;z-index:7;touch-action:none}
#recLines{z-index:8}
.recline{pointer-events:none}
.recline .recknob{position:absolute;right:6px;top:50%;width:32px;height:32px;margin-top:-16px;border-radius:16px;
  background:#ffb300;border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.45),0 1px 4px rgba(0,0,0,.4);
  pointer-events:auto;touch-action:none;z-index:12}
.recline .recknob::before{content:"";position:absolute;left:9px;right:9px;top:11px;height:2px;background:rgba(0,0,0,.4);border-radius:1px;
  box-shadow:0 5px 0 rgba(0,0,0,.4)}
.recline .recknob::after{content:"";position:absolute;inset:-10px}
.recline.grade .recknob{background:#90caf9}
.recline.lft .recknob{right:auto;left:6px}.recline.lft span{right:auto!important;left:42px!important}
.recsplit{position:absolute;top:0;bottom:0;width:0;pointer-events:none}
.recsplit i{position:absolute;top:0;bottom:0;left:-1px;border-left:2px dashed #fff;box-shadow:0 0 0 .5px rgba(0,0,0,.4)}
.recsplit .recknob{position:absolute;top:62px;left:-16px;width:32px;height:32px;border-radius:16px;background:#fff;border:2px solid #ffb300;box-shadow:0 0 0 1px rgba(0,0,0,.45),0 1px 4px rgba(0,0,0,.4);pointer-events:auto;touch-action:none;cursor:ew-resize;z-index:12}
.recsplit .recknob::before{content:"";position:absolute;top:8px;bottom:8px;left:11px;width:2px;background:rgba(0,0,0,.45);box-shadow:5px 0 0 rgba(0,0,0,.45)}
.recsplit .recknob::after{content:"";position:absolute;inset:-10px}
.recbtn.recsplitb{padding:0 12px;font-size:15px}.recbtn.recsplitb.on{background:#fff;color:#000}
.reclvrow{display:flex;align-items:center;gap:8px;width:100%;font-size:14px;color:#ddd;white-space:nowrap}.reclvrow .recseg button{min-width:0;padding:0}.recseg.reclv button.on{background:#ffb300}
.recline span{right:42px}
#recZctl{position:absolute;left:8px;bottom:8px;z-index:12;display:none;flex-direction:row;gap:6px}
body.szrec-sug #recZctl,body.szrec-fire #recZctl{display:flex}
body.szrec-add #recZctl{bottom:8px}
body.szrec-add .recaddhint{bottom:58px}
#recZctl button{width:44px;height:44px;min-width:44px;min-height:44px;border-radius:10px;border:0;
  background:rgba(0,0,0,.72);color:#fff;font:700 22px/1 -apple-system,system-ui,sans-serif;
  display:grid;place-items:center;padding:0;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
#recZctl #recZfit{font-size:12px;letter-spacing:.02em}
body.szrec-sug,body.szrec-fire,body.szrec-find{overscroll-behavior:none}
.reco{position:absolute;border:1.8px solid rgba(255,204,0,.92);border-radius:3px;background:rgba(255,204,0,.10);
  box-shadow:0 0 0 1px rgba(0,0,0,.35);pointer-events:auto}
.reco.door{border-color:rgba(100,210,255,.92);background:rgba(100,210,255,.10)}
.reco.garage{border-color:rgba(191,90,242,.92);background:rgba(191,90,242,.10)}
.reco.ingar{border-color:rgba(191,90,242,.92);border-style:dashed;background:rgba(191,90,242,.10)}
.recgar{display:flex;align-items:center;gap:10px;min-height:44px;padding:0 4px;font-size:15px;color:#eee}.recgar input{width:22px;height:22px;accent-color:#bf5af2}
.reco.draft{border:2px solid #fff;background:rgba(255,255,255,.08);box-shadow:0 0 0 1px rgba(255,69,58,.4);pointer-events:none}
.reco.sel{border-width:2.5px;border-color:#ff9f0a;background:rgba(255,159,10,.16);box-shadow:0 0 0 3px rgba(255,159,10,.8),0 0 14px rgba(255,159,10,.45);z-index:2}
/* Dec 20 (Aaron: "the squares are huge"): small corner dots that sit on the corner and leave the glass visible. The touch target is still
   44 px, from the invisible ::after ring around each dot. */
.reco .h{position:absolute;width:11px;height:11px;border-radius:50%;background:#fff;border:2px solid #ff9f0a;box-sizing:border-box;
  box-shadow:0 0 0 1px rgba(0,0,0,.4);display:none;pointer-events:auto;touch-action:none;z-index:8}
.reco.sel .h{display:block}
.reco .h::after{content:"";position:absolute;inset:-17px;border-radius:50%}
.reco .h.tl{left:-6px;top:-6px;cursor:nwse-resize}.reco .h.tr{right:-6px;top:-6px;cursor:nesw-resize}
.reco .h.bl{left:-6px;bottom:-6px;cursor:nesw-resize}.reco .h.br{right:-6px;bottom:-6px;cursor:nwse-resize}
.reczoom{position:absolute;left:8px;right:auto;bottom:58px;z-index:11;background:rgba(0,0,0,.62);color:#fff;font-size:12px;font-weight:600;padding:5px 9px;border-radius:12px;pointer-events:none;display:none}
.reczoom.on{display:block}
.recaddhint{position:absolute;left:10px;right:10px;bottom:58px;z-index:8;background:rgba(0,0,0,.72);color:#fff;font-size:14px;font-weight:600;padding:10px 12px;border-radius:12px;text-align:center;pointer-events:none;display:none}
body.szrec-add .recaddhint{display:block}
body.szrec-add .reczoom{bottom:114px}
.recloupe{position:absolute;width:128px;height:128px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.5),0 8px 20px rgba(0,0,0,.45);overflow:hidden;z-index:12;pointer-events:none;background:#111;display:none}
.recloupe.on{display:block}
.recloupe canvas{display:block;width:128px;height:128px}
.recloupe .cross{position:absolute;inset:0}
.recloupe .cross::before,.recloupe .cross::after{content:"";position:absolute;background:rgba(255,69,58,.9)}
.recloupe .cross::before{left:50%;top:18%;bottom:18%;width:1.5px;transform:translateX(-50%)}
.recloupe .cross::after{top:50%;left:18%;right:18%;height:1.5px;transform:translateY(-50%)}
`;document.head.appendChild(st);}
  const stageEl=$('#stage');
  const find=document.createElement('div');find.className='recfind';find.innerHTML='<div class="recspin" aria-hidden="true"></div><span>Finding windows…</span>';
  if(stageEl)stageEl.appendChild(find);
  const bar=document.createElement('div');bar.className='recbar';bar.innerHTML=`
    <div class="recstat"><b id="recMsg"></b><span class="rectime" id="recTime"></span></div>
    <div class="rectools" id="recTools"></div>
    <button type="button" class="cta" id="recGo">Looks right</button>
    <button type="button" class="recnote" id="recNote" data-info="openings">Training prototype · not for operational use</button>`;
  const pane=$('#s2 .pane2')||$('#s2');
  if(pane&&$('#toDial')&&$('#toDial').parentNode===pane)pane.insertBefore(bar,$('#toDial'));else pane.appendChild(bar);
  const lines=document.createElement('div');lines.className='reclines';lines.id='recLines';
  const layer=document.createElement('div');layer.id='recLayer';
  const zoom=document.createElement('div');zoom.className='reczoom';zoom.id='recZoom';
  const hint=document.createElement('div');hint.className='recaddhint';hint.id='recAddHint';hint.textContent='Draw a box, or tap the glass';
  const loupe=document.createElement('div');loupe.className='recloupe';loupe.id='recLoupe';loupe.innerHTML='<canvas width="128" height="128"></canvas><div class="cross"></div>';
  const zctl=document.createElement('div');zctl.id='recZctl';zctl.className='reczctl';
  zctl.innerHTML=`<button type="button" id="recZin" aria-label="Zoom in">+</button>
      <button type="button" id="recZout" aria-label="Zoom out">−</button>
      <button type="button" id="recZfit" aria-label="Fit photo in view">Fit</button>`;
  if(stageEl){stageEl.appendChild(lines);stageEl.appendChild(layer);stageEl.appendChild(zoom);stageEl.appendChild(hint);stageEl.appendChild(zctl);stageEl.appendChild(loupe);}
  $('#recGo').onclick=()=>recPrimary();
  const recZin=$('#recZin'),recZout=$('#recZout'),recZfit=$('#recZfit');
  if(recZin)recZin.onclick=e=>{e.preventDefault();e.stopPropagation();recZoomBy(1.25);};
  if(recZout)recZout.onclick=e=>{e.preventDefault();e.stopPropagation();recZoomBy(1/1.25);};
  if(recZfit)recZfit.onclick=e=>{e.preventDefault();e.stopPropagation();recFit();};
  function recStopBubble(e){e.stopPropagation();}
  zctl.addEventListener('pointerdown',recStopBubble);
  zctl.addEventListener('touchstart',recStopBubble,{passive:true});
  layer.addEventListener('pointerdown',recPointerDown);
  lines.addEventListener('pointerdown',recPointerDown);
  if(stageEl){
    stageEl.addEventListener('touchstart',recOnTouchStart,{passive:false});
    stageEl.addEventListener('touchmove',recOnTouchMove,{passive:false});
    stageEl.addEventListener('touchend',recOnTouchEnd,{passive:false});
    stageEl.addEventListener('touchcancel',recOnTouchCancel,{passive:false});
  }
  addEventListener('pointermove',recPointerMove,{passive:false});
  addEventListener('pointerup',recPointerUp);
  addEventListener('pointercancel',recPointerUp);
  addEventListener('gesturestart',recGuardGesture,{passive:false});
  addEventListener('gesturechange',recGuardGesture,{passive:false});
  addEventListener('gestureend',recGuardGesture,{passive:false});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)recResetInput();});
  REC.ui={find,bar,lines,layer,zoom,hint,loupe,zctl};
  recBindTools();
  return REC.ui;
}

function recBoxOf(o){const s=$('#stage').getBoundingClientRect();const a=window.__sizeup.sceneToClient(o.x-o.w/2,o.y-o.h/2),b=window.__sizeup.sceneToClient(o.x+o.w/2,o.y+o.h/2);
  return {l:a.x-s.left,t:a.y-s.top,w:b.x-a.x,h:b.y-a.y};}
function recLineY(y){const s=$('#stage').getBoundingClientRect();return window.__sizeup.sceneToClient(0,y).y-s.top;}

function recLineEl(key){
  const el=document.createElement('div');
  el.className='recline'+(key==='grade'?' grade':'');
  el.dataset.line=key;
  if(key==='split'){el.className='recsplit';el.innerHTML='<i></i><b class="recknob" data-line="split" role="slider" aria-label="Move the divider between the two sections"></b>';return el;}
  if(key==='eaveL')el.classList.add('lft');
  el.innerHTML=`<i></i><span>${key==='grade'?'GRADE':'EAVE'}</span><b class="recknob" data-line="${key}" role="slider" aria-label="Move ${key} line"></b>`;
  return el;
}
function recBoxEl(i){
  const el=document.createElement('div');
  el.className='reco';el.dataset.i=String(i);
  if(REC.mode==='sug')el.innerHTML='<i class="h tl" data-h="tl"></i><i class="h tr" data-h="tr"></i><i class="h bl" data-h="bl"></i><i class="h br" data-h="br"></i>';
  return el;
}
function recDraw(){
  const ui=recEnsureUI();
  const ov=$('#ov');if(ov)ov.classList.toggle('rechide',REC.mode==='sug'||REC.mode==='find');
  if(REC.mode==='sug'||REC.mode==='fire'){
    const sp=REC.split,keys=sp?['eaveL','eaveR','split','grade']:['eave','grade'];const sx=sp?recBoxOf({x:sp.x,y:0,w:0,h:0}).l:0;
    keys.forEach(key=>{
      let el=[...ui.lines.children].find(e=>e.dataset.line===key);
      if(!el){el=recLineEl(key);ui.lines.appendChild(el);}
      if(key==='split'){el.style.left=sx+'px';return;}
      const w=ui.lines.clientWidth;if(key==='eaveL')el.style.right=Math.max(0,w-sx)+'px';if(key==='eaveR')el.style.left=Math.max(0,sx)+'px';
      el.style.top=recLineY(key==='eave'?REC.eave:key==='eaveL'?sp.L.eave:key==='eaveR'?sp.R.eave:REC.grade)+'px';
    });
    [...ui.lines.children].forEach(el=>{if(!keys.includes(el.dataset.line))el.remove();});
  }else if(ui.lines.childNodes.length)ui.lines.innerHTML='';
  if(REC.mode!=='sug'&&REC.mode!=='fire'){
    if(ui.layer.childNodes.length)ui.layer.innerHTML='';
    recPaintChrome();return;
  }
  const boxes=[...ui.layer.querySelectorAll('.reco:not(.draft)')];
  REC.ops.forEach((o,i)=>{
    let el=boxes[i];
    if(!el){el=recBoxEl(i);ui.layer.appendChild(el);}
    const b=recBoxOf(o);
    el.style.left=b.l+'px';el.style.top=b.t+'px';
    el.style.width=Math.max(4,b.w)+'px';el.style.height=Math.max(4,b.h)+'px';
    el.dataset.i=String(i);
    el.className='reco '+o.type+(o.gar?' ingar':'')+(REC.sel===i&&REC.mode==='sug'?' sel':'');
    if(REC.mode==='sug'&&!el.querySelector('.h')){
      el.insertAdjacentHTML('beforeend','<i class="h tl" data-h="tl"></i><i class="h tr" data-h="tr"></i><i class="h bl" data-h="bl"></i><i class="h br" data-h="br"></i>');
    }
    if(REC.mode!=='sug')el.querySelectorAll('.h').forEach(h=>h.remove());
  });
  boxes.slice(REC.ops.length).forEach(el=>el.remove());
  let draft=ui.layer.querySelector('.reco.draft');
  if(REC.draft){
    const x0=Math.min(REC.draft.x1,REC.draft.x2),y0=Math.min(REC.draft.y1,REC.draft.y2);
    const x1=Math.max(REC.draft.x1,REC.draft.x2),y1=Math.max(REC.draft.y1,REC.draft.y2);
    const b=recBoxOf({x:(x0+x1)/2,y:(y0+y1)/2,w:x1-x0,h:y1-y0});
    if(!draft){draft=document.createElement('div');draft.className='reco draft';ui.layer.appendChild(draft);}
    draft.style.left=b.l+'px';draft.style.top=b.t+'px';
    draft.style.width=Math.max(2,b.w)+'px';draft.style.height=Math.max(2,b.h)+'px';
  }else if(draft)draft.remove();
  ui.layer.style.pointerEvents=REC.mode==='sug'?'auto':'none';
  recPaintChrome();
}

function recPaintChrome(){
  const ui=REC.ui;if(!ui)return;
  const z=REC.zoom||1;
  if(ui.zoom){if(z>1.04&&(REC.mode==='sug'||REC.mode==='fire')){ui.zoom.textContent=z.toFixed(1)+'\u00d7';ui.zoom.classList.add('on');}else ui.zoom.classList.remove('on');}
  const zin=$('#recZin'),zout=$('#recZout'),zfit=$('#recZfit');
  if(zin)zin.disabled=z>=REC_ZMAX-0.01;
  if(zout)zout.disabled=z<=REC_ZMIN+0.01;
  if(zfit)zfit.disabled=Math.abs(z-1)<0.03;
}

function recSnapState(){return{ops:REC.ops.map(o=>({...o})),eave:REC.eave,grade:REC.grade,sel:REC.sel,levels:REC.levels,split:REC.split?JSON.parse(JSON.stringify(REC.split)):null};}
function recRestore(s){REC.ops=s.ops;REC.eave=s.eave;REC.grade=s.grade;REC.sel=s.sel;REC.levels=s.levels;REC.split=s.split;}
/* ----- levels, and a split level (Dec 24, Aaron: "I could only pick one level for the eaves") -----
   How many openings stack above one another; a photo whose openings all sit in one row is a one-level house. */
function recStack(ops){let best=ops.length?1:0;for(const a of ops){let n=1,cur=a;for(;;){const nx=ops.filter(o=>o.y-o.h/2>cur.y+cur.h/2&&Math.abs(o.x-cur.x)<(o.w+cur.w)*.75).sort((p,q)=>p.y-q.y)[0];if(!nx)break;n++;cur=nx;}best=Math.max(best,n);}return best;}
function recGuessLevels(ops){const n=recStack(ops);if(n>=2)return Math.min(4,n);if(ops.length<3)return 2;const ys=ops.filter(o=>o.type==='window').map(o=>o.y),hs=ops.map(o=>o.h).sort((a,b)=>a-b);
  return ys.length>=3&&Math.max(...ys)-Math.min(...ys)<hs[hs.length>>1]*.6?1:2;}
/* A first guess when the person turns the split on: the widest gap between openings with a different number of levels on each side, moved onto
   the strongest upright edge in that gap; each eave goes to the strongest level edge just above that side's top openings. */
function recGuessSplit(){const cv=recPhotoCanvas(),W=cv.width,H=cv.height,ops=REC.ops,L=o=>o.x-o.w/2,R=o=>o.x+o.w/2,T=o=>o.y-o.h/2;let best=null;
  // how far a side's openings are from sitting in n tidy rows: small when the divider is in the right place
  const loose=(os,n)=>{const t=os.map(T).sort((a,b)=>a-b);if(t.length<2)return 0;const g=t.slice(1).map((v,i)=>v-t[i]).sort((a,b)=>b-a);return t[t.length-1]-t[0]-g.slice(0,n-1).reduce((a,b)=>a+b,0);};
  const xs=ops.slice().sort((a,b)=>L(a)-L(b));let far=-1;for(let i=0;i<xs.length;i++){if(i&&L(xs[i])-far>W*.015){const c=(far+L(xs[i]))/2,A1=ops.filter(o=>o.x<c),A2=ops.filter(o=>o.x>c);let l=recStack(A1),r=recStack(A2);
      if(Math.abs(Math.min(...A1.map(T))-Math.min(...A2.map(T)))<A1[0].h*.3)l=r=Math.max(l,r); // same height at the top: same number of levels
      const s=(l!==r?W:0)-4*(loose(ops.filter(o=>o.x<c),l)+loose(ops.filter(o=>o.x>c),r))+L(xs[i])-far;if(!best||s>best.s)best={s,a:far,b:L(xs[i]),l,r};}far=Math.max(far,R(xs[i]));}
  if(!best)best={a:W*.45,b:W*.55,l:REC.levels,r:Math.max(1,REC.levels-1)};if(best.l===best.r&&best.l===1)best.l=best.r=REC.levels;
  const px=cv.getContext('2d').getImageData(0,0,W,H).data,lum=(x,y)=>{const i=((y|0)*W+(x|0))*4;return px[i]*.3+px[i+1]*.59+px[i+2]*.11;};
  let x=(best.a+best.b)/2;const tall=ops.filter(o=>best.l>=best.r?o.x<x:o.x>x),y0=tall.length?Math.min(...tall.map(T)):REC.eave,y1=y0+(tall.length?tall[0].h:(REC.grade-REC.eave)*.4);
  {const g=best.b-best.a;let bs=0;for(let q=best.a+g*.15;q<best.b-g*.15;q++){let s=0;for(let y=y0;y<y1;y+=2)s+=Math.min(40,Math.abs(lum(q+1,y)-lum(q-1,y)));if(s>bs){bs=s;x=q;}}}
  const eave=(a,b,side)=>{const top=side.length?Math.min(...side.map(T)):REC.eave+20;let bs=-1,y=Math.max(4,top-H*.03);for(let q=Math.max(3,top-H*.09);q<top-3;q++){let s=0;for(let k=a;k<b;k+=3)s+=Math.min(60,Math.abs(lum(k,q+1)-lum(k,q-1)));if(s>bs){bs=s;y=q;}}return Math.round(y);};
  const lo=ops.filter(o=>o.x<x),ro=ops.filter(o=>o.x>=x),l0=lo.length?Math.min(...lo.map(L)):x-W*.2,r1=ro.length?Math.max(...ro.map(R)):x+W*.2;
  return{x:Math.round(x),L:{eave:eave(l0,x,lo),stories:Math.max(1,Math.min(4,best.l))},R:{eave:eave(x,r1,ro),stories:Math.max(1,Math.min(4,best.r))}};}
function recToggleSplit(){recPushUndo();REC.split=REC.split?null:recGuessSplit();if(REC.split)recFit();recDraw();recFillMsg();recFillTools();}
function recSetLevels(k,n){recPushUndo();if(k==='all')REC.levels=n;else REC.split[k].stories=n;recFillMsg();recFillTools();}
function recLevelsHTML(){const seg=(k,v,name)=>`<div class="recseg reclv" role="group" aria-label="${name}" data-lv="${k}">${[1,2,3,4].slice(0,Math.max(3,v,k==='all'?4:3)).map(i=>`<button type="button" data-n="${i}" aria-pressed="${i===v}" class="${i===v?'on':''}">${i}</button>`).join('')}</div>`;
  const s=REC.split;return s?`<div class="reclvrow"><span>Levels: left</span>${seg('L',s.L.stories,'Levels on the left side')}<span>right</span>${seg('R',s.R.stories,'Levels on the right side')}</div>`:`<div class="reclvrow"><span>Levels</span>${seg('all',REC.levels||2,'Levels')}</div>`;}
function recPushUndo(){
  REC.undo.push(recSnapState());
  if(REC.undo.length>40)REC.undo.shift();
  REC.redo=[];
}
function recUndo(){const s=REC.undo.pop();if(!s)return;
  REC.redo.push(recSnapState());
  recRestore(s);REC.add=false;REC.draft=null;
  recDraw();recFillMsg();recFillTools();}
function recRedo(){const s=REC.redo.pop();if(!s)return;
  REC.undo.push(recSnapState());
  recRestore(s);REC.add=false;REC.draft=null;
  recDraw();recFillMsg();recFillTools();}
function recCountLine(){const nW=REC.ops.filter(o=>o.type==='window').length,nD=REC.ops.filter(o=>o.type==='door').length,nG=REC.ops.filter(o=>o.type==='garage').length;
  const p=[];if(nW)p.push(nW+' window'+(nW===1?'':'s'));if(nD)p.push(nD+' door'+(nD===1?'':'s'));if(nG)p.push(nG+' garage'+(nG===1?'':'s'));return p.length?p.join(', '):'No openings';}
function recTimeText(){const t=REC.timing;if(!t)return'';
  if(t.source==='onnx'){const s=(t.inferMs/1000).toFixed(t.inferMs>=1000?1:2);return `Found in ${s} s on this device`;}
  return t.err?'Finder unavailable — eave and grade suggested. Mark openings by hand.':'Suggested eave and grade. Mark openings by hand.';}

function recFillMsg(){
  const recGo=$('#recGo'),recMsg=$('#recMsg'),recNote=$('#recNote'),recTime=$('#recTime');
  const h1=$('#s2 h1.large');
  if(REC.mode==='find'){if(h1)h1.textContent='Your photo';if(recTime)recTime.textContent='';if(recMsg)recMsg.textContent='';return;}
  if(REC.mode==='sug'){
    if(h1)h1.textContent='Check openings';
    if(recMsg)recMsg.textContent=REC.add?'Add an opening':recCountLine();
    if(recGo){recGo.textContent='Looks right';recGo.hidden=false;}
    if(recNote)recNote.textContent='Training prototype · not for operational use';
    if(recTime)recTime.textContent=REC.add&&(REC.zoom||1)>1.04?((REC.zoom||1).toFixed(1)+'\u00d7'):recTimeText();
  }else if(REC.mode==='fire'){
    if(h1)h1.textContent='Fire origin';
    if(recMsg)recMsg.textContent='Tap the fire room on the photo, then continue.';
    if(recGo){recGo.textContent='Continue';recGo.hidden=false;}
    if(recNote)recNote.textContent='Training prototype · not for operational use';
    if(recTime)recTime.textContent='';
  }
}

function recBindTools(){}
function recFillTools(){
  const el=$('#recTools');if(!el)return;
  if(REC.mode!=='sug'){el.innerHTML='';return;}
  if(REC.add){
    el.innerHTML=`<button type="button" class="recbtn recadd on" id="recAdd">+ Add</button>
      <button type="button" class="recbtn" id="recCancel">Cancel</button>
      <button type="button" class="recbtn recghost" id="recUndo" title="Undo" ${REC.undo.length?'':'disabled'}>↶</button>
      <button type="button" class="recbtn recghost" id="recRedo" title="Redo" ${REC.redo.length?'':'disabled'}>↷</button>`;
  }else if(REC.sel>=0){
    const typ=(REC.ops[REC.sel]||{}).type||'window';
    el.innerHTML=`<div class="recsel">
      <div class="recseg ${typ}" id="recType">
        <button type="button" data-t="window" class="${typ==='window'?'on':''}">Window</button>
        <button type="button" data-t="door" class="${typ==='door'?'on':''}">Door</button>
        <button type="button" data-t="garage" class="${typ==='garage'?'on':''}">Garage</button>
      </div>
      ${typ!=='garage'?`<label class="recgar"><input type="checkbox" id="recGar" ${(REC.ops[REC.sel]||{}).gar?'checked':''}><span>In the garage</span></label>`:''}
      <div class="rectools">
        <button type="button" class="recbtn recghost" id="recUndo" title="Undo" ${REC.undo.length?'':'disabled'}>↶</button>
        <button type="button" class="recbtn recghost" id="recRedo" title="Redo" ${REC.redo.length?'':'disabled'}>↷</button>
        <button type="button" class="recbtn recdel" id="recDelete">Delete</button>
      </div>
    </div>`;
  }else{
    el.innerHTML=`<button type="button" class="recbtn recadd" id="recAdd">+ Add</button>
      <button type="button" class="recbtn recsplitb${REC.split?' on':''}" id="recSplit" aria-pressed="${!!REC.split}">Split level</button>
      <button type="button" class="recbtn recghost" id="recUndo" title="Undo" ${REC.undo.length?'':'disabled'}>↶</button>
      <button type="button" class="recbtn recghost" id="recRedo" title="Redo" ${REC.redo.length?'':'disabled'}>↷</button>${recLevelsHTML()}`;
  }
  const sb=$('#recSplit');if(sb)sb.onclick=recToggleSplit;
  el.querySelectorAll('.reclv').forEach(g=>g.onclick=e=>{const b=e.target.closest('button[data-n]');if(b)recSetLevels(g.dataset.lv,+b.dataset.n);});
  const add=$('#recAdd');if(add)add.onclick=()=>recEnterAdd();
  const can=$('#recCancel');if(can)can.onclick=()=>recCancelAdd();
  const un=$('#recUndo');if(un)un.onclick=()=>recUndo();
  const re=$('#recRedo');if(re)re.onclick=()=>recRedo();
  const del=$('#recDelete');if(del)del.onclick=()=>recDeleteSel();
  const gb=$('#recGar');if(gb)gb.onchange=()=>{const o=REC.ops[REC.sel];if(!o)return;recPushUndo();if(gb.checked)o.gar=true;else delete o.gar;recDraw();recFillMsg();};
  const typ=$('#recType');if(typ)typ.onclick=e=>{const b=e.target.closest('button[data-t]');if(b)recSetType(b.dataset.t);};
}

function recEnterAdd(){if(REC.mode!=='sug')return;REC.add=true;REC.sel=-1;REC.draft=null;document.body.classList.add('szrec-add');recFillMsg();recFillTools();recDraw();}
function recCancelAdd(){REC.add=false;REC.draft=null;REC.g=null;document.body.classList.remove('szrec-add');recHideLoupe();recFillMsg();recFillTools();recDraw();}
function recDeleteSel(){if(REC.sel<0)return;recPushUndo();REC.ops.splice(REC.sel,1);REC.sel=-1;recDraw();recFillMsg();recFillTools();}
function recSetType(t){const o=REC.ops[REC.sel];if(!o||o.type===t)return;recPushUndo();o.type=t;recDraw();recFillMsg();recFillTools();}

function recSetMode(m){
  REC.mode=m;
  if(m!=='sug'){REC.add=false;document.body.classList.remove('szrec-add');}
  recEnsureUI();
  document.body.classList.toggle('szrec-find',m==='find');
  document.body.classList.toggle('szrec-sug',m==='sug');
  document.body.classList.toggle('szrec-fire',m==='fire');
  recFillMsg();recFillTools();recDraw();
}

function recClear(){
  recResetInput();
  REC.mode=null;REC.sel=-1;REC.add=false;REC.draft=null;REC.g=null;recHideLoupe();
  document.body.classList.remove('szrec-find','szrec-sug','szrec-fire','szrec-add');
  const ov=$('#ov');if(ov)ov.classList.remove('rechide');
  if(REC.ui){REC.ui.lines.innerHTML='';REC.ui.layer.innerHTML='';if(REC.ui.zoom)REC.ui.zoom.classList.remove('on');}
  const h1=$('#s2 h1.large');if(h1&&A.screen===2)h1.textContent='Fire Origin';
}

function recApplyMarks(){
  const mk=A.photoMarks;if(!mk)return;
  mk.eave=REC.eave;mk.grade=REC.grade;mk.stories=REC.levels||mk.stories;if(REC.split){mk.split=JSON.parse(JSON.stringify(REC.split));splitSync(mk);}else delete mk.split;
  mk.openings=REC.ops.map(o=>({type:o.type,x:o.x,y:o.y,w:o.w,h:o.h,...(o.gar&&o.type!=='garage'?{gar:true}:{})}));
  const keep=A.scn&&A.scn.origin;
  A.B=photoBuilding(A.B.W,A.B.H,mk);
  buildRoomSel();
  if(keep&&A.B.zones.some(z=>z.id===keep))A.scn.origin=keep;
  if(A.facts&&A.B.facts)A.facts.stories=A.B.facts.stories;
  A.S=null;setTexture();
}

function recLooksRight(){
  recApplyMarks();
  A.markMode='origin';A.originSet=false;A.originPt=null;
  recSetMode('fire');syncUI();
}

function recPrimary(){if(REC.mode==='sug')recLooksRight();else if(REC.mode==='fire'){if(!A.originSet){toast('Tap the fire room on the photo, then continue.');return;}$('#toDial').click();}}

function recClientToScene(cx,cy){return window.__sizeup.clientToScene(cx,cy);}

/* ----- facade crop, pinch-zoom, pan ----- */
function recFacadeBox(W,H){
  W=W||((curView()||A.B||{}).W||1200);H=H||((curView()||A.B||{}).H||800);
  const ops=REC.ops||[],eave=(REC.split?Math.min(REC.split.L.eave,REC.split.R.eave):REC.eave)||H*.25,grade=REC.grade||H*.86;
  let x0,x1,y0,y1;
  if(ops.length){
    x0=Math.min(...ops.map(o=>o.x-o.w/2));x1=Math.max(...ops.map(o=>o.x+o.w/2));
    y0=Math.min(eave,...ops.map(o=>o.y-o.h/2));y1=Math.max(grade,...ops.map(o=>o.y+o.h/2));
  }else{
    x0=W*.10;x1=W*.92;y0=Math.max(0,eave-H*.10);y1=Math.min(H,grade+H*.06);
  }
  const mx=Math.max(8,(x1-x0)*.08+W*.02),my=Math.max(8,(y1-y0)*.10+H*.02);
  return {x0:Math.max(0,x0-mx),y0:Math.max(0,y0-my),x1:Math.min(W,x1+mx),y1:Math.min(H,y1+my)};
}
function recAvailH(){
  const tb=document.querySelector('.topbar'),steps=document.querySelector('#steps'),h1=$('#s2 h1.large'),bar=document.querySelector('.recbar');
  const top=(tb?tb.offsetHeight:44)+(steps&&getComputedStyle(steps).display!=='none'?steps.offsetHeight:0)+(h1?h1.offsetHeight:52);
  const bot=(bar&&REC.mode!=='find'?bar.offsetHeight:24)+20;
  return Math.max(200,Math.min(innerHeight*.58,innerHeight-top-bot));
}
function recBaseFit(w,h,fac){return Math.min(w/Math.max(8,fac.x1-fac.x0),h/Math.max(8,fac.y1-fac.y0));}
function recApplyRect(W,H,w,h,fac){
  fac=fac||recFacadeBox(W,H);
  const fit=recBaseFit(w,h,fac);
  const z=Math.max(1,REC.zoom||1);
  const sc=fit*z;
  if(REC.cx==null)REC.cx=(fac.x0+fac.x1)/2;
  if(REC.cy==null)REC.cy=(fac.y0+fac.y1)/2;
  const viewW=w/sc,viewH=h/sc;
  if(viewW<W)REC.cx=Math.min(W-viewW/2,Math.max(viewW/2,REC.cx));else REC.cx=W/2;
  if(viewH<H)REC.cy=Math.min(H-viewH/2,Math.max(viewH/2,REC.cy));else REC.cy=H/2;
  rect={x:w/2-REC.cx*sc,y:h/2-REC.cy*sc,w:W*sc,h:H*sc};
}
function recResetView(){REC.zoom=1;REC.cx=null;REC.cy=null;}
function recSeedZoom(w,h,fac){
  const contain=recBaseFit(w,h,fac);
  const cover=Math.max(w/Math.max(8,fac.x1-fac.x0),h/Math.max(8,fac.y1-fac.y0));
  REC.zoom=Math.max(1,Math.min(1.8,cover/contain||1));
  REC.cx=(fac.x0+fac.x1)/2;REC.cy=(fac.y0+fac.y1)/2;
}
function recLayout(){
  if(!recActive())return false;
  const w=stage.clientWidth||300;
  const B=curView(),W=B&&B.has?B.W:(A.B?A.B.W:1200),H=B&&B.has?B.H:(A.B?A.B.H:800);
  const tb=document.querySelector('.topbar');if(tb)document.documentElement.style.setProperty('--tb',tb.offsetHeight+'px');
  const avail=recAvailH();
  const fac=recFacadeBox(W,H);
  const natH=Math.round((fac.y1-fac.y0)*w/Math.max(8,fac.x1-fac.x0));
  const h=Math.round(Math.max(220,Math.min(avail,Math.max(natH,Math.min(avail,innerWidth>=960?avail:Math.max(280,natH))))));
  stage.style.height=h+'px';
  dpr=Math.min(devicePixelRatio||1,1.6);
  for(const c of [cv,ov]){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);}
  if(REC.cx==null)recSeedZoom(w,h,fac);
  recApplyRect(W,H,w,h,fac);
  // Overlays are DOM, not redrawn by the WebGL frame loop. Keep them in sync
  // whenever layout changes the photo's rect (stage height, facade crop, resize).
  if(REC.ui)recDraw();
  return true;
}
function recSetView(v){
  if(!v)return recResetView();
  if(v.zoom!=null)REC.zoom=Math.max(REC_ZMIN,Math.min(REC_ZMAX,+v.zoom));
  if(v.cx!=null)REC.cx=+v.cx;if(v.cy!=null)REC.cy=+v.cy;
  if(recActive()){layout();recDraw();recFillMsg();}
}
function recView(){
  const V=curView()||A.B||{};
  return {zoom:REC.zoom||1,cx:REC.cx,cy:REC.cy,rect:{x:rect.x,y:rect.y,w:rect.w,h:rect.h},facade:recFacadeBox(V.W,V.H),stage:{w:stage.clientWidth,h:stage.clientHeight}};
}
function recKeepUnder(clientX,clientY,scene,zoom0,startMid,newMid){
  const V=curView()||A.B||{};
  const W=V.W,H=V.H,w=stage.clientWidth,h=stage.clientHeight;
  if(!isFinite(W)||!isFinite(H)||W<=0||H<=0||!isFinite(w)||!isFinite(h)||w<=0||h<=0)return;
  if(!scene||!isFinite(scene.x)||!isFinite(scene.y)||!newMid)return;
  const fac=recFacadeBox(W,H);
  const st=$('#stage').getBoundingClientRect();
  const mid={x:newMid.x-st.left,y:newMid.y-st.top};
  const fit=recBaseFit(w,h,fac);
  REC.zoom=Math.max(REC_ZMIN,Math.min(REC_ZMAX,zoom0));
  const sc=fit*REC.zoom;
  if(!isFinite(sc)||sc<=0)return;
  REC.cx=scene.x-(mid.x-w/2)/sc;
  REC.cy=scene.y-(mid.y-h/2)/sc;
  recApplyRect(W,H,w,h,fac);
}

/* ----- loupe ----- */
function recShowLoupe(clientX,clientY,sx,sy){
  const ui=REC.ui;if(!ui||!ui.loupe)return;
  const st=$('#stage').getBoundingClientRect();
  const S=128,mag=2.2;
  let lx=clientX-st.left-S/2,ly=clientY-st.top-S-24;
  lx=Math.max(4,Math.min(st.width-S-4,lx));
  ly=Math.max(4,Math.min(st.height-S-4,ly<4?clientY-st.top+24:ly));
  ui.loupe.style.left=lx+'px';ui.loupe.style.top=ly+'px';ui.loupe.classList.add('on');
  const c=ui.loupe.querySelector('canvas');if(!c||!A.img)return;
  const ctx=c.getContext('2d');
  const photoPerCss=(curView()||A.B).W/rect.w;
  const src=S/mag*photoPerCss;
  ctx.fillStyle='#111';ctx.fillRect(0,0,S,S);
  ctx.drawImage(A.img,sx-src/2,sy-src/2,src,src,0,0,S,S);
}
function recHideLoupe(){if(REC.ui&&REC.ui.loupe)REC.ui.loupe.classList.remove('on');}

function recMissBox(x,y){
  const sc=rect.w/((curView()||A.B).W||1);
  const w=Math.max(16,Math.round(32/Math.max(.05,sc))),h=Math.max(16,Math.round(36/Math.max(.05,sc)));
  return {type:'window',x:Math.round(x),y:Math.round(y),w,h,conf:0,snapped:false};
}

function recCommitAdd(p,from,to){
  recPushUndo();
  let o;
  if(to&&from&&(Math.abs(to.x-from.x)>8||Math.abs(to.y-from.y)>8)){
    const x0=Math.min(from.x,to.x),y0=Math.min(from.y,to.y),x1=Math.max(from.x,to.x),y1=Math.max(from.y,to.y);
    const w=Math.max(8,x1-x0),h=Math.max(8,y1-y0);
    o={type:'window',x:Math.round(x0+w/2),y:Math.round(y0+h/2),w:Math.round(w),h:Math.round(h),conf:0,snapped:false,drawn:true};
  }else{
    const canvas=recPhotoCanvas();
    const snap=canvas?recSnap(canvas,p.x,p.y,REC.split?REC.split[p.x<REC.split.x?'L':'R'].eave:REC.eave,REC.grade,REC.split?REC.split[p.x<REC.split.x?'L':'R'].stories:REC.levels||2):null;
    o=(snap&&snap.snapped)?snap:recMissBox(p.x,p.y);
  }
  REC.ops.push(o);REC.sel=REC.ops.length-1;REC.add=false;REC.draft=null;
  document.body.classList.remove('szrec-add');
  recHideLoupe();recDraw();recFillMsg();recFillTools();
}

/* ----- input: Touch Events are ground truth on a phone; pointer/mouse is the desktop fallback ----- */
REC._mice=new Map();
REC._touching=false;
REC._fingers=0;

function recResetInput(){
  REC._touching=false;REC._fingers=0;REC._originTap=null;
  if(REC._mice)REC._mice.clear();
  REC.g=null;REC.draft=null;recHideLoupe();
}
function recInputState(){
  const mice=REC._mice?REC._mice.size:0;
  const fingers=REC._fingers||0;
  return {touching:!!REC._touching,mice,fingers,g:REC.g&&REC.g.kind||null,pts:REC._touching?fingers:mice};
}
function recUiIgnore(t){
  return !!(t&&t.closest&&(t.closest('#recZctl')||t.closest('.recbar')||t.closest('.recbtn')||t.closest('#recGo')||t.closest('#sideTabs')||t.closest('.sidetabs')||t.closest('.chips')));
}
function recTouches(e){
  if(!e||!e.touches)return [];
  return [...e.touches].map(t=>({x:t.clientX,y:t.clientY,id:t.identifier}));
}
function recMid(pts){if(!pts||!pts.length)return{x:0,y:0};return{x:pts.reduce((s,p)=>s+p.x,0)/pts.length,y:pts.reduce((s,p)=>s+p.y,0)/pts.length};}
function recDist(pts){if(!pts||pts.length<2)return 0;return Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);}
function recEvt(x,y,target,src){
  return {clientX:x,clientY:y,target:target||null,preventDefault(){if(src&&src.preventDefault)src.preventDefault();},stopPropagation(){if(src&&src.stopPropagation)src.stopPropagation();}};
}

function recStartPinch(pts){
  const mid=recMid(pts);
  REC._originTap=null;
  REC.g={kind:'pinch',zoom0:REC.zoom||1,dist0:Math.max(8,recDist(pts)),scene:recClientToScene(mid.x,mid.y)};
  REC.draft=null;recHideLoupe();
}
function recMovePinch(pts){
  if(!(REC.g&&REC.g.kind==='pinch'))recStartPinch(pts);
  if(!pts||pts.length<2)return;
  const mid=recMid(pts),dist=recDist(pts);
  const z=REC.g.zoom0*(dist/Math.max(8,REC.g.dist0));
  recKeepUnder(mid.x,mid.y,REC.g.scene,z,null,mid);
  recDraw();
}
function recEndPinch(pts){
  if(pts&&pts.length>=2){recMovePinch(pts);return;}
  // One finger still down and we are zoomed: hand off to pan. Do not snap the photo.
  if(pts&&pts.length===1&&(REC.zoom||1)>REC_ZMIN+0.02){
    REC.g={kind:'pan',sx:pts[0].x,sy:pts[0].y,cx:REC.cx,cy:REC.cy,moved:false};
  }else{
    REC.g=null;
  }
  recHideLoupe();recPaintChrome();recFillMsg();
}

function recGuardGesture(e){if(recActive())e.preventDefault();}

const REC_ZMIN=1,REC_ZMAX=5;
function recZoomBy(factor){
  const st=$('#stage').getBoundingClientRect();
  const mid={x:st.left+st.width/2,y:st.top+st.height/2};
  const scene=recClientToScene(mid.x,mid.y);
  recKeepUnder(mid.x,mid.y,scene,(REC.zoom||1)*factor,null,mid);
  recDraw();recFillMsg();recPaintChrome();
}
function recFit(){
  const V=curView()||A.B,fac=recFacadeBox(V.W,V.H);
  REC.zoom=REC_ZMIN;REC.cx=(fac.x0+fac.x1)/2;REC.cy=(fac.y0+fac.y1)/2;
  if(recActive()){layout();recDraw();recFillMsg();recPaintChrome();}
}

function recLineHit(e){
  const t=e.target;
  if(t&&t.closest){const kn=t.closest('.recknob');if(kn&&kn.dataset.line)return kn.dataset.line;}
  if(REC.add)return null; // in Add mode a tap near the line still adds a box, unless it hits the knob
  const s=$('#stage')&&$('#stage').getBoundingClientRect();if(!s)return null;
  if(e.clientX<s.left||e.clientX>s.right||e.clientY<s.top||e.clientY>s.bottom)return null;
  const sp=REC.split,ek=sp?(e.clientX-s.left<recBoxOf({x:sp.x,y:0,w:0,h:0}).l?'eaveL':'eaveR'):'eave';
  const ey=s.top+recLineY(sp?sp[ek.slice(-1)].eave:REC.eave),gy=s.top+recLineY(REC.grade);
  const band=24; // 48 CSS px, comfortably over 44 pt
  const de=Math.abs(e.clientY-ey),dg=Math.abs(e.clientY-gy);
  if(de<=band&&de<=dg)return ek;
  if(dg<=band)return 'grade';
  return null;
}
function recStartLine(e,key){
  e.preventDefault();e.stopPropagation();
  REC.g={kind:'line',key,startY:e.clientY,startX:e.clientX,pushed:false};
}
function recStartResize(e,corner){
  const i=REC.sel;if(i<0)return;
  const o=REC.ops[i];
  const start=recClientToScene(e.clientX,e.clientY);
  REC.g={kind:'resize',i,corner,start,orig:{...o},pushed:false};
  recShowLoupe(e.clientX,e.clientY,start.x,start.y);
}

function recBeginOne(e){
  if(REC.mode!=='sug'&&REC.mode!=='fire')return;
  if(REC.mode==='sug'){
    const t=e.target;
    if(t&&t.dataset&&t.dataset.h){e.preventDefault&&e.preventDefault();e.stopPropagation&&e.stopPropagation();recStartResize(e,t.dataset.h);return;}
    const box=t&&t.closest&&t.closest('.reco');
    if(box&&!box.classList.contains('draft')){
      e.preventDefault&&e.preventDefault();e.stopPropagation&&e.stopPropagation();
      const i=+box.dataset.i;
      if(REC.add){REC.add=false;document.body.classList.remove('szrec-add');}
      REC.sel=i;recDraw();recFillTools();recFillMsg();
      REC.g={kind:'move',i,start:recClientToScene(e.clientX,e.clientY),orig:{...REC.ops[i]},moved:false,pushed:false};
      return;
    }
  }
  const line=recLineHit(e);
  if(line){recStartLine(e,line);return;}
  if(REC.mode==='sug'&&REC.add){
    e.preventDefault&&e.preventDefault();e.stopPropagation&&e.stopPropagation();
    const p=recClientToScene(e.clientX,e.clientY);
    REC.g={kind:'draw',start:p,from:p,sx:e.clientX,sy:e.clientY};
    REC.draft={x1:p.x,y1:p.y,x2:p.x,y2:p.y};recDraw();
    recShowLoupe(e.clientX,e.clientY,p.x,p.y);
    return;
  }
  if(REC.sel>=0){REC.sel=-1;recDraw();recFillTools();recFillMsg();}
  if((REC.zoom||1)>REC_ZMIN+0.02){
    // In Fire origin, a short tap must still set the room. Do not preventDefault
    // on touchstart — that suppresses the canvas click on iOS Safari. Become a
    // real pan only after the finger moves (see recMoveOne / recOnTouchMove).
    if(REC.mode!=='fire'){e.preventDefault&&e.preventDefault();e.stopPropagation&&e.stopPropagation();}
    else REC._originTap={x:e.clientX,y:e.clientY};
    REC.g={kind:'pan',sx:e.clientX,sy:e.clientY,cx:REC.cx,cy:REC.cy,moved:false};
    return;
  }
  // A clean tap in Fire origin must reach #cv's click -> onTap.
  if(REC.mode!=='fire'){e.preventDefault&&e.preventDefault();e.stopPropagation&&e.stopPropagation();}
  else REC._originTap={x:e.clientX,y:e.clientY};
}

function recMoveOne(e){
  if(!REC.g)return;
  if(REC.g.kind==='pinch')return;
  const p=recClientToScene(e.clientX,e.clientY);
  if(REC.g.kind==='resize'){
    if(!REC.g.pushed){recPushUndo();REC.g.pushed=true;}
    const o=REC.ops[REC.g.i],orig=REC.g.orig,start=REC.g.start,corner=REC.g.corner;
    const dx=p.x-start.x,dy=p.y-start.y;
    let x0=orig.x-orig.w/2,y0=orig.y-orig.h/2,x1=orig.x+orig.w/2,y1=orig.y+orig.h/2;
    if(corner.includes('l'))x0=Math.min(x1-8,x0+dx);if(corner.includes('r'))x1=Math.max(x0+8,x1+dx);
    if(corner.includes('t'))y0=Math.min(y1-8,y0+dy);if(corner.includes('b'))y1=Math.max(y0+8,y1+dy);
    o.x=(x0+x1)/2;o.y=(y0+y1)/2;o.w=x1-x0;o.h=y1-y0;recDraw();
    recShowLoupe(e.clientX,e.clientY,p.x,p.y);
  }else if(REC.g.kind==='move'){
    const dx=p.x-REC.g.start.x,dy=p.y-REC.g.start.y;
    if(!REC.g.moved&&Math.hypot(dx,dy)<6)return;
    if(!REC.g.pushed){recPushUndo();REC.g.pushed=true;}
    REC.g.moved=true;
    const o=REC.ops[REC.g.i],orig=REC.g.orig;
    o.x=orig.x+dx;o.y=orig.y+dy;recDraw();
  }else if(REC.g.kind==='draw'){
    REC.draft={x1:REC.g.start.x,y1:REC.g.start.y,x2:p.x,y2:p.y};recDraw();
    recShowLoupe(e.clientX,e.clientY,p.x,p.y);
  }else if(REC.g.kind==='line'){
    if(!REC.g.pushed&&Math.max(Math.abs(e.clientY-REC.g.startY),REC.g.key==='split'?Math.abs(e.clientX-REC.g.startX):0)<3)return;
    if(!REC.g.pushed){recPushUndo();REC.g.pushed=true;}
    const V=curView()||A.B;if(REC.g.key==='split')REC.split.x=Math.round(Math.max(V.W*.08,Math.min(V.W*.92,p.x)));
    else if(REC.g.key==='eaveL'||REC.g.key==='eaveR')REC.split[REC.g.key.slice(-1)].eave=Math.round(Math.max(4,Math.min(p.y,REC.grade-40)));
    else if(REC.g.key==='eave')REC.eave=Math.round(Math.min(p.y,REC.grade-40));
    else REC.grade=Math.round(Math.max(p.y,(REC.split?Math.max(REC.split.L.eave,REC.split.R.eave):REC.eave)+40));
    recDraw();
  }else if(REC.g.kind==='pan'){
    const ddx=e.clientX-REC.g.sx,ddy=e.clientY-REC.g.sy;
    if(!REC.g.moved&&Math.hypot(ddx,ddy)<8)return;
    REC.g.moved=true;REC._originTap=null;
    const V=curView()||A.B,w=stage.clientWidth,h=stage.clientHeight,fac=recFacadeBox(V.W,V.H);
    const fit=recBaseFit(w,h,fac),sc=fit*(REC.zoom||1);
    if(!isFinite(sc)||sc<=0||!isFinite(V.W)||!isFinite(V.H))return;
    REC.cx=REC.g.cx-(e.clientX-REC.g.sx)/sc;
    REC.cy=REC.g.cy-(e.clientY-REC.g.sy)/sc;
    recApplyRect(V.W,V.H,w,h,fac);
    recDraw();
  }
}

function recCommitOrigin(clientX,clientY){
  if(REC.mode!=='fire'||A.screen!==2)return;
  const el=$('#cv');if(!el||typeof onTap!=='function')return;
  const r=el.getBoundingClientRect();
  onTap(clientX-r.left,clientY-r.top);
}
function recMaybeOrigin(e){
  const t=REC._originTap;REC._originTap=null;
  if(!t||REC.mode!=='fire')return;
  recCommitOrigin((e&&isFinite(e.clientX))?e.clientX:t.x,(e&&isFinite(e.clientY))?e.clientY:t.y);
}
function recEndOne(e){
  if(REC.g&&REC.g.kind==='pinch'){recEndPinch(null);return;}
  if(!REC.g){
    recHideLoupe();
    recMaybeOrigin(e);
    return;
  }
  const g=REC.g;REC.g=null;
  if(g.kind==='draw'){
    const p=recClientToScene(e.clientX,e.clientY);
    const css=Math.hypot((e.clientX-(g.sx||e.clientX)),(e.clientY-(g.sy||e.clientY)));
    recCommitAdd(p,g.start,css>10?p:null);
  }else if(g.kind==='pan'&&!g.moved){
    recMaybeOrigin(e);
  }else{
    REC._originTap=null;
    recHideLoupe();recFillMsg();recFillTools();recPaintChrome();
  }
}

function recOnTouchStart(e){
  if(!recActive())return;
  if(recUiIgnore(e.target))return;
  REC._touching=true;
  if(REC._mice)REC._mice.clear(); // Chrome may have already fired pointerdown for this touch
  const pts=recTouches(e);
  REC._fingers=pts.length;
  if(pts.length>=2){
    recStartPinch(pts);
    // Safe: touch path owns this gesture, so we do not need pointerdown for it.
    e.preventDefault();
    return;
  }
  const t=pts[0];if(!t)return;
  recBeginOne(recEvt(t.x,t.y,e.target,e));
}
function recOnTouchMove(e){
  if(!recActive())return;
  const pts=recTouches(e);
  REC._fingers=pts.length;
  if(pts.length>=2||(REC.g&&REC.g.kind==='pinch')){
    e.preventDefault();
    if(pts.length>=2)recMovePinch(pts);
    return;
  }
  if(recUiIgnore(e.target)&&!REC.g)return;
  if(REC.g){
    const t=pts[0];if(!t)return;
    recMoveOne(recEvt(t.x,t.y,e.target,e));
    // A still-stationary Fire-origin tap must not cancel the click.
    if(REC.g&&REC.g.kind==='pan'&&!REC.g.moved)return;
    e.preventDefault();
  }
}
function recOnTouchEnd(e){
  const pts=recTouches(e);
  REC._fingers=pts.length;
  if(!pts.length){REC._touching=false;if(REC._mice)REC._mice.clear();}
  if(REC.g&&REC.g.kind==='pinch'){recEndPinch(pts);return;}
  if(pts.length>0)return; // another finger still down (should have been pinch, but be safe)
  const t=e.changedTouches&&e.changedTouches[0];
  recEndOne(recEvt(t?t.clientX:0,t?t.clientY:0,e.target,e));
}
function recOnTouchCancel(){
  recResetInput();
  recPaintChrome();
}
function recFeedTouch(type,remaining,changed,target){
  const ev={
    type,
    target:target||(REC.ui&&REC.ui.layer)||document.querySelector('#recLayer')||document.querySelector('#stage'),
    touches:(remaining||[]).map(p=>({clientX:p.x,clientY:p.y,identifier:p.id})),
    changedTouches:(changed||remaining||[]).map(p=>({clientX:p.x,clientY:p.y,identifier:p.id})),
    preventDefault(){},stopPropagation(){}
  };
  if(type==='touchstart')recOnTouchStart(ev);
  else if(type==='touchmove')recOnTouchMove(ev);
  else if(type==='touchend')recOnTouchEnd(ev);
  else recOnTouchCancel(ev);
}

// Pointer / mouse fallback (and Playwright PointerEvents). Ignore OS-generated
// pointer events for a touch that we already handled via Touch Events, so Safari
// does not double-fire or leak a stale pointerId.
function recPointerDown(e){
  if(REC.mode!=='sug'&&REC.mode!=='fire')return;
  if(e.pointerType==='touch'&&REC._touching)return;
  if(recUiIgnore(e.target))return;
  if(e.isPrimary)REC._mice.clear(); // drop any leaked pointer ids
  REC._mice.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(REC._mice.size>=2){
    recStartPinch([...REC._mice.values()]);
    e.preventDefault();e.stopPropagation();return;
  }
  recBeginOne(e);
}
function recPointerMove(e){
  if(e.pointerType==='touch'&&REC._touching)return;
  if(REC._mice.has(e.pointerId))REC._mice.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if((REC.g&&REC.g.kind==='pinch')||REC._mice.size>=2){
    if(REC._mice.size>=2){
      e.preventDefault();
      recMovePinch([...REC._mice.values()]);
    }
    return;
  }
  recMoveOne(e);
}
function recPointerUp(e){
  if(e.pointerType==='touch'&&REC._touching)return;
  REC._mice.delete(e.pointerId);
  if(REC.g&&REC.g.kind==='pinch'){recEndPinch([...REC._mice.values()]);return;}
  recEndOne(e);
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
  if(REC.mode==='sug')return true;
  return false;
}

function recHideOverlay(){return REC.mode==='find'||REC.mode==='sug'||REC.mode==='fire';}

let recDone=null,recDoneResolve=null;
function recWaitDone(){return recDone||Promise.resolve(REC);}

async function recAfterUpload(){
  recEnsureUI();
  recResetInput();
  recDone=new Promise(r=>{recDoneResolve=r;});
  recResetView();REC.add=false;REC.sel=-1;REC.undo=[];REC.redo=[];REC.draft=null;
  recSetMode('find');
  const minWait=new Promise(r=>setTimeout(r,500));
  let result;
  try{result=await recRun();}catch(e){const c=recPhotoCanvas();const L=c?recClassicalLines(c):{eave:A.photoMarks.eave,grade:A.photoMarks.grade};
    result={eave:L.eave,grade:L.grade,ops:[],timing:{ok:false,source:'classical',loadMs:0,inferMs:0,totalMs:0,n:0,err:String(e&&e.message||e)}};}
  await minWait;
  REC.eave=result.eave;REC.grade=result.grade;REC.ops=result.ops.slice();REC.split=null;REC.levels=recGuessLevels(REC.ops);REC.sel=-1;REC.undo=[];REC.redo=[];REC.timing=result.timing;REC.add=false;
  recResetView();
  recApplyMarks();
  A.photoMarks.eave=REC.eave;A.photoMarks.grade=REC.grade;A.photoMarks.openings=[];
  A.B=photoBuilding(A.B.W,A.B.H,A.photoMarks);buildRoomSel();A.S=null;setTexture();
  recSetMode('sug');layout();recDraw();syncUI();
  if(recDoneResolve)recDoneResolve(REC);
}

{const _s=syncUI;syncUI=function(){_s();recSyncChrome();};window.__sizeup.syncUI=syncUI;
 const _w=show;show=function(n){if(n!==2&&REC.mode)recClear();_w(n);};window.__sizeup.show=show;}

window.__sizeup.Recognize={
  get mode(){return REC.mode;},get ops(){return REC.ops;},get timing(){return REC.timing;},get status(){return REC.status;},
  get add(){return REC.add;},
  CONF:REC.CONF,REC,
  afterUpload:recAfterUpload,waitDone:recWaitDone,run:recRun,classical:recClassicalLines,snap:recSnap,
  looksRight:recLooksRight,setMode:recSetMode,undo:recUndo,redo:recRedo,clear:recClear,draw:recDraw,loadModel:recLoadModel,
  enterAdd:recEnterAdd,cancelAdd:recCancelAdd,deleteSel:recDeleteSel,setType:recSetType,
  view:recView,setView:recSetView,resetView:recResetView,layout:recLayout,facade:recFacadeBox,missBox:recMissBox,
  zoomBy:recZoomBy,fit:recFit,ZMIN:REC_ZMIN,ZMAX:REC_ZMAX,lineHit:recLineHit,
  inputState:recInputState,resetInput:recResetInput,feedTouch:recFeedTouch,
  forceClassical(v){REC.forceClassical=!!v;}
};
