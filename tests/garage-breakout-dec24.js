// Dec 24 (Aaron: a closed garage fire "would absolutely break through"). Garage windows and the overhead door fail on their own; house rooms unchanged.
global.window={};const path=require('path'),R=path.resolve(__dirname,'..');const M=require(R+'/src/model.js'),BLD=require(R+'/src/buildings.js');
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m);}};
const cl=()=>JSON.parse(JSON.stringify(BLD.house)),door=cl();door.openings=door.openings.filter(o=>o.zone!=='gar'||o.id==='gd');
const mk=(b,o={},set={})=>M.create(b,{sceneId:'h',origin:'gar',fuel:'modern',preburn:0,openings:{},doors:{},occupant:'none',wind:{dir:'calm',spd:0},glass:'fails',seed:12345,actions:[],tNow:0,companies:M.PRESETS.generic.companies(),settings:{...M.DEF_SET,...set},...o});
const run=(S,n,f)=>{let at=null;for(let i=0;i<n;i++){if(f)f(S,i);M.step(S);if(at==null&&S.o.gd.state==='failed')at=S.t;}return at;};
for(const [n,b] of [['house',BLD.house],['no windows',door]])for(const fuel of ['modern','legacy'])for(const glass of ['fails','hold']){const S=mk(b,{fuel,glass}),at=run(S,2700);ok(at!=null,`${n}/${fuel}/${glass}: the door burns through (${at})`);ok(S.z.gar.flashed&&S.z.gar.q>.5,`${n}/${fuel}/${glass}: the fire is out in the open, not smothered`);
 if(fuel==='modern')ok(at>420&&at<600,`${n}/${glass}: modern contents, door at 7-10 min (${at})`);}
{const S=mk(BLD.house);run(S,240);ok(S.o.gw.state==='closed','garage glass does not go at once (still in at 4:00)');run(S,120);ok(S.o.gw.state==='failed','and is out by 6:00');}
{const a=run(mk(door),1500),b=run(mk(door,{},{garageDoor:600}),2700);ok(b==null||b>a+60,`the setting moves the time (${a} vs ${b})`);}
{const S=mk(door);const at=run(S,1500,(S,i)=>{if(i>=360)S.z.gar.wet=1;});ok(at==null,'water on the garage saves the door');}
{const S=mk(door);run(S,600);const sp=M.lineTimes?1:0;ok(M.openingVis(S).gd.flame>0||M.openingVis(S).gd.smoke,'fire or smoke shows at the burned-through door');}
{M.HGLASS.on=false;let worst=0;for(const o of ['liv','kit','br1','bsmt']){const j=on=>{M.GARAGE.on=on;const S=mk(BLD.house,{origin:o}),r=[];for(let i=0;i<600;i++){M.step(S);if(S.z.gar.ign)break;r.push(S.z[o].T,S.z[o].q);}return r;};const a=j(true),b=j(false);for(let i=0;i<Math.min(a.length,b.length);i++)worst=Math.max(worst,Math.abs(a[i]-b[i]));}M.GARAGE.on=true;M.HGLASS.on=true;console.log('house rooms, largest change',worst.toFixed(4));ok(worst<.02,`fires in house rooms are unchanged but for a trace of air through the closed entry door (${worst})`);}
console.log(`garage-breakout-dec24 suite: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
