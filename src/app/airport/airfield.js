const TIDE_AIRFIELD=(()=>{
  const {rw,L,H,fieldX,fieldZ}=Runway;
  const {branch}=TIDE_KIT;
  let layer,root,site,flights,dispatch,elapsed=0;
  const jets=[],airTraffic=[];
  const clampDelta=d=>clamp(d,0,.125);
  const dist2=(x,z,p)=>(x-p.x)**2+(z-p.z)**2;
  function movingJet(parent,index,airframe){
    const owner=CITYPARTS.asset('aircraft','airfield');
    const view=movingJetModel(parent,index,airframe,H);
    const motion=scheduledJet(Runway,flights,index,TIDE_JET.floor,CONTACT3.trackingPart);
    const hide=()=>{view.hide();motion.retract();};
    owner.beforeBreak=hide;
    function run(t,dt,eye,lampsOn,pilot){
      hide();
      if(owner.broken)return;
      const a=motion.advance(t,dt,pilot),close=dist2(a.x,a.z,eye);
      airTraffic.push(a);
      motion.contact(a,close);
      view.draw(a,t,lampsOn,close);
    }
    return {owner,run,reset(){hide();motion.reset();},model:view.model,sample:motion.sample,
      frame:new THREE.Matrix4(),hide};
  }
  function build(parent){
    if(layer)return layer;
    layer=branch(parent,'白帆机场 / 飞行区');
    root=branch(layer,'白帆机场 / 飞机与地勤');
    site=buildAirfield(root,{scenery:layer,parts:CITYPARTS,contacts:CONTACT3,available:TIDE_STRUCTURE.available,
      collapse:bounds=>TideDynamics.collapse(bounds),heat:()=>Tide.heat});
    flights=flightSchedule(Runway,TIDE_JET.floor);
    dispatch=runwayDispatch(Runway,flights,airTraffic);
    jets.push(movingJet(root,0));
    jets.push(movingJet(root,1,jets[0].model));
    CITYPARTS.commit();
    layer.visible=root.visible=false;
    return layer;
  }
  function update(dt,eye,indoor,panorama){
    if(!root||!eye)return;
    const step=clampDelta(dt);
    elapsed+=step;
    const inRange=dist2(fieldX,fieldZ,eye)<(L*.5+481)**2;
    // 全景只保留跑道、机坪和塔台。异地观景不会启动飞机接触和地勤调度。
    layer.visible=inRange||panorama;
    if(layer.visible)site.showAreas(eye,panorama);
    if(!inRange){
      if(root.visible)for(const j of jets)j.hide();
      root.visible=false;return;
    }
    root.visible=true;
    const on=DAY3.view.street,pilot=TIDE_RUNAWAY.state();
    site.draw(eye,elapsed,step,on);
    airTraffic.length=0;
    for(const j of jets)j.run(elapsed,step,eye,DAY3.view.headlights,pilot);
    site.ops.update(elapsed,eye,indoor,airTraffic,flights,site.tow);
  }
  function reset(){
    elapsed=0;
    site?.reset();
    for(const j of jets)j.reset();
    if(layer)layer.visible=root.visible=false;
    airTraffic.length=0;
  }
  function state(){
    return {ready:!!site,visible:!!root?.visible,runway:L,bridges:rw.bridges.length,links:rw.links.length,
      aircraft:airTraffic.map(({x,z,s,t,phase,height,speed,yaw})=>({x,z,s,t,phase,height,speed,yaw})),
      cycle:flights?.duration||0,hold:flights?.wait||0,clearance:flights?.clearance||0,
      ramp:site?.ops.state()||null};
  }
  // Reuse the poses computed for this frame. Do not wake an unloaded airport
  // or serialise the full diagnostic state for a 42 m mini-map.
  function mapAircraft(full,x,z){
    if(!site)return;
    const points=TIDE_RUNAWAY.markers().filter(([u,v])=>full||Math.hypot(u-x,v-z)<44);
    if(!root?.visible)return points.length?points:undefined;
    for(const a of airTraffic){
      if(!a||(!full&&dist2(x,z,a)>44*44))continue;
      points.push([a.x,a.z,a.yaw,a.height]);
    }
    return points.length?points:undefined;
  }
  const attitude=new THREE.Euler();
  function groundJets(visit,dt=0){
    if(!root?.visible)return;
    for(const jet of jets){
      if(jet.owner.broken)continue;
      const a=jet.sample(elapsed+clampDelta(dt));
      if(a.height>=.85)continue;
      jet.frame.makeRotationFromEuler(attitude.set(a.pitch,a.yaw,a.roll,'YXZ')).setPosition(a.x,a.floor,a.z);
      visit(jet.frame,a.speed,jet.owner);
    }
  }
  return {build,update,reset,state,mapAircraft,groundJets,
    occupied:(...args)=>dispatch.occupied(...args),returnPath:(...args)=>dispatch.returnPath(...args)};
})();
