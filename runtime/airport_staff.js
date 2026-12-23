// 地勤在机位、航站楼门口和跑道两侧值守。每个岗位和所在街区或楼层一起休眠。
const TIDE_STAFF=(()=>{
  'use strict';
  const {terminal,world,runway,axis}=TIDE_SITE;
  const posts=[[18,-4],[49,-5],[-3,12],[5,57],[33,53],[55,52],[3,79],[34,83],[66,76],
    [92,60],[117,36],[137,77],[-23,82]].map(([u,v])=>world(u,v));
  for(let s=12;s<runway.length;s+=34)posts.push(axis(s,17));
  for(let s=18;s<225;s+=36)posts.push(axis(s,78));
  for(const s of runway.links)posts.push(axis(s+9,54));

  function post(x,z,id,indoor){
    // 留出完整身宽，避开行李车、座椅和灯杆。
    for(let r=0;r<=3;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;
      const a=Math.floor(x)+i,b=Math.floor(z)+j,px=(a+.5)*TILE,py=(b+.5)*TILE;
      if(isBlockedTile(a,b) || CONTACT3.aiBlocked(a,b,0) || onRoad(px,py) ||
          CONTACT3.blocked(px,py,13,0,1.7) ||
          G.npcs.some(n=>Math.hypot(n.x-px,n.y-py)<TILE))continue;
      const n=spawnNPC('guard',a,b,{seed:npcHash32('T1:'+id)});
      n.airportStaff=true;n.kindName=indoor?'机场安保':'机场地勤';
      n.duty={x:px,y:py};n.cityHome={x:a,y:b};n.carries=false;
      const hat=indoor?'#173a51':'#ffd349';
      Object.assign(n.look,{top:indoor?'uniform':'reflective',shirt:indoor?'#28637c':'#f2b538',
        pants:'#21394d',hatKind:indoor?'guardcap':'helmet',hat,hatColor:hat,
        hasUmb:false,prop:'none',pattern:'solid',phone:false});
      n.look.sig=npcLookKey(n.look);
      G.npcs.push(n);
      return n;
    }
  }
  function outside(group,side){
    posts.forEach(([x,z],id)=>{
      if(Math.floor(x/side)!==group.i || Math.floor(z/side)!==group.j)return;
      const n=post(x,z,id,false);
      if(n)group.npcs.push(n);
    });
  }
  function inside(plan){
    Luggage.staff(plan);
    const points=plan.level?[[8,17],[33,15],[56,14],[15,33],[47,33]]:
      [[13,17],[28,8],[26,28],[43,21],[61,20]];
    points.forEach(([x,z],i)=>post(plan.x0+x,plan.y0+z,plan.level+'-'+i,true));
  }
  const ready=n=>!n.dead && !n.launched && !n.onFire && !n.burning && !n.jetLift &&
    n.state!=='slip' && n.state!=='downed' && !(n.stun>0);
  function active(){
    return G.inBuilding ? G.inBuilding.id===terminal.id && !G.inBuilding.riding :
      !G.floor && !rat.deck && !BAYRAIL.active() && TIDE_SITE.airfield(rat.x/TILE,rat.y/TILE);
  }
  let anyIntercept=false;
  function assign(){
    // A quiet walk through departures does not cause an interception.
    // Apron patrols and responses to actual incidents remain in place.
    const visible=active() && (!G.inBuilding||G.inBuilding.level!==1||(G.pursuit.region?.heat||0)>0) &&
      !G.inHole && !G.inPipe && !rat.stairway && !rat.jetLift &&
      rat.hidden<=0 && !G3.catchState();
    if(!visible && !anyIntercept)return;
    anyIntercept=false;
    const candidates=[];
    for(const n of G.npcs){
      if(!n.airportStaff)continue;
      const prior=n.intercept;
      n.intercept=false;
      if(!visible || !ready(n))continue;
      const d=Math.hypot(n.x-rat.x,n.y-rat.y)/TILE;
      const reach=G.inBuilding?15:26;
      if(d>reach+(prior?3:0) || Math.hypot(n.duty.x-rat.x,n.duty.y-rat.y)>36*TILE)continue;
      const clear=lineOfSight(n.x,n.y,rat.x,rat.y);
      if(!clear)continue;
      const inFov=prior || d<4.5 || ((rat.x-n.x)*Math.cos(n.ang||0)+(rat.y-n.y)*Math.sin(n.ang||0))>=d*TILE*-.35;
      if(!inFov)continue;
      candidates.push({n,prior,d:d-(prior?3:0)});
    }
    candidates.sort((a,b)=>a.d-b.d);
    for(const {n,prior} of candidates.slice(0,G.pursuit.level>=3?2:1)){
      n.intercept=true;
      anyIntercept=true;
      if(prior)continue;
      n.pathT=0;n.reaction=.62;
      n.bubble={txt:'发现老鼠！',life:1.35,max:1.35};
      if((G.pursuit.staffAlert||0)<G.t){
        UI3.toast(n.kindName+'发现了你，绕开追捕！','warn',2);
        G.pursuit.staffAlert=G.t+6;
      }
    }
  }
  function move(n,dt,background){
    const chase=n.intercept && !background,goal=chase?rat:n.duty;
    if(n.meeting)npcEndMeeting(n);
    if(n.state==='chase' && !chase){n.path=[];n.pathT=0;}
    n.state=chase?'chase':'walk';
    const d=Math.hypot(goal.x-n.x,goal.y-n.y);
    const held=G3.catchState();
    n.reaction=Math.max(0,(n.reaction||0)-dt);
    if(!held && !background && typeof npcAvoidFire==='function' && npcAvoidFire(n,dt)){
      const px0=n.x,py0=n.y;
      CONTACT3.move(n,n.vx*dt,n.vy*dt,11);
      const travel=Math.hypot(n.x-px0,n.y-py0);
      n.walkSpeed=dt?travel/dt:0;
      humanStride(n,travel/TILE,dt);
      if(travel>.01)n.ang=Math.atan2(n.y-py0,n.x-px0);
      return;
    }
    // 非追捕状态下附近有明火或屎时先判滑再主动避开，不在危险或污迹旁站桩。
    if(!held && !background && !chase){
      npcSlipCheck(n,dt);
      if(n.state==='slip')return;
      if(typeof npcAvoidPoop==='function' && npcAvoidPoop(n,dt)){
        const px0=n.x,py0=n.y;
        CONTACT3.move(n,n.vx*dt,n.vy*dt,11);
        const travel=Math.hypot(n.x-px0,n.y-py0);
        n.walkSpeed=dt?travel/dt:0;
        humanStride(n,travel/TILE,dt);
        if(travel>.01)n.ang=Math.atan2(n.y-py0,n.x-px0);
        return;
      }
      if((typeof npcFireHazardAt==='function' && npcFireHazardAt(n,n.duty.x,n.duty.y,12)) ||
         (typeof npcPoopAt==='function' && npcPoopAt(n,n.duty.x,n.duty.y,106))){
        n.vx=n.vy=n.walkSpeed=0;
        humanStride(n,0,dt);
        return;
      }
    }
    if(held || !chase && d<10 || chase && n.reaction>0){
      n.vx=n.vy=n.walkSpeed=0;
      if(chase)n.ang=Math.atan2(rat.y-n.y,rat.x-n.x);
      humanStride(n,0,dt);
      if(!held && !background)npcSlipCheck(n,dt);
      return;
    }
    const px=n.x,py=n.y;
    n.pathT-=dt;
    // 视线可越过低矮柜台/行李车/护栏，若连续受阻则必须切换寻路绕行，绝不死顶低障碍。
    const directClear=(n._staffStuck||0)<.25 && lineOfSight(n.x,n.y,goal.x,goal.y) &&
      !(typeof npcClearPath==='function' && !npcClearPath(n,goal));
    if(directClear){
      n.path=[goal];
    }else if(n.pathT<=0 || !n.path.length || n.path[0]===goal){
      n.path=chase?CITYCATS.humanRoute(n):findPath(px,py,goal.x,goal.y,0,false)||[];
      n.pathT=chase?.33:1.2;
      if(n.path.length)n._staffStuck=0;
    }
    npcFollowPath(n,dt,chase?198:68);
    CONTACT3.move(n,n.vx*dt,n.vy*dt,11);
    const travel=Math.hypot(n.x-px,n.y-py);
    n._staffStuck=travel<18*dt?(n._staffStuck||0)+dt:0;
    n.walkSpeed=dt?travel/dt:0;
    humanStride(n,travel/TILE,dt);
    if(travel>.01)n.ang=Math.atan2(n.y-py,n.x-px);
    if(background)return;
    npcVsCars(n);
    npcSlipCheck(n,dt);
    if(chase && ready(n) && rat.dashT<=0 && rat.inv<=0 && !rat.rideCar && (rat.jumpY||0)<=.48 &&
       Math.hypot(rat.x-n.x,rat.y-n.y)<HERO3.catchRange(n,26) &&
       lineOfSight(n.x,n.y,rat.x,rat.y))G3.catchStaff(n);
  }
  return {outside,inside,assign,move};
})();
