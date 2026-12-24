// 按实际活动空间选取可用光源。只给附近的灯具和车辆分配实时光槽。
const SceneLights=(()=>{
  const tintColor=new THREE.Color();
  function collect(p,add,cars,lampK){
    const v=DAY3.view,inside=v.indoor>.5,rt=Tide.rtLighting;
    const t=CityTime.elapsed;
    if(inside || (p.x<112&&p.z<108)){
      const plan=CITYGAME.current()?.plan;
      const sources=plan?.objs||MAP[G.floor]?.objs||[];
      const base=plan?.floorY??(G.floor===1?FLOOR1_Y:0);
      for(const o of sources){
        if(o.broken||o.thrown||o.gardenRole)continue;
        if(!inside){
          if(o.kind==='lamp'){
            const l=OldFixtures.lampState(o);
            if(l&&!l.off)add(o,l.headX,l.headY,l.headZ,0xffbc6a,3.04*lampK*l.k,10,true);
          }else if(o.kind==='sign'){
            add(o,o.x+(o.w||1)/2,2.18,o.y+(o.h||1)/2,0x65dcd1,.97*lampK,5.3);
          }
          continue;
        }
        const a=OldFixtures.emitter(o);
        if(!a)continue;
        let power=a.power;
        if(o.kind==='fridge')power*=OldFixtures.anim(o)?.state()||0;
        else if(o.kind==='tv')power*=.75+.21*Math.sin(t*4.15)+.11*Math.sin(t*13.7);
        else power*=.66+.44*v.lamps;
        add(o,a.x,base+a.y,a.z,a.col,power,rt?Math.min(4,a.reach):a.reach,false,a.beam);
      }
    }
    if(!inside){
      if(lampK>.01){
        W3.nearWindows(p.x,p.z,b=>{
          add(b,b.wx+.035*b.nx,b.wy,b.wz+.035*b.nz,b.r<.06?0xbadaff:0xffb269,.84*lampK,4.8);
        });
        CP3.nearLights(p.x,p.z,(b,it)=>{
          if(it?.broken)return;
          const lamp=it?.type==='streetlamp';
          // Use the RGB of the visible bulb. A billboard must reach the pavement.
          const tint=tintColor.fromArray(b.c).getHex(),height=b.y-p.y;
          const sign=it?.type==='billboard';
          const power=lamp?Math.min(5.5,2.85+.85*Math.max(0,height-3.5)):sign?1.16:.76;
          add(b,b.x,b.y,b.z,tint,power*lampK,lamp?12:sign?8.5:5.2,lamp);
        });
      }
      for(const c of G.cars){
        if(c.crashed||c.exploded||c.launched)continue;
        const x=c.x/TILE,z=c.y/TILE;
        if(Math.abs(x-p.x)>15||Math.abs(z-p.z)>15)continue;
        const a=carYaw(c);
        const mount=c.mount;
        if(mount&&Math.abs((c.deckY||0)-p.y)<1.12)
          cars.push({id:c,x,z,y:c.deckY||0,a,mount});
      }
      CL3.impactCars(p.x,p.y,p.z,15,(c,g)=>{
        if(!c.effect?.exploded&&!c.effect?.tow&&g.mount&&c.lightIndex>=0&&c.lightIndex<g.lightMesh.count)
          cars.push({id:c,x:c.x,z:c.z,y:c.y,a:c.yaw,mount:g.mount,mesh:g.lightMesh});
      });
    }
  }
  const rail=(_,add)=>BAYRAIL.nearLights(add);
  function update(dt,p){
    if(BAYRAIL.active())LIGHT3.update(dt,{x:p.x,y:BAYRAIL.height(),z:p.z},rail);
    else LIGHT3.update(dt,p,collect);
  }
  return {update};
})();
