// Local contacts are owned by Jolt. Gameplay owns inventory, money, breakage
// and which floor is currently occupied. Stable keys let the same knocked-over
// object reappear in the same place, even if the room has unloaded meanwhile.
const TideDynamics=(()=>{
  const objects=new Map(),byScope=new Map(),launched=new Map(),keys=new Set(),owners=new Map(),seen=new WeakMap();
  const effects=[],pushes=[],removed=[];
  const footprints=new WeakMap();
  const conf={
    can:     [.074,.144,.074,.062,'踢开汽水罐','junk'],
    ball:    [.166,.166,.166,.095,'拨动弹力球','junk'],
    apple:   [.088,.088,.088,.142,'拨动苹果','junk'],
    orange:  [.084,.084,.084,.106,'拨动橘子','junk'],
    carton:  [.374,.316,.302,.74,'推开纸箱','boxes'],
    bottle:  [.083,.253,.083,.32,'推倒玻璃瓶','glass'],
    bucket:  [.244,.257,.244,.41,'碰倒水桶','bin'],
    crate:   [.57,.39,.421,1.42,'推开木箱','crate'],
    drum:    [.404,.62,.404,1.92,'滚动油桶','barrel'],
    cone:    [.29,.452,.29,.46,'推倒路锥','fixture'],
    trolley: [.62,.69,.412,2.43,'推行手推车','boxes'],
    shopping:[.62,.69,.412,1.86,'推行购物车','boxes']
  };
  const wheeled=o=>o.kind==='trolley'||o.kind==='shopping';
  let sequence=1,serial=0,anchor=null,dirty=true,lastUpdate=-10,checkAt=0;
  let active=[],bounds=[],lastPose=0,lastScope='',effectScope='',lastFeedback=-10;
  function current(){return WRECK3.layer();}
  function ground(){
    return G.inBuilding ? CITYGAME.floorBaseY() : G.floor ? FLOOR1_Y :
      BAYRAIL.active()?BAYRAIL.height()||0:rat.deck?.y??rat.siteY??CITYGAME.ratGroundY()??0;
  }
  function layerHeight(){return G.inBuilding?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:0;}
  function own(o,i,j){
    // Thin room panels carry the same tile coordinates as their grid walls.
    if(o?.ranges && Number.isInteger(o.tx) && Number.isInteger(o.tz))return own(null,o.tx,o.tz);
    if(!o){
      const n=-(1+(i+96)+(j+96)*2048);
      owners.set(n,{wall:true,i,j});return n;
    }
    if(!o.family&&!o.breakable&&!o.__act)return 0;
    if(!seen.has(o))seen.set(o,++sequence);
    const id=seen.get(o);owners.set(id,o);return id;
  }
  function spawn(key,kind,x,y,z,scope=current(),base=y){
    if(keys.has(key)||!Number.isFinite(x+y+z))return;
    const [w,h,d,mass,action,type]=conf[kind];
    const o={id:++sequence,kind,action,type,family:'loose',jolt:true,wreckKey:'loose/'+key,_spawnKey:key,
      scope,x,y:y+h/2+.004,z,base,size:[w,h,d],mass,rotation:[0,0,0,1],
      velocity:[0,0,0],spin:[0,0,0],awake:false,charged:0,hit:-10};
    keys.add(key);objects.set(o.id,o);
    if(!byScope.has(scope))byScope.set(scope,new Set());
    byScope.get(scope).add(o);
    dirty=true;
    return o;
  }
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
  function nearProps(x,base,z,radius,scope=current()){
    const result=[];
    for(const o of byScope.get(scope)||[]){
      if(o.broken||Math.abs(o.base-base)>1.08||o.y-base>1.38)continue;
      const dx=o.x-x,dz=o.z-z,r=radius+Math.max(o.size[0],o.size[2])*.5;
      if(dx*dx+dz*dz<=r*r)result.push(o);
    }
    return result;
  }
  function seed(){
    // The fruit that the interaction prompt refers to can roll off the tray.
    spawn('coffee-apple','apple',20.953,.422,15.485,'street',0);
    spawn('coffee-orange','orange',21.044,.422,15.506,'street',0);
    spawn('home-ball','ball',23.32,.016,15.08,'street');
    spawn('home-can','can',20.03,.012,16.06,'street');
    spawn('kitchen-bottle','bottle',25.32,.012,8.68,'street');
    spawn('sink-bucket','bucket',12.61,.012,14.53,'street');
    // Leave the two gate openings clear. Parcels and bottles rest on actual
    // support surfaces, so a shove can knock them off without a scripted fall.
    spawn('porch-cart','trolley',26.99,.017,21.1,'street');
    spawn('porch-parcel','carton',27.04,.177,21.1,'street',.017);
    spawn('porch-crate','crate',18.23,.015,20.57,'street');
    spawn('porch-bottle','bottle',18.34,.416,20.57,'street',.015);
    spawn('porch-can','can',18.15,.416,20.49,'street',.015);
    spawn('porch-bucket','bucket',20.34,.014,20.55,'street');
    spawn('yard-drum','drum',14.39,.015,20.64,'street');
    spawn('yard-drum2','drum',16.47,.015,20.57,'street');
    for(const [id,kind,u,v] of [['cone1','cone',22.2,57.5],['cone2','cone',54.2,57.5],
       ['crate','crate',121.9,55.6],['cart','trolley',34.7,53]]){
      const [x,z]=TIDE_SITE.world(u,v);
      spawn('apron-'+id,kind,x,.035,z,'street');
    }
    spawn('attic-parcel','carton',11.5,3.202,9.4,'attic');
  }
  function airportLoose(key,kind,source=null){
    const plan=CITYGAME.current()?.plan,tag='airport/'+key;
    if(!plan?.airport||keys.has(tag))return false;
    let x,z;
    if(source){
      if(!CITYDAMAGE.releaseCart(source))return false;
      x=source.x+source.w/2;z=source.y+source.h/2;
    }else{
      // Drop luggage beside the passenger, clear of the moving belt and walls.
      const u=rat.x/TILE,v=rat.y/TILE;
      for(let i=0;i<18;i++){
        const a=rat.ang+Math.PI*i/9;
        const tx=u+Math.cos(a)*.74,tz=v+Math.sin(a)*.74;
        if(isBlockedAt(tx*TILE,tz*TILE,12)||CONTACT3.nearOwners(tx,0,tz,.26,.48).size)continue;
        x=tx;z=tz;break;
      }
      if(x==null)return false;
    }
    const item=spawn(tag,kind,x,CITYGAME.floorBaseY()+.025,z);
    if(item&&kind==='trolley'){item.airportCart=true;item.action='推行李车';}
    return !!item;
  }
  function furnish(x,z,base,scope){
    if(rat.deck||BAYRAIL.active()||rat.stairway||G.inBuilding?.riding||G.floor)return;
    const plan=CITYGAME.current()?.plan;
    if(plan?.airport)return;
    if(plan){
      const tag=scope+'/loose';
      if(keys.has(tag))return;
      if(G.inBuilding?.building.complex&&!plan.newBay){
        const viable=(MAP[0].free||[]).filter(p=>Math.hypot(p.x+.5-x,p.y+.5-z)>1.7 &&
        p.x>plan.x0+1 && p.y>plan.y0+1 && p.x<plan.x0+plan.w-2 && p.y<plan.y0+plan.h-2);
        // Select a straight stretch of shop aisle with clear space behind the handle.
        const lanes=viable.filter(p=>{
          for(let dx=-1;dx<=2;dx++){
            const px=p.x+.5+dx,pz=p.y+.5;
            if(isBlockedAt(px*TILE,pz*TILE,15)||CONTACT3.nearOwners(px,0,pz,.35,.72).size)return false;
          }
          return true;
        });
        if(lanes.length){
          const p=lanes.sort((a,b)=>Math.hypot(x-a.x,z-a.y)-Math.hypot(x-b.x,z-b.y))[0];
          spawn(tag,'shopping',p.x+.5,base+.02,p.y+.5);
          spawn(tag+'/box','carton',p.x+1.52,base+.02,p.y+.5);
          spawn(tag+'/ball','ball',p.x+2.22,base+.02,p.y+.54);
          return;
        }
      }
      // Place once per floor, with room for both landing approaches. The
      // service areas have heavier cargo, living spaces mostly small clutter.
      const options=plan.newBay&&plan.level===1?['carton','bottle','carton']:
        G.inBuilding?.building.complex&&!(plan.newBay&&plan.level>=5)?['shopping','carton','ball']:({
        office:['carton','can','bottle'],restaurant:['bottle','bucket','orange'],
        hotel:['trolley','carton','bucket'],retail:['trolley','crate','carton'],
        industrial:['drum','crate','drum','bucket'],mechanical:['drum','bucket','crate'],
        parking:['cone','drum','cone'],gym:['ball','bottle'],lobby:['bucket','carton'],
        school:['ball','can'],apartment:['can','apple','bucket']
      })[plan.program]||['can','carton'];
      const free=MAP[0].free||[],count=Math.min(options.length,1+Math.floor(free.length/24));
      const reserved=[plan.stairs,plan.elevator,plan.exit].filter(Boolean);
      const occupied=[];
      for(let i=0;i<free.length&&occupied.length<count;i++){
        const p=free[(i+plan.level*17)%free.length],u=p.x+.5,v=p.y+.5;
        // Keep loose stock in the retail aisles, off the garage crossing,
        // commercial lift landing and the two rail connections.
        if(plan.newBay&&(plan.level<2&&(v<218||v>221||u>617)||
            v>=228&&u>=621&&u<=631||plan.level>=5&&u>613&&u<626||plan.bayPoints.some(a=>
              Math.hypot(plan.x0+a.gx-u,plan.y0+a.gz-v)<1.85)))continue;
        if(p.x<=plan.x0||p.y<=plan.y0||p.x>=plan.x0+plan.w-1||p.y>=plan.y0+plan.h-1||
           Math.hypot(u-x,v-z)<1.7||reserved.some(s=>Math.abs(u-s.x)<(s.w||1)*.5+.66&&
           Math.abs(v-s.y)<(s.h||1)*.5+1.45)||occupied.some(q=>Math.hypot(q.x-u,q.z-v)<1.56))continue;
        const n=occupied.length,kind=options[n],r=Math.hypot(conf[kind][0],conf[kind][2])*.5+.06;
        if(CONTACT3.blocked(u*TILE,v*TILE,r*TILE,0,conf[kind][1]+.04)||
           CONTACT3.nearOwners(u,0,v,r,conf[kind][1]).size)continue;
        occupied.push(spawn(tag+'/'+n,kind,u,base+.02,v));
      }
      keys.add(tag);
      return;
    }
    if(x<99&&z<94)return;
    // Props are paired with appropriate existing façades. No random spawn
    // on a carriageway, a stair, a station entrance or a pedestrian crossing.
    for(const b of CITY3D.allBuildings){
      const e=b.entrance;
      if(!e||b.airport||Math.abs(x-e.x)>18||Math.abs(z-e.y)>18||CITYBREACH.ruined(b.id))continue;
      const tag='street/'+b.id;
      if(keys.has(tag))continue;
      const pick=hash(b.x0,b.y0);
      const freight=['warehouse','factory','industrial','parking'].includes(b.kind);
      const foodAlley=!freight && (b.use==='restaurant'||b.district==='commercial'||b.kind==='shop') && pick<.36;
      if(!freight&&!foodAlley&&pick>.65)continue;
      const kind=(freight||foodAlley)?'drum':b.complex?'shopping':['can','bottle','carton','bucket','cone','trolley'][Math.floor(pick*9)%6];
      const horizontal=e.y<=b.y0||e.y>=b.y1;
      const side=pick>.23?1:-1;
      for(const off of [2.7,-2.65,3.65]){
        const px=e.x+.5+(horizontal?side*off:(e.x<=b.x0?-1.12:1.12));
        const pz=e.y+.5+(horizontal?(e.y<=b.y0?-1.12:1.12):side*off);
        const i=Math.floor(px),j=Math.floor(pz);
        if(typeof newBayRoads!=='undefined'&&newBayRoads.site(px,pz))continue;
        if(!['y','c','a','g','z','x'].includes(MAP[0].grid[j]?.[i])||STREET_SPACE.clearway(i,j))continue;
        if(isBlockedAt(px*TILE,pz*TILE,16)||CONTACT3.nearOwners(px,0,pz,.46,.9).size)continue;
        if(nearProps(px,0,pz,2.8,scope).length)continue;
        spawn(tag,kind,px,CONTACT3.heightAt(px,pz)+.01,pz);break;
      }
    }
    // 地铁站入口侧旁与枢纽广场补充可踢动的滚动油桶，方便玩家引爆车流或车站结构
    for(const st of CITY3D.stations||[]){
      const e=st.entrance;
      if(!e||st.id==='marina'||st._entryRuined||Math.abs(x-e.x)>18||Math.abs(z-e.y)>18)continue;
      const tag='station-drum/'+st.id;
      if(keys.has(tag))continue;
      const pick=hash(e.x*13,e.y*17);
      const side=pick>.5?1:-1;
      for(const [ox,oz] of [[side*3.6,1.2],[-side*3.6,1.2],[side*3.6,-1.4],[1.4,side*3.6]]){
        const px=e.x+.5+ox,pz=e.y+.5+oz;
        const i=Math.floor(px),j=Math.floor(pz);
        if(typeof newBayRoads!=='undefined'&&newBayRoads.site(px,pz))continue;
        if(!['y','c','a','g','z','x'].includes(MAP[0].grid[j]?.[i])||STREET_SPACE.clearway(i,j))continue;
        if(isBlockedAt(px*TILE,pz*TILE,16)||CONTACT3.nearOwners(px,0,pz,.46,.9).size)continue;
        if(nearProps(px,0,pz,2.6,scope).length)continue;
        spawn(tag,'drum',px,CONTACT3.heightAt(px,pz)+.01,pz);break;
      }
    }
  }
  function reset(){
    for(const it of launched.values())it.jolt=false;
    objects.clear();byScope.clear();launched.clear();keys.clear();owners.clear();
    effects.length=pushes.length=removed.length=active.length=bounds.length=0;
    anchor=null;dirty=true;lastUpdate=-10;checkAt=0;lastScope='';lastFeedback=-10;lastPose=0;
    serial++;seed();
  }
  function launch(it){
    if(it.dead || Math.hypot(it.x-rat.x/TILE,it.z-rat.y/TILE)>14)return;
    const id=++sequence;
    it.jolt=id;it.joltScope=current();it.charged=it.o?.thrown?.fromRat?G.t+3.5:0;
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
    window.TideFire?.douse(p.x,p.base,p.z,2.25,p.scope);
    AU.playEvent('splat',{x:p.x*TILE,y:p.z*TILE});
  }
  function destroy(o){
    removed.push(o.id);objects.delete(o.id);byScope.get(o.scope)?.delete(o);
    if(o._spawnKey && (o._spawnKey.startsWith('eco/') || o._spawnKey.startsWith('ws/'))) keys.delete(o._spawnKey);
    o.broken=true;dirty=true;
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
    if(!o||o.broken||scopeMismatch(o)||Math.hypot(o.x-rat.x/TILE,o.z-rat.y/TILE)>1.8)return;
    if(dash){
      if(G.t-(o.dashHit??-10)<.36)return;
      o.dashHit=G.t;
    }
    const dx=o.x-rat.x/TILE,dz=o.z-rat.y/TILE;
    const a=Math.hypot(dx,dz)>.03?Math.atan2(dz,dx):rat.ang;
    if(G.t-(o.pushed??-10)<.28)return;
    o.pushed=G.t;startPush(o);questTick('kick');
    const power=(({rat:1,capybara:o.mass>1?1.52:1.22,hamster:.87})[rat.hero]||1)*(dash?1.43:1);
    const cart=wheeled(o),drum=o.kind==='drum';
    const speed=power*(cart?4.7:drum?3.18:o.mass>.6?3.64:5.2);
    impulse(o,Math.cos(a)*speed,cart?.03:drum?.32:o.mass>.6?.89:1.59,
      Math.sin(a)*speed,cart?.04:drum?6.5:5.1);
    AU.playEvent(o.kind==='bottle'?'clank':'hit',{what:o.kind,x:o.x*TILE,y:o.z*TILE,gain:.44});
    addNoise(o.mass>.5?9:5,o.x*TILE,o.z*TILE);
    G.shake=Math.max(G.shake||0,.13);G.shakeT=.063;
  }
  function scopeMismatch(o){return o.scope!==current()||rat.deck||rat.stairway||G.inBuilding?.riding;}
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
      if(o.broken||scopeMismatch(o)||o.awake&&Math.hypot(...o.velocity)>1.3||o.y-ground()>.44)continue;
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
  // Project cargo's three body axes into the same 2D contact space the
  // characters use. Tipped drums lie low, and the cart turns with its handle.
  function footprint(o,base){
    const [x,y,z,w]=o.rotation,[width,height,depth]=o.size;
    const a=width*.5,b=height*.5,d=depth*.5;
    const ux=a*(1-2*(y*y+z*z)),uy=a*2*(x*y+z*w),uz=a*2*(x*z-y*w);
    const vx=b*2*(x*y-z*w),vy=b*(1-2*(x*x+z*z)),vz=b*2*(y*z+x*w);
    const wx=d*2*(x*z+y*w),wy=d*2*(y*z-x*w),wz=d*(1-2*(x*x+y*y));
    const disc=o.kind==='drum'&&Math.abs(vy)>.98*b;
    const u=ux*ux+uz*uz,v=vx*vx+vz*vz,t=wx*wx+wz*wz;
    const norm=Math.sqrt(Math.max(u,v,t));
    const c=(u>=v&&u>=t?ux:v>=t?vx:wx)/norm,s=-(u>=v&&u>=t?uz:v>=t?vz:wz)/norm;
    const hw=disc?a:Math.abs(ux*c-uz*s)+Math.abs(vx*c-vz*s)+Math.abs(wx*c-wz*s);
    const hd=disc?a:Math.abs(ux*s+uz*c)+Math.abs(vx*s+vz*c)+Math.abs(wx*s+wz*c);
    const h=Math.abs(uy)+Math.abs(vy)+Math.abs(wy),mid=o.y-base;
    const rx=disc?a:Math.abs(hw*c)+Math.abs(hd*s),rz=disc?a:Math.abs(hw*s)+Math.abs(hd*c);
    return {kinetic:true,owner:o,x:o.x,z:o.z,hw,hd,low:mid-h,high:mid+h,c,s,disc,rx,rz};
  }
  function colliders(list,x0,z0,x1,z1,lo,hi){
    if(!bounds.length || lastScope!==current())return;
    for(const b of bounds)if(!b.owner.broken&&b.x+b.rx>=x0&&b.z+b.rz>=z0&&b.x-b.rx<=x1&&b.z-b.rz<=z1&&b.high>lo&&b.low<hi)list.push(b);
  }
  function propMass(it){
    return clamp(it.half.x*it.half.y*it.half.z*28,.2,7.5);
  }
  function stress(o,fromRat){
    // Light shells burst while airborne. Heavier loads split on their first
    // hard contact, with a deadline in case they leave the Jolt island.
    const contact=['bottle','bucket','crate','trolley','shopping','cone'].includes(o.kind);
    const at=G.t+(contact?1.43:.15+(o.id%6)*.028);
    if(o.fracture)o.fracture.fromRat ||= fromRat;
    else o.fracture={at,contact,fromRat};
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
    if(Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)>30)return;
    if(scope!==effectScope){effects.length=0;effectScope=scope;}
    if(effects.length>=120){
      if(!priorityFx(kind))return;
      let expendable=effects.findIndex(e=>e[0].startsWith('dent_'));
      if(expendable<0)expendable=effects.findIndex(e=>!priorityFx(e[0]));
      if(expendable<0)return;
      effects.splice(expendable,1);
    }
    const row=[kind,p.x,y,p.z,base,n,power,p.dx||0,p.dz||0];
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
    emit('panel_'+mat,{...p,y:p.base+Math.max(.22,h*.53)},Math.min(10,Math.ceil(h*3.5)),Math.max(.42,h));
  }
  function collapse(b){
    let x=clamp(rat.x/TILE,b.x0+.5,b.x1+.5),z=clamp(rat.y/TILE,b.y0+.5,b.y1+.5);
    if(b.airport&&!TIDE_FRAME.inside())[x,z]=[rat.x/TILE,rat.y/TILE];
    emit('collapse',{x,y:Math.min(10,b.height||5),z,base:0,scope:'street'},28,Math.min(11,b.w||5));
  }
  function wear(o,speed,impulse,groundHit){
    if(o.family!=='loose'||o.broken||o.fracture||o.kind==='ball'||G.t-o.hit<.16)return;
    let damage=0;
    if(o.kind==='bottle'&&speed>2.9&&impulse>.33)damage=2;
    else if(o.kind==='drum'&&speed>4.1&&impulse>6.5)damage=impulse>9?4:2;
    else if(impulse>(groundHit?5:3.5))damage=impulse>7?2:1;
    if(!damage)return;
    o.hit=G.t;
    CITYDAMAGE.damage(o,damage,!!o.secondary,true);
  }
  function relay(o){
    if(o.charged>G.t)return;
    o.charged=G.t+2.15;o.secondary=true;
  }
  function receive(frames,contacts,scope){
    if(lastScope!==scope||scope!==current())return;
    for(const a of frames){
      const id=a[0],o=objects.get(id),it=launched.get(id);
      if(o){
        [o.x,o.y,o.z]=a.slice(1,4);o.rotation=a.slice(4,8);o.velocity=a.slice(8,11);o.spin=a.slice(11,14);o.awake=!a[14];
        if(o.kind==='bucket'&&1-2*(a[4]*a[4]+a[6]*a[6])<.47)spill(o);
      }else if(it&&!it.dead){
        it.x=a[1];it.y=a[2];it.z=a[3];it.q.set(a[4],a[5],a[6],a[7]);
        it.vx=a[8];it.vy=a[9];it.vz=a[10];
        it.wx=a[11];it.wy=a[12];it.wz=a[13];
        it.landed=!!a[14];if(it.o?.thrown)it.o.thrown.landed=it.landed;
      }
    }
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
        AU.playEvent(evt,{x:px*TILE,y:pz*TILE,gain:clamp(speed*.065,.09,.52),what:'box'});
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
    if(G.t>=checkAt){furnish(x,z,base,scope);checkAt=G.t+.67;}
    active=[];bounds=[];
    const dynamic=[];
    for(const o of byScope.get(scope)||[]){
      // A high arc doesn't change floors. Keep simulating until it falls.
      if(o.broken||fracture(o)||Math.hypot(o.x-x,o.z-z)>(o.awake?16:12)||Math.abs(o.base-base)>1.25)continue;
      active.push(o);
      const [w,ht,d]=o.size;
      dynamic.push([o.id,o.kind,o.x,o.y,o.z,w,ht,d,o.mass,...o.rotation,...o.velocity,...o.spin,!!o.poured]);
      if(o.mass>=.58){
        const b=footprint(o,layerHeight());
        footprints.set(o,b);
        bounds.push(b);
      }
      const distance=Math.hypot(o.x-x,o.z-z);
      if(!TIDE_RUNAWAY.active()&&!G.inHole&&!G.inPipe&&!G.fall&&distance<h.front+Math.min(.23,w*.55)+.09&&Math.hypot(rat.vx,rat.vy)>14&&o.y<base+h.height+.11){
        if(rat.dashT>0)kick(o,true);
        if(!(o.charged>G.t)){startPush(o);questTick('kick');o.charged=G.t+1.2;o.secondary=false;}
      }
    }
    for(const [id,it] of launched){
      if(it.dead){detach(it);continue;}
      if(it.joltScope!==scope||Math.hypot(it.x-x,it.z-z)>15||Math.abs(it.baseY-base)>1.25){
        detach(it);it.landed=false;continue;
      }
      const half=it.half;
      dynamic.push([id,'prop',it.x,it.y,it.z,half.x*2,half.y*2,half.z*2,propMass(it),
        it.q.x,it.q.y,it.q.z,it.q.w,it.vx,it.vy,it.vz,it.wx,it.wy,it.wz]);
    }
    const msg={serial,scope,base,burrow:!!(G.inHole||G.inPipe||G.fall||TIDE_RUNAWAY.active()||CONTACT3.inCover()),player:[x,z,rat.ang,h.height,h.waist,h.head,h.hip],dynamic,
      effects:effects.splice(0),pushes:pushes.splice(0),removed:removed.splice(0),fires:TIDE_WRECKAGE.burning(TideFire.nearby()),
      wind:[G.weather?.wind?.x||0,G.weather?.wind?.y||0],wet:DAY3.view.wet,
      hitStop:!!(typeof G!=='undefined'&&G.hitStop>0.015),
      moving:!!(G.inBuilding?.riding||rat.stairway||Tide.railState()?.mode==='train')};
    const needsScene=dynamic.length||msg.effects.length||G.t<lastPose;
    if(msg.effects.length)lastPose=G.t+4;
    if(needsScene){
      const changed=!anchor||anchor.movers.length!==dynamic.length||
        dynamic.some((d,i)=>{
          const m=anchor.movers[i];
          return d[0]!==m[4]||Math.hypot(m[0]-d[2],m[1]-d[4])>1.52;
        });
      if(dirty||changed||Math.hypot(x-anchor.x,z-anchor.z)>1.42||Math.abs(base-anchor.y)>.16||G.t-lastUpdate>.48){
        let radius=6.4;
        const movers=dynamic.map(a=>{
          const nx=a[2]+a[13]*.38,nz=a[4]+a[15]*.38;
          radius=Math.max(radius,Math.hypot(a[2]-x,a[4]-z)+3.2,Math.hypot(nx-x,nz-z)+1.5);
          return [a[2],a[4],nx,nz,a[0]];
        });
        anchor={x,z,y:base,movers};owners.clear();lastUpdate=G.t;
        msg.solids=CONTACT3.physicalScene(x,z,Math.min(16,radius),base,own,movers);dirty=false;
      }
    }
    return msg;
  }
  return {hasTargets:()=>active.some(o=>!o.broken&&!scopeMismatch(o)),spawn,airportLoose,ejectFromBreach,reset,emit,launch,detach,colliders,kick,knockLoose,impulse,target,receive,snapshot,destroy,dent,collapse,breakParts,nearProps,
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
window.TideDynamics=TideDynamics;
