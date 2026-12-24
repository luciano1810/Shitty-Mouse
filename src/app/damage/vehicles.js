// 无论停在路边、由剧情驾驶还是在车流里，受击都用实际车身；已交给板车的车辆不留在原位。
function vehicleDamage(chains){
  const parkedWrecks=[];
  const {kind}=DamageMaterial;
  function extractCarPose(o,center){
    if(o.vehiclePose){
      return {...o.vehiclePose,x:o.vehiclePose.x??center.x,z:o.vehiclePose.z??center.z,y:o.vehiclePose.y??center.base??0};
    }
    if(o._carPose){
      return {...o._carPose,y:o._carPose.y??center.base??0};
    }
    const b=o.box;
    const bw=b?Math.max(.8,b.x1-b.x0):(o.w||2);
    const bd=b?Math.max(.8,b.z1-b.z0):(o.h||4);
    const alongX=bw>bd;
    const yaw=(alongX?Math.PI/2:0)+(o.flip?Math.PI:0);
    const maxDim=Math.max(bw,bd),minDim=Math.min(bw,bd);
    const len=clamp(maxDim-(maxDim>=4?.35:.12),2.4,4.39);
    const wid=clamp(Math.min(minDim-.105,len/2.26),1.15,1.82);
    return {x:center.x,y:center.base??0,z:center.z,yaw,wid,len,color:o.color||0x6f7b86,kind:kind(o)};
  }
  function spawnParkedWreck(pose,center,fromRat,exploded=false){
    const w={
      parkedWreck:true,kind:pose.kind||'sedan',model:pose.model,
      x:pose.x,y:pose.y,z:pose.z,base:center.base??pose.y??0,
      yaw:pose.yaw,wid:pose.wid,len:pose.len,color:pose.color,tint:pose.tint||null,
      scope:center.scope||'street',
      crashed:true,burning:0,exploded,extinguished:false,
      bashHits:0,fireHeat:0,ratCrash:!!fromRat,
      side:Math.sin(pose.x*7.3+pose.z*11.7)>=0?1:-1,
      tow:null,towed:false,responding:false,delayEntry:null,
      smokeTick:.55,age:0
    };
    parkedWrecks.push(w);
    WRECK3.parkCarWreck(w);
    return w;
  }
  function serviceWreck(pose,fromRat){
    const center={...pose,scope:'street'};
    const wreck=spawnParkedWreck({...pose,y:pose.base,kind:'flatbed'},center,fromRat,true);
    Response3.obstruction({...center,wreck});
  }
  function igniteParkedWreck(w,fromRat,cause='impact',delayOverride=null){
    if(w.exploded||w.towed||w.tow)return false;
    const delay=delayOverride ?? (cause==='boom'
      ? .62+.32+Math.abs(Math.sin(w.x+w.z*3))*.28
      : cause==='fire' ? 2.4 : 2.5);
    if(w.delayEntry){
      w.delayEntry.delay=Math.min(w.delayEntry.delay,delay);
      w.burning=w.delayEntry.delay;
      return true;
    }
    w.burning=delay;w.extinguished=false;w.ratCrash=!!(w.ratCrash||fromRat);
    const wp={x:w.x,z:w.z,base:w.base,y:w.base+.45,scope:w.scope};
    const entry={p:wp,cause:Evidence.active,delay,fromRat:w.ratCrash,vehicle:true,air:null,wreck:w,large:false};
    chains.queue(entry);
    WRECK3.plume(wp,'fire',1.76,1.19);
    WRECK3.scatter(wp,'fire',10,1.1);
    TideFire.light(wp,18,w.ratCrash);
    if(cause!=='boom')addText(w.x*TILE,w.z*TILE-32,'起火了！要炸了！','#ff9a42',17);
    if(w.scope==='street')Response3.obstruction({...wp,fire:true,wreck:w});
    return true;
  }
  function bashParkedWreck(w){
    if(w.towed||w.tow)return false;
    const wp={x:w.x,z:w.z,base:w.base,y:w.base+.45,scope:w.scope};
    sfx.hitBreak();
    WRECK3.joltCarWreck(w);
    G.shake=Math.max(G.shake,.28);G.shakeT=.07;
    if(w.exploded){
      WRECK3.scatter(wp,'metal',6,.85);
      return true;
    }
    if(w.burning>0 && w.delayEntry){
      w.delayEntry.delay=Math.max(.35,w.delayEntry.delay-.45);
      w.burning=w.delayEntry.delay;
      WRECK3.scatter(wp,'fire',8,1.0);
      addText(w.x*TILE,w.z*TILE-32,'火势加大！','#ff8a42',13);
      return true;
    }
    w.bashHits=(w.bashHits||0)+1;
    WRECK3.scatter(wp,'glass',6,.88);
    if(w.fuelLeaking){
      addText(w.x*TILE,w.z*TILE-30,'油箱正在漏油！拉辣椒屎或引明火即可点燃！','#ffae5c',13);
    }else{
      addText(w.x*TILE,w.z*TILE-30,'纯撞击引不燃！钻车底咬破油箱再拉辣椒屎！','#e0d2bc',13);
    }
    return true;
  }
  function hitParkedWreck(at,r){
    for(const w of parkedWrecks){
      if(wreckHit(w,at,r)){
        return bashParkedWreck(w);
      }
    }
    return false;
  }
  // 按车身实际长度、宽度、转向、所在桥面反查，不把车辆简化成车心上的一个点。
  function carsAt(p,r,fromRat,single=false,{source=null,cars,blast,amount=99}={}){
    if(p.scope!=='street'||G.inBuilding || G.floor || G.pursuit && !fromRat)return 0;
    let n=0;
    const y=p.base??p.y;
    if(cars!=='traffic'){
      n=CONTACT3.vehicles.impact(p,r,fromRat,single,source,blast,amount);
      if(single&&n)return n;
    }
    if(cars!=='traffic')for(const c of G.cars){
      if(c===source || c.dead || c.towed || c.tow || c.exploded || Math.abs((c.deckY||0)-y)>1.07)continue;
      if(!carOverPoint(c,p.x*TILE,p.z*TILE,r*TILE))continue;
      if(single){
        if(c.crashed){
          const cp={x:c.x/TILE,z:c.y/TILE,base:c.deckY||0,y:(c.deckY||0)+.45,scope:'street'};
          sfx.hitBreak();
          if(c.burning>0){
            c.burning=Math.max(.35,c.burning-.45);
            WRECK3.scatter(cp,'fire',8,1.0);
            addText(c.x,c.y-32,'火势加大！','#ff8a42',13);
            return 1;
          }
          const need=rat.hero==='capybara'?3:5;
          c.bashHits=(c.bashHits||0)+1;
          WRECK3.scatter(cp,c.bashHits>=need-1?'fire':'glass',7,.92);
          if(c.bashHits>=need){
            c.ratCrash=!!(c.ratCrash||fromRat);
            const root=Evidence.active||Evidence.of(c)||Evidence.begin('impact','砸车引燃',c,{x:cp.x,z:cp.z});
            Evidence.attach(c,root);
            Evidence.within(root,igniteCar,c,'impact');
          }else{
            addText(c.x,c.y-30,'再撞 '+(need-c.bashHits)+' 次引燃','#ffbe76',13);
          }
          return 1;
        }
        c.ratCrash=!!(c.ratCrash||fromRat);
        if(c.speed<4.8*TILE){
          c.speed*=.22;sfx.horn();addText(c.x,c.y-34,'叭！急刹！','#ffe0a0',14);
        }else{
          const side=Math.random()<.5?-1:1;
          c.slipT=clamp(.82+(c.speed/TILE-4.8)*.15,.85,CFG.car.slipTime);
          c.slipA=Math.atan2(DIRV[c.dir][1],DIRV[c.dir][0])+side*rnd(.55,1.02);
          c.ratIncidentUntil=G.t+c.slipT+.35;
          sfx.carSkid();addText(c.x,c.y-42,'急刹打滑！','#ffd67a',16);
        }
        return 1;
      }
      c.ratCrash=!!(c.ratCrash||fromRat);crashCar(c,'boom');
      n++;
    }
    trafficHit(p,r,(c,mesh)=>{
      if((single&&n)||source&&c.effect===source)return;
      if(single){
        if(TrafficContact.nudgeTraffic(c,mesh,fromRat))n++;
      }else{
        if(TrafficContact.crashTraffic(c,mesh,fromRat,'boom'))n++;
      }
    });
    return n;
  }

  function wreckHit(w,p,r){
    if(w.tow||w.towed||w.scope!==p.scope)return false;
    const pose=w.rest;
    if(!CONTACT3.carHit(p.x-pose.x,p.z-pose.z,w.len,w.wid,pose.yaw,r))return false;
    return Math.abs(VehicleSupport.top(pose,p.x,p.z,0)-(p.base??p.y))<=1.15;
  }
  function trafficHit(p,r,hit){
    CL3.impactCars(p.x,p.base??p.y,p.z,r+6,(c,mesh)=>{
      if(c.effect?.exploded)return;
      if(CONTACT3.carHit(p.x-c.x,p.z-c.z,mesh.len*c.scale,mesh.wid*c.scale,c.yaw+(c.effect?.skid||0),r))hit(c,mesh);
    });
  }
  function heated(body,heat,traffic=false){
    const limit=traffic&&(body.kind==='ambulance'||body.kind==='fuelTruck')?1.8:
      traffic&&body.kind==='fireTruck'?4.5:3;
    const state=heatVehicle(body,heat,limit,traffic?limit*.46:1.4);
    if(state!=='smoke')return state;
    const at=body.parkedWreck?body.rest:{x:body.x/TILE,y:body.deckY??0,z:body.y/TILE};
    WRECK3.scatter({x:at.x,z:at.z,base:at.y,y:at.y+.48,scope:body.scope??'street'},'fire',3,.7);
    return false;
  }
  function heatCars(p,r,fromRat,heat=1.35,stalledOnly=false){
    if(G.pursuit&&!fromRat)return 0;
    let n=0;
    for(const w of parkedWrecks){
      if(!w.exploded&&wreckHit(w,p,r)&&heated(w,heat)&&igniteParkedWreck(w,fromRat,'fire'))n++;
    }
    if(p.scope!=='street'||G.inBuilding||G.floor)return n;
    for(const c of G.cars){
      if(c.dead||c.exploded||c.tow||c.towed||Math.abs((c.deckY||0)-(p.base??p.y))>1.07)continue;
      if(stalledOnly&&!c.crashed&&c.speed>2.2*TILE)continue;
      if(!carOverPoint(c,p.x*TILE,p.z*TILE,r*TILE)||!heated(c,heat))continue;
      c.ratCrash ||= fromRat;
      crashCar(c,'fire');n++;
    }
    trafficHit(p,r,(c,mesh)=>{
      if(stalledOnly&&!c.effect?.crashed&&c.speed>2.2)return;
      const body=c.effect??=TrafficContact.vehicleBody(c,mesh);
      if(heated(body,heat,true)&&TrafficContact.crashTraffic(c,mesh,fromRat,'fire'))n++;
    });
    return n;
  }
  function douseVehicles(x,base,z,r,scope='street'){
    let out=chains.extinguish(x,base,z,r,scope);
    if(scope==='street'){
      for(const c of G.cars){
        if(!(c.burning>0) || c.exploded || Math.abs((c.deckY||0)-base)>1.15)continue;
        if(Math.hypot(c.x/TILE-x,c.y/TILE-z)<=r+1.5 && extinguishCar(c))out++;
      }
      CL3.impactCars(x,base,z,r+6,(c,mesh)=>{
        if(!mesh || !(c.effect?.burning>0) || c.effect.exploded)return;
        if(Math.hypot(c.x-x,c.z-z)<=r+1.8 && extinguishCar(c.effect))out++;
      });
    }
    return out;
  }
  function trafficFx(c,explode,burning=true,blastR=null){
    const p={x:c.x/TILE,z:c.y/TILE,base:c.deckY||0,y:(c.deckY||0)+.49,scope:'street',fromRat:!!c.ratCrash};
    WRECK3.scatter(p,explode?'fire':'glass',explode?35:17,1.58);
    WRECK3.plume(p,explode||burning?'fire':'dust',explode?1.95:burning?1.95:1.35,explode?1.6:burning?.85:1.1);
    if(explode){
      const vr=blastR??4.9;
      WRECK3.carBlast(p,vr,trafficWreckPose(c));
      WRECK3.scar(p,'blast');
      CL3.markHazard(p.x,p.z,Math.max(5.4,vr*1.15),p.base);
    }else{
      CL3.markHazard(p.x,p.z,3.8,p.base);
    }
    return p;
  }
  function update(elapsed,scope){
    for(let i=parkedWrecks.length-1;i>=0;i--){
      const w=parkedWrecks[i];
      if(w.towed){parkedWrecks.splice(i,1);continue;}
      w.age+=elapsed;
      if(w.tow||w.scope!==scope)continue;
      w.smokeTick-=elapsed;
      if(w.smokeTick>0)continue;
      if(w.burning>0){
        w.smokeTick=.72;
        WRECK3.plume({x:w.x,z:w.z,base:w.base,y:w.base+.52,scope:w.scope},'fire',1.05,1.02);
      }else if(!w.exploded && !w.extinguished && w.age<14){
        w.smokeTick=1.65;
        WRECK3.plume({x:w.x,z:w.z,base:w.base,y:w.base+.48,scope:w.scope},'dust',1.35,.82);
      }else w.smokeTick=2.0;
    }
  }
  return {update,parkedWrecks,extractCarPose,spawnParkedWreck,serviceWreck,igniteParkedWreck,
    hitParkedWreck,bashParkedWreck,wreckHit,trafficHit,carsAt,heatCars,douseVehicles,trafficFx};
}
