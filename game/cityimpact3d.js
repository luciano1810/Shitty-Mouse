/* 失控车辆与脱轨列车在脱离原流向后仍保留真实三维车体模型。
   列车支持车钩牵引折叠、撞破高架防撞胸墙与接触网、悬臂绕桥缘俯冲倾覆、
   砸穿下层高架桥面、刨裂街面沥青弹坑，并在落地后保留倾覆的三维车厢残骸。 */
const CITYIMPACT=(function(){
  'use strict';
  const newStats=()=>({cars:0,derailed:0,overEdge:0,landings:0,splashes:0,street:0,facades:0,guards:0,
      secondary:0,parapets:0,couplerSnaps:0,deckPierces:0,droppedCars:0});
  let city,root,impactFx,time=0,stats=newStats(),focus=null,follow=false,blend=0;
  const bodies=[],couplers=[],restingTrains=[],wrecks=[],chips=[],undo=[];
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  const near=p=>typeof rat==='undefined'||Math.hypot(p.x-rat.x/40,p.z-rat.y/40)<78;
  const trainVisible=p=>typeof rat==='undefined'||Math.hypot(p.x-rat.x/40,p.z-rat.y/40)<148||!!(typeof CL3!=='undefined'&&CL3.inView?.(p.x,p.z,p.y));
  function build(env,boom){
    city=env.city||city||CITY3D;root=env.root;impactFx=boom;
  }
  function blast(p,body){
    const train=body.train;
    const at={...p,scope:'street',y:p.base+(train?.68:.44)};
    const roll=typeof CITYDAMAGE!=='undefined'&&CITYDAMAGE.blastRoll
      ?(train?CITYDAMAGE.blastRoll(5.6,1.82,1.70,1.98):CITYDAMAGE.blastRoll(5.1,1.66,1.54,1.82))
      :{r:train?5.6:5.1,power:train?1.82:1.66,scale:1};
    const visualR=train?roll.r*.96:Math.max(4.3*.92,roll.r*.95);
    WRECK3.carBlast(at,visualR,train?null:{
      kind:body.asset?.kind,yaw:body.model?.rotation.y??body.yaw,len:body.length,wid:body.width
    });
    if(!train){
      CITYDAMAGE.detonate(at,roll.r,roll.power,{ratCrash:!!p.fromRat});
    }else{
      if(typeof RoadDamage!=='undefined')RoadDamage.blast(at,roll.r,roll.power);
      if(typeof TideFire!=='undefined')TideFire.burstAt(at,3.6*roll.scale,!!p.fromRat);
      TideDynamics.emit('blast',{...at,shockRadius:12*roll.scale},26,4.8*roll.scale);
    }
    impactFx?.(p,train);
  }
  function retire(b){
    if(!b.train){
      b.model.visible=false;
      root?.remove(b.model);
      for(const m of b.model.children)m.dispose?.();
    }else{
      b.model.visible=false;
    }
  }
  function reset(){
    for(const b of bodies)retire(b);
    for(const r of restingTrains)r.model.visible=false;
    for(let i=undo.length-1;i>=0;i--)undo[i]();
    undo.length=bodies.length=couplers.length=restingTrains.length=wrecks.length=chips.length=0;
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
    if(typeof CR3==='undefined'||!CR3.breakBarrier)return 0;
    const n=CR3.breakBarrier(x,y,z,r,a=>{breakPart(a);cut(a);});
    if(n){
      stats.guards+=n;
      CITYDAMAGE.record('crashBarrier',{x,y,z},indirect,fromRat);
      scatter({x,y:y+.68,z},'#879297',9,1);
    }
    return n;
  }
  function scatter(p,col,count,force,water=false){
    for(let j=0;j<count;j++){
      const a=2.4*j+time*6,v=(.76+(j%7)*.5)*force;
      chips.push({x:p.x,y:p.y,z:p.z,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:(2.2+j%6)*force,
        size:water?.11:.035+(j%4)*.036,c:col,spin:j*1.71,water,at:time});
    }
    if(chips.length>420)chips.splice(0,chips.length-420);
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
    if(typeof CITY_NEWS==='undefined'||!CITY_NEWS.breaking)return;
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
  function syncPose(b){
    const m=b.model,p=b.p,c=b.train?1.13:.4;
    // 列车局部 +X 始终沿线路里程 +s，局部 +Z 始终朝横向 +lane 侧：
    // 绕局部 X 轴按 b.side 符号向外侧翻滚，绕局部 Z 轴按 -b.pitch*b.dir 始终向车头方向俯冲。
    if(b.train){
      m.rotation.set(b.roll,b.yaw,-b.pitch*b.dir,'YXZ');
    }else{
      m.rotation.set(b.pitch,b.yaw,b.roll,'YXZ');
    }
    const shift=new THREE.Vector3(0,c,0).applyQuaternion(m.quaternion);
    m.position.set(p.x-shift.x,p.y+c-shift.y,p.z-shift.z);
  }
  function start(b){
    if(typeof Evidence!=='undefined')Evidence.attach(b,Evidence.active||b.asset);
    b.age=0;b.air=0;b.y0=b.p.y;b.vy=b.vy??0;
    b.roll=b.roll??0;b.pitch=b.pitch??0;
    b.rollRate=b.rollRate??0;b.pitchRate=b.pitchRate??0;b.yawRate=b.yawRate??0;
    b.rest=0;b.scrapeTick=0;
    b.model.visible=true;bodies.push(b);
  }
  // 车道朝向在 Z 轴。保留涂装和车轮，不再由道路跟驰逻辑写回原车坐标。
  function carModel(car,mesh){
    const group=new THREE.Group();
    for(const src of [mesh.paintMesh,mesh.trimMesh,mesh.lightMesh]){
      const obj=new THREE.InstancedMesh(src.geometry,src.material,1);
      obj.setMatrixAt(0,new THREE.Matrix4());obj.frustumCulled=false;
      if(src===mesh.paintMesh)obj.setColorAt(0,new THREE.Color(car.colorHex));
      group.add(obj);
    }
    const wheels=new THREE.InstancedMesh(RoadModels.roadWheel(),RoadModels.vehicleFinish(),mesh.wheel.axles.length*2);
    RoadModels.writeWheels(wheels,mesh.wheel,0,car.wheelRoll||0);
    wheels.frustumCulled=false;
    group.add(wheels);
    group.scale.setScalar(car.scale);root.add(group);
    group.position.set(car.x,car.y,car.z);group.rotation.y=car.yaw;
    group.name='impact:'+car.type;
    return group;
  }
  function skid(car,mesh,body){
    if(G.pursuit && !playerSkid(body))return false;
    if(!root || !car.highway || car.y<2.6 || car.speed<6 || bodies.length>18)return false;
    const ux=Math.sin(car.yaw),uz=Math.cos(car.yaw);
    const angle=body.slipA-Math.atan2(DIRV[body.dir][1],DIRV[body.dir][0]);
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
    const b={model:carModel(car,mesh),p:{x:car.x,y:car.y,z:car.z},vx,vz,edge,
      fromRat:body.ratIncidentUntil>G.t,asset:body,
      train:false,yaw:car.yaw,yawRate:-angle/Math.max(.18,t),flip:Math.sign(angle)||1,
      side:Math.sign(angle)||1,dir:1,delay:0,launch:t,
      color:'#'+car.colorHex.toString(16).padStart(6,'0'),length:mesh.len*car.scale,width:mesh.wid*car.scale};
    start(b);car.active=false;car.effect=null;stats.cars++;watch(b);
    return true;
  }
  // 高架桥面或跨海桥被炸出断口时，落入缺口的车流以真实俯冲姿态坠向桥下街道或海面。
  function dropCar(car,mesh,hole){
    if(!root||!mesh||!car.active||bodies.length>20)return false;
    const ux=Math.sin(car.yaw),uz=Math.cos(car.yaw);
    const spd=Math.max(2.6,car.speed||0);
    const fromRat=!!(car.effect?.ratIncidentUntil>G.t||Evidence?.active);
    const body=car.effect||{claimAsset:car.claimAsset,kind:car.type};
    const side=(car.x-(hole?.x??car.x))*(hole?.dz??0)-(car.z-(hole?.z??car.z))*(hole?.dx??1)>=0?1:-1;
    const b={model:carModel(car,mesh),p:{x:car.x,y:car.y,z:car.z},
      vx:ux*spd,vz:uz*spd,vy:-.85,fromRat,asset:body,
      train:false,droppedGap:true,yaw:car.yaw,yawRate:side*.32,
      flip:side,side,dir:1,delay:0,launch:0,airborne:true,
      pitch:.14,pitchRate:1.45,rollRate:side*1.35,
      color:'#'+car.colorHex.toString(16).padStart(6,'0'),length:mesh.len*car.scale,width:mesh.wid*car.scale};
    start(b);
    if(car.effect)car.effect.lost=true;
    car.active=false;car.drop=0;car.effect=null;
    stats.cars++;stats.droppedCars++;
    return true;
  }
  // 滨海海堤护栏破口：失控车辆从海堤缺口直冲入海，溅起大水花并沉没。
  function plungeSea(car,mesh,body,gap){
    if(!root||!mesh||!car.active||bodies.length>20)return false;
    const ux=gap?gap.seaX:Math.sin(car.yaw),uz=gap?gap.seaZ:Math.cos(car.yaw);
    const spd=Math.max(5.5,car.speed||6.5);
    const fromRat=!!(body?.ratCrash||body?.ratIncidentUntil>G.t||Evidence?.active);
    const b={model:carModel(car,mesh),p:{x:car.x,y:Math.max(.35,car.y+.25),z:car.z},
      vx:ux*spd,vz:uz*spd,vy:1.35,fromRat,asset:body||{claimAsset:car.claimAsset,kind:car.type},
      train:false,droppedGap:true,yaw:car.yaw,yawRate:.45,
      flip:1,side:1,dir:1,delay:0,launch:0,airborne:true,
      pitch:.18,pitchRate:1.6,rollRate:1.25,
      color:'#'+car.colorHex.toString(16).padStart(6,'0'),length:mesh.len*car.scale,width:mesh.wid*car.scale};
    start(b);
    if(car.effect)car.effect.lost=true;
    car.active=false;car.effect=null;
    stats.cars++;watch(b,'冲破海堤坠海');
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
    for(const [i,model] of order.entries()){
      const savedPos=model.position.clone(),savedRot=model.rotation.clone(),savedVis=model.visible;
      model.userData.derailed=true;
      undo.push(()=>{
        model.userData.derailed=false;
        model.position.copy(savedPos);
        model.rotation.copy(savedRot);
        model.visible=savedVis;
        model.userData.open?.(0);
      });
      const q=model.position,dx=Math.cos(model.rotation.y),dz=-Math.sin(model.rotation.y);
      const fwd=initialSpeed*(1-.075*i)*dir;
      const flying=intoGap || (elevated && !platform && initialSpeed>(i===0?2.0:2.8));
      // 保留合理的前冲动量，横向按 22°~30° 斜向犁向防撞胸墙；断桥坠落则直冲缺口并伴随车钩交错折叠。
      const buckle=(i%2?-1:1);
      const latSpeed=intoGap
        ? buckle*(.75+.45*i)
        : flying
          ? side*clamp(initialSpeed*(.46-.045*i),4.6-.35*i,7.1)
          : side*(1.15+.32*i);
      const carS=t.s+(dir>0?1-i:i-1)*7.24;
      const b={
        model,p:{x:q.x,y:q.y,z:q.z},
        x0:q.x,z0:q.z,nx:-dz,nz:dx,carIndex:i,mileage:carS,
        train:true,intoGap,gap:opts.gap||f.intoGap||null,
        fromRat:opts.fromRat??true,color:f.line.color,
        side,dir,flip:side,
        length:6.9,width:2.08,
        yaw:model.rotation.y,
        yawRate:intoGap?-buckle*dir*(.22+.12*i):-side*dir*(flying?.44-.07*i:.28),
        delay:intoGap?i*.16:i*.09,
        flying,airborne:false,parapetBroken:intoGap,latMoved:0,
        launch:flying?(intoGap?.04+i*.19:.95):Infinity,
        vx:fwd*dx-dz*latSpeed,
        vz:fwd*dz+dx*latSpeed,
        vy:0,
        roll:model.rotation.x,
        pitch:-model.rotation.z*dir,
        rollRate:intoGap?buckle*(.42+.18*i):side*.24,
        pitchRate:intoGap?(i===0?1.15:.58):0,
        station:platform,line:t.line
      };
      model.userData.open(0);
      start(b);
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

  function couplerPoint(b,front){
    const s=(front?1:-1)*b.dir*3.46;
    const cp=Math.cos(b.pitch),sp=Math.sin(b.pitch);
    const fx=Math.cos(b.yaw)*cp,fz=-Math.sin(b.yaw)*cp;
    return {x:b.p.x+fx*s,y:b.p.y+.62-(front?1:-1)*sp*3.46,z:b.p.z+fz*s};
  }
  function stepCouplers(dt){
    for(let i=couplers.length-1;i>=0;i--){
      const link=couplers[i],a=link.lead,b=link.follow;
      if(link.snapped||!bodies.includes(a)||!bodies.includes(b)){
        couplers.splice(i,1);continue;
      }
      if(b.age<=b.delay)continue;
      const tail=couplerPoint(a,false),nose=couplerPoint(b,true);
      const dx=tail.x-nose.x,dy=tail.y-nose.y,dz=tail.z-nose.z;
      const dist=Math.hypot(dx,dy,dz);
      if(dist>2.05||a.wall||b.wall||(a.rest>0&&!b.rest&&dist>1.35)){
        link.snapped=true;stats.couplerSnaps++;
        const mx=(tail.x+nose.x)*.5,my=(tail.y+nose.y)*.5,mz=(tail.z+nose.z)*.5;
        scatter({x:mx,y:my,z:mz},'#ffbe55',10,1.15);
        if(typeof WRECK3!=='undefined')
          WRECK3.scatter({x:mx,y:my,z:mz,base:Math.min(a.p.y,b.p.y),scope:'street'},'fire',10,1.25);
        couplers.splice(i,1);
        continue;
      }
      if(dist<.24)continue;
      const ux=dx/dist,uy=dy/dist,uz=dz/dist;
      const pull=Math.min(18,(dist-.24)*14.5)*dt;
      // 前车下坠和外偏通过车钩把后车车头拉向缺口，形成真实的折叠出轨轨迹。
      b.vx+=ux*pull*1.32;b.vz+=uz*pull*1.32;
      if(b.airborne||b.overhanging)b.vy+=uy*pull*1.15;
      a.vx-=ux*pull*.36;a.vz-=uz*pull*.36;
      const bFwdX=Math.cos(b.yaw)*b.dir,bFwdZ=-Math.sin(b.yaw)*b.dir;
      const cross=bFwdX*uz-bFwdZ*ux;
      b.yawRate=clamp(b.yawRate-cross*pull*2.4,-2.4,2.4);
      if(dy<-.18){
        b.pitchRate=clamp(b.pitchRate+(-dy)*pull*1.55,-1.2,2.1);
      }
    }
  }

  function ground(p){
    const deck=typeof CITYDECK!=='undefined'?CITYDECK.below(p.x,p.z,p.y+.32):null;
    const wet=city?.isSea?.(p.x,p.z);
    const h=wet?-.48:(CR3.pavingYAt(p.x,p.z)??city?.walkHeightAt?.(p.x,p.z)??0);
    if(deck && deck.y>h+.12)return {y:deck.y,deck:true,deckInfo:deck};
    return {y:h,wet};
  }
  function wreckCar(fromRat,asset,at,indirect=false){
    G.carCrashes++;Assignments.tick('carcrash',1);
    if(fromRat)PURSUIT.record('carCrashes',null,{indirect,asset,at});
  }
  function registerWreck(p,yaw,kind,len,wid){
    const wreck={x:p.x,z:p.z,base:p.y,scope:'street',kind,len,wid,yaw,exploded:true};
    WRECK3.parkCarWreck(wreck,true);
    Response3.obstruction({...p,base:p.y,scope:'street',wreck});
    wrecks.push({wreck});
  }
  function markTrainHazard(p,yaw,len,wid){
    if(typeof CL3==='undefined'||!CL3.markHazard||p.y>2.0)return;
    const dx=Math.cos(yaw),dz=-Math.sin(yaw);
    const off=Math.max(2.9,(len||6.9)*.42);
    const rMid=Math.max(3.2,(wid||2.08)*.5+2.0);
    const rEnd=Math.max(2.8,(wid||2.08)*.5+1.7);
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
  function land(b,floor){
    const p=b.p;
    // 28 吨高架列车从高处直接砸在下层城市高架桥面上时，直接砸塌下层高架桥面并携碎块继续坠向地面！
    if(b.train && floor.deck && b.y0-floor.y>2.5 && typeof RoadDamage!=='undefined'){
      RoadDamage.blast({x:p.x,y:floor.y+.38,z:p.z,base:floor.y,scope:'street',fromRat:b.fromRat},4.9,1.82);
      if(RoadDamage.gap(p.x,p.z,floor.y)){
        stats.deckPierces++;
        street({...p,y:floor.y},2.6,b.fromRat);
        CL3?.impactCars?.(p.x,floor.y,p.z,3.1,(c,mesh)=>secondaryCar(c,mesh,b.fromRat));
        scatter({x:p.x,y:floor.y+.25,z:p.z},'#8b9296',22,1.55);
        b.vy*=.58;b.vx*=.78;b.vz*=.78;
        b.rollRate+=b.side*.95;
        return;
      }
    }
    p.y=floor.y;
    if(!b.train)wreckCar(b.fromRat,b.asset,p);
    if(floor.wet){
      stats.splashes++;scatter(p,'#b3e5ea',42,1.55,true);b.wet=true;
      if(typeof WRECK3!=='undefined')WRECK3.plume({x:p.x,y:0,z:p.z,base:-.45,scope:'street'},'water',1.6,2.3);
      if(near(p)&&typeof sfx!=='undefined')sfx.blast?.({x:p.x*40,y:p.z*40});
      return;
    }
    stats.landings++;
    if(!b.train){
      G.carExplodes=(G.carExplodes||0)+1;
      Assignments.tick('carexplode',1);
    }
    const r=b.train?3.15:1.47;
    blast({...p,base:p.y,fromRat:b.fromRat},b);
    p.y=typeof RoadDamage!=='undefined'?RoadDamage.height(p.x,p.z,floor.y):floor.y;
    street(p,r,b.fromRat);
    if(floor.deck)guard(p.x,p.y,p.z,r,b.fromRat);
    else facade({...p,y:p.y+.95},r,b.fromRat);
    CL3?.impactCars?.(p.x,p.y,p.z,r+.6,(c,mesh)=>secondaryCar(c,mesh,b.fromRat));
    if(b.train){
      // 触地瞬间车门受挤压变形半开，转向架碎件飞散，保留翻滚倾角进入犁地滑行。
      b.model.userData.open?.(.38*b.side);
      b.rest=1.18;
      b.vx*=.46;b.vz*=.46;
      b.targetRoll=clamp(b.roll+(Math.abs(b.roll)<.38?b.side*.52:b.side*.18),-1.48,1.48);
      b.targetPitch=clamp(b.pitch*.32,-.28,.34);
      if(typeof WRECK3!=='undefined')WRECK3.scar({...p,base:p.y,scope:'street'},'metal');
      if(!floor.deck)markTrainHazard(p,b.yaw,b.length,b.width);
      scatter(p,b.color,22,1.48);
      scatter(p,'#474d54',16,1.32);
    }else{
      b.rest=.82;b.vx*=.33;b.vz*=.33;
      scatter(p,b.color,15,1.31);
    }
  }
  function simulate(b,dt){
    b.age+=dt;
    const t=b.age-b.delay,p=b.p;
    if(t<=0)return false;
    if(b.wet){
      p.y-=dt*2.6;b.pitch=clamp(b.pitch+dt*.85,-1.3,1.35);
      return p.y<-4.2;
    }
    if(b.rest>0){
      // 触地以后犁地滑行减速，持续刨起碎石与擦地火花，不允许残骸穿墙或悬空。
      const k=Math.exp((b.train?-3.6:-5)*dt),x=p.x+b.vx*dt,z=p.z+b.vz*dt;
      const q=ground({x,y:p.y+.35,z});
      if(Math.abs(q.y-p.y)<.42 && !city?.buildingAt?.(x,z)){p.x=x;p.z=z;p.y=q.y;}
      b.vx*=k;b.vz*=k;b.yaw+=b.yawRate*dt*.45;b.yawRate*=k;
      b.rest-=dt;
      if(b.train){
        b.roll+=(b.targetRoll-b.roll)*(1-Math.exp(-8*dt));
        b.pitch+=(b.targetPitch-b.pitch)*(1-Math.exp(-9*dt));
        b.scrapeTick-=dt;
        if(b.scrapeTick<=0&&Math.hypot(b.vx,b.vz)>1.1){
          b.scrapeTick=.09;
          const sp={x:p.x,y:p.y+.18,z:p.z,base:p.y,scope:'street'};
          scatter(sp,'#ffb347',5,.72);
          if(typeof WRECK3!=='undefined'){
            WRECK3.scatter(sp,'stone',6,.85);
            WRECK3.plume(sp,'dust',.85,.95);
          }
          street(p,1.85,b.fromRat);
          CL3?.impactCars?.(p.x,p.y,p.z,2.35,(c,mesh)=>secondaryCar(c,mesh,b.fromRat));
        }
        if(b.rest<=0&&p.y<2.0){
          const dx=Math.cos(b.yaw),dz=-Math.sin(b.yaw),off=(b.length||6.9)*.34;
          CL3?.impactCars?.(p.x,p.y,p.z,2.2,(c,mesh)=>secondaryCar(c,mesh,b.fromRat));
          CL3?.impactCars?.(p.x+dx*off,p.y,p.z+dz*off,1.85,(c,mesh)=>secondaryCar(c,mesh,b.fromRat));
          CL3?.impactCars?.(p.x-dx*off,p.y,p.z-dz*off,1.85,(c,mesh)=>secondaryCar(c,mesh,b.fromRat));
        }
      }else{
        b.roll*=k;b.pitch*=k;
      }
      return b.rest<=0;
    }

    // 汽车在高架桥面滑向护栏阶段
    if(!b.train && !b.airborne && t<b.launch){
      p.x+=b.vx*dt;p.z+=b.vz*dt;b.yaw+=b.yawRate*dt;
      const top=CITYDECK.below(p.x,p.z,p.y+.55);
      if(top && top.y>p.y-.48)p.y=top.y;
      return false;
    }

    // 列车脱轨滑行、撞破高架防撞胸墙与悬臂绕桥缘倾覆阶段
    if(b.train && !b.airborne){
      if(!b.flying){
        // 地下、地面和站台低速脱轨：在轨行区内剧烈颠簸折停，保留三维歪斜车体。
        const k=Math.exp(-4.6*t);
        p.x+=b.vx*dt*k;p.z+=b.vz*dt*k;b.yaw+=b.yawRate*dt*k;
        b.roll=b.side*(.18+.08*Math.sin(t*14))*(1-.3*k);
        return t>.68;
      }
      p.x+=b.vx*dt;p.z+=b.vz*dt;
      b.yaw+=b.yawRate*dt;
      b.latMoved=Math.abs((p.x-b.x0)*b.nx+(p.z-b.z0)*b.nz);
      const alongMoved=(p.x-b.x0)*Math.cos(b.yaw)-(p.z-b.z0)*Math.sin(b.yaw);
      const curS=b.mileage+alongMoved;
      const overGap=b.intoGap || !!(typeof BAYTRACK!=='undefined'&&BAYTRACK.gapAt?.(b.line,curS));

      if(!overGap && !b.parapetBroken && b.latMoved>=.42){
        b.parapetBroken=true;
        if(typeof BAYTRACK!=='undefined'){
          const hit=BAYTRACK.breachEdge(b.line,b.side,curS,4.8,b.fromRat,Math.hypot(b.vx,b.vz)>10.5);
          if(hit)stats.parapets+=hit;
        }
        // 撞碎混凝土胸墙时的动量损耗与外翻冲击角速度
        b.vx*=.88;b.vz*=.88;
        b.rollRate+=b.side*.78;
        b.yawRate+=-b.side*b.dir*.22;
        scatter({x:p.x,y:p.y+.45,z:p.z},'#ffd074',14,1.15);
      }

      if(overGap){
        // 断桥缺口：前转向架悬空后立即受重力绕断口边缘俯冲，绝不向上跳起！
        if(t>=b.launch){
          b.overhanging=true;
          b.vy-=12.6*dt;p.y+=b.vy*dt;
          b.pitchRate=clamp(b.pitchRate+1.75*dt,-.8,1.95);
          b.pitch=clamp(b.pitch+b.pitchRate*dt,-.9,1.22);
          b.roll=clamp(b.roll+b.rollRate*dt,-1.45,1.45);
          if(t>=b.launch+.18||b.y0-p.y>.42)b.airborne=true;
        }
        return false;
      }

      if(b.latMoved<.46){
        // 轨枕道床刮擦阶段：轮缘啃碎轨枕，迸发连续火星
        b.scrapeTick-=dt;
        if(b.scrapeTick<=0){
          b.scrapeTick=.065;
          scatter({x:p.x,y:p.y+.12,z:p.z},'#ffae42',4,.65);
        }
        b.roll=clamp(b.roll+b.side*.55*dt,-1.2,1.2);
        return false;
      }

      if(b.latMoved<1.68){
        // 悬臂倾覆阶段：外侧车轮越出高架胸墙断口，重心悬挑产生向下重力力矩与外翻角加速度，底架刮擦箱梁边缘喷射火花！
        b.overhanging=true;
        const overhang=clamp((b.latMoved-.46)/1.22,0,1);
        b.vy-=11.8*overhang*dt;
        p.y+=b.vy*dt;
        b.rollRate=clamp(b.rollRate+b.side*3.35*overhang*dt,-2.8,2.8);
        b.pitchRate=clamp(b.pitchRate+(.92+(b.carIndex===0?.38:.12))*overhang*dt,-1.1,1.85);
        b.roll=clamp(b.roll+b.rollRate*dt,-1.48,1.48);
        b.pitch=clamp(b.pitch+b.pitchRate*dt,-.85,1.15);
        b.scrapeTick-=dt;
        if(b.scrapeTick<=0){
          b.scrapeTick=.055;
          scatter({x:p.x-b.nx*b.side*.65,y:p.y+.08,z:p.z-b.nz*b.side*.65},'#ffc45c',6,.88);
        }
        return false;
      }
      b.airborne=true;
    }

    // 完全腾空坠落阶段
    if(!b.air){
      if(!b.train && b.edge){
        guard(b.edge.x,b.edge.y,b.edge.z,1.88,b.fromRat);
        scatter(p,'#edac52',8,.75);
        b.vy=1.35;
      }
    }
    b.air+=dt;
    const before=p.y;
    p.x+=b.vx*dt;p.z+=b.vz*dt;
    b.vy-=(b.train?13.2:12.6)*dt;
    p.y+=b.vy*dt;
    b.yaw+=b.yawRate*dt;
    if(b.train){
      b.rollRate=clamp(b.rollRate+b.side*.42*dt,-2.6,2.6);
      const velPitch=Math.atan2(Math.max(0,-b.vy),Math.max(1.8,Math.hypot(b.vx,b.vz)));
      b.pitch=clamp(b.pitch+b.pitchRate*dt*.65+(velPitch*.78-b.pitch)*(1-Math.exp(-3.2*dt)),-.95,1.28);
      b.roll=clamp(b.roll+b.rollRate*dt,-1.58,1.58);
    }else{
      b.roll+=dt*b.flip*3.45;
      b.pitch=Math.atan2(-b.vy,Math.max(.5,Math.hypot(b.vx,b.vz)));
    }
    if(b.air<.05 && !b.droppedGap && !b.train)return false;

    const wall=city?.buildingAt?.(p.x,p.z);
    if(wall && !CITYBREACH.ruined(wall.id) && p.y<=wall.height && !b.wall){
      if(before>=wall.height-.001){
        // 落在屋顶时保留这个标高，不伤害楼下街面。
        p.y=wall.height+.03;
        facade(p,b.train?3.1:1.65,b.fromRat);
        if(!b.train)wreckCar(b.fromRat,b.asset,p);
        scatter(p,'#a7a396',16,1.15);blast({...p,base:p.y,fromRat:b.fromRat},b);
        if(b.train)b.model.userData.open?.(.32*b.side);
        stats.landings++;return true;
      }
      facade({...p,y:p.y+.68},b.train?3.2:1.65,b.fromRat);
      p.x-=b.vx*dt;p.z-=b.vz*dt;
      b.vx*=-.22;b.vz*=-.22;
      b.yawRate=-b.yawRate*.55+b.side*.85;
      b.rollRate*=-.45;
      b.wall=true;
      scatter(p,'#aaa49c',18,1.2);
    }
    const floor=ground({...p,y:before});
    if(p.y<=floor.y && b.vy<0)land(b,floor);
    return false;
  }
  function update(dt){
    time+=dt;
    const nSteps=Math.max(1,Math.ceil(dt/.016));
    const subDt=dt/nSteps;
    for(let step=0;step<nSteps;step++){
      stepCouplers(subDt);
      for(let i=bodies.length-1;i>=0;i--){
        const b=bodies[i];
        if(b._done)continue;
        const done=typeof Evidence!=='undefined'?Evidence.within(b,simulate,b,subDt):simulate(b,subDt);
        if(done)b._done=true;
      }
    }
    for(let i=bodies.length-1;i>=0;i--){
      const b=bodies[i],m=b.model,p=b.p;
      syncPose(b);
      m.visible=b.train?trainVisible(p):near(p);
      if(!b._done)continue;
      if(!b.wet){
        if(b.train){
          // 保留真实三维列车车厢残骸倾卧在路面弹坑中，并登记道路事故响应与冒烟残骸批次。
          if(b.flying&&p.y<2.5)Response3.obstruction({...p,base:p.y,scope:'street'});
          markTrainHazard(p,b.yaw,b.length,b.width);
          restingTrains.push({model:m,p:{...p},baseY:p.y,body:b});
          wrecks.push({p:{...p},train:true,length:b.length,width:b.width,
            yaw:m.rotation.y,color:b.color,spin:.18*b.side,at:time});
          if(typeof WRECK3!=='undefined')
            WRECK3.plume({x:p.x,y:p.y+1.05,z:p.z,base:p.y,scope:'street'},'wreck',16,1.75);
        }else{
          registerWreck(p,m.rotation.y,b.asset?.kind||'sedan',b.length,b.width);
          if(typeof WRECK3!=='undefined')
            WRECK3.plume({x:p.x,y:p.y+.49,z:p.z,base:p.y,scope:'street'},'wreck',10,1);
          retire(b);
        }
      }else{
        retire(b);
      }
      bodies.splice(i,1);
    }
    for(const r of restingTrains){
      r.model.visible=trainVisible(r.p);
      if(r.model.visible&&typeof RoadDamage!=='undefined'&&RoadDamage.count&&r.baseY<1.5){
        const h=RoadDamage.height(r.p.x,r.p.z,r.baseY);
        if(Math.abs(h-r.body.p.y)>.005){r.body.p.y=h;syncPose(r.body);}
      }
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
  function render(part,smoke,debris){
    for(const w of wrecks){
      if(!w.train||!near(w.p))continue;
      const {x,y,z}=w.p,a=w.yaw,c=Math.cos(a),s=-Math.sin(a),l=w.length,d=w.width;
      // 三维车厢本体已保留在现场，这里仅补充车底焦黑烟迹与散落脱落的转向架/轮轴残件。
      part(smoke,x,y+.04,z,l*.84,.09,d*1.08,'#262321',a);
      for(const k of [-1,1]){
        const bx=x+c*k*l*.31-s*k*d*.58,bz=z+s*k*l*.31+c*k*d*.58;
        part(debris,bx,y+.21,bz,1.18,.28,.54,'#384049',a+.38*k,w.spin*k);
        part(debris,x-c*k*l*.22+s*k*d*.66,y+.12,z-s*k*l*.22-c*k*d*.66,.74,.09,.44,w.color,a-.5*k,.14*k);
      }
    }
    for(let i=chips.length-1;i>=0;i--){
      const a=chips[i],t=time-a.at,r=a.size,life=a.water?1.46:2.4;
      if(t>life){chips.splice(i,1);continue;}
      const y=a.y+a.vy*t-6.3*t*t;
      if(y<-.51)continue;
      part(a.water?smoke:debris,a.x+a.vx*t,y,a.z+a.vz*t,r*1.68,r*.58,r,a.c,a.spin+t*6,t*11);
    }
  }
  function camera(cam,dt){
    if(!focus || !cam)return;
    const target=follow && time<focus.until && !G.inBuilding && !G.over?1:0;
    blend+=(target-blend)*(1-Math.exp(-dt*10));
    if(blend<.01)return;
    const b=focus.b,p=b.p,h=b.train?5.6:3.05;
    const dirSign=b.train?b.dir:1;
    const eye=new THREE.Vector3(p.x-Math.cos(b.yaw)*dirSign*h*1.48,p.y+h*.95,p.z+Math.sin(b.yaw)*dirSign*h*1.48);
    eye.x+=Math.sin(b.yaw)*b.side*h*1.05;eye.z+=Math.cos(b.yaw)*b.side*h*1.05;
    const to=new THREE.Vector3(p.x,p.y+.45,p.z);
    const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye,to,cam.up));
    cam.position.lerp(eye,blend);cam.quaternion.slerp(q,blend);
  }
  return {build,reset,derail,skid,dropCar,plungeSea,guard,update,render,camera,follow:on=>{follow=on;},
    stats:()=>({...stats,airborne:bodies.filter(b=>b.air&&!b.rest).length,
      restingTrains:restingTrains.length,couplers:couplers.length,wrecks:wrecks.length,active:bodies.length})};
})();
