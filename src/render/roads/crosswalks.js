function roadCrosswalks(city,plan,stats,strips){
  const {addPolyStrip}=strips;
  const {lerp}=CityMath;
  const {PAINT_LIFT}=RoadDesign;
  const {RESERVED, carriageAt, faceKey, onFace, streetFaces}=RoadSurface;
  function safeLanding(road,along){
    if(city.site){
      const p=plan.streetSample(road,along);
      if(newBayRoads.ramp(p.x,p.z,1.6)||newBayRoads.replaced(road.id,p.x,p.z))return false;
    }
    if(road.walk<.63)return false;
    const half=road.width*.5;
    for(const gap of [-.79,0,.79]){
      const p=plan.streetSample(road,along+gap);
      for(const side of [-1,1]){
        for(const d of [.05,Math.min(.86,.2+road.walk*.76)]){
          const x=p.x+p.nx*side*(half+d),z=p.z+p.nz*side*(half+d);
          if(plan.inOldCity(x,z)||city.buildingAt(x,z)||city.isSea(x,z)||
            carriageAt(x,z,road.index,.08))return false;
          const list=streetFaces.get(faceKey(x,z));
          if(list)for(const f of list)if(f.kind===RESERVED&&onFace(f,x,z))return false;
        }
      }
      if(carriageAt(p.x,p.z,road.index,.23))return false;
    }
    return true;
  }
  function addPolyCrosswalk({road,other,d:center,sin}){
    const half=road.width/2,y=road.surfaceY+PAINT_LIFT;
    road.zebras??=[];
    // 沿里程寻找两端都能接到人行道的第一处位置，斜交口比直交口多退一个转角。
    for(const dir of [-1,1]){
      let along=null;
      for(let extra=0;extra<=4.4;extra+=.36){
        const dist=other.width/(2*sin)+1.34+extra,u=center+dir*dist;
        if(!road.closed&&(u<1.7||u>road.length-1.7))break;
        const s=(u+road.length)%road.length;
        if(road.zebras.some(t=>{
          const gap=Math.abs(t-s);
          return (road.closed?Math.min(gap,road.length-gap):gap)<5.1;
        }))break;
        if(!safeLanding(road,s))continue;
        along=s;break;
      }
      if(along===null)continue;
      road.zebras.push(along);
      // 与弯道共享两侧法线。平面标线省掉每根白条的五个不可见侧面。
      const a=plan.streetSample(road,along-.74),b=plan.streetSample(road,along+.74);
      const bars=Math.max(4,Math.round((road.width-.35)/.56)),space=(road.width-.4)/bars;
      for(let i=0;i<bars;i++){
        const v=(i+.5-bars/2)*space;
        addPolyStrip('mark',a,b,v-space*.245,v+space*.245,y,[.56,.555,.52],1);
      }
      if(road.width>=3.8){
        const stop=along+dir*1.34;
        const c=plan.streetSample(road,stop-.085),d=plan.streetSample(road,stop+.085);
        const v=-dir*half*.5;
        addPolyStrip('mark',c,d,v-.414*half,v+.414*half,y,[.53,.52,.50],1);
      }
      stats.crosswalks++;
    }
  }
  // Locate the transfer axis by chainage, so both kerbs and the white
  // stripes follow the curved island road, even after resampling its bends.
  function marinaCrosswalk(r){
    if(!r)return;
    const x=city.site.marina.streetX;
    for(let i=1;i<r.samples.length;i++){
      const a=r.samples[i-1],b=r.samples[i];
      if(Math.abs(a.z-604.75)>2||(a.x-x)*(b.x-x)>0||a.x===b.x)continue;
      const d=r.marinaCross=lerp(a.d,b.d,(x-a.x)/(b.x-a.x));
      (r.zebras??=[]).push(d);
      const y=r.surfaceY+PAINT_LIFT,ink=[.674,.672,.61],half=r.width/2;
      const start=plan.streetSample(r,d-2.6),end=plan.streetSample(r,d+2.6);
      for(let n=0;n<10;n++){
        const t=(n-4.5)*(r.width-.45)/10;
        addPolyStrip('mark',start,end,t-.158,t+.158,y,ink,1);
      }
      for(const sign of [-1,1]){
        const u=d+sign*4.22,v=-sign*half/2;
        addPolyStrip('mark',plan.streetSample(r,u-.112),plan.streetSample(r,u+.112),
          v-half*.43,v+half*.43,y,ink,1);
      }
      stats.crosswalks++;return;
    }
  }
  function buildPolyCrosswalks(){
    if(city.site?.marina)marinaCrosswalk(plan.streets.find(r=>r.id==='sail-loop'));
    const done = new Set();
    for (const ix of plan.junctions){
      const arms=ix.arms;
      if(!arms.some(a=>a.paint))continue;
      const key = Math.round(ix.x / 8) + ',' + Math.round(ix.z / 8);
      if (done.has(key)) continue;
      done.add(key);
      for(const arm of arms)if(arm.paint)addPolyCrosswalk(arm);
    }
  }

  // 从老城路口边缘放坡，对齐外街实际宽度（堤岸街巷比老街窄）。
  return {buildPolyCrosswalks};
}
