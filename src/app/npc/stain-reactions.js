// 倒地的 NPC / 屋主被连续拉屎覆盖：支持精确判定头部位置；头被埋起来会大概率晕倒，继续往头上拉会彻底熏昏死。
function poopCoverDowned(p, isSpray){
  if(!p || !p.fromRat || p.rail || p.deckY!=null)return;
  const col=(POO[p.type]?.light) || '#8c5e2a';
  const tint=(POO[p.type]?.col) || '#6b451c';
  const bodyRad=Math.max(38,(p.r||18)+18);
  const headRad=Math.max(34,(p.r||18)+15);
  const targets=[];
  for(const n of G.npcs||[])targets.push({a:n,owner:false});
  for(const o of G.owners||[])targets.push({a:o,owner:true});
  for(const u of PATROL3.policeList())targets.push({a:u,owner:false});
  for(const {a,owner} of targets){
    if(!a || a.dead || a.burning || a.onFire || a.launched || a.jetLift || !sameWalkLayer(a,p))continue;
    if(a.state!=='slip' && a.state!=='downed' && a.state!=='poopBuried' && a.state!=='poopFaint')continue;
    // 仰躺时头部位于脚底锚点沿 -ang 方向约 44px 处，同时判定躯干与头部。
    const sc=a.look?.scale||1;
    const headX=a.x-Math.cos(a.ang||0)*44*sc, headY=a.y-Math.sin(a.ang||0)*44*sc;
    const dBody=Math.hypot(a.x-p.x,a.y-p.y);
    const dHead=Math.hypot(headX-p.x,headY-p.y);
    if(dBody>bodyRad && dHead>headRad)continue;
    if(!lineOfSight(p.x,p.y,a.x,a.y) && !lineOfSight(p.x,p.y,headX,headY))continue;
    if(isSpray){
      if((a._poopSprayCd||0)>G.t)continue;
      a._poopSprayCd=G.t+.18;
    }
    const add=isSpray?1:Math.min(2,1+((p.runny||0)>=CFG.runnyThreshold?1:0)+(p.type==='durian'||p.giant||p.heavy?1:0));
    const hitHead=dHead<=headRad || (dBody<=22 && (a.poopHits||0)>=2);
    a.poopHits=Math.min(12,(a.poopHits||0)+add);
    if(hitHead)a.headPoopHits=Math.min(10,(a.headPoopHits||0)+add);
    if((a.headPoopHits||0)>=3 || a.poopHits>=6)a.headBuried=true;
    a.poopCoat=clamp(Math.max(a.poopCoat||0,a.poopHits/4,a.headBuried?1:0),0,1);
    a.poopTint=tint;
    a.stinkUntil=Math.max(a.stinkUntil||0,G.t+5.5);
    a.stinkFrom={x:p.x,y:p.y};
    if(a.state!=='poopFaint')a.poopStruggleUntil=G.t+1.15;

    // 已经晕倒后继续往头上狂拉 → 彻底熏昏死 / 屋主长时间昏迷
    if(a.state==='poopFaint'){
      burst(headX,headY,9,col,125);
      if((a.headPoopHits||0)>=6 || a.poopHits>=8){
        if(owner)ownerPoopKO(a,p);
        else npcPoopKO(a,p);
      }else{
        a.poopFaintT=Math.max(0,(a.poopFaintT||0)-1.2);
      }
      continue;
    }
    if(a.state==='poopBuried'){
      if(a.headBuried && !a.poopWillFaint){
        // 挣扎时头又被盖满，直接判定会晕过去
        a.poopWillFaint=true;
      }
      if(!a._buriedExtraDone){
        a._buriedExtraDone=true;
        a.poopBuriedT=Math.max(0,(a.poopBuriedT||0)-.45);
      }
      a.bubble={txt:a.headBuried?pick(['喘…喘不过气了……','头全被埋住了……要晕了……']):pick(['够了！！别再拉了！！','求你了停下吧！！','全糊进耳朵里了！！']),life:2.0,max:2.0};
      burst(hitHead?headX:a.x,hitHead?headY:a.y,8,col,120);
      continue;
    }
    if(a.poopHits>=4 || (a.headPoopHits||0)>=3){
      if(owner)ownerTriggerPoopBuried(a,p);
      else npcTriggerPoopBuried(a,p);
      continue;
    }
    // 第 1~3 坨：挣扎护脸并稍微延长倒地，给玩家连拉埋人的喜剧窗口
    if(a.state==='slip')a.slipT=Math.min(3.8,(a.slipT||2.0)+.55);
    else if(a.state==='downed')a.downT=Math.min(3.6,(a.downT||1.1)+.65);
    const txt=hitHead?pick(['别往我头上拉！！','眼睛糊住了！！','别埋我的头啊！！']):
      pick(['别拉了！别往我脸上拉！','停下啊！！','住手！我衣服刚买的！']);
    a.bubble={txt,life:1.8,max:1.8};
    if(!owner)TideSpeech.npc(a,txt,'gross');
    burst(hitHead?headX:a.x,hitHead?headY:a.y,6,col,95);
  }
}
// 闻到新鲜污迹就捂鼻。是否能走开、由谁开口，交给所在空间处理。
function npcSmell(n,p){
  const ready=(n.grossCd||0)<=G.t;
  if(ready)n.grossCd=G.t+1.15;
  n.stinkUntil=Math.max(n.stinkUntil||0,G.t+3.2);
  n.stinkFrom={x:p.x,y:p.y};
  return ready;
}
// 新鲜污迹直接落在脚边：即使这次没滑倒，也要立刻捂鼻、低头看鞋、绕开。
// 滑倒仍由 stepOnPoop 的 60% 判定负责，这里不额外扣滑度也不改概率。
// 落点在主角后胯，人和主角之间还隔着双脚站距和主角的头身。所以除了落点贴脚，
// 主角本身贴在人脚边拉的也算，卡皮巴拉迎面拉时落点离人约一米。
function poopLandedAtFeet(p, skip){
  if(!p || p.debris || p.trail || p.drip || p.expired || (p.grip ?? 2)<1) return;
  // 按污迹的实际承载空间分派，车顶、摊位和车内都不能穿透到街面。
  if(p.onSupport){
    const car=pileCabin(p);
    if(car&&p.fromRat)BusPassengers.spill(car,p);
    return;
  }
  if(p.deckY<-.35)return;
  poopCoverDowned(p,false);

  const reach=humanSlipRadius(p)+14;
  const nearR=p.type==='durian'?152:120;
  const body=p.fromRat ? HERO3.active.body : null;
  const beside=body ? (.215+body.reach+.3)*TILE : 0;
  const spread=body ? beside+body.back*TILE : 0;
  const atFeet=n=>{
    const d=Math.hypot(n.x-p.x,n.y-p.y);
    return (d<=reach || body && d<=spread && Math.hypot(n.x-rat.x,n.y-rat.y)<=beside)
      && lineOfSight(p.x,p.y,n.x,n.y);
  };
  if(p.fromRat && !G.inBuilding && !G.floor && !p.floor && p.deckY==null && !p.rail)
    PATROL3.provoke(atFeet);
  for(const n of G.npcs||[]){
    if(!n || n===skip || n.dead || n.burning || n.onFire || n.launched || n.jetLift) continue;
    if(n.state==='slip' || n.state==='downed' || n.state==='poopBuried' || n.state==='poopFaint') continue;
    if(!sameWalkLayer(n,p))continue;
    const d=Math.hypot(n.x-p.x,n.y-p.y);
    const feet=atFeet(n);
    if(!feet && (d>nearR || !lineOfSight(p.x,p.y,n.x,n.y))) continue;
    const cleaner=isCleaningPoop(n);
    if(!feet && cleaner) continue;
    const readyGross=npcSmell(n,p);
    const petting=n.state==='pet'||n.state==='petgo';
    if(petting)npcEndPet(n,feet?'betray':'left');
    else if(readyGross)npcSay(n,'gross',true);
    if(!feet){
      // 1～3 格内拉屎：立刻打断站桩/聊天/围观并给一个向外的初速度，不等下一帧慢热。
      npcLeaveActivity(n);
      if(!n.seatMix && d>1 && n.state==='walk'){
        const ux=(n.x-p.x)/d,uy=(n.y-p.y)/d;
        if(npcPassable(n.x+ux*20,n.y+uy*20,11)){
          n.vx=ux*120;n.vy=uy*120;n.avoidingPoop=true;
        }
      }
      continue;
    }
    if(!readyGross) continue;
    // 花枝鼠拉在脚边：吓一跳，躲开或者发火。卡皮巴拉和金丝熊只是嫌脏，立刻跳开并走远。
    if(p.fromRat && !npcAdoresHero() && !(n.seatMix>0 && n.post?.office)){
      n.annoyedAt=null;
      npcStartle(n,1);
      continue;
    }
    if(['walk','notice','curious','watch','mop','smug'].includes(n.state)){
      n.annoyedAt=G.t;n.gazeX=p.x;n.gazeY=p.y;
      n.recoilFrom={x:p.x,y:p.y};
    }
  }
}

function hitByDrop(poo,wave){
  const police=wave&&wave.at.scope!=='street'?[]:PATROL3.policeList();
  return splashActors(poo,police,(actor,p)=>{
    Evidence.attach(actor,p);
    Mischief.beginSlide(actor,p);
    if(wave)Comedy.slip(actor,p);
  },wave&&{radius:wave.radius,level:n=>NpcSafety.sameLevel(n,wave.at,.55)});
}
