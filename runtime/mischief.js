// A splash can stain one nearby fixture. A slide can transfer momentum once.
// Subsequent damage travels through the same evidence and physics paths as a kick.
const Mischief=(()=>{
  'use strict';
  const stains=new WeakMap(),slides=new WeakMap();
  const care={
    toilet:'flush',sofa:'sofaWash',armchair:'sofaWash',bed:'linenWash',bunk:'linenWash',
    table:'tableWash',diningtable:'tableWash',coffee:'tableWash',cafeTable:'tableWash',
    suitcase:'caseWash',luggage:'caseWash',case:'caseWash',carryon:'caseWash'
  };
  const small=new Set(['chair','stool','barstool','bin','boxes','bottle','vase','bucket',
    'cone','trafficCone','pot','plantPot','deskLamp','lamp','planter','trashcan']);
  const base=()=>G.inBuilding?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:0;
  function local(a){
    return a.floor===G.floor&&a.deckY==null&&!a.rail&&!BAYRAIL.active()&&
      !rat.deck&&!rat.stairway&&!G.inBuilding?.riding;
  }
  function responsive(n){
    return local(n)&&!n.dead&&!n.onFire&&!n.burning&&!n.jetLift&&!n.launched&&
      !['slip','sleep','wake','downed'].includes(n.state);
  }

  // Work in metres for furniture. The actor and stain centres use simulation pixels.
  // Rooms can be rebuilt, so their stable damage keys also identify soiled upholstery.
  function nearby(x,z,r){
    return CONTACT3.ready?CONTACT3.nearOwners(x,-.06,z,r,1.55):MAP[G.floor].objs;
  }
  function edge(o,x,z){
    if(!CONTACT3.active(o)||o.broken||o.thrown||o.family==='room'&&!G.inBuilding)return;
    let b=CONTACT3.bounds(o)||o.box;
    if(!b){
      if(o.__act)b={x0:o.px/TILE,x1:o.px/TILE,z0:o.py/TILE,z1:o.py/TILE};
      else if(o.w&&o.h)b={x0:o.x,x1:o.x+o.w,z0:o.y,z1:o.y+o.h};
      else return;
    }
    if(!Number.isFinite(b.x0+b.x1+b.z0+b.z1))return;
    const u=clamp(x,b.x0,b.x1),v=clamp(z,b.z0,b.z1);
    return {u,v,d:Math.hypot(x-u,z-v)};
  }
  function clear(x,z,u,v,o){
    return CONTACT3.ready?CONTACT3.sight(x*TILE,z*TILE,u*TILE,v*TILE,o):
      lineOfSight(x*TILE,z*TILE,u*TILE,v*TILE);
  }
  function drop(p){
    if(!G.pursuit||!G.running||G.over||!G3.started||!p.fromRat||p.trail||p.leak||
       !local(p)||G.inHole||G.inPipe||G.fall)return;
    const x=p.x/TILE,z=p.y/TILE,r=poopRadius3(p)+.18;
    let nearest=null;
    for(const o of nearby(x,z,r)){
      const key=care[o.kind];
      if(!key||o.family==='park')continue;
      const q=edge(o,x,z);
      if(!q||q.d>r||nearest&&q.d>=nearest.d||!clear(x,z,q.u,q.v,o))continue;
      nearest={o,key,...q};
    }
    if(!nearest)return;
    const {o,key,u,v}=nearest;
    let used=stains.get(G.pursuit);
    if(!used)stains.set(G.pursuit,used=new Set());
    const id=o.wreckKey||o;
    // One cleaning job per object per run, including after leaving and returning.
    if(used.has(id))return;
    used.add(id);
    const fee=PURSUIT.record(key,null,{source:p});
    const at={x:u,z:v,y:base()+.42,base:base(),scope:WRECK3.layer()};
    let text;
    if(key==='flush'){
      text='马桶倒灌';
      WRECK3.plume(at,'water',1.2,.94);
      TideDynamics.emit('water',at,14,1.2);
      TideFire.douse(u,at.base,v,1.6,at.scope);
      p.r*=1.25;p.smear=Math.max(p.smear||0,.38);
      AU.playEvent('splat',{x:p.x,y:p.y});
      addNoise(11,p.x,p.y);
    }else if(key==='sofaWash'){
      text='沙发浸透了，更难晾干';
      p.slipLife=(p.slipLife||POO[p.type].life)*1.5;
      p.grip=(p.grip??2)+1;
    }else if(key==='linenWash'){
      text='被窝遭殃了';
      addNoise(15,p.x,p.y);
      const sleeper=G.owners.find(a=>local(a)&&!a.dead&&a.state==='sleep'&&
        Math.hypot(a.x/TILE-u,a.y/TILE-v)<3.5&&clear(x,z,a.x/TILE,a.y/TILE,o));
      if(sleeper){Antics.quilt(sleeper);wakeOwner(sleeper,'noise');}
    }else if(key==='tableWash'){
      text='整桌撤菜';
      const gap=n=>Math.hypot(n.x/TILE-u,n.y/TILE-v);
      const guest=G.npcs.filter(n=>responsive(n)&&!n.airportStaff&&n.reactCd<=0&&
        gap(n)<3&&clear(x,z,n.x/TILE,n.y/TILE,o))
        .sort((a,b)=>Number(!!b.seatMix)-Number(!!a.seatMix)||gap(a)-gap(b))[0];
      if(guest){Antics.meal(guest);Evidence.within(p,npcStartle,guest,1);}
      addNoise(9,p.x,p.y);
    }else{
      text='行李箱里掉出奶酪';
      G.foods.push({x:p.x,y:p.y,type:'cheese',floor:G.floor,born:0,pop:0,seed:rnd(0,TAU)});
      sfx.click();
    }
    addText(p.x,p.y-46,text+' +¥'+fee,'#ffda91',15);
    ring(u*TILE,v*TILE,'#ffdfae',4,37,.42);
    return key;
  }

  function beginSlide(actor,source){
    const root=Evidence.of(source);
    if(G.pursuit&&root?.kind==='drop'&&local(actor)&&local(source))slides.set(actor,root);
    else slides.delete(actor);
  }
  function rolling(a){
    const root=slides.get(a);
    return root&&root===Evidence.of(a)&&root.scope===WRECK3.layer()&&local(a);
  }
  function slideCat(c,x0,y0){
    if(!rolling(c)||G3.catchState())return;
    const dx=c.x-x0,dy=c.y-y0,d2=dx*dx+dy*dy;
    const speed=Math.hypot(c.slideVX,c.slideVY);
    if(d2<.001||speed<70)return;
    let target=null,first=Infinity,kind;
    function nearest(list,group){
      for(const n of list){
        const dot=(n.x-x0)*dx+(n.y-y0)*dy;
        if(dot<0||dot>=first)continue;
        const t=Math.min(1,dot/d2),x=x0+t*dx,y=y0+t*dy;
        if((n.x-x)**2+(n.y-y)**2>22**2||n.seatMix||!responsive(n))continue;
        if(group==='unit'&&(n.altitude||n.role==='dog'||n.role==='tank'||n.slipT>0))continue;
        if(!lineOfSight(x,y,n.x,n.y))continue;
        target=n;first=dot;kind=group;
      }
    }
    nearest(G.npcs,'npc');nearest(G.owners,'owner');
    if(G.pursuit.map===MAP[G.floor])nearest(G.pursuit.units,'unit');
    if(!target)return;
    slides.delete(c);
    const n=target,k=clamp(speed*.74,170,386)/Math.sqrt(d2);
    Antics.humanSlip(n,c);
    n.vx=n.vy=n.t=0;n.state='slip';n.slipT=1.9;n.path=[];
    n.slipVx=dx*k;n.slipVy=dy*k;n.ratIncidentUntil=G.t+n.slipT;
    if(kind==='owner')n.torch=.2;
    else if(kind==='unit'){
      n.walkSpeed=n.stepWeight=n.runMix=n.pathT=0;
      n.attack=null;n.cooldown=2.6;
    }else{
      npcEndMeeting(n);npcDropFood(n,12);npcSay(n,'slip',true);
      n.culpritT=Math.max(n.culpritT,9);n.fear=1.1;
    }
    c.slideVX*=.45;c.slideVY*=.45;
    Evidence.attach(n,c);beginSlide(n,c);
    const fee=PURSUIT.record('catTrip',null,{source:n});
    popText(n.x,n.y-30,'猫撞倒人 +¥'+fee,'#ffe39d',18);
    burst(n.x,n.y,10,'#ffe39d',165);sfx.npcSlip();
    G.hitStop=Math.max(G.hitStop,.035);
    return n;
  }

  function slideHuman(n,px,py){
    if(!rolling(n)||n.state!=='slip'||!(n.ratIncidentUntil>G.t))return;
    const speed=Math.hypot(n.slipVx,n.slipVy);
    if(speed<85){slides.delete(n);return;}
    const dx=n.slipVx/speed,dz=n.slipVy/speed;
    const x=(px+n.x)/(2*TILE),z=(py+n.y)/(2*TILE),r=.38+Math.hypot(px-n.x,py-n.y)/(2*TILE);
    const deck=base();
    let hit=false;
    for(const o of TideDynamics.nearProps(x,deck,z,r)){
      if(o.y-deck>1.1||(o.x-x)*dx+(o.z-z)*dz<-.05||!clear(x,z,o.x,o.z,o))continue;
      if(TideDynamics.knockLoose(o,n,dx,dz,speed)){hit=true;break;}
    }
    if(!hit)for(const o of nearby(x,z,r)){
      if(o.family==='loose'||!(small.has(o.type)||small.has(o.kind)))continue;
      const q=edge(o,x,z);
      if(!q||q.d>r||(q.u-x)*dx+(q.v-z)*dz<-.05||!clear(x,z,q.u,q.v,o))continue;
      const at={x:q.u,z:q.v,base:deck,scope:WRECK3.layer(),dx,dz};
      hit=Evidence.within(n,CITYDAMAGE.damage,o,speed>230?4:2,true,true,at);
      // Even a dent spends this actor's one impact. No per-frame damage.
      slides.delete(n);
      break;
    }
    if(!hit)return;
    slides.delete(n);
    n.slipVx*=.48;n.slipVy*=.48;
    addText(n.x,n.y-38,'连环撞翻！','#ffd18d',16);
    addNoise(8,n.x,n.y);sfx.chain(3);
    return true;
  }
  return {drop,beginSlide,slideCat,slideHuman};
})();
