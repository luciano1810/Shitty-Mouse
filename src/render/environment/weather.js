// 天气的模拟值由 WX 发布，绘制层只平滑可见强度。建模和每帧的提交保持原有顺序。
const WX3=(()=>{
  const frame={
    anchor:{x:0,z:0},dummy:new THREE.Object3D(),quality:1,time:0,curType:'clear',
    rainAmt:0,snowAmt:0,ashAmt:0,fogAmt:0,cloudAmt:0,stormAmt:0,snowCover:0,
    windX:0,windZ:0,windSpeed:0,flashAmt:0,indoor:false,cabin:null,
    // 移动车厢只遮住车内的粒子。雨线和阵风沿整条线段检查，车窗外仍绘制天气。
    sheltered(p,dx=0,dy=0,dz=0){
      return this.cabin&&ContactMath.ray(this.cabin,p.x,p.y,p.z,dx,dy,dz,.045)<=1;
    }
  };
  const rain=precipitation(frame);
  const wind=windParticles(frame);
  const sky=cloudLayers(frame);
  const lightning=lightningLayers(frame);
  let ready=false,userQuality=1,lastType='',strikeCount=0;
  const _fwd = new THREE.Vector3();
  // 降水体积沿镜头朝向前移，避免一半雨丝落在镜头后方。
  function updateAnchor(){
    frame.camera.getWorldDirection(_fwd);
    _fwd.y = 0;
    const l = Math.hypot(_fwd.x, _fwd.z);
    if (l < 0.001){ _fwd.x = 0; _fwd.z = -1; }
    else { _fwd.x /= l; _fwd.z /= l; }
    frame.anchor.x = frame.camera.position.x + _fwd.x * 8;
    frame.anchor.z = frame.camera.position.z + _fwd.z * 8;
  }

  function init(scene,camera,weather,outside){
    if(ready)return api;
    Object.assign(frame,{scene,camera,outdoorWorld:outside,textures:weatherTextures()});
    rain.buildRain();
    rain.buildSnow();
    wind.buildAsh();
    wind.buildGust();
    sky.buildFog();
    rain.buildSplashes();
    rain.buildPrints();
    rain.buildCover();
    sky.buildClouds();
    lightning.build();
    ready=true;
    R3.setMood(weather,0,true,0);
    return api;
  }

  function reset(){
    lastType='';
    strikeCount=0;
    rain.reset();
    lightning.reset();
  }

  function readWeather(st,dt){
    frame.indoor=st.indoor;
    frame.curType=st.type;
    strikeCount=st.strikeCount;
    const snap=!lastType||lastType!==st.type&&st.blend>=.999;
    lastType=st.type;
    const k=snap?1:1-Math.exp(-dt*4.2);
    const {clamp01,lerp}=CityMath;
    frame.rainAmt=st.indoor?0:lerp(frame.rainAmt,clamp01(st.rain),k);
    frame.snowAmt=st.indoor?0:lerp(frame.snowAmt,clamp01(st.snow),k);
    frame.ashAmt=st.indoor?0:lerp(frame.ashAmt,clamp01(st.ash),k);
    frame.fogAmt=lerp(frame.fogAmt,clamp01(st.fogAmt),k)*(st.indoor?.2:1);
    frame.cloudAmt=lerp(frame.cloudAmt,clamp01(st.cloud),k);
    const storm=st.type==='storm'?clamp01(st.intensity):0;
    frame.stormAmt=snap?storm:lerp(frame.stormAmt,storm,1-Math.exp(-dt*3.2));
    frame.snowCover=clamp01(st.snowCover);
    frame.windX=st.wind.x;
    frame.windZ=st.wind.y;
    frame.windSpeed=st.windSpeed;
    return snap;
  }

  function setQuality(q){
    frame.quality=userQuality=CityMath.clamp(q,.35,1);
    return api;
  }

  function update(dt,state){
    frame.time+=dt;
    frame.quality=Math.min(userQuality,state.fxQuality);
    frame.floorNow=state.floor;
    frame.cabin=state.cabin;
    frame.dpr=R3.pixelRatio;
    frame.pxScale=R3.renderer.height/ScreenProjection.height(frame.camera);
    updateAnchor();
    const snap=readWeather(state.weather,dt);
    lightning.update(state.weather,dt,state.flash);
    R3.setMood(state.weather,dt,snap,frame.flashAmt);
    rain.update(dt);
    wind.update(dt);
    sky.updateFogPuffs(dt);
    rain.ground(dt,state.rat);
    sky.updateClouds(dt);
  }

  function stats(){
    return {
      ready,type:frame.curType,indoor:frame.indoor,quality:+frame.quality.toFixed(2),
      ...rain.stats(),...wind.stats(),...sky.stats(),...lightning.stats(),
      lightning:strikeCount,flashes:strikeCount,
      wind: { x: +frame.windX.toFixed(2), z: +frame.windZ.toFixed(2) },
      windSpeed: +frame.windSpeed.toFixed(2),
      drawCalls: ready ? R3.renderer.info.render.calls : 0,
      mood: ready ? R3.getMood() : null
    };
  }
  const api={init,update,reset,stats,setQuality,ready:()=>ready,camera:()=>frame.camera};
  return api;
})();
