// 天气的模拟值由 WX 发布。雨丝和低空雾由 Godot 直接绘制。
const WX3=(()=>{
  const frame={
    anchor:{x:0,z:0},dummy:new THREE.Object3D(),quality:1,time:0,curType:'clear',
    rainAmt:0,snowAmt:0,ashAmt:0,galeAmt:0,mist:0,cloudAmt:0,stormAmt:0,snowCover:0,
    windX:0,windZ:0,windSpeed:0,flashAmt:0,indoor:false,cabin:null,
    // 车厢只遮住车内的粒子。雨丝着色器复用同一盒子的三个轴。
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
  // 雪片和风里的碎屑集中在镜头前方。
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
    rain.buildSnow();
    wind.buildAsh();
    wind.buildGust();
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
    const blend=CityMath.smooth01(st.blend);
    frame.galeAmt=st.indoor?0:st.type==='gale'?blend:st.prev==='gale'?1-blend:0;
    // 雨幕只柔化远景，浓雾额外计算低空雾层。
    frame.mist=st.indoor?0:THREE.MathUtils.smoothstep(st.fogAmt,.48,1);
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
    frame.baseY=state.baseY;
    frame.cinematic=state.cinematic;
    frame.cabin=state.cabin;
    updateAnchor();
    const snap=readWeather(state.weather,dt);
    lightning.update(state.weather,dt,state.flash);
    R3.setMood(state.weather,dt,snap,frame.flashAmt);
    rain.update(dt);
    wind.update(dt);
    rain.ground(dt,state.rat);
    sky.updateClouds(dt);
  }

  // 街面雨幕和雾层的尽头。升高时平滑恢复全景，不改相机、碰撞或生成视域。
  function visibility(camera){
    if(frame.indoor||frame.cinematic||camera!==frame.camera||Graphics.limits.fog===false||
       DAY3.view.underground||camera.isOrthographicCamera)return 0;
    const veil=Math.min(1,frame.mist+frame.rainAmt*(.8+.2*frame.stormAmt));
    const cover=veil*(1-THREE.MathUtils.smoothstep(camera.position.y,8,18));
    return cover>96/camera.far?96/cover:0;
  }

  // 像素焦距随视角、分辨率变化。离开街面时逐渐推远细节切换点。
  function projection(eye){
    if(Tide.fullDetail||frame.indoor||frame.cinematic||eye!==frame.camera||!eye.isPerspectiveCamera||
       DAY3.view.underground||Graphics.level===3||Tide.rtLighting||Tide.inspectionCamera)return 0;
    const outdoor=1-THREE.MathUtils.smoothstep(eye.position.y,5,14);
    return outdoor>0?innerHeight*.5*eye.projectionMatrix.elements[5]/outdoor:0;
  }

  function submit(env){
    if(frame.mist>0&&!env.underground)env.mist=frame.mist;
    rain.submit(env);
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
  const api={init,update,reset,visibility,projection,submit,stats,setQuality,ready:()=>ready,camera:()=>frame.camera};
  return api;
})();
