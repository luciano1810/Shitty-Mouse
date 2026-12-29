// 寻路用米格，实体接触、坐姿、梯段和门洞保留图纸精度。
function policeLayout(p,b,rec){
  const {cx,cz,proposal,heights,contains,panels}=PolicePlan;
  const level=p.level;
  Object.assign(p,{policeStation:true,liveInterior:true,hours:rec.hours,programLabel:rec.theme,
    directoryLabels:b.floors.map(f=>f.label),ceilY:p.floorY+rec.height,surfaceY:0,kit:rec.theme,
    fittings:[],seats:{},shopDevices:[],activities:[],reservedContacts:[],lanes:new Uint8Array(p.w*p.h)});
  RoomLayout.openRoom(p,b);
  if(!level){
    const gx=Math.floor(PolicePlan.entry.cx)-p.x0,gy=Math.floor(PolicePlan.entry.cz-1)-p.y0;
    Object.assign(p.entrance,{insideX:gx,insideY:gy});
    p.exit=RoomLayout.roomPoint(p,gx,gy,{x:PolicePlan.entry.cx,y:PolicePlan.entry.cz-1,
      wx:PolicePlan.entry.cx*TILE,wz:(PolicePlan.entry.cz-1)*TILE,side:'S'});
  }
  for(const [q,[x,z,w,h]] of [[p.stairs,PolicePlan.stairs],[p.elevator,PolicePlan.lift]]){
    Object.assign(q,{x:cx+x,y:cz+z,wx:(cx+x)*TILE,wz:(cz+z)*TILE,shaftWidth:w,shaftDepth:h});
  }
  p.elevator.doorHalf=.984;
  Object.assign(p.stairs,{first:0,last:3,turnDepth:1.45,steps:12,
    rise:level<3?heights[level+1]-heights[level]:4.2,downRise:level?heights[level]-heights[level-1]:undefined});
  if(level===3)p.stairs.headroom=rec.height;
  const zones=[
    [['出勤车库',-21,-8,10,13],['综合服务',-10,-2,16,7],['等候区',6,1,4,4],['失物招领',11,-4,6,8]],
    [['物证保管',-21,-8,10,13],['案卷室',-10,0,8,5],['谈话室',-2,-8,6,7],['影像采集室',5,-3,12,7]],
    [['交班简报室',-21,-8,10,13],['指挥调度厅',0,-6,16,11]],
    [['海防值班室',-19,-7,9,10],['海图桌',-2,-5,9,7],['观海平台',11,-7,7,11]]
  ];
  p._featureRooms=zones[level].map(([label,x,z,w,h])=>({label,x:cx+x-p.x0,y:cz+z-p.y0,w,h,feature:true,kind:'hall'}));
  let owner;
  const slots=new Map();
  function fit(x,z,w,d,h,yaw=0,low=0,owned=false,round=false){
    p.fittings.push({x:cx+x,z:cz+z,w,d,h,yaw,low,round,slot:owned?owner:null});
  }
  function fixture(name,kind,x,z,w,d,h,yaw,options){
    if(!name){owner=null;return;}
    const X=cx+x,Z=cz+z;
    owner=p.objs.length;
    slots.set(name,owner);
    const o=RoomLayout.furnishingRecord(p,kind,Math.floor(X)-p.x0,Math.floor(Z)-p.y0,1,1,true,
      {fixture:true,bypassTile:true,programDisplay:kind==='tv',fixtureName:name,centerX:X,centerZ:Z,occupiedCells:[]});
    if(options.seat){
      const ang=Math.PI/2-yaw;
      Object.assign(o,{seat:level+':'+name,ang,tableSlot:slots.get(options.deskName)});
      p.seats[name]={slot:owner,x:X,z:Z,ang};
    }
    p.objs.push(o);
    fit(x,z,w,d,h,yaw,0,true,!!options.round);
  }
  policeRooms({fixture,fit,playable:true},proposal,level);
  // 核心筒占地按格留给寻路。弧墙、柱子、玻璃隔断由薄片阻挡。
  const masks=p.fittings.filter(f=>f.low<=1.1&&f.h>.24);
  for(const q of panels(level))if(!q.low)masks.push({x:q.cx,z:q.cz,w:q.w,d:q.depth,yaw:q.yaw});
  // 车位随原车清空，车身由车库的动态接触体负责。
  const shapes=masks.map(f=>({...f,c:Math.cos(f.yaw),s:Math.sin(f.yaw)}));
  for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
    const x=p.x0+i,z=p.y0+j;
    if(contains(level,x+.5,z+.5))p.lanes[j*p.w+i]=1;
    if(p.grid[j][i]==='X')continue;
    const wall=!contains(level,x+.5,z+.5,.18);
    const hits=wall?[]:shapes.filter(f=>{
      const u=x+.5-f.x,v=z+.5-f.z;
      return f.round?Math.hypot(u,v)<f.w/2+.11:
        Math.abs(u*f.c-v*f.s)<f.w/2+.13&&Math.abs(u*f.s+v*f.c)<f.d/2+.13;
    });
    if(!wall&&!hits.length)continue;
    const fixed=wall||hits.some(f=>f.slot==null);
    p.grid[j][i]=fixed?'#':'X';
    if(!fixed){
      const occupied=[...new Set(hits.map(f=>f.slot))];
      for(const slot of occupied)p.objs[slot].occupiedCells.push({x,z,slots:occupied});
    }
    p.reservedContacts.push([x,z]);
  }
  const net=RoomLayout.connectivity(p);
  if(net.reached()<net.free)for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
    const k=net.cell(i,j);
    if(net.open[k]&&!net.seen[k]){
      p.grid[j][i]='#';
      p.reservedContacts.push([p.x0+i,p.y0+j]);
    }
  }
  RoomLayout.finishPlan(p);
}
if(typeof module!=='undefined')module.exports=policeLayout;
