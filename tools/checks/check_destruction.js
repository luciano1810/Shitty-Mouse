// Regression and integration checks for the upgraded destruction pipeline:
// 1. Half-damage mesh bending/denting + true-color sub-part extraction + repair/reset
// 2. 1.8s progressive building tilt/pancake collapse + street-visible 3D structural ruins
// 3. Exterior wall breach indoor loose-prop blowout + jagged aperture uniforms
// 4. Local 3D depth shockwave ring (env.shock), hitstop and Jolt impulse scaling
(()=>{
  'use strict';
  if(!R3.scene)R3.init();
  const scene=R3.scene,cam=R3.camera;
  WRECK3.build(scene);
  CITYBREACH.build(scene);
  TIDE_WRECKAGE.prepare(scene);
  scene.add(CB3.build());
  CBAY.build(scene,CITY3D);
  CITYPARTS.commit();

  Object.assign(G3,{started:true,paused:false});
  Object.assign(G,{running:true,over:false,t:20,livedTime:20,floor:0,inBuilding:null,inHole:false,
    hitStop:0,shake:0,shakeT:0,weather:{rain:0,type:'clear',wind:{x:2,y:1}}});
  PURSUIT.reset();Casebook.reset();Evidence.reset();CITYDAMAGE.reset();TideDynamics.reset();

  // 1. Test synthetic vertex-buffered multi-HP CITYPARTS prop deformation,
  //    real shard extraction, cleanup-crew repair() and full round reset().
  const testGeo=new THREE.BoxGeometry(.6,1.8,.5,2,4,2).toNonIndexed();
  testGeo.translate(120,.9,120);
  const vCount=testGeo.attributes.position.count;
  const cols=new Float32Array(vCount*3);
  for(let i=0;i<vCount;i++){
    const y=testGeo.attributes.position.getY(i);
    cols[i*3]=y>1.1?.85:.22;
    cols[i*3+1]=y>1.1?.24:.65;
    cols[i*3+2]=y>1.1?.18:.78;
  }
  testGeo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
  const origPos=testGeo.attributes.position.array.slice();

  const vend=CITYPARTS.asset('vending','props');
  vend.scope='street';
  CITYPARTS.bind(vend,testGeo.attributes.position,0,origPos.length,testGeo.attributes.color);
  CITYPARTS.bounds(vend,120,0,120,.6,1.8,.5);
  CITYPARTS.commit();

  Object.assign(rat,{x:119.2*TILE,y:120*TILE,ang:0,hero:'rat',deck:null,stairway:null,vx:0,vy:0,dashT:0});
  cam.position.set(117,2.2,120);cam.lookAt(120,1,120);cam.updateMatrixWorld();

  // First hit (amount=2 against maxHp=4): should dent/bend upper vertices in +X while keeping base anchored!
  const brokeFirst=CITYDAMAGE.damage(vend,2,false,true,{x:119.7,z:120,y:.9,base:0,scope:'street',dx:1,dz:0});
  assert.equal(brokeFirst,false,'首次半血撞击不应直接摧毁 4 血售货机');
  assert.ok(!vend.broken && vend._dented>0,'应记录半损弯曲程度');
  const dentedPos=testGeo.attributes.position.array;
  let topMoved=0,baseMoved=0,localDent=0,opposite=0;
  for(let i=0;i<origPos.length;i+=3){
    const dx=dentedPos[i]-origPos[i];
    if(Math.abs(origPos[i+1]-.9)<.01){
      if(origPos[i]<120)localDent=Math.max(localDent,dx);
      else opposite=Math.max(opposite,dx);
      assert.equal(dentedPos[i+2],origPos[i+2],'正面冲击不能凭空引入侧向位移');
    }
    if(origPos[i+1]>1.6)topMoved=Math.max(topMoved,dx);
    if(origPos[i+1]<.05)baseMoved=Math.max(baseMoved,Math.abs(dx));
  }
  assert.ok(localDent>opposite+.02,'同一高度的命中面应比背面凹陷更深');
  assert.ok(topMoved>.08,'受击方向顶部顶点应顺冲击方向明显弯曲倾斜');
  assert.ok(baseMoved<.005,'底部锚点应贴住地面不悬空漂移');

  // Extract shards directly & verify second hit destroys prop and emits real_glass/metal/wood shards to Godot!
  const previewShards=CITYPARTS.extractShards(vend,5);
  assert.ok(previewShards.length>=2,'应从原网格提取出多块真实结构子构件');
  const srgb=value=>/^#[0-9a-f]{6}$/i.test(value);
  assert.ok(previewShards.every(([x,y,z,w,h,d,color,yaw,style,paint])=>
    [x,y,z,yaw].every(Number.isFinite)&&w>.03&&h>.02&&d>.03&&srgb(color)&&style==='appliance'&&srgb(paint)),
    '售货机碎片应保留三维尺寸、顶点原色、姿态和机身漆色');

  const brokeSecond=CITYDAMAGE.damage(vend,3,false,true,{x:119.7,z:120,y:.9,base:0,scope:'street',dx:1,dz:0});
  assert.equal(brokeSecond,true,'二次重击应彻底摧毁售货机');
  assert.equal(vend.broken,true);
  assert.ok(testGeo.attributes.position.array.every(v=>v===0),'摧毁后合批缓冲区间应归零隐藏');

  const snap1=TideDynamics.snapshot();
  const realEvt=snap1.effects.find(e=>typeof e[0]==='string' && e[0].startsWith('real_'));
  assert.ok(realEvt && Array.isArray(realEvt[9]) && realEvt[9].length>=2,
    '应向 Godot 物理特效层发送携带真实构件数组 real_* 的刚体破碎事件');

  // Cleanup crew repair() must restore exact pre-dent geometry, not the half-bent buffer!
  assert.equal(CITYPARTS.repair(vend),true,'清障修复应成功还原街具');
  assert.equal(vend.broken,false);
  for(let i=0;i<origPos.length;i++){
    assert.ok(Math.abs(testGeo.attributes.position.array[i]-origPos[i])<1e-6,'修复后顶点必须与未受损原始网格逐元素一致');
  }

  // 2. Test exterior wall breach indoor loose-prop blowout + progressive 1.8s building collapse + 3D street ruins
  const targetB=CITY3D.allBuildings.find(b=>!b.airport && !b.marina && CB3.buildingAt(b.id)?.group && b.w>=6);
  assert.ok(targetB,'应找到标准 CB3 城市建筑');
  const cbModel=CB3.buildingAt(targetB.id);
  const bx=(targetB.x0+targetB.x1+1)/2,bz=(targetB.y0+targetB.y1+1)/2;
  const bodies=cbModel.farBatch.mesh,crowns=scene.getObjectByName('cb3-far-crowns');
  const caster=cbModel.chunk.group.children.find(m=>m._shadowOnly);
  const shadowSize=()=>Math.min(caster.geometry.index.count,caster.geometry.drawRange.count);
  const shadowFull=shadowSize();
  const skylineView=()=>{
    const eye=new THREE.Vector3(bx+325,4,bz);
    CB3.update(1/60,eye,{player:eye});
    CB3.prepareShadows();
  };
  const parts=[{mesh:bodies,slot:cbModel.bodySlot},
    ...(cbModel.crownParts||[{mesh:crowns,slot:cbModel.farIndex}])];
  for(const {slot,crown} of cbModel.farParts||[])parts.push({slot,mesh:crown?crowns:bodies});
  const m=new THREE.Matrix4();
  const skylineVisible=expected=>parts.every(({mesh,slot})=>{
    mesh.getMatrixAt(slot,m);
    return expected?mesh.visible&&Math.abs(m.determinant())>0:m.determinant()===0;
  });
  skylineView();
  assert.ok(skylineVisible(true),'从街区外应看见完好的楼体和冠顶');
  const versions=new Map(parts.map(({mesh})=>[mesh,mesh.instanceMatrix.version]));
  CB3.setReplaced([targetB.id]);
  CB3.prepareShadows();
  assert.ok(skylineVisible(false)&&shadowSize()<shadowFull,'切换到替换模型时移除原楼体、冠顶和投影');
  for(const [mesh,version] of versions)assert.ok(mesh.instanceMatrix.version>version,'遗漏远景变换 '+mesh.name);
  CB3.setReplaced([]);
  skylineView();
  assert.ok(skylineVisible(true)&&shadowSize()===shadowFull,'退出替换预览后完整恢复原楼体和阴影');
  rat.x=(targetB.x0-.8)*TILE;rat.y=bz*TILE;
  cam.position.set(targetB.x0-8,4,bz);cam.lookAt(bx,4,bz);cam.updateMatrixWorld();
  CB3.update(1/60,cam.position,{player:{x:rat.x/TILE,z:rat.y/TILE}});

  // 未击穿时只改变承载外墙的表面，不得提前打开碰撞通路。
  for(let i=0;i<32&&!cbModel.shell;i++)CB3.update(1/60,cam.position,{player:{x:rat.x/TILE,z:rat.y/TILE}});
  const wall=cbModel.shell.getObjectByName('cb3-wall:'+targetB.id),original=wall.material;
  assert.equal(CITYBREACH.hit(targetB,targetB.x0,Math.floor(bz),1,false,true,0),false);
  CITYBREACH.update();
  assert.notEqual(wall.material,original,'表面损伤应挂接到近景外墙');
  assert.ok(!BuildingDamage.open(targetB.id,0,targetB.x0,Math.floor(bz)));

  // Punch first exterior ground-floor breach (modern concrete requires capybara or explosion) and check indoor loose-prop ejection
  rat.hero='capybara';
  let breached=false;
  for(let k=0;k<8 && !breached;k++){
    breached=CITYBREACH.hit(targetB,targetB.x0,Math.floor(bz),8,false,true,0);
  }
  assert.equal(breached,true,'外墙应被打穿形成破口');
  const snapBreach=TideDynamics.snapshot();
  assert.ok(snapBreach.dynamic.some(d=>['carton','bottle','can'].includes(d[1])) && snapBreach.pushes.length>=1,
    '外墙破开瞬间应从室内向街道喷出带向外冲量的真实 Jolt 物理杂物');

  // Destroy all outer load-bearing walls on 1F to trigger structural instability & progressive collapse
  const bearing=CITYBREACH.bearingStatus(targetB);
  assert.ok(bearing.total>=4,'建筑应标记外围四角承重墙');
  for(const z of bearing.zones){
    const [lvStr,coord]=z.cells[0].split(':');
    const [tx,tz]=coord.split(',').map(Number);
    CITYBREACH.hit(targetB,tx,tz,30,true,true,Number(lvStr),true);
  }
  rat.hero='rat';
  // Advance past the 0.62s instability delay so progressive collapse begins
  G.t+=.72;
  CITYDAMAGE.update(.05);
  assert.equal(CITYBREACH.ruined(targetB.id),true,'大楼定损与坍塌状态应立即生效');
  assert.equal(CITYBREACH.isCollapsing(targetB.id),true,'近景大楼应进入渐进倾斜坐塌动画而非一帧秒没');
  assert.equal(cbModel.collapsing,true,'CB3 模型应标记 collapsing 防止切入静态远景批次');

  // Step 0.75s into the collapse and verify non-identity tilting/sinking transform matrix!
  for(let step=0;step<15;step++){
    G.t+=.05;
    CITYDAMAGE.update(.05);
  }
  const midElems=cbModel.group.matrix.elements;
  const midCenter=new THREE.Vector3(bx,0,bz).applyMatrix4(cbModel.group.matrix);
  assert.ok(midCenter.y<-.35,'坐塌中段大楼中心 Y 坐标应显著加速下沉: '+midCenter.y);
  assert.ok(Math.abs(midElems[1])+Math.abs(midElems[9])>.01,'坐塌中段大楼应朝受损侧发生刚体倾角');

  // Finish the remaining collapse duration and verify 3D structural remains() is visible on the street!
  for(let step=0;step<45;step++){
    G.t+=.05;
    CITYDAMAGE.update(.05);
  }
  assert.equal(CITYBREACH.isCollapsing(targetB.id),false,'坐塌完成后应结束过渡队列');
  assert.equal(cbModel.collapsing,false);
  assert.equal(cbModel.group.visible,false,'原完整楼体在沉入废墟后应隐藏');
  skylineView();
  assert.ok(skylineVisible(false)&&shadowSize()<shadowFull,'看向已塌楼的方向不能重现原远景和阴影');
  const rubbleMesh=scene.children.find(m=>m.name==='wreck:street');
  assert.ok(rubbleMesh && rubbleMesh.visible && rubbleMesh.count>20,
    '常规街道视角下必须渲染包含倾斜楼板、断柱与外露钢筋的立体废墟网格');

  // 3. Test carBlast 3D shockwave ring serialization (env.shock), hitstop & reset cleanliness
  G.hitStop=0;
  WRECK3.carBlast({x:rat.x/TILE+3.2,z:rat.y/TILE+1.1,y:.45,base:0,scope:'street'},4.6,{...RoadFleet.fleet.van,yaw:.92,kind:'van'});
  const wreck=TideDynamics.snapshot().effects.filter(e=>e[0]==='wreck_car'&&Math.abs(e[1]-rat.x/TILE-3.2)<.001);
  assert.equal(wreck.length,1);
  const mount=wreck[0][9];
  assert.equal(mount.yaw,.92);
  assert.ok(mount.axles[0]<0&&mount.axles[1]>0&&mount.track<.66&&mount.side>.5);
  assert.ok(G.hitStop>=.02,'近距离车辆爆炸应注入微顿帧 Hitstop');
  const testScene=new THREE.Scene();
  SceneSubmit.draw(testScene,cam);
  assert.ok(Array.isArray(Tide.lighting?.shock) && Tide.lighting.shock.length===7 && Tide.lighting.shock[3]>.4,
    'submit.js 应向 Godot stage.gd 输出三维深度冲击波折射光环参数 env.shock');

  // Full reset must restore buildings, matrices, props and clear ruins
  CITYDAMAGE.reset();
  TideDynamics.reset();
  FINISH3.reset();
  assert.equal(CITYBREACH.ruined(targetB.id),false,'重开局后大楼应解除坍塌状态');
  assert.equal(cbModel.group.matrix.elements[13],0,'重开局后大楼变换矩阵应完全归位');
  skylineView();
  assert.ok(skylineVisible(true)&&shadowSize()===shadowFull,'重开局后远景和投影应完整恢复');
})();
