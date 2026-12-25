// 演出角色在站内只能使用本层通道。车内活动固定在车厢局部坐标。
function railGuestStep(n,x,y){
  if(!NpcSafety.canApproach(n,x,y))return false;
  const st=n.railStation;
  const {u,v}=platformPoint(x/TILE,y/TILE,st,CITY3D.stationIndex.lineOf(st));
  const hall=n.eventNpc.owner.mode==='hall';
  if(hall){
    if(u<st.hallLeft+.28||u>st.hallRight-.28||Math.abs(v)>7.1)return false;
  }else{
    if(Math.abs(u)>RailSection.profile.platformEnd-.28)return false;
    if(st.island?Math.abs(v)>RailSection.station.islandEdge-.28:
       Math.abs(v)<RailSection.profile.platformEdge+.28||Math.abs(v)>7.1)return false;
  }
  return !(hall?st.hallSpace:st.platformSpace).blocked(u,v,.28,1.65);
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
