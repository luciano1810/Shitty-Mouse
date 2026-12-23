// 设置与动态分辨率。保存画质不触碰时间、天气和线路进度。
function visualSettings(){
  const presets = [
    {name:'低',   shadow:1024, dpr:1.35, particles:.50, detail:.28, samples:0},
    {name:'中',   shadow:2048, dpr:1.70, particles:.70, detail:.55, samples:0},
    {name:'高',   shadow:4096, dpr:2.25, particles:.88, detail:1,   samples:0},
    {name:'极高', shadow:4096, dpr:2.50, particles:1,   detail:1.5, samples:4}
  ];
  const cycles = [3,6,12,24,0];
  const key='sm3.visual.v1';
  const cfg={level:matchMedia('(pointer:coarse)').matches?1:2, dynamic:true, cycle:12, start:9};
  function settings(data){
    if(!data)return;
    if(Number.isInteger(data.level) && presets[data.level])cfg.level=data.level;
    if(typeof data.dynamic==='boolean')cfg.dynamic=data.dynamic;
    if(cycles.includes(data.cycle))cfg.cycle=data.cycle;
    if(Number.isFinite(data.start) && data.start>=0 && data.start<24)cfg.start=data.start;
  }
  try{ settings(JSON.parse(localStorage.getItem(key))); }catch(e){}
  const time=createCityClock(cfg);
  const light=daylight(time,{
    district:()=>CITY3D.districtAt(rat.x/TILE,rat.y/TILE),
    underground:()=>BAYRAIL.active() && BAYRAIL.height()<-1 || TideSewer.active()
  });
  // Godot owns the individual overrides. Changing preset or loading a new
  // scene must not silently reset a custom weather or shadow setting.
  let particleLevel,shadowLevel,rangeLevel,particleCap=-1,targetMs=1000/60;
  function syncParticles(){
    const cap=presets[particleLevel??cfg.level].particles;
    if(particleCap===cap)return;
    FX3.setQuality(cap);
    WX3.setQuality(cap);
    particleCap=cap;
  }
  function display(fx,shadow,range,limit){
    particleLevel=fx;
    shadowLevel=shadow;
    rangeLevel=range;
    syncParticles();
    const target=1000/Math.min(60,limit||60);
    if(targetMs!==target){targetMs=target;resetRate();}
    if(R3.renderer)R3.applyQuality();
  }
  function advance(dt){
    if(time.advance(dt))light.orient();
  }
  function setHour(h){
    if(!Number.isFinite(h))return;
    time.setHour(h);
    light.jump();
  }
  function reset(){
    time.reset();
    light.reset();
    const resized=scale!==1;
    resetRate();
    if(resized)R3.resize();
  }
  function configure(next){
    const old=cfg.level, dyn=cfg.dynamic;
    settings(next);
    if(Number.isFinite(next?.start))setHour(cfg.start);
    if(old!==cfg.level || dyn!==cfg.dynamic){
      resetRate();
      if(R3.renderer)R3.applyQuality();
    }
    localStorage.setItem(key,JSON.stringify(cfg));
  }
  // 改动分辨率会重建帧缓冲。按多个采样窗口降档，回升更慢，避免来回跳档。
  let last=0, total=0, count=0, debt=0, scale=1, hold=0;
  function resetRate(){last=total=count=debt=hold=0;scale=1;}
  function rate(now,playing){
    if(!cfg.dynamic||!playing||document.hidden||time.elapsed<2.5){last=total=count=debt=0;return;}
    const ms=now-last;last=now;
    if(ms<=0 || ms>110 || hold>now)return;
    count++; total+=ms;
    if(total<1350)return;
    const avg=total/count;
    total=count=0;
    if(avg>targetMs*1.32)debt=Math.min(0,debt)-1;
    else if(avg<targetMs*1.08)debt=Math.max(0,debt)+1;
    else debt=0;
    if(debt>-2 && debt<3)return;
    const next=THREE.MathUtils.clamp(scale+(debt<0?-.075:.075),.85,1);
    debt=0;
    if(next!==scale){
      scale=next;hold=now+1600;
      R3.resize();
    }
  }
  function quality(renderer,sun){
    const level=shadowLevel??cfg.level,p=presets[level],shadow=sun.shadow;
    const n=Math.min(p.shadow,renderer.capabilities.maxTextureSize);
    if(shadow.mapSize.x!==n){
      shadow.map?.dispose();
      shadow.map=null;
      shadow.mapSize.set(n,n);
      shadow.needsUpdate=true;
    }
    // 对齐 Godot 级联阴影最大视距 [23,32,45,64]，消除中景树木与建筑阴影突兀跳变。
    const span=[26,36,50,70][rangeLevel??cfg.level], c=shadow.camera;
    c.left=c.bottom=-span;c.right=c.top=span;c.near=.5;c.far=226;
    c.updateProjectionMatrix();
    shadow.normalBias=[.023,.018,.011,.007][level];
    shadow.bias=[-.00039,-.00029,-.00018,-.00011][level];
    syncParticles();
  }
  const {climate,view,zenith,horizon,solarColor}=light;
  const {clock,phase}=time;
  return {configure,display,advance,setHour,reset,rate,quality,clock,phase,climate,presets,cycles,view,zenith,horizon,solarColor,
    get fx(){return particleLevel??cfg.level;},get shadowRange(){return rangeLevel??cfg.level;},
    get hour(){return time.hour;},get elapsed(){return time.elapsed;},get days(){return time.days;},
    get config(){return {...cfg};},get level(){return cfg.level;},get preset(){return presets[cfg.level];},
    get ratio(){return Math.min(presets[cfg.level].dpr,devicePixelRatio||1)*scale;},
    get scale(){return scale;}
  };
}
const DAY3=visualSettings();
window.DAY3=DAY3;
