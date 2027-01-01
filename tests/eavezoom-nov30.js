// Nov 30: eave/grade lines must be draggable on iPhone touch, and pinch-zoom
// must work via real touch events (CDP Input.dispatchTouchEvent), plus +/- and Fit.
global.window={};const {chromium}=require('playwright-core');
const http=require('http');const fs=require('fs');const path=require('path');
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('  FAIL:',m);}};const sec=n=>console.log('# '+n);
const ROOT=require('path').resolve(__dirname,'..');
const HOUSE=path.join(ROOT,'assets/house.jpg');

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

async function touchDrag(cdp,x0,y0,x1,y1,steps=6){
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x0,y:y0,id:1,radiusX:8,radiusY:8,force:1}]});
  for(let i=1;i<=steps;i++){
    const t=i/steps;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x0+(x1-x0)*t,y:y0+(y1-y0)*t,id:1,radiusX:8,radiusY:8,force:1}]});
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
async function pinch(cdp,cx,cy,d0,d1,steps=6){
  const pts=d=>[
    {x:cx-d/2,y:cy,id:1,radiusX:8,radiusY:8,force:1},
    {x:cx+d/2,y:cy,id:2,radiusX:8,radiusY:8,force:1}
  ];
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pts(d0)});
  for(let i=1;i<=steps;i++){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pts(d0+(d1-d0)*i/steps)});
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
async function twoFingerPan(cdp,x,y,dx,dy,steps=5){
  const pts=(ox,oy)=>[
    {x:x-28+ox,y:y+oy,id:1,radiusX:8,radiusY:8,force:1},
    {x:x+28+ox,y:y+oy,id:2,radiusX:8,radiusY:8,force:1}
  ];
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pts(0,0)});
  for(let i=1;i<=steps;i++){
    const t=i/steps;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pts(dx*t,dy*t)});
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}

(async()=>{
  const srv=await startServer(ROOT,8768);
  const URL='http://127.0.0.1:8768/index.html#noautoplay#nowhatsnew';
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const VP={viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,
    userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'};

  async function boot(){
    const p=await br.newPage(VP);
    p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.goto(URL,{waitUntil:'domcontentloaded',timeout:60000});
    await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready,{timeout:30000});
    await p.locator('#fileUpload').setInputFiles(HOUSE);
    await p.waitForFunction(()=>window.__sizeup.Recognize&&window.__sizeup.Recognize.mode==='sug',{timeout:30000});
    await p.waitForTimeout(150);
    const cdp=await p.context().newCDPSession(p);
    return {p,cdp};
  }

  sec('grab knobs, 44pt band, zoom controls are present');
  {
    const {p}=await boot();
    const st=await p.evaluate(()=>{
      const eave=document.querySelector('.recline[data-line=eave]');
      const grade=document.querySelector('.recline[data-line=grade]');
      const knE=eave&&eave.querySelector('.recknob');
      const knG=grade&&grade.querySelector('.recknob');
      const box=el=>el?el.getBoundingClientRect():null;
      const hit=(x,y)=>{const el=document.elementFromPoint(x,y);return el&&(el.id||el.className||el.tagName);};
      const er=eave.getBoundingClientRect(), kr=knE&&knE.getBoundingClientRect();
      const zin=document.querySelector('#recZin'), zout=document.querySelector('#recZout'), zfit=document.querySelector('#recZfit');
      return {
        eaveH:er.height, knob:!!knE&&!!knG,
        knE:kr&&{w:kr.width,h:kr.height,x:kr.x,y:kr.y},
        hitKnob:kr&&hit(kr.x+kr.width/2,kr.y+kr.height/2),
        // mid-line (not the knob) may still be the layer; the JS band must still drag it
        hitMid:hit(er.x+er.width*0.4,er.y+er.height/2),
        zin:!!zin,zout:!!zout,zfit:!!zfit,
        zinH:zin&&zin.getBoundingClientRect().height,
        zoutH:zout&&zout.getBoundingClientRect().height,
        zfitH:zfit&&zfit.getBoundingClientRect().height,
        layerTA:getComputedStyle(document.querySelector('#recLayer')).touchAction,
        linesTA:getComputedStyle(document.querySelector('#recLines')).touchAction,
        zctlTA:getComputedStyle(document.querySelector('#recZctl')).touchAction
      };
    });
    ok(st.knob,'eave and grade have a visible grab knob');
    ok(st.eaveH>=44,'eave hit band is at least 44 pt tall');
    ok(st.knE&&st.knE.h>=28&&st.knE.w>=28,'knob is large enough to see and grab');
    ok(/recknob|recline/.test(String(st.hitKnob)),'elementFromPoint on the eave knob hits the knob, not the recLayer ('+st.hitKnob+')');
    ok(st.zin&&st.zout&&st.zfit,'+ / − / Fit zoom buttons are on the screen');
    ok(st.zinH>=44&&st.zoutH>=44&&st.zfitH>=44,'zoom buttons are at least 44 pt');
    ok(st.layerTA==='none'&&st.linesTA==='none','photo overlays have touch-action:none so the page does not steal the pinch');
    ok(st.zctlTA!=='none','+/−/Fit keep a non-none touch-action so taps stay responsive');
    await p.close();
  }

  sec('iPhone touch: drag eave and grade by the knob and by the line');
  {
    const {p,cdp}=await boot();
    const n0=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
    const e0=await p.evaluate(()=>window.__sizeup.Recognize.REC.eave);
    const knob=await p.evaluate(()=>{
      const r=document.querySelector('.recline[data-line=eave] .recknob').getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2};
    });
    await touchDrag(cdp,knob.x,knob.y,knob.x,knob.y+50);
    await p.waitForTimeout(80);
    const e1=await p.evaluate(()=>window.__sizeup.Recognize.REC.eave);
    ok(e1>e0+8,'dragging the eave knob down with a finger moves the eave (was '+e0+', now '+e1+')');
    ok((await p.evaluate(()=>window.__sizeup.Recognize.ops.length))===n0,'dragging the eave does not add or drop openings');

    // undo the eave move, then drag the mid-line band (not the knob)
    if(await p.locator('#recUndo').count())await p.locator('#recUndo').click();
    else await p.evaluate(()=>window.__sizeup.Recognize.undo());
    await p.waitForTimeout(60);
    const e2=await p.evaluate(()=>window.__sizeup.Recognize.REC.eave);
    const mid=await p.evaluate(()=>{
      const r=document.querySelector('.recline[data-line=eave]').getBoundingClientRect();
      const tabs=document.querySelector('#sideTabs')&&document.querySelector('#sideTabs').getBoundingClientRect();
      const y=r.y+r.height/2;
      // pick a point on the 44pt band that is not under the A–D tabs
      let x=r.x+24;
      if(tabs){
        if(x>=tabs.left-8&&x<=tabs.right+8)x=tabs.left-16;
        if(x<r.x+8)x=tabs.right+16;
      }
      return {x,y};
    });
    await touchDrag(cdp,mid.x,mid.y,mid.x,mid.y+46);
    await p.waitForTimeout(80);
    const e3=await p.evaluate(()=>window.__sizeup.Recognize.REC.eave);
    ok(e3>e2+8,'dragging the eave line itself (44 pt band) moves the eave (was '+e2+', now '+e3+')');

    const g0=await p.evaluate(()=>window.__sizeup.Recognize.REC.grade);
    const gkn=await p.evaluate(()=>{
      const r=document.querySelector('.recline[data-line=grade] .recknob').getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2};
    });
    await touchDrag(cdp,gkn.x,gkn.y,gkn.x,gkn.y-50);
    await p.waitForTimeout(80);
    const g1=await p.evaluate(()=>window.__sizeup.Recognize.REC.grade);
    ok(g1<g0-8,'dragging the grade knob up with a finger moves the grade (was '+g0+', now '+g1+')');
    await p.close();
  }

  sec('eave still moves when the photo is zoomed in');
  {
    const {p,cdp}=await boot();
    await p.evaluate(()=>{
      const R=window.__sizeup.Recognize;
      const w=R.ops.find(o=>o.type==='window')||R.ops[0];
      R.setView({zoom:2.6,cx:w.x,cy:w.y});
    });
    await p.waitForTimeout(80);
    const e0=await p.evaluate(()=>window.__sizeup.Recognize.REC.eave);
    const knob=await p.evaluate(()=>{
      const r=document.querySelector('.recline[data-line=eave] .recknob').getBoundingClientRect();
      const s=document.querySelector('#stage').getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2,on:r.bottom>s.top&&r.top<s.bottom&&r.right>s.left&&r.left<s.right};
    });
    ok(knob.on,'the eave knob stays on the stage after zoom');
    await touchDrag(cdp,knob.x,knob.y,knob.x,knob.y+40);
    await p.waitForTimeout(80);
    const e1=await p.evaluate(()=>window.__sizeup.Recognize.REC.eave);
    ok(e1>e0+5,'the eave line is still draggable at 2.6× zoom (was '+e0+', now '+e1+')');
    await p.close();
  }

  sec('two-finger pinch and pan via CDP touch events');
  {
    const {p,cdp}=await boot();
    const st=await p.evaluate(()=>{
      const s=document.querySelector('#stage').getBoundingClientRect();
      return {x:s.x+s.width/2,y:s.y+s.height*0.55,zoom:window.__sizeup.Recognize.view().zoom};
    });
    await pinch(cdp,st.x,st.y,70,200);
    await p.waitForTimeout(80);
    const z1=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
    ok(z1>st.zoom+0.4,'pinching out with two fingers zooms in (was '+st.zoom.toFixed(2)+', now '+z1.toFixed(2)+')');

    const zBefore=z1;
    const v=await p.evaluate(()=>{
      const s=document.querySelector('#stage').getBoundingClientRect();
      const v=window.__sizeup.Recognize.view();
      return {x:s.x+s.width/2,y:s.y+s.height*0.55,cx:v.cx,cy:v.cy,zoom:v.zoom};
    });
    await twoFingerPan(cdp,v.x,v.y,-70,0);
    await p.waitForTimeout(80);
    const v2=await p.evaluate(()=>window.__sizeup.Recognize.view());
    ok(Math.abs(v2.zoom-zBefore)<0.35,'two-finger pan keeps zoom nearly the same');
    ok(Math.abs(v2.cx-v.cx)>15,'two-finger pan moves the view in photo coordinates');

    const z2=v2.zoom;
    const mid=await p.evaluate(()=>{
      const s=document.querySelector('#stage').getBoundingClientRect();
      return {x:s.x+s.width/2,y:s.y+s.height*0.55};
    });
    await pinch(cdp,mid.x,mid.y,200,80);
    await p.waitForTimeout(80);
    const z3=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
    ok(z3<z2-0.3,'pinching in with two fingers zooms out (was '+z2.toFixed(2)+', now '+z3.toFixed(2)+')');
    await p.close();
  }

  sec('one-finger pan when zoomed, not in Add mode; +/− / Fit buttons');
  {
    const {p,cdp}=await boot();
    await p.evaluate(()=>window.__sizeup.Recognize.setView({zoom:2.8,cx:600,cy:280}));
    await p.waitForTimeout(60);
    const v0=await p.evaluate(()=>window.__sizeup.Recognize.view());
    const empty=await p.evaluate(()=>{
      const R=window.__sizeup.Recognize,z=window.__sizeup,s=document.querySelector('#stage').getBoundingClientRect();
      const inside=(x,y)=>R.ops.some(o=>Math.abs(x-o.x)<o.w/2+8&&Math.abs(y-o.y)<o.h/2+8);
      // a visible point that is not on a box or the eave/grade band
      for(let y=s.y+80;y<s.y+s.height-80;y+=12)for(let x=s.x+40;x<s.x+s.width-50;x+=12){
        const sc=z.clientToScene(x,y);
        const ey=s.y+(window.__sizeup.sceneToClient(0,R.REC.eave).y-s.y);
        const gy=s.y+(window.__sizeup.sceneToClient(0,R.REC.grade).y-s.y);
        if(Math.abs(y-ey)<30||Math.abs(y-gy)<30)continue;
        if(!inside(sc.x,sc.y))return {x,y};
      }
      return {x:s.x+s.width*0.3,y:s.y+s.height*0.45};
    });
    const n0=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
    await touchDrag(cdp,empty.x,empty.y,empty.x+70,empty.y);
    await p.waitForTimeout(80);
    const v1=await p.evaluate(()=>window.__sizeup.Recognize.view());
    ok((await p.evaluate(()=>window.__sizeup.Recognize.ops.length))===n0,'one-finger pan does not add a box');
    ok(Math.abs(v1.cx-v0.cx)>12,'one-finger drag on empty photo pans when zoomed');
    ok(Math.abs(v1.zoom-v0.zoom)<0.05,'one-finger pan does not change zoom');

    const z0=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
    await p.locator('#recZin').click();await p.waitForTimeout(60);
    const zIn=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
    ok(zIn>z0+0.1,'the + button zooms in');
    await p.locator('#recZout').click();await p.waitForTimeout(60);
    const zOut=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
    ok(zOut<zIn-0.1,'the − button zooms out');
    await p.locator('#recZfit').click();await p.waitForTimeout(80);
    const zFit=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
    ok(Math.abs(zFit-1)<0.05,'Fit resets zoom to the facade-fit (1×)');
    ok(p.errs.filter(e=>!/favicon/.test(e)).length===0,'no page errors: '+p.errs.join(' | '));
    await p.close();
  }

  const SAMPLES=['house.jpg','mixed.jpg','house-b.jpg','house-c.jpg','house-d.jpg'];
  // Measured glass/door/garage centers on house.jpg (image pixels); boxes must cover these.
  const HOUSE_GLASS=[
    {type:'window',x:348,y:192},{type:'window',x:449,y:192},
    {type:'window',x:566,y:193},{type:'window',x:728,y:196},
    {type:'door',x:560,y:360},{type:'garage',x:881,y:394}
  ];
  async function bootFile(name){
    const p=await br.newPage(VP);
    p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.goto(URL,{waitUntil:'domcontentloaded',timeout:60000});
    await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready,{timeout:30000});
    await p.locator('#fileUpload').setInputFiles(path.join(ROOT,'assets',name));
    await p.waitForFunction(()=>window.__sizeup.Recognize&&window.__sizeup.Recognize.mode==='sug',{timeout:30000});
    await p.waitForTimeout(200);
    return p;
  }
  async function overlayDelta(p){
    return p.evaluate(()=>{
      const z=window.__sizeup,R=z.Recognize,stage=document.querySelector('#stage').getBoundingClientRect();
      return R.ops.map((o,i)=>{
        const a=z.sceneToClient(o.x-o.w/2,o.y-o.h/2),b=z.sceneToClient(o.x+o.w/2,o.y+o.h/2);
        const el=document.querySelector('#recLayer .reco[data-i="'+i+'"]');
        const r=el&&el.getBoundingClientRect();
        return {type:o.type,
          dL:r?((r.left-stage.left)-(a.x-stage.left)):999,
          dT:r?((r.top-stage.top)-(a.y-stage.top)):999,
          dW:r?(r.width-(b.x-a.x)):999,
          dH:r?(r.height-(b.y-a.y)):999,
          on:!!r};
      });
    });
  }
  async function glassHits(p,pts){
    return p.evaluate(pts=>{
      const z=window.__sizeup,R=z.Recognize,stage=document.querySelector('#stage').getBoundingClientRect();
      return pts.map(pt=>{
        const c=z.sceneToClient(pt.x,pt.y);
        const boxes=[...document.querySelectorAll('#recLayer .reco')].map(el=>{
          const r=el.getBoundingClientRect();
          return {type:[...el.classList].find(k=>k==='window'||k==='door'||k==='garage'),
            l:r.left,t:r.top,r:r.right,b:r.bottom};
        });
        const hit=boxes.find(b=>b.type===pt.type&&c.x>=b.l-1&&c.x<=b.r+1&&c.y>=b.t-1&&c.y<=b.b+1);
        const vis=c.x>=stage.left-2&&c.x<=stage.right+2&&c.y>=stage.top-2&&c.y<=stage.bottom+2;
        return {type:pt.type,x:pt.x,y:pt.y,vis,hit:!!hit,cx:c.x,cy:c.y};
      });
    },pts);
  }

  sec('alignment: overlays stay on the glass at fit and when zoomed');
  {
    const p=await bootFile('house.jpg');
    const d0=await overlayDelta(p);
    ok(d0.length>=5,'house.jpg produced opening boxes');
    ok(d0.every(d=>d.on&&Math.abs(d.dL)<2&&Math.abs(d.dT)<2&&Math.abs(d.dW)<2&&Math.abs(d.dH)<2),
      'default view: each box matches the photo coordinate mapping (max dT '+Math.max(...d0.map(d=>Math.abs(d.dT))).toFixed(1)+')');
    const g0=await glassHits(p,HOUSE_GLASS);
    const g0vis=g0.filter(g=>g.vis);
    ok(g0vis.length>=4,'known second-floor windows / door / garage are on screen at the default crop');
    ok(g0vis.every(g=>g.hit),'known glass centers sit inside the matching overlay boxes at the default crop');

    await p.evaluate(()=>window.__sizeup.Recognize.fit());
    await p.waitForTimeout(80);
    const d1=await overlayDelta(p);
    ok(d1.every(d=>d.on&&Math.abs(d.dL)<2&&Math.abs(d.dT)<2&&Math.abs(d.dW)<2&&Math.abs(d.dH)<2),'Fit: boxes still match the photo mapping');
    const g1=await glassHits(p,HOUSE_GLASS);
    ok(g1.every(g=>g.hit),'Fit: every known glass center is inside its overlay box');

    await p.evaluate(()=>window.__sizeup.Recognize.setView({zoom:2.4}));
    await p.waitForTimeout(80);
    const d2=await overlayDelta(p);
    ok(d2.every(d=>d.on&&Math.abs(d.dL)<2&&Math.abs(d.dT)<2&&Math.abs(d.dW)<2&&Math.abs(d.dH)<2),'zoomed: boxes still match the photo mapping');
    const g2=await glassHits(p,HOUSE_GLASS);
    const g2vis=g2.filter(g=>g.vis);
    ok(g2vis.length>=1&&g2vis.every(g=>g.hit),'zoomed: visible known glass centers stay inside their boxes');
    await p.close();
  }

  sec('alignment: boxes track the photo on all 5 sample houses');
  {
    for(const name of SAMPLES){
      const p=await bootFile(name);
      const d0=await overlayDelta(p);
      const nWin=d0.filter(d=>d.type==='window').length;
      ok(nWin>=1,name+': found at least one window');
      ok(d0.every(d=>d.on&&Math.abs(d.dL)<2&&Math.abs(d.dT)<2),name+': default crop overlays match the photo mapping');
      await p.evaluate(()=>window.__sizeup.Recognize.fit());
      await p.waitForTimeout(80);
      const d1=await overlayDelta(p);
      ok(d1.every(d=>d.on&&Math.abs(d.dL)<2&&Math.abs(d.dT)<2),name+': Fit overlays match the photo mapping');
      await p.close();
    }
  }

  sec('Looks right is full width, aligned with the Add row, inside the viewport');
  {
    const p=await bootFile('house.jpg');
    const st=await p.evaluate(()=>{
      const go=document.querySelector('#recGo').getBoundingClientRect();
      const tools=document.querySelector('#recTools').getBoundingClientRect();
      const add=document.querySelector('#recAdd').getBoundingClientRect();
      return {go:{l:go.left,r:go.right,w:go.width,t:go.top},
        tools:{l:tools.left,r:tools.right,w:tools.width},
        add:{l:add.left,t:add.top},
        vw:window.innerWidth,vh:window.innerHeight};
    });
    ok(Math.abs(st.go.l-st.tools.l)<2,'Looks right left edge matches the Add row (go '+st.go.l.toFixed(1)+', tools '+st.tools.l.toFixed(1)+')');
    ok(Math.abs(st.go.r-st.tools.r)<2,'Looks right right edge matches the Add row (go '+st.go.r.toFixed(1)+', tools '+st.tools.r.toFixed(1)+')');
    ok(st.go.l>=0&&st.go.r<=st.vw+0.5,'Looks right stays inside the viewport (right '+st.go.r.toFixed(1)+' of '+st.vw+')');
    ok(st.go.t>st.add.t,'Looks right sits below the Add row');
    ok(Math.abs(st.go.l-st.add.l)<2,'Looks right left edge matches the + Add button');
    await p.close();
  }

  await br.close();
  srv.close();
  console.log(`PASS ${pass}  FAIL ${fail}`);
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
