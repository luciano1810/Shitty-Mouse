/* 每个旅客同时只属于一条步行路线或一节车厢。列车进出视野、玩家换层
   都不改变这个归属。步行路线从下车的门延伸到下次候车的位置。 */
function railPassengers(queries){
  'use strict';
  const {world}=RailTrain;
  const {entry,held,routine,say,canTransfer}=queries;
  const {carFloor}=RailSection.carriage;
  const {islandSpan}=RailSection.station;
  const pi=Math.PI;
  const {clamp01:clamp,smooth01:smooth,lerp3:mix}=CityMath;
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
  const angle=(a,b,f)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f;

  // 先离座走进过道，才沿车厢纵向挪动。返程倒着走这段曲线，
  // 提前让下一站下车的人回到正常候车路径，避免为了躲污物错过车门。
  function avoidSpill(car,p,k,x,z,dt,free){
    const spot=car.spill;
    let u=p.retreatMix||0;
    if(!spot&&!u)return null;
    const wants=free&&spot&&!spot.p.expired&&G.t<spot.until&&G.t>=spot.at+.06+k*.38;
    if(!u&&wants)p.away=spot.side;
    else if(u&&wants&&p.away!==spot.side&&spot.retarget)p.away=spot.side;
    const away=wants&&p.away===spot.side;
    const down=p.actor.state==='slip'||p.actor.state==='downed';
    if(!down||!free)u=clamp(u+(away?dt/1.15:-dt/1.45));
    p.retreatMix=u;
    if(!u)return null;
    if(wants){
      p.actor.stinkUntil=Math.max(p.actor.stinkUntil||0,G.t+.55);
      if(p.visible&&(!p.grossAt||G.t-p.grossAt>7)){
        p.grossAt=G.t;
        say(p.actor,'gross',true);
      }
    }
    const stand=smooth(u/.23),walk=smooth((u-.23)/.77);
    // 按原座位顺序站定，三个终点彼此错开，给端部的连接门留出净空。
    const order=k===2?0:(k?1:-1),goal=p.away*2.21+order*.62;
    return {x:x+(goal-x)*walk,z:z+(order*.14-z)*stand,stand};
  }
  function brake(c,emergency,dt){
    if(emergency&&!c.braking)c.jolt=0;
    c.braking=emergency;
    if(c.jolt==null||c.jolt>=1)return 0;
    const t=c.jolt=Math.min(1,c.jolt+dt);
    return t<.55?Math.sin(t*Math.PI/.55):-.32*Math.sin((t-.55)*Math.PI/.45);
  }

  // 拐角切小圆弧，按实际路程采样。上下楼梯时仍然贴合站台的纵坡。
  function walkway(points){
    const path=[];
    function add(p){
      const last=path.at(-1);
      if(last && gap(last,p)<.0001)return;
      path.push({...p,d:last?last.d+gap(last,p):0,bearing:last?Math.atan2(p.x-last.x,p.z-last.z):0});
    }
    add(points[0]);
    for(let i=1;i<points.length-1;i++){
      const a=points[i-1],b=points[i],c=points[i+1];
      const cut=Math.min(.46,gap(a,b)*.42,gap(b,c)*.42);
      if(!cut)continue;
      const l=mix(b,a,cut/gap(a,b)),r=mix(b,c,cut/gap(b,c));
      for(let j=0;j<=4;j++){
        const t=j/4;
        add(mix(mix(l,b,t),mix(b,r,t),t));
      }
    }
    add(points.at(-1));
    return path;
  }

  function create(env){
    const {city,stops,trains,service,sideOf,pos,stairPoint,spacing,platformY,stairV,start,end,dwell,headway}=env;
    const poops=env.poops||[];
    const people=[],flows=[],waiting=new Map(),cars=[],visits=[],concourse=new Map();
    let initial=true;
    function lineHalted(st,side){
      if(!st)return false;
      if(st._ruined)return true;
      const leg=service(st,side);
      return !leg || (held(leg.line));
    }
    function stationHalted(st){
      if(!st)return false;
      if(st._ruined)return true;
      const legs=[service(st,1),service(st,-1)].filter(Boolean);
      return !legs.length || legs.every(l=>held(l.line));
    }
    function syncCarSpill(car){
      if(!poops.length)return;
      let bestSide=null,first=null;
      const piles=[];
      for(const q of poops){
        if(!q.expired && !q.debris && q.railCar===car)piles.push(q);
      }
      if(!piles.length)return;
      first=piles[0];
      // 选择离车厢内所有污物最近距离更大的一端，避免乘客躲去另一坨屎上。
      let minL=Infinity,minR=Infinity;
      for(const q of piles){
        const lx=q.localX||0;
        minL=Math.min(minL,Math.abs(-2.21-lx));
        minR=Math.min(minR,Math.abs(2.21-lx));
      }
      bestSide=minL>=minR?-1:1;
      if(!car.spill || car.spill.p.expired){
        car.spill={p:first,side:bestSide,at:G.t,until:G.t+16,retarget:true};
      }else{
        car.spill.p=first;
        car.spill.side=bestSide;
        car.spill.until=Math.max(car.spill.until,G.t+8);
        car.spill.retarget=true;
      }
    }
    function carHasPoop(car,st,f){
      if(car.spill && !car.spill.p.expired)return true;
      if(!poops.length)return false;
      const waitPt=f?.path?.at(-1);
      for(const q of poops){
        if(q.expired || q.debris)continue;
        if(q.railCar===car)return true;
        if(st && waitPt && !q.railCar && q.railStation===st){
          if(Math.hypot(q.x/40-waitPt.x,q.y/40-waitPt.z)<2.3)return true;
        }
      }
      return false;
    }
    function platformPoopNear(st,x,y,z){
      if(!st || !poops.length)return null;
      let best=null,bd=2.4;
      for(const q of poops){
        if(q.expired || q.debris || q.railCar || q.railStation!==st)continue;
        const qx=q.x/40,qz=q.y/40,qy=q.deckY??y;
        if(Math.abs(qy-y)>1.2)continue;
        const d=Math.hypot(qx-x,qz-z);
        if(d<bd){bd=d;best=q;}
      }
      return best;
    }
    const carProperty={enumerable:true,configurable:true,get(){return Passengers.riding(this.actor);}};
    function person(bag){
      const id=people.length;
      // 乘车、候车和换乘时写入的属性顺序不同。先给所有旅客分配同一布局，
      // 让每帧的遍历共用一套属性访问。初次就位前仍保留原有的 undefined。
      const p={id,bag:bag || (id%4===2?'rail:'+id:null),phase:id*2.399,swing:0,walk:0,sit:0,
        stage:'waiting',yaw:0,actor:undefined,speed:undefined,placed:undefined,pace:undefined,
        x:undefined,y:undefined,z:undefined,localX:undefined,localZ:undefined,
        boardAt:undefined,from:undefined,departing:undefined,st:undefined,flow:undefined,
        d:undefined,seg:undefined,detail:undefined,visible:undefined,atMachine:undefined,
        sidestep:undefined,latAvoid:undefined,retreat:undefined,threshold:undefined,retreatMix:undefined,
        switchFrom:undefined,switchMix:undefined,bailout:undefined,bailoutWait:undefined,
        grade:undefined,surge:undefined,idleTime:undefined,brace:undefined,
        gone:undefined,leaving:undefined,refused:undefined,refuseKey:undefined,switchedKey:undefined,
        refuseBack:undefined,grossAt:undefined,alightGrossAt:undefined,outward:undefined,
        wait:undefined,away:undefined,gridFrame:undefined,grid:undefined,bucket:undefined,bucketKey:undefined};
      Object.defineProperty(p,'car',carProperty);
      people.push(p);
      return p;
    }
    function identity(p){
      const kinds=['commuter','walker','shopper','elder','tourist','commuter','courier','walker','kid','commuter'];
      const n=spawnNPC(kinds[p.id%kinds.length],0,0,{seed:npcHash32('metro/'+p.id)});
      n.rail=true;routine(n);
      n.look.scale=Math.min(1.11,n.look.scale);
      n.railId=p.id;
      const stride=n.kind==='elder'?.86:n.kind==='courier'?1.13:n.kind==='commuter'?1.06:1;
      p.speed=(1.27+(p.id*31%19)*.018)*stride;
      n.carries=!!p.bag;
      n.carry=['cheese','milk','chili','glow'][Math.floor(p.id/3)%4];
      // 纸袋与手中实物绑定。被抢走或摔落后，不会在切换模型时再长出来。
      if(p.bag){
        n.look.prop='shopping';n.look.bag=false;n.look.bagColor='#e7b569';
      }else if(n.look.prop==='shopping')n.look.prop='none';
      n.look.hand='left'; // 右手留给车内扶杆和闸机
      n.look.sig=npcLookKey(n.look);
      return n;
    }
    function visit(st,points,homeYaw,awayYaw,bag,bench=false){
      const p=person(bag);
      p.st=st;
      visits.push({p,st,path:walkway(points),homeYaw,awayYaw,bench});
    }
    const conc=(s,u,v)=>({...pos(s,u,v,0),y:s.hallHeight});
    // 旅客穿过整段机身以后再转向。岛式站梯中央进站，两边按来车方向出站。
    function throughGate(s,side,inbound){
      const g=(s.gates??RailSection.fareGates(s)).find(g=>!g.side||g.side===side);
      const v=inbound?g.entry:s.island?side*g.exit:g.exit;
      const du=(inbound?1:-1)*(s.island?-1:1)*1.03;
      return [conc(s,g.u-du,v),conc(s,g.u+du,v)];
    }
    // 跨层客流经过共用梯厅和双跑楼梯，过转角平台后才切换所属车站。
    function interchange(pts,st,dest,up,down){
      const hub=city.stationIndex.hubOf(st);
      const floor=s=>hub.accessLevels.findIndex(l=>l.id===s.id);
      const land=(a,b,y)=>({...city.entryPoint(hub,a,b),y});
      // 每跑宽 1.5 米。两股客流分靠内外侧，平层与半层的转弯也分开。
      const lane=.28,corner=entry.passage.center;
      const landing=(s,k)=>2.24+entry.layout(city,s).face*k;
      const lobby=(s,v,k)=>{
        const {face,axial}=entry.layout(city,s),y=s.hallHeight;
        const a=face*corner+k;
        const bend=axial?[land(a,face*k,y)]:[land(k,-corner+k,y),land(a,-corner+k,y)];
        const bypass=RailSection.gateBypass(s);
        const aisle=bypass?.v??s.side*6.03;
        if(!bypass)bend.unshift(conc(s,s.exitOffset,s.side*6.74));
        return [conc(s,0,v),conc(s,0,aisle),conc(s,s.exitOffset,aisle),
          ...bend,land(a,landing(s,k),y)];
      };
      pts.push(...lobby(st,up,lane));
      const mid=flights(pts,hub,floor(st),floor(dest),landing(st,lane),landing(dest,-lane));
      pts.push(...lobby(dest,down,-lane).reverse());
      return mid;
    }
    // 换乘、进场和返站走同一座双跑梯，始终留出相向行人的半幅梯段。
    function flights(pts,hub,first,last,firstB,lastB){
      const land=(a,b,y)=>({...city.entryPoint(hub,a,b),y});
      const dir=Math.sign(last-first),lane=.28;
      const centre=(hub.accessLevels[first].y+hub.accessLevels[last].y)*.5;
      const {bottom,turn}=entry;
      let mid;
      for(let i=first;i!==last;i+=dir){
        const y=hub.accessLevels[i].y,Y=hub.accessLevels[i+dir].y,half=(y+Y)*.5;
        const a=dir*.77+lane,b=7.29+dir*lane;
        const start=i===first?firstB:2.24-dir*lane;
        const end=i+dir===last?lastB:2.24-dir*lane;
        pts.push(land(a,start,y),land(a,bottom,y),land(a,turn,half),land(a,b,half));
        if(!mid || Math.abs(half-centre)<Math.abs(mid.y-centre))mid=land(0,b,half);
        pts.push(land(-a,b,half),land(-a,turn,half),land(-a,bottom,Y),land(-a,end,Y));
      }
      return mid;
    }
    // 首尾车门的客流分别经过两条支线，中央车门继续走站内换向路径。
    // 利用折角断面的真实法线错开往返行人。出站后经过门厅再从另一侧返程。
    function branchTrip(pts,st,exit,from,to){
      const {face,accessLevels:levels}=exit,stadium=exit===st.branches.stadium;
      const top=levels.findIndex(l=>stadium&&from>0?l.venue:l.id==='street');
      const rows=entry.branchRows(exit),lane=.47,up=1.96,down=2.52;
      const land=(a,b,y)=>({...city.entryPoint(exit,a,b),y});
      const hall=(u,v)=>conc(st,u,v);
      const way=(row,k)=>({...row.at(k),y:st.hallHeight});
      const gate=entry.jinghu[exit.branch],axis=(gate.lo+gate.hi)*.5;
      pts.push(hall(1.54,from*4.86));
      if(stadium)pts.push(hall(1.54,axis-lane));
      else pts.push(hall(axis+lane,from*4.86));
      for(const row of rows)pts.push(way(row,lane));
      pts.push(land(face*(2.8-lane),up,st.hallHeight));
      flights(pts,exit,0,top,up,up);

      const y=levels[top].y;
      pts.push(land(2.18,up,y));
      if(stadium&&!levels[top].venue){
        // 首层东厅西门在梯井西北，走到门外步道再回身，不横穿车道。
        pts.push(land(3.47,up,y),land(3.47,6.62,y),land(5.64,6.62,.06),
          land(5.64,7.45,.06),land(4.27,7.45,y),land(4.27,down,y));
      }else{
        // 东厅楼上与站口同高。音乐厅首层从西门两侧穿过票厅通道。
        const dest=stadium?y:.016;
        pts.push(land(3.16,up,y),land(3.65,up,dest),land(6.36,up,dest),
          land(6.36,down,dest),land(3.65,down,dest),land(3.16,down,y));
      }
      pts.push(land(2.18,down,y));
      flights(pts,exit,top,0,down,down);
      pts.push(land(face*(2.8+lane),down,st.hallHeight));
      for(let i=rows.length-1;i>=0;i--)pts.push(way(rows[i],-lane));
      if(stadium)pts.push(hall(.41,axis+lane),hall(.41,to*6.04));
      else pts.push(hall(axis-lane,to*6.04));
      // 开局时两列队伍错开经过入口，避开站牌和玩家出生点。
      if(stadium&&!levels[top].venue)return land(4.27,5.47,y);
      return from>0?land(5.28,up,y):land(3.96,down,y);
    }
    function route(st,from,to,gate,dest=st){
      const platform=(u,v)=>pos(st,u,st.island?Math.sign(v)*(islandSpan-Math.abs(v)):v,platformY);
      const hall=(u,v)=>({...pos(st,u,v,0),y:st.hallHeight});
      const up=from*(st.island?.62:stairV-.56),down=to*(dest.island?0:stairV+.15);
      const pts=[platform(gate,from*1.36),platform(gate,from*4.37)];
      // 进出站两股人流分侧走。回程从扶手外端绕回，避开 17 米处的检修梯。
      if(st.island){
        pts.push(platform(-16.86,from*4.37),pos(st,-16.86,up,platformY),
          stairPoint(st,-end,up),stairPoint(st,st.hallLeft,up));
      }else{
      for(let u=gate+3;u<16;u+=3)pts.push(platform(u,from*4.37));
      pts.push(platform(16.86,from*4.37),pos(st,16.86,up,platformY),
        stairPoint(st,end,up),stairPoint(st,start,up));
      }
      pts.push(...throughGate(st,from,false));
      let mid=null,exit=null,door=null;
      if(st!==dest){
        mid=interchange(pts,st,dest,up,down);
        st=dest;
      }else if(st.branches&&gate){
        exit=gate>0?st.branches.stadium:st.branches.music;
        door=branchTrip(pts,st,exit,from,to);
      }else if(from!==to){
        // 两股对向换乘客流在公共区错开。
        const lane=from>0?2.15:0;
        pts.push(hall(lane,up),hall(lane,down));
      }else{
        // 单侧始发站绕到信息屏前再回站台。
        pts.push(hall(-2.4,up),hall(-2.4,from*4.85),hall(1.3,from*4.85),hall(2.6,down));
      }
      pts.push(...throughGate(st,to,true));
      if(st.island){
        pts.push(stairPoint(st,st.hallLeft,down),stairPoint(st,-end,down),
          pos(st,-16.7,down,platformY),platform(-16.7,to*3.76),
          platform(gate-1.14,to*3.76),platform(gate-1.14,to*3.19));
      }else{
      pts.push(stairPoint(st,start,down),stairPoint(st,end,down),
        pos(st,16.12,down,platformY),platform(16.12,to*3.76),platform(15.40,to*3.64));
      for(let u=13;u>gate+4;u-=3)pts.push(platform(u,to*3.64));
      pts.push(platform(gate+3.82,to*3.64),platform(gate+3.08,to*3.19),platform(gate+1.14,to*3.19));
      }
      const path=walkway(pts);
      if(exit){
        path.branch=exit;
        path.doorAt=path.reduce((a,b)=>gap(a,door)<gap(b,door)?a:b).d;
      }
      if(mid)path.changeAt=path.reduce((a,b)=>gap(a,mid)<gap(b,mid)?a:b).d;
      return path;
    }
    for(const st of stops){
      concourse.set(st,[]);
      const q=pos(st,0,0,0),yaw=Math.atan2(q.dx,q.dz);
      const hall=(u,v)=>({...pos(st,u,v,0),y:st.hallHeight});
      // 售货机和信息屏都在公共区，候客不横穿闸机。
      const vendFront=(st.vendU??st.hallLeft+.48)+1.32;
      visit(st,[hall(-2.06,-1.27),hall(st.island?-2.06:-3.28,2.36),hall(vendFront,2.36),
        hall(vendFront,3.74)],yaw+.68,yaw+pi,st.id+':hall');
      visit(st,[hall(2.49,2.91),hall(2.49,-1.47),hall(2.37,-4.46)],yaw+2.8,yaw);
      for(const side of [-1,1]){
        const leg=service(st,side);
        if(!leg)continue;
        const platform=(u,v)=>pos(st,u,side*(st.island?islandSpan-v:v),platformY);
        visit(st,st.island?[platform(-3.7,5.41),platform(-3.7,5.15),platform(-5.7,5.15)]:[platform(-9,5.94),platform(-9,5.15),platform(-6.13,5.15)],
          yaw+side*pi/2,yaw,st.id+':'+side,st.seats.get(-9*side));
        const other=service(st,-side)||leg;
        const queues=[];
        waiting.set(leg,queues);
        for(let i=0;i<3;i++){
          const gate=(1-i)*spacing*leg.st.orient;
          const path=route(st,other.side,side,gate);
          const hallD=path.changeAt ?? path.reduce((a,b)=>Math.abs(a.y-st.hallHeight)<Math.abs(b.y-st.hallHeight)?a:b).d;
          const flow={st,gate,side,path,length:path.at(-1).d,hallD,list:[],face:yaw+side*pi/2};
          queues.push(flow);
          flows.push(flow);
        }
      }
    }
    for(const f of flows){
      const opposite=service(f.st,-f.side);
      // 望潮街两条线路的里程方向相反。按实体车门配对，而非车厢序号。
      f.exit=opposite?waiting.get(opposite).find(q=>q.gate===f.gate):f;
    }
    // 只互换成对的出站队列，保留中间车厢的本线客流。两条线同一
    // 发车间隔，换乘不会重复生成旅客，也不会耗尽另一条线的候车队伍。
    function connect(origin,target){
      origin.exit=target;
      target.source=origin.st;
      target.path=route(origin.st,origin.side,target.side,origin.gate,target.st);
      target.length=target.path.at(-1).d;
      target.hallD=target.path.changeAt ?? target.length*.5;
    }
    for(const [base,branch] of [['marina','marina-a'],['tide','tide-b'],['west','west-g']]){
      const dock=stops.find(s=>s.id===base),other=stops.find(s=>s.id===branch);
      if(!dock || !other || dock.hubId!==other.hubId)continue;
      for(const a of flows){
        if(a.st!==other || !a.gate)continue;
        // 蓝线双向通过望潮街。每个方向各分一列队伍给高架站，
        // 其余走本线或在红绿两侧之间直接穿过站厅。
        if(service(other,-a.side) && a.side===Math.sign(a.gate))continue;
        const r=flows.find(f=>f.st===dock && f.gate===a.gate && f.side===Math.sign(a.gate));
        if(!r)continue;
        const back=r.exit;
        connect(r,a.exit);connect(a,back);
      }
    }
    for(const t of trains){
      t.legs.forEach((leg,i)=>{leg.index=i;});
      for(const [i,car] of t.cars.entries()){
        cars.push({t,car,i,slots:[person(),person(),person(car.name)],served:null});
      }
    }
    const stationAt=(f,d)=>f.source && d<f.path.changeAt?f.source:f.st;
    function join(f,p,d,leaving=false){
      p.departing=p.car;
      p.retreatMix=p.actor.brakeLean=p.actor.sideEye=0;
      Passengers.leave(p.actor);
      p.st=stationAt(f,d);p.flow=f;p.d=d;p.seg=1;p.sit=0;p.boardAt=null;
      p.from=p.placed?{x:p.x,y:p.y,z:p.z}:null;
      p.sidestep=0;p.latAvoid=0;p.switchFrom=null;p.switchMix=0;
      p.gone=false;p.leaving=leaving;p.bailout=false;p.bailoutWait=0;
      p.refused=false;p.refuseKey='';p.switchedKey='';p.refuseBack=0;
      f.list.push(p);
    }
    function reset(){
      people.forEach(p=>{
        p.placed=false;p.phase=p.id*2.399;p.walk=p.swing=p.pace=0;
        p.boardAt=p.from=p.departing=null;p.localX=p.localZ=0;
        p.actor=identity(p);p.detail=p.visible=p.atMachine=false;p.stage='waiting';p.sit=0;
        p.flow=null;p.sidestep=p.latAvoid=p.retreat=p.threshold=p.retreatMix=0;
        p.switchFrom=null;p.switchMix=0;p.bailout=false;p.bailoutWait=0;
        p.grade=p.surge=p.idleTime=p.brace=0;
        p.gone=false;p.leaving=false;p.refused=false;p.refuseKey='';p.switchedKey='';p.refuseBack=0;
        p.grossAt=0;p.alightGrossAt=0;
      });
      for(const c of cars){
        c.car.spill=null;c.jolt=null;c.braking=false;
        c.served=null;c.slots=c.original.slice();c.speed=null;
        for(const p of c.slots)p.st=null;
      }
      for(const f of flows){
        f.list.length=0;f.hasRefusal=false;
        // 支线很长，按门口两侧的实际里程分配开局在途乘客。仍由同一批
        // 下车乘客循环补充，不在玩家接近站口时临时生成或重置。
        const n=f.start.length,door=f.path.doorAt,k=door&&Math.round(n*(1-door/f.length));
        f.start.forEach((p,i)=>{
          const d=!k?f.length*(1-i/n):i<=k?f.length-(f.length-door)*i/k:door*(n-i)/(n-k);
          join(f,p,d);
        });
      }
      for(const {p,bench} of visits){
        p.d=0;p.seg=1;p.sit=bench && !bench.broken?1:0;p.outward=true;p.wait=16+p.id*7%17;
      }
      initial=true;
    }
    for(const c of cars){
      c.original=c.slots.slice();
      for(const p of c.original)p.boardAt=null;
    }
    for(const f of flows){
      // 足够走完一次楼梯和站厅的客流储备，之后只由下车的人补队尾。
      const n=Math.ceil(f.length/(1.23*headway))+1;
      f.start=Array.from({length:n},()=>person());
    }
    reset();

    function locate(p,x,y,z,yaw,speed,dt,fast=false){
      const car=p.car;
      if(fast && p.placed){
        if(!car){p.surge=0;p.brace=0;}
        p.idleTime=speed<.12?p.idleTime+dt:0;
        p.yaw=yaw;p.x=x;p.y=y;p.z=z;p.pace=speed;
        p.walk=clamp(speed/1.26);
        return;
      }
      const k=p.placed?1-Math.exp(-dt*10):1;
      // 楼梯上按水平步幅和坡度抬脚，车速和轨道坡度不算乘客自己在爬坡。
      const distance=p.placed && !car?Math.hypot(x-p.x,z-p.z):speed*dt;
      const grade=p.placed && !car && distance>.002?(y-p.y)/distance:0;
      p.grade+=(Math.max(-.65,Math.min(.65,grade))-p.grade)*k;
      if(!car){p.surge*=1-k;p.brace=0;}
      p.idleTime=speed<.12?p.idleTime+dt:0;
      humanStride(p.actor,Math.min(distance,dt*3.8),dt,p.grade);
      p.yaw=p.placed?angle(p.yaw,yaw,k):yaw;
      p.x=x;p.y=y;p.z=z;p.placed=true;p.pace=speed;
      p.walk+=(clamp(speed/1.26)-p.walk)*k;
      p.phase=p.actor.stepPhase??p.phase;
      p.swing=Math.sin(p.phase)*p.walk*.46;
    }
    // 各车门的队列在楼梯口汇合。根据前面人实际占据的位置减速，
    // 横向相遇时按先后次序让行，不把等待者直接推到另一个点上。
    // 性能：每站按 1.5 米网格分桶（≥1.45 米的检测半径），只查相邻 3×3 格。
    // 结果是取最小值，与遍历顺序无关；每次 locate 后立即更新所在格，
    // 所以查询时看到的位置与逐个遍历整站名单完全一致。
    const CELL=1.5,grids=new Map();
    let gridOK=false,gridFrame=0;
    const cellKey=(x,z)=>Math.floor(x/CELL)*65536+Math.floor(z/CELL);
    function buildGrids(){
      gridFrame++;gridOK=true;
      for(const [st,crowd] of concourse){
        if(st._fast)continue;
        let g=grids.get(st);
        if(!g)grids.set(st,g=new Map());
        else for(const b of g.values())b.length=0;
        for(const p of crowd){
          if(p.gridFrame===gridFrame){gridOK=false;continue;}
          p.gridFrame=gridFrame;p.grid=g;p.bucket=null;
          if(p.placed)track(p);
        }
      }
    }
    function track(p){
      if(p.gridFrame!==gridFrame)return;
      const key=cellKey(p.x,p.z),old=p.bucket;
      if(old){
        if(p.bucketKey===key)return;
        const i=old.indexOf(p),last=old.pop();
        if(last!==p)old[i]=last;
      }
      let b=p.grid.get(key);
      if(!b)p.grid.set(key,b=[]);
      b.push(p);p.bucket=b;p.bucketKey=key;
    }
    function paceTest(p,o,f,dx,dz,desired){
      if(o===p || o.flow===f || !o.placed || Math.abs(p.y-o.y)>.65)return desired;
      const x=o.x-p.x,z=o.z-p.z;
      if(Math.abs(x)>1.45 || Math.abs(z)>1.45)return desired;
      const front=x*dx+z*dz,side=x*dz-z*dx;
      if(front<=.02 || front>1.4 || Math.abs(side)>.48)return desired;
      const same=Math.cos(p.yaw-o.yaw);
      if(same<-.4 || (same<.55 && o.id>p.id))return desired;
      const space=front+.45*Math.abs(side)-.65;
      return Math.min(desired,Math.max(0,space*2.9));
    }
    function paceLimit(p,f,desired){
      if(!p.placed || desired===0)return desired;
      const dx=Math.sin(p.yaw),dz=Math.cos(p.yaw);
      if(!gridOK){
        for(const o of concourse.get(p.st))desired=paceTest(p,o,f,dx,dz,desired);
        return desired;
      }
      const g=grids.get(p.st);
      if(!g)return desired;
      const cx=Math.floor(p.x/CELL),cz=Math.floor(p.z/CELL);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const b=g.get((cx+i)*65536+cz+j);
        if(!b)continue;
        for(let k=0;k<b.length;k++)desired=paceTest(p,b[k],f,dx,dz,desired);
      }
      return desired;
    }
    // 采样值在 locate 中立即按数值复制，所有旅客可复用同一个临时点。
    const samplePoint={x:0,y:0,z:0,yaw:0};
    function sample(p,path){
      while(p.seg<path.length-1 && path[p.seg].d<p.d)p.seg++;
      while(p.seg>1 && path[p.seg-1].d>p.d)p.seg--;
      const a=path[p.seg-1],b=path[p.seg];
      const f=clamp((p.d-a.d)/(b.d-a.d));
      samplePoint.x=a.x+(b.x-a.x)*f;
      samplePoint.y=a.y+(b.y-a.y)*f;
      samplePoint.z=a.z+(b.z-a.z)*f;
      samplePoint.yaw=b.bearing;
      return samplePoint;
    }
    // 车厢带动和受力滑倒有自己的局部坐标。自主步行只提交安全的落脚点和对应里程。
    let safePoint;
    function blocked(p,q,delta){
      if(!safePoint||!p.placed||safePoint(q.x*TILE,q.z*TILE,q.y,'metro'))return false;
      p.d-=delta;
      p.walk=p.pace=0;
      return true;
    }
    function leaveStation(p,exitD){
      p.d=exitD;p.gone=true;p.visible=false;p.pace=0;p.walk=0;
      if(p.bailout)p.bailoutWait=16;
    }
    function visitAmenity(v,dt,fast=false){
      const {p,path,bench,homeYaw,awayYaw}=v,n=p.actor;
      if(n.railFall)return;
      const halted=stationHalted(v.st);
      if(halted){
        if(p.gone)return;
        if(!p.leaving){p.leaving=true;p.wait=0;p.outward=true;}
      }else if(p.gone || p.leaving){
        p.gone=false;p.leaving=false;
      }
      const nearPoop=!fast && !p.leaving ? platformPoopNear(v.st,p.x,p.y,p.z) : null;
      if(nearPoop){
        n.stinkUntil=Math.max(n.stinkUntil||0,G.t+.65);
        n.stinkFrom={x:nearPoop.x,y:nearPoop.y};
        p.wait=0;
      }
      const stopped=!NpcRoster.mobile(n);
      const fleeing=n.state==='flee' || p.leaving || !!nearPoop;
      if(fleeing || (bench && bench.broken) || (!bench && p.bag && v.st.vending?.broken))p.wait=0;
      else if(n.state==='walk'){
        const t=routine(n);
        p.wait=Math.max(0,p.wait-dt*(t.id==='rush'?1.65:t.id==='late'?.7:1));
      }
      // 先站起来再迈步，回到长椅前先转身。受惊、摔倒、停运或附近有屎都会立刻中断等待。
      const sit=!p.leaving && !nearPoop && bench && !bench.broken && !p.d && p.wait>0 && !stopped && n.state!=='rage';
      p.sit=clamp(p.sit+(sit?1:-1)*dt*(nearPoop||p.leaving?5.5:1.8));
      const end=path.at(-1).d,left=p.outward?end-p.d:p.d;
      let pace=0;
      if(!stopped && !p.wait && !p.sit && n.state!=='notice'){
        const raw=Math.min(p.speed*(fleeing?1.32:.85),Math.sqrt(4.6*left));
        const goal=fast?raw:paceLimit(p,v,raw);
        pace=Math.min(p.pace+dt*3,Math.max(p.pace-dt*4.5,goal));
      }
      const step=Math.min(left,pace*dt);
      p.d+=p.outward?step:-step;
      const q=sample(p,path);
      if(blocked(p,q,p.outward?step:-step))return;
      let yaw=q.yaw+(p.outward?0:pi);
      if(p.wait || p.sit)yaw=p.outward?homeYaw:awayYaw;
      else if(!fast)yaw=angle(yaw,p.outward?awayYaw:homeYaw,smooth(1-(left-step)/.53));
      if(!stopped&&p.leaving&&(left<=.05||step>=left))return leaveStation(p,end);
      if(step && step>=left){
        p.d=p.outward?end:0;
        p.wait=p.outward?4+p.id%6:18+p.id%11;
        // 仅在前方确实无屎时才折返，防止在短路径上反复往屎堆来回折返
        if(!nearPoop)p.outward=!p.outward;
        else p.wait=2.5;
      }
      p.stage=p.sit?'bench':bench?'platform':'hall';
      p.atMachine=!p.outward && p.wait>0 && !bench && !!p.bag && !v.st.vending?.broken;
      locate(p,q.x,q.y,q.z,yaw,dt?step/dt:0,dt,fast);
      if(!fast)track(p);
    }
    function walkToHall(f,p,exitD,dt,fast){
      const stopped=!NpcRoster.mobile(p.actor);
      const diff=exitD-p.d,distLeft=Math.abs(diff),dir=Math.sign(diff)||1;
      const speed=stopped?0:Math.min(p.pace+dt*3.2,Math.max(p.pace-dt*4.5,Math.min(p.speed*1.2,Math.sqrt(5*distLeft))));
      const step=Math.min(distLeft,speed*dt);
      p.d+=dir*step;
      const q=sample(p,f.path);
      if(blocked(p,q,dir*step))return;
      p.st=stationAt(f,p.d);
      if(!stopped&&distLeft-step<.45)return leaveStation(p,exitD);
      p.stage='walking';p.threshold=0;
      if(p.d>1.08)p.departing=null;
      const yaw=dir>0?q.yaw:q.yaw+pi;
      locate(p,q.x,q.y,q.z,yaw,dt>0?step/dt:p.pace,dt,fast);
      if(!fast)track(p);
    }
    function walk(f,dt,fast=false){
      const path=f.path;
      const exitD=f.hallD ?? f.length*.5;
      if(lineHalted(f.st,f.side)){
        for(const p of f.list){
          if(p.gone || p.actor.railFall)continue;
          if(!p.leaving){
            p.leaving=true;p.refused=false;p.refuseBack=0;
            if(p.visible && !p.actor.bubble && (p.id%3===0)){
              p.actor.bubble={txt:'本线停运了，白等了……',life:2.6,max:2.6};
            }
          }
          walkToHall(f,p,exitD,dt,fast);
        }
        return;
      }
      // 保持队列严格按 p.d 降序，防止 bailout/恢复停运后队头乱序导致整列卡死或人穿人
      let needSort=false;
      for(let si=1;si<f.list.length;si++){if(f.list[si].d>f.list[si-1].d){needSort=true;break;}}
      if(needSort)f.list.sort((a,b)=>b.d-a.d);
      let ahead=f.length+.78;
      for(const p of f.list){
        if(p.actor.railFall){ahead=p.d;continue;}
        if(p.bailout){
          if(p.gone){
            p.bailoutWait=(p.bailoutWait||0)-dt;
            if(p.bailoutWait<=0){p.bailout=false;p.gone=false;p.d=exitD;p.refused=false;}
            continue;
          }
          walkToHall(f,p,exitD,dt,fast);
          continue;
        }
        if(p.gone || p.leaving){p.gone=false;p.leaving=false;}
        const left=Math.max(0,ahead-.78-p.d);
        if(fast && left<.001 && p.placed && p.stage==='waiting' && !p.refused && !(p.switchMix>0)){
          ahead=p.d;p.pace=0;p.walk=0;p.idleTime+=dt;
          continue;
        }
        const state=p.actor.state;
        const hurry=state==='flee'?1.42:state==='notice'?.24:state==='curious'?.62:routine(p.actor).speed;
        const stopped=!NpcRoster.mobile(p.actor);
        const climb=p.grade>0?1-.56*p.grade:1+.32*p.grade;
        const raw=Math.min(p.speed*hurry*climb,Math.sqrt(4.6*left));
        const target=fast?raw:paceLimit(p,f,raw);
        const speed=stopped?0:Math.min(p.pace+dt*2.8,Math.max(p.pace-dt*4.5,target));
        const step=Math.min(left,speed*dt);
        p.d+=step;
        const q=sample(p,path),st=stationAt(f,p.d);
        let face=left<.52?f.face:q.yaw,moveSpeed=dt>0?step/dt:p.pace;
        const lastMix=p.switchMix;
        if(!fast){
          face=angle(q.yaw,f.face,smooth(1-left/.52));
          const aheadPoint=path[Math.min(path.length-1,p.seg+1)];
          p.actor.turnAhead=-angle(0,aheadPoint.bearing-q.yaw,1)*smooth(1-(path[p.seg].d-p.d)/.74);
          if(p.from && p.d<.8){
            // 车厢在曲线上的弦线和站台弧线之间存在少许误差，出门时逐渐消除。
            const delta=1-smooth(p.d/.8);
            q.x+=(p.from.x-path[0].x)*delta;q.y+=(p.from.y-path[0].y)*delta;q.z+=(p.from.z-path[0].z)*delta;
          }
          // 换车厢候车时，按真实步行速度平滑走向邻近车门，避免 20m/s 瞬移穿柱。
          if(p.switchFrom && p.switchMix>0){
            const swDist=Math.max(1.2,Math.hypot(q.x-p.switchFrom.x,q.z-p.switchFrom.z));
            const swRate=stopped?0:Math.min(1.1,(p.speed*1.35)/swDist);
            p.switchMix=Math.max(0,p.switchMix-dt*swRate);
            const s=smooth(p.switchMix);
            const ox=q.x,oz=q.z;
            q.x+=(p.switchFrom.x-q.x)*s;
            q.y+=(p.switchFrom.y-q.y)*s;
            q.z+=(p.switchFrom.z-q.z)*s;
            if(Math.hypot(ox-p.switchFrom.x,oz-p.switchFrom.z)>.15){
              face=Math.atan2(ox-p.switchFrom.x,oz-p.switchFrom.z);
              moveSpeed=stopped?0:Math.max(moveSpeed,p.speed*1.1);
            }
          }
          // 在候车区被惊动、车内有屎拒乘、或刚下车门口附近有屎时，走出门框(>1.25m)后再小幅绕开，避免穿入门柱与轨道。
          const nearPoop=platformPoopNear(st,q.x,q.y,q.z);
          let latTarget=0;
          if(nearPoop){
            p.actor.stinkUntil=Math.max(p.actor.stinkUntil||0,G.t+.65);
            p.actor.stinkFrom={x:nearPoop.x,y:nearPoop.y};
            if(p.d<4 && p.d>=1.25){
              const px=nearPoop.x/40-q.x,pz=nearPoop.y/40-q.z;
              const sideDot=px*Math.cos(q.yaw)-pz*Math.sin(q.yaw);
              latTarget=(sideDot>=0?-1:1)*.42;
              if(p.visible && (!p.alightGrossAt || G.t-p.alightGrossAt>6)){
                p.alightGrossAt=G.t;
                const lines=['刚下车就差点踩到！','车门外怎么有这个！','呕，快绕开！'];
                p.actor.bubble={txt:lines[p.id%lines.length],life:2.2,max:2.2};
              }
            }
          }
          p.latAvoid=(p.latAvoid||0)+(latTarget-(p.latAvoid||0))*(1-Math.exp(-dt*(latTarget?14:6)));
          if(Math.abs(p.latAvoid)>.005){
            q.x+=Math.cos(q.yaw)*p.latAvoid;
            q.z-=Math.sin(q.yaw)*p.latAvoid;
          }
          const retreat=p.refused && f.length-p.d<2.4?.42:nearPoop && f.length-p.d<2.4?.42:state==='flee' && f.length-p.d<1.9?.32:0;
          p.sidestep+=(retreat-p.sidestep)*(1-Math.exp(-dt*(retreat?12:5)));
          q.x-=Math.sin(f.face)*p.sidestep;q.z-=Math.cos(f.face)*p.sidestep;
        }
        if(blocked(p,q,step)){
          p.switchMix=lastMix;
          ahead=p.d;
          continue;
        }
        ahead=p.d;p.st=st;
        p.stage=p.d<3.2?'alighting':left<.03?'waiting':'walking';
        p.threshold=p.stage==='alighting'?p.d:0;
        if(p.d>1.08)p.departing=null;
        if(fast)p.switchMix=0;
        if(p.switchMix<=0)p.switchFrom=null;
        locate(p,q.x,q.y,q.z,face,moveSpeed,dt,fast);
        if(!fast)track(p);
      }
    }
    // 从车门中心沿过道走到座位后转身坐下。下车前反向走同一段，先起身，
    // 再到门内等开门。相对车厢的位移决定步频，列车速度不参与计算。
    // 两站往返线每圈只有两次停靠，按累计站次轮换，避免第三名旅客永远不下车。
    const exchange=(t,i,ahead=0)=>(t.cycle*t.legs.length+t.leg.index+i+ahead)%3;
    function cabin(c,p,k,dt,fast=false){
      const {car,t}=c;
      const a=p.actor;
      const fall=a.railFall;
      if(p.car===car && (fall?fall.phase!=='return':!NpcRoster.mobile(a))){
        if(fall)CabinSlip.advance(p,dt);
        const local=world(car,p.localX,carFloor,p.localZ);
        locate(p,local.x,local.y,local.z,car.rotation.y+(fall?.yaw||0),0,dt,fast);
        if(fall)p.yaw=car.rotation.y+fall.yaw;
        return;
      }
      const next=t.legs[(t.leg.index+1)%t.legs.length];
      const outbound=!t.stop && exchange(t,c.i,1)===k;
      const age=dwell-t.left;
      const entering=t.stop && p.boardAt!=null;
      const since=entering?age-p.boardAt:10;
      const atDoor=t.stop && c.served!==t.leg && exchange(t,c.i)===k;
      const f=atDoor?0:outbound?clamp((t.eta-.18)/2.48):clamp((since-2.06)/2.43);
      const sign=k===1?1:-1,bench=k!==2;
      let x=bench?sign*1.86*smooth(f/.58):.65*smooth(f/.74);
      let z=bench?sign*.71*smooth((f-.49)/.32):-.56*smooth((f-.19)/.62);
      if(since<2.06){
        // 横向对准门口后才过门槛，绝不穿过车厢侧壁。
        x=1.14*t.leg.st.orient*(1-smooth(since/.96));
        z=sideOf(t)*1.83*(1-smooth((since-.42)/1.64));
      }
      if(!bench){
        const reaction=p.actor.state==='flee'?.18:p.actor.state==='rage'?-.16:0;
        p.retreat+=(reaction-p.retreat)*(1-Math.exp(-dt*4));
        // 站在扶杆旁的人受惊时往通道退，给起身时向后摆动的脚跟留出空间。
        x-=Math.max(0,p.retreat)*smooth(f);
        z+=Math.abs(p.retreat)*smooth(f);
      }
      const shift=avoidSpill(car,p,k,x,z,dt,f===1&&(!outbound||t.eta>6.35));
      if(shift){x=shift.x;z=shift.z;}
      if(fall)({x,z}=CabinSlip.rejoin(p,x,z,dt));
      p.actor.brakeLean=c.lean;
      const dx=x-p.localX,dz=z-p.localZ;
      const moving=p.car===car && dt>0 && Math.hypot(dx,dz)>.0001;
      const speed=moving?Math.hypot(dx,dz)/dt:0;
      const face=outbound?next.side*next.st.orient:sideOf(t);
      let bearing=f<.1?(face>0?0:pi):bench && sign>0?pi:0;
      if(fall&&Math.abs(dz)>Math.abs(dx))bearing=z>0?pi:0;
      else if(moving && speed>.18 && (!bench || f<.68 || shift))bearing=Math.atan2(dx,dz);
      else if(shift&&shift.stand>.9)bearing=-p.away*pi/2;
      if(p.car!==car){
        Passengers.board(a,car,k);
        p.from=p.placed?{x:p.x,y:p.y,z:p.z}:null;
        if(p.from){
          const local=world(car,1.14*t.leg.st.orient,carFloor,sideOf(t)*1.83);
          p.from.x-=local.x;p.from.y-=local.y;p.from.z-=local.z;
        }
      }
      p.st=entering && Math.abs(z)>1.08?t.stop:null;p.flow=null;p.localX=x;p.localZ=z;
      p.sit=bench && !car.fittings['seat:'+sign+':'+sign]?.broken?smooth((f-.79)/.21):0;
      // 起步和制动时重心反向移动。站在扶杆旁的人只有在扶杆完好时才会伸手。
      p.surge+=(c.acceleration-p.surge)*(1-Math.exp(-dt*5.8));
      p.brace=!bench && !car.fittings['pole:1:-1']?.broken?smooth((f-.78)/.22):0;
      if(shift){p.sit*=1-shift.stand;p.brace*=1-shift.stand;}
      if(fall){
        p.sit*=smooth((Math.abs(z)-.25)/.46);
        p.brace*=smooth((Math.abs(z)-.29)/.27);
      }
      p.threshold=since<2.06?Math.abs(z):0;
      p.stage=entering && f<1?'boarding':atDoor || (outbound && f<1)?'exiting':'riding';
      const local=world(car,x,carFloor,z);
      if(p.from && since<1){
        const delta=1-smooth(since);
        local.x+=delta*p.from.x;local.y+=delta*p.from.y;local.z+=delta*p.from.z;
      }
      locate(p,local.x,local.y,local.z,car.rotation.y+bearing,speed,dt,fast);
    }
    let stepSerial=0;
    function update(dt,nearEntrance=null){
      if(!dt && !initial)return;
      safePoint=queries.floorCheck();
      const turn=++stepSerial;
      for(let ci=0;ci<cars.length;ci++){
        const c=cars[ci],{t,i,slots}=c;
        c.lean=brake(c,!!(t.slide||held(t.line)),dt);
        syncCarSpill(c.car);
        if(c.car.spill&&(c.car.spill.p.expired||G.t>=c.car.spill.until))c.car.spill=null;
        const speed=t.speed*t.dir;
        c.acceleration=c.speed==null || !dt?0:Math.max(-1,Math.min(1,(speed-c.speed)/(dt*5.8)));
        c.speed=speed;
        let transferred=false;
        const trainHalted=!!(t.disabled || held(t.line));
        if(t.stop && !t.disabled){
          const f=waiting.get(t.leg)?.[i],k=exchange(t,i),age=dwell-t.left;
          if(f){
            // 新开一局时部分列车已经停靠了数秒，按当前开门进度接续。
            const open=t.open || (initial && age>.88 && !trainHalted);
            const evac=trainHalted && t.door>.5;
            // 滑倒时原人仍占用车厢席位。未赶上车门的乘客随车到下次轮换。
            if((open || evac) && c.served!==t.leg && (!slots[k]||NpcRoster.mobile(slots[k].actor))){
              if(slots[k]){join(f.exit,slots[k],initial?(age-.87)*slots[k].speed:0,trainHalted);transferred=true;}
              slots[k]=null;c.served=t.leg;
            }
            const board=3.55+((i+2*t.leg.index)%3)*.31;
            const first=open && !trainHalted && !slots[k] && age>=board && (initial || t.left>4.75) &&
              f.list.find(q=>!q.gone && !q.leaving && !q.bailout);
            if(first && f.length-first.d<.01 &&
               canTransfer(first.actor,first,world(c.car,1.14*t.leg.st.orient,carFloor,sideOf(t)*1.83))){
              let refused=false;
              if(!initial && carHasPoop(c.car,t.stop,f) && !first.actor.persona?.mop){
                const rkey=t.cycle+':'+t.leg.index+':'+c.i;
                if(first.refuseKey!==rkey){
                  first.refuseKey=rkey;
                  const chance=first.actor.persona?.oblivious?.55:.82;
                  first.refused=Math.random()<chance;
                  if(first.refused){
                    f.hasRefusal=true;
                    first.actor.stinkUntil=Math.max(first.actor.stinkUntil||0,G.t+3.6);
                    first.actor.stinkFrom={x:c.car.position.x*40,y:c.car.position.z*40};
                    // 优先尝试改去邻近一节干净的车厢候车；若全列都有屎，干脆离开站台。
                    const queues=waiting.get(t.leg);
                    let alt=-1;
                    if(queues && first.switchedKey!==rkey){
                      for(const off of [-1,1,-2,2]){
                        const j=i+off;
                        if(j<0 || j>=t.cars.length || !queues[j])continue;
                        const qj=queues[j];
                        const waitingHere=qj.list.filter(o=>!o.gone && !o.leaving && !o.bailout && qj.length-o.d<4).length;
                        if(waitingHere>=3)continue;
                        if(!carHasPoop(t.cars[j],t.stop,qj)){alt=j;break;}
                      }
                    }
                    if(alt>=0){
                      const qAlt=queues[alt];
                      const idx=f.list.indexOf(first);
                      if(idx>=0)f.list.splice(idx,1);
                      const oldPos=first.placed?{x:first.x,y:first.y,z:first.z}:null;
                      const waitCount=qAlt.list.filter(o=>!o.gone && !o.leaving && !o.bailout && qAlt.length-o.d<4).length;
                      const targetD=Math.max(qAlt.hallD??qAlt.length*.5,qAlt.length-1.2-waitCount*.85);
                      first.flow=qAlt;first.st=qAlt.st;first.d=targetD;first.seg=1;
                      first.refused=false;first.switchedKey=rkey;
                      first.switchFrom=oldPos;first.switchMix=oldPos?1:0;
                      let ins=qAlt.list.findIndex(o=>o.d<targetD);
                      if(ins<0)qAlt.list.push(first);else qAlt.list.splice(ins,0,first);
                      if(first.visible){
                        first.actor.bubble={txt:'这节有屎，我去旁边那节！',life:2.6,max:2.6};
                      }
                    }else{
                      const allDirty=queues && t.cars.every((car2,j)=>!queues[j] || carHasPoop(car2,t.stop,queues[j]));
                      if(allDirty){
                        if(first.visible){
                          first.actor.bubble={txt:'每节车厢都这么臭，我不坐了！',life:2.6,max:2.6};
                        }
                        if(Math.random()<.55){first.bailout=true;first.refused=false;}
                      }else if(first.visible){
                        const lines=['车里拉屎了，我不上！','太臭了，等下一班！','这节车厢没法进！','呕……算了不上车！'];
                        first.actor.bubble={txt:lines[first.id%lines.length],life:2.6,max:2.6};
                      }
                    }
                  }
                }
                refused=!!first.refused || first.flow!==f || !!first.bailout;
              }
              if(!refused){
                NpcRoster.remove(f.list,first);
                slots[k]=first;
                slots[k].boardAt=initial?board:age;
                slots[k].refused=false;
                transferred=true;
              }
            }
          }
        }else if(!t.stop){
          c.served=null;
          for(const p of slots)if(p)p.boardAt=null;
          const prevF=t.leg && waiting.get(t.leg)?.[i];
          // A refusal belongs to one stop. Clear it on departure without
          // rescanning the same queue on every tick between stations.
          if(prevF?.hasRefusal){
            for(const p of prevF.list)if(p.refused)p.refused=false;
            prevF.hasRefusal=false;
          }
        }
        const nearStop=!!(t.leg?.platform && t.leg.platform._near);
        const liveCar=initial || transferred || c.car.visible!==false || !!c.car.spill || slots.some(p=>p?.actor.railFall) || c.jolt!=null || (nearStop && (!!t.stop || t.eta<3));
        if(liveCar){
          const cdt=dt+(c._accDt||0);c._accDt=0;
          for(let k=0;k<slots.length;k++)if(slots[k])cabin(c,slots[k],k,cdt,false);
        }else{
          c._accDt=(c._accDt||0)+dt;
          if((ci+turn)%12===0){
            const cdt=c._accDt;c._accDt=0;
            for(let k=0;k<slots.length;k++)if(slots[k])cabin(c,slots[k],k,cdt,true);
          }
        }
      }
      let anyNear=initial;
      for(let si=0;si<stops.length;si++){
        const st=stops[si];
        if(initial || st===nearEntrance || (st._near!==false && !st._farVis)){
          st._stepNow=true;st._fast=false;
          st._stepDt=dt+(st._accDt||0);st._accDt=0;
          anyNear=true;
        }else if(st._farVis){
          st._accDt=(st._accDt||0)+dt;
          if((si+turn)%3===0){
            st._stepNow=true;st._fast=true;
            st._stepDt=st._accDt;st._accDt=0;
          }else{
            st._stepNow=false;st._fast=true;
          }
        }else{
          st._accDt=(st._accDt||0)+dt;
          if((si+turn)%12===0){
            st._stepNow=true;st._fast=true;
            st._stepDt=st._accDt;st._accDt=0;
          }else{
            st._stepNow=false;st._fast=true;
          }
        }
      }
      if(anyNear){
        for(const [st,crowd] of concourse)if(!st._fast)crowd.length=0;
        for(const f of flows){
          if(f.source){
            for(const p of f.list)if(!p.gone && !p.st._fast)concourse.get(p.st).push(p);
          }else if(!f.st._fast)for(const p of f.list)if(!p.gone)concourse.get(f.st).push(p);
        }
        for(const v of visits)if(!v.p.gone && !v.st._fast)concourse.get(v.st).push(v.p);
        buildGrids();
      }
      for(const v of visits)if(v.st._stepNow)visitAmenity(v,v.st._stepDt,v.st._fast);
      for(const f of flows){
        const st=f.source && !f.st._near && f.source._near?f.source:f.st;
        if(st._stepNow)walk(f,st._stepDt,st._fast);
      }
      initial=false;
    }
    return {people,reset,update};
  }
  // 迈过门槛后才改变交互空间。车厢负责整体移动，旅客只保留车内相对动作。
  function locateActor(p){
    const n=p.actor;
    n.railCar=p.st?p.departing:p.car;
    n.railStation=n.railCar?null:p.st;
    n.railBranch=n.railStation&&p.flow?.path.branch||null;
    n.deckY=p.y;n.x=p.x*TILE;n.y=p.z*TILE;
    n.seatMix=p.sit;
  }
  return {create,locateActor};
}
