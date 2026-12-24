// 按真实入口和站场登记承重件。坍塌和停运分别由建筑与轨道运营处理。
function stationFailures({session,cabins,pendingPiers,stationRestores,stopMoving}){
  const {lines,levels,hubOf,lineOf,platforms}=CITY3D.stationIndex;
  function registerStationPier(stationId,o,support){
    let bag=pendingPiers.get(stationId);
    if(!bag)pendingPiers.set(stationId,bag=[]);
    bag.push({o,support});
  }

  function collapseHubEntry(hub,p){
    if(!hub || hub._entryRuined)return;
    hub._entryRuined=true;
    const fromRat=!!(Evidence.active);
    for(const o of hub._entryParts||[])if(!o.broken)CITYPARTS.remove(o);
    if(hub._entryPanels)CITYPARTS.remove(hub._entryPanels);
    for(const it of hub._entryItems||[]){
      if(it.m && it.m[13]>=-.35)BAYTRACK.hideItem(it);
    }
    const cab=cabins.get(hub.id);
    const hasUnderground=platforms(hub).some(s=>s.underground);
    if(cab && !hasUnderground){
      const prevVis=cab.frame.visible;
      cab.frame.visible=false;
      stationRestores.push(()=>{cab.frame.visible=prevVis;});
    }
    const center=CITY3D.entryPoint(hub,2.2,.8);
    const groundY=CR3.rawPaving(center.x,center.z)??CITY3D.walkHeightAt(center.x,center.z)??0;
    const yaw=Math.atan2(hub.facing.x,hub.facing.z);
    BAYTRACK.addStationRuin({x:center.x,y:groundY,z:center.z},yaw,7.5,6.2);
    const fxAt={x:center.x,y:groundY+.8,z:center.z,base:groundY,scope:'street'};
    WRECK3.scatter(fxAt,'stone',36,1.65);
    WRECK3.scatter(fxAt,'glass',20,1.55);
    WRECK3.plume(fxAt,'dust',2.6,2.7);
    TideDynamics.emit('collapse',{...fxAt,y:groundY+2.4},18,4.6);
    CITYDAMAGE.record('stationEntryCollapse',fxAt,true,fromRat);
    if(session.active && session.active.st?.hubId===hub.id && ['lobby','lift','choose','flight'].includes(session.active.mode) && session.active.y>-2){
      const out=CITY3D.entryPoint(hub,5.2,0);
      rat.x=out.x*TILE;rat.y=out.z*TILE;
      session.active=null;session.reentry=session.time+.5;
      stopMoving();
    }
    if(Math.hypot(center.x-rat.x/TILE,center.z-rat.y/TILE)<72){
      G.shake=Math.max(G.shake,1.15);G.shakeT=.42;
      sfx.crashBreak();addNoise(30,center.x*TILE,center.z*TILE);
      CITY_NEWS.breaking(hub.name+'地铁出入口坍塌封口！',
        '站口通道阻断，周边客流紧急疏散',{topic:'stationCollapse',where:hub.name});
    }
    stationRestores.push(()=>{
      hub._entryRuined=false;
      hub._entryBrokenBearings?.clear();
    });
  }

  function onEntryBearingBroken(hub,o,p){
    if(!hub)return;
    hub._entryBrokenBearings??=new Set();
    hub._entryBrokenBearings.add(o);
    const total=hub._entryBearings?.length||4;
    if(p && Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<40){
      addText(p.x*TILE,p.z*TILE-36,'站口承重柱损毁 '+hub._entryBrokenBearings.size+'/'+total,'#ffae52',16);
    }
    if(hub._entryBrokenBearings.size>=total && !hub._entryRuined){
      collapseHubEntry(hub,p);
    }
    return ()=>{hub._entryBrokenBearings?.delete(o);};
  }

  function collapseStation(st,p){
    if(!st || st._ruined)return;
    st._ruined=true;
    const fromRat=!!(Evidence.active);
    for(const o of st._parts||[])if(!o.broken)CITYPARTS.remove(o);
    if(st._shellPanels)CITYPARTS.remove(st._shellPanels);
    for(const it of st._shellItems||[])BAYTRACK.hideItem(it);
    const rail=lineOf(st);
    BAYTRACK.collapseStationTrack(rail,st,fromRat);
    // 同层换乘站（如望潮街）同时停运共站另一条线
    for(const platId of st.platforms||[]){
      const plat=levels.get(platId);
      const otherLine=plat && lines.get(plat.lineId);
      if(otherLine && otherLine!==rail && !BAYTRACK.hold(otherLine)){
        BAYTRACK.stationFault(otherLine,plat);
      }
    }
    const center=rail.at(st.s);
    const fxAt={x:center.x,y:center.y+.8,z:center.z,base:Math.max(0,center.y),scope:'street'};
    TideDynamics.emit('collapse',{x:center.x,y:Math.max(2.5,center.y+2.5),z:center.z,base:0,scope:'street'},26,7.5);
    CITYDAMAGE.record('stationCollapse',fxAt,true,fromRat);
    if(session.active && (session.active.st===st || session.active.st?.id===st.id)){
      const h=session.active.y;
      session.active=null;session.reentry=session.time+.5;
      stopMoving();
      if(h>.5)G.fall={height:h,speed:0};
    }
    const hub=hubOf(st);
    if(hub && hub.id!=='marina' && !hub._entryRuined && platforms(hub).every(s=>s._ruined)){
      collapseHubEntry(hub,p);
    }
    if(Math.hypot(center.x-rat.x/TILE,center.z-rat.y/TILE)<90){
      G.shake=Math.max(G.shake,1.35);G.shakeT=.55;
      C3.kick(1.45,.45);
      sfx.crashBreak();addNoise(36,center.x*TILE,center.z*TILE);
      CITY_NEWS.breaking(st.name+'承重结构尽毁，地铁站坍塌！',
        '轨道线路紧急停运，救援与查勘力量已出动',{topic:'stationCollapse',where:st.name});
    }
    session.lastBoard=-1;
    stationRestores.push(()=>{
      st._ruined=false;
      st._brokenBearings?.clear();
    });
  }

  function onStationBearingBroken(stationId,o,p,support=null){
    const st=levels.get(stationId);
    const saved=[];
    if(support && p){
      const grid=MAP.ground.grid;
      if(grid){
        const gx=Math.floor(p.x),gz=Math.floor(p.z);
        for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
          const row=grid[gz+dz];
          if(row?.[gx+dx]==='V'&&Math.hypot(gx+dx+.5-p.x,gz+dz+.5-p.z)<1.6){
            saved.push([row,gx+dx,'V']);row[gx+dx]='c';
          }
        }
      }
    }
    if(st){
      st._brokenBearings??=new Set();
      st._brokenBearings.add(o);
      const total=st._bearings?.length||1;
      if(p && Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<48){
        addText(p.x*TILE,p.z*TILE-36,st.name+' 承重结构损毁 '+st._brokenBearings.size+'/'+total,'#ffae52',16);
      }
      if(st._brokenBearings.size>=total && !st._ruined){
        collapseStation(st,p);
      }
    }
    return ()=>{
      for(const [row,gx,ch] of saved)if(row[gx]==='c')row[gx]=ch;
      st?._brokenBearings?.delete(o);
    };
  }


  // 实体倒计时牌。与候车提示、进站制动、开关门共用下面的发车时刻。
  return {
    registerStationPier,collapseHubEntry,onEntryBearingBroken,collapseStation,onStationBearingBroken
  };
}
