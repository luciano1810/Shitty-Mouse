// Local airport challenge. The hero, camera, damage and map use the same
// moving frame up to impact. The report opens after the fireball clears.
const TIDE_RUNAWAY=(()=>{
  const {PI}=Math,quarter=PI/2,t=TIDE_SITE.terminal;
  const V=THREE.Vector3,base=TIDE_JET.floor,model=PilotView.model;
  const ease=CityMath.smooth01,floor=Runway.H,pre=1.58,cutoff=6.45;
  const motion=pilotMotion(Runway,t,{
    input:()=>G3.flightInput(),
    occupied:(...args)=>TIDE_AIRFIELD.occupied(...args),
    returnPath:(...args)=>TIDE_AIRFIELD.returnPath(...args),
    airborne(a){
      Evidence.begin('runaway',a.g.flight+' · 驾驶舱捣乱',a.source);
      Evidence.hop(a.source,'客机离地');Casebook.event('airborne',a.g.id);
    },
    landed(){
      Casebook.event('airborne',null);
      AU.playEvent('door',auXY());C3.kick(.15,.12);
    }
  });
  const {route,ground,change,takeSpeed,lastLift,skid}=motion;
  const panel=cockpitPanel(motion,FlightNotes.keys);
  const {canLeave}=panel;
  let ride=null;
  function reset(){
    if(ride)TIDE_STRUCTURE.dock(ride.g.id);
    ride=null;
    for(const m of model.values())m.hull.visible=m.shadow.visible=false;
  }
  function warn(a,text){
    a.message=text;a.warning=a.time+1.35;
    AU.tone(AU.now(),201,139,.15,'triangle',.04);
  }
  function start(g){
    if(ride||!g||!model.has(g.id)||!TIDE_DECK.ready(g)||G.over||G3.paused||CITYUI.isOpen())return false;
    const plan=route(g);
    ride={g,m:model.get(g.id),plan,time:0,since:0,stage:'panel',pranks:0,lean:0,beat:-1,
      d:0,s:plan.start,v:0,offset:0,chosen:0,lastKey:-1,press:-1,lights:0,source:{ratCrash:true},
      local:new V(rat.x/TILE-t.x0-g.axis,0,rat.y/TILE-t.y0-69),y:base};
    rat.charging=false;rat.charge=rat.dashT=rat.vx=rat.vy=0;rat.pushed=null;rat.sprinting=false;
    G3.clearInput();
    return true;
  }
  function detach(a){
    if(!TIDE_STRUCTURE.depart(a.g.id))return false;
    const s=TIDE_AIRPORT.state();
    s.seated=s.rest=null;s.seat=s.inCabin=s.walkGate='';
    CITYGAME.leaveBuilding({curb:true});
    TIDE_FRAME.transfer(rat,false);
    TideDynamics.invalidate();Tide.damageSerial++;
    a.m.hull.visible=a.m.shadow.visible=true;
    a.pose=ground(a.g,a.plan,0);
    change(a,'bridge');return true;
  }
  function redock(a){
    a.m.hull.visible=a.m.shadow.visible=false;
    TIDE_STRUCTURE.dock(a.g.id);
    const s=TIDE_AIRPORT.state();
    s.walkGate=s.inCabin=a.g.id;
    s.decks[a.g.id].open=true;
    ride=null;G3.clearInput();
    Casebook.event('airborne',null);
    if(CITYGAME.enterBuilding(t.id,1)){
      rat.x=(t.x0+a.g.axis+a.local.x)*TILE;rat.y=(t.y0+69+a.local.z)*TILE;
      rat.ang=PI/2;C3.yaw=PI;C3.pitch=.27;C3.snap();
      UI3.toast(a.landed?'平安靠桥，回到了客舱':'廊桥已重新接好','good');
    }
    rat.inv=Math.max(rat.inv,1);
    TideDynamics.invalidate();Tide.damageSerial++;
  }
  function leave(){
    const a=ride;
    if(!a||!canLeave(a))return;
    if(a.stage==='panel'){ride=null;G3.clearInput();return;}
    change(a,'docking');
  }
  function choose(delta){
    const a=ride;
    if(!a||a.hit||a.falling||a.landed)return;
    a.chosen=(a.chosen+delta+4)%4;sfx.click();
  }
  function interact(){
    const a=ride;
    if(!a||a.hit||G.over||G3.paused||CITYUI.isOpen()||a.falling||a.landed||a.time-a.press<.26)return;
    a.press=a.time;
    const id=a.chosen;
    TIDE_AIRPORT.state().pageUntil=0;
    if(a.stage==='air'&&a.airborne&&a.pose.height>.65){
      if(a.time-a.beat<.44||a.lastKey===id){warn(a,'按键卡住了');return;}
      a.lastKey=id;a.beat=a.time;a.pranks++;a.message='';
      C3.kick(.11*a.pranks,.13);AU.playEvent('jump',auXY());
      Casebook.event('mischief',a.pranks);
      if(a.pranks===3){
        a.falling=true;a.fallFrom={...a.pose};a.dropStart=a.s;
        a.dropout=1.68+.035*a.pose.height;
        a.plan.rush=a.v;change(a,'fall');
        Evidence.hop(a.source,'空中捣乱，客机失控');
        AU.tone(AU.now(),465,63,a.dropout,'triangle',.07);
        AU.noise(AU.now(),a.dropout,1380,.08);
      }
      return;
    }
    // There is deliberately no "next key" prompt. Unknown or early
    // presses never queue up, accelerate the jet or count as air mischief.
    if(a.stage==='panel'&&id===1){
      if(!TIDE_STRUCTURE.available(a.g.id)){leave();return;}
      change(a,'pull');AU.playEvent('door',auXY());
    }else if(a.stage==='stand'&&id===3){
      change(a,'power');
      AU.noise(AU.now(),1.82,471,.073,'lowpass');
      AU.tone(AU.now(),42,127,1.58,'triangle',.065);
    }else if(a.stage==='idle'&&id===0){
      change(a,'taxi');
    }else if(a.stage==='runway'&&id===2&&a.v>=takeSpeed&&a.s<=lastLift){
      a.launch=a.s;a.launchSpeed=a.v;change(a,'lift');
      AU.noise(AU.now(),2.42,823,.085,'lowpass');
      AU.tone(AU.now(),85,167,2.3,'triangle',.065);
    }else{
      warn(a,a.stage==='runway'&&id===2?'速度条还没变绿':'没有反应');return;
    }
    a.lights|=1<<id;
    AU.tone(AU.now(),555,762,.116,'triangle',.052);
  }
  function point(p){
    return {x:p.x,z:p.z,y:1.03,base:floor,scope:'street',dx:-Math.sin(p.yaw),dz:-Math.cos(p.yaw)};
  }
  function impact(a,p){
    if(a.hit||!a.airborne)return;
    a.hit=true;a.stage='crash';
    // A fatal hit cannot be cancelled by a dash, catch invulnerability or
    // pausing. The single blast owns the nearby damage as well as its effects.
    G.lives=0;
    const at=point(p);
    at.x+=at.dx*7.8;at.z+=at.dz*7.8;
    a.blast=new V(at.x,2.1,at.z);
    at.fromRat=true;
    Evidence.within(a.source,()=>{
      CITYDAMAGE.record('aircraft',at,false,true,a.source);
      Evidence.hop(a.source,'坠地爆炸');
      // Same detonation as a stand accident. Freeze the ignition point in
      // street coordinates while the wreck slides past it.
      TIDE_WRECKAGE.rupture(a.m.hull.matrix,at,{skid,distance:a.plan.rush*skid*.5});
      a.m.hull.visible=a.m.shadow.visible=false;
      CX.blast(at.x*TILE,at.z*TILE,0,{R:8.4*TILE,power:2.05,from:'aircraft',source:a.source});
    });
    AU.duck(.78,.62);
    C3.kick(1.4,.47);
    Casebook.event('crash',a.g.id);
  }
  function update(dt){
    const a=ride;
    if(!a||G.over||dt<=0||CITYUI.isOpen())return;
    a.time+=dt;rat.inv=Math.max(rat.inv,.8);rat.vx=rat.vy=0;rat.pushed=null;
    const {g}=a;
    if(a.stage==='panel')return;
    const age=a.time-a.since;
    if(a.stage==='pull'){
      if(age<pre)return;
      if(!detach(a)){ride=null;return;}
    }
    if(a.stage==='bridge'){
      TIDE_STRUCTURE.retract(g.id,ease((a.time-a.since)/1.78));
      if(a.time-a.since>=1.78){change(a,'stand');sfx.click();}
    }else if(a.stage==='docking'){
      TIDE_STRUCTURE.retract(g.id,1-ease(age/1.79));
      if(age>=1.79){redock(a);return;}
    }else if(a.stage==='power'&&age>=1.52){
      change(a,'idle');
    }
    const p=motion.advance(a,dt);
    const fall=a.touch==null?-Infinity:a.time-a.touch;
    if(a.falling&&!a.hush&&age>=a.dropout-.6){a.hush=true;AU.duck(.5,.95);}
    PilotView.place(a,p,floor);
    if(fall>=0)impact(a,p);
    if(fall>=0&&fall<skid&&a.time>=(a.nextSpark||0)){
      a.nextSpark=a.time+.13;
      const at=point(p);
      const side=a.skidSide=-(a.skidSide||1);
      const scrape={...at,x:at.x+3.74*side*at.dz,z:at.z-3.74*side*at.dx,y:.19};
      WRECK3.plume(scrape,'dust',1.1,1.58);WRECK3.scatter(scrape,'fire',12,1.86);
      Evidence.within(a.source,()=>CITYDAMAGE.area(at,3.55,true,{cars:false}));
    }
    const seat=PilotView.position(a);
    rat.x=seat.x*TILE;rat.y=seat.z*TILE;rat.ang=-quarter-p.yaw;
    a.y=Math.max(.01,seat.y);
    if(fall>=0){
      if(fall>=skid&&a.stage==='crash'){
        a.stage='burning';
        WRECK3.scar(point(p),'metal');
      }
      if(fall>=cutoff&&!G.over){
        a.stage='over';
        gameOver('airCrash');
      }
    }
  }
  function hero(group){
    if(ride?.hit)group.visible=false;
  }
  function markers(){
    const list=TIDE_WRECKAGE.markers();
    for(const m of model.values())if(m.hull.visible){
      const pos=m.hull.position;
      list.push([pos.x,pos.z,m.hull.rotation.y,Math.max(0,pos.y-base)]);
    }
    return list;
  }
  return {build:PilotView.build,reset,start,update,hero,markers,choose,interact,leave,
    camera:cam=>PilotView.camera(cam,ride,pre,Tide.reducedMotion),
    hud:()=>panel.hud(ride),status:()=>panel.status(ride),
    active:()=>!!ride,state:()=>ride,fatal:()=>!!ride?.hit};
})();
