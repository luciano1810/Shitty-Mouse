/* 失控车辆在脱离车流后仍使用原车模型。运动以城市三维坐标为准，
   坠落时逐层找支撑面；护栏、街具和立面各自保存被移除的合批片段。 */
const CITYIMPACT=(function(){
  'use strict';
  let city,root,impactFx,time=0,stats,focus=null,follow=false,blend=0;
  const bodies=[],wrecks=[],chips=[],undo=[];
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  const near=p=>Math.hypot(p.x-rat.x/40,p.z-rat.y/40)<70;
  function build(env,boom){
    city=env.city;root=env.root;impactFx=boom;
  }
  function blast(p,train){
    if(!train){
      const at={...p,scope:'street',y:p.base+.44};
      WRECK3.carBlast(at);
      CITYDAMAGE.detonate(at,4.1,1.46,{ratCrash:!!p.fromRat});
    }
    impactFx(p,train);
  }
  function retire(b){
    b.model.visible=false;
    if(!b.train){
      root.remove(b.model);
      // 释放这辆车专用的实例缓存，车流仍共享原车材质与几何体。
      for(const m of b.model.children)m.dispose?.();
    }
  }
  function reset(){
    for(const b of bodies)retire(b);
    for(let i=undo.length-1;i>=0;i--)undo[i]();
    undo.length=bodies.length=wrecks.length=chips.length=0;
    time=blend=0;focus=null;follow=false;
    stats={cars:0,derailed:0,overEdge:0,landings:0,splashes:0,street:0,facades:0,guards:0,secondary:0};
  }
  function cut(a){
    const {attr,first,end}=a,source=attr.array.slice(first,end);
    // 零面积三角形不再写入深度，灯泡和光池的实例一同移除。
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
      // 一次撞开的护栏算一处，合批模型的切片数量只用于场景统计。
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
    if(chips.length>325)chips.splice(0,chips.length-325);
  }
  function street(p,r,fromRat){
    stats.street+=CITYDAMAGE.area({...p,scope:'street'},r,fromRat,{cars:false});
  }
  function facade(p,r,fromRat){
    const damage=CITYBREACH.impact(p,r,fromRat,r>2?3:1);
    if(damage){
      stats.facades+=damage;
      scatter(p,'#abcfda',16,.94);
    }
    return damage>0;
  }
  function watch(b){
    if(!near(b.p))return;
    focus={b,until:time+5.4};follow=false;
    if(typeof UI3==='undefined')return;
    const label=b.train?'列车脱轨':'冲出护栏';
    const note=UI3.toast(label+'　·　点按跟随','warn');
    if(!note)return;
    note.style.pointerEvents='auto';
    note.style.cursor='pointer';
    note.onclick=()=>{
      if(focus?.b!==b || time>=focus.until || G.over || G3.paused)return;
      follow=!follow;
      note.querySelector('.u3-ttext').textContent=label+(follow?'　·　点按返回':'　·　点按跟随');
    };
  }
  function start(b){
    Evidence.attach(b,Evidence.active||b.asset);
    b.age=0;b.air=0;b.y0=b.p.y;b.vy=0;b.roll=0;b.pitch=0;b.rest=0;
    b.model.visible=true;bodies.push(b);
  }
  // 车道朝向在 Z 轴。保留涂装和车轮，不再由道路跟驰逻辑写回原车坐标。
  function carModel(car,mesh){
    const group=new THREE.Group();
    for(const src of [mesh.paintMesh,mesh.trimMesh,mesh.lightMesh]){
      const obj=new THREE.InstancedMesh(src.geometry,src.material,1);
      obj.setMatrixAt(0,new THREE.Matrix4());obj.frustumCulled=false;
      if(src===mesh.paintMesh)obj.setColorAt(0,car.color);
      group.add(obj);
    }
    // 脱离车流后在车身局部空间重建同一组轴距、轮径和转角。
    const wheels=new THREE.InstancedMesh(A3.roadWheel(),A3.vehicleFinish(),mesh.wheel.axles.length*2);
    A3.writeWheels(wheels,mesh.wheel,0,car.wheelRoll||0);
    wheels.frustumCulled=false;
    group.add(wheels);
    group.scale.setScalar(car.scale);root.add(group);
    group.position.set(car.x,car.y,car.z);group.rotation.y=car.yaw;
    group.name='impact:'+car.type;
    return group;
  }
  function skid(car,mesh,body){
    if(G.pursuit && !playerSkid(body))return false;
    if(!root || !car.highway || car.y<2.6 || car.speed<6 || bodies.length>15)return false;
    const ux=Math.sin(car.yaw),uz=Math.cos(car.yaw);
    const angle=body.slipA-Math.atan2(DIRV[body.dir][1],DIRV[body.dir][0]);
    const lateral=car.speed*Math.sin(angle),forward=car.speed*Math.cos(angle);
    const vx=ux*forward-uz*lateral,vz=uz*forward+ux*lateral;
    // 先沿打滑方向找边缘。窄桥、车速和雨天产生的横摆会影响是否越界。
    let t=0,edge;
    for(;t<=.83;t+=.026){
      const x=car.x+vx*t,z=car.z+vz*t;
      const d=CITYDECK.below(x,z,car.y+1.32);
      if(!d || d.y<car.y-1.34)break;
      edge={x,y:d.y,z};
    }
    if(!edge || t>.83 || Math.abs(lateral)<4.9)return false;
    // 离开车流时保留打滑的归因，落地或二次碰撞时打滑计时可能已结束。
    const b={model:carModel(car,mesh),p:{x:car.x,y:car.y,z:car.z},vx,vz,edge,
      fromRat:body.ratIncidentUntil>G.t,asset:body,
      train:false,yaw:car.yaw,turn:-angle,flip:Math.sign(angle),delay:0,launch:t,
      color:'#'+car.color.getHexString(),length:mesh.len*car.scale,width:mesh.wid*car.scale};
    start(b);car.active=false;car.effect=null;stats.cars++;watch(b);
    return true;
  }
  function derail(t,f){
    const elevated=f.p.y>=3 && !f.line.underground;
    const platform=t.line.stations.some(st=>Math.abs(st.s-f.d)<20);
    const order=t.dir>0?t.cars:t.cars.slice().reverse();
    const sign=f.lane,initialSpeed=Math.min(19,Math.max(3.2,t.speed));
    for(const [i,model] of order.entries()){
      const q=model.position,dx=Math.cos(model.rotation.y),dz=-Math.sin(model.rotation.y);
      const speed=initialSpeed*(1-.109*i)*t.dir;
      const flying=elevated && t.speed>(i===0?2.1:3.7);
      const side=flying?sign*(7.51+.63*i):sign*(.64+.29*i);
      // 保留打滑时的横摆、倾角和前进方向，出轨之后的二次碰撞另计。
      const b={model,p:{x:q.x,y:q.y,z:q.z},train:true,fromRat:true,color:f.line.color,flip:sign*t.dir,
        length:6.9,width:2.08,yaw:model.rotation.y,turn:-sign*t.dir*(.29+.105*i),
        delay:i*.115,launch:flying?(platform?.86:.28):Infinity,
        vx:speed*dx-dz*side,vz:speed*dz+dx*side,station:platform,line:t.line};
      model.userData.open(0);start(b);
      b.roll=model.rotation.x;b.pitch=-model.rotation.z*b.flip;
      stats.derailed++;
      if(flying){stats.overEdge++;if(i===0)watch(b);}
    }
  }
  function ground(p){
    const deck=CITYDECK.below(p.x,p.z,p.y+.32),wet=city.isSea(p.x,p.z);
    const h=wet?-.48:city.walkHeightAt(p.x,p.z)||0;
    if(deck && deck.y>h+.12)return {y:deck.y,deck:true};
    return {y:h,wet};
  }
  function wreckCar(fromRat,asset,at,indirect=false){
    G.carCrashes++;questTick('carcrash',1);
    if(fromRat)PURSUIT.record('carCrashes',null,{indirect,asset,at});
  }
  function registerWreck(p,yaw){
    const wreck={exploded:true,vx:Math.sin(yaw),vy:Math.cos(yaw)};
    Response3.obstruction({...p,base:p.y,scope:'street',wreck});
    return wreck;
  }
  function secondaryCar(c,mesh,fromRat){
    if(!c.active||c.effect?.exploded)return;
    const p={x:c.x,y:c.y,z:c.z};
    // 仍在原车流中燃烧的车已由 crashCar 处理过。
    if(!c.effect?.crashed)wreckCar(fromRat,c.claimAsset,p,true);
    if(c.effect)c.effect.lost=true;
    c.active=false;c.effect=null;stats.secondary++;
    const wreck=registerWreck(p,c.yaw);
    wrecks.push({p,wreck,train:false,length:mesh.len*c.scale,width:mesh.wid*c.scale,
      yaw:c.yaw+Math.PI/2,color:'#'+c.color.getHexString(),spin:-.14,at:time});
    blast({...p,base:p.y,fromRat},false);scatter(p,'#5c6369',9,1);
  }
  function land(b,floor){
    const p=b.p;
    p.y=floor.y;
    if(!b.train)wreckCar(b.fromRat,b.asset,p);
    if(floor.wet){
      stats.splashes++;scatter(p,'#b3e5ea',36,1.42,true);b.wet=true;
      if(near(p))sfx.blast({x:p.x*40,y:p.z*40});
      return;
    }
    stats.landings++;
    if(!b.train){
      G.carExplodes=(G.carExplodes||0)+1;
      questTick('carexplode',1);
    }
    const r=b.train?2.42:1.47;
    street(p,r,b.fromRat);
    if(floor.deck)guard(p.x,p.y,p.z,r,b.fromRat);
    else{
      facade({...p,y:p.y+.88},r,b.fromRat);
    }
    CL3.impactCars(p.x,p.y,p.z,r,(c,mesh)=>secondaryCar(c,mesh,b.fromRat));
    b.rest=.82;b.vx*=.33;b.vz*=.33;
    blast({...p,base:p.y,fromRat:b.fromRat},b.train);scatter(p,b.color,15,1.31);
  }
  function simulate(b,dt){
    b.age+=dt;
    const t=b.age-b.delay,p=b.p;
    if(t<=0)return false;
    if(b.wet){
      p.y-=dt*2.5;b.pitch+=dt*.9;
      return p.y< -4;
    }
    if(b.rest>0){
      // 触地以后仍可滑动一小段，但不允许残骸继续穿墙或悬在桥边。
      const k=Math.exp(-5*dt),x=p.x+b.vx*dt,z=p.z+b.vz*dt;
      const q=ground({x,y:p.y,z});
      if(Math.abs(q.y-p.y)<.25 && !city.buildingAt(x,z)){p.x=x;p.z=z;p.y=q.y;}
      b.vx*=k;b.vz*=k;b.rest-=dt;
      b.roll*=k;b.pitch*=k;
      return b.rest<=0;
    }
    if(t<b.launch){
      const k=Number.isFinite(b.launch)?1:Math.exp(-5.35*t);
      p.x+=b.vx*dt*k;p.z+=b.vz*dt*k;
      if(!b.train){
        const top=CITYDECK.below(p.x,p.z,p.y+.55);
        if(top && top.y>p.y-.48)p.y=top.y;
      }
      if(!Number.isFinite(b.launch)){
        // 地下、地面和低速的后车厢只在轨行区内折叠。
        b.roll=.2*b.flip*Math.sin(t*3);
        return t>.54;
      }
      return false;
    }
    if(!b.air){
      if(b.edge){
        guard(b.edge.x,b.edge.y,b.edge.z,1.88,b.fromRat);
        scatter(p,'#edac52',8,.75);
      }
      b.vy=b.train?.61:1.79;
    }
    b.air+=dt;
    const before=p.y;
    p.x+=b.vx*dt;p.z+=b.vz*dt;
    b.vy-=12.6*dt;p.y+=b.vy*dt;
    b.roll+=dt*b.flip*(b.train?1.07:3.63);
    b.pitch=Math.atan2(-b.vy,Math.hypot(b.vx,b.vz))*(b.train?.56:1);
    if(b.air<.094)return false;
    const wall=city.buildingAt(p.x,p.z);
    if(wall && !CITYBREACH.ruined(wall.id) && p.y<=wall.height && !b.wall){
      if(before>=wall.height-.001){
        // 落在屋顶时保留这个标高，不伤害楼下街面。
        p.y=wall.height+.03;
        facade(p,b.train?2.88:1.65,b.fromRat);
        if(!b.train)wreckCar(b.fromRat,b.asset,p);
        scatter(p,'#a7a396',12,1);blast({...p,base:p.y,fromRat:b.fromRat},b.train);
        stats.landings++;return true;
      }
      facade({...p,y:p.y+.63},b.train?2.88:1.65,b.fromRat);
      p.x-=b.vx*dt;p.z-=b.vz*dt;
      b.vx*=-.19;b.vz*=-.19;b.wall=true;
      scatter(p,'#aaa49c',12,1);
    }
    const floor=ground({...p,y:before});
    if(p.y<=floor.y && b.vy<0)land(b,floor);
    return false;
  }
  function update(dt){
    time+=dt;
    for(let i=bodies.length-1;i>=0;i--){
      const b=bodies[i],m=b.model,p=b.p;
      let done=false;
      const n=Math.ceil(dt/.016);
      for(let j=0;j<n && !done;j++)done=Evidence.within(b,simulate,b,dt/n);
      m.visible=near(p);
      if(done){
        const wreck=!b.wet&&!b.train?registerWreck(p,m.rotation.y):null;
        if(!b.wet)wrecks.push({p,wreck,train:b.train,length:b.length,width:b.width,yaw:m.rotation.y+(b.train?0:Math.PI/2),
          color:b.color,spin:.16*b.flip,at:time});
        if(!b.wet)WRECK3.plume({x:p.x,y:p.y+(b.train?1:.49),z:p.z,scope:'street'},'wreck',10,b.train?1.5:1);
        retire(b);bodies.splice(i,1);continue;
      }
      const twist=clamp((b.age-b.delay)/Math.min(.45,b.launch),0,1);
      const yaw=b.yaw+b.turn*twist;
      // 按底面到重心的距离旋转，避免把一整节车翻进地面。
      const c=b.train?1.13:.4;
      m.rotation.set(b.train?b.roll:b.pitch,yaw,b.train?-b.pitch*b.flip:b.roll,'YXZ');
      const shift=new THREE.Vector3(0,c,0).applyQuaternion(m.quaternion);
      m.position.set(p.x-shift.x,p.y+c-shift.y,p.z-shift.z);
    }
    for(let i=wrecks.length-1;i>=0;i--)if(wrecks[i].wreck?.towed||!wrecks[i].train&&!wrecks[i].wreck?.responding&&time-wrecks[i].at>39)wrecks.splice(i,1);
    if(wrecks.length>48)wrecks.splice(0,wrecks.length-48);
    if(focus && time>=focus.until && blend<.01)focus=null;
  }
  function render(part,smoke,debris,flash){
    for(const w of wrecks){
      let {x,y,z}=w.p;
      const tow=w.wreck?.tow;
      if(tow){x+=tow.x;y+=tow.lift;z+=tow.z;}
      if(!near(w.p))continue;
      const a=w.yaw,c=Math.cos(a),s=-Math.sin(a),l=w.length,d=w.width,h=w.train?1:.49;
      part(smoke,x,y+.035,z,l*.62,.084,d*.82,'#302e2c',a);
      part(debris,x,y+h*.35,z,l*.89,h*.59,d*.92,'#433e39',a,w.spin*.46);
      for(const k of [-1,1]){
        part(debris,x-s*k*d*.43,y+h*.64,z+c*k*d*.43,l*.71,h*.65,.13,w.color,a,w.spin*k*.72);
        part(debris,x+c*k*l*.38,y+h*.46,z+s*k*l*.38,l*.24,h*.42,d*.96,'#716764',a,w.spin*k);
        for(let j=0;j<3;j++){
          const off=(j-1)*l*.19;
          part(debris,x+c*off-s*k*d*.47,y+.79*h,z+s*off+c*k*d*.47,l*.13,h*.24,.085,'#272e30',a,w.spin);
        }
      }
      part(debris,x+.14,y+.98*h,z,l*.58,.13,d*.74,'#80756d',a+.24,w.spin);
      // 烟火在落地时交给 WRECK3 的体积烟团批次，车体继续留在原处。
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
    const b=focus.b,p=b.p,h=b.train?5.1:3.05;
    const eye=new THREE.Vector3(p.x-Math.cos(b.yaw)*h*1.42,p.y+h,p.z+Math.sin(b.yaw)*h*1.42);
    eye.x+=Math.sin(b.yaw)*h;eye.z+=Math.cos(b.yaw)*h;
    const to=new THREE.Vector3(p.x,p.y+.4,p.z);
    const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye,to,cam.up));
    cam.position.lerp(eye,blend);cam.quaternion.slerp(q,blend);
  }
  return {build,reset,derail,skid,guard,update,render,camera,follow:on=>{follow=on;},
    stats:()=>({...stats,airborne:bodies.filter(b=>b.air&&!b.rest).length,wrecks:wrecks.length,active:bodies.length})};
})();
