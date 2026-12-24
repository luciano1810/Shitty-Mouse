function fixtureAssembly(kit,state,CONTACT3,recipes,hinges,lights,trees){
  const {Bake, Kit, PI, hideRange, mEmit, mPool, mSpill, showRange} = kit;
  const {FURN,emitters,setBack}=recipes;
  const {addHingedParts,addPipeFlap}=hinges;
  const overhangs=[];
  function registerOverhang(key,x,z,y,hw,hd){
    if(key)overhangs.push({key,x,z,y,hw,hd,hidden:false});
  }
  const STREET=streetModels(kit,CONTACT3,registerOverhang);
  const signage=streetSigns(kit,STREET);
  let street;
  const floors=[];
  function buildStreet(){
    const bake=new Bake(),objs=MAP[0].objs;
    overhangs.length=0;
    for(const o of objs){
      if(FURN[o.kind]||o.kind==='lamp'||o.kind==='tree')continue;
      const {x,z,w,h}=fixtureCenter(o);
      bake.origin(x,0,z).beginObj(o);
      const draw=STREET[o.kind]||STREET.__fallback;
      draw(new Kit(bake,w,h,o.kind==='trash'?{...o,_hinged:1}:o));
      bake.endObj();
    }
    street=bake.finish('street');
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
    const list=MAP[floor].objs;
    hinges.reset(floors[floor]);
    for(const o of list){
      const draw=FURN[o.kind]||(floor===1&&(STREET[o.kind]||STREET.__fallback));
      if(!draw)continue;
      const {x,z,w,h}=fixtureCenter(o);
      bake.origin(x,0,z+setBack(o.kind,h,w)).beginObj(o);
      emitters.delete(o);
      const flip=o.flip&&(o.kind==='sofa'||o.kind==='chair'||o.kind==='armchair');
      draw(new Kit(flip?reverseSeat:bake,w,h,o));
      bake.endObj();
    }
    const group=floors[floor]=bake.finish('furn'+floor);
    for(const o of list){
      if(FURN[o.kind])addHingedParts(group,o);
      if(o.kind==='pipe')addPipeFlap(group,o);
    }
    return group;
  }

  function template(kind,w,h,streetModel){
    const bake=new Bake(),draw=streetModel?STREET[kind]:FURN[kind];
    const obj=bake.collider={kind,x:-w/2,y:-h/2,w,h};
    bake.origin(0,0,streetModel?0:setBack(kind,h,w));
    (draw||STREET.__fallback)(new Kit(bake,w,h,obj));
    const group=bake.finish((streetModel?'prop:':'furn:')+kind);
    if(!streetModel)addHingedParts(group,obj);
    return group;
  }

  function updateOverhangs(){
    if(!overhangs.length)return;
    const cam=R3.camera.position;
    for (let i = 0; i < overhangs.length; i++){
      const it = overhangs[i];
      const dx = Math.abs(cam.x - it.x), dz = Math.abs(cam.z - it.z);
      const inXZ = dx < it.hw + 0.45 && dz < it.hd + 0.45;
      /* 镜头在悬挑物下方 0.75m 内：临时藏掉这块，离开后恢复 */
      const under = cam.y < it.y + 0.75 && cam.y > it.y - 1.6;
      const near = inXZ && under;
      if (near && !it.hidden){
        if (hideRange(street, it.key)) it.hidden = true;
      } else if (!near && it.hidden){
        const far = cam.y > it.y + 1.0 || dx > it.hw + 0.95 || dz > it.hd + 0.95;
        if (far && showRange(street, it.key)) it.hidden = false;
      }
    }
  }

  function update(dt,near){
    state.t+=dt;
    const {wind,wetness:wet}=G.weather;
    const k = Math.sin(state.t * 1.35);
    mEmit.color.setScalar(0.968 + 0.032 * k);
    const lamps=DAY3.view.lamps;
    const spill=Tide.rtLighting?.28:1;
    mPool.opacity = spill* (0.66 + 0.05 * k + wet * 0.08)*(.12+.88*lamps);
    mSpill.opacity = spill*(0.38 + 0.05 * k + wet * 0.06)*lamps;
    if(lights.group){
      lights.pool.visible=lights.pts.visible=lamps>.005;
      lights.pts.material.opacity=.82*lamps;
      lights.pool.material.opacity=.62*lamps*spill;
      lights.orb.material.color.setScalar(.32+1.07*lamps);
    }
    if (street.userData.bake.glowMat){
      street.userData.bake.glowMat.opacity = (0.80 + 0.06 * k)*lamps;
    }
    const glow=floors[1].userData.bake.glowMat;
    if(glow)glow.opacity=.70+.06*Math.sin(state.t*1.6);
    if(!near)return;
    updateOverhangs();
    lights.update(dt);
    trees.update(dt,wind);
    signage.update(dt,wind);
    hinges.update(state.t);
  }
  return {STREET,signs:signage,buildStreet,buildInterior,template,update,
    group:(o,floor)=>floor||FURN[o.kind]?floors[floor]:street};
}
