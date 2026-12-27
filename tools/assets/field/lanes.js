// views artwalk-lane=91 artwalk-sails=19 artwalk-ribbon=19 artwalk-orbit=19
// 保留原地块和两侧建筑，在同一条原先放置了叠板的巷道中实际移动。
routes.artwalk=angle=>{
  switchFloor(0);
  const place=(x,z)=>{
    CITYGAME.goto(x-.5,z-.5);
    Object.assign(rat,{x:x*TILE,y:z*TILE,ang:Math.PI/2,inv:120,vx:0,vy:0,jumpY:0});
  };
  if(angle==='lane'){
    const f=CITY3D.fillAt(547,22),x=f.x0+f.w/2,z=f.y0+.5;
    place(x,z);
    const view=()=>look([x+.29,1.05,rat.y/TILE-1.63],[x,.3,rat.y/TILE+.54],64);
    view();
    drive=()=>{
      Tide.fieldShot='';
      if(frames>=7&&frames<87)CONTACT3.move(rat,0,.09*TILE,11);
      view();
      if(frames===43)Tide.fieldShot=label+'-middle';
    };
    report=()=>{
      note('alley',{lot:f.id,former:f.kind,width:f.w,travel:rat.y/TILE-z});
      check(STREET_SPACE.reservedLot(f)&&rat.y/TILE>f.y1+.32,'alley obstructed');
    };
    return;
  }
  const form={ribbon:0,orbit:1,sails:2}[angle];
  const sites=[];
  for(const f of CITY3D.fillers){
    if(f.kind!=='art'||Math.min(f.w,f.h)<4||Math.abs(f.seed)%3!==form)continue;
    const x=f.x0+f.w/2,z=f.y0+f.h/2;
    if(PartIndex.query(x,.12,z,.1,.46).some(o=>o.type==='sculpture'&&o.family==='park'))sites.push({f,x,z});
  }
  if(!sites.length)throw Error('missing public art '+angle);
  sites.sort((a,b)=>b.f.area-a.f.area);
  const {x,z,f}=sites[0],swap=f.w<f.h;
  const world=(u,y,v)=>[x+(swap?v:u),y,z+(swap?u:v)];
  const front=world(1.02,0,1.37);
  place(front[0],front[2]);
  const view=t=>look(world(.98-1.72*t,1.23-.55*t,3.3),[x,1.29,z],51);
  view(0);
  drive=()=>{
    Tide.fieldShot='';
    view(frames/19);
    if(frames===6)Tide.fieldShot=label+'-side';
  };
  report=()=>note('public-art',{lot:f.id,x,z,angle,sites:sites.length});
};
