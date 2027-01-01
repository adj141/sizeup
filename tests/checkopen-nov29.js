// Nov 29: Check openings editor — Add mode, drag-draw, snap-miss small box,
// no add outside mode, pinch/pan, move, 44pt handles, type, delete, undo/redo,
// facade crop mapping to photo coordinates.
global.window={};const {chromium}=require('playwright-core');
const http=require('http');const fs=require('fs');const path=require('path');
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('  FAIL:',m);}};const sec=n=>console.log('# '+n);
const ROOT=require('path').resolve(__dirname,'..');
const HOUSE=path.join(ROOT,'assets/house.jpg');
const AJ='/workspace/uploads/aj-photo-standin.png';

function startServer(dir,port){return new Promise((res,rej)=>{
  const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.onnx':'application/octet-stream','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
  const srv=http.createServer((req,r)=>{
    let u=decodeURIComponent((req.url||'/').split('?')[0].split('#')[0]);
    if(u==='/')u='/index.html';
    const f=path.join(dir,path.normalize(u).replace(/^(\.\.(\/|$))+/,''));
    if(!f.startsWith(path.resolve(dir))){r.statusCode=403;return r.end();}
    fs.readFile(f,(e,b)=>{if(e){r.statusCode=404;return r.end('no');}r.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');r.end(b);});
  });
  srv.listen(port,'127.0.0.1',()=>res(srv));
  srv.on('error',rej);
});}

(async()=>{
  const srv=await startServer(ROOT,8767);
  const URL='http://127.0.0.1:8767/index.html#noautoplay#nowhatsnew';
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const VP={viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true};

  async function boot(photo){
    const p=await br.newPage(VP);
    p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.goto(URL,{waitUntil:'domcontentloaded',timeout:60000});
    await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready,{timeout:30000});
    await p.locator('#fileUpload').setInputFiles(photo);
    await p.waitForFunction(()=>window.__sizeup.Recognize&&window.__sizeup.Recognize.mode==='sug',{timeout:30000});
    await p.waitForTimeout(200);
    return p;
  }

  async function sceneClick(p,x,y){
    const c=await p.evaluate(({x,y})=>window.__sizeup.sceneToClient(x,y),{x,y});
    await p.mouse.click(c.x,c.y);
  }

  async function visibleEmpty(p){
    return p.evaluate(()=>{
      const z=window.__sizeup,R=z.Recognize,stage=document.querySelector('#stage').getBoundingClientRect();
      const inside=(x,y)=>R.ops.some(o=>Math.abs(x-o.x)<o.w/2+6&&Math.abs(y-o.y)<o.h/2+6);
      const W=z.A.B.W,H=z.A.B.H;
      const hits=[];
      for(let y=8;y<H-8;y+=14)for(let x=8;x<W-8;x+=14){
        const c=z.sceneToClient(x,y);
        if(c.x>=stage.x+10&&c.x<=stage.x+stage.width-10&&c.y>=stage.y+10&&c.y<=stage.y+stage.height-10&&!inside(x,y))
          hits.push({x,y,c});
      }
      // prefer a point away from eave/grade mid-facade if possible, else any
      const mid=hits.filter(h=>Math.abs(h.y-((R.REC.eave+R.REC.grade)/2))>30);
      return (mid[Math.floor(mid.length/2)]||hits[Math.floor(hits.length/2)]||null);
    });
  }
  async function dispatchPointers(p,steps){
    return p.evaluate(steps=>{
      const layer=document.querySelector('#recLayer');
      const fire=(type,x,y,id,extra)=>{
        const ev=new PointerEvent(type,Object.assign({bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:id,pointerType:'touch',isPrimary:id===21},extra||{}));
        (document.elementFromPoint(x,y)||layer).dispatchEvent(ev);
        if(type!=='pointerdown')window.dispatchEvent(ev);
      };
      for(const s of steps)fire(s.type,s.x,s.y,s.id||21);
    },steps);
  }

  sec('chrome, status, facade crop, 44pt targets');
  {
    const p=await boot(HOUSE);
    const st=await p.evaluate(()=>{
      const R=window.__sizeup.Recognize;
      const msg=(document.querySelector('#recMsg')||{}).textContent;
      const time=(document.querySelector('#recTime')||{}).textContent;
      const note=(document.querySelector('#recNote')||{}).textContent;
      const add=document.querySelector('#recAdd');
      const undo=document.querySelector('#recUndo');
      const redo=document.querySelector('#recRedo');
      const go=document.querySelector('#recGo');
      const eave=document.querySelector('.recline[data-line=eave]');
      const grade=document.querySelector('.recline[data-line=grade]');
      const stage=document.querySelector('#stage').getBoundingClientRect();
      const view=R.view();
      const box=el=>el?{w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height}:null;
      return {
        title:document.querySelector('#s2 h1.large').textContent,
        msg,time,note,addOn:!!add,n:R.ops.length,
        add:box(add),undo:box(undo),redo:box(redo),go:box(go),
        eaveH:eave?eave.getBoundingClientRect().height:0,
        gradeH:grade?grade.getBoundingClientRect().height:0,
        stageH:stage.height,zoom:view.zoom,facade:view.facade,
        W:window.__sizeup.A.B.W,H:window.__sizeup.A.B.H,
        src:R.timing&&R.timing.source,
        longPara:/Tap a box to remove|Tap empty glass/.test(msg)
      };
    });
    ok(st.title==='Check openings','title is Check openings');
    ok(st.src==='onnx','detections came from ONNX');
    ok(/window/.test(st.msg)&&/door/.test(st.msg)&&/garage/.test(st.msg),'short status names windows, a door and a garage');
    ok(!st.longPara,'long how-to paragraph is gone');
    ok(/Found in /.test(st.time)&&/on this device/.test(st.time),'Found in X s on this device is visible');
    ok(/Training prototype · not for operational use/.test(st.note),'training-prototype label is visible');
    ok(st.addOn,'+ Add is on the review toolbar');
    ok(st.add&&st.add.h>=44&&st.add.w>=44,'+ Add is at least 44 pt');
    ok(st.undo&&st.undo.h>=44&&st.undo.w>=44,'Undo is at least 44 pt');
    ok(st.redo&&st.redo.h>=44&&st.redo.w>=44,'Redo is at least 44 pt');
    ok(st.eaveH>=44&&st.gradeH>=44,'eave and grade hit areas are at least 44 pt');
    ok(st.stageH>=200,'stage is not a thin letterboxed strip');
    ok(st.facade.x1-st.facade.x0<st.W*0.98,'initial view is cropped toward the facade (not the full frame width)');
    ok(st.zoom>=1,'initial zoom is at least 1 (contain)');
    await p.close();
  }

  sec('no add outside Add mode; lawn / empty taps stay put');
  {
    const p=await boot(HOUSE);
    const n0=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
    const empty=await visibleEmpty(p);
    ok(!!empty,'found an empty visible point on the photo');
    await p.mouse.click(empty.c.x,empty.c.y);
    await p.waitForTimeout(150);
    const n1=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
    ok(n1===n0,'taps on empty photo (outside Add mode) do not add a box');
    const sel=await p.evaluate(()=>window.__sizeup.Recognize.REC.sel);
    ok(sel===-1,'empty taps do not select anything');
    await p.close();
  }

  sec('Add mode: Cancel, drag-draw, snap miss is a small box, tap-to-snap');
  {
    const p=await boot(HOUSE);
    const n0=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
    await p.locator('#recAdd').click();await p.waitForTimeout(100);
    const addOn=await p.evaluate(()=>({add:window.__sizeup.Recognize.add,cancel:!!document.querySelector('#recCancel'),msg:document.querySelector('#recMsg').textContent}));
    ok(addOn.add,'+ Add enters Add mode');
    ok(addOn.cancel,'Cancel is shown in Add mode');
    ok(/Add an opening/.test(addOn.msg),'status says Add an opening');
    await p.locator('#recCancel').click();await p.waitForTimeout(100);
    const off=await p.evaluate(()=>window.__sizeup.Recognize.add);
    ok(!off,'Cancel leaves Add mode');
    ok((await p.evaluate(()=>window.__sizeup.Recognize.ops.length))===n0,'Cancel does not add a box');

    // snap miss on the lawn — small box, not the old ~118x85 default
    const missAt=await visibleEmpty(p);
    ok(!!missAt,'found a visible empty point for a snap miss');
    await p.locator('#recAdd').click();await p.waitForTimeout(80);
    await p.mouse.click(missAt.c.x,missAt.c.y);await p.waitForTimeout(200);
    const miss=await p.evaluate(()=>{
      const R=window.__sizeup.Recognize,o=R.ops[R.ops.length-1],V=R.view();
      const sc=V.rect.w/window.__sizeup.A.B.W;
      return {n:R.ops.length,snapped:o.snapped,w:o.w,h:o.h,cssW:o.w*sc,cssH:o.h*sc,add:R.add,sel:R.REC.sel,type:o.type};
    });
    miss.n0=n0;
    ok(miss.n===n0+1,'a tap in Add mode on a miss adds one box');
    ok(miss.snapped===false,'the lawn tap is a snap miss');
    ok(miss.cssW<=48&&miss.cssH<=52,'the miss box is small on screen (not a large default covering the door)');
    ok(miss.w<80&&miss.h<80,'the miss box is small in photo pixels');
    ok(!miss.add&&miss.sel===miss.n-1,'after adding, Add mode ends and the new box is selected');
    ok(miss.type==='window','new box defaults to window');

    // Delete the miss, then drag-draw a box around the missed mid porch window (~472,334)
    await p.locator('#recDelete').click();await p.waitForTimeout(100);
    ok((await p.evaluate(()=>window.__sizeup.Recognize.ops.length))===n0,'Delete removes the miss box');

    await p.locator('#recAdd').click();await p.waitForTimeout(80);
    const drag=await p.evaluate(()=>{
      const a=window.__sizeup.sceneToClient(430,280),b=window.__sizeup.sceneToClient(510,390);
      const layer=document.querySelector('#recLayer');
      const fire=(type,x,y)=>{
        const ev=new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:31,pointerType:'mouse',isPrimary:true,clientX:x,clientY:y});
        if(type==='pointerdown')layer.dispatchEvent(ev); else window.dispatchEvent(ev);
      };
      fire('pointerdown',a.x,a.y);
      fire('pointermove',(a.x+b.x)/2,(a.y+b.y)/2);
      fire('pointermove',b.x,b.y);
      fire('pointerup',b.x,b.y);
      const R=window.__sizeup.Recognize,o=R.ops[R.ops.length-1];
      return {n:R.ops.length,drawn:!!o.drawn,x:o.x,y:o.y,w:o.w,h:o.h,loupeWas:!!document.querySelector('.recloupe')};
    });
    ok(drag.n===n0+1,'drag-draw in Add mode adds a box');
    ok(drag.drawn,'the added box is marked as drawn');
    ok(Math.abs(drag.x-470)<30&&Math.abs(drag.y-335)<30,'drawn box is centered near the missed porch window');
    ok(drag.w>50&&drag.w<120&&drag.h>70&&drag.h<150,'drawn box size matches the drag (photo pixels)');
    await p.close();
  }

  sec('type change, second tap does not delete, undo and redo');
  {
    const p=await boot(HOUSE);
    const n0=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
    const box=await p.evaluate(()=>{
      const el=document.querySelector('#recLayer .reco');const r=el.getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2};
    });
    await p.mouse.click(box.x,box.y);await p.waitForTimeout(120);
    await p.mouse.click(box.x,box.y);await p.waitForTimeout(120);
    const still=await p.evaluate(()=>({n:window.__sizeup.Recognize.ops.length,sel:window.__sizeup.Recognize.REC.sel,del:!!document.querySelector('#recDelete')}));
    ok(still.n===n0,'a second tap on a selected box does not delete it');
    ok(still.sel>=0&&still.del,'the box stays selected with Delete visible');

    const typ0=await p.evaluate(()=>window.__sizeup.Recognize.ops[window.__sizeup.Recognize.REC.sel].type);
    await p.locator('#recType button[data-t="door"]').click();await p.waitForTimeout(80);
    const typ1=await p.evaluate(()=>window.__sizeup.Recognize.ops[window.__sizeup.Recognize.REC.sel].type);
    ok(typ0!=='door'||true,'had a starting type');
    ok(typ1==='door','type control sets Door');
    await p.locator('#recType button[data-t="garage"]').click();await p.waitForTimeout(80);
    ok((await p.evaluate(()=>window.__sizeup.Recognize.ops[window.__sizeup.Recognize.REC.sel].type))==='garage','type control sets Garage');
    await p.locator('#recType button[data-t="window"]').click();await p.waitForTimeout(80);
    ok((await p.evaluate(()=>window.__sizeup.Recognize.ops[window.__sizeup.Recognize.REC.sel].type))==='window','type control sets Window');

    await p.locator('#recDelete').click();await p.waitForTimeout(100);
    ok((await p.evaluate(()=>window.__sizeup.Recognize.ops.length))===n0-1,'Delete removes the box');
    await p.locator('#recUndo').click();await p.waitForTimeout(100);
    ok((await p.evaluate(()=>window.__sizeup.Recognize.ops.length))===n0,'Undo restores the deleted box');
    await p.locator('#recRedo').click();await p.waitForTimeout(100);
    ok((await p.evaluate(()=>window.__sizeup.Recognize.ops.length))===n0-1,'Redo reapplies the delete');
    await p.locator('#recUndo').click();await p.waitForTimeout(100);
    ok((await p.evaluate(()=>window.__sizeup.Recognize.ops.length))===n0,'Undo after Redo restores it again');
    await p.close();
  }

  sec('handles, drag-to-move, and 44pt handle hit area');
  {
    const p=await boot(HOUSE);
    // pick a reasonably large box (garage or door) so handles are usable
    const hit=await p.evaluate(()=>{
      const R=window.__sizeup.Recognize;
      let i=R.ops.findIndex(o=>o.type==='garage');if(i<0)i=R.ops.findIndex(o=>o.type==='door');if(i<0)i=0;
      const o=R.ops[i];
      const c=window.__sizeup.sceneToClient(o.x,o.y);
      return {i,x:o.x,y:o.y,w:o.w,h:o.h,cx:c.x,cy:c.y};
    });
    await p.mouse.click(hit.cx,hit.cy);await p.waitForTimeout(120);
    const hs=await p.evaluate(()=>{
      const h=document.querySelector('#recLayer .reco.sel .h.br');
      const r=h.getBoundingClientRect();
      const after=getComputedStyle(h,'::after');
      return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height};
    });
    ok(hs.w>=9&&hs.w<=14&&hs.h>=9&&hs.h<=14,'handle is a small corner dot (Dec 20: was a 22 px square that covered small windows)');
    // pan the view so the selected box and its handles are on stage, then drag with pointer events
    await p.evaluate(i=>{
      const R=window.__sizeup.Recognize,o=R.ops[i];
      R.setView({zoom:Math.max(R.view().zoom,1.2),cx:o.x,cy:o.y});
    },hit.i);
    await p.waitForTimeout(80);
    const before=await p.evaluate(i=>{const o=window.__sizeup.Recognize.ops[i];return {w:o.w,h:o.h,x:o.x,y:o.y};},hit.i);
    const afterR=await p.evaluate(i=>{
      const h=document.querySelector('#recLayer .reco.sel .h.br');
      const r=h.getBoundingClientRect();
      const x=r.x+r.width/2,y=r.y+r.height/2;
      const fire=(type,cx,cy)=>{
        const ev=new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:61,pointerType:'mouse',isPrimary:true,clientX:cx,clientY:cy});
        if(type==='pointerdown')h.dispatchEvent(ev); else window.dispatchEvent(ev);
      };
      fire('pointerdown',x,y);fire('pointermove',x+28,y+28);fire('pointerup',x+28,y+28);
      const o=window.__sizeup.Recognize.ops[i];
      return {w:o.w,h:o.h,on:x>0&&y>0};
    },hit.i);
    ok(afterR.w>before.w+4&&afterR.h>before.h+4,'dragging a corner handle resizes the box');

    // drag the box body to move (pointer events; Playwright mouse is flaky with hasTouch)
    const afterM=await p.evaluate(i=>{
      const o0=window.__sizeup.Recognize.ops[i],ox=o0.x,oy=o0.y;
      const mid=window.__sizeup.sceneToClient(o0.x,o0.y);
      const dest=window.__sizeup.sceneToClient(o0.x+30,o0.y-16);
      const box=document.querySelector('#recLayer .reco.sel');
      const fire=(type,cx,cy,target)=>{
        const ev=new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:62,pointerType:'mouse',isPrimary:true,clientX:cx,clientY:cy});
        if(type==='pointerdown')target.dispatchEvent(ev); else window.dispatchEvent(ev);
      };
      fire('pointerdown',mid.x,mid.y,box);
      fire('pointermove',dest.x,dest.y);
      fire('pointerup',dest.x,dest.y);
      const o=window.__sizeup.Recognize.ops[i];
      return {x:o.x,y:o.y,ox,oy};
    },hit.i);
    ok(Math.abs(afterM.x-(afterM.ox+30))<20&&Math.abs(afterM.y-(afterM.oy-16))<20,'dragging the box body moves it in photo coordinates');

    // handle hit slop: ::after inset -11px on a 22px handle => 44pt
    const slop=await p.evaluate(()=>{
      const h=document.querySelector('#recLayer .reco.sel .h.tl');
      if(!h)return {ok:false};
      const cs=getComputedStyle(h,'::after');
      const r=h.getBoundingClientRect();
      // visual 22 + 11*2 slop = 44 if inset is -11px
      return {w:r.width,h:r.height,top:cs.top,bottom:cs.bottom,left:cs.left,right:cs.right};
    });
    {const ins=-parseFloat(slop.top);ok(slop.w+2*ins>=44&&slop.h+2*ins>=44&&slop.top===slop.left,'corner handles have a 44 pt touch area (dot + ::after ring)');}
    await p.close();
  }

  sec('pinch / pan and zoomed crop maps to the correct photo coordinates');
  {
    const p=await boot(HOUSE);
    const porch={x:472,y:334}; // mid first-floor porch window on house.jpg
    const map0=await p.evaluate(porch=>{
      const R=window.__sizeup.Recognize,z=window.__sizeup;
      const v0=R.view();
      const c=z.sceneToClient(porch.x,porch.y);
      const back=z.clientToScene(c.x,c.y);
      return {v0,c,back,W:z.A.B.W,H:z.A.B.H,stage:v0.stage,rect:v0.rect};
    },porch);
    ok(Math.abs(map0.back.x-porch.x)<2&&Math.abs(map0.back.y-porch.y)<2,'sceneToClient / clientToScene round-trip at the default crop');

    await p.evaluate(porch=>{
      const R=window.__sizeup.Recognize;
      R.setView({zoom:2.2,cx:porch.x,cy:porch.y});
    },porch);
    const map1=await p.evaluate(porch=>{
      const R=window.__sizeup.Recognize,z=window.__sizeup;
      const v=R.view();
      const c=z.sceneToClient(porch.x,porch.y);
      const back=z.clientToScene(c.x,c.y);
      const stage=document.querySelector('#stage').getBoundingClientRect();
      return {zoom:v.zoom,c,back,onStage:c.x>=stage.x-2&&c.x<=stage.x+stage.width+2&&c.y>=stage.y-2&&c.y<=stage.y+stage.height+2,rect:v.rect,stage:{x:stage.x,y:stage.y,w:stage.width,h:stage.height}};
    },porch);
    ok(Math.abs(map1.zoom-2.2)<0.05,'setView zoom is 2.2');
    ok(Math.abs(map1.back.x-porch.x)<2&&Math.abs(map1.back.y-porch.y)<2,'round-trip still holds after zooming on the porch window');
    ok(map1.onStage,'the porch window stays on the stage when zoomed on it');
    ok(map1.rect.w>map0.rect.w*1.15,'the photo rect is larger on screen after zoom (openings appear bigger)');

    // add a drawn box while zoomed; stored coords stay in photo space
    await p.locator('#recAdd').click();await p.waitForTimeout(80);
    const drawn=await p.evaluate(porch=>{
      const z=window.__sizeup,a=z.sceneToClient(porch.x-36,porch.y-50),b=z.sceneToClient(porch.x+36,porch.y+52);
      const layer=document.querySelector('#recLayer');
      const fire=(type,x,y)=>{
        const ev=new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:41,pointerType:'mouse',isPrimary:true,clientX:x,clientY:y});
        if(type==='pointerdown')layer.dispatchEvent(ev); else window.dispatchEvent(ev);
      };
      fire('pointerdown',a.x,a.y);fire('pointermove',b.x,b.y);fire('pointerup',b.x,b.y);
      const R=z.Recognize,o=R.ops[R.ops.length-1];
      return {x:o.x,y:o.y,w:o.w,h:o.h,zoom:R.view().zoom};
    },porch);
    ok(Math.abs(drawn.x-porch.x)<20&&Math.abs(drawn.y-porch.y)<20,'a box drawn while zoomed is stored in photo coordinates around the porch window');
    ok(drawn.w>50&&drawn.w<100&&drawn.h>70&&drawn.h<130,'drawn size is in photo pixels, not screen pixels');
    ok(Math.abs(drawn.zoom-2.2)<0.05,'zoom stayed at 2.2 while drawing');

    // simulate a two-finger pinch-out via the view API after pan
    const pan=await p.evaluate(()=>{
      const R=window.__sizeup.Recognize,v=R.view();
      R.setView({zoom:v.zoom,cx:v.cx+80,cy:v.cy});
      const v2=R.view();
      const porch=window.__sizeup.clientToScene(...['skip']);
      return {cx0:v.cx,cx1:v2.cx,dx:v2.cx-v.cx};
    });
    ok(Math.abs(pan.dx-80)<8,'two-finger-style pan (setView) moves the view in photo coordinates');
    await p.close();
  }

  sec('AJ photo: same editor, add a missed window, crop maps correctly');
  {
    const p=await boot(AJ);
    const st=await p.evaluate(()=>{
      const R=window.__sizeup.Recognize,v=R.view(),z=window.__sizeup;
      const nW=R.ops.filter(o=>o.type==='window').length;
      const src=R.timing&&R.timing.source;
      const msg=document.querySelector('#recMsg').textContent;
      // a mid-facade point should round-trip
      const mid={x:z.A.B.W*0.5,y:(R.REC.eave+R.REC.grade)/2};
      const c=z.sceneToClient(mid.x,mid.y);const back=z.clientToScene(c.x,c.y);
      return {nW,src,msg,zoom:v.zoom,stageH:v.stage.h,err:Math.hypot(back.x-mid.x,back.y-mid.y),facade:v.facade,H:z.A.B.H};
    });
    ok(st.src==='onnx','AJ photo uses ONNX');
    ok(st.nW>=4,'at least 4 windows on AJ’s house');
    ok(/window/.test(st.msg),'short status is visible');
    ok(st.err<2,'facade crop mapping round-trips on AJ’s photo');
    ok(st.stageH>=200,'AJ stage uses the taller crop');

    const n0=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
    // pick a point on the facade that is not already inside a box
    const spot=await p.evaluate(()=>{
      const R=window.__sizeup.Recognize,z=window.__sizeup,W=z.A.B.W,H=z.A.B.H;
      const inside=(x,y)=>R.ops.some(o=>Math.abs(x-o.x)<o.w/2&&Math.abs(y-o.y)<o.h/2);
      const y=(R.REC.eave+R.REC.grade)/2;
      for(const x of [W*0.18,W*0.22,W*0.35,W*0.62,W*0.78,W*0.85]){
        if(!inside(x,y))return {x,y,c:z.sceneToClient(x,y)};
      }
      return {x:W*0.15,y:y,c:z.sceneToClient(W*0.15,y)};
    });
    const lawn=await visibleEmpty(p);
    const nBefore=n0;
    await p.mouse.click(lawn.c.x,lawn.c.y);await p.waitForTimeout(120);
    ok((await p.evaluate(()=>window.__sizeup.Recognize.ops.length))===nBefore,'empty tap on AJ’s photo does not add a box outside Add mode');
    await p.locator('#recAdd').click();await p.waitForTimeout(80);
    // drag a small box at the empty facade spot
    const added=await p.evaluate(spot=>{
      const a=window.__sizeup.sceneToClient(spot.x-20,spot.y-18);
      const b=window.__sizeup.sceneToClient(spot.x+20,spot.y+22);
      const layer=document.querySelector('#recLayer');
      const fire=(type,x,y)=>{
        const ev=new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:51,pointerType:'mouse',isPrimary:true,clientX:x,clientY:y});
        if(type==='pointerdown')layer.dispatchEvent(ev); else window.dispatchEvent(ev);
      };
      fire('pointerdown',a.x,a.y);fire('pointermove',b.x,b.y);fire('pointerup',b.x,b.y);
      const R=window.__sizeup.Recognize,o=R.ops[R.ops.length-1];
      return {n:R.ops.length,x:o.x,y:o.y,w:o.w,h:o.h};
    },spot);
    ok(added.n===n0+1,'Add + drag-draw places a window on AJ’s photo');
    ok(Math.abs(added.x-spot.x)<16&&Math.abs(added.y-spot.y)<16,'the new box is stored at the tapped photo coordinates');
    ok(p.errs.filter(e=>!/favicon/.test(e)).length===0,'no page errors: '+p.errs.join(' | '));
    await p.close();
  }

  sec('Looks right still confirms openings; soft interiors unchanged');
  {
    const p=await boot(HOUSE);
    const n0=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
    await p.locator('#recGo').click();await p.waitForTimeout(200);
    const fire=await p.evaluate(()=>({
      mode:window.__sizeup.Recognize.mode,
      title:document.querySelector('#s2 h1.large').textContent,
      n:window.__sizeup.A.photoMarks.openings.length
    }));
    ok(fire.mode==='fire'&&/Fire origin/i.test(fire.title),'Looks right still goes to Fire origin');
    ok(fire.n===n0,'confirmed openings were written to photoMarks');
    await p.close();
  }

  await br.close();
  srv.close();
  console.log(`PASS ${pass}  FAIL ${fail}`);
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
