// 保安或记仇目击者向附近巡逻警员或屋主喊话报信。
function npcAlertAuthorities(n,x,y){
  if(!n || n.dead || n.rail || (n._tipAuthCd||0)>G.t || (G._npcTipAt||0)>G.t)return false;
  if(PATROL3.witnessTip(x,y,n)){
    n._tipAuthCd=G.t+10; G._npcTipAt=G.t+8;
    const txt=pick(['警察！老鼠往那边跑了！','快抓它，就在那儿！','刚跑过去，快拦住！']);
    n.bubble={txt,life:2.2,max:2.2};
    TideSpeech.npc(n,txt,'rage');
    return true;
  }
  if(G.owners && G.owners.length){
    let best=null,bd=320;
    for(const o of G.owners){
      if(o.dead || !sameWalkLayer(n,o))continue;
      const d=dist(n.x,n.y,o.x,o.y);
      if(d<bd){bd=d;best=o;}
    }
    if(best && ownerAlertFromWitness(best,x,y)){
      n._tipAuthCd=G.t+10; G._npcTipAt=G.t+8;
      const txt=pick(['老板，老鼠往你屋里钻了！','快看！老鼠在你门边！']);
      n.bubble={txt,life:2.2,max:2.2};
      TideSpeech.npc(n,txt,'rage');
      return true;
    }
  }
  return false;
}
// 爆炸震波：附近尚未倒地/抛飞的路人立刻惊慌四散，执勤警察也会被冲击波震慑并呼救增援。
function npcBlastShock(x,y,point,R){
  const rad=Math.max(380,(R||120)*2.8);
  let shouted=0;
  if(G.npcs && G.npcs.length)for(const n of G.npcs){
    if(n.dead || n.launched || n.burning || n.vehicleSeat || n.airportStaff)continue;
    if(n.state==='slip' || n.state==='downed')continue;
    const d=dist(n.x,n.y,x,y);
    if(d>rad||!NpcSafety.sameLevel(n,point,1.3))continue;
    if(n.meeting)npcEndMeeting(n);
    n.watchPt=n.watchSource=null;n.cameraman=false;n.mopTarget=null;n.shelter=null;
    if(n.seatMix>0)n.seatMix=Math.min(n.seatMix,.3);
    n.lastX=x;n.lastY=y;n.seenT=2.6;
    n.state='flee';n.t=0;n.path=[];n.pathT=0;
    n.fear=Math.max(n.fear||0,1.35);
    n.mood=3;
    if(shouted<3 && d<rad*.85){
      shouted++;
      const txt=pick(['爆炸了！快跑！','天哪！快躲开！','轰隆——快闪开！']);
      n.bubble={txt,life:2.2,max:2.2};
      TideSpeech.npc(n,txt,'panic');
    }
  }
  if(point.scope==='street'){
    for(const u of PATROL3.policeList()){
      if(u.dead || u.launched || u.burning || u.onFire)continue;
      if(u.state==='slip' || u.state==='downed' || u.state==='poopBuried' || u.state==='poopFaint')continue;
      const d=dist(u.x,u.y,x,y);
      if(d>rad||!NpcSafety.sameLevel(u,point,1.3))continue;
      u.ang=Math.atan2(y-u.y,x-u.x);
      u.recoilUntil=Math.max(u.recoilUntil||0,G.t+.45);
      u.fear=Math.max(u.fear||0,.9);
      if(!u.bubble && d<rad*.9){
        u.bubble={txt:pick(['发生爆炸！请求支援！','什么东西炸了？！','注意隐蔽！']),life:2.4,max:2.4};
      }
    }
  }
}

// 执勤警察接入 NPC 通用生存/灾害/状态机逻辑（死亡重生、爆炸抛飞、起火乱跑、倒地、屎埋/熏晕、天气、车祸）。
// 返回 true 表示当前处于失能/死亡/着火/抛飞等接管态，应跳过正常巡逻与追捕。
function npcStepPolice(u, dt){
  if(!u)return false;
  if(u.jetLift)return true;

  if(u.dead){
    PATROL3.disengage(u);
    if(u.burning)u.burning=0;
    if(u.onFire)u.onFire=null;
    u.launched=null;u.vx=u.vy=u.walkSpeed=0;
    if(u.deathKind==='engine')return true;
    if(u.deadT>11)u.deadT=11;
    u.deadT-=dt;
    if(u.deadT<=0)PATROL3.respawn(u);
    return true;
  }

  npcWeather(u, dt);

  if(u.launched){
    PATROL3.disengage(u);
    u.state='launched';
    tickNpcBubble(u,dt);
    return true;
  }

  if(u.state==='launched' && !u.launched){
    if(u._fatalLaunch){
      u._fatalLaunch=0;
      npcDie(u,'blast',{deadT:9});
      return true;
    }
    u.state='downed';
    u.downT=Math.max(u.downT||0,1.4);
    u.t=0;
  }

  npcFirePresentation(u,dt);
  if(u.dead)return true;

  npcTickEmotion(u, dt);

  if(u.burning || u.onFire || u.state==='burn'){
    PATROL3.disengage(u);
    if(u.t>(u.runT||0)){
      u.runT=u.t+rnd(0.22,0.55);
      u.runAng=(u.ang||0)+rnd(-2.4,2.4);
    }
    const bsp=155+70*Math.sin(u.t*9);
    const bk=1-Math.exp(-dt*8);
    u.vx+=(Math.cos(u.runAng)*bsp-u.vx)*bk;
    u.vy+=(Math.sin(u.runAng)*bsp-u.vy)*bk;
    const sp=Math.hypot(u.vx,u.vy);
    if(sp>220){u.vx=u.vx/sp*220;u.vy=u.vy/sp*220;}
    const px=u.x,py=u.y;
    u.x+=u.vx*dt;u.y+=u.vy*dt;
    resolveTile(u,12,px,py);
    u.x=clamp(u.x,minWorldX()+12,W-TILE-12);
    u.y=clamp(u.y,minWorldY()+12,H-TILE-12);
    const travel=Math.hypot(u.x-px,u.y-py);
    u.walkSpeed=dt?travel/dt:0;
    humanStride(u,travel/TILE,dt);
    u.bob=u.stepPhase||0;
    u.ang=u.runAng;
    u.waypoint=0;u.direction=1;
    npcVsCars(u);
    return true;
  }

  if(u.state==='downed'){
    PATROL3.disengage(u);
    if(u._fatalLaunch){
      u._fatalLaunch=0;
      npcDie(u,'blast',{deadT:9});
      return true;
    }
    const damp=Math.exp(-13*dt);
    u.vx*=damp;u.vy*=damp;u.walkSpeed=0;
    u.downT=Math.max(0,(u.downT||0)-dt);
    u.getUp=(u.downT>0&&u.downT<0.68&&!(u.poopStruggleUntil>G.t))?clamp(1-u.downT/0.68,0,1):0;
    if(u.downT<=0){
      u.getUp=0;
      u.state='patrol';u.t=0;u.deathKind='';
      u.waypoint=0;u.direction=1;u.restUntil=G.t+1.5;
      u.bubble={txt:pick(['哎哟……站稳！','咳咳……谁干的？！']),life:2.0,max:2.0};
    }
    return true;
  }

  if(u.state==='poopBuried'){
    PATROL3.disengage(u);
    u.vx*=Math.exp(-14*dt);u.vy*=Math.exp(-14*dt);u.walkSpeed=0;
    u.poopBuriedT=(u.poopBuriedT||0)+dt;
    u.stinkUntil=Math.max(u.stinkUntil||0,G.t+2.5);
    if(!u._buriedFlingDone && u.poopBuriedT>=0.85){
      u._buriedFlingDone=true;
      burst(u.x,u.y,9,u.poopTint||'#7a4d1e',135);
    }
    if(u.poopWillFaint && u.poopBuriedT>=1.55){
      u.state='poopFaint';u.t=0;u.poopFaintT=0;u.poopFaintDur=7.5;
      G.npcFaints=(G.npcFaints||0)+1;
      const fee=bookIncident('npcSlips',null,{source:u});
      popText(u.x,u.y-52,'警察被熏晕了！ '+fee,'#d8f07a',26);
      u.bubble={txt:pick(['喘…喘不过气……请求医疗支援……','好臭……眼前发黑……']),life:2.2,max:2.2};
      burst(u.x,u.y,10,'#a6df66',95);
      Comedy.emit('faint',{x:u.x,y:u.y,actor:u});
      if(!G.inBuilding && G.floor===0){
        CL3.callAmbulance(u.x/TILE,u.y/TILE,u);
      }
      return true;
    }
    if(u.poopBuriedPhase<1 && u.poopBuriedT>=1.4){
      u.poopBuriedPhase=1;
      u.bubble={txt:'敢袭警？！我要把你抓进局子！！',life:2.2,max:2.2};
      burst(u.x,u.y,7,'#8ec85a',85);
    }
    if(!u._buriedGagDone && u.poopBuriedT>=2.25){
      u._buriedGagDone=true;
      G.shake=Math.max(G.shake||0,0.35);
      burst(u.x,u.y,8,'#c8a882',120);
    }
    u.getUp=(!u.poopWillFaint&&u.poopBuriedT>=2.82&&u.poopBuriedT<3.5)?clamp((u.poopBuriedT-2.82)/0.68,0,1):0;
    if(u.poopBuriedT>=3.5){
      u.getUp=0;
      u.poopShameUntil=G.t+15;u.poopCoat=1;u.poopHits=0;
      u.state='patrol';u.t=0;u.waypoint=0;u.direction=1;
      u.provokedUntil=Math.max(u.provokedUntil||0,G.t+8);
      u.bubble={txt:'你完蛋了！！站住别跑！！',life:2.2,max:2.2};
    }
    return true;
  }

  if(u.state==='poopFaint'){
    PATROL3.disengage(u);
    u.vx*=Math.exp(-16*dt);u.vy*=Math.exp(-16*dt);u.walkSpeed=0;
    u.poopFaintT=(u.poopFaintT||0)+dt;
    u.stinkUntil=Math.max(u.stinkUntil||0,G.t+2.5);
    const faintDur=u.poopFaintDur||7.5,rem=faintDur-u.poopFaintT;
    u.getUp=(rem>0&&rem<1.05)?clamp(1-rem/1.05,0,1):0;
    if(u.poopFaintT>=faintDur){
      u.getUp=0;
      u.state='patrol';u.t=0;u.waypoint=0;u.direction=1;
      u.poopShameUntil=G.t+15;u.poopHits=0;u.headPoopHits=0;
      u.headBuried=false;u.poopWillFaint=false;
      u.bubble={txt:'咳咳……那只老鼠跑哪去了？！',life:2.4,max:2.4};
    }
    return true;
  }

  npcVsCars(u);
  return !!u.dead;
}
