// 破墙、上层失去支撑、角色和缓存交接，最后核对整栋结算与重开。
(()=>{
  tideBoot();
  const step=command=>JSON.parse(tideTick(.016,JSON.stringify([command])));
  step(['start','home']);
  const id='bld-commercial-061',b=CITY3D.getBuilding(id);
  assert.ok(CITYGAME.enterBuilding(id,1));
  const {plan}=CITYGAME.current();
  const zones=CITYBREACH.bearingStatus(b).zones;
  const corner=zones.find(z=>z.id==='se');
  const strike=cell=>{
    const [x,z]=cell.split(':')[1].split(',').map(Number);
    assert.ok(CITYBREACH.hit(b,x,z,99,false,true,0,true));
  };
  const after=t=>{G.t+=t;CITYBREACH.update();};
  const clear=({x,y})=>!CONTACT3.roomBlocked(plan,x+.5,y+.5,.28);
  const free=MAP[0].free.filter(clear);
  const good=free.find(p=>p.x<b.x0+8&&p.y<b.y0+9);
  const fall=free.find(p=>p.x>b.x1-7&&p.y>b.y1-7);
  assert.ok(good&&fall,'应能从前后两侧进入房间');
  const carried=Equipment.place('toy',fall),hanging=Equipment.place('bell',fall);
  const safe=spawnNPC('walker',good.x,good.y),n=spawnNPC('walker',fall.x,fall.y);
  const cat=makeCat('orange',fall.x+.5,fall.y+.5,0);
  G.npcs.push(safe,n);
  G.cats.push(cat);
  rat.x=safe.x;rat.y=safe.y;rat.jumpY=rat.jumpVy=0;playerSupport();
  const {x,y}=rat;
  const broken=plan.objs.find(o=>o.breakable&&o.x>=b.x0+10&&o.y>=b.y0+12);
  const slot=plan.objs.indexOf(broken);
  assert.ok(broken,'探测倒塌区内的真实物件');
  strike(corner.cells[0]);
  const rec=BuildingDamage.states.get(id);
  assert.equal(G.pursuit.paid.get(rec),3600);
  strike(corner.cells[1]);
  after(.61);
  assert.ok(!plan.loss&&!CITYBREACH.ruined(id),'预警期间仍有支撑');
  after(.17);
  const frame=rec.structure;
  assert.ok(frame.floors[0].removed&&plan.loss.removed&&!frame.floors[2].removed);
  assert.ok(plan.loss.lost(fall.x,fall.y)&&!plan.loss.lost(good.x,good.y));
  assert.ok(CITYUI.room().damage.length&&StructuralDamage.mapSections().length);
  assert.ok(!NpcSafety.canApproach(safe,n.x,n.y)&&NpcSafety.canStand(safe));
  assert.ok(!MAP[0].free.some(p=>p.x===fall.x&&p.y===fall.y));
  assert.ok(broken.broken&&!broken.solid);
  assert.ok(!G.items.includes(carried)&&!G.items.includes(hanging)&&hanging.broken,'上层不保留失去支撑的交互目标');
  assert.ok(!CONTACT3.roomBlocked(plan,broken.x+.5,broken.y+.5,.16),'移除原家具碰撞');
  StructuralFalls.update();
  assert.ok(G.npcs.includes(safe)&&!G.npcs.includes(n)&&!G.cats.includes(cat));
  assert.ok(G.inBuilding.level===1&&rat.x===x&&rat.y===y&&safe.x===x&&safe.y===y);
  const top=CITYGAME.floorBaseY();
  rat.x=n.x;rat.y=n.y;
  StructuralFalls.update();
  assert.equal(G.inBuilding.level,0);
  assert.ok(Math.abs(rat.jumpY+CITYGAME.floorBaseY()-top)<.03);
  assert.ok(G.npcs.includes(n)&&G.cats.includes(cat)&&n.launched.z>2&&cat.launched.z>2);
  assert.ok(G.items.filter(o=>o===carried).length===1&&ItemStore.usable(carried)&&!G.items.includes(hanging),
    '楼下首次加载接收原玩具，不能把失去吊点的风铃重新挂在空中');
  assert.ok(!G.npcs.includes(safe)&&!n.dead&&!cat.dead);
  after(.5);
  const full=VALUATION3.quote('broken','building',rec)[0];
  const cost=Math.round(full*frame.removed/frame.area);
  assert.ok(frame.floors.every(f=>f.removed)&&cost>7200&&cost<full);
  assert.equal(G.pursuit.paid.get(rec),cost);
  CITYDAMAGE.addFloorBreach(id,1,fall.x+.5,fall.y+.5,1.35,false,true);
  assert.equal(G.pursuit.paid.get(rec),cost,'重复命中已塌区域不会重复收费');
  CITYGAME.leaveBuilding();
  CityRooms.invalidate(id);
  assert.ok(CITYGAME.enterBuilding(id,1));
  const rebuilt=CITYGAME.current().plan;
  assert.ok(rebuilt!==plan&&rebuilt.objs[slot].broken&&rebuilt.loss.lost(fall.x,fall.y));
  assert.ok(!G.items.includes(carried)&&!G.items.includes(hanging),'房间重建不能复制已转移或移除的物品');
  assert.ok(rebuilt.sectionCuts.length&&G.npcs.includes(safe)&&!G.npcs.includes(n));
  assert.ok(!CONTACT3.roomBlocked(rebuilt,broken.x+.5,broken.y+.5,.16));
  for(const z of zones)if(z!==corner)strike(z.cells[0]);
  after(1);
  assert.ok(CITYBREACH.ruined(id)&&!G.inBuilding);
  assert.equal(G.pursuit.paid.get(rec),full,'整楼仅补本楼差额');
  gameOver('cat');
  step(['again',false]);
  assert.ok(!BuildingDamage.states.has(id)&&!StructuralDamage.mapSections().length);
  assert.ok(CITYGAME.enterBuilding(id,1)&&!CITYGAME.current().plan.objs[slot].broken);
  CITYGAME.leaveBuilding();
  // 新城房间退出后，老城烘焙的主体和独立动画件要同时退场。
  const stores=MAP.ground.objs.filter(o=>o.retail&&o.kind==='shelf'&&!o.broken);
  const [shelf,adjacent]=stores;
  const drawer=OldFixtures.anim(shelf);
  const grip=drawer.parts[0],rest=grip.position.clone();
  drawer.set(1);
  assert.ok(grip.visible&&Math.abs(grip.position.distanceTo(rest)-Math.hypot(.354,.039))<.0001);
  assert.ok(CITYDAMAGE.damage(shelf,shelf.hp,false,true));
  rat.x=(shelf.x+1)*TILE;rat.y=(shelf.y+1)*TILE;
  OldFixtures.update(.13);
  assert.ok(shelf.broken&&drawer.parts.every(part=>!part.visible),'货架被摧毁后抽出的商品不能悬空');
  assert.ok(shelf.fragments.every(f=>!fragmentBuffer(f).some(Boolean))&&
    adjacent.fragments.every(f=>fragmentBuffer(f).some(Boolean)),'共享材质和几何只清理受击的实例');
  const pose=(id)=>{
    const mesh=R3.scene.children.find(m=>m.visible&&m.geometry===MarketModels.model(id).geometry);
    const matrix=new THREE.Matrix4();
    mesh.getMatrixAt(0,matrix);
    return matrix;
  };
  const relative=()=>pose('rack').invert().multiply(pose('berry'));
  const center=relative();
  const axis=new THREE.Vector3().setFromMatrixPosition(center);
  assert.ok(Math.abs(axis.y-.94)<.001&&Math.abs(axis.z-.115)<.001,'移动中的商品位于原格');
  OldFixtures.update(.1);
  assert.ok(relative().elements.every((v,i)=>Math.abs(v-center.elements[i])<.0001),'刚体运动中货架和所有商品共享一次变换');
  // 原地不移动，检验台面撤除后的实际模型高度，避免缓存一直使用旧高度。
  const pot=G.items.find(it=>it.id==='pot'&&!it.city);
  const island=MAP.ground.objs.find(o=>o.kind==='island'&&o.x===HX(16)&&o.y===HY(4));
  rat.x=pot.x;rat.y=pot.y+TILE*2;
  ActorModels.syncWorld();
  const potModel=ActorModels.tracked.items.get(pot);
  assert.ok(potModel.group.position.y>.85);
  assert.ok(CITYDAMAGE.damage(island,island.hp,true,true));
  OldFixtures.update(.13);
  ActorModels.syncWorld();
  assert.ok(potModel.group.position.y<.1&&G.items.includes(pot),'岛台破坏后汤锅落地并保留使用能力');
  const home=OldTownBuildings.home;
  const upstairsBefore=MAP.attic.free.slice();
  const px=home.x0+7.5,pz=home.z0+5.5;
  const covered=(x,z)=>W3.slabs.some(s=>Math.abs(x-s.x)<s.hw&&Math.abs(z-s.z)<s.hd);
  assert.ok(covered(px,pz)&&Number.isFinite(W3.ceilingAt(px,pz,0)));
  assert.ok(damageWall(home.x0,home.z0+1,8,false,true));
  const old=BuildingDamage.states.get(home.id);
  assert.equal(G.pursuit.paid.get(old),1600,'出生屋仍按原格墙报价');
  const fan=G.items.find(o=>o.id==='fan2'&&!o.city),bell=G.items.find(o=>o.id==='bell'&&!o.city);
  assert.ok(fan&&bell);
  CITYDAMAGE.addFloorBreach(home.id,1,fan.x/TILE,fan.y/TILE,.6,false,true);
  assert.ok(BuildingDamage.missing(home.id,1,fan.x/TILE,fan.y/TILE)&&!fan.broken&&fan.floor===1,
    '仅炸穿脚下楼板应保留吊点');
  assert.ok(damageWall(home.x0+1,home.z0,8,false,true));
  switchFloor(1);
  rat.x=px*TILE;rat.y=pz*TILE;rat.jumpY=rat.jumpVy=0;
  const upstairs=makeCat('orange',px,pz,1);
  G.cats.push(upstairs);
  // B06: 在即将坍塌的阁楼格放置食物、污迹与松散物件，坍塌同帧须坠落或清除。
  const dropFood={x:px*TILE,y:pz*TILE,floor:1,kind:'cheese'};
  const dropPoop=Stains.add({x:px*TILE,y:pz*TILE,floor:1,type:'normal',r:20,grip:2,slipLife:20,runny:0,fromRat:true});
  const dropLoose=TideDynamics.spawn('b06/test','carton',px,FLOOR1_Y,pz,'attic',FLOOR1_Y);
  G.foods.push(dropFood);
  after(.67);
  StructuralFalls.update();
  assert.equal(G.floor,1,'阁楼没有随下方承重墙抢先脱落');
  after(.22);
  StructuralFalls.update();
  assert.ok(G.floor===0&&rat.jumpY>=3&&G.cats.includes(upstairs)&&!upstairs.floor&&upstairs.launched);
  assert.ok(fan.broken&&!G.items.includes(fan)&&!ActorModels.itemLift.has(fan)&&G.items.includes(bell),
    '顶棚脱落时仅撤掉这一跨的吊装件');
  assert.equal(dropFood.floor,0,'阁楼坍塌后上方食物应落至一楼');
  assert.ok(G.poops.includes(dropPoop)&&dropPoop.floor===0,'阁楼坍塌后污迹应落至一楼');
  assert.ok(dropLoose,'阁楼掉落物应实际生成');
  assert.equal(dropLoose.scope,'street','阁楼坍塌后松散物件应转入街面物理层');
  assert.ok(!covered(px,pz)&&W3.ceilingAt(px,pz,0)===Infinity&&W3.ceilingAt(px,pz,1)===Infinity);
  assert.ok(!MAP.attic.free.some(p=>old.structure.floors[1].lost(p.x,p.y)));
  assert.ok(covered(home.x0+20,home.z0+12)&&!BuildingDamage.roofMissing(home,home.x0+20,home.z0+12));
  const fx=home.x0+18.5,fz=home.z0+11.5;
  CITYDAMAGE.addFloorBreach(home.id,1,fx,fz,1.5,false,true);
  assert.ok(BuildingDamage.missing(home.id,1,fx,fz),'阁楼楼板单独受损');
  assert.ok(Number.isFinite(W3.ceilingAt(fx,fz,1)),'炸穿阁楼地面不连带拆掉屋顶');
  for(const full of [false,true]){
    if(full)CITYDAMAGE.dirtyFloor(1);
    after(1.3);
    DamagedPassages.update();
    assert.ok(MAP.attic.free.length&&MAP.attic.free.every(p=>!old.structure.floors[1].lost(p.x,p.y)),
      '破坏后仍有落点，局部和全层更新都避开缺口');
  }
  // 露台长栏横跨左右两个承重区。右半边保持可见和实体，梯井顶盖不能单独飘在半空。
  const rails=MAP.attic.objs.filter(o=>o.kind==='rail');
  const onRail=o=>CONTACT3.nearOwners(o.x+.5,.47,o.y+.5,.16,.22,1).has(o);
  const railMesh=R3.scene.getObjectByName('furn1').userData;
  const drawn=o=>railMesh.ranges.get(o).some(r=>
    railMesh.meshes[r.fin].geometry.attributes.position.getY(r.start)>-1);
  const west=rails[0],east=rails.at(-1);
  const ladderTop=ROOFS3.roof(home).ladder.part;
  assert.ok(ladderTop&&onRail(west)&&onRail(east)&&drawn(west)&&drawn(east));
  const ladder=R3.scene.getObjectByName('w3:roof-access');
  function hasLadder(){
    const p=ladder.instanceMatrix.array;
    for(let j=0;j<ladder.count*16;j+=16){
      if(Math.hypot(p[j+12]-ladderTop.x,p[j+13]-ladderTop.top,p[j+14]-ladderTop.z)<.05)return true;
    }
    return false;
  }
  assert.ok(hasLadder());
  assert.ok(damageWall(Math.floor(ladderTop.x),Math.floor(ladderTop.z),8,false,true));
  W3.sync(.02);
  assert.ok(!BuildingDamage.roofFixture(ROOFS3.roof(home),ladderTop)&&!hasLadder(),'固定墙被破坏后撤掉检修梯和梯顶支撑面');
  rat.x=46*TILE;rat.y=34*TILE;
  for(const cell of old.support[0].zones.get('sw')){
    const [x,z]=cell.split(':')[1].split(',').map(Number);
    if(MAP.ground.grid[z][x]==='#')damageWall(x,z,8,false,true);
  }
  after(1);
  assert.ok(!covered(HX(3)+.5,HY(12)+.5)&&!onRail(west)&&!drawn(west)&&onRail(east)&&drawn(east));
  for(let i=0;i<110;i++)OldFixtures.update(.016);
  const pots=R3.scene.children.filter(m=>m.visible&&m.name.startsWith('p3:dyn:planter@2x1:'));
  assert.ok(pots.some(m=>Math.abs(m.instanceMatrix.array[12]-HX(4))<2&&
    Math.abs(m.instanceMatrix.array[13])<1.1),'露台花盆脱落后落回地面');
  // 另一侧家具刚失去楼板就离开老城，在远景停留后返回。不能从旧楼层继续下落。
  const furniture=MAP.attic.objs.filter(o=>['wardrobe','table','bed'].includes(o.kind));
  const jar=SOURCES.find(s=>s.obj?.kind==='jar'&&s.floor===1);
  assert.ok(jar&&ItemStore.searchable(jar));
  const bed=furniture.find(o=>o.kind==='bed');
  assert.ok(!bed.broken&&drawn(bed));
  rat.x=20*TILE;rat.y=20.5*TILE;
  for(const cell of old.support[0].zones.get('se')){
    const [x,z]=cell.split(':')[1].split(',').map(Number);
    if(MAP.ground.grid[z][x]==='#')damageWall(x,z,8,false,true);
  }
  after(1);
  W3.sync(.02);
  for(const o of [west,east]){
    assert.ok(!onRail(o)&&!drawn(o),'连续坍塌后两侧栏杆均不应留下模型或碰撞');
  }
  assert.ok(!hasLadder()&&!covered(px,pz),'后续坍塌不能恢复旧梯子或原缺口');
  assert.ok(!ItemStore.searchable(jar),'坍塌后不能在原楼层搜索容器');
  const firstStep=TideDynamics.snapshot().dynamic;
  assert.ok(firstStep.some(a=>a[0]===dropLoose.id&&a[3]<.5),'在范围外坠落的纸箱不能等玩家回来才掉落');
  assert.ok(firstStep.some(a=>a[1]==='prop'&&Math.abs(a[2]-26)<2&&a[3]>FLOOR1_Y&&a[14]<0),
    '楼板撤掉同帧，床已交给下层物理并继承坠落速度');
  rat.x=200*TILE;rat.y=180*TILE;
  TideDynamics.snapshot();
  for(let i=0;i<140;i++)OldFixtures.update(.016);
  rat.x=21*TILE;rat.y=23.5*TILE;
  OldFixtures.update(.016);
  for(const o of furniture){
    assert.ok(o.broken&&!o.solid&&!drawn(o),o.kind+' 撤掉旧模型和碰撞');
    const moving=R3.scene.children.find(m=>m.visible&&m.name.startsWith('p3:dyn:'+o.kind+'@'+o.w+'x'+o.h+':'));
    assert.ok(moving&&moving.instanceMatrix.array[13]<1.3,o.kind+' 离开后继续下落');
  }
  for(const kind of ['residence','supermarket','mall']){
    const lot=OldTownBuildings.buildings.find(b=>b.kind===kind);
    assert.ok(damageWall(lot.x0+1,lot.z0,9,false,true)&&damageWall(lot.x0,lot.z0+1,9,false,true));
    after(.91);
    assert.ok(!covered(lot.x0+1.5,lot.z0+1.5)&&covered(lot.x1-1.5,lot.z1-1.5),kind);
    if(kind==='mall')assert.equal(BuildingDamage.floor(lot.id,1).removed,0,'扶梯支撑的夹层没有脱落');
  }
  gameOver('cat');
  step(['again',false]);
  assert.ok(covered(px,pz)&&MAP.ground.grid[home.z0][home.x0+1]==='#'&&!BuildingDamage.states.has(home.id));
  const restoredRoof=ROOFS3.roof(home);
  assert.ok(BuildingDamage.roofFixture(restoredRoof,restoredRoof.ladder.part)&&onRail(MAP.attic.objs.find(o=>o.kind==='rail')));
  assert.deepEqual(MAP.attic.free,upstairsBefore,'新一局恢复阁楼原有可达格和顺序');

  function breakWing(b,corner){
    const zone=CITYBREACH.bearingStatus(b).zones.find(q=>q.id===corner);
    for(const cell of zone.cells){
      const [x,z]=cell.split(':')[1].split(',').map(Number);
      assert.ok(CITYBREACH.hit(b,x,z,99,false,true,0,true),b.name+' '+cell);
    }
    after(1.3);
    assert.ok(!CITYBREACH.ruined(b.id));
    return BuildingDamage.states.get(b.id);
  }
  const marina=CITY3D.getBuilding(TIDE_MARINA_FORM.id);
  const pier=TIDE_MARINA.closest(0,marina.x1,marina.y1-9);
  // 斜向幕墙的裂纹、碎片和人物实际撞击在同一面板。击穿后不在通道中间绘制砖芯。
  const pane=TIDE_MARINA.panels(0,pier.cx,pier.cz,55).find(({o})=>Math.abs(o.pane.dx*o.pane.dz)>.1).o;
  const h=pane.pane;
  const at={x:h.cx+h.dx*.24,z:h.cz+h.dz*.24,y:1.2,base:0,scope:'street'};
  rat.x=(at.x+h.nx)*TILE;rat.y=(at.z+h.nz)*TILE;
  assert.ok(!CITYDAMAGE.damage(pane,1,false,true,at));
  after(.01);
  // 完整玻璃的裂纹由局部裁切缓冲绘制，只有击穿后才创建边缘碎片实例。
  function paneCrack(){
    let found;
    R3.scene.traverse(m=>{
      const mask=m.material?.tidePortal;
      if(!mask||!m._facadePane)return;
      for(const cut of mask.cuts){
        if(!cut.stage)continue;
        m.updateWorldMatrix(true,false);
        const origin=new THREE.Vector3().copy(cut.center).applyMatrix4(m.matrixWorld);
        if(origin.distanceTo(new THREE.Vector3(at.x,at.y,at.z))>=.05)continue;
        const data=BuildingCuts.data(mask);
        assert.ok(data.some((v,i)=>i%4===3&&v===-14-cut.stage),'裂纹级别已写入玻璃材质');
        found={cut,origin};
      }
    });
    assert.ok(found,'命中处应有幕墙裂纹');
    return found;
  }
  const firstCrack=paneCrack();
  CITYDAMAGE.damage(pane,2,false,true,{...at,y:1.64});after(.01);
  const nextCrack=paneCrack();
  assert.ok(nextCrack.cut.stage>firstCrack.cut.stage);
  assert.ok(firstCrack.origin.equals(nextCrack.origin),'裂纹从首次命中点扩展');
  assert.ok(CITYDAMAGE.damage(pane,99,false,true,at));after(.01);
  assert.equal(nextCrack.cut.meshes.size,0,'破窗后移除完整窗片的裂纹');
  const shards=R3.scene.getObjectByName('wreck:glass-edges'),glassMatrix=new THREE.Matrix4();
  assert.ok(shards?.count>0);
  for(let i=0;i<shards.count;i++){
    shards.getMatrixAt(i,glassMatrix);
    for(const v of [[0,0,0],[1,0,0],[0,1,0]]){
      const p=new THREE.Vector3(...v).applyMatrix4(glassMatrix);
      assert.ok(p.y<.2||p.y>2.8);
      assert.ok(Math.abs((p.x-h.cx)*h.nx+(p.z-h.cz)*h.nz)<.012);
    }
  }
  const hull=breakWing(marina,'se').structure;
  assert.ok(hull.floors.every(f=>f.removed)&&hull.floors[4].removed<hull.floors[2].removed);
  assert.ok(!hull.floors[1].lost(marina.x1,marina.y1),'弧形外墙以外不是楼板');
  assert.ok(TIDE_MARINA.open()&&!TIDE_MARINA.panels(0,pier.cx,pier.cz,.05).length);
  assert.ok(CITYGAME.enterBuilding(marina.id,2));
  const hall=CITYGAME.current().plan;
  assert.ok(hall.loss.gap(marina.x0+62,marina.y0+30));
  assert.ok(!hall.loss.lost(marina.x0+37,marina.y0+1)&&!hall.loss.lost(marina.x0+37,marina.y0+37));
  assert.ok(!CONTACT3.roomBlocked(hall,marina.x0+37.5,marina.y0+2,.2),'保持站厅中央通道');
  CITYGAME.leaveBuilding();
  // 在前次坍塌之外继续破坏同一层，先前断面和中间通道都应保留。
  const firstLoss=hull.floors[2].removed;
  const opposite=breakWing(marina,'sw').structure;
  assert.ok(opposite===hull&&hull.floors[2].removed>firstLoss);
  assert.ok(CITYGAME.enterBuilding(marina.id,2));
  const again=CITYGAME.current().plan;
  assert.ok(again.loss.gap(marina.x0+62,marina.y0+30)&&!again.loss.lost(marina.x0+37,marina.y0+1));
  assert.ok(!CONTACT3.roomBlocked(again,marina.x0+37.5,marina.y0+2,.2));
  CITYGAME.leaveBuilding();
  const t=CITY3D.getBuilding(TIDE_SITE.terminal.id);
  const term=breakWing(t,'ne');
  const q=term.shellCuts[0],worldX=q.center.x,worldZ=q.center.z;
  const local=TerminalFrame.plan(worldX,worldZ);
  assert.ok(Math.abs(local[0]-q.local[0])<1e-6&&Math.abs(local[1]-q.local[1])<1e-6&&q.center.w!==6);
  assert.ok(!TIDE_STRUCTURE.hasPane(0,t.x1,t.y0+7)&&TIDE_STRUCTURE.hasPane(0,t.x1,t.y0+27));
  assert.ok(CITYGAME.enterBuilding(t.id,1));
  assert.ok(q.center.x===q.local[0]&&q.center.w===6,'进入 T1 后缺口切换到平面坐标');
  const dep=CITYGAME.current().plan;
  assert.ok(dep.loss.gap(t.x0+60,t.y0+4)&&!dep.loss.lost(t.x0+66,t.y0+18));
  assert.ok(TIDE_T1.gates.every(g=>TIDE_STRUCTURE.available(g.id)),'站厅局部倒塌不损伤独立廊桥');
  rat.jumpY=rat.jumpVy=0;rat.x=(t.x0+60.5)*TILE;rat.y=(t.y0+4.5)*TILE;
  assert.ok(StructuralFalls.player()&&G.inBuilding.level===0&&rat.jumpY>4);
  CITYGAME.leaveBuilding();
  assert.ok(q.center.x===worldX&&q.center.z===worldZ,'离开 T1 后恢复斜向外墙缺口');
  gameOver('cat');
  step(['again',false]);
  assert.ok(TIDE_STRUCTURE.hasPane(0,t.x1,t.y0+7)&&TIDE_MARINA.panels(0,pier.cx,pier.cz,.05).length);
  assert.ok(!StructuralDamage.mapSections().length,'特殊建筑重开恢复面板和楼板');

  // 离层后先打穿楼下，再打穿楼上。物品越过已有断口，只能落到首个完好层。
  assert.ok(CITYGAME.enterBuilding(id,2));
  const token=Equipment.place('toy',fall);
  const marker=Equipment.place('bell',fall);
  assert.ok(CITYGAME.enterBuilding(id,0));
  const u=fall.x+.5,v=fall.y+.5;
  for(const lv of [1,2]){
    assert.ok(CITYDAMAGE.addFloorBreach(id,lv,u,v,.8,false,true));
    assert.ok(BuildingDamage.missing(id,lv,u,v));
  }
  assert.equal(G.items.filter(o=>o===token).length,1);
  assert.ok(!G.items.includes(marker)&&!marker.broken);
  CITYGAME.leaveBuilding();
  CityRooms.invalidate(id);
  assert.ok(CITYGAME.enterBuilding(id,2));
  assert.ok(G.items.includes(marker)&&!G.items.includes(token),'吊点仍在，玩具已经穿过两个断面');
  CITYGAME.leaveBuilding();
  gameOver('cat');step(['again',false]);

  // 相反顺序。先塌第三层，再塌尚未进入的第二层，直接回底层也须接到原来的人和物。
  {
    assert.ok(CITYGAME.enterBuilding(id,2));
    const toy=Equipment.place('toy',fall);
    const actor=spawnNPC('walker',fall.x,fall.y);
    const pet=makeCat('orange',u,v,0);
    actor.x=u*TILE;actor.y=v*TILE;
    G.npcs.push(actor);G.cats.push(pet);
    const oldLists=[G.npcs,G.cats,G.items];
    const refs=[actor,pet,toy];
    assert.ok(CITYGAME.enterBuilding(id,0));
    assert.ok(CITYDAMAGE.addFloorBreach(id,2,u,v,.8,false,true));
    assert.ok(oldLists.every((row,i)=>!row.includes(refs[i])),'未激活的源楼层也应释放失去支撑的人和物');
    assert.ok(!G.npcs.includes(actor)&&!G.items.includes(toy),'中间楼板完好时不得掉到一楼');
    assert.ok(CITYDAMAGE.addFloorBreach(id,1,u,v,.8,false,true));
    const single=()=>[G.npcs,G.cats,G.items].every((row,i)=>row.filter(o=>o===refs[i]).length===1);
    assert.ok(single()&&actor.launched.z>4&&pet.launched.z>4,'连续塌落保留真实落差');
    for(const lv of [1,2]){
      assert.ok(CITYGAME.enterBuilding(id,lv));
      assert.ok([G.npcs,G.cats,G.items].every((row,i)=>!row.includes(refs[i])),'中间层和原楼层不复制人员或失物');
    }
    assert.ok(CITYGAME.enterBuilding(id,0)&&single());
    CITYGAME.leaveBuilding();
    gameOver('cat');step(['again',false]);
  }

  // 在真实二层击毁共用模板的一件家具。其余实例保持原位，物理碎片出现在本层。
  assert.ok(CITYGAME.enterBuilding(id,1));
  const object=CITYGAME.current().plan.objs.find(o=>o.kind==='chair'&&o.desk!=null&&o.roomBounds&&
    o.fragments.some(a=>a.geometry?.attributes.color&&a.attr.count>1));
  assert.ok(object,'当前层应包含多件同款家具');
  const ranges=object.fragments.filter(a=>a.geometry&&a.attr.count>1);
  const other=ranges.map(a=>a.attr.array.slice(a.first===0?16:0,a.first===0?32:16));
  const baseY=CITYGAME.floorBaseY();
  const ox=object.x+(object.w||1)*.5,oz=object.y+(object.h||1)*.5;
  rat.x=ox*TILE;rat.y=oz*TILE;
  const clerk=spawnNPC('commuter',object.x,object.y);
  Object.assign(clerk,{x:(object.seatX??ox)*TILE,y:(object.seatZ??oz)*TILE,seatMix:1,post:{office:true,seat:object}});
  G.npcs=[clerk];
  const hit={x:ox,z:oz,y:baseY+.5,base:baseY,dx:0,dz:1,scope:WorldManager.layer()};
  assert.ok(!CITYDAMAGE.damage(object,1,false,true,hit)&&object._dented);
  assert.ok(Pranks.chairNpc()===clerk,'原位实例隐藏后才允许漂移');
  assert.ok(CITYDAMAGE.damage(object,99,false,true,hit));
  Pranks.update(.016);
  assert.ok(!Pranks.chairNpc()&&ranges.every(a=>a.attr.array.subarray(a.first,a.end).every(v=>v===0)),
    '漂移期间撞毁座椅，停止动画也不恢复原位实例');
  const event=TideDynamics.snapshot().effects.find(e=>e[0].startsWith('real_'));
  assert.ok(event[9].length>1&&event[9].some(p=>p[6].startsWith('#')));
  assert.ok(event[9].every(p=>p[1]>=baseY-.01&&Math.hypot(p[0]-ox,p[2]-oz)<3));
  ranges.forEach((a,i)=>assert.deepEqual(a.attr.array.slice(a.first===0?16:0,a.first===0?32:16),other[i]));
  CITYGAME.leaveBuilding();

  // 临街薄墙小楼与分隔户型都须从实体楼梯折返，不可依赖隐藏的电梯传送。
  for(const thin of [true,false]){
    const home=CITY3D.allBuildings.find(q=>q.thin===thin&&q.kind==='house'&&q.floorCount===2&&ROOFS3.hatch(q));
    assert.ok(CITYGAME.enterBuilding(home.id,0),home.name);
    const ground=CITYGAME.current().built;
    for(const dir of [1,-1]){
      const {plan, built}=CITYGAME.current(),s=plan.flight;
      assert.ok(!CITYGAME.elevatorRig()&&!built.group.getObjectByName('ci3:lift-shell')&&
        !CITYACT.indoorRecs().some(r=>r.type==='elevatorButton')&&!CITYGAME.useLift(),home.name);
      Object.assign(rat,{x:(s.x-dir*s.mid)*TILE,y:(s.front+.022)*TILE,ang:-Math.PI/2,vx:0,vy:-2*TILE});
      const walk=(x,y)=>{
        rat.vx=x*2*TILE;rat.vy=y*2*TILE;
        return CITYGAME.moveVertical(.02);
      };
      walk(0,-1);
      assert.ok(CITYGAME.onStairs(),'楼梯入口 '+home.name);
      for(let i=0;i<200&&rat.y/TILE>s.turn-.32;i++)walk(0,-1);
      for(let i=0;i<80&&dir*(rat.x/TILE-s.x)<s.mid;i++)walk(dir,0);
      for(let i=0;i<200&&CITYGAME.onStairs();i++)walk(0,1);
      assert.ok(!CITYGAME.onStairs()&&G.inBuilding.level===(dir===1?1:0),'楼梯折返 '+home.name);
      if(dir===1){
        const top=CITYGAME.current().plan;
        const {x,z}=top.roofAccess;
        assert.ok(!CONTACT3.roomBlocked(top,x,z,.35),'检修口留空 '+home.name);
        rat.x=x*TILE;rat.y=z*TILE;
        assert.ok(ROOFS3.visit(ROOFS3.entry().ref));
        const hatch=ROOFS3.offer();
        assert.equal(hatch.ref.kind,'hatch');
        ROOFS3.use(hatch);
        assert.equal(G.inBuilding.level,1);
        assert.ok(rat.x===x*TILE&&rat.y===z*TILE&&ROOFS3.entry(),'检修口原地返回 '+home.name);
      }else assert.ok(CITYGAME.current().built===ground,'楼梯折返应复用完好的首层 '+home.name);
    }
    CITYGAME.leaveBuilding();
  }

  // 管网和车站接缝只切换移动控制。返回原行程后，物资和建筑入口均以同一实物为准。
  const mall=CITY3D.getBuilding('xinwancheng');
  assert.ok(TideSewer.enterAt(mall.entrance.x,mall.entrance.y,{instant:true}));
  const branch=TideSewer.exits().find(e=>e.kind==='building');
  assert.equal(branch.buildingId,mall.id);
  const {originX,originZ,railDoor}=SewerLayout;
  const placeInDrain=(x,z)=>{rat.x=(originX+x)*TILE;rat.y=(originZ+z)*TILE;};
  placeInDrain(0,9.8);
  rat.gut=10;
  TideSewer.update(.016);
  assert.equal(rat.gut,44);
  placeInDrain(railDoor.x+.02,0);
  rat.vx=-TILE;rat.vy=0;
  const y0=TideSewer.height();
  TideSewer.move(rat,.065);
  assert.ok(BAYRAIL.active()&&!TideSewer.active()&&Math.abs(BAYRAIL.height()-y0)<.02);
  TideSewer.update(.016);
  rat.vx=TILE;
  BAYRAIL.move(rat,.18);
  assert.ok(!BAYRAIL.active()&&TideSewer.active());
  placeInDrain(0,9.8);
  TideSewer.update(.016);
  assert.equal(rat.gut,44,'折返不刷新奶酪');
  placeInDrain(branch.lx,branch.lz);
  assert.ok(TideSewer.exitVia(branch,{instant:true}));
  assert.equal(G.inBuilding.id,mall.id);
  assert.equal(G.inBuilding.level,mall.streetLevel,'地漏通往临街楼层');
  CITYGAME.leaveBuilding();

  const ledger=Ledger.create(),asset={b:{w:10,d:10,floorCount:4},structure:{ratio:.25}};
  const charge=(key,kind)=>Ledger.charge(ledger,key,kind,asset,...VALUATION3.quote(key,kind,asset));
  assert.deepEqual([charge('wallsBroken','wall'),charge('broken','section'),charge('broken','section'),
    charge('broken','building')],[3600,46400,0,150000]);
  console.log(b.name,frame.removed,frame.area,cost,full);
})();
