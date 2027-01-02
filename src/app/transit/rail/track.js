/* 轨行区使用线路自己的里程和横向偏移。轨道上的污物、受损轨段、可破坏高架箱梁
   与列车独立于同坐标地面街道。只有两条线路真正共轨的望潮街站共享这一段状态。 */
const BAYTRACK=(function(){
  'use strict';
  const newStats=()=>({broken:0,trains:0,slips:0,recovered:0,viaductSpans:0,edgeBreaches:0,gapPlunges:0,stationsCollapsed:0});
  const lanes=[-1,1];
  const pieces=new Map(),structures=new Map(),stains=[],faults=[],bursts=[],slides=[];
  const viaductGaps=[],edgeBreaches=[],fallingSpans=[],arcs=[],restores=[],stationRuins=[];
  let liveTrains=[];
  const score=newStats();
  const data={score,clock:0,lanes,structures,stains,faults,bursts,slides,viaductGaps,edgeBreaches,fallingSpans,arcs,stationRuins};
  const {profile,pathOffset,recesses}=RailSection;
  const service=RailService.interruptions();
  const {fault,hold}=service;
  const running=id=>!hold(CITY3D.stationIndex.lines.get(id));
  const directions=railDirections(CITY3D.stationIndex,running);
  const key=(l,side)=>l.id+':'+side;
  const contacts=trainContacts();
  const {trainAt}=contacts;
  const {position,stair,gapAt,walk,openEdge,location,lane,sharedEnd,line}=
    railRightOfWay(CITY3D.stationIndex,viaductGaps,()=>data.clock,CITY3D.railSection,edgeBreaches);
  const display=trackDisplay(restores,gapAt);
  const {hideItem}=display;
  const {limit,chance,pileCount,drop,slideTrains}=railSkids({
    ...data,clock:()=>data.clock,hold,lane,location,causeOf:poo=>Evidence.of(poo),onSlip,onRecover,
    onDerail:a=>Evidence.within(a.cause,derail,a)
  });
  const {breachEdge,collapseSpan,collapsePier,addStationRuin,collapseStationTrack,blastAt,stepFallingSpans}=
    railStructures(data,{hideItem,hideTrackRange,gapAt,breakTrack,blast,brakeAtGap});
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
  function hideTrackRange(rail,laneSide,lo,hi){
    let n=0;
    const mid=(lo+hi)*.5,half=(hi-lo)*.5;
    const other=hi>rail.drawEnd-3.35&&sharedEnd(rail)&&line(rail.id==='red'?'green':'red');
    for(const l of other?[rail,other]:[rail]){
      const before=n;
      const shared=l!==rail;
      const center=shared?l.drawEnd+rail.drawEnd-mid:mid;
      const sides=laneSide===0?[-1,1]:[shared?-laneSide:laneSide];
      for(const sd of sides){
        for(const {s,item} of pieces.get(key(l,sd))||[]){
          if(Math.abs(s-center)<=half&&hideItem(item))n++;
        }
      }
      if(shared&&n>before)suspend(l);
    }
    return n;
  }
  function build(env,trains){
    liveTrains=trains;
    CITYIMPACT.build(env,blast);
    display.build(env);
  }
  function reset(){
    service.newRun();
    CITYIMPACT.reset();data.clock=0;
    for(let i=restores.length-1;i>=0;i--)restores[i]();
    restores.length=0;
    for(const a of stains)a.poo.expired=true;
    for(const a of slides)a.train.slide=null;
    for(const t of liveTrains)t.approachingGap=null;
    stains.length=0;faults.length=0;bursts.length=0;slides.length=0;
    viaductGaps.length=0;edgeBreaches.length=0;fallingSpans.length=0;arcs.length=0;stationRuins.length=0;
    contacts.reset();
    Object.assign(score,newStats());
    display.reset();
  }
  function closeDoors(t){
    t.open=false;t.door=0;
    for(const car of t.cars){
      car.door=0;
      TrainModels.doors(car);
    }
  }
  function suspend(route,temporary=false){
    if(!service.suspend(route,data.clock,temporary))return false;
    for(const t of liveTrains)if(t.line===route&&!t.disabled)closeDoors(t);
    return true;
  }
  // 沿用设备自身的修复回调。最后一台控制柜恢复后，列车从制动时刻的运行图继续。
  function stationFault(route,st){
    const f={line:route,station:st.id,d:st.s,at:data.clock};
    faults.push(f);
    if(suspend(route,true)){
      CITY_NEWS.breaking(st.name+'站台设备受损，'+route.name+'暂停运营',
        '维修人员正在抢修，乘客可改乘其他线路',{topic:'rail',where:st.name});
    }
    return ()=>{
      const i=faults.indexOf(f);
      if(i<0)return;
      faults.splice(i,1);
      if(!faults.some(other=>other.line.id===route.id)&&service.resume(route)){
        CITY_NEWS.breaking(st.name+'设备修复，'+route.name+'恢复运营',
          '列车已按原班次继续运行，请留意站台到站屏',{topic:'rail',where:st.name,kind:'info'});
      }
    };
  }
  function breakTrack(f,fromRat){
    faults.push(f);
    if(suspend(f.line)&&fromRat)Claims.record('rail',null,{at:f.p,indirect:true});
  }
  function blast(p,train){
    bursts.push({p,start:data.clock,train});
    if(train){
      const q={...p,base:p.y,y:p.y+.91,scope:BAYRAIL.active()?'metro':'street'};
      TideDynamics.emit('wreck_train',q,18,4.1);
      WRECK3.scatter(q,'glass',22,1.92);
      WRECK3.scatter(q,'metal',30,2.08);
      WRECK3.plume(q,'dust',2.6,2.8);
    }
    if(Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<52){
      G.shake=Math.max(G.shake||0,train?1.24:.76);G.shakeT=.36;
      sfx.blast({x:p.x*TILE,y:p.z*TILE});
    }
  }
  // 桥面与站台共用同一制动距离，已越过断口的车厢立即坠落。
  function brakeAtGap(gap){
    const {line,lo,hi,cause}=gap;
    const reach=profile.spacing+3.4;
    for(const t of liveTrains){
      if(t.line!==line||t.disabled)continue;
      if(t.s+reach>=lo&&t.s-reach<=hi){
        if(cause)Evidence.within(cause,plungeIntoGap,t,gap);
        else plungeIntoGap(t,gap);
        continue;
      }
      const front=t.s+t.dir*reach;
      const dist=t.dir>0?lo-front:front-hi;
      if(!t.stop&&t.speed>2.1&&dist>0&&dist<52)t.approachingGap=gap;
    }
  }
  function plungeIntoGap(t,gap){
    if(!t||t.disabled)return;
    t.approachingGap=null;
    const edgeS=clamp(t.s,gap.lo,gap.hi);
    const off=pathOffset(t,edgeS),p=t.line.at(edgeS,off);
    const f={line:t.line,d:edgeS,lane:lane(off),p,at:data.clock,hit:true,origin:gap.s,
      entrySpeed:Math.max(t.speed||0,11.5),intoGap:gap};
    RailTrain.disable(t);
    score.trains++;score.gapPlunges++;
    CITYIMPACT.derail(t,f,{intoGap:true,gap,fromRat:gap.fromRat});
    blast(p,true);
    if(gap.fromRat){
      Claims.record('train',null,{at:p,indirect:true});
    }
    CITY_NEWS.breaking(t.line.name+'列车冲入高架断口坠落！',
      '多节车厢翻落桥下，现场浓烟滚滚',{topic:'train',where:t.line.name});
  }
  function near(p){
    return Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<48 &&
      Math.abs((BAYRAIL.height()??0)-p.y)<22;
  }
  function derail(a){
    const t=a.train;
    // 断口留在失控轮组撞击的位置，车厢已经从最初的污点向前滑出了一段。
    const d=clamp(t.s+a.axle.offset,0,t.line.drawEnd);
    const off=pathOffset(t,d),p=t.line.at(d,off);
    const f={line:t.line,d,lane:lane(off),p,at:data.clock,hit:true,origin:a.origin,
      entrySpeed:a.speed,cutBack:4.4,cutAhead:6.2};
    RailTrain.disable(t);
    faults.push(f);score.trains++;score.broken++;
    suspend(t.line);
    CITYIMPACT.derail(t,f);
    hideTrackRange(f.line,f.lane,f.d-f.cutBack,f.d+f.cutAhead);
    blast(p,true);
    Claims.record('train',null,{at:p});
    Claims.record('rail',null,{at:p});
    CITY_NEWS.breaking(t.line.name+'列车出轨，轨道受损本局停运！',
      '车厢脱离轨道，抢修与理赔人员紧急赶赴现场',{topic:'train',where:t.line.name});
  }
  function onSlip(t,p){
    if(!near(p))return;
    sfx.carSkid();
    G.shake=Math.max(G.shake,.22);G.shakeT=.19;
    CITY_NEWS.breaking(t.line.name+'列车碾过异物突发打滑！',
      '车厢剧烈横摆，调度中心拉响警报',{topic:'train',where:t.line.name});
  }
  function onRecover(t,p){
    if(near(p))CITY_NEWS.breaking(t.line.name+'打滑列车涉险恢复平稳',
      '乘客虚惊一场，线路暂未停运',{topic:'rail',where:t.line.name,kind:'info',color:'#8fe8ff'});
  }
  function stepApproachingGaps(trains,dt){
    if(!dt||!viaductGaps.length)return;
    const spanReach=profile.spacing+3.15;
    for(const t of trains){
      const gap=t.approachingGap;
      if(!gap||t.disabled)continue;
      if(t.stop||t.speed<.22||data.clock-gap.at>6.8){t.approachingGap=null;continue;}
      const frontS=t.s+t.dir*spanReach;
      const entered=t.dir>0?frontS>=gap.lo:frontS<=gap.hi;
      if(entered){
        if(gap.cause)Evidence.within(gap.cause,plungeIntoGap,t,gap);
        else plungeIntoGap(t,gap);
      }
    }
  }
  function update(now,dt){
    data.clock=now;
    for(let i=stains.length-1;i>=0;i--)if(data.clock-stains[i].at>Stains.duration(60) || stains[i].poo.expired){
      // 这里只移出列车打滑判定，车站物品列表仍保留干痕。
      const p=stains[i].poo;
      p.grip=0;p.slipChance=0;
      stains.splice(i,1);
    }
    // 先推进上一帧的残骸与坠落箱梁，刚脱轨的车厢本帧仍停留在撞击点。
    CITYIMPACT.update(dt);
    stepFallingSpans(dt);
    stepApproachingGaps(liveTrains,dt);
    slideTrains(liveTrains,dt);
    contacts.sampleTrains(liveTrains,dt);
    display.render(data,data.clock,liveTrains,near,CITYIMPACT.render);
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
    return {...score,slipping:slides.length,outages:service.outages(),
      stations:faults.filter(f=>f.station).map(f=>f.station),stains:stains.length,
      faults:faults.length,viaductGaps:viaductGaps.length,fallingSpans:fallingSpans.length,
      parts:[...pieces.values()].reduce((n,p)=>n+p.length,0),
      structures:[...structures.values()].reduce((n,p)=>n+p.length,0)};
  }
  return {build,record,recordStructure,hideItem,breachEdge,collapseSpan,collapsePier,collapseStationTrack,addStationRuin,blastAt,gapAt,
    get passageRevision(){return viaductGaps.length+stationRuins.length;},
    get clock(){return data.clock;},position,stair,walk,openEdge,drop,
    update,trainAt,hold,fault,running,directions,served:directions.served,stationFault,suspend,reset,stats,trackInfo,status};
})();
