/* =========================================================
   8. 拉屎
   ========================================================= */
const POOP_MAX = 190;   // 地上同时存在的屎的上限
const HUMAN_SLIP_CHANCE = 0.60;

function humanSlipRadius(p){
  return w3px(poopRadius3(p)) + 6;  // 污迹边缘再加约 15 厘米，计入鞋底
}

// 每个角色当前踩着哪些污迹。同一次喷射只判一次；脚离开后从集合里移除，
// 再来才重判。新落在脚下的另一摊是独立事件，不会被脚下旧污迹挡住。
const POOP_TOUCH=new WeakMap();
function stepOnPoop(n, piles=G.poops){
  if (n.dead || n.burning || n.onFire || n.launched || n.jetLift || n.seatMix>0 ||
      n.state==='slip' || n.state==='downed' || n.state==='sleep' || n.state==='wake') return null;
  let seen=POOP_TOUCH.get(n);
  if(!seen)POOP_TOUCH.set(n,seen=new Set());
  const here=new Set();
  let next=null;
  for(const p of piles){
    if (p.debris || p.expired) continue;
    if(n.rail){
      if(!BAYRAIL.sameSpace(n,p))continue;
    }else{
      if(p.floor!==n.floor||p.rail)continue;
      if(n.deckY==null ? p.deckY!=null : p.deckY==null||Math.abs(p.deckY-n.deckY)>.46)continue;
    }
    if (!Stains.contact(p,n,6,!n.rail&&n.deckY==null)) continue;
    const key=p.trailGroup??p;
    here.add(key);
    if ((p.grip ?? 2)<1 || seen.has(key)) continue;
    seen.add(key);
    if (!next)next=p;
  }
  for(const key of seen)if(!here.has(key))seen.delete(key);
  if(next){
    Pranks.emit('shoe',{n,p:next});
    if(n.serviceCrew)n.stinkUntil=G.t+3.2;
  }
  if(!next || n.role!=='dog' && Math.random()>=HUMAN_SLIP_CHANCE)return null;
  next.grip=(next.grip??2)-1;
  return next;
}

// 新鲜污迹直接落在脚边：即使这次没滑倒，也要立刻捂鼻、低头看鞋、绕开。
// 滑倒仍由 stepOnPoop 的 60% 判定负责，这里不额外扣滑度也不改概率。
// 落点在主角后胯，人和主角之间还隔着双脚站距和主角的头身。所以除了落点贴脚，
// 主角本身贴在人脚边拉的也算，卡皮巴拉迎面拉时落点离人约一米。
// 倒地的 NPC / 屋主被连续拉屎覆盖：支持精确判定头部位置；头被埋起来会大概率晕倒，继续往头上拉会彻底熏昏死。
function poopCoverDowned(p, isSpray){
  if(!p || !p.fromRat || p.rail || p.deckY!=null)return;
  const col=(typeof POO!=='undefined' && POO[p.type]?.light) || '#8c5e2a';
  const tint=(typeof POO!=='undefined' && POO[p.type]?.col) || '#6b451c';
  const bodyRad=Math.max(38,(p.r||18)+18);
  const headRad=Math.max(34,(p.r||18)+15);
  const targets=[];
  for(const n of G.npcs||[])targets.push({a:n,owner:false});
  for(const o of G.owners||[])targets.push({a:o,owner:true});
  if(typeof PATROL3!=='undefined' && PATROL3.policeList){
    for(const u of PATROL3.policeList())targets.push({a:u,owner:false});
  }
  for(const {a,owner} of targets){
    if(!a || a.dead || a.burning || a.onFire || a.launched || a.jetLift || a.rail)continue;
    if(a.floor!==p.floor)continue;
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
        if(owner && typeof ownerPoopKO==='function')ownerPoopKO(a,p);
        else if(!owner && typeof npcPoopKO==='function')npcPoopKO(a,p);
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
      if(owner && typeof ownerTriggerPoopBuried==='function')ownerTriggerPoopBuried(a,p);
      else if(!owner && typeof npcTriggerPoopBuried==='function')npcTriggerPoopBuried(a,p);
      continue;
    }
    // 第 1~3 坨：挣扎护脸并稍微延长倒地，给玩家连拉埋人的喜剧窗口
    if(a.state==='slip')a.slipT=Math.min(3.8,(a.slipT||2.0)+.55);
    else if(a.state==='downed')a.downT=Math.min(3.6,(a.downT||1.1)+.65);
    const txt=hitHead?pick(['别往我头上拉！！','眼睛糊住了！！','别埋我的头啊！！']):
      pick(['别拉了！别往我脸上拉！','停下啊！！','住手！我衣服刚买的！']);
    a.bubble={txt,life:1.8,max:1.8};
    if(typeof TideSpeech!=='undefined' && !owner)TideSpeech.npc(a,txt,'gross');
    burst(hitHead?headX:a.x,hitHead?headY:a.y,6,col,95);
  }
}

function poopLandedAtFeet(p, skip){
  if(!p || p.deckY<-.35 || p.debris || p.trail || p.drip || p.expired || (p.grip ?? 2)<1) return;
  poopCoverDowned(p,false);

  const reach=humanSlipRadius(p)+14;
  const nearR=p.type==='durian'?152:120;
  const body=p.fromRat && typeof HERO3!=='undefined' ? HERO3.active.body : null;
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
    if(n.rail || n.deckY!=null || n.floor!==p.floor) continue;
    const d=Math.hypot(n.x-p.x,n.y-p.y);
    const feet=atFeet(n);
    if(!feet && (d>nearR || !lineOfSight(p.x,p.y,n.x,n.y))) continue;
    const cleaner=typeof isCleaningPoop==='function' && isCleaningPoop(n);
    if(!feet && cleaner) continue;
    const readyGross=(n.grossCd||0)<=G.t;
    if(readyGross)n.grossCd=G.t+1.15;
    n.stinkUntil=Math.max(n.stinkUntil||0,G.t+3.2);
    n.stinkFrom={x:p.x,y:p.y};
    const petting=n.state==='pet'||n.state==='petgo';
    if(petting)npcEndPet(n,feet?'betray':'left');
    else if(readyGross)npcSay(n,'gross',true);
    if(!feet){
      // 1～3 格内拉屎：立刻打断站桩/聊天/围观并给一个向外的初速度，不等下一帧慢热。
      if(n.meeting)npcEndMeeting(n);
      if(['notice','curious','watch'].includes(n.state)){
        n.state='walk';n.t=0;n.watchPt=n.watchSource=null;n.cameraman=false;
      }
      n.restT=0;n.activity=null;n.path=[];n.pathT=0;
      if(!n.seatMix && d>1 && n.state==='walk'){
        const ux=(n.x-p.x)/d,uy=(n.y-p.y)/d;
        if(typeof npcPassable==='function' && npcPassable(n.x+ux*20,n.y+uy*20,11)){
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

// 触顶时批量清理，优先留下正在起作用的污迹。
function prunePoops(){
  if(G.poops.length<=POOP_MAX)return;
  const inactive=p=>Number(!!(p.debris || p.flat || p.expired || p.grip<=0));
  const ranked=G.poops.slice().sort((a,b)=>inactive(b)-inactive(a) || b.life-a.life);
  const remove=new Set(ranked.slice(0,G.poops.length-POOP_MAX+12));
  let write=0;
  for(const p of G.poops)if(!remove.has(p))G.poops[write++]=p;
  G.poops.length=write;
}

function pooType(){
  const g = rat.gutTypes || [];
  const has = k => g.includes(k);
  if(g.length>1&&g[0]!==g[1]){
    for(const id of BLENDS){
      const pair=RECIPES[id];
      if(has(pair[0])&&has(pair[1]))return id;
    }
  }
  // 新食材没有组合时以刚吃下的为准，奶酪保留上一口的味道。
  if(g.some(k=>!['chili','milk','glow','cheese'].includes(k)))return g.at(-1)==='cheese'?g[0]:g.at(-1);
  if (has('chili')) return 'chili';
  if (has('glow'))  return 'glow';
  if (has('milk'))  return 'milk';
  return 'normal';
}
rat.gutTypes = ['cheese'];

function noPoopLeft(){
  if(rat.gut<=0)Comedy.empty();
  UI3.toast(rat.gut>0?'剩下的料只够挣脱，先找点吃的':'肚子空了，先找点吃的','info');
  return false;
}

function poopCostFor(force){
  return CFG.poopCost*(.5+1.1*force)*(G.evt?.cost||1);
}
function availablePoopForce(){
  if(rat.gut<CFG.gutEmpty)return 0;
  if(rat.gut>=poopCostFor(1))return 1;
  return clamp((rat.gut-poopCostFor(0))/(poopCostFor(1)-poopCostFor(0)),0,1);
}
function poopChargeInfo(){
  const limit=availablePoopForce(),force=Math.min(limit,rat.charge/CFG.chargeFull);
  const cost=Math.min(rat.gut,poopCostFor(force));
  const over=force<1 ? 0 : rat.charge>=CFG.chargeFull+CFG.overhold ?
    1 : clamp((rat.charge-CFG.chargeFull)/CFG.overhold,0,1);
  return {force,limit,cost,remaining:Math.max(0,rat.gut-cost),over};
}
function startCharge(src){
  if (!G.running || G.over || TIDE_RUNAWAY.active() || TIDE_ISLES.locked() ||
      rat.cd>0 || rat.spray || rat.charging || G3.catchState())return false;
  if (rat.gut<CFG.gutEmpty)return noPoopLeft();
  rat.charging=true;
  rat.charge=0;
  rat.chargeSrc=src||'ptr';
  try{
    if(typeof AU!=='undefined'&&AU.tone){
      const baseHz=rat.hero==='capybara'?125:rat.hero==='hamster'?245:175;
      AU.tone(AU.now(),baseHz,baseHz*1.32,0.055,'triangle',0.052);
    }
  }catch(_){}
  return true;
}

function releaseCharge(){
  if (!rat.charging)return false;
  const f=poopChargeInfo().force;
  rat.charging=false;rat.charge=0;rat.chargeSrc=null;
  return doPoop(f);
}

// 颊囊和食物仍能在蓄力时补料，肚量不随时间自然变化。
function updateGut(dt,event){
  const full=CFG.chargeFull,end=full+CFG.overhold;
  if(rat.charging){
    const speed=event?.charge||1;
    const advance=Math.min(dt,Math.max(0,full-rat.charge)/speed);
    rat.charge+=advance*speed+(dt-advance);
    if(Math.abs(rat.charge-full)<1e-8)rat.charge=full;
    if(rat.charge>=end-1e-8)rat.charge=end;
  }
  usePouch();
  G3.updateChargeInput(dt);
}

function canDribble(){
  return rat.slack>CFG.leakThreshold && rat.gut>4 && !G.inHole && !G.inPipe &&
    !G.fall && !rat.stairway && !G.inBuilding?.riding && !BAYRAIL.active() &&
    !rat.charging && !rat.spray && !G.over && !G3.catchState() && !TIDE_RUNAWAY.active() && !TIDE_ISLES.locked();
}

function onPassage(){
  return !!(rat.stairway || G.inBuilding?.riding || G.inBuilding && CITYGAME.onCarFloor());
}
// 跳上物体后 jumpY 是相对脚下地面的高度，deckY 则是渲染用的世界高度。
const pileSupports=new WeakMap();
function samePoopSurface(p){
  if(rat.bayTunnel&&!rat.onCar)return p.deckY!=null&&Math.abs(p.deckY-ratBaseGroundY())<=.35;
  if(rat.onCar)return !!p.onSupport && Math.abs(p.deckY-ratBaseGroundY()-rat.jumpY)<=.35;
  return !p.onSupport && Math.abs((p.deckY??0)-(rat.deck?.y??rat.siteY??0))<=.35;
}
function landOnSupport(p){
  const base=ratBaseGroundY();
  let sup=queryCarSupport(rat.jumpY,0,p.x,p.y);
  // 尾巴伸出窄台面时收回到脚下，避免悬空。
  if(!sup || Math.abs(sup.top-rat.jumpY)>.18){
    p.x=rat.x;p.y=rat.y;
    sup=queryCarSupport(rat.jumpY,0);
  }
  p.onSupport=true;
  p.deckY=base+(sup?.top??rat.jumpY);
  if(sup?.moving){
    pileSupports.set(p,{car:sup.car,modern:!!sup.mesh,lx:sup.lx,lz:sup.lz,h:p.deckY-sup.cy});
  }else if(sup) pileSupports.set(p,{object:sup.platform||sup.car});
}
function followPileSupport(p){
  if(!p.onSupport)return;
  const support=pileSupports.get(p);
  if(!support)return;
  const {object,car,modern,lx,lz,h}=support;
  if(object){
    if(!object.broken && !object.destroyed && !object.towed)return;
  }else if(modern ? car.active && !car.drop && !car.effect?.exploded : !car.dead && !car.exploded){
    const yaw=modern?car.yaw+(car.effect?.skid||0):CONTACT3.carYaw(car);
    const c=Math.cos(yaw),s=Math.sin(yaw);
    p.x=(modern?car.x*TILE:car.x)+(lx*c+lz*s)*TILE;
    p.y=(modern?car.z*TILE:car.y)+(lz*c-lx*s)*TILE;
    p.deckY=(modern?car.y:car.deckY??0)+h;
    return;
  }
  pileSupports.delete(p);
  delete p.deckY;
  delete p.onSupport;
  p.onRoad=p.floor===0 && isRoadPoint(p.x,p.y);
}
function placePile(p,onRail,passage){
  if(onRail || passage){
    if(onRail)Evidence.within(p,BAYRAIL.drop,p);
    else CITYGAME.dropInTransit(p);
  }else{
    if(rat.onCar && rat.jumpY>0 && p.floor===G.floor && !G.inPipe && !G.inHole)landOnSupport(p);
    Stains.add(p);
  }
}
function rearPoint(x,y,ang,side=0){
  // 靠墙时从后胯向身体收回，绝不在墙的另一边寻找空地。
  const rear=HERO3.active.body.back*TILE;
  const dx=-Math.cos(ang)*rear-Math.sin(ang)*side,dy=-Math.sin(ang)*rear+Math.cos(ang)*side;
  if(rat.deck || rat.siteY>.31)return {x:x+dx,y:y+dy};
  for(const k of [1,.67,.33]){
    const u=x+dx*k,v=y+dy*k;
    if(!isBlockedAt(u,v,3) && (!CONTACT3.ready || CONTACT3.sight(x,y,u,v)))return {x:u,y:v};
  }
  return {x,y};
}

function doPoop(force, escaping=false){
  if(!G.running || G.over || TIDE_ISLES.locked() || TIDE_RUNAWAY.active())return false;
  if(escaping){
    if(!(rat.gut>0))return false;
  }else{
    if(rat.cd>0 || rat.spray)return false;
    if(rat.gut<CFG.gutEmpty)return noPoopLeft();
    force=clamp(force,0,availablePoopForce());
  }
  const cost=poopCostFor(force);
  const runny=force;
  const kind = pooType();
  const base = POO[kind];

  const slackK = 1 + (rat.slack||0)*0.45;          // 松了 → 摊得更开
  const bodyK=rat.hero==='capybara' ? 1.28 : rat.hero==='hamster' ? .60 : 1;
  const forceK = 0.48 + runny * 1.72;              // 力度 0→1 线性放大：轻点小巧，蓄满成倍变大
  const slipR = bodyK*base.slip*forceK * slackK * (G.evt?.radius || 1);
  const life  = base.life*(1 - runny*0.35);
  const noiseK = 2.5 + runny*7;          // 拉屎有声音，但不至于一拉就炸

  // 累了会慢半拍，但不会拉不出来
  const tiredCd = 1 + Math.max(0, (rat.tired||0) - 0.55) * 1.1;
  const pace=rat.hero==='rat' ? .82 : rat.hero==='capybara' ? 1.08 : 1;
  rat.cd = CFG.poopCd*(0.8+runny*0.6)*tiredCd*pace;
  rat.gut = rat.gut-cost<1e-8 ? 0 : rat.gut-cost;
  if(!escaping)usePouch();
  rat.slipT = 0.10 + runny*0.14;
  // 拉屎要使劲：消耗体力，连续拉会越来越虚
  rat.stamina = Math.max(0, rat.stamina - (2 + runny*4));

  // 拉一次，括约肌松一点、体力累一点
  const loose = 0.078 + runny*0.047;               // 一坨带来的松弛
  rat.slack = clamp((rat.slack||0) + loose, 0, 1);
  rat.tired = clamp((rat.tired||0) + 0.06 + runny*0.04, 0, 1);

  // 站在二楼露台最南边：这一坨直接越过栏杆掉到马路上
  const onRail=BAYRAIL.active(),changingFloor=onPassage();
  const overEdge=!onRail && !changingFloor && !G.inPipe && terraceDrop();
  const dropAt=overEdge || (onRail || changingFloor || G.inPipe || G.inHole ?
    {x:rat.x,y:rat.y}:rearPoint(rat.x,rat.y,rat.ang));
  // 空中跳跃拉屎：起跳上升期提供强力喷射推进跳得更高；下落期反推减速并开启噗噗缓降！
  const airborne = !escaping && !onRail && !changingFloor && !G.inPipe && !G.inHole && !rat.onCar && ((rat.jumpY || 0) > 0.12 || (rat.jumpVy || 0) > 0.6);
  const poo = {
    x: dropAt.x, y: dropAt.y, type: kind, r: slipR * (overEdge ? 1.15 : airborne ? 1.42 : 1), life: 0,
    slipLife:life, runny, seed: Math.random()*TAU, smear: 0, fresh: 1, fromRat:true,
    floor: overEdge ? 0 : G.floor, airdrop: airborne,
    washed: 0, trailGroup:G.total+1, heavy:rat.hero==='capybara', pellet:rat.hero==='hamster' && !escaping,
    // 滑度余量：踩一次少一截，踩光了就只剩一摊脏痕
    grip: 2 + (base.sticky?2:0) + (G.evt?.grip || 0) + Math.round(runny*2) + (rat.slack>CFG.leakThreshold?1:0) + (airborne?2:0),
    hot: 1
  };
  Comedy.size(poo,escaping);
  Evidence.begin('drop','第 '+(G.total+1)+' 坨 · '+base.name,poo);
  placePile(poo,onRail,changingFloor);
  if(!escaping && !onRail && !changingFloor && !rat.deck && !poo.onSupport && poo.floor===G.floor)poopLandedAtFeet(poo);
  if (overEdge){
    addText(dropAt.x, dropAt.y - 20, '越过栏杆，掉到马路上', '#c8d8ff', 12);
    ring(dropAt.x, dropAt.y, '#c8d8ff', 6, 46, 0.4);
    questTick('terrace', 1);
    questTick('carover', 1);
  } else if (rat.deck?.roof){
    questTick('terrace',1);
  } else if (!onRail && !G.floor && !G.inBuilding && !G.inPipe && (rat.deck || onRoad(dropAt.x, dropAt.y))){
    questTick('carover', 1);
  }
  G.total++;
  Casebook.event('drop',kind,{poo,escaping});
  Evidence.within(poo,()=>G.evt?.onDrop?.(poo));

  // 连拉
  const liquid=runny>=CFG.runnyThreshold;
  if (liquid) questTick('runny', 1);
  questTick('poop', 1);

  G.combo = G.comboT > 0 ? G.combo + 1 : 1;
  G.comboT = 2.4;
  G.maxCombo = Math.max(G.maxCombo, G.combo);
  const fee=bookIncident('poops',CFG.poopScore,null,{source:poo});
  Comedy.emit('drop',{p:poo,escaping});
  if (airborne){
    rat.airPoops = (rat.airPoops || 0) + 1;
    const rising = (rat.jumpVy || 0) > 0.25;
    if (rising){
      // 跳的时候拉：强力向上推进，跳得更高！
      rat.jumpVy = Math.min(7.8, (rat.jumpVy || 0) + 2.9 + runny * 2.2);
      rat.glideT = Math.max(rat.glideT || 0, 0.38 + runny * 0.28);
      try { if (typeof AU !== 'undefined' && AU.tone) AU.tone(AU.now(), 210, 740, 0.14, 'sawtooth', 0.055); } catch (e){}
    } else {
      // 下落时拉：反推急刹并开启噗噗缓降，显著降低降落速度！
      rat.jumpVy = Math.max((rat.jumpVy || 0) * 0.18, 1.35 + runny * 1.45);
      rat.glideT = Math.max(rat.glideT || 0, 0.70 + runny * 0.55);
      try { if (typeof AU !== 'undefined' && AU.tone) AU.tone(AU.now(), 440, 195, 0.13, 'triangle', 0.062); } catch (e){}
    }
    try {
      if (typeof FX3 !== 'undefined' && FX3.spray){
        FX3.spray(rat.x / TILE, rat.y / TILE, rat.ang, (rat.jumpY || 0) + 0.16, base.light);
      }
    } catch (e){}
    // 检测下方是否精准砸中路人/住户/追兵/猫（未命中任何目标时不额外计空投赔偿）
    let airHits = 0;
    const splashR = TILE * 2.4;
    const extraPolice=typeof PATROL3!=='undefined' && PATROL3.policeList ? PATROL3.policeList() : [];
    const targets = [...new Set([...(G.npcs || []), ...(G.owners || []), ...(G.pursuit?.map === MAP[G.floor] ? (G.pursuit.units || []) : []), ...extraPolice])];
    for (const n of targets){
      if (!n || n.dead || n.floor !== G.floor || n.rail || n.altitude || n.role === 'tank') continue;
      if (dist(n.x, n.y, dropAt.x, dropAt.y) > splashR) continue;
      const a = Math.atan2(n.y - dropAt.y, n.x - dropAt.x);
      n.state = 'slip'; n.slipT = 2.0; n.vx = n.vy = 0; n.path = [];
      n.slipVx = Math.cos(a) * 280; n.slipVy = Math.sin(a) * 280;
      n.ratIncidentUntil = G.t + 2.2;
      n.poopCoat = 1; n.stinkUntil = Math.max(n.stinkUntil || 0, G.t + 4.2);
      if (n.bubble !== undefined) n.bubble = { txt: pick(['天上掉下来什么东西？！','谁在上面拉屎！！','我头发全糊住了！！']), life: 2.3, max: 2.3 };
      Evidence.attach(n, poo);
      if (typeof Mischief !== 'undefined' && Mischief.beginSlide) Mischief.beginSlide(n, poo);
      airHits++;
    }
    for (const c of G.cats || []){
      if (!c || c.dead || c.floor !== G.floor) continue;
      if (dist(c.x, c.y, dropAt.x, dropAt.y) > splashR) continue;
      const a = Math.atan2(c.y - dropAt.y, c.x - dropAt.x);
      c.slideT = 0.65; c.slideVX = Math.cos(a) * 330; c.slideVY = Math.sin(a) * 330;
      c.stun = 1.5; c.ratIncidentUntil = G.t + 1.2;
      Evidence.attach(c, poo);
      if (typeof Mischief !== 'undefined' && Mischief.beginSlide) Mischief.beginSlide(c, poo);
      airHits++;
    }
    if (airHits > 0){
      const hitFee = bookIncident('airdropHit', 1200, null, { source: poo, at: { x: dropAt.x / TILE, z: dropAt.y / TILE } });
      popText(dropAt.x, dropAt.y - 44, '天降正义空投命中！ ' + hitFee, '#ffda52', 28);
      ring(dropAt.x, dropAt.y, '#ffe066', 10, 120, 0.48);
      G.hitStop = Math.max(G.hitStop || 0, 0.045);
      G.shake = Math.max(G.shake || 0, 0.85); G.shakeT = 0.18;
      if (typeof sfx !== 'undefined' && sfx.chain) sfx.chain(4);
    } else {
      addText(rat.x, rat.y - 26, rising ? '喷射推进跳更高！' : '噗噗反推缓降！', rising ? '#ffba52' : '#8ef0c8', 16);
    }
  } else {
    addText(rat.x,rat.y-14,'清洁费 '+fee+(liquid?' 稀':''),liquid?'#7fd7a8':'#f2d9a0');
  }
  if(!escaping){
    Mischief.drop(poo);
    beginSpray(poo,!!overEdge);
  }

  // 补刀：砸在滑倒的猫身上
  if(!escaping && !overEdge && !onRail && !rat.deck && !changingFloor) for (const c of G.cats){
    if (c.floor !== G.floor) continue;
    if (!c.dead && c.slipClaimUntil>G.t && (c.slideT>0 || c.stun>0.1) &&
        dist(c.x,c.y,poo.x,poo.y)<56 && lineOfSight(poo.x,poo.y,c.x,c.y)){
      G.chain++; G.chainT = 3.2;
      G.bestChain = Math.max(G.bestChain, G.chain);
      const bonus = 40*G.chain;
      const chainFee = bookIncident('catChain', bonus, null, { source: poo, at: { x: c.x / TILE, z: c.y / TILE } });
      c.stun = Math.min(2.6, c.stun + 0.7);
      addText(c.x, c.y-26, '补刀 x'+G.chain+' '+chainFee, '#8fe8bf', 15);
      ring(c.x, c.y, '#8fe8bf', 6, 60, 0.4);
      questTick('chain', 1);
      break;
    }
  }

  // 落地的反馈：溅开一圈 + 轻微震感 + 连拉时更亮
  burst(poo.x, poo.y, 8 + Math.round(runny*10), base.light, 90+runny*130);
  ring(poo.x, poo.y, base.light, 6, 40 + runny*24, 0.34);
  if (G.combo >= 2){
    ring(poo.x, poo.y, '#ffe3a8', 12, 58 + Math.min(40, G.combo*4), 0.42);
  }
  G.shake = Math.max(G.shake, 0.25 + runny*0.30);
  G.shakeT = poo.giant?.16:.08;
  if(!poo.squeak)sfx.poop(kind, runny);
  if (G.combo >= 3) sfx.chain(G.combo);
  if (G.combo >= 3 && typeof bgmSpike === 'function') bgmSpike(G.combo);
  if(!onRail && !rat.deck && !changingFloor)addNoise(noiseK, rat.x, rat.y);
  hud();
  return poo;
}

function tryDash(direction){
  if(typeof TIDE_ISLES!=='undefined'&&TIDE_ISLES.locked())return;
  if (!G.running || G.over || G.inPipe || TIDE_RUNAWAY.active()) return;
  if (rat.spray || rat.dashCd > 0 || rat.dashT > 0) return;
  const dashCost=G.evt?.freeDash ? 0 : CFG.dashCost;
  if (rat.stamina < dashCost) return;
  let dx = 0, dy = 0;
  const m = direction || moveInput(0.016);
  if (m.x || m.y){ dx = m.x; dy = m.y; }
  else { dx = Math.cos(rat.ang); dy = Math.sin(rat.ang); }
  const n = Math.hypot(dx,dy)||1;
  rat.dashT = CFG.dashDur*(G.evt?.dashLength || 1); rat.dashCd = CFG.dashCd;
  rat.stamina -= dashCost;
  Evidence.begin('dash','冲刺撞击',rat);
  G.evt?.onDash?.();
  rat.dashVx = dx/n*CFG.dashSpeed;
  rat.dashVy = dy/n*CFG.dashSpeed;
  rat.trail = rat.trail || [];
  Senses.noise(rat.x,rat.y,16*(G.evt?.noise??1)*(G.quietT>0?.45:1));
  sfx.dash();
  burst(rat.x, rat.y, 5, '#c8b79c', 70);
  return true;
}

