// 室内灯与门外街灯分别取自所属空间。只给附近的灯具和车辆分配实时光槽。
const SceneLights=(()=>{
  function collect(p,add,cars,lampK){
    const v=DAY3.view,inside=G.weather.indoor&&!rat.bayTunnel;
    if(TideSewer.active())return;
    const t=CityTime.elapsed;
    function pole(id,x,y,z,ground,tint,dim=1,aim=null){
      const h=y-ground;
      dim*=1-THREE.MathUtils.smoothstep(Math.abs(p.y-ground),1.65,3.3);
      if(dim<=0)return;
      add(id,x,y,z,tint,LIGHT3.downlight(h)*dim*lampK,h*2.25,true,0,aim);
    }
    if(inside){
      const plan=CITYGAME.current()?.plan;
      const sources=plan?.objs||MAP[G.floor]?.objs||[];
      const base=plan?.floorY??(G.floor===1?FLOOR1_Y:0);
      for(const o of sources){
        if(o.broken||o.thrown||o.gardenRole)continue;
        const a=OldFixtures.emitter(o);
        if(!a)continue;
        let power=a.power;
        if(o.kind==='fridge')power*=OldFixtures.anim(o)?.state()||0;
        else if(o.kind==='tv'){
          if(!Televisions.on(o))continue;
          power*=.75+.21*Math.sin(t*4.15)+.11*Math.sin(t*13.7);
        }
        else power*=v.interior;
        add(o,a.x,base+a.y,a.z,a.col,power,a.reach,false,a.beam);
      }
    }
    // 遮雨和看得见街道是两个条件。进门会换掉 MAP[0]，旧街灯仍属于原来的地面。
    if(!inside||WorldManager.streetVisible()&&!v.underground){
      if(lampK>.01&&!v.underground){
        if(p.x<112&&p.z<108)for(const o of MAP.ground.objs){
          if(o.broken||o.thrown||o.gardenRole)continue;
          if(o.kind==='lamp'){
            const l=OldFixtures.lampState(o);
            if(l&&!l.off)pole(o,l.headX,l.headY,l.headZ,0,0xffc482,l.k,l.aim);
          }else if(o.kind==='sign'){
            add(o,o.x+(o.w||1)/2,2.18,o.y+(o.h||1)/2,0x65dcd1,.97*lampK,5.3);
          }
        }
        for(const sign of OldFixtures.signs()){
          const q=sign.center;
          add(sign,q.x,q.y,q.z,0xff7897,.55*lampK,3.85);
        }
        W3.nearWindows(p.x,p.z,b=>{
          add(b,b.wx+.045*b.nx,b.wy,b.wz+.045*b.nz,b.r<.06?0xbadaff:0xffbf84,.82*v.lamps,4.35,
            false,1.17,{x:b.wx+1.9*b.nx,y:.32,z:b.wz+1.9*b.nz});
        });
        // Use the existing destruction index. It excludes hidden and broken
        // owners and is queried only at street height when the lamps are on.
        if(!inside && Math.abs(p.y)<3.3){
          const near=PartIndex.collect(p.x-14,p.z-14,p.x+14,p.z+14,'street',o=>o.lanterns,[]);
          for(const owner of near)for(const b of owner.lanterns){
            if(!b.mount)continue;
            const [x,cy,z]=b.mount,y=cy-(b.aim?.024:.02);
            const power=LIGHT3.downlight(y,b.level)*lampK*(1-THREE.MathUtils.smoothstep(Math.abs(p.y),1.65,3.3));
            add(b,x,y,z,b.tint,power,Math.max(3.4,y*2.24),false,b.angle,b.aim);
          }
        }
        CR3.nearLights(p.x,p.z,b=>pole(b,b.x,b.y,b.z,b.ground,b.c));
        CP3.nearLights(p.x,p.z,(b,it)=>{
          if(it.broken||it._hidden)return;
          if(it.type==='streetlamp')return pole(b,b.x,b.y,b.z,it.gy,b.c);
          const sign=it.type==='billboard',down=it.type==='busStop'||it.type==='foodStall';
          const power=sign?1.42:down?.95:b.signal!=null?.31:.56;
          add(b,b.x,b.y,b.z,b.c,power*lampK,sign?8.5:down?5.4:3.8,false,sign?.92:down?1.18:0);
        });
      }
      for(const c of WorldManager.streetActors().cars){
        if(c.crashed||c.exploded||c.launched)continue;
        const x=c.x/TILE,z=c.y/TILE;
        if(Math.abs(x-p.x)>15||Math.abs(z-p.z)>15)continue;
        const a=carYaw(c);
        if(c.responding){
          const side=Math.floor(G.t*5)%2?1:-1;
          add(c,x+side*.38*Math.cos(a),c.deckY+1.91,z-side*.38*Math.sin(a),
            side<0?0xff3626:0x197dff,.86,4.8);
        }
        const mount=c.mount;
        if(mount&&Math.abs((c.deckY||0)-p.y)<1.12)
          cars.push({id:c,x,z,y:c.deckY||0,a,mount});
      }
      CL3.impactCars(p.x,p.y,p.z,15,(c,g)=>{
        const mesh=g.bands?.[c.lightLevel]?.lightMesh||g.lightMesh;
        if(LIGHT3.roadLightsOn(c)&&g.mount&&c.lightIndex>=0&&c.lightIndex<mesh.count)
          cars.push({id:c,x:c.x,z:c.z,y:c.y,a:c.yaw,mount:g.mount,mesh});
      });
    }
  }
  const rail=()=>{}; // 站台和列车灯随模型提交，清空上帧道路灯位。
  function update(dt,p){
    if(BAYRAIL.active())LIGHT3.update(dt,{x:p.x,y:BAYRAIL.height(),z:p.z},rail);
    else LIGHT3.update(dt,p,collect);
  }
  return {update};
})();
