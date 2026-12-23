// 街道事件只提供吹哨、掉落和现场反馈。车辆自行控制巡航、翻车、清场与回收。
function createDelivery(api,scene){
  const {gap,now,tell,sound,emitNews,available:allowed,groundAt,openSpot,isRoad,addFX,dropFood}=api;
  const {makeModel,emitQuote}=scene;
  const T=TILE,P=Math.PI,TAU2=P*2;
  const makeEbikeMesh=deliveryModel(makeModel);
  const {pickEbikeTurn,ebikePathClear,yieldEbike,laneOffset,rideClear,chooseRide}=
    deliveryRoute(T,isRoad,openSpot,npcPassable);
  const ebikes=[],strayTempNpcs=[];
  let nextEbikeT=0,nextOrganicCrashT=0,ebikeSeq=0;
  const streetNpcList=()=>CITYPLAY.streetActors().npcs;
  function detachStreetNpc(n){
    const street=streetNpcList();
    NpcRoster.remove(street,n);
    if(street!==G.npcs)NpcRoster.remove(G.npcs,n);
  }
  function clear(){
    for(const eb of ebikes)removeEbike(eb,true);
    for(const n of strayTempNpcs)detachStreetNpc(n);
    ebikes.length=strayTempNpcs.length=0;
  }
  function begin(){
    nextEbikeT=now()+6;
    nextOrganicCrashT=now()+28+Math.random()*18;
  }
  const EBIKE_LINES=['我的好评率！！','还有两分钟超时！！','这单白跑了啊！！','顾客千万别给差评！！','我汤洒了啊啊啊！！'];
  const DRIVER_LINES=['外卖小哥看路啊！！','别抢道啊老兄！！','我刚洗的车！！','差一点就刹住了！！'];
  const CLEANER_LINES=['天天赶单翻车，又得我来扫盒饭…','快把车扶起来，别堵车道了！','这满地汤水滑得很，让一让！'];
  function npcSpeak(n,txt,dur=2.8){
    n.bubble={txt,life:dur,max:dur};
    TideSpeech.npc(n,txt,'chat');
  }
  function spawnDeliveryNpc(role,brand,wx,wy,seed){
    const isY=brand==='yellow';
    const shirtHex=role==='cleaner'?'#f07822':(isY?'#f6be1a':'#1e92f4');
    const hatKind=role==='cleaner'?'cap':'helmet';
    const n=spawnNPC(role==='cleaner'?'cleaner':'commuter',Math.floor(wx/T),Math.floor(wy/T),{seed});
    n.x=wx;n.y=wy;n.floor=0;n.ebikeTemp=true;
    n.kindName=role==='cleaner'?'环卫清场员':(isY?'黄牌外卖骑手':'蓝牌外卖骑手');
    n.carries=role==='rider';
    Object.assign(n.look,{
      top:role==='cleaner'?'reflective':'jacket',
      shirt:shirtHex,pants:'#252d38',
      hatKind,hat:shirtHex,hatColor:shirtHex,
      hasUmb:false,prop:'none',bag:false,phone:role==='rider',
      apron:false,scale:role==='cleaner'?1.0:.98,girth:1.0
    });
    n.look.sig=npcLookKey(n.look);
    streetNpcList().push(n);
    return n;
  }
  function pickEbikeSpawn(){
    const rx=rat.x/T,rz=rat.y/T,ry=groundAt(rat.x,rat.y);
    // 同向顺行生成在右侧非机动道旁，不再迎头刷在汽车车头上
    const candidates=[];
    CL3.impactCars(rx,ry,rz,48,(car)=>{
      if(!car||!car.active||car.highway||Math.abs(car.y-ry)>1.25)return;
      const d=Math.hypot(car.x-rx,car.z-rz);
      if(d>=16&&d<=44)candidates.push(car);
    });
    if(candidates.length){
      const c=candidates[Math.floor(Math.random()*candidates.length)];
      const recklessRate=Math.min(.65,WorldEncounters.theme().ebikeReckless*.6);
      const reckless=Math.random()<recklessRate;
      const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);
      const sx=-fz,sz=fx; // 与城市车道 offsetLine 的右侧法向一致
      const behind=-(10+Math.random()*10);
      for(const lateral of [1.65,.85,.35]){
        const tx=c.x+fx*behind+sx*lateral,tz=c.z+fz*behind+sz*lateral;
        if(isRoad(tx,tz)&&isRoad(tx+fx*3,tz+fz*3)&&openSpot(tx*T,tz*T,11)){
          return {x:tx*T,y:tz*T,yaw:c.yaw,reckless};
        }
      }
    }
    for(let tries=0;tries<28;tries++){
      const a=Math.random()*TAU2,dist=15+Math.random()*22;
      const tx=rx+Math.cos(a)*dist,tz=rz+Math.sin(a)*dist;
      if(!isRoad(tx,tz))continue;
      if(!openSpot(tx*T,tz*T,11))continue;
      let bestYaw=null,bestScore=-1;
      for(const yaw of [0,P/2,P,-P/2]){
        const fx=Math.sin(yaw),fz=Math.cos(yaw);
        if(!isRoad(tx+fx*5,tz+fz*5)||!isRoad(tx+fx*2,tz+fz*2))continue;
        // 优先让近侧路沿位于骑手右手边，十字路口随机打破平局。
        const score=Math.random()+Number(!isRoad(tx-fz*1.5,tz+fx*1.5));
        if(score>bestScore){bestScore=score;bestYaw=yaw;}
      }
      if(bestYaw===null)continue;
      return {x:tx*T,y:tz*T,yaw:bestYaw,reckless:Math.random()<.22};
    }
    return null;
  }
  function spawnEbike(opts){
    const root=scene.root();
    const spot=opts&&Number.isFinite(opts.x)?opts:pickEbikeSpawn();
    if(!spot)return null;
    const brand=opts?.brand||(Math.random()<.5?'yellow':'blue');
    const id=++ebikeSeq;
    const mesh=makeEbikeMesh(brand);
    const baseY=groundAt(spot.x,spot.y);
    mesh.position.set(spot.x/T,baseY,spot.y/T);
    mesh.rotation.y=spot.yaw||0;
    root.add(mesh);
    // 正常刷出的外卖骑手一律遵守礼让，绝不无故自撞汽车；仅玩家干预或调试测试显式指定 reckless 时允许冲撞
    const reckless=opts?.reckless===true;
    const baseSpeed=opts?.speed||(reckless?(7.8+Math.random()*1.6):(5.8+Math.random()*1.4));
    const rider=spawnDeliveryNpc('rider',brand,spot.x,spot.y,88000+id*97);
    const eb={
      id,type:'ebike',brand,reckless,heading:spot.yaw||0,destroyed:false,retired:false,
      x:spot.x,y:spot.y,baseY,
      yaw:spot.yaw||0,
      speed:baseSpeed,curSpeed:baseSpeed,turnYaw:null,retryAt:0,pass:null,blockedTime:0,
      route:null,nextRoute:now()+.35,junction:false,mergeAt:0,
      mesh,rider,cleaner:null,
      born:now(),expire:now()+75,
      crashed:false,crashAt:0,skidT:0,skidDir:1,fromRat:false,
      slideVx:0,slideVy:0,shoutCd:now()+4+Math.random()*5,
      phase:Math.random()*TAU2,
      riderUpsetSpoke:false,
      cleanerPhase:null,cleanerStartX:0,cleanerStartY:0,cleanerArriveAt:0,
      cleanedFood:false,righted:false,rightedAt:0,resumed:false
    };
    DeliveryRide.board(eb,rider,T);
    ebikes.push(eb);
    return eb;
  }
  function spawnCleanerFor(eb){
    if(eb.cleaner)return null;
    let sx=eb.x+Math.cos(eb.yaw+P/2)*8*T, sy=eb.y+Math.sin(eb.yaw+P/2)*8*T;
    for(let i=0;i<16;i++){
      const a=eb.yaw+P/2+i*(TAU2/16), d=(7.2+(i%3)*1.2)*T;
      const cx=eb.x+Math.cos(a)*d, cy=eb.y+Math.sin(a)*d;
      if(openSpot(cx,cy,10)){sx=cx;sy=cy;break;}
    }
    const cl=spawnDeliveryNpc('cleaner',eb.brand,sx,sy,99000+eb.id*131);
    cl.ebikeCleaner=eb;
    cl.ang=Math.atan2(eb.y-sy,eb.x-sx);
    eb.cleaner=cl;
    eb.cleanerPhase='approach';
    eb.cleanerStartX=sx;
    eb.cleanerStartY=sy;
    if(gap(eb,rat)<40*T)npcSpeak(cl,'让一让！环卫来清理翻车现场！',2.6);
    return cl;
  }
  function isVisibleToPlayer(o){
    const d=gap(o,rat);
    if(d<22*T)return true;
    if(d<58*T){
      return !!CL3.inView(o.x/T,o.y/T,(o.baseY||0)+1);
    }
    return false;
  }
  function isRiderBusy(n){
    return !!(n.dead||n.burning||n.onFire||n.launched||
      n.state==='slip'||n.state==='downed'||n.state==='poopBuried'||
      n.state==='poopFaint'||n.state==='burn'||n.state==='flee'||n.state==='rage');
  }
  function releaseTempNpc(n,force=false){
    if(Passengers.riding(n))Passengers.leave(n);
    n.returnBike=n.ebikeCleaner=null;
    n.prankLift=0;
    if(force||(!isVisibleToPlayer(n)&&!isRiderBusy(n))){
      detachStreetNpc(n);
    }else if(!strayTempNpcs.includes(n)){
      strayTempNpcs.push(n);
    }
  }
  function releaseRider(eb,force){
    if(!eb.rider)return;
    releaseTempNpc(eb.rider,force);
    eb.rider=null;
  }
  function removeEbike(eb,force=false){
    eb.retired=true;
    eb.mesh.removeFromParent();
    releaseRider(eb,force);
    if(eb.cleaner){
      releaseTempNpc(eb.cleaner,force);
      eb.cleaner=null;
    }
  }
  function onRiderDisturbed(n){
    crashEbike(Passengers.riding(n),'disturb',null,null,true);
  }
  function crashEbike(eb,cause='car',hitCar=null,hitMesh=null,fromRat=false){
    if(eb.crashed||eb.retired)return false;
    if(eb.resumed){
      eb.righted=false;eb.rightedAt=0;eb.cleanedFood=false;eb.riderUpsetSpoke=false;
      eb.cleanerPhase=null;eb.resumed=false;
      if(eb.cleaner){releaseTempNpc(eb.cleaner,false);eb.cleaner=null;}
    }
    eb.crashed=true;
    eb.turnYaw=null;eb.retryAt=0;eb.pass=null;eb.blockedTime=0;eb.route=null;eb.mergeAt=0;eb.skidT=0;
    eb.crashAt=now();
    eb.expire=now()+24;
    eb.fromRat=!!(fromRat||eb.fromRat);
    if(!eb.fromRat)nextOrganicCrashT=Math.max(nextOrganicCrashT,now()+45+Math.random()*30);
    const fx=Math.sin(eb.yaw),fz=Math.cos(eb.yaw);
    eb.slideVx=fx*eb.curSpeed*T*.35;
    eb.slideVy=fz*eb.curSpeed*T*.35;
    if(eb.mesh?.lid)eb.mesh.lid.rotation.x=-1.65;
    const line=EBIKE_LINES[eb.id%EBIKE_LINES.length];
    // 骑手立即释放进统一 G.npcs 摔倒/滑行物理（由 game/npc.js 接管滑倒、爬起、受惊、气泡）
    const r=eb.rider;
    if(r){
      const prevX=Number.isFinite(r.x)?r.x:eb.x, prevY=Number.isFinite(r.y)?r.y:eb.y;
      DeliveryRide.fall(eb);
      // 安全落点：避免翻车时把骑手直接塞进墙体/建筑内部
      const candidates=[
        [eb.x+fx*.55*T,eb.y+fz*.55*T],
        [eb.x+fz*.5*T,eb.y-fx*.5*T],
        [eb.x-fz*.5*T,eb.y+fx*.5*T],
        [eb.x,eb.y]
      ];
      let placed=false;
      for(const [cx,cy] of candidates){
        if(openSpot(cx,cy,11)){r.x=cx;r.y=cy;placed=true;break;}
      }
      if(!placed){r.x=prevX;r.y=prevY;}
      resolveTile(r,11,prevX,prevY);
      r.ang=P/2-eb.heading;
      r.vx=0;r.vy=0;
      if(!r.dead&&!r.launched){
        r.state='slip';
        r.slipT=Math.max(r.slipT||0,1.9);
        r.slipVx=fx*145;
        r.slipVy=fz*145;
        r.t=0;
      }
      npcSpeak(r,line,3.2);
    }
    const nearPlayer=gap(eb,rat)<40*T;
    if(nearPlayer){
      sound(eb,'crash');
      ring(eb.x,eb.y,'#ffb84d',12,135,.4);
      tell(eb,'外卖小哥翻车：'+line,'#ffd24c',17);
    }
    // 飞出 3 个外卖餐盒特效 + 掉落可吃食物
    const foods=['rice','cheese','coffee','banana','chili'];
    for(let i=0;i<3;i++){
      dropFood(eb.x+(Math.random()-.5)*110,eb.y+(Math.random()-.5)*110,foods[(eb.id+i)%foods.length]);
      const boxFx=makeModel('飞出外卖盒',(box)=>{
        box(0xf4f4f0,0,0,0,.28,.16,.22);
        box(eb.brand==='yellow'?0xffc61a:0x1e96ff,0,.09,0,.3,.04,.24);
      });
      const ang=eb.yaw+(i-1)*.75,sp=2.8+Math.random()*1.6;
      const sx=eb.x/T,sy=eb.baseY+.85,sz=eb.y/T;
      addFX(boxFx,1.1,(m,u)=>{
        m.position.set(sx+Math.sin(ang)*sp*u,Math.max(eb.baseY+.1,sy+Math.sin(u*P)*1.6-u*.75),sz+Math.cos(ang)*sp*u);
        m.rotation.set(u*7,u*5,u*6);
      });
    }
    // 派出真实 G.npcs 环卫保洁员赶来清理现场
    spawnCleanerFor(eb);
    // 处理被撞汽车
    if(hitCar){
      if(nearPlayer){
        sound(eb,'horn');
        const cx=(hitCar.x>1200||hitCar.x<-200)?hitCar.x:(hitCar.x*T);
        const cy=(hitCar.z!=null)?(hitCar.z*T):hitCar.y;
        if(Number.isFinite(cx)&&Number.isFinite(cy)){
          tell({x:cx,y:cy},DRIVER_LINES[eb.id%DRIVER_LINES.length],'#ff9c5a',15);
        }
      }
      if(hitCar.speed!=null)hitCar.speed=0;
      if('wait' in hitCar)hitCar.wait=Math.max(hitCar.wait||0,2.8);
      if(eb.fromRat&&hitMesh)CITYPLAY.crashTraffic(hitCar,hitMesh,true,'impact');
    }
    const spot={x:eb.x,y:eb.y,floor:0};
    if(eb.fromRat||nearPlayer){
      emitNews('ebikeCrash',spot);
      if(eb.fromRat)emitQuote('ebike');
    }
    return true;
  }
  // 由 game/npc.js updateNPCs 统一驱动：翻车后骑手待命/扶车 + 环卫保洁员走来清扫/离开
  function moveEbikeNpc(n,dt,background){
    const t=now();
    if(n.bubble){n.bubble.life-=dt;if(n.bubble.life<=0)n.bubble=null;}
    if(n.ebikeCleaner){
      const eb=n.ebikeCleaner;
      const aimX=eb.x+Math.cos(eb.yaw)*1.35*T, aimY=eb.y-Math.sin(eb.yaw)*1.35*T;
      if(eb.cleanerPhase==='approach'){
        const dx=aimX-n.x,dy=aimY-n.y,d=Math.hypot(dx,dy);
        if(d>18){
          const sp=2.8*T;
          n.vx=dx/d*sp;n.vy=dy/d*sp;n.walkSpeed=sp;
          n.x+=n.vx*dt;n.y+=n.vy*dt;
          n.ang=Math.atan2(dy,dx);
          n.stepPhase=(n.stepPhase||0)+dt*7.5;
          n.state='walk';n.activity=null;
        }else{
          eb.cleanerPhase='sweep';eb.cleanerArriveAt=t;
          n.state='mop';n.vx=0;n.vy=0;n.walkSpeed=0;
          n.ang=Math.atan2(eb.y-n.y,eb.x-n.x);
          if(!background&&gap(eb,rat)<36*T)npcSpeak(n,CLEANER_LINES[eb.id%CLEANER_LINES.length],3.0);
        }
      }else if(eb.cleanerPhase==='sweep'){
        n.state='mop';n.vx=0;n.vy=0;n.walkSpeed=0;
        n.ang=Math.atan2(eb.y-n.y,eb.x-n.x)+Math.sin(t*3)*.3;
        if(!eb.cleanedFood&&t-eb.cleanerArriveAt>2.6){
          eb.cleanedFood=true;
          if(Array.isArray(G.foods)){
            for(let fi=G.foods.length-1;fi>=0;fi--){
              const fd=G.foods[fi];
              if(fd&&fd.floor===0&&gap(fd,eb)<3.8*T)G.foods.splice(fi,1);
            }
          }
        }
        if(t-eb.cleanerArriveAt>4.8){
          eb.cleanerPhase='leave';
          if(!eb.destroyed){eb.righted=true;eb.rightedAt=t;}
          n.state='walk';
          if(!background&&gap(eb,rat)<36*T)npcSpeak(n,eb.destroyed?'清理完毕，车得送修了！':'清理完毕，骑慢点啊小伙子！',2.6);
          eb.expire=Math.max(eb.expire,t+12);
        }
      }else if(eb.cleanerPhase==='leave'){
        const dx=eb.cleanerStartX-n.x,dy=eb.cleanerStartY-n.y,d=Math.hypot(dx,dy)||1;
        const sp=2.4*T;
        const px0=n.x,py0=n.y;
        n.vx=dx/d*sp;n.vy=dy/d*sp;n.walkSpeed=sp;
        n.x+=n.vx*dt;n.y+=n.vy*dt;
        resolveTile(n,11,px0,py0);
        n.ang=Math.atan2(dy,dx);
        n.stepPhase=(n.stepPhase||0)+dt*6.5;
        n.state='walk';n.activity=null;
        if(gap(n,eb)>10*T&&!isVisibleToPlayer(n)){
          eb.cleaner=null;
          releaseTempNpc(n,true);
        }
      }
      return true;
    }
    if(n.returnBike){
      const eb=n.returnBike;
      if(!DeliveryRide.usable(eb,n)){n.returnBike=null;return false;}
      if(!eb.righted){
        if(!eb.riderUpsetSpoke){
          eb.riderUpsetSpoke=true;
          if(!background&&gap(eb,rat)<36*T)npcSpeak(n,'完了完了！保洁师傅帮我搭把手啊！！',2.8);
        }
        n.vx=0;n.vy=0;n.walkSpeed=0;n.seatMix=0;
        n.ang=Math.atan2(eb.y-n.y,eb.x-n.x);
        n.activity='phoneCheck';n.activityPhase=((t-eb.crashAt)*.35)%1;
      }else{
        const tx=eb.x-Math.cos(eb.yaw)*1.1*T,ty=eb.y+Math.sin(eb.yaw)*1.1*T;
        const dx=tx-n.x,dy=ty-n.y,d=Math.hypot(dx,dy);
        if(d>14){
          const sp=2.2*T;
          const px0=n.x,py0=n.y;
          n.vx=dx/d*sp;n.vy=dy/d*sp;n.walkSpeed=sp;
          n.x+=n.vx*dt;n.y+=n.vy*dt;
          resolveTile(n,11,px0,py0);
          n.ang=Math.atan2(dy,dx);
          n.stepPhase=(n.stepPhase||0)+dt*6;
          n.activity=null;
        }else if(t-eb.rightedAt>=2.2&&DeliveryRide.resume(eb,n,t,T)){
          if(!background&&gap(eb,rat)<36*T)npcSpeak(n,'还好车没坏，赶紧送下一单！',2.4);
        }else{
          n.vx=0;n.vy=0;n.walkSpeed=0;
          n.ang=Math.atan2(eb.y-n.y,eb.x-n.x);
          n.activity='shrug';n.activityPhase=((t-eb.crashAt)*.4)%1;
        }
      }
      return true;
    }
    return false;
  }
  function tickEbikes(dt){
    if(G.inBuilding||G.floor||rat.deck||BAYRAIL.active())return;
    const t=now();
    for(let si=strayTempNpcs.length-1;si>=0;si--){
      const sn=strayTempNpcs[si];
      if(!streetNpcList().includes(sn)&&!G.npcs.includes(sn)){
        strayTempNpcs.splice(si,1);
        continue;
      }
      if(!isVisibleToPlayer(sn)&&!isRiderBusy(sn)){
        detachStreetNpc(sn);
        strayTempNpcs.splice(si,1);
      }
    }
    const cap=Math.max(2,Math.min(4,WorldEncounters.theme().ebikeCap-3));
    if(ebikes.length<cap&&t>=nextEbikeT){
      spawnEbike();
      nextEbikeT=t+(cap>2?7:11)+Math.random()*6;
    }
    for(let i=ebikes.length-1;i>=0;i--){
      const eb=ebikes[i];
      if(eb.crashed&&eb.rider&&isRiderBusy(eb.rider)){
        eb.expire=Math.max(eb.expire,t+8);
      }
      const farAway=gap(eb,rat)>68*T;
      if(farAway||(t>=eb.expire&&!isVisibleToPlayer(eb)&&(!eb.rider||!isVisibleToPlayer(eb.rider)))){
        removeEbike(eb,false);
        ebikes.splice(i,1);
        continue;
      }
      if(t>=eb.expire)eb.expire=t+4;
      if(eb.crashed){
        const elapsed=t-eb.crashAt;
        const u=Math.min(1,elapsed/1.05);
        const nx=eb.x+eb.slideVx*dt*(1-u),ny=eb.y+eb.slideVy*dt*(1-u);
        if(openSpot(nx,ny,12)){eb.x=nx;eb.y=ny;}
        else{eb.slideVx=0;eb.slideVy=0;}
        eb.baseY=groundAt(eb.x,eb.y);
        eb.mesh.position.set(eb.x/T,eb.baseY,eb.y/T);
        const targetRoll=eb.righted?0:1.42;
        const targetLift=eb.righted?0:.18;
        eb.mesh.frame.rotation.z+=(targetRoll-eb.mesh.frame.rotation.z)*Math.min(1,dt*8);
        eb.mesh.frame.position.y+=(targetLift-eb.mesh.frame.position.y)*Math.min(1,dt*8);
        if(eb.righted&&eb.mesh.lid)eb.mesh.lid.rotation.x+=(0-eb.mesh.lid.rotation.x)*Math.min(1,dt*8);
        continue;
      }

      // 正常/赶单巡航或踩屎打滑（含扶正重新骑行后车身与箱盖平滑归位）
      if(eb.mesh.frame.position.y)eb.mesh.frame.position.y+=(0-eb.mesh.frame.position.y)*Math.min(1,dt*8);
      if(eb.mesh.lid&&eb.mesh.lid.rotation.x)eb.mesh.lid.rotation.x+=(0-eb.mesh.lid.rotation.x)*Math.min(1,dt*8);
      if(eb.skidT>0){
        eb.turnYaw=null;eb.retryAt=0;eb.pass=null;eb.blockedTime=0;eb.route=null;eb.mergeAt=0;
        eb.skidT-=dt;
        eb.yaw+=eb.skidDir*dt*4.8;
        eb.mesh.frame.rotation.z=Math.sin(t*24)*.42;
        if(eb.skidT<=0){crashEbike(eb,'poop',null,null,true);continue;}
      }else{
        eb.mesh.frame.rotation.z=Math.sin(t*2.2+eb.phase)*.05*Math.min(1,eb.curSpeed/3);
      }

      // 主动检测前方车辆：正常骑手会刹车避让，只有极少赶单失误（且满足冷却）才会撞车
      let hitCar=null,hitMesh=null,blocker=null,aheadSpd=eb.speed;
      const fx=Math.sin(eb.yaw),fz=Math.cos(eb.yaw),cars=[];
      const organicAllowed=eb.reckless&&t>=nextOrganicCrashT;
      function inspect(car,mesh,dx,dz,ux,uz,speed,length,width,hitRadius){
        const front=dx*fx+dz*fz,side=dx*fz-dz*fx;
        const along=ux*fx+uz*fz,cross=Math.abs(ux*fz-uz*fx);
        const c={front,side,along,vFront:speed*along,vSide:speed*(ux*fz-uz*fx),
          width:Math.max(1.65,(width*Math.abs(along)+length*cross)/2+.5),
          length:(length*Math.abs(along)+width*cross)/2+.65};
        cars.push(c);
        if(front>0&&front<5.2&&Math.abs(side)<c.width){
          if(!blocker||front<blocker.front)blocker=c;
          aheadSpd=Math.min(aheadSpd,Math.max(0,speed*along*.85));
        }
        const carDist=Math.hypot(dx,dz);
        if(!hitCar&&carDist<hitRadius){
          if(organicAllowed||eb.fromRat||eb.skidT>0){
            hitCar=car;hitMesh=mesh;
          }else if(front>-0.35&&!eb.pass&&!eb.route&&eb.turnYaw===null){
            // 仅对前方/侧前方逼近的汽车刹停（绝不因后方跟车停死）；仅在真正侵入车身内部时才侧向推出
            aheadSpd=0;
            if(carDist<1.25){
              eb.curSpeed=0;
              const pushSide=side>=0?-1:1;
              const px=eb.x+fz*pushSide*12, py=eb.y-fx*pushSide*12;
              if(!isBlockedAt(px,py,12)){eb.x=px;eb.y=py;}
            }
          }
        }
      }
      CL3.impactCars(eb.x/T,eb.baseY,eb.y/T,7,(car,mesh)=>{
        if(!car?.active||car.effect?.exploded)return;
        inspect(car,mesh,car.x-eb.x/T,car.z-eb.y/T,Math.sin(car.yaw),Math.cos(car.yaw),
          car.speed||0,car.length3||3.8,car.width3||1.8,1.65);
      });
      if(!hitCar){
        for(const c of G.cars){
          if(!c||c.crashed||c.floor||Math.abs((c.deckY||0)-eb.baseY)>1.12)continue;
          const dx=(c.x-eb.x)/T,dz=(c.y-eb.y)/T;
          if(dx*dx+dz*dz>49)continue;
          const dir=carFwd(c);
          inspect(c,null,dx,dz,dir?.[0]??fx,dir?.[1]??fz,dir?(c.speed||0)/T:0,
            c.w/T||3.8,c.h/T||1.8,2);
        }
      }
      if(hitCar){
        crashEbike(eb,'car',hitCar,hitMesh,eb.fromRat);
        continue;
      }
      const yielding=blocker&&!organicAllowed&&!eb.skidT;
      if(!eb.skidT&&!eb.pass&&!eb.route&&eb.turnYaw===null&&t>=eb.retryAt&&t>=eb.nextRoute&&
         (!blocker||aheadSpd>=.4))chooseRide(eb,cars,blocker,t);
      const stopped=yielding&&!eb.route&&aheadSpd<.4&&!eb.pass&&eb.turnYaw===null;
      eb.blockedTime=stopped?eb.blockedTime+dt:0;
      if(stopped&&t>=eb.retryAt&&(blocker.along<-.5||eb.blockedTime>=1.2)){
        yieldEbike(eb,cars,blocker,t);
        eb.curSpeed=0;
      }
      const targetSpd=eb.route?eb.speed:eb.pass?Math.min(4,eb.speed):yielding?aheadSpd:eb.speed;
      eb.curSpeed+=(targetSpd-eb.curSpeed)*Math.min(1,dt*6);

      const step=Math.min(eb.curSpeed*dt,eb.pass?.left??Infinity)*T;
      let steer=0;
      if(eb.turnYaw!==null){
        // 一次只执行一个转向，车身和骑手共用同一朝向。
        const delta=eb.turnYaw-eb.yaw,limit=4.2*dt;
        if(Math.abs(delta)<=limit){eb.yaw=eb.turnYaw;eb.turnYaw=null;}
        else eb.yaw+=Math.sign(delta)*limit;
        eb.curSpeed=0;
      }else if(t<eb.retryAt){
        eb.curSpeed=0;
      }else if(eb.pass){
        // 侧移期间仍检查新驶入的车辆，不能沿用转向前的空隙。
        if(ebikePathClear(eb,cars,0,step/T,eb.pass.road!==false)){
          eb.x+=fx*step;eb.y+=fz*step;
          eb.pass.left-=step/T;
        }else eb.pass.left=0;
        if(eb.pass.left<1e-6){
          if(eb.yaw>eb.pass.yaw)eb.mergeAt=t+1.6;
          eb.turnYaw=eb.pass.yaw;eb.pass=null;eb.curSpeed=0;
        }
      }else if(eb.route){
        const r=eb.route,next=Math.min(r.length,r.progress+step/T),u=next/r.length;
        const side=laneOffset(r.side,u)-laneOffset(r.side,r.progress/r.length);
        const front=next-r.progress;
        if(rideClear(eb,cars,side,front,dt,r.shoulder)){
          eb.x+=(fx*front+fz*side)*T;eb.y+=(fz*front-fx*side)*T;
          r.progress=next;
          steer=Math.atan(6*r.side*u*(1-u)/r.length);
        }else{
          eb.curSpeed=0;eb.route=null;eb.mergeAt=t+.4;
        }
        if(!eb.route||u>=1){
          eb.route=null;eb.nextRoute=t+(eb.mergeAt?.15:eb.reckless?.55:1.2);
        }
      }else if(step>0){
        const nx=eb.x+fx*step,ny=eb.y+fz*step;
        if(openSpot(nx,ny,12)){
          eb.x=nx;eb.y=ny;
        }else{
          if(eb.skidT>0){crashEbike(eb,'wall',null,null,eb.fromRat);continue;}
          eb.mergeAt=0;eb.junction=false;
          eb.turnYaw=pickEbikeTurn(eb,step);
          if(eb.turnYaw===null)eb.retryAt=t+.35;
          eb.curSpeed=0;
        }
      }
      eb.baseY=groundAt(eb.x,eb.y);
      eb.mesh.position.set(eb.x/T,eb.baseY,eb.y/T);
      eb.heading=eb.yaw+steer;
      eb.mesh.rotation.y=eb.heading;
      eb.mesh.frontWheel.rotation.x+=dt*eb.curSpeed*4.2;
      eb.mesh.rearWheel.rotation.x+=dt*eb.curSpeed*4.2;
      DeliveryRide.sync(eb,T);
      if(eb.reckless&&t>=eb.shoutCd&&gap(eb,rat)<18*T){
        eb.shoutCd=t+11;
        if(eb.rider)npcSpeak(eb.rider,'借过借过！还有两分钟超时！',2.2);
      }
      // 玩家踩屎打滑或冲刺撞翻（始终即时响应）
      if(allowed()){
        if(rat.dashT>0&&gap(rat,eb)<1.85*T){
          crashEbike(eb,'dash',null,null,true);continue;
        }
        if(eb.skidT>0)continue;
        for(const poo of G.poops){
          if(poo&&poo.floor===0&&!poo.trail&&gap(poo,eb)<1.25*T){
            eb.skidT=.55;eb.skidDir=Math.random()<.5?1:-1;eb.fromRat=!!poo.fromRat;
            if(eb.rider)npcSpeak(eb.rider,'卧槽车轮打滑了！！',2.2);
            sound(eb,'slip');
            break;
          }
        }
      }
    }
  }
  function blocks(users){
    if(G.inBuilding||G.floor)return;
    for(const eb of ebikes){
      if(eb.crashed)continue;
      // 仅仍在车行道内且未长时间卡死的外卖车需要后车礼让；已靠边/上人行道或卡住超 2.5s 的不堵死整条车道
      if(!isRoad(eb.x/T,eb.y/T)||(eb.blockedTime||0)>=2.5)continue;
      const fx=Math.sin(eb.yaw||0),fz=Math.cos(eb.yaw||0);
      const v=(eb.curSpeed||0)*T;
      users.push({x:eb.x,y:eb.y,vx:fx*v,vy:fz*v,radius:0.45*T,height:eb.baseY||0});
    }
  }

  // 爆炸按原街面伤害高度和半径结算。普通冲刺、吓翻、打滑只会翻车。
  function blast(at,radius,fromRat){
    let count=0;
    for(const eb of ebikes){
      if(eb.destroyed||Math.abs(eb.baseY-at.base)>1.25||
         Math.hypot(eb.x/T-at.x,eb.y/T-at.z)>radius)continue;
      if(!eb.crashed)crashEbike(eb,'blast',null,null,fromRat);
      eb.destroyed=true;
      eb.righted=false;
      releaseRider(eb,false);
      count++;
    }
    return count;
  }
  return {ebikes,begin,clear,blocks,blast,spawnEbike,crashEbike,moveEbikeNpc,onRiderDisturbed,tickEbikes};
}
