// 太阳、月光、天空与室内光照。太阳方向只在时间变化后重算。
const DAY3=(()=>{
  let district,underground;
  function locate(zone,below){
    district=zone;
    underground=below;
  }
  let jumped=true;
  const mix=(a,b,k)=>a+(b-a)*k;
  const sat=x=>Math.min(1,Math.max(0,x));
  function ease(a,b,x){ const k=sat((x-a)/(b-a));return k*k*(3-2*k); }
  const solar=new THREE.Vector3(), lightDir=new THREE.Vector3(), districtColor=new THREE.Color(0xffc387);
  const skies={
    oldtown:0xffba79, downtown:0x82c4ff, commercial:0xff8b75, industrial:0xbacf9a,
    waterfront:0x70e0ff, residential:0xffda9b, civic:0x99dcca, island:0xd6a4ff
  };
  const view={day:0, gold:0, dusk:0, night:0, lamps:0, sun:solar, key:lightDir, haze:0,
    cloud:0, district:districtColor, indoor:0, underground:false, flash:0, wet:0, light:0};
  function orient(){
    const a=(CityTime.hour-6)*Math.PI/12, h=Math.sin(a);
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
  function jump(){jumped=true;orient();}
  function reset(){jump();view.wet=0;view.flash=0;}
  const tmp=new THREE.Color(), tint=new THREE.Color(), white=new THREE.Color(0xffffff);
  const zenith=new THREE.Color(), horizon=new THREE.Color(), solarColor=new THREE.Color();
  function color(c){return tmp.setHex(c).convertSRGBToLinear();}
  // 使用线性颜色，让白天阴影保持天光的颜色，黄昏保留暖色和紫色的对比。
  function climate(m,weather,inside,dt,snap,flash){
    const s=view, day=s.day, d=s.dusk, g=s.gold;
    const k=jumped||snap?1:1-Math.exp(-4*dt);
    const w=weather||{}, hot=w.ash||0;
    const cloud=sat((w.cloud??.08)+.28*ease(.03,.065,w.fogDensity||0));
    tint.setHex(skies[/sail|island/.test(district?.id)?'island':district?.kind]||0xb6ccd4);
    districtColor.lerp(tint,k);
    s.underground=underground;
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
    solarColor.copy(color(CityTime.hour<12?0xffb468:0xff8752)).lerp(color(0xfff3d8),1-g);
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
  return {locate,orient,jump,reset,climate,view,zenith,horizon,solarColor};
})();
