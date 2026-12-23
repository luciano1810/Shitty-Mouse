/* 日常出行只在附近可达的地面选择目的地。先走完这一程，再按身份
   决定停留多久；遇到家具、围栏时不从弯道的内侧抄近路。 */
// 街面来源也有 city 标记。按实际楼栋、楼层和货品辨认逛店目标，街面
// 只索引可购物的柜台。一次行程仅查看附近街块，不遍历全城的配电柜等设施。
const npcRetailStops=(()=>{
  const bins=new Map(),shopKinds=new Set(['shelf','freezer','counter2','counter','island','coffee']);
  let first,last,count=-1;
  function index(span){
    if(count===SOURCES.length&&first===SOURCES[0]&&last===SOURCES.at(-1))return;
    bins.clear();
    first=SOURCES[0];last=SOURCES.at(-1);count=SOURCES.length;
    for(const src of SOURCES){
      if(src.buildingId!=null)continue;
      if(src.city ? src.owner?.type!=='foodStall' : !shopKinds.has(src.obj?.kind))continue;
      const key=Math.floor(src.x/span)+4096*Math.floor(src.y/span);
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(src);
    }
  }
  return (n,radius,marketOnly=false)=>{
    let best=null,minD2=(radius*TILE)**2;
    const room=G.inBuilding;
    function consider(src){
      if(src.floor!==n.floor||src.stock<=0||src===n.lastStop||src.obj?.broken||src.owner?.broken||
        src.owner?.destroyed||marketOnly&&!src.owner?.marketStock)return;
      if(room&&(src.buildingId!==room.id||src.level!==room.level))return;
      const d2=(n.x-src.x)**2+(n.y-src.y)**2;
      if(d2>=minD2||d2<66**2)return;
      minD2=d2;best=src;
    }
    if(room){
      // 室内的模拟 floor 固定为 0，level 才是当前建筑的楼层。
      for(const src of CITYGAME.current()?.citySources||[])consider(src);
    }else{
      const span=12*TILE;
      index(span);
      const x=Math.floor(n.x/span),y=Math.floor(n.y/span),r=Math.ceil(radius/12);
      for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++){
        const list=bins.get(i+j*4096);
        if(list)for(const src of list)consider(src);
      }
    }
    return best&&{x:best.x,y:best.y,id:best,source:true,ref:best.obj||best.owner,action:n.routine?.action||'browse'};
  };
})();
function npcInterest(n,radius){
  // 逛店、看路牌和赶车都有目的地；隔一程再选，避免在两件物品之间来回走。
  n.trip=(n.trip||0)+1;
  if(n.routine){
    if(!G.inBuilding&&['market','stock','prep'].includes(n.routine.id)&&n.trip%3){
      const counter=npcRetailStops(n,radius,true);
      if(counter)return counter;
    }
    const goal=DAILY3.goal(n,radius);
    if(goal)return goal;
    if(G.inBuilding || n.routine.outside.length)return null;
  }
  if((n.seed+n.trip)%3===0)return null;
  if(n.kind==='tourist'||n.kind==='commuter'||n.kind==='courier'){
    return CityFixtures.landmark(n,radius*TILE);
  }
  if(!['staff','shopper','chef'].includes(n.kind))return null;
  return npcRetailStops(n,radius);
}
function npcDestination(n){
  const x=Math.floor(n.x/TILE),y=Math.floor(n.y/TILE);
  const quick=n.routine?n.routine.speed>1:n.kind==='courier' || n.kind==='jogger' || n.kind==='commuter';
  const radius=quick?12:n.kind==='kid'?7:9;
  const goal=npcInterest(n,radius);
  n.interest=null;n.activity=null;
  const home=n.cityHome;
  const start=tileFloorKindStatic(x,y),shop=start==='c2';
  const facingX=Math.cos(n.ang),facingY=Math.sin(n.ang);
  const queue=[{x,y,d:0}],seen=new Set([x+y*4096]);
  let best=null,score=-Infinity;
  for(let i=0;i<queue.length && i<200;i++){
    const from=queue[i];
    if(from.d>=radius)continue;
    for(const [dx,dy] of DIRV){
      const a=from.x+dx,b=from.y+dy,key=a+b*4096;
      if(seen.has(key))continue;
      seen.add(key);
      const ch=tileFloorKindStatic(a,b);
      if(BLOCK.has(ch) || ch==='pit' || ch==='w2' || isRoadCell(a,b) ||
          (contactWorld.ready && contactWorld.aiBlocked(a,b,0)))continue;
      const q={x:a,y:b,d:from.d+1,from};
      queue.push(q);
      const forward=(a-x)*facingX+(b-y)*facingY;
      const excess=home?Math.max(0,Math.hypot(a-home.x,b-home.y)-(quick?14:9)):0;
      const preference=shop?(ch==='c2'?5:-5):ch==='y'?(quick?2.4:1):ch==='z' && !quick?2:0;
      let value=Math.hypot(a-x,b-y)*.82+forward*(quick?.92:.59)-.34*q.d-2.4*excess-1.3*Math.max(0,4-q.d)+preference+Math.random()*3;
      if(goal){
        const px=(a+.5)*TILE,py=(b+.5)*TILE;
        const gap=Math.hypot(px-goal.x,py-goal.y);
        if(n.routine)value-=Math.min(32,gap/TILE)*1.65;
        if(gap>26 && gap<88 && lineOfSight(px,py,px*.54+goal.x*.46,py*.54+goal.y*.46)){
          value+=24-Math.abs(gap-47)*.18;
          q.interest=goal;
        }
      }
      if(value>score && npcPassable((a+.5)*TILE,(b+.5)*TILE)){
        best=q;score=value;
      }
    }
  }
  const path=[];
  n.interest=best?.interest;
  for(let q=best;q?.from;q=q.from)path.push({x:(q.x+.5)*TILE,y:(q.y+.5)*TILE});
  path.reverse();
  // 保留看得见、身体也走得过的最远路径点，消除格心间的锯齿。
  const route=[];
  for(let i=0;i<path.length;){
    let j=Math.min(path.length-1,i+4);
    while(j>i && !npcClearPath(route.at(-1)||n,path[j]))j--;
    route.push(path[j]);i=j+1;
  }
  return route;
}

function npcStroll(n,dt){
  n.crossCd-=dt;
  if(n.restT>0){
    n.restT-=dt;n.vx*=Math.exp(-10*dt);n.vy*=Math.exp(-10*dt);
    if(n.restDuration && n.restT>0 && !n.seesRat && !n.alarm && !n.listening){
      const g=n.interest;
      if(g && (g.ref?.broken || g.ref?.destroyed || g.source && !SOURCES.includes(g.id))){
        n.restT=0;n.activity=null;return;
      }
      n.activityPhase=1-n.restT/n.restDuration;
      if(g){
        n.activity=g.action;
        npcLook(n,g.x,g.y,g.action==='browse'?.29:-.08,.27);
      }else if(n.routine)n.activity=n.routine.action;
      else if(n.persona.oblivious || n.kind==='commuter')n.activity='phoneCheck';
      else if(n.kind==='guard' || n.kind==='tourist')n.activity='survey';
      else if(n.look.hatKind)n.activity='adjustHat';
    }
    return;
  }
  n.activity=null;n.restDuration=0;
  if(!n.path.length || n.pathT<=0){
    if(n.crossCd<=0 && !G.inBuilding && !['home','study','standby'].includes(n.routine?.id)){
      const d=npcCrossDir(n);
      n.crossCd=d?rnd(10,24):rnd(2,5);
      if(d){
        n.state='cross';n.crossDir=d;n.crossWait=0;n.t=0;n.path=[];
        return;
      }
    }
    if(walkBudget.destinations<=0)return;
    walkBudget.destinations--;
    n.path=npcDestination(n);
    n.pathT=1;n.stalled=0;
    if(!n.path.length){n.restT=n.restDuration=n.routine?.pause||rnd(.62,1.54);return;}
  }
  const rushK = (G.pursuit && G.pursuit.level >= 4) ? 1.32 : 1;
  npcFollowPath(n,dt,n.def.speed*(n.persona.speedK||1)*(n.routine?.speed||1)*rushK);
  if(!n.path.length){
    const lingering=['shopper','tourist','elder','staff','guard'].includes(n.kind);
    if(n.interest && Math.hypot(n.x-n.interest.x,n.y-n.interest.y)<98){
      n.lastStop=n.interest.id;
      n.restT=rnd(2.35,4.68);
    }else{
      n.interest=null;
      n.restT=Math.random()<(lingering?.78:.23)?rnd(1.18,lingering?3.18:1.91):0;
    }
    if(n.routine)n.restT=n.routine.pause*(.88+(n.seed%23)*.011);
    n.restDuration=n.restT;
  }
}

// 在行走方向的局部坐标中预测最近会合点，给对方留出肩宽和制动时间。
// 同向跟随、对向各靠右、横穿时只由后到者减速。一次会车中不来回换边。

function tickWalk(n,dt,background,playerD,spreadNow){
  // 避开明火、着火的同伴、即将爆炸的事故车，优先于一切日常行为（包括拖地）。
  if(!background && npcAvoidFire(n,dt))return;
  // 洁癖：附近有屎就去拖（清理者不躲屎）
  if (!background && n.persona.mop && n.t > 1.2 && !n.post?.office){
    const tgt = nearestPoopTo(n,n.x,n.y,220);
    if (tgt){ n.state = 'mop'; n.mopTarget = tgt; n.t = 0; n.path = []; return; }
  }
  // 所有非清理 NPC 看到附近的屎立刻主动远离，优先于慢速发呆/撸鼠/回岗。
  if(!background && npcAvoidPoop(n,dt))return;
  if(!background && npcAvoidPursuit(n,dt))return;
  if(!background && TideStory.guideNpc(n,dt))return;
  if(!background && npcReactToRat(n,playerD,dt))return;
  npcAlarm(n,dt);
  if(n.state!=='walk')return;
  if(!background && npcShyOfRat(n,playerD,dt))return;
  // 已经认得这只卡皮巴拉/金丝熊的人，靠近时也可能临时起意上手。
  if(!background && n.seesRat && n.familiar && playerD<150 && npcAdoresHero() &&
     !(n.petCd>G.t) && Math.random()<dt*.6 && npcStartPet(n))return;
  if(!background && n.pet)npcPetDog(n,playerD,dt);
  if(n.post?.office){npcAtPost(n,dt);return;}
  DAILY3.assign(n);
  if(n.shiftExit){npcAtPost(n,dt,n.shiftExit);return;}
  if(!background && npcRecoverFood(n,dt))return;
  if(spreadNow && !n.meeting && !n.socialCd)npcTryMeeting(n);
  if(n.meeting && npcTalk(n,dt))return;
  if(background){if(n.post)npcAtPost(n,dt);else npcStroll(n,dt);return;}
  if(spreadNow && !n.post && !(n.restT>0))npcNoticeCat(n);
  // 路过玩家附近时偶尔随口念叨一句日常台词（配合气泡与语音，由全局冷却防吵闹）
  if(playerD<250 && !n.bubble && !n.meeting && !(n.fear>0.1)){
    if(n._chatAt==null)n._chatAt=G.t+rnd(2.5,11);
    if(G.t>=n._chatAt){
      n._chatAt=G.t+rnd(11,22);
      npcSay(n,'chat');
    }
  }
  /* 雷暴 / 暴雨没伞：抱头跑向屋檐躲雨 */
  if ((n.wxType === 'storm' || (n.wet > 0.55 && !(n.look && n.look.hasUmb))) &&
      n.shelterCd <= 0 && walkBudget.shelters > 0){
    walkBudget.shelters--;
    const sh = npcShelterPoint(n);
    if (sh){
      n.shelter = sh; n.state = 'shelter'; n.t = 0;
      n.shelterT = rnd(5, 11);
      n.path = [];
      npcSay(n, 'flee', true);
      return;
    }
    n.shelterCd = rnd(3, 7);
  }
  if(n.post)npcAtPost(n,dt);
  else npcStroll(n,dt);
}

function tickCross(n,dt,background){
  if(!background && !n.crossDir?.committed && (npcAvoidFire(n,dt) || npcAvoidPursuit(n,dt))){
    n.state='walk';n.t=0;n.crossDir=null;n.lookBoth=0;return;
  }
  npcCross(n,dt);
}
