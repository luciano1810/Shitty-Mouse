// 猫与乘客共用站场和车门。猫的活动范围取自当前开放的通道。
function railCatZone({session,pos,inConcourse,inVestibule,currentCar,liftAt}){
  const {trackEdge,platformEdge,platformEnd}=RailSection.profile;
  const {platformY,start,end}=RailSection.station;
  const {levels}=CITY3D.stationIndex;
  function catZone(s=session.active){
    if(!s)return null;
    const {st,mode,dir}=s;
    const zone={st,mode,y:s.y,car:currentCar(s),train:s.train||null,lift:liftAt(s),
      onTrack:mode==='track' || mode==='trackSteps',crossing:s.entering};
    if(mode==='track'){
      const line=s.track;
      return {...zone,key:line,u:s.mileage,v:s.offset,aisle:s.offset,point(u,v){
        const flare=RailSection.spread(line,u);
        if(Math.abs(v)>trackEdge+flare || flare===3.6&&Math.abs(v)<3.79 || u<2 || u>line.drawEnd-(line.underground?2:0))return null;
        const p=line.at(u,v);
        p.y+=RailSection.footing(v,flare);
        return p;
      }};
    }
    if(mode!=='hall' && mode!=='platform'){
      zone.key=st.id+':'+mode+':'+s.level+(mode==='lobby'?'':':'+dir);
      if(inConcourse(s) && !zone.lift){
        zone.u=s.a;zone.v=s.b;
        zone.point=(a,b)=>{
          if(!inVestibule(s,a,b) || Math.abs(a)<1.43 && Math.abs(b)<1.4)return null;
          const p=CITY3D.entryPoint(st,a,b);
          if(session.marina.space.blocked(p.x,p.z,.247,.45))return null;
          return {...p,y:session.marina.height(p.z)};
        };
      }
      return zone;
    }
    const hall=mode==='hall';
    const catBlocked=(u,v)=>st.platformSpace.blocked(u,v,.247,.45);
    zone.trailBlocked=!hall && Math.abs(s.u)>=start && Math.abs(s.u)<end && catBlocked(s.u,s.v);
    return {...zone,key:st.id+':'+(hall?'hall':dir),u:s.u,v:s.v,hall,aisle:hall?0:dir*(st.island?2.18:4.2),point(u,v){
      if(hall){
        if(u<st.hallLeft+.55 || u>st.hallRight || Math.abs(v)>7.24)return null;
        if(st.hallSpace.blocked(u,v,.27,.45))return null;
        const p=pos(st,u,v,0);p.y=st.hallHeight;return p;
      }
      const w=v*dir;
      if(st.island)return Math.abs(u)>platformEnd||Math.abs(v)>3.31||catBlocked(u,v)?null:pos(st,u,v,platformY);
      const outer=TIDE_STATION_LINK.apron;
      if(Math.abs(u)>platformEnd || w<platformEdge || w>outer || catBlocked(u,v) ||
        RailSection.serviceU(u)!=null && w<3.87)return null;
      return pos(st,u,v,platformY);
    }};
  }
  // 失去目标后等轿门打开，先对准门中央，再沿本层实际开门方向走到前室。
  function catLiftExit(cab){
    if(cab===session.bayCab){
      const {st,mode}=cab.levels[cab.level];
      return [.78,1.52,2.02].map(a=>({...CITY3D.entryPoint(cab.hub,a,0),y:cab.y,mode,
        u:st.bayU-(st.underground?0:a),v:st.underground?a:0,
        key:st.id+':'+(mode==='hall'?'hall':1),lift:a<1.4?cab:null}));
    }
    const st=levels.get(cab.levels[cab.level].id)||cab.hub;
    const face=cab.faces[cab.level];
    return [.78,1.52,1.98].map(a=>({
      ...CITY3D.entryPoint(cab.hub,face*a,0),y:cab.y,mode:'lobby',
      u:face*a,v:0,
      key:st.id+':lobby:'+cab.level,lift:a<1.4?cab:null
    }));
  }
  return {catZone,catLiftExit};
}
