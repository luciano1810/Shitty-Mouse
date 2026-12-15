/* 轨行区使用线路自己的里程和横向偏移。轨道上的污物、受损轨段和列车
   独立于同坐标地面街道。只有两条线路真正共轨的望潮街站共享这一段状态。 */
const BAYTRACK=(function(){
  'use strict';
  const limit=4,radius=4.8,lanes=[-1,1],recesses=[-12,17];
  const pieces=new Map(),stains=[],faults=[],bursts=[],slides=[];
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  let city,clock=0,root,assets,score;
  const stock=[];
  let lastPosition=new WeakMap();
  const serviceU=u=>recesses.find(g=>Math.abs(g-u)<.72);
  const key=(l,side)=>l.id+':'+side;
  const line=id=>city.railways.find(l=>l.id===id);
  const hub=st=>city.stations.find(h=>h.id===st.hubId);
  const nearest=(l,d)=>l.stations.reduce((a,b)=>Math.abs(a.s-d)<Math.abs(b.s-d)?a:b);
  const lane=v=>v<0?-1:1;
  function record(rail,side,s,item){
    if(!item)return;
    const id=key(rail,side);
    if(!pieces.has(id))pieces.set(id,[]);
    item.railPart=true;
    pieces.get(id).push({s,item});
  }
  const sharedEnd=l=>l.id==='red'||l.id==='green';
  function appear(f,visible){
    const m=new THREE.Matrix4();
    for(const l of (f.d>f.line.drawEnd-3.35&&sharedEnd(f.line)?[f.line,line(f.line.id==='red'?'green':'red')]:[f.line])){
      const shared=l!==f.line;
      const d=shared?l.drawEnd+f.line.drawEnd-f.d:f.d;
      for(const {s,item} of pieces.get(key(l,shared?-f.lane:f.lane))||[]){
        if(Math.abs(s-d)>3.35)continue;
        if(visible)m.fromArray(item.m);else m.makeScale(0,0,0);
        item.mesh.setMatrixAt(item.index,m);item.mesh.instanceMatrix.needsUpdate=true;
      }
    }
  }
  function build(env){
    ({root,city}=env);
    const batch=(shape,mat,n)=>{
      const mesh=new THREE.InstancedMesh(shape,mat,n);
      mesh.name='track:effects';mesh.visible=false;mesh.frustumCulled=false;mesh.count=0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(mesh);
      return mesh;
    };
    CITYIMPACT.build(env,blast);
    const rock=new THREE.IcosahedronGeometry(1,0);
    assets={tint:env.color,smoke:batch(rock,env.body,512),debris:batch(env.cube,env.body,1100),
      flash:batch(rock,env.luminous,240),scale:new THREE.Vector3(),matrix:new THREE.Matrix4(),rot:new THREE.Matrix4()};
    reset();
  }
  let trackHint=false;
  function reset(){
    trackHint=false;
    CITYIMPACT.reset();clock=0;
    for(const f of faults)if(!f.station)appear(f,true);
    for(const a of stains)a.poo.expired=true;
    for(const a of slides)a.train.slide=null;
    stains.length=0;faults.length=0;bursts.length=0;slides.length=0;
    stock.length=0;lastPosition=new WeakMap();
    score={broken:0,trains:0,slips:0,recovered:0};
    if(assets)for(const m of [assets.smoke,assets.debris,assets.flash])m.visible=false;
  }
  // 轨头、轮对、检修梯和角色脚底共用同一纵向基准。
  const profile=Object.freeze({railTop:.13,railWidth:.117,railHeight:.042,
    sleeperTop:.0245,halfGauge:.6,platform:.655,steps:5,
    spacing:7.24,bogie:2.16,axle:.432});
  function footing(offset){
    const d=Math.abs(Math.abs(Math.abs(offset)-1.36)-profile.halfGauge);
    const t=clamp((.23-d)/.116,0,1);
    return profile.sleeperTop+.002+(profile.railTop-profile.sleeperTop)*t*t*(3-2*t);
  }
  function position(s){
    const p=s.track.at(s.mileage,s.offset);
    p.y+=footing(s.offset);
    return p;
  }
  const stepTop=i=>profile.sleeperTop+(profile.platform-profile.sleeperTop)*i/profile.steps;
  function stairY(w){
    const u=clamp((w-2.51)*profile.steps/1.36+.44,0,profile.steps);
    const i=Math.floor(u),t=clamp((u-i)/.44,0,1);
    return stepTop(i)+.002+(stepTop(Math.min(i+1,profile.steps))-stepTop(i))*t;
  }
  function stair(s,du,dv){
    const st=s.st,g=serviceU(s.u),l=line(st.lineId);
    const w=s.dir*(s.v+dv);
    s.u=clamp(s.u+du,g-.67,g+.67);s.v=s.dir*w;
    const p=l.at(st.s+s.u,s.v);p.y+=stairY(w);
    if(w>=3.87){s.mode='platform';s.grace=clock+.23;}
    if(w<=2.43){
      s.mode='track';s.track=l;s.mileage=st.s+s.u;s.offset=s.v;
    }
    return p;
  }
  function walk(s,dx,dz,dt){
    const t=s.track.at(s.mileage),du=dx*t.dx+dz*t.dz,dv=dz*t.dx-dx*t.dz;
    const l=s.track;
    let d=s.mileage+du,off=s.offset+dv;
    // 红、绿线从相反的方向抵达望潮街。沿共用站场继续走时方向反转，世界位置不变。
    if(d>l.drawEnd && sharedEnd(l)){
      s.track=line(l.id==='green'?'red':'green');
      d=s.track.drawEnd-(d-l.drawEnd);off=-off;
    }
    s.mileage=clamp(d,2,s.track.drawEnd-(sharedEnd(s.track)?0:2));
    const near=nearest(s.track,s.mileage),st=near.shared?hub(near):near;
    s.st=st;s.line=s.track;s.dir=lane(off)*near.orient;
    s.u=(s.mileage-near.s)*near.orient;
    if(Math.abs(off)>2.43 && serviceU(s.u)!=null && Math.abs(off)>Math.abs(s.offset) && off*dv>0){
      s.mode='trackSteps';s.v=off*near.orient;
      return stair(s,0,0);
    }
    s.offset=clamp(off,-2.43,2.43);
    s.v=s.offset*near.orient;
    return position(s);
  }
  // 望潮街共站时两线同向里程相反，按实际站台股道确定停运线路。
  function location(s,d=s.mileage){
    const near=nearest(s.track,d);
    // 望潮街地下站与上层同名，但不共轨。上层两线的里程、股道方向正好相反。
    if(sharedEnd(s.track) && near.hubId==='tide' && near.s-d<17 && s.offset<0){
      const other=line(s.track.id==='red'?'green':'red');
      return {line:other,lane:1,off:-s.offset,d:other.drawEnd+near.s-d};
    }
    return {line:s.track,lane:lane(s.offset),off:s.offset,d};
  }
  // 转向架的横向位置和实际渲染使用同一条渡线，不能只看时刻表中的行车方向。
  function pathOffset(t,d){
    if(!t.leg.turn)return t.dir*1.36;
    const k=clamp(((d-t.leg.st.s)*t.dir-17)/22,0,1);
    return 1.36*t.dir*(2*k*k*(3-2*k)-1);
  }
  function local(a,b){return a.line===b.line && a.lane===b.lane && Math.abs(a.d-b.d)<radius;}
  const fault=l=>faults.find(f=>f.line.id===l?.id);
  const hold=l=>!!fault(l);
  // 设备故障复用列车停车和应急疏散逻辑，不生成假断轨或事故车辆。
  // 物损系统按控制柜逐件恢复，不能把同线真实的轨道事故一起清掉。
  function stationFault(route,st,trains){
    const f={line:route,station:st.id,d:st.s,at:clock};
    faults.push(f);
    for(const t of trains)if(t.line===route && !t.disabled){
      t.open=false;t.door=0;
      for(const car of t.cars)car.userData.open(0);
    }
    UI3.toast(st.name+' · 站台设备受损，'+route.name+'本局停运','warn');
    return ()=>{
      const i=faults.indexOf(f);
      if(i>=0)faults.splice(i,1);
    };
  }
  const chance=n=>n<limit?0:Math.min(92,32+20*(n-limit));
  function blast(p,train){
    bursts.push({p,start:clock,train});
    if(train){
      const q={...p,base:p.y,y:p.y+.91,scope:BAYRAIL.active()?'metro':'street'};
      TideDynamics.emit('wreck_train',q,16,3.8);
      WRECK3.scatter(q,'glass',19,1.83);
      WRECK3.scatter(q,'metal',26,1.96);
      WRECK3.plume(q,'dust',2.4,2.6);
    }
    if(Math.hypot(p.x-rat.x/40,p.z-rat.y/40)<46){
      G.shake=Math.max(G.shake,train?1.14:.76);G.shakeT=.32;
      if(typeof sfx!=='undefined')sfx.blast({x:p.x*40,y:p.z*40});
    }
  }
  function pileCount(loc){
    let n=0;
    for(const a of stains)if(!a.poo.expired && local(a,loc))n++;
    return n;
  }
  function drop(s,poo,d){
    // 落地只记下实际位置。无论堆了多少，都不能在这里判定事故或拆掉轨道。
    const loc=location(s,d);
    poo.onTrack=true;
    stains.push({...loc,poo,at:clock});
    if(stains.length>96)stains.shift().poo.expired=true;
    if(!trackHint){
      trackHint=true;
      UI3.toast('轨道上有污物，列车驶过时可能打滑','warn');
    }
  }
  function runningTime(t,dt){
    const f=fault(t.line);
    if(f)return t.stop?0:dt*clamp(1-(clock-f.at)/1.18,0,1);
    const a=t.slide;
    if(!a)return dt;
    const u=clamp((clock-a.start)/a.duration,0,1);
    return dt*(1-(a.severe ? .31*u : .24*Math.sin(Math.PI*u)));
  }

  // 里程取自连续两帧。检查同一股道上实际跨过污物的轮轴，车头探出、停车
  // 候客、隔壁列车及暂停都不触发。小于一帧的接触也只按先到的那一轴计算。
  const axles=[];
  for(let i=0;i<3;i++)for(const a of lanes)for(const b of lanes){
    axles.push({car:i,offset:(1-i)*profile.spacing+a*profile.bogie+b*profile.axle});
  }
  const reach=profile.spacing+profile.bogie+profile.axle;
  function contact(t,dt){
    const delta=t.s-t.prevS;
    if(!dt || t.stop || t.disabled || t.slide || hold(t.line) ||
       !Number.isFinite(delta) || Math.abs(delta)<dt*.06 || delta*t.dir<=0)return;
    let first=Infinity,hit,axle;
    const lo=Math.min(t.s,t.prevS)-reach,hi=Math.max(t.s,t.prevS)+reach;
    for(const a of stains){
      if(a.line!==t.line || a.d<lo || a.d>hi || a.poo.expired)continue;
      const off=pathOffset(t,a.d);
      // 多坨形成的滑带覆盖轮缘附近，但不能从另一侧股道隔空触发。
      if(lane(off)!==a.lane || Math.abs(a.off-off)>profile.halfGauge+.63)continue;
      for(const wheel of axles){
        const u=(a.d-t.prevS-wheel.offset)/delta;
        if(u<0 || u>1 || u>=first || pileCount(a)<limit)continue;
        first=u;hit=a;axle=wheel;
      }
    }
    if(!hit)return;
    const count=pileCount(hit);
    // 第一组车轮把这片积污碾开。同一团不会被后轮、后车厢或下一帧重复抽取。
    for(let i=stains.length-1;i>=0;i--)if(local(stains[i],hit)){
      stains[i].poo.expired=true;stains.splice(i,1);
    }
    const severe=Math.random()*100<chance(count);
    const a=t.slide={train:t,axle,cause:Evidence.of(hit.poo),start:clock,duration:severe ? .78 : .94,severe,
      origin:hit.d,side:hit.lane,count,dir:t.dir,speed:Math.abs(delta)/dt};
    slides.push(a);score.slips++;
    const p=t.line.at(hit.d,hit.off);
    if(near(p)){
      sfx.carSkid();
      G.shake=Math.max(G.shake,.22);G.shakeT=.19;
      UI3.toast(t.line.name+' · 列车打滑','warn');
    }
  }
  function near(p){
    return Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<48 &&
      Math.abs((BAYRAIL.height()??0)-p.y)<22;
  }
  function derail(a,trains){
    const t=a.train;
    // 断口留在失控轮组撞击的位置，车厢已经从最初的污点向前滑出了一段。
    const d=clamp(t.s+a.axle.offset,0,t.line.drawEnd);
    const off=pathOffset(t,d),p=t.line.at(d,off);
    const f={line:t.line,d,lane:lane(off),p,at:clock,hit:true,origin:a.origin};
    t.disabled=true;t.open=false;t.door=0;t.stop=null;
    faults.push(f);score.trains++;score.broken++;
    // 时刻表本帧已经刷新过。其他站台也要立即停办乘降，不能再放行一帧。
    for(const other of trains)if(other.line===t.line && !other.disabled){
      other.open=false;other.door=0;
      for(const car of other.cars)car.userData.open(0);
    }
    CITYIMPACT.derail(t,f);
    appear(f,false);
    blast(p,true);
    PURSUIT.record('train',null,{at:p});
    PURSUIT.record('rail',null,{at:p});
    UI3.toast(t.line.name+' · 列车出轨，轨道受损，本局停运','warn');
  }
  function slideTrains(trains,dt){
    if(dt && stains.length>=limit)for(const t of trains)contact(t,dt);
    for(let j=slides.length-1;j>=0;j--){
      const a=slides[j],t=a.train,u=clamp((clock-a.start)/a.duration,0,1);
      // 每帧先由线路恢复真实轨迹，再叠加横摆。失稳从受影响车厢向前后传递。
      // 轻微打滑回正，严重打滑时轮组先越出轨头，随后才产生碰撞和停运。
      for(let i=0;i<t.cars.length;i++){
        const car=t.cars[i],lag=Math.abs(a.axle.car-i)*.115;
        const k=clamp((u-lag)/(1-lag),0,1);
        const phase=k*Math.PI;
        const swing=(a.severe?k*k:.32*Math.sin(phase))*a.side/(1+lag*2);
        const shift=.79*swing,angle=-car.rotation.y;
        car.position.x-=Math.sin(angle)*shift;
        car.position.z+=Math.cos(angle)*shift;
        car.rotation.y-=a.dir*(.146*swing+.033*Math.sin(phase*3)*Math.sin(phase));
        car.rotation.x+=.109*swing;
      }
      if(u<1 && !hold(t.line))continue;
      t.slide=null;slides.splice(j,1);
      if(hold(t.line))continue;
      if(a.severe)Evidence.within(a.cause,derail,a,trains);
      else{
        score.recovered++;
        if(near(t.cars[a.axle.car].position))UI3.toast(t.line.name+' · 列车恢复平稳','info');
      }
    }
  }
  // 逐节记录真实车身的扫过范围。望潮街共轨、渡线和坡道都按实际位置判定。
  function sampleTrains(trains,dt){
    stock.length=0;
    for(const t of trains){
      if(t.disabled)continue;
      for(const car of t.cars){
        const {x,y,z}=car.position;
        let b=lastPosition.get(car);
        if(!b){b={x,y,z};lastPosition.set(car,b);}
        const dx=x-b.x,dz=z-b.z,travel=Math.hypot(dx,dz);
        b.v=dt>0 && travel<6 ? travel/dt : 0;
        b.dx=b.v>0 ? dx : 0;b.dz=b.v>0 ? dz : 0;
        b.x=x;b.y=y;b.z=z;
        b.ux=Math.cos(car.rotation.y);b.uz=-Math.sin(car.rotation.y);
        b.slope=Math.tan(car.rotation.z);
        stock.push(b);
      }
    }
  }
  // x、z、脚底标高及半径以米计。停列仅作为站台滑行时的车壁。
  function trainAt(x,z,y,r,stationary=false){
    for(const b of stock){
      const dx=x-b.x,dz=z-b.z;
      if((!stationary && b.v<.06) || Math.abs(dx)>5+Math.abs(b.dx) || Math.abs(dz)>5+Math.abs(b.dz))continue;
      const u=dx*b.ux+dz*b.uz,v=dz*b.ux-dx*b.uz;
      const du=b.dx*b.ux+b.dz*b.uz,dv=b.dz*b.ux-b.dx*b.uz;
      const half=3.47+r;
      if(Math.min(u,u+du)>half || Math.max(u,u+du)<-half)continue;
      const t=du ? clamp((clamp(u,-half,half)-u)/du,0,1) : 0;
      if(Math.abs(v+t*dv)>1.04+r || Math.abs(y-b.y-u*b.slope)>.50)continue;
      return b;
    }
    return null;
  }
  function update(now,s,trains,dt){
    clock=now;
    for(let i=stains.length-1;i>=0;i--)if(clock-stains[i].at>Stains.duration(60) || stains[i].poo.expired){
      stains[i].poo.expired=true;stains.splice(i,1);
    }
    // 先推进上一帧的残骸，刚脱轨的车厢本帧仍停留在撞击点。
    CITYIMPACT.update(dt);
    slideTrains(trains,dt);
    sampleTrains(trains,dt);
    render();
  }
  function render(){
    const {scale,matrix,rot,tint,smoke,debris,flash}=assets;
    smoke.count=debris.count=flash.count=0;
    const part=(m,x,y,z,w,h,d,c,yaw=0,spin=0)=>{
      if(m.count>=m.instanceMatrix.count || Math.abs(x-rat.x/40)>84 || Math.abs(z-rat.y/40)>84)return;
      matrix.makeRotationY(yaw);if(spin)matrix.multiply(rot.makeRotationZ(spin));
      matrix.scale(scale.set(w,h,d));matrix.setPosition(x,y,z);
      m.setMatrixAt(m.count,matrix);m.setColorAt(m.count++,tint(c));
    };
    // 打滑时只产生轮下飞溅、白烟和擦轨火星，沿用事故批次，不产生爆炸或碎轨。
    for(const a of slides){
      const t=a.train,u=(clock-a.start)/a.duration;
      const p=t.line.at(t.s+a.axle.offset,pathOffset(t,t.s+a.axle.offset));
      if(!near(p))continue;
      const yaw=Math.atan2(-p.dz,p.dx),v=Math.max(.12,Math.sin(Math.PI*u));
      for(let j=0;j<16;j++){
        const k=(u*3.8+j*.618)%1,side=j%2?1:-1;
        const r=side*(profile.halfGauge+.44*k),d=-a.dir*k*(1.1+.075*a.speed);
        const x=p.x+d*p.dx-r*p.dz,z=p.z+d*p.dz+r*p.dx;
        const y=p.y+profile.railTop+.042+(.18+.035*(j%4))*Math.sin(Math.PI*k);
        if(j%4===0)part(smoke,x,y,z,.2*v,.14*v,.156*v,'#a69d8d',yaw);
        else if(u<.25)part(debris,x,y,z,.072,.061,.066,'#866032',yaw,k*4);
        else part(flash,x,y,z,(.052+.13*v)*(1-k),.015,.017,j%3?'#ffb445':'#fff2ac',yaw,k*.51);
      }
    }
    for(const f of faults){
      if(f.station)continue;
      const p=f.p,a=Math.atan2(-p.dz,p.dx);
      part(smoke,p.x,p.y-.06,p.z,3.42,.18,1.25,'#332922',a);
      for(const k of lanes){
        const q=f.line.at(f.d+3*k,1.36*f.lane);
        for(const m of lanes)part(debris,q.x-.62*m*p.dz,q.y+.13,q.z+.62*m*p.dx,
          1.23,.16,.083,'#645e59',a,-k*.36);
        part(flash,q.x,q.y+.39,q.z,.11,.135,.11,Math.sin(clock*11)>0?'#ff803a':'#e4bc53');
      }
    }
    CITYIMPACT.render(part,smoke,debris,flash);
    for(let i=bursts.length-1;i>=0;i--){
      const {p,start,train}=bursts[i],t=clock-start;
      if(t>2.1){bursts.splice(i,1);continue;}
      const r=(train?2.85:1.59)*Math.sin(Math.min(1,t*1.32+.06)*Math.PI);
      if(r>.01)part(flash,p.x,p.y+.44,p.z,r,r*1.43,r,'#fff3a6');
      for(let j=0;j<34;j++){
        const a=2.399*j,v=1.65+(j%6)*.83,k=t*v;
        const x=p.x+Math.cos(a)*k,z=p.z+Math.sin(a)*k;
        const y=p.y+.24+(2.23+j%8)*t-6.8*t*t;
        if(y<p.y-.6)continue;
        part(j%4?flash:debris,x,y,z,.093,.15,.105,j%4?'#ff8a29':'#534842',a,t*j);
      }
    }
    for(const m of [smoke,debris,flash]){
      m.visible=m.count>0;if(!m.visible)continue;
      m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
    }
  }
  function trackInfo(s,loc=location(s)){
    return {line:loc.line,side:loc.lane>0?1:2,halted:hold(loc.line),
      distance:Math.min(...recesses.map(g=>Math.abs(g-s.u)))};
  }
  function status(s){
    const loc=location(s),piles=pileCount(loc);
    return {...trackInfo(s,loc),piles,limit,chance:chance(piles),
      slipping:slides.some(a=>a.train.line===loc.line && a.side===loc.lane)};
  }
  function stats(){
    return {...score,slipping:slides.length,outages:[...new Set(faults.map(f=>f.line.id))],stations:faults.filter(f=>f.station).map(f=>f.station),stains:stains.length,faults:faults.length,parts:[...pieces.values()].reduce((n,p)=>n+p.length,0)};
  }
  return {build,record,profile,pathOffset,footing,stepTop,runningTime,serviceU,recesses,stair,walk,drop,update,trainAt,hold,fault,stationFault,reset,stats,trackInfo,status};
})();
