// 全城流动奇遇 + 天气专属奇遇 + 室内偶遇 + 反派幽默彩蛋（12 个新增随机事件）
// 纯模拟+表现层：复用 RIG / R3 / Comedy / Satire / CL3，绝不破坏原有建筑碰撞。
const WorldEncounters=(()=>{
  'use strict';
  const P=Math.PI, TAU2=Math.PI*2, T=TILE;
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const now=()=>G.t||0;
  const tell=(o,s,c='#ffe192',sz=15)=>typeof addText==='function'&&addText(o.x,o.y-34,s,c,sz);
  const sound=(o,id='click')=>typeof AU!=='undefined'&&AU.playEvent&&AU.playEvent(id,{x:o.x,y:o.y,gain:.6});
  const emitNews=(topic,at)=>Comedy.emit(topic,{at});
  const emitQuote=(key,at)=>Comedy.emit('quote',{key,at});
  const local=o=>o&&o.floor===G.floor&&!o.rail&&o.deckY==null&&!o.dead&&!o.launched;
  const driveway=()=>typeof newBayRoads!=='undefined'&&newBayRoads.inDriveway();
  const allowed=()=>!driveway()&&G.running&&G3.started&&!G.over&&!G3.paused&&!G.inPipe&&!G.inHole&&!G.fall&&
    !G.inBuilding?.riding&&!rat.stairway&&!rat.deck&&!BAYRAIL.active()&&!G3.catchState();
  const groundAt=(x,y)=>{
    if(G.inBuilding)return typeof CITYGAME!=='undefined'&&CITYGAME.floorBaseY?CITYGAME.floorBaseY():0;
    if(G.floor)return FLOOR1_Y;
    return typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?CITYGAME.groundYAt(x,y)||0:0;
  };
  const openSpot=(x,y,r=10)=>{
    if(typeof CONTACT3!=='undefined'&&CONTACT3.ready)return !CONTACT3.blocked(x,y,r,G.floor,.55);
    return typeof isBlockedAt==='function'?!isBlockedAt(x,y,r):true;
  };
  const isRoad=(tx,tz)=>typeof isRoadCell==='function'?isRoadCell(Math.floor(tx),Math.floor(tz)):false;

  let run=null, root=null, outdoorEvts=[], indoorEvt=null;
  let nextOutT=0, lastIndoorKey='', recentOut=[], fxList=[], currentTheme=null;
  const MAX_OUTDOOR=7;
  const cache=new Map();

  // ---- 开局随机《今日潮湾头条》系统（16 种《潮湾保险》风格讽刺城市词条） ----
  const CITY_THEMES=[
    {id:'delivery_free',title:'今日头条 · 外卖算法“提速三秒”试行日',desc:'平台宣布配送时限再压三秒，全城外卖电驴开启极限竞速。',
      ebikeCap:8,ebikeReckless:.72,foodMult:1,catStunMult:1,quoteMult:1,boost:['time_noon_lockers','roving_bots_deadlock']},
    {id:'free_tasting',title:'今日头条 · 潮湾“绝对真实”网红探店节',desc:'街头打卡摊与限购队列扎堆，事件食物掉率翻倍（不含树脂道具）。',
      ebikeCap:4,ebikeReckless:.48,foodMult:2,catStunMult:1,quoteMult:1,boost:['indoor_food_photo','time_dusk_crayfish','street_pancake_flip','street_cotton_candy']},
    {id:'cat_clinic',title:'今日头条 · 全城“情绪价值”消费季',desc:'宠物心理师、冠军犬与付费尖叫亭兴起，猫咪更容易分心陷入自我怀疑。',
      ebikeCap:4,ebikeReckless:.48,foodMult:1,catStunMult:1.4,quoteMult:1,boost:['roving_dog_walker','street_champion_poodle','street_karaoke_booth']},
    {id:'wedding_day',title:'今日头条 · 潮湾婚庆押金纠纷高发日',desc:'租来的婚车与无人机求婚频发，新郎普遍比新娘更关心押金。',
      ebikeCap:4,ebikeReckless:.48,foodMult:1,catStunMult:1,quoteMult:1,boost:['roving_wedding_convoy','street_proposal_drone','street_photobooth']},
    {id:'clean_day',title:'今日头条 · 全城“文明迎检”突击扫除日',desc:'雨天照常洒水、跨区互吹落叶与外墙改标语行动全面展开。',
      ebikeCap:4,ebikeReckless:.48,foodMult:1,catStunMult:1,quoteMult:1,boost:['roving_sprinkler','roving_street_sweeper','street_window_rig','street_manhole_steam']},
    {id:'livestream_fest',title:'今日头条 · 潮湾“流量至上”街头带货日',desc:'街头处处是补光灯、AI 证件照与雷暴直播，手机剩 1% 电量也要先求关注。',
      ebikeCap:4,ebikeReckless:.48,foodMult:1,catStunMult:1,quoteMult:1,boost:['wx_storm_selfie','street_bronze_statue','street_photobooth','street_drone_show']},
    {id:'dance_contest',title:'今日头条 · “绝不调休”弹性工作日',desc:'折叠椅偷睡、画大饼例会与加班程序员频发，打工人情绪普遍稳定。',
      ebikeCap:4,ebikeReckless:.48,foodMult:1,catStunMult:1,quoteMult:1,boost:['time_noon_nap_hammock','time_night_drunk','roving_sofa_movers','street_balloon_arch_clown']},
    {id:'insurance_audit',title:'今日头条 · 潮湾保险年度“零赔付”庆典日',desc:'公司庆祝连续六年未签发支票，所有搞笑理赔附单报价顺势上涨 1.5 倍。',
      ebikeCap:5,ebikeReckless:.55,foodMult:1,catStunMult:1,quoteMult:1.5,boost:['roving_armored_cash','street_window_rig','street_wanted_poster']},
    {id:'icecream_carnival',title:'今日头条 · 全城“最后三天”清仓大促日',desc:'该清仓活动已连续举办三年，办卡跑路与暗箱抽奖摊位随处可见。',
      ebikeCap:4,ebikeReckless:.48,foodMult:1,catStunMult:1,quoteMult:1,boost:['street_arch_roll','street_carwash_foam','street_sugar_art','street_massage_chair']},
    {id:'fog_mystery',title:'今日头条 · 潮湾“信息高度透明”公示日',desc:'扫码才报价、反诈车贴贷款单与两年未动工护栏扎堆亮相。',
      ebikeCap:4,ebikeReckless:.48,foodMult:1,catStunMult:1.15,quoteMult:1,boost:['roving_icecream_van','time_night_snackcart','street_manhole_steam','wx_fog_mimic']},
    {id:'pet_parade',title:'今日头条 · 潮湾“高端养宠与早教”焦虑日',desc:'花钱教娃走路、请心理师遛狗与冠军犬美容成为街头主旋律。',
      ebikeCap:4,ebikeReckless:.48,foodMult:1,catStunMult:1.3,quoteMult:1,boost:['roving_dog_walker','street_champion_poodle','street_trampoline_promo','street_claw_machine']},
    {id:'night_market_boom',title:'今日头条 · 潮湾“怀旧复古溢价”消费日',desc:'只收现金找不开零钱、黄牛加价煎饼与高山换标水果频频出没，食物掉率翻倍。',
      ebikeCap:5,ebikeReckless:.55,foodMult:2,catStunMult:1,quoteMult:1,boost:['time_morning_jianbing','street_pancake_flip','roving_fruit_pickup','street_bubble_tea_line']},
    {id:'driving_exam_day',title:'今日头条 · “低空经济与无人智能”示范日',desc:'礼貌死锁的无人车、电量不足返航的无人机与科目二教练车齐聚路面。',
      ebikeCap:6,ebikeReckless:.62,foodMult:1,catStunMult:1,quoteMult:1,boost:['street_driving_school','roving_bots_deadlock','street_drone_show','roving_armored_cash']},
    {id:'grand_opening_day',title:'今日头条 · “开业即招租”商铺流转加速日',desc:'左店舞狮开业右店连夜撤场，托儿比观众还多的摊位遍布街头。',
      ebikeCap:4,ebikeReckless:.48,foodMult:1,catStunMult:1,quoteMult:1,boost:['roving_lion_dance','street_magic_box','street_arch_roll','street_fortune_teller']},
    {id:'fitness_craze',title:'今日头条 · “退卡需移民证明”全民办卡日',desc:'健身地推、公园喊山团与发廊信任危机高发，市民普遍学会了快步绕行。',
      ebikeCap:4,ebikeReckless:.48,foodMult:1,catStunMult:1,quoteMult:1,boost:['street_treadmill_demo','time_morning_tree','street_barber_stall','street_massage_chair']},
    {id:'chaos_overload',title:'今日头条 · 潮湾保险“不可抗鼠力”演练日',desc:'全城最多 8 处荒诞现场分散并存，所有附单报价统一加收 25% 调研费。',
      ebikeCap:5,ebikeReckless:.55,foodMult:2,catStunMult:1.2,quoteMult:1.25,maxOutdoor:8,boost:['roving_armored_cash','street_window_rig','street_claw_machine','street_drone_show']}
  ];
  function rollTheme(forceId){
    const picked=forceId?CITY_THEMES.find(t=>t.id===forceId):CITY_THEMES[Math.floor(Math.random()*CITY_THEMES.length)];
    currentTheme=picked||CITY_THEMES[0];
    if(G3.started&&!G.over){
      if(typeof CX!=='undefined'&&CX.news){
        try{CX.news(currentTheme.title,currentTheme.desc,'info','#ffd84d');}catch(_){}
      }
    }
    return currentTheme;
  }
  const activeTheme=()=>currentTheme||CITY_THEMES[0];
  function currentTimeOfDay(){
    const h=typeof DAY3!=='undefined'&&DAY3.clock?DAY3.clock().hour:12;
    if(h>=5&&h<11)return 'morning';
    if(h>=11&&h<15)return 'noon';
    if(h>=15&&h<20)return 'dusk';
    return 'night';
  }

  function makeModel(key,build){
    if(!cache.has(key)){
      const parts=[];
      const box=(c,x,y,z,w,h,d,ry=0,rz=0,rx=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,rz);
      const cyl=(c,x,y,z,r,h,ry=0,rz=0,rx=0)=>RIG.addPart(parts,RIG.cylG(r,r,h,12),c,x,y,z,rx,ry,rz);
      const sph=(c,x,y,z,rx,ry,rz)=>RIG.addPart(parts,RIG.sphG(1,9,6),c,x,y,z,0,0,0,rx,ry,rz);
      build(box,cyl,sph);
      cache.set(key,new THREE.Mesh(RIG.bake(parts),new THREE.MeshLambertMaterial({vertexColors:true})));
    }
    const m=cache.get(key).clone();
    m.name='全城奇遇 · '+key;
    return m;
  }
  function attachRoot(){
    if(root)return;
    root=new THREE.Group();
    root.name='潮湾全城流动与室内奇遇';
    if(R3.scene)R3.scene.add(root);
  }
  function clearRoot(){
    for(const ev of outdoorEvts){ev._removed=true;if(typeof EventNPCs!=='undefined')EventNPCs.clear(ev);}
    if(indoorEvt){indoorEvt._removed=true;if(typeof EventNPCs!=='undefined')EventNPCs.clear(indoorEvt);}
    if(root){
      while(root.children.length)root.remove(root.children[0]);
      if(R3.scene)R3.scene.remove(root);
      root=null;
    }
    outdoorEvts=[];indoorEvt=null;fxList=[];lastIndoorKey='';
  }
  function addFX(mesh,life,tick){
    if(!root||!mesh)return;
    if(fxList.length>=64){const old=fxList.shift();root.remove(old.m);}
    root.add(mesh);
    fxList.push({m:mesh,start:now(),life,tick});
  }
  function updateFX(){
    const t=now();
    for(let i=fxList.length-1;i>=0;i--){
      const f=fxList[i],u=(t-f.start)/f.life;
      if(u>=1){if(root)root.remove(f.m);fxList.splice(i,1);}
      else if(f.tick)f.tick(f.m,u);
    }
  }
  function dropFood(x,y,kind){
    if(!Array.isArray(G.foods)||G.foods.length>=95)return null;
    const f={x,y,type:kind,floor:G.floor,fresh:1,t:0,vx:(Math.random()-.5)*65,vy:(Math.random()-.5)*65};
    G.foods.push(f);
    return f;
  }
  function nearbyPeople(x,y,r){
    const out=[];
    for(const list of [G.npcs,G.owners]){
      if(!Array.isArray(list))continue;
      for(const n of list)if(local(n)&&gap(n,{x,y})<=r)out.push(n);
    }
    return out;
  }
  function nearbyCats(x,y,r){
    const out=[];
    if(Array.isArray(G.cats))for(const c of G.cats)if(local(c)&&gap(c,{x,y})<=r)out.push(c);
    return out;
  }
  function nearbyPursuers(x,y,r){
    const out=[];
    const units=G.pursuit?.units;
    if(Array.isArray(units))for(const u of units)if(local(u)&&gap(u,{x,y})<=r)out.push(u);
    return out;
  }
  function knockPerson(n,src,msg,dur=2.5){
    if(!n||n.dead)return;
    const a=Math.atan2(n.y-src.y,n.x-src.x);
    if(n.state!==undefined){n.state='slip';n.slipT=Math.max(n.slipT||0,dur);}
    if(Number.isFinite(n.slipVx))n.slipVx=Math.cos(a)*150;
    if(Number.isFinite(n.slipVy))n.slipVy=Math.sin(a)*150;
    if(typeof npcPanic==='function'&&!n.role)try{npcPanic(n,1,false);}catch(_){}
    if(msg)tell(n,msg,'#ffd582',14);
  }
  function stunCat(c,dur=3.8,msg){
    if(!c||c.dead)return;
    c.stun=Math.max(c.stun||0,dur);
    c.hunt=0;c.alertT=0;
    if(msg)tell(c,msg,'#8fe8ff',14);
  }
  function slowPursuer(u,dur=3.6,msg){
    if(!u||u.dead)return;
    u.stun=Math.max(u.stun||0,dur);
    if(msg)tell(u,msg,'#ffba75',14);
  }
  // 统一物理撞击与破坏结算：火花/碎玻璃/烟尘 + CITYDAMAGE.area 真实物损 + CL3 真车撞击 + 账本平衡
  function triggerImpact(ev,wx,wy,opts={}){
    const r=opts.r??2.1,amount=opts.amount??10,blast=!!opts.blast;
    const baseY=groundAt(wx,wy);
    const scope=G.inBuilding?WRECK3.layer():'street';
    const at={x:wx/T,y:baseY+.52,z:wy/T,base:baseY,scope};
    sound({x:wx,y:wy},opts.sfx||(blast?'boom':'crash'));
    if(typeof ring==='function')ring(wx,wy,opts.col||'#ff884d',14,Math.round(r*80),.42);
    if(opts.shake&&typeof G!=='undefined'){
      G.shake=Math.max(G.shake||0,opts.shake);
      G.shakeT=Math.max(G.shakeT||0,.24);
    }
    if(typeof WRECK3!=='undefined'){
      if(WRECK3.scatter){
        WRECK3.scatter(at,opts.scatter||(blast?'fire':'stone'),blast?11:7,blast?1.1:.85);
        if(opts.glass)WRECK3.scatter(at,'glass',6,.8);
      }
      if(WRECK3.plume)WRECK3.plume(at,'dust',blast?.95:.65,blast?1.35:.95);
    }
    const cause=ev.impactCause||(ev.impactCause=(typeof Evidence!=='undefined'&&Evidence.begin
      ?Evidence.begin('impact',opts.label||ev.name||'奇遇撞击',ev,{scope,x:at.x,z:at.z}):null));
    const apply=()=>{
      if(opts.hitCar&&opts.hitMesh&&typeof CITYPLAY!=='undefined'&&CITYPLAY.crashTraffic){
        try{CITYPLAY.crashTraffic(opts.hitCar,opts.hitMesh,true,'impact');}catch(_){}
      }
      if(opts.crashCars&&scope==='street'&&typeof CL3!=='undefined'&&CL3.impactCars&&typeof CITYPLAY!=='undefined'&&CITYPLAY.crashTraffic){
        CL3.impactCars(at.x,baseY,at.z,r,(car,mesh)=>{
          if(car&&car.active&&!car.effect?.crashed){
            try{CITYPLAY.crashTraffic(car,mesh,true,'impact');}catch(_){}
          }
        });
      }
      if(typeof CITYDAMAGE!=='undefined'&&CITYDAMAGE.area){
        try{CITYDAMAGE.area(at,r,true,{amount,cars:false,blast});}catch(_){}
      }
    };
    if(cause&&typeof Evidence!=='undefined'&&Evidence.within)Evidence.within(cause,apply);
    else apply();
    return at;
  }
  // 统一接入 Response3 板车救援拖车机制：所有奇遇/巡游车辆（洒水车、环卫车、反诈车、花车、货车、教练车、婚车队、无人配送车）出事故后都会由板车吊装拖走
  function dispatchEncounterTow(target,opts={}){
    if(!target||target.towWreck||typeof Response3==='undefined'||!Response3.crash)return null;
    const w={
      x:target.x,y:target.y,deckY:target.baseY||0,
      yaw:target.yaw||0,vx:0,vy:0,
      w:(opts.len||4.4)*T,h:(opts.wid||1.68)*T,
      kind:opts.kind||target.id||'sedan',
      crashed:true,burning:0,exploded:false,
      tow:null,towed:false,responding:false,ratCrash:true
    };
    target.towWreck=w;
    Response3.crash(w);
    return w;
  }
  function syncEncounterTow(target,mesh,restPitch,restRoll,evForExpire){
    const w=target?.towWreck;
    if(!w||!mesh)return false;
    if(w.towed){
      target.towed=true;
      mesh.visible=false;
      if(evForExpire)evForExpire.expire=Math.min(evForExpire.expire,now());
      return true;
    }
    const tow=w.tow;
    if(tow){
      const align=tow.align||0;
      const slopeScale=Math.max(0,1-align);
      const baseYaw=target.yaw||0;
      const yaw=tow.yaw!=null?baseYaw+Math.atan2(Math.sin(tow.yaw-baseYaw),Math.cos(tow.yaw-baseYaw))*align:baseYaw;
      mesh.position.set(target.x/T+tow.x,target.baseY+.06*slopeScale+tow.lift,target.y/T+tow.z);
      mesh.rotation.set(restPitch*slopeScale,yaw,restRoll*slopeScale);
      return true;
    }
    mesh.position.set(target.x/T,target.baseY+.06,target.y/T);
    mesh.rotation.set(restPitch,target.yaw||0,restRoll);
    return false;
  }
  // 统一流动车辆物理驱动：正常巡航礼让前车不穿模；触发失控后高速盲冲、撞飞沿途目标、撞墙/撞车真实破坏并冒烟翻停，随后由板车统一拖走
  function tickRovingVehicle(ev,dt,opts={}){
    const m=ev.mesh;
    if(!m)return;
    const t=now();
    if(ev.crashed){
      const restRoll=(ev.runDrift>=0?1:-1)*.32;
      syncEncounterTow(ev,m,-.14,restRoll,ev);
      if(!ev.towWreck?.towed&&!ev.towWreck?.tow&&t-ev.crashAt<4.5&&t>=ev.smokeT){
        ev.smokeT=t+.68;
        if(typeof WRECK3!=='undefined'&&WRECK3.plume){
          WRECK3.plume({x:ev.x/T,y:ev.baseY+.65,z:ev.y/T,base:ev.baseY,scope:'street'},'dust',.6,.9);
        }
      }
      return;
    }
    if(!ev.disrupted){
      // 巡航前先看前方有没有真实车辆，避免穿模
      let blockedAhead=false;
      const fx=Math.sin(ev.yaw),fz=Math.cos(ev.yaw);
      const lookX=ev.x/T+fx*2.9,lookZ=ev.y/T+fz*2.9;
      if(typeof CL3!=='undefined'&&CL3.impactCars){
        CL3.impactCars(lookX,ev.baseY,lookZ,1.4,(car)=>{if(car&&car.active)blockedAhead=true;});
      }
      if(!blockedAhead){
        const spd=opts.cruiseSpeed!=null?opts.cruiseSpeed:ev.speed;
        const nx=ev.x+fx*spd*dt*T,ny=ev.y+fz*spd*dt*T;
        const vehClear=(wx,wy)=>openSpot(wx,wy,18)&&
          !(typeof CONTACT3!=='undefined'&&CONTACT3.ready&&CONTACT3.vehicleBlocked?.(wx,wy,22,1.65));
        if(vehClear(nx,ny)){
          ev.x=nx;ev.y=ny;ev._turnGoal=null;
        }else{
          // 平滑寻找畅通航向转向，不再原地瞬间 90° 甩头穿楼
          if(ev._turnGoal==null){
            let pickYaw=ev.yaw+P;
            for(const off of [.45,-.45,.9,-.9,1.4,-1.4,P]){
              const a=ev.yaw+off;
              if(vehClear(ev.x+Math.sin(a)*2.6*T,ev.y+Math.cos(a)*2.6*T)){pickYaw=a;break;}
            }
            ev._turnGoal=pickYaw;
          }
          let diff=ev._turnGoal-ev.yaw;
          while(diff>P)diff-=2*P;
          while(diff<-P)diff+=2*P;
          const stepYaw=Math.max(-3.0*dt,Math.min(3.0*dt,diff));
          ev.yaw+=stepYaw;
          if(Math.abs(diff)<.08)ev._turnGoal=null;
        }
        ev.baseY=groundAt(ev.x,ev.y);
        m.position.set(ev.x/T,ev.baseY,ev.y/T);
        m.rotation.y=ev.yaw;
      }
      return;
    }
    // 失控盲冲物理阶段
    if(!ev.runHitSet)ev.runHitSet=new WeakSet();
    ev.runLife=(ev.runLife||0)+dt;
    ev.yaw+=(ev.runDrift||.28)*dt;
    const runSpd=opts.runSpeed||9.2;
    const step=runSpd*dt*T;
    const nx=ev.x+Math.sin(ev.yaw)*step,ny=ev.y+Math.cos(ev.yaw)*step;
    // 撞飞沿途行人、追兵和追击猫
    for(const n of nearbyPeople(nx,ny,1.8*T)){
      if(!ev.runHitSet.has(n)){ev.runHitSet.add(n);knockPerson(n,ev,opts.hitNpcMsg||'车失控了快躲开！！',2.8);sound(ev,'crash');}
    }
    for(const u of nearbyPursuers(nx,ny,1.85*T)){
      if(!ev.runHitSet.has(u)){ev.runHitSet.add(u);slowPursuer(u,4.0,opts.hitPurMsg||'被失控车辆顶飞！');sound(ev,'crash');}
    }
    for(const c of nearbyCats(nx,ny,1.85*T)){
      if(!ev.runHitSet.has(c)){ev.runHitSet.add(c);stunCat(c,4.2,opts.hitCatMsg||'被失控车辆铲飞！');sound(ev,'crash');}
    }
    // 检测撞上真实 3D 轿车（CL3）与老城 G.cars
    let hitCar=null,hitMesh=null;
    if(typeof CL3!=='undefined'&&CL3.impactCars){
      CL3.impactCars(nx/T,ev.baseY,ny/T,1.5,(car,mesh)=>{
        if(hitCar||!car?.active||car.effect?.exploded)return;
        if(Math.hypot(car.x-nx/T,car.z-ny/T)<2.35){hitCar=car;hitMesh=mesh;}
      });
    }
    if(!hitCar&&Array.isArray(G.cars)){
      for(const c of G.cars){if(c&&!c.crashed&&!c.floor&&gap(c,{x:nx,y:ny})<2.4*T){hitCar=c;break;}}
    }
    const hitWall=!openSpot(nx,ny,19);
    if(hitCar||hitWall||ev.runLife>=(opts.maxRun||2.4)){
      ev.crashed=true;ev.crashAt=t;ev.smokeT=t+.4;
      if(hitWall||hitCar){ev.x-=Math.sin(ev.yaw)*.35*T;ev.y-=Math.cos(ev.yaw)*.35*T;}
      ev.baseY=groundAt(ev.x,ev.y);
      m.position.set(ev.x/T,ev.baseY+.06,ev.y/T);
      m.rotation.set(-.14,ev.yaw,(ev.runDrift>=0?1:-1)*.32);
      triggerImpact(ev,nx,ny,{
        r:opts.radius||2.5,amount:opts.amount||14,blast:true,glass:true,shake:.55,
        hitCar,hitMesh,label:opts.label||ev.name
      });
      if(opts.crashMsg)tell(ev,opts.crashMsg,'#ff9c5a',17);
      const tw=dispatchEncounterTow(ev,{len:opts.len||4.5,wid:opts.wid||1.68,kind:opts.kind||ev.id});
      if(tw&&tw.responding)ev.expire=Math.max(ev.expire,t+48);
      if(opts.onCrash)opts.onCrash(ev);
      return;
    }
    ev.x=nx;ev.y=ny;ev.baseY=groundAt(ev.x,ev.y);
    m.position.set(ev.x/T,ev.baseY,ev.y/T);
    m.rotation.set(0,ev.yaw,Math.sin(t*16)*.05);
  }

  // =========================================================
  // 12 个新增随机事件 3D 建模器
  // =========================================================

  // #1 市政洒水车《致爱丽丝》巡游
  function makeWaterTruckMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 市政洒水车';
    const truck=A3.vehicleMesh('waterTruck','#2b88cc',{len:4.6,wid:1.68});
    if(truck.userData.wheelMesh)truck.userData.wheelMesh.visible=false;
    const wheels=[];
    const wSpec=truck.userData.wheel;
    const wheelGeo=A3.roadWheel(true),wheelMat=A3.vehicleFinish();
    for(const wz of wSpec.axles){
      for(const s of [-1,1]){
        const w=new THREE.Mesh(wheelGeo,wheelMat);
        w.scale.set(wSpec.tire,wSpec.R,wSpec.R);
        w.position.set(s*wSpec.track,wSpec.R,wz);
        w.castShadow=w.receiveShadow=true;
        wheels.push(w);g.add(w);
      }
    }
    const beacon=new THREE.Group();
    const bTrim=[],bGlow=[];
    RIG.addPart(bTrim,RIG.cylG(.15,.17,.06,12),'#262c34',0,0,0);
    RIG.addPart(bGlow,RIG.cylG(.11,.13,.16,12),'#ffb422',0,.11,0);
    RIG.addPart(bGlow,RIG.boxG(.06,.11,.18),'#fff2b2',0,.11,.05);
    beacon.add(new THREE.Mesh(A3.bakeTrim(bTrim),A3.vehicleFinish()),new THREE.Mesh(RIG.bake(bGlow),RIG.matGlow()));
    beacon.position.set(0,(truck.userData.roof||1.92)+.18,1.42);
    const spray=new THREE.Group();
    const mistMat=new THREE.MeshBasicMaterial({color:0x8be4ff,transparent:true,opacity:.38,side:THREE.DoubleSide,depthWrite:false});
    const fanL=new THREE.Mesh(new THREE.ConeGeometry(1.4,4.2,10,1,true),mistMat);
    fanL.position.set(-2.3,.55,-2.15);fanL.rotation.z=-P/2-.22;
    const fanR=new THREE.Mesh(new THREE.ConeGeometry(1.4,4.2,10,1,true),mistMat);
    fanR.position.set(2.3,.55,-2.15);fanR.rotation.z=P/2+.22;
    spray.add(fanL,fanR);
    g.truck=truck;g.beacon=beacon;g.wheels=wheels;g.spray=spray;g.fanL=fanL;g.fanR=fanR;
    g.add(truck,beacon,spray);
    return g;
  }

  // #2 无人配送小车路口死锁互怼（带真实盲冲撞击、破坏墙体/路产与翻车残骸）
  function makeDeliveryBot(brandCol,tag){
    const g=new THREE.Group();
    const body=makeModel('无人配送车_'+tag,(box,cyl)=>{
      box(brandCol,0,.46,0,.84,.48,1.08);
      box(0x2a313a,0,.26,0,.88,.14,1.14); // 底部防撞保险杠
      box(0x1d2530,0,.54,.55,.64,.2,.05); // 前脸表情屏
      for(const [wx,wz] of [[-.4,.32],[.4,.32],[-.4,-.32],[.4,-.32]]){
        cyl(0x1e2228,wx,.16,wz,.16,.1,0,0,P/2);
        cyl(0x7c8794,wx,.16,wz,.07,.11,0,0,P/2);
      }
    });
    const eyesOk=makeModel('无人车正常眼_'+tag,(box)=>{
      box(0x52d8e8,-.15,.55,.58,.13,.07,.02);
      box(0x52d8e8,.15,.55,.58,.13,.07,.02);
    });
    const eyesErr=makeModel('无人车报错红眼_'+tag,(box)=>{
      box(0xff3b3b,-.15,.55,.58,.15,.08,.02);
      box(0xff3b3b,.15,.55,.58,.15,.08,.02);
    });
    eyesErr.visible=false;
    const lid=makeModel('无人车哑光顶盖_'+tag,(box,cyl)=>{
      box(0xc6c3ba,0,.04,.44,.8,.07,.92); // 哑光灰白顶盖，避免刺眼过曝
      cyl(0x28323e,0,.16,.44,.13,.16); // 激光雷达底座
      cyl(0xd9483b,0,.2,.44,.14,.04); // 雷达扫描环
    });
    lid.position.set(0,.7,-.44);
    g.body=body;g.eyesOk=eyesOk;g.eyesErr=eyesErr;g.lid=lid;
    g.add(body,eyesOk,eyesErr,lid);
    return g;
  }
  function makeBotsDeadlockMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 无人配送车死锁';
    const botA=makeDeliveryBot(0xffc61a,'A');
    botA.position.set(0,0,-.95);
    const botB=makeDeliveryBot(0x2a9df4,'B');
    botB.position.set(0,0,.95);
    botB.rotation.y=P;
    g.botA=botA;g.botB=botB;g.add(botA,botB);
    return g;
  }

  // #3 敞篷婚车巡游车队
  function makeWeddingConvoyMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 敞篷婚车巡游车队';
    const lead=new THREE.Group();
    const leadBase=A3.vehicleMesh('z4','#fbf7f0',{len:3.65,wid:1.60});
    const decor=makeModel('婚车玫瑰花饰',(box,cyl,sph)=>{
      // 车头心形玫瑰花束 + 两侧缎带（敞篷 Z4 车顶敞开，不遮挡珊瑚红内饰）
      sph(0xe83b62,0,.78,1.12,.36,.12,.30);
      sph(0xff6b8c,-.22,.82,1.20,.20,.12,.20);
      sph(0xff4a72,.22,.82,1.20,.20,.12,.20);
      sph(0xfff0f4,0,.84,1.06,.14,.10,.14);
      for(const s of [-1,1]){
        box(0xff7d9b,s*.34,.73,.78,.05,.02,.96,s*.34,0,0);
        sph(0xff5c82,s*.82,.82,.05,.08,.07,.08); // 后视镜彩球
      }
    });
    lead.add(leadBase,decor);
    function makeEscort(){
      const e=new THREE.Group();
      e.add(A3.vehicleMesh('sedan','#202630',{len:3.45,wid:1.54}));
      e.add(makeModel('伴郎车缎带',(box,cyl,sph)=>{
        sph(0xff5c82,0,.86,1.12,.18,.1,.16);
        for(const s of [-1,1])box(0xff84a2,s*.28,.82,.88,.04,.02,.76,s*.34,0,0);
      }));
      return e;
    }
    const car2=makeEscort();
    car2.position.set(0,0,-4.4);
    const car3=makeEscort();
    car3.position.set(0,0,-8.5);
    g.lead=lead;g.car2=car2;g.car3=car3;
    g.add(lead,car2,car3);
    return g;
  }

  // #4 搬家师傅大沙发横穿马路（人物由 EventNPCs 真实托管）
  function makeSofaMoversMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 搬家大沙发过街';
    const sofa=makeModel('三米布艺大沙发',(box)=>{
      box(0xd96b43,0,.48,0,2.8,.42,1.02);
      box(0xc45832,0,.85,-.4,2.8,.62,.24);
      box(0xc45832,-1.35,.68,0,.24,.58,1.02);
      box(0xc45832,1.35,.68,0,.24,.58,1.02);
      box(0xffdf78,-.65,.76,-.18,.44,.36,.16);
      box(0x63c8d8,.65,.76,-.18,.44,.36,.16);
    });
    sofa.position.set(0,.45,0);
    g.sofa=sofa;g.add(sofa);
    return g;
  }

  // #6 雨天“绝对防滑大理石”验收现场（人物由 EventNPCs 真实托管）
  function makeRainPuddleMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 雨天绝对防滑大理石';
    const puddle=makeModel('防滑示范大理石板',(box,cyl)=>{
      cyl(0x3f88b8,0,.03,0,1.95,.05);
      box(0xf4f7fa,0,.78,-1.55,1.2,.62,.08);
      cyl(0x4f5a66,0,.38,-1.55,.05,.76);
    });
    const brownPuddle=makeModel('湿滑镜面大理石',(box,cyl)=>{
      cyl(0x63b2e0,0,.04,0,2.05,.06);
    });
    brownPuddle.visible=false;
    g.puddle=puddle;g.brownPuddle=brownPuddle;
    g.add(puddle,brownPuddle);
    return g;
  }

  // #9 雷暴天金属自拍杆网红（人物由 EventNPCs 真实托管）
  function makeStormSelfieMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 雷暴自拍杆架';
    const stick=makeModel('两米金属自拍杆',(box,cyl)=>{
      cyl(0xd8e2ec,.25,1.55,0,.035,2.4,0,0,-.15);
      box(0x222830,.25,2.75,-.18,.26,.16,.06);
    });
    const bolt=makeModel('劈下闪电光柱',(box,cyl)=>{
      cyl(0xfff599,0,5.2,0,.18,10.4);
      cyl(0x88e8ff,0,5.2,0,.34,10.2);
    });
    bolt.visible=false;
    g.stick=stick;g.bolt=bolt;
    g.add(stick,bolt);
    return g;
  }

  // #10 室内餐厅 · 网红拍菜一小时（人物由 EventNPCs 真实托管）
  function makeFoodPhotoMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 网红拍菜一小时';
    const table=makeModel('网红甜品餐桌',(box,cyl)=>{
      cyl(0x6e472b,0,.38,0,.09,.76);
      cyl(0xfaf5ee,0,.78,0,.78,.08);
      cyl(0x526070,-1.05,.65,.2,.04,1.3);
      cyl(0xfff2c2,-1.05,1.42,.2,.32,.07,0,0,P/2);
    });
    const cake=makeModel('三层精致奶油蛋糕',(box,cyl,sph)=>{
      cyl(0xfff6f0,0,.92,0,.32,.18);
      cyl(0xffb8cc,0,1.08,0,.22,.16);
      cyl(0xfff6f0,0,1.22,0,.13,.12);
      sph(0xe83b48,0,1.33,0,.06,.06,.06);
    });
    const splat=makeModel('糊烂奶油蛋糕',(box,cyl,sph)=>{
      cyl(0xfff1e8,0,.85,0,.52,.07);
      sph(0xff8fa8,.18,.88,.1,.18,.08,.16);
      sph(0x7c4623,-.08,.91,-.06,.16,.11,.16);
    });
    splat.visible=false;
    g.table=table;g.cake=cake;g.splat=splat;
    g.add(table,cake,splat);
    return g;
  }

  // #11 室内写字楼 · 老板激情画大饼 PPT 会议（人物由 EventNPCs 真实托管）
  function makeBossPPTMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 老板画大饼会议';
    const board=makeModel('会议室大饼白板',(box,cyl)=>{
      box(0x3a4856,0,.95,-1.25,.12,1.9,.12);
      box(0xf4f7fa,0,1.52,-1.2,2.1,1.15,.08);
      cyl(0xffc61a,0,1.52,-1.14,.38,.04,0,0,P/2);
      box(0x5c3c24,0,.42,.2,2.2,.84,1.1);
    });
    const ratScreen=makeModel('全屏鼠鼠下班PPT',(box)=>{
      box(0xff3b4d,0,1.52,-1.13,1.96,1.02,.05);
      box(0xffe159,0,1.52,-1.09,1.25,.35,.03);
    });
    ratScreen.visible=false;
    g.board=board;g.ratScreen=ratScreen;
    g.add(board,ratScreen);
    return g;
  }

  // #12 室内便利店/超市 · 特价鸡蛋限购抢购潮（人物由 EventNPCs 真实托管）
  function makeEggRushMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 特价鸡蛋抢购潮';
    const stand=makeModel('超市特价促销台',(box)=>{
      box(0xd93838,0,.42,0,1.9,.84,1.1);
      box(0xffdf4f,0,1.55,0,1.65,.42,.08);
      box(0x4f5a66,-.72,1.1,0,.07,.9,.07);
      box(0x4f5a66,.72,1.1,0,.07,.9,.07);
    });
    const eggStack=makeModel('鸡蛋山堆头',(box)=>{
      for(let y=0;y<3;y++){
        box(0xd8bc90,0,.92+y*.16,0,1.45-y*.22,.14,.84-y*.12);
        box(0xfff5de,0,1.0+y*.16,0,1.35-y*.22,.05,.74-y*.12);
      }
    });
    const yolkPool=makeModel('蛋液溜冰场',(box,cyl)=>{
      cyl(0xfff1c2,0,.025,0,2.1,.04);
      cyl(0xffb824,-.45,.04,.35,.42,.04);
      cyl(0xffb824,.55,.04,-.25,.38,.04);
    });
    yolkPool.visible=false;
    g.stand=stand;g.eggStack=eggStack;g.yolkPool=yolkPool;
    g.add(stand,eggStack,yolkPool);
    return g;
  }

  // #13 高空外墙“零拒赔”横幅施工吊篮
  function makeWindowRigMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 外墙横幅施工吊篮';
    const anchor=makeModel('安全绳地桩与警示锥',(box,cyl)=>{
      cyl(0xf5ae29,0,.22,0,.26,.44);
      cyl(0xff6b2b,-.85,.28,.4,.2,.56);
      cyl(0xff6b2b,.85,.28,.4,.2,.56);
      cyl(0x525c66,-.95,2.2,0,.025,4.4);
      cyl(0x525c66,.95,2.2,0,.025,4.4);
    });
    const gondola=new THREE.Group();
    gondola.position.set(0,3.8,0);
    gondola.add(makeModel('黄色施工吊篮与横幅',(box,cyl)=>{
      box(0xf5c429,0,0,0,2.2,.16,.92);
      box(0xf5c429,0,.48,.44,2.2,.85,.07);
      box(0xf5c429,0,.48,-.44,2.2,.85,.07);
      box(0xd93838,0,.48,.52,2.1,.62,.04);
      box(0xffe159,0,.48,.55,1.5,.22,.02);
    }));
    const foam=makeModel('折成零赔横幅碎片',(box)=>{
      box(0xd93838,0,.06,.35,1.4,.05,.65);
    });
    foam.visible=false;
    g.anchor=anchor;g.gondola=gondola;g.foam=foam;
    g.add(anchor,gondola,foam);
    return g;
  }

  // #14 极丑老鼠通缉令张贴现场（大叔由 EventNPCs 真实托管）
  function makeWantedPosterMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 极丑老鼠通缉令';
    const pole=makeModel('电线杆与抽象通缉令',(box,cyl,sph)=>{
      cyl(0x5c6670,0,1.65,0,.15,3.3);
      box(0xfff4d6,0,1.25,.18,.68,.92,.04);
      box(0xd93838,0,1.58,.21,.54,.12,.02);
      sph(0x3a3a3e,0,1.22,.22,.16,.18,.03);
      sph(0x3a3a3e,-.16,1.38,.22,.09,.09,.03);
      sph(0x3a3a3e,.16,1.38,.22,.09,.09,.03);
    });
    const stamp=makeModel('当事鼠认证章',(box,cyl,sph)=>{sph(0x7c4623,0,1.18,.24,.18,.14,.08);});
    stamp.visible=false;
    const bucketFloor=makeModel('浆糊桶',(box,cyl)=>{
      cyl(0xd8dde3,.85,.24,.65,.22,.42);
      cyl(0xfff8e6,.85,.46,.65,.19,.04);
    });
    g.pole=pole;g.stamp=stamp;g.bucketFloor=bucketFloor;
    g.add(pole,stamp,bucketFloor);
    return g;
  }

  // #15 ¥2,800 冠军贵宾犬走秀（狗主由 EventNPCs 真实托管）
  function makeChampionPoodleMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 冠军贵宾犬走秀';
    const poodle=new THREE.Group();
    poodle.position.set(.62,0,.22);
    poodle.add(makeModel('棉花糖冠军贵宾犬',(box,cyl,sph)=>{
      sph(0xffffff,0,.58,.12,.28,.26,.3);
      sph(0xffffff,0,.52,-.24,.18,.16,.24);
      sph(0xffffff,0,.86,.32,.22,.22,.22);
      sph(0xfafafa,-.2,.76,.32,.11,.18,.11);
      sph(0xfafafa,.2,.76,.32,.11,.18,.11);
      sph(0xffffff,0,.78,-.48,.14,.14,.14);
      for(const [lx,lz] of [[-.14,.18],[.14,.18],[-.14,-.28],[.14,-.28]]){
        cyl(0xf6f6f6,lx,.24,lz,.045,.42);
        sph(0xffffff,lx,.14,lz,.09,.09,.09);
      }
      box(0xffd24c,0,.74,.22,.3,.08,.3);
    }));
    const mudSpots=makeModel('泥塑破相斑点',(box,cyl,sph)=>{
      sph(0x6d3b1e,0,.64,.38,.16,.14,.16);
      sph(0x7c4623,.18,.88,.4,.12,.12,.12);
      sph(0x5e3218,-.16,.62,.25,.14,.12,.14);
      sph(0x7c4623,0,.82,-.48,.12,.12,.12);
    });
    mudSpots.visible=false;
    poodle.add(mudSpots);
    g.poodle=poodle;g.mudSpots=mudSpots;
    g.add(poodle);
    return g;
  }

  // =========================================================
  // 事件注册表（12 个新增随机事件）
  // =========================================================
  const SPECS={
    roving_sprinkler:{
      id:'roving_sprinkler',kind:'roving',name:'照常完成KPI的市政洒水车',
      label:'拧歪洒水车喷嘴',
      announce:'哪怕天气再怪，市政洒水车仍放着《致爱丽丝》一丝不苟地完成今日洒水 KPI。',
      build:makeWaterTruckMesh,speed:4.4
    },
    roving_bots_deadlock:{
      id:'roving_bots_deadlock',kind:'street',name:'无人配送小车礼貌死锁',
      label:'糊住无人车激光雷达',
      announce:'两辆无人配送车在路口礼貌互让陷入无限死锁，反复播报“您先请，谢谢”。',
      build:makeBotsDeadlockMesh
    },
    roving_wedding_convoy:{
      id:'roving_wedding_convoy',kind:'roving',name:'按分钟计费的租借婚车队',
      label:'挡路让租车超时计费',
      announce:'按分钟计费的豪车婚车队正焦急巡游，新郎频频看表担心超出一分钟扣押金。',
      build:makeWeddingConvoyMesh,speed:3.8,
      npcs:[{dx:0,dz:-.45,look:'groom',ai:'seated_victim',seated:true,followOffset:{dx:0,dz:-.45},kindName:'婚车新郎',
        idleLines:['快开！超时一分钟扣五百押金！'],disruptLines:['别管手捧花了！押金还能退吗？！']}]
    },
    roving_sofa_movers:{
      id:'roving_sofa_movers',kind:'street',name:'路边摆烂的搬家师傅',
      label:'碰倒脚手引发就地躺平',
      announce:'两位搬家师傅扛着三米沙发停在路边，正认真讨论“要不今天干脆不搬了”。',
      build:makeSofaMoversMesh,
      npcs:[
        {dx:-1.65,dz:0,look:'mover',ai:'mover_slacker',tag:'sitter',kindName:'搬家师傅',
          idleLines:['好沉啊，要不歇会儿？'],disruptLines:['今天不搬了，请按工伤走流程！']},
        {dx:1.65,dz:0,look:'mover',ai:'mover_slacker',kindName:'搬家师傅',
          idleLines:['再走两步腿断了…'],disruptLines:['行，我也下班刷手机去了！']}
      ]
    },
    wx_rain_puddle:{
      id:'wx_rain_puddle',kind:'weather',weather:['rain','storm'],name:'“绝对防滑大理石”雨天验收现场',
      label:'帮验收员测试防滑系数',
      announce:'市政刚给“绝对防滑进口大理石”挂上验收牌，结果天公作美下起了雨。',
      build:makeRainPuddleMesh,
      npcs:[
        {dx:-1.7,dz:1.3,look:'boss',ai:'boss_lecture',hasUmb:true,kindName:'防滑验收主管',
          idleLines:['绝对防滑！进口大理石！'],disruptLines:['属正常磨合期！别拍我劈叉！']},
        {dx:1.7,dz:1.3,look:'worker',ai:'photographer',hasUmb:true,kindName:'验收摄影员',
          idleLines:['领导再笑一下！'],disruptLines:['防滑砖比冰面还滑啊！！']}
      ]
    },
    wx_storm_selfie:{
      id:'wx_storm_selfie',kind:'weather',weather:['storm'],name:'雷暴天“求一键三连”主播',
      label:'打断雷暴天博流量直播',
      announce:'雷暴天仍有主播举着两米金属自拍杆喊“只要点关注，天雷劈不到家人们”。',
      build:makeStormSelfieMesh,
      npcs:[{dx:0,dz:.2,look:'influencer',ai:'photographer',kindName:'雷暴流量主播',
        idleLines:['家人们点关注！雷劈不到我！'],disruptLines:['手机剩 1% 电量先点个三连再跑！']}]
    },
    indoor_food_photo:{
      id:'indoor_food_photo',kind:'indoor',room:'dining',name:'拍菜一小时不准动筷席',
      label:'替饥饿同伴先尝一口蛋糕',
      announce:'邻桌架着补光灯狂拍奶油蛋糕已满五十分钟，同伴面如死灰却不敢动叉。',
      build:makeFoodPhotoMesh,
      npcs:[
        {dx:.95,dz:-.45,look:'influencer',ai:'photographer',kindName:'拍菜网红',
          idleLines:['别动叉！光线还差两度！'],disruptLines:['我还没发朋友圈呢！！']},
        {dx:-.95,dz:-.45,look:'worker',ai:'seated_victim',seated:true,idleActivity:'doze',kindName:'饥饿同伴',
          idleLines:['拍了五十分钟我快低血糖了…'],disruptLines:['谢谢老鼠！终于能散伙去吃面了！']}
      ]
    },
    indoor_boss_ppt:{
      id:'indoor_boss_ppt',kind:'indoor',room:'office',name:'老板画大饼季度动员会',
      label:'窜上会议桌宣布提前散会',
      announce:'会议室里老板正论证“少发奖金是为了保护大家初心”，全员眼神放空。',
      build:makeBossPPTMesh,
      npcs:[
        {dx:.95,dz:-.85,look:'boss',ai:'boss_lecture',kindName:'画大饼老板',
          idleLines:['少发奖金是为了保护初心！','明年上市每人发期权！'],disruptLines:['都坐下！谁准你们提前下班的！']},
        {dx:-.8,dz:1.05,look:'worker',ai:'slacker_worker',seated:true,idleActivity:'doze',kindName:'摸鱼员工',
          idleLines:['又画大饼…'],disruptLines:['谢谢鼠总！提前下班啦！']},
        {dx:0,dz:1.05,look:'worker',ai:'slacker_worker',seated:true,idleActivity:'phoneCheck',shirt:'#6d9878',kindName:'摸鱼员工',
          disruptLines:['散会啦！猫别挡门！']},
        {dx:.8,dz:1.05,look:'worker',ai:'slacker_worker',seated:true,idleActivity:'doze',shirt:'#8c7098',kindName:'摸鱼员工',
          disruptLines:['感谢鼠总放假！']}
      ]
    },
    indoor_egg_rush:{
      id:'indoor_egg_rush',kind:'indoor',room:'retail',name:'限购特价鸡蛋抢购潮',
      label:'推倒促销台终结特价争夺',
      announce:'每人限购半斤的特价鸡蛋台前气氛剑拔弩张，像在抢最后一张诺亚方舟船票。',
      build:makeEggRushMesh,
      npcs:[
        {dx:1.4,dz:.4,look:'shopper',ai:'queue_mob',kindName:'抢鸡蛋市民',idleLines:['别插队！每人限半斤！'],disruptLines:['我的特价鸡蛋滚远啦！']},
        {dx:-1.4,dz:.5,look:'shopper',ai:'queue_mob',shirt:'#d98a3b',kindName:'抢鸡蛋市民',disruptLines:['蛋液太滑啦！']},
        {dx:0,dz:-1.3,look:'elder',ai:'queue_mob',kindName:'抢鸡蛋大爷',disruptLines:['我早上五点就来排了！']}
      ]
    },
    street_window_rig:{
      id:'street_window_rig',kind:'street',name:'外墙“零拒赔”横幅施工吊篮',
      label:'扯松边绳把“零拒赔”折成“零赔”',
      announce:'外墙吊篮正给潮湾保险挂“零拒赔”巨幅横幅，右边绳扣看着不太结实。',
      build:makeWindowRigMesh,
      npcs:[{dx:1.3,dz:.8,look:'worker',ai:'chaser_guard',kindName:'外墙督工',
        idleLines:['左边拉高点！把拒字露出来！'],disruptLines:['快把“拒”字拉平别让路人拍！']}]
    },
    street_wanted_poster:{
      id:'street_wanted_poster',kind:'street',name:'画风抽象的老鼠通缉令',
      label:'当面在自己抽象画像上签个到',
      announce:'物业大叔正往电线杆贴你的通缉令，画像抽象得连猫都认不出是哺乳动物。',
      build:makeWantedPosterMesh,
      npcs:[{dx:.75,dz:.65,look:'guard',ai:'chaser_guard',kindName:'物业大叔',
        idleLines:['照着这画像肯定一抓一个准！'],disruptLines:['通缉令正主就在脚边！画得根本不像啊！']}]
    },
    street_champion_poodle:{
      id:'street_champion_poodle',kind:'street',name:'¥2,800 精致美容冠军犬',
      label:'免费赠送自然风泥点造型',
      announce:'刚花 ¥2,800 吹成几何圆球的冠军贵宾犬正在走秀，狗主称“它很有尊严”。',
      build:makeChampionPoodleMesh,
      npcs:[{dx:-.95,dz:0,look:'influencer',ai:'chaser_guard',kindName:'冠军犬主人',
        idleLines:['刚花两千八吹的造型！'],disruptLines:['我的两千八美容费和它的尊严啊！！']}]
    }
  };
  let extraBundle=null, moreBundle=null;
  const sharedApi={
    makeModel,addFX,dropFood,tell,sound,emitNews,emitQuote,
    knockPerson,stunCat,slowPursuer,nearbyPeople,nearbyCats,nearbyPursuers,
    triggerImpact,tickRovingVehicle,
    openSpot,groundAt,now,gap,T
  };
  if(typeof WorldEncountersExtra!=='undefined'&&WorldEncountersExtra.register){
    extraBundle=WorldEncountersExtra.register(sharedApi);
    Object.assign(SPECS,extraBundle.specs);
  }
  if(typeof WorldEncountersMore!=='undefined'&&WorldEncountersMore.register){
    moreBundle=WorldEncountersMore.register(sharedApi);
    Object.assign(SPECS,moreBundle.specs);
  }

  // =========================================================
  // 寻址与生成逻辑（道路 / 街角 / 室内）
  // =========================================================
  // Keep random stalls and their crowds off the station forecourts and
  // portal approaches. The complex has its own floor-specific encounters.
  const stationSite=(x,z)=>typeof newBayRoads!=='undefined'&&newBayRoads.site(x,z);
  function pickRoadLane(){
    const rx=rat.x/T,rz=rat.y/T,ry=groundAt(rat.x,rat.y);
    const cands=[];
    if(typeof CL3!=='undefined'&&CL3.impactCars){
      CL3.impactCars(rx,ry,rz,54,(car)=>{
        if(!car||!car.active||car.highway||Math.abs(car.y-ry)>1.25)return;
        const d=Math.hypot(car.x-rx,car.z-rz);
        if(d>=22&&d<=46)cands.push(car);
      });
    }
    if(cands.length){
      const c=cands[Math.floor(Math.random()*cands.length)];
      const tx=c.x-Math.sin(c.yaw)*9,tz=c.z-Math.cos(c.yaw)*9;
      if(!stationSite(tx,tz)&&isRoad(tx,tz)&&openSpot(tx*T,tz*T,14))return {x:tx*T,y:tz*T,yaw:c.yaw};
    }
    for(let i=0;i<24;i++){
      const a=Math.random()*TAU2,d=20+Math.random()*20;
      const tx=rx+Math.cos(a)*d,tz=rz+Math.sin(a)*d;
      if(stationSite(tx,tz)||!isRoad(tx,tz)||!openSpot(tx*T,tz*T,14))continue;
      let yaw=0;
      for(const y of [0,P/2,P,-P/2])if(isRoad(tx+Math.sin(y)*4,tz+Math.cos(y)*4)){yaw=y;break;}
      return {x:tx*T,y:tz*T,yaw};
    }
    return null;
  }
  function spacedFromEvents(spot){
    const district=typeof DistrictPlay!=='undefined'?DistrictPlay.activeEvent():null;
    return !outdoorEvts.some(o=>gap(o,spot)<18*T)&&(!district||gap(district,spot)>=16*T);
  }
  function pickStreetSpot(mesh,spec){
    const rx=rat.x/T,rz=rat.y/T;
    const dynamic=typeof spec.npcs==='function';
    const fits=dynamic?null:EventNPCs.streetFootprint(mesh,spec.npcs);
    let fallback=null;
    for(let i=0;i<80;i++){
      const a=Math.random()*TAU2,d=18+Math.random()*20;
      const tx=rx+Math.cos(a)*d,tz=rz+Math.sin(a)*d;
      const spot={x:tx*T,y:tz*T,yaw:Math.floor(Math.random()*4)*P/2};
      if(stationSite(tx,tz)||!spacedFromEvents(spot))continue;
      if(dynamic)spot.npcDefs=spec.npcs({...spot,id:spec.id,kind:spec.kind,mesh});
      const check=fits||EventNPCs.streetFootprint(mesh,spot.npcDefs);
      if(!check(spot.x,spot.y,spot.yaw))continue;
      const cell=tileFloorKind(Math.floor(tx),Math.floor(tz));
      if(cell==='y'||cell==='c'||cell==='z'||i>=24)return spot;
      fallback=spot;
    }
    return fallback;
  }
  function pickIndoorSpot(){
    const rx=rat.x/T,rz=rat.y/T;
    for(let i=0;i<24;i++){
      const a=Math.random()*TAU2,d=2.4+Math.random()*4.2;
      const wx=(rx+Math.cos(a)*d)*T,wy=(rz+Math.sin(a)*d)*T;
      if(openSpot(wx,wy,12))return {x:wx,y:wy,yaw:Math.random()*TAU2};
    }
    return {x:rat.x+64,y:rat.y,yaw:0};
  }
  function indoorRoomKind(here){
    const b=here?.building;
    if(!b||b.newBay)return null;
    const prog=b.floors?.[here.level]?.program||'';
    const use=b.use||'',kind=b.kind||'',name=b.name||'';
    if(prog==='gym'||use==='gym'||/健身|体育馆/.test(name))return 'gym';
    if(use==='hospital'||/医院|急诊|门诊|住院/.test(name))return 'hospital';
    if(kind==='hotel'||use==='hotel'||/酒店|宾馆|大饭店/.test(name))return 'hotel';
    if(prog==='restaurant'||/restaurant|cafe|bakery|tea|diner|food|bar/.test(use)||/餐|茶|面|烤|咖|甜|饭|锅|披萨|冰室|食/.test(name)){
      return 'dining';
    }
    if(prog==='office'||kind==='office'||(kind==='tower'&&use!=='hotel')||/office|government|archive|port|customs/.test(use)||/写字楼|大厦|金融|中心|办公/.test(name)){
      return 'office';
    }
    if(prog==='retail'||kind==='mall'||kind==='shop'||/shop|market|mall|store|grocery/.test(use)||/超市|便利|商场|百货|市场|杂货|商行/.test(name)){
      return 'retail';
    }
    if(kind==='residential'||kind==='house'||use==='residential'||/公寓|小区|宅|里|苑|楼/.test(name))return 'residential';
    return null;
  }

  function removeOutdoorAt(idx){
    const ev=outdoorEvts[idx];
    if(!ev)return;
    ev._removed=true;
    if(ev.towWreck){ev.towWreck.lost=true;ev.towWreck.towed=true;}
    if(Array.isArray(ev.bots))for(const b of ev.bots)if(b.towWreck){b.towWreck.lost=true;b.towWreck.towed=true;}
    if(typeof EventNPCs!=='undefined')EventNPCs.clear(ev);
    if(root&&ev.mesh)root.remove(ev.mesh);
    outdoorEvts.splice(idx,1);
  }
  function despawnIndoor(){
    if(!indoorEvt)return;
    indoorEvt._removed=true;
    if(typeof EventNPCs!=='undefined')EventNPCs.clear(indoorEvt);
    if(root&&indoorEvt.mesh)root.remove(indoorEvt.mesh);
    indoorEvt=null;
  }
  function spawnEncounter(evId,overridePos){
    const spec=SPECS[evId];
    if(driveway()||!spec||spec.kind==='indoor'&&G.inBuilding?.building?.newBay)return null;
    attachRoot();
    if(!root)return null;
    const isIndoor=spec.kind==='indoor';
    const maxOut=activeTheme().maxOutdoor||MAX_OUTDOOR;
    if(isIndoor)despawnIndoor();
    const traffic=spec.kind==='roving'||spec.id==='roving_bots_deadlock';
    const mesh=spec.build();

    let spot=overridePos;
    if(!spot){
      if(isIndoor)spot=pickIndoorSpot();
      else if(traffic)spot=pickRoadLane();
      else spot=pickStreetSpot(mesh,spec);
      if(traffic&&spot&&!spacedFromEvents(spot))return null;
    }
    if(!spot||!isIndoor&&stationSite(spot.x/T,spot.y/T))return null;

    if(!isIndoor)while(outdoorEvts.length>=maxOut)removeOutdoorAt(0);
    const baseY=spot.baseY!=null?spot.baseY:groundAt(spot.x,spot.y);
    mesh.position.set(spot.x/T,baseY,spot.y/T);
    mesh.rotation.y=spot.yaw||0;
    root.add(mesh);

    const ev={
      id:spec.id,kind:spec.kind,name:spec.name,label:spec.label,
      x:spot.x,y:spot.y,baseY,yaw:spot.yaw||0,
      speed:spec.speed||0,mesh,
      born:now(),expire:now()+(isIndoor?90:62),
      disrupted:false,disruptAt:0,nextPulse:0,shoutCd:now()+2
    };
    if(isIndoor){
      indoorEvt=ev;
      if(G.inBuilding)lastIndoorKey=G.inBuilding.id+'/'+(G.inBuilding.level||0);
    }else outdoorEvts.push(ev);
    // 自动将事件人物作为真实 G.npcs（带专属 AI）接入游戏 NPC 系统
    if(spec.npcs&&typeof EventNPCs!=='undefined'){
      const sy=Math.sin(ev.yaw),cy=Math.cos(ev.yaw);
      const specs=(spot.npcDefs||(typeof spec.npcs==='function'?spec.npcs(ev):spec.npcs)).map(sp=>({
        ...sp,
        indoor:isIndoor,
        x:ev.x+(cy*(sp.dx||0)+sy*(sp.dz||0))*T,
        y:ev.y+(-sy*(sp.dx||0)+cy*(sp.dz||0))*T,
        ang:sp.ang!=null?sp.ang:(Math.atan2(-(sp.dz||0),-(sp.dx||0)))
      }));
      ev.npcs=EventNPCs.spawnGroup(ev,specs);
    }else ev.npcs=[];
    return ev;
  }

  function pickOutdoorId(){
    const liveIds=new Set(outdoorEvts.map(e=>e.id));
    const wx=G.weather?.type||'clear';
    if(wx==='storm'&&Math.random()<.45){
      const c=['wx_storm_selfie','wx_rain_puddle','wx_rain_delivery_boat'].filter(id=>!liveIds.has(id));
      if(c.length)return c[Math.floor(Math.random()*c.length)];
    }
    if(wx==='rain'&&Math.random()<.42){
      const c=['wx_rain_puddle','wx_rain_delivery_boat'].filter(id=>!liveIds.has(id));
      if(c.length)return c[Math.floor(Math.random()*c.length)];
    }
    if(wx==='fog'&&Math.random()<.45&&!liveIds.has('wx_fog_mimic')){
      return 'wx_fog_mimic';
    }
    if(wx==='clear'&&Math.random()<.16&&!liveIds.has('wx_heat_iceblock')){
      return 'wx_heat_iceblock';
    }
    // 昼夜时段专属奇遇优先加权
    const tod=currentTimeOfDay();
    const timePool=Object.values(SPECS).filter(s=>s.kind==='time'&&s.timeOfDay===tod&&!liveIds.has(s.id)).map(s=>s.id);
    if(timePool.length&&Math.random()<.32){
      return timePool[Math.floor(Math.random()*timePool.length)];
    }
    const basePool=Object.values(SPECS).filter(s=>(s.kind==='roving'||s.kind==='street')&&!liveIds.has(s.id)).map(s=>s.id);
    // 叠加本局《今日潮湾头条》主题加权
    const th=activeTheme();
    const weighted=basePool.slice();
    for(const bid of th.boost||[]){
      if(SPECS[bid]&&SPECS[bid].kind!=='indoor'&&!liveIds.has(bid))weighted.push(bid,bid);
    }
    const fresh=weighted.filter(id=>!recentOut.includes(id));
    const list=fresh.length?fresh:(weighted.length?weighted:basePool);
    if(!list.length)return 'roving_sprinkler';
    const picked=list[Math.floor(Math.random()*list.length)];
    recentOut.push(picked);
    if(recentOut.length>10)recentOut.shift();
    return picked;
  }

  // =========================================================
  // 搅局演出与喜剧结算（全部 12 个事件）
  // =========================================================
  function disrupt(ev,via='use'){
    if(!ev||ev.disrupted)return false;
    ev.disrupted=true;
    ev.disruptAt=now();
    ev.expire=Math.min(ev.expire,now()+16);
    if(typeof EventNPCs!=='undefined')EventNPCs.disrupt(ev,via);
    const spot={x:ev.x,y:ev.y,floor:G.floor};
    const people=nearbyPeople(ev.x,ev.y,6.5*T);
    const cats=nearbyCats(ev.x,ev.y,6.5*T);
    const pur=nearbyPursuers(ev.x,ev.y,6.5*T);
    const th=activeTheme();
    const dctx={spot,people,cats,pur,foodMult:th.foodMult||1,catStunMult:th.catStunMult||1};
    if(extraBundle&&extraBundle.disruptExtra(ev,dctx))return true;
    if(moreBundle&&moreBundle.disruptMore(ev,dctx))return true;

    switch(ev.id){
      case 'roving_sprinkler':{
        sound(ev,'splash');
        if(typeof ring==='function')ring(ev.x,ev.y,'#7fe2ff',18,220,.48);
        tell(ev,'洒水车喷嘴被拧歪，司机慌神猛打方向盘连车带水罐失控冲向路边！','#7fe2ff',18);
        ev.runDrift=(Math.random()<.5?1:-1)*.34;
        for(const poo of G.poops)if(poo&&poo.floor===G.floor&&gap(poo,ev)<7*T){poo.r=Math.min(poo.r*1.45,46);poo.smear=1;}
        for(const n of people)knockPerson(n,ev,'洒水车失控冲过来啦！！',3.0);
        for(const c of cats)stunCat(c,4.5,'落汤鸡彻底罢工！');
        for(const u of pur)slowPursuer(u,4.0,'被高压水柱冲飞了！');
        emitNews('waterTruck',spot);emitQuote('waterTruck');
        break;
      }
      case 'roving_bots_deadlock':{
        sound(ev,'crash');
        if(typeof ring==='function')ring(ev.x,ev.y,'#ff784d',14,175,.42);
        tell(ev,'无人车激光雷达被糊！双车误判“前方畅通”全速盲冲撞向四周！！','#ffae52',18);
        const sy=Math.sin(ev.yaw),cy=Math.cos(ev.yaw);
        const mkBot=(mesh,localZ,initYaw,tiltSign)=>{
          if(mesh?.eyesOk)mesh.eyesOk.visible=false;
          if(mesh?.eyesErr)mesh.eyesErr.visible=true;
          const wx=ev.x+sy*localZ*T,wy=ev.y+cy*localZ*T;
          return {
            mesh,x:wx,y:wy,baseY:groundAt(wx,wy),
            yaw:initYaw,speed:9.6,crashed:false,crashAt:0,
            smokeT:0,tiltSign,life:0,hitSet:new WeakSet()
          };
        };
        // 切换至世界坐标由物理碰撞驱动，杜绝原地画圈穿墙
        if(ev.mesh){
          ev.mesh.position.set(0,0,0);
          ev.mesh.rotation.set(0,0,0);
        }
        const bA=mkBot(ev.mesh?.botA,-.95,ev.yaw+.42,1);
        const bB=mkBot(ev.mesh?.botB,.95,ev.yaw+P+.42,-1);
        ev.bots=[bA,bB];
        ev.botCause=typeof Evidence!=='undefined'&&Evidence.begin
          ?Evidence.begin('impact','失控无人配送车',ev,{scope:'street',x:ev.x/T,z:ev.y/T}):null;
        for(const b of ev.bots){
          if(b.mesh){b.mesh.position.set(b.x/T,b.baseY,b.y/T);b.mesh.rotation.set(0,b.yaw,0);}
        }
        emitNews('botDeadlock',spot);emitQuote('botLidar');
        break;
      }
      case 'roving_wedding_convoy':{
        triggerImpact(ev,ev.x,ev.y,{r:2.6,amount:12,blast:true,glass:true,crashCars:true,shake:.5,col:'#ff8fa8',label:'租借婚车连环追尾'});
        ev.crashed=true;ev.crashAt=now();
        const tw=dispatchEncounterTow(ev,{len:4.2,wid:1.65,kind:'z4'});
        if(tw&&tw.responding)ev.expire=Math.max(ev.expire,now()+48);
        tell(ev,'租来的婚车急刹连环追尾！新郎第一句话问的不是新娘，而是“押金还能退吗”！','#ff8fa8',18);
        for(let i=0;i<3;i++)dropFood(ev.x+(Math.random()-.5)*130,ev.y+(Math.random()-.5)*130,i%2?'milk':'cheese');
        for(const n of people)knockPerson(n,ev,'租车超时每分钟加收五百啊！！',2.8);
        for(const c of cats)stunCat(c,3.8,'围观豪车押金纠纷看愣了！');
        for(const u of pur)slowPursuer(u,3.5,'新郎拉着我问能不能算车险！');
        emitNews('weddingConvoy',spot);emitQuote('weddingConvoy');
        break;
      }
      case 'roving_sofa_movers':{
        triggerImpact(ev,ev.x,ev.y,{r:1.7,amount:7,shake:.3,col:'#ffae52',scatter:'stone',label:'搬家大沙发砸地'});
        tell(ev,'搬家师傅松手砸落三米沙发并顺势躺平：“今天不搬了，请按工伤走流程。”','#ffae52',18);
        for(const n of people)knockPerson(n,ev,'师傅别把沙发甩马路中间啊！',2.6);
        for(const c of cats)stunCat(c,4.2,'被路中大沙发挡得怀疑猫生！');
        for(const u of pur)slowPursuer(u,3.8,'绕不开这张三米摆烂沙发！');
        emitNews('sofaMovers',spot);emitQuote('sofaMovers');
        break;
      }
      case 'wx_rain_puddle':{
        sound(ev,'splash');
        if(typeof ring==='function')ring(ev.x,ev.y,'#7fe2ff',14,175,.45);
        tell(ev,'“绝对防滑大理石”遇雨即滑！验收员劈叉倒地仍举牌：“属正常磨合期！”','#8be4ff',18);
        if(ev.mesh?.puddle)ev.mesh.puddle.visible=false;
        if(ev.mesh?.brownPuddle)ev.mesh.brownPuddle.visible=true;
        for(const n of people)knockPerson(n,ev,'这防滑砖怎么比冰面还滑！！',3.0);
        for(const c of cats)stunCat(c,4.2,'在示范防滑砖上刹不住爪！');
        for(const u of pur)slowPursuer(u,4.0,'连验收员都站不起来了！');
        emitNews('rainFountain',spot);emitQuote('rainSuit');
        break;
      }
      case 'wx_storm_selfie':{
        triggerImpact(ev,ev.x,ev.y,{r:2.4,amount:14,blast:true,shake:.75,sfx:'boom',col:'#fff082',scatter:'fire',label:'雷暴自拍杆引雷'});
        tell(ev,'炸雷劈焦自拍杆砸裂路面！主播盯着 1% 电量喊：“家人们先点个关注！”','#fff082',18);
        if(ev.mesh?.afro)ev.mesh.afro.visible=true;
        if(ev.mesh?.bolt)ev.mesh.bolt.visible=true;
        for(const n of people)knockPerson(n,ev,'都劈焦了还在求一键三连啊！！',3.0);
        for(const c of cats)stunCat(c,4.4,'被天雷和敬业精神双重震慑！');
        for(const u of pur)slowPursuer(u,4.0,'先别管流量了躲雷吧！');
        emitNews('stormSelfie',spot);emitQuote('selfieZap');
        break;
      }
      case 'indoor_food_photo':{
        sound(ev,'splat');
        tell(ev,'精准空降三层奶油蛋糕！网红尖叫：我还没发朋友圈呢！！','#ff8fa8',18);
        if(ev.mesh?.cake)ev.mesh.cake.visible=false;
        if(ev.mesh?.splat)ev.mesh.splat.visible=true;
        rat.gut=CFG.gutMax;
        dropFood(ev.x+40,ev.y,'cheese');dropFood(ev.x-40,ev.y,'milk');
        for(const n of people)knockPerson(n,ev,'拍了一小时一口没吃上啊！！',2.8);
        for(const c of cats)stunCat(c,3.8,'糊了一脸奶油！');
        emitNews('foodPhoto',spot);emitQuote('cakePhoto');
        break;
      }
      case 'indoor_boss_ppt':{
        sound(ev,'click');
        tell(ev,'大饼 PPT 被切屏！全屋打工人欢呼“提前下班啦！”顺手挡住追兵！！','#ffd84d',18);
        if(ev.mesh?.ratScreen)ev.mesh.ratScreen.visible=true;
        for(const n of people)knockPerson(n,ev,'散会啦！感谢鼠总！！',2.4);
        for(const c of cats)stunCat(c,4.6,'被下班人潮挤在门外！');
        for(const u of pur)slowPursuer(u,4.2,'全是欢呼下班的员工过不去！');
        emitNews('bossPPT',spot);emitQuote('bossPPT');
        break;
      }
      case 'indoor_egg_rush':{
        sound(ev,'crash');
        if(typeof ring==='function')ring(ev.x,ev.y,'#ffdf4f',14,175,.42);
        tell(ev,'特价鸡蛋山崩塌！整片通道变身金黄“蛋液溜冰场”！！','#ffdf4f',18);
        if(ev.mesh?.eggStack)ev.mesh.eggStack.visible=false;
        if(ev.mesh?.yolkPool)ev.mesh.yolkPool.visible=true;
        dropFood(ev.x+35,ev.y+25,'cheese');dropFood(ev.x-35,ev.y-25,'milk');
        for(const n of people)knockPerson(n,ev,'我的限购鸡蛋滑出三米远！！',3.0);
        for(const c of cats)stunCat(c,4.2,'蛋液太滑根本刹不住爪！');
        for(const u of pur)slowPursuer(u,3.8,'满地蛋液原地劈叉！');
        emitNews('eggRush',spot);emitQuote('eggSlip');
        break;
      }
      case 'street_window_rig':{
        triggerImpact(ev,ev.x,ev.y,{r:2.1,amount:10,glass:true,shake:.4,col:'#ffd84d',scatter:'stone',label:'外墙吊篮坠落砸损'});
        tell(ev,'边绳崩断吊篮重重砸落！潮湾保险“零拒赔”横幅折成“零赔”，路人鼓掌称诚实！','#ffd84d',18);
        if(ev.mesh?.foam)ev.mesh.foam.visible=true;
        for(const n of people)knockPerson(n,ev,'快拍下来！潮湾保险终于诚实了一次！',3.0);
        for(const c of cats)stunCat(c,4.2,'被坠落吊篮和围观人群堵在原地！');
        for(const u of pur)slowPursuer(u,3.8,'别拍了！快把“拒”字拉平！');
        emitNews('windowSoap',spot);emitQuote('windowSoap');
        break;
      }
      case 'street_wanted_poster':{
        sound(ev,'click');
        tell(ev,'当事鼠当面往极丑通缉令盖章！物业大叔吓得把浆糊桶扣自己头上！！','#ffe159',18);
        if(ev.mesh?.stamp)ev.mesh.stamp.visible=true;
        if(ev.mesh?.bucketFloor)ev.mesh.bucketFloor.visible=false;
        if(ev.mesh?.bucketOnHead)ev.mesh.bucketOnHead.visible=true;
        for(const n of people)knockPerson(n,ev,'通缉令上的老鼠就在脚边！！',2.6);
        for(const c of cats)stunCat(c,3.8,'盯着抽象画像认不出真鼠！');
        for(const u of pur)slowPursuer(u,3.4,'这画像画得像谁啊？！');
        emitNews('wantedPoster',spot);emitQuote('wantedPoster');
        break;
      }
      case 'street_champion_poodle':{
        sound(ev,'splat');
        if(typeof ring==='function')ring(ev.x,ev.y,'#8a522a',12,155,.4);
        tell(ev,'¥2,800 棉花糖贵宾犬秒变泥点造型！狗主捂胸倒地：我的美容费！！','#ff9c5a',18);
        if(ev.mesh?.mudSpots)ev.mesh.mudSpots.visible=true;
        for(const n of people)knockPerson(n,ev,'冠军犬甩了一地泥点子！！',2.8);
        for(const c of cats)stunCat(c,4.0,'被甩毛贵宾犬糊了一身！');
        for(const u of pur)slowPursuer(u,3.4,'别挡着冠军犬甩毛！');
        emitNews('championPoodle',spot);emitQuote('championPoodle');
        break;
      }
    }
    return true;
  }

  // =========================================================
  // 每帧动画与状态更新
  // =========================================================
  function tickOne(ev,dt){
    if(!ev||!ev.mesh)return;
    const t=now(),m=ev.mesh;
    if(ev.id==='roving_sprinkler'){
      if(m.beacon)m.beacon.rotation.y+=dt*10;
      tickRovingVehicle(ev,dt,{
        runSpeed:8.6,radius:2.7,amount:14,maxRun:2.4,len:4.6,wid:1.68,kind:'waterTruck',
        label:'失控洒水车撞毁路产',
        crashMsg:'洒水车撞毁路边设施翻停，水箱彻底决堤：“今日洒水 KPI 超额完成！”'
      });
      if(m.wheels&&!ev.crashed)m.wheels.forEach(w=>{w.rotation.x+=dt*(ev.disrupted?8.6:ev.speed)*3;});
      if(m.spray){
        m.spray.visible=!ev.towWreck?.tow&&!ev.towWreck?.towed;
        const sc=ev.crashed?2.2:(ev.disrupted?(1.8+Math.sin(t*14)*.4):(1+Math.sin(t*8)*.12));
        m.spray.scale.set(sc,1,sc);
        if(ev.disrupted&&!ev.crashed)m.spray.rotation.y=Math.sin(t*9)*.7;
      }
      if(!ev.towWreck?.tow&&!ev.towWreck?.towed&&t>=ev.nextPulse){
        ev.nextPulse=t+.55;
        for(const poo of G.poops)if(poo&&poo.floor===0&&gap(poo,ev)<4.2*T){poo.r=Math.min(poo.r*1.12,42);poo.smear=.85;}
        for(const c of nearbyCats(ev.x,ev.y,4.4*T))stunCat(c,3.0,'被洒水车冲成落汤鸡！');
      }
      if(!ev.crashed&&t>=ev.shoutCd&&gap(ev,rat)<20*T){ev.shoutCd=t+8;tell(ev,'♪ 致爱丽丝~ 请注意避让洒水车 ♪','#8be4ff',13);}
    }else if(ev.id==='roving_bots_deadlock'){
      if(!ev.disrupted){
        if(m.botA)m.botA.position.z=-.95+Math.sin(t*7)*.07;
        if(m.botB)m.botB.position.z=.95-Math.sin(t*7)*.07;
        if(t>=ev.shoutCd&&gap(ev,rat)<16*T){ev.shoutCd=t+5.5;tell(ev,'您先请！不，您先请！正在为您礼貌死锁！','#63f0ff',13);}
      }else if(Array.isArray(ev.bots)){
        const wreckBot=(b,hitX,hitY,reason,hitCar,hitMesh)=>{
          if(b.crashed)return;
          b.crashed=true;b.crashAt=t;b.speed=0;
          // 撞击点轻微回弹，绝不穿进墙体内部
          b.x-=Math.sin(b.yaw)*.28*T;b.y-=Math.cos(b.yaw)*.28*T;
          b.baseY=groundAt(b.x,b.y);
          if(b.mesh){
            b.mesh.position.set(b.x/T,b.baseY+.08,b.y/T);
            b.mesh.rotation.set(-.22,b.yaw,b.tiltSign*.52);
            if(b.mesh.lid)b.mesh.lid.rotation.x=-.68;
          }
          sound(b,'boom');
          if(typeof ring==='function')ring(b.x,b.y,'#ff7a45',16,175,.42);
          if(typeof G!=='undefined'){G.shake=Math.max(G.shake||0,.48);G.shakeT=Math.max(G.shakeT||0,.22);}
          const at={x:hitX/T,y:b.baseY+.52,z:hitY/T,base:b.baseY,scope:'street'};
          if(typeof WRECK3!=='undefined'){
            if(WRECK3.scatter){WRECK3.scatter(at,'fire',10,1.05);WRECK3.scatter(at,'glass',6,.8);}
            if(WRECK3.plume)WRECK3.plume(at,'dust',.9,1.35);
          }
          // 真实破坏撞到的建筑墙体/花坛/街面设施或触发真实汽车事故！
          const doDamage=()=>{
            if(hitCar&&hitMesh&&typeof CITYPLAY!=='undefined'&&CITYPLAY.crashTraffic){
              try{CITYPLAY.crashTraffic(hitCar,hitMesh,true,'impact');}catch(_){}
            }
            if(typeof CITYDAMAGE!=='undefined'&&CITYDAMAGE.area){
              try{CITYDAMAGE.area(at,2.25,true,{amount:12,cars:false,blast:true});}catch(_){}
            }
          };
          if(ev.botCause&&typeof Evidence!=='undefined'&&Evidence.within)Evidence.within(ev.botCause,doDamage);
          else doDamage();
          const foods=['coffee','cheese','rice','banana'];
          for(let k=0;k<2;k++)dropFood(b.x+(Math.random()-.5)*75,b.y+(Math.random()-.5)*75,foods[Math.floor(Math.random()*foods.length)]);
          tell(b,reason==='car'?'失控无人车撞上轿车：“抱歉，已送达！”':reason==='wall'?'失控无人车撞毁墙体设施：“已为您破墙配送，请给五星！”':'无人车过热翻车：“配送完成，谢谢惠顾。”','#ffae52',16);
          const tw=dispatchEncounterTow(b,{len:1.8,wid:1.1,kind:'deliveryBot'});
          if(tw&&tw.responding)ev.expire=Math.max(ev.expire,t+48);
        };
        for(const b of ev.bots){
          if(!b.mesh)continue;
          if(b.crashed){
            syncEncounterTow(b,b.mesh,-.22,b.tiltSign*.52,null);
            if(!b.towWreck?.towed&&!b.towWreck?.tow&&t-b.crashAt<4.5&&t>=b.smokeT){
              b.smokeT=t+.65;
              if(typeof WRECK3!=='undefined'&&WRECK3.plume){
                WRECK3.plume({x:b.x/T,y:b.baseY+.55,z:b.y/T,base:b.baseY,scope:'street'},'dust',.55,.85);
              }
            }
            continue;
          }
          b.life+=dt;
          // 轻微偏航盲冲，模拟传感器失灵
          b.yaw+=b.tiltSign*dt*.42;
          const step=b.speed*dt*T;
          const nx=b.x+Math.sin(b.yaw)*step,ny=b.y+Math.cos(b.yaw)*step;
          // 沿途真实撞翻行人、警察追兵和追击猫
          for(const n of nearbyPeople(nx,ny,1.35*T)){
            if(!b.hitSet.has(n)){b.hitSet.add(n);knockPerson(n,b,'无人车失控撞人啦！！',2.8);sound(b,'crash');}
          }
          for(const u of nearbyPursuers(nx,ny,1.4*T)){
            if(!b.hitSet.has(u)){b.hitSet.add(u);slowPursuer(u,3.8,'被失控无人车撞翻了！');sound(b,'crash');}
          }
          for(const c of nearbyCats(nx,ny,1.4*T)){
            if(!b.hitSet.has(c)){b.hitSet.add(c);stunCat(c,4.0,'被失控无人车铲飞！');sound(b,'crash');}
          }
          // 真实检测撞击 3D 街道汽车（CL3）与 G.cars
          let hitCar=null,hitMesh=null;
          if(typeof CL3!=='undefined'&&CL3.impactCars){
            CL3.impactCars(nx/T,b.baseY,ny/T,1.15,(car,mesh)=>{
              if(hitCar||!car?.active||car.effect?.exploded)return;
              if(Math.hypot(car.x-nx/T,car.z-ny/T)<1.75){hitCar=car;hitMesh=mesh;}
            });
          }
          if(!hitCar&&Array.isArray(G.cars)){
            for(const c of G.cars){if(c&&!c.crashed&&!c.floor&&gap(c,{x:nx,y:ny})<2.0*T){hitCar=c;break;}}
          }
          if(hitCar){
            wreckBot(b,nx,ny,'car',hitCar,hitMesh);
            continue;
          }
          // 真实检测撞墙 / 撞街面设施（绝不穿模！）
          if(!openSpot(nx,ny,15)){
            wreckBot(b,nx,ny,'wall',null,null);
            continue;
          }
          b.x=nx;b.y=ny;b.baseY=groundAt(b.x,b.y);
          b.mesh.position.set(b.x/T,b.baseY,b.y/T);
          b.mesh.rotation.set(0,b.yaw,Math.sin(t*18)*.06);
          if(b.life>=2.8)wreckBot(b,b.x,b.y,'burnout',null,null);
        }
        if(ev.bots.length&&ev.bots.every(b=>b.towWreck?.towed))ev.expire=Math.min(ev.expire,t);
      }
    }else if(ev.id==='roving_wedding_convoy'){
      if(!ev.disrupted){
        tickRovingVehicle(ev,dt,{cruiseSpeed:ev.speed});
        if(m.groom)m.groom.position.y=Math.abs(Math.sin(t*5))*.12;
      }else{
        if(m.car2)m.car2.position.z+=(-3.15-m.car2.position.z)*Math.min(1,dt*12);
        if(m.car3)m.car3.position.z+=(-6.1-m.car3.position.z)*Math.min(1,dt*10);
        if(m.groom)m.groom.rotation.x+=(.65-m.groom.rotation.x)*Math.min(1,dt*10);
        syncEncounterTow(ev,m,0,0,ev);
      }
    }else if(ev.id==='roving_sofa_movers'){
      if(!ev.disrupted){
        if(m.sofa)m.sofa.position.y=.45+Math.abs(Math.sin(t*8))*.06;
      }else{
        if(m.sofa)m.sofa.position.y+=(0-m.sofa.position.y)*Math.min(1,dt*12);
        if(m.moverL){
          m.moverL.position.x+=(0-m.moverL.position.x)*Math.min(1,dt*8);
          m.moverL.position.y+=(.78-m.moverL.position.y)*Math.min(1,dt*8);
          m.moverL.rotation.z+=(1.48-m.moverL.rotation.z)*Math.min(1,dt*8);
        }
        if(m.moverR)m.moverR.rotation.x+=(1.35-m.moverR.rotation.x)*Math.min(1,dt*8);
        // 丢在车道上的三米大沙发会真实逼停/撞翻来车！
        if(!ev.sofaHitCar&&typeof CL3!=='undefined'&&CL3.impactCars){
          CL3.impactCars(ev.x/T,ev.baseY,ev.y/T,1.65,(car,mesh)=>{
            if(ev.sofaHitCar||!car?.active||car.effect?.crashed)return;
            ev.sofaHitCar=true;
            triggerImpact(ev,ev.x,ev.y,{r:2.0,amount:10,glass:true,shake:.45,hitCar:car,hitMesh:mesh,label:'轿车撞上路中大沙发'});
          });
        }
      }
    }else if(ev.id==='wx_rain_puddle'){
      if(ev.disrupted&&m.fountain){
        m.fountain.rotation.y+=dt*5;
        m.fountain.scale.y=Math.max(.2,1.1+Math.sin(t*14)*.25-(t-ev.disruptAt)*.06);
      }
      if(!ev.disrupted&&m.actors)m.actors.forEach((a,i)=>{a.position.y=Math.abs(Math.sin(t*3+i))*.04;});
    }else if(ev.id==='wx_storm_selfie'){
      if(ev.disrupted){
        if(m.bolt)m.bolt.visible=(t-ev.disruptAt)<.45;
        if(m.stick)m.stick.rotation.z+=(1.35-m.stick.rotation.z)*Math.min(1,dt*12);
        if(m.streamer){
          const a=(t-ev.disruptAt)*8;
          m.streamer.position.set(Math.cos(a)*1.6,Math.abs(Math.sin(t*18))*.24,Math.sin(a)*1.6);
          if(m.afro)m.afro.position.copy(m.streamer.position);
        }
      }else if(m.stick){
        m.stick.rotation.y=Math.sin(t*2.4)*.35;
      }
    }else if(ev.id==='indoor_food_photo'&&m.actors){
      if(ev.disrupted)m.actors.forEach((a,i)=>{a.position.y=Math.abs(Math.sin(t*16+i))*.24;});
    }else if(ev.id==='indoor_boss_ppt'){
      if(!ev.disrupted&&m.boss)m.boss.rotation.y=Math.sin(t*3)*.35;
      if(ev.disrupted&&m.workers)m.workers.forEach((w,i)=>{w.position.y=Math.abs(Math.sin(t*14+i))*.36;});
    }else if(ev.id==='indoor_egg_rush'&&m.shoppers){
      if(!ev.disrupted)m.shoppers.forEach((s,i)=>{s.position.y=Math.abs(Math.sin(t*7+i))*.08;});
      else m.shoppers.forEach((s,i)=>{s.rotation.x+=(1.35-s.rotation.x)*Math.min(1,dt*8);s.rotation.y+=dt*6*(i%2?1:-1);});
    }else if(ev.id==='street_window_rig'&&m.gondola){
      if(!ev.disrupted){
        m.gondola.position.y=3.8+Math.sin(t*2.1)*.28;
        m.gondola.rotation.z=Math.sin(t*1.7)*.05;
      }else{
        m.gondola.position.y+=(1.65-m.gondola.position.y)*Math.min(1,dt*9);
        m.gondola.rotation.z+=(.48-m.gondola.rotation.z)*Math.min(1,dt*9);
      }
    }else if(ev.id==='street_wanted_poster'&&m.uncle){
      if(ev.disrupted)m.uncle.position.y=Math.abs(Math.sin(t*14))*.2;
    }else if(ev.id==='street_champion_poodle'&&m.poodle){
      if(!ev.disrupted){
        m.poodle.position.y=Math.abs(Math.sin(t*6))*.08;
      }else{
        m.poodle.rotation.z=Math.sin(t*28)*.32; // 疯狂甩泥
        if(m.owner)m.owner.rotation.x+=(1.42-m.owner.rotation.x)*Math.min(1,dt*9);
      }
    }else if(!(extraBundle&&extraBundle.tickExtra(ev,dt))&&moreBundle){
      moreBundle.tickMore(ev,dt);
    }
    if(!ev.disrupted&&rat.dashT>0&&allowed()&&gap(rat,ev)<2.1*T){
      disrupt(ev,'dash');
    }
  }

  // =========================================================
  // 生命周期与外部钩子
  // =========================================================
  function sync(){
    if(run===G.pursuit&&root)return;
    reset();
  }
  function reset(){
    clearRoot();
    run=G.pursuit;
    nextOutT=now()+4+Math.random()*4;
    recentOut=[];
    attachRoot();
    rollTheme();
  }
  function emit(kind,data={}){
    if(kind==='reset'){reset();return;}
    if(!G.pursuit||!G3.started||G.over||!G.running)return;
    sync();
    if(kind==='drop'&&data.p&&data.p.fromRat&&!data.p.trail){
      const p=data.p;
      if(G.inBuilding){
        if(indoorEvt&&!indoorEvt.disrupted&&gap(p,indoorEvt)<3.4*T)disrupt(indoorEvt,'poop');
      }else{
        for(const ev of outdoorEvts){
          if(!ev.disrupted&&gap(p,ev)<3.4*T)disrupt(ev,'poop');
        }
      }
    }
  }
  function offer(){
    if(!G3.started||G.over||!G.running||!allowed())return null;
    sync();
    const list=G.inBuilding?(indoorEvt?[indoorEvt]:[]):outdoorEvts;
    let best=null,bestD=2.35*T;
    for(const cur of list){
      if(!cur||cur.disrupted||!cur.label)continue;
      const dist=gap(rat,cur);
      if(dist<=bestD){
        bestD=dist;
        best={
          kind:'worldEncounter',ref:cur,x:cur.x,y:cur.y,label:cur.label,r:2.35*T,
          anchor:{x:cur.x/T,z:cur.y/T,h:1.4,height:1.15,r:.7,base:cur.baseY||0}
        };
      }
    }
    return best;
  }
  function use(t){
    if(!t?.ref||!allowed())return false;
    sync();
    return disrupt(t.ref,'use');
  }
  function update(dt){
    if(!G3.started||G.over||!G.running){if(root)root.visible=false;return;}
    if(run!==G.pursuit)reset();
    if(driveway()){if(root)root.visible=false;return;}
    if(root)root.visible=!G.inBuilding?.riding&&!rat.stairway&&!rat.deck&&!BAYRAIL.active();
    if(G3.paused||!(dt>0)||(root&&!root.visible))return;
    const t=now();
    // 室内奇遇调度（覆盖 7 大类室内建筑）
    if(G.inBuilding){
      for(const o of outdoorEvts)if(o.mesh)o.mesh.visible=false;
      const ikey=G.inBuilding.id+'/'+(G.inBuilding.level||0);
      if(ikey!==lastIndoorKey){
        lastIndoorKey=ikey;
        despawnIndoor();
        const bld=G.inBuilding?.building;
        const isCinema=!!(bld&&(bld.name==='星光影城'||bld.use==='cinema'));
        const isCh3Site=!!(bld&&typeof Chapter3CBD!=='undefined'&&Chapter3CBD.stage>=1&&Chapter3CBD.stage<4&&
          ['bld-downtown-004','bld-downtown-016','bld-downtown-006','bld-downtown-010'].includes(bld.id));
        const isCh4Site=!!(bld&&typeof Chapter45MirrorMetro!=='undefined'&&Chapter45MirrorMetro.stage===1&&
          ['bld-civic-park-120','bld-civic-park-121','bld-civic-park-123'].includes(bld.id));
        const isCh78Site=!!(bld&&typeof Chapter78PortCape!=='undefined'&&Chapter78PortCape.activeStage>=1&&Chapter78PortCape.activeStage<3&&
          Chapter78PortCape.STORY_BUILDING_IDS.includes(bld.id));
        const isCh9Site=!!(bld&&typeof Chapter910SailFinale!=='undefined'&&Chapter910SailFinale.activeStage===1&&
          Chapter910SailFinale.STORY_BUILDING_IDS.includes(bld.id));
        const rk=(isCinema||isCh3Site||isCh4Site||isCh78Site||isCh9Site)?null:indoorRoomKind(G.inBuilding);
        if(rk&&Math.random()<.72){
          const map={
            dining:['indoor_food_photo','indoor_cafe_latte_art'],
            office:['indoor_boss_ppt','indoor_office_coffee_flood'],
            retail:['indoor_egg_rush','indoor_mall_mannequin'],
            hotel:['indoor_hotel_luggage','indoor_hotel_buffet_choco'],
            gym:['indoor_gym_protein','indoor_gym_yoga_balls'],
            hospital:['indoor_hospital_needle'],
            residential:['indoor_apt_cabbage','indoor_apt_mahjong']
          };
          const choices=map[rk];
          if(choices&&choices.length)spawnEncounter(choices[Math.floor(Math.random()*choices.length)]);
        }
      }
      if(indoorEvt){
        if(t>=indoorEvt.expire)despawnIndoor();
        else tickOne(indoorEvt,dt);
      }
    }else{
      if(indoorEvt){despawnIndoor();lastIndoorKey='';}
      for(const o of outdoorEvts)if(o.mesh)o.mesh.visible=!G.floor;
      if(!G.floor&&allowed()){
        const maxOut=activeTheme().maxOutdoor||MAX_OUTDOOR;
        if(outdoorEvts.length<maxOut&&t>=nextOutT){
          if(spawnEncounter(pickOutdoorId()))nextOutT=t+9+Math.random()*8;
          else nextOutT=t+4;
        }
        for(let i=outdoorEvts.length-1;i>=0;i--){
          const ev=outdoorEvts[i];
          const awaitingTow=(ev.towWreck&&!ev.towWreck.towed)||ev.bots?.some(b=>b.towWreck&&!b.towWreck.towed);
          if(!awaitingTow&&(t>=ev.expire||ev.towWreck?.towed||gap(ev,rat)>78*T)){
            removeOutdoorAt(i);
            nextOutT=Math.max(nextOutT,t+8+Math.random()*6);
          }else{
            tickOne(ev,dt);
          }
        }
      }
    }
    updateFX();
  }

  function blocks(users){
    if(G.inBuilding||G.floor)return;
    for(const ev of outdoorEvts){
      if(!ev||!ev.mesh||ev.towWreck?.towed)continue;
      if(!(ev.speed>0)&&!ev.crashed&&!ev.disrupted)continue;
      const yaw=ev.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw);
      const vx=ev.crashed?0:s*(ev.speed||0)*T, vy=ev.crashed?0:c*(ev.speed||0)*T;
      const h=ev.baseY||0;
      users.push({x:ev.x+s*1.2*T,y:ev.y+c*1.2*T,vx,vy,radius:1.25*T,height:h});
      users.push({x:ev.x-s*1.2*T,y:ev.y-c*1.2*T,vx,vy,radius:1.25*T,height:h});
    }
  }
  return {
    update,emit,offer,use,reset,blocks,
    ids:()=>Object.keys(SPECS),
    themes:()=>CITY_THEMES.slice(),
    theme:activeTheme,
    setTheme:rollTheme,
    active:()=>G.inBuilding?indoorEvt:(outdoorEvts[0]||null),
    activeList:()=>G.inBuilding?(indoorEvt?[indoorEvt]:[]):outdoorEvts.slice(),
    debugSpawn:(evId,pos)=>{if(run!==G.pursuit)reset();return spawnEncounter(evId,pos);}
  };
})();
