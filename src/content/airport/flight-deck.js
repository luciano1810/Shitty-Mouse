// Field notes and the cockpit use the same four fictional switch codes.
// Only the reader's collection and each door's travel survive a room rebuild.
const FlightNotes = (() => {
  'use strict';
  const keys=['M8','K2','F3','R5'];
  const notes=[
    ['候机咖啡单背面','滑行','有了动力，按 M8 接管方向。','W 前进，S 刹车。弯道用 A / D。'],
    ['廊桥交班条','脱桥','先按 K2，收回贴着舱门的廊桥。','桥还在动时，其他按钮都没反应。'],
    ['机尾杂志夹页','起飞','跑道上的速度条进入绿色区，','按 F3 才能让飞机飞起来。'],
    ['值机柜台的便签','点火','R5 让安静的机坪响起来。','它只认已经脱桥的飞机。']
  ];
  const spots=[
    {key:3,x:8.08,z:16.32},{key:3,x:39.96,z:16.32},
    {key:0,x:28.41,z:30.34}
  ];
  for(const g of TIDE_T1.gates){
    spots.push({key:1,x:g.x+.89,z:51.25,gate:g.id},
      {key:2,x:g.axis+.43,z:82.08,gate:g.id});
  }

  return {keys, notes, spots};
})();

function flightDeck({session,game,inside,flight,available,isOpen,toast,wall}){
  const {keys,notes,spots}=FlightNotes;
  const t=TIDE_SITE.terminal,base=-TIDE_T1.drop;
  function state(id){
    const decks=session.state().decks;
    return decks[id]??={open:false,k:0,when:-10};
  }
  function inHall(){
    return game.started&&inside()&&G.inBuilding.level===1&&!G.inBuilding.riding&&
      !G.over&&!flight.active()&&!game.catchState();
  }
  function eligible(g){
    const s=session.state();
    return !!g&&inHall()&&available(g.id)&&!s.rest;
  }
  function ready(g){
    if(!eligible(g))return false;
    const d=state(g.id),s=session.state();
    return d.open&&d.k>.89&&s.pages.length===notes.length&&
      reachable(d,rat.x/TILE-t.x0-g.axis,rat.y/TILE-t.y0);
  }
  function reachable(d,x,z){
    if(!d.open)return z>=59&&Math.abs(x)<=1.14&&Math.hypot(x,z-59.18)<=1.65;
    return d.k>.89&&Math.abs(x)<.69&&z<58.62&&Math.hypot(x,z-57.19)<=1.47;
  }
  function canRead(i,x,z){
    const q=spots[i],s=session.state();
    return q&&inHall()&&!s.rest&&!s.pages.includes(q.key)&&Math.hypot(x-q.x,z-q.z)<1.52&&
      (!q.gate||eligible(TIDE_T1.gates.find(g=>g.id===q.gate)));
  }
  function nearby(p,x,z,list){
    if(!inHall())return;
    for(let i=0;i<spots.length;i++){
      if(!canRead(i,x,z))continue;
      const q=spots[i],u=p.x0+q.x,v=p.y0+q.z;
      list.push({kind:'airportService',ref:{airport:true,service:'leaflet',index:i},
        label:'拾起飞行笔记  '+keys[q.key],r:TILE*1.52,x:u*TILE,y:v*TILE,doorFocus:true,
        anchor:{x:u,z:v,base:p.floorY+TIDE_T1.deck(q.z)+.025,r:.23,h:.29}});
    }
    if(z<55)return;
    for(const g of TIDE_T1.gates){
      if(!eligible(g))continue;
      const d=state(g.id);
      if(!reachable(d,x-g.axis,z))continue;
      const u=p.x0+g.axis,v=p.y0+(d.open?57.19:59.18);
      list.push({kind:'airportService',ref:{airport:true,service:'deck',gate:g.id,phase:d.open?'panel':'door'},
        label:d.open?'查看驾驶台':'打开驾驶舱门',r:TILE*(d.open?1.47:1.65),x:u*TILE,y:v*TILE,doorFocus:true,
        anchor:{x:u,z:v,base:p.floorY+base+.11,r:d.open?.37:.43,h:d.open?.84:1.62}});
    }
  }
  function pickup(i){
    if(game.paused||!canRead(i,rat.x/TILE-t.x0,rat.y/TILE-t.y0))return false;
    const s=session.state();
    s.pages.push(spots[i].key);s.page=s.pages.length-1;s.pageUntil=G.t+7.5;
    AU.tone(AU.now(),490,810,.12,'triangle',.05);
    AU.tone(AU.now()+.12,766,880,.19,'triangle',.035);
    return true;
  }
  function use(id,phase){
    const g=TIDE_T1.gates.find(v=>v.id===id);
    if(!eligible(g)||game.paused)return false;
    const d=state(id),x=rat.x/TILE-t.x0-g.axis,z=rat.y/TILE-t.y0;
    if(phase&&phase!==(d.open?'panel':'door')||!reachable(d,x,z)||G.t-d.when<.24)return false;
    d.when=G.t;
    if(!d.open){d.open=true;AU.emit('door',auXY());return true;}
    const s=session.state();
    if(s.pages.length<keys.length){
      s.missingUntil=G.t+9;
      toast('驾驶台上有四个代号，先找齐散落的飞行笔记','info',3.4);
      return true;
    }
    s.pageUntil=s.missingUntil=0;
    return flight.start(g);
  }
  function key(c){
    if(!game.started||G.over||game.paused||isOpen()||game.catchState())return false;
    const active=flight.active();
    if(!active&&!inHall())return false;
    const s=session.state();
    if(c==='ArrowUp'||c==='ArrowDown'){
      if(!s.pages.length)return false;
      if(c==='ArrowDown')s.pageUntil=0;
      else{
        s.page=s.pageUntil>G.t?(s.page+1)%s.pages.length:0;
        s.pageUntil=G.t+9;s.missingUntil=0;
      }
      sfx.click();return true;
    }
    if(!active)return false;
    if(c==='ArrowLeft'||c==='ArrowRight'){
      flight.choose(c==='ArrowLeft'?-1:1);return true;
    }
    if(c==='Enter'){flight.leave();return true;}
    return false;
  }
  function hud(){
    if(!flight.active()&&!inHall())return null;
    const s=session.state(),n=s.pages.length;
    if(!n&&!(G.t<s.missingUntil))return null;
    const q={count:n,flight:flight.hud()};
    if(s.pageUntil>G.t&&n){
      const id=s.pages[s.page];
      q.note=[keys[id],...notes[id],s.page+1];
    }else if(G.t<s.missingUntil)q.missing=['候机餐饮','廊桥','机尾','值机区'].filter((_,i)=>!s.pages.includes(i));
    return q;
  }
  function summary(){
    const a=flight.state();
    if(a)return flight.status();
    if(!game.started)return '找飞行笔记';
    const n=session.state().pages.length;
    return n<keys.length?'笔记 '+n+' / 4':'去驾驶舱';
  }
  function target(g,p){
    // The pin gets the player into the departures hall, never onto a note.
    const complete=session.state().pages.length===keys.length;
    return [p.x0+(complete?g.axis:g.x),p.y0+(complete?59.65:39.9),complete?'驾驶舱':'留意散落的笔记',p.buildingId,p.level];
  }
  function advance(id,dt){
    const d=state(id);
    d.k=clamp(d.k+(d.open?1:-1)*dt*2.7,0,1);
    return d.k;
  }
  const {papers,build}=flightDeckModel({keys,spots,available,advance,wall});
  return {build,nearby,use,papers,pickup,key,keys,ready,hud,summary,target};
}
