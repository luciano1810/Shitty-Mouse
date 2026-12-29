// 按站场关系解释轨道里程。两条共轨线路在端点的里程和车门方向互为相反数。
function railRightOfWay(index,viaductGaps,now,section,breaches=[]){
  const {profile,footing,spread,stairY,serviceSteps,serviceU}=RailSection;
  const line=id=>index.lines.get(id);
  const nearest=(l,d)=>l.stations.reduce((a,b)=>Math.abs(a.s-d)<Math.abs(b.s-d)?a:b);
  const lane=v=>v<0?-1:1;
  const sharedEnd=l=>l.id==='red'||l.id==='green';
  function position(s){
    const p=s.track.at(s.mileage,s.offset);
    p.y+=footing(s.offset,spread(s.track,s.mileage));
    return p;
  }
  function stair(s,du,dv){
    const st=s.st,g=serviceU(s.u),l=line(st.lineId);
    let u=s.u+du;
    s.v+=dv;
    const w=s.dir*s.v;
    if(w<=profile.trackEdge){
      s.u=u;s.mode='track';s.track=l;s.mileage=st.s+u;s.offset=s.v;
      return position(s);
    }
    // 只有脚底尚未越过侧壁时才限宽。刚从站台侧面落入梯口，不能被推向梯心。
    const {half,toe,end}=serviceSteps;
    const limit=Math.max(half-HERO3.active.body.waist,Math.abs(s.u-g));
    if(w<end && Math.abs(u-g)>limit &&
       (w<toe || s.y+rat.jumpY+1e-6<l.at(st.s+u).y+profile.platform)){
      u=clamp(u,g-limit,g+limit);
    }
    s.u=u;
    const platform=w>=end || Math.abs(u-g)>=half;
    if(platform){
      s.mode='platform';s.grace=now()+.23;
      // 第一级比站台的安全站位更靠近轨道，跨上去时和直接跳上站台共用留边。
      s.v=s.dir*Math.max(w,profile.platformEdge);
    }
    const p=l.at(st.s+u,s.v);
    p.y+=platform?profile.platform:stairY(w);
    return p;
  }
  function gapAt(rail,d,end=d){
    if(!rail||!viaductGaps.length)return null;
    for(const g of viaductGaps)if(g.line.id===rail.id&&end>=g.lo&&d<=g.hi)return g;
    return null;
  }
  // 站内仍走站台或检修梯。洞口以外，按道床实宽和该处实物栏高判断能否越出。
  function openEdge(s){
    const l=s.track,d=s.mileage;
    if(!section||l.underground||d<(l.portal||0)||d<l.cut?.end||Math.abs(s.u)<=20.5)return null;
    const y=l.at(d).y,fenced=y<section.retainingHeight;
    const broken=breaches.some(b=>b.line===l&&b.side===lane(s.offset)&&d>=b.lo&&d<=b.hi);
    return {top:y+(fenced?section.fenceHeight+.04:broken?0:.175),
      width:section.bedWidth/2+(fenced?.1+HERO3.active.body.waist:0),fenced};
  }
  function walk(s,dx,dz,airFeet=-Infinity){
    const t=s.track.at(s.mileage),du=dx*t.dx+dz*t.dz,dv=RailSection.lateralStep(t,dx,dz);
    const l=s.track;
    let d=s.mileage+du,off=s.offset+dv;
    const previousFlare=spread(l,s.mileage);
    // 红、绿线从相反的方向抵达望潮街。沿共用站场继续走时方向反转，世界位置不变。
    if(d>l.drawEnd && sharedEnd(l)){
      s.track=line(l.id==='green'?'red':'green');
      d=s.track.drawEnd-(d-l.drawEnd);off=-off;
    }
    s.mileage=clamp(d,2,s.track.drawEnd-(sharedEnd(s.track)?0:2));
    const near=nearest(s.track,s.mileage),st=index.physical(near);
    s.st=st;s.line=s.track;s.dir=lane(off)*near.orient;
    s.u=(s.mileage-near.s)*near.orient;
    // 常规边界留在护墙内。明挖段腾空且脚底越过地面栏杆后，可连续跨越墙厚。
    const cut=s.track.cut;
    const over=cut && s.mileage>s.track.portal && s.mileage<cut.end && airFeet>=cut.guard;
    const edge=Number.isFinite(airFeet)&&openEdge(s);
    const clear=edge&&airFeet>=edge.top;
    const trackEdge=over?cut.half+cut.wall:clear?edge.width:profile.trackEdge;
    const flare=spread(s.track,s.mileage);
    if(flare||previousFlare){
      // Carry the transverse distance along the same eased track as the bogies.
      const side=lane(s.offset);
      off+=side*(flare-previousFlare);
      const inner=st.island&&Math.abs(s.u)<20.5?3.79:Math.max(0,flare-1.06);
      s.offset=inner?side*clamp(side*off,inner,flare+trackEdge):clamp(off,-flare-trackEdge,flare+trackEdge);
      s.dir=lane(s.offset)*near.orient;s.v=s.offset*near.orient;
      const p=position(s);
      if(clear&&Math.abs(s.offset)>=flare+trackEdge)p.streetExit=true;
      return p;
    }
    const outward=Math.abs(off)>trackEdge && Math.abs(off)>Math.abs(s.offset) && off*dv>0;
    if(outward && serviceU(s.u,HERO3.active.body.waist)!=null){
      s.mode='trackSteps';s.v=off*near.orient;
      return stair(s,0,0);
    }
    s.offset=clamp(off,-trackEdge,trackEdge);
    s.v=s.offset*near.orient;
    const p=position(s);
    if((over||clear) && Math.abs(s.offset)>=trackEdge)p.streetExit=true;
    return p;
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
  return {position,stair,gapAt,walk,openEdge,location,lane,sharedEnd,line};
}
