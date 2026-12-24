// 污迹统计和故障判定发生在轮轴经过该点的时刻。普通打滑恢复，严重时交给运营停线。
function railSkids({clock,stains,slides,score,hold,lanes,lane,location,causeOf,onSlip,onRecover,onDerail}){
  const limit=4,radius=4.8;
  const {profile,pathOffset}=RailSection;
  function local(a,b){return a.line===b.line && a.lane===b.lane && Math.abs(a.d-b.d)<radius;}
  const chance=n=>n<limit?0:Math.min(92,32+20*(n-limit));
  function pileCount(loc){
    let n=0;
    for(const a of stains)if(!a.poo.expired && local(a,loc))n++;
    return n;
  }
  function drop(s,poo,d){
    // 落地只记下实际位置。无论堆了多少，都不能在这里判定事故或拆掉轨道。
    const loc=location(s,d);
    poo.onTrack=true;
    stains.push({...loc,poo,at:clock()});
    if(stains.length>96)stains.shift().poo.expired=true;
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
    const a=t.slide={train:t,axle,cause:causeOf(hit.poo),start:clock(),duration:severe ? .78 : .94,severe,
      origin:hit.d,side:hit.lane,count,dir:t.dir,speed:Math.abs(delta)/dt};
    slides.push(a);score.slips++;
    onSlip(t,t.line.at(hit.d,hit.off));
  }
  function slideTrains(trains,dt){
    if(dt && stains.length>=limit)for(const t of trains)contact(t,dt);
    for(let j=slides.length-1;j>=0;j--){
      const a=slides[j],t=a.train,u=clamp((clock()-a.start)/a.duration,0,1);
      if(t.disabled){slides.splice(j,1);continue;}
      // 每帧先由线路恢复真实轨迹，再叠加横摆。失稳从受影响车厢向前后传递。
      // 轻微打滑回正，严重打滑时轮组先越出轨头，随后才产生碰撞和停运。
      RailTrain.sway(a,u);
      if(u<1 && !hold(t.line))continue;
      t.slide=null;slides.splice(j,1);
      if(hold(t.line))continue;
      if(a.severe)onDerail(a);
      else{
        score.recovered++;
        onRecover(t,t.cars[a.axle.car].position);
      }
    }
  }
  return {limit,chance,pileCount,drop,slideTrains};
}
