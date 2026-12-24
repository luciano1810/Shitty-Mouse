// Shared cues observe the simulation. A punch line never books an extra claim.
const Comedy=(()=>{
  'use strict';
  let run,s;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const floor=()=>G.inBuilding?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:0;
  const ground=()=>!rat.deck&&!rat.stairway&&!G.inBuilding?.riding&&!G.inPipe&&!G.fall&&!BAYRAIL.active();
  function sync(){
    if(s&&run===G.pursuit)return;
    run=G.pursuit;
    if(s?.litter)RIG.disposeModel(s.litter);
    s={hot:-1,java:-1,shock:-1,eat:-1,proud:-1,peek:-1,pop:-1,gas:-1,drop:null,
      nextSmell:0,nextSteam:0,nextSlide:0,nextNote:0,nextBig:0,
      nextBeat:0,steps:new Map(),chased:false,escapes:0};
  }
  const {stamp,tiny}=ReactionAudio;
  const food=foodReactions({
    slide(n,p){Evidence.attach(n,p);Mischief.beginSlide(n,p);},
    floor,dropFood:npcDropFood,charge:bookIncident,sound:ReactionAudio.fizz,
    soda(p){
      addNoise(24,p.x,p.y);
      G.shake=Math.max(G.shake,.95);G.shakeT=.20;
      G.hitStop=Math.max(G.hitStop||0,.04);
      WRECK3.plume({x:p.x/TILE,z:p.y/TILE,base:floor(),y:floor()+.4,scope:WorldManager.layer()},'water',2.4,2.2);
    }
  });
  function empty(){
    sync();
    if(!ground()||G.inHole||s.gas>G.t||Capture.state())return;
    s.gas=G.t+1.35;tiny();
    const a=rat.ang,point=rearPoint(rat.x,rat.y,a);
    FX3.spray(point.x/TILE,point.y/TILE,a,HERO3.active.body.height,'#efdca9');
    addText(point.x,point.y-18,'噗。','#ffe9aa',14);
    if(!R3.scene)return;
    if(!s.litter){
      s.litter=ComedyArt.litter();
      R3.add(s.litter);
    }
    s.map=MAP[G.floor];s.orig=point;s.angle=a;s.base=floor();
  }
  function size(p,escaping){sizeStain(p,escaping,ground());}
  function slip(actor,p){
    sync();
    if(p.type==='banana'){
      for(const k of ['slideVX','slideVY','slipVx','slipVy'])
        if(Number.isFinite(actor[k]))actor[k]*=2.85;
      if(Number.isFinite(actor.slipT)&&actor.slipT>0)actor.slipT=Math.min(4.2,actor.slipT*2.2);
      if(Number.isFinite(actor.slideT)&&actor.slideT>0)actor.slideT=Math.min(3.2,actor.slideT*2.2);
      Mischief.beginSlide(actor,p);
      addText(actor.x,actor.y-42,'香蕉超级大漂移！','#ffe666',18);
    }
    if(POO[p.type]?.sticky){
      if(s.steps.size>=16)s.steps.delete(s.steps.keys().next().value);
      s.steps.set(actor,{until:G.t+6,x:actor.x,y:actor.y,d:0,map:MAP[G.floor]});
    }
    if(s.nextSlide>G.t||distance(actor,rat)>TILE*12)return;
    const role=actor.role==='agent'?'agentSlip':actor.role==='tank'?'tankSlip':actor.houseLabel?'ownerSlip':'slip';
    TideStory.onAction(role,actor.x,actor.y,actor.floor||0,{wokeOwner:!!actor.houseLabel});
    s.nextSlide=G.t+.14;
    const t=AU.now();
    AU.tone(t,750,1310,.062,'sine',.049);
    AU.tone(t+.056,1230,296,.124,'triangle',.055);
  }
  function footsteps(){
    for(const [a,e] of s.steps){
      if(G.t>=e.until||a.dead||a.floor!==G.floor||e.map!==MAP[G.floor]||distance(a,rat)>TILE*11){
        s.steps.delete(a);continue;
      }
      const d=distance(e,a);
      e.x=a.x;e.y=a.y;
      if(a.slipT>0||a.slideT>0||d>TILE)continue;
      e.d+=d;
      if(e.d<20||G.t<s.nextBeat)continue;
      e.d=0;s.nextBeat=G.t+.108;
      AU.tone(AU.now(),96,555,.092,'sine',.063);
      AU.noise(AU.now(),.052,1220,.027);
    }
  }
  function bill({key,kind,amount,at,source,root,asset}){
    Antics.incident(key,kind,amount,at,source);
    const bx=at&&Number.isFinite(at.x)?at.x*TILE:rat.x,bz=at&&Number.isFinite(at.z)?at.z*TILE:rat.y;
    const mapKey=key==='carExplodes'?'carExplode':key==='carCrashes'?'carCrash':key==='airdropHit'?'airdropHit':
      key==='building'||key==='buildings'?'building':key.startsWith('prank')?'prank':key;
    const indoorCam=!!G.inBuilding||key.startsWith('prank')||key==='building';
    TideStory.onAction(mapKey,bx,bz,G.floor||0,{camera:indoorCam});
    if((key==='carSlips'||key==='carCrashes'||key==='carExplodes')){
      OpeningScene.onPlayerEvent(mapKey);
    }
    if(root.count>=2&&G.t>=s.nextNote){
      const hz=330*Math.pow(2,Math.min(19,root.count-2)/12);
      AU.tone(AU.now(),hz,hz,.167,'triangle',.067);
      s.nextNote=G.t+.06;
    }
    if(amount>=10000&&G.t>=s.nextBig){
      s.nextBig=G.t+1.2;
      const car=key==='carCrashes'&&asset&&Number.isFinite(asset.x);
      const x=car?asset.x/TILE:at?.x??root.x,z=car?asset.y/TILE:at?.z??root.z;
      if(Math.hypot(rat.x/TILE-x,rat.y/TILE-z)<12 && root.scope===WorldManager.layer()){
        s.shock=G.t+1.8;
        G.hitStop=Math.max(G.hitStop||0,.048);
      }
    }
    if(root.total>=150000&&root.total-amount<150000){
      const t=AU.now()+.26;
      AU.tone(t,105,69,.84,'sawtooth',.025);
      for(let i=0;i<7;i++)AU.noise(t+.079*i,.15,2330-i*132,.026,'bandpass');
    }
  }
  function emit(kind,data={}){
    sync();
    notifySystems(kind,data);
    if(kind==='bill')bill(data);
    if(kind==='eat'){
      s.eat=G.t+1;
      if(data.kind==='chili')s.hot=G.t+4;
      if(data.kind==='coffee')s.java=G.t+5.5;
    }
    if(kind==='drop'){
      const p=data.p;
      Antics.dropped(p);
      if(p.giant){
        AU.impulse(AU.now(),.28);
        ring(p.x,p.y,'#ffcf60',12,128,.52);
        burst(p.x,p.y,22,'#d49b4b',240);
        G.shake=Math.max(G.shake,1.25);G.shakeT=.24;
        G.hitStop=Math.max(G.hitStop||0,.055);
        TideDynamics.emit('dust',{x:p.x/TILE,z:p.y/TILE,base:floor()},14,1.1);
        TideDynamics.rumble(p,floor());
        food.giant(p);
        s.big=p;s.bigAt=G.t;
      }
      if(!data.escaping){
        s.drop=p;s.peek=G.t+2.18;
        if(p.runny===1){
          s.pop=G.t+.4;
          // Keep the full thrust and cost. Only the payoff sound is tiny.
          if(p.seed<TAU*.24){p.squeak=true;tiny();}
        }
      }
    }
    if(kind==='npcSlip')Commute.delivery(data.n);
  }
  function jiggle(o){
    if(!s?.big||G.t-s.bigAt>.28||o.floor!==s.big.floor||!G.poops.includes(s.big)||distance(o,s.big)>TILE*2.3)return 0;
    const f=(G.t-s.bigAt)/.28;
    return .069*Math.abs(Math.sin(f*2*Math.PI))*(1-f);
  }
  function flavor(){
    if(!ground()||G.inHole)return;
    if(G.t<s.hot&&G.t>=s.nextSteam){
      s.nextSteam=G.t+.16;
      const b=HERO3.active.body;
      for(const sign of [-1,1]){
        const d=sign<0?-b.back:b.front;
        FX3.spray(rat.x/TILE+Math.cos(rat.ang)*d,rat.y/TILE+Math.sin(rat.ang)*d,
          rat.ang+(sign>0?Math.PI:0),b.height,sign<0?'#ffe6ce':'#ff9954');
      }
    }
    food.flavor(s);
  }
  function update(dt){
    if(!run||G.pursuit!==run)sync();
    if(!(dt>0)||!run)return;
    updateWorldSystems(dt);
    flavor();footsteps();ComedyArt.scraps(s,ground());
    const chased=G.cats.some(c=>!c.dead&&c.floor===G.floor&&c.state==='chase'&&distance(c,rat)<TILE*9);
    if(run.escapes>s.escapes||s.chased&&!chased)s.proud=G.t+1.76;
    s.escapes=run.escapes;s.chased=chased;
    if(rat.charging&&rat.charge>.16&&rat.gut>=poopCostFor(1)){
      const k=clamp(rat.charge/CFG.chargeFull,0,1);
      if(G.t>=(s.strings||0)){
        s.strings=G.t+.156-.07*k;
        for(const f of [220,330,466])AU.tone(AU.now(),f*(1+.28*k),f*(1+.32*k),.11,'sawtooth',.011,AU.bus('music'));
      }
    }
  }
  function pose(...args){
    sync();
    const player={grab:Capture.state(),rail:Tide.railState(),busy:I3.busy(),
      headroom:()=>!CONTACT3.ready||CONTACT3.clearance(rat.x/TILE,rat.y/TILE)>.47};
    ComedyArt.pose(s,player,...args);
  }
  return {update,emit,pose,jiggle,empty,size,stamp,slip};
})();
