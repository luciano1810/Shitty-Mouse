// The original numbered deeds are a compatibility boundary. Keep tenant,
// style and seed identities stable when moving the parcel to a new block.
const fs=require('node:fs'),path=require('node:path');
// 今天的岸线和道路已变化。离线测绘只生成候选，不重编号已发布的地址。
const out=path.resolve(process.argv[2]||path.join(__dirname,'../../verification/city'));
fs.mkdirSync(out,{recursive:true});
const C=require('../checks/city.cjs').survey();
const rows=C.allBuildings.filter(b=>!b.fringe).map(b=>{
  const {id,name,kind,use,district,x0,y0,w,d,floorCount,entrance:e,landmark,infill,style}=b;
  return [id,name,kind,use,district,x0,y0,w,d,floorCount,e.x,e.y,e.dir,!!landmark,!!infill,style];
});
const fringe=C.fringe.lots.map(b=>[b.x0,b.y0,b.w,b.d,b.dir]);
fs.writeFileSync(path.join(out,'deeds.js'),'// tools/data/seed_city.cjs, in original registration order.\nconst TIDE_DEEDS='+JSON.stringify(rows)+';\nTIDE_DEEDS.fringe='+JSON.stringify(fringe)+';\nif(typeof module!=="undefined")module.exports=TIDE_DEEDS;\n');
console.log('Candidate register',out,rows.length,'buildings and',fringe.length,'quay houses');
