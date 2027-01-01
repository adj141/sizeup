// Dec 1: iOS Safari tap / pinch / zoom fixes.
// Covers ghost pointers after pinch, +/−/Fit not leaking into pinch,
// in-place overlay DOM (no mid-gesture wipe), Add/select/drag/resize,
// eave/grade at fit and zoom, and 1:1 pan. Runs Chromium and, if
// installed, Playwright WebKit at an iPhone 390×844 touch viewport.
global.window={};const {chromium,webkit}=require('playwright-core');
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

async function webkitOk(){
  try{const b=await webkit.launch();await b.close();return true;}catch(e){console.log('WebKit not usable:',(e.message||e).split('\n')[0]);return false;}
}

const VP={viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'};

const TOUCH_HELPER = () => {
  window.__szTouch = {
    canNative: (function(){
      try{
        const t=document.querySelector('#stage')||document.body;
        const touch=new Touch({identifier:1,target:t,clientX:0,clientY:0});
        new TouchEvent('touchstart',{bubbles:true,cancelable:true,touches:[touch],changedTouches:[touch],targetTouches:[touch]});
        return true;
      }catch(e){return false;}
    })(),
    fire(type, remaining, changed, target){
      const t = target || document.querySelector('#recLayer') || document.querySelector('#stage');
      if(this.canNative){
        const mk = p => new Touch({identifier:p.id,target:t,clientX:p.x,clientY:p.y,pageX:p.x,pageY:p.y,screenX:p.x,screenY:p.y,radiusX:8,radiusY:8,force:1});
        const touches=(remaining||[]).map(mk);
        const changedTouches=(changed||remaining||[]).map(mk);
        t.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,composed:true,touches,targetTouches:touches,changedTouches,view:window}));
      }else{
        window.__sizeup.Recognize.feedTouch(type,remaining||[],changed||remaining||[],t);
      }
    },
    pinch(cx,cy,d0,d1,steps){
      const pts=d=>[{id:1,x:cx-d/2,y:cy},{id:2,x:cx+d/2,y:cy}];
      this.fire('touchstart',pts(d0),pts(d0));
      steps=steps||6;
      for(let i=1;i<=steps;i++)this.fire('touchmove',pts(d0+(d1-d0)*i/steps));
      const last=pts(d1);
      this.fire('touchend',[last[1]],[last[0]]);
      this.fire('touchend',[],[last[1]]);
    },
    tap(x,y,target){
      const p=[{id:7,x,y}];
      this.fire('touchstart',p,p,target);
      this.fire('touchend',[],p,target);
    }
  };
};

async function enterAdd(p){
  await p.evaluate(()=>window.__sizeup.Recognize.enterAdd());
}

function firePointer(p, steps){
  return p.evaluate(steps=>{
    const layer=document.querySelector('#recLayer');
    const fire=(type,x,y,id,target,extra)=>{
      const ev=new PointerEvent(type,Object.assign({bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:id,pointerType:'mouse',isPrimary:id===1,buttons:type==='pointerup'?0:1},extra||{}));
      (target||document.elementFromPoint(x,y)||layer).dispatchEvent(ev);
      if(type!=='pointerdown')window.dispatchEvent(ev);
    };
    for(const s of steps)fire(s.type,s.x,s.y,s.id||1,s.target?document.querySelector(s.target):null);
  },steps);
}

(async()=>{
  const srv=await startServer(ROOT,8772);
  const URL='http://127.0.0.1:8772/index.html#noautoplay#nowhatsnew';
  const useWebkit=await webkitOk();
  console.log('WebKit available:',useWebkit);

  async function withBrowser(name, launch, hasCdp, fn){
    const br=await launch();
    try{await fn(br,name,hasCdp);}finally{await br.close();}
  }

  async function boot(br){
    const p=await br.newPage(VP);
    p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.goto(URL,{waitUntil:'domcontentloaded',timeout:60000});
    await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready,{timeout:30000});
    await p.locator('#fileUpload').setInputFiles(HOUSE);
    await p.waitForFunction(()=>window.__sizeup.Recognize&&window.__sizeup.Recognize.mode==='sug',{timeout:30000});
    await p.waitForTimeout(150);
    await p.evaluate(TOUCH_HELPER);
    return p;
  }

  async function runFor(br, name, hasCdp){
    const tag = (m)=>name+': '+m;

    async function realTap(p,cdp,x,y){
      if(cdp){
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:11,radiusX:8,radiusY:8,force:1}]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }else{
        await p.touchscreen.tap(x,y);
      }
    }
    async function originSpot(p){
      return p.evaluate(()=>{
        const z=window.__sizeup;
        const stage=document.querySelector('#stage').getBoundingClientRect();
        const x0=stage.left+20,x1=Math.min(stage.right,390)-20;
        const y0=stage.top+40,y1=Math.min(stage.bottom,844)-90;
        const blocked=(x,y)=>{
          const el=document.elementFromPoint(x,y);
          return !!(el&&el.closest&&(el.closest('#recZctl')||el.closest('#sideTabs')||el.closest('.recknob')||el.closest('.recbar')||el.closest('#recGo')));
        };
        const openings=(z.A.B.openings||[]).filter(o=>!o.hidden);
        for(const o of openings){
          const c=z.sceneToClient(o.x,o.y);
          if(c.x>x0&&c.x<x1&&c.y>y0&&c.y<y1&&!blocked(c.x,c.y))return {x:c.x,y:c.y,via:'opening',zone:o.zone};
        }
        for(let y=y0;y<y1;y+=16)for(let x=x0;x<x1;x+=16){
          if(blocked(x,y))continue;
          return {x,y,via:'scan'};
        }
        return null;
      });
    }
    async function originState(p){
      return p.evaluate(()=>{
        const A=window.__sizeup.A;
        const room=(A.B.zones||[]).find(q=>q.id===((A.scn||{}).origin));
        const toDial=document.querySelector('#toDial');
        const recGo=document.querySelector('#recGo');
        const title=(document.querySelector('#s2 h1.large')||{}).textContent;
        const h1=(document.querySelector('#s3 h1.large')||document.querySelector('#s3 h1')||{}).textContent;
        return {
          mode:window.__sizeup.Recognize&&window.__sizeup.Recognize.mode,
          screen:A.screen,originSet:!!A.originSet,origin:A.scn&&A.scn.origin,
          room:room&&room.name,pt:A.originPt&&{x:A.originPt.x,y:A.originPt.y,side:A.originPt.side},
          toDialOn:!!(toDial&&!toDial.disabled),
          recGo:recGo&&recGo.textContent,title,s3:h1
        };
      });
    }


    sec(name+' chrome: badge, tabs, +/−/Fit hit targets');
    {
      const p=await boot(br);
      await p.evaluate(()=>window.__sizeup.Recognize.setView({zoom:2.2}));
      await p.waitForTimeout(80);
      const st=await p.evaluate(()=>{
        const R=window.__sizeup.Recognize;
        const badge=document.querySelector('#recZoom');
        const knG=document.querySelector('.recline.grade .recknob');
        const knE=document.querySelector('.recline[data-line=eave] .recknob');
        const tabs=document.querySelector('#sideTabs');
        const layer=document.querySelector('#recLayer');
        const zctl=document.querySelector('#recZctl');
        const zin=document.querySelector('#recZin');
        const zOut=document.querySelector('#recZout');
        const zFit=document.querySelector('#recZfit');
        const a=(el)=>el&&el.getBoundingClientRect();
        const overlap=(r,s)=>!!(r&&s&&!(r.right<s.left||r.left>s.right||r.bottom<s.top||r.top>s.bottom));
        const br=a(badge),gr=a(knG),er=a(knE),tr=a(tabs),zr=a(zctl),lr=a(layer);
        const tabHit=tabs&&document.elementFromPoint(tr.left+tr.width/2,tr.top+tr.height/2);
        const zinHit=zin&&document.elementFromPoint(a(zin).left+22,a(zin).top+22);
        return {
          badgeOn:badge&&badge.classList.contains('on'),
          badgeGrade:overlap(br,gr),
          badgeZctl:overlap(br,zr),
          eaveTabs:overlap(er,tr),
          tabsZ:+getComputedStyle(tabs).zIndex||0,
          layerZ:+getComputedStyle(layer).zIndex||0,
          zctlZ:+getComputedStyle(zctl).zIndex||0,
          knobZ:+getComputedStyle(knG).zIndex||0,
          tabIsTab:!!(tabHit&&tabHit.closest&&tabHit.closest('#sideTabs')),
          zinIsBtn:!!(zinHit&&zinHit.closest&&zinHit.closest('#recZin')),
          hasPlus:!!zin,hasMinus:!!zOut,hasFit:!!zFit,
          zinW:zin?a(zin).width:0,zinH:zin?a(zin).height:0,
          badgeLeft:br&&br.left,gradeLeft:gr&&gr.left,
          state:R.inputState(),
          mode:R.mode
        };
      });
      ok(st.mode==='sug',tag('in Check openings'));
      ok(st.hasPlus&&st.hasMinus&&st.hasFit,tag('+/−/Fit present'));
      ok(st.zinW>=44&&st.zinH>=44,tag('+ is at least 44px'));
      ok(st.badgeOn,tag('zoom badge visible when zoomed'));
      ok(!st.badgeGrade,tag('zoom badge does not overlap the grade handle'));
      ok(st.badgeLeft!=null&&st.gradeLeft!=null&&st.badgeLeft<st.gradeLeft,tag('zoom badge is to the left of the grade handle'));
      ok(st.tabsZ>st.layerZ,tag('A–D side tabs stack above the opening layer'));
      ok(st.zctlZ>st.layerZ,tag('+/−/Fit stack above the opening layer'));
      ok(st.knobZ>=st.tabsZ,tag('eave/grade knobs stack at or above the side tabs'));
      ok(!st.eaveTabs,tag('eave handle is not covered by A–D tabs'));
      ok(st.tabIsTab,tag('element at the A–D tab cluster is a side tab'));
      ok(st.zinIsBtn,tag('element at + is the + button'));
      ok(st.state.pts===0&&!st.state.g&&!st.state.touching,tag('input is idle after load'));
      const errs=(p.errs||[]).filter(m=>!/ResizeObserver loop/.test(m)); ok(!errs.length,tag('no page errors on load: '+errs.join(' | ')));
      await p.close();
    }

    sec(name+' +/−/Fit then tap a box / Add, no leftover pointers');
    {
      const p=await boot(br);
      const z0=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
      await p.click('#recZfit');
      const zFit=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
      await p.click('#recZin');
      const zIn=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
      await p.click('#recZout');
      const zOut=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
      const afterBtn=await p.evaluate(()=>window.__sizeup.Recognize.inputState());
      ok(Math.abs(zFit-1)<0.05,tag('Fit returns to 1×'));
      ok(zIn>zFit+0.1,tag('+ zooms in'));
      ok(zOut<zIn-0.05,tag('− zooms out'));
      ok(afterBtn.pts===0&&!afterBtn.g,tag('+/−/Fit do not leave a tracked pointer'));

      const addVisible=await p.locator('#recAdd').count();
      ok(addVisible>0,tag('Add button is on screen after +/−/Fit'));
      if(addVisible){
        await p.click('#recAdd');
        const on=await p.evaluate(()=>window.__sizeup.Recognize.add);
        ok(on===true,tag('tapping Add enters Add mode'));
        await p.evaluate(()=>window.__sizeup.Recognize.cancelAdd());
      }

      const box=await p.evaluate(()=>{
        const el=document.querySelector('.reco:not(.draft)');
        const r=el.getBoundingClientRect();
        return {x:r.left+r.width/2,y:r.top+r.height/2,i:+el.dataset.i};
      });
      await firePointer(p,[{type:'pointerdown',x:box.x,y:box.y},{type:'pointerup',x:box.x,y:box.y}]);
      const sel=await p.evaluate(()=>({sel:window.__sizeup.Recognize.REC.sel,state:window.__sizeup.Recognize.inputState()}));
      ok(sel.sel===box.i,tag('tap a box after +/−/Fit selects it (got '+sel.sel+')'));
      ok(sel.state.pts===0&&!sel.state.g,tag('idle after selecting a box'));

      await enterAdd(p);
      const empty=await p.evaluate(()=>{
        const R=window.__sizeup.Recognize,z=window.__sizeup,stage=document.querySelector('#stage').getBoundingClientRect();
        const ops=R.ops;
        const inside=(x,y)=>ops.some(o=>Math.abs(x-o.x)<o.w/2+8&&Math.abs(y-o.y)<o.h/2+8);
        const W=z.A.B.W,H=z.A.B.H;
        for(let y=H*0.45;y<H*0.7;y+=16)for(let x=W*0.15;x<W*0.4;x+=16){
          if(inside(x,y))continue;
          const c=z.sceneToClient(x,y);
          if(c.x>stage.x+40&&c.x<stage.x+stage.width-40&&c.y>stage.y+40&&c.y<stage.y+stage.height-80)return {x:c.x,y:c.y,sx:x,sy:y};
        }
        return null;
      });
      ok(!!empty,tag('found an empty point for Add'));
      const n0=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
      if(empty){
        await firePointer(p,[{type:'pointerdown',x:empty.x,y:empty.y},{type:'pointerup',x:empty.x,y:empty.y}]);
      }
      const afterAdd=await p.evaluate(()=>({n:window.__sizeup.Recognize.ops.length,add:window.__sizeup.Recognize.add,sel:window.__sizeup.Recognize.REC.sel,state:window.__sizeup.Recognize.inputState()}));
      ok(afterAdd.n===n0+1,tag('tap in Add mode after zoom buttons adds a box'));
      ok(afterAdd.add===false,tag('Add mode turns off after the tap'));
      ok(afterAdd.state.pts===0&&!afterAdd.state.g,tag('idle after Add tap'));
      await p.close();
    }

    sec(name+' select keeps the same DOM node, then drag moves it');
    {
      const p=await boot(br);
      const r=await p.evaluate(()=>{
        const el=document.querySelector('.reco:not(.draft)');
        const b=el.getBoundingClientRect();
        const x=b.left+b.width/2,y=b.top+b.height/2;
        const before=el;
        const ev=new PointerEvent('pointerdown',{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:1,pointerType:'mouse',isPrimary:true,buttons:1});
        (document.elementFromPoint(x,y)||el).dispatchEvent(ev);
        const after=document.querySelector('.reco.sel');
        const same=after===before;
        const i=+before.dataset.i;
        const ox=window.__sizeup.Recognize.ops[i].x,oy=window.__sizeup.Recognize.ops[i].y;
        window.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,cancelable:true,clientX:x+36,clientY:y+20,pointerId:1,pointerType:'mouse',isPrimary:true,buttons:1}));
        const mid=window.__sizeup.Recognize.ops[i];
        const still=document.querySelector('.reco.sel')===before;
        window.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,clientX:x+36,clientY:y+20,pointerId:1,pointerType:'mouse',isPrimary:true,buttons:0}));
        const end=window.__sizeup.Recognize.ops[i];
        return {same,still,i,ox,oy,mx:mid.x,my:mid.y,ex:end.x,ey:end.y,sel:window.__sizeup.Recognize.REC.sel,state:window.__sizeup.Recognize.inputState()};
      });
      ok(r.same,tag('selecting a box does not replace its DOM node'));
      ok(r.still,tag('the same node stays selected while dragging'));
      ok(r.sel===r.i,tag('selection stays on the dragged box'));
      ok(Math.abs(r.ex-r.ox)>4||Math.abs(r.ey-r.oy)>4,tag('dragging a box moves it'));
      ok(r.state.pts===0&&!r.state.g,tag('idle after box drag'));
      await p.close();
    }

    sec(name+' Add mode tap & drag at fit and when zoomed');
    {
      const p=await boot(br);
      await p.click('#recZfit');
      await enterAdd(p);
      const spot=await p.evaluate(()=>{
        const R=window.__sizeup.Recognize,z=window.__sizeup,stage=document.querySelector('#stage').getBoundingClientRect();
        const ops=R.ops;
        const inside=(x,y)=>ops.some(o=>Math.abs(x-o.x)<o.w/2+10&&Math.abs(y-o.y)<o.h/2+10);
        const W=z.A.B.W,H=z.A.B.H;
        for(let y=H*0.48;y<H*0.72;y+=18)for(let x=W*0.12;x<W*0.45;x+=18){
          if(inside(x,y))continue;
          const c=z.sceneToClient(x,y);
          if(c.x>stage.x+30&&c.x<stage.x+stage.width-30&&c.y>stage.y+30&&c.y<stage.y+stage.height-90)return {x:c.x,y:c.y};
        }
        return null;
      });
      ok(!!spot,tag('empty fit-spot for Add'));
      const n0=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
      if(spot){
        await firePointer(p,[{type:'pointerdown',x:spot.x,y:spot.y},{type:'pointerup',x:spot.x,y:spot.y}]);
      }
      const tap=await p.evaluate(()=>({n:window.__sizeup.Recognize.ops.length,add:window.__sizeup.Recognize.add,sel:window.__sizeup.Recognize.REC.sel}));
      ok(tap.n===n0+1,tag('Add tap at fit places a box'));
      ok(!tap.add,tag('Add tap at fit leaves Add mode'));

      await enterAdd(p);
      const dragFrom=await p.evaluate(()=>{
        const stage=document.querySelector('#stage').getBoundingClientRect();
        const zctl=document.querySelector('#recZctl')&&document.querySelector('#recZctl').getBoundingClientRect();
        const tabs=document.querySelector('#sideTabs')&&document.querySelector('#sideTabs').getBoundingClientRect();
        const blocked=(x,y,w,h)=>{
          const hit=r=>r&&!(x+w<r.left||x>r.right||y+h<r.top||y>r.bottom);
          if(hit(zctl)||hit(tabs))return true;
          for(const [px,py] of [[x,y],[x+w,y+h],[x+w/2,y+h/2],[x+w,y],[x,y+h]]){
            const el=document.elementFromPoint(px,py);
            if(el&&el.closest&&(el.closest('.reco')||el.closest('.recknob')||el.closest('#recZctl')||el.closest('#sideTabs')||el.closest('.recbar')))return true;
          }
          return false;
        };
        const minW=56,minH=44;
        const x0=stage.x+16,y0=stage.y+40,x1=stage.x+stage.width-16,y1=stage.y+stage.height-90;
        for(let y=y0;y+minH<y1;y+=10)for(let x=x0;x+minW<x1;x+=10){
          if(!blocked(x,y,minW,minH))return {x,y,x2:x+minW,y2:y+minH};
        }
        return null;
      });
      ok(!!dragFrom,tag('empty fit-spot for Add drag'));
      const n1=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
      if(dragFrom){
        const loupe=await p.evaluate(({x,y,x2,y2})=>{
          const layer=document.querySelector('#recLayer');
          layer.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:1,pointerType:'mouse',isPrimary:true,buttons:1}));
          window.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,cancelable:true,clientX:x2,clientY:y2,pointerId:1,pointerType:'mouse',isPrimary:true,buttons:1}));
          const on=document.querySelector('#recLoupe')&&document.querySelector('#recLoupe').classList.contains('on');
          const draft=!!document.querySelector('.reco.draft');
          window.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,clientX:x2,clientY:y2,pointerId:1,pointerType:'mouse',isPrimary:true,buttons:0}));
          return {on,draft};
        },dragFrom);
        ok(loupe.on||loupe.draft,tag('Add drag at fit shows a loupe or draft box'));
      }
      const afterDrag=await p.evaluate(()=>{
        const ops=window.__sizeup.Recognize.ops;
        const last=ops[ops.length-1];
        return {n:ops.length,drawn:!!(last&&last.drawn),w:last&&last.w,h:last&&last.h,add:window.__sizeup.Recognize.add,state:window.__sizeup.Recognize.inputState()};
      });
      ok(afterDrag.n===n1+1,tag('Add drag at fit commits a box'));
      ok(afterDrag.drawn&&afterDrag.w>8&&afterDrag.h>8,tag('Add drag at fit keeps the drawn size'));
      ok(!afterDrag.add&&afterDrag.state.pts===0,tag('idle after Add drag at fit'));

      await p.evaluate(()=>window.__sizeup.Recognize.setView({zoom:2.4}));
      await p.waitForTimeout(80);
      await enterAdd(p);
      const zspot=await p.evaluate(()=>{
        const R=window.__sizeup.Recognize,z=window.__sizeup,stage=document.querySelector('#stage').getBoundingClientRect();
        const ops=R.ops;
        const inside=(x,y)=>ops.some(o=>Math.abs(x-o.x)<o.w/2+10&&Math.abs(y-o.y)<o.h/2+10);
        const W=z.A.B.W,H=z.A.B.H;
        for(let y=0;y<H;y+=20)for(let x=0;x<W;x+=20){
          if(inside(x,y))continue;
          const c=z.sceneToClient(x,y);
          if(c.x>stage.x+30&&c.x<stage.x+stage.width-30&&c.y>stage.y+30&&c.y<stage.y+stage.height-90)return {x:c.x,y:c.y};
        }
        return null;
      });
      const n2=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
      if(zspot){
        await firePointer(p,[{type:'pointerdown',x:zspot.x,y:zspot.y},{type:'pointerup',x:zspot.x,y:zspot.y}]);
      }
      const ztap=await p.evaluate(()=>({n:window.__sizeup.Recognize.ops.length,add:window.__sizeup.Recognize.add,state:window.__sizeup.Recognize.inputState()}));
      ok(zspot&&ztap.n===n2+1,tag('Add tap when zoomed places a box'));
      ok(!ztap.add&&ztap.state.pts===0,tag('idle after Add tap when zoomed'));

      await enterAdd(p);
      const zdrag=await p.evaluate(()=>{
        const R=window.__sizeup.Recognize,z=window.__sizeup,stage=document.querySelector('#stage').getBoundingClientRect();
        const ops=R.ops;
        const inside=(x,y)=>ops.some(o=>Math.abs(x-o.x)<o.w/2+12&&Math.abs(y-o.y)<o.h/2+12);
        const W=z.A.B.W,H=z.A.B.H;
        for(let y=0;y<H;y+=24)for(let x=0;x<W;x+=24){
          const c=z.sceneToClient(x,y),c2={x:c.x+50,y:c.y+40};
          const s2=z.clientToScene(c2.x,c2.y);
          if(inside(x,y)||inside(s2.x,s2.y))continue;
          if(c.x>stage.x+20&&c2.x<stage.x+stage.width-20&&c.y>stage.y+20&&c2.y<stage.y+stage.height-90)return {x:c.x,y:c.y,x2:c2.x,y2:c2.y};
        }
        return null;
      });
      const n3=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
      if(zdrag){
        await p.evaluate(({x,y,x2,y2})=>{
          const layer=document.querySelector('#recLayer');
          layer.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:1,pointerType:'mouse',isPrimary:true,buttons:1}));
          window.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,cancelable:true,clientX:x2,clientY:y2,pointerId:1,pointerType:'mouse',isPrimary:true,buttons:1}));
          window.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,clientX:x2,clientY:y2,pointerId:1,pointerType:'mouse',isPrimary:true,buttons:0}));
        },zdrag);
      }
      const zd=await p.evaluate(()=>{
        const ops=window.__sizeup.Recognize.ops;const last=ops[ops.length-1];
        return {n:ops.length,drawn:!!(last&&last.drawn),w:last&&last.w,state:window.__sizeup.Recognize.inputState()};
      });
      ok(zdrag&&zd.n===n3+1&&zd.drawn,tag('Add drag when zoomed commits a drawn box'));
      ok(zd.state.pts===0&&!zd.state.g,tag('idle after Add drag when zoomed'));
      await p.close();
    }

    sec(name+' eave & grade drag at fit and when zoomed');
    {
      const p=await boot(br);
      await p.click('#recZfit');
      const before=await p.evaluate(()=>({eave:window.__sizeup.Recognize.REC.eave,grade:window.__sizeup.Recognize.REC.grade}));
      const kn=await p.evaluate(()=>{
        const e=document.querySelector('.recline[data-line=eave] .recknob').getBoundingClientRect();
        const g=document.querySelector('.recline.grade .recknob').getBoundingClientRect();
        return {ex:e.left+e.width/2,ey:e.top+e.height/2,gx:g.left+g.width/2,gy:g.top+g.height/2};
      });
      await firePointer(p,[{type:'pointerdown',x:kn.ex,y:kn.ey,target:'.recline[data-line=eave] .recknob'},{type:'pointermove',x:kn.ex,y:kn.ey+30},{type:'pointerup',x:kn.ex,y:kn.ey+30}]);
      await firePointer(p,[{type:'pointerdown',x:kn.gx,y:kn.gy,target:'.recline.grade .recknob'},{type:'pointermove',x:kn.gx,y:kn.gy-30},{type:'pointerup',x:kn.gx,y:kn.gy-30}]);
      const mid=await p.evaluate(()=>({eave:window.__sizeup.Recognize.REC.eave,grade:window.__sizeup.Recognize.REC.grade,state:window.__sizeup.Recognize.inputState()}));
      ok(mid.eave>before.eave+5,tag('eave handle moves down at fit ( '+before.eave+' → '+mid.eave+' )'));
      ok(mid.grade<before.grade-5,tag('grade handle moves up at fit ( '+before.grade+' → '+mid.grade+' )'));
      ok(mid.state.pts===0&&!mid.state.g,tag('idle after eave/grade drag at fit'));

      await p.evaluate(()=>window.__sizeup.Recognize.setView({zoom:2.3}));
      await p.waitForTimeout(80);
      const beforeZ=await p.evaluate(()=>({eave:window.__sizeup.Recognize.REC.eave,grade:window.__sizeup.Recognize.REC.grade}));
      const knZ=await p.evaluate(()=>{
        const e=document.querySelector('.recline[data-line=eave] .recknob').getBoundingClientRect();
        const g=document.querySelector('.recline.grade .recknob').getBoundingClientRect();
        return {ex:e.left+e.width/2,ey:e.top+e.height/2,gx:g.left+g.width/2,gy:g.top+g.height/2,
          eOn:e.width>0&&e.top>0&&e.bottom<844,gOn:g.width>0&&g.top>0&&g.bottom<844};
      });
      if(knZ.eOn){
        await firePointer(p,[{type:'pointerdown',x:knZ.ex,y:knZ.ey,target:'.recline[data-line=eave] .recknob'},{type:'pointermove',x:knZ.ex,y:knZ.ey+24},{type:'pointerup',x:knZ.ex,y:knZ.ey+24}]);
      }
      if(knZ.gOn){
        await firePointer(p,[{type:'pointerdown',x:knZ.gx,y:knZ.gy,target:'.recline.grade .recknob'},{type:'pointermove',x:knZ.gx,y:knZ.gy-24},{type:'pointerup',x:knZ.gx,y:knZ.gy-24}]);
      }
      const afterZ=await p.evaluate(()=>({eave:window.__sizeup.Recognize.REC.eave,grade:window.__sizeup.Recognize.REC.grade,state:window.__sizeup.Recognize.inputState()}));
      if(knZ.eOn)ok(afterZ.eave>beforeZ.eave+2,tag('eave handle moves when zoomed'));
      else ok(true,tag('eave handle off-screen when zoomed (skipped drag)'));
      if(knZ.gOn)ok(afterZ.grade<beforeZ.grade-2,tag('grade handle moves when zoomed'));
      else ok(true,tag('grade handle off-screen when zoomed (skipped drag)'));
      ok(afterZ.state.pts===0&&!afterZ.state.g,tag('idle after eave/grade drag when zoomed'));
      await p.close();
    }

    sec(name+' TouchEvent pinch, lift one finger then the other, then a single-finger tap — no ghost pointer');
    {
      const p=await boot(br);
      const mid=await p.evaluate(()=>{
        const s=document.querySelector('#stage').getBoundingClientRect();
        return {x:s.left+s.width/2,y:s.top+s.height*0.45};
      });
      const z0=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
      const pinch=await p.evaluate(({x,y,z0})=>{
        const T=window.__szTouch;
        const log=[];
        const snap=s=>log.push(Object.assign({s},window.__sizeup.Recognize.inputState(),{zoom:window.__sizeup.Recognize.view().zoom}));
        const pts=d=>[{id:1,x:x-d/2,y},{id:2,x:x+d/2,y}];
        T.fire('touchstart',pts(80),pts(80)); snap('2down');
        T.fire('touchmove',pts(160)); snap('spread');
        T.fire('touchmove',pts(100)); snap('pinch');
        const mid=pts(100);
        T.fire('touchend',[mid[1]],[mid[0]]); snap('lift1');
        T.fire('touchend',[],[mid[1]]); snap('lift2');
        return {log,z0};
      },{x:mid.x,y:mid.y,z0});
      const spread=pinch.log.find(s=>s.s==='spread');
      const lift1=pinch.log.find(s=>s.s==='lift1');
      const lift2=pinch.log.find(s=>s.s==='lift2');
      ok(spread&&spread.fingers===2&&spread.g==='pinch',tag('two fingers down starts a pinch (fingers='+(spread&&spread.fingers)+', g='+(spread&&spread.g)+')'));
      ok(spread&&spread.zoom>z0+0.15,tag('spreading fingers zooms in ('+z0+' → '+(spread&&spread.zoom)+')'));
      ok(lift1&&lift1.fingers===1,tag('after lifting 1 finger, e.touches reports 1'));
      ok(lift2&&lift2.fingers===0&&lift2.pts===0&&!lift2.g&&!lift2.touching,tag('after lifting both fingers, input is idle (pts='+(lift2&&lift2.pts)+', g='+(lift2&&lift2.g)+', touching='+(lift2&&lift2.touching)+')'));
      const zLift=lift2&&lift2.zoom;
      ok(zLift>z0,tag('zoom stays after finger lift (no snap-back)'));

      const box=await p.evaluate(()=>{
        const s=document.querySelector('#stage').getBoundingClientRect();
        const x0=s.left+12,x1=Math.min(s.right,390)-12,y0=s.top+12,y1=Math.min(s.bottom,844)-12;
        for(const el of document.querySelectorAll('.reco:not(.draft)')){
          const r=el.getBoundingClientRect();
          const l=Math.max(r.left,x0),t=Math.max(r.top,y0),rg=Math.min(r.right,x1),b=Math.min(r.bottom,y1);
          if(rg-l>20&&b-t>20){
            return {x:(l+rg)/2,y:(t+b)/2,i:+el.dataset.i};
          }
        }
        return null;
      });
      ok(!!box,tag('a box is still tappable on screen after pinch'));
      const zBeforeTap=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
      const tapped=await p.evaluate(({x,y,i})=>{
        const el=document.querySelector('.reco[data-i="'+i+'"]')||document.elementFromPoint(x,y);
        window.__szTouch.tap(x,y,el);
        return {sel:window.__sizeup.Recognize.REC.sel,state:window.__sizeup.Recognize.inputState(),zoom:window.__sizeup.Recognize.view().zoom,g:window.__sizeup.Recognize.REC.g&&window.__sizeup.Recognize.REC.g.kind};
      },box);
      ok(tapped.state.pts===0&&!tapped.state.g&&!tapped.state.touching,tag('single-finger tap after pinch is not treated as a 2nd pinch (state='+JSON.stringify(tapped.state)+')'));
      ok(tapped.sel===box.i,tag('single-finger tap after pinch selects the box (sel='+tapped.sel+' expected '+box.i+')'));
      ok(Math.abs(tapped.zoom-zBeforeTap)<0.05,tag('tap after pinch does not change zoom'));
      await p.close();
    }

    sec(name+' one-finger pan when zoomed tracks the finger 1:1, no jump on lift');
    {
      const p=await boot(br);
      await p.evaluate(()=>window.__sizeup.Recognize.setView({zoom:2.5}));
      await p.waitForTimeout(80);
      const pan=await p.evaluate(()=>{
        const s=document.querySelector('#stage').getBoundingClientRect();
        const x=s.left+s.width/2,y=s.top+s.height*0.55;
        // start on empty photo (not a box) so we pan
        const hit=document.elementFromPoint(x,y);
        if(hit&&hit.closest&&hit.closest('.reco')){
          // nudge down until empty
        }
        let px=x,py=y;
        for(let i=0;i<8;i++){
          const el=document.elementFromPoint(px,py);
          if(!(el&&el.closest&&el.closest('.reco')))break;
          py+=18;
        }
        const before=window.__sizeup.Recognize.view();
        const V=window.__sizeup.Recognize.view();
        const sc=V.rect.w/(window.__sizeup.A.B.W);
        const layer=document.querySelector('#recLayer');
        const dx=40,dy=24;
        layer.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,clientX:px,clientY:py,pointerId:1,pointerType:'mouse',isPrimary:true,buttons:1}));
        window.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,cancelable:true,clientX:px+dx,clientY:py+dy,pointerId:1,pointerType:'mouse',isPrimary:true,buttons:1}));
        const mid=window.__sizeup.Recognize.view();
        window.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,clientX:px+dx,clientY:py+dy,pointerId:1,pointerType:'mouse',isPrimary:true,buttons:0}));
        const end=window.__sizeup.Recognize.view();
        return {before,mid,end,sc,expectCx:before.cx-dx/sc,expectCy:before.cy-dy/sc,state:window.__sizeup.Recognize.inputState()};
      });
      ok(Math.abs(pan.mid.cx-pan.expectCx)<3&&Math.abs(pan.mid.cy-pan.expectCy)<3,tag('1-finger pan tracks 1:1 (cx '+pan.mid.cx+' vs '+pan.expectCx+')'));
      ok(Math.abs(pan.end.cx-pan.mid.cx)<0.5&&Math.abs(pan.end.cy-pan.mid.cy)<0.5,tag('pan does not jump on finger lift'));
      ok(Math.abs(pan.end.zoom-pan.before.zoom)<0.01,tag('pan does not change zoom'));
      ok(pan.state.pts===0&&!pan.state.g,tag('idle after pan'));
      await p.close();
    }


    sec(name+' Fire origin: Check openings -> Looks right -> real touch sets the fire room');
    {
      const p=await boot(br);
      const cdp=hasCdp?await p.context().newCDPSession(p):null;
      await p.click('#recGo');
      await p.waitForTimeout(200);
      const pre=await originState(p);
      ok(pre.mode==='fire'&&/Fire origin/i.test(pre.title||''),tag('Looks right opens Fire origin (mode='+pre.mode+', title='+pre.title+')'));
      ok(!pre.originSet&&!pre.toDialOn,tag('fire room is not set yet; Continue is disabled'));
      await p.evaluate(()=>window.__sizeup.Recognize.fit&&window.__sizeup.Recognize.fit());
      await p.waitForTimeout(80);
      const spot=await originSpot(p);
      ok(!!spot,tag('found a room on the photo to tap at fit'));
      if(spot)await realTap(p,cdp,spot.x,spot.y);
      await p.waitForTimeout(120);
      const after=await originState(p);
      ok(after.originSet,tag('a real touch at fit sets the fire origin (originSet='+after.originSet+', origin='+after.origin+')'));
      ok(!!after.origin,tag('a fire room is selected ('+(after.room||after.origin)+')'));
      ok(!!after.pt,tag('the origin marker is stored at the tap'));
      ok(after.toDialOn,tag('Continue / to Conditions is enabled after the tap'));
      await p.click('#recGo');
      await p.waitForTimeout(200);
      const cond=await originState(p);
      ok(cond.screen===3,tag('Continue proceeds to Conditions (screen='+cond.screen+')'));
      await p.close();
    }

    sec(name+' Fire origin: tap still works when zoomed; pinch and pan still work');
    {
      const p=await boot(br);
      const cdp=hasCdp?await p.context().newCDPSession(p):null;
      await p.click('#recGo');
      await p.waitForTimeout(200);
      await p.evaluate(()=>window.__sizeup.Recognize.setView({zoom:2.3}));
      await p.waitForTimeout(100);
      const z0=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
      ok(z0>1.5,tag('Fire origin is zoomed (z='+z0+')'));
      const pre=await originState(p);
      ok(!pre.originSet,tag('origin not set before the zoomed tap'));
      const spot=await originSpot(p);
      ok(!!spot,tag('found a room on the zoomed photo'));
      if(spot)await realTap(p,cdp,spot.x,spot.y);
      await p.waitForTimeout(120);
      const after=await originState(p);
      ok(after.originSet&&after.origin,tag('zoomed tap sets the fire room ('+(after.room||after.origin)+')'));
      ok(after.toDialOn,tag('Continue is enabled after the zoomed tap'));
      const zAfterTap=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
      ok(Math.abs(zAfterTap-z0)<0.05,tag('setting the origin does not change zoom'));

      // pinch still works when zoomed in fire mode
      const mid=await p.evaluate(()=>{
        const s=document.querySelector('#stage').getBoundingClientRect();
        return {x:s.left+s.width/2,y:s.top+s.height*0.45};
      });
      if(cdp){
        const pts=d=>[{x:mid.x-d/2,y:mid.y,id:1,radiusX:8,radiusY:8,force:1},{x:mid.x+d/2,y:mid.y,id:2,radiusX:8,radiusY:8,force:1}];
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pts(80)});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pts(140)});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }else{
        await p.evaluate(({x,y})=>window.__szTouch.pinch(x,y,80,140,5),mid);
      }
      await p.waitForTimeout(80);
      const zPinch=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
      ok(zPinch>zAfterTap+0.1,tag('two-finger pinch still zooms on Fire origin ('+zAfterTap+' → '+zPinch+')'));
      const originHeld=await originState(p);
      ok(originHeld.originSet&&originHeld.origin===after.origin,tag('pinch does not clear the fire room'));

      // one-finger pan when zoomed
      const pan=await p.evaluate(()=>{
        const s=document.querySelector('#stage').getBoundingClientRect();
        let x=s.left+s.width*0.55,y=s.top+s.height*0.6;
        const before=window.__sizeup.Recognize.view();
        const T=window.__szTouch;
        T.fire('touchstart',[{id:4,x,y}],[{id:4,x,y}]);
        T.fire('touchmove',[{id:4,x:x+36,y:y+20}]);
        const mid=window.__sizeup.Recognize.view();
        T.fire('touchend',[],[{id:4,x:x+36,y:y+20}]);
        const end=window.__sizeup.Recognize.view();
        const sc=before.rect.w/(window.__sizeup.A.B.W);
        return {before,mid,end,sc,expectCx:before.cx-36/sc};
      });
      ok(Math.abs(pan.mid.cx-pan.expectCx)<8,tag('one-finger pan still moves the zoomed Fire origin photo'));
      ok(Math.abs(pan.end.zoom-pan.mid.zoom)<0.05,tag('pan does not change zoom on Fire origin'));
      await p.close();
    }

    sec(name+' sample building: tap where the fire starts');
    {
      const p=await br.newPage(VP);
      p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
      await p.goto(URL,{waitUntil:'domcontentloaded',timeout:60000});
      await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready,{timeout:30000});
      await p.locator('.sample[data-sample="house"]').click();
      await p.evaluate(()=>{const z=window.__sizeup;z.A.maxScreen=Math.max(z.A.maxScreen,2);z.show(2);});
      await p.waitForTimeout(250);
      const pre=await originState(p);
      ok((pre.title||'').match(/Fire origin/i)||pre.screen===2,tag('sample house is on Fire origin (title='+pre.title+')'));
      ok(!pre.mode,tag('sample house does not enter Check openings'));
      ok(!pre.originSet,tag('sample house fire room is not set yet'));
      const spot=await originSpot(p);
      ok(!!spot,tag('found a room on the sample house photo'));
      const cdp=hasCdp?await p.context().newCDPSession(p):null;
      if(spot)await realTap(p,cdp,spot.x,spot.y);
      await p.waitForTimeout(150);
      const after=await originState(p);
      ok(after.originSet&&after.origin,tag('a real touch on the sample house sets the fire room ('+(after.room||after.origin)+')'));
      ok(!!after.pt,tag('sample house origin marker is stored'));
      ok(after.toDialOn,tag('sample house can proceed to Conditions'));
      await p.click('#toDial');
      await p.waitForTimeout(200);
      const cond=await originState(p);
      ok(cond.screen===3,tag('sample house proceeds to Conditions (screen='+cond.screen+')'));
      await p.close();
    }

    if(hasCdp){
      sec(name+' CDP real-touch pinch then tap (no ghost)');
      {
        const p=await boot(br);
        const cdp=await p.context().newCDPSession(p);
        const mid=await p.evaluate(()=>{
          const s=document.querySelector('#stage').getBoundingClientRect();
          return {x:s.left+s.width/2,y:s.top+s.height*0.42};
        });
        const z0=await p.evaluate(()=>window.__sizeup.Recognize.view().zoom);
        const pts=d=>[
          {x:mid.x-d/2,y:mid.y,id:1,radiusX:8,radiusY:8,force:1},
          {x:mid.x+d/2,y:mid.y,id:2,radiusX:8,radiusY:8,force:1}
        ];
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pts(70)});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pts(150)});
        const midState=await p.evaluate(()=>Object.assign({zoom:window.__sizeup.Recognize.view().zoom},window.__sizeup.Recognize.inputState()));
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[pts(150)[1]]});
        const one=await p.evaluate(()=>window.__sizeup.Recognize.inputState());
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        const idle=await p.evaluate(()=>Object.assign({zoom:window.__sizeup.Recognize.view().zoom},window.__sizeup.Recognize.inputState()));
        ok(midState.fingers===2||midState.g==='pinch'||midState.zoom>z0+0.1,tag('CDP two-finger spread is a pinch (z '+z0+' → '+midState.zoom+', g='+midState.g+', fingers='+midState.fingers+')'));
        ok(idle.pts===0&&!idle.g&&!idle.touching,tag('CDP pinch ends idle (state='+JSON.stringify(idle)+')'));
        ok(idle.zoom>z0,tag('CDP pinch zoom stays after lift'));

        const box=await p.evaluate(()=>{
          const s=document.querySelector('#stage').getBoundingClientRect();
          const x0=s.left+12,x1=Math.min(s.right,390)-12,y0=s.top+12,y1=Math.min(s.bottom,844)-12;
          for(const el of document.querySelectorAll('.reco:not(.draft)')){
            const r=el.getBoundingClientRect();
            const l=Math.max(r.left,x0),t=Math.max(r.top,y0),rg=Math.min(r.right,x1),b=Math.min(r.bottom,y1);
            if(rg-l>20&&b-t>20){
              const x=(l+rg)/2,y=(t+b)/2;
              const hit=document.elementFromPoint(x,y);
              const reco=hit&&hit.closest&&hit.closest('.reco');
              return {x,y,i:+el.dataset.i,hit:!!reco,hitI:reco&&+reco.dataset.i};
            }
          }
          return null;
        });
        ok(!!box&&box.hit,tag('a box is still tappable on screen after CDP pinch ('+JSON.stringify(box)+')'));
        if(box){
          await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x,y:box.y,id:3,radiusX:8,radiusY:8,force:1}]});
          await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        }
        const tap=await p.evaluate(()=>({sel:window.__sizeup.Recognize.REC.sel,state:window.__sizeup.Recognize.inputState()}));
        ok(box&&tap.sel===box.i,tag('CDP single-finger tap after pinch selects the box (sel='+tap.sel+' expected '+(box&&box.i)+')'));
        ok(tap.state.pts===0&&!tap.state.g,tag('idle after CDP tap'));
        await p.close();
      }
    }
  }

  const chromeLaunch=()=>chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  await withBrowser('chromium',chromeLaunch,true,runFor);
  if(useWebkit){
    await withBrowser('webkit',()=>webkit.launch(),false,runFor);
  }else{
    console.log('# webkit skipped (browser not launchable)');
  }

  await new Promise(r=>srv.close(r));
  console.log((useWebkit?'webkit tested':'webkit not tested')+`; ${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
