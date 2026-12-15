// node tools/verify_wildlife.cjs tools/check_humans.js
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
    let low=Infinity,high=-Infinity;
    for(let j=0;j<240;j++){
      n.t=j*dt;
      n.stepPhase=(n.t*3.55*Math.PI)%(2*Math.PI);
      const [l,r]=sample(m,n,1);
      if(j<36)continue;
      assert.ok(Math.max(l.y,r.y)<1.39,state+' 逃跑时手不应高过肩');
      low=Math.min(low,l.z-r.z);high=Math.max(high,l.z-r.z);
    }
    assert.ok(low<-.28 && high>.28,state+' 双臂应轮流前摆');
  }
  m.dispose();
  const bag=RIGHUMAN.create({seed:17,prop:'briefcase',hand:'right'});
  assert.ok(sample(bag,{state:'flee',t:1,walkSpeed:142},50)[1].y<1,'逃跑时手提包应保持低位');
  bag.dispose();
  const owner=RIGHUMAN.createOwner({houseId:1});
  for(const id of owner.actionIds()){
    assert.ok(owner.preview(id),id);
    const hands=sample(owner,{},32);
    assert.ok(hands.every(h=>Number.isFinite(h.length())),id+' 手部坐标无效');
  }
  owner.dispose();
})();
