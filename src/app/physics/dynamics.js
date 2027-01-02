// Local contacts are owned by Jolt. Gameplay owns inventory, money, breakage
// and which floor is currently occupied. Stable keys let the same knocked-over
// object reappear in the same place, even if the room has unloaded meanwhile.
const TideDynamics=(()=>{
  const launched=new Map(),owners=new Map(),seen=new WeakMap();
  const effects=[],pushes=[],removed=[];
  const footprints=new WeakMap();
  let sequence=1,serial=0,anchor=null,dirty=true,checkAt=0;
  let active=[],bounds=[],lastPose=0,lastScope='',effectScope='',lastFeedback=-10;
  const current=WorldManager.layer;
  const ground=WorldManager.playerBase;
  const {layerHeight}=WorldManager;
  function own(o,i,j){
    // Thin room panels carry the same tile coordinates as their grid walls.
    if(o?.panel)return own(null,o.tx,o.tz);
    if(!o){
      const n=-(1+(i+96)+(j+96)*2048);
      owners.set(n,{wall:true,i,j});return n;
    }
    if(!o.family&&!o.breakable&&!o.__act)return 0;
    if(!seen.has(o))seen.set(o,++sequence);
    const id=seen.get(o);owners.set(id,o);return id;
  }

  const stock=looseItems(current,()=>++sequence,id=>{
    if(id!=null)removed.push(id);
    dirty=true;
  });
  const {objects,byScope,wheeled,spawn,nearProps,release}=stock;
  const {seed,airportLoose,furnish,visibleBuildings}=loosePlacement(stock);
  const {propMass,footprint}=RigidBodies;
  const {stress,relay}=LooseDamage;
  function ejectFromBreach(p,tag,fromRat=false){
    if(!p || p.scope!=='street' || Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)>24)return;
    const baseY=CONTACT3.heightAt(p.x+p.dx*.45,p.z+p.dz*.45);
    const choices=['carton','bottle','can'];
    const seed=Math.abs(Math.round(p.x*13+p.z*29));
    for(let i=0;i<2;i++){
      const kind=choices[(seed+i)%choices.length];
      const lateral=(i===0?-.24:.24);
      const sx=p.x+p.dx*.28-p.dz*lateral,sz=p.z+p.dz*.28+p.dx*lateral;
      const item=spawn('breach/'+tag+'/'+i,kind,sx,Math.max(baseY,(p.base||0)+.35+.22*i),sz,'street',baseY);
      if(!item)continue;
      const spd=3.8+1.6*((seed+i*3)%3);
      item.velocity=[p.dx*spd-p.dz*lateral*2.2,1.8+.7*i,p.dz*spd+p.dx*lateral*2.2];
      item.spin=[(i?4.5:-5.2),3.1,(i?-4.1:5.6)];
      impulse(item,item.velocity[0],item.velocity[1],item.velocity[2],7.5,fromRat,true);
    }
  }
  function dropAttic(floor,vy){
    const attic=byScope.get('attic');
    if(!attic||!attic.size)return;
    let street=byScope.get('street');
    for(const o of [...attic]){
      if(o.broken||!floor.lost(o.x,o.z))continue;
      attic.delete(o);
      if(!street){street=new Set();byScope.set('street',street);}
      o.scope='street';
      o.base=CITYGAME.groundYAt(o.x*TILE,o.z*TILE);
      o.velocity[1]+=vy;
      o.dropAt=G.t;
      o.awake=true;
      street.add(o);
      removed.push(o.id);
      dirty=true;
    }
  }
  function reset(){
    Ragdoll.begin();
    for(const it of launched.values())it.jolt=false;
    stock.reset();launched.clear();owners.clear();
    effects.length=pushes.length=removed.length=active.length=bounds.length=0;
    anchor=null;dirty=true;checkAt=0;lastScope='';lastFeedback=-10;lastPose=0;
    serial++;seed();
  }
  // 建立碰撞体前就要选定实际承载层。之后物件移动或楼板被拆时沿用同一判定。
  function syncSupport(it,initial=false){
    if(it.floor&&!loftSupports(it.x,it.z)){
      detach(it);
      it.floor=0;
      it.landed=false;
      if(it.o.thrown)it.o.thrown.landed=false;
      it.baseY=CITYGAME.groundYAt(it.x*TILE,it.z*TILE);
    }else if(!initial)return;
    const scope=it.floor?'attic':'street';
    if(it.dead||scope!==current()||Math.hypot(it.x-rat.x/TILE,it.z-rat.y/TILE)>14)return;
    const id=++sequence;
    it.jolt=id;it.joltScope=scope;it.charged=it.o?.thrown?.fromRat?G.t+3.5:0;
    Evidence.attach(it,it.o);
    launched.set(id,it);dirty=true;
  }
  function detach(it){
    if(!it.jolt)return;
    launched.delete(it.jolt);removed.push(it.jolt);it.jolt=false;dirty=true;
  }
  function spill(o){
    if(o.poured)return;
    o.poured=true;
    if(o.scope!==current())return;
    // Use the lip's projected direction; a tipped pail wets the floor ahead.
    const [x,y,z,w]=o.rotation;
    const p={...o,x:o.x+.54*(x*y-w*z),z:o.z+.54*(y*z+w*x)};
    emit('water',p,17,1.16);
    TideFire.douse(p.x,p.base,p.z,2.25,p.scope);
    AU.emit('splat',{x:p.x*TILE,y:p.z*TILE});
  }
  function destroy(o){
    stock.destroy(o);
    if(o.kind==='bucket')spill(o);
  }
  function impulse(o,vx,vy,vz,spin,responsible=true,secondary=false){
    o.charged=responsible?G.t+3.5:0;o.secondary=secondary;o.awake=true;
    pushes.push([o.family==='loose'?o.id:o.jolt,vx,vy,vz,spin]);
  }
  function startPush(o){
    const label=o.airportCart?'推出行李车':o.kind==='shopping'?'推出购物车':o.action;
    const origin=Evidence.begin(wheeled(o)?'cart':'kick',label,o);
    origin.heavy=o.mass>1;
    origin.airportCart=!!o.airportCart;
  }
  function kick(o,dash=false){
    if(!o||o.broken||o===rat.bite?.o||scopeMismatch(o)||Math.hypot(o.x-rat.x/TILE,o.z-rat.y/TILE)>1.8)return;
    if(dash){
      if(G.t-(o.dashHit??-10)<.36)return;
      o.dashHit=G.t;
    }
    const dx=o.x-rat.x/TILE,dz=o.z-rat.y/TILE;
    const a=Math.hypot(dx,dz)>.03?Math.atan2(dz,dx):rat.ang;
    if(G.t-(o.pushed??-10)<.28)return;
    o.thrownAt=null;o.pushed=G.t;startPush(o);Assignments.tick('kick');
    const power=(({rat:1,capybara:o.mass>1?1.52:1.22,hamster:.87})[rat.hero]||1)*(dash?1.43:1);
    const cart=wheeled(o),drum=o.kind==='drum';
    const speed=power*(cart?4.7:drum?3.18:o.mass>.6?3.64:5.2);
    impulse(o,Math.cos(a)*speed,cart?.03:drum?.32:o.mass>.6?.89:1.59,
      Math.sin(a)*speed,cart?.04:drum?6.5:5.1);
    AU.emit(o.kind==='bottle'?'clank':'hit',{what:o.kind,x:o.x*TILE,y:o.z*TILE,gain:.44});
    addNoise(o.mass>.5?9:5,o.x*TILE,o.z*TILE,o);
    G.shake=Math.max(G.shake||0,.13);G.shakeT=.063;
  }
  function scopeMismatch(o){return o.gone||o.scope!==current()||rat.deck||rat.stairway||G.inBuilding?.riding;}
  // The falling actor, not a new player kick, owns the next Jolt collision.
  function knockLoose(o,actor,dx,dz,speed){
    if(!o||o.broken||scopeMismatch(o)||!active.includes(o)||!Evidence.of(actor)||
       G.t-(o.pushed??-10)<.28)return false;
    const cart=wheeled(o),power=clamp(speed/TILE,1.8,8)/(.9+.46*o.mass);
    o.pushed=G.t;
    Evidence.attach(o,actor);
    Evidence.hop(actor,'撞翻'+(o.airportCart?'行李车':o.action.replace(/^推行|^推开|^推倒|^踢开|^拨动|^碰倒|^滚动/,'')));
    impulse(o,dx*power,cart?.06:Math.min(1.45,power*.23),dz*power,cart?.14:power*1.78,true,true);
    return true;
  }
  function target(){
    let best=null,dist=1.06;
    for(const o of active){
      if(o.broken||o===rat.bite?.o||scopeMismatch(o)||o.awake&&Math.hypot(...o.velocity)>1.3||o.y-ground()>.44)continue;
      const d=Math.hypot(o.x-rat.x/TILE,o.z-rat.y/TILE);
      if(d>=dist || (o.x-rat.x/TILE)*Math.cos(rat.ang)+(o.z-rat.y/TILE)*Math.sin(rat.ang)<-.13)continue;
      // Heavy cargo is itself an occluder. Aim at its near edge.
      const b=footprints.get(o),dx=(o.x-rat.x/TILE)/Math.max(.001,d),dz=(o.z-rat.y/TILE)/Math.max(.001,d);
      const inset=!b?0:.008+(b.disc?b.hw:Math.min(
        b.hw/Math.max(.001,Math.abs(dx*b.c-dz*b.s)),b.hd/Math.max(.001,Math.abs(dx*b.s+dz*b.c))));
      const t=Math.max(0,1-inset/Math.max(.001,d));
      if(!lineOfSight(rat.x,rat.y,rat.x+(o.x*TILE-rat.x)*t,rat.y+(o.z*TILE-rat.y)*t))continue;
      dist=d;best={kind:'loose',label:o.action,ref:o,x:o.x*TILE,y:o.z*TILE,r:42,
        anchor:{x:o.x,z:o.z,base:o.y-o.size[1]*.5,r:Math.max(o.size[0],o.size[2])*.54,h:o.size[1]}};
    }
    return best;
  }
  function colliders(list,x0,z0,x1,z1,lo,hi){
    if(!bounds.length || lastScope!==current())return;
    for(const b of bounds)if(!b.owner.broken&&!b.owner.gone&&b.x+b.rx>=x0&&b.z+b.rz>=z0&&b.x-b.rx<=x1&&b.z-b.rz<=z1&&b.high>lo&&b.low<hi)list.push(b);
  }
  function fracture(o,impact=false){
    const f=o.fracture;
    if(!f||o.broken||G.t<f.at&&!(impact&&f.contact))return false;
    o.fracture=null;
    return Evidence.within(o,CITYDAMAGE.damage,o,99,true,f.fromRat);
  }
  function shockwave(p,scope,base,y,power){
    const radius=p.shockRadius??(4.1+.96*power);
    function fling(o,deck,mass){
      if(o.broken||o.dead||Math.abs(deck-base)>1.25)return;
      const dx=o.x-p.x,dz=o.z-p.z,d=Math.hypot(dx,o.y-y,dz);
      if(d>=radius)return;
      const a=Math.abs(dx)+Math.abs(dz)<.03?(o.id||o.jolt)*2.399:Math.atan2(dz,dx);
      const k=(1-d/radius)*(5.6+2.05*power)/(.72+.24*Math.sqrt(mass));
      Evidence.attach(o,p.fromRat?Evidence.active:null);
      if(o.family==='loose'&&o.kind!=='drum'&&k>1.1)stress(o,!!p.fromRat);
      impulse(o,k*Math.cos(a),Math.min(13.5,k*.88),k*Math.sin(a),Math.min(28,2.45*k),!!p.fromRat,true);
    }
    for(const o of byScope.get(scope)||[])fling(o,o.base,o.mass);
    for(const it of launched.values())if(it.joltScope===scope)fling(it,it.baseY,propMass(it));
  }
  const priorityFx=kind=>kind==='blast'||kind==='collapse'||kind.startsWith('wreck_')||kind.startsWith('real_');
  function emit(kind,p,n,power,extra=null){
    const scope=p.scope??current();
    if(scope!==current() || p.car)return;
    const base=p.base??ground(),y=Number.isFinite(p.y)?p.y:base+.34;
    // A full visual budget must never turn off the shockwave in the solver.
    if(kind==='blast')shockwave(p,scope,base,y,power);
    if(Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)>(kind==='wreck_car'?58:30))return;
    if(scope!==effectScope){effects.length=0;effectScope=scope;}
    if(effects.length>=120){
      if(!priorityFx(kind))return;
      let expendable=effects.findIndex(e=>e[0].startsWith('dent_'));
      if(expendable<0)expendable=effects.findIndex(e=>!priorityFx(e[0]));
      if(expendable<0)return;
      effects.splice(expendable,1);
    }
    const row=[kind,p.x,y,p.z,base,n,power,p.dx||0,p.dz||0];
    if(p.scorched&&!extra&&(kind==='wood'||kind==='panel_wood'))extra={scorched:true};
    if(extra)row.push(extra);
    effects.push(row);
    if(kind==='blast'||kind==='collapse'||kind.startsWith('real_'))dirty=true;
  }
  function dent(p,material,hp){
    if(Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)>18)return;
    emit('dent_'+material,p,Math.max(1,hp),.65);
  }
  function breakParts(o,p,mat,realShards=null){
    if(!o||o.family==='loose'||p.car||mat==='water')return;
    const b=CONTACT3.bounds(o);
    const h=Math.min(2.8,b?.high||((o.box?.y1-o.box?.y0)||1.2));
    if(realShards?.length){
      emit('real_'+mat,{...p,y:p.base+Math.max(.22,h*.48)},realShards.length,Math.max(.55,h),realShards);
      return;
    }
    if(mat==='green')return;
    const type=o.type||o.kind||'';
    if(!/chair|table|cabinet|lamp|bench|door|glass|glasswall|sign|tv|sofa|wardrobe|desk|fence|box|shelf|window|fridge|kiosk|vending|vendor|stall|booth|trash|dumpster|planter/i.test(type))return;
    // T1 uses the generic bench panel solver. Only identify the visible belt.
    emit('panel_'+mat,{...p,y:p.base+Math.max(.22,h*.53)},Math.min(10,Math.ceil(h*3.5)),Math.max(.42,h),
      o.terminal==='tray'?'scanner':o.doorSkin);
  }
  function collapse(b){
    let x=clamp(rat.x/TILE,b.x0+.5,b.x1+.5),z=clamp(rat.y/TILE,b.y0+.5,b.y1+.5);
    if(b.airport&&!TIDE_FRAME.inside())[x,z]=[rat.x/TILE,rat.y/TILE];
    emit('collapse',{x,y:Math.min(10,b.height||5),z,base:0,scope:'street'},28,Math.min(11,b.w||5));
  }
  function wear(o,speed,force,groundHit){
    const damage=LooseDamage.wear(o,speed,force,groundHit);
    if(damage)CITYDAMAGE.damage(o,damage,!!o.secondary,true);
  }
  function correctActor(actor,x,z,elapsed){
    // 将物理位移带回玩法坐标，仍由原来的移动器防止越墙、跨层和瞬移。
    if(G.hitStop>.015||G.fall||G.inHole||Capture.active()||actor.rail||actor.vehicleSeat)return;
    const dx=x*TILE-actor.x,dy=z*TILE-actor.y,d=Math.hypot(dx,dy);
    if(!Number.isFinite(d)||d<2||d>2.6*TILE||elapsed<=0)return;
    const limit=Math.min(8,12*TILE*elapsed);
    const k=Math.min(1-Math.pow(.52,elapsed*60),limit/d),px=actor.x,py=actor.y;
    actor.x+=dx*k;actor.y+=dy*k;
    resolveTile(actor,11,px,py);
    // 挤出墙体或家具的解算也可能超过本次修正预算，留给正常移动流程处理。
    if(!(Math.hypot(actor.x-px,actor.y-py)<=limit+.001)){
      actor.x=px;actor.y=py;
    }
  }
  function receive(frames,contacts,scope,poses=[]){
    if(lastScope!==scope||scope!==current())return;
    Ragdoll.receive(poses,correctActor);
    for(const row of frames){
      const o=objects.get(row[0]);
      if(o?.thrownAt!=null)Bite.strike(o,row);
    }
    RigidBodies.receive(frames,objects,launched,spill);
    // Both Jolt bodies report the same collision. Transfer responsibility
    // once, using reduced mass so an empty can cannot demolish a heavy cart.
    const pairs=new Set();
    for(const [id,other,speed,px,py,pz] of contacts){
      const o=objects.get(id)||launched.get(id),next=objects.get(other)||launched.get(other);
      if(!o||o.broken||o.dead||Math.abs((o.base??o.baseY)-ground())>1.08)continue;
      if(other>0&&!next&&!owners.has(other))continue;
      if(next){
        const key=Math.min(id,other)+'/'+Math.max(id,other);
        if(pairs.has(key))continue;
        pairs.add(key);
      }
      if(speed>1.25 && G.t-lastFeedback>.09){
        const evt=o.kind==='ball'?'land':o.kind==='bottle'||o.kind==='drum'?'clank':o.kind==='can'?'turn':'hit';
        AU.emit(evt,{x:px*TILE,y:pz*TILE,gain:clamp(speed*.065,.09,.52),what:'box'});
        lastFeedback=G.t;
      }
      if(speed<1.85)continue;
      fracture(o,true);
      if(next)fracture(next,true);
      if(!(o.charged>G.t||next?.charged>G.t))continue;
      const mass=o.mass??propMass(o),otherMass=next&&(next.mass??propMass(next));
      const force=next?speed*mass*otherMass/(mass+otherMass):speed*mass;
      // Both colliders can report a hit. The body that was already moving
      // on the player's behalf owns the chain, independent of contact order.
      const first=o.charged>G.t?o:next,otherBody=first===o?next:o;
      const cause=Evidence.of(first)||Evidence.begin('impact','物件碰撞',first);
      Evidence.within(cause,()=>{
        if(next&&force>.12){
          if(Evidence.of(otherBody)!==cause){
            Evidence.attach(otherBody,cause);
            if(otherBody.airportCart)cause.airportCart=true;
            if(otherBody.mass>1)cause.heavy=true;
            const label=otherBody.airportCart?'行李车':otherBody.action?.replace(/^推行|^推动|^踢开|^碰倒/,'')||'杂物';
            Evidence.hop(cause,'撞动'+label);
          }
          relay(o);relay(next);
          wear(next,speed,force,false);
          if(speed>3.2&&['bottle','can'].includes(otherBody.kind)&&!otherBody.broken)
            CITYDAMAGE.damage(otherBody,2,true,true);
        }
        wear(o,speed,force,other===0);
        const dest=owners.get(other);
        if(!dest||dest.broken||speed<=2.25)return;
        const rolling=['ball','orange','apple','can'].includes(o.kind);
        const fragile=/glass|lamp|display|sign|kiosk|bottle|case|cup|pot|vase/i.test(dest.type||dest.kind);
        if(force<=2.1&&!(rolling&&speed>3.35&&fragile))return;
        const amount=force>=16?5:force>=10?4:force>4||rolling?2:1;
        const broken=dest.wall?force>4.5&&damageWall(dest.i,dest.j,amount,true,true):
          CITYDAMAGE.damage(dest,amount,true,true,{x:px,y:py,z:pz,base:ground(),scope});
        if(broken)Casebook.collision(cause);
      });
      if(force>1.4)addNoise(4+Math.min(8,force),px*TILE,pz*TILE);
    }
  }
  function snapshot(){
    const scope=current(),base=ground(),x=rat.x/TILE,z=rat.y/TILE,h=HERO3.active.body;
    const change=scope!==lastScope;
    if(change){
      dirty=true;anchor=null;lastScope=scope;checkAt=0;bounds.length=0;
      if(effectScope!==scope)effects.length=0;
    }
    const nearby=visibleBuildings(x,z);
    if(G.t>=checkAt){furnish(x,z,base,scope);checkAt=G.t+.67;}
    active=[];bounds=[];
    // 换层时求解器的地面跟随玩家。把原楼层物件留在其自身的承载面上。
    const cargo=nearby&&G.inBuilding?.riding?null:byScope.get(scope);
    const dynamic=RigidBodies.dynamicBodies(scope,x,z,base,cargo,launched,fracture,detach,(o,distance)=>{
      active.push(o);
      if(o.mass>=.58){
        const b=footprint(o,layerHeight());
        footprints.set(o,b);
        bounds.push(b);
      }
      if(o!==rat.bite?.o&&!TIDE_RUNAWAY.active()&&!G.inHole&&!G.fall&&distance<h.front+Math.min(.23,o.size[0]*.55)+.09&&Math.hypot(rat.vx,rat.vy)>14&&o.y<base+h.height+.11){
        if(rat.dashT>0)kick(o,true);
        if(!(o.charged>G.t)){startPush(o);Assignments.tick('kick');o.charged=G.t+1.2;o.secondary=false;}
      }
    });
    const msg={serial,scope,base,playerY:CONTACT3.playerSupport(base),burrow:!!(G.inHole||G.fall||TIDE_RUNAWAY.active()||CONTACT3.inCover()),player:[x,z,rat.ang,h.height,h.waist,h.head,h.hip],dynamic,
      effects:effects.splice(0),pushes:pushes.splice(0),removed:removed.splice(0),fires:TIDE_WRECKAGE.burning(TideFire.nearby()),
      wind:[G.weather?.wind?.x||0,G.weather?.wind?.y||0],wet:DAY3.view.wet,
      grip:Bite.spring(),hitStop:G.hitStop>.015,
      moving:!!(G.inBuilding?.riding||rat.stairway||Tide.railState()?.mode==='train')};
    const previewStreet=G.inBuilding&&WorldManager.streetVisible();
    if(nearby||previewStreet){
      // 范围外的物体只保留外观，同编号进入刚体求解后由宿主在同一帧接管。
      msg.cargoViews=[];
      const show=o=>{
        if(o.broken||o.gone)return;
        msg.cargoViews.push([o.id,o.kind,o.x,o.y,o.z,...o.size,...o.rotation,!!o.poured]);
      };
      for(const view of nearby||[])for(let i=0;i<view.floors.length;i++){
        for(const o of byScope.get(view.id+':'+i)||[])show(o);
      }
      if(!G.inBuilding||previewStreet){
        for(const o of byScope.get('street')||[]){
          if(previewStreet&&Math.hypot(o.x-x,o.z-z)<16||
             nearby?.some(v=>Math.hypot(o.x-v.x0-v.w/2,o.z-v.y0-v.d/2)<21))show(o);
        }
      }
    }
    const dolls=Ragdoll.requests(x,z,base);
    if(dolls.length){
      msg.dolls=dolls;
      msg.heroDoll=dolls.some(b=>b.hero);
    }
    const needsScene=dolls.length||dynamic.length||msg.effects.length||G.t<lastPose;
    if(msg.effects.length)lastPose=G.t+4;
    if(needsScene){
      // 人体也需要完整的周边静态形状，即使现场没有散落物。
      const movers=dolls.length?dynamic.concat(dolls.map(b=>{
        const row=[-b.id,'actor',...b.origin];
        row[13]=b.velocity[0];row[15]=b.velocity[2];return row;
      })):dynamic;
      const next=RigidBodies.predict(dirty?null:anchor,movers,x,z,base,G.t);
      if(next){
        anchor=next;owners.clear();
        msg.solids=CONTACT3.physicalScene(x,z,next.radius,base,own,next.movers);
        dirty=false;
      }
    }
    return msg;
  }
  return {hasTargets:()=>active.some(o=>!o.broken&&!scopeMismatch(o)),spawn,airportLoose,ejectFromBreach,dropAttic,reset,emit,syncSupport,detach,colliders,kick,knockLoose,impulse,target,receive,snapshot,destroy,release,dent,collapse,breakParts,nearProps,
    invalidate(){dirty=true;},stats:()=>({loose:objects.size,visible:active.length,airborne:launched.size,serial}),
    rumble(p,base){
      for(const o of nearProps(p.x/TILE,base,p.y/TILE,2.3)){
        if(o.broken||o.mass>1||o.charged>G.t||wheeled(o))continue;
        impulse(o,0,.82,0,.32,false);
      }
    },
    fruit(){
      for(const o of active)if((o.kind==='apple'||o.kind==='orange')&&o.y>.32&&Math.hypot(rat.x/TILE-o.x,rat.y/TILE-o.z)<2.55)
        {startPush(o);impulse(o,o.kind==='apple'?-.59:.72,.37,1.09,3.7);}
    }};
})();
