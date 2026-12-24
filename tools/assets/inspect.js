// Editor only. Use production room instancing, contact indexing, draw queue and
// shaders. Hold the view still while changing a single material input at a time.
(()=>{
  const draw=SceneSubmit.draw;
  const errors=[];
  let count=0,stage,plan,target,materials,night;
  const lens=new THREE.PerspectiveCamera(42,1.6,.02,150);
  function expect(ok,what){if(ok)count++;else errors.push(what);}
  function build(retail){
    const kit=interiorKit(CONTACT3,OldFixtures.kit.partFinish);
    const room=roomFurniture(kit,OldFixtures,CONTACT3,roomProps(kit));
    plan={program:retail?'retail':'storage',objs:[0,3].map(x=>({kind:'shelf',x,y:0,w:2,h:1}))};
    CONTACT3.beginRoom(plan);
    const build=room.buildFurnitureSteps(plan,{geos:[],texs:[],mats:[]});
    let step;
    do step=build.next();while(!step.done);
    stage=new THREE.Scene();
    stage.add(step.value);
    for(const [x,y,z,w,h,d,color] of [[1,-.06,0,50,.12,50,0xdbcfb6],[1,3,-.4,50,6,.1,0x859896]]){
      const box=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color}));
      box.position.set(x,y,z);box.receiveShadow=true;stage.add(box);
    }
    target=step.value.getObjectByName('rack');
    if(!retail)return;
    materials=target.material.map(m=>({m,map:m.map,core:{...m.tideSurface}}));
  }
  function damage(){
    const [a,b]=plan.objs;
    const blocked=x=>CONTACT3.roomBlocked(plan,x,.51,.08);
    expect(blocked(1)&&blocked(4)&&!blocked(2.5),'shelf contacts including the aisle');
    expect(target.count===2&&target.geometry.groups.length>=3,'one instanced frame with multiple material slots');
    const key=o=>o.fragments.map(f=>Array.from(fragmentBuffer(f)).join(',')).join('/');
    const original=key(a),neighbour=key(b);
    expect(CITYPARTS.extractShards(a).length>1,'shards from the loaded geometry');
    CITYPARTS.deform(a,{x:1,y:1,z:.5,dx:1,dz:0},.7,true);
    expect(key(a)!==original&&key(b)===neighbour,'dent confined to the struck shelf');
    CITYPARTS.remove(a,true);
    expect(a.fragments.every(f=>!fragmentBuffer(f).some(Boolean))&&!blocked(1)&&blocked(4)&&key(b)===neighbour,
      'all parts vanish, neighbour retains its contents and contact');
    build(true);
    expect(key(plan.objs[0])===original&&blocked(1),'fresh room restores intact geometry from the shared template');
  }
  function sample(name){
    if(name==='shelf-old'||name==='shelf')build(name==='shelf');
    if(name==='slots'){
      expect(target._tideBatch.length===target.geometry.groups.length&&
        target._tideBatch.every(e=>e.instCount===2),'each material slot actually submitted for both instances');
      const tiers=new Set();
      for(const d of [2.5,12,70]){
        lens.position.set(1,1,d);
        tiers.add(projectedGeometry(target,lens));
      }
      expect(tiers.size===target.geometry.lods.length,'projected size selects all shelf levels');
      damage();
      return;
    }
    night=name==='shelf-night';
    const close=name.startsWith('detail');
    lens.position.set(...(close?[1.32,1.055,1.57]:[1.94,1.27,3.26]));
    lens.lookAt(1,close?.993:.85,.58);
    if(!materials)return;
    for(const {m,map,core} of materials){
      m.map=name==='detail-no-color'?null:map;
      m.tideSurface={...core};
      if(name==='detail-no-normal'||name==='detail-cel')m.tideSurface.normal=0;
      if(name==='detail-no-roughness'||name==='detail-cel')m.tideSurface.rough=0;
      if(name==='detail-no-ao'||name==='detail-cel')m.tideSurface.ao=0;
      m.needsUpdate=true;
    }
  }
  SceneSubmit.draw=(...args)=>{
    if(!stage)return draw(...args);
    draw(stage,lens);
    Object.assign(Tide.lighting,{dir:[-.76,.48,.43],light:night?.12:1.95,
      day:night?0:1,night:night?1:0,cloud:0,wet:0,flash:0,room:.68,
      ambient:night?[.2,.32,.47]:[.84,.73,.60],hemi:night?[.19,.32,.56]:[.86,.89,.97],
      lights:night?[[1,1.55,1,.97,.73,.45,1.35,3,0,0,0,0]]:[]});
  };
  Tide.inspect=name=>{
    try{sample(name);}
    catch(e){errors.push(name+' '+e.message+' '+e.stack);}
  };
  Tide.readback=()=>({count,errors:errors.splice(0)});
})();
