// Store only the actual entrances, so travel across town never scans all street
// props. Both the ordinary interaction key and a quiet stop use this same gate.
const Burrow=(()=>{
  const reach=TILE*.98,stand=TILE*.76,dwell=.28;
  let holes=[],crate=null,active=null,waiting=null,disarmed=null,held=null,offset,emerged=-1;
  function reset(){
    holes=[0,1].flatMap(floor=>MAP[floor].objs.filter(o=>o.kind==='hole').map(ref=>({
      kind:'hole',ref,floor,doorFocus:true,x:(ref.x+.5)*TILE,y:(ref.y+.5)*TILE,r:reach,label:'鼠洞'
    })));
    if(typeof DistrictPlay!=='undefined'&&DistrictPlay.holes){
      for(const h of DistrictPlay.holes())holes.push(h);
    }
    crate=active=waiting=disarmed=held=null;offset=null;emerged=-1;
    G.inHole=false;G.campT=G.holeSaves=G.holeDwell=0;
  }
  const street=()=>!G.inBuilding&&!G.inPipe&&!G.fall&&!rat.stairway&&!rat.deck&&!BAYRAIL.active();
  const distance=h=>Math.hypot(rat.x-h.x,rat.y-h.y);
  const moving=m=>Math.hypot(m.x,m.y)>.12;
  function atDoor(h){
    if(h.floor!==G.floor||h.ref.broken||distance(h)>reach||!street())return false;
    if(active===h)return true;
    if(!lineOfSight(rat.x,rat.y,h.x,h.y))return false;
    const body=HERO3.active.body;
    const steps=Math.max(1,Math.ceil(distance(h)/(TILE*.09)));
    for(let i=1;i<=steps;i++){
      if(CONTACT3.blocked(rat.x+(h.x-rat.x)*i/steps,rat.y+(h.y-rat.y)*i/steps,body.waist*TILE,G.floor,body.height))return false;
    }
    return true;
  }
  function focus(){
    if(active)return active;
    let best=null;
    for(const h of holes)if((!best||distance(h)<distance(best))&&atDoor(h))best=h;
    return best;
  }
  function enter(h,m){
    if(!h||active||crate||!atDoor(h)||G.over||!G.running||G3.catchState()||I3.busy()||CITYUI.isOpen())return;
    offset={x:(rat.x-h.x)/TILE,z:(rat.y-h.y)/TILE};
    if(distance(h)>.1*TILE)rat.ang=Math.atan2(h.y-rat.y,h.x-rat.x);
    active=h;rat.pushed=null;
    held=moving(m)?m:null;
    rat.vx=rat.vy=rat.slipT=rat.dashT=0;rat.sprinting=false;
    G.inHole=true;G.campT=G.holeDwell=0;G.holeSaves++;
    Comedy.emit('hole',{});
    waiting=null;emerged=-1;
    Casebook.event('hole');
    sfx.click();
  }
  function leave(){
    if(!active)return;
    // Do not auto-enter again until the character actually leaves the opening.
    disarmed=active;active=held=null;
    if(G.campT>=dwell)rat.inv=Math.max(rat.inv,.2);
    emerged=G.t-Math.max(0,1-G.campT/.29)*.15;
    G.inHole=false;G.campT=G.holeDwell=0;
    if(I3.state()?.kind==='hole')I3.cancel();
  }
  function interact(h,m){
    if(active)leave();else enter(h,m);
  }
  function box(o){
    if(active||crate||!o||o.broken||!G.items.includes(o)||o.floor!==G.floor||
      G.inPipe||G.fall||G.inBuilding?.riding||rat.stairway||rat.deck||BAYRAIL.active()||
      dist(o.x,o.y,rat.x,rat.y)>1.36*TILE||!CONTACT3.sight(rat.x,rat.y,o.x,o.y,o))return false;
    crate={o,entryX:rat.x,entryY:rat.y,elapsed:0};
    rat.vx=rat.vy=rat.dashT=0;rat.pushed=null;
    rat.ang=Math.atan2(o.y-rat.y,o.x-rat.x);
    rat.hidden=3.6;
    CONTACT3.hideIn(o);
    return true;
  }
  function inBox(m,dt){
    const c=crate,o=c.o;
    if(o.floor!==G.floor||o.broken||!G.items.includes(o)||G.inPipe||rat.deck||rat.stairway){
      crate=null;return false;
    }
    c.elapsed+=dt;
    if(c.elapsed>.24&&moving(m)){crate=null;return false;}
    const exiting=rat.hidden<.32;
    if(!exiting&&c.elapsed>.32)return true;
    const x=exiting?c.entryX:o.x,y=exiting?c.entryY:o.y;
    const k=Math.min(1,dt*5.8*TILE/Math.max(.001,dist(x,y,rat.x,rat.y)));
    CONTACT3.move(rat,(x-rat.x)*k,(y-rat.y)*k,11,o);
    if(exiting&&k===1||!rat.hidden)crate=null;
    return true;
  }
  function rest(m,dt){
    if(crate)return inBox(m,dt);
    if(!active)return false;
    if(!street()||active.floor!==G.floor||distance(active)>reach){
      active=held=null;G.inHole=false;G.campT=G.holeDwell=0;return false;
    }
    // Holding the approach direction through an E press should not eject the
    // player on the very next frame. A fresh direction or E always gets out.
    if(!moving(m))held=null;
    else if(!held||m.x*held.x+m.y*held.y<=0){leave();return false;}
    G.campT+=dt;
    const slide=Math.max(0,1-G.campT/.22)**2;
    rat.x=active.x+offset.x*TILE*slide;
    rat.y=active.y+offset.z*TILE*slide;
    rat.vx=rat.vy=0;
    return true;
  }
  function step(m,sp,dt){
    if(disarmed&&(!street()||disarmed.floor!==G.floor||distance(disarmed)>stand+.12*TILE))disarmed=null;
    if(active)return;
    const h=!moving(m)&&sp<16&&!rat.charging&&!rat.dashT&&!G3.catchState()&&!I3.busy()&&!CITYUI.isOpen()?focus():null;
    if(!h||h===disarmed||distance(h)>stand){waiting=null;G.holeDwell=0;return;}
    if(waiting!==h){waiting=h;G.holeDwell=0;}
    G.holeDwell+=dt;
    if(G.holeDwell>=dwell)enter(h,m);
  }
  function pose(group){
    if(!active&&G.t-emerged>=.15)return;
    const p=clamp(active?G.campT/.29:1-(G.t-emerged)/.15,0,1);
    const depth=p*p*(3-2*p);
    group.position.y-=depth*(HERO3.active.body.height+.085);
    if(depth>=.999)group.visible=false;
  }
  return {reset,focus,atDoor,interact,rest,step,pose,box,enteringBox:o=>crate?.o===o};
})();
