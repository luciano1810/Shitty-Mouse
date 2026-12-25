const BAYCOMMUTERS=railPassengers({
  entry:StationEntry,
  held:BAYTRACK.hold, routine:DAILY3.rail, say:npcSay,
  // 远处降频客流也检查实际站层。没有站内火场时跳过逐人取样。
  floorCheck:()=>G.fires.some(f=>f.scope==='metro'&&f.life>0)?NpcSafety.safePoint:null,
  canTransfer:(n,from,to)=>NpcSafety.canBoard(n,to.x*TILE,to.z*TILE,to.y,'metro',from)
});

const BAYFALL=platformSlip({
  trainAt:BAYTRACK.trainAt,stopMeeting:n=>npcEndMeeting(n),
  impact(n,caused){
    npcSay(n,'panic',true);
    if(caused){
      const fee=bookIncident('npcHitsMine','train',{source:n});
      G.npcHitsMine=(G.npcHitsMine||0)+1;
      popText(n.x,n.y-42,'行人事故 '+fee,'#ffd76a',28);
      Assignments.tick('npcroad',1);
    }
    G.shake=Math.max(G.shake,1.1);G.shakeT=.18;
    sfx.carHit();
  }
});

function beginRailFall(p){
  const n=p.actor;
  if(n.state!=='slip'&&n.state!=='downed')return false;
  if(p.car&&!p.st){
    if(n.meeting)npcEndMeeting(n);
    CabinSlip.begin(p);
  }else if(!p.car&&p.st&&!n.railCar){
    BAYFALL.begin(p,CITY3D.stationIndex.lineOf(p.st));
  }
  return !!n.railFall;
}
