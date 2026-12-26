// 按站场关系解释轨道里程。两条共轨线路在端点的里程和车门方向互为相反数。
function railRightOfWay(index,viaductGaps,now){
  const {profile,footing,spread,stairY,serviceU}=RailSection;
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
    const before=stairY(Math.abs(s.v));
    const w=s.dir*(s.v+dv);
    s.u=clamp(s.u+du,g-.67,g+.67);s.v=s.dir*w;
    const p=l.at(st.s+s.u,s.v);p.y+=stairY(w);
    // 腾空时踏步只改变脚下基准，不能把整段梯高叠加在跳跃上。
    if(rat.jumpY>0)rat.jumpY=Math.max(0,rat.jumpY+before-stairY(w));
    if(w>=3.87){s.mode='platform';s.grace=now()+.23;}
    if(w<=profile.trackEdge){
      s.mode='track';s.track=l;s.mileage=st.s+s.u;s.offset=s.v;
    }
    return p;
  }
  function gapAt(rail,d,end=d){
    if(!rail||!viaductGaps.length)return null;
    for(const g of viaductGaps)if(g.line.id===rail.id&&end>=g.lo&&d<=g.hi)return g;
    return null;
  }
  function walk(s,dx,dz,airFeet=-Infinity){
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
    const near=nearest(s.track,s.mileage),st=index.physical(near);
    s.st=st;s.line=s.track;s.dir=lane(off)*near.orient;
    s.u=(s.mileage-near.s)*near.orient;
    // 常规边界留在护墙内。明挖段腾空且脚底越过地面栏杆后，可连续跨越墙厚。
    const cut=s.track.cut;
    const over=cut && s.mileage>s.track.portal && s.mileage<cut.end && airFeet>=cut.guard;
    const trackEdge=over?cut.half+cut.wall:profile.trackEdge;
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
    const p=position(s);
    if(over && Math.abs(s.offset)>=trackEdge)p.streetExit=true;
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
  return {position,stair,gapAt,walk,location,lane,sharedEnd,line};
}
