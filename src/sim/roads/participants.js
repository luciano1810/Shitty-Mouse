// 只认玩家刚走过的这段路。自动追击、随机引猫和桥下的活动不构成干预。
function chasingAcrossRoad(a){
  const pass=rat.roadPass;
  return !!(a.state==='chase' && pass && pass.until>G.t &&
    pass.deck===a.deck && Math.hypot(a.x-pass.x,a.y-pass.y)<(G.pursuit?7:6)*TILE);
}
function trafficRisk(a){
  if(a.ratIncidentUntil>G.t || chasingAcrossRoad(a))return true;
  return !G.pursuit && (a.slideT>0 || a.state==='slip' || a.state==='lured');
}
function playerSkid(c){
  return c && (c.ratIncidentUntil>G.t || c.slipT>0 && (!G.pursuit || c.ratIncidentUntil>0));
}
// 在车身局部坐标里预测行人能否进入车头前方，返回到达让行位置前的净距离。
function trafficGap(users,x,y,height,fx,fy,length,width,speed){
  let gap=Infinity;
  const reach=Math.max(3*TILE,speed*1.45)+length*.5;
  for(const a of users){
    if(Math.abs(a.height-height)>.48)continue;
    const dx=a.x-x,dy=a.y-y,front=dx*fx+dy*fy;
    if(front<0 || front>reach)continue;
    const side=dx*fy-dy*fx;
    const clear=front-length*.5-a.radius;
    const t=clamp(clear/Math.max(speed,1.5*TILE)+.18,.18,1.3);
    const futureSide=side+(a.vx*fy-a.vy*fx)*t;
    const half=width*.5+a.radius+3;
    if(side>half && futureSide>half || side< -half && futureSide< -half)continue;
    const approaching=Math.min(0,a.vx*fx+a.vy*fy);
    gap=Math.min(gap,clear+approaching*t);
  }
  return Math.max(0,gap);
}
function isVolatileServiceCar(c){
  const k = c?.kind || c?.type || '';
  return k === 'ambulance' || k === 'fireTruck' || k === 'flatbed';
}
