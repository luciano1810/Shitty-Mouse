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
      // Resolve the distance to the finite segment, including curved galleries.
      const dx=l.dx||0,dz=l.dz||0,px=x+.5-l.x,pz=z+.5-l.z;
      const len=Math.hypot(dx,dz);
      const along=len?Math.min(len/2,Math.max(-len/2,(px*dx+pz*dz)/len)):0;
      const d2=(len?(px-along*dx/len)**2+(pz-along*dz/len)**2:px*px+pz*pz)+(l.height-floor)**2;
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
    if((l.dx||l.dz)&&!(l.drop>l.height+.32&&l.drop<l.height+.5))
      throw Error('Invalid floor cutoff '+b.id+'/'+level);
  }
  if(!p.airport&&!p.marina&&p.ceiling){
    if(!p.work&&!p.atrium){
      for(const l of lamps){
        const w=Math.abs(l.dx)/2,h=Math.abs(l.dz)/2;
        const ring=p.newBay&&(level===2||level===3)&&w*h>0;
        if(!Number.isFinite(w+h)||(!ring&&(l.dx<0||l.dz<0||w*h!==0))||
          l.x-w<0||l.x+w>p.w||l.z-h<0||l.z+h>p.h)
          throw Error('Invalid strip '+b.id+'/'+level);
        for(const k of [p.stairs,p.elevator])if(k&&
          l.x+w>k.gx&&l.x-w<k.gx+k.w&&l.z+h>k.gy&&l.z-h<k.gy+k.h)
          throw Error('Strip crossing shaft '+b.id+'/'+level);
      }
      if(p.meta.thinWalls&&!p.newBay&&!lamps.some(l=>l.x===.18||l.z===.18))
        throw Error('Missing perimeter lighting '+b.id+'/'+level);
    }
    if(lamps.some(l=>!l.dx&&!l.dz))throw Error('Phantom pendant '+b.id+'/'+level);
    if(p.newBay){
      if(!lamps.length||lamps.some(l=>l.height<=0||l.height>=p.ceilY-p.floorY))
        throw Error('Invalid New Bay mounting height on '+level);
      if((level===2||level===3)&&!lamps.some(l=>l.dx*l.dz!==0))
        throw Error('Missing New Bay gallery ring on '+level);
      if(level===4&&lamps.some(l=>p.floorY+l.height>=9.917))
        throw Error('Food hall light above the rail soffit');
    }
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
