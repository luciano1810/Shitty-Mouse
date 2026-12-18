/* 潮湾市的民用时间只随游戏模拟步进。天气决定云量、能见度和直射光衰减，
   不接管太阳。时钟、画质和阴影参数由两个设置面板共用。 */
const DAY3 = (function(){
  'use strict';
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
  const mix=(a,b,k)=>a+(b-a)*k;
  const sat=x=>Math.min(1,Math.max(0,x));
  function ease(a,b,x){ const k=sat((x-a)/(b-a));return k*k*(3-2*k); }
  let hour=cfg.start, seconds=0, days=0, jumped=true;
  // Godot owns the individual overrides. Changing preset or loading a new
  // scene must not silently reset a custom weather or shadow setting.
  let particleLevel,shadowLevel,rangeLevel,particleCap=-1,targetMs=1000/60;
  function syncParticles(){
    const cap=presets[particleLevel??cfg.level].particles;
    if(particleCap===cap)return;
    window.FX3?.setQuality(cap);
    window.WX3?.setQuality(cap);
    particleCap=cap;
  }
  function display(fx,shadow,range,limit){
    particleLevel=fx;
    shadowLevel=shadow;
    rangeLevel=range;
    syncParticles();
    const target=1000/Math.min(60,limit||60);
    if(targetMs!==target){targetMs=target;resetRate();}
    if(typeof R3!=='undefined'&&R3.renderer)R3.applyQuality();
  }
  const solar=new THREE.Vector3(), lightDir=new THREE.Vector3(), districtColor=new THREE.Color(0xffc387);
  const skies={
    oldtown:0xffba79, downtown:0x82c4ff, commercial:0xff8b75, industrial:0xbacf9a,
    waterfront:0x70e0ff, residential:0xffda9b, civic:0x99dcca, island:0xd6a4ff
  };
  const view={day:0, gold:0, dusk:0, night:0, lamps:0, sun:solar, key:lightDir, haze:0,
    cloud:0, district:districtColor, indoor:0, underground:false, flash:0, wet:0, light:0};
  function orient(){
    const a=(hour-6)*Math.PI/12, h=Math.sin(a);
    solar.set(Math.cos(a),h*.87,.493*h).normalize();
    const t=solar.y;
    view.day=ease(-.16,.30,t);
    view.dusk=ease(-.27,.025,t)*(1-ease(.04,.43,t));
    view.gold=ease(-.06,.09,t)*(1-ease(.12,.58,t));
    view.night=1-ease(-.30,.025,t);
    view.lamps=1-ease(-.10,.15,t);
    // 换月光时直射光强度降至零。掠射角保留下限，防止近地投影无限伸长。
    lightDir.copy(solar).multiplyScalar(t<0?-1:1);
    lightDir.y=Math.max(.145,lightDir.y);
    lightDir.normalize();
  }
  orient();
  function advance(dt){
    if(!Number.isFinite(dt)||dt<=0)return;
    seconds+=dt;
    if(!cfg.cycle)return;
    hour+=dt*24/(cfg.cycle*60);
    days+=Math.floor(hour/24);
    hour%=24;
    orient();
  }
  function setHour(h){
    if(!Number.isFinite(h))return;
    hour=((h%24)+24)%24;
    jumped=true;
    orient();
  }
  function reset(){
    days=0; seconds=0; setHour(cfg.start);
    view.wet=0;view.flash=0;
    const resized=scale!==1;
    resetRate();
    if(resized && typeof R3!=='undefined')R3.resize();
  }
  function clock(h=hour){
    const n=Math.floor(h*60+1e-7)%1440;
    return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  }
  function phase(h=hour){
    return h<5?'深夜':h<7?'日出':h<11?'上午':h<14?'正午':h<17?'午后':h<19?'日落':h<22?'夜晚':'深夜';
  }
  function configure(next){
    const old=cfg.level, dyn=cfg.dynamic;
    settings(next);
    if(Number.isFinite(next?.start))setHour(cfg.start);
    if(old!==cfg.level || dyn!==cfg.dynamic){
      resetRate();
      if(typeof R3!=='undefined' && R3.renderer)R3.applyQuality();
    }
    try{localStorage.setItem(key,JSON.stringify(cfg));}catch(e){}
  }
  // 改动分辨率会重建帧缓冲。按多个采样窗口降档，回升更慢，避免来回跳档。
  let last=0, total=0, count=0, debt=0, scale=1, hold=0;
  function resetRate(){last=total=count=debt=hold=0;scale=1;}
  function rate(now,playing){
    if(!cfg.dynamic||!playing||document.hidden||seconds<2.5){last=total=count=debt=0;return;}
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
  const tmp=new THREE.Color(), tint=new THREE.Color(), white=new THREE.Color(0xffffff);
  const zenith=new THREE.Color(), horizon=new THREE.Color(), solarColor=new THREE.Color();
  function color(c){return tmp.setHex(c).convertSRGBToLinear();}
  // 使用线性颜色，让白天阴影保持天光的颜色，黄昏保留暖色和紫色的对比。
  function climate(m,weather,inside,dt,snap,flash){
    const s=view, day=s.day, d=s.dusk, g=s.gold;
    const k=jumped||snap?1:1-Math.exp(-4*dt);
    const w=weather||{}, hot=w.ash||0;
    const cloud=sat((w.cloud??.08)+.28*ease(.03,.065,w.fogDensity||0));
    const district=window.CITY3D?.districtAt(rat.x/40,rat.y/40);
    tint.setHex(skies[/sail|island/.test(district?.id)?'island':district?.kind]||0xb6ccd4);
    districtColor.lerp(tint,k);
    s.underground=(typeof BAYRAIL!=='undefined' && BAYRAIL.active() && BAYRAIL.height()<-1) ||
      (typeof TideSewer!=='undefined' && TideSewer.active());
    s.indoor=mix(s.indoor,inside?1:0,k);
    s.cloud=mix(s.cloud,cloud,k);
    s.haze=sat((w.fogDensity||.01)*11);
    s.flash=Math.min(1,flash||0);
    s.wet=mix(s.wet,Math.max(0,(w.wetness||0)-.06),jumped||snap?1:1-Math.exp(-dt*(w.rain>.1?1.2:.25)));
    const sunlit=1-s.cloud*.84, warmth=g*sunlit, veil=day*s.cloud;
    const room=s.indoor, outside=1-room;
    zenith.copy(color(0x08142c)).lerp(color(0x665583),d*.67).lerp(color(0x3986d7),day*(1-.67*d))
      .lerp(color(0x95a7be),veil*.94).lerp(color(0x986957),hot*.62);
    horizon.copy(color(0x273753)).lerp(color(0xd6edfa),day).lerp(color(0xff9960),d*(1-.72*s.cloud))
      .lerp(color(0xc2cdd7),veil*.85).lerp(color(0xd89b73),hot*.64);
    solarColor.copy(color(hour<12?0xffb468:0xff8752)).lerp(color(0xfff3d8),1-g);
    m.fogColor.lerp(horizon,day*.92+(1-day)*(.38+.58*d)).lerp(districtColor,.016*outside*(1-day));
    m.fogDensity*=mix(1,.78,day);
    m.hemiSky.lerp(color(0xadbde8),.19).lerp(color(0x9ecaff),day).lerp(color(0xb6bacd),veil*.84);
    m.hemiGround.lerp(color(0x705862),.14).lerp(color(0xcdad92),day*.83);
    m.ambientColor.lerp(color(0x9dbcf0),.13).lerp(color(0xf1f6ff),day*.92);
    m.hemiSky.lerp(districtColor,.055*(1-day)).lerp(color(0xffc1a0),warmth*.29);
    m.ambientColor.lerp(color(0xffd8b4),room*.20).lerp(color(0xdb956b),hot*.33);
    m.hemiIntensity=mix(m.hemiIntensity+.16,1.02+.25*s.cloud,day)+.20*d;
    m.ambientIntensity=mix(m.ambientIntensity+.10,.38,day)+room*.18;
    m.moonColor.lerp(solarColor,ease(-.04,.02,solar.y));
    const direct=2.26*sunlit*(.58+.42*Math.max(0,solar.y));
    m.moonIntensity=(solar.y>0?direct:m.moonIntensity+.12)*ease(0,.13,Math.abs(solar.y))*(1-.48*room);
    if(s.underground){
      m.moonIntensity=0;
      m.hemiSky.copy(color(0xb4cadb));m.ambientColor.copy(color(0xf5ece1));
      m.hemiIntensity=.78;m.ambientIntensity=.42;
    }
    s.light=m.moonIntensity;
    m.exposure=mix(Math.max(1,m.exposure),.99,day)+.068*d;
    m.stars*=s.night;m.moonOpacity*=s.night;m.moonHaloOpacity*=s.night;
    if(s.flash){
      m.hemiIntensity+=s.flash*1.6; m.ambientIntensity+=s.flash*.86;
      m.hemiSky.lerp(white,s.flash*.60);horizon.lerp(white,s.flash*.55);zenith.lerp(white,s.flash*.4);
    }
    const force=jumped;
    jumped=false;
    return force;
  }
  return {configure,display,advance,setHour,reset,rate,quality,clock,phase,climate,presets,cycles,view,zenith,horizon,solarColor,
    get fx(){return particleLevel??cfg.level;},get shadowRange(){return rangeLevel??cfg.level;},
    get hour(){return hour;},get elapsed(){return seconds;},get days(){return days;},
    get config(){return {...cfg};},get level(){return cfg.level;},get preset(){return presets[cfg.level];},
    get ratio(){return Math.min(presets[cfg.level].dpr,devicePixelRatio||1)*scale;},
    get scale(){return scale;}
  };
})();
window.DAY3=DAY3;
