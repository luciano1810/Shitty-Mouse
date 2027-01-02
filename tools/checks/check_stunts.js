// node tools/checks/verify_wildlife.cjs tools/checks/check_stunts.js
(()=>{
  'use strict';
  const x=15*TILE,y=23.5*TILE,dt=1/60;
  Object.assign(G3,{started:true,paused:false});
  Object.assign(G,{running:true,over:false,t:10,livedTime:10,floor:0,inBuilding:null,inHole:false,
    news:[],killfeed:[],fires:[],foods:[],cars:[],npcs:[],cats:[],owners:[],poops:[],items:[],quest:null,
    evt:null,total:0,chain:0,hitStop:0,slowLeft:0,slowLock:0,weather:{rain:0,type:'clear'}});
  PURSUIT.reset();Casebook.reset();Stains.reset();Senses.reset();Evidence.reset();
  FX3.init(new THREE.Scene(),new THREE.PerspectiveCamera());
  function setup(hero){
    resetPlayer();
    Object.assign(rat,{x,y,hero,floor:0,ang:0,vx:0,vy:0});
  }
  setup('rat');
  const point={scope:'street',x:15,z:23.5,base:0};
  AccidentTime.start({...point,scope:'attic'});
  AccidentTime.start({...point,x:72});
  assert.equal(AccidentTime.step(dt),1);
  AccidentTime.start(point);
  assert.ok(Math.abs(AccidentTime.step(dt)-.32)<1e-6);
  let speed=0;
  for(let i=0;i<52;i++){
    const v=AccidentTime.step(dt);
    assert.ok(v>=speed&&v<=1);
    speed=v;
  }
  assert.equal(speed,1);
  AccidentTime.start(point);
  assert.equal(AccidentTime.step(dt),1,'连环事故不续时');
  G.slowLock=0;Tide.reducedMotion=true;AccidentTime.start(point);
  assert.equal(AccidentTime.step(dt),1);
  assert.equal(AccidentTime.shot(),null);
  Tide.reducedMotion=false;
  AccidentTime.start({...point,x:20});
  AccidentTime.step(.1);
  assert.ok(AccidentTime.shot()?.mix>0);
  G.floor=1;
  assert.equal(AccidentTime.shot(),null,'不跨层跟拍事故');
  assert.equal(AccidentTime.step(dt),1);
  G.floor=0;

  const ball=TideDynamics.spawn('check/ball','ball',15.4,0,23.5,'street',0);
  const target={kind:'loose',ref:ball,x:ball.x*TILE,y:ball.z*TILE,r:42};
  // 用固定的投影选中地面物件，保留交互注册表与键盘 / 手柄的真实按下和松开。
  let aim=target;
  Interactions.connect({nearestTarget:()=>({t:aim,screen:{}}),focusSpotFor:t=>t,
    anchorOf:()=>({}),projectAnchor:()=>({})});
  const e=(on,src='keyboard')=>Tide.command(['key','KeyE',on,src]);
  const hold=src=>{e(true,src);Tide.advanceTimers(.18);Bite.tick();};
  e(true);e(false);
  assert.ok(!rat.bite&&ball.pushed===G.t,'轻点拨球');
  hold('pad');
  assert.equal(Bite.spring()?.[0],ball.id);
  Tide.command(['pad_release']);
  assert.ok(!rat.bite&&ball.thrownAt==null);
  hold();
  PlayInput.key('KeyQ',true);e(false);
  assert.ok(!rat.carFling&&!rat.bite&&ball.thrownAt==null,'放下后松 E 不补发');
  hold();
  assert.equal(rat.bite?.o,ball);
  assert.ok(Bite.spring()[1]>rat.x/TILE);
  e(false);
  assert.ok(!rat.bite&&ball.thrownAt===G.t);
  const person=()=>Object.assign(spawnNPC('walker',15,23),{floor:0,x:x+30,y,state:'walk',
    carries:false,post:null,seatMix:0,eventNpc:null,vehicleSeat:null});
  const hit=person(),high=Object.assign(person(),{x:x+19,deckY:6});
  G.npcs=[high,hit];
  Bite.strike(ball,[ball.id,16.25,.34,23.5,0,0,0,1,8,2,0]);
  assert.equal(high.state,'walk');
  assert.ok(hit.state==='slip'&&hit.slipVx>0&&ball.thrownAt==null);
  assert.equal(Evidence.of(hit),Evidence.of(ball));

  const packets=[];
  function pose(m,a,hero=false){
    Ragdoll.begin();
    Ragdoll.restore(m);m.update(a,dt);Ragdoll.update(m,a,dt,hero);
    m.group.updateMatrixWorld(true);
    m.group.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),o.name||o.type));
  }
  function record(m,a,count,hero=false){
    const [req]=rat.bite?.n===a?Ragdoll.requests((rat.x-a.x)/TILE,(rat.y-a.y)/TILE,0):Ragdoll.requests(0,0,0);
    assert.equal(req.parts.length,count);
    packets.push(req);
    const frame=[...req.parts[0].slice(4,7)];
    for(const [index,part] of req.parts.entries()){
      assert.ok(part.every(Number.isFinite)&&part[0]<index&&part.slice(7,11).every(v=>v>0));
      frame.push(...new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),index*.08).toArray());
    }
    Ragdoll.receive([[req.id,frame]]);
    for(let i=0;i<6;i++)pose(m,a,hero);
    assert.ok(m.doll.weight>.99&&m.doll.frame===frame);
    assert.ok(Math.abs(m.joints.head.quaternion.x)>.01);
    for(const b of m.doll.bones)if(b.parent>=0)
      assert.ok(Math.abs(b.p.distanceTo(m.doll.bones[b.parent].p)-b.anchor.length())<1e-5);
  }

  // 从交互清单选中已经倒地的人，覆盖站立时咬住再拉倒以外的入口。
  for(const actor of [hit,Object.assign(person(),{state:'downed',getUp:0})]){
    const model=RIGHUMAN.create(actor.look);
    G.npcs=[actor];
    pose(model,actor);
    aim=interactables().find(t=>t.ref===actor);
    assert.ok(aim&&!aim.talk&&Interactions.valid(aim),actor.state+' 应能选中裤脚');
    e(true);
    Bite.tick();
    assert.ok(rat.bite?.n===actor&&rat.bite.down);
    pose(model,actor);
    const [packet]=Ragdoll.requests((rat.x-actor.x)/TILE,(rat.y-actor.y)/TILE,0);
    assert.ok(packet.grab?.every(Number.isFinite),'倒地后咬住应牵引脚踝');
    actor.getUp=.1;
    Bite.tick();
    assert.ok(!rat.bite,'开始起身时自动松口');
    e(false);
    model.dispose();
  }

  const n=person(),human=RIGHUMAN.create(n.look);
  n.ang=Math.PI;n.vx=n.vy=0;
  G.npcs=[n];
  aim={kind:'npc',ref:n,x:n.x,y:n.y,r:22};
  e(true);
  assert.ok(rat.bite?.n===n&&rat.dashT===0&&n.state==='notice');
  for(let i=0;i<10;i++){Bite.resist(n,dt);pose(human,n);}
  assert.ok(!human.doll&&human.joints.head.rotation.x>.25,'轻咬只低头收腿');
  e(false);
  assert.ok(!n.launched&&!rat.bite&&['flee','rage'].includes(n.state));
  function tug(actor,id,model){
    setup(id);
    Object.assign(actor,{x:x+HERO3.active.body.front*TILE+13,y,vx:0,vy:0,ang:Math.PI});
    aim=interactables().find(t=>t.ref===actor);
    assert.ok(aim&&Interactions.valid(aim),'找不到裤脚目标 '+actor.name);
    e(true);
    assert.equal(rat.bite?.n,actor);
    let steps=0,previousHip;
    while(steps++<100&&rat.bite&&!rat.bite.down){
      playerVelocity({x:-1,y:0,run:true},dt,()=>{});
      rat.x+=rat.vx*dt;
      Bite.resist(actor,dt);actor.x+=actor.vx*dt;Bite.tick();
      if(model){
        model.group.rotation.y=Math.PI/2-actor.ang;
        pose(model,actor);
        const j=model.joints,hip=j.upper.getWorldPosition(new THREE.Vector3());
        if(rat.bite?.down){
          const leg=rat.bite.leg,foot=i=>j.legs[i].ankle.getWorldPosition(new THREE.Vector3());
          assert.ok(previousHip.distanceTo(hip)<.06,'失衡时髋部连续');
          assert.ok(foot(leg).y>foot(1-leg).y+.035&&foot(1-leg).y<.14,'单脚支撑');
          assert.ok(j.legs[1-leg].knee.rotation.x>.85&&j.upper.rotation.x<-.12,'先屈膝、后仰');
          assert.ok(Math.abs(j.left.rotation.x-j.right.rotation.x)>.8,'两手错开找平衡');
          const hand=i=>j.arms[i].wrist.getWorldPosition(new THREE.Vector3());
          assert.ok(hand(leg).y<j.head.getWorldPosition(new THREE.Vector3()).y&&
            hand(1-leg).x>hip.x&&hand(1-leg).y<hand(leg).y,'前手低于头，另一手向后下方准备撑地');
          const trip=model.doll.trip;
          assert.equal(trip.length,3+4*model.doll.bones.length);
          for(const [i,b] of model.doll.bones.entries())
            assert.ok(b.node.quaternion.angleTo(new THREE.Quaternion().fromArray(trip,3+4*i))<1e-5);
        }
        previousHip=hip;
      }
    }
    if(id==='capybara'){
      assert.ok(steps>5&&actor.state==='slip'&&rat.bite?.down,'卡皮巴拉持续拉扯才失衡');
    }else{
      assert.ok(steps>45&&!rat.bite&&actor.state!=='slip'&&!actor.slipT,id+' 只能牵制，不能拽倒');
      e(false);
    }
  }
  for(const id of ['rat','hamster','capybara'])tug(n,id,id==='capybara'?human:null);
  record(human,n,16);
  Bite.tick();
  assert.ok(packets[0].grab.every(Number.isFinite)&&packets[0].grab[4]<0&&human.doll.dragged&&rat.bite?.down);
  e(false);
  assert.ok(!n.launched&&!rat.bite,'松口不会把人甩飞');
  for(let i=1;i<=30;i++){
    n.getUp=i/45;
    pose(human,n);
    if(i>=23)assert.ok(Math.abs(human.joints.upper.getWorldPosition(new THREE.Vector3()).x)<.21,
      '起身应在落髋位置附近');
  }
  n.getUp=0;
  n.state='walk';
  for(let i=0;i<15;i++)pose(human,n);
  assert.ok(!human.doll);
  human.dispose();

  // 在非原点、非单位缩放下反向翻身，混合过程中质心应沿两种姿态之间的直线移动。
  const fallen=Object.assign(person(),{state:'downed',getUp:0,vx:0,vy:0});
  const body=RIGHUMAN.create({seed:9,scale:1.2});
  body.group.position.set(12,3,-7);
  body.group.rotation.y=.68;
  const sample=()=>{
    pose(body,fallen);
    return Ragdoll.requests(12,-7,3);
  };
  let [request]=sample();
  for(let i=0;i<5;i++)sample();
  assert.equal(body.doll.weight,0,'等待首帧期间不能预先切满物理权重');
  const center=new THREE.Vector3(12,3.8,-7);
  const rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI);
  const frame=[...center.toArray(),...request.parts.flatMap(()=>rotation.toArray())];
  Ragdoll.receive([[request.id,frame]]);
  for(let i=0;i<5;i++){
    sample();
    const s=body.doll,saved=s.saved[0],offset=new THREE.Vector3(0,.84,0);
    const start=body.group.localToWorld(offset.clone().multiply(saved.scale).applyQuaternion(saved.q).add(saved.pos));
    const actual=body.joints.pose.localToWorld(offset);
    assert.ok(actual.distanceTo(start.lerp(center,s.weight))<1e-5,'混合时髋部不绕脚底画弧');
  }
  assert.equal(Ragdoll.requests(27,-7,3).length,0);
  assert.equal(sample().length,0,'返回范围内不重新施加同一次冲击');
  assert.ok(body.doll.weight>0&&body.doll.weight<1,'越界后由上一帧姿势逐渐交回动画');
  for(let i=0;i<14;i++)sample();
  assert.equal(body.doll.weight,0);
  fallen.getUp=.65;
  sample();
  assert.ok(!body.doll&&body.poseId().startsWith('getUp'),'倒地者按模拟进度起身');
  fallen.getUp=0;
  for(const [index,value] of [[0,18],[1,-40],[1,22],[2,NaN],[3,0],[0,13.4]]){
    fallen.state='walk';
    sample();
    fallen.state='slip';
    [request]=sample();
    Ragdoll.receive([[request.id,frame]]);
    sample();
    const bad=frame.slice();
    bad[index]=value;
    Ragdoll.receive([[request.id,bad]],()=>assert.fail('异常帧不能改写玩法坐标'));
    assert.equal(body.doll.frame,frame,'异常回传不覆盖最后一次有效姿势');
    assert.equal(sample().length,0,'失控的刚体应从求解器移除');
  }
  body.dispose();
  G.npcs=[];
  const owner=Object.assign(makeOwner(x+22,y,1),{state:'patrol'});
  G.owners=[owner];
  for(const id of ['rat','hamster','capybara'])tug(owner,id);
  e(false);
  G.owners=[];setup('rat');
  const duty=patrolTeam({}).member({id:'test',role:'police',x:15.55,z:23.5,route:[]});
  const p=G.pursuit;
  p.map=MAP[0];
  p.watch={local:[duty],members:new Map([['test',duty]]),trail:[],scanAt:0};
  for(const chasing of [false,true]){
    duty.engaged=chasing;
    duty.x=x+22;duty.y=y;
    duty.state=chasing?'chase':'patrol';
    if(chasing)p.units.push(duty);
    aim=interactables().find(t=>t.ref===duty);
    assert.ok(aim?.pursuer&&Interactions.valid(aim));
    duty.attack={phase:'windup'};
    e(true);
    assert.ok(rat.bite?.n===duty&&!duty.attack&&duty.provokedUntil>G.t);
    for(let i=0;i<60&&rat.bite;i++){
      Bite.stepOther(duty,dt);
      Bite.tick();
    }
    assert.ok(!rat.bite&&duty.state===(chasing?'chase':'patrol'),'警察主动挣脱');
    e(false);
  }
  for(const id of ['rat','hamster','capybara'])tug(duty,id);
  e(false);
  for(const role of ['police','dog']){
    const actor={...duty,role,state:'slip',slipT:1.4,attack:null,slipVx:75};
    const m=PURSUIT_ART.create(actor);
    pose(m,actor);record(m,actor,role==='dog'?18:16);m.dispose();
  }
  const cat=Object.assign(makeCat('orange',15,23.5,0),{slideT:1.2,slideVX:65});
  const cm=RIGCAT.create(cat);
  pose(cm,cat);record(cm,cat,14);cm.dispose();

  for(const {id} of HERO3.roster){
    setup(id);
    const m=playerModel(id,PlayerAnimation);
    PlayInput.key('KeyQ',true);
    assert.ok(rat.carFling&&!tryJump());
    pose(m,rat,true);
    record(m,rat,id==='rat'?25:17,true);
    for(let i=0;i<70;i++){
      if(m.doll?.frame&&rat.carFling)Ragdoll.receive([[m.doll.id,m.doll.frame]]);
      playerVelocity({x:0,y:0},dt,()=>assert.fail('翻滚时不能再起跑'));
      updateJump(dt);pose(m,rat,true);
      if(i===10)assert.ok(m.doll?.weight>.9&&rat.jumpY>0,id);
    }
    assert.ok(!m.doll&&!rat.carFling&&rat.jumpY===0,id+' 落地后恢复控制');
    m.dispose();
  }
  return JSON.stringify(packets);
})();
