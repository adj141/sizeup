// Dec 25 (Aaron: a first-floor fire in the sample house "just self extinguished"). 'Fails from heat' must let the fire out; 'Holds' must still starve it.
global.window={};const path=require('path'),R=path.resolve(__dirname,'..');const M=require(R+'/src/model.js'),BLD=require(R+'/src/buildings.js');
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m);}};
const mk=(b,o)=>M.create(JSON.parse(JSON.stringify(b)),{sceneId:b.id,origin:'liv',fuel:'modern',preburn:0,openings:{},doors:{},occupant:'none',wind:{dir:'calm',spd:0},glass:'fails',seed:1,actions:[],tNow:0,companies:M.PRESETS.generic.companies(),settings:{...M.DEF_SET},...o});
const run=(S,n,f)=>{let at=null;for(let i=0;i<n;i++){if(f)f(S,i);M.step(S);if(at==null&&Object.values(S.o).some(o=>o.state==='failed'))at=S.t;}return at;};
for(const z of ['liv','kit'])for(let seed=1;seed<=20;seed++){
 let S=mk(BLD.house,{origin:z,seed:seed*7919});const at=run(S,900);ok(at>=240&&at<=360,`${z}/${seed}: a window fails at 4-6 min (${at})`);ok(S.z[z].flashed&&S.z[z].q>.6,`${z}/${seed}: still burning freely at 15:00`);
 S=mk(BLD.house,{origin:z,seed:seed*7919,glass:'hold'});ok(run(S,900)==null&&S.z[z].q<.2&&!S.z[z].flashed,`${z}/${seed}: Holds: the closed fire starves`);}
{const S=mk(BLD.house),at=run(S,900,(S,i)=>{if(i>=225)S.z.liv.wet=1;});ok(at==null,'water before the glass goes saves the windows');}
{const S=mk(BLD.house);run(S,330);ok(['w2a','w2b','w2c'].every(i=>S.o[i].state==='closed'),'smoky rooms that are not burning keep their glass');}
console.log(`house-glass-dec25 suite: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
