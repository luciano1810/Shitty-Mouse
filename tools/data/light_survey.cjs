// Read-only floor survey. Run with node tools/data/light_survey.cjs.
'use strict';
const {run}=require('../checks/replay.cjs').open(require('node:path').resolve(__dirname,'../..'));
const {c,CI3,FloorPlans,TIDE_T1}=run('({c:CITY3D,CI3,FloorPlans,TIDE_T1})');

const results=new Map();
function survey(name,p,lamps,depth=p.h){
  if(!results.has(name))results.set(name,{floors:0,lights:0,cells:0,uncovered:0,threePlus:0});
  const row=results.get(name);
  row.floors++;
  row.lights+=lamps.length;
  for(let z=0;z<depth;z++)for(let x=0;x<p.w;x++){
    // Same passability mask as verify_plans. No occlusion or attenuation.
    if(['#','X','V','~'].includes(p.grid[z][x]))continue;
    const floor=p.airport&&p.level?TIDE_T1.deck(z+.5,x+.5):0;
    let count=0,points=0;
    for(const l of lamps){
      const d2=Math.max(0,Math.abs(x+.5-l.x)-(l.dx||0)/2)**2+Math.max(0,Math.abs(z+.5-l.z)-(l.dz||0)/2)**2+(l.height-floor)**2;
      if(l.downBeam&&(l.height-floor)<=Math.sqrt(d2)*Math.cos(l.downBeam))continue;
      if(d2<l.range**2){count++;if(!l.dx&&!l.dz)points++;}
    }
    row.cells++;
    if(!count)row.uncovered++;
    // The overlap limit concerns point lights. Adjacent diffusers share a continuous field.
    if(points>=3)row.threePlus++;
  }
}
for(const b of c.allBuildings)for(let level=0;level<b.floorCount;level++){
  const p=FloorPlans.generate(b,level);
  const lamps=CI3.lightLayout(p);
  for(const l of lamps){
    if(![l.x,l.z,l.height,l.range,l.power].every(Number.isFinite)||l.range<=0||l.power<=0)
      throw Error('Invalid light '+b.id+'/'+level);
  }
  if(!p.airport&&!p.marina&&p.ceiling){
    if(!p.work&&!p.atrium){
      for(const l of lamps){
        if(!Number.isFinite(l.dx+l.dz)||l.dx<0||l.dz<0||l.dx*l.dz!==0||
          l.x-l.dx/2<0||l.x+l.dx/2>p.w||l.z-l.dz/2<0||l.z+l.dz/2>p.h)
          throw Error('Invalid strip '+b.id+'/'+level);
        for(const k of [p.stairs,p.elevator])if(k&&
          l.x+l.dx/2>k.gx&&l.x-l.dx/2<k.gx+k.w&&l.z+l.dz/2>k.gy&&l.z-l.dz/2<k.gy+k.h)
          throw Error('Strip crossing shaft '+b.id+'/'+level);
      }
      if(p.meta.thinWalls&&!p.newBay&&!lamps.some(l=>l.x===.18||l.z===.18))
        throw Error('Missing perimeter lighting '+b.id+'/'+level);
    }
    if(lamps.some(l=>!l.dx&&!l.dz))throw Error('Phantom pendant '+b.id+'/'+level);
  }
  if(p.airport){
    const hall=lamps.filter(l=>!l.gate);
    for(const z of TIDE_T1.hallLights.rows)for(const x of TIDE_T1.hallLights.centers){
      if(!hall.some(l=>l.x===x&&l.z===z&&l.downBeam>0&&l.downBeam<Math.PI/2))
        throw Error('Missing downward light at '+[level,x,z]);
    }
    survey('T1 hall '+level,p,hall,TIDE_T1.hall);
    if(p.h>TIDE_T1.hall)survey('T1 full '+level,p,lamps);
  }else survey(p.marina?'Marina '+level:p.ceiling?(p.newBay?'New Bay':'Other CI3'):'Open roof',p,lamps);
}
console.table(Object.fromEntries(results));
for(const key of ['T1 hall 0','T1 hall 1','T1 full 1','New Bay','Other CI3',...[0,1,2,3,4].map(i=>'Marina '+i)]){
  if(results.get(key).uncovered)throw Error('Uncovered floor in '+key);
}
const indoor=results.get('Other CI3');
if(indoor.threePlus>indoor.cells*.25)throw Error('Excessive overlapping coverage');
