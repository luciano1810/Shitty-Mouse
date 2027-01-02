// 太阳、月光、天空与室内光照。太阳方向只在时间变化后重算。
const DAY3=(()=>{
  let district,underground;
  function locate(zone,below){
    district=zone;
    underground=below;
  }
  let jumped=true;
  const {lerp:mix,clamp01:sat,smooth01}=CityMath;
  function ease(a,b,x){ return smooth01((x-a)/(b-a)); }
  const solar=new THREE.Vector3(), lightDir=new THREE.Vector3(), districtColor=new THREE.Color(0xffc387);
  const skies={
    oldtown:0xffba79, downtown:0x82c4ff, commercial:0xff8b75, industrial:0xbacf9a,
    waterfront:0x70e0ff, residential:0xffda9b, civic:0x99dcca, island:0xd6a4ff
  };
  const view={day:0, gold:0, dusk:0, night:0, lamps:0, street:0, headlights:0, interior:1,
    sun:solar, key:lightDir, haze:0,
    cloud:0, district:districtColor, indoor:0, underground:false, flash:0, wet:0, rain:0, runoff:0, light:0};
  function orient(){
    const a=(CityTime.hour-6)*Math.PI/12, h=Math.sin(a);
    // Lower winter arc over the bay. Rotate sun disc, sky, reflections
    // and shadow direction together, leaving the city's lamp clock intact.
    const east=Math.cos(a),south=.848*h;
    solar.set(.8660254*east-.5*south,.53*h,.5*east+.8660254*south).normalize();
    const t=h*.87;
    view.day=ease(-.16,.30,t);
    view.dusk=ease(-.27,.025,t)*(1-ease(.04,.43,t));
    view.gold=ease(-.06,.09,t)*(1-ease(.12,.58,t));
    view.night=1-ease(-.30,.025,t);
    view.lamps=1-ease(-.055,.19,t);
    // 换月光时直射光强度降至零。掠射角保留下限，防止近地投影无限伸长。
    lightDir.copy(solar).multiplyScalar(t<0?-1:1);
    lightDir.y=Math.max(.115,lightDir.y);
    lightDir.normalize();
  }
  orient();
  function jump(){jumped=true;orient();}
  function reset(){jump();view.wet=view.rain=view.runoff=view.flash=0;}
  const tmp=new THREE.Color(), tint=new THREE.Color(), white=new THREE.Color(0xffffff);
  const zenith=new THREE.Color(), horizon=new THREE.Color(), solarColor=new THREE.Color();
  function color(c){return tmp.setHex(c).convertSRGBToLinear();}
  // 使用线性颜色，让白天阴影保持天光的颜色，黄昏保留暖色和紫色的对比。
  function climate(m,weather,inside,dt,snap,flash){
    const s=view, day=s.day, d=s.dusk, g=s.gold;
    const k=jumped||snap?1:1-Math.exp(-4*dt);
    const w=weather||{}, hot=w.ash||0;
    const cloud=sat((w.cloud??.08)+.28*ease(.03,.065,w.fogDensity||0));
    tint.copy(color(skies[/sail|island/.test(district?.id)?'island':district?.kind]||0xb6ccd4));
    districtColor.lerp(tint,k);
    s.underground=underground;
    s.indoor=mix(s.indoor,inside||underground?1:0,k);
    s.cloud=mix(s.cloud,cloud,k);
    s.haze=sat((w.fogDensity||.01)*11);
    // 路面可见度也控制灯罩、光柱与地面反光，室内装饰灯只跟随时刻。
    s.street=Math.max(s.lamps,.42*ease(.72,1,s.cloud),.36*ease(.32,.7,s.haze));
    s.headlights=Math.max(s.street,.76*ease(.16,.65,s.haze));
    s.interior=underground?1:1-.35*day*(1-.72*s.cloud);
    s.flash=underground?0:Math.min(1,flash||0)*(1-.78*s.indoor);
    s.wet=mix(s.wet,Math.max(0,(w.wetness||0)-.06),jumped||snap?1:1-Math.exp(-dt*(w.rain>.1?1.2:.25)));
    // 水膜跟随原有湿度，低处的残水独立蒸发。只供视觉使用，轮胎抓地和灭火读原值。
    s.rain=sat(w.rain||0);
    const standing=Math.max(0,s.wet*(1-.86*sat(w.snowCover||0)));
    const drain=.102+.084*day*(1-cloud)+.006*Math.min(8,w.windSpeed||0);
    const speed=standing>s.runoff?(jumped||snap?1:1-Math.exp(-dt*1.34)):1-Math.exp(-dt*drain);
    s.runoff=mix(s.runoff,standing,speed);
    if(s.runoff<.002)s.runoff=0;
    const sunlit=1-s.cloud*.84, warmth=g*sunlit, veil=day*s.cloud;
    const room=s.indoor, outside=1-room;
    zenith.copy(color(0x071333)).lerp(color(0x665583),d*.67).lerp(color(0x1966ba),day*(1-.67*d))
      .lerp(color(0x95a7be),veil*.94).lerp(color(0x986957),hot*.62);
    horizon.copy(color(0x464577)).lerp(color(0xffebca),day).lerp(color(0xff9960),d*(1-.72*s.cloud))
      .lerp(color(0xc2cdd7),veil*.85).lerp(color(0xd89b73),hot*.64);
    solarColor.copy(color(CityTime.hour<12?0xffab64:0xff8752)).lerp(color(0xffefd4),1-g)
      .lerp(color(0xffd0af),.42*day*sunlit);
    m.fogColor.lerp(horizon,day*.92+(1-day)*(.38+.58*d)).lerp(districtColor,.016*outside*(1-day));
    m.fogDensity*=mix(1,.78,day);
    m.hemiSky.lerp(color(0xb6caf1),.40).lerp(color(0x92bcff),day).lerp(color(0xb6bacd),veil*.84);
    m.hemiGround.lerp(color(0x705862),.14).lerp(color(0xcdad92),day*.83);
    m.ambientColor.lerp(color(0xa7c5f0),.38).lerp(color(0xefedff),day*.92);
    // Keep the skylight cool opposite the sun. Warm low-angle light returns
    // from the ground, strongest in the open and subdued under a cloud layer.
    m.hemiSky.lerp(districtColor,.055*(1-day)).lerp(color(0xc8c3df),warmth*.23);
    m.ambientColor.lerp(color(0xffc6ad),warmth*.16*outside);
    // 夜间漫反射保留墙面和角色轮廓。阴天的散射已计入天气表。
    const nightFill=(1-day)*(1-s.cloud);
    m.hemiSky.lerp(color(0xffebd7),.19*room*(1-day));
    m.ambientColor.lerp(color(0xffe5c9),room*(.54-.31*day)).lerp(color(0xdb956b),hot*.33);
    m.hemiIntensity=mix(m.hemiIntensity+.16,1.02+.25*s.cloud,day)+.20*d+.14*nightFill;
    m.ambientIntensity=mix(m.ambientIntensity+.10,.38,day)+room*(.18+.17*(1-day))+.10*nightFill;
    // 日月交替时先收掉直射，避免同一束光在地平线两端翻转。
    m.moonColor.lerp(solarColor,ease(-.025,.025,solar.y));
    const direct=2.55*sunlit*(.59+.41*Math.max(0,solar.y));
    const moon=m.moonIntensity*(1-.76*s.cloud)*(.72+.28*Math.max(0,-solar.y));
    m.moonIntensity=1.33*(solar.y>0?direct:moon*.76)*ease(.012,.155,Math.abs(solar.y))*(1-room*(.67-.43*day*sunlit));
    if(s.underground){
      m.moonIntensity=0;
      m.hemiSky.copy(color(0xb4cadb));m.ambientColor.copy(color(0xf5ece1));
      m.hemiIntensity=.78;m.ambientIntensity=.42;
    }
    if(!s.underground){
      // Daylight openings retain a cool indirect component inside. Keep the
      // night floor of the lighting curve independent of the street lamps.
      m.ambientIntensity+=room*day*(.22+.17*s.cloud);
      m.hemiIntensity+=day*(room*.12-.12*outside*sunlit);
      // A cooler open shade separates the trunk from the canopy. Keep
      // skin, pale stone and timber out of the overbright yellow band.
      solarColor.lerp(color(0xffdcc0),.23*outside*day*sunlit);
      m.moonColor.lerp(solarColor,outside*day);
      m.ambientIntensity-=.045*outside*day*sunlit;
    }
    s.light=m.moonIntensity;
    m.exposure=underground?1.09:mix(1.09+.16*(m.exposure-1),1.01,day)+.044*d+.045*room;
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
