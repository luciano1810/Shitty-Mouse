// A neighbourhood-scale plan, aligned with the rail axes and entrance plazas.
function bayLandmark(b,path){
  return {id:b.id,name:b.name,center:[618,219],width:51,
    north:[b.entrance.x+.5,b.entrance.y+.5],south:[newBayTree.x,239.5],
    parking:path(newBayRoads.routes['bay-park'])};
}
function tideMap(){
  const c=CITY3D,round=n=>Math.round(n*100)/100;
  function path(points){return points.map(p=>[round(p.x??p[0]),round(p.z??p.y??p[1])]);}
  const footprints=c.allBuildings.filter(b=>!b.airport&&!b.marina&&!b.newBay&&!b.wanxinli).map(b=>[b.x0,b.y0,b.w??b.x1-b.x0+1,b.d??b.y1-b.y0+1,
    b.complex?3:b.landmark?2:b.infill?0:1,b.name,b.policeStation?PolicePlan.entry.cx:b.entrance?.x+.5,b.entrance?.y+.5,b.id,b.kind,
    (b.district==='commercial'&&b.infill||b.fringe&&b.marketShop)?b.entrance?.dir:null,
    b.floors?.length||1,b.district]);
  // Keep the parcel in the picking index. The map draws the lobby's actual
  // oval and routes to the public east door, independently of the bus stops.
  const exhibit=c.getBuilding(PlanningHall.id);
  const planningHall={id:exhibit.id,name:exhibit.name,lot:[exhibit.x0,exhibit.y0,exhibit.w,exhibit.d],
    south:[exhibit.entrance.x+.5,exhibit.entrance.y+.5]};
  const station=c.getBuilding(PolicePlan.id);
  const policeStation={id:station.id,name:station.name,lot:[station.x0,station.y0,station.w,station.d],
    south:[PolicePlan.entry.cx,station.entrance.y+.5],base:path(station.footprint),
    upper:path(PolicePlan.contour(1)),watch:path(PolicePlan.contour(3))};
  const hospital=[HospitalPlan.id,HospitalPlan.wing].map(id=>{
    const b=c.getBuilding(id),w=b.hospitalWest;
    const outline=r=>path(HospitalPlan.path(r,0,12,1).map(([x,z])=>[HospitalPlan.cx+x,HospitalPlan.cz+z]));
    return {id,name:b.name,west:w,lot:[b.x0,b.y0,b.w,b.d],north:[b.entrance.x+.5,b.entrance.y+.5],
      base:outline(w?HospitalPlan.west:HospitalPlan.east),upper:outline(HospitalPlan.boundary(w,w?HospitalPlan.gardenLevel:9))};
  });
  const hall=c.getBuilding(MuseumPlan.id);
  const museum={id:hall.id,name:hall.name,lot:[hall.x0,hall.y0,hall.w,hall.d],
    north:[hall.entrance.x+.5,hall.entrance.y+.5],
    base:path(MuseumPlan.ring.filter((_,i)=>i%4===0).map(([x,z])=>[x+MuseumPlan.cx,z+MuseumPlan.cz]))};
  const tower=c.getBuilding(TVTowerPlan.id);
  const tvTower={id:tower.id,name:tower.name,lot:[tower.x0,tower.y0,tower.w,tower.d],
    east:[tower.entrance.x+.5,tower.entrance.y+.5],
    base:path(TVTowerPlan.contour(0)),roofRadius:TVTowerPlan.roofRadius};
  const stadium=c.getBuilding(JinghuSite.stadium),music=c.getBuilding(JinghuSite.music);
  const {busDoor,halfWidth,count,eastStart,eastBays,rim,world,arc,shoulder}=JinghuForm;
  // 隔一道取一根屋架。跨街的东翼从看台外沿延伸到停车楼，共用实景的转角和分格。
  const ribs=[];
  for(let i=0;i<count;i+=2){
    const j=eastStart-i,[u,,v]=rim(j,24.25,15.46,4.34,0);
    const rib=[world(u,v),arc(j,12.86)];
    if(i<=eastBays)rib.push(shoulder(i,true));
    ribs.push(path(rib));
  }
  const {parts,pool}=musicHallDefinition.terrace;
  const jinghu={id:stadium.id,name:stadium.name,south:[stadium.entrance.x+.5,stadium.entrance.y+.5],
    music:{id:music.id,name:music.name,lot:[music.x0,music.y0,music.w,music.d],
      north:[music.entrance.x+.5,music.entrance.y+.5],terrace:{parts,pool}},
    ribs,lower:path(JinghuForm.lower),east:path(JinghuForm.hall),
    teamGate:[JinghuForm.squadDoor.x,JinghuForm.squadDoor.z+.5],
    busGate:[busDoor.x+.5,(busDoor.z0+busDoor.z1)*.5],
    outline:path(JinghuForm.outline),bowl:path(JinghuForm.bowl),
    pitch:path([[-22,-halfWidth],[22,-halfWidth],[22,halfWidth],[-22,halfWidth]].map(pt=>JinghuForm.world(...pt)))};
  // The same plots are used by the map, the stall inventory and the 3D
  // scene. Do not paint the whole block just because its centre is empty.
  const plots=[],marketGates=[];
  const roofs=new Set(['market','nightmarket','tempmarket','fishmarket']);
  const games=new Set(['tennis','basketball','skate','playground']);
  for(const f of c.fillers){
    if(f.under||f.over||f.painted<.85*f.area||Math.min(f.w,f.h)<3||STREET_SPACE.reservedLot(f))continue;
    const town=f.district==='commercial',kind=f.kind;
    if(f.area<(town?20:64)&&!f.marketCourt)continue;
    let type=roofs.has(kind)?1:kind==='pool'||kind==='fountain'?2:games.has(kind)?3:
      f.theme==='grass'||kind==='communitygarden'?4:kind==='plaza'||kind==='courtyard'?5:
      kind==='parking'||kind==='busterminal'?6:0;
    if(!type)continue;
    if(f.spans)for(const span of f.spans)plots.push([...span,type]);
    else plots.push([f.x0,f.y0,f.w,f.h,type]);
    if(f.marketEntry&&type===1)marketGates.push([f.x0,f.y0,f.w,f.h,...f.marketEntry,f.label]);
  }
  const base=MAP[0]?.objs||[];
  for(const q of base)if(q.kind==='wall')footprints.push([q.x,q.y,q.w||1,q.h||1,0,'',null,null,'','wall',null,1,'oldtown']);
  const oldGrid=MAP[0]?.grid||[];
  // One name and entrance per interchange. Each distinct platform location
  // remains selectable, including the combined R/G deck over the B tunnel.
  const services=new Map();
  for(const line of c.railways)for(const s of line.stations)services.set(s.id,line.id);
  // 站心用于定位站房，地图沿外墙裁剪通道。实际步道从闸外开口延伸到井前平台和街面。
  const stationExits=c.stationIndex.entries.filter(e=>e.branch).map(entry=>{
    const hub=c.stationIndex.hubOf(entry);
    const x=entry.entrance.x+.5,z=entry.entrance.y+.5;
    return {x,z,hub:[hub.x,hub.z],name:entry.name,label:entry.label,color:StationEntry.jinghu[entry.branch].color,
      path:path([...entry.route,c.entryPoint(entry,entry.face*2.8,2.24),c.entryPoint(entry,0,2.24),[x,z]])};
  });
  // Follow the same curved station edges as BAYRAIL, including both end walls.
  const {half,wall}=c.railSection;
  const sites=h=>c.railStops.filter(s=>s.hubId===h.id).map(s=>{
    const line=c.railways.find(l=>l.id===s.lineId),outline=[];
    for(const side of [-1,1]){
      for(let u=-half;u<=half;u++)outline.push(line.at(s.s-side*u,side*wall));
    }
    return [s.x,s.z,s.platforms.map(id=>services.get(id)),path(outline)];
  });
  // Only the west arcade owns a street-level parcel. The clock room spans
  // the station entrance, which keeps its own target in stations below.
  const west=c.stationIndex.hubs.get('west'),arcade=c.getBuilding(west.buildingId),clock=arcade.floors.at(-1);
  const wanxinli={id:arcade.id,name:arcade.name,station:west.name,approaches:arcade.approachNames,
    lot:[arcade.x0,arcade.y0,arcade.w,arcade.d],north:[arcade.entrance.x+.5,arcade.entrance.y+.5],
    retail:arcade.floors[3].shops.map(({x,z,width,yaw})=>[x,z,yaw?5.45:width,yaw?width:5.45]),
    tower:[clock.x0,clock.y0,clock.x1-clock.x0+1,clock.y1-clock.y0+1]};
  // The mall and station share one footprint. Only the ring-road door and
  // the pier exit are exterior destinations. The join at y0 is indoors.
  const m=c.site.marina,quay=c.site.ports[0];
  const shaft=m.trackWorld;
  const core=(lo,hi)=>path([shaft(-1.5,lo),shaft(1.5,lo),shaft(1.5,hi),shaft(-1.5,hi)]);
  const gate=(m.gardenGate[0]+m.gardenGate[1])*.5;
  const landing=shaft(4,0),pierLeft=quay.x-quay.half,pierRight=quay.x+quay.half;
  const marina={service:RailGuide.board('marina'),names:RailGuide.board('marina',true),
    id:m.id,name:m.name,axis:m.axis,north:m.streetZ,streetX:m.streetX,seam:m.y0,south:m.y0+m.d,
    base:path(m.outline),wing:path(m.wing),office:path(m.contour(3).map(([x,z])=>[x+m.x0,z+m.y0])),
    transit:path(m.transitHull),ribs:m.roofLine.slice(1,-1).map(([a])=>
      path([shaft(a,-m.eave(a)+.45),shaft(a,m.eave(a)-.45)])),
    garden:path(m.garden),gardenNorth:Math.min(...m.garden.map(v=>v[1])),gardenGate:m.gardenGate,
    gardenStops:m.gardenStops,gardenGuide:[[m.axis,m.y0+14.5],[m.axis,m.y0+2.5],[gate,m.y0+2.5],[gate,m.y0]],
    pier:[[pierLeft,quay.land],[pierRight,quay.land],[pierRight,quay.z],[pierLeft,quay.z]],
    shaft:m.shaft,lift:core(-1.38,1.38),stairs:core(2.99,8.19),liftFront:landing,
    gates:[[m.streetX,m.streetZ,'street'],[m.axis,m.y0+m.d,'pier']],
    spine:[[m.streetX,m.streetZ],[m.streetX,landing[1]],landing,[m.axis,m.y0+m.d],
      [quay.x,quay.land+5],[quay.x,quay.z-1.7]],
    walks:[[[m.streetX,598],[m.streetX,m.streetZ]],
      [[1248,610],[1248,679.5],[1331,679.5],[1331,632.8],[1318,632.8],[1318,610]]]};
  return JSON.stringify({bus:busMapData(CL3.busNetwork(),path),
    trees:path(CP3.items.filter(it=>it.type==='tree')),cols:c.COLS,rows:c.ROWS,plots,marketGates,wanxinli,jinghu,hospital,tvTower,museum,policeStation,planningHall,marina,newBay:bayLandmark(c.getBuilding('xinwancheng'),path),screen:TideBoard.site(),
    // 全图只标三块主要陆地，放大后再读下方的行政区名。
    mapLabels:[['mainland',244,183],['sail',618,185],['cape',312,501]].map(([id,u,v])=>
      [c.site.x(u),c.site.z(v),c.landforms.find(land=>land.id===id).name]),
    bayLabel:c.site.quay(775,750),
    isles:TIDE_ISLES.map(),
    airport:{...c.site.runway,building:{...c.site.terminal,gates:TIDE_T1.gates.map(g=>[g.x,g.axis]),
      cargo:TIDE_T1.apronRoute(),feeds:TIDE_T1.feeds,ramp:TIDE_T1.ramp}},
    coast:c.landforms.map(l=>path(l.outline||l.points)),lakes:c.lagoons.map(l=>path(l.points)),
    shorePaths:c.shoreRoutes.map(r=>[r.w,path(r.points)]),
    piers:c.piers.map(p=>[p.x0,p.y0,p.x1+1-p.x0,p.y1+1-p.y0,p.name]),
    lights:c.beacons.map(b=>[b.x,b.z,b.name,b.color,b.id==='cape-light'?-3:3]),
    pursuitAreas:PursuitRegions.mapAreas(),
    districts:c.districts.map(d=>[d.labelX??(d.x0+d.x1)/2,d.labelY??(d.y0+d.y1)/2,d.name,d.kind]),
    road:(c.drivingRoads||c.roads).concat(c.fringe.roads).filter(r=>!r.elevated&&r.id!=='bay-park'&&r.points?.length>1).map(r=>[r.width,r.class||r.kind,path(r.points),r.name]),
    deck:c.highways.map(r=>[r.width,r.kind,path(r.points),r.name]),
    junctions:c.interchanges.map(t=>[t.x,t.z,t.name,t.number]),buildings:footprints,
    old:oldGrid.slice(0,94).map(r=>Array.from(r).slice(0,99).map(k=>k==='#'?'#':k==='='?'=':'.').join('')),
    lines:c.railways.map(l=>({id:l.id,name:l.name,color:l.color,code:l.code,
      hubs:l.stations.map(s=>[s.hubId,round(s.x),round(s.z)]),
      stops:l.stations.map(s=>s.name),path:path(l.points.filter(p=>p.s>=l.stations[0].s&&p.s<=l.stations.at(-1).s)),
      tunnel:l.underground?1:l.portal?(l.portal-l.stations[0].s)/(l.stations.at(-1).s-l.stations[0].s):0})),
    stationExits,stations:c.stations.map(h=>[h.x,h.z,h.name,h.lines,
      h.id==='marina'?m.streetX:h.entrance.x+.5,h.id==='marina'?m.streetZ-.5:h.entrance.y+.5,sites(h)])});
}

// 车站和老城室内共用世界坐标，不属于 CITYGAME 的独立楼层。
// 小地图按当前空间切换，全城导航仍使用原有建筑和车站入口。
function miniFloor(rail,building){
  const shapes=[];
  const world=(x,z)=>({x,z});
  function box(kind,x0,z0,x1,z1,point=world){
    const corners=[point(x0,z0),point(x1,z0),point(x1,z1),point(x0,z1)];
    shapes.push([kind,corners.map(p=>[p.x,p.z])]);
  }
  if(building){
    const {x0,x1,z0,z1}=building,{grid,objs}=MAP[G.floor];
    box('floor',x0,z0,x1,z1);
    for(let z=z0;z<z1;z++){
      const row=grid[z];
      for(let x=x0;x<x1;){
        const start=x,ch=row[x++];
        while(x<x1&&row[x]===ch)x++;
        if(ch==='#'||ch==='V')box('wall',start,z,x,z+1);
        else if(ch==='X')box('fixture',start,z,x,z+1);
      }
    }
    for(const o of objs){
      if(o.broken||o.x<x0||o.x>=x1||o.y<z0||o.y>=z1)continue;
      if(o.kind==='stairs'||o.kind==='escalator')
        box('stairs',o.x,o.y,Math.min(o.x+(o.w||1),x1),Math.min(o.y+(o.h||1),z1));
    }
    return {label:(G.floor+1)+'F',shapes};
  }

  const {physical,hubOf,lineOf}=CITY3D.stationIndex;
  const st=physical(rail.st),hub=rail.entry||hubOf(st);
  const mode=rail.bayOrigin||rail.mode;
  const platform=mode==='platform'||mode==='trackSteps';
  const hall=mode==='hall'||mode==='stairs'||
    mode==='lobby'&&!rail.entry&&hub.accessLevels[rail.level]?.id===st.id;
  const entry=(a,b)=>CITY3D.entryPoint(hub,a,b);
  const {bottom,outer}=StationEntry;
  if(!platform){
    box('floor',-1.55,-1.55,3,outer,entry);
    box('stairs',-1.36,bottom,1.36,outer,entry);
    box('lift',-1,-1,1,1,entry);
  }
  if(!hall&&!platform){
    if(rail.entry){
      const rows=StationEntry.branchRows(rail.entry);
      const points=rows.map(r=>r.at(-r.r)).concat(rows.reverse().map(r=>r.at(r.r)));
      shapes.push(['floor',points.map(p=>[p.x,p.z])]);
    }
    return {label:hub.name+' · '+(mode==='lift'?'电梯':mode==='flight'?'楼梯':'出入口'),shapes};
  }

  const line=lineOf(st),point=(u,v)=>line.at(st.s+u,v);
  const {half,wall}=CITY3D.railSection,{platformEdge}=RailSection.profile;
  const {start,end,stairV,stringer,islandEdge}=RailSection.station;
  // 在弯站沿真实里程取样，站厅、站台和换乘梯都保持北向上。
  function strip(kind,lo,hi,left,right){
    const path=[];
    const n=Math.ceil((hi-lo)/2);
    for(const side of [-1,1])for(let i=0;i<=n;i++){
      const p=point(lo+(hi-lo)*(side<0?i:n-i)/n,side<0?left:right);
      path.push([p.x,p.z]);
    }
    shapes.push([kind,path]);
  }
  if(platform){
    strip('track',-half,half,-wall,wall);
    if(st.island)strip('floor',-half,half,-islandEdge,islandEdge);
    else for(const side of [-1,1])strip('floor',-half,half,side*platformEdge,side*wall);
  }else{
    strip('floor',st.hallLeft,st.hallRight,-wall,wall);
    const door=point(st.exitOffset,st.side*6.74);
    const dx=door.x-hub.shaft.x,dz=door.z-hub.shaft.z,len=Math.hypot(dx,dz);
    box('exit',1.5,-1.1,len,1.1,(a,b)=>world(hub.shaft.x+(a*dx-b*dz)/len,hub.shaft.z+(a*dz+b*dx)/len));
    for(const gate of st.gates)box('fixture',gate.u-.25,gate.posts[0],gate.u+.25,gate.posts.at(-1),point);
    if(st.island){
      const gate=StationEntry.bayDoor(st.id);
      box('exit',gate.x0,st.z+(st.underground?st.hallRight:wall-.45),gate.x1,gate.z);
    }
  }
  if(st.island){
    box('stairs',-end,-stringer,st.hallLeft,stringer,point);
    box('lift',st.bayU-1.36,-1.36,st.bayU+1.36,1.36,point);
  }else for(const v of [-stairV,stairV])box('stairs',start,v-stringer,end,v+stringer,point);
  const level=st.island?(st.underground?(platform?'B4':'B3'):(platform?'4F':'5F'))+'  ':'';
  return {label:level+line.name+(platform?'站台':'站厅'),shapes};
}

function miniSnapshot(ui){
  const rail=Tide.railState(),x=rat.x/TILE,z=rat.y/TILE;
  const station=rail?.st&&rail.mode!=='train'&&rail.mode!=='track';
  const building=!rail&&!G.inBuilding&&!rat.deck&&!G.inHole&&!TideSewer.active()&&
    Number.isFinite(W3.ceilingAt(x,z,G.floor))&&W3.roofAt(x,z)?.b;
  const key=station?[rail.st.id,rail.entry?.id,rail.mode,rail.bayOrigin,rail.level].join(':'):
    building?building.id+':'+G.floor:null;
  if(key===Tide.miniKey&&(!building||ui.dirty===Tide.roomSerial))return;
  ui.miniPlan=key?miniFloor(rail,building):null;
  Tide.miniKey=key;
}

function citySnapshot(presentMap,p){
  const ui=CITYUI.state();
  ui.emptyStands=TIDE_STRUCTURE.emptyStands();
  ui.missingBridges=TIDE_STRUCTURE.missingBridges();
  if(presentMap){
    miniSnapshot(ui);
    if(Tide.roomSerial!==ui.dirty){ui.room=CITYUI.room();Tide.roomSerial=ui.dirty;}
  }
  if(presentMap&&Tide.sentDamage!==Tide.damageSerial){
    ui.ruins=CITY3D.allBuildings.filter(b=>CITYBREACH.ruined(b.id)).map(b=>b.id);
    ui.damaged=StructuralDamage.mapSections();
    Tide.sentDamage=Tide.damageSerial;
  }
  ui.down=CITY3D.railways.filter(l=>BAYTRACK.hold(l)).map(l=>l.id);
  if(ui.map){
    const tick=Math.floor(G.t*2);
    if(presentMap&&Tide.busMapTick!==tick){
      ui.bus=busMapLive(CL3.busNetwork());
      Tide.busMapTick=tick;
    }
    ui.marinaLines=RailGuide.board('marina');
    ui.marinaNames=RailGuide.board('marina',true);
  }else{
    Tide.busMapTick=null;
    if(Tide.busOverlay&&presentMap&&!G.inBuilding&&!TideSewer.active())
      ui.bus=busMapLive(CL3.busNetwork(),true);
  }
  if(Tide.strictVerify)ui.ferry=TIDE_FERRY.status();
  ui.challenge=TIDE_DISTRICT.status();
  if(ui.map)ui.hotspots=PursuitRegions.hotspots(p);
  return ui;
}
