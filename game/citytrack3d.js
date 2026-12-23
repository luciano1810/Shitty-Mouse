/* 轨行区使用线路自己的里程和横向偏移。轨道上的污物、受损轨段、可破坏高架箱梁
   与列车独立于同坐标地面街道。只有两条线路真正共轨的望潮街站共享这一段状态。 */
const BAYTRACK=(function(){
  'use strict';
  const limit=4,radius=4.8,lanes=[-1,1],recesses=[-12,17];
  const pieces=new Map(),structures=new Map(),stains=[],faults=[],bursts=[],slides=[];
  const viaductGaps=[],edgeBreaches=[],fallingSpans=[],arcs=[],restores=[],stationRuins=[];
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  let city,clock=0,root,assets,score,liveTrains=[];
  const stock=[];
  let lastPosition=new WeakMap();
  const serviceU=u=>recesses.find(g=>Math.abs(g-u)<.72);
  const key=(l,side)=>l.id+':'+side;
  const line=id=>city?.railways?.find(l=>l.id===id);
  const hub=st=>city?.stations?.find(h=>h.id===st.hubId);
  const nearest=(l,d)=>l.stations.reduce((a,b)=>Math.abs(a.s-d)<Math.abs(b.s-d)?a:b);
  const lane=v=>v<0?-1:1;
  const onPlatform=(l,s)=>l.stations?.some(st=>Math.abs(st.s-s)<21.2);
  function record(rail,side,s,item){
    if(!item)return;
    const id=key(rail,side);
    if(!pieces.has(id))pieces.set(id,[]);
    item.railPart=true;
    pieces.get(id).push({s,item});
  }
  function recordStructure(rail,kind,side,s,item,station=false){
    if(!item)return;
    if(!structures.has(rail.id))structures.set(rail.id,[]);
    item.railPart=true;
    structures.get(rail.id).push({kind,side,s,item,station:!!station});
  }
  function hideItem(item){
    if(!item?.mesh||item._hiddenTrack)return false;
    item._hiddenTrack=true;
    const m=new THREE.Matrix4();
    m.makeScale(0,0,0);
    item.mesh.setMatrixAt(item.index,m);
    item.mesh.instanceMatrix.needsUpdate=true;
    restores.push(()=>{
      item._hiddenTrack=false;
      const orig=new THREE.Matrix4().fromArray(item.m);
      item.mesh.setMatrixAt(item.index,orig);
      item.mesh.instanceMatrix.needsUpdate=true;
    });
    return true;
  }
  const sharedEnd=l=>l.id==='red'||l.id==='green';
  function hideTrackRange(rail,laneSide,lo,hi){
    let n=0;
    const mid=(lo+hi)*.5,half=(hi-lo)*.5;
    const linesToCut=(hi>rail.drawEnd-3.35&&sharedEnd(rail)&&line(rail.id==='red'?'green':'red'))
      ?[rail,line(rail.id==='red'?'green':'red')]:[rail];
    for(const l of linesToCut){
      const shared=l!==rail;
      const center=shared?l.drawEnd+rail.drawEnd-mid:mid;
      const sides=laneSide===0?[-1,1]:[shared?-laneSide:laneSide];
      for(const sd of sides){
        for(const {s,item} of pieces.get(key(l,sd))||[]){
          if(Math.abs(s-center)<=half&&hideItem(item))n++;
        }
      }
    }
    return n;
  }
  function appear(f,visible){
    if(!visible){
      hideTrackRange(f.line,f.lane,f.d-(f.cutBack??3.8),f.d+(f.cutAhead??4.8));
      return;
    }
  }
  function build(env){
    root=env.root;
    city=env.city||city||globalThis.CITY3D;
    const batch=(shape,mat,n)=>{
      const mesh=new THREE.InstancedMesh(shape,mat,n);
      mesh.name='track:effects';mesh.visible=false;mesh.frustumCulled=false;mesh.count=0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(mesh);
      return mesh;
    };
    CITYIMPACT.build({...env,city},blast);
    const rock=new THREE.IcosahedronGeometry(1,0);
    const fallbackTint=c=>new THREE.Color(c);
    assets={tint:env.color||fallbackTint,smoke:batch(rock,env.body,640),debris:batch(env.cube,env.body,1600),
      flash:batch(rock,env.luminous,320),scale:new THREE.Vector3(),matrix:new THREE.Matrix4(),
      rotX:new THREE.Matrix4(),rotZ:new THREE.Matrix4()};
    reset();
  }
  function reset(){
    CITYIMPACT.reset();clock=0;
    for(let i=restores.length-1;i>=0;i--)restores[i]();
    restores.length=0;
    for(const a of stains)a.poo.expired=true;
    for(const a of slides)a.train.slide=null;
    for(const t of liveTrains)t.approachingGap=null;
    stains.length=0;faults.length=0;bursts.length=0;slides.length=0;
    viaductGaps.length=0;edgeBreaches.length=0;fallingSpans.length=0;arcs.length=0;stationRuins.length=0;
    stock.length=0;lastPosition=new WeakMap();
    score={broken:0,trains:0,slips:0,recovered:0,viaductSpans:0,edgeBreaches:0,gapPlunges:0,stationsCollapsed:0};
    if(assets)for(const m of [assets.smoke,assets.debris,assets.flash])m.visible=false;
  }
  // 轨头、轮对、检修梯和角色脚底共用同一纵向基准。
  const profile=Object.freeze({railTop:.13,railWidth:.117,railHeight:.042,
    sleeperTop:.0245,halfGauge:.6,platform:.655,trackEdge:2.43,platformEdge:2.71,platformEnd:18.57,steps:5,
    spacing:7.24,bogie:2.16,axle:.432});
  function footing(offset,flare=0){
    const d=Math.abs(Math.abs(Math.abs(offset)-flare-1.36)-profile.halfGauge);
    const t=clamp((.23-d)/.116,0,1);
    return profile.sleeperTop+.002+(profile.railTop-profile.sleeperTop)*t*t*(3-2*t);
  }
  function position(s){
    const p=s.track.at(s.mileage,s.offset);
    p.y+=footing(s.offset,spread(s.track,s.mileage));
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
    const before=stairY(Math.abs(s.v));
    const w=s.dir*(s.v+dv);
    s.u=clamp(s.u+du,g-.67,g+.67);s.v=s.dir*w;
    const p=l.at(st.s+s.u,s.v);p.y+=stairY(w);
    // 腾空时踏步只改变脚下基准，不能把整段梯高叠加在跳跃上。
    if(rat.jumpY>0)rat.jumpY=Math.max(0,rat.jumpY+before-stairY(w));
    if(w>=3.87){s.mode='platform';s.grace=clock+.23;}
    if(w<=profile.trackEdge){
      s.mode='track';s.track=l;s.mileage=st.s+s.u;s.offset=s.v;
    }
    return p;
  }
  function gapAt(rail,d){
    if(!rail||!viaductGaps.length)return null;
    for(const g of viaductGaps)if(g.line.id===rail.id&&d>=g.lo&&d<=g.hi)return g;
    return null;
  }
  function walk(s,dx,dz,dt){
    const t=s.track.at(s.mileage),du=dx*t.dx+dz*t.dz,dv=dz*t.dx-dx*t.dz;
    const l=s.track;
    let d=s.mileage+du,off=s.offset+dv;
    const previousFlare=spread(l,s.mileage);
    // 红、绿线从相反的方向抵达望潮街。沿共用站场继续走时方向反转，世界位置不变。
    if(d>l.drawEnd && sharedEnd(l)){
      s.track=line(l.id==='green'?'red':'green');
      d=s.track.drawEnd-(d-l.drawEnd);off=-off;
    }
    s.mileage=clamp(d,2,s.track.drawEnd-(sharedEnd(s.track)?0:2));
    const near=nearest(s.track,s.mileage),st=near.shared?hub(near):near;
    s.st=st;s.line=s.track;s.dir=lane(off)*near.orient;
    s.u=(s.mileage-near.s)*near.orient;
    const {trackEdge}=profile;
    const flare=spread(s.track,s.mileage);
    if(flare||previousFlare){
      // Carry the transverse distance along the same eased track as the bogies.
      const side=lane(s.offset);
      off+=side*(flare-previousFlare);
      const inner=st.island&&Math.abs(s.u)<20.5?3.79:Math.max(0,flare-1.06);
      s.offset=inner?side*clamp(side*off,inner,flare+trackEdge):clamp(off,-flare-trackEdge,flare+trackEdge);
      s.dir=lane(s.offset)*near.orient;s.v=s.offset*near.orient;
      return position(s);
    }
    const outward=Math.abs(off)>trackEdge && Math.abs(off)>Math.abs(s.offset) && off*dv>0;
    if(outward && serviceU(s.u)!=null){
      s.mode='trackSteps';s.v=off*near.orient;
      return stair(s,0,0);
    }
    s.offset=clamp(off,-trackEdge,trackEdge);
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
  // Fan the two tracks out over a smooth approach. Rails, bogies, overhead
  // wire and the car bodies use the same centreline through the island.
  const bayStops=new WeakMap();
  function spread(line,d){
    if(!bayStops.has(line))bayStops.set(line,line.stations.find(s=>s.hubId==='central')||null);
    const st=bayStops.get(line);
    if(!st)return 0;
    const k=clamp((55-Math.abs(d-st.s))/34,0,1);
    return 3.6*k*k*(3-2*k);
  }
  function pathOffset(t,d){
    if(!t.leg.turn)return t.dir*(1.36+spread(t.line,d));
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
    if(typeof CITY_NEWS!=='undefined'&&CITY_NEWS.breaking){
      CITY_NEWS.breaking(st.name+'站台设备受损，'+route.name+'本局停运',
        '轨道运营临时中断，请乘客改乘地面交通',{topic:'rail',where:st.name});
    }
    return ()=>{
      const i=faults.indexOf(f);
      if(i>=0)faults.splice(i,1);
    };
  }
  const chance=n=>n<limit?0:Math.min(92,32+20*(n-limit));
  function blast(p,train){
    bursts.push({p,start:clock,train});
    if(train){
      const q={...p,base:p.y,y:p.y+.91,scope:typeof BAYRAIL!=='undefined'&&BAYRAIL.active()?'metro':'street'};
      if(typeof TideDynamics!=='undefined')TideDynamics.emit('wreck_train',q,18,4.1);
      if(typeof WRECK3!=='undefined'){
        WRECK3.scatter(q,'glass',22,1.92);
        WRECK3.scatter(q,'metal',30,2.08);
        WRECK3.plume(q,'dust',2.6,2.8);
      }
    }
    if(typeof rat!=='undefined'&&Math.hypot(p.x-rat.x/40,p.z-rat.y/40)<52){
      G.shake=Math.max(G.shake||0,train?1.24:.76);G.shakeT=.36;
      if(typeof sfx!=='undefined')sfx.blast?.({x:p.x*40,y:p.z*40});
    }
  }

  // 生成高架胸墙破口或断桥坠落混凝土块。
  function spawnFallingChunk(spec){
    const cause=typeof Evidence!=='undefined'?Evidence.active:null;
    if(typeof Evidence!=='undefined'&&cause)Evidence.attach(spec,cause);
    fallingSpans.push(spec);
    if(fallingSpans.length>96)fallingSpans.splice(0,fallingSpans.length-96);
  }

  // 列车冲出高架护栏或爆炸擦边时，摧毁命中侧的混凝土防撞胸墙、接触网立柱与接触线。
  function breachEdge(rail,side,s,halfLen=4.5,fromRat=true,gougeBeam=false){
    if(!rail||rail.underground||s<(rail.portal||0)+2||onPlatform(rail,s))return 0;
    const p0=rail.at(s,2.84*side);
    if(p0.y<2.1)return 0;
    const lo=Math.max((rail.portal||0)+2,s-halfLen),hi=Math.min(rail.drawEnd-2,s+halfLen);
    let brokenParapet=0,brokenMast=0;
    for(const entry of structures.get(rail.id)||[]){
      if(entry.station || entry.s<lo || entry.s>hi)continue;
      if(entry.kind==='parapet'&&entry.side===side){
        if(hideItem(entry.item))brokenParapet++;
      }else if((entry.kind==='wire'||entry.kind==='mast')&&(entry.side===side||Math.abs(entry.s-s)<halfLen*.75)){
        if(hideItem(entry.item)&&entry.kind==='mast')brokenMast++;
      }else if(gougeBeam&&entry.kind==='beam'&&entry.side===side&&Math.abs(entry.s-s)<halfLen*.6){
        hideItem(entry.item);
      }
    }
    if(!brokenParapet&&!brokenMast)return 0;
    score.edgeBreaches++;
    const yaw=Math.atan2(-p0.dz,p0.dx);
    edgeBreaches.push({line:rail,side,s,lo,hi,p:p0,yaw,at:clock});
    arcs.push({x:p0.x,y:p0.y+3.15,z:p0.z,until:clock+4.2,phase:s});
    const chunks=Math.min(7,Math.max(3,Math.ceil((hi-lo)/1.8)));
    for(let i=0;i<chunks;i++){
      const cs=lo+(hi-lo)*(i+.5)/chunks;
      const cp=rail.at(cs,2.88*side);
      const out=1.9+(i%3)*.85;
      spawnFallingChunk({
        x:cp.x,y:cp.y+.12,z:cp.z,
        vx:-cp.dz*side*out+cp.dx*(i%2?.9:-.9),
        vy:.35+(i%3)*.32,
        vz:cp.dx*side*out+cp.dz*(i%2?.9:-.9),
        w:1.18,h:.36,d:.24,c:i%3===0?'#69767d':'#99a2a2',
        yaw,roll:0,pitch:0,spin:side*(2.1+i*.4),pitchSpin:1.4*(i%2?1:-1),
        delay:i*.035,age:0,fromRat,primary:false
      });
    }
    if(brokenMast){
      spawnFallingChunk({
        x:p0.x,y:p0.y+1.9,z:p0.z,
        vx:-p0.dz*side*2.4,vy:.4,vz:p0.dx*side*2.4,
        w:.16,h:3.5,d:.16,c:'#465861',
        yaw,roll:side*.35,pitch:0,spin:side*2.6,pitchSpin:.9,
        delay:.02,age:0,fromRat,primary:false
      });
    }
    const fxAt={x:p0.x,y:p0.y+.24,z:p0.z,base:p0.y,scope:'street'};
    if(typeof WRECK3!=='undefined'){
      WRECK3.scatter(fxAt,'stone',22,1.45);
      WRECK3.scatter({...fxAt,y:p0.y+2.9},'fire',14,1.35);
      WRECK3.plume(fxAt,'dust',1.7,1.85);
    }
    if(typeof CITYDAMAGE!=='undefined'){
      if(brokenParapet)CITYDAMAGE.record('railParapet',fxAt,true,fromRat);
      if(brokenMast)CITYDAMAGE.record('catenary',fxAt,true,fromRat);
    }
    return brokenParapet+brokenMast;
  }

  function plungeIntoGap(t,gap,trains){
    if(!t||t.disabled)return;
    t.approachingGap=null;
    const edgeS=t.dir>0?Math.max(gap.lo,Math.min(t.s,gap.hi)):Math.min(gap.hi,Math.max(t.s,gap.lo));
    const off=pathOffset(t,edgeS),p=t.line.at(edgeS,off);
    const f={line:t.line,d:edgeS,lane:lane(off),p,at:clock,hit:true,origin:gap.s,
      entrySpeed:Math.max(t.speed||0,11.5),intoGap:gap};
    t.disabled=true;t.open=false;t.door=0;t.stop=null;t.slide=null;
    score.trains++;score.gapPlunges++;
    for(const other of trains||liveTrains)if(other.line===t.line&&!other.disabled&&!other.approachingGap){
      other.open=false;other.door=0;
      for(const car of other.cars)car.userData.open(0);
    }
    CITYIMPACT.derail(t,f,{intoGap:true,gap,fromRat:gap.fromRat});
    blast(p,true);
    if(gap.fromRat&&typeof PURSUIT!=='undefined'){
      PURSUIT.record('train',null,{at:p,indirect:true});
    }
    if(typeof CITY_NEWS!=='undefined'&&CITY_NEWS.breaking){
      CITY_NEWS.breaking(t.line.name+'列车冲入高架断口坠落！',
        '多节车厢翻落桥下，现场浓烟滚滚',{topic:'train',where:t.line.name});
    }
  }

  // 炸毁或撞塌整跨轨道高架箱梁（含双线铁轨、枕木、箱梁底板、纵梁、双侧胸墙和接触网）。
  function collapseSpan(rail,s,halfLen=7.6,opts={}){
    if(!rail||rail.underground)return null;
    const minS=Math.max((rail.portal||0)+4,3.5),maxS=rail.drawEnd-3.5;
    if(s<minS||s>maxS||onPlatform(rail,s))return null;
    const center=rail.at(s);
    if(center.y<2.35)return null;
    let lo=Math.max(minS,s-halfLen),hi=Math.min(maxS,s+halfLen);
    for(const st of rail.stations||[]){
      if(st.s<s&&lo<st.s+21.5)lo=Math.max(lo,st.s+21.5);
      if(st.s>s&&hi>st.s-21.5)hi=Math.min(hi,st.s-21.5);
    }
    if(hi-lo<3.6||gapAt(rail,s))return null;
    const fromRat=opts.fromRat??!!(typeof Evidence!=='undefined'&&Evidence.active);
    const cause=typeof Evidence!=='undefined'?Evidence.active:null;
    let hidden=hideTrackRange(rail,0,lo,hi);
    for(const entry of structures.get(rail.id)||[]){
      if(!entry.station && entry.s>=lo&&entry.s<=hi&&hideItem(entry.item))hidden++;
    }
    if(!hidden)return null;
    const gap={line:rail,s:(lo+hi)*.5,lo,hi,p:center,at:clock,fromRat,cause};
    viaductGaps.push(gap);
    score.viaductSpans++;score.broken++;
    if(!fault(rail)){
      faults.push({line:rail,d:gap.s,lane:1,p:center,at:clock,hit:true,viaduct:true});
      if(fromRat&&typeof PURSUIT!=='undefined')PURSUIT.record('rail',null,{at:center,indirect:true});
    }
    if(typeof CITYDAMAGE!=='undefined'){
      CITYDAMAGE.record('viaductSpan',{x:center.x,y:center.y,z:center.z,base:center.y,scope:'street'},true,fromRat);
    }
    for(const endS of [lo,hi]){
      const ep=rail.at(endS);
      arcs.push({x:ep.x,y:ep.y+3.12,z:ep.z,until:clock+5.6,phase:endS});
    }
    // 生成分段坠落的混凝土箱梁、纵梁、胸墙和扭曲钢轨，砸向下方街道或海面。
    const segs=Math.max(3,Math.min(6,Math.round((hi-lo)/2.6)));
    for(let i=0;i<segs;i++){
      const u=lo+(hi-lo)*(i+.5)/segs,segLen=(hi-lo)/segs*.94;
      const gp=rail.at(u),yaw=Math.atan2(-gp.dz,gp.dx);
      spawnFallingChunk({
        x:gp.x,y:gp.y-.48,z:gp.z,
        vx:gp.dx*(i-segs*.5)*.42-gp.dz*((i%2?1:-1)*.55),
        vy:-.35-.25*(i%3),
        vz:gp.dz*(i-segs*.5)*.42+gp.dx*((i%2?1:-1)*.55),
        w:segLen,h:.66,d:5.65,c:'#77848a',
        yaw,roll:0,pitch:0,spin:(i%2?1:-1)*(.75+.18*i),pitchSpin:(i<segs/2?.68:-.68),
        delay:.04*(i%3),age:0,fromRat,primary:i===Math.floor(segs/2),spanR:(hi-lo)*.5
      });
      for(const side of [-1,1]){
        const bp=rail.at(u,1.94*side);
        spawnFallingChunk({
          x:bp.x,y:bp.y-.95,z:bp.z,
          vx:-bp.dz*side*1.35,vy:-.6,vz:bp.dx*side*1.35,
          w:segLen*.96,h:.46,d:.46,c:'#485e69',
          yaw,roll:0,pitch:0,spin:side*1.45,pitchSpin:.52*side,
          delay:.02+.03*i,age:0,fromRat,primary:false
        });
      }
    }
    const fxAt={x:center.x,y:center.y-.2,z:center.z,base:center.y,scope:'street'};
    if(typeof WRECK3!=='undefined'){
      WRECK3.scatter(fxAt,'stone',44,1.72);
      WRECK3.scatter(fxAt,'metal',20,1.58);
      WRECK3.plume(fxAt,'dust',2.8,3.1);
    }
    blast(center,false);
    // 检查本线运行中的列车：已在断口上立即坠落；正高速驶向断口且不足制动距离的列车滑入断口坠落；其余列车紧急停车。
    const spanReach=profile.spacing+3.4;
    for(const t of liveTrains){
      if(t.line!==rail||t.disabled)continue;
      const minCarS=t.s-spanReach,maxCarS=t.s+spanReach;
      if(maxCarS>=lo&&minCarS<=hi){
        if(typeof Evidence!=='undefined'&&cause)Evidence.within(cause,plungeIntoGap,t,gap,liveTrains);
        else plungeIntoGap(t,gap,liveTrains);
        continue;
      }
      const frontS=t.s+t.dir*spanReach;
      const distAhead=t.dir>0?lo-frontS:frontS-hi;
      if(!t.stop&&t.speed>2.1&&distAhead>0&&distAhead<52){
        t.approachingGap=gap;
        t.open=false;t.door=0;
        for(const car of t.cars)car.userData.open(0);
      }else{
        t.open=false;t.door=0;
        for(const car of t.cars)car.userData.open(0);
      }
    }
    if(typeof CITY_NEWS!=='undefined'&&CITY_NEWS.breaking&&typeof rat!=='undefined'&&Math.hypot(center.x-rat.x/40,center.z-rat.y/40)<72){
      CITY_NEWS.breaking(rail.name+'高架桥面坍塌，线路全面中断！',
        '轨道箱梁坠落街面，沿线列车紧急制动',{topic:'rail',where:rail.name});
    }
    return gap;
  }

  function collapsePier(rail,support){
    const p=rail.at(support.s,support.offset||0);
    const saved=[];
    const grid=typeof MAP!=='undefined'?MAP.ground?.grid:null;
    if(grid){
      const gx=Math.floor(p.x),gz=Math.floor(p.z);
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
        const row=grid[gz+dz];
        if(row?.[gx+dx]==='V'&&Math.hypot(gx+dx+.5-p.x,gz+dz+.5-p.z)<1.6){
          saved.push([row,gx+dx,'V']);row[gx+dx]='c';
        }
      }
    }
    const fromRat=!!(typeof Evidence!=='undefined'&&Evidence.active);
    const footAt={x:p.x,y:Math.min(2.4,p.y*.42),z:p.z,base:0,scope:'street'};
    if(typeof WRECK3!=='undefined'){
      WRECK3.scatter(footAt,'stone',34,1.68);
      WRECK3.plume(footAt,'dust',2.6,2.55);
    }
    window.TideDynamics?.emit('collapse',{x:p.x,y:Math.min(5.5,p.y*.72),z:p.z,base:0,scope:'street'},22,4.5);
    collapseSpan(rail,support.s,8.1,{fromRat});
    return ()=>{
      for(const [row,gx,ch] of saved)if(row[gx]==='c')row[gx]=ch;
    };
  }

  function addStationRuin(p,yaw,w,d){
    stationRuins.push({x:p.x,y:p.y,z:p.z,yaw,w,d});
  }

  // 整座高架站/地面站承重结构全部损毁后：切断站区轨道与箱梁、形成废墟与断口、令进站列车坠入废墟。
  function collapseStationTrack(rail,st,fromRat=true){
    if(!rail||!st)return null;
    const lo=Math.max(2,st.s-19.5),hi=Math.min(rail.drawEnd-2,st.s+19.5);
    const center=rail.at(st.s);
    const cause=typeof Evidence!=='undefined'?Evidence.active:null;
    hideTrackRange(rail,0,lo,hi);
    for(const entry of structures.get(rail.id)||[]){
      if(entry.s>=lo&&entry.s<=hi)hideItem(entry.item);
    }
    score.stationsCollapsed=(score.stationsCollapsed||0)+1;
    score.broken++;
    if(!fault(rail)){
      faults.push({line:rail,d:st.s,lane:1,p:center,at:clock,hit:true,viaduct:!st.atGrade,station:st.id});
      if(fromRat&&typeof PURSUIT!=='undefined')PURSUIT.record('rail',null,{at:center,indirect:true});
    }
    const groundY=city?.isSea?.(center.x,center.z)?-.42:(window.CR3?.rawPaving?.(center.x,center.z)??city?.walkHeightAt?.(center.x,center.z)??0);
    const yaw=Math.atan2(-center.dz,center.dx);
    addStationRuin({x:center.x,y:groundY,z:center.z},yaw,34,14);
    for(const endS of [lo,hi]){
      const ep=rail.at(endS);
      arcs.push({x:ep.x,y:ep.y+3.12,z:ep.z,until:clock+6.2,phase:endS});
    }
    // 高架站坍塌：生成大块坠落站台板与屋盖梁，并登记断桥缺口让近处列车冲入废墟
    let gap=null;
    if(!st.atGrade && center.y>=2.2){
      gap={line:rail,s:st.s,lo,hi,p:center,at:clock,fromRat,cause,station:st.id};
      viaductGaps.push(gap);
      const segs=8;
      for(let i=0;i<segs;i++){
        const u=lo+(hi-lo)*(i+.5)/segs,segLen=(hi-lo)/segs*.92;
        const gp=rail.at(u),gy=Math.atan2(-gp.dz,gp.dx);
        spawnFallingChunk({
          x:gp.x,y:gp.y+2.6,z:gp.z,
          vx:gp.dx*(i-segs*.5)*.32-gp.dz*((i%2?1:-1)*1.15),
          vy:-.4-.35*(i%3),
          vz:gp.dz*(i-segs*.5)*.32+gp.dx*((i%2?1:-1)*1.15),
          w:segLen,h:.55,d:11.8,c:i%2?'#4f4b46':'#77848a',
          yaw:gy,roll:0,pitch:0,spin:(i%2?1:-1)*(.55+.16*i),pitchSpin:(i<segs/2?.45:-.45),
          delay:.05*(i%4),age:0,fromRat,primary:i===Math.floor(segs/2),spanR:10
        });
      }
      const spanReach=profile.spacing+3.4;
      for(const t of liveTrains){
        if(t.line!==rail||t.disabled)continue;
        const minCarS=t.s-spanReach,maxCarS=t.s+spanReach;
        if(maxCarS>=lo&&minCarS<=hi){
          if(typeof Evidence!=='undefined'&&cause)Evidence.within(cause,plungeIntoGap,t,gap,liveTrains);
          else plungeIntoGap(t,gap,liveTrains);
          continue;
        }
        const frontS=t.s+t.dir*spanReach;
        const distAhead=t.dir>0?lo-frontS:frontS-hi;
        if(!t.stop&&t.speed>2.1&&distAhead>0&&distAhead<52){
          t.approachingGap=gap;
        }
        t.open=false;t.door=0;
        for(const car of t.cars)car.userData.open(0);
      }
    }else{
      for(const t of liveTrains)if(t.line===rail&&!t.disabled){
        t.open=false;t.door=0;
        for(const car of t.cars)car.userData.open(0);
      }
    }
    const fxAt={x:center.x,y:center.y+.5,z:center.z,base:groundY,scope:'street'};
    if(typeof WRECK3!=='undefined'){
      WRECK3.scatter(fxAt,'stone',52,1.85);
      WRECK3.scatter(fxAt,'glass',32,1.72);
      WRECK3.scatter(fxAt,'metal',28,1.65);
      WRECK3.plume(fxAt,'dust',3.6,3.5);
    }
    blast(center,false);
    return gap;
  }

  // 响应近旁或桥底的剧烈爆炸：可炸塌整跨高架轨道箱梁，或炸碎单侧防撞胸墙与接触网。
  function blastAt(p,r,power,fromRat=false){
    if(!city?.railways||r<1.8||power<.85)return 0;
    const base=p.base??p.y??0;
    let hits=0;
    for(const rail of city.railways){
      if(rail.underground)continue;
      let bestS=-1,bestD2=Infinity,bestPt=null;
      for(const pt of rail.points){
        if(pt.s<(rail.portal||0)+3||pt.s>rail.drawEnd-3||pt.y<2.2)continue;
        const dx=pt.x-p.x,dz=pt.z-p.z,d2=dx*dx+dz*dz;
        if(d2<bestD2){bestD2=d2;bestS=pt.s;bestPt=pt;}
      }
      if(!bestPt||bestD2>(r+6.5)**2)continue;
      // 精细局部寻优里程
      for(const step of [2,.5]){
        for(const dir of [-1,1]){
          const candS=clamp(bestS+dir*step,(rail.portal||0)+3,rail.drawEnd-3);
          const cp=rail.at(candS);
          const d2=(cp.x-p.x)**2+(cp.z-p.z)**2;
          if(d2<bestD2){bestD2=d2;bestS=candS;bestPt=cp;}
        }
      }
      if(onPlatform(rail,bestS)||bestPt.y<2.35)continue;
      const horiz=Math.sqrt(bestD2),dy=Math.abs(base-bestPt.y);
      const underBlast=base<bestPt.y&&bestPt.y-base<4.4&&power>=1.55&&horiz<r*.85+2.2;
      if((dy<2.35&&horiz<r+2.4&&power>=1.2)||underBlast){
        if(collapseSpan(rail,bestS,clamp(3.8+r*.62,4.8,8.4),{fromRat}))hits++;
      }else if(dy<2.6&&horiz<r+3.4&&power>=.95){
        const lat=(p.z-bestPt.z)*bestPt.dx-(p.x-bestPt.x)*bestPt.dz;
        if(breachEdge(rail,lat>=0?1:-1,bestS,clamp(2.4+r*.5,3.2,5.6),fromRat))hits++;
      }
    }
    return hits;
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
  }
  function runningTime(t,dt){
    if(t.approachingGap&&!t.disabled)return t.stop?0:dt*.78;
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
      if(typeof CITY_NEWS!=='undefined'&&CITY_NEWS.breaking){
        CITY_NEWS.breaking(t.line.name+'列车碾过异物突发打滑！',
          '车厢剧烈横摆，调度中心拉响警报',{topic:'train',where:t.line.name});
      }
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
    const f={line:t.line,d,lane:lane(off),p,at:clock,hit:true,origin:a.origin,
      entrySpeed:a.speed,cutBack:4.4,cutAhead:6.2};
    t.disabled=true;t.open=false;t.door=0;t.stop=null;t.approachingGap=null;
    faults.push(f);score.trains++;score.broken++;
    // 时刻表本帧已经刷新过。其他站台也要立即停办乘降，不能再放行一帧。
    for(const other of trains)if(other.line===t.line && !other.disabled){
      other.open=false;other.door=0;other.approachingGap=null;
      for(const car of other.cars)car.userData.open(0);
    }
    CITYIMPACT.derail(t,f);
    appear(f,false);
    blast(p,true);
    PURSUIT.record('train',null,{at:p});
    PURSUIT.record('rail',null,{at:p});
    if(typeof CITY_NEWS!=='undefined'&&CITY_NEWS.breaking){
      CITY_NEWS.breaking(t.line.name+'列车出轨，轨道受损本局停运！',
        '车厢脱离轨道，抢修与理赔人员紧急赶赴现场',{topic:'train',where:t.line.name});
    }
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
        car.rotation.x+=.125*swing;
      }
      if(u<1 && !hold(t.line))continue;
      t.slide=null;slides.splice(j,1);
      if(hold(t.line))continue;
      if(a.severe)Evidence.within(a.cause,derail,a,trains);
      else{
        score.recovered++;
        if(near(t.cars[a.axle.car].position)&&typeof CITY_NEWS!=='undefined'&&CITY_NEWS.breaking){
          CITY_NEWS.breaking(t.line.name+'打滑列车涉险恢复平稳',
            '乘客虚惊一场，线路暂未停运',{topic:'rail',where:t.line.name,kind:'info',color:'#8fe8ff'});
        }
      }
    }
  }
  function stepApproachingGaps(trains,dt){
    if(!dt||!viaductGaps.length)return;
    const spanReach=profile.spacing+3.15;
    for(const t of trains){
      const gap=t.approachingGap;
      if(!gap||t.disabled)continue;
      if(t.stop||t.speed<.22||clock-gap.at>6.8){t.approachingGap=null;continue;}
      const frontS=t.s+t.dir*spanReach;
      const entered=t.dir>0?frontS>=gap.lo:frontS<=gap.hi;
      if(entered){
        if(typeof Evidence!=='undefined'&&gap.cause)Evidence.within(gap.cause,plungeIntoGap,t,gap,trains);
        else plungeIntoGap(t,gap,trains);
      }
    }
  }
  function stepFallingSpans(dt){
    if(!dt||!fallingSpans.length)return;
    for(let i=fallingSpans.length-1;i>=0;i--){
      const c=fallingSpans[i];
      c.age+=dt;
      if(c.age<=c.delay)continue;
      if(c.settled){
        c.settled-=dt;
        if(c.settled<=0)fallingSpans.splice(i,1);
        continue;
      }
      c.vy-=12.5*dt;
      c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;
      c.roll+=c.spin*dt;c.pitch+=c.pitchSpin*dt;
      const sea=city?.isSea?.(c.x,c.z);
      const groundY=sea?-.42:(window.CR3?.rawPaving?.(c.x,c.z)??city?.walkHeightAt?.(c.x,c.z)??0);
      if(c.y<=groundY+c.h*.34&&c.vy<0){
        if(sea){
          const at={x:c.x,y:0,z:c.z,base:-.42,scope:'street'};
          if(typeof WRECK3!=='undefined'){
            WRECK3.scatter(at,'water',18,1.35);
            WRECK3.plume(at,'water',1.2,1.5);
          }
          fallingSpans.splice(i,1);
          continue;
        }
        c.y=groundY+c.h*.32+.03;
        c.vy=0;c.vx=0;c.vz=0;c.spin=0;c.pitchSpin=0;
        c.roll*=.35;c.pitch*=.28;
        c.settled=c.primary?9.5:4.2;
        const at={x:c.x,y:groundY+.32,z:c.z,base:groundY,scope:'street',fromRat:c.fromRat};
        if(typeof WRECK3!=='undefined'){
          WRECK3.scatter(at,'stone',c.primary?22:9,c.primary?1.5:1.05);
          WRECK3.plume(at,'dust',c.primary?2.1:1.1,c.primary?2.2:1.15);
        }
        if(c.primary){
          const impactGround=()=>{
            if(typeof RoadDamage!=='undefined')RoadDamage.blast(at,3.8,1.55);
            if(typeof CITYDAMAGE!=='undefined')CITYDAMAGE.area(at,Math.min(4.2,(c.spanR||6)*.65),c.fromRat,{amount:8,facades:3});
          };
          if(typeof Evidence!=='undefined'&&Evidence.of(c))Evidence.within(c,impactGround);
          else impactGround();
          if(typeof rat!=='undefined'&&Math.hypot(c.x-rat.x/40,c.z-rat.y/40)<42){
            G.shake=Math.max(G.shake||0,.95);G.shakeT=.25;
            if(typeof sfx!=='undefined')sfx.blast?.({x:c.x*40,y:c.z*40});
          }
        }
      }else if(c.y<-5){
        fallingSpans.splice(i,1);
      }
    }
  }
  // 逐节记录真实车身的扫过范围。望潮街共轨、渡线和坡道都按实际位置判定。
  function sampleTrains(trains,dt){
    stock.length=0;
    const px=rat.x/40,pz=rat.y/40;
    for(const t of trains){
      if(t.disabled)continue;
      for(const car of t.cars){
        const {x,y,z}=car.position;
        if(Math.abs(x-px)>95 || Math.abs(z-pz)>95)continue;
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
    liveTrains=trains||[];
    for(let i=stains.length-1;i>=0;i--)if(clock-stains[i].at>Stains.duration(60) || stains[i].poo.expired){
      stains[i].poo.expired=true;stains.splice(i,1);
    }
    // 先推进上一帧的残骸与坠落箱梁，刚脱轨的车厢本帧仍停留在撞击点。
    CITYIMPACT.update(dt);
    stepFallingSpans(dt);
    stepApproachingGaps(liveTrains,dt);
    slideTrains(liveTrains,dt);
    sampleTrains(liveTrains,dt);
    render();
  }
  function render(){
    const {scale,matrix,rotX,rotZ,tint,smoke,debris,flash}=assets;
    smoke.count=debris.count=flash.count=0;
    const part=(m,x,y,z,w,h,d,c,yaw=0,spin=0,pitch=0)=>{
      if(m.count>=m.instanceMatrix.count || Math.abs(x-rat.x/40)>88 || Math.abs(z-rat.y/40)>88)return;
      matrix.makeRotationY(yaw);
      if(pitch)matrix.multiply(rotX.makeRotationX(pitch));
      if(spin)matrix.multiply(rotZ.makeRotationZ(spin));
      matrix.scale(scale.set(w,h,d));matrix.setPosition(x,y,z);
      m.setMatrixAt(m.count,matrix);m.setColorAt(m.count++,tint(c));
    };
    // 打滑或冲向断桥紧急制动时产生轮下飞溅、白烟和擦轨火星。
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
    for(const t of liveTrains)if(t.approachingGap&&!t.disabled){
      const p=t.line.at(t.s,pathOffset(t,t.s));
      const yaw=Math.atan2(-p.dz,p.dx);
      for(let j=0;j<12;j++){
        const k=(clock*4.2+j*.37)%1,side=j%2?1:-1;
        const r=side*profile.halfGauge,d=-t.dir*k*2.6;
        part(j%3?flash:smoke,p.x+d*p.dx-r*p.dz,p.y+.18+.14*Math.sin(Math.PI*k),p.z+d*p.dz+r*p.dx,
          j%3?.16:.24,j%3?.022:.16,j%3?.024:.18,j%3?'#ffbe4f':'#b5aba0',yaw);
      }
    }
    // 坠落中及落地的混凝土箱梁、纵梁与胸墙断块。
    for(const c of fallingSpans){
      if(c.age<=c.delay)continue;
      part(debris,c.x,c.y,c.z,c.w,c.h,c.d,c.c,c.yaw,c.roll,c.pitch);
    }
    // 坍塌车站 / 坍塌地铁口的立体废墟堆（倾斜顶板、碎混凝土块、焦黑尘基与扭曲钢筋）。
    for(const r of stationRuins){
      const ca=Math.cos(r.yaw),sa=-Math.sin(r.yaw);
      const put=(m,u,y,v,w,h,d,col,dyaw=0,spin=0,pitch=0)=>{
        part(m,r.x+u*ca-v*sa,r.y+y,r.z+u*sa+v*ca,w,h,d,col,r.yaw+dyaw,spin,pitch);
      };
      put(smoke,0,.06,0,r.w*.92,.14,r.d*.88,'#312c29');
      const cols=Math.max(2,Math.min(6,Math.round(r.w/5.5)));
      for(let i=0;i<cols;i++){
        const u=((i+.5)/cols-.5)*r.w*.78;
        const v=(i%2?1:-1)*r.d*.22;
        put(debris,u,.52+(i%3)*.22,v,Math.min(5.2,r.w/cols*1.05),.42,Math.min(5.8,r.d*.52),
          i%3===0?'#6e7478':i%2?'#988e80':'#4b4844',(i%2?.18:-.22),(i%2?.26:-.31),(i%3-.9)*.18);
        put(debris,u+1.1,.95,-v*.7,.14,1.65,.14,'#383e45',.3*i,.52*(i%2?1:-1),.34);
      }
    }
    // 断桥两端的箱梁残茬、外露扭曲钢筋与下垂断轨。
    for(const g of viaductGaps){
      for(const [endSign,endS] of [[-1,g.lo],[1,g.hi]]){
        const ep=g.line.at(endS),yaw=Math.atan2(-ep.dz,ep.dx);
        part(debris,ep.x-endSign*.22*ep.dx,ep.y-.46,ep.z-endSign*.22*ep.dz,.48,.68,5.68,'#6a767c',yaw);
        part(smoke,ep.x+endSign*.35*ep.dx,ep.y-.18,ep.z+endSign*.35*ep.dz,.95,.32,4.6,'#2d2825',yaw);
        for(let k=-2;k<=2;k++){
          const off=k*1.12,bx=ep.x+endSign*.38*ep.dx-off*ep.dz,bz=ep.z+endSign*.38*ep.dz+off*ep.dx;
          part(debris,bx,ep.y-.38+(k%2)*.12,bz,.82,.042,.042,'#363d42',yaw,-endSign*.28);
        }
      }
    }
    // 被列车撞碎的高架防撞胸墙锯齿状豁口残茬。
    for(const b of edgeBreaches){
      for(const endS of [b.lo,b.hi]){
        const ep=b.line.at(endS,2.84*b.side),yaw=Math.atan2(-ep.dz,ep.dx);
        part(debris,ep.x,ep.y+.05,ep.z,.36,.32,.21,'#7d8789',yaw,.22*b.side);
        part(debris,ep.x,ep.y+.18,ep.z,.52,.032,.032,'#383f45',yaw,-.31*b.side);
      }
    }
    // 接触网断线电弧爆闪。
    for(let i=arcs.length-1;i>=0;i--){
      const a=arcs[i];
      if(clock>a.until){arcs.splice(i,1);continue;}
      if(Math.sin(clock*31+a.phase*3)>.15){
        part(flash,a.x,a.y,a.z,.24,.24,.24,Math.sin(clock*47)>0?'#a8ecff':'#ffd478',clock*5);
      }
    }
    for(const f of faults){
      if(f.station||f.viaduct)continue;
      const p=f.p,a=Math.atan2(-p.dz,p.dx);
      part(smoke,p.x,p.y-.06,p.z,3.42,.18,1.25,'#332922',a);
      for(const k of lanes){
        const d=f.d+3*k,q=f.line.at(d,(1.36+spread(f.line,d))*f.lane);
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
    return {...score,slipping:slides.length,outages:[...new Set(faults.map(f=>f.line.id))],
      stations:faults.filter(f=>f.station).map(f=>f.station),stains:stains.length,
      faults:faults.length,viaductGaps:viaductGaps.length,fallingSpans:fallingSpans.length,
      parts:[...pieces.values()].reduce((n,p)=>n+p.length,0),
      structures:[...structures.values()].reduce((n,p)=>n+p.length,0)};
  }
  return {build,record,recordStructure,hideItem,breachEdge,collapseSpan,collapsePier,collapseStationTrack,addStationRuin,blastAt,gapAt,
    profile,spread,pathOffset,footing,stepTop,runningTime,serviceU,recesses,stair,walk,drop,
    update,trainAt,hold,fault,stationFault,reset,stats,trackInfo,status};
})();
