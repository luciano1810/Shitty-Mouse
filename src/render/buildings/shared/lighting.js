function interiorLights(buildThinEnvelope,ceilingPanels){
  const {PROGRAMS}=FloorPlans;
  // Shared floor-local fixture positions. The renderer chooses power and budget.
  function lightLayout(p,marina){
    const out=[];
    function put(x,z,height,range,power,gate,owner,outdoor=false,dx=0,dz=0){
      out.push({x,z,height,range,power,gate,owner,outdoor,dx,dz});
    }
    if(p.airport){
      const {rows,centers,ceiling}=TIDE_T1.hallLights;
      // Clear the underside of each diffuser. The cone reaches the midpoint
      // of the widest aisle even on the lower arrivals ceiling.
      const height=ceiling(p.level)-.32;
      for(const z of rows)for(const x of centers){
        out.push({x,z,height,range:12,power:p.level?.86:.68,downBeam:1.26,stripLength:TIDE_T1.hallLights.length});
      }
      if(p.level)for(const g of TIDE_T1.gates){
        const {hall,landing,drop}=TIDE_T1;
        for(const t of [.16,.5,.84])
          put(g.x,hall+(landing-1.6-hall)*t,2.39-drop*t,5,.52,g.id);
        const rampX=g.x-TIDE_T1.ramp.offset;
        for(const z of [51,57,60.5])put(rampX,z,TIDE_T1.deck(z,rampX)+2.1,4.8,.42,g.id);
        put(g.x+2,landing,2.33-drop,5,.51,g.id);
        for(const z of [59.5,65,71,77,82.5])put(g.axis,z,1.96-drop,4.3,.42,g.id);
      }
    }else if(p.marina){
      marina.lighting(p,put);
    }else if(p.atrium){
      const w=p.atrium.w+.86,d=p.atrium.h+.86;
      for(const sign of [-1,1]){
        put(p.w/2,p.h/2+sign*d/2,2.80,5.2,.82,null,null,false,w+.092,0);
        put(p.w/2+sign*w/2,p.h/2,2.80,5.2,.82,null,null,false,0,d-.092);
      }
    }else if(p.ceiling){
      ceilingPanels(p,null,put);
      if(p.meta.thinWalls&&!p.newBay)buildThinEnvelope(p,null,put);
    }
    if(!p.airport&&out.length){
      // Tighten overlapping ranges while retaining the nearest light at every
      // accessible tile. A margin keeps the floor out of the attenuation tail.
      for(let z=0;z<p.h;z++)for(let x=0;x<p.w;x++){
        if(['#','X','V','~'].includes(p.grid[z][x]))continue;
        const terrace=p.terrace&&!TIDE_MARINA_FORM.inside(p.level,x+.5,z+.5,0);
        let best,d2=Infinity;
        for(const l of out){
          if(p.terrace&&terrace!==l.outdoor)continue;
          const d=Math.max(0,Math.abs(l.x-x-.5)-l.dx/2)**2+
            Math.max(0,Math.abs(l.z-z-.5)-l.dz/2)**2+l.height**2;
          if(d<d2){best=l;d2=d;}
        }
        if(best)best.range=Math.max(best.range,Math.sqrt(d2)+1.6);
      }
    }
    return out;
  }

  function addLights(plan,group,marina){
    const list = [];
    const color = PROGRAMS[plan.program].light;
    for(const fixture of lightLayout(plan,marina)){
      if(fixture.dx||fixture.dz){
        LIGHT3.bar(group,plan.x0+fixture.x,fixture.height,plan.y0+fixture.z,fixture.dx,fixture.dz,fixture.power);
        continue;
      }
      const l = new THREE.PointLight(color,fixture.power,fixture.range,2);
      l.position.set(plan.x0+fixture.x,fixture.height,plan.y0+fixture.z);
      if(fixture.downBeam)l.userData.downBeam=fixture.downBeam;
      else if(!plan.airport&&(!fixture.outdoor||['bar','cafe'].includes(fixture.owner?.gardenRole)))
        l.userData.downBeam=1.32;
      l.floorFixture=fixture;
      group.add(l);
      list.push(l);
    }
    return list;
  }
  return {addLights,lightLayout};
}
