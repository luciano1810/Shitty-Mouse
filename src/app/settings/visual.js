// 设置与动态分辨率。保存画质不触碰时间、天气和线路进度。
const VisualSettings=(()=>{
  const {limits,presets}=Graphics;
  const cycles = [3,6,12,24,0];
  const key='sm3.visual.v1';
  let dynamic=true;
  const cfg=()=>({level:limits.level,dynamic,...CityTime.settings});
  function settings(data){
    if(!data)return;
    if(Number.isInteger(data.level) && presets[data.level])limits.level=data.level;
    if(typeof data.dynamic==='boolean')dynamic=data.dynamic;
    if(cycles.includes(data.cycle))CityTime.settings.cycle=data.cycle;
    if(Number.isFinite(data.start) && data.start>=0 && data.start<24)CityTime.settings.start=data.start;
  }
  settings(Preferences.json(key));
  CityTime.reset();
  DAY3.jump();
  // Godot owns the individual overrides. Changing preset or loading a new
  // scene must not silently reset a custom weather or shadow setting.
  let particleCap=-1,targetMs=1000/60;
  function syncParticles(){
    const cap=presets[Graphics.fx].particles;
    if(particleCap===cap)return;
    FX3.setQuality(cap);
    WX3.setQuality(cap);
    particleCap=cap;
  }
  function display(fx,shadow,range,limit,fog=true){
    limits.particles=fx;
    limits.shadow=shadow;
    limits.range=range;
    limits.fog=fog;
    syncParticles();
    const target=1000/Math.min(60,limit||60);
    if(targetMs!==target){targetMs=target;resetRate();}
    if(R3.renderer)R3.applyQuality();
  }
  function advance(dt){
    if(CityTime.advance(dt))DAY3.orient();
  }
  function setHour(h){
    if(!Number.isFinite(h))return;
    CityTime.setHour(h);
    DAY3.jump();
  }
  function reset(){
    CityTime.reset();
    DAY3.reset();
    const resized=limits.scale!==1;
    resetRate();
    if(resized)R3.resize();
  }
  function configure(next){
    const old=limits.level, dyn=dynamic;
    settings(next);
    if(Number.isFinite(next?.start))setHour(CityTime.settings.start);
    if(old!==limits.level || dyn!==dynamic){
      resetRate();
      syncParticles();
      if(R3.renderer)R3.applyQuality();
    }
    Preferences.save(key,cfg());
  }
  // 改动分辨率会重建帧缓冲。按多个采样窗口降档，回升更慢，避免来回跳档。
  let last=0, total=0, count=0, debt=0, hold=0;
  function resetRate(){last=total=count=debt=hold=0;limits.scale=1;}
  function rate(now,playing){
    if(!dynamic||!playing||CityTime.elapsed<2.5){last=total=count=debt=0;return;}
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
    const next=clamp(limits.scale+(debt<0?-.075:.075),.85,1);
    debt=0;
    if(next!==limits.scale){
      limits.scale=next;hold=now+1600;
      R3.resize();
    }
  }
  return {configure,display,advance,setHour,reset,rate,syncParticles,get config(){return cfg();}};
})();
