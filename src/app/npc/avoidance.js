// 主动远离明火、着火的同伴、即将爆炸的事故车：打断围观/拖地/撸鼠/坐姿，快速撤离。
function npcAvoidFire(n,dt){
  if(!n || n.dead || n.burning || n.onFire || n.launched || n.jetLift || n.rail)return false;
  if(n.airportStaff && n.intercept)return false;
  const threat=NpcSafety.escape(n);
  if(!threat)return false;
  const {minD,closest}=threat;
  n.avoidingHazard=true;
  n.fear=Math.max(n.fear||0,.58);
  npcLeaveActivity(n,true);
  if(!n.attention)npcLook(n,closest.x,closest.y,.15,.45);
  if((n.avoidFireSayCd||0)<G.t){
    n.avoidFireSayCd=G.t+6;
    const pool=closest.kind==='car'?['车要炸了，快跑！','离那辆事故车远点！']:
               closest.kind==='peer'?['他着火了，快躲开！','别被烧到了！']:
               ['着火了！快闪开！','好烫，离远点！','着火了，别靠近！'];
    const txt=n.role==='dog'?'汪汪！':pick(pool);
    n.bubble={txt,life:2.0,max:2.0};
    if(n.role!=='dog')TideSpeech.npc(n,txt,'panic');
  }
  // 警犬等巡逻单位使用岗位配置，没有行人的 def。
  const speed=n.def?.speed??PursuitRules.speed[n.role]?.speed??90;
  const sp=minD<90?clamp(speed*1.85,132,180):clamp(speed*1.55,108,155);
  return npcWithdraw(n,dt,threat,sp,22,true);
}
