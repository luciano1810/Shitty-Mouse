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
  const {soil, print, enterMall, exitMall, cleaner, sweep, sprayWall}=prankStains(tools);
  const {walkway, oldBelt, beltTick}=prankConveyors(tools);
  const {vend, dispense, officeChair, endChair, roll}=prankEquipment(tools);
  const {revolving, spin, shopping, cartTick}=prankRides(tools);
  const {copier, photos, frame, hotel, evacuate}=prankHotel(tools);

  function clear(){
    if(!state.world)return;
    endChair();
    for(const r of state.world.cleaners)r.ride=null;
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
  // 设计楼层已装配完整的设备和人员。只登记互动位置，不能再在过道造一套家具或宾客。
  function skylineDevices(p,b){
    if(p.design.story&&StoryRoutes.reserved(b))return;
    const w=state.world;
    const list=p.slots||p.objs||[];
    const fixtures=type=>list.filter(o=>!o.broken&&!o.seat&&p.design.items[o.skyItem]?.type===type);
    const register=(key,o,label,q=px(o.centerX,o.centerZ))=>
      Object.assign(add(key,q,label,null),{table:o,skyline:true});
    const copier=fixtures('copier')[0];
    if(copier)register('copy',copier,'踩一下复印键');
    const diners=()=>G.npcs.filter(n=>n.skyline===p.skyline&&n.post?.seat?.type==='dine');
    const arch=fixtures('arch')[0];
    if(arch){
      // 中央是蛋糕桌。合影点放在花门前、蛋糕侧面，不挡真实的主桌和席位。
      const q=[-2.28,2.28,-1.87,1.87].map(dx=>px(arch.centerX+dx,arch.centerZ+.93)).find(q=>open(q));
      if(q){
        const spot=w.wedding=register('wedding',arch,'挤进婚礼合照',q);
        Object.defineProperty(spot,'people',{get:diners});
      }
    }
    if(p.program==='restaurant'&&!state.panels.has(w.key+'/撤餐')){
      const tables=fixtures('dine').filter(o=>o.kind==='table');
      const table=tables.find(o=>diners().some(n=>n.post.table===o))||tables[0];
      if(table){
        const spot=w.buffet=register('buffet',table,'掀翻餐桌上的拼盘');
        Object.defineProperty(spot,'people',{get:()=>diners().filter(n=>n.post.table===table)});
      }
    }
    // 每条跑带依附对应的低台碰撞体，宽度、方向、承载高度均来自实物。
    for(const o of fixtures('gym')){
      const slot=o.roomSlot??list.indexOf(o);
      for(const f of p.fittings||[]){
        if(f.slot!==slot||f.d<1.5||f.h>.3)continue;
        const belt=register('gym',o,'启动跑步机',px(f.x,f.z));
        Object.assign(belt,{a:-f.yaw-P/2,length:f.d,width:f.w,top:f.h,steps:[],phase:0,dir:-1,loads:[]});
        (w.skyBelts??=[]).push(belt);
      }
    }
  }
  function build(){
    clear();
    const b=G.inBuilding?.building,p=G.inBuilding?CITYGAME.current()?.plan:null;
    const root=new THREE.Group();root.name='潮湾现场';
    if(R3.scene)R3.scene.add(root);
    root.position.y=WorldManager.layerHeight();
    state.world={root,key:(b?.id||'home')+'/'+(p?.level??G.floor),building:b,plan:p,map:MAP[G.floor],floor:G.floor,
      devices:[],dispensers:[],landings:[],lifted:new Set(),cleaners:[],surveyed:new Set()};
    if(!p||!b||p.airport||!p.objs||!p.spawn||!MAP[0].free?.length)return;
    if(p.skyline)return skylineDevices(p,b);
    const center=px(p.x0+p.w/2,p.y0+p.h/2);
    const preference=(x,z)=>px(p.x0+p.w*x,p.y0+p.h*z);
    if(p.work?.type==='desks'||p.work?.type==='archive'){
      const dock=p.copyStation;
      copier(lane(0,dock?px(dock.x,dock.z):preference(.29,.64)));
    }
    if(b.kind==='hotel'||b.use==='hotel')hotel(p,center);
    if(p.program==='gym'&&!p.practiceCourt){
      const equipment=p.objs.find(o=>!o.broken&&o.kind==='treadmill');
      const origin=p.runningDeck?px(...p.runningDeck):equipment?place(equipment):center;
      state.world.gym=walkway(lane(2,origin)||lane(1.3,origin),true);
    }
    if(hasFittedShops(b)||!isMallHub(b))return;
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
      const q=b.table&&(!b.skyline||b.key!=='wedding')?
        step(b,Math.atan2(rat.y-b.y,rat.x-b.x),Math.min(.85*T,gap(rat,b)*.9)):b;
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
  // A bounded survey of the active room only. Keep every cleaning stripe
  // inside one continuous aisle and away from doors, landings and devices.
  function survey(key,x0,z0,w,h,variant){
    const world=state.world,p=world.plan;
    if(world.surveyed.has(key))return;
    world.surveyed.add(key);
    const avoid=[p?.spawn,p?.stairs?.approach,p?.elevator?.approach,...world.devices].filter(Boolean);
    // 端点之间也要留出两个机身和边刷的宽度，避免不同清扫带在中段交叉。
    function reserved(r,q){
      let a=r.path.at(-1);
      for(const b of r.path){
        if(gap(q,b)<1.75*T)return true;
        const dx=b.x-a.x,dy=b.y-a.y;
        const u=((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy||1);
        if(u>0&&u<1&&Math.hypot(q.x-a.x-u*dx,q.y-a.y-u*dy)<.856*T)return true;
        a=b;
      }
      return false;
    }
    const valid=q=>open(q,.36*T)&&avoid.every(o=>gap(q,o)>1.14*T)&&
      !world.cleaners.some(r=>reserved(r,q));
    let best=0,path;
    const cx=x0+w/2,cz=z0+h/2;
    for(const horizontal of [w>=h,w<h]){
      const depth=horizontal?h:w,len=horizontal?w:h;
      for(let i=0;i<Math.min(12,depth-1);i++){
        const offset=(i%2?-1:1)*Math.ceil(i/2)*.83;
        if(Math.abs(offset)>depth/2-.82)continue;
        let start,last;
        for(let j=-Math.min(6,len/2-.84);j<=Math.min(6,len/2-.84);j+=.32){
          const q=horizontal?px(cx+j,cz+offset):px(cx+offset,cz+j);
          if(!valid(q)||last&&!visible(last,q)){start=last=null;continue;}
          start??=q;last=q;
          const distance=gap(start,q)/T;
          if(distance<2.2||distance<=best)continue;
          best=distance;path=[start,q];
        }
        if(best>=5.4)break;
      }
      if(best>=5.4)break;
    }
    if(!path)return;
    // The original seven-second watchdog covers a maximum of 7.84 m.
    if(best>6.5)path[1]=step(path[0],Math.atan2(path[1].y-path[0].y,path[1].x-path[0].x),6.5*T);
    // A parallel return lane gives a continuous loop where the room allows it.
    for(const dir of [-1,1]){
      const [a,b]=path,side=Math.atan2(b.y-a.y,b.x-a.x)+dir*P/2;
      const c=step(b,side,.79*T),d=step(a,side,.79*T);
      let ok=visible(b,c)&&visible(c,d)&&visible(d,a);
      for(let i=0;ok&&i<=24;i++)ok=valid({x:c.x+(d.x-c.x)*i/24,y:c.y+(d.y-c.y)*i/24});
      if(ok){path.push(c,d);break;}
    }
    world.cleaners.push(cleaner(path,variant));
  }
  function housekeeping(w,dt){
    const p=w.plan;
    if(p){
      if(!w.surveyed.size&&p.spawn&&!p.airport&&p.w>4&&p.h>4&&
         ['apartment','office','retail','hotel','restaurant','club','medical','gym','school','civic','lobby'].includes(p.program)){
        const v=CityMath.hashStr(w.key)>>>0;
        const n=p.w*p.h>=420&&Math.max(p.w,p.h)>=20?2:1;
        const dx=p.w>=p.h?p.w/n:p.w,dz=p.w>=p.h?p.h:p.h/n;
        for(let i=0;i<n;i++)survey('floor'+i,p.x0+(dx<p.w?i*dx:0),p.y0+(dz<p.h?i*dz:0),
          dx,dz,(v+i)%4);
      }
    }else if(!G.floor){
      if(!w.home&&gap(rat,px(HX(18.5),HY(12)))<19*T){
        w.home=cleaner();w.cleaners.push(w.home);
      }
      for(const store of SUPERMARKETS){
        const {bx0,by0,bx1,by1}=store;
        const key=bx0+'/'+by0;
        if(w.surveyed.has(key)||gap(rat,px((bx0+bx1+1)/2,(by0+by1+1)/2))>19*T)continue;
        survey(key,bx0+1,by0+1,bx1-bx0-1,by1-by0-1,3);
      }
    }
    for(const r of w.cleaners){
      r.body.visible=gap(rat,r===w.home?px(HX(18.5),HY(12)):r)<19*T;
      if(r.body.visible)sweep(r,dt);
    }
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
    housekeeping(w,dt);
    if(!w.plan&&!G.floor){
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
    if(w.skyBelts)for(const belt of w.skyBelts)if(!belt.table.broken)beltTick(belt,dt);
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
      if(w.buffet.m)w.buffet.m.visible=false;
      w.buffet.label=null;
      for(const n of w.buffet.people||[]){
        if(n && !n.dead && (n.seatMix>0 || n.post?.type==='sit'))npcLoseSeat?.(n,false);
      }
    }
    const b=w.wedding;
    if(b&&!b.table?.broken&&gap(rat,b)<.93*T&&(!b.next||b.next<now())&&b.people.some(n=>local(n)&&gap(n,b)<3.3*T)){
      photos(b,true);b.next=now()+12;b.coolUse=now()+5;
    }
    for(const list of [G.npcs,G.owners,G.pursuit.units])for(const n of list)print(n);
    if(rat.dashT>0&&G.floor===0&&allowed()){
      for(const o of CITYACT.nearFixtures(rat.x/T,rat.y/T,.77,!!G.inBuilding)){
        if((o.type==='vending'||o.type==='vendingIndoor')&&visible(rat,{x:o.px,y:o.py},o))vend(o);
      }
      if(w.plan?.work||w.plan?.skyline)for(const o of w.plan.objs){
        if(!o.broken&&o.kind==='chair'&&o.desk!=null&&gap(place(o),rat)<T&&visible(rat,place(o),o))officeChair(o);
      }
    }
    if(w.dispensers.length||w.landings.length)dispense();
    tickFX();
  }
  function robot(){
    if(!sameFloor()||!state.world.root.visible)return null;
    let closest=null;
    for(const bot of state.world.cleaners){
      if(!bot.body.visible)continue;
      if(bot.ride)return bot;
      if(!closest||gap(bot,rat)<gap(closest,rat))closest=bot;
    }
    return closest;
  }
  function chairNpc(){return state.world?.chair?.n||null;}
  return {update,emit,offer,use,robot,chairNpc,enterMall,exitMall,reset,frame};
})();
