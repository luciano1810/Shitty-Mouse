// node tools/checks/verify_wildlife.cjs tools/checks/check_street_cover.js
(()=>{
  const V=THREE.Vector3;
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const camera=new THREE.PerspectiveCamera(60,1.6,.1,2600);
    camera.position.set(230,1.5,80);
    function point(d,u,y){
      return new V(230+dx*d-dz*u,y,80+dz*d+dx*u);
    }
    function box(d0,d1,u0,u1,y0=0,y1=3){
      return new THREE.Box3().setFromPoints([point(d0,u0,y0),point(d1,u1,y1)]);
    }
    camera.lookAt(point(1,0,1.5));
    camera.updateMatrixWorld();
    const view=new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const begin=()=>VISIBILITY3.beginFrame(camera,view);
    const visible=b=>!VISIBILITY3.covered(b,camera);
    const target=box(100,110,-20,20);
    const left=box(5,6,-2,.1),right=box(8,9,-.1,3);
    begin();
    VISIBILITY3.wall(left);
    assert.ok(visible(target),'one wall covers only part of the block');
    VISIBILITY3.wall(right);
    assert.ok(!visible(target),'the two walls together cover the block');
    assert.ok(visible(box(4,20,-1,1)),'front edge in front of the walls');
    assert.ok(visible(box(100,110,-20,20,0,25)),'rooftop above the second wall');
    assert.ok(visible(box(100,110,-20,20,-20,3)),'underside below the second wall');
    assert.ok(!VISIBILITY3.covered(target,camera.clone()),'different camera');
    begin();
    VISIBILITY3.wall(right);
    assert.ok(visible(target),'removed wall on the following frame');
    begin();
    VISIBILITY3.wall(box(5,6,-2,-.001));
    VISIBILITY3.wall(box(5,6,.001,2));
    assert.ok(visible(target),'gap narrower than one column');
    begin();
    VISIBILITY3.wall(box(.04,2,-2,2));
    assert.ok(visible(target),'near plane cuts the wall');
    begin();
    VISIBILITY3.wall(box(5,6,-2,2,3,6));
    assert.ok(visible(target),'opening under an elevated floor');
    begin();
    VISIBILITY3.wall(box(5,39,-2,2));
    assert.ok(!visible(box(10,12,-1,1,0,3)),'behind the front face of a deep block');
    assert.ok(visible(box(10,12,4,5,0,3)),'past the side of the same block');
    begin();
    VISIBILITY3.wall(box(6,6,-2,2),dx,dz);
    assert.ok(visible(target),'back of a single-sided panel');
    VISIBILITY3.wall(box(6,6,-2,2),-dx,-dz);
    assert.ok(!visible(target),'front of an intact panel');
    const low=box(6,6,-3,3,0,2),tower=box(32,32,-11,11,0,18);
    for(const walls of [[tower,low],[low,tower]]){
      begin();
      for(const face of walls)VISIBILITY3.wall(face);
      assert.ok(!visible(box(100,110,-10,10,0,28)),'taller wall behind the near parapet');
      assert.ok(visible(box(16,20,-1,1,0,7)),'between parapet and tower');
      assert.ok(visible(box(100,110,-10,10,-5,26)),'do not combine two disjoint spans');
      begin();
      VISIBILITY3.wall(low);
      assert.ok(visible(box(100,110,-10,10,0,28)),'tower removed');
    }
    camera.position.y=147;
    begin();
    VISIBILITY3.wall(box(5,6,-2,2,0,200));
    assert.ok(visible(target),'no street column culling in a panorama');
    const ortho=new THREE.OrthographicCamera(-10,10,10,-10,.1,2600);
    ortho.position.copy(camera.position);
    VISIBILITY3.beginFrame(ortho,view);
    VISIBILITY3.wall(left);
    VISIBILITY3.wall(right);
    assert.ok(!VISIBILITY3.covered(target,ortho),'orthographic preview');
  }
  // 两块相接的街墙在中缝处也遮挡。打掉一块后，旧接缝不能继续挡视线。
  const saved=MAP[0].grid;
  try{
    const grid=MAP[0].grid=Array.from({length:WORLD_H},()=>Array(WORLD_W).fill('.'));
    grid[30][43]=grid[30][44]='#';
    const walls=oldTownWalls(()=>({w:1,d:1}),2.7,2.45);
    const {street}=walls.build(new THREE.Group());
    const camera=new THREE.PerspectiveCamera(60,1.6,.1,2600);
    camera.position.set(44,1.2,20);
    camera.lookAt(44,1.2,40);
    camera.updateMatrixWorld();
    const view=new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const block=new THREE.Box3(new V(42,0,100),new V(46,4,110));
    function hidden(){
      VISIBILITY3.beginFrame(camera,view);
      walls.prepareCover(street);
      return VISIBILITY3.covered(block,camera);
    }
    assert.ok(hidden());
    grid[30][43]='.';
    walls.sync(street,grid,()=>{});
    assert.ok(!hidden());
  }finally{
    MAP[0].grid=saved;
    VISIBILITY3.beginFrame(null);
  }
})();
