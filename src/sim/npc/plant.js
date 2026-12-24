// 值班员仍由厂区调度。路线按米采样，角色本身与其他 NPC 一样使用像素坐标。
function plantDuty({rooms,gate},{stopPlayer,slipped,resetConsole,repair,avoid,clear}){
  const post=[gate[0]-2.25,133.85];
  const route=[post,[gate[0],133.85],[gate[0],120],[rooms[1][0],120],[rooms[1][0],124.2]];
  const segs=[];
  let routeLen=0;
  for(let i=1;i<route.length;i++){
    const [ax,az]=route[i-1],[bx,bz]=route[i],len=Math.hypot(bx-ax,bz-az);
    segs.push({ax,az,bx,bz,len,yaw:Math.atan2(bx-ax,bz-az),start:routeLen});
    routeLen+=len;
  }
  const WALK_SPEED=5.4,NOTICE_T=.65,REPAIR_T=17;
  function staffPost(){
    const n=spawnNPC('guard',0,0,{seed:npcHash32('tidebay-plant-duty')});
    Object.assign(n.look,{top:'uniform',shirt:'#215368',pants:'#182c3a',hatKind:'guardcap',
      hat:'#e8a82e',hatColor:'#e8a82e',hasUmb:false,prop:'none',pattern:'solid',phone:false,scale:1});
    n.look.sig=npcLookKey(n.look);
    // 固定岗位沿用同一身份和外观。局内的目标、路径和计时器由当班对象持有。
    return ()=>({...n,path:[],phase:'watch',x:post[0]*TILE,y:post[1]*TILE,yaw:.24,dist:0,speed:0,
      age:0,away:false,slipCd:0,lookDown:.12,state:'idle'});
  }
  function sampleRoute(s){
    const seg=segs.find(p=>s<=p.start+p.len);
    const u=(s-seg.start)/seg.len;
    return {x:seg.ax+(seg.bx-seg.ax)*u,z:seg.az+(seg.bz-seg.az)*u,yaw:seg.yaw};
  }
  function move(g,dt,phase,overridePulled){
    if(phase==='wave'||phase==='done'){g.speed=0;return;}
    if(g.slipT>0){
      g.slipT=Math.max(0,g.slipT-dt);g.speed=0;g.lookDown=.65;
      return;
    }
    if(avoid(g,dt))return;
    if(g.phase==='panic'){
      const fx=gate[0]+22,fz=136;
      const dx=fx-g.x/TILE,dz=fz-g.y/TILE,d=Math.hypot(dx,dz);
      if(d>.4){
        const step=Math.min(d,6.4*dt);
        const x=g.x+dx/d*step*TILE,y=g.y+dz/d*step*TILE;
        if(!clear(x,y)){g.speed=0;return;}
        g.x=x;g.y=y;g.yaw=Math.atan2(dx,dz);g.speed=6.4;
      }else g.speed=0;
      g.away=true;g.lookDown=0;
      return;
    }
    if(g.phase==='watch'){
      g.speed=0;g.away=false;g.lookDown=.12;
      stopPlayer(g);
      return;
    }
    if(g.phase==='notice'){
      g.age+=dt;g.speed=0;g.yaw=Math.PI*.5;g.away=false;
      if(g.age>=NOTICE_T){g.phase='walk';g.age=0;}
      return;
    }
    if(g.phase==='walk'||g.phase==='return'){
      if(G.t>=g.slipCd&&!G.inBuilding){
        for(const p of G.poops){
          if(!p.fromRat||p.floor||p.grip<=0||p.deckY!=null||p.rail)continue;
          if(Math.hypot(p.x-g.x,p.y-g.y)<.88*TILE){
            p.grip=Math.max(0,p.grip-1);
            beginHumanSlip(g,2.6);g.slipCd=G.t+5;g.speed=0;
            slipped(g);
            return;
          }
        }
      }
      const dir=g.phase==='walk'?1:-1;
      const dist=clamp(g.dist+dir*WALK_SPEED*dt,0,routeLen);
      const p=sampleRoute(dist);
      if(!clear(p.x*TILE,p.z*TILE)){g.speed=0;return;}
      g.dist=dist;g.x=p.x*TILE;g.y=p.z*TILE;
      g.yaw=dir>0?p.yaw:p.yaw+Math.PI;g.speed=WALK_SPEED;g.lookDown=.08;
      g.away=dist>4.2;
      if(g.phase==='return'&&!g.away&&phase==='console'&&!overridePulled)resetConsole();
      if(g.phase==='walk'&&g.dist>=routeLen){g.phase='repair';g.age=0;g.speed=0;g.yaw=0;}
      else if(g.phase==='return'&&g.dist<=0){
        g.phase='watch';g.age=0;g.speed=0;g.away=false;
      }
      return;
    }
    if(g.phase==='repair'){
      g.age+=dt;g.speed=0;g.away=true;g.lookDown=.56;
      g.yaw=Math.sin(G.t*1.6)*.55;
      if(g.age>=REPAIR_T){
        g.phase='return';g.age=0;
        if(!overridePulled)repair();
      }
    }
  }
  function advance(g,dt,phase,overridePulled){
    const x=g.x,y=g.y;
    move(g,dt,phase,overridePulled);
    g.ang=Math.PI*.5-g.yaw;
    g.vx=(g.x-x)/dt;g.vy=(g.y-y)/dt;
    g.state=g.phase==='panic'||g.returnPoint?'panic':g.slipT>0?'slip':
      g.phase==='repair'?'watch':g.speed>.15?'walk':'idle';
  }
  return {staffPost,advance};
}
