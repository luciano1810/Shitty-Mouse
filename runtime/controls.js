// UI state is presentation-only. E, pointer gestures, dash and struggle all
// use the same input path, including charge cancellation when focus is lost.
function hud(){if(G.pursuit)PURSUIT_UI.update(G.pursuit);}
const UI3=(()=>{
  const taught=new Set();
  let notice=null;
  function toast(message,kind='info',life=2.6){
    if(!message)return;
    const note=new UiSignal('notice');
    note.querySelector('.u3-ttext').textContent=String(message);
    notice={note,kind,until:Tide.time+life,since:Tide.time};
    return note;
  }
  return {
    mount(){},showStart(){Tide.playing=false;},hideStart(){Tide.playing=true;},
    onStart(f){Tide.start=f;},onResume(f){Tide.resume=f;},
    setPaused(on){G.paused=on;},
    setFocus(info){Tide.focus=info;},setPrompt(text){Tide.prompt=text;},setFps(f){Tide.fps=f;},
    toast,teach(k,text){if(!taught.has(k)){taught.add(k);toast(text,'teach',3.3);}},
    pulse(kind){Tide.pulse={kind,until:Tide.time+.22};},
    note(){
      if(!notice)return null;
      const {note,kind,until,since}=notice;
      const left=(note.onclick?since+5.4:until)-Tide.time;
      if(left<=0){notice=null;return null;}
      return [note.querySelector('.u3-ttext').textContent,kind,left,!!note.onclick];
    },
    follow(){
      if(notice?.note.onclick){notice.note.onclick();return;}
      const item=typeof G!=='undefined'&&G.news?.at(-1);
      if(item?.follow&&G.t-item.t<9.5)item.follow(item);
    },
    reset(){notice=null;Tide.focus=null;Tide.prompt='';Tide.pulse=null;}
  };
})();
const CITYUI=(()=>{
  let visible=false,map=false,inside=null,north=null,picker=null,waypoint=null,zone=null,banner=null,dirty=1;
  const labels={lobby:'大堂',office:'办公',apartment:'公寓',hotel:'酒店',retail:'零售',
    restaurant:'餐饮',gym:'健身',data:'机房',parking:'停车',mechanical:'设备层',roof:'屋顶',industrial:'工业',
    medical:'医疗',school:'教学',club:'会所',observatory:'观景',cinema:'影院',market:'集市',studio:'工作室'};
  function clear(){G3.clearInput();document.exitPointerLock();}
  function close(){
    const wasOpen=map||!!picker;
    map=false;picker=null;G3.clearInput();
    if(wasOpen)G3.ensureLock?.();
  }
  function openMap(){
    if(!visible||!G3.started||G.over||G3.paused)return false;
    picker=null;map=true;clear();return true;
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
          if(a<0||b<0||a>=p.w||b>=p.h||prev[n]!==-1||'#XV~'.includes(p.grid[b][a]))continue;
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
        if('#XV~'.includes(p.grid[j][i]))continue;
        const a=p.x0+i+.5,b=p.y0+j+.5,k=(a-x)**2+(b-y)**2;
        if(k<best){best=k;tx=a;tz=b;}
      }
      if(best>20.25){UI3.toast('这里无法到达，请选择通道或厅内空地','warn');return;}
      x=tx;y=tz;
    }
    waypoint={x,y,name:name||'目的地',building,level};
    if(terrace)waypoint.path=gardenPath(current.plan,x,y);
    if(next)waypoint.next=next;
  }
  function showFloorPicker(building,level,cb){
    const floors=building.floors.map((f,i)=>[i,building.newBay?f.label:(i+1)+'F',f.theme||f.work?.theme||labels[f.program]||f.programLabel||'楼层',
      building.newBay?({B2:'换乘 B 中央线','1F':'地铁 R / B','5F':'换乘 R 海湾线'}[f.label]||''):f.tenant||building.name||'',f.enterable!==false]).reverse();
    if(ROOFS3.available(building)&&ROOFS3.roof(building)?.items.some(o=>o.kind==='hatch'))
      floors.unshift([building.floors.length,'R','室外屋顶','检修平台',true]);
    picker={name:building.name,level,floors,index:Math.max(0,floors.findIndex(r=>r[0]===level)),cb};
    map=false;clear();return true;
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
      floors:s.options.map((v,i)=>[i,v.to?.marina?'3F':v.line?.code||v.badge||'出',v.label,'',true])};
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
    if(!inside&&!G.inBuilding&&!G.floor&&!G.inPipe&&!G.inHole&&!rat.deck&&m.inWing(x,z)&&TIDE_MARINA.open()){
      if(!r)level=0;
      else if(r.mode==='lobby'&&r.st?.id==='marina'){
        const landing=r.st.accessLevels[r.level];
        if(landing?.marina)level=2;
        else if(landing?.id==='street')level=0;
      }
    }
    if(level===(north?.level??-1))return;
    const building=level<0?null:CITY3D.getBuilding(m.id);
    north=building?{building,level,plan:CITYDAMAGE.roomPlan(CI3.plan(building,level))}:null;
    dirty++;
  }
  // While aboard, the current stop and destination come from the running
  // service. The avatar retains its boarding platform until it steps off.
  function carriageSign(train,boarding){
    const {line,stop,next,leg}=train;
    const here=stop||next,hub=CITY3D.stations.find(st=>st.id===here.hubId);
    const connections=CITY3D.railways.filter(l=>l!==line && hub?.lines.includes(l.id) && !BAYTRACK.hold(l)).map(l=>l.code);
    const parts=[line.code+' '+line.name];
    if(BAYTRACK.hold(line))return parts[0]+'  ·  本线停运，请等车门打开后走下车';
    const turning=stop && leg.turn && stop!==boarding;
    const nextStop='下一站 '+next.name+(leg.dest===leg.terminal?'（终点站）':'');
    if(stop)parts.push((turning?'终点站 ':'本站 ')+stop.name);
    else parts.push(nextStop);
    if(hub?.id==='marina'&&!TIDE_CAPSIZE.active())connections.push('F 客轮');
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
    if(!visible||!G3.started||G.over)return;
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
      if(zone!==name || !banner)banner=[carriageSign(train,r.st),0];
      banner[1]=Tide.time+.4;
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
    return {id:p.buildingId,displayFloor:p.newBay?p.label:(level+1)+'F',airport:!!p.airport,marina,name:current.building.name,level,tenant:p.tenant||'',program:p.programLabel||labels[p.program]||'',
      w:p.w,h:p.h,x:p.x0,z:p.y0,grid:p.grid.map((row,j)=>Array.from(row).map((k,i)=>{
        if(p.marina&&!TIDE_MARINA_FORM.inside(hull,i+.5,j+.5,.18))return '_';
        return p.airport&&j>=42&&k==='#'?'_':k==='#'||k==='V'?'#':k==='~'||k==='X'?'~':k==='='?'=':'.';
      }).join('')),
      lift:box(p.elevator),stairs:box(p.stairs),arrivalStairs:box(p.arrivalStairs),sideExit:box(p.sideExit),exit:box(p.exit),
      doors:(p.doors||[]).map(box),stores:p.marina?[]:(p.atrium?.stores||[]).map(o=>[o.x,o.y,o.name,o.ix,o.iy]),
      areas:(p.airport?p.rooms:p._featureRooms||[]).map(o=>[o.x,o.y,o.w,o.h,labels[o.kind]||({kitchen:'厨房',bath:'洗手间',storage:'仓库',meeting:'会议室',bedroom:'卧室',pantry:'茶水间',living:'起居室',restaurant:'餐厅',desk:'前台'})[o.kind]||o.label||'']),
      atrium:box(p.atrium),fixtures:(p.objs||[]).filter(o=>o.solid&&!o.broken).map(o=>[o.x-p.x0,o.y-p.y0,o.w||1,o.h||1]),
      amenities:p.airport?p.objs.filter(o=>o.service&&!o.broken&&!['seat','wash','flush','cart','case','tray'].includes(o.service))
        .map(o=>[o.x-p.x0+o.w/2,o.y-p.y0+o.h/2,o.service,o.plate||'']):[]};
  }
  function state(){
    // Fixtures can break independently from the walls. Only invalidate the
    // floor plan when one of the currently mapped parts changes visibility.
    for(const entry of wingParts)if(entry[1]!==missing(entry[0])){
      dirty++;wingParts=[];break;
    }
    return {map,waypoint,zone:zone||'老城',dirty,picker:floorPicker(),
    stationDoor:BAYRAIL.terminalOpen(TIDE_SITE.terminal.stationV),
    marinaDoor:BAYRAIL.marinaBridgeOpen(),
    banner:banner&&banner[1]>Tide.time?[banner[0],banner[1]-Tide.time]:null};}
  function invalidateDamage(b){
    if(b&&waypoint&&b.entrance&&Math.hypot(waypoint.x-b.entrance.x-.5,waypoint.y-b.entrance.y-.5)<.2)waypoint=null;
    if(b?.marina&&waypoint&&(waypoint.building===b.id||
       Math.hypot(waypoint.x-b.pierEntrance.x-.5,waypoint.y-b.pierEntrance.y-.5)<.2))waypoint=null;
    dirty++;Tide.damageSerial=(Tide.damageSerial||0)+1;
  }
  return {update,openMap,close,showFloorPicker,setIndoor,room,floorPicker,key,confirm,state,invalidateDamage,
    mount(){},setVisible(v){visible=v;},isOpen:()=>map||!!picker,isPickerOpen:()=>!!picker,
    setWaypoint,getWaypoint:()=>waypoint,clearWaypoint(){waypoint=null;},
    reset(){zone=banner=waypoint=inside=north=picker=null;map=false;wingParts=[];dirty++;}};
})();
Tide.settlement=(t,entry,result)=>{
  CITYUI.close();document.exitPointerLock();
  Casebook.finish(entry);
  const storyVerdict=typeof TideStory!=='undefined'&&TideStory.resolveEnding?TideStory.resolveEnding(entry.k):null;
  Tide.conclusion={title:t[0],reason:t[1],entry,result,rank:el('rank').textContent,
    progress:parseFloat(el('rankFill').style.width)*.01||0,slogan:el('rankSlogan').textContent,next:el('next').textContent,report:Tide.report,story:storyVerdict};
};
Tide.resetRound=()=>{
  CITYUI.reset();UI3.reset();Tide.conclusion=null;Tide.struggle=null;
  G.paused=false;TideDynamics.reset();
  if(typeof TideStory!=='undefined')TideStory.reset();
  if(typeof PressConference!=='undefined')PressConference.reset();
  if(typeof OpeningScene!=='undefined')OpeningScene.reset();
  if(typeof Chapter2Arcade!=='undefined')Chapter2Arcade.reset();
  if(typeof Chapter3CBD!=='undefined')Chapter3CBD.reset();
  if(typeof Chapter45MirrorMetro!=='undefined')Chapter45MirrorMetro.reset();
  if(typeof Chapter78PortCape!=='undefined')Chapter78PortCape.reset();
  if(typeof Chapter910SailFinale!=='undefined')Chapter910SailFinale.reset();
  const begun=performance.now();Tide.loading=!G3.booted;reset();
  if(typeof rat!=='undefined'){
    if(typeof CB3!=='undefined'&&CB3.prewarm)CB3.prewarm(rat.x/TILE,rat.y/TILE,84);
    if(typeof CITYACT!=='undefined'&&CITYACT.prewarm)CITYACT.prewarm(rat.x,rat.y,24);
  }
  Tide.gpuWarmed=false;
  Tide.loading=false;
  console.log('场景准备',Math.round(performance.now()-begun),'ms');
};
Tide.beginRun=origin=>{
  Tide.roomSerial=Tide.sentDamage=undefined;
  Tide.origin=origin==='airport'?'airport':'home';
  if(Tide.origin==='airport'){
    TIDE_FRAME.start();
  }
  Assignments.start(Tide.origin);
};
Tide.command=cmd=>{
  const [op,a,b,c,d,e,f,g]=cmd;
  const canvas=el('c3');
  switch(op){
    case 'rt_lighting':Tide.rtLighting=a;Tide.redraw=true;break;
    case 'stamp':Comedy.stamp();break;
    case 'resize':innerWidth=a;innerHeight=b;inputBus.send('resize');break;
    case 'init':
      if(!G3.booted)Tide.resetRound();
      if(!Tide.gpuWarmed&&typeof R3!=='undefined'&&R3.scene){
        const rx=typeof rat!=='undefined'?rat.x/TILE:0,rz=typeof rat!=='undefined'?rat.y/TILE:0;
        Tide.prewarmGpu?.(R3.scene,rx,rz);
        Tide.gpuWarmed=true;
      }
      break;
    case 'prewarm_pso':Tide.warmPipelines?.(true);break;
    case 'prewarm_clear':Tide.warmPipelines?.(false);break;
    case 'start_world':
      if(!G3.booted)Tide.resetRound();
      if(!G3.started){
        sfx.click();G3.start();
        Tide.beginRun(a);
        if(typeof rat!=='undefined'&&typeof CB3!=='undefined'&&CB3.prewarm)CB3.prewarm(rat.x/TILE,rat.y/TILE,84);
        if(Tide.replacedBuildings?.length){
          if(typeof CB3!=='undefined'&&CB3.setReplaced)CB3.setReplaced(Tide.replacedBuildings);
          if(typeof CBAY!=='undefined'&&CBAY.setReplaced)CBAY.setReplaced(Tide.replacedBuildings);
        }
      }break;
    case 'start_ai':
      if(typeof rat!=='undefined'&&typeof CITYACT!=='undefined'&&CITYACT.prewarm)CITYACT.prewarm(rat.x,rat.y,24);
      if(typeof CITYGAME!=='undefined'&&CITYGAME.warmLandmarks)CITYGAME.warmLandmarks();
      if(!Tide.gpuWarmed&&typeof R3!=='undefined'&&R3.scene){
        const rx=typeof rat!=='undefined'?rat.x/TILE:0,rz=typeof rat!=='undefined'?rat.y/TILE:0;
        Tide.prewarmGpu?.(R3.scene,rx,rz);
        Tide.gpuWarmed=true;
      }
      break;
    case 'start':
      if(!G3.booted)Tide.resetRound();
      if(!G3.started){
        sfx.click();G3.start();
        Tide.beginRun(a);
        if(typeof CITYGAME!=='undefined'&&CITYGAME.warmLandmarks)CITYGAME.warmLandmarks();
        if(!Tide.gpuWarmed&&typeof R3!=='undefined'&&R3.scene){
          const rx=typeof rat!=='undefined'?rat.x/TILE:0,rz=typeof rat!=='undefined'?rat.y/TILE:0;
          if(typeof CB3!=='undefined'&&CB3.prewarm)CB3.prewarm(rx,rz,84);
          if(typeof CITYACT!=='undefined'&&CITYACT.prewarm&&typeof rat!=='undefined')CITYACT.prewarm(rat.x,rat.y,24);
          Tide.prewarmGpu?.(R3.scene,rx,rz);
          Tide.gpuWarmed=true;
        }
        if(Tide.replacedBuildings?.length){
          if(typeof CB3!=='undefined'&&CB3.setReplaced)CB3.setReplaced(Tide.replacedBuildings);
          if(typeof CBAY!=='undefined'&&CBAY.setReplaced)CBAY.setReplaced(Tide.replacedBuildings);
        }
      }break;
    case 'hero':{
      if(G3.started)break;
      let reason='';
      if(!G3.booted&&HERO3.get(a)){rat.hero=a;HERO3.save(a);}
      else reason=G3.selectHero(a);
      if(reason)UI3.toast(reason,'warn');else sfx.click();
      break;
    }
    case 'again':
      if(!G.over)return;
      if(a){UI3.reset();CITYUI.reset();TideDynamics.reset();Tide.conclusion=null;
        if(typeof TideStory!=='undefined')TideStory.reset();
        if(typeof PressConference!=='undefined')PressConference.reset();
        if(typeof OpeningScene!=='undefined')OpeningScene.reset();
        if(typeof Chapter2Arcade!=='undefined')Chapter2Arcade.reset();
        if(typeof Chapter3CBD!=='undefined')Chapter3CBD.reset();
        if(typeof Chapter45MirrorMetro!=='undefined')Chapter45MirrorMetro.reset();
        if(typeof Chapter78PortCape!=='undefined')Chapter78PortCape.reset();
        if(typeof Chapter910SailFinale!=='undefined')Chapter910SailFinale.reset();
        el('chooseHeroAgain').send('click');}
      else{
        Tide.resetRound();CITYGAME.onStart();Tide.beginRun(Tide.origin);
        if(!Tide.gpuWarmed&&typeof R3!=='undefined'&&R3.scene){
          const rx=typeof rat!=='undefined'?rat.x/TILE:0,rz=typeof rat!=='undefined'?rat.y/TILE:0;
          if(typeof CB3!=='undefined'&&CB3.prewarm)CB3.prewarm(rx,rz,84);
          if(typeof CITYACT!=='undefined'&&CITYACT.prewarm&&typeof rat!=='undefined')CITYACT.prewarm(rat.x,rat.y,24);
          Tide.prewarmGpu?.(R3.scene,rx,rz);
          Tide.gpuWarmed=true;
        }
        bgmStart();Tide.playing=true;G3.ensureLock?.();
      }
      break;
    case 'task':Assignments.command(a);break;
    case 'task_pin':Casebook.mark(a);break;
    case 'story_pin':if(typeof TideStory!=='undefined'&&TideStory.pinQuest)TideStory.pinQuest(a);break;
    case 'badge_task':Casebook.take(a);break;
    case 'clearScores':
      if(G.over){saveScores([]);Tide.conclusion.result={rank:0,isBest:false,list:[]};}break;
    case 'pause':
      if(!G3.started||G.over)return;
      if(a){if(CITYUI.isOpen())CITYUI.close();G3.pauseGame(true);}
      else G3.pauseGame(false);
      break;
    case 'to_title':
      if(!G3.started&&!G.over)return;
      if(CITYUI.isOpen())CITYUI.close();
      UI3.reset();CITYUI.reset();TideDynamics.reset();Tide.conclusion=null;Tide.struggle=null;
      if(typeof TideStory!=='undefined')TideStory.reset();
      if(typeof PressConference!=='undefined')PressConference.reset();
      if(typeof OpeningScene!=='undefined')OpeningScene.reset();
      if(typeof Chapter2Arcade!=='undefined')Chapter2Arcade.reset();
      if(typeof Chapter3CBD!=='undefined')Chapter3CBD.reset();
      if(typeof Chapter45MirrorMetro!=='undefined')Chapter45MirrorMetro.reset();
      if(typeof Chapter78PortCape!=='undefined')Chapter78PortCape.reset();
      if(typeof Chapter910SailFinale!=='undefined')Chapter910SailFinale.reset();
      G.paused=false;bgmStop();G3.returnToTitle();
      break;
    case 'blur':
      inputBus.send('blur');canvas.send('pointercancel');inputBus.send('pointercancel');
      if(G3.started&&!G.over&&!G3.paused&&!CITYUI.isOpen())G3.pauseGame(true);
      document.exitPointerLock();break;
    case 'map':
      if(CITYUI.isOpen())CITYUI.close();else CITYUI.openMap();break;
    case 'waypoint':if(a==null)CITYUI.clearWaypoint();else CITYUI.setWaypoint(a,b,c,d,e);break;
    case 'choose':CITYUI.confirm(a);break;
    case 'follow':UI3.follow();break;
    case 'pad':G3.controllerInput(a,b,c,d,e,f);break;
    case 'pad_poop':G3.padPoop(!!a);break;
    case 'pad_release':G3.releaseController();break;
    case 'pad_center':
      if(G3.started&&!G3.paused&&!G.over&&!CITYUI.isOpen())C3.controllerCenter(rat.ang);
      break;
    case 'deckkey':TIDE_DECK.key(a);break;
    case 'switch':{
      const ride=TIDE_RUNAWAY.state();
      if(ride&&Number.isInteger(a)&&a>=0&&a<4&&!G3.paused&&!G.over&&!CITYUI.isOpen()){
        TIDE_RUNAWAY.choose(a-ride.chosen);
        TIDE_RUNAWAY.interact();
      }
      break;
    }
    case 'interact':G3.interact();break;
    case 'rebel':G3.rebel();break;
    case 'key':
      if(!G3.started||G.over)break;
      if(b){
        if(CITYUI.key(a))break;
        if(a==='Escape'&&CITYUI.isOpen()){CITYUI.close();break;}
        if(a==='KeyM'&&!G3.paused){if(CITYUI.isOpen())CITYUI.close();else CITYUI.openMap();break;}
        if(a==='Escape'&&G3.paused){G3.pauseGame(false);break;}
        if(CITYUI.isOpen()&&a!=='Escape')break;
      }
      inputBus.send(b?'keydown':'keyup',{code:a,key:a,repeat:false,controller:c==='pad'});break;
    case 'pointer':{
      if(!G3.started||G3.paused||G.over||CITYUI.isOpen())break;
      const ev={button:b,clientX:c,clientY:d,movementX:e,movementY:f,pointerId:g??1,pointerType:g==null?'mouse':'touch'};
      canvas.send(a,ev);inputBus.send(a,ev);break;
    }
    case 'wheel':if(G3.started&&!G3.paused&&!CITYUI.isOpen())canvas.send('wheel',{deltaY:a});break;
    case 'clock':DAY3.setHour(a);Tide.redraw=true;break;
    case 'visual':DAY3.configure({[a]:b});Tide.redraw=true;break;
    case 'detail':
      Tide.fur=Math.max(0,Math.min(2,a|0));
      DAY3.display(b,c,d,e);
      Tide.redraw=true;break;
    case 'camera':C3.setSettings({[a]:b});Tide.redraw=true;break;
    case 'volume':if(a==='muted')AU.mute(b);else AU.setVol(a,b);break;
    case 'photo':Tide.photo=a;break;
    case 'jolt':if(G3.started&&!G3.paused&&!G.over)TideDynamics.receive(a,b,c);break;
    case 'inspect':if(Tide.inspect)Tide.inspect(a,b,c,d,e);break;
    case 'weather':if(typeof WX!=='undefined'&&WX.set){WX.set(a,{instant:true});Tide.redraw=true;}break;
    case 'replace_buildings':{
      Tide.replacedBuildings=Array.isArray(a)?a.map(String):[];
      if(typeof CB3!=='undefined'&&CB3.setReplaced)CB3.setReplaced(Tide.replacedBuildings);
      if(typeof CBAY!=='undefined'&&CBAY.setReplaced)CBAY.setReplaced(Tide.replacedBuildings);
      Tide.redraw=true;
      break;
    }
    case 'editor_camera':{
      if(!a){
        Tide.editorPreview=false;
        Tide.inspectionCamera=null;
        Tide.editorHover=null;
        break;
      }
      if(!G3.booted)Tide.resetRound();
      if(!G3.started){G3.start();Tide.beginRun();}
      if(G.inBuilding&&typeof CITYGAME!=='undefined'&&CITYGAME.leaveBuilding)CITYGAME.leaveBuilding();
      G3.paused=true;
      Tide.editorPreview=true;
      const cam=Tide.inspectionCamera||new THREE.PerspectiveCamera(60,16/9,.1,2000);
      cam.position.set(a[0],a[1],a[2]);
      cam.quaternion.set(a[3],a[4],a[5],a[6]);
      cam.fov=a[7]||65;
      cam.aspect=a[8]||16/9;
      cam.near=Math.max(.05,a[9]||.1);
      cam.far=Math.max(1200,a[10]||1600);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      Tide.inspectionCamera=cam;
      const fwd=new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion);
      let gx=cam.position.x,gz=cam.position.z;
      if(fwd.y<-.02&&cam.position.y>0){
        const tHit=Math.min(1800,cam.position.y/-fwd.y);
        gx=cam.position.x+fwd.x*tHit;
        gz=cam.position.z+fwd.z*tHit;
      }
      const b=typeof CITY3D!=='undefined'&&CITY3D.buildingAt?CITY3D.buildingAt(gx,gz):null;
      const dist=typeof CITY3D!=='undefined'&&CITY3D.districtAt?CITY3D.districtAt(gx,gz):null;
      Tide.editorHover={
        ground:[Math.round(gx*10)/10,Math.round(gz*10)/10],
        building_id:b?b.id:'',
        building_name:b?(b.name||b.kind||''):'',
        building_box:b?[b.x0,b.y0,b.w??(b.x1-b.x0+1),b.d??(b.y1-b.y0+1),b.floors?b.floors.length:1]:null,
        district:dist?(dist.name||dist.id||''):''
      };
      Tide.redraw=true;
      break;
    }
  }
};
