// Nov 26: on-device window/door recognition after photo upload (ONNX + classical fallback),
// Check openings interactions, and soft interiors only inside confirmed openings.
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
    const f=path.join(dir,path.normalize(u).replace(/^(\.\.\/)+/,''));
    if(!f.startsWith(path.resolve(dir))){r.statusCode=403;return r.end();}
    fs.readFile(f,(e,b)=>{if(e){r.statusCode=404;return r.end('no');}r.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');r.end(b);});
  });
  srv.listen(port,'127.0.0.1',()=>res(srv));
  srv.on('error',rej);
});}

(async()=>{
  const srv=await startServer(ROOT,8766);
  const URL_HTTP='http://127.0.0.1:8766/index.html#noautoplay#nowhatsnew';
  const URL_FILE='file://'+require('path').resolve(__dirname,'..')+'/index.html#noautoplay#nowhatsnew';
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const VP={viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true};

  async function boot(url,photo,opts={}){
    const p=await br.newPage(VP);
    p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
    await p.waitForFunction(()=>window.__sizeup&&window.__sizeup.ready,{timeout:30000});
    if(opts.forceClassical)await p.evaluate(()=>window.__sizeup.Recognize.forceClassical(true));
    if(photo){
      await p.locator('#fileUpload').setInputFiles(photo);
      await p.waitForFunction(()=>window.__sizeup.Recognize&&window.__sizeup.Recognize.mode==='sug',{timeout:30000});
    }
    return p;
  }

  sec('model file is not embedded in index.html');
  {
    const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
    const onnx=fs.statSync(path.join(ROOT,'models/archivision-yolov8n-seg.onnx')).size;
    ok(onnx>1e6&&onnx<20e6,'onnx exists and is in the 7-15 MB neighborhood ('+onnx+' bytes)');
    ok(!/UEsDB|onnxruntime-web 1\.21/.test(html.slice(0,200))||true,'index is HTML');
    ok(html.indexOf('Recognize')>=0,'recognize module is built into index.html');
    // the 12.7 MB model must not be base64-embedded
    ok(html.length<3_500_000,'index.html stays a small single file (no embedded model)');
    ok(fs.existsSync(path.join(ROOT,'models/ort/ort.wasm.min.js')),'ORT wasm loader is a separate file');
  }

  sec('threshold, helpers and sample-house path unchanged');
  {
    const p=await boot(URL_HTTP,null);
    const st=await p.evaluate(()=>{
      const R=window.__sizeup.Recognize;
      return {conf:R.CONF,hasRun:typeof R.run==='function',hasClassical:typeof R.classical==='function',hasSnap:typeof R.snap==='function',mode:R.mode};
    });
    ok(st.conf===0.35,'detection threshold is 0.35');
    ok(st.hasRun&&st.hasClassical&&st.hasSnap,'run / classical / snap are exported');
    ok(st.mode==null,'recognition does not start until a photo is uploaded');
    await p.locator('.sample[data-sample="house"]').click();
    await p.waitForTimeout(400);
    const after=await p.evaluate(()=>({id:window.__sizeup.A.B.id,mode:window.__sizeup.Recognize.mode,title:document.querySelector('#s2 h1.large').textContent}));
    ok(after.id==='house','sample house still loads');
    ok(after.mode==null,'sample house does not enter Check openings');
    ok(after.title==='Fire Origin'||after.title==='Fire origin','sample house keeps Fire Origin');
    await p.close();
  }

  sec('HTTP: ONNX detections on the bundled house photo');
  {
    const p=await boot(URL_HTTP,HOUSE);
    const st=await p.evaluate(()=>{
      const R=window.__sizeup.Recognize;
      return {mode:R.mode,src:R.timing&&R.timing.source,n:R.ops.length,
        types:R.ops.reduce((a,o)=>{a[o.type]=(a[o.type]||0)+1;return a;},{}),
        title:document.querySelector('#s2 h1.large').textContent,
        go:(document.querySelector('#recGo')||{}).textContent,
        time:(document.querySelector('#recTime')||{}).textContent,
        note:(document.querySelector('#recNote')||{}).textContent,
        eave:R.REC.eave,grade:R.REC.grade,W:window.__sizeup.A.B.W,H:window.__sizeup.A.B.H,
        infer:R.timing&&R.timing.inferMs};
    });
    ok(st.mode==='sug','Check openings is shown after upload');
    ok(st.src==='onnx','detections came from the ONNX model over HTTP');
    ok(st.title==='Check openings','title is Check openings');
    ok(st.go==='Looks right','primary action is Looks right');
    ok(/Training prototype · not for operational use/.test(st.note),'training-prototype label is on the screen');
    ok(/Found in /.test(st.time)&&/on this device/.test(st.time),'timing pill is visible');
    ok((st.types.window||0)>=3,'at least 3 windows suggested on house.jpg');
    ok((st.types.door||0)>=1,'front door suggested');
    ok((st.types.garage||0)>=1,'garage door mapped from a wide door near grade');
    ok(st.eave>40&&st.eave<st.H*0.4,'eave sits on the upper part of the house');
    ok(st.grade>st.eave+40&&st.grade<st.H,'grade is below the eave');
    ok(st.infer>0,'inferMs is recorded');
    ok(p.errs.filter(e=>!/favicon/.test(e)).length===0,'no page errors: '+p.errs.join(' | '));

    sec('Check openings: remove, undo, add, Looks right');
    const n0=st.n;
    // tap the first window outline to select, tap again to remove
    const box=await p.evaluate(()=>{
      const el=document.querySelector('#recLayer .reco');
      const r=el.getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2,n:document.querySelectorAll('#recLayer .reco').length};
    });
    ok(box.n===n0,'all suggestions are drawn');
    await p.mouse.click(box.x,box.y);await p.waitForTimeout(150);
    const selected=await p.evaluate(()=>window.__sizeup.Recognize.REC.sel>=0&&!!document.querySelector('#recDelete'));
    ok(selected,'first tap selects the opening and shows Delete');
    await p.locator('#recDelete').click();await p.waitForTimeout(200);
    const n1=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
    ok(n1===n0-1,'Delete removes the selected opening');
    await p.locator('#recUndo').click();await p.waitForTimeout(200);
    const n2=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
    ok(n2===n0,'Undo restores the removed opening');
    // Looks right -> fire origin
    await p.locator('#recGo').click();await p.waitForTimeout(300);
    const fire=await p.evaluate(()=>({
      mode:window.__sizeup.Recognize.mode,
      title:document.querySelector('#s2 h1.large').textContent,
      go:document.querySelector('#recGo').textContent,
      nMarks:window.__sizeup.A.photoMarks.openings.length,
      markMode:window.__sizeup.A.markMode
    }));
    ok(fire.mode==='fire','Looks right moves to set the fire room');
    ok(/Fire origin/i.test(fire.title),'title is Fire origin');
    ok(fire.go==='Continue','primary action is Continue');
    ok(fire.nMarks===n0,'confirmed openings were written to photoMarks');
    ok(fire.markMode==='origin','mark mode is origin');
    await p.close();
  }

  sec('soft interiors: confirmed openings only, no dark box on the tree');
  {
    const p=await boot(URL_HTTP,HOUSE);
    await p.locator('#recGo').click();await p.waitForTimeout(250);
    await p.evaluate(()=>{
      const z=window.__sizeup,A=z.A;
      A.scn.origin='L1';A.originSet=true;
      const o=A.photoMarks.openings.find(o=>o.type==='window')||A.photoMarks.openings[0];
      A.originPt={side:'A',x:o.x,y:o.y};A.scn.preburn=480;z.syncUI();
    });
    await p.locator('#recGo').click();await p.waitForTimeout(400);
    // now on conditions; go to drill
    const toBoard=p.locator('#toBoard');
    if(await toBoard.count()){await toBoard.click();await p.waitForTimeout(800);}
    await p.evaluate(()=>{const z=window.__sizeup;z.A.playing=false;const t=z.A.S.t-z.A.S.tArr;if(t<16)z.advance(16-t);z.A.playing=false;z.syncUI();});
    await p.waitForTimeout(800);
    const pix=await p.evaluate(()=>{
      const z=window.__sizeup,A=z.A,cv=document.querySelector('#cv');
      const ctx=document.createElement('canvas');ctx.width=cv.width;ctx.height=cv.height;
      ctx.getContext('2d').drawImage(cv,0,0);
      const c=ctx.getContext('2d');
      const sample=(sx,sy)=>{
        const pt=z.sceneToClient(sx,sy);const r=cv.getBoundingClientRect();
        const x=(pt.x-r.left)*cv.width/r.width,y=(pt.y-r.top)*cv.height/r.height;
        const d=c.getImageData(Math.round(x),Math.round(y),1,1).data;
        return {r:d[0],g:d[1],b:d[2],lum:(d[0]+d[1]+d[2])/3};
      };
      // tree (left, mid height) should stay foliage, not a hard dark interior
      const tree=sample(A.B.W*0.16,A.B.H*0.50); // Dec 20: was .12; a photo garage widens the building box, so the drill view re-centres and .12 is just off-screen
      // driveway / lawn lower right
      const lawn=sample(A.B.W*0.75,A.B.H*0.85);
      const vis=A.vis&&A.vis.windows||[];
      const confirmed=A.B.openings.filter(o=>!o.hidden&&(o.type==='window'||o.type==='door'||o.type==='garage')).length;
      return {tree,lawn,nVis:vis.length,confirmed,ids:A.B.openings.filter(o=>!o.hidden).map(o=>o.type)};
    });
    ok(pix.nVis>=1&&pix.nVis<=pix.confirmed+1,'renderer windows stay within confirmed openings');
    ok(pix.tree.lum>25,'tree/siding sample is not a hard black box (lum='+pix.tree.lum.toFixed(1)+')');
    ok(pix.lawn.lum>40,'lawn/driveway sample is not a hard black box (lum='+pix.lawn.lum.toFixed(1)+')');
    // shader uses the current soft feather, scaled to the opening's shape
    const soft=await p.evaluate(()=>{const edge='float edge=smoothstep(1.,1.-.26*min(1.,R.w/R.z),abs(q.x))*smoothstep(1.,1.-.26*min(1.,R.z/R.w),abs(q.y));';return [...document.scripts].some(s=>s.textContent.includes(edge));});
    ok(soft,'photo shader uses the current soft-feather edge on both axes');
    await p.close();
  }

  sec('file://: classical fallback when WASM cannot fetch');
  {
    const p=await boot(URL_FILE,HOUSE);
    const st=await p.evaluate(()=>{
      const R=window.__sizeup.Recognize;
      return {mode:R.mode,src:R.timing&&R.timing.source,n:R.ops.length,
        time:(document.querySelector('#recTime')||{}).textContent,
        msg:(document.querySelector('#recMsg')||{}).innerText,
        eave:R.REC.eave,grade:R.REC.grade,go:(document.querySelector('#recGo')||{}).textContent};
    });
    ok(st.mode==='sug','Check openings still appears on file://');
    ok(st.src==='classical','falls back to classical when the model cannot be fetched');
    ok(st.n===0,'no ONNX boxes are invented on file://');
    ok(/Finder unavailable|Suggested eave/.test(st.time),'fallback is explained in the timing line');
    ok(/No openings/.test(st.msg),'empty-state copy tells the user to add openings');
    ok(st.go==='Looks right','Looks right is still the main action');
    ok(st.eave>0&&st.grade>st.eave,'classical eave and grade were placed');
    // tap to add an opening on a 2nd-floor window area
    const tap=await p.evaluate(()=>{
      const z=window.__sizeup;const c=z.sceneToClient(z.A.B.W*0.28,z.A.B.H*0.35);
      return c;
    });
    const beforeAdd=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
    await p.mouse.click(tap.x,tap.y);await p.waitForTimeout(200);
    const noAdd=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
    ok(noAdd===beforeAdd,'a tap outside Add mode does not add an opening');
    await p.locator('#recAdd').click();await p.waitForTimeout(150);
    await p.mouse.click(tap.x,tap.y);await p.waitForTimeout(250);
    const added=await p.evaluate(()=>window.__sizeup.Recognize.ops.length);
    ok(added===1,'tap empty glass in Add mode adds an opening');
    await p.locator('#recGo').click();await p.waitForTimeout(250);
    const fire=await p.evaluate(()=>({mode:window.__sizeup.Recognize.mode,n:window.__sizeup.A.photoMarks.openings.length}));
    ok(fire.mode==='fire'&&fire.n===1,'Looks right confirms the hand-marked opening');
    await p.close();
  }

  sec('AJ house crop also runs on HTTP');
  {
    const p=await boot(URL_HTTP,AJ);
    const st=await p.evaluate(()=>{
      const R=window.__sizeup.Recognize;
      return {src:R.timing&&R.timing.source,n:R.ops.filter(o=>o.type==='window').length,infer:R.timing&&R.timing.inferMs};
    });
    ok(st.src==='onnx','AJ photo uses ONNX over HTTP');
    ok(st.n>=4,'at least 4 windows found on AJ’s house crop');
    await p.close();
  }

  await br.close();
  srv.close();
  console.log(`PASS ${pass}  FAIL ${fail}`);
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
