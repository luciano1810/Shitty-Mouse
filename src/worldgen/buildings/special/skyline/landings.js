// 图纸坐标沿梯厅横向为 u，朝门外为 v。电梯向 +v 开门，楼梯从 +u 一端折返。
function skylineLandings(p,b,rec){
  const level=p.level,up=b.floors[level+1],down=b.floors[level-1];
  const rise=up?up.y-rec.y:rec.height,downRise=down?rec.y-down.y:rise;
  p.skyOpenings=[];
  p.skyCeilingOpenings=[];
  p.skyElevators=[];
  for(const [wing,core] of p.design.cores.entries()){
    const c=Math.round(core.c),s=Math.round(core.s);
    const point=(u,v)=>({x:p.site.x+core.x+c*u-s*v,z:p.site.z+core.z+s*u+c*v});
    const last=wing?22:p.storeys-1;
    function corePart(u,along,across,door,stair){
      const {x,z}=point(u,0),width=c?along:across,depth=c?across:along;
      const hole=[x-width*.5,z-depth*.5,x+width*.5,z+depth*.5];
      if(!stair||level)p.skyOpenings.push(hole);
      if(level<last)p.skyCeilingOpenings.push(hole);
      const x0=Math.round(hole[0]),y0=Math.round(hole[1]);
      const gx=x0-p.x0,gy=y0-p.y0,w=Math.round(hole[2])-x0,h=Math.round(hole[3])-y0;
      return {gx,gy,w,h,x,y:z,wx:x*TILE,wz:z*TILE,wing,
        landingX:door.x,landingZ:door.z,first:0,last,front:'S',
        approach:{gx:Math.floor(door.x)-p.x0,gy:Math.floor(door.z)-p.y0,x:door.x*TILE,y:door.z*TILE},
        shaftWidth:stair?across:along,shaftDepth:stair?along:across,
        skyFrame:{x,z,c:stair?s:c,s:stair?-c:s}};
    }
    const elevator=corePart(-1.52,1.92,core.d,point(-1.52,1.66),false);
    elevator.doorHalf=.67;
    p.skyElevators.push(elevator);
    // 靠门一端留出横贯两跑的整块平台，与厅内地面齐平，避免从侧面掉进下行梯段。
    const landing=.82,length=3.04-landing;
    const stair=corePart(-.56+length/2,length,core.d,point(2.04,1.66),true);
    Object.assign(stair,{rise,downRise,steps:8,turnDepth:.62,headroom:rise,landing});
    const flight=LANDING3.flight(stair);
    stair.landingPoints={};
    for(const dir of [-1,1])stair.landingPoints[dir]=LANDING3.world(flight,flight.x-dir*flight.mid,flight.front+landing/2);
    p[wing?'arrivalStairs':'stairs']=stair;
  }
  p.elevator=p.skyElevators[0];
  if(p.exit){
    const {cx,cz,nx,nz}=b.skyEntry;
    const x=cx-nx*1.2,y=cz-nz*1.2,gx=Math.floor(x)-p.x0,gy=Math.floor(y)-p.y0;
    p.exit=RoomLayout.roomPoint(p,gx,gy,{x,y,wx:x*TILE,wz:y*TILE,side:p.entrance.dir});
    Object.assign(p.entrance,{insideX:gx,insideY:gy});
  }
}
if(typeof module!=='undefined')module.exports=skylineLandings;
