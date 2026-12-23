// 人车分离后继续使用原 NPC。骑手自行返回，清场员完成作业后离开。
const DeliveryCrew = (() => {
  'use strict';
  const T=TILE,P=Math.PI,TAU2=P*2;
  const {now,gap,openSpot}=StreetScene;
  const strayTempNpcs=[];
  const streetNpcList=()=>WorldManager.streetActors().npcs;
  function detachStreetNpc(n){
    const street=streetNpcList();
    NpcRoster.remove(street,n);
    if(street!==G.npcs)NpcRoster.remove(G.npcs,n);
  }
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
  function spawnCleanerFor(eb){
    if(eb.cleaner)return null;
    if(!CONTACT3.vehicles.supported(eb,safeSurface)){eb.nextCleaner=now()+2;return null;}
    const test=SpawnSites.pedestrian();
    const ox=Math.cos(eb.yaw)*1.35*T,oy=-Math.sin(eb.yaw)*1.35*T;
    let sx,sy;
    // 从车旁人行道赶来，保留可以直接走到清扫位置的方向。
    for(let i=0;i<48;i++){
      const a=eb.yaw+P/2+i*(TAU2/16),d=(7.2+Math.floor(i/16)*2.4)*T;
      const x=eb.x+Math.cos(a)*d,y=eb.y+Math.sin(a)*d;
      if(!test(x,y))continue;
      const side=(x-eb.x)*ox+(y-eb.y)*oy<0?-1:1;
      const tx=eb.x+ox*side,ty=eb.y+oy*side;
      let clear=true;
      for(let j=1;j<=16;j++){
        const px=x+(tx-x)*j/16,py=y+(ty-y)*j/16;
        if(!NpcSafety.safePoint(px,py,eb.baseY,'street')||!openSpot(px,py,10)){clear=false;break;}
      }
      if(clear){sx=x;sy=y;eb.cleanerSide=side;break;}
    }
    if(sx==null){eb.nextCleaner=now()+2;return null;}
    eb.nextCleaner=0;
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
  function move(n,dt,background){
    const t=now();
    const task=n.ebikeCleaner||n.returnBike;
    // 起火和塌陷可能发生在清扫中或复骑前一帧。暂停任务，交回原有避险行为。
    if((!n.ebikeCleaner||task.cleanerPhase!=='leave')&&
       !NpcSafety.canWorkOn(n,task)){
      if(n.ebikeCleaner&&task.cleanerPhase==='sweep'){
        task.cleanerPhase='approach';
        n.state='walk';
      }
      return false;
    }
    if(n.bubble){n.bubble.life-=dt;if(n.bubble.life<=0)n.bubble=null;}
    if(n.ebikeCleaner){
      const eb=n.ebikeCleaner;
      const offset=eb.cleanerSide*1.35*T;
      const aimX=eb.x+Math.cos(eb.yaw)*offset,aimY=eb.y-Math.sin(eb.yaw)*offset;
      if(eb.cleanerPhase!=='leave'&&!NpcSafety.canApproach(n,aimX,aimY,eb.baseY,'street'))return false;
      if(eb.cleanerPhase==='approach'){
        const dx=aimX-n.x,dy=aimY-n.y,d=Math.hypot(dx,dy);
        if(d>18){
          const sp=2.8*T;
          if(!NpcSafety.canApproach(n,n.x+dx/d*sp*dt,n.y+dy/d*sp*dt,eb.baseY,'street'))return false;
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
        if(d<12||gap(n,eb)>10*T&&!isVisibleToPlayer(n)){
          eb.cleaner=null;
          releaseTempNpc(n);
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
        // 从落地一侧接近，不要求骑手穿过已扶正的实心车身。
        const dx=eb.x-n.x,dy=eb.y-n.y,d=Math.hypot(dx,dy);
        const side=dx*Math.cos(eb.heading)-dy*Math.sin(eb.heading);
        const along=dx*Math.sin(eb.heading)+dy*Math.cos(eb.heading);
        if(Math.abs(side)>.95*T||Math.abs(along)>1.27*T){
          const sp=2.2*T;
          if(!NpcSafety.canApproach(n,n.x+dx/d*sp*dt,n.y+dy/d*sp*dt,eb.baseY,'street'))return false;
          const px0=n.x,py0=n.y;
          n.vx=dx/d*sp;n.vy=dy/d*sp;n.walkSpeed=sp;
          n.x+=n.vx*dt;n.y+=n.vy*dt;
          resolveTile(n,11,px0,py0);
          n.ang=Math.atan2(dy,dx);
          n.stepPhase=(n.stepPhase||0)+dt*6;
          n.activity=null;
        }else if(t-eb.rightedAt>=2.2&&NpcSafety.canBoard(n,n.x+dx*.5,n.y+dy*.5,eb.baseY,'street')&&
                 openSpot(n.x+dx*.5,n.y+dy*.5,10,eb)&&
                 DeliveryRide.resume(eb,n,t,T)){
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
  function dismount(eb,line,fx,fz){
    const r=eb.rider;
    if(r){
      const prevX=Number.isFinite(r.x)?r.x:eb.x, prevY=Number.isFinite(r.y)?r.y:eb.y;
      DeliveryRide.fall(eb);
      // 安全落点：避免翻车时把骑手直接塞进墙体/建筑内部
      const candidates=[
        [eb.x+fx*1.22*T,eb.y+fz*1.22*T],
        [eb.x+fz*.92*T,eb.y-fx*.92*T],
        [eb.x-fz*.92*T,eb.y+fx*.92*T],
        [eb.x-fx*1.22*T,eb.y-fz*1.22*T]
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
  }
  function retire(){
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
  }
  function reset(){
    for(const n of strayTempNpcs)detachStreetNpc(n);
    strayTempNpcs.length=0;
  }

  return {spawnDeliveryNpc, spawnCleanerFor, isVisibleToPlayer, isRiderBusy, releaseTempNpc, releaseRider, npcSpeak, dismount, move, retire, reset};
})();
