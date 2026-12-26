// 演出角色在站内只能使用本层通道。车内活动固定在车厢局部坐标。
function railGuestStep(n,x,y){
  if(!NpcSafety.canApproach(n,x,y))return false;
  const st=n.railStation;
  const {u,v}=platformPoint(x/TILE,y/TILE,st,CITY3D.stationIndex.lineOf(st));
  return railGuestClear(st,n.eventNpc.owner.mode==='hall',u,v);
}
function railGuestClear(st,hall,u,v){
  if(hall){
    if(u<st.hallLeft+.28||u>st.hallRight-.28||Math.abs(v)>7.1)return false;
  }else{
    if(Math.abs(u)>RailSection.profile.platformEnd-.28)return false;
    if(st.island?Math.abs(v)>RailSection.station.islandEdge-.28:
       Math.abs(v)<RailSection.profile.platformEdge+.28||Math.abs(v)>7.1)return false;
  }
  return !(hall?st.hallSpace:st.platformSpace).blocked(u,v,.28,1.65);
}
// 从设备前的检修位置沿本层通道反查来路，不从另一侧站台或轨道上派人。
function stationRepairSite(st,{u,v,du,dv,hall}){
  const line=CITY3D.stationIndex.lineOf(st);
  const point=(a,b)=>{
    const p=line.at(st.s+a,b);
    return {x:p.x*TILE,y:p.z*TILE,base:hall?st.hallHeight:p.y+RailSection.station.platformY};
  };
  // 角柱或相邻设备占住正面时，沿检修面侧移，仍站在设备外。
  let a=u+du,b=v+dv;
  for(const offset of [0,.4,-.4,.8,-.8]){
    const x=u+du+dv*offset,z=v+dv-du*offset;
    if(railGuestClear(st,hall,x,z)){a=x;b=z;break;}
  }
  let best=0,from=null;
  for(const [dx,dz] of [[-1,0],[1,0],[0,1],[0,-1]]){
    if(dx*du+dz*dv<0)continue;
    for(let i=1;i<=16;i++){
      const x=a+dx*i*.25,z=b+dz*i*.25;
      if(!railGuestClear(st,hall,x,z))break;
      if(i>best){best=i;from=point(x,z);}
    }
    if(best===16)break;
  }
  const work=point(a,b);
  return {...point(u,v),st,mode:hall?'hall':'platform',work,from:from||work};
}

function stationRepairCrew(task,workOnTask){
  const {st,work,from}=task;
  function railAction(n,dt,walkToward){
    if(!NpcRoster.mobile(n)||!NpcSafety.canApproach(n,work.x,work.y,work.base,'metro'))return;
    n.activity=null;
    const reached=walkToward(n,work.x,work.y,1.7,dt);
    if(task.mode==='platform'){
      const {q}=platformPoint(n.x/TILE,n.y/TILE,st,CITY3D.stationIndex.lineOf(st));
      n.deckY=q.y+RailSection.station.platformY;
    }
    if(!reached)return;
    task.lastWorkAt=G.t;
    n.activity='browse';n.activityPhase=(task.progress/1.65)%1;
    workOnTask(n,task,dt);
  }
  const n=EventNPCs.spawn(task,{rail:true,railAction,tag:'stationRepair',baseKind:'staff',
    x:from.x,y:from.y,deckY:from.base,ang:Math.atan2(work.y-from.y,work.x-from.x),
    name:'地铁检修员',look:'cleaner',hasUmb:false,lookOverrides:{prop:'none',phone:false,hatColor:'#ffac21'}});
  n.carries=false;
  n._wsTask=task;
  task.lastWorkAt=G.t;
  task.claimer=n;
}
function updateRailGuest(p,dt,act){
  const n=p.actor;
  if(!p.car&&BAYFALL.update(p,dt)){
    if(!n.railFall)n.state='walk';
    return;
  }
  if(dt>0)npcTickEmotion(n,dt);
  if(p.car)followRailGuest(p,dt);
  if(n.railFall||dt<=0)return;
  n.railCanSee=BAYRAIL.reachable(Tide.railState(),n);
  if(n.state==='flee')n.state='walk';
  if(!p.car){
    p.x=n.x/TILE;p.y=n.deckY;p.z=n.y/TILE;
  }
  const piles=BAYRAIL.actors().poops;
  if(piles.length)npcSlipCheck(n,dt,piles);
  if(beginRailFall(p)||n.stun>0)return;
  act(n,dt,!n.railCanSee);
}
