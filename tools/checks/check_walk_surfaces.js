// 用游戏的按键、速度和碰撞流程跨过门槛与坡脚，避免只核对状态标志。
(()=>{
  'use strict';
  tideBoot();
  tideTick(.016,JSON.stringify([['start','home']]));
  G.shake=0;
  const dt=1/60;
  const close=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-5,label+' '+a+' / '+b);
  function stand(x,z){
    PlayInput.clear();playerSupport();CONTACT3.facing(null);
    Object.assign(rat,{hero:'rat',x:x*TILE,y:z*TILE,ang:-Math.PI/2,vx:0,vy:0,
      jumpY:0,jumpVy:0,jumpBuf:0,dashT:0,dashCd:0,stamina:100,tired:0,dazed:0,slipT:0});
    C3.yaw=0;C3.pitch=.20;C3.snap();
  }
  function tick(seconds=dt){
    moveRat(seconds);CITYGAME.updateVertical(seconds);C3.update(seconds);
  }
  function frames(n,key){
    if(key)PlayInput.key(key,true);
    for(let i=0;i<n;i++)tick();
    if(key)PlayInput.key(key,false);
  }
  function enter(id,level){
    assert.ok(CITYGAME.enterBuilding(id,level));
    G.npcs=[];G.owners=[];G.cats=[];
    return CITYGAME.current().plan;
  }
  // 高楼的梯厅可旋转 90°，门前站位、移动方向和相机边界都按轿厢坐标检查。
  function faceLift(g,offset){
    const p=LANDING3.world(g,g.x,g.front+offset);
    stand(p.x,p.z);
    C3.yaw=LANDING3.worldYaw(g,0);
    rat.ang=-Math.PI/2-C3.yaw;
  }
  const inLift=g=>LANDING3.local(g,rat.x/TILE,rat.y/TILE);
  // 井口由建筑外壳、楼板和镜头遮挡共用。全市各尺寸的井道都要容纳整个轿厢。
  for(const b of CITY3D.allBuildings){
    const elevator=b.core?.elevator;
    if(!elevator)continue;
    const plan={elevator};
    LANDING3.layout(plan);
    const g=plan.lift,[l,t,r,d]=verticalOpenings(plan,true)[0];
    assert.ok(l<g.x-g.half&&r>g.x+g.half&&t<g.back&&d>g.front,b.id+' 井道净空');
  }
  // 检查实际楼面三角形，连两端都落在井外、中央横穿轿厢的长梁也能发现。
  function clearShaft(){
    const {building,level,plan,built}=CITYGAME.current(),g=plan.lift;
    // 商场中庭同时绘制所有远层，检查轿厢从底层到顶层扫过的整段空间。
    const gallery=plan.atrium&&plan.production==='standard';
    const lo=gallery ? .04 : plan.floorY+(level?-.3:.04);
    const hi=gallery ? building.floors.at(-1).y+2.45 : building.floors[level+1]?.y??plan.floorY+2.45;
    const a=LANDING3.world(g,g.left-.001,g.rear-.001),b=LANDING3.world(g,g.right+.001,g.door+.001);
    const inside=new THREE.Box3().setFromPoints([new THREE.Vector3(a.x,lo,a.z),new THREE.Vector3(b.x,hi-.01,b.z)]);
    const bounds=new THREE.Box3(),tri=new THREE.Triangle();
    const label=building.id+' 第 '+(level+1)+' 层';
    function checkMesh(mesh,matrix){
      if(!mesh.isMesh||mesh.isInstancedMesh||mesh.isSkinnedMesh)return;
      const geo=mesh.geometry,pos=geo.attributes.position;
      if(!pos)return;
      if(!geo.boundingBox)geo.computeBoundingBox();
      if(!bounds.copy(geo.boundingBox).applyMatrix4(matrix).intersectsBox(inside))return;
      const point=(v,i)=>v.fromBufferAttribute(pos,geo.index?geo.index.getX(i):i).applyMatrix4(matrix);
      const count=geo.index?.count??pos.count;
      for(let i=0;i<count;i+=3){
        point(tri.a,i);point(tri.b,i+1);point(tri.c,i+2);
        if(inside.intersectsTriangle(tri))assert.fail(label+' 固定构件侵入轿厢 '+mesh.name+' '+JSON.stringify(tri));
      }
    }
    built.group.updateMatrixWorld(true);
    built.group.traverseVisible(mesh=>checkMesh(mesh,mesh.matrixWorld));
    if(plan.airport){
      // 幕墙背后的简模在相邻层可见。还原到大厅的局部坐标再检查同一段井道。
      const preview=R3.scene.getObjectByName('候机楼透景 '+level);
      assert.ok(preview,label+' 透景');
      preview.parent.updateMatrixWorld(true);
      const local=new THREE.Matrix4().makeTranslation(plan.x0,0,plan.y0)
        .multiply(preview.parent.matrixWorld.clone().invert());
      const matrix=new THREE.Matrix4();
      preview.traverse(mesh=>checkMesh(mesh,matrix.multiplyMatrices(local,mesh.matrixWorld)));
    }
  }
  const plaza='bld-downtown-016';
  const sites=['bld-downtown-001','bld-downtown-010',plaza,'xinwancheng',TIDE_SITE.terminal.id,
    TIDE_MARINA_FORM.id,JinghuSite.stadium,JinghuSite.garage,JinghuSite.music,
    CITY3D.allBuildings.find(b=>b.wanxinli).id];
  for(const id of sites){
    const {lift:g}=enter(id,0);
    faceLift(g,.55);
    assert.ok(CITYGAME.useLift(),id+' 呼梯');
    for(let i=0;i<120;i++)CITYGAME.updateVertical(1/30);
    clearShaft();
    stand(g.x,g.z);
    assert.ok(CITYGAME.enterFloor(1),id+' 选层');
    const rig=CITYGAME.elevatorRig(),hall=CITYGAME.current().built.group;
    let moving=0;
    for(let i=0;i<210&&CITYGAME.isRiding();i++){
      CITYGAME.updateVertical(dt);
      C3.yaw+=.16;C3.pitch=i%30<15?.22:.88;
      C3.update(dt);C3.finishFrame();
      if(CITYGAME.liftState().phase!=='move')continue;
      moving++;
      if(id===plaza)assert.ok(!CB3.buildingAt(id).shell.visible,'都会广场升降时撤下临街窗框');
      const c=C3.camera.position,y=CITYGAME.floorBaseY();
      assert.ok(LANDING3.inCab(g,c.x,c.z,g.door)&&c.y>y&&c.y<y+2.392,
        id+' 旋转镜头越过轿壁 '+JSON.stringify(c));
      assert.ok(rig.indicator.parent===hall&&Math.abs(rig.group.position.y-y)<1e-5,id+' 厅外显示牌与轿厢分离');
    }
    assert.ok(moving>10&&!CITYGAME.isRiding()&&G.inBuilding.level===1,id+' 到站');
    assert.ok(rig.indicator.parent===CITYGAME.current().built.group);
    clearShaft();
    CITYGAME.leaveBuilding();
  }
  {
    // 轿厢留在二楼。从另一层呼梯，厅门必须留在原位直到轿厢到达。
    const {lift:g,floorY}=enter(plaza,2),rig=CITYGAME.elevatorRig();
    const doors=CITYGAME.current().built.group.getObjectByName('ci3:lift-shell');
    assert.ok(g.fixedLanding&&doors.visible&&!rig.group.visible&&rig.group.position.y<floorY);
    faceLift(g,.55);
    assert.ok(CITYGAME.useLift());
    const start=rig.group.position.y;
    CITYGAME.updateVertical(.15);
    assert.ok(doors.visible&&rig.group.position.y>start&&rig.group.position.y<floorY);
    frames(90);
    assert.ok(!doors.visible&&rig.group.visible&&CITYGAME.liftState().open===1);
    close(rig.group.position.y,floorY,'都会广场呼梯平层');
    clearShaft();
    CITYGAME.leaveBuilding();
  }
  {
    const p=enter(plaza,1),{x0,y0,x1,y1}=p;
    const west=p.entrance.y+.5;
    // 西门正上方及其余三面外墙，兼测刚从楼上落下、脚底仍高于墙顶的第一帧。
    for(const [x,z,dx,dz] of [[x0,west,-1,0],[x1+1,y0+7.5,1,0],
      [x0+6.5,y0,0,-1],[x0+6.5,y1+1,0,1]]){
      for(const height of [0,.85,FLOOR1_Y]){
        stand(x-dx*.6,z-dz*.6);
        rat.jumpY=height;rat.ang=Math.atan2(dz,dx);
        CONTACT3.move(rat,dx*TILE,dz*TILE,11);
        assert.ok((rat.x/TILE-x)*dx+(rat.y/TILE-z)*dz<=-HERO3.active.body.waist,
          '都会广场二楼穿墙 '+[x,z,height]);
      }
    }
    stand(x0-1.5,west);
    tick();
    assert.ok(rat.x/TILE>x0&&rat.x/TILE<x1+1&&!G.fall&&G.inBuilding.level===1,'越界后回到二楼可走地面');
    CITYGAME.leaveBuilding();
  }
  for(const id of ['bld-downtown-001','bld-downtown-010']){
    const {lift:g}=enter(id,0);
    faceLift(g,.66);
    assert.ok(CITYGAME.useLift(),id+' 进门前呼梯');
    frames(90);
    assert.equal(CITYGAME.liftState().open,1);
    const q=C3.camera.quaternion.clone();
    let turn=0;
    PlayInput.key('KeyW',true);
    for(let i=0;i<13;i++){
      tick();
      turn=Math.max(turn,q.angleTo(C3.camera.quaternion));
      q.copy(C3.camera.quaternion);
    }
    PlayInput.key('KeyW',false);
    frames(6);
    assert.ok(CITYGAME.liftState().canChoose,id+' 走入轿厢');
    assert.ok(turn<.07,id+' 进门镜头单帧转角 '+turn);
    assert.ok(CITYGAME.enterFloor(1));
    for(let i=0;i<40&&CITYGAME.liftState().phase==='close';i++)tick();
    assert.equal(CITYGAME.liftState().phase,'move');
    const {x}=inLift(g),h=CITYGAME.floorBaseY();
    frames(3,'KeyD');frames(4);
    assert.ok(inLift(g).x>x+.2&&CITYGAME.floorBaseY()>h,id+' 上升时可以横移');
    frames(3,'KeyA');frames(4);
    close(inLift(g).x*TILE,x*TILE,'原路横移');
    frames(1,'Space');frames(15,'KeyS');
    assert.ok(rat.jumpY>0&&inLift(g).z>g.z&&inLift(g).z<g.door,id+' 起跳前进受关门阻挡');
    assert.equal(CITYGAME.liftState().phase,'move');
    frames(72);
    assert.ok(G.inBuilding.level===1&&!CITYGAME.isRiding());
    frames(9,'KeyS');
    assert.ok(inLift(g).z>g.front+.35,id+' 开门后可走出');
    faceLift(g,-.52);
    assert.ok(CITYGAME.enterFloor(0));
    frames(12,'KeyS');
    assert.ok(!CITYGAME.isRiding()&&G.inBuilding.level===1&&inLift(g).z>g.front,
      id+' 关门前走出应留在原层');
    CITYGAME.leaveBuilding();
  }

  // 同一速度下逐帧比较实际路程，包括跨过第一阶和退回平地的一帧。
  function stride(key,speed,n,seconds){
    rat.vy=speed;
    PlayInput.key(key,true);
    for(let i=0;i<n;i++){
      const z=rat.y;
      tick(seconds);
      close(rat.vy,speed,'沿用步行速度');
      close(rat.y-z,speed*seconds,'接缝保留整帧位移');
    }
    PlayInput.key(key,false);
  }
  const {flight:s}=enter('bld-downtown-010',0);
  stand(s.x-s.mid,s.front+.08);
  const h=CITYGAME.floorBaseY();
  stride('KeyW',-CFG.ratSpeed,4,1/30);
  assert.ok(CITYGAME.onStairs()&&CITYGAME.floorBaseY()>h);
  stride('KeyS',CFG.ratSpeed,8,dt);
  assert.ok(!CITYGAME.onStairs()&&G.inBuilding.level===0);
  close(CITYGAME.floorBaseY(),h,'返回原层');
  rat.dashT=.15;rat.dashVx=0;rat.dashVy=-CFG.dashSpeed;
  stride('KeyW',-CFG.dashSpeed,3,dt);
  assert.ok(CITYGAME.onStairs()&&rat.dashT>0,'上楼保持冲刺');
  CITYGAME.leaveBuilding();

  const mall=enter('xinwancheng',2);
  for(const side of [-1,1]){
    const x=newBayTree.x+side*newBayGallery.offset,z=newBayGallery.toe;
    assert.ok(CONTACT3.roomBlocked(mall,x,z+.19,.045),'保留第一阶实体');
    stand(x,z-.12);
    stride('KeyS',CFG.ratSpeed,6,dt);
    assert.ok(CITYGAME.onStairs());
    stride('KeyW',-CFG.ratSpeed,6,dt);
    assert.ok(!CITYGAME.onStairs());
    close(rat.y/TILE,z-.12,'回到坡脚原位');
  }
  CITYGAME.leaveBuilding();

  const old=OldStairs.shape(MAP[0].objs.find(o=>o.kind==='stairs'));
  stand(old.x,old.z-.08);
  stride('KeyS',CFG.ratSpeed,5,dt);
  assert.ok(rat.stairway?.y>0);
  stride('KeyW',-CFG.ratSpeed,5,dt);
  assert.ok(!rat.stairway&&!G.floor);

  // 从普通站口走进直梯，选层后仍用同一组按键。换乘梯也沿用原站厅的碰撞。
  const {levels,lineOf}=CITY3D.stationIndex,market=levels.get('market');
  const entry=CITY3D.entryPoint(market,2,0);
  stand(entry.x,entry.z);
  assert.ok(BAYRAIL.enter(market));
  const state=Tide.railState();
  C3.yaw=Math.atan2(market.facing.x,market.facing.z);
  C3.snap();
  frames(13,'KeyW');frames(6);
  assert.ok(BAYRAIL.state().lift.inside);
  assert.ok(BAYRAIL.interact());
  if(state.mode==='choose')Tide.selectRail(state.options[0].key);
  assert.equal(state.mode,'lift');
  const b=state.b;
  frames(4,'KeyD');
  assert.ok(Math.abs(state.b-b)>.2,'站口轿内横移');
  frames(20,'KeyD');
  assert.ok(Math.abs(state.b)<1.03,'不能穿过站口轿壁');
  BAYRAIL.reset();
  stand(entry.x,entry.z);
  assert.ok(BAYRAIL.enter(market));
  const st=levels.get('central-b'),line=lineOf(st),p=line.at(st.s+st.bayU,0);
  Object.assign(Tide.railState(),{st,line,mode:'hall',u:st.bayU,v:0,y:st.hallHeight});
  stand(p.x,p.z);
  assert.ok(BAYRAIL.state().transfer.inside&&BAYRAIL.interact());
  Tide.selectRail(2);
  assert.equal(Tide.railState().mode,'lift');
  for(const [u,v] of [[2,0],[-2,0],[0,2],[0,-2]]){
    const reach=2*st.hallSpace.limit(st.bayU,0,u,v,.6);
    assert.ok(reach>1&&reach<1.21,'换乘镜头必须停在活动内壁以内 '+reach);
  }
  assert.ok(st.hallSpace.limit(st.bayU,0,0,0,3)<.85,'换乘轿顶阻挡高机位');
  frames(4,'KeyD');
  assert.ok(rat.x/TILE>p.x+.2,'换乘轿内横移');
  frames(18,'KeyD');
  assert.ok(rat.x/TILE<p.x+1.35,'不能穿过换乘轿壁');

  // 完整墙外的保护不能封死真正击穿的二楼墙板。
  BAYRAIL.reset();
  const upper=enter(plaza,1),west=upper.entrance.y+.5;
  stand(upper.x0+.6,west);
  assert.ok(CITYBREACH.hit(G.inBuilding.building,upper.x0,Math.floor(west),99,false,true,1,true));
  rat.ang=Math.PI;
  CONTACT3.move(rat,-.8*TILE,0,11);
  assert.ok(CITYGAME.jumpOffRoof()&&!G.inBuilding&&G.fall?.cause==='fall','穿过真实破口后坠向街道');
})();
