// node tools/checks/verify_wildlife.cjs tools/checks/check_slam.js
(()=>{
  'use strict';
  const x=15*TILE,y=23.5*TILE;
  Object.assign(G3,{started:true,paused:false});
  Object.assign(G,{running:true,over:false,t:10,livedTime:10,floor:0,inBuilding:null,
    inHole:false,poops:[],cats:[],npcs:[],owners:[],cars:[],foods:[],evt:null,quest:null});
  PURSUIT.reset();Casebook.reset();Senses.reset();Stains.reset();
  FX3.init(new THREE.Scene(),new THREE.PerspectiveCamera());
  function setup(hero='rat',type='cheese'){
    resetPlayer();
    Object.assign(rat,{x,y,ang:0,hero,gutTypes:[type]});
    G.poops=[];G.npcs=[];G.cats=[];G.hitStop=0;
  }
  function step(n=1,dt=1/60){
    for(let i=0;i<n;i++){
      G.t+=dt;rat.cd=Math.max(0,rat.cd-dt);
      updateJump(dt);syncCarSupportAfterMove();Slam.aim();
    }
  }
  function tap(){
    PlayInput.key('Space',true);PlayInput.key('Space',false);
  }
  function dive(dt=1/60){
    tap();
    assert.ok(rat.slam?.diving);
    playerVelocity({run:true,x:1,y:0},dt,()=>assert.fail('急坠时不能发起冲刺'));
    assert.equal(rat.vx,0);
    for(let i=0;i<60&&rat.slam?.diving;i++)step(1,dt);
    assert.ok(!rat.slam?.diving);
  }
  for(const hero of HERO3.roster){
    setup(hero.id);
    const p=releasePile(0),gut=rat.gut,drops=G.total,loss=G.pursuit.loss;
    tap();step(10);
    assert.equal(rat.slam.mark,p,hero.id+' 原地起跳进入瞄准范围');
    dive(1/31);
    assert.ok(p.flat&&!p.grip&&rat.jumpVy>6&&rat.slam.chain===1,hero.id+' 急坠落点应只弹起一次');
    assert.equal(rat.gut,gut);assert.equal(G.total,drops);
    assert.equal(G.pursuit.loss,loss,'只有反弹不应计费');
    step(12);assert.equal(rat.slam.mark,null);
    dive();
    assert.equal(rat.jumpY,0);assert.equal(rat.slam,null);
  }

  setup('rat','banana');
  const p=releasePile(0);
  const actor=(dx,extra={})=>Object.assign(spawnNPC('walker',15,23),{floor:0,x:p.x+dx,y:p.y,state:'walk'},extra);
  const cat=Object.assign(makeCat('orange',(p.x+45)/TILE,p.y/TILE,0),{state:'chase',hunt:true});
  const high=Object.assign(makeCat('orange',(p.x+18)/TILE,p.y/TILE,0),{deckY:6});
  const person=actor(68),down=actor(50,{state:'slip'}),wall=actor(37,{y:p.y-30});
  G.cats=[cat,high];G.npcs=[person,down,wall];
  const sight=lineOfSight;
  try{
    lineOfSight=(ax,ay,bx,by)=>by!==wall.y&&sight(ax,ay,bx,by);
    tap();step(13);dive();
  }finally{lineOfSight=sight;}
  assert.ok(cat.slideVX>1000&&person.slipVx>900,'香蕉把猫和路人向外甩');
  assert.ok(!high.slideT&&!down.slipT&&!wall.slipT);
  assert.equal(Evidence.of(cat),Evidence.of(p));
  assert.equal(Evidence.of(person),Evidence.of(p));
  assert.equal(G.pursuit.ledger.slamHit.count,1,'每次震圈只收一笔');
  assert.equal(Evidence.report().accounted,G.pursuit.loss);
  G.cats=[];G.npcs=[];
  const firstSpeed=rat.jumpVy;
  for(const count of [2,3]){
    step(16);
    rat.gutTypes=[count===2?'soda':'cheese'];
    const next=releasePile(0);
    assert.ok(next.airdrop);
    step(4);
    assert.equal(rat.slam.mark,next);
    rat.stamina=14;rat.dashCd=.5;
    dive();
    assert.equal(rat.slam.chain,count);
    if(count===2)assert.ok(rat.jumpVy>firstSpeed+2&&rat.stamina===14);
  }
  assert.equal(rat.stamina,CFG.staminaMax);assert.equal(rat.dashCd,0);
  step(80);
  assert.equal(rat.slam,null);
  assert.equal(Casebook.snapshot().slam,3);

  setup();
  const spent=releasePile(0);
  tap();step(12);tap();
  spent.grip=0;
  G.poops.push(...[{trail:true},{drip:true},{floor:1},{onSupport:true},{deckY:3},{fromRat:false}]
    .map(flags=>({...spent,grip:1,...flags})));
  step(15);
  assert.ok(!rat.slam&&!rat.jumpY&&!spent.flat,'落地按实际剩余滑度和层级判定');
  setup();
  tap();step(36);tap();
  assert.ok(rat.jumpBuf>0&&!rat.slam.diving,'落地前的普通连跳仍可预输入');
  step(8);
  assert.ok(rat.jumpVy>0);
  rat.deck={y:5};Slam.aim();assert.equal(rat.slam,null);
  setup();
  tap();step(14);tap();
  assert.ok(rat.slam.diving);
  const late=releasePile(0);
  assert.ok(late.airdrop&&rat.jumpVy>0&&!rat.slam.diving,'空投可取消急坠');
  resetPlayer();assert.equal(rat.slam,null);
  Casebook.finish({s:G.pursuit.loss,payout:0});
  assert.equal(Casebook.snapshot().history.best.slam.value,3);
  Casebook.reset();
  const book=Casebook.snapshot();
  assert.equal(book.slam,0);assert.equal(book.history.best.slam.value,3);
})();
