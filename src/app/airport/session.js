// Walk-in passage from either curb or the station. The lift,
// physical stairway, departures hall and both aircraft share one session.
const AirportSession=(()=>{
  const t=TIDE_SITE.terminal, gates=TIDE_T1.gates;
  let s,visited,preview=null;
  const doors=Array.from({length:3},()=>({k:0,open:false,broken:false}));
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
  function takePreview(){
    const room=preview;
    if(!room)return null;
    preview=null;
    room.wrap.removeFromParent();
    room.built.group.removeFromParent();
    if(room.plan.sectionCuts)SectionView.terminal(room.plan.sectionCuts,false);
    return room;
  }
  function clearPreview(){
    if(preview)CityRooms.put(takePreview());
  }
  function streetLevel(){return rat.deck?.h?.id==='fy-dep'?1:0;}
  function point(){
    const x=rat.x/TILE,z=rat.y/TILE;
    return TIDE_FRAME.inside()?[x-t.x0,z-t.y0]:TIDE_SITE.local(x,z);
  }
  function stage(level){
    if(preview?.plan.level===level)return;
    clearPreview();
    preview=CityRooms.acquire(CITY3D.getBuilding(t.id),level);
    const built=CityRooms.build(preview);
    if(preview.plan.sectionCuts)SectionView.terminal(preview.plan.sectionCuts,true);
    preview.wrap=TIDE_FRAME.stage(R3.scene,built.group);
  }
  function toggle(index){
    const d=doors[index];
    if(!G.inBuilding&&!d.open)stage(index===1?1:0);
    d.open=!d.open;
    AU.emit('door',auXY());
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
    const deck=rat.deck;rat.deck=null;
    TIDE_FRAME.transfer(rat,true);
    const ok=CITYGAME.enterBuilding(t.id,level,{curb:true});
    if(!ok){
      TIDE_FRAME.transfer(rat,false);rat.deck=deck;
      clearPreview();return false;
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
    return CityMath.smooth01(s?.rest?.progress||0);
  }
  function seatHeight(y){
    y+=Luggage.lift();
    if(!s?.rest)return y;
    const k=seatBlend();
    return y+(s.rest.y-y)*k+.17*Math.sin(k*Math.PI);
  }
  function seatPose(position){
    position.y=seatHeight(position.y);
    if(!s?.rest)return;
    const k=seatBlend(),seat=s.rest;
    position.x+=(seat.x-position.x)*k;
    position.z+=(seat.z-position.z)*k;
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
    if(walked&&walked!==s.walkGate)Assignments.tick('jetway');
    if(cabin&&cabin!==s.inCabin){
      Assignments.tick('board');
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
    }else if(near&&!inside&&gap<1.04&&gap>-(preview?.plan.level===lv?8:7)){
      // 完好的玻璃也能透视。以外墙距离预热同一楼层，不等破窗或开门才替换内衬。
      stage(lv);
    }else if(preview&&!(front&&doors[2].k||side&&doors[lv].k))clearPreview();
  }
  function alert(text,kind='info',seconds=3.6){
    UI3.toast(text,kind,seconds);
    if(kind!=='warn')sfx.click();
    return true;
  }
  return {reset,state,read:()=>s,doors,streetLevel,point,toggle,alert,seatPose,seatHeight,seated:()=>s?.seated,step,fromPlatform,aperture,shatter,crossed,broken:i=>doors[i].broken,opening:lv=>doors[lv].k,preview:()=>preview,clearPreview,takePreview};
})();
