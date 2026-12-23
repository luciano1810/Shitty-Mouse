// A scan can have side effects (e.g. preparing an event). Keep probe order
// independent of which offer wins. Pranks and encounters are lazy probes.
const Interactions=(()=>{
  'use strict';
  const handlers=new Map(),probes=[];
  let view,focus=null,tick=0,space,level;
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
    if(t.kind==='loose'||t.kind==='marinaService'||t.kind==='district'||t.kind==='ebike'||t.ref?.airport||
       t.ref?.machine||t.ref?.column||t.ref?.isle)return dist(rat.x,rat.y,t.x,t.y)<=t.r;
    const sp=view.focusSpotFor(t);
    return dist(rat.x,rat.y,sp.x,sp.y)<34||dist(rat.x,rat.y,t.x,t.y)<70;
  }
  function projected(t,anchor=view.anchorOf(t)){
    return {t,anchor,screen:view.projectAnchor(anchor)};
  }
  function exclusive(t){
    return t&&{...projected(t,t.anchor),spot:{x:t.x,y:t.y},reach:true};
  }
  function choose(){
    if(TIDE_RUNAWAY.active()||TIDE_ISLES.locked())return null;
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
      hit=view.nearestTarget(260,true,list)||view.nearestTarget(70,false,list);
    }
    if(!G.inPipe&&!G.fall&&!G.inBuilding?.riding&&!rat.stairway){
      if(!hit||!reachable(hit.t)||hit.t.ref?.service==='cart'){
        const loose=TideDynamics.target();
        if(loose&&(!hit||!reachable(hit.t)||loose.ref.airportCart&&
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
    if(!hit)return null;
    const t=hit.t;
    const spot=t.kind==='elevator'?{x:t.x,y:t.y}:view.focusSpotFor(t);
    return {...hit,spot,reach:reachable(t)};
  }
  function valid(t){
    const r=t.ref;
    if(r?.broken||r?.gone||r?._removed||r?.dead||r?.owner?.broken)return false;
    if(t.kind==='cityact')return !r._hidden;
    if(t.kind==='ebike')return !r.retired&&!r.crashed;
    if(t.kind==='item')return ItemStore.usable(r)&&G.items.includes(r);
    if(t.kind==='source')return ItemStore.searchable(r);
    if(t.kind==='npc')return !r.rail&&G.npcs.includes(r);
    return true;
  }
  function scan(){
    space=G.inBuilding;
    level=space?.level??G.floor;
    focus=choose();
    return focus;
  }
  function update(){
    tick++;
    if(BAYRAIL.active()||tick%3===0||!focus||space!==G.inBuilding||
       level!==(G.inBuilding?.level??G.floor)||!valid(focus.t))return scan();
    focus.screen=view.projectAnchor(focus.anchor);
    return focus;
  }
  function reset(){
    focus=space=null;
    tick=0;
    UI3.setFocus(null);UI3.setPrompt('');
    I3.discard();
  }
  function animated(t,kind,apply){
    // Moving may finish a gesture early. A different room/run or a destroyed
    // object invalidates the original command even if another object is close.
    const run=G.pursuit,room=G.inBuilding,floor=room?.level??G.floor;
    const commit=()=>{
      if(!G.over&&!Capture.active()&&run===G.pursuit&&room===G.inBuilding&&
         floor===(room?.level??G.floor)&&valid(t))apply(t);
    };
    return I3.play(kind,t,commit);
  }
  function use(){
    if(!G3.started||G3.paused||G.over||CITYUI.isOpen()||G.inPipe||G.fall)return;
    if(TIDE_RUNAWAY.active())return TIDE_RUNAWAY.interact();
    if(TIDE_ISLES.locked())return TIDE_FERRY.interact();
    if(BAYRAIL.active())return BAYRAIL.interact();
    if(Capture.active()||I3.busy())return;
    const hit=scan();
    if(!hit?.reach)return;
    const t=hit.t;
    focus=null;
    handlers.get(t.kind).use(t);
  }
  // Probed first for the under-car geometry, chosen after all story actions.
  register(['carSabotage'],{scan:()=>TrafficContact.underCarOffer(),priority:20,force:true,
    use:t=>TrafficContact.sabotageUnderCar(t.ref)});
  register(['roofEntry'],{use:t=>ROOFS3.visit(t.ref)});
  register(['roofAction'],{use:t=>ROOFS3.use(t)});
  register(['hole'],{use:t=>Burrow.interact(t,PlayInput.movement(0))});
  register(['pipe'],{use:t=>usePipe(t.ref)});
  register(['loose'],{use:t=>animated(t,'item',a=>TideDynamics.kick(a.ref))});
  register(['npc'],{use:t=>t.talk?CityFixtures.talk(t.ref):animated(t,t.kind,a=>npcPounce(a.ref))});
  register(['source'],{use:t=>animated(t,t.kind,a=>searchSource(a.ref))});
  register(['item'],{use:t=>animated(t,t.kind,a=>useItem(a.ref))});
  const city=t=>CITYGAME.useTarget(t);
  register(['street'],{use:t=>t.ref.newBay||t.ref.machine||t.ref.column||t.ref.isle?city(t):animated(t,'item',city)});
  register(['cityact'],{use:t=>CITYACT.use(t)});
  register(['elevator','station','marinaService','airportService','building','exit'],{use:city});
  return {register,probe,scan,update,reset,use,animated,reachable,connect(v){view=v;},get focus(){return focus;}};
})();
