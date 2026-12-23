function npcNum(v, d){ return (typeof v === 'number' && isFinite(v)) ? v : d; }

function npcDamp(cur, target, rate, dt){
  return cur + (target - cur) * (1 - Math.exp(-rate * Math.max(0, dt)));
}

// 视线先于身体转动。记住的是刚才看见的位置，离开视野后不会继续跟踪。
function npcLook(n,x,y,down,time){
  n.lookAngle=Math.atan2(y-n.y,x-n.x);
  n.lookDown=down;
  n.attention=time;
}
function npcRemember(n,x,y){
  n.lastX=x;n.lastY=y;n.seenT=1.35;
  npcLook(n,x,y,clamp(65/(Math.hypot(x-n.x,y-n.y)+40),.18,.68),.52);
}
function npcHear(n,x,y,duration){
  if(n.listening>0 || n.persona.oblivious && n.attention)return;
  npcLook(n,x,y,.14,duration);
  n.listening=duration;
  // 暂停半步，朝声音转身。坐着的人只回头，过门和乘降时不截断路线。
  if(!n.rail && !n.seatMix && !n.meeting && !n.post && !(n.restT>0)){
    n.restT=duration*.86;n.restDuration=0;n.activity=null;
  }
}
function npcObserve(n,d,dt,available){
  n.seesRat=false;
  if(n.familiar && n.unseen>.95)n.familiar=false;
  const p=n.persona,alert=n.state!=='walk' || n.grudge>0;
  const range=Math.max(38,p.reactR*(alert?1.32:1)*(1-.32*n.squint));
  if(available && rat.hidden<=0 && !G.inPipe && d<range){
    const dx=rat.x-n.x,dy=rat.y-n.y;
    const gaze=n.ang+(n.gazeOffset||0);
    const facing=(dx*Math.cos(gaze)+dy*Math.sin(gaze))/(d||1);
    const rushing=Math.hypot(rat.vx,rat.vy)>230;
    const close=d<26,heard=rushing && d<Math.min(range,88) && !p.oblivious;
    const visible=close || facing>(p.oblivious?.54:alert?-.35:.04);
    if((visible || heard) && (n.rail || lineOfSight(n.x,n.y,rat.x,rat.y))){
      if(visible){
        n.seesRat=true;n.unseen=0;
        const delay=(.12+.19*d/range+.11*((n.seed%23)/23))*
          (p.oblivious?1.95:n.kind==='guard'?.64:1)*(rushing?.63:1)*(n.grudge?.67:1);
        n.evidence=close?1:Math.min(1,n.evidence+dt/delay);
        if((n.evidence>.18 || alert) && (!n.familiar || alert || rushing))npcRemember(n,rat.x,rat.y);
        return;
      }
      // 背后传来脚步，先回头确认。听见声音本身不会触发攻击。
      if(n.state==='walk' && !n.noticeCd)npcHear(n,rat.x,rat.y,.48);
    }
  }
  n.unseen=(n.unseen||0)+dt;
  n.evidence=Math.max(0,n.evidence-dt*3.2);
}

function npcAdoresHero(){
  return rat.hero==='capybara' || rat.hero==='hamster';
}

function npcTickEmotion(n,dt){
  n.t += dt;
  if (n.pathT > 0) n.pathT = Math.max(0, n.pathT - dt);
  n.attention=Math.max(0,n.attention-dt);
  n.listening=Math.max(0,(n.listening||0)-dt);
  if(n.attention || n.gazeOffset){
    const da=n.lookAngle-n.ang;
    const target=n.attention?clamp(Math.atan2(Math.sin(da),Math.cos(da)),-1.1,1.1):0;
    n.gazeOffset=(n.gazeOffset||0)+(target-(n.gazeOffset||0))*(1-Math.exp(-dt*10));
    if(Math.abs(n.gazeOffset)<.001)n.gazeOffset=0;
  }
  n.seenT=Math.max(0,n.seenT-dt);
  n.socialCd=Math.max(0,n.socialCd-dt);
  n.yieldT=Math.max(0,n.yieldT-dt);
  n.shoulder*=Math.exp(-5*dt);
  n.turnAhead*=Math.exp(-8*dt);
  n.noticeCd=Math.max(0,(n.noticeCd||0)-dt);
  n.reactCd = Math.max(0, n.reactCd - dt);
  n.kickCd = Math.max(0, n.kickCd - dt);
  n.culpritT = Math.max(0, n.culpritT - dt);
  n.stolen = Math.max(0, n.stolen - dt);
  n.flash = Math.max(0, n.flash - dt*3);
  n.bounceT = Math.max(0, n.bounceT - dt);
  n.shelterCd = Math.max(0, n.shelterCd - dt);
  n.stun = Math.max(0, (n.stun || 0) - dt);
  if (n.state !== 'burn') n.fear = Math.max(0, n.fear - dt*(n.state === 'flee' ? 0.30 : 0.42));
  n.mood = n.fear > 1.05 ? 3 : (n.fear > 0.62 ? 2 : (n.fear > 0.28 ? 1 : 0));
  if (n.poopCoat > 0 && n.state !== 'poopBuried' && n.state !== 'poopFaint' && n.state !== 'slip' && n.state !== 'downed'){
    const washRate = (n.wet > 0.35 || n.wxType === 'rain' || n.wxType === 'storm') ? 0.28 : 0.062;
    n.poopCoat = Math.max(0, n.poopCoat - washRate * dt);
    if (n.poopCoat <= 0.01){ n.poopCoat = 0; n.poopHits = 0; n.poopShameUntil = 0; }
  }
  tickNpcBubble(n,dt);
}

function npcCrowdCount(x, y, r){
  let n = 0;
  for (const p of G.npcs){
    if (p.dead) continue;
    if (p.state === 'watch' && dist(p.x,p.y,x,y)<=r) n++;
  }
  return n;
}

// 只在能站下两个人的步行区停步。不占车道，也不把赶路、避险或高通缉戒严中的人拉进交谈。
function npcAvailable(n){
  return n.state==='walk' && !n.meeting && !n.socialCd && !n.alarm && !n.burning &&
    !n.seatMix && !n.shiftExit && !n.post?.office && !n.post?.points && n.post?.type!=='parent' &&
    !n.fear && !n.attention && !n.persona.oblivious && n.def.speed<=104 &&
    !(G.pursuit && G.pursuit.level>=4) &&
    n.wxType!=='storm' && !isRoadPoint(n.x,n.y);
}

function isCleaningPoop(n){
  return !!(n && (n.state==='mop' || n.mopTarget || n.persona?.mop || n.serviceCrew));
}

function npcPoopAt(n,x,y,radius){
  if(!G.poops || !G.poops.length)return null;
  let best=null,bd=radius;
  for(const p of G.poops){
    if(p.floor!==n.floor || p.debris || p.expired || p.rail)continue;
    if(n.deckY==null ? p.deckY!=null : p.deckY==null || Math.abs(p.deckY-n.deckY)>.46)continue;
    const d=Math.hypot(p.x-x,p.y-y);
    const lim=p.type==='durian'?Math.max(bd,radius*1.32):bd;
    if(d<lim && lineOfSight(x,y,p.x,p.y)){bd=d;best=p;}
  }
  return best;
}

function npcFaceRat(n, dt){
  if(!n.seenT)return;
  const da=Math.atan2(n.lastY-n.y,n.lastX-n.x)-n.ang;
  n.ang+=Math.atan2(Math.sin(da),Math.cos(da))*(1-Math.exp(-7*dt));
}
