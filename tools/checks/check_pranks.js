// Loaded in the same vm as the Godot game scripts, after buildGround/buildAttic.
(()=>{
  'use strict';
  const original=MAP[0],current=CITYGAME.current,started=G3.started,paused=G3.paused;
  const oldG={...G},oldRat={...rat};
  const T=TILE;
  const set=(x,y)=>Object.assign(rat,{x:x*T,y:y*T,ang:0,vx:0,vy:0});
  const tick=(count=1)=>{for(let i=0;i<count;i++){G.t+=1/60;Pranks.update(1/60);}};
  function run(){
    G3.started=true;G3.paused=false;
    Object.assign(G,{running:true,over:false,t:5,floor:0,inBuilding:null,inHole:false,fall:false,
      poops:[],npcs:[],owners:[],items:[],cats:[],foods:[],cars:[],news:[],killfeed:[],parts:[],texts:[],rings:[],
      total:0,chain:0,evt:null,quest:null,weather:{rain:0}});
    Object.assign(rat,{hero:'rat',stairway:null,deck:null,pushed:null,spray:null,charging:false,dashT:0,slipT:0,hidden:0});
    PURSUIT.reset();Evidence.reset();Casebook.reset();Stains.reset();Senses.reset();Pranks.reset();
    FX3.init(new THREE.Scene(),new THREE.PerspectiveCamera());
    set(HX(18.8),HY(12.6));tick();
    const bot=Pranks.robot();
    assert.ok(bot&&bot.speed>0,'客厅出现移动的保洁机器人');
    const p={x:bot.x,y:bot.y,type:'normal',r:22,floor:0,grip:3,fresh:1,life:0,fromRat:true,trailGroup:1};
    const root=Evidence.begin('drop','原始污迹',p);
    G.poops.push(p);tick(90);
    assert.ok(G.poops.length>2,'扫地机按路程留痕');
    assert.ok(G.poops.every(d=>Evidence.of(d)===root));
    assert.equal(G.total,0);assert.ok(G.pursuit.loss>=1800,'扫地机全屋涂污应计入真实定损');
    const n=spawnNPC('walker',17.5,16.5);
    G.npcs.push(n);Pranks.emit('mop',{p,n});
    for(let i=0;i<4;i++){n.x+=.53*T;tick();}
    const streaks=G.poops.filter(d=>d.moppedBy===n);
    assert.ok(streaks.length>=2&&streaks.at(-1).r>streaks[0].r);
    assert.ok(streaks.every(d=>d.prank&&Evidence.of(d)===root));
    // 第五步也要落在餐桌与书架间的过道，避开阅读椅。
    const walker=spawnNPC('walker',HX(14),HY(11));
    G.npcs.push(walker);Pranks.emit('shoe',{p,n:walker});
    const count=G.poops.filter(d=>d.prank&&d.r<13).length;
    for(let i=0;i<5;i++){walker.x+=.4*T;tick();}
    assert.equal(G.poops.filter(d=>d.prank&&d.r<13).length,count+1,'第五步留下有滑度的鞋印');
    const shop=SUPERMARKETS[0];
    assert.ok(shop,'旧城超市已登记');
    set((shop.bx0+shop.bx1+1)/2,shop.by1-.32);tick();
    assert.equal(Pranks.offer()?.ref.key,'cart','旧城超市的入口有可乘坐的车');
    const escalator=MAP[0].objs.find(o=>o.kind==='escalator');
    const s=OldStairs.shape(escalator);
    rat.stairway={s,u:s.run-.1,y:s.rise-.04,v:0};
    const passage={...p,x:(s.x+s.run-.1)*T,y:s.z*T,grip:2};
    CITYGAME.dropInTransit(passage);
    // Capture the post-surface allowance, including any accumulated 120% bonus.
    const onEntry=passage.grip;
    assert.ok(onEntry===2||onEntry===3);
    tick(16);
    assert.ok(passage.deckY<0&&passage.grip===0);
    tick(36);assert.ok(passage.deckY>0);
    assert.equal(passage.grip,onEntry,'离开扶梯带轮后还原实际可踩次数');
    const list=CITYGAME.transitPiles();
    list.splice(list.indexOf(passage),1);Stains.resume(passage);
    rat.stairway=null;
    // 切到无隔墙的局部网格，只替换楼层和坐标，不替换游戏的交互与接触逻辑。
    const free=[],grid=Array.from({length:28},(_,y)=>Array.from({length:28},(_,x)=>{
      if(x>1&&x<26&&y>1&&y<26)free.push({x,y});
      return '.';
    }));
    function room(program,building,extra={}){
      MAP[0]={grid,free,objs:[]};
      G.inBuilding={level:extra.level||0,id:building.id,building};
      G.npcs=[];G.cats=[];G.poops=[];G.foods=[];
      const plan={x0:2,y0:2,w:24,h:24,level:0,buildingId:building.id,grid,program,
        objs:[],spawn:{x:2.5*T,y:14.5*T},entrance:{dir:'W'},...extra};
      CITYGAME.current=()=>({building,plan});
      set(plan.spawn.x/T,plan.spawn.y/T);tick();
      assert.notEqual(Pranks.robot(),bot,'换层后不应保留老宅的扫地机');
      if(Pranks.robot())assert.equal(Pranks.robot().floor,G.floor);
    }
    function seek(key){
      for(let y=2;y<26;y++)for(let x=2;x<26;x++){
        set(x+.5,y+.5);
        const t=Pranks.offer();
        if(t&&t.ref.key===key){set(t.x/T,t.y/T);return t;}
      }
      assert.fail('找不到可使用的 '+key);
    }
    room('lobby',{complex:true,id:'mall'},{atrium:{}});
    const belt=seek('belt'),moving={...p,x:belt.x,y:belt.y,grip:2};
    G.poops=[moving];set(14,14);tick(15);
    assert.ok(moving.prankLift>0&&Math.hypot(moving.x-belt.x,moving.y-belt.y)>1);
    tick(116);assert.ok(moving.prankLift<0&&moving.grip===0,'踏板在端部卷入');
    tick(45);assert.ok(moving.prankLift>0&&moving.grip===2,'同一坨从另一端返回');
    const cart=seek('cart');
    assert.ok(Pranks.use(cart));tick(25);
    assert.ok(rat.prankLift>0&&Pranks.offer()?.rider,'坡道上的购物车');
    tick(6);assert.ok(Pranks.use(Pranks.offer()));tick();
    assert.ok(!cart.ref.rider);
    const door=seek('door');assert.ok(Pranks.use(door));
    const cat={x:door.x+.56*T,y:door.y,floor:0,state:'chase',stun:0,stray:false};G.cats=[cat];tick(10);
    assert.equal(door.ref.rider,cat);
    tick(110);assert.equal(door.ref.rider,null);
    room('office',{id:'office'},{work:{type:'desks'}});
    assert.ok(Pranks.robot()?.path.length>=2,'空旷办公楼应独立生成清扫路线');
    assert.ok(Pranks.use(seek('copy')));tick(24);
    const clerk=spawnNPC('commuter',11,12);
    Object.assign(clerk,{seatMix:1,post:{office:true,seat:{seed:34}}});
    G.npcs=[clerk];
    set(11.5,11.65);
    const seat={kind:'chair',x:11,y:12,w:1,h:1,seatX:11.5,seatZ:12.5,desk:1,seed:34};
    const plan=CITYGAME.current().plan;
    plan.objs.push(seat);
    const kit=interiorKit(CONTACT3,OldFixtures.kit.partFinish);
    const roomView=roomFurniture(kit,OldFixtures,CONTACT3,roomProps(kit));
    const build=roomView.buildFurnitureSteps(plan,{geos:[],texs:[],mats:[]});
    while(!build.next().done){}
    Pranks.emit('impact',{o:seat});
    tick(9);
    const chair=seat.fragments.find(f=>f.geometry?.name==='casterChair');
    assert.ok(Math.hypot(clerk.x/T-11.5,clerk.y/T-12.5)>.5);
    assert.ok(Math.hypot(placedBuffer(chair)[12]-clerk.x/T,placedBuffer(chair)[14]-clerk.y/T)<.001);
    assert.ok(!CONTACT3.roomBlocked(plan,11.683,12.679,.04),'滑行后原地不再有椅腿');
    CITYPARTS.remove(seat,true);
    tick();
    assert.ok(!Pranks.chairNpc()&&!placedBuffer(chair).some(Boolean),'途中损毁后座椅不会复原');
    set(13,14);
    const vending={type:'vending',px:rat.x+T*.74,py:rat.y};
    Pranks.emit('impact',{o:vending});tick(63);
    assert.ok(G.foods.length>0&&G.foods.length<8);
    tick(85);assert.equal(G.foods.length,8);
    Pranks.emit('impact',{o:vending});tick(145);assert.equal(G.foods.length,8);
    room('gym',{id:'club'});
    const gym=seek('gym');assert.ok(Pranks.use(gym));tick();
    assert.ok(gym.ref.on>G.t&&rat.prankLift>0);
    const angle=gym.ref.a;
    rat.vx=Math.cos(angle)*CFG.ratSpeed;rat.vy=Math.sin(angle)*CFG.ratSpeed;
    G.cats=[{x:rat.x-.6*T*Math.cos(angle),y:rat.y-.6*T*Math.sin(angle),floor:0,
      state:'chase',vx:rat.vx,vy:rat.vy}];
    for(let i=0;i<20;i++){
      for(const actor of [rat,G.cats[0]]){actor.x+=actor.vx/60;actor.y+=actor.vy/60;}
      tick();
    }
    assert.ok(gym.ref.pair&&G.cats[0].prankLift>0,'追来的猫与主角同上跑台');
    assert.ok(Math.hypot(rat.x-gym.x,rat.y-gym.y)<.1,'跑带抵消正常步幅');
    room('lobby',{id:'hotel',kind:'hotel'});
    const guests=G.npcs.filter(n=>n.party==='wedding');
    assert.equal(guests.length,3);tick(2);
    const arch=seek('wedding').ref;
    const dx=(guests[2].x-arch.x)/T,dz=(guests[2].y-arch.y)/T;
    const cos=Math.cos(arch.a),sin=Math.sin(arch.a);
    assert.ok(dz*cos-dx*sin<0||Math.abs(dx*cos+dz*sin)>1.15,'伴郎让开合照镜头');
    room('restaurant',{id:'hotel',kind:'hotel'},{level:1});
    const buffet=seek('buffet');assert.ok(Pranks.use(buffet));
    assert.ok(!buffet.ref.m.visible&&G.foods.length>0);
    // 用实际门牌和程序化布局复核可发现性。保留家具阻挡和原世界坐标。
    const same={};
    for(const [name,level,keys] of [
      ['滨江国际中心',1,['copy']],['铁港大厦',1,['copy']],
      ['南湾酒店',1,['wedding','buffet']],['南湾酒店',2,['gym']],
      ['中城购物中心',0,['belt','cart','door']],['中城购物中心',1,['cart']]
    ]){
      const building=CITY3D.allBuildings.find(o=>o.name===name),plan=FloorPlans.generate(building,level);
      const grid=[],free=[];
      plan.grid.forEach((row,j)=>{
        const y=j+plan.y0;
        grid[y]=[];
        row.forEach((ch,i)=>{
          const x=i+plan.x0;
          grid[y][x]=ch;
          if(!BLOCK.has(ch))free.push({x,y});
        });
      });
      Object.assign(same,{grid,free,objs:plan.objs});
      MAP[0]=same;G.inBuilding={id:building.id,building,level};
      G.npcs=[];G.cats=[];G.poops=[];G.foods=[];
      CITYGAME.current=()=>({plan,building});
      set(plan.spawn.x/T,plan.spawn.y/T);tick();
      const seen=new Set();
      for(const q of free){
        set(q.x+.5,q.y+.5);
        const t=Pranks.offer();
        if(t)seen.add(t.ref.key);
      }
      for(const k of keys)assert.ok(seen.has(k),name+' '+(level+1)+'F '+k);
      if(keys.includes('copy')&&!plan.skyline)assert.ok(plan.objs.some(o=>o.kind==='chair'&&o.desk!=null));
    }
  }
  try{run();}
  finally{
    Pranks.reset();CITYGAME.current=current;MAP[0]=original;
    Object.assign(G,oldG);Object.assign(rat,oldRat);G3.started=started;G3.paused=paused;
  }
})();
