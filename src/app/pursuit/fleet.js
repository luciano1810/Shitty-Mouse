// 清岬警局两部车。车库到公路的短弧由车位和实际车道求出，公路段由车流接管。
// 车位碰撞和在途车身互斥。出警、搜索、返程、倒库、拖救始终用同一套模型。
const PrecinctFleet=(()=>{
  let report=null,nextCall=0;
  const overrun=4.2;
  const at=(plan,dir)=>dir>0?plan.sF:plan.sB;
  const along=(edge,dir,s)=>LaneGraph.lanePos(edge,dir,s,{});
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function park(o){
    const {group:g,vehiclePose:p,unit:c}=o;
    if(c)ScriptedTraffic.remove(c);
    o.unit=null;
    o._hidden=false;
    if(g.parent!==o.bay)o.bay.add(g);
    g.position.set(p.x,p.y,p.z);
    g.rotation.set(0,p.yaw,0,'YXZ');
    g.visible=!o.broken;
    o.animate(null,0);
  }
  function reset(cars){
    report=null;nextCall=0;
    for(const o of cars||[]){
      o._sabotageCount=o._sabotageCool=0;
      o._fuelPunctured=false;
      park(o);
    }
  }
  // 两个方向各越过车道口一小段。这样倒库时车尾先入院，车头始终朝出勤方向。
  function driveway(p){
    const r=CL3.streetRoute(p.x,PolicePlan.drive.start,p);
    if(r?.targetEdge.roadId!==PolicePlan.drive.road)return null;
    r.sF+=overrun;r.sB+=overrun;
    return r;
  }
  function scene(p,target,backup){
    const r=CL3.streetRoute(target.x,target.z,p);
    if(!r)return null;
    // 停在报案点前，给车头、路口和接应的巡逻警员让出空间。两辆车错开停车。
    const lead=backup?11.5:3.5;
    r.sF=clamp(r.sF-lead,3,r.targetEdge.laneF.total-3);
    r.sB=clamp(r.sB-lead,3,r.targetEdge.laneB.total-3);
    return r;
  }
  // 按弧长采样，直行段走车位轴线，转弯段与路网切向衔接。中途撤警可以沿原来的轨迹退回。
  function apron(p,end){
    const z=PolicePlan.drive.start-.28;
    const a={x:p.x,z},b={x:p.x,z:z+2.9};
    const d={x:end.x-2.7*Math.sin(end.yaw),z:end.z-2.7*Math.cos(end.yaw)};
    const line=[{x:p.x,z:p.z,yaw:p.yaw,s:0},{...a,yaw:0,s:z-p.z}];
    for(let j=1;j<=36;j++){
      const t=j/36,u=1-t;
      const sample=k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*d[k]+t*t*t*end[k];
      const tangent=k=>u*u*(b[k]-a[k])+2*u*t*(d[k]-b[k])+t*t*(end[k]-d[k]);
      const q={x:sample('x'),z:sample('z'),yaw:Math.atan2(tangent('x'),tangent('z'))};
      const last=line.at(-1);
      q.s=last.s+distance(q,last);
      line.push(q);
    }
    return line;
  }
  function depart(o,target,backup){
    const p=o.vehiclePose,home=driveway(p),dest=scene(p,target,backup);
    if(!home||!dest)return false;
    const edge=home.targetEdge;
    const west=dest.distMap.get(edge.a.id)??Infinity,east=dest.distMap.get(edge.b.id)??Infinity;
    if(!isFinite(west)&&!isFinite(east))return false;
    const dir=edge===dest.targetEdge?(dest.sF>=home.sF?1:-1):
      west+edge.laneB.total-home.sB<east+edge.laneF.total-home.sF?-1:1;
    const s=at(home,dir),path=apron(p,along(edge,dir,s));
    const c=o.unit=ScriptedTraffic.enter({
      kind:p.kind,number:p.number,color:p.color,mount:{side:.626,y:.857,nose:2.311},x:p.x*TILE,y:p.z*TILE,ang:Math.PI/2-p.yaw,
      w:p.len*TILE,h:p.wid*TILE,wheel:{R:.382,tire:.255,track:.907,axles:[-1.43,1.408]},
      responding:true,phase:'exit',path,progress:0,home,backup,goal:target,
      join:{edge,dir,s,legs:[dest]},nextRoute:G.t+1.6
    });
    c.deckY=p.y;
    o._hidden=true;
    R3.scene.add(o.group);
    return true;
  }
  function ramp(o,dt){
    const c=o.unit,p=o.vehiclePose,reverse=c.phase==='park',path=c.path,total=path.at(-1).s;
    const rem=reverse?c.progress:total-c.progress;
    const speed=Math.min(c.speed/TILE+dt*2.55,reverse?2.7:4.5,
      reverse?Math.sqrt(4.6*rem):2.8+Math.max(0,total-c.progress-7)*.48);
    const ds=Math.min(speed*dt,rem)*(reverse?-1:1),s=c.progress+ds;
    let j=1;
    while(j<path.length-1&&s>path[j].s)j++;
    const a=path[j-1],b=path[j],f=(s-a.s)/(b.s-a.s);
    const from={x:c.x/TILE,z:c.y/TILE,y:c.deckY,yaw:c.yaw};
    const to={x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,yaw:a.yaw+(b.yaw-a.yaw)*f};
    to.y=to.z<739.56?p.y:CITYGAME.groundYAt(to.x*TILE,to.z*TILE);
    CONTACT3.remember(c,c.x,c.y,c.yaw);
    if(TrafficContact.travel(c,from,to,p.len,p.wid,1.87)){c.speed=0;return;}
    c.steer=ds?clamp((to.yaw-c.yaw)/ds*2.1,-.52,.52):0;
    c.progress=s;c.speed=speed*TILE;c.wheelRoll+=ds/c.wheel.R;
    if(reverse)c.reverseRoom=Math.max(0,overrun-(total-s));
    c.x=to.x*TILE;c.y=to.z*TILE;c.deckY=to.y;c.yaw=to.yaw;
    if(rem>Math.abs(ds)+.0001)return;
    if(reverse){park(o);return;}
    if(!CL3.joinTrip(c,c.join,p)){c.speed=0;return;}
    c.phase='pursue';
    c.path=c.join=null;
  }
  function retarget(c,plan){
    const l=c.lane;
    // 同一路段上的目标已经在身后时，先开到路口掉头，不能直接当作到站。
    plan.skipDir=l.mode==='drive'&&l.edge===plan.targetEdge&&l.s>at(plan,l.dir)+.25?l.dir:0;
    l.trip=plan;
    if(!l._inNode)l.next=null;
  }
  function recall(c){
    c.responding=false;
    if(c.phase==='exit'){c.phase='park';c.speed=0;return;}
    c.phase='return';
    retarget(c,c.home);
  }
  // 等车与等过街人群分开处理。已停车让行时，处在车头前的行人和归岗巡警
  // 从最近一侧走到路肩。先试探落脚点，不能穿墙、钻过另一辆车或越过断桥。
  function giveWay(c,dt){
    const lane=c.lane;
    // 雨雪天跟车在净距 1.55 米时已经刹停，等候范围要覆盖湿路制动余量。
    c.wait=lane.gap<1.9&&lane.speed<.25?dt+(c.wait||0):0;
    if(c.wait<1)return;
    const fx=Math.cos(c.ang),fz=Math.sin(c.ang);
    function stepAside(a){
      if(!NpcRoster.mobile(a)||a.ride||a.seatMix>.5||a.altitude||!isRoadPoint(a.x,a.y))return;
      const dx=(a.x-c.x)/TILE,dz=(a.y-c.y)/TILE;
      const front=dx*fx+dz*fz,side=dx*fz-dz*fx;
      if(front<0||front>c.w/(2*TILE)+2.4||Math.abs(side)>c.h/(2*TILE)+.62)return;
      const step=dt*TILE*1.9*(side<0?-1:1);
      for(const [x,z] of [[fz*step,-fx*step],[fx*Math.abs(step),fz*Math.abs(step)]]){
        if(!NpcSafety.passable(a,a.x+x,a.y+z,a.stray!=null?'cat':'person'))continue;
        NpcSafety.move(a,x,z,11);
        break;
      }
    }
    ScriptedTraffic.roadActors(c,stepAside);
    if(c.playerHere){
      for(const a of PATROL3.policeList())stepAside(a);
      for(const a of G.pursuit.units)if(a.role==='dog')stepAside(a);
    }
  }
  function drive(o,dt){
    const c=o.unit;
    if(!c)return;
    if(c.towed||c.lost||c.dead){
      o.group.visible=false;ScriptedTraffic.remove(c);o.unit=null;return;
    }
    if(c.tow)return;
    if(ScriptedTraffic.patrol(c,dt)){
      if(!c.lane){
        if(c.brakeFailed)crashCar(c,'impact');
        else ramp(o,dt);
        if(!o.unit)return;
      }else{
        if(c.responding&&report&&G.t>=c.nextRoute&&distance(report,c.goal)>8){
          c.nextRoute=G.t+1.6;
          const plan=scene(o.vehiclePose,report,c.backup);
          if(plan&&plan.distMap.has(c.lane.edge.a.id)){
            c.goal=report;
            retarget(c,plan);
            c.phase='pursue';
          }
        }
        // 入库前给后车留出制动距离，避免前车开始倒车时后车已跟到车尾。
        const l=c.lane;
        c.reverseRoom=c.phase==='return'&&l.mode==='drive'&&l.edge===c.home.targetEdge&&c.home.skipDir!==l.dir?
          clamp(16-(at(c.home,l.dir)-l.s),0,overrun):0;
        if(c.phase!=='search'&&!c.brakeFailed)giveWay(c,dt);
        if(c.phase!=='search'){
          const arrived=ScriptedTraffic.drive(c,dt,(c.responding?13:9)*TILE);
          const rem=l.edge===l.trip.targetEdge&&l.trip.skipDir!==l.dir?at(l.trip,l.dir)-l.s:Infinity;
          // 单车道前车停靠搜索时会拦住中间社会车辆，后车已在目标路段近处受阻超过 2.2 秒时直接就地转入搜索。
          if(arrived||c.responding&&!c.brakeFailed&&c.wait>=2.2&&l.mode==='drive'&&rem>0&&rem<14){
            if(c.responding){l.speed=0;c.speed=0;c.vx=c.vy=0;c.phase='search';}
            else{
              CL3.endTrip(c);
              c.phase='park';
              c.path=apron(o.vehiclePose,{x:c.x/TILE,z:c.y/TILE,yaw:c.yaw});
              c.progress=c.path.at(-1).s;
            }
          }
        }
      }
    }
    if(c.crashed){c.responding=false;c.reverseRoom=0;c.phase='wreck';}
    ScriptedTraffic.place(c,o.group,dt,c.playerHere);
    if(c.phase==='park'){c.vx=-c.vx;c.vy=-c.vy;}
    o.animate(c,G.t);
  }
  function seen(c){
    const dx=rat.x-c.x,dz=rat.y-c.y,d=Math.hypot(dx,dz);
    if(d>PursuitRules.roles.police.sight*TILE)return false;
    if(d>3.4*TILE&&dx*Math.cos(c.ang)+dz*Math.sin(c.ang)<-.35*d)return false;
    return CONTACT3.sight(c.x,c.y,rat.x,rat.y,c,1.45,ratSightHeight());
  }
  function update(p,dt,walkable,call){
    const cars=POLICE_STATION.vehicles;
    if(!cars)return;
    const active=p.travel==='ground'&&!Capture.active()&&PursuitRules.unlocked(p,'police');
    const street=walkable&&!G.inBuilding&&!G.floor&&!rat.bayTunnel;
    const exposed=active&&street&&!G.inHole&&!(rat.hidden>0)&&!rat.jetLift&&rat.siteY==null;
    if(!active||report?.region!==p.region)report=null;
    if(active&&walkable&&G.inBuilding&&!G.inHole&&!(rat.hidden>0)&&
       (p.region.seen||call?.map===MAP[G.floor]&&call.until>G.t)){
      const door=G.inBuilding.building.entrance;
      if(door)report={x:door.x,z:door.y,region:p.region};
    }
    if(exposed){
      if(cars.some(o=>o.unit?.responding&&!o.unit.crashed&&seen(o.unit)))PursuitRegions.spot(p);
      const target=p.region.seen?rat:call?.map===MAP[0]&&call.until>G.t?call:null;
      if(target)report={x:target.x/TILE,z:target.y/TILE,region:p.region};
    }
    const quota=report?(p.level>=3?2:1):0;
    let count=0;
    for(const {unit:c} of cars){
      if(!c||c.crashed)continue;
      c.playerHere=street;
      if(c.responding&&count>=quota)recall(c);
      if(c.responding){
        count++;
        if(exposed&&c.phase==='search'&&G.t>=(c.signalAt||0)&&distance(c.goal,report)<8&&
           Math.hypot(c.x-rat.x,c.y-rat.y)<21*TILE&&p.units.length<PATROL3.capacity(p)){
          PATROL3.investigate(p,{x:c.goal.x*TILE,y:c.goal.z*TILE},c);
          c.signalAt=G.t+2;
        }
      }
    }
    if(count<quota&&G.t>=nextCall&&!CITYBREACH.ruined(PolicePlan.id)){
      nextCall=G.t+1;
      for(const o of cars){
        const q=o.vehiclePose;
        if(o.unit||o._hidden||o.broken||o._sabotageCount||o._fuelPunctured)continue;
        if((street||G.inBuilding?.id===PolicePlan.id&&!G.inBuilding.level)&&
          Math.abs(rat.x/TILE-q.x)<1.15&&Math.abs(rat.y/TILE-q.z)<2.5)continue;
        if(!depart(o,report,count>0))continue;
        o.unit.playerHere=street;
        nextCall=G.t+2.65;
        break;
      }
    }
    if(cars.some(o=>o.unit))WorldManager.onStreet(step,dt);
  }
  function step(dt){
    for(const o of POLICE_STATION.vehicles)drive(o,dt);
  }
  return {update,reset};
})();
