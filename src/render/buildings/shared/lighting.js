function interiorLights(buildThinEnvelope,ceilingPanels){
  const {PROGRAMS}=FloorPlans;
  // Shared floor-local fixture positions. The renderer chooses power and budget.
  function lightLayout(p,marina){
    const out=[];
    function put(x,z,height,range,power,gate,owner,outdoor=false,dx=0,dz=0){
      const fixture={x,z,height,range,power,gate,owner,outdoor,dx,dz};
      if(dx||dz)fixture.drop=height+.35;
      out.push(fixture);
      return fixture;
    }
    if(p.airport){
      const {rows,centers,ceiling}=TIDE_T1.hallLights;
      // Clear the underside of each diffuser. The cone reaches the midpoint
      // of the widest aisle even on the lower arrivals ceiling.
      const height=ceiling(p.level)-.32;
      for(const z of rows)for(const x of centers){
        out.push({x,z,height,range:12,power:p.level?.86:.68,downBeam:1.26,stripLength:TIDE_T1.hallLights.length});
      }
      if(!p.level){
        // The enclosed arrivals belt sits below the hall's overhead strips.
        const {baggage,feeds,hall}=TIDE_T1;
        const throat=feeds[1]+1.4;
        for(const s of [-1,1])put(baggage+s*.65,(hall+throat)/2,2.225,4,.44,
          null,null,false,0,hall-throat);
      }else for(const g of TIDE_T1.gates){
        const {hall,landing,drop}=TIDE_T1;
        for(const t of [.16,.5,.84])
          put(g.x,hall+(landing-1.6-hall)*t,2.39-drop*t,5,.52,g.id);
        const rampX=g.x-TIDE_T1.ramp.offset;
        for(const z of [51,57,60.5])put(rampX,z,TIDE_T1.deck(z,rampX)+2.1,4.8,.42,g.id);
        put(g.x+2,landing,2.33-drop,5,.51,g.id);
        for(const z of [59.5,65,71,77,82.5])put(g.axis,z,1.96-drop,4.3,.42,g.id);
      }
    }else if(p.newBay){
      BAY_INTERIORS.lighting(p,put);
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
      if(p.meta.thinWalls)buildThinEnvelope(p,null,put);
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
          const u=x+.5-l.x,v=z+.5-l.z,len2=l.dx*l.dx+l.dz*l.dz;
          const t=len2?Math.max(-.5,Math.min(.5,(u*l.dx+v*l.dz)/len2)):0;
          const d=(u-t*l.dx)**2+(v-t*l.dz)**2+l.height**2;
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
      if(fixture.road)continue; // Already mounted on the permanent garage.
      if(fixture.dx||fixture.dz){
        LIGHT3.bar(group,plan.x0+fixture.x,fixture.height,plan.y0+fixture.z,
          fixture.dx,fixture.dz,fixture.power,null,fixture.owner,fixture.drop).color=color;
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
