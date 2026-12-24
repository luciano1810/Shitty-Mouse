// 同一趟地下行程覆盖井盖、地下管道和轨道排水口。切换控制权时不另建一套房间。
const TideSewer=(()=>{
  const {originX,originZ,railDoor,SEWER_Y}=SewerLayout;
  const T=TILE,access=sewerAccess(),travel=sewerTravel(SewerLayout,toTrack);
  let inSewer=false,network,view,fade;

  function prepare(wx,wz){
    if(network)view?.clear();
    network={...access.resolveExits(wx,wz),...sewerStations(sewerSupplies())};
    view?.build(network);
  }
  function mapData(){
    if(!inSewer)return null;
    const {chart,stations}=network;
    chart.player[0]=rat.x/T-originX;
    chart.player[1]=rat.y/T-originZ;
    chart.tasks=stations.filter(s=>s.id!=='crew'&&!s.done).map(s=>[s.lx,s.lz,s.name||'箱']);
    return chart;
  }
  function transition(commit,instant){
    if(instant)return commit();
    fade={t:0,alpha:0,phase:'out',commit};
    rat.vx=rat.vy=rat.dashT=0;
    return true;
  }
  function stepFade(dt){
    fade.t+=dt;
    if(fade.phase==='out'){
      fade.alpha=CityMath.smooth01(fade.t/.24);
      rat.vx*=.5;rat.vy*=.5;
      if(fade.t>=.24){
        fade.phase='hold';fade.t=0;
        fade.commit();
      }
    }else if(fade.phase==='hold'){
      if(fade.t>=.06){fade.phase='in';fade.t=0;}
    }else{
      fade.alpha=1-CityMath.smooth01(fade.t/.28);
      if(fade.t>=.28)fade=null;
    }
  }
  function enterAt(wx,wz,{instant=false}={}){
    if(inSewer||fade||G.over||!G.running||G.inBuilding||BAYRAIL.active())return false;
    AU.emit('manhole',{x:rat.x,y:rat.y,gain:.7});
    return transition(()=>{
      prepare(wx,wz);
      inSewer=true;
      travel.arrive(network.entryNode);
      view?.isolateScene(true);
      return true;
    },instant);
  }
  function depart(){
    inSewer=false;
    network.depart();
  }
  function toTrack(along,offset){
    if(!BAYRAIL.fromDrain(along,offset))return false;
    view?.isolateScene(false);
    depart();
    return true;
  }
  function fromTrack(){
    if(!network||inSewer||fade)return false;
    inSewer=true;
    view?.reveal(true);
    return true;
  }
  function exitVia(ex,{instant=false}={}){
    if(!inSewer||fade||!network.exits.includes(ex))return false;
    AU.emit('manhole',{x:ex.tx*T,y:ex.tz*T,gain:.7});
    return transition(()=>{
      depart();
      clearNetwork();
      rat.vx=rat.vy=rat.jumpY=rat.jumpVy=0;
      rat.inv=Math.max(rat.inv,1.2);
      rat.x=ex.tx*T;rat.y=ex.tz*T;
      if(ex.kind==='building'&&CITYGAME.enterBuilding(ex.buildingId)){
        addText(rat.x,rat.y-36,'从地漏钻进了 '+ex.sign+'！','#ffbe78',16);
      }else{
        addText(rat.x,rat.y-36,'掀开井盖爬出地面 · '+ex.sign,'#9cffb0',15);
      }
      return true;
    },instant);
  }

  function offer() {
    if (!G.running || G.over || fade) return null;
    if (inSewer) {
      const lx = rat.x / T - originX, lz = rat.y / T - originZ;
      let best = null, bestD = 2.6;
      for (const ex of network.exits) {
        const d = Math.hypot(lx - ex.lx, lz - ex.lz);
        if (d < bestD) {
          bestD = d;
          best = {
            kind: 'sewerExit', ref: ex, x: (originX + ex.lx) * T, y: (originZ + ex.lz) * T,
            r: 2.6 * T, label: ex.label, button: 'E',
            anchor: { x: originX + ex.lx, z: originZ + ex.lz, base: SEWER_Y, r: 0.65, h: 1.2 }
          };
        }
      }
      for (const s of network.stations) {
        if (s.done) continue;
        const d = Math.hypot(lx-s.lx,lz-s.lz);
        if (d >= Math.min(bestD, 2.1)) continue;
        bestD = d;
        const x = originX+s.lx, z = originZ+s.lz;
        best = { kind:'sewerAction', ref:s, x:x*T, y:z*T, r:2.1*T, label:SewerDialogue.stationLabel(s,network.remaining()), button:'E',
          anchor:{ x,z,base:SEWER_Y,r:.42,h:s.h } };
      }
      return best;
    }
    if (!G.inBuilding&&!G.floor&&!BAYRAIL.active()&&!rat.deck) {
      for (const p of access.covers()) {
        const x=p.wx*T,y=p.wz*T;
        if (Math.hypot(rat.x-x,rat.y-y)<2.2*T) return {
          kind:'sewerEntry',ref:p,x,y,r:2.2*T,
          label:'掀开'+p.label+'井盖 · 钻进下水道',button:'E',
          anchor:{x:p.wx,z:p.wz,base:p.base,r:.65,h:.35}
        };
      }
    }
    return null;
  }
  function use(t){
    const current=offer();
    if(!current||current.ref!==t.ref||current.kind!==t.kind)return false;
    if(t.kind==='sewerExit')return exitVia(t.ref);
    if(t.kind==='sewerEntry')return enterAt(t.ref.wx,t.ref.wz);
    if(t.kind!=='sewerAction')return false;
    const s=t.ref,result=network.use(s);
    if(s.id==='crew')view?.acknowledge(s);
    if(result.kind==='valve')sfx.click();
    if(result.kind==='supply')sfx.eat();
    UI3.toast(SewerDialogue.message(s,network,result),result.kind==='tip'?'info':'good',4);
    return true;
  }
  function update(dt){
    if(!(dt>0)||!G.running||G.over)return;
    if(fade)stepFade(dt);
    const outdoors=!inSewer&&!G.inBuilding&&!G.floor;
    view?.surface(outdoors,outdoors?access.covers():null);
    if(!inSewer){
      const preview=BAYRAIL.nearDrain();
      if(preview&&!network){
        const home=access.covers()[0];
        prepare(home.wx,home.wz);
      }
      if(network){
        if(BAYRAIL.active())view?.reveal(preview);
        else clearNetwork();
      }
      return;
    }
    const x=rat.x/T-originX,z=rat.y/T-originZ;
    const item=network.collect(x,z);
    if(item)addText(rat.x,rat.y-30,'吃下地下'+FOOD[item.type].name+'！','#6fd8ac',14);
    for(const b of network.buddies){
      if(Math.hypot(x-b.lx,z-b.lz)<3.4&&G.t>b.nextSay){
        b.nextSay=G.t+7.5;
        addText((originX+b.lx)*T,(originZ+b.lz)*T-32,b.line,'#b8f2dc',13);
      }
    }
    if(view){
      view.reveal(true);
      view.draw(dt,x,z,!network.remaining(),item);
    }
  }
  function clearNetwork(){
    view?.clear();
    network=null;
  }
  function reset(){
    view?.reset();
    network=fade=null;
    inSewer=false;
    access.reset();travel.reset();
    view=R3.scene&&sewerView(R3.scene,ActorModels.ratGroup);
  }
  return {
    active:()=>inSewer,transitioning:()=>!!fade&&fade.phase!=='in',fadeAlpha:()=>fade?.alpha||0,
    height:()=>inSewer?travel.footing():SEWER_Y,atPipe:()=>inSewer&&travel.atPipe(),
    lightBlend:()=>CityMath.smooth01((rat.x/T-originX-railDoor.x)/6),
    move:(r,dt)=>inSewer&&travel.move(r,dt),clampCamera:sewerCamera,
    enterAt,exitVia,offer,mapData,railDoor,fromTrack,use,update,reset,exits:()=>network?.exits||[]
  };
})();
