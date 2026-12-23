// The departure hall wall is the back of platform 1. Local x follows the
// train, +z crosses the platform towards T1. Both floors end at the same seam.
const TIDE_STATION_LINK=(()=>{
  'use strict';
  const half=1.5,clear=1.4,apron=7.28;
  let gate=null;

  function available(){
    return !!gate && !gate.control.broken && !gate.reader.broken && !CITYBREACH.ruined(TIDE_SITE.terminal.id);
  }
  function open(v){
    return available() && (v===undefined || Number.isFinite(v) && Math.abs(v-gate.centre)<=clear+.00001);
  }
  function sync(){
    if(!gate)return;
    gate.leds.visible=available();
    gate.shutter.visible=!gate.leds.visible;
  }
  function build(root,platform,axis,base){
    const t=TIDE_SITE.terminal;
    const [start,centre]=TIDE_SITE.local(axis.x,axis.z),end=t.stationOffset;
    const angle=-Math.atan2(axis.dz,axis.dx),readerU=1.884,readerV=end-.646,lintel=end-.338;
    const group=TIDE_KIT.branch(root,'A / T1 · 站台直达出发厅');
    const k=new TIDE_KIT.Kit(group,0);
    const navy='#193e50',edge='#90adb7',pale='#dce5e4',blue='#779dff',gold='#ffc355';
    const link={centre,control:null,reader:null,shutter:null,leds:null};
    // Both readers stand outside the clear doorway. Match their contacts to
    // their orientation so a dash down the aisle cannot hit a rotated AABB.
    function fitting(type,x,z,w,h,d,draw){
      return CITYPARTS.group(type,o=>{
        const c=axis.dx,s=axis.dz;
        CITYPARTS.bounds(o,axis.x+x*c-z*s,base,axis.z+x*s+z*c,
          Math.abs(c*w)+Math.abs(s*d),h,Math.abs(s*w)+Math.abs(c*d));
        const reach=w/2,n=Math.max(1,Math.ceil((d-w)/.112));
        o.feet=[];
        for(let i=0;i<=n;i++){
          const a=z+(i/n-.5)*(d-w);
          o.feet.push({x:axis.x+x*c-a*s,z:axis.z+x*s+a*c,r:reach});
        }
        platform.box(x,z,w,d,0,h);
        k.object(o,draw);
      },'station','metro');
    }
    k.at(axis.x,base,axis.z,angle,()=>{
      // A flush guide strip from all three door positions. Leave the
      // platform-edge warning strip and both stair stringers clear.
      const reach=RailSection.profile.spacing;
      for(const s of [-1,1]){
        k.box(s*(reach+.3)/2,.001,4.39,reach-.30,.002,.076,gold);
        for(let a=1.29;a<reach;a+=2.17)for(const b of [-1,1])
          k.box(s*a,.0015,4.39+b*.123,.375,.003,.063,gold,'gloss',-s*b*.65);
        k.box(s*1.29,.001,(4.74+end)/2,.043,.002,end-4.79,blue,'gloss');
        // At the end cars, the exit is along the platform, not up the
        // stairs. The arrows point towards the centre from inside the train.
        const top=s<0?3.255:3.335;
        for(const a of [-.62,.62])k.box(s*reach+a,(top+2.84)/2,4.55,.05,top-2.84,.05,edge,'metal');
        k.box(s*reach,2.59,4.55,2.09,.52,.076,navy,'metal');
        k.sign(s*reach,2.59,4.505,2.07,.503,s<0?'←  T1  出发厅':'T1  出发厅  →','DEPARTURES   /   2F');
      }
      for(const x of [-.052,.052])k.box(x,.001,(4.34+end)/2,.034,.002,end-4.38,gold);
      for(const z of [4.95,5.97,6.99])for(const s of [-1,1])
        k.box(s*.165,.0015,z,.417,.003,.072,gold,'gloss',s*.58);

      k.box(0,2.735,lintel,3.47,.152,.143,navy,'metal');
      k.box(0,2.468,lintel,3.057,.505,.086,navy,'metal');
      k.sign(0,2.468,lintel-.05,3.037,.49,'↑  T1  出发厅','DEPARTURES   /   2F');
      k.sign(0,2.468,lintel+.05,3.037,.49,'A   帆影码头  ↑','AIRPORT LINK   /   转乘 R 线',0,navy,pale,blue);
      for(const s of [-1,1]){
        const jamb=s*1.632;
        k.box(jamb,1.389,lintel,.12,2.778,.119,edge,'metal');
        platform.box(jamb,lintel,.12,.119,0,2.778);
        const x=s*readerU,z=readerV;
        const unit=fitting(s<0?'doorKiosk':'turnstile',x,z,.337,1.06,.784,()=>{
          k.box(x,.47,z,.315,.94,.763,edge,'metal');
          k.box(x,.968,z,.337,.114,.784,navy,'metal');
          k.box(x,.476,z-.383,.244,.71,.024,navy,'gloss');
          k.box(x,1.035,z-.194,.187,.036,.212,'#38586b','gloss');
          k.box(x,1.035,z+.184,.187,.036,.118,s<0?gold:blue,'emit');
        });
        if(s<0)link.control=unit;
        else link.reader=unit;
      }
    });
    k.finish();
    const leds=link.leds=TIDE_KIT.branch(group,'T1 · 闸机放行',axis.x,base,axis.z,angle);
    const ok=new TIDE_KIT.Kit(leds,0);
    for(const s of [-1,1]){
      ok.box(s*readerU,.745,readerV-.403,.163,.099,.016,'#88f2cd','emit');
      ok.box(s*readerU,1.055,readerV-.194,.13,.008,.035,'#88f2cd','emit');
      ok.box(s*1.632,1.872,lintel-.067,.067,1.437,.016,'#88f2cd','emit');
    }
    ok.finish();
    const closed=link.shutter=TIDE_KIT.branch(group,'T1 · 检修卷闸',axis.x,base,axis.z,angle);
    const shutter=new TIDE_KIT.Kit(closed,0),z=end-.169;
    shutter.box(0,1.342,z,3,2.684,.097,'#536775','metal');
    for(let i=0;i<17;i++)shutter.box(0,.09+i*.16,z,3,.022,.117,edge,'metal');
    for(const y of [.23,1.97])shutter.box(0,y,z,3,.086,.137,'#f49350','emit');
    shutter.sign(0,1.14,z-.069,2.48,.70,'闸口关闭','请经站厅前往地面入口',Math.PI,'#692d20',pale);
    shutter.sign(0,1.14,z+.069,2.48,.70,'闸口关闭','请从航站楼正门绕行',0,'#692d20',pale);
    shutter.finish();
    platform.box(0,z,3,.14,0,2.69,false,{get broken(){return available();}});
    link.control.beforeBreak=link.reader.beforeBreak=()=>{
      closed.visible=true;leds.visible=false;
      UI3.toast('T1 直达闸口受损，请从站厅或航站楼正门绕行','warn');
      return sync;
    };
    gate=link;
    sync();
    return {start,centre,end,readerU,readerV,group};
  }
  return {build,open,sync,half,clear,apron};
})();
