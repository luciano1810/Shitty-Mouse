// The original numbered deeds are a compatibility boundary. Keep tenant,
// style and seed identities stable when moving the parcel to a new block.
const fs=require('node:fs'),path=require('node:path');
global.CityMath=require('../src/core/math.js');
global.stationSites=require('../src/worldgen/transit/rail/stations.js');
global.BuildingCatalog=require('../src/worldgen/buildings/catalog.js');
const C=require('../game/cityplan3d.js');
const rows=C.allBuildings.filter(b=>!b.fringe).map(b=>{
  const {id,name,kind,use,district,x0,y0,w,d,floorCount,entrance:e,landmark,infill,style}=b;
  return [id,name,kind,use,district,x0,y0,w,d,floorCount,e.x,e.y,e.dir,!!landmark,!!infill,style];
});
const fringe=C.fringe.lots.map(b=>[b.x0,b.y0,b.w,b.d,b.dir]);
fs.writeFileSync(path.join(__dirname,'../runtime/deeds.js'),'// tools/seed_city.cjs, in original registration order.\nconst TIDE_DEEDS='+JSON.stringify(rows)+';\nTIDE_DEEDS.fringe='+JSON.stringify(fringe)+';\nif(typeof module!=="undefined")module.exports=TIDE_DEEDS;\n');
