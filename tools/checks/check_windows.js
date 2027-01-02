// 窗片常驻，近看同一楼层时仅添一套室内。切换镜头、开门或破坏后不还原房间贴图。
(()=>{
  if(!R3.scene)R3.init();
  const scene=R3.scene;
  WRECK3.build(scene);
  CITYBREACH.build(scene);
  TIDE_WRECKAGE.prepare(scene);
  scene.add(CB3.build());
  const bay=CBAY.build();
  if(!bay.parent)scene.add(bay);
  CITYPARTS.commit();
  const camera=new THREE.PerspectiveCamera(55,1.6,.05,600);
  // 近窗照明随时间和遮蔽距离渐变，灭灯窗户不能产生额外光源。
  {
    const room=new THREE.Group(),plan={x0:0,y0:0,program:'apartment'};
    const pane={cx:0,cy:1.5,cz:0,nx:0,nz:1,w:1.8,h:1.5,lit:false};
    const {windowLights}=interiorLights();
    assert.equal(windowLights(plan,room,[pane]),null);
    pane.lit=true;
    const put=windowLights(plan,room,[pane]);
    put(0,1,2.8,5,2,null,null,false,1.6,0);
    assert.ok(!room.lightBars,'窗外不挂灯');
    for(let i=0;i<7;i++)put(i*.4,-2,2.8,5,2,null,null,false,1.6,0);
    assert.equal(room.lightBars.length,7,'灯位在窗内，提交时再限制总数');
    const rig=sceneLightSubmission({}),saved=DAY3.view.lamps;
    function sample(z,power){
      camera.position.set(0,1.5,z);
      DAY3.view.lamps=power;
      rig.begin(camera);
      rig.collectBars(room);
      return rig.finish(camera.position,false).bars||[];
    }
    assert.equal(sample(2,0).length,0);
    assert.equal(sample(WINDOW_FADE.opaque,1).length,0);
    const night=sample(2,1);
    assert.equal(night.length,4);
    assert.ok(night[0][3]>sample(6,1)[0][3]&&sample(6,1)[0][3]>0);
    assert.equal(night[0][3],2*sample(2,.5)[0][3]);
    DAY3.view.lamps=saved;
  }
  function clearPane(mesh){
    const m=mesh.material;
    assert.ok(m.isMeshStandardMaterial&&m.tideSurface?.kind==='glass'&&m.tideSurface.window);
    assert.strictEqual(m.tideSurface.window,WINDOW_FADE);
    assert.ok(WINDOW_FADE.clear>0&&WINDOW_FADE.clear<WINDOW_FADE.opaque);
    assert.ok(!m.map&&m.transparent&&m.opacity>0&&m.opacity<.4&&!m.depthWrite);
    assert.equal(m.side,THREE.DoubleSide);
  }
  function checkRoomBounds(room,wall){
    const transform=new THREE.Matrix4(),box=new THREE.Box3();
    let checked=0;
    room.updateMatrixWorld(true);
    room.traverse(m=>{
      if(!m.isMesh)return;
      for(let i=0;i<(m.isInstancedMesh?m.count:1);i++){
        if(m.isInstancedMesh){
          m.getMatrixAt(i,transform);
          if(!transform.getMaxScaleOnAxis())continue;
          transform.premultiply(m.matrixWorld);
        }else transform.copy(m.matrixWorld);
        for(const {geometry:g} of m.geometry.lods||[m]){
          if(!g.boundingBox)g.computeBoundingBox();
          const {min,max}=box.copy(g.boundingBox).applyMatrix4(transform);
          assert.ok(min.x>wall.x0&&max.x<wall.x1&&min.z>wall.z0&&max.z<wall.z1,
            room.name+' '+m.name+' 越过外墙 '+JSON.stringify(box));
          checked++;
        }
      }
    });
    assert.ok(checked>0);
  }
  function inspect(b,row,mesh,wall=null){
    clearPane(mesh);
    const {cx,cy,cz,nx,nz}=row.panes[Math.floor(row.panes.length/2)];
    const id=b.id+':'+row.level,room='wreck:room:'+id;
    function look(d){
      const offset=d-(row.inset||0);
      camera.position.set(cx+nx*offset,cy,cz+nz*offset);
      camera.lookAt(cx,cy,cz);
      camera.updateMatrixWorld(true);
      CB3.update(0,camera.position,{player:camera.position});
      BreachTrim.update('street',null,Openings.wallMeshes,camera);
    }
    const original=mesh.material;
    // 室内模型先就绪，再开始透光。调头远离时也要一直保留到完全遮住。
    let checkedRoom=null;
    for(const d of [WINDOW_FADE.opaque+.2,8,6,4,2]){
      look(d);
      const current=scene.getObjectByName(room);
      assert.ok(current?.getObjectByName('ci3:furniture-group'),id+' 接近 '+d);
      if(wall&&current!==checkedRoom){
        checkRoomBounds(current,wall);
        checkedRoom=current;
      }
    }
    const preview=scene.getObjectByName(room);
    assert.ok(preview?.getObjectByName('ci3:furniture-group'),id+' 挂载对应楼层');
    assert.equal(preview.position.y,row.base);
    const trim=scene.getObjectByName('cb3:through-glass:'+id);
    assert.ok(trim&&!trim.children.some(m=>m.material.transparent),'窗帘批次不重复铺玻璃');
    look(2.3);
    assert.strictEqual(scene.getObjectByName(room),preview,'移动镜头时复用家具');
    look(WINDOW_FADE.opaque);
    assert.ok(scene.getObjectByName(room),id+' 退远时保留到遮蔽距离');
    look(29);
    assert.ok(!scene.getObjectByName(room),'退出近景后卸下临时室内');
    if(BreachTrim.sharedStreet(b)&&row.level===(b.streetLevel||0)&&b.w*b.d<=256){
      look(2);
      assert.strictEqual(scene.getObjectByName(room),preview,'回切同一街屋复用完整门厅');
      look(29);
    }
    assert.strictEqual(mesh.material,original,'原生材质切换不改动源网格');
    const hole=BuildingCuts.box(cx,cz,cy-.5,cy+.5,1,1);
    BuildingCuts.aperture(mesh,hole);
    clearPane(mesh);
    BuildingCuts.unpatch(hole);
    assert.strictEqual(mesh.material,original);
  }
  const models=CITY3D.buildings.map(b=>CB3.buildingAt(b.id)).filter(b=>b&&!opaqueDowntownWindows(b.raw));
  for(const b of [CB3.buildingAt('bld-residential-west-083'),models.find(b=>b.front.shop&&!b.raw.complex),
      models.find(b=>b.lobbyH===2),models.find(b=>b.raw.complex)]){
    const rows=CB3.windowRows(b.id,b.front.house?1:0);
    const row=rows.find(r=>b.front.house||r.edge.nx===b.entranceEdge.nx&&r.edge.nz===b.entranceEdge.nz);
    assert.ok(row?.panes.length,b.id+' 登记实际窗洞');
    inspect(b.raw,row,b.shell.windowView.pane);
  }
  for(const market of [false,true]){
    const b=CITY3D.infill.find(b=>b.production==='standard'&&!opaqueDowntownWindows(b)&&!!b.marketShop===market&&
      (market||b.floorCount>1)&&CBAY.shellFor(b.id)?.length);
    const shell=CBAY.shellFor(b.id);
    const row=streetWindowRows(b,shell).find(r=>r.level===(market?0:1));
    inspect(b,row,shell.find(it=>it.mesh.name.startsWith('bay:street-pane:')).mesh);
  }
  // 实际街屋，包含两种朝向的洗手池镜背及竖放的餐边柜。量外墙而非地契。
  for(const [id,level] of [['north-quay-0',0],['north-quay-0',1],['north-quay-7',0],['infill-0004',0]]){
    const b=CITY3D.getBuilding(id),shell=CBAY.shellFor(id);
    const row=streetWindowRows(b,shell).find(r=>r.level===level);
    const wall={x0:b.x0+.05,x1:b.x1+.95,z0:b.y0+.05,z1:b.y1+.95};
    inspect(b,row,shell.find(it=>it.mesh.name.startsWith('bay:street-pane:')).mesh,wall);
  }
  // 未做街景收边的原始模板也必须把花盆摆在柜面上。
  for(const [w,d] of [[1,2],[2,1]]){
    const box=new THREE.Box3().setFromObject(OldFixtures.template('sideboard',w,d,false));
    const short=w===1?'x':'z';
    assert.ok(box.min[short]>-.3&&box.max[short]<.3&&box.max.y>1.1);
  }
  {
    const b=CB3.buildingAt('bld-downtown-034');
    const row=CB3.windowRows(b.id,4+(b.raw.streetLevel||0))[0];
    const tier=b.tiers.find(t=>t.floor0<=4&&t.floor1>4);
    assert.ok(tier.inset>0);
    inspect(b.raw,row,b.shell.windowView.pane,FacadeShape.polyBBox(tier.poly));
  }
  // 同一帧复用玻璃，检查真正送给 Godot 的透明位、颜色和破口数据。
  const gpu={frame:1,track:(kind,entry)=>entry},surfaces=surfaceUpload(gpu,{});
  function upload(m,pass){
    const id=surfaces.material(m,true,0,false,false,false,pass);
    return [...m._tideMats.values()].find(e=>e.id===id);
  }
  const m=windowGlass(),near=upload(m,0),far=upload(m,2);
  assert.notEqual(near.id,far.id);
  assert.ok((near.flags&1)&&!(far.flags&1)&&far.prev[3]===1&&far.prev[23]===3);
  assert.strictEqual(upload(m,0),near);
  const exposed=upload(m,3);
  assert.deepEqual(Array.from(exposed.prev.slice(24,28)),
    [WINDOW_FADE.clear,WINDOW_FADE.opaque,OPEN_ROOM_FADE.clear,OPEN_ROOM_FADE.opaque]);
  assert.ok((exposed.flags&1)&&exposed.id!==near.id);
  const tinted=windowGlass(null);
  assert.equal(upload(tinted,1).prev[23],4);
  assert.equal(upload(tinted,0).prev[23],0);
  assert.ok(!(upload(tinted,2).flags&1));
  const group=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),m,3);
  const mat=new THREE.Matrix4();
  for(let i=0;i<3;i++){
    group.setMatrixAt(i,mat.makeTranslation(20*i,0,0));
    group.setColorAt(i,new THREE.Color(i*.25,.5,.5));
  }
  function split(x){
    camera.position.set(x,0,2);
    const result=[];
    ModelProjection.windows(group,camera,(mesh,g,b,pass)=>{
      for(let i=0;i<b.count;i++){
        const cx=b.instanceMatrix.array[i*16+12];
        assert.equal(b.instanceColor.array[i*3],cx/80);
        result.push([cx,pass]);
      }
    });
    return result;
  }
  assert.deepEqual(split(0),[[0,0],[20,2],[40,2]]);
  assert.deepEqual(split(20),[[20,0],[0,2],[40,2]]);
  assert.deepEqual(split(100),[[0,2],[20,2],[40,2]]);
  group._openPanes=new Set([0]);
  assert.deepEqual(split(12),[[20,0],[40,2],[0,3]],'同批次只有受损户的窗延迟遮蔽');
  group._openPanes.clear();
  group.setMatrixAt(1,mat.makeScale(0,0,0));group.instanceMatrix.needsUpdate=true;
  assert.deepEqual(split(0),[[0,0],[40,2]]);
  const area=CITY3D.allBuildings.filter(b=>b.district==='downtown'&&b.production==='standard'&&
    !b.landmark&&!b.complex&&!b.liveInterior&&b.kind!=='parking');
  const solid=area.filter(opaqueDowntownWindows);
  assert.ok(solid.length>area.length*.5&&solid.length<area.length);
  for(const b of CITY3D.allBuildings){
    if(b.district!=='downtown'||b.production!=='standard'||b.landmark)assert.ok(!opaqueDowntownWindows(b));
    const shell=CBAY.shellFor(b.id);
    if(!shell)continue;
    for(const {mesh} of shell)if(mesh?.name.startsWith('bay:street-pane:')){
      assert.equal(mesh.material.transparent,!opaqueDowntownWindows(b),b.id);
      assert.equal(mesh.material.depthWrite,opaqueDowntownWindows(b),b.id);
    }
  }
  const building=solid.find(b=>CB3.buildingAt(b.id)&&b.floorCount>1);
  CB3.windowRows(building.id,0);
  const {rows,pane}=CB3.buildingAt(building.id).shell.windowView;
  const row=rows.find(r=>r.level>0);
  assert.ok(!pane.material.transparent&&pane.material.depthWrite&&pane.material.opacity===1);
  const {cx,cy,cz,nx,nz}=row.panes[0];
  camera.position.set(cx+nx*2,cy,cz+nz*2);camera.lookAt(cx,cy,cz);camera.updateMatrixWorld(true);
  CB3.update(0,camera.position,{player:camera.position});
  BreachTrim.update('street',null,Openings.wallMeshes,camera);
  assert.ok(!scene.getObjectByName('wreck:room:'+building.id+':'+row.level));
  const hole=BuildingCuts.box(cx,cz,cy-.5,cy+.5,1,1);
  BuildingCuts.aperture(pane,hole);
  assert.equal(upload(pane.material,0).flags&17,16);
  BuildingCuts.unpatch(hole);

  const walls=oldTownWalls(()=>({w:1,d:1}),2.7,2.45);
  const windows=oldTownWindows(SurfaceTiles.exposed,walls.isWallChar,{emitGlass(){}});
  const items=windows.layout(),{street}=walls.build(new THREE.Group(),items);
  assert.ok(items.length>0);
  windows.build(street.group,items);
  const old=street.group.getObjectByName('w3:windows');
  clearPane(old);
  const it=items[0],tile=street.tiles.find(t=>t.window===it);
  assert.ok(tile.jambs!=null);
  const ray=new THREE.Raycaster(new THREE.Vector3(it.wx+it.nx,it.wy,it.wz+it.nz),
    new THREE.Vector3(-it.nx,0,-it.nz),0,2.01);
  assert.equal(ray.intersectObject(street.wall).length,0,'旧城区玻璃后方留空');
  windows.shatterWindowsNear(it.wx,it.wz,.25,1);
  assert.ok(it.shattered&&!old.instanceMatrix.array[it.idx*16+5]);
  const broken=street.group.getObjectByName('w3:windowBroken');
  assert.ok(broken.instanceMatrix.array[it.idx*16+5]);
  windows.shatterWindowsAtTile(tile);
  assert.ok(!broken.instanceMatrix.array[it.idx*16+5]);
})();
