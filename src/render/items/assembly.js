function fixtureAssembly(kit,state,CONTACT3,recipes,hinges,lights,trees){
  const {Bake, Kit, PI, mEmit, mPool, mSpill} = kit;
  const {FURN,emitters,setBack}=recipes;
  const {addHingedParts}=hinges;
  const overhangs=[],jets=[];
  function registerOverhang(key,x,z,y,hw,hd){
    overhangs.push({key,owner:key.o,x,z,y,hw,hd,hidden:false});
  }
  const STREET=streetModels(kit,CONTACT3,registerOverhang);
  const signage=streetSigns(kit,STREET);
  let street;
  const floors=[];
  function buildStreet(){
    const bake=new Bake(),objs=MAP[0].objs;
    overhangs.length=jets.length=0;
    for(const o of objs){
      if(FURN[o.kind]||o.kind==='lamp'||o.kind==='tree')continue;
      const {x,z,w,h}=fixtureCenter(o);
      bake.origin(x,0,z).beginObj(o);
      const draw=STREET[o.kind]||STREET.__fallback;
      const part=draw(new Kit(bake,w,h,o.kind==='trash'?{...o,_hinged:1}:o));
      if(o.kind==='fountain')jets.push({owner:o,group:part});
      bake.endObj();
    }
    street=bake.finish('street');
    for(const jet of jets)street.add(jet.group);
    for(const o of objs)if(o.kind==='trash')addHingedParts(street,o);
    for(const rig of [lights,trees,signage]){
      const group=rig.build(objs);
      if(group)street.add(group);
    }
    return street;
  }

  function buildInterior(floor){
    const bake=new Bake();
    // 手绘住宅里的反向座椅。在写入零件之前绕家具中心转半圈，网格、阴影、
    // 逐件碰撞和可破坏顶点范围仍由同一个 Bake 记录。柜门等有铰链的模型不使用它。
    const reverseSeat=Object.create(bake);
    reverseSeat.add=function(geo,color,fin,x,y,z,rx,ry,rz,sx,sy,sz,soft){
      bake.add(geo,color,fin,-x,y,-z,-rx,(ry||0)+PI,rz,sx,sy,sz,soft);
    };
    reverseSeat.model=function(source,x,y,z,yaw,sx,sy,sz){
      bake.model(source,-x,y,-z,yaw+PI,sx,sy,sz);
    };
    const list=MAP[floor].objs;
    for(const o of list){
      const draw=FURN[o.kind]||(floor===1&&(STREET[o.kind]||STREET.__fallback));
      if(!draw)continue;
      const {x,z,w,h}=fixtureCenter(o);
      bake.origin(x,0,z+setBack(o.kind,h,w)).beginObj(o);
      if(o.fragments)o.fragments.length=0;
      emitters.delete(o);
      const flip=o.flip&&(o.kind==='sofa'||o.kind==='chair'||o.kind==='armchair');
      draw(new Kit(flip?reverseSeat:bake,w,h,o));
      bake.endObj();
    }
    const group=floors[floor]=bake.finish('furn'+floor);
    for(const o of list){
      if(o.kind==='tv')TvDisplay.sync(o);
      if(FURN[o.kind])addHingedParts(group,o);
    }
    return group;
  }

  function template(kind,w,h,streetModel,retail=false){
    const bake=new Bake(),draw=streetModel?STREET[kind]:FURN[kind];
    const obj=bake.collider={kind,retail,x:-w/2,y:-h/2,w,h};
    bake.origin(0,0,streetModel?0:setBack(kind,h,w));
    (draw||STREET.__fallback)(new Kit(bake,w,h,obj));
    const group=bake.finish((streetModel?'prop:':'furn:')+kind);
    if(!streetModel)addHingedParts(group,obj);
    return group;
  }

  function update(dt,near,nearLights){
    state.t+=dt;
    for(const {owner,group} of jets){
      group.visible=!owner.broken&&!owner.thrown&&!owner._hidden;
      if(near&&group.visible)group.scale.y=.94+.15*Math.sin(state.t*3+owner.x);
    }
    const {wind,wetness:wet}=G.weather;
    const k = Math.sin(state.t * 1.35);
    mEmit.color.setScalar(0.968 + 0.032 * k);
    const lamps=DAY3.view.street;
    const spill=Tide.rtLighting?.28:1;
    mPool.opacity = spill* (0.66 + 0.05 * k + wet * 0.08)*(.12+.88*lamps);
    mSpill.opacity = spill*(0.38 + 0.05 * k + wet * 0.06)*lamps;
    if(lights.group){
      // 灯头沿用场景泛光，雾锥由实际灯位提供，不再叠加面向镜头的光晕。
      lights.pool.visible=lamps>.005;
      lights.pool.material.opacity=.24*lamps*spill;
      lights.orb.material.color.setScalar(.32+1.07*lamps);
    }
    if (street.userData.bake.glowMat){
      street.userData.bake.glowMat.opacity = (0.80 + 0.06 * k)*lamps;
    }
    const glow=floors[1].userData.bake.glowMat;
    if(glow)glow.opacity=.70+.06*Math.sin(state.t*1.6);
    if(near||nearLights)lights.update(dt);
    signage.update(dt);
    if(!near)return;
    kit.occlude(street,overhangs,.45);
    trees.update(dt,wind);
  }
  return {STREET,overhangs,signs:signage,buildStreet,buildInterior,template,update,
    group:(o,floor)=>floor||FURN[o.kind]?floors[floor]:street};
}
