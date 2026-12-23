// T1 passenger journeys. Boarding credentials live on individual travelers.
// The mouse has none of these fields and never opens a passenger gate.
const TIDE_PASSENGERS=(()=>{
  'use strict';
  const t=TIDE_SITE.terminal;
  function populate(p,person,random){
    for(const o of p.objs)if(o.service==='seat')o.occupied=false;
    for(const [i,g] of TIDE_T1.gates.entries()){
      if(!TIDE_STRUCTURE.available(g.id))continue;
      const desk=p.objs.find(o=>o.terminal==='checkin'&&o.service==='checkin'&&o.x-p.x0===(i?40:5));
      const reader=p.objs.find(o=>o.gate===g.id&&o.terminal==='reader');
      if(!desk||!reader)continue;
      const x=i?42.53:7.48,lane=TIDE_T1.screening[i?3:0];
      let previous=null;
      for(let j=0;j<3;j++){
        const z=9.05+j*1.29;
        const n=person(j===1?'tourist':'commuter',{x:p.x0+Math.floor(x),y:p.y0+Math.floor(z)},random);
        n.x=(p.x0+x)*TILE;n.y=(p.y0+z)*TILE;n.ang=-Math.PI/2;n.carries=false;
        n.kindName='值机旅客';n.dailyRole='passenger';
        n.floorRole=[n.kind,n.kindName,'我坐 '+g.flight+' 去'+g.to+'。','我在等前面的人办好值机。'];
        n.post={type:'queue',x:n.x,y:n.y,ang:n.ang,clock:0,duration:5};
        Object.assign(n.look,{bag:true,prop:'bag',apron:false,hasUmb:false,phone:false,hand:'right'});
        n.look.sig=npcLookKey(n.look);
        const row=18-j*2,seat=p.objs.find(o=>o.gate===g.id&&o.service==='seat'&&o.row===row&&o.side===(j===1?1:-1));
        // The line turns into the check-in cross aisle, then walks one
        // assigned lane and follows the L-shaped bridge all the way inside.
        const path=[[x,8.84,'desk',2.64],[x,9.19],[lane,9.19],[lane,18.32],
          [lane,21.51,'screen',2.23],[lane,24.62],[lane,26.64],[g.x,26.64],
          [g.x,37.98],[g.x-.985,39.54,'reader',2.09],[g.x,40.16],[g.x,43.58],
          [g.x,TIDE_T1.landing],[g.axis,TIDE_T1.landing,'cabin'],[g.axis,62.54+row,'sit']];
        n.tripT1={gate:g.id,lane,previous,desk,reader,seat,path,index:0,wait:0,stuck:0,
          ticket:'',screened:false,verified:false,boarded:false,events:[],speed:1.47-.042*j};
        previous=n;
      }
    }
  }
  function request(gate,lane,z){
    if(!TIDE_FRAME.inside()||G.inBuilding.level!==1)return false;
    return G.npcs.some(n=>{
      const q=n.tripT1;
      if(!q||n.dead||n.state!=='walk'||!q.ticket)return false;
      if(gate?!(q.verified&&q.gate===gate&&q.ticket===gate):!(q.screened&&q.lane===lane))return false;
      const v=n.y/TILE-t.y0-z;
      return v>=-1.8&&v<=.88&&Math.abs(n.x/TILE-t.x0-lane)<1.42;
    });
  }
  function change(n,event,role,line){
    const q=n.tripT1;q.events.push(event);
    n.kindName=role;n.floorRole=[n.kind,role,line];
    if(event!=='sit')n.bubble={txt:line,life:1.7,max:1.7};
  }
  function process(n,q,stage){
    if(stage==='desk'){
      if(q.desk.broken||q.desk._hidden)return false;
      q.ticket=q.gate;
      change(n,'ticket','值机旅客',q.ticket+' 号口，拿到登机牌了。');
    }else if(stage==='screen'){
      if(!q.ticket)return false;
      q.screened=true;change(n,'screen','安检旅客','安检通过了。');
    }else if(stage==='reader'){
      if(!q.screened||q.ticket!==q.gate||q.reader.broken||q.reader._hidden||!TIDE_STRUCTURE.available(q.gate))return false;
      q.verified=true;change(n,'verified','登机旅客','验票好了，走吧。');
    }else if(stage==='cabin'){
      if(!q.verified||!TIDE_STRUCTURE.available(q.gate))return false;
      q.boarded=true;change(n,'cabin','客舱旅客','我的座位在后面。');
    }else if(stage==='sit'){
      if(!q.boarded||!q.seat)return false;
      const free=o=>o&&!o.broken&&!o._hidden&&!o.occupied&&TIDE_AIRPORT.state().seated?.self!==o;
      if(!free(q.seat)){
        const other=CITYGAME.current().plan.objs.find(o=>o.gate===q.gate&&o.service==='seat'&&o.row===q.seat.row&&free(o));
        if(!other)return false;
        q.seat=other;
      }
      const o=q.seat;
      n.post={type:'sit',x:n.x,y:n.y,ang:-Math.PI/2,seat:o};o.occupied=true;
      change(n,'sit','客舱旅客','我坐 '+o.plate+'。');
    }
    return true;
  }
  function move(n,dt,background){
    if(background||!TIDE_FRAME.inside()||G.inBuilding.level!==1)return false;
    if(dt<=0)return true;
    const q=n.tripT1,prior=q.previous;
    const inspecting=q.path[q.index]?.[2];
    const showing=q.wait>0&&(inspecting==='screen'||inspecting==='reader');
    q.present=clamp((q.present||0)+(showing?dt:-dt)*3.26,0,1);
    const wait=()=>{
      n.walkSpeed=n.vx=n.vy=0;humanStride(n,0,dt);npcSlipCheck(n,dt);return true;
    };
    // 航站楼内遇到明火或屎时，排队/候机/客舱旅客立刻起身退避，不再呆站或坐着不动。
    const nearFire=npcAvoidFire(n,dt);
    const nearPoop=!nearFire && typeof npcAvoidPoop==='function' && npcAvoidPoop(n,dt);
    if(nearFire || nearPoop){
      // 坐姿旅客被火或屎吓离座位后，释放座位占用避免随后穿椅排强拉回去抖动。
      if(q.index===q.path.length && q.seat){
        q.seat.occupied=false;
        q.seat=null;
        n.post=null;
        n.tripT1=null;
        n.seatMix=0;
        return false;
      }
      const px0=n.x,py0=n.y;
      if(n.seatMix>0)n.seatMix=Math.max(0,n.seatMix-6.5*dt);
      if(n.seatMix<=.38)CONTACT3.move(n,n.vx*dt,n.vy*dt,11);
      const walked=Math.hypot(n.x-px0,n.y-py0);
      n.walkSpeed=walked/Math.max(.001,dt);
      if(walked>.002)n.ang=Math.atan2(n.y-py0,n.x-px0);
      humanStride(n,walked/TILE,dt);npcSlipCheck(n,dt);
      return true;
    }
    if(q.index===q.path.length){
      const o=q.seat;
      if(!o||o.broken||o._hidden){
        if(o)o.occupied=false;
        n.tripT1=null;n.post=null;n.seatMix=0;return false;
      }
      const sx=TILE*(o.x+.5-o.side*.128), sy=TILE*(o.y+.499);
      if(Math.hypot(sx-n.x,sy-n.y)>1.4*TILE){
        // 被外力推离太远时走碰撞寻路回来，不再穿椅排磁吸瞬移
        o.occupied=false;n.tripT1=null;n.post=null;n.seatMix=0;return false;
      }
      const f=Math.min(1,(n.seatMix||0)+dt*1.61);
      n.seatMix=f;n.ang=-Math.PI/2;
      const cycle=(G.t+q.seat.row*2.72)%17;
      n.activity=cycle<5.4?'phoneCheck':cycle>11?'doze':null;
      n.activityPhase=cycle<5.4?cycle/5.4:(cycle-11)/6;
      n.x+=(sx-n.x)*Math.min(1,dt*7);
      n.y+=(sy-n.y)*Math.min(1,dt*7);
      return wait();
    }
    const [u,v,stage,seconds=0]=q.path[q.index];
    if(!NpcSafety.canApproach(n,(u+t.x0)*TILE,(v+t.y0)*TILE))return wait();
    const dx=u+t.x0-n.x/TILE,dz=v+t.y0-n.y/TILE,d=Math.hypot(dx,dz);
    if(d<.16){
      if(stage)n.ang=stage==='desk'?-Math.PI/2:stage==='reader'?Math.PI:Math.PI/2;
      q.wait+=dt;
      if(q.wait>=seconds&&process(n,q,stage)){q.index++;q.wait=0;q.stuck=0;n.path=[];n.pathT=0;}
      else if(q.wait>=seconds && stage && (q.frownCd||0)<G.t){
        q.frownCd=G.t+6.5;
        const txt=stage==='desk'?'值机柜台怎么坏了？':stage==='reader'?'登机口出故障了？我的航班！':'廊桥封了，还能登机吗？';
        n.bubble={txt,life:2.2,max:2.2};
      }
      return wait();
    }
    if(prior?.tripT1&&!prior.dead&&prior.tripT1.index>=q.index&&Math.hypot(n.x-prior.x,n.y-prior.y)<1.105*TILE && (prior.tripT1.wait||0)<8)return wait();
    if(q.index>8&&!TIDE_STRUCTURE.available(q.gate)){
      if((q.frownCd||0)<G.t){
        q.frownCd=G.t+7;
        n.bubble={txt:'航班怎么取消了？！',life:2.2,max:2.2};
      }
      return wait();
    }
    const px=n.x,py=n.y,dist=Math.min(d,q.speed*dt)*TILE;
    if(q.stuck>.62){
      if(!n.path?.length||n.pathT<=0){
        n.path=findPath(px,py,(u+t.x0)*TILE,(v+t.y0)*TILE,0,false)||[];n.pathT=.61;
      }
      n.pathT-=dt;
      if(n.path.length)npcFollowPath(n,dt,q.speed*TILE);
      else{
        if(q.stuck>3.5){n.tripT1=null;n.post=null;return false;}
        return wait();
      }
    }else{
      n.vx=dx*dist/(d*dt);n.vy=dz*dist/(d*dt);
    }
    CONTACT3.move(n,n.vx*dt,n.vy*dt,11);
    const walked=Math.hypot(n.x-px,n.y-py);
    q.stuck=walked<dist*.16?q.stuck+dt:0;
    n.walkSpeed=walked/Math.max(.001,dt);
    if(walked>.002)n.ang=Math.atan2(n.y-py,n.x-px);
    humanStride(n,walked/TILE,dt);npcSlipCheck(n,dt);
    return true;
  }
  function scanning(lane){
    if(!TIDE_FRAME.inside()||G.inBuilding.level!==1)return false;
    return G.npcs.some(n=>n.tripT1?.lane===lane&&n.tripT1.ticket&&!n.dead&&n.state==='walk'&&
      n.tripT1.path[n.tripT1.index]?.[2]==='screen'&&n.tripT1.wait>0);
  }
  return {populate,request,move,scanning};
})();
