// Coordinates are from the production map. Keep each station's entry frame separate
// from the moving frame of the track, including the reflected stair orientation.
const fs=require('node:fs'),path=require('node:path');
const city=require('../../checks/city.cjs').city();
const entry=require('../../../src/worldgen/buildings/shared/station-entry.js');
const {context}=require('../skyline/site.cjs')(city,[]);
const {hubs,platforms,levels,lineOf}=city.stationIndex;
const network=require('../../../src/render/transit/rail/diagram.js').network(city.stationIndex);
const entries=city.stationIndex.entries.map(h=>({id:h.id,hub:h.hubId||h.id,name:h.name}));
context.land.push(city.fringe.ring);
for(const road of city.fringe.roads)context.streets.push([road.width,road.points.map(p=>[p.x,p.z,0])]);
const sites=[];
for(const h of hubs.values()){
  if(city.catalog.byId.get(h.buildingId).production!=='standard')continue;
  const stop=platforms(h).find(s=>!s.underground);
  const {id,name,shaft,facing,stairSide,entrance}=h;
  const x=stop?.x??shaft.x,z=stop?.z??shaft.z;
  const approach=[entrance.x+.5,entrance.y+.5];
  const lines=platforms(h).flatMap(s=>s.platforms.map(key=>{
    const t=levels.get(key);
    return {code:t.code,color:lineOf(t).color,y:t.y};
  }));
  const site={id,name,x,z,shaft,facing,stairSide,approach,lines,street:city.distanceToRoad(...approach).road.name,
    levels:h.accessLevels.filter(l=>l.y>=0).map(l=>l.y),apron:entry.apron};
  if(stop){
    const {s,y,hallHeight,atGrade,exitOffset,side,exitDistance}=stop;
    const {lo,hi,face,axial}=entry.layout(city,stop);
    const rail=lineOf(stop);
    const sample=u=>{const p=rail.at(s+u);return [p.x-x,p.z-z,p.dx,p.dz,p.y]};
    const half=city.railSection.half;
    site.track={s,y,hallHeight,atGrade,exitOffset,side,exitDistance,lo,hi,face,axial,half,
      samples:Array.from({length:4*half+1},(_,i)=>sample(i/2-half)),
      piers:rail.piers.filter(p=>Math.abs(p.s-s)<half+1.5).map(p=>({...p,u:p.s-s,base:sample(p.s-s)}))};
  }
  sites.push(site);
}
const json=JSON.stringify({sites,context,network,entries},(k,v)=>typeof v==='number'?+v.toFixed(6):v);
fs.mkdirSync(path.resolve(__dirname,'../../../output/stations'),{recursive:true});
fs.writeFileSync(path.resolve(__dirname,'../../../output/stations/map.json'),json);
for(const h of sites){
  const r=h.track;
  console.log(h.id,h.street,h.stairSide,h.levels.map(y=>+y.toFixed(1)),r&&[r.exitOffset,r.exitDistance,r.lo,r.hi,r.side,r.face,r.axial,r.piers.map(p=>[p.u,p.offset])]);
}
