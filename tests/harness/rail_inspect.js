// Exercise the shared north hall at ordinary walking speed without changing player state.
const TIDE_MARINA_INSPECT=(()=>{
  'use strict';
  function walk(hub,vestibule,check,state){
    const m=TIDE_MARINA_FORM,door=m.gates.find(g=>g.role==='bridge');
    const x=m.x0+door.x,z=m.y0+door.z,y=m.storey*door.level;
    const mezz=hub.accessLevels.findIndex(l=>l.marina);
    const tile=CITY3D.TILE||40;
    const lobby=()=>state()?.mode==='lobby'&&state().level===mezz&&state().st===hub;
    const shop=()=>G.inBuilding?.id===m.id&&G.inBuilding.level===door.level;
    check(mezz>=0&&lobby()&&BAYRAIL.marinaBridgeOpen()&&TIDE_MARINA.open(),'no north concourse');
    check(Math.abs(hub.accessLevels[mezz].y-y)<.01&&door.width>=6,'wrong concourse section');
    function along(X,Z,until){
      const p=CITY3D.entryLocal(hub,X,Z);
      vestibule(p.a,p.b,until);
      if(!until)check(lobby()&&Math.hypot(rat.x/tile-X,rat.y/tile-Z)<.045&&
        Math.abs(BAYRAIL.height()-y)<.012,'off 3F at '+X+','+Z);
    }
    // Walk both sides of the open concourse and around the waiting area.
    vestibule(4,0);
    along(x,624.75);
    along(1280.5,624.75);
    // Enter the bookshop between the two windows, then try a free café seat.
    along(1282.64,624.75);
    along(1282.64,622.22);
    along(1282.64,624.75);
    along(1294.76,624.75);
    along(1294.76,628.35);
    check(BAYRAIL.target()?.label==='坐下歇脚','café seating not reachable');
    along(1294.76,624.75);
    along(1298.5,624.75);
    along(1300.13,626.16);
    check(BAYRAIL.target()?.label==='坐下歇脚','no seats in waiting area');
    along(1298.5,617.8);
    along(1308.3,617.8);
    along(1309.95,623);
    check(BAYRAIL.target()?.label==='取牛奶','tea counter not reachable');
    along(1309.95,631.42);
    check(BAYRAIL.target()?.label==='取奶酪','bakery counter not reachable');
    along(1308.3,634.42);
    along(x,634.42);
    const ready=TIDE_MARINA.stats();
    check(ready.preview===door.level,'3F not visible from north hall');
    for(const [X,Z,type] of [[1301.785,626.16,'bench'],[1311.13,623,'cafeKiosk'],[1284.73,630.53,'sign'],
        [1280.49,623.466,'glass'],[1283.47,627.56,'displayCase'],[1295.48,627.55,'cafeTable'],
        [1295.48,628.371,'chair'],[1294.79,632.07,'planter']]){
      const item=CITYPARTS.query(X,y,Z,.07,1.1,'metro').find(o=>o.type===type);
      check(item?.fragments.length,'missing concourse object '+type);
    }
    along(x,z+.08,'street');
    check(!BAYRAIL.active()&&shop()&&Math.abs(CITYGAME.floorBaseY()-y)<.012,'wrong concourse exit');
    const forward=sign=>{
      const dt=.016;
      rat.ang=sign*Math.PI/2;rat.vx=0;rat.vy=sign*3*tile;
      CONTACT3.move(rat,0,rat.vy*dt,11);
      TIDE_MARINA.step(dt);
    };
    for(let i=0;i<95&&shop()&&rat.y/tile<z+2.25;i++)forward(1);
    check(shop()&&Math.abs(rat.x/tile-x)<.08&&rat.y/tile>=z+2.24,'blocked in 3F lobby');
    for(let i=0;i<100&&shop();i++)forward(-1);
    rat.vx=rat.vy=0;
    check(!G.inBuilding&&lobby()&&Math.abs(BAYRAIL.height()-y)<.013,'no return to north concourse');
    along(x,620);
    vestibule(4,0);
    check(lobby()&&Math.abs(BAYRAIL.height()-hub.accessLevels[mezz].y)<.015,'no stair landing');
  }
  return {walk};
})();

// Editor verification only. Start on the public station apron, then drive
// movement and interaction through the normal train, stair and lift logic.
Tide.railExercise=function(mode){
  'use strict';
  if(mode===undefined)mode='transfer';
  // Origin, transfer stops, destination, transfer path, second and first sides.
  const plans={
    bayNorthLift:['central-b','central-b','central','central','northLift',1],
    bayNorthStairs:['central-b','central-b','central','central','northStairs',1],
    newBay:['mirror','central-b','central','docks','island',1,-1],
    newBayHall:['west','central','central-b','north','lift',-1],
    transfer:['airport','marina-a','marina','sail','stairs',-1],
    marina:['airport','marina-a','marina','marina','marina',-1],
    return:['sail','marina','marina-a','airport','lift',-1],
    green:['marina','tide','tide','village','hall',-1],
    blue:['marina','tide','tide-b','cape','lift',1],
    terminal:['marina-a','airport','airport','marina-a','terminal',1,-1]
  };
  if(!Array.isArray(plans[mode]))return {mode,ok:false,detail:'unknown route'};
  if(!G3.started || !G.running || G.over || G3.paused || CITYUI.isOpen())
    return {mode,ok:false,detail:'start an unpaused round first'};
  const city=CITY3D,dt=.15,tile=40;
  const stop=id=>city.railStops.find(s=>s.id===id);
  const hub=city.stationIndex.hubOf;
  const line=s=>city.railways.find(l=>l.id===s.lineId);
  const state=()=>Tide.railState();
  const [start,arrive,depart,end,via,side,initialSide=1]=plans[mode];
  const origin=stop(start),dest=stop(end),first=stop(arrive),second=stop(depart);
  if(!origin || !first || !second || !dest || hub(first)!==hub(second))
    return {mode,ok:false,detail:'route missing'};
  const notes=[];
  let stage='street',ticks=0;
  function check(condition,message){
    if(!condition)throw new Error(message);
  }
  function update(elapsed){
    BAYRAIL.update(elapsed,{paused:false,player:{x:rat.x/tile,z:rat.y/tile}});
    if(via==='marina')TIDE_MARINA.step(elapsed);
  }
  function step(dx=0,dz=0){
    if(dx || dz)rat.ang=Math.atan2(dz,dx);
    rat.vx=dx*tile/dt;rat.vy=dz*tile/dt;
    BAYRAIL.move(rat,dt);
    rat.vx=rat.vy=0;
    update(dt);ticks++;
    check(G.running && !G.over && !G3.paused,'round interrupted');
  }
  function wait(test,seconds,label){
    for(let i=0;i<=Math.ceil(seconds/dt);i++){
      if(test())return;
      step();
    }
    throw new Error(label+' timed out');
  }
  // The avatar moves in world space, including on bends and through the
  // threshold where the coordinate system changes. Never assign rail state.
  function walk(lobby,x,z,until){
    for(let i=0;i<100;i++){
      const s=state();
      if(until && (s?.mode||'street')===until)return;
      const valid=lobby?['lobby','flight']:['hall','stairs','platform'];
      check(valid.includes(s?.mode),'unexpected walking surface');
      const dx=x-(lobby?s.a:s.u),dz=z-(lobby?s.b:s.v),d=Math.hypot(dx,dz);
      if(d<.025){
        check(!until,'missing transition to '+until);
        return;
      }
      const h=hub(s.st),p=lobby?h.facing:line(s.st).at(s.st.s+s.u);
      const c=lobby?p.x:p.dx,sn=lobby?p.z:p.dz,b=lobby?dz*h.stairSide:dz;
      const k=Math.min(1,2.85*dt/d);
      step((dx*c-b*sn)*k,(dx*sn+b*c)*k);
    }
    throw new Error('blocked on the way to '+x+','+z);
  }
  const vestibule=(a,b,until)=>walk(true,a,b,until);
  const station=(u,v,until)=>walk(false,u,v,until);
  function tap(code,source='pad'){
    Tide.command(['key',code,true,source]);
    Tide.command(['key',code,false,source]);
  }
  function press(label){
    const target=BAYRAIL.target();
    check(target?.label===label && Interactions.reachable(target),'no action '+label);
    tap('KeyE');
  }
  function checkDoorInput(){
    const {mode}=state(),{x,y}=rat;
    check(BAYRAIL.target()?.kind!=='railAction','unexpected door prompt');
    for(const source of ['keyboard','pad']){
      tap('KeyE',source);
      step();
      check(state()?.mode===mode && Math.hypot(rat.x-x,rat.y-y)<.01,source+' moved player at open door');
    }
  }
  function entry(st){
    stage='entrance '+st.id;
    const h=hub(st),p=city.entryPoint(h,3.8,0);
    CITYGAME.goto(p.x-.5,p.z-.5);
    update(0);
    const t=CITYGAME.interactables().find(t=>t.kind==='station' && t.ref===h);
    check(t && Interactions.reachable(t) && CITYGAME.useTarget(t),'street entrance unavailable');
    check(state()?.mode==='lobby' && state().st===h,'no street lobby');
  }
  function lift(to){
    const s=state(),h=hub(s.st),id=to?.id||'street';
    stage='lift '+h.id+' → '+id;
    const goal=h.accessLevels.findIndex(v=>v.id===id);
    const ground=h.accessLevels[s.level].id==='street';
    const face=ground || h.accessLevels[s.level].marina?1:StationEntry.layout(city,s.st).face;
    vestibule(face*1.91,0);
    wait(()=>{
      const v=BAYRAIL.state().lift;
      return v.level===state().level && v.phase==='open';
    },15,'lift arrival');
    vestibule(0,0);
    press('电梯选层');
    if(h.lines.length>1){
      const picker=CITYUI.floorPicker();
      check(picker?.rail && picker.floors.length>1,'missing transfer picker');
      tap('Escape');
      check(state()?.mode==='lobby' && !CITYUI.floorPicker(),'cancel failed');
      press('电梯选层');
      const key=to?.marina?5:to?line(to).number:0;
      const choices=state().options;
      check(choices.some(o=>o.key===key),'destination absent');
      // Exercise directional selection even when the default row is correct.
      tap('KeyS');
      check(CITYUI.floorPicker().index===1,'directional selection failed');
      for(let i=0;i<choices.length && BAYRAIL.state().selected!==key;i++)tap('KeyW');
      check(BAYRAIL.state().selected===key,'wrong selection');
      tap('KeyE');
    }
    check(state()?.mode==='lift','lift did not start');
    wait(()=>state()?.mode==='lobby',15,'lift travel');
    check(state().level===goal && Math.abs(state().y-h.accessLevels[goal].y)<.01,'wrong lift floor');
  }
  function transferStairs(to){
    stage='transfer stairs';
    const h=hub(to),goal=h.accessLevels.findIndex(q=>q.id===to.id);
    const landing=h.accessLevels[state().level];
    const face=landing.marina||landing.id==='street'?1:StationEntry.layout(city,state().st).face;
    vestibule(face*1.96,0);
    vestibule(face*1.96,2.23);
    let count=0;
    while(state().level!==goal){
      check(++count<=h.accessLevels.length,'wrong stair direction');
      const i=state().level,d=Math.sign(goal-i),a=d*.77;
      vestibule(a,2.23);
      vestibule(a,StationEntry.turn+.76);
      check(state().mode==='flight','missing first flight');
      vestibule(-a,StationEntry.turn+.76);
      vestibule(-a,2.23);
      check(state().mode==='lobby' && state().level===i+d,'missing second flight');
    }
    const next=StationEntry.layout(city,to).face;
    vestibule(next*1.96,2.23);
    vestibule(next*1.96,0);
    check(count && state().st===to,'wrong transfer landing');
  }
  function toPlatform(st,side){
    stage='boarding platform '+st.id;
    check(state().st===st,'wrong station entrance');
    if(state().mode==='platform'){
      if(st.island){
        station(st.bayU-2.3,0);station(st.bayU-2.3,side*2.74);station(0,side*2.74);return;
      }
      check(state().dir===side,'wrong platform from T1');
      station(0,side*4.10);
      check(BAYRAIL.state().atDoor,'missing return boarding mark');
      return;
    }
    if(state().mode!=='hall'){
      const link=StationEntry.layout(city,st);
      if(!link.axial){
        vestibule(-1.96,0);
        vestibule(-1.96,-1.94);
        vestibule(0,-1.94);
      }
      const {a,b}=st.door,k=1+.26/Math.hypot(a,b);
      vestibule(a*k,b*k,'hall');
      const aisle=RailSection.gateBypass(st)?.v??st.side*6.03;
      station(state().u,aisle);
      station(0,aisle);
    }
    if(st.island){
      station(0,0);station(-16.65,0);station(-16.65,side*2.74);station(0,side*2.74);
      check(state().mode==='platform'&&state().dir===side,'wrong island side');return;
    }
    station(0,side*6.08);
    station(16.25,side*6.08);
    check(state().mode==='platform' && state().dir===side,'wrong platform');
    station(16.25,side*4.10);
    station(0,side*4.10);
    check(BAYRAIL.state().atDoor,'not at boarding mark');
  }
  function fromPlatform(st,stayInHall){
    stage='arrival hall '+st.id;
    const side=state().dir;
    if(st.island){
      station(0,side*2.74);
      station(-3.7,side*2.74);station(-3.7,side*.99);
      const floor=state().y;
      press('坐下歇脚');
      wait(()=>BAYRAIL.resting(),1,'sit on platform seat');
      check(Math.abs(state().y-floor-.46)<.01,'not on seat');
      press('起身');
      check(!state().bench&&Math.abs(state().y-floor)<.01,'did not stand up');
      station(-3.7,side*2.74);station(-16.65,side*2.74);station(-16.65,0);station(0,0);
    }else{
    station(0,side*4.10);
    station(16.25,side*4.10);
    station(16.25,side*6.08);
    station(0,side*6.08);
    }
    check(state().mode==='hall','stairs did not reach hall');
    if(stayInHall)return;
    const aisle=RailSection.gateBypass(st)?.v??st.side*6.03;
    station(0,aisle);
    station(st.exitOffset,aisle);
    station(st.exitOffset,st.side*7.21,'lobby');
    check(state().st===st && hub(st).accessLevels[state().level].id===st.id,'wrong arrival level');
    if(!StationEntry.layout(city,st).axial){
      vestibule(0,-1.94);
      vestibule(-1.96,-1.94);
      vestibule(-1.96,0);
    }
  }
  function terminalWalk(st){
    stage='platform → T1';
    const link=st.terminalLink,t=TIDE_SITE.terminal;
    check(link && state().dir===1 && BAYRAIL.terminalOpen(link.centre),'link unavailable');
    check(Math.abs(link.start-t.w-t.stationOffset)<.002 && Math.abs(link.centre-t.stationV)<.002 &&
      Math.abs(link.end-(5.18+5.19/2))<.002,'station slab must touch T1');
    for(const side of [-1,1]){
      check(!BAYRAIL.terminalOpen(link.centre+side*1.51),'opening extends past doorway');
      const [px,pz]=TIDE_SITE.world(link.start-link.readerV,link.centre+side*link.readerU);
      const type=side<0?'doorKiosk':'turnstile';
      const reader=CITYPARTS.query(px,t.storey,pz,.042,.98,'metro').find(o=>o.type===type);
      check(reader?.fragments.length && st.platformSpace.blocked(side*link.readerU,link.readerV,.035,.56),
        'missing breakable '+type+' or contact');
      check(!st.platformSpace.blocked(side*1.19,link.readerV,.18,.56),'narrowed T1 gate');
    }
    for(const w of [4.1,6.08,link.readerV,link.end-.11])
      check(!st.platformSpace.blocked(0,w,.25,.6),'blocked path from car door to T1');
    // Use the normal walking solver to approach the exit from either end car.
    station(-RailSection.profile.spacing,4.10);
    station(RailSection.profile.spacing,4.10);
    station(0,4.10);
    station(0,link.end-.6);
    const [u,v]=TIDE_SITE.local(rat.x/tile,rat.y/tile);
    check(Math.abs(u-t.w-.6)<.05 && Math.abs(v-link.centre)<.05 &&
      Math.abs(BAYRAIL.height()-t.storey)<.012,'platform and departures not flush');
    station(0,link.end+.36,'street');
    check(!BAYRAIL.active() && G.inBuilding?.id===t.id && G.inBuilding.level===1,
      'wrong doorway or floor');
    stage='departures → platform';
    // Cross into the public departure hall, turn and cross the threshold
    // outwards using the same indoor collision solver as regular movement.
    const forward=dir=>{
      rat.ang=dir>0?0:Math.PI;rat.vx=dir*120;rat.vy=0;
      CONTACT3.move(rat,rat.vx*.014,0,11);
      TIDE_AIRPORT.step(.014);
    };
    for(let i=0;i<84 && G.inBuilding && rat.x/tile-t.x0>t.w-1.6;i++)forward(-1);
    check(G.inBuilding?.id===t.id && Math.abs(rat.x/tile-t.x0-t.w+1.6)<.07 &&
      Math.abs(rat.y/tile-t.y0-link.centre)<.08,'blocked inside departures');
    for(let i=0;i<100 && G.inBuilding;i++)forward(1);
    rat.vx=rat.vy=0;
    check(!G.inBuilding && state()?.mode==='platform' && state().st===st &&
      state().v>link.end-.36 && Math.abs(state().u)<.09 && Math.abs(BAYRAIL.height()-t.storey)<.012,
      'missing return crossing');
    notes.push('T1 2F ↔ A');
  }
  function ride(from,to,side,stayInHall=false,stayOnPlatform=false){
    toPlatform(from,side);
    stage='boarding '+from.id;
    wait(()=>{
      const s=BAYRAIL.state();
      return s.open && s.remaining>3;
    },BAYRAIL.state().headway+3,'departure');
    checkDoorInput();
    station(0,side*(from.island?3.65:2.4),'train');
    wait(()=>state()?.mode==='train' && !state().entering,4,'boarding');
    const t=state().train,direction=t.dir,leg=t.leg;
    check(t.stop===from && t.next===to && t.line===line(to),'wrong service');
    check(Math.sign(RailSection.pathOffset(t,t.s))*leg.st.orient===side,'boarding side misaligned');
    if(from.platforms.length>1)check(leg.st.shared && leg.st.orient===-1,'wrong shared platform');
    stage='riding '+from.id+' → '+to.id;
    wait(()=>!t.stop && t.speed>1,14,'departure motion');
    wait(()=>t.stop && t.open,leg.distance/5+18,'arrival');
    check(t.stop===to && Math.abs(t.s-to.s)<.02 && t.speed<.01,'wrong stop');
    if(leg.dest.terminal)check(t.dir===-direction,'train did not reverse');
    checkDoorInput();
    // Walk toward the arrival platform, including after a terminal reversal.
    const p=line(to).at(to.s),outward=t.leg.side*2.85*dt*(to.island?-1:1);
    for(let i=0;i<8 && state()?.mode==='train';i++)step(-p.dz*outward,p.dx*outward);
    check(state()?.mode==='platform' && state().st===to && state().dir===t.leg.side,'wrong door side');
    notes.push(leg.st.code+'→'+leg.dest.code);
    if(!stayOnPlatform)fromPlatform(to,stayInHall);
  }
  try{
    PlayInput.clear();
    BAYRAIL.reset(true);
    if(via==='northLift'||via==='northStairs'){
      const h=hub(origin),stairs=via==='northStairs';
      const p=city.entryPoint(h,stairs?2.85:6,stairs?2.23:0);
      CITYGAME.goto(624,197);
      if(stairs)check(CITYGAME.enterBuilding('xinwancheng',2),'no mall lobby');
      rat.x=p.x*tile;rat.y=p.z*tile;rat.ang=Math.atan2(-h.facing.z,-h.facing.x);
      CITYGAME.update(1/60);
      for(let i=0;i<65&&!state();i++){
        rat.vx=-h.facing.x*3*tile;rat.vy=-h.facing.z*3*tile;
        if(!BAYRAIL.move(rat,1/60))CONTACT3.move(rat,rat.vx/60,rat.vy/60,11);
        CITYGAME.update(1/60);
      }
      check(!G.inBuilding&&state()?.mode==='lobby','blocked at '+[rat.x/tile,rat.y/tile]);
      if(stairs){
        vestibule(1.86,2.25);vestibule(1.86,0);vestibule(2.35,2.23);
        transferStairs(origin);
      }
      else lift(origin);
      check(state().st===origin,'did not reach central line');
      lift(null);
      vestibule(5.6,0,'street');
      check(!BAYRAIL.active()&&!G.inBuilding,'blocked leaving north arcade');
      return {mode,ok:true};
    }
    entry(origin);
    lift(origin);
    ride(origin,first,initialSide,via==='hall',via==='terminal'||via==='island');
    if(via==='marina'){
      const landing=hub(first).accessLevels.find(l=>l.marina);
      check(landing,'no 3F concourse');
      lift(landing);
      stage='marina north hall';
      TIDE_MARINA_INSPECT.walk(hub(first),vestibule,check,state);
      transferStairs(second);
      notes.push('lift ↔ 3F north hall ↔ mall / stairs → '+second.code);
    }else if(via==='island'){
      stage='paid transfer · call';
      station(0,2.47);station(first.bayU,2.47);
      check(!BAYRAIL.state().transfer.inside,'outside lift');
      press('呼叫换乘直梯');
      check(!CITYUI.floorPicker(),'cannot select through closed doors');
      wait(()=>BAYRAIL.state().transfer.phase==='open',6,'car did not arrive');
      station(first.bayU,0);
      press('电梯选层');tap('Escape');
      check(state().mode==='platform'&&!CITYUI.floorPicker(),'cancel in car');
      for(const key of [1,3,0,2]){
        stage='paid transfer · stop '+key;
        press('电梯选层');
        check(CITYUI.floorPicker()?.floors.length===3,'expected three other landings');
        for(let i=0;i<3&&state().options[state().index].key!==key;i++)tap('KeyS');
        tap('KeyE');
        check(state().mode==='lift','expected closing');
        const x=rat.x,z=rat.y,phases=new Set();
        let last=state().y;
        wait(()=>{
          const car=BAYRAIL.state().transfer;
          phases.add(car.phase);
          check(Math.hypot(x-rat.x,z-rat.y)<.001,'moved horizontally');
          check(Math.abs(state().y-car.y)<.001&&Math.abs(state().y-last)<1.4,'detached from car');
          last=state().y;
          return state().mode!=='lift';
        },10,'car did not stop');
        check(phases.has('closing')&&phases.has('travel')&&phases.has('opening'),'missing door phase');
        check(BAYRAIL.state().transfer.level===key&&BAYRAIL.state().transfer.open===1,'wrong stop');
        if(key<2){station(first.bayU,2.26);station(first.bayU,0);}
        else{station(second.bayU-2.25,0);station(second.bayU,0);}
      }
      check(state().st===second&&state().mode==='platform','wrong transfer platform');
    }else if(via==='terminal')terminalWalk(first);
    else if(via==='lift')lift(second);
    else if(via==='stairs')transferStairs(second);
    else check(state().st===second && state().mode==='hall','no shared concourse');
    if(via!=='marina'){
      notes.push(via);
      ride(second,dest,side);
    }
    lift(null);
    stage='exit '+dest.id;
    vestibule(3.88,0,'street');
    check(!BAYRAIL.active() && !CITYUI.floorPicker() && !G.inBuilding,'exit failed');
    return {mode,ok:true,detail:notes.join(' / ')+' / street / '+Math.round(ticks*dt)+' s'};
  }catch(e){
    const s=BAYRAIL.state();
    const where=[s.mode,s.id,s.level,s.a,s.b,s.u,s.v].map(v=>typeof v==='number'?v.toFixed(2):v).join(' ');
    return {mode,ok:false,detail:stage+' — '+e.message+' ['+where+']'};
  }finally{
    if((BAYRAIL.active() || G.inBuilding) && origin)CITYGAME.goto(hub(origin).entrance.x,hub(origin).entrance.y);
    BAYRAIL.reset(true);
    PlayInput.clear();rat.vx=rat.vy=0;
    update(0);C3.snap();
  }
};
