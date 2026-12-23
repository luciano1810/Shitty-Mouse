// Walk-in passage from either curb or the station. The lift,
// physical stairway, departures hall and both aircraft share one session.
const TIDE_AIRPORT=(()=>{
  const t=TIDE_SITE.terminal, gates=TIDE_T1.gates;
  let s,visited,preview=null;
  const doors=Array.from({length:3},()=>({k:0,open:false,broken:false}));
  const serviceNames={locker:'查看寄存柜',bus:'查询接驳交通',crew:'领取空勤咖啡',info:'询问机场路线',flights:'查看航班信息',travel:'查看交通换乘',bagHelp:'查询行李',
    hideInBag:'钻进行李箱，托运自己',unpack:'跳出行李箱',
    bag:'托运行李',cart:'推出行李车',case:'翻找行李箱',
    claim:'提取行李',seat:'在客舱就座',galley:'取机上餐点',tray:'放置托盘',
    water:'购买饮用水',coffee:'取一杯咖啡',wash:'打开水龙头',flush:'冲水',
    front:'进入到达厅',exitFront:'前往西北服务区',arrive:'进入到达厅',depart:'进入出发厅',curb:'主出口 · 前往接送车道',return:'返回公共大厅'};
  function reset(){
    clearPreview();
    doors.forEach(d=>{d.k=0;d.open=false;d.broken=false;});
    s={walkGate:'',checkedBag:false,bagGate:null,claimed:new Set(),seat:'',seated:null,inCabin:'',
      decks:{},pages:[],page:0,pageUntil:0,missingUntil:0,calls:0,last:null,cooldown:0,flyers:0,used:new Set(),drinks:new Map()};
    visited=new Set();
    TIDE_AIRFIELD.reset();
    TIDE_RUNAWAY.reset();
  }
  function state(){if(!s)reset();return s;}
  function clearPreview(){
    preview?.wrap?.removeFromParent();preview?.built?.dispose();preview=null;
  }
  function streetLevel(){return rat.deck?.h?.id==='fy-dep'?1:0;}
  function point(){
    const x=rat.x/TILE,z=rat.y/TILE;
    return TIDE_FRAME.inside()?[x-t.x0,z-t.y0]:TIDE_SITE.local(x,z);
  }
  function stage(level){
    if(preview?.plan.level===level)return;
    clearPreview();
    const building=CITY3D.getBuilding(t.id);
    const plan=CITYDAMAGE.roomPlan(FloorPlans.generate(building,level));
    const built=CI3.build(R3.scene,building,level,plan);
    const wrap=TIDE_FRAME.stage(R3.scene,built.group);
    preview={plan,built,wrap};
  }
  function toggle(index){
    const d=doors[index];
    if(!G.inBuilding&&!d.open)stage(index===1?1:0);
    d.open=!d.open;
    AU.playEvent('door',auXY());
    return alert(d.open?'玻璃门打开了，走过门槛即可通行':'玻璃门关闭');
  }
  function shatter(index){
    const d=doors[index];
    d.broken=d.open=true;d.k=1;
  }
  function crossed(index){return doors[index].k>.87;}
  function aperture(u,v,lv){
    if(!lv&&Math.abs(u-TIDE_T1.baggage)<1.15&&Math.abs(v-42)<1.1)return true;
    if(!lv&&Math.abs(u-26.5)<.84&&Math.abs(v)<1.2)return crossed(2);
    if(Math.abs(u)<1.2&&Math.abs(v-20.5)<1.49)return crossed(lv);
    if(lv===1&&Math.abs(u-68)<1.2&&Math.abs(v-18.5)<1.5)return BAYRAIL.terminalOpen(v);
    // A shattered ground-floor panel is a real doorway, even after re-entry.
    if(!lv&&u>=-1&&u<=69&&v>=-1&&v<=43){
      const x=Math.min(67,Math.max(0,Math.floor(u)));
      const z=Math.min(41,Math.max(0,Math.floor(v)));
      if(x===0||x===67||z===0||z===41)return CITYBREACH.open(t.id,0,t.x0+x,t.y0+z);
    }
    return false;
  }
  function into(level){
    stage(level);
    const carry=preview;preview=null;
    carry.wrap.removeFromParent();carry.built.group.removeFromParent();
    const deck=rat.deck;rat.deck=null;
    TIDE_FRAME.transfer(rat,true);
    const ok=CITYGAME.enterBuilding(t.id,level,{curb:carry});
    if(!ok){
      TIDE_FRAME.transfer(rat,false);rat.deck=deck;
      carry.built.dispose();return false;
    }
    return true;
  }
  function fromPlatform(v,r){
    if(r!==rat||G.inBuilding||CITYBREACH.ruined(t.id)||!BAYRAIL.terminalOpen(v))return false;
    state();
    const ok=into(1);
    if(ok){
      alert('白帆机场 T1   ·   2F 出发厅');
    }
    return ok;
  }
  function out(level,platform,v){
    CITYGAME.leaveBuilding({curb:true});
    TIDE_FRAME.transfer(rat,false);
    if(platform){
      if(!BAYRAIL.fromTerminal(v,rat)){
        into(1);
      }
    }else{
      rat.deck=level?CITYDECK.curb(rat.x/TILE,rat.y/TILE):null;
      stage(level);
    }
  }
  function seatBlend(){
    const k=s?.rest?.progress||0;
    return k*k*(3-2*k);
  }
  function seatPose(position){
    position.y+=Luggage.lift();
    if(!s.rest)return;
    const k=seatBlend(),seat=s.rest;
    position.x+=(seat.x-position.x)*k;
    position.z+=(seat.z-position.z)*k;
    position.y+=(seat.y-position.y)*k+.17*Math.sin(k*Math.PI);
  }
  function step(dt){
    if(!s)return;
    const inside=TIDE_FRAME.inside(),lv=inside?G.inBuilding.level:streetLevel();
    const [x,z]=point();
    if(s.seated&&(!inside||!lv||s.seated.self.broken||Math.hypot(x-s.seated.u,z-s.seated.v)>.065||Math.hypot(rat.vx,rat.vy)>6)){
      s.seated=null;s.seat='';
    }
    if(s.rest){
      if(!inside||!lv)s.rest=null;
      else{
        s.rest.progress=clamp(s.rest.progress+(s.seated?1:-1)*dt/.32,0,1);
        if(!s.seated&&!s.rest.progress)s.rest=null;
      }
    }
    // Track the actual threshold crossings. Looking at a seat or a sign
    // cannot board a plane, and returning along the bridge clears the state.
    const g=inside&&lv&&!G.inBuilding.riding&&z>42&&gates.find(q=>
      x>=q.x-1.51&&x<=q.axis+1.65&&TIDE_STRUCTURE.available(q.id));
    const walked=g?.id||'',cabin=g&&z>55.9&&Math.abs(x-g.axis)<=1.65?g.id:'';
    if(walked&&walked!==s.walkGate)questTick('jetway');
    if(cabin&&cabin!==s.inCabin){
      questTick('board');
      if(!visited.has(cabin)){s.flyers++;visited.add(cabin);Luggage.call();}
    }
    s.walkGate=walked;s.inCabin=cabin;
    // The station edge is the departures entrance itself. Preload the
    // furnished hall while approaching on the train so the open doorway
    // looks into the same room that will be reused after crossing it.
    if(BAYRAIL.active()&&!inside&&!CITYBREACH.ruined(t.id)&&
       Math.abs(x-(t.w+t.stationOffset))<12&&Math.abs(z-t.stationV)<t.stationHalf+8){
      stage(1);
      return;
    }
    if((G.inBuilding&&!inside)||G.floor||rat.stairway||BAYRAIL.active()||CITYBREACH.ruined(t.id)){
      clearPreview();return;
    }
    // The two contact meshes share the same toe line. Change the scene's
    // reference frame only after walking over it, retaining position,
    // velocity, heading and camera. Walking backwards uses the same seam.
    const ramp=TIDE_T1.ramp;
    if((!inside||lv)&&!G.inBuilding?.riding&&Math.abs(z-ramp.toe)<1.05){
      const g=TIDE_T1.rampGate(x);
      if(g&&Math.abs(x-g.x+ramp.offset)<ramp.half&&TIDE_STRUCTURE.available(g.id)){
        if(inside&&z<ramp.toe-.005)out(1,false,z);
        else if(!inside&&z>ramp.toe+.005)into(1);
        else if(!inside)stage(1);
        return;
      }
    }
    const near=Math.abs(x-34)<42&&Math.abs(z-21)<29;
    if(!near&&!preview&&!doors.some(d=>d.k&&!d.broken))return;
    const side=Math.abs(x)<6&&Math.abs(z-20.5)<5;
    const front=Math.abs(z)<6&&Math.abs(x-26.5)<4;
    for(let i=0;i<3;i++){
      const d=doors[i];
      if(d.broken)continue;
      if(!(i===2?front&&!lv:side&&lv===i))d.open=false;
      const clear=i===2?(!lv&&Math.abs(z)<.6&&Math.abs(x-26.5)<.89):
        lv===i&&Math.abs(x)<.59&&Math.abs(z-20.5)<1.43;
      if(d.open||clear&&d.k>.35)d.k=Math.min(1,d.k+dt*3.1);
      else d.k=Math.max(0,d.k-dt*3.1);
    }
    if(G.inBuilding?.riding)return;
    const rail=lv===1&&x>67&&Math.abs(z-18.5)<1.5;
    const gap=Math.min(x,z,68-x,42-z);
    // A doorway is traversed only once the centre passes the wall plane.
    if(near&&Math.abs(gap)<1.04&&aperture(x,z,lv)){
      if(inside&&gap<-.026)out(lv,rail,z);
      else if(!inside&&gap>.026)into(lv);
      else if(!inside)stage(lv);
    }else if(preview&&!(front&&doors[2].k||side&&doors[lv].k))clearPreview();
  }
  function nearby(p){
    const targets=[];
    if(!s||rat.stairway||G.inBuilding?.riding||CITYBREACH.ruined(t.id))return targets;
    const [x,z]=point();
    if(x< -5||x>t.w+2||z< -23||z>89)return targets;
    function add(service,u,v,owner=null,gate='',radius=1.85,dy=0,priority=false){
      if(Math.hypot(x-u,z-v)>4.82)return;
      const door=['front','exitFront'].includes(service)?doors[2]:doors[p?.level??streetLevel()];
      if(door.broken&&['curb','front','exitFront','depart','arrive'].includes(service))return;
      const label=service==='seat'&&s.seated&&s.seated.self===owner?'离开 '+owner.plate+' 座':(['curb','depart','arrive','front','exitFront'].includes(service)?door.open?'关闭玻璃门':'打开玻璃门  ·  '+serviceNames[service]:serviceNames[service])+(service==='seat'?'  '+owner.plate:
        service==='claim'?'   '+owner.number:'');
      const ref={airport:true,service,owner,gate};
      const near=Math.hypot(x-u,z-v)<=radius;
      const base=p?p.floorY+dy:rat.deck?.y||.05;
      const [tx,tz]=p?[t.x0+u,t.y0+v]:TIDE_SITE.world(u,v);
      targets.push({kind:'cityact',ref,label,r:40*radius,x:tx*40,y:tz*40,
        doorFocus:priority&&near,anchor:{x:tx,z:tz,base,r:.32,h:1.34}});
    }
    if(!p){
      if(!rat.deck&&z<0)for(const f of t.facilities){
        const owner=TIDE_TERMINAL.facility(f.service),front=f.v+f.d/2;
        if(owner&&!owner.broken&&z>=front)add(f.service,f.u,front+.16,owner);
      }
      if(!rat.deck&&z> -3&&z<.26&&Math.abs(x-26.5)<2)add('front',26.5,-.41,null,'',1.72,0,true);
      if(x>=-3&&x<.26&&Math.abs(z-20.5)<2.7)
        add(rat.deck?.h?.id==='fy-dep'?'depart':'arrive',-.58,20.5,null,'',1.68,0,true);
      return targets;
    }
    if(!p.airport)return targets;
    if(!p.level)Luggage.nearby(add);
    if(p.level)TIDE_DECK.nearby(p,x,z,targets);
    if(!p.level)add('exitFront',26.5,.42,null,'',1.64,0,true);
    add('curb',.616,20.5,null,'',1.63,0,true);
    for(const o of p.objs){
      if(!o.service||o.broken||o._hidden)continue;
      if(['checkin','screen','board'].includes(o.service))continue;
      if(o.gate&&!TIDE_STRUCTURE.available(o.gate))continue;
      if(o.service==='seat'&&(o.occupied||s.seated&&s.seated.self!==o))continue;
      const ax=o.x-t.x0,az=o.y-t.y0;
      const u=Math.max(ax+.25,Math.min(ax+o.w-.25,x)),v=Math.max(az+.25,Math.min(az+o.h-.25,z));
      if(Math.abs(x-u)>4.9||Math.abs(z-v)>4.9)continue;
      if(o.service==='seat'&&Math.abs(z-v)>.887)continue;
      add(o.service,u,v,o,o.gate||'',o.service==='seat'?1.642:1.883,az>=42?-TIDE_T1.drop:0,s.seated?.self===o);
    }
    // The field note between the kiosks remains a mouse interaction.
    const leaflet=targets.find(q=>q.ref.service==='leaflet');
    if(leaflet)leaflet.doorFocus=true;
    return targets;
  }
  const PI=Math.PI;
  function alert(text,kind='info',seconds=3.6){
    UI3.toast(text,kind,seconds);
    if(kind!=='warn')sfx.click();
    return true;
  }
  function snack(tag){
    const next=s.drinks.get(tag)||0;
    if(next>G.t)return alert('补给准备中，稍后再来');
    s.drinks.set(tag,G.t+15);
    const coffee=tag==='coffee';
    refill(CFG.staminaMax*.58-(coffee?FOOD.coffee.energy:0));
    if(coffee)eatIngredient('coffee',CFG.gutMax*.085);
    else if(tag==='galley'||tag==='case')eatIngredient(tag==='galley'?'rice':'cheese',CFG.gutMax*(tag==='galley'?.215:.085));
    else feedGut(.085*CFG.gutMax);
    rat.tired=Math.max(0,rat.tired-(coffee?.13:.38));
    return alert(tag==='galley'?'取到一份机餐，恢复体力':tag==='coffee'?'咖啡提神，恢复体力':'喝了水，恢复体力');
  }
  function use(r){
    if(!r?.airport||r.owner?.broken||r.owner?._hidden)return false;
    if(['checkin','screen','board'].includes(r.service))return false;
    if(s.cooldown>G.t)return true;
    s.cooldown=G.t+.17;s.calls++;s.last=r.service;
    const o=r.owner;
    if(r.service==='leaflet')return TIDE_DECK.pickup(r.index);
    if(r.service==='deck')return TIDE_DECK.use(r.gate,r.phase);
    const selected=gates.find(g=>g.id===r.gate)||gates[0];
    switch(r.service){
      case 'hideInBag':case 'unpack':return Luggage.use(r.service==='unpack');
      case 'front':case 'exitFront':return toggle(2);
      case 'depart':return toggle(1);
      case 'arrive':return toggle(0);
      case 'curb':return toggle(G.inBuilding.level);
      case 'bus':return alert('接机请走 T1 一楼主出口。前往帆影码头可从二楼出发厅搭乘 A 线轻轨。');
      case 'crew':return snack('coffee');
      case 'locker':return alert(s.checkedBag?'行李已托运，请到到达厅 '+s.bagGate+' 号转盘提取。':'寄存柜可用  ·  托运行李请前往二楼值机柜台');
      case 'info':return alert('出发请乘电梯或楼梯上 2F，行李转盘在到达厅东侧。');
      case 'travel':
        return alert('电梯上 2F 出发厅，沿紫色 A 线指示前往机场站。到帆影码头可换乘海湾线。');
      case 'flights':return alert(gates.map(g=>g.flight+'  '+g.to+'  ·  '+g.id+' 号口'+
        (TIDE_STRUCTURE.available(g.id)?'':'已关闭')).join('      '),'info',5);
      case 'bagHelp':return alert('CW 213 请到 1 号转盘，CW 607 请到 2 号转盘。');
      case 'bag':{
        const number=o.x<t.x0+30?1:2;
        if(s.claimed.has(number))return alert('这趟航班的行李已经提取');
        if(s.checkedBag)return alert('行李已托运  ·  转盘 '+s.bagGate);
        s.checkedBag=true;s.bagGate=number;
        return alert('托运行李已送入分拣带  ·  到达厅 '+number+' 号转盘');
      }
      case 'tray':
        Luggage.scan();
        return alert('托盘滑进了传送带');
      case 'seat':
        if(s.seated){s.seated=null;s.seat='';return alert('已离座');}
        if(!o?.gate||o.occupied||!TIDE_STRUCTURE.available(o.gate)||!TIDE_FRAME.inside()||G.inBuilding.level!==1||
           Math.hypot(o.x+.5-rat.x/TILE,o.y+.5-rat.y/TILE)>1.97)return false;
        s.seat=o.plate;
        s.rest=s.seated={self:o,progress:s.rest?.self===o?s.rest.progress:0,u:rat.x/TILE-t.x0,v:rat.y/TILE-t.y0,
          x:TIDE_T1.aisleSeat(o),y:TIDE_JET.floor+.481,z:o.y+.426};
        rat.vx=rat.vy=0;rat.ang=-PI/2;
        rat.stamina=CFG.staminaMax;
        Casebook.event('seated');
        return alert(selected.flight+'   '+o.plate+' 座  ·  休息片刻，体力已恢复');
      case 'galley':case 'coffee':case 'water':return snack(r.service);
      case 'claim':
        if(s.claimed.has(o.number))return alert('这件行李已经取走了');
        if(!s.checkedBag)return alert('没有待提取的行李，二楼出发厅可办理托运');
        if(s.bagGate!==o.number)return alert('行李标签对应 '+s.bagGate+' 号转盘');
        if(!TideDynamics.airportLoose('bag'+o.number,'carton'))return alert('请在转盘旁留出取行李的空间');
        s.checkedBag=false;s.bagGate=null;s.claimed.add(o.number);
        return alert(o.number+' 号转盘  ·  行李已取出，可以推动');
      case 'cart':
        if(!TideDynamics.airportLoose(o.wreckKey,'trolley',o))return alert('行李车已推出');
        return alert('行李车已解锁，靠近推动');
      case 'case':
        if(s.used.has(o.wreckKey))return alert('已经翻过这个箱子');
        s.used.add(o.wreckKey);addNoise(3,rat.x,rat.y);
        return snack('case');
      case 'flush':case 'wash':
        WRECK3.plume({x:o.x+o.w/2,y:CITYGAME.floorBaseY()+.692,z:o.y+o.h/2,
          base:CITYGAME.floorBaseY(),scope:WRECK3.layer()},'water',.941,.72);
        addNoise(5,rat.x,rat.y);return alert(r.service==='flush'?'冲水声传遍了洗手间':'打开了水龙头');
    }
    return false;
  }
  function zone(p){
    if(!p?.airport)return '';
    const x=rat.x/40-t.x0,z=rat.y/40-t.y0;
    if(p.level&&x>58&&z>16&&z<21.5)return '出发厅 · A 线站台口';
    if(z<10&&x>55)return '洗手间';
    if(!p.level&&Math.abs(x-TIDE_T1.baggage)<1.22&&z>14)return '行李通道 · 机坪 / 跑道';
    if(!p.level)return x>=36?'行李提取':'到达厅';
    if(z>42){
      const g=gates[x<32?0:1];
      if(x<g.x-1.27&&z>=TIDE_T1.ramp.toe-.05)return g.id+' 号机位 · 行李坡道';
      if(!TIDE_STRUCTURE.available(g.id))return g.id+' 号机位';
      if(z>55.9&&Math.abs(x-g.axis)<=1.65)return g.flight+(z<59?' 驾驶舱':' 客舱');
      return g.id+' 号登机廊桥';
    }
    const mouth=z>37.25&&gates.find(g=>Math.abs(x-g.x)<1.86);
    if(mouth)return mouth.id+' 号登机口 · '+mouth.flight;
    if((z>39.46&&x>=11&&x<=46)||(x>=37&&x<40&&z>=31))return '到达通道 · 下楼提取行李';
    return Luggage.vip(x,z)?'贵宾休息室':z>25?'候机厅':z>17&&x>12&&x<51?'安检区':'出发厅';
  }
  return {reset,state,zone,nearby,use,seatPose,seatHeight:()=>seatBlend()*.42+Luggage.lift(),seated:()=>s?.seated,step,fromPlatform,aperture,shatter,crossed,broken:i=>doors[i].broken,opening:lv=>doors[lv].k,preview:()=>preview};
})();
