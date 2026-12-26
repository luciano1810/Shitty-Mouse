// One traversal of the actual runtime plans provides both the checks and the
// comparison atlas. Never replace the archived first-pass plans on regeneration.
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const previous=require('./room_reference.json');
const frozen=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'floorplans_before.json.gz'))));
const summarize=values=>{
  const sorted=values.slice().sort((a,b)=>a-b),n=sorted.length;
  if(!n)return {count:0};
  return {count:n,min:sorted[0],median:(sorted[(n-1)>>1]+sorted[n>>1])/2,max:sorted[n-1],
    below50:sorted.filter(v=>v<50).length,total:sorted.reduce((s,v)=>s+v,0)};
};
const usable=ch=>!['#','X','V','~'].includes(ch);
const inspectOld=rows=>rows.reduce((n,row)=>n+Array.from(row).filter(usable).length,0);
function aggregate(changes){
  const columns={};
  for(const k of ['before','after','gain','footprint','originalFootprint'])columns[k]=summarize(changes.map(c=>c[k]));
  return {buildings:new Set(changes.map(c=>c.id)).size,levels:changes.length,...columns};
}
function groups(changes,field){
  const records={};
  for(const row of changes)(records[row[field]]??=[]).push(row);
  return Object.fromEntries(Object.entries(records).map(([k,rows])=>[k,aggregate(rows)]));
}
// The transit wings are rendered by the rail and street systems. They are
// outside the metre grid of the retail floors. Keep their real coordinates
// and guides in a separate layer, never manufacture empty walkable cells.
function hubAccess(c,check,ferry){
  const m=c.site.marina,station=c.stations.find(h=>h.id==='marina'),port=c.site.ports[0];
  const local=([x,z])=>[+(x-m.x0).toFixed(3),+(z-m.y0).toFixed(3)];
  const at=(a,b)=>{
    const {x,z}=c.entryPoint(station,a,b);
    return local([x,z]);
  };
  const core=(width,z0,z1)=>[at(-width,z0),at(width,z0),at(width,z1),at(-width,z1)];
  const wing=m.wing.map(local),axis=m.axis-m.x0,door=at(4,0),turn=at(4,2.23);
  const street=local([m.streetX,m.streetZ]);
  const pier=[[port.x-port.half,port.land],[port.x+port.half,port.land],
    [port.x+port.half,port.z],[port.x-port.half,port.z]].map(local);
  const boarding=local(ferry.place(0));
  const rail=[at(1.38,0),door,turn,[axis,turn[1]+.91],[axis,0]];
  const publicEntry=[street,[street[0],door[1]],door,[axis,0]];
  const landing=[[axis,m.d],boarding];
  const gardenGate=m.gardenGate.map(x=>x-m.x0);
  const gardenStops=m.gardenStops.map(([x,z,label])=>[...local([x,z]),label]);
  const platform=[-m.trackOffset,m.trackOffset].map(a=>
    [m.trackWorld(a,-m.eave(a)),m.trackWorld(a,0),m.trackWorld(a,m.eave(a))].map(local));
  check(m.wingArea>0&&wing.some(([x,z])=>z===0&&x>axis)&&wing.some(([x,z])=>z===0&&x<axis),
    'atlas wing alignment',wing);
  check(port.land===m.y0+m.d&&Math.abs(port.x-m.axis)<port.half,'atlas pier alignment',m.axis,port);
  // These two clipping rectangles are also the physical lift and stair wells
  // in stationApproachesPlan.makeAccess. The stair treads follow the shaft's own axes.
  return {wing,wingArea:+m.wingArea.toFixed(2),lift:core(1.38,-1.37,1.37),stairs:core(1.56,2.99,8.19),
    transitHull:m.transitHull.map(local),platform,garden:m.garden.map(local),gardenGate,gardenStops,
    gardenArea:+m.gardenArea.toFixed(2),
    rail,stairEntry:[at(0,2.99),at(0,2.23),turn],publicEntry,landing,pier,shore:port.shore-m.y0,
    axis,street,streetWidth:6};
}
function amenity(o){
  if(o.ferryLocker)return '行李寄存柜';
  if(o.stationKiosk)return o.railCode+' 线导乘机 · '+(o.railCode==='A'?'白帆机场':o.railDir<0?'海角':'望潮街')+'方向';
  if(o.marinaService==='wait')return '候船排椅 · '+o.seats+' 席';
  return ({ticket:'01 客轮售票',check:'02 旅客检票',rail:'换乘咨询'})[o.marinaService];
}
function survey(c,check,ferry){
  const addresses=new Map(),all=[],shafts=new Set();
  const link=hubAccess(c,check,ferry);
  const inventory={interiorDoors:0,openDoorCells:0,reachableFurniture:0,residentialBuildings:0,hotelSuites:0,
    hotelBaths:0,bedrooms:0,studies:0,utilityRooms:0,kitchens:0,floorsWithBath:0,meetingRooms:0,protectedAisles:0,partitionedRooms:0,fixtures:0};
  const spaces=[],dwellings=[],ids=new Set(),extensions=[],hub=[];
  function inspect(b,level,p,access){
    if(b.airport)return; // T1's deck, jet bridges and cabins have separate checks.
    const id=b.id,name=id+'/'+level,ref=previous[id],mode=p.program;
    // 西关原街屋的两个地契层仍按存档逐一比对。扩出的跨街楼层和钟楼没有旧版基线。
    if((b.wanxinli||b.stadium)&&level>=ref[2].length)return;
    const before=frozen[id]?.[level];
    const added=!!(b.marketShop||b.marina);
    check(added?!ref&&!before:ref&&before&&ref[2].length===(b.wanxinli||b.stadium?2:b.floorCount),'unregistered floor',name);
    if(!added&&(!ref||!before))return;
    const [oldW,oldH,area]=ref||[0,0,[]],old=area[level]||0,cells=access.count;
    const form=b.marina?c.site.marina:null;
    // 音乐厅三楼的挑空没有楼板，不能用下层池座的面积判断楼座的通行率。
    const opening=p.musicHall&&p.court?(p.court[2]-p.court[0])*(p.court[3]-p.court[1]):0;
    const footprint=b.stadium?b.groundCells.length:form?form.area(level):b.w*b.d-opening,originalFootprint=oldW*oldH;
    // The office plate is smaller than the surrounding terrace. Measure
    // their walkable areas separately so a large terrace cannot mask crowding.
    const terrace=form&&level===3?form.area(2)-footprint:0;
    let deckCells=0;
    if(terrace)for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){
      if(access.has(x,y)&&!form.inside(level,x+.5,y+.5))deckCells++;
    }
    check(!ids.has(name),'duplicate plan',name);
    ids.add(name);
    if(!added)check(old===inspectOld(before[1]),'floor reference differs',name);
    check(p.w===b.w&&p.h===b.d,'floor differs from footprint',name);
    check(Math.min(p.w,p.h)>=10&&footprint>=110&&footprint>=originalFootprint,'undersized',name,p.w,p.h);
    check(cells>old&&cells>=60,'usable area',name,old,cells);
    check(cells===access.total,'isolated walkable floor',name,cells,access.total);
    check(cells-deckCells>=.5*footprint,'crowded floor',name,cells-deckCells,footprint);
    if(terrace){
      check(deckCells>=.5*terrace,'crowded terrace',name,deckCells,terrace);
      const [left,right]=link.gardenGate;
      check(access.has(Math.floor((left+right)*.5),0),'inaccessible winter garden threshold',name);
      check(link.gardenStops.every(([x,z])=>form.inGarden(x+p.x0,z+p.y0,.4)),'garden guide leaves floor',name);
    }
    if(!level){
      const e=b.entrance;
      addresses.set(id,{id,name:b.name,x:b.x0,y:b.y0,w:b.w,h:b.d,district:b.district,kind:b.kind,added,marina:b.marina,levels:[],entrance:[e.x,e.y,e.dir]});
      if(b.kind==='house')check(footprint>=120,'house footprint',name,footprint);
    }
    const entry=addresses.get(id),objects=p.objs;
    const has=kind=>objects.some(o=>o.kind===kind);
    const baths=(p._featureRooms||[]).filter(r=>r.kind==='bath');
    const contains=(r,o)=>o.x>=p.x0+r.x&&o.y>=p.y0+r.y&&o.x+o.w<=p.x0+r.x+r.w&&o.y+o.h<=p.y0+r.y+r.h;
    if(mode==='hotel'){
      const rooms=p._rooms||[];
      inventory.hotelSuites+=rooms.length;inventory.hotelBaths+=baths.length;
      check(rooms.length&&rooms.every(r=>r.enSuite&&objects.some(o=>o.kind==='bed'&&contains(r,o)))&&baths.length===rooms.length,
        'hotel suite',name,rooms.length,baths.length,objects.filter(o=>o.kind==='bed').length);
    }
    if(mode==='apartment'){
      inventory.kitchens++;
      check(has('fridge')&&has('sink')&&has('stove')&&has('counter'),'kitchen',name);
      for(const r of p._rooms){
        if(r.study){inventory.studies++;check(objects.some(o=>o.kind==='desk'&&contains(r,o)),'missing desk',name);}
        else{inventory.bedrooms++;check(objects.some(o=>o.kind==='bed'&&contains(r,o)),'empty bedroom',name);}
      }
      for(const r of p._featureRooms.filter(r=>r.kind==='utility')){
        inventory.utilityRooms++;
        check(objects.some(o=>o.kind==='washer'&&contains(r,o)),'utility equipment',name);
      }
      if(level||b.floorCount===1)check(has('bed'),'bedroom',name);
    }
    if(mode==='apartment'||mode==='hotel'||form)check(baths.length>0,'missing bathroom',name);
    if(baths.length)inventory.floorsWithBath++;
    for(const r of baths){
      for(const fixture of ['toilet',form?'sink':'basin']){
        check(objects.some(o=>o.kind===fixture&&contains(r,o)),'bathroom fixture',name,r.x,r.y,fixture);
      }
    }
    for(const r of p.rooms||[]){
      let roomCells=0;
      for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)if(access.has(x,y))roomCells++;
      const size=r.w*r.h-(r.enSuite?16:0);
      check(roomCells>0,'inaccessible compartment',name,r.x,r.y);
      if(!r.feature){
        spaces.push({name,mode,size,roomCells});
        check(r.w>=5&&r.h>=5&&size>=19,'small primary room',name,r.w,r.h,size);
      }
      inventory.partitionedRooms++;
    }
    for(const o of objects){
      if(o.kind==='rug'){
        for(let y=o.y-p.y0;y<o.y-p.y0+o.h;y++)for(let x=o.x-p.x0;x<o.x-p.x0+o.w;x++)
          check(access.has(x,y),'rug occupied',name,x,y);
      }
      if(!o.solid||o.core)continue;
      inventory.fixtures++;
      const ok=access.touches(o);
      check(ok,'no usable side',name,o.kind,o.x-p.x0,o.y-p.y0);
      if(ok)inventory.reachableFurniture++;
    }
    // 可达还不够，摆件必须跟它所服务的家具在一起。商场和车站有独立的成套模型。
    if(!form&&!p.atrium){
      for(const o of objects){
        if(o.kind==='nightstand'){
          check(objects.some(bed=>bed.kind==='bed'&&o.x===bed.x+(bed.flip?bed.w-1:0)&&
            (o.y===bed.y-1||o.y===bed.y+bed.h)),'nightstand away from bed head',name);
        }
        if(o.kind==='chair'){
          const row=o.y+(o.flip?-1:1);
          check(objects.some(t=>['desk','workstation','meeting','table'].includes(t.kind)&&
            t.y===row&&o.x>=t.x&&o.x<t.x+t.w),'chair facing away from table',name,o.x,o.y);
        }
      }
      if(mode==='lobby'){
        check(b.jinghu?has('counter'):has('reception'),'missing reception',name);
        if(b.kind!=='hotel'&&b.use!=='hotel')check(!has('luggage'),'luggage outside hotel lobby',name);
        if(p.work){
          const d=p.workDevice;
          check(d?.type==='deskBell'&&objects.some(t=>t.kind==='reception'&&
            t.y===p.y0+d.y&&t.x+t.w===p.x0+d.x),'bell away from reception',name);
        }
      }
      if(p.work?.type==='pantry'){
        check(has('fridge')&&has('sink')&&!has('stove')&&has('table'),'pantry equipment',name);
      }
      if(mode==='restaurant')check(has('table')||has('diningtable'),'missing dining seats',name);
    }
    if(p.work?.type==='meeting'){
      inventory.meetingRooms++;
      check(has('meeting'),'missing meeting table',name);
    }
    for(const q of [p.elevator,p.stairs]){
      if(!q)continue;
      shafts.add(id);
      for(let k=0;k<q.w;k++)for(let depth=0;depth<2;depth++){
        const x=q.gx+k,y=q.gy+q.h+depth;
        check(access.has(x,y),'blocked approach to shaft',name,x,y);
        inventory.protectedAisles++;
      }
    }
    const grid=p.grid.map(row=>row.slice());
    for(const d of p.doors){
      inventory.interiorDoors++;
      for(let y=d.gy;y<d.gy+d.h;y++)for(let x=d.gx;x<d.gx+d.w;x++){
        check(access.has(x,y),'blocked door leaf',name,x,y,d.axis);
        if(access.has(x,y)){inventory.openDoorCells++;grid[y][x]='D';}
      }
    }
    const station=!!form&&p.entrances.some(g=>g.inside);
    (form?hub:added?extensions:all).push({id,level,mode,district:b.district,kind:b.kind,before:old,after:cells,gain:cells-old,
      footprint,originalFootprint,terrace,deckCells,wingArea:station?form.wingArea:0});
    const o=objects.map(v=>{
      const row=[v.kind,v.x-p.x0,v.y-p.y0,v.w,v.h,+!!v.solid,+!!v.flip];
      const label=form&&amenity(v);
      if(label)row.push(label,v.seats||0,v.railCode||v.marinaService||'locker');
      else if(v.gardenRole)row.push(({tree:'乔木树池',cafe:'遮阳伞茶座',seat:'观海长椅',scope:'望远镜',
        bar:'海风咖啡吧',light:'庭院灯',border:'花带',curve:'花池'})[v.gardenRole],0,v.gardenRole);
      return row;
    });
    // The upper gallery and double-height lobby have no floor. The route
    // planner still sees blocked cells, while the atlas draws the voids.
    const voids=[];
    if(form&&p.atrium&&level){
      const {x,y,w,h}=p.atrium;
      voids.push(['中庭挑空',x,y,w,h]);
      if(TIDE_MARINA_LAYOUT.isVoid(level,37,0)){
        let left=37,right=37,depth=1;
        while(left&&TIDE_MARINA_LAYOUT.isVoid(level,left-1,0))left--;
        while(right<p.w-1&&TIDE_MARINA_LAYOUT.isVoid(level,right+1,0))right++;
        while(depth<p.h&&TIDE_MARINA_LAYOUT.isVoid(level,37,depth))depth++;
        voids.push(['门厅挑空',left,0,right-left+1,depth]);
      }
    }
    const transit=station?{
      pier:p.entrances.some(g=>g.role==='pier'),shops:p.shops.length,
      seats:objects.reduce((sum,o)=>sum+(o.marinaService==='wait'?o.seats:0),0),
      kiosks:objects.filter(o=>o.stationKiosk).length,
      desks:(p.ferryDesks||[]).map(d=>[d.x,d.z,d.staffX,d.staffZ,d.label]),
      lift:[p.elevator.gx+p.elevator.w/2,p.elevator.gy+p.elevator.h+.5]}:undefined;
    const shell=form?{title:p.programLabel,outline:form.contour(level),deck:terrace?form.contour(2):null,
      greenhouse:!!terrace,
      area:Math.round(footprint),deckCells,transit,gates:form.gates.filter(g=>g.level===level),
      voids,zones:p.rooms.map(r=>[r.label||r.name,r.x,r.y,r.w,r.h])}:undefined;
    entry.levels.push({mode,before:added?null:{w:oldW,h:oldH,s:before[0],g:before[1],o:before[2],free:old},
      after:{w:p.w,h:p.h,s:[p.spawn.gx,p.spawn.gy],g:grid.map(row=>row.join('')),o,free:cells,shell}});
    if(level===b.floorCount-1&&b.kind==='house'){
      const home=entry.levels.flatMap(l=>l.after.o.map(v=>v[0]));
      for(const kind of ['bed','toilet','fridge','sink','sofa'])check(home.includes(kind),'house service',id,kind);
      inventory.residentialBuildings++;dwellings.push(footprint);
    }
    return {footprint,terrace,deckCells};
  }
  function finish(dir){
    const oldTown=require('./old_town_rooms.cjs')(check);
    const books=[...addresses.values()];
    const rows=books.map(b=>({district:b.district,kind:b.kind,id:b.id,w:b.w,h:b.h,x:b.x,y:b.y,name:b.name,
      levels:b.levels.map(({mode,before,after})=>[mode,before?.free??null,after.free])}));
    const prior=Object.values(previous).reduce((a,ref)=>a+ref[2].length,0);
    check(books.filter(b=>!b.added).length===Object.keys(previous).length&&all.length===prior,'lost addresses or levels',books.length,all.length);
    const markets=books.filter(b=>b.added&&!b.marina);
    const shops=c.allBuildings.filter(b=>b.marketShop);
    check(markets.length===shops.length&&extensions.length===shops.reduce((n,b)=>n+b.floorCount,0),
      'missing arcade survey',markets.length,extensions.length);
    check(books.filter(b=>b.marina).length===1&&hub.length===c.site.marina.floors,'missing hub survey',hub.length);
    const stats={addedMarket:{buildings:markets.length,levels:extensions.length,
      usable:summarize(extensions.map(s=>s.after)),addresses:markets.map(b=>b.name)},
      addedMarina:{buildings:books.filter(b=>b.marina).length,levels:hub.length,
        scope:'plate, wing and greenhouse are separate gross outlines including voids. indoorFree counts reachable main-building cells only. usable adds the fourth-floor terrace. The boarding pier, north wing and greenhouse are outside the measured grid.',
        usable:summarize(hub.map(s=>s.after)),indoorFree:summarize(hub.map(s=>s.after-s.deckCells)),
        floors:hub.map(s=>({level:s.level,program:s.mode,wing:+s.wingArea.toFixed(2),greenhouse:s.terrace?link.gardenArea:0,
          plate:+s.footprint.toFixed(2),terrace:+s.terrace.toFixed(2),indoorFree:s.after-s.deckCells,terraceFree:s.deckCells}))},
      units:'m²; collision grid, one square metre per traversable cell',ordinary:aggregate(all),
      footprints:summarize(books.map(b=>b.marina?c.site.marina.area(0):b.w*b.h)),priorFootprints:summarize(Object.values(previous).map(([w,h])=>w*h)),
      houseFootprints:summarize(dwellings),shafts:shafts.size,inventory,primaryRooms:summarize(spaces.map(s=>s.size)),
      byUse:groups(all,'mode'),byDistrict:groups(all,'district'),byKind:groups(all,'kind'),legacy:oldTown.stats,
      smallest:all.slice().sort((a,b)=>a.after-b.after).slice(0,10),unchangedOrSmaller:all.filter(a=>a.gain<=0)};
    fs.writeFileSync(path.join(dir,'rooms.json'),JSON.stringify(stats,null,2)+'\n');
    fs.writeFileSync(path.join(dir,'addresses.json'),JSON.stringify(rows)+'\n');
    const legacy=oldTown.floors.map(r=>({id:r.id,name:r.business?r.name:r.name+'家',x:r.x,y:r.y,w:r.w,h:r.h,district:'oldtown',
      kind:r.business?'legacyRetail':'legacy',levels:[{mode:r.business?'legacyRetail':'legacy',before:r.before,after:r.after}]}));
    const point=v=>[+(v.x??v[0]).toFixed(1),+(v.z??v[1]).toFixed(1)];
    const trace=path=>path.filter((v,i)=>!i||i===path.length-1||i%3===0).map(point);
    const atlas={stats:{before:stats.ordinary.before,after:stats.ordinary.after,buildings:books.length,added:stats.addedMarket},
      districts:c.districts.map(d=>[d.id,d.name]),books:books.concat(legacy),
      map:{link,courts:c.fillers.filter(f=>f.marketCourt||f.northQuay).map(f=>[f.x0,f.y0,f.w,f.h,f.northWalk?'walk':f.kind,f.label,f.marketEntry]),
        land:c.landforms.map(f=>(f.outline||f.points).map(point)),lakes:c.lagoons.map(f=>f.points.map(point)),
        road:[...c.roads,...c.fringe.roads].filter(r=>!r.elevated).map(r=>[r.width,trace(r.points)]),
        highways:c.highways.map(r=>[r.width,trace(r.points)]),
        runway:[c.site.runway.a,c.site.runway.b],terminal:[[0,0],[68,0],[68,42],[0,42]].map(([u,v])=>c.site.world(u,v))}};
    const template=fs.readFileSync(path.join(__dirname,'../preview/floor_atlas.html'),'utf8');
    // The normal plan audit also parses the viewer before replacing its data.
    // This catches syntax errors without evaluating DOM code in the game VM.
    const source=template.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    if(!source?.includes('/*ROOMS*/null'))throw Error('Missing floor atlas data slot');
    new (require('node:vm').Script)(source,{filename:'../preview/floor_atlas.html'});
    fs.writeFileSync(path.join(dir,'floor_atlas.html'),template.replace('/*ROOMS*/null',()=>JSON.stringify(atlas).replaceAll('<','\\u003c')));
    console.log('Ordinary rooms',JSON.stringify(stats.ordinary),'houses',stats.houseFootprints.count,'legacy',legacy.length,'new market',stats.addedMarket.buildings);
    return {buildings:books.length,levels:all.length+extensions.length+hub.length,legacy:legacy.length,inventory};
  }
  return {inspect,finish};
}
module.exports=survey;
