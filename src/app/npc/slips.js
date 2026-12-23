/* =========================================================
   踩屎滑倒（人也滑）
   ========================================================= */
function npcSlide(n,dt,stepPX,stepPY,background=false){
  const damping=Math.pow(.03,dt);
  n.slipVx*=damping;n.slipVy*=damping;
  n.x+=n.slipVx*dt;n.y+=n.slipVy*dt;
  if(n.deckY==null){
    resolveTile(n,11,stepPX,stepPY);
    if(!background)Mischief.slideHuman(n,stepPX,stepPY);
  }
  n.x=clamp(n.x,minWorldX()+12,W-TILE-12);
  n.y=clamp(n.y,minWorldY()+12,H-TILE-12);
  if(n.flop?.suit&&!n.flop.shoe&&G.t-n.flop.time>=.76)
    n.flop.shoe={x:n.x,y:n.y,ang:n.ang};
}
function npcSlipCheck(n, dt, piles=G.poops){
  if (dt<=0) return;
  const p = stepOnPoop(n, piles);
  if (!p) return;
  p.smear = clamp((p.smear||0) + 0.24, 0, 1);

  const a = Math.hypot(n.vx,n.vy) > 30 ? Math.atan2(n.vy, n.vx) : n.ang;
  n.vx = n.vy = 0;  // 滑行期间只积算滑动速度，避免叠加原来的跑速
  Antics.humanSlip(n,p);
  n.state = 'slip'; n.t = 0;
  n.slipT = POO[p.type]?.sticky ? 2.55 : 1.9;
  n.slipVx = Math.cos(a) * (260 + (p.runny||0)*140);
  n.slipVy = Math.sin(a) * (260 + (p.runny||0)*140);
  Comedy.slip(n,p);
  n.culpritT = Math.max(n.culpritT, 10);
  n.grudge = Math.min(3, n.grudge + 1);
  n.fear = 0.6;
  npcSay(n, 'slip', true);
  if(n.flop?.cup||n.cameraman||p.moppedBy===n){
    const txt=n.flop?.cup?'咖啡没洒！':n.cameraman?'别发群里！':'这块我刚拖过！';
    n.bubble={txt,life:1.8,max:1.8};
  }
  n.cameraman=false;

  Evidence.attach(n,p);
  Mischief.beginSlide(n,p);
  const fee = bookIncident('npcSlips',null,{source:p});
  if(p.fromRat)n.ratIncidentUntil=G.t+n.slipT;
  G.npcSlips = (G.npcSlips || 0) + 1;
  popText(n.x, n.y - 40, '人滑倒 ' + fee, '#ffd08a', 24);
  ring(p.x, p.y, POO[p.type].light, 8, 88, 0.45);
  burst(n.x, n.y, 10, POO[p.type].light, 200);
  sfx.npcSlip();
  G.shake = Math.max(G.shake, 0.55); G.shakeT = 0.11;

  if(!n.flop?.cup||n.carry!=='coffee')npcDropFood(n,24);
  if(n.rail)BAYRAIL.witness(n);else npcMakeCrowd(n.x,n.y,230,'slip',.5);
  Assignments.tick('npcslip', 1);
}

// 触发倒地 NPC「彻底埋了」崩溃演出：记分、炸场围观、进入三阶段动画。
function npcTriggerPoopBuried(n, p){
  if(!n || n.dead)return;
  if(n.meeting)npcEndMeeting(n);
  n.watchPt=n.watchSource=null;n.cameraman=false;n.mopTarget=null;n.shelter=null;
  n.state='poopBuried';n.t=0;n.poopBuriedT=0;n.poopBuriedPhase=0;
  if(n.role==='police'){
    n.slipT=0;
    PATROL3.disengage(n);
  }
  n._buriedExtraDone=false;n._buriedFlingDone=false;n._buriedGagDone=false;
  n.vx=n.vy=n.slipVx=n.slipVy=0;
  n.poopCoat=1;n.grudge=3;n.culpritT=Math.max(n.culpritT||0,14);
  n.fear=1.5;n.mood=3;n.path=[];n.pathT=0;
  // 头被埋起来时大概率熏晕过去（老人/胆小/洁癖或榴莲/发光/辣椒屎概率更高，头上堆满 5 坨必晕）。
  if(n.headBuried){
    let ch=.68;
    if(n.kind==='elder' || n.persona?.key==='timid' || n.persona?.key==='clean' || n.persona?.mop)ch+=.20;
    if(p?.type==='durian' || p?.type==='glow' || p?.type==='chili')ch+=.25;
    if((n.headPoopHits||0)>=5)ch=1;
    n.poopWillFaint=Math.random()<ch;
  }else n.poopWillFaint=false;
  G.npcBurials=(G.npcBurials||0)+1;
  const col=(POO[p?.type]?.light) || '#8c5e2a';
  const fee=bookIncident('npcSlips',null,{source:p});
  popText(n.x,n.y-48,n.headBuried?'头被埋住了！ '+fee:'彻底埋了！ '+fee,'#ffe066',28);
  burst(n.x,n.y,16,col,175);
  ring(n.x,n.y,'#9cd86a',8,92,0.55);
  G.shake=Math.max(G.shake||0,0.65);G.shakeT=0.12;
  sfx.npcSlip();
  Comedy.emit('buried',{x:n.x,y:n.y,actor:n});
  if(!n.rail)npcMakeCrowd(n.x,n.y,260,'buried',0.9);
  const txt=n.headBuried?pick(['喘…喘不过气了！！','眼睛鼻子全埋住了！！','救命啊好臭要晕了！！']):
    pick(['我嘴里进了！！','救命啊我睁不开眼了！！','全糊在脸上了呕——！']);
  n.bubble={txt,life:2.0,max:2.0};
  TideSpeech.npc(n,txt,'gross');
}
// 已经熏晕后继续往头上狂拉 → 彻底熏昏死（保留屎山头罩尸体，9 秒后正常重生）。
function npcPoopKO(n, p){
  if(!n || n.dead)return;
  G.npcPoopDeaths=(G.npcPoopDeaths||0)+1;
  const fee=bookIncident('npcSlips',null,{source:p});
  popText(n.x,n.y-56,'彻底熏昏死了！ '+fee,'#ff9e66',30);
  ring(n.x,n.y,'#9cd86a',10,110,0.65);
  npcDie(n,'poop',{deadT:9});
  n.poopCoat=1;n.headBuried=true;
  for(const o of G.npcs||[]){
    if(o!==n && !o.dead && o.state==='watch' && dist(o.x,o.y,n.x,n.y)<260){
      o.bubble={txt:pick(['完了……彻底熏过去了！！','天哪他不动了！！']),life:2.5,max:2.5};
      break;
    }
  }
}

// 所有非清理类 NPC 主动远离附近的屎（以及满身是屎的移动臭源）：打断聊天/围观/坐姿，捂鼻退到安全距离外。
function npcAvoidPoop(n,dt){
  if(!n || n.dead || n.burning || n.onFire || n.launched || n.jetLift || n.rail)return false;
  if(isCleaningPoop(n) || (n.airportStaff && n.intercept))return false;
  const hasPoops = !!(G.poops && G.poops.length);
  if(!hasPoops && !_stinkyNpcs.length)return false;
  const isDrunk=!!(n.persona?.stagger || n.kind==='drunk');
  let rx=0,ry=0,closest=null,minD=Infinity,hits=0,fromStinkyPeer=false;
  if(hasPoops)for(let i=0;i<G.poops.length;i++){
    const p=G.poops[i];
    if(p.floor!==n.floor || p.debris || p.expired || p.rail)continue;
    if(n.deckY==null ? p.deckY!=null : p.deckY==null || Math.abs(p.deckY-n.deckY)>.46)continue;
    // 缩短绕屎半径（且不对榴莲提前远距离绕行，方便路人走进毒气圈触发喜剧踩踏）
    const avoidR=isDrunk?48:(p.type==='durian'?54:68);
    const dx=n.x-p.x,dy=n.y-p.y;
    if(Math.abs(dx)>=avoidR || Math.abs(dy)>=avoidR)continue;
    const d=Math.hypot(dx,dy);
    if(d>=avoidR || !lineOfSight(n.x,n.y,p.x,p.y))continue;
    const w=1/Math.max(14,d);
    if(d>1){rx+=(dx/d)*w;ry+=(dy/d)*w;}
    else{const a=n.ang+Math.PI;rx+=Math.cos(a)*w;ry+=Math.sin(a)*w;}
    hits++;
    if(d<minD){minD=d;closest=p;}
  }
  // 满身是屎狂奔的社死路人也构成移动臭源，周围路人会捂鼻退避吐槽。
  for(let i=0;i<_stinkyNpcs.length;i++){
    const o=_stinkyNpcs[i];
    if(o===n || o.dead || o.floor!==n.floor || !((o.poopCoat||0)>=0.7 && (o.poopShameUntil||0)>G.t))continue;
    const dx=n.x-o.x,dy=n.y-o.y;
    if(Math.abs(dx)>=115 || Math.abs(dy)>=115)continue;
    const d=Math.hypot(dx,dy);
    if(d>=115 || !lineOfSight(n.x,n.y,o.x,o.y))continue;
    const w=1/Math.max(16,d);
    if(d>1){rx+=(dx/d)*w;ry+=(dy/d)*w;}
    else{const a=n.ang+Math.PI;rx+=Math.cos(a)*w;ry+=Math.sin(a)*w;}
    hits++;
    if(d<minD){minD=d;closest=o;fromStinkyPeer=true;}
  }
  if(!hits || !closest)return false;
  // 醉汉反应慢半拍且摇晃，保留喜剧滑倒空间
  if(isDrunk){
    if(!n._drunkPoopSeen || G.t-n._drunkPoopSeen>2.2)n._drunkPoopSeen=G.t;
    if(G.t-n._drunkPoopSeen<.42)return false;
  }
  n.stinkUntil=Math.max(n.stinkUntil||0,G.t+1.4);
  n.stinkFrom={x:closest.x,y:closest.y};
  n.avoidingPoop=true;
  if(n.meeting)npcEndMeeting(n);
  if(n.state==='watch' || n.state==='curious' || n.state==='notice'){
    n.state='walk';n.t=0;n.watchPt=n.watchSource=null;n.cameraman=false;
  }
  n.restT=0;n.activity=null;n.path=[];n.pathT=0;
  if(!n.attention)npcLook(n,closest.x,closest.y,.45,.45);
  if((n.avoidPoopSayCd||0)<G.t){
    n.avoidPoopSayCd=G.t+5;
    if(fromStinkyPeer){
      const txt=pick(['离我远点，你身上什么味！','天哪他浑身都是屎！','呕——快离我远点！']);
      n.bubble={txt,life:2.0,max:2.0};
      TideSpeech.npc(n,txt,'gross');
    }else npcSay(n,'gross',true);
  }
  // 游乐场小孩遇到屎会往同组家长身边跑，家长也会喊小孩并警惕后退
  let parent=null,toParentAng=null;
  if(n.post?.type==='play' && n.post.group!=null){
    for(const o of G.npcs||[]){
      if(o.post?.type==='parent' && o.post.group===n.post.group && !o.dead && o.floor===n.floor){
        parent=o;break;
      }
    }
    if(parent){
      const pd=Math.hypot(parent.x-closest.x,parent.y-closest.y);
      if(pd>72)toParentAng=Math.atan2(parent.y-n.y,parent.x-n.x);
      if((parent._callKidCd||0)<G.t){
        parent._callKidCd=G.t+6;
        const txt=pick(['宝宝快过来，别碰那个！','脏死了，快到这边来！','别踩到，快过来！']);
        parent.bubble={txt,life:2.2,max:2.2};
        TideSpeech.npc(parent,txt,'gross');
        npcLook(parent,n.x,n.y,.2,1.2);
        if(pd<155)parent.stinkUntil=Math.max(parent.stinkUntil||0,G.t+1.5);
      }
    }
  }
  if(n.seatMix>0){
    n.seatMix=Math.max(0,n.seatMix-6.5*dt);
    if(n.seatMix>.38){n.vx*=Math.exp(-16*dt);n.vy*=Math.exp(-16*dt);return true;}
  }
  const baseAng=Math.hypot(rx,ry)>.0001?Math.atan2(ry,rx):(n.ang+Math.PI);
  let bestAng=null,bestScore=-1e9;
  for(const off of [0,.42,-.42,.85,-.85,1.3,-1.3,1.75,-1.75,2.35,-2.35,Math.PI]){
    const a=baseAng+off,tx=n.x+Math.cos(a)*24,ty=n.y+Math.sin(a)*24;
    if(!npcPassable(tx,ty,11))continue;
    let score=Math.hypot(tx-closest.x,ty-closest.y)-Math.abs(off)*14;
    if(toParentAng!=null)score+=28*Math.cos(a-toParentAng);
    for(const p of G.poops){
      if(p===closest || p.floor!==n.floor || p.debris || p.expired || p.rail)continue;
      const d2=Math.hypot(tx-p.x,ty-p.y);
      if(d2<95)score-=(95-d2)*1.1;
    }
    if(score>bestScore){bestScore=score;bestAng=a;}
  }
  const k=1-Math.exp(-dt*(isDrunk?10:22));
  if(bestAng==null){
    n.vx*=1-k;n.vy*=1-k;
    return true;
  }
  if(isDrunk)bestAng+=Math.sin(G.t*6.5+(n.seed||0))*.45;
  const sp=isDrunk?clamp(n.def.speed*.92,52,74):
    minD<68?clamp(n.def.speed*1.55,112,165):clamp(n.def.speed*1.32,88,138);
  n.vx+=(Math.cos(bestAng)*sp-n.vx)*k;
  n.vy+=(Math.sin(bestAng)*sp-n.vy)*k;
  return true;
}
