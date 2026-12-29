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
    }else if(p.policeStation){
      const h=p.ceilY-p.floorY-.28;
      for(const x of [-16,-6,2,8,14])for(const z of [-5,2]){
        if(x===-6&&z<0||p.level===3&&x>8)continue;
        put(PolicePlan.cx-p.x0+x,PolicePlan.cz-p.y0+z,h,9,.95).color=0xffead2;
      }
      // 设计稿里独立的大厅、车库、拍照和调度补光。
      const accents=[[[6.4,3.687,1.9],[-14.78,3.868,5.498]],[[9,8.373,1.587]],[[8,12.395,-2.772]],[]];
      for(const [x,y,z] of accents[p.level]){
        put(PolicePlan.cx-p.x0+x,PolicePlan.cz-p.y0+z,y-p.floorY,10.26,.613).color=0xffdca2;
      }
    }else if(p.museum){
      for(const x of [-20,-12,-5,2,9,16,22]){
        const z=p.level===2&&x>=-8&&x<10?4.08:-1.36;
        const h=p.level===1&&Math.abs(x)<8?7.54:p.ceilY-p.floorY-.26;
        const light=put(26+x,7.5+z,h,h+4,p.level===1?1.35:.91);
        light.color=p.level===3?0xfff6d7:0xffe6c1;
      }
    }else if(p.hospital){
      if(p.ceiling){
        const height=p.ceilY-p.floorY-.25;
        const cols=p.hospitalWest?[700,705,710]:[721.7,727.5,734.6];
        const rows=p.hospitalWest?[548.6,553,558.3]:[549,553,559.4,563.7];
        for(const x of cols)for(const z of rows)
          put(x-p.x0,z-p.y0,height,height+3.5,.79);
      }
    }else if(p.skyline){
      const h=p.ceilY-p.floorY,hotel=['gate','bay','moon'].includes(p.skyline);
      const bridge=p.design.parts.some(t=>t.name==='bridge');
      function light(u,v,drop,power){
        const x=u+p.site.x-p.x0,z=v+p.site.z-p.y0;
        if(out.some(t=>(t.x-x)**2+(t.z-z)**2<8))return;
        const f=put(x,z,h-drop,6.2,power);
        f.color=hotel?0xffdfb4:0xffecd5;
        f.castPoolShadow=true;
      }
      if(bridge)for(const x of [-2.1,2.1])light(x,0,.62,1.1);
      for(const m of p.design.items){
        if(m.type==='plant'||m.type==='endTable')continue;
        if(m.type==='core')light(m.x-m.s*1.86,m.z+m.c*1.86,.22,.94);
        else light(m.x,m.z,.23,hotel?.96:1.06);
      }
    }else if(p.tvTower){
      if(p.level<5){
        const r=p.level<3?7.5:7.25;
        const h=[4.58,5.14,3.65,3.46,3.46][p.level];
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          put(p.w/2+r*Math.cos(a),p.h/2+r*Math.sin(a),h,h+3,.78);
        }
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
          fixture.dx,fixture.dz,fixture.power,null,fixture.owner,fixture.drop).color=fixture.color??color;
        continue;
      }
      const l = new THREE.PointLight(fixture.color??color,fixture.power,fixture.range,2);
      if(fixture.castPoolShadow)l.userData.castPoolShadow=true;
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
  // 从窗外看时沿用同一套吊顶灯位。只登记亮窗后方、天花仍完整的灯段。
  // 房间卸载时灯随组释放，不在远景或进楼后另外保留灯光。
  function windowLights(plan,group,openings){
    const panes=openings.filter(p=>p.lit);
    if(!panes.length||plan.planningHall)return null;
    const warm=['apartment','hotel','restaurant'].includes(plan.program);
    return (x,z,height,range,power,gate,owner,outdoor,dx,dz)=>{
      const wx=plan.x0+x,wz=plan.y0+z;
      let best=25,near=null;
      for(const p of panes){
        // 到长条灯最近点的距离，走廊灯的中心可能在另一端。
        const u=p.cx-wx,v=p.cz-wz;
        const t=CityMath.clamp((u*dx+v*dz)/(dx*dx+dz*dz),-.5,.5);
        const a=u-t*dx,b=v-t*dz;
        const depth=a*p.nx+b*p.nz;
        if(depth<.1)continue;
        const d=a*a+b*b;
        if(d<best){best=d;near=p;}
      }
      if(!near)return;
      // 解析灯的功率按米计算。短灯补足通量，让淡出区落在楼板内部。
      const gain=Tide.rtLighting?1.55:1.55+6/Math.max(1,Math.hypot(dx,dz));
      const bar=LIGHT3.bar(group,wx,height,wz,dx,dz,power*gain,null,owner,height+.27);
      bar.color=warm?0xffcb8a:PROGRAMS[plan.program].light;
      bar.windowPane=near;
      return bar;
    };
  }
  return {addLights,lightLayout,windowLights};
}
