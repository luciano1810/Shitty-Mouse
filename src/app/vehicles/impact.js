/* 失控车辆与脱轨列车在脱离原流向后仍保留真实三维车体模型。
   列车支持车钩牵引折叠、撞破高架防撞胸墙与接触网、悬臂绕桥缘俯冲倾覆、
   砸穿下层高架桥面、刨裂街面沥青弹坑，并在落地后保留倾覆的三维车厢残骸。 */
const CITYIMPACT=(function(){
  'use strict';
  const newStats=()=>({cars:0,derailed:0,overEdge:0,landings:0,splashes:0,street:0,facades:0,guards:0,
      secondary:0,parapets:0,couplerSnaps:0,deckPierces:0,droppedCars:0});
  let city,root,impactFx,time=0,stats=newStats(),focus=null,follow=false,blend=0;
  const bodies=[],couplers=[],restingTrains=[],wrecks=[],undo=[];
  const {place,hull,carModel}=ImpactModels;
  const models=new WeakMap();
  const retire=b=>ImpactModels.retire(models.get(b),b.train);
  const near=p=>Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<78;
  const trainVisible=p=>WorldManager.streetVisible()&&(Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<148||CL3.inView(p.x,p.z,p.y));
  const view=impactEffects(near);
  const scatter=(...args)=>view.scatter(time,...args);
  const render=(part,smoke,debris)=>view.render(time,wrecks,part,smoke,debris);
  const {simulate,stepCouplers,pose}=impactMotion({
    scatter,effects:WRECK3,impactCars,street,facade,guard,ground,land,roofImpact,
    deckBelow:CITYDECK.below,
    buildingAt(x,z){
      const b=city.buildingAt(x,z);
      return b&&!CITYBREACH.ruined(b.id)?b:null;
    },
    gapAt:(line,d)=>BAYTRACK.gapAt(line,d),
    breachEdge:(...args)=>BAYTRACK.breachEdge(...args)
  });
  function build(env,boom){
    city=env.city;root=env.root;impactFx=boom;
  }
  function blast(p,body){
    const train=body.train;
    const roll=train?CITYDAMAGE.blastRoll(5.6,1.82,1.70,1.98):CITYDAMAGE.blastRoll(5.1,1.66,1.54,1.82);
    const at={...p,scope:'street',y:p.base+(train ? .68 : .44)};
    if(train){at.shockRadius=12*roll.scale;at.shockPower=4.8*roll.scale;}
    const visualR=train?roll.r*.96:Math.max(4.3*.92,roll.r*.95);
    WRECK3.carBlast(at,visualR,train?null:{
      kind:body.asset?.kind,yaw:body.yaw,len:body.length,wid:body.width
    });
    if(!train){
      CITYDAMAGE.detonate(at,roll.r,roll.power,{ratCrash:!!p.fromRat});
    }else{
      RoadDamage.blast(at,roll.r,roll.power);
      TideFire.burstAt(at,3.6*roll.scale,!!p.fromRat);
    }
    impactFx(p,train);
  }
  function reset(){
    for(const b of bodies){
      CONTACT3.vehicles.detach(b);
      retire(b);
    }
    for(const b of restingTrains){
      models.get(b).visible=false;
      CONTACT3.vehicles.detach(b);
    }
    view.reset();
    for(let i=undo.length-1;i>=0;i--)undo[i]();
    undo.length=bodies.length=couplers.length=restingTrains.length=wrecks.length=0;
    time=blend=0;focus=null;follow=false;
    stats=newStats();
  }
  function cut(a){
    const {attr,first,end}=a,source=attr.array.slice(first,end);
    attr.array.fill(0,first,end);attr.needsUpdate=true;
    undo.push(()=>{attr.array.set(source,first);attr.needsUpdate=true;});
  }
  function breakPart(item){
    item.broken=true;
    undo.push(()=>{item.broken=false;});
  }
  function guard(x,y,z,r,fromRat,indirect=true){
    const n=CR3.breakBarrier(x,y,z,r,a=>{breakPart(a);cut(a);});
    if(n){
      stats.guards+=n;
      CITYDAMAGE.record('crashBarrier',{x,y,z},indirect,fromRat);
      scatter({x,y:y+.68,z},'#879297',9,1);
    }
    return n;
  }
  function street(p,r,fromRat){
    stats.street+=CITYDAMAGE.area({...p,scope:'street'},r,fromRat,{cars:false});
  }
  function facade(p,r,fromRat){
    const damage=CITYBREACH.impact(p,r,fromRat,r>2?3:1);
    if(damage){
      stats.facades+=damage;
      scatter(p,'#abcfda',18,1.08);
    }
    return damage>0;
  }
  function watch(b,customLabel){
    if(!near(b.p))return;
    focus={b,until:time+6.2};follow=false;
    const label=customLabel||(b.train?(b.intoGap?'列车坠入断桥':'列车冲下高架'):'车辆冲出护栏');
    CITY_NEWS.breaking(label,'点按新闻横幅切换跟随视角',{
      topic:b.train?'train':'carCrashes',
      canFollow:()=>focus?.b===b && time<focus.until && !G.over && !G3.paused,
      follow(liveItem){
        if(focus?.b!==b || time>=focus.until || G.over || G3.paused)return;
        follow=!follow;
        if(liveItem)liveItem.sub=follow?'正在跟随现场画面 · 点按返回':'点按新闻横幅切换跟随视角';
      }
    });
  }
  function start(b,model){
    models.set(b,model);
    Evidence.attach(b,Evidence.active||b.asset);
    b.age=0;b.air=0;b.y0=b.p.y;b.vy=b.vy??0;
    b.roll=b.roll??0;b.pitch=b.pitch??0;
    b.rollRate=b.rollRate??0;b.pitchRate=b.pitchRate??0;b.yawRate=b.yawRate??0;
    b.rest=0;b.scrapeTick=0;
    model.visible=true;bodies.push(b);
  }
  // 失去路面支撑时将同一辆车交给坠落模拟。先取原模型与事故来源，再释放车流名额。
  function launchCar(car,mesh,asset,motion){
    const b={p:{x:car.x,y:car.y,z:car.z},asset:asset||{claimAsset:car.claimAsset,kind:car.type},
      train:false,yaw:car.yaw,dir:1,delay:0,launch:0,
      color:'#'+car.colorHex.toString(16).padStart(6,'0'),length:mesh.len*car.scale,width:mesh.wid*car.scale,
      ...motion};
    start(b,carModel(root,car,mesh));
    if(b.airborne&&car.effect)car.effect.lost=true;
    car.active=false;car.drop=0;car.effect=null;
    stats.cars++;
    return b;
  }
  function skid(car,mesh,body){
    if(G.pursuit && !playerSkid(body))return false;
    if(!root || !car.highway || car.y<2.6 || car.speed<6 || bodies.length>18)return false;
    const ux=Math.sin(car.yaw),uz=Math.cos(car.yaw);
    const angle=body.slipAngle;
    const lateral=car.speed*Math.sin(angle),forward=car.speed*Math.cos(angle);
    const vx=ux*forward-uz*lateral,vz=uz*forward+ux*lateral;
    let t=0,edge;
    for(;t<=.83;t+=.026){
      const x=car.x+vx*t,z=car.z+vz*t;
      const d=CITYDECK.below(x,z,car.y+1.32);
      if(!d || d.y<car.y-1.34)break;
      edge={x,y:d.y,z};
    }
    if(!edge || t>.83 || Math.abs(lateral)<4.9)return false;
    const b=launchCar(car,mesh,body,{vx,vz,edge,fromRat:body.ratIncidentUntil>G.t,
      yawRate:-angle/Math.max(.18,t),side:Math.sign(angle)||1,launch:t});
    watch(b);
    return true;
  }
  // 高架桥面或跨海桥被炸出断口时，落入缺口的车流以真实俯冲姿态坠向桥下街道或海面。
  function dropCar(car,mesh,hole){
    if(!root||!mesh||!car.active||bodies.length>20)return false;
    const ux=Math.sin(car.yaw),uz=Math.cos(car.yaw);
    const spd=Math.max(2.6,car.speed||0);
    const fromRat=!!(car.effect?.ratIncidentUntil>G.t||Evidence.active);
    const side=(car.x-(hole?.x??car.x))*(hole?.dz??0)-(car.z-(hole?.z??car.z))*(hole?.dx??1)>=0?1:-1;
    launchCar(car,mesh,car.effect,{vx:ux*spd,vz:uz*spd,vy:-.85,fromRat,side,
      droppedGap:true,airborne:true,yawRate:side*.32,pitch:.14});
    stats.droppedCars++;
    return true;
  }
  // 滨海海堤护栏破口：失控车辆从海堤缺口直冲入海，溅起大水花并沉没。
  function plungeSea(car,mesh,body,gap){
    if(!root||!mesh||!car.active||bodies.length>20)return false;
    const ux=gap?gap.seaX:Math.sin(car.yaw),uz=gap?gap.seaZ:Math.cos(car.yaw);
    const spd=Math.max(5.5,car.speed||6.5);
    const fromRat=!!(body?.ratCrash||body?.ratIncidentUntil>G.t||Evidence.active);
    const b=launchCar(car,mesh,body,{p:{x:car.x,y:Math.max(.35,car.y+.25),z:car.z},
      vx:ux*spd,vz:uz*spd,vy:1.35,fromRat,side:1,droppedGap:true,airborne:true,yawRate:.45,pitch:.18});
    watch(b,'冲破海堤坠海');
    return true;
  }

  function derail(t,f,opts={}){
    const intoGap=!!opts.intoGap;
    const elevated=(f.p.y>=2.45 && !f.line.underground) || intoGap;
    const platform=!intoGap && t.line.stations.some(st=>Math.abs(st.s-f.d)<20);
    const order=t.dir>0?t.cars:t.cars.slice().reverse();
    const side=f.lane||1,dir=t.dir||1;
    const rawSpeed=Math.max(t.speed||0,(f.entrySpeed||0)*.92);
    const initialSpeed=Math.min(19.5,Math.max(intoGap?7.5:4.8,rawSpeed||9.5));
    const trainBodies=[];
    for(const [i,car] of order.entries()){
      const model=TrainModels.leaveTrack(car,undo);
      const q=car.position,dx=Math.cos(car.rotation.y),dz=-Math.sin(car.rotation.y);
      const fwd=initialSpeed*(1-.075*i)*dir;
      const flying=intoGap || (elevated && !platform && initialSpeed>(i===0?2.0:2.8));
      // 保留合理的前冲动量，横向按 22°~30° 斜向犁向防撞胸墙；断桥坠落则直冲缺口并伴随车钩交错折叠。
      const buckle=(i%2?-1:1);
      const latSpeed=intoGap
        ? buckle*(.75+.45*i)
        : flying
          ? side*clamp(initialSpeed*(.46-.045*i),4.6-.35*i,7.1)
          : side*(1.15+.32*i);
      const carS=t.s+(dir>0?1-i:i-1)*RailSection.profile.spacing;
      const b={
        p:{x:q.x,y:q.y,z:q.z},
        x0:q.x,z0:q.z,nx:-dz,nz:dx,carIndex:i,mileage:carS,
        train:true,car,intoGap,gap:opts.gap||f.intoGap||null,
        fromRat:opts.fromRat??true,color:f.line.color,
        side,dir,
        length:RailSection.carriage.length,width:RailSection.carriage.width,
        yaw:car.rotation.y,
        yawRate:intoGap?-buckle*dir*(.22+.12*i):-side*dir*(flying?.44-.07*i:.28),
        delay:intoGap?i*.16:i*.09,
        flying,airborne:false,parapetBroken:intoGap,latMoved:0,
        launch:flying?(intoGap?.04+i*.19:.95):Infinity,
        vx:fwd*dx-dz*latSpeed,
        vz:fwd*dz+dx*latSpeed,
        vy:0,
        roll:car.rotation.x,
        pitch:-car.rotation.z*dir,
        rollRate:intoGap?buckle*(.42+.18*i):side*.24,
        pitchRate:intoGap?(i===0?1.15:.58):0,
        station:platform,line:t.line
      };
      start(b,model);
      trainBodies.push(b);
      stats.derailed++;
      if(flying){
        stats.overEdge++;
        if(i===0)watch(b,intoGap?'列车坠入断桥':'列车冲下高架');
      }
    }
    // 相邻车厢建立弹塑性车钩连接：前车坠出桥缘时拉拽后车车头偏转俯冲，过载或撞墙后扯断并爆出金属火花。
    for(let i=1;i<trainBodies.length;i++){
      couplers.push({lead:trainBodies[i-1],follow:trainBodies[i],snapped:false});
    }
  }
  function ground(p){
    const deck=CITYDECK.below(p.x,p.z,p.y+.32);
    const wet=RoadDamage.sea(p.x,p.z);
    const h=wet?-.48:VehicleRoad.street(p.x,p.z);
    if(deck && deck.y>h+.12)return {y:deck.y,deck:true,deckInfo:deck};
    return {y:h,wet};
  }
  function wreckCar(fromRat,asset,at,indirect=false){
    G.carCrashes++;Assignments.tick('carcrash',1);
    if(fromRat)Claims.record('carCrashes',null,{indirect,asset,at});
  }
  function registerWreck(p,yaw,kind,len,wid){
    const wreck={x:p.x,z:p.z,base:p.y,scope:'street',kind,len,wid,yaw,exploded:true};
    WRECK3.parkCarWreck(wreck,true);
    Response3.obstruction({...p,base:p.y,scope:'street',wreck});
    wrecks.push({wreck});
  }
  function markTrainHazard(p,yaw,len,wid){
    if(p.y>2.0)return;
    const dx=Math.cos(yaw),dz=-Math.sin(yaw);
    const off=Math.max(2.9,len*.42);
    const rMid=Math.max(3.2,wid*.5+2.0);
    const rEnd=Math.max(2.8,wid*.5+1.7);
    CL3.markHazard(p.x,p.z,rMid,p.y);
    CL3.markHazard(p.x+dx*off,p.z+dz*off,rEnd,p.y);
    CL3.markHazard(p.x-dx*off,p.z-dz*off,rEnd,p.y);
  }
  function secondaryCar(c,mesh,fromRat){
    if(!c.active||c.effect?.exploded)return;
    const p={x:c.x,y:c.y,z:c.z};
    if(!c.effect?.crashed)wreckCar(fromRat,c.claimAsset,p,true);
    if(c.effect)c.effect.lost=true;
    c.active=false;c.effect=null;stats.secondary++;
    registerWreck(p,c.yaw,c.type,mesh.len*c.scale,mesh.wid*c.scale);
    blast({...p,base:p.y,fromRat},{asset:c.claimAsset,yaw:c.yaw,length:mesh.len*c.scale,width:mesh.wid*c.scale});
    scatter(p,'#5c6369',9,1);
  }
  function impactCars(x,y,z,r,fromRat){
    CL3.impactCars(x,y,z,r,(c,mesh)=>secondaryCar(c,mesh,fromRat));
  }
  function syncPose(b){
    const q=pose(b);
    place(models.get(b),q);
    if(b.train){
      const {position,rotation}=b.car;
      position.x=q.x;position.y=q.y;position.z=q.z;
      rotation.x=-q.slope;rotation.y=q.yaw;rotation.z=q.roll;
    }
    if(b.surface)b.revision=RoadCuts.revision;
    if(b.train){
      if(b.surface||b._done)b.contact=CONTACT3.vehicles.overturned(b,q);
      else if(b.contact){
        CONTACT3.vehicles.detach(b);
        b.contact=null;
      }
    }
  }
  function settle(b){
    b.points=hull(models.get(b));
    const baseSurface=b.onBuilding?()=>b.p.y:VehicleRoad.surface({...b.p,base:b.p.y});
    b.surface=(u,v)=>{
      let h=baseSurface(u,v);
      if(b.train)for(const other of restingTrains){
        // 只有先落定的车厢能托住后来的车厢，坑底变化时也不能反向托举。
        if(other===b)break;
        const box=other.contact;
        if(!other.surface||box.high<=h||ContactMath.distanceSq(box,u,v)>0)continue;
        const dy=box.low-box.high;
        const t=ContactMath.ray(box,u,box.high,v,0,dy,0,0);
        if(t!==Infinity)h=Math.max(h,box.high+dy*t);
      }
      return h;
    };
  }
  function roofImpact(b){
    const p=b.p;
    b.onBuilding=city.buildingAt(p.x,p.z);
    b.onDeck=false;
    facade(p,b.train?3.1:1.65,b.fromRat);
    if(!b.train)wreckCar(b.fromRat,b.asset,p);
    scatter(p,'#a7a396',16,1.15);
    blast({...p,base:p.y,fromRat:b.fromRat},b);
    if(b.train)TrainModels.impact(b.car,.32*b.side);
    settle(b);
    stats.landings++;
  }
  function land(b,floor){
    const p=b.p;
    // 28 吨高架列车从高处直接砸在下层城市高架桥面上时，直接砸塌下层高架桥面并携碎块继续坠向地面！
    if(b.train && floor.deck && b.y0-floor.y>2.5){
      RoadDamage.blast({x:p.x,y:floor.y+.38,z:p.z,base:floor.y,scope:'street',fromRat:b.fromRat},4.9,1.82);
      if(RoadDamage.gap(p.x,p.z,floor.y)){
        stats.deckPierces++;
        street({...p,y:floor.y},2.6,b.fromRat);
        impactCars(p.x,floor.y,p.z,3.1,b.fromRat);
        scatter({x:p.x,y:floor.y+.25,z:p.z},'#8b9296',22,1.55);
        b.vy*=.58;b.vx*=.78;b.vz*=.78;
        b.rollRate+=b.side*.95;
        return;
      }
    }
    p.y=floor.y;
    b.onDeck=!!floor.deck;
    b.onBuilding=null;
    if(!b.train)wreckCar(b.fromRat,b.asset,p);
    if(floor.wet){
      stats.splashes++;scatter(p,'#b3e5ea',42,1.55,true);b.wet=true;
      WRECK3.plume({x:p.x,y:0,z:p.z,base:-.45,scope:'street'},'water',1.6,2.3);
      if(near(p))sfx.blast({x:p.x*TILE,y:p.z*TILE});
      return;
    }
    stats.landings++;
    if(!b.train){
      G.carExplodes=(G.carExplodes||0)+1;
      Assignments.tick('carexplode',1);
    }
    const r=b.train?3.15:1.47;
    blast({...p,base:p.y,fromRat:b.fromRat},b);
    p.y=RoadDamage.height(p.x,p.z,floor.y);
    street(p,r,b.fromRat);
    if(floor.deck)guard(p.x,p.y,p.z,r,b.fromRat);
    else facade({...p,y:p.y+.95},r,b.fromRat);
    impactCars(p.x,p.y,p.z,r+.6,b.fromRat);
    if(b.train){
      // 触地瞬间车门受挤压变形半开，转向架碎件飞散，保留翻滚倾角进入犁地滑行。
      TrainModels.impact(b.car,.38*b.side);
      b.rest=1.18;
      b.vx*=.46;b.vz*=.46;
      b.targetRoll=clamp(b.roll+(Math.abs(b.roll)<.38?b.side*.52:b.side*.18),-1.48,1.48);
      WRECK3.scar({...p,base:p.y,scope:'street'},'metal');
      if(!floor.deck)markTrainHazard(p,b.yaw,b.length,b.width);
      scatter(p,b.color,22,1.48);
      scatter(p,'#474d54',16,1.32);
    }else{
      b.rest=.82;b.vx*=.33;b.vz*=.33;
      scatter(p,b.color,15,1.31);
    }
    settle(b);
  }
  function update(dt){
    time+=dt;
    const nSteps=Math.max(1,Math.ceil(dt/.016));
    const subDt=dt/nSteps;
    for(let step=0;step<nSteps;step++){
      stepCouplers(subDt,bodies,couplers,stats);
      for(let i=bodies.length-1;i>=0;i--){
        const b=bodies[i];
        if(b._done)continue;
        const done=Evidence.within(b,simulate,b,subDt,stats);
        if(done)b._done=true;
      }
    }
    for(let i=bodies.length-1;i>=0;i--){
      const b=bodies[i],m=models.get(b),p=b.p;
      syncPose(b);
      m.visible=b.train?trainVisible(p):near(p);
      if(!b._done)continue;
      if(!b.wet){
        if(b.train){
          // 保留真实三维列车车厢残骸倾卧在路面弹坑中，并登记道路事故响应与冒烟残骸批次。
          if(b.flying&&p.y<2.5)Response3.obstruction({...p,base:p.y,scope:'street'});
          markTrainHazard(p,b.yaw,b.length,b.width);
          restingTrains.push(b);
          b.spin=.18*b.side;
          wrecks.push(b);
          WRECK3.plume({x:p.x,y:p.y+1.05,z:p.z,base:p.y,scope:'street'},'wreck',16,1.75);
        }else{
          registerWreck(p,b.yaw,b.asset?.kind||'sedan',b.length,b.width);
          WRECK3.plume({x:p.x,y:p.y+.49,z:p.z,base:p.y,scope:'street'},'wreck',10,1);
          retire(b);
        }
      }else{
        retire(b);
      }
      bodies.splice(i,1);
    }
    // 按落地顺序更新底层支撑，再更新压在其上的车厢。
    let supportLost=false;
    for(let i=0;i<restingTrains.length;){
      const b=restingTrains[i];
      const {x,y,z}=b.p,roof=b.onBuilding;
      const roofGone=roof&&(CITYBREACH.ruined(roof.id)||BuildingDamage.roofMissing(roof,x,z));
      const deckGone=b.onDeck&&RoadCuts.gap(x,z,y);
      if(roofGone||deckGone){
        restingTrains.splice(i,1);
        supportLost=true;
        const marker=wrecks.indexOf(b);
        if(marker>=0)wrecks.splice(marker,1);
        b._done=false;b.rest=0;b.airborne=true;b.surface=null;
        // 静止车体失去支撑时从当前位置自由落下，不恢复触顶前的冲量。
        b.vx=b.vz=b.pitchRate=b.rollRate=b.yawRate=0;
        b.onBuilding=null;b.onDeck=false;b.vy=0;b.wall=!!roofGone;
        CONTACT3.vehicles.detach(b);b.contact=null;
        bodies.push(b);
        continue;
      }
      models.get(b).visible=trainVisible(b.p);
      if(b.surface&&(supportLost||b.revision!==RoadCuts.revision)){
        if(!b.onDeck&&!b.onBuilding)b.p.y=VehicleRoad.street(x,z);
        syncPose(b);
      }
      i++;
    }
    for(let i=wrecks.length-1;i>=0;i--)
      if(wrecks[i].wreck?.towed)
        wrecks.splice(i,1);
    // Only train smoke markers can age out independently of towing.
    if(wrecks.length>56){
      const marker=wrecks.findIndex(w=>w.train);
      if(marker>=0)wrecks.splice(marker,1);
    }
    if(focus && time>=focus.until && blend<.01)focus=null;
  }
  function camera(cam,dt){
    if(!focus || !cam)return;
    const target=follow && time<focus.until && !G.inBuilding && !G.over?1:0;
    blend+=(target-blend)*(1-Math.exp(-dt*10));
    if(blend<.01)return;
    view.frame(focus.b,blend,cam);
  }
  return {build,reset,derail,skid,dropCar,plungeSea,guard,update,render,camera,follow:on=>{follow=on;},
    stats:()=>({...stats,airborne:bodies.filter(b=>b.air&&!b.rest).length,
      restingTrains:restingTrains.length,couplers:couplers.length,wrecks:wrecks.length,active:bodies.length})};
})();
