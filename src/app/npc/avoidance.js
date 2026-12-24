// 主动远离明火、着火的同伴、即将爆炸的事故车：打断围观/拖地/撸鼠/坐姿，快速撤离。
function npcAvoidFire(n,dt){
  if(!n || n.dead || n.burning || n.onFire || n.launched || n.jetLift || n.rail)return false;
  if(n.airportStaff && n.intercept)return false;
  const threat=NpcSafety.escape(n);
  if(!threat)return false;
  const {dx,dy,minD,closest}=threat;
  n.avoidingHazard=true;
  n.fear=Math.max(n.fear||0,.58);
  if(n.meeting)npcEndMeeting(n);
  if(n.state==='watch'||n.state==='curious'||n.state==='notice'||n.state==='mop'||
     n.state==='petgo'||n.state==='pet'||n.state==='shelter'){
    n.state='walk';n.t=0;n.mopTarget=null;n.watchPt=n.watchSource=null;n.cameraman=false;n.shelter=null;
  }
  n.restT=0;n.activity=null;n.path=[];n.pathT=0;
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
  if(n.seatMix>0){
    n.seatMix=Math.max(0,n.seatMix-7.5*dt);
    if(n.seatMix>.35){n.vx*=Math.exp(-16*dt);n.vy*=Math.exp(-16*dt);return true;}
  }
  const k=1-Math.exp(-dt*22);
  // 警犬等巡逻单位使用岗位配置，没有行人的 def。
  const speed=n.def?.speed??PursuitRules.speed[n.role]?.speed??90;
  const sp=minD<90?clamp(speed*1.85,132,180):clamp(speed*1.55,108,155);
  n.vx+=(dx*sp-n.vx)*k;
  n.vy+=(dy*sp-n.vy)*k;
  return true;
}
