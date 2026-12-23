// 楼梯只响应脚步。跨层时角色已经在另一端的真实坐标上。
function switchFloor(to){
  if (to === G.floor) return;
  const from = G.floor;
  G.floor = to;
  AU.emit('floor', { from, to });

  // 管道不会搬走原层的猫。楼梯仅带走跟到身后的追击猫。
  if (G.pursuit) CITYCATS.changeFloor(from,to);
}

// 两个口共享同一组平面坐标，只有真实爬到楼板时才切换碰撞层。
function pipeRoute(o){
  if(!o||o.kind!=='pipe'||o.broken||o.floor!==G.floor||G.inPipe||G.inHole||
    G.inBuilding||G.fall||rat.stairway||rat.deck||BAYRAIL.active())return null;
  const to=1-G.floor;
  const exit=MAP[to].objs.find(p=>p.kind==='pipe'&&!p.broken&&p.pair===o.pair&&p.x===o.x&&p.y===o.y);
  if(!exit)return null;
  const x=(o.x+.5)*TILE,y=(o.y+.5)*TILE,d=dist(x,y,rat.x,rat.y),body=HERO3.active.body;
  if(d>TILE*.98||!lineOfSight(rat.x,rat.y,x,y))return null;
  const radius=body.waist*TILE;
  if(CONTACT3.blocked(x,y,radius,to,body.height))return null;
  const steps=Math.max(1,Math.ceil(d/(TILE*.1)));
  for(let i=1;i<=steps;i++){
    const k=i/steps;
    if(CONTACT3.blocked(rat.x+(x-rat.x)*k,rat.y+(y-rat.y)*k,radius,G.floor,body.height))return null;
  }
  return {o,from:G.floor,to,x,y,initialX:rat.x,initialY:rat.y,align:.14+d/(TILE*4.8),
    height:G.floor*FLOOR1_Y,elapsed:0,open:0};
}
function usePipe(o){
  const route=pipeRoute(o);
  if(!route||G.over||G3.catchState())return false;
  G.pipe=route;G.inPipe=true;rat.pushed=null;
  if(dist(route.x,route.y,rat.x,rat.y)>.1*TILE)rat.ang=Math.atan2(route.y-rat.y,route.x-rat.x);
  rat.vx=rat.vy=rat.dashT=rat.slipT=0;
  rat.sprinting=false;
  sfx.pipeIn();
  return true;
}
