// node tools/checks/verify_wildlife.cjs tools/checks/check_humans.js
// 从肩、肘的实际变换取手掌位置，包含躯干前倾、肘弯和握物后的残余旋转。
(()=>{
  'use strict';
  const dt=1/60;
  const palm=elbow=>elbow.localToWorld(new THREE.Vector3(0,-.3,.07));
  function sample(model,actor,frames){
    for(let j=0;j<frames;j++)model.update(actor,dt);
    const {leftElbow,rightElbow}=model.joints;
    return [palm(leftElbow),palm(rightElbow)];
  }
  const relaxed=hands=>hands.every(h=>h.y<.96 && Math.abs(h.z)<.19);
  // 每种发型都要能与新面部、口罩和衣领共用一张蒙皮，包括投影简化档。
  for(const [i,hairStyle] of HAIR_STYLES.entries()){
    const look={seed:197+i*37,hairStyle,girth:i%2?.76:1.36,mask:i%4===0,
      beard:[null,'full','goatee','stubble'][i%4],top:['shirt','hoodie','suit'][i%3]};
    const actor=RIGHUMAN.create(look);
    sample(actor,{state:'walk',walkSpeed:0},3);
    const mesh=actor.group.getObjectByName('human:body');
    for(const {geometry:g} of mesh.geometry.lods){
      const {position,normal,color,skinIndex,skinWeight}=g.attributes;
      const w=skinWeight.array;
      let shared=0;
      for(let j=0;j<w.length;j+=4){
        assert.equal(w[j]+w[j+1]+w[j+2]+w[j+3],255,'骨骼权重必须归一化');
        if(w[j]&&w[j+1])shared++;
      }
      assert.ok(shared>0,'简化档也要保留关节的混合权重');
      for(const a of [position,normal,color])assert.ok(a.array.every(Number.isFinite),hairStyle);
      assert.ok(g.index.array.every(k=>k<position.count),hairStyle+' 网格索引越界');
      assert.ok(skinIndex.array.every(k=>k<mesh.skeleton.bones.length),hairStyle+' 骨骼索引越界');
    }
    if(look.mask)assert.ok(!actor.joints.jaw.children.some(o=>o.isMesh&&o.visible),'口罩下不应露出下唇');
    actor.dispose();
  }
  // 空闲时双脚错开且贴地，切回同一行走相位后脚尖回正。
  const offsets=[];
  for(const seed of [237,873,981,99,771]){
    const h=RIGHUMAN.create({seed});
    sample(h,{state:'walk',walkSpeed:0},32);
    const [l,r]=h.joints.legs.map(a=>a.ankle.getWorldPosition(new THREE.Vector3()));
    assert.ok(Math.abs(l.y-.085)<.009&&Math.abs(r.y-.085)<.009,'换重心时踝关节应保持鞋底高度');
    assert.ok(Math.abs(l.z-r.z)>.025,'两脚不能始终平行并排');
    offsets.push(h.joints.upper.position.x);
    sample(h,{state:'walk',walkSpeed:65,stepWeight:1,stepPhase:.4},20);
    assert.ok(h.joints.legs.every(a=>Math.abs(a.ankle.rotation.y)<.001),'迈步后应交回步态');
    h.dispose();
  }
  assert.ok(Math.max(...offsets)-Math.min(...offsets)>.04,'不同人物应有不同的惯用支撑脚');
  const m=RIGHUMAN.create({seed:23,phone:true,hatKind:'cap'});
  const stand={state:'walk',walkSpeed:0};
  assert.ok(relaxed(sample(m,stand,36)),'站立时双手应垂在身侧');
  const watch={state:'watch',walkSpeed:0,photoT:1.2};
  assert.ok(relaxed(sample(m,watch,36)),'围观不应一直举着手机');
  const shot=sample(m,{...watch,photoT:.1},24);
  assert.ok(shot.every(h=>h.y>1.22 && h.y<1.58 && h.z>.24),'拍照时手机应在面前');
  assert.ok(relaxed(sample(m,watch,36)),'拍完应放下手机');
  const cold={...stand,shiver:1,walkSpeed:60};
  const moving=sample(m,{...cold,stepWeight:1,stepPhase:0},36);
  assert.ok(moving[0].z<-.05 && moving[1].z>.05,'淋雨行走时仍应交替摆臂');
  const ride={...stand,rail:true,aisle:true,brace:1,poleX:.385,poleZ:.02};
  const held=sample(m,ride,30)[1];
  assert.ok(Math.hypot(held.x-ride.poleX,held.z-ride.poleZ)<.018,'乘客应握住扶杆');
  assert.ok(relaxed(sample(m,stand,36)),'松开扶杆后肩肘应完整回位');
  const wave=sample(m,{...stand,activity:'wave',activityPhase:.4},32);
  assert.ok(wave[1].y>1.37 && wave[0].y<.98,'招手时只有右手应举起');
  const hat=sample(m,{...stand,activity:'adjustHat',activityPhase:.5},32)[1];
  const brim=m.joints.head.localToWorld(new THREE.Vector3(.059,.172,.138));
  assert.ok(hat.distanceTo(brim)<.025,'扶帽时手掌应碰到帽檐');
  for(const state of ['flee','panic','startle']){
    const n={state,walkSpeed:142,stepWeight:1,runMix:1,stepLength:1};
    let low=Infinity,high=-Infinity,flight=0,contacts=0,lead=0,heel=0;
    const {arms,legs,upper}=m.joints;
    const prev=[null,null];
    for(let j=0;j<240;j++){
      n.t=j*dt;
      n.stepPhase=(n.t*3.55*Math.PI)%(2*Math.PI);
      const [l,r]=sample(m,n,1);
      if(j<36)continue;
      assert.ok(Math.max(l.y,r.y)<1.39,state+' 逃跑时手不应高过肩');
      assert.ok(upper.rotation.x>.18&&upper.rotation.x<.43,state+' 跑动时躯干前倾');
      for(const arm of arms){
        assert.ok(arm.wrist.rotation.y*arm.s<-1.15&&arm.fingers.rotation.x<-.96,state+' 两手应相向虚握');
      }
      const feet=legs.map(leg=>leg.ankle.getWorldPosition(new THREE.Vector3()));
      const dz=feet[0].z-feet[1].z;
      if(Math.abs(dz)>.56){
        assert.ok((l.z-r.z)*Math.sign(dz)<-.24,state+' 跨步时对侧手应前摆');
        lead++;
      }
      if(legs.every(leg=>!leg.step.planted))flight++;
      for(let i=0;i<2;i++){
        const q=legs[i].step,foot=feet[i];
        if(foot.z<-.19)heel=Math.max(heel,foot.y);
        if(q.planted){
          const sole=foot.y-.085*Math.cos(q.pitch)-Math.max(-.097*Math.sin(q.pitch),.158*Math.sin(q.pitch));
          assert.ok(Math.abs(sole)<.006,state+' 支撑脚应贴地');
          if(prev[i]!==null)assert.ok(Math.abs(foot.z-prev[i]+3.55*dt)<.003,state+' 支撑脚不应滑动');
          contacts++;
        }
        prev[i]=q.planted?foot.z:null;
      }
      low=Math.min(low,l.z-r.z);high=Math.max(high,l.z-r.z);
    }
    assert.ok(flight>20&&contacts>90&&lead>25&&heel>.375,state+' 应有完整的支撑、后蹬、收腿和腾空阶段');
    assert.ok(low<-.28 && high>.28,state+' 双臂应轮流前摆');
  }
  m.dispose();
  const bag=RIGHUMAN.create({seed:17,prop:'briefcase',hand:'right'});
  assert.ok(sample(bag,{state:'flee',t:1,walkSpeed:142},50)[1].y<1,'逃跑时手提包应保持低位');
  {
    const gear=bag.joints.gear,up=new THREE.Vector3(),q=new THREE.Quaternion();
    const actor={x:rat.x,y:rat.y,state:'walk',walkSpeed:55,vx:55,vy:0,ang:0,stepWeight:1,stepPhase:0,t:0};
    for(let j=0;j<20;j++){actor.t+=dt;actor.stepPhase+=dt*4;bag.update(actor,dt);}
    Object.assign(actor,{state:'slip',t:0,walkSpeed:0,vx:0,vy:0,stepWeight:0});
    for(let j=0;j<60;j++){
      actor.t+=dt;bag.update(actor,dt);
      assert.ok(!gear.visible,'摔倒卧地期间手提包不应显示');
    }
    Object.assign(actor,{state:'flee',t:0,walkSpeed:142,vx:142,vy:0,stepWeight:1,runMix:1});
    let prevUp=null,shown=0;
    for(let j=0;j<80;j++){
      actor.t+=dt;actor.stepPhase+=dt*10;bag.update(actor,dt);
      bag.group.updateMatrixWorld(true);
      if(gear.visible){
        shown++;
        gear.getWorldQuaternion(q);up.set(0,1,0).applyQuaternion(q);
        assert.ok(up.y>.92,'摔倒起身后手提包应保持竖直不乱摆');
        if(prevUp)assert.ok(prevUp.angleTo(up)<.15,'摔倒起身后手提包不应剧烈甩动');
        prevUp=up.clone();
      }else prevUp=null;
    }
    assert.ok(shown>30,'起身稳定后手提包应正常显示');
  }
  bag.dispose();
  {
    const u={role:'agent',floor:0,x:rat.x,y:rat.y,ang:0,vx:90,vy:0,walkSpeed:90,stepWeight:1,runMix:1,state:'chase',path:[],stuck:0,slipT:0,cooldown:1,bob:0,t:0};
    const ag=PURSUIT_ART.create(u);
    let agGear=null;
    ag.group.traverse(o=>{if(o.position && Math.abs(o.position.y+0.309)<0.001)agGear=o;});
    assert.ok(agGear,'理赔员应带有手提公文包');
    for(let j=0;j<20;j++){u.t+=dt;u.bob+=dt*10;ag.update(u,dt);}
    Object.assign(u,{state:'slip',slipT:1.8,t:0,vx:0,vy:0,walkSpeed:0,stepWeight:0,runMix:0});
    for(let j=0;j<60;j++){u.t+=dt;ag.update(u,dt);assert.ok(!agGear.visible,'理赔员摔倒期间公文包不应显示');}
    Object.assign(u,{state:'chase',slipT:0,t:0,vx:120,walkSpeed:120,stepWeight:1,runMix:1});
    const up=new THREE.Vector3(),q=new THREE.Quaternion();
    let agShown=0;
    for(let j=0;j<45;j++){
      u.t+=dt;u.bob+=dt*10;ag.update(u,dt);
      ag.group.updateMatrixWorld(true);
      if(agGear.visible){
        agShown++;
        agGear.getWorldQuaternion(q);up.set(0,1,0).applyQuaternion(q);
        assert.ok(up.y>.92,'理赔员摔倒起身追击时公文包不应倒翻或乱摆');
      }
    }
    assert.ok(agShown>15,'理赔员起身追击后公文包应正常显示');
    ag.dispose();
  }
  // 座椅破坏后 NPC AI 应立即起身并解除悬空坐姿（含 street bench、室内椅、notice/curious 状态、自助餐桌，且不影响骑手）。
  {
    const prevNpcs=G.npcs,prevPoops=G.poops,prevIn=G.inBuilding,prevFloor=G.floor,prevT=G.t,prevRatX=rat.x,prevRatY=rat.y;
    G.floor=0;G.inBuilding=null;G.poops=[];G.t=50;
    const x=46*TILE,y=25*TILE;
    Object.assign(rat,{x:x-180,y,hidden:0,vx:0,vy:0,dashT:0});
    // 1. 室内办公椅在 NPC 处于 notice 状态时被破坏
    const chairObj={kind:'chair',seed:7701,desk:7702,broken:false};
    const clerk=spawnNPC('commuter',46,25,{seed:701});
    Object.assign(clerk,{x,y,floor:0,state:'notice',noticeTime:3,t:0,seatMix:1,
      post:{office:true,type:'sit',x,y,ang:0,docked:true,clock:0,duration:6,
        home:{x,y:y-30,ang:0},seat:{seed:7701,desk:7702,obj:chairObj,x,y}}});
    // 2. 酒店自助餐桌被破坏
    const buffetTable={kind:'diningtable',broken:false};
    const diner=spawnNPC('tourist',47,25,{seed:702});
    Object.assign(diner,{x:x+TILE,y,floor:0,state:'walk',t:0,seatMix:1,
      post:{type:'sit',x:x+TILE,y,ang:0,clock:0,duration:6,table:buffetTable}});
    // 3. 航站楼座椅在 NPC 处于 curious 状态时被破坏
    const tSeat={kind:'chair',broken:false,occupied:true};
    const pax=spawnNPC('tourist',48,25,{seed:703});
    Object.assign(pax,{x:x+2*TILE,y,floor:0,state:'curious',t:0,seatMix:1,
      post:{type:'sit',x:x+2*TILE,y,ang:0,clock:0,duration:6,seat:tSeat}});
    // 4. 外卖骑手（在车上）不应被误起身
    const rider=spawnNPC('commuter',49,25,{seed:704});
    Object.assign(rider,{x:x+3*TILE,y,floor:0,state:'walk',t:0,seatMix:1,vehicleSeat:{vehicle:{type:'ebike'},seat:RoadFleet.dimensions.ebike.saddle},post:null});
    // 5. 无效座椅残留 seatMix（post 已清空）应自动起身
    const orphan=spawnNPC('walker',50,25,{seed:705});
    Object.assign(orphan,{x:x+4*TILE,y,floor:0,state:'walk',t:0,seatMix:1,post:null});
    // 6. 街头公园长椅通过 benchKey 破坏后，坐着的 NPC 应立刻起身并解除岗位
    const benchKey='bench:46.000:26.020';
    const parker=spawnNPC('walker',46,26,{seed:706});
    Object.assign(parker,{x,y:y+TILE,floor:0,state:'walk',t:0,seatMix:1,
      post:{type:'sit',x,y:y+TILE,ang:0,clock:0,duration:6,benchKey}});
    // 7. 岗位和上车交接共用站台索引，首站的 0 也是有效索引。
    const stop=CL3.busNetwork().stops[0],wasBroken=stop.broken;
    const waiter=spawnNPC('commuter',47,26,{seed:707});
    Object.assign(waiter,{x:x+TILE,y:y+TILE,floor:0,state:'walk',t:0,
      post:{type:'queue',x:x+TILE,y:y+TILE,ang:0,clock:0,duration:6,stopIndex:stop.index}});
    assert.ok(busStopOpen(stop)&&!npcPostBroken(waiter),'完好站台应保留候车岗位');
    // 8. 航站楼/帆影汇服务台破坏后，职员应离开柜台岗位且保留 terminalDesk 引用以输出损坏台词
    const counterObj={kind:'desk',terminal:'desk',service:'info',broken:false};
    const host=spawnNPC('staff',48,26,{seed:708});
    Object.assign(host,{x:x+2*TILE,y:y+TILE,floor:0,state:'walk',t:0,terminalDesk:counterObj,
      post:{type:'vendor',x:x+2*TILE,y:y+TILE,ang:0,clock:0,duration:8,fixture:counterObj}});
    const origDestroyed=CITYDAMAGE.destroyed;
    CITYDAMAGE.destroyed=k=>k===benchKey||origDestroyed(k);

    G.npcs=[clerk,diner,pax,rider,orphan,parker,waiter,host];
    chairObj.broken=true;
    buffetTable.broken=true;
    tSeat.broken=true;
    counterObj.broken=true;
    stop.broken=true;
    try{
      for(let j=0;j<15;j++){G.t+=dt;updateNPCs(dt);}

      assert.equal(clerk.seatMix,0,'室内椅破坏后即使处于 notice 状态也应立刻起身');
      assert.equal(clerk.post.type,'work','办公区椅子破坏后应转为站立工位');
      assert.equal(clerk.post.seat,null,'办公区损坏座椅引用应清空');
      assert.equal(clerk.state,'flee','椅子被砸后坐着的 NPC 应受惊离开');

      assert.equal(diner.seatMix,0,'自助餐桌破坏后食客应立刻起身');
      assert.equal(diner.post,null,'食客应解除原就座岗位');

      assert.equal(pax.seatMix,0,'航站楼座椅破坏后处于 curious 的旅客应立刻起身');
      assert.equal(tSeat.occupied,false,'破坏后应释放座椅占用标记');
      assert.equal(pax.post,null,'旅客应解除原就座岗位');

      assert.equal(parker.seatMix,0,'街头长椅破坏后坐着的 NPC 应立刻起身');
      assert.equal(parker.post,null,'街头长椅破坏后应解除原就座岗位');
      assert.equal(parker.state,'flee','街头长椅被砸后 NPC 应受惊逃离');

      assert.equal(waiter.post,null,'公交站牌破坏后等车 NPC 应解除排队岗位');
      assert.equal(host.post,null,'柜台破坏后职员应解除值守岗位');
      assert.equal(host.terminalDesk,counterObj,'职员应保留 terminalDesk 引用用于损坏提示');
      assert.equal(host.state,'flee','柜台被破坏后职员应受惊离开');

      assert.equal(rider.seatMix,1,'电动车骑手不应被座椅检测误起身');
      assert.ok(orphan.seatMix<.2,'无座椅绑定的残留坐姿应自动起身');
    }finally{
      stop.broken=wasBroken;
      CITYDAMAGE.destroyed=origDestroyed;
      G.npcs=prevNpcs;G.poops=prevPoops;G.inBuilding=prevIn;G.floor=prevFloor;G.t=prevT;rat.x=prevRatX;rat.y=prevRatY;
    }
  }
  // 办公区站立工位参照家具破坏后，应切往完好备用点或改为环顾，不对着空气操作。
  {
    const badServer={kind:'server',broken:true};
    const goodServer={kind:'server',broken:false};
    const eng={x:100,y:100,ang:0,activity:null,activityPhase:0,restT:0,path:[],pathT:0,
      post:{office:true,job:'engineer',task:'inspect',clock:1,hold:0,x:100,y:100,ang:0,
        ref:badServer,home:{x:100,y:100,ang:0,ref:badServer},second:{x:200,y:100,ang:0,ref:goodServer}}};
    OFFICE3.arrive(eng,dt);
    assert.equal(eng.post.x,200,'主设备损坏后巡检应切换至完好备用设备');
    assert.equal(eng.post.ref,goodServer,'切换后应绑定完好备用设备');
    goodServer.broken=true;
    OFFICE3.arrive(eng,dt);
    assert.equal(eng.activity,'survey','所有设备损坏时应改为环顾而不是继续操作空气');
  }
  // 屋主床铺被破坏后：熟睡状态应立刻惊醒，回床状态不应继续在空地板上入睡。
  {
    const prevOwners=G.owners,prevObjects=MAP[0].objs;
    const bed={kind:'bed',x:45,y:24,w:3,h:2};
    const home={x:46*TILE,y:25*TILE};
    const o={name:'测试屋主',houseId:1,home,x:home.x,y:home.y,
      vx:0,vy:0,ang:0,floor:0,homeFloor:0,state:'sleep',t:0,sleepDepth:1,anger:0,
      suspicion:0,alert:0,hear:0,heard:0,seeT:0,torch:0,speed:100,path:[],pathT:0,stun:0,
      sleepT:0,patrolT:0,searchT:0,chaseT:0,giveUpT:0,stairCd:0,reactCd:0,slipT:0,
      awakeT:0,caughtCd:0,bob:0,seed:901,
      burnT:0,onFire:null,burning:0,launched:null,dead:false,look:{}};
    G.owners=[o];
    MAP[0].objs=[bed];
    try{
      assert.equal(restPlace(o).ref,bed,'完好时占用原来的床');
      bed.broken=true;
      updateOwner(dt,o);
      assert.equal(o.state,'wake','床铺破坏后熟睡屋主应立刻惊醒而非静默切换');
      Object.assign(o,{state:'return',x:home.x,y:home.y,t:0,sleepDepth:0,anger:0,path:[]});
      updateOwner(dt,o);
      assert.notEqual(o.state,'sleep','床铺已破坏时回床流程不应再进入空地板睡眠');
    }finally{
      MAP[0].objs=prevObjects;
      G.owners=prevOwners;
    }
  }
  // 屋主手电与 NPC 雨伞/搬运箱在摔倒起身未直立前应隐藏，手电亮起后应保持正向不乱翻。
  {
    const oModel=RIGHUMAN.createOwner({houseId:1});
    let torchObj=null;
    oModel.group.traverse(c=>{if(c.children && c.children.length===2 && Math.abs(c.position.y+0.319)<0.002)torchObj=c;});
    assert.ok(torchObj,'屋主模型应包含手电');
    const oa={x:rat.x,y:rat.y,state:'search',torch:1,walkSpeed:60,vx:60,vy:0,ang:0,stepWeight:1,stepPhase:0,t:0};
    for(let j=0;j<25;j++){oa.t+=dt;oa.stepPhase+=dt*5;oModel.update(oa,dt,true);}
    Object.assign(oa,{state:'slip',t:0,walkSpeed:0,vx:0,vy:0,stepWeight:0});
    for(let j=0;j<50;j++){oa.t+=dt;oModel.update(oa,dt,true);assert.ok(!torchObj.visible,'屋主摔倒卧地期间手电不应显示');}
    Object.assign(oa,{state:'search',torch:1,t:0,walkSpeed:70,vx:70,vy:0,stepWeight:1});
    const fwd=new THREE.Vector3(),q=new THREE.Quaternion();
    let torchShown=0;
    for(let j=0;j<60;j++){
      oa.t+=dt;oa.stepPhase+=dt*6;oModel.update(oa,dt,true);
      oModel.group.updateMatrixWorld(true);
      if(j===0)assert.ok(!torchObj.visible,'屋主起身第一帧尚未直立时手电不应穿地弹出');
      if(torchObj.visible){
        torchShown++;
        torchObj.getWorldQuaternion(q);fwd.set(0,0,1).applyQuaternion(q);
        assert.ok(fwd.z>.85 && Math.abs(fwd.x)<.35,'屋主起身后手电应保持朝前不乱翻');
      }
    }
    assert.ok(torchShown>20,'屋主起身稳定后手电应正常显示');
    oModel.dispose();

    const umbModel=RIGHUMAN.create({seed:31,hasUmb:true,prop:'crate'});
    let crateObj=null;
    umbModel.group.traverse(c=>{if(c.position && Math.abs(c.position.z-0.326)<0.002)crateObj=c;});
    assert.ok(crateObj,'搬运工模型应包含货箱');
    const ua={x:rat.x,y:rat.y,state:'walk',umb:1,walkSpeed:50,vx:50,vy:0,ang:0,stepWeight:1,stepPhase:0,t:0};
    for(let j=0;j<20;j++){ua.t+=dt;umbModel.update(ua,dt);}
    assert.ok(crateObj.visible && umbModel.info().umb===1,'正常行走时货箱与雨伞应显示');
    Object.assign(ua,{state:'slip',t:0,walkSpeed:0,vx:0,vy:0,stepWeight:0});
    for(let j=0;j<45;j++){ua.t+=dt;umbModel.update(ua,dt);}
    Object.assign(ua,{state:'walk',umb:1,t:0,walkSpeed:50,vx:50,vy:0,stepWeight:1});
    umbModel.update(ua,dt);
    assert.equal(umbModel.info().umb,0,'NPC 起身第一帧尚未直立时雨伞不应水平穿地弹出');
    assert.ok(!crateObj.visible,'NPC 起身第一帧尚未直立时货箱不应穿地弹出');
    for(let j=0;j<45;j++){ua.t+=dt;umbModel.update(ua,dt);}
    assert.equal(umbModel.info().umb,1,'NPC 起身稳定后雨伞应正常恢复显示');
    assert.ok(crateObj.visible,'NPC 起身稳定后货箱应正常恢复显示');
    umbModel.dispose();
  }
  // 多样化起身动作验证：所有起身动作都应有真实屈膝、撑地/扶膝和无跳变回站，且按角色与状态自动挑出不同风格。
  {
    const getUpIds=['getUp','getUpScramble','getUpSlow','getUpKip','getUpKneel'];
    for(const id of getUpIds){
      const gm=RIGHUMAN.create({seed:41});
      const act=RIGHUMAN.ACTIONS.find(a=>a.id===id);
      assert.ok(act,'应注册起身动作 '+id);
      assert.ok(gm.preview(id),'应支持预览起身动作 '+id);
      const {leftElbow,rightElbow,legs}=gm.joints;
      let maxKnee=0,minHandY=Infinity,maxRoll=0;
      const frames=Math.max(24,Math.round(act.dur/dt));
      for(let j=0;j<frames;j++){
        gm.update({state:'idle',walkSpeed:0},dt);
        gm.group.updateMatrixWorld(true);
        const lh=palm(leftElbow),rh=palm(rightElbow);
        assert.ok(Number.isFinite(lh.y)&&Number.isFinite(rh.y),id+' 手掌坐标有效');
        minHandY=Math.min(minHandY,lh.y,rh.y);
        maxKnee=Math.max(maxKnee,legs[0].knee.rotation.x,legs[1].knee.rotation.x);
        maxRoll=Math.max(maxRoll,Math.abs(gm.group.children[0].rotation.z));
      }
      assert.ok(maxKnee>1.15,id+' 起身过程必须明显屈膝（当前 '+maxKnee.toFixed(2)+'）');
      assert.ok(minHandY>-0.06,id+' 撑地手掌不应深穿地面（当前 '+minHandY.toFixed(3)+'）');
      if(id==='getUp'||id==='getUpScramble'||id==='getUpKip'){
        assert.ok(minHandY<0.28,id+' 撑地起身手掌应探近地面支撑（当前 '+minHandY.toFixed(3)+'）');
      }
      assert.ok(maxRoll>0.08,id+' 起身应带有自然侧倾发力而非直板翻起');
      gm.dispose();
    }
    // 自动挑选风格：老人/熏晕走 getUpSlow，暴躁/追击走 getUpKip，慌张走 getUpScramble，埋屎跪坐走 getUpKneel
    const cases=[
      [{seed:11,gait:'old'},{state:'slip',slipT:1.9,t:1.4,getUp:.45,kind:'elder'},'getUpSlow'],
      [{seed:12},{state:'poopFaint',poopFaintT:6.9,poopFaintDur:7.5,getUp:.45},'getUpSlow'],
      [{seed:13},{state:'slip',slipT:1.9,t:1.4,getUp:.45,persona:{key:'hothead',chase:true}},'getUpKip'],
      [{seed:14},{state:'slip',slipT:1.9,t:1.4,getUp:.45,fear:1.2,persona:{key:'timid'}},'getUpScramble'],
      [{seed:15},{state:'poopBuried',poopBuriedT:3.1,getUp:.45,poopWillFaint:false},'getUpKneel']
    ];
    for(const [look,actor,want] of cases){
      const cm=RIGHUMAN.create(look);
      for(let j=0;j<10;j++)cm.update(actor,dt);
      assert.equal(cm.poseId(),want,'应按角色/状态自动选择 '+want);
      cm.dispose();
    }
    // 埋屎阶段二跪坐应真实屈膝，不再锁死 0.18 直腿
    const bm=RIGHUMAN.create({seed:19});
    for(let j=0;j<30;j++)bm.update({state:'poopBuried',poopBuriedT:2.0,poopWillFaint:false,poopCoat:1},dt);
    assert.ok(bm.joints.legs[0].knee.rotation.x>1.4 && bm.joints.legs[1].knee.rotation.x>1.4,'埋屎阶段二跪坐应明显屈膝');
    bm.dispose();
    // 滑倒经 pre-rise 站起衔接逃跑时，膝盖角不应出现单帧硬跳变
    const sm=RIGHUMAN.create({seed:29});
    const sa={x:rat.x,y:rat.y,state:'slip',slipT:1.9,t:0,vx:0,vy:0,walkSpeed:0,stepWeight:0,runMix:0,getUp:0};
    for(let j=0;j<70;j++){sa.t+=dt;sm.update(sa,dt);}
    let prevK0=sm.joints.legs[0].knee.rotation.x,maxJump=0;
    for(let j=0;j<45;j++){
      sa.t+=dt;sa.getUp=Math.min(1,(j+1)/45);
      sm.update(sa,dt);
      const k0=sm.joints.legs[0].knee.rotation.x;
      maxJump=Math.max(maxJump,Math.abs(k0-prevK0));
      prevK0=k0;
    }
    Object.assign(sa,{state:'flee',getUp:0,t:0,walkSpeed:140,vx:140,stepWeight:1,runMix:1,stepLength:.9});
    for(let j=0;j<20;j++){
      sa.t+=dt;sa.stepPhase=(sa.stepPhase||0)+dt*9;
      sm.update(sa,dt);
      const k0=sm.joints.legs[0].knee.rotation.x;
      maxJump=Math.max(maxJump,Math.abs(k0-prevK0));
      prevK0=k0;
    }
    assert.ok(maxJump<0.35,'起立衔接奔跑时膝盖不应单帧硬跳变（最大跳变 '+maxJump.toFixed(3)+'）');
    sm.dispose();

    // 全动作 3D 防穿模与防双腿交叉回归检查（仰躺/炸死/烧死/埋屎/炸飞/前扑/跺脚/坐台阶/惊醒）
    const V=new THREE.Vector3(),adjacent=new THREE.Vector3(),inv=new THREE.Matrix4();
    const minSkinnedY=model=>{
      const mesh=model.group.getObjectByName('human:body');
      const pos=mesh.geometry.attributes.position,si=mesh.geometry.attributes.skinIndex,bones=mesh.skeleton.bones;
      let lo=Infinity;
      for(let i=0;i<pos.count;i++){
        V.fromBufferAttribute(pos,i).applyMatrix4(bones[si.getX(i)].matrixWorld);
        const blend=mesh.geometry.attributes.skinWeight.array[4*i+1];
        if(blend)V.lerp(adjacent.fromBufferAttribute(pos,i).applyMatrix4(bones[si.getY(i)].matrixWorld),blend/255);
        if(V.y<lo)lo=V.y;
      }
      return lo;
    };
    // 1) 仰躺姿态双腿不得交叉穿模且脚不深插地下
    for(const actor of [
      {state:'slip',slipT:2,t:.8,walkSpeed:0},
      {state:'dead',dead:true,deathKind:'blast',walkSpeed:0},
      {state:'dead',dead:true,deathKind:'fire',charred:true,walkSpeed:0},
      {state:'poopFaint',poopFaintT:2,poopCoat:1,headBuried:true},
      {state:'poopBuried',poopBuriedT:.7,poopCoat:1,poopWillFaint:false}
    ]){
      const lm=RIGHUMAN.create({seed:23});
      for(let j=0;j<40;j++)lm.update(actor,dt);
      lm.group.updateMatrixWorld(true);
      const lo=minSkinnedY(lm);
      assert.ok(lo>-0.035,actor.state+'('+(actor.deathKind||'')+') 仰躺不应深穿地面（minY='+lo.toFixed(3)+'）');
      inv.copy(lm.group.children[0].matrixWorld).invert();
      const lk=new THREE.Vector3().setFromMatrixPosition(lm.joints.legs[0].knee.matrixWorld).applyMatrix4(inv);
      const rk=new THREE.Vector3().setFromMatrixPosition(lm.joints.legs[1].knee.matrixWorld).applyMatrix4(inv);
      assert.ok(lk.x<rk.x-0.08,actor.state+' 双腿不应交叉穿模（lKnee.x='+lk.x.toFixed(3)+', rKnee.x='+rk.x.toFixed(3)+'）');
      lm.dispose();
    }
    // 2) 炸飞/坐台阶/前扑/跺脚/踉跄/惊醒不得插地，且前扑/跺脚/踉跄应真实屈膝
    for(const [id,ownerOnly,needKnee] of [
      ['launched',false,false],['sitDown',false,true],['angryStomp',false,true],
      ['stumble',false,true],['rageLunge',true,true],['wakeJolt',true,true]
    ]){
      const am=ownerOnly?RIGHUMAN.createOwner({houseId:1}):RIGHUMAN.create({seed:23});
      am.preview(id);
      let lo=Infinity,maxK=0;
      for(let j=0;j<120;j++){
        am.update({state:'idle',walkSpeed:0},dt);
        am.group.updateMatrixWorld(true);
        if(j>=10)lo=Math.min(lo,minSkinnedY(am));
        maxK=Math.max(maxK,am.joints.legs[0].knee.rotation.x,am.joints.legs[1].knee.rotation.x);
      }
      assert.ok(lo>-0.04,id+' 动作不应穿入地面（minY='+lo.toFixed(3)+'）');
      if(needKnee)assert.ok(maxK>0.65,id+' 动作应有明显屈膝缓冲（maxKnee='+maxK.toFixed(2)+'）');
      am.dispose();
    }
    // 3) 拖地、市政清理现场扫地与扫帚追兵：双手拉开握杆不穿胸、不插地、赶路离地斜拎、帚头宽幅清扫
    for(const [label,actor,isCrew] of [
      ['mop_scrub',{state:'mop',walkSpeed:0,vx:0,vy:0},false],
      ['crew_sweep',{state:'mop',serviceCrew:true,walkSpeed:0,vx:0,vy:0},true],
      ['mop_carry',{state:'mop',walkSpeed:80,vx:80,vy:0,stepWeight:1},false]
    ]){
      const mm=RIGHUMAN.create({seed:23});
      let minY=Infinity,minHandDist=Infinity,maxHandDist=0,minX=Infinity,maxX=-Infinity,torsoClips=0,maxHeadY=0;
      const mopName=isCrew?'crew:broom':'human:mop';
      for(let j=0;j<120;j++){
        mm.update({...actor,t:j*dt,stepPhase:(j*dt*6)%(Math.PI*2)},dt);
        mm.group.updateMatrixWorld(true);
        if(j<15)continue;
        minY=Math.min(minY,minSkinnedY(mm));
        const tool=mm.group.getObjectByName(mopName);
        assert.ok(tool&&tool.visible,label+' 应显示工具 '+mopName);
        minX=Math.min(minX,tool.position.x);maxX=Math.max(maxX,tool.position.x);
        maxHeadY=Math.max(maxHeadY,tool.position.y);
        const lh=palm(mm.joints.leftElbow),rh=palm(mm.joints.rightElbow);
        const hd=lh.distanceTo(rh);
        minHandDist=Math.min(minHandDist,hd);maxHandDist=Math.max(maxHandDist,hd);
        inv.copy(mm.joints.upper.matrixWorld).invert();
        for(const h of [lh,rh]){
          V.copy(h).applyMatrix4(inv);
          if(Math.abs(V.x)<0.12&&V.y>0.04&&V.y<0.50&&Math.abs(V.z)<0.085)torsoClips++;
        }
      }
      assert.ok(minY>-0.035,label+' 脚部不应穿地（minY='+minY.toFixed(3)+'）');
      assert.equal(torsoClips,0,label+' 手部不应穿胸（'+torsoClips+' 帧）');
      if(label==='mop_carry'){
        assert.ok(maxHeadY>0.18,'赶路拿拖把时拖把头应离地提起（y='+maxHeadY.toFixed(2)+'）');
      }else{
        assert.ok(minHandDist>0.24,label+' 双手握杆应拉开距离（minDist='+minHandDist.toFixed(2)+'）');
        assert.ok(maxX-minX>(isCrew?0.55:0.42),label+' 应有明显宽幅清扫行程（span='+(maxX-minX).toFixed(2)+'）');
        if(isCrew)assert.ok(maxHeadY>0.05,'现场清扫回拉时应略微抬起帚头');
      }
      mm.dispose();
    }
    // 扫帚追兵双手握杆且不拉伸成橡皮筋
    {
      const bu={role:'broom',floor:0,x:400,y:400,ang:0,vx:60,vy:0,walkSpeed:60,stepWeight:1,runMix:.5,state:'chase',slipT:0,bob:0,t:0,seed:7};
      const bm=PURSUIT_ART.create(bu);
      let maxScaleY=0;
      for(let j=0;j<60;j++){
        bu.t+=dt;bu.bob+=dt*8;
        bu.attack={phase:j<30?'wind':'active',progress:(j%30)/30,x:440,y:400,radius:48,range:64,halfAngle:1};
        bm.update(bu,dt);
        bm.group.updateMatrixWorld(true);
        bm.group.traverse(o=>{if(o.name==='pursuit-shaft'&&o.scale.y>maxScaleY)maxScaleY=o.scale.y;});
      }
      assert.ok(maxScaleY>0.6&&maxScaleY<1.38,'扫帚追兵挥扫时杆身不应过度拉伸（scale.y='+maxScaleY.toFixed(2)+'）');
      bm.dispose();
    }
  }
  const owner=RIGHUMAN.createOwner({houseId:1});
  for(const id of owner.actionIds()){
    assert.ok(owner.preview(id),id);
    const hands=sample(owner,{},32);
    assert.ok(hands.every(h=>Number.isFinite(h.length())),id+' 手部坐标无效');
  }
  owner.dispose();
})();
