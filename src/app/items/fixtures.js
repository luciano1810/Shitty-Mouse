// 街具和场所设施原地注册。交互只读取可操作目标，成功后在这里应用原动作与冷却。
const CityFixtures=(()=>{
  // Use the same access points as the actual street furniture. The clickable
  // point is on the pavement, the highlight sits on the model itself.
  const services={
    bench:['歇脚','恢复体力，缓解疲劳','rest'],
    cafeTable:['喝杯咖啡','恢复体力，冲刺准备就绪','coffee'],
    hydrant:['拧开消防栓','冲洗附近的地面','hydrant'],
    phoneBooth:['拨响电话','电话铃能把猫引过来','phone'],
    bikeRack:['拨车铃','响铃引开猫，当心整排车倒下','bike'],
    parkingMeter:['敲停车咪表','叮当声会惊动路人','cone'],
    playground:['钻进滑梯','在滑梯下藏一会儿','hide'],
    trafficCone:['敲交通锥','吓跑附近的行人','cone'],
    sculpture:['躲到雕塑后','暂时避开追赶','hide'],
    wayfinding:['查导览图','打开全城地图','route'],
    taxiStand:['看乘车指引','打开全城地图','route'],
    busStop:['查询公交','查看公交线路与换乘','route']
  };
  const anchors=new Map(), reserved=new Set(), cooldown=new Map();
  function reserve(x,z){
    reserved.add(Math.floor(x)+','+Math.floor(z));
  }
  function register(){
    anchors.clear(); reserved.clear();
    for(const it of CP3.items){
      reserve(it.x,it.z);
      for(const cell of (it.cells||[])) reserve(cell%CITY3D.COLS,Math.floor(cell/CITY3D.COLS));
    }
    for(const a of CP3.interactables()){
      const def=services[a.type];
      if(!def) continue;
      const key=Math.floor(a.x/10)+','+Math.floor(a.z/10);
      if(!anchors.has(key)) anchors.set(key,[]);
      anchors.get(key).push({kind:'street',ref:a,label:def[0],hint:def[1],x:a.wx,y:a.wz,r:a.radius*TILE});
    }
    for(const t of CITYACT.listOutdoor())reserve(t.x/TILE,t.y/TILE);
  }
  function nearby(){
    const x=Math.floor(rat.x/TILE/10), z=Math.floor(rat.y/TILE/10), out=[];
    for(let i=x-1;i<=x+1;i++) for(let j=z-1;j<=z+1;j++){
      const list=anchors.get(i+','+j);
      if(list) for(const t of list){
        if(t.ref.destroyed || dist(t.x,t.y,rat.x,rat.y)>7*TILE || cooldown.get(t.ref.id)>G.t) continue;
        out.push(t);
      }
    }
    return out;
  }
  // 行人也会看真实的路牌、车站和雕塑。只查相邻街区，绕开已损坏的设施。
  function landmarkOpen(ref){
    if(ref.broken||ref.destroyed)return false;
    return ref.type!=='busStop'||busStopOpen(CL3.busNetwork().stops[ref.owner?.platform]);
  }
  function landmark(n,range,preferred,action){
    if(G.inBuilding)return null;
    const x=Math.floor(n.x/(10*TILE)),z=Math.floor(n.y/(10*TILE));
    const tourist=n.kind==='tourist';
    let best=null;
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      const list=anchors.get(i+','+j);
      if(!list)continue;
      for(const a of list){
        if(!landmarkOpen(a.ref) || a.ref.id===n.lastStop)continue;
        const landmark=a.ref.type;
        if(preferred ? !preferred.includes(landmark) : tourist ? !['sculpture','wayfinding','cafeTable'].includes(landmark):
          !['busStop','taxiStand','wayfinding','phoneBooth'].includes(landmark))continue;
        const gap=Math.hypot(a.x-n.x,a.y-n.y);
        if(gap<68 || gap>range)continue;
        best={x:a.x,y:a.y,id:a.ref.id,ref:a.ref,action:action||(tourist?'photo':'survey')};
        range=gap;
      }
    }
    return best;
  }
  function use(t){
    const a=t.ref;
    if(a.destroyed || G.inBuilding || BAYRAIL.active() || cooldown.get(a.id)>G.t) return false;
    const kind=services[a.type][2];
    if(kind==='bike')Commute.ringRack(a);
    cooldown.set(a.id,G.t+(kind==='route'?2:12));
    let msg;
    if(kind==='route'){
      if(a.type==='busStop')BusRide.read(CL3.busNetwork().stops[a.owner.platform]);
      else CITYUI.openMap();
      return true;
    }else if(kind==='rest' || kind==='coffee'){
      rat.stamina=Math.min(CFG.staminaMax,rat.stamina+CFG.staminaMax*.6);
      rat.tired=Math.max(0,rat.tired-.42);
      if(kind==='coffee') rat.dashCd=0;
      msg=kind==='coffee'?'咖啡提神 · 可以冲刺':'歇了会儿 · 恢复体力';
    }else if(kind==='hide'){
      rat.hidden=Math.max(rat.hidden,4);
      msg='藏好了 · 暂时安全';
    }else{
      const pt={x:a.wx/TILE,z:a.wz/TILE,base:0,scope:'street'};
      if(kind==='hydrant'){
        TideWorldSystems.openHydrant(pt,15,6,22);
        bookIncident('hydrantFlood',null,{at:pt});
        msg='消防栓爆喷！路面水滑且冲飞追兵！';
      }else{
        if(kind==='phone')msg='叮铃铃——吸引附近路人与猫走来！';
        if(kind==='cone'||kind==='bike'){
          CITYDAMAGE.addFallenObstacle(pt,true,{r:kind==='bike'?1.55:1.15,heavy:false,life:120});
          TideWorldSystems.spawnLoose(kind==='bike'?'can':'cone',pt.x,0,pt.z,'street',1,3.2);
          msg=kind==='bike'?'整排单车哗啦倒下挡住通道！':'路锥踢飞挡在路边！';
        }
        TideWorldSystems.signal(kind,pt,true);
      }
    }
    if(msg)addText(a.wx,a.wz-22,msg,'#9ee3d5',13);
    ring(a.wx,a.wz,kind==='hydrant'?'#8cdcff':'#ffda87',8,kind==='hydrant'?145:52,.5);
    sfx.click();
    Assignments.tick('cityact',1);
    return true;
  }
  function talk(n){
    if(G.inBuilding?.riding || !n?.floorRole || n.post?.asleep || !WorldManager.contactNpcs().includes(n) ||
       n.dead || n.launched || n.burning || n.state==='downed' || n.state==='slip')return false;
    const room=G.inBuilding?CITYGAME.current():WorldManager.concourse();
    if(!room||!G.inBuilding&&(!room.complete||!room.state.npcs.includes(n)))return false;
    const {plan,building}=room;
    if(WorldManager.usesEntry(n,plan.buildingId)&&!lineOfSight(rat.x,rat.y,n.x,n.y))return false;
    const [,role,greeting]=n.floorRole;
    const transit=plan.marina&&plan.level<3;
    const replies=plan.airport||transit?n.floorRole.slice(2):[n.post?.reply||greeting];
    if(plan.airport){
      const o=n.terminalDesk;
      if(o?.gate&&!TIDE_STRUCTURE.available(o.gate))replies.splice(0,replies.length,o.gate+' 号机位暂停登机，请留意航班信息。');
      else if(o?.broken)replies.splice(0,replies.length,'这里的设备损坏了，请到问讯处寻求帮助。');
      else if(o?.service==='bagHelp'){
        const trip=TIDE_AIRPORT.state();
        if(trip.checkedBag)replies[0]='您的托运行李在 '+trip.bagGate+' 号转盘，请核对行李牌。';
      }
    }else if(!transit&&G.inBuilding&&!n.post?.care){
      if(plan.work?.type==='lobby'){
        const floor=building.floors.find(f=>f.work?.type==='meeting');
        if(floor)replies.push('会议室在'+(floor.level+1)+'楼。');
      }
      const device=CITYACT.listIndoor(plan)[0];
      if(device)replies.push('这层可以'+device.label+'。');
      const pantry=building.floors.find(f=>f.work?.type==='pantry');
      if(pantry && pantry.level!==plan.level)replies.push('喝咖啡去'+(pantry.level+1)+'楼。');
    }
    const reply=replies[(n.asked||0)%replies.length];
    const line=typeof reply==='function'?reply():reply;
    n.asked=(n.asked||0)+1;
    npcLook(n,rat.x,rat.y,.56,1.6);
    n.bubble={txt:line,life:2.6,max:2.6};
    TideSpeech.npc(n,line,'talk');
    UI3.toast((G.inBuilding?(plan.directoryLabels?.[plan.level]||plan.floorLabel||plan.level+1+'F')+' ':'')+role+'「'+line+'」','info');
    return true;
  }
  return {register,nearby,landmark,landmarkOpen,use,talk,occupied:(x,z)=>reserved.has(x+','+z),
    reset:()=>cooldown.clear()};
})();
