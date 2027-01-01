// 同一镜头进退和换门。用真实接触物击碎门，不能靠旁边另一个破口触发室内。
(()=>{
  tideBoot();
  tideTick(.016,JSON.stringify([['start','home']]));
  const b=CITY3D.getBuilding('arcade-116'),scene=R3.scene;
  const {cx,cz,nx,nz,x,z}=BuildingDoors.threshold(b),{px,pz}=BuildingDoors.mounting(b);
  const camera=new THREE.PerspectiveCamera(66,1.6,.05,650);
  Tide.inspectionCamera=camera;
  const id=b.id+':0',name='wreck:room:'+id;
  const shell=CBAY.shellFor(b.id);
  const pane=shell.find(it=>it.mesh.name.startsWith('bay:street-pane:'));
  const entry=shell.find(it=>it.mesh.name.startsWith('bay:entry-'));
  const material=entry.mesh.material;
  function look(player,eye){
    rat.x=(cx+player*nx)*TILE;rat.y=(cz+player*nz)*TILE;
    rat.vx=rat.vy=0;
    camera.position.set(cx+eye*nx,.45,cz+eye*nz);
    camera.lookAt(cx,1.35,cz);camera.updateMatrixWorld(true);
    CITYGAME.update(0);
    const room=scene.getObjectByName(name);
    const lobby=scene.getObjectByName('ci3:'+b.id+':f0');
    assert.ok(!room||!lobby?.visible,'街面只能提交一份室内');
    return room;
  }
  CITYGAME.goto(b.entrance.x,b.entrance.y);
  const intact=look(1,4);
  assert.equal(CITYGAME.doorState().building,b.id);
  const door={kind:'building',ref:{building:b}};
  assert.ok(intact&&CITYGAME.useTarget(door));
  CITYGAME.update(.1);
  assert.ok(CITYGAME.doorState().k>0&&Openings.portal.entryOnly&&!Openings.portal.staticEntry);
  assert.ok(look(1,4)===intact&&!pane.mesh.material.tidePortal,'活动门不裁切旁窗');
  assert.ok(CITYGAME.useTarget(door));
  CITYGAME.update(.4);
  assert.ok(!CITYGAME.doorState().k&&look(1,4)===intact);
  const leaf=[...CONTACT3.nearOwners(px,.2,pz,.4,1.8)].find(o=>o.family==='entry');
  assert.ok(leaf&&CITYDAMAGE.damage(leaf,99,false,true));
  const room=look(2,5);
  assert.ok(room?.getObjectByName('ci3:furniture-group')&&room.lightBars?.length,'碎门后保留货架和顶灯');
  assert.equal(CITYBREACH.entrances(b.id).length,0,'碎门不添加第二个通行入口');
  assert.ok(Openings.portal.staticEntry&&CITYGAME.doorState().broken);
  const mask=entry.mesh.material.tidePortal;
  const cut=[...mask.cuts].find(c=>c.box);
  assert.ok(cut);
  for(const depth of [-.035,0,.092,.18]){
    const point=new THREE.Vector3(px+nx*depth,1,pz+nz*depth);
    assert.ok(['x','y','z'].every(axis=>Math.abs(point[axis]-cut.center[axis])<cut.extents[axis]),
      '门洞贯穿静态背衬与门扇 '+depth);
  }
  assert.ok(pane.mesh._openPanes.has(pane.index));
  assert.ok(look(9,12)===room);
  assert.ok(!CITYGAME.previewPlan()||CITYGAME.previewPlan().buildingId!==b.id);
  assert.ok(look(18,12)===room,'交互门切换时仍能从原镜头看进店内');
  assert.ok(look(2,5)===room);
  assert.ok(![...CONTACT3.nearOwners(px,.2,pz,.4,1.8)].some(o=>o.family==='entry'));
  assert.ok(CITYBREACH.hit(b,x+2*nz,z-2*nx,99,false,true,0,true));
  const damaged=look(2,5);
  assert.ok(damaged&&damaged!==room);
  for(const d of [5.9,6.1,7.6,8.5,11,14,9,4,2])assert.ok(look(d,d+1)===damaged);
  AssetDamage.remove('other:0:3:shelf:3,4');
  assert.ok(look(2,5)===damaged,'别楼受损不重建本层');
  const shelf=CITYGAME.previewPlan().objs.find(o=>o.kind==='shelf'&&!o.broken);
  assert.ok(shelf&&CITYDAMAGE.damage(shelf,99,false,true));
  const changed=look(2,5);
  assert.ok(changed&&changed!==damaged&&!damaged.parent);
  assert.ok(look(10,13)===changed,'退远后物件不复活');
  assert.ok(!look(35,37),'离开街区归还临时模型');
  assert.ok(look(2,4)&&CITYGAME.doorState().broken);
  assert.ok(CITYGAME.enterBuilding(b,0,{walk:true}));
  CITYGAME.update(0);
  assert.ok(!scene.getObjectByName(name)&&CITYGAME.current().built.group.visible);
  assert.ok(CITYGAME.current().plan.slots[shelf.roomSlot].broken);
  CITYGAME.leaveBuilding();
  CITYGAME.afterReset();
  assert.ok(entry.mesh.material===material);
  assert.ok(!pane.mesh._openPanes?.has(pane.index));
  look(1,4);
  assert.ok(!CITYGAME.doorState().broken&&!CITYGAME.doorState().k);
})();
