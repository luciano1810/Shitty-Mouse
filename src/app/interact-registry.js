// A scan can have side effects (e.g. preparing an event). Keep probe order
// independent of which offer wins. Pranks and encounters are lazy probes.
const Interactions=(()=>{
  'use strict';
  const handlers=new Map(),probes=[],reach=70;
  let view,focus=null,tick=0,space,level,mode='';
  function modeKey(){
    return [WorldManager.layer(),TIDE_RUNAWAY.active()?1:0,TIDE_ISLES.locked()?1:0,
      TIDE_FERRY.riding()?1:0,BusRide.active()?1:0,BAYRAIL.active()?1:0,TideSewer.active()?1:0,
      rat.deck?.roof?1:0,G.inBuilding?.riding?1:0,rat.stairway?1:0].join('|');
  }
  function register(kinds,{scan,use,priority=0,force=false,lazy=false}){
    const entry={scan,use,priority,force,lazy};
    for(const kind of kinds){
      if(handlers.has(kind))throw new Error('Duplicate interaction '+kind);
      handlers.set(kind,entry);
    }
    if(scan)probes.push(entry);
  }
  function probe(scan,priority){probes.push({scan,priority,lazy:true});}
  function offer(){
    let best=null,rank=Infinity;
    for(const entry of probes){
      if(entry.lazy&&entry.priority>=rank)continue;
      const t=entry.scan();
      if(t&&entry.priority<rank){best=t;rank=entry.priority;}
    }
    return best;
  }
  function reachable(t){
    if(!t)return false;
    if(t.kind==='hole')return Burrow.atDoor(t);
    if(t.kind==='npc'&&!t.talk&&!t.ref.rail)return dist(rat.x,rat.y,t.x,t.y)<Bite.reach(t.ref);
    if(t.kind==='homeDoor'||t.kind==='loose'||t.kind==='marinaService'||t.kind==='district'||t.kind==='ebike'||t.ref?.airport||
       t.ref?.jinghu||t.ref?.wanxinli||t.ref?.machine||t.ref?.column||t.ref?.isle)return dist(rat.x,rat.y,t.x,t.y)<=t.r;
    const sp=view.focusSpotFor(t);
    return dist(rat.x,rat.y,sp.x,sp.y)<34||dist(rat.x,rat.y,t.x,t.y)<reach;
  }
  function projected(t,anchor=view.anchorOf(t)){
    return {t,anchor,screen:view.projectAnchor(anchor)};
  }
  function exclusive(t){
    return t&&{...projected(t,t.anchor),spot:{x:t.x,y:t.y},reach:true};
  }
  function choose(){
    if(TIDE_RUNAWAY.active()||TIDE_ISLES.locked())return null;
    const bus=BusRide.offer();
    if(BusRide.active())return exclusive(bus);
    const roof=ROOFS3.entry();
    if(rat.deck?.roof||roof)return exclusive(roof||ROOFS3.offer());
    if(TideSewer.active())return exclusive(TideSewer.offer());
    if(BAYRAIL.active()){
      const t=BAYRAIL.target();
      return t&&{...projected(t),spot:{x:t.x,y:t.y},reach:true};
    }
    const lift=G.inBuilding&&CITYGAME.liftTarget();
    let hit=null;
    if(lift)hit=projected(lift);
    else if(!G.inBuilding||!CITYGAME.atLiftGate()){
      const list=interactables();
      hit=view.nearestTarget(260,true,list)||view.nearestTarget(reach,false,list);
    }
    if(!G.fall&&!G.inBuilding?.riding&&!rat.stairway){
      if(!hit||!reachable(hit.t)||hit.t.ref?.service==='cart'||hit.t.kind==='npc'&&!hit.t.talk){
        const loose=TideDynamics.target();
        if(loose&&(!hit||!reachable(hit.t)||(loose.ref.airportCart||hit.t.kind==='npc')&&
            dist(rat.x,rat.y,loose.x,loose.y)<dist(rat.x,rat.y,hit.t.x,hit.t.y))){
          const candidate=projected(loose,loose.anchor);
          if(candidate.screen||loose.ref.airportCart)hit=candidate;
        }
      }
      if(!G.inHole){
        const t=offer();
        if(t&&reachable(t)&&(handlers.get(t.kind).force||t.rider||!hit||!reachable(hit.t)||
            ['npc','loose','street'].includes(hit.t.kind)&&!hit.t.ref?.machine&&!hit.t.ref?.column)){
          hit=projected(t);
        }
      }
    }
    if(bus&&(!hit||!reachable(hit.t)||hit.t.kind==='street'||hit.t.kind==='npc'))return exclusive(bus);
    if(!hit)return null;
    const t=hit.t;
    const spot=t.kind==='elevator'?{x:t.x,y:t.y}:view.focusSpotFor(t);
    return {...hit,spot,reach:reachable(t)};
  }
  function valid(t){
    if(!t)return false;
    const r=t.ref;
    if(r?.broken||r?.gone||r?._removed||r?.dead||r?.owner?.broken||r?.owner?._hidden||r?.owner?.destroyed||r?.part?.broken)return false;
    if(t.kind==='cityact')return !r._hidden;
    if(t.kind==='ebike')return !r.retired&&!r.crashed;
    if(t.kind==='item')return ItemStore.usable(r)&&G.items.includes(r);
    if(t.kind==='source')return ItemStore.searchable(r);
    if(t.kind==='npc')return !r.rail&&(t.talk?WorldManager.contactNpcs().includes(r):Bite.present(r));
    if(t.kind==='loose')return r?.scope===WorldManager.layer();
    if(t.kind==='carSabotage'){
      if(!rat.underCar)return false;
      if(r?.car)return !r.car.effect?.exploded&&!r.car.effect?.towed&&!r.car.towed&&!r.car.lost&&!r.car.dead;
      return !!r&&!r.obj?.broken;
    }
    if(t.kind==='roofEntry')return !!r&&!CITYBREACH.ruined(r.id)&&!!ROOFS3.hatch(r);
    if(t.kind==='roofView')return r===G.inBuilding&&ROOFS3.entry()?.kind==='roofView';
    if(t.kind==='roofAction')return r?.hospital?ROOFS3.entry()?.ref.key===r.key:!!rat.deck?.roof&&!!r&&BuildingDamage.roofFixture(rat.deck.roof,r);
    if(t.kind==='building'||t.kind==='exit'||t.kind==='elevator')return !CITYBREACH.ruined(r?.building?.id);
    if(t.kind==='street')return !r?.machine?.broken&&!r?.column?.broken&&!r?.owner?.broken;
    if(t.kind==='marinaService'||t.kind==='airportService')return !r?.owner?.broken&&!r?.owner?._hidden;
    if(t.kind==='district'||t.kind==='worldEncounter')return !r?.part?.broken&&!r?._removed;
    return true;
  }
  function scan(){
    space=G.inBuilding;
    level=space?.level??G.floor;
    const nextMode=modeKey();
    if(mode&&mode!==nextMode){
      if(I3.state())I3.discard();
      focus=null;
    }
    mode=nextMode;
    focus=choose();
    return focus;
  }
  function update(){
    tick++;
    const nextMode=modeKey();
    const cur=I3.state();
    if(mode!==nextMode||cur?.target&&!valid(cur.target)){
      if(cur)I3.discard();
      focus=null;
      return scan();
    }
    if(BusRide.active()||BAYRAIL.active()||tick%3===0||!focus||space!==G.inBuilding||
       level!==(G.inBuilding?.level??G.floor)||!valid(focus.t))return scan();
    focus.screen=view.projectAnchor(focus.anchor);
    return focus;
  }
  function reset(){
    focus=space=null;
    tick=0;mode='';
    UI3.setFocus(null);UI3.setPrompt('');
    I3.discard();
  }
  function animated(t,kind,apply){
    // Moving may finish a gesture early. A different room/run or a destroyed
    // object invalidates the original command even if another object is close.
    const run=G.pursuit,startMode=modeKey();
    const commit=()=>{
      if(!G.over&&!Capture.active()&&run===G.pursuit&&modeKey()===startMode&&valid(t))apply(t);
    };
    return I3.play(kind,t,commit);
  }
  function use(source='click'){
    if(!G3.started||G3.paused||G.over||CITYUI.isOpen()||G.fall)return;
    if(rat.bite||rat.bitePending){if(source==='click')Bite.release(source);return;}
    const exclusiveActive=TIDE_RUNAWAY.active()||TIDE_ISLES.locked()||BAYRAIL.active();
    if(exclusiveActive){
      if(I3.state())I3.discard();
      focus=null;
      if(TIDE_RUNAWAY.active())return TIDE_RUNAWAY.interact();
      if(TIDE_ISLES.locked())return TIDE_FERRY.interact();
      return BAYRAIL.interact();
    }
    if(Capture.active()||I3.busy())return;
    const hit=scan();
    // 只在按下时探测门沿，不向界面注册额外的交互目标。轻点仍交给原来的容器。
    const t=hit?.reach?hit.t:null;
    if(!t||t.kind==='source'){
      const tap=t?()=>{if(valid(t)&&reachable(t))handlers.get('source').use(t);}:null;
      if(Bite.pressDoor(source,tap)){focus=null;return;}
    }
    if(!t)return;
    focus=null;
    if(t.kind==='loose'||t.kind==='npc')handlers.get(t.kind).use(t,source);
    else handlers.get(t.kind).use(t);
  }
  // Probed first for the under-car geometry, chosen after all story actions.
  register(['carSabotage'],{scan:()=>TrafficContact.underCarOffer(),priority:20,force:true,
    use:t=>TrafficContact.sabotageUnderCar(t.ref)});
  register(['roofEntry'],{use:t=>ROOFS3.visit(t.ref)});
  register(['roofView'],{use:t=>ROOFS3.toggleView(t)});
  register(['roofAction'],{use:t=>ROOFS3.use(t)});
  register(['hole'],{use:t=>Burrow.interact(t,PlayInput.movement(0))});
  register(['loose'],{use:(t,source)=>Bite.press(t,source)});
  register(['npc'],{use:(t,source)=>t.talk?CityFixtures.talk(t.ref):Bite.press(t,source)});
  register(['homeDoor'],{use:t=>HomeDoors.use(t)});
  register(['source'],{use:t=>animated(t,t.kind,a=>searchSource(a.ref))});
  register(['item'],{use:t=>animated(t,t.kind,a=>useItem(a.ref))});
  const city=t=>CITYGAME.useTarget(t);
  register(['street'],{use:t=>t.ref.jinghu||t.ref.wanxinli||t.ref.newBay||t.ref.machine||t.ref.column||t.ref.isle?city(t):animated(t,'item',city)});
  register(['cityact'],{use:t=>CITYACT.use(t)});
  register(['elevator','station','marinaService','airportService','building','exit'],{use:city});
  return {register,probe,scan,update,reset,use,valid,animated,reachable,reach,connect(v){view=v;},get focus(){return focus;}};
})();
