// 地面机关共用一个当前楼层。逻辑坐标使用模拟像素，模型使用米。
// 污物的派生物共享原始来源且不再传播，不独立扣料、计费或推进排便任务。
const Pranks=(()=>{
  'use strict';
  const P=Math.PI, T=TILE, px=(x,y)=>({x:x*T,y:y*T});
  const place=o=>px(o.seatX??o.x+(o.w||1)/2,o.seatZ??o.y+(o.h||1)/2);
  const step=(o,a,d)=>({x:o.x+Math.cos(a)*d,y:o.y+Math.sin(a)*d});
  const visible=(a,b,ignore)=>CONTACT3.ready?CONTACT3.sight(a.x,a.y,b.x,b.y,ignore):lineOfSight(a.x,a.y,b.x,b.y);
  const open=(a,r=10)=>CONTACT3.ready?!CONTACT3.blocked(a.x,a.y,r,G.floor,.55):!isBlockedAt(a.x,a.y,r);
  const {gap,now,local,available:allowed}=StreetScene;
  const tell=(o,s)=>addText(o.x,o.y-32,s,'#ffe192',15);
  const sound=(o,id='click')=>AU.emit(id,{x:o.x,y:o.y,gain:.53});
  const announce=(kind,data={})=>Comedy.emit(kind,data);
  const ink=0x273343,white=0xfff1d3,teal=0x1d8c91,saffron=0xffb831,berry=0xc74657,brown=0x6d391e;

  const state={};
  const {addFX:fx,updateFX:tickFX,clear:clearFX}=temporaryModels(()=>state.world.root,88);
  // 每种模型只烘焙一次。活动房间只保留短时演出和仍有用的物件。
  const model=MeshKit.models('潮湾 · ',{sides:16,width:10,height:7,mount:m=>state.world.root.add(m)});
  function diningSeat(){
    const seat=LivingModels.mesh('ashChair');
    state.world.root.add(seat);
    return seat;
  }
  function position(m,o,h=0,a=0){
    m.position.set(o.x/T,h,o.y/T);m.rotation.y=-a;
    return m;
  }
  // 只在已连通的净空里摆体验装置，不覆盖原有出入口、楼梯、电梯或中庭。
  function lane(length,prefer,r=.37){
    const p=state.world.plan,free=MAP[0].free,ends=[p.spawn,p.elevator?.approach,p.stairs?.approach].filter(Boolean);
    let best,score=Infinity;
    for(const tile of free){
      const x=tile.x-p.x0,y=tile.y-p.y0;
      if(x<0||y<0||x>=p.w||y>=p.h)continue;
      const c=px(tile.x+.5,tile.y+.5);
      if(ends.some(q=>gap(q,c)<1.5*T)||state.world.devices.some(q=>gap(q,c)<1.74*T))continue;
      for(const a of length?[0,P/2]:[0]){
        const rank=gap(c,prefer);
        if(rank>=score)continue;
        let ok=true;
        for(let i=-length/2;i<length/2+.2;i+=.45){
          const q=step(c,a,i*T);
          if(!open(q,r*T)||ends.some(e=>gap(e,q)<1.13*T)){ok=false;break;}
        }
        if(ok){best={...c,a};score=rank;}
      }
    }
    return best;
  }
  function add(key,q,label,m,height=0){
    if(!q)return;
    const item={...q,key,label,m};
    if(m)position(m,item,height,item.a||0);
    state.world.devices.push(item);
    return item;
  }
  function coordinates(b,q){
    const x=(q.x-b.x)/T,z=(q.y-b.y)/T,c=Math.cos(b.a),s=Math.sin(b.a);
    return [x*c+z*s,z*c-x*s];
  }
  function once(id){
    const key=state.world.key+'/'+id;
    if(state.panels.has(key))return false;
    state.panels.add(key);return true;
  }
  function scatter(o,count,a=rat.ang+P){
    for(let i=0;i<count;i++){
      const angle=a+(i-(count-1)/2)*.51;
      const q=step(o,angle,T*(.55+i%3*.28));
      if(!open(q,6)||!visible(o,q)){q.x=o.x;q.y=o.y;}
      if(!open(q,4)||!visible(rat,q))continue;
      ItemStore.dropFood({...q,floor:G.floor,type:['cheese','milk','rice','coffee','fish'][i%5],
        seed:now()+i});
    }
  }
  const tools={P, T, add, allowed, announce, berry, brown, coordinates, fx, gap, ink, lane, local, model, now,
    diningSeat, moveRoomFurniture, once, open, place, position, px, saffron, scatter, sound, state, step, teal, tell, visible, white,
    CITYDAMAGE, CITYGAME, CONTACT3, Capture, Evidence, Mischief, Stains, addNoise, bookIncident,
    npcDropFood, npcPanic, npcStartle};
  const {soil, print, isMallHub, enterMall, exitMall, cleaner, sweep, sprayWall}=prankStains(tools);
  const {walkway, oldBelt, beltTick}=prankConveyors(tools);
  const {vend, dispense, officeChair, endChair, roll}=prankEquipment(tools);
  const {revolving, spin, shopping, cartTick}=prankRides(tools);
  const {copier, photos, frame, hotel, evacuate}=prankHotel(tools);

  function clear(){
    if(!state.world)return;
    endChair();
    if(state.world.robot)state.world.robot.ride=null;
    for(const a of state.world.lifted)a.prankLift=0;
    rat.prankLift=0;
    for(const load of state.world.belt?.loads||[]){
      load.p.prankLift=0;
      if(load.under&&load.p.fresh>0)load.p.grip=load.grip;
    }
    state.world.root.parent?.remove(state.world.root);
    clearFX();
    state.world=null;
  }
  function reset(){
    clear();state.run=G.pursuit;state.used=new WeakSet();state.dirty=new WeakMap();state.panels=new Set();
    state.fan=null;
  }
  function build(){
    clear();
    const b=G.inBuilding?.building,p=G.inBuilding?CITYGAME.current()?.plan:null;
    const root=new THREE.Group();root.name='潮湾现场';
    if(R3.scene)R3.scene.add(root);
    root.position.y=p?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:0;
    state.world={root,key:(b?.id||'home')+'/'+(p?.level??G.floor),building:b,plan:p,map:MAP[G.floor],floor:G.floor,
      devices:[],dispensers:[],landings:[],lifted:new Set()};
    if(!p||!b||p.airport||!p.objs||!p.spawn||!MAP[0].free?.length)return;
    const center=px(p.x0+p.w/2,p.y0+p.h/2);
    const preference=(x,z)=>px(p.x0+p.w*x,p.y0+p.h*z);
    if(p.work?.type==='desks'||p.work?.type==='archive')copier(lane(0,preference(.29,.64)));
    if(b.kind==='hotel'||b.use==='hotel')hotel(p,center);
    if(p.program==='gym'){
      const equipment=p.objs.find(o=>!o.broken&&o.kind==='treadmill');
      state.world.gym=walkway(lane(2,equipment?place(equipment):center)||lane(1.3,center),true);
    }
    // New Bay already has real stairs and a service lift. Never generate a
    // second revolving door, moving walkway or cart at their landings.
    if(p.newBay||!isMallHub(b))return;
    state.world.belt=walkway(lane(3.6,preference(.45,.19)),false);
    if(!p.level){
      state.world.door=revolving(lane(0,p.spawn,.89));
      if(state.world.door)state.world.door.cool=0;
    }
    if(p.program==='retail'||!p.level){
      state.world.cart=shopping(lane(3.6,preference(.41,.83)));
      if(state.world.cart)state.world.cart.goods=p.objs.filter(o=>['shelf','counter','boxes'].includes(o.kind));
    }
  }
  function sameFloor(){
    if(!state.world||state.world.map!==MAP[G.floor]||state.world.floor!==G.floor||state.world.building!==G.inBuilding?.building)return false;
    return !G.inBuilding||state.world.plan===CITYGAME.current()?.plan&&state.world.plan?.level===G.inBuilding.level;
  }
  function ready(){
    if(!G.pursuit||!G3.started||G.over||!G.running)return false;
    if(G.pursuit!==state.run||!state.dirty)reset();
    if(!sameFloor())build();
    return true;
  }
  function emit(kind,{n,p,it,o}={}){
    if(kind==='reset'){reset();return;}
    if(!['shoe','mop','fan','drop','impact'].includes(kind)||!G.pursuit||!G3.started||G.over)return;
    if(G.pursuit!==state.run||!state.dirty)reset();
    if(kind==='shoe'||kind==='mop'){soil(n,p,kind==='mop');return;}
    if(kind==='fan'){state.fan={it,end:now()+7};return;}
    if(!ready()||rat.deck||rat.stairway||G.inBuilding?.riding||BAYRAIL.active())return;
    if(kind==='impact'){
      if(['vending','vendingIndoor','vendingMachine'].includes(o?.type||o?.kind))vend(o);
      if(o?.kind==='chair'&&o.desk!=null)officeChair(o);
      return;
    }
    if(!local(p)||p.trail||p.leak||!p.fromRat)return;
    sprayWall(p);
    const b=state.world.buffet;
    if(b&&gap(b,p)<1.88*T&&visible(p,b,b.table))evacuate(b,p);
  }
  function offer(){
    if(!sameFloor()||state.run!==G.pursuit||!allowed()||!state.world.root.visible)return null;
    // 下车永远取鼠的当前位置，即使车篮刚顶到墙角、相机看不到车把。
    if(state.world.cart?.rider)return {kind:'prank',ref:state.world.cart,x:rat.x,y:rat.y,label:'跳下购物车',
      r:T,rider:true,anchor:{x:rat.x/T,z:rat.y/T,height:.62,r:.48,base:state.world.root.position.y}};
    let best=null,d=1.34*T;
    for(const b of state.world.devices){
      if(!b.label||b.table?.broken||b.coolUse>now())continue;
      const q=b.table?step(b,Math.atan2(rat.y-b.y,rat.x-b.x),Math.min(.85*T,gap(rat,b)*.9)):b;
      const dist=gap(q,rat);
      if(dist>d||!visible(rat,q,b.table))continue;
      best={kind:'prank',ref:b,x:q.x,y:q.y,label:b.label,r:1.34*T,
        anchor:{x:b.x/T,z:b.y/T,h:1.3,height:1.08,r:.55,base:state.world.root.position.y}};
      d=dist;
    }
    return best;
  }
  function use(t){
    const b=t?.ref;
    if(!ready()||!allowed()||!state.world.devices.includes(b))return false;
    if(b===state.world.cart&&b.rider){
      b.rider=false;rat.prankLift=0;b.coolUse=now()+.23;sound(b,'turn');return true;
    }
    if(b.coolUse>now()||
      gap(t,rat)>1.41*T||!visible(rat,t,b.table)||b.table?.broken)return false;
    b.coolUse=now()+.38;
    switch(b.key){
      case 'copy':photos(b);b.coolUse=now()+6;break;
      case 'wedding':photos(b,true);b.coolUse=now()+7;b.next=now()+12;break;
      case 'buffet':evacuate(b);break;
      case 'gym':
        b.on=now()+12;b.pair=false;
        tell(b,'向前跑，侧身下机');sound(b,'turn');addNoise(13,b.x,b.y);break;
      case 'door':b.boost=now()+3;addNoise(13,b.x,b.y);sound(b,'turn');break;
      case 'belt':b.dir=-b.dir;sound(b,'turn');break;
      case 'cart':
        CONTACT3.move(rat,b.x-rat.x,b.y-rat.y,11);
        if(gap(b,rat)>.42*T)return false;
        b.rider=true;b.end=now()+4.5;b.speed=4.8;
        rat.ang=b.a;rat.vx=rat.vy=0;
        tell(b,'转向 · 再按交互跳车');
        sound(b,'turn');break;
      default:return false;
    }
    return true;
  }
  function update(dt){
    if(!G3.started||G.over||!G.running){clear();return;}
    if(!ready())return;
    const w=state.world;
    if(dt>0&&!G3.paused&&rat.stairway?.s?.mall)oldBelt();
    w.root.visible=StreetScene.visible();
    rat.prankLift=0;
    for(const a of w.lifted)a.prankLift=0;
    w.lifted.clear();
    if(G3.paused||!w.root.visible||!(dt>0)){
      if(!w.root.visible&&w.cart)w.cart.rider=false;
      return;
    }
    if(w.plan)w.root.position.y=CITYGAME.floorBaseY();
    if(!w.plan&&!G.floor){
      const near=gap(rat,px(HX(18.5),HY(12)))<19*T;
      if(near&&!w.robot)w.robot=cleaner();
      if(w.robot){w.robot.body.visible=near;if(near)sweep(w.robot,dt);}
      const store=SUPERMARKETS[0];
      if(!w.cart&&store){
        const center=px((store.bx0+store.bx1+1)/2,store.by1-1.67);
        if(gap(center,rat)<17*T){
          w.cart=shopping({...center,a:-P/2});
          w.cart.goods=MAP[0].objs.filter(o=>o.kind==='shelf'&&o.x>store.bx0&&o.x<store.bx1&&
            o.y>store.by0&&o.y<store.by1);
        }
      }
    }
    if(w.belt)beltTick(w.belt,dt);
    if(w.gym)beltTick(w.gym,dt);
    if(w.door)spin(w.door,dt);
    if(w.cart)cartTick(w.cart,dt);
    if(w.chair)roll(dt);
    if(w.copy){
      const close=gap(w.copy,rat)<.37*T;
      if(close&&allowed()){
        rat.prankLift=.373;
        if(!w.copy.foot&&!(w.copy.coolUse>now())){
          photos(w.copy);w.copy.coolUse=now()+6;
        }
      }
      w.copy.foot=close;
    }
    if(w.buffet?.table?.broken){
      w.buffet.m.visible=false;w.buffet.label=null;
      for(const n of w.buffet.people||[]){
        if(n && !n.dead && (n.seatMix>0 || n.post?.type==='sit'))npcLoseSeat?.(n,false);
      }
    }
    const b=w.wedding;
    if(b&&gap(rat,b)<.93*T&&(!b.next||b.next<now())&&b.people.some(n=>local(n)&&gap(n,b)<3.3*T)){
      photos(b,true);b.next=now()+12;b.coolUse=now()+5;
    }
    for(const list of [G.npcs,G.owners,G.pursuit.units])for(const n of list)print(n);
    if(rat.dashT>0&&G.floor===0&&allowed()){
      for(const o of CITYACT.nearFixtures(rat.x/T,rat.y/T,.77,!!G.inBuilding)){
        if((o.type==='vending'||o.type==='vendingIndoor')&&visible(rat,{x:o.px,y:o.py},o))vend(o);
      }
      if(w.plan?.work)for(const o of w.plan.objs){
        if(!o.broken&&o.kind==='chair'&&o.desk!=null&&gap(place(o),rat)<T&&visible(rat,place(o),o))officeChair(o);
      }
    }
    if(w.dispensers.length||w.landings.length)dispense();
    tickFX();
  }
  function robot(){
    if(!sameFloor()||G.inBuilding||G.floor||!state.world.root.visible)return null;
    return state.world.robot?.body.visible?state.world.robot:null;
  }
  function chairNpc(){return state.world?.chair?.n||null;}
  return {update,emit,offer,use,robot,chairNpc,enterMall,exitMall,reset,frame};
})();
