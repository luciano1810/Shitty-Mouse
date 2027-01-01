// 固定街具、室内家具和被抛出的原件共用配方、铰链和碰撞归属。
const OldFixtures=(()=>{
  const state={scene:null,t:0,get dynamics(){return TideDynamics;}};
  const kit=propWorkshop(CONTACT3);
  const recipes=furnitureModels(kit,CONTACT3);
  const {FURN,emitters,placeEmitter}=recipes;
  const hinges=fixtureHinges(kit,CONTACT3,recipes);
  const fx=oldTownEffects(kit,state);
  const lights=streetLights(kit),trees=streetTrees(kit,fx.emitBits);
  const model=fixtureAssembly(kit,state,CONTACT3,recipes,hinges,lights,trees);
  const loose=looseFixtures(kit,state,CONTACT3,model.STREET,FURN);
  const damage=oldFixtureDamage({
    FURN,loose,fx,trees,lamps:lights,signs:model.signs,
    hide(o,floor){
      if(o.kind==='tv')o._hidden=true;
      if(kit.removeParts(model.group(o,floor),o,model.overhangs))CONTACT3.remove(o);
      hinges.hide(o);
      OldTownView.releaseSurface(o,floor);
    },
    tint:(o,floor,k,heat)=>kit.tintRange(model.group(o,floor),o,k,heat),
    keepShell:CONTACT3.keepShell,
    open:o=>hinges.anim(o)?.set(1),
    walls:(...args)=>W3.blast(...args)
  },{
    near:(...args)=>TideFire.near(...args),
    danger:(...args)=>TideFire.danger(...args)
  });
  function buildStreet(scene){
    state.scene=scene;
    state.t=0;
    fx.reset();
    loose.reset();
    damage.reset();
    return model.buildStreet();
  }
  function blast(p,floor,radius,power){
    if(state.scene&&!G.inBuilding)damage.blast({x:p.x,z:p.z,floor,R:radius,power,t:G.t});
  }
  function update(dt){
    const inRange=rat.x<142*TILE&&rat.y<138*TILE;
    const near=!G.inBuilding&&inRange;
    model.update(dt,near,inRange&&WorldManager.streetVisible());
    if(!G.inBuilding)damage.update(dt,near);
    loose.update(dt,G.weather.wind,near);
    if(near)fx.update(dt,G.weather.wind);
  }
  return {kit,fx,buildStreet,buildInterior:model.buildInterior,template:model.template,
    has:kind=>!!FURN[kind],anim:hinges.anim,bindRoom:hinges.bindRoom,placeEmitter,emitter:o=>emitters.get(o),
    cullTrees:trees.cull,lampState:o=>lights.byObj.get(o),signs:()=>model.signs.list,
    collapse:damage.collapse,blast,update};
})();
