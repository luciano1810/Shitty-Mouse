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
    busStop:['看换乘指引','打开全城地图','route']
  };
  const anchors=new Map(), reserved=new Set(), cooldown=new Map();
  function reserve(x,z){
    reserved.add(Math.floor(x)+','+Math.floor(z));
  }
  function register(){
    anchors.clear(); reserved.clear();
    if(typeof CP3!=='undefined'){
      for(const it of CP3._debug.items){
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
    }
    if(typeof CITYACT!=='undefined'){
      for(const t of CITYACT.listOutdoor()) reserve(t.x/TILE,t.y/TILE);
    }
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
  function landmark(n,range,preferred,action){
    if(G.inBuilding)return null;
    const x=Math.floor(n.x/(10*TILE)),z=Math.floor(n.y/(10*TILE));
    const tourist=n.kind==='tourist';
    let best=null;
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      const list=anchors.get(i+','+j);
      if(!list)continue;
      for(const a of list){
        if(a.ref.destroyed || a.ref.broken || a.ref.id===n.lastStop)continue;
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
      CITYUI.openMap();
      return true;
    }else if(kind==='rest' || kind==='coffee'){
      rat.stamina=Math.min(CFG.staminaMax,rat.stamina+CFG.staminaMax*.6);
      rat.tired=Math.max(0,rat.tired-.42);
      if(kind==='coffee') rat.dashCd=0;
      msg=kind==='coffee'?'咖啡提神 · 可以冲刺':'歇了会儿 · 恢复体力';
    }else if(kind==='hide'){
      rat.hidden=Math.max(rat.hidden,4);
      msg='藏好了 · 暂时安全';
    }else if(kind==='hydrant'){
      const pt={x:a.wx/TILE,z:a.wz/TILE,base:0,scope:'street'};
      if(typeof CITYDAMAGE!=='undefined'){
        CITYDAMAGE.addGeyser(pt,true,15);
        CITYDAMAGE.addWetZone(pt,6.0,22);
      }
      if(typeof TideWorldSystems!=='undefined')TideWorldSystems.onWetSpread(pt.x,pt.z,0,6.0,'street',true);
      G.washT=Math.max(G.washT||0,8);
      bookIncident('hydrantFlood',null,{at:pt});
      msg='消防栓爆喷！路面水滑且冲飞追兵！';
    }else if(kind==='phone'){
      if(typeof TideWorldSystems!=='undefined')TideWorldSystems.addAttract(a.wx/TILE,a.wz/TILE,'street','phone',18,12,'电话亭铃声大作');
      act({type:kind,px:a.wx,py:a.wz});
      msg='叮铃铃——吸引附近路人与猫走来！';
    }else if(kind==='cone' || kind==='bike'){
      const pt={x:a.wx/TILE,z:a.wz/TILE,base:0,scope:'street'};
      if(typeof CITYDAMAGE!=='undefined')CITYDAMAGE.addFallenObstacle(pt,true,{r:kind==='bike'?1.55:1.15,heavy:false,life:120});
      if(typeof TideWorldSystems!=='undefined')TideWorldSystems.spawnLoose(kind==='bike'?'can':'cone',pt.x,0,pt.z,'street',1,3.2);
      act({type:kind,px:a.wx,py:a.wz});
      msg=kind==='bike'?'整排单车哗啦倒下挡住通道！':'路锥踢飞挡在路边！';
    }else{
      act({type:kind,px:a.wx,py:a.wz});

    }
    if(msg)addText(a.wx,a.wz-22,msg,'#9ee3d5',13);
    ring(a.wx,a.wz,kind==='hydrant'?'#8cdcff':'#ffda87',8,kind==='hydrant'?145:52,.5);
    sfx.click();
    questTick('cityact',1);
    return true;
  }
  function talk(n){
    if(!G.inBuilding || G.inBuilding.riding || !G.npcs.includes(n) || !n.floorRole ||
       n.dead || n.launched || n.burning || n.state==='downed' || n.state==='slip')return false;
    const {plan,building}=CITYGAME.current();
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
    }else if(!transit){
      if(plan.work?.type==='lobby'){
        const floor=building.floors.find(f=>f.work?.type==='meeting');
        if(floor)replies.push('会议室在'+(floor.level+1)+'楼。');
      }
      const device=CITYACT.listIndoor(plan)[0];
      if(device)replies.push('这层可以'+device.label+'。');
      const pantry=building.floors.find(f=>f.work?.type==='pantry');
      if(pantry && pantry.level!==plan.level)replies.push('喝咖啡去'+(pantry.level+1)+'楼。');
    }
    const line=replies[(n.asked||0)%replies.length];
    n.asked=(n.asked||0)+1;
    npcLook(n,rat.x,rat.y,.56,1.6);
    n.bubble={txt:line,life:2.6,max:2.6};
    if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,line,'talk');
    UI3.toast((plan.level+1)+'F '+role+'「'+line+'」','info');
    return true;
  }
  // Animate the prop and apply the corresponding game action on the same use.
  const treats = {vending:'milk',foodStall:'chili',trash:'cheese',parcel:'cheese',
    coffeeCounter:'glow',drawerUnit:'cheese',vendingIndoor:'milk',newsstand:'glow'};
  function act(rec){
    const type=rec.type, x=rec.px, y=rec.py;
    const choice=rec.variant?.key;
    const effect=rec.variant?.effect;
    if(effect){
      // 声响吸引猫，飞溅和散落物惊动视线内的近邻。仍用原有的追逐、噪声和食物系统。
      const loud=['noise','music','ding'].includes(effect);
      const radius=loud?174:115;
      for(const n of G.npcs){
        if(!n.dead&&dist(n.x,n.y,x,y)<radius&&lineOfSight(x,y,n.x,n.y))npcStartle(n,1);
      }
      if(loud){
        for(const c of G.cats){
          if(c.dead||c.floor!==0||c.stun>0||dist(c.x,c.y,x,y)>=520)continue;
          lureCat(c,x,y,4);
        }
      }
      if(!['fish','milk','cheese','glow','rice','coffee','chili'].includes(effect)){
        addNoise(loud?27:effect==='dust'?19:14,x,y);
        return;
      }
    }
    if (['cone','barrier','trash','plantPot'].includes(type)) PURSUIT.record('cleanup');
    if(choice==='umbrella'){
      rat.hidden=Math.max(rat.hidden,4.5);
      G.quietT=Math.max(G.quietT,8);
    }else if(treats[type]||effect){
      const meal=effect||{soda:'milk',snack:'cheese',coffee:'glow',pancake:'cheese',seafood:'milk'}[choice]||treats[type];
      const a=Math.atan2(rat.y-y,rat.x-x);
      let px=rat.x,py=rat.y;
      for(const angle of [a,a+.8,a-.8,a+1.6,a-1.6]){
        const u=x+Math.cos(angle)*33,v=y+Math.sin(angle)*33;
        if(!isBlockedAt(u,v,11) && lineOfSight(rat.x,rat.y,u,v) && dist(u,v,rat.x,rat.y)>20){
          px=u;py=v;break;
        }
      }
      G.foods.push({x:px,y:py,type:meal,floor:0,born:0,pop:0,seed:Math.random()*TAU});
      addNoise(type==='trash'?16:7,x,y);
    } else if(['hydrant','fireCabinet','waterDispenser'].includes(type)){
      G.washT=Math.max(G.washT,7);
      for(let i=G.poops.length-1;i>=0;i--){
        const p=G.poops[i];
        if(p.floor===0 && dist(p.x,p.y,x,y)<150) G.poops.splice(i,1);
      }
    } else if(['piano','phone','deskBell','doorButton','bike','elevatorButton'].includes(type)){
      for(const c of G.cats){
        if(c.floor!==0 || c.stun>0 || dist(c.x,c.y,x,y)>520) continue;
        if(!c.dead)lureCat(c,x,y,4);
      }
      addNoise(type==='piano'?28:15,x,y);
    } else if(['cone','barrier','manhole','plantPot','mailbox'].includes(type)){
      addNoise(22,x,y);
      for(const n of G.npcs){
        if(!n.dead && dist(n.x,n.y,x,y)<135 && lineOfSight(x,y,n.x,n.y)) npcStartle(n,1);
      }
    } else if(type==='powerBank'){
      rat.dashCd=0;
      rat.stamina=CFG.staminaMax;
    } else {
      G.quietT=Math.max(G.quietT,5);
    }
  }
  return {register,nearby,landmark,use,act,talk,occupied:(x,z)=>reserved.has(x+','+z),
    reset:()=>cooldown.clear()};
})();
