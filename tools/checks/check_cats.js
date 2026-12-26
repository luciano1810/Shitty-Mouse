// 由 verify_wildlife.cjs 在游戏脚本所在的 VM 中执行，不需要场景或渲染器。
(()=>{
  'use strict';
  const {axis,world,runway}=TIDE_SITE;
  function visit(x,y){
    rat.x=x*TILE;rat.y=y*TILE;G.t+=1;
    CITYCATS.update();
    for(const c of G.cats){
      assert.ok(!CITYCATS.forbidden(c.x/TILE,c.y/TILE),'猫停在禁区 '+c.area);
      for(const p of [c.cityHome,...c.patrol]){
        assert.ok(!isRoadCell(p.x,p.y) && CATPLACES.outdoor(p.x+.5,p.y+.5)>=0,'猫窝或巡逻点不合法 '+c.area);
      }
    }
  }
  const home=[22.5,16.5];
  visit(...home);
  const locals=G.cats.filter(c=>Math.hypot(c.x-rat.x,c.y-rat.y)<18*TILE);
  assert.ok(locals.length>=2,'老宅所在街区应有常住猫');
  switchFloor(1,true);CITYCATS.ensureArea();
  const upstairs=G.cats.slice();
  assert.ok(upstairs.length && upstairs.every(c=>c.floor===1 && !locals.includes(c)));
  switchFloor(0,true);CITYCATS.ensureArea();
  switchFloor(1,true);CITYCATS.ensureArea();
  assert.ok(upstairs.every(c=>G.cats.includes(c)),'阁楼只唤醒自己的猫');
  switchFloor(0,true);visit(...home);
  const serial=G.pursuit.catSerial;
  const highest=PURSUIT.tiers.at(-1);
  Object.assign(G.pursuit,{level:highest.level,loss:highest.min,tier:highest,next:null});
  visit(...home);
  assert.equal(G.pursuit.catSerial,serial,'升档不能补猫');
  assert.ok(G.cats.filter(c=>c.hunt).length<=CITYCATS.huntLimit(G.pursuit));
  const resident=locals[0],before=[resident.x,resident.y];
  // Fillers follow the street parcels. Select a real pool in this survey.
  const pool=CITY3D.fillers.find(f=>f.kind==='pool'&&f.w>=5&&f.h>=5&&!STREET_SPACE.reservedLot(f));
  assert.ok(pool,'地图必须保留真实水池');
  const water=[pool.x0+pool.w/2,pool.y0+pool.h/2];
  assert.ok(CATPLACES.hard(...water),'实际泳池水面必须禁止落脚');
  for(const [x,z] of [water,CITY3D.worksite.world(99.5,411.5),CITY3D.worksite.world(116.5,409.5)]){
    assert.ok(CATPLACES.outdoor(x,z)<0,'泳池和工地不能有住猫');
  }
  for(const bridge of CITY3D.bridges){
    const p=bridge.point(bridge.length/2,bridge.roadWidth/2+1);
    assert.ok(CATPLACES.outdoor(p.x,p.z)<0,'桥面不能有常住猫 '+bridge.name);
  }
  resident.x=water[0]*TILE;resident.y=water[1]*TILE;resident.stun=1;
  CITYCATS.finishMoves(actorInView);
  assert.deepEqual([resident.x,resident.y],before,'即使被推也不会站在泳池的水上');
  resident.stun=0;

  // 对面人行道之间隔着三格车道，允许追击过街，巡逻时不能直穿。
  visit(60.5,32.5);
  const across={x:56.5*TILE,y:rat.y};
  assert.ok(CITYCATS.route(across).some(p=>onRoad(p.x,p.y)));
  assert.ok(CITYCATS.direct(across,rat.x,rat.y));
  assert.ok(!CITYCATS.direct(across,rat.x,rat.y,true));
  // 午夜疯跑和随机激光不能横穿，主动引诱则可以，且必须保留原来的家。
  const saved=G.cats,probe={...resident,...across,safeX:across.x,safeY:across.y,path:[],state:'patrol'};
  G.cats=[probe];
  lureCats({cats:G.cats},rat.x,rat.y);
  assert.equal(probe.state,'patrol');
  probe.x=57.5*TILE;probe.chaos=1;CITYCATS.finishMoves(actorInView);
  assert.equal(probe.x,across.x);
  probe.chaos=0;
  assert.ok(lureCat(probe,rat.x,rat.y,4));
  const road=probe.path.find(p=>onRoad(p.x,p.y));
  assert.ok(road);
  probe.x=road.x;probe.y=road.y;CITYCATS.finishMoves(actorInView);
  assert.equal(probe.x,road.x);
  assert.strictEqual(probe.home,resident.home);
  probe.state='patrol';
  assert.ok(CITYCATS.needsReturn(probe));
  G.cats=saved;

  for(const point of [axis(20),axis(runway.length-20),axis(194,30),
    ...runway.links.map(s=>axis(s,60)),world(40,58),axis(194)]){
    visit(...point);
    assert.ok(CATPLACES.outdoor(...point)<0,'机场专用区域漏判 '+point);
    assert.equal(G.pursuit.nearCats,0,'机场不应出现猫 '+point);
  }
  const nearby={x:rat.x+2*TILE,y:rat.y};
  assert.ok(CITYCATS.route(nearby).length,'允许实际追来的猫进入机场');
  assert.ok(CITYCATS.humanRoute(nearby).length,'猫的禁区不能阻断人类追兵');
  assert.ok(locals.every(c=>!G.cats.includes(c)));
  visit(...home);
  assert.ok(locals.every(c=>G.cats.includes(c)),'重访必须唤醒同一对象');
  const stable=G.pursuit.catSerial;
  resident.dead=true;resident.deadT=.01;
  updateCat(resident,.03);CITYCATS.finishMoves(actorInView);
  visit(...axis(194));visit(...home);
  assert.ok(!G.cats.some(c=>c.area===resident.area),'死亡后本局不重生');
  assert.equal(G.pursuit.catSerial,stable,'往返同一街区不能新建猫');

  // 直接出现在桥中或机场匝道时，没有从街面跟来的猫。
  for(const h of [CITY3D.highways.find(h=>!h.airport && h.points.some(p=>p.y>3)),
    CITY3D.highways.find(h=>h.airport && h.access)]){
    const p=h.points.find(p=>h.airport?p.y<.24:p.y>3);
    rat.deck={...p,h,lateral:0};rat.x=p.x*TILE;rat.y=p.z*TILE;
    assert.equal(TRANSIT_CATS.update(.03),0);
    rat.deck=null;TRANSIT_CATS.update(.03);
  }
  assert.equal(G.pursuit.catSerial,stable);

  // 两段短直道的里程都从零开始，过接缝时猫必须从原处追上来。
  const segment=z=>({access:true,length:1,points:[0,1].map(s=>({x:58.5,z:z+s,y:.05,w:4,s}))});
  const first=segment(31),second=segment(32),follower=locals[1];
  const den=follower.home;
  rat.inv=0;
  Object.assign(follower,{x:58.5*TILE,y:30*TILE,hunt:true,state:'chase'});
  for(let i=0;i<60;i++){
    const h=i<5?first:second,s=Math.min(.8,(i<5?i:i-5)/5);
    rat.deck={...h.points[0],h,s,lateral:0,z:h.points[0].z+s};
    rat.x=rat.deck.x*TILE;rat.y=rat.deck.z*TILE;
    const y=follower.y;
    TRANSIT_CATS.update(.03);
    assert.ok(Math.abs(follower.y-y)<=follower.def.speed*.03+1e-6,'换段时发生瞬移');
  }
  assert.strictEqual(follower.deck,second);
  rat.deck=null;TRANSIT_CATS.update(.03);
  assert.equal(G.cats.filter(c=>c===follower).length,1,'下桥后应还原同一只猫');
  assert.strictEqual(follower.home,den,'下桥不应改写原来的窝');

  // 追丢后不能把桥上的猫直接送回窝。
  Object.assign(follower,{x:58.5*TILE,y:30*TILE,hunt:true,state:'chase'});
  rat.deck={...first.points[0],h:first,lateral:0};
  rat.x=58.5*TILE;rat.y=31*TILE;
  for(let i=0;i<12;i++)TRANSIT_CATS.update(.03);
  rat.deck=null;rat.x+=30*TILE;
  for(let i=0;i<50 && !G.cats.includes(follower);i++){
    const y=follower.y;
    TRANSIT_CATS.update(.03);
    assert.ok(Math.abs(follower.y-y)<=follower.def.speed*.03+1e-6,'返程不能瞬移');
  }
  assert.ok(G.cats.includes(follower));
  assert.equal(follower.y,30*TILE);

  // 跨接缝已开始、还未落脚时点燃下一段。原路撤回，不能跨火或瞬移上桥。
  Object.assign(follower,{x:58.5*TILE,y:30*TILE,hunt:true,state:'chase',stun:0});
  rat.inv=0;
  const next=segment(32.7);
  for(let i=0;i<40;i++){
    const h=i<3?first:next;
    rat.deck={...h.points[0],h,lateral:0};
    rat.x=rat.deck.x*TILE;rat.y=rat.deck.z*TILE;
    TRANSIT_CATS.update(.03);
    if(follower.deck===first&&follower.y>31.1*TILE)break;
  }
  assert.ok(follower.deck===first&&follower.y>31.1*TILE,'确实已起步跨段');
  const landingFire={x:rat.x,y:rat.y,scope:'street',base:.05,r:20,life:3};
  G.fires.push(landingFire);
  for(let i=0;i<45&&!G.cats.includes(follower);i++){
    const y=follower.y;
    TRANSIT_CATS.update(.03);
    assert.ok(Math.abs(follower.y-y)<=follower.def.speed*.03+1e-6&&follower.y<landingFire.y-TILE,'回撤中不能瞬移或穿火');
  }
  assert.ok(G.cats.includes(follower)&&follower.y===30*TILE,'同一只猫应沿安全足迹退回');
  G.fires.pop();rat.deck=null;TRANSIT_CATS.update(.03);

  // 只替换依赖站台模型的坐标查询，验证空站、随行、出站、再次进站。
  const {catZone}=BAYRAIL;
  let stop={mode:'hall',key:'test:hall',y:-5};
  BAYRAIL.catZone=()=>stop;
  try{
    rat.x=follower.x;rat.y=follower.y;
    METRO_CATS.update(0);
    assert.equal(METRO_CATS.visible().length,0);
    METRO_CATS.leave();
    stop={mode:'lobby',key:'test:entrance',y:.13};
    follower.hunt=true;follower.state='chase';
    METRO_CATS.update(0);
    assert.strictEqual(METRO_CATS.visible()[0],follower);
    assert.ok(!G.cats.includes(follower));
    METRO_CATS.leave();
    assert.equal(G.cats.filter(c=>c===follower).length,1);
    assert.strictEqual(follower.home,den);
    follower.hunt=false;
    METRO_CATS.update(0);
    assert.equal(METRO_CATS.visible().length,0);
    assert.equal(G.pursuit.catSerial,stable);
  }finally{
    METRO_CATS.leave();
    BAYRAIL.catZone=catZone;
  }

  // 走过楼梯的访客不能成为本层新居民，也不应接替原住猫。
  G.cats.splice(G.cats.indexOf(follower),1);
  switchFloor(1,true);CITYCATS.arrive(follower);CITYCATS.ensureArea();
  assert.strictEqual(follower.home,den);
  assert.ok(follower.visit && G.cats.length===upstairs.length+1);
  G.cats.splice(G.cats.indexOf(follower),1);
  switchFloor(0,true);CITYCATS.arrive(follower);CITYCATS.ensureArea();
  assert.ok(!follower.visit);
  assert.strictEqual(follower.home,den);
  assert.equal(G.pursuit.catSerial,stable);

  // 已在车道内且正前方有障碍，人和猫都应斜向撤离。楼上的火和已熄灭的火不能把他们赶走。
  const x=58.5*TILE,y=53.5*TILE,blocked=isBlockedAt;
  const pedestrian=spawnNPC('walker',58.5,53.5,{seed:7104});
  Object.assign(pedestrian,{x,y,vx:0,vy:0,floor:0});
  Object.assign(follower,{x,y,deckY:0,floor:0});
  const fire={x:x-68,y,r:18,scope:'street',base:3.4,life:4};
  G.fires.push(fire);
  try{
    isBlockedAt=(u,v)=>u>x+10&&Math.abs(v-y)<12;
    assert.ok(!CatQueries.escape(follower)&&!npcAvoidFire(pedestrian,.05),'不能跨层受惊');
    fire.base=0;
    assert.ok(isRoadPoint(x,y)&&!npcPassable(x,y),'车道内不应成为普通步行目的地');
    const direction=CatQueries.escape(follower);
    assert.ok(direction.dx>0&&Math.abs(direction.dy)>.5,'猫应侧身绕墙');
    assert.ok(npcAvoidFire(pedestrian,.05)&&pedestrian.vx>0&&pedestrian.vy*direction.dy>0,'人和猫应选择同侧出口');
    integrateWalk(pedestrian,.05,x,y);
    assert.ok(pedestrian.x>x&&(pedestrian.y-y)*direction.dy>0,'不能被回人行道的逻辑推回火场');
    fire.life=0;
    assert.ok(!CatQueries.escape(follower)&&!npcAvoidFire(pedestrian,.05),'火已熄灭应恢复行动');
  }finally{G.fires.pop();isBlockedAt=blocked;}

  // C01: 高架/阁楼/地铁的噪声不应扩大街面常住猫的搜索半径；同层街面噪声 > 35 才会 +2。
  {
    let rx=60.5,ry=32.5;
    findOpen:for(let z=6;z<MAP[0].grid.length-6;z++){
      for(let x=6;x<MAP[0].grid[z].length-20;x++){
        let ok=true;
        for(let dx=0;dx<=15;dx++){
          if(MAP[0].grid[z][x+dx]!=='='&&MAP[0].grid[z][x+dx]!=='y'){ok=false;break;}
          if(isBlockedAt((x+dx+.5)*TILE,(z+.5)*TILE,12)){ok=false;break;}
        }
        if(ok){rx=x+.5;ry=z+.5;break findOpen;}
      }
    }
    visit(rx,ry);
    const savedCats=G.cats,savedSurface=G.surfaceNoise;
    const px=rx+14,py=ry;
    const probe={...locals[0],id:'street',x:px*TILE,y:py*TILE,safeX:px*TILE,safeY:py*TILE,
      floor:0,deckY:undefined,visit:null,home:{x:px*TILE,y:py*TILE},state:'patrol',hunt:false,
      dead:false,onFire:null,stun:0,slideT:0,chaos:0,path:[]};
    try{
      G.cats=[probe];G.surfaceNoise=[];
      const oldEarly=TideStory.isEarlyQuestGrace;
      TideStory.isEarlyQuestGrace=()=>false;
      const runAssign=()=>{
        G.t+=1;rat.x=rx*TILE;rat.y=ry*TILE;
        G.pursuit.level=1;G.pursuit.loss=0;G.pursuit.region={heat:0};
        CITYCATS.update();
      };
      // 14 steps away on open sidewalk/road — beyond base 13, inside boosted 15.
      recordSurfaceNoise(60,{scope:'street',base:6.5});
      recordSurfaceNoise(60,{scope:'attic',base:FLOOR1_Y});
      recordSurfaceNoise(60,{scope:'metro',base:-5});
      runAssign();
      assert.equal(probe.hunt,false,'其他高度/空间的噪声不应扩大大街猫的搜索半径');
      recordSurfaceNoise(50,{scope:'street',base:0});
      runAssign();
      assert.equal(probe.hunt,true,'同层街面噪声 > 35 应将搜索半径扩大 2 格');
      TideStory.isEarlyQuestGrace=oldEarly;
    }finally{
      G.cats=savedCats;G.surfaceNoise=savedSurface;
    }
  }

})();
