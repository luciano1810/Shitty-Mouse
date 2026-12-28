const CITYUI=(()=>{
  let map=false,busStop=null,inside=null,north=null,picker=null,waypoint=null,zone=null,banner=null,dirty=1;
  const labels={lobby:'大堂',office:'办公',apartment:'公寓',hotel:'酒店',retail:'零售',
    restaurant:'餐饮',gym:'健身',data:'机房',parking:'停车',mechanical:'设备层',roof:'屋顶',industrial:'工业',
    medical:'医疗',school:'教学',club:'会所',observatory:'观景',cinema:'影院',market:'集市',studio:'工作室'};
  function close(){
    const wasOpen=map||!!picker;
    map=false;busStop=null;picker=null;PlayInput.clear();
    if(wasOpen)C3.resumeLook();
  }
  function openMap(platform=null){
    if(!G3.started||G.over||G3.paused)return false;
    picker=null;map=true;busStop=platform;PlayInput.clear();return true;
  }
  // The conservatory is continuous with the north terrace but lies outside
  // the office grid. Join the real walking aisle to the clear viewing stops.
  // Only build this route on a tap, not while drawing each frame of the HUD.
  function gardenPath(p,tx,tz){
    const m=TIDE_MARINA_FORM,gate=(m.gardenGate[0]+m.gardenGate[1])*.5;
    const x=rat.x/TILE,z=rat.y/TILE,from=m.inGarden(x,z)&&z<m.y0,to=tz<m.y0;
    if(!from&&!to)return null;
    const route=[];
    if(!from||!to){
      const start=Math.floor(gate-p.x0);
      let end=-1,d=Infinity;
      const prev=new Int32Array(p.w*p.h).fill(-1),queue=[start];
      prev[start]=start;
      for(let i=0;i<queue.length;i++){
        const pos=queue[i],u=pos%p.w,v=Math.floor(pos/p.w);
        const dist=(p.x0+u+.5-(from?tx:x))**2+(p.y0+v+.5-(from?tz:z))**2;
        if(dist<d){end=pos;d=dist;}
        if(d<.25)break;
        for(const [a,b] of [[u-1,v],[u+1,v],[u,v-1],[u,v+1]]){
          const n=b*p.w+a;
          if(a<0||b<0||a>=p.w||b>=p.h||prev[n]!==-1||p.loss?.gap(p.x0+a,p.y0+b)||'#XV~'.includes(p.grid[b][a]))continue;
          prev[n]=pos;queue.push(n);
        }
      }
      if(d>4)return null;
      let last=0;
      for(let i=end;;i=prev[i]){
        const dir=prev[i]-i;
        if(dir!==last)route.push([p.x0+i%p.w+.5,p.y0+Math.floor(i/p.w)+.5]);
        if(i===start)break;
        last=dir;
      }
      route.push([gate,m.y0]);
    }
    const stops=m.gardenStops;
    const nearest=(a,b)=>stops.reduce((best,[u,v],i)=>
      Math.hypot(a-u,b-v)<Math.hypot(a-stops[best][0],b-stops[best][1])?i:best,0);
    const first=from&&to?nearest(x,z):0,last=to?nearest(tx,tz):nearest(x,z);
    for(let i=first;;i+=Math.sign(last-first)){
      route.push(stops[i].slice(0,2));
      if(i===last)break;
    }
    if(from&&!to)route.reverse();
    if(from)route.unshift([x,z]);
    if(to&&Math.hypot(route.at(-1)[0]-tx,route.at(-1)[1]-tz)>.01)route.push([tx,tz]);
    return route;
  }
  function setWaypoint(x,y,name,building=null,level=null,next=null){
    if(!Number.isFinite(x)||!Number.isFinite(y))return;
    const current=inside||north,m=TIDE_MARINA_FORM;
    const hall=building===m.id&&(level===0||level===2)&&y<m.y0&&m.inWing(x,y);
    const terrace=building===m.id&&level===3&&current?.building.id===building&&current.level===3;
    const garden=terrace&&y<m.y0&&m.inGarden(x,y);
    if(building&&current?.building.id===building&&!hall&&!garden){
      const p=current.plan;
      // Snap a tap on a counter or a lift to the closest standing place on
      // that floor. The sea surrounding the two aircraft is never a waypoint.
      let best=Infinity,tx,tz;
      for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
        if('#XV~'.includes(p.grid[j][i])||p.loss?.gap(p.x0+i,p.y0+j))continue;
        const a=p.x0+i+.5,b=p.y0+j+.5,k=(a-x)**2+(b-y)**2;
        if(k>=best)continue;
        if((p.skyline||p.hospital||p.tvTower||p.policeStation||p.museum)&&!G.inBuilding?.riding&&CONTACT3.blocked(a*TILE,b*TILE,
          Math.max(.18,HERO3.active.body.waist)*TILE,0,HERO3.active.body.height))continue;
        best=k;tx=a;tz=b;
      }
      if(best>20.25){UI3.toast('这里无法到达，请选择通道或厅内空地','warn');return;}
      x=tx;y=tz;
    }
    waypoint={x,y,name:name||'目的地',building,level};
    if(terrace)waypoint.path=gardenPath(current.plan,x,y);
    if(next)waypoint.next=next;
    return waypoint;
  }
  function showFloorPicker(building,level,cb,wing){
    const connections=building.stadium?{'1F':'公交东门 · 12 路','3F':'体育场口 / 停车楼 P3'}:
      building.musicHall?{'1F':'镜湖站 · 音乐厅口'}:building.jinghuParking?{'3F':'足球场 · 东厅'}:building.wanxinli?{'1F':building.approachNames[0],'4F':'西关站 · G02 南北线'}:
      building.newBay&&{B2:RailGuide.landing('blue'),'1F':'地铁 '+RailGuide.board('central'),'5F':RailGuide.landing('red')};
    function detail(f,i){
      if(wing&&(i===18||i===19))return '连桥至北翼 · 可换乘至 24F 以上';
      if(building.hospital){
        if(HospitalPlan.linked(i))return building.hospitalWest?'连廊至东楼':'连廊至西翼';
        return i===8?'西北梯至停机坪':'';
      }
      if(building.skyline||building.tvTower||building.policeStation||building.museum)return '';
      return connections?(connections[f.label]||''):f.tenant||building.name||'';
    }
    const open=i=>{
      if(!BuildingDamage.floor(building.id,i)?.removed)return true;
      const p=FloorPlans.generate(building,i);
      return !!BuildingDamage.landing(wing?{...p,elevator:p.skyElevators[wing]}:p,'elevator');
    };
    const floors=[];
    for(let i=building.floors.length-1;i>=0;i--){
      const f=building.floors[i];
      if(f.liftStop===false||wing&&i>=23)continue;
      const title=f.theme||f.work?.theme||labels[f.program]||f.programLabel||'楼层';
      const note=detail(f,i);
      floors.push([i,building.production==='special'?f.label:(i+1)+'F',title,
        note===title?'':note,f.enterable!==false&&open(i)]);
    }
    if(!wing&&ROOFS3.hatch(building))
      floors.unshift([building.floors.length,'R','室外屋顶','检修平台',true]);
    picker={name:building.name+(building.skyline==='gate'?(wing?' · 南翼':' · 北翼'):''),level,floors,index:Math.max(0,floors.findIndex(r=>r[0]===level)),cb};
    map=false;PlayInput.clear();return true;
  }
  function confirm(i){
    if(!picker){
      const r=Tide.railState();
      if(r?.mode==='choose')Tide.selectRail(i>=0?r.options[i]?.key:-1);
      return;
    }
    const f=picker.floors[i],fn=picker.cb;
    if(i>=0&&!f?.[4])return;
    close();
    if(f)fn(f[0]);
  }
  function key(code){
    if(!picker)return false;
    if(code==='KeyS'||code==='ArrowDown')picker.index=(picker.index+1)%picker.floors.length;
    if(code==='KeyW'||code==='ArrowUp')picker.index=(picker.index-1+picker.floors.length)%picker.floors.length;
    if(code==='Escape')close();
    if(code==='KeyE'||code==='Enter')confirm(picker.index);
    return true;
  }
  function floorPicker(){
    if(picker)return {name:picker.name,level:picker.level,floors:picker.floors,index:picker.index};
    const s=Tide.railState();
    if(s?.mode!=='choose')return null;
    return {name:s.bayOrigin?'海湾中央站 · 换乘直梯':s.st.name,level:-1,index:s.index,rail:true,
      floors:s.options.map((v,i)=>[i,v.to?.marina?'3F':v.line?.code||v.badge||'出',v.label,(v.line||v.st)&&!BAYTRACK.running(v.line?.id||v.st.lineId)?'暂停运营':'',true])};
  }
  function setIndoor(v){
    // Preserve the indoor direction until the actual crossing. A new map
    // pin or cancelling navigation also cancels the following leg.
    if(!v&&waypoint?.next&&waypoint.building===inside?.building.id){
      const {x,y,name}=waypoint.next;
      if(inside.plan.marina&&TIDE_MARINA_FORM.inWing(x,y))setWaypoint(x,y,name,inside.building.id,inside.level);
      else setWaypoint(x,y,name);
    }
    inside=v;north=null;dirty++;
  }
  // A seamless change in movement controller at the north hall should not
  // switch to the city map or discard a floor pin. Use a data-only plan for
  // the station side, without loading the mall's meshes or collision world.
  function updateNorth(x,z,r){
    const m=TIDE_MARINA_FORM;
    let level=-1;
    if(!inside&&!G.inBuilding&&!G.floor&&!G.inHole&&!rat.deck&&m.inWing(x,z)&&TIDE_MARINA.open()){
      if(!r)level=0;
      else if(r.mode==='lobby'&&r.st?.id==='marina'){
        const landing=r.st.accessLevels[r.level];
        if(landing?.marina)level=2;
        else if(landing?.id==='street')level=0;
      }
    }
    if(level===(north?.level??-1))return;
    const building=level<0?null:CITY3D.getBuilding(m.id);
    north=building?{building,level,plan:CITYDAMAGE.roomPlan(FloorPlans.generate(building,level))}:null;
    dirty++;
  }
  // While aboard, the current stop and destination come from the running
  // service. The avatar retains its boarding platform until it steps off.
  function carriageSign(train,boarding){
    const {line,stop,next,leg}=train;
    const here=stop||next,hub=CITY3D.stationIndex.hubOf(here);
    const parts=[RailGuide.title(line)];
    if(BAYTRACK.hold(line))return parts[0]+'  ·  本线停运，请等车门打开后走下车';
    const turning=stop && leg.turn && stop!==boarding;
    const nextStop='下一站 '+next.name+(leg.dest===leg.terminal?'（终点站）':'');
    if(stop)parts.push((turning?'终点站 ':'本站 ')+stop.name);
    else parts.push(nextStop);
    const connections=BAYTRACK.directions.transfers(hub,line).map(l=>l.code);
    if(hub.id==='marina'&&BAYRAIL.marinaBridgeOpen()&&!TIDE_CAPSIZE.active())connections.push('F 客轮');
    if(connections.length)parts.push('换乘 '+connections.join(' / '));
    if(stop)parts.push((turning?'折返后':'')+nextStop);
    if(leg.dest!==leg.terminal)parts.push((turning?'开往 ':'终点站 ')+leg.terminal.name);
    return parts.join('  ·  ');
  }
  function carriageZone(train){
    if(BAYTRACK.hold(train.line))return train.line.code+' 线停运';
    return train.stop?train.line.code+' · '+train.stop.name:'下一站 '+train.next.name;
  }
  function update(dt,state){
    if(!G3.started||G.over)return;
    let x=inside?rat.x/TILE:state.player.x,z=inside?rat.y/TILE:state.player.z;
    const d=CITY3D.districtAt(x,z),r=Tide.railState();
    updateNorth(x,z,r);
    const m=TIDE_MARINA_FORM;
    let section=inside?.plan.airport?TIDE_AIRPORT.zone(inside.plan):'';
    if(inside?.plan.marina&&inside.level===3&&m.inGarden(x,z)){
      const [a,b,title]=m.gardenStops.at(-1);
      section=Math.hypot(x-a,z-b)<3?title:'列车花园温室';
    }
    const train=r?.mode==='train'?r.train:null;
    const name=north?north.building.name+' · '+(north.level+1)+'F 北翼站厅':
      inside?inside.building.name+' · '+(inside.plan.newBay?inside.plan.floorLabel:(inside.level+1)+'F')+(section?' · '+section:''):
      TIDE_FERRY.riding()?'潮声号':train?carriageZone(train):
      r?.st?r.st.name:CITY3D.bridgeAt(x,z)?.name||TIDE_SITE.airportZone(x,z)||d?.name||'潮湾市';
    if(train){
      banner=[carriageSign(train,r.st),Tide.time+.4];
      zone=name;
    }else if(zone!==name){
      if(zone!==null)banner=[name,Tide.time+2.3];
      zone=name;
    }
    const current=inside||north;
    const here=waypoint?.building?current?.building.id===waypoint.building&&current.level===waypoint.level:
      !inside&&!G.floor&&!BAYRAIL.active()&&!TIDE_FERRY.riding();
    // Floor pins use the T1 plan frame. Only the outdoor atlas uses world coordinates.
    if(inside?.plan.airport){x=rat.x/TILE;z=rat.y/TILE;}
    if(waypoint&&!waypoint.next&&here&&Math.hypot(waypoint.x-x,waypoint.y-z)<1.7){
      UI3.toast('已到达 · '+waypoint.name,'good');waypoint=null;
    }
  }
  // The three north wings are rendered outside the mall grid. Read each
  // piece's actual bounds and watch its owner, but keep meshes out of JSON.
  let wingParts=[];
  const missing=o=>!!(o?.broken||o?._hidden);
  function northFurniture(level,m){
    const items=level===0?TIDE_MARINA_HALL.fixtures():level===2?TIDE_MARINA_STATION.fixtures():
      level===3?TIDE_MARINA_GLASSHOUSE.fixtures():[];
    const map=[];
    for(const item of items){
      const {x,z,w,d,owner,tag,code}=item;
      if(tag==='sign'&&w>4)continue; // ceiling signs, above the public aisle
      const gone=missing(owner);
      if(owner)wingParts.push([owner,gone]);
      if(gone)continue;
      const mark={x,z,w,d,tag};
      const title=(label,u,v)=>{mark.label=label;mark.dest=[u,v];};
      if(tag==='console'){
        mark.code=code;
        title(code+' 站台实况',x,z+d*.5+.75);
      }else if(level===2){
        if(tag==='shelf'&&w>d){
          mark.tag='boutique';
          title(x<m.axis?'潮汐书店':'白帆旅行',x,z+3.42);
        }else if(tag==='cafeKiosk'){
          title(z<m.y0-9?'海风茶室':'南湾烘焙',x-w*.5-.755,z);
        }else if(tag==='displayCase'&&w>3){
          mark.tag='gifts';
          title('帆影好礼',x,z+d*.5+.68);
        }
      }else if(level===0&&item.label){
        const side=x<m.axis?1:-1;
        if(tag==='rail'){
          mark.code=item.label[0];
          mark.row=mark.code==='A'?1:owner.railDir===-1?-1:0;
        }
        title(item.label,x+side*(w*.5+.79),z);
      }
      map.push(mark);
    }
    return map;
  }
  function room(){
    wingParts=[];
    const current=inside||north;
    if(!current)return null;
    const p=current.plan,box=o=>o?[o.gx??o.x,o.gy??o.y,o.w||1,o.h||1]:null;
    const level=current.level,hull=level===3?2:level,m=TIDE_MARINA_FORM;
    const wing=level===0||level===2;
    // 站厅保留真实楼板和门洞位置，室内选点仍只投影到可通行的一侧。
    let concourse;
    if(p.wanxinli&&(level===3||level===4)){
      const g=StationEntry.wanxinli,green=level===3;
      const seams=green?[g.greenNorth,g.greenWest,g.north]:[g.redNorth,g.redWest,g.redLanding,g.north,g.east];
      const st=CITY3D.stationIndex.levels.get(green?'west-g':'west');
      const pads=green?[[g.greenWest.x,g.greenNorth.z,15.42,st.z+st.hallRight-g.greenNorth.z]]:
        [[g.redWest.x,g.redWest.z0,2.62,g.redWest.z1-g.redWest.z0]];
      concourse={green,pads:pads.map(([x,z,w,h])=>[x-p.x0,z-p.y0,w,h]),
        seams:seams.map(s=>s.nx?[s.x-p.x0-.17,s.z0-p.y0,.34,s.z1-s.z0]:
          [s.x0-p.x0,s.z-p.y0-.17,s.x1-s.x0,.34])};
    }
    const marina=p.marina?{wing,garden:level===3,
      northFurniture:northFurniture(level,m),
      hull:wing?m.outline.map(([x,z])=>[x-p.x0,z-p.y0]):level===3?m.gardenHull:m.contour(hull),
      terrace:level===3?p.objs.filter(o=>o.gardenRole&&!o.broken).map(o=>
        [o.x+o.w*.5,o.y+o.h*.5,o.gardenRole,o.w,o.h]):[],
      office:level===3?m.contour(3):[],gates:m.gates.filter(g=>g.level===level&&!g.inside),
      services:p.objs.filter(o=>o.marinaService&&!o.broken).map(o=>({
        x:o.x+o.w*.5,z:o.y+o.h*.5,w:o.w,front:o.front||1,kind:o.marinaService,
        label:o.stationKiosk?o.railCode+' · '+(o.railCode==='A'?'机场':o.railDir===-1?'海角':'望潮街'):
          {ticket:'01 售票',check:'02 检票',rail:'旅客服务',wait:'候船座席'}[o.marinaService]}))}:null;
    return {id:p.buildingId,concourse,displayFloor:p.newBay||p.stadium?p.label:(level+1)+'F',airport:!!p.airport,marina,name:current.building.name,level,tenant:p.tenant||'',program:p.programLabel||labels[p.program]||'',
      w:p.w,h:p.h,x:p.x0,z:p.y0,grid:p.grid.map((row,j)=>Array.from(row).map((k,i)=>{
        if((p.wanxinli||p.stadium||p.skyline||p.hospital||p.tvTower||p.policeStation||p.museum)&&k==='#'&&!p.lanes[j*p.w+i])return ' ';
        if(p.marina&&!TIDE_MARINA_FORM.inside(hull,i+.5,j+.5,.18))return '_';
        return p.airport&&j>=42&&k==='#'?'_':k==='#'||k==='V'?'#':k==='~'||k==='X'?'~':k==='='?'=':'.';
      }).join('')),
      damage:p.loss?.sections.map(r=>[r.x0-p.x0,r.z0-p.y0,r.x1-r.x0,r.z1-r.z0,r.suspended]),
      lift:box(p.elevator),stairs:box(p.stairs),arrivalStairs:box(p.arrivalStairs),sideExit:box(p.sideExit),exit:box(p.exit),
      galleryFlights:p.galleryFlights?.filter(g=>BuildingDamage.flightOpen(p.buildingId,g)).map(g=>{
        const up=level===g.lower;
        const to=up?(g.upper??g.lower+1):g.lower;
        const floor=p.directoryLabels?.[to]?.split(' · ')[0]||to+1+'F';
        const cut=!up&&g.cut?.(level);
        const start=cut?g.along(cut[0],cut[3]):0;
        return {label:g.name+(g.cut?'':'楼梯')+' · '+(up?'上行至 ':'下行至 ')+floor,landing:up?g.entry:g.door,
          path:[g.point(start,-g.rail),g.point(g.run,-g.rail),g.point(g.run,g.rail),g.point(start,g.rail)]};
      }),
      doors:(p.doors||[]).map(box),stores:p.marina?[]:(p.atrium?.stores||[]).map(o=>[o.x,o.y,o.name,o.ix,o.iy]),
      areas:(p.airport?p.rooms:p._featureRooms||[]).map(o=>[o.x,o.y,o.w,o.h,labels[o.kind]||({kitchen:'厨房',bath:'洗手间',storage:'仓库',meeting:'会议室',bedroom:'卧室',pantry:'茶水间',living:'起居室',restaurant:'餐厅',desk:'前台'})[o.kind]||o.label||'']),
      atrium:p.court&&level?[p.court[0]-p.x0,p.court[1]-p.y0,p.court[2]-p.court[0],p.court[3]-p.court[1]]:box(p.atrium),fixtures:(p.objs||[]).filter(o=>o.solid&&!o.broken).map(o=>[o.x-p.x0,o.y-p.y0,o.w||1,o.h||1]),
      amenities:p.airport?p.objs.filter(o=>o.service&&!o.broken&&!['seat','wash','flush','cart','case','tray'].includes(o.service))
        .map(o=>[o.x-p.x0+o.w/2,o.y-p.y0+o.h/2,o.service,o.plate||'']):[]};
  }
  function state(){
    // Fixtures can break independently from the walls. Only invalidate the
    // floor plan when one of the currently mapped parts changes visibility.
    for(const entry of wingParts)if(entry[1]!==missing(entry[0])){
      dirty++;wingParts=[];break;
    }
    return {map,busStop,waypoint,zone:zone||'老城',dirty,picker:floorPicker(),
    stationDoor:BAYRAIL.terminalOpen(TIDE_SITE.terminal.stationV),
    marinaDoor:BAYRAIL.marinaBridgeOpen(),
    banner:banner&&banner[1]>Tide.time?[banner[0],banner[1]-Tide.time]:null};}
  function invalidateDamage(b){
    if(b&&waypoint&&b.entrance&&Math.hypot(waypoint.x-b.entrance.x-.5,waypoint.y-b.entrance.y-.5)<.2)waypoint=null;
    if(b?.stadium&&waypoint&&(waypoint.building===b.id||b.passages.some(h=>
      Math.hypot(waypoint.x-h.cx-h.nx*.5,waypoint.y-h.cz-h.nz*.5)<.2)))waypoint=null;
    if(b?.marina&&waypoint&&(waypoint.building===b.id||
       Math.hypot(waypoint.x-b.pierEntrance.x-.5,waypoint.y-b.pierEntrance.y-.5)<.2))waypoint=null;
    dirty++;Tide.damageSerial=(Tide.damageSerial||0)+1;
  }
  return {update,openMap,close,showFloorPicker,setIndoor,room,floorPicker,key,confirm,state,invalidateDamage,
    isOpen:()=>map||!!picker,isPickerOpen:()=>!!picker,
    setWaypoint,getWaypoint:()=>waypoint,clearWaypoint(){waypoint=null;},
    reset(){busStop=zone=banner=waypoint=inside=north=picker=null;map=false;wingParts=[];dirty++;}};
})();
