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
    b.complex?3:b.landmark?2:b.infill?0:1,b.name,b.entrance?.x+.5,b.entrance?.y+.5,b.id,b.kind,
    (b.district==='commercial'&&b.infill||b.fringe&&b.marketShop)?b.entrance?.dir:null,
    b.floors?.length||1,b.district]);
  const jinghu={id:JinghuSite.stadium,lower:path(JinghuForm.lower),east:path(JinghuForm.hall),
    outline:path(JinghuForm.outline),bowl:path(JinghuForm.bowl),
    pitch:path([[-22,-14],[22,-14],[22,14],[-22,14]].map(pt=>JinghuForm.world(...pt)))};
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
    plots.push([f.x0,f.y0,f.w,f.h,type]);
    if(f.marketEntry&&type===1)marketGates.push([f.x0,f.y0,f.w,f.h,...f.marketEntry,f.label]);
  }
  const base=MAP[0]?.objs||[];
  for(const q of base)if(q.kind==='wall')footprints.push([q.x,q.y,q.w||1,q.h||1,0,'',null,null,'','wall',null,1,'oldtown']);
  const oldGrid=MAP[0]?.grid||[];
  // One name and entrance per interchange. Each distinct platform location
  // remains selectable, including the combined R/G deck over the B tunnel.
  const services=new Map();
  for(const line of c.railways)for(const s of line.stations)services.set(s.id,line.id);
  // 独立街口不计作新站。按真实闸外步道、井前平台和街面落点绘制。
  const stationExits=c.stationIndex.entries.filter(e=>e.branch).map(entry=>{
    const x=entry.entrance.x+.5,z=entry.entrance.y+.5;
    return {x,z,name:entry.name,label:entry.label,color:StationEntry.jinghu[entry.branch].color,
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
    trees:path(CP3.items.filter(it=>it.type==='tree')),cols:c.COLS,rows:c.ROWS,plots,marketGates,wanxinli,jinghu,marina,newBay:bayLandmark(c.getBuilding('xinwancheng'),path),screen:TideBoard.site(),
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

function citySnapshot(presentMap,p){
  const ui=CITYUI.state();
  ui.emptyStands=TIDE_STRUCTURE.emptyStands();
  ui.missingBridges=TIDE_STRUCTURE.missingBridges();
  if(presentMap&&Tide.roomSerial!==ui.dirty){ui.room=CITYUI.room();Tide.roomSerial=ui.dirty;}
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
