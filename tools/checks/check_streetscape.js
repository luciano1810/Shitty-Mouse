// node tools/checks/verify_wildlife.cjs tools/checks/check_streetscape.js
(()=>{
  const plans=gardenDesigns(CITY3D.fillers),reverse=gardenDesigns([...CITY3D.fillers].reverse());
  const parks=new Set(),plazas=new Set(),lake=new Set();
  for(const [f,design] of plans){
    assert.equal(reverse.get(f),design,f.id+' 不受绘制顺序影响');
    if(f.kind==='plaza'){
      assert.ok(!f.forecourt&&!f.northWalk);
      plazas.add(design);
      continue;
    }
    parks.add(design);
    if(f.y0===342&&f.x0>=754&&f.x0<=794)lake.add(design);
    const L=Math.max(f.w,f.h),S=Math.min(f.w,f.h);
    const {paths,width}=pocketPaths({L,S,f},design);
    assert.deepEqual(paths[0][0],[0,S/2]);
    assert.deepEqual(paths[0].at(-1),[L,S/2]);
    for(const path of paths){
      const rows=pathSections(path,width);
      for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i],x=b.x-a.x,z=b.z-a.z;
        for(const side of [-width/2,width/2]){
          const du=x+side*(b.dx-a.dx),dv=z+side*(b.dz-a.dz);
          assert.ok(du*x+dv*z>0,f.id+' 弯道内外侧石板不能折返');
        }
      }
    }
    for(const path of paths)for(const [i,[u,v]] of path.entries()){
      const r=i&&i<path.length-1?width/2:0;
      assert.ok(u>=r&&v>=r&&u<=L-r&&v<=S-r,f.id+' 步道越界');
    }
  }
  assert.equal(lake.size,3,'镜湖北岸三座相连的公园');
  assert.ok(parks.size>=7&&plazas.size>=5);
  // 直接比较几何，不把同一立面换色计入变化。
  const select=facadeProfiles(),repeat=facadeProfiles();
  const types=new Set(),frames=new Set(),outlines=new Set();
  for(const b of CITY3D.infill){
    if(b.production!=='standard'||b.marketShop||b.landmark||b.liveInterior||b.legacy)continue;
    const gable=b.district==='cape-village';
    const profile=select(b,gable);
    assert.deepEqual(profile,repeat(b,gable));
    types.add(profile.design);
    frames.add(profile.frame);
    const boxes=[];
    facadeRelief(b,profile,(x,y,z,w,h,d)=>{
      assert.ok(w>0&&h>0&&d>0&&y-h/2>2.44,b.id+' 首层出入净空');
      assert.ok(y+h/2<=b.height,b.id+' 外墙构件应在屋檐下收口');
      assert.ok(x+w/2<=b.x0+.1||x-w/2>=b.x1+.9||
        z+d/2<=b.y0+.1||z-d/2>=b.y1+.9,b.id+' 立面不能侵入屋顶');
      boxes.push([x,y,z,w,h,d]);
    });
    assert.ok(boxes.length,b.id);
    if(b.kind==='warehouse'){
      const shape=[];
      facadeRelief({...b,x0:0,y0:0,w:14,d:12,dir:'N',floorCount:2,height:6.4},profile,
        (...args)=>shape.push(args.slice(0,6)));
      outlines.add(JSON.stringify(shape));
    }
  }
  // 采光窗的分格可以随距离简化，支承面和外框高度必须保持一致。
  const {lantern}=streetRoofModels();
  for(const {geometry} of lantern.geometry.lods){
    geometry.computeBoundingBox();
    const {min,max}=geometry.boundingBox;
    assert.ok(Math.abs(min.y+.5)<.001&&Math.abs(max.y-.5)<.001);
    assert.ok(min.x>=-.501&&max.x<=.501&&min.z>=-.501&&max.z<=.501);
  }
  assert.ok(types.size>=6&&frames.size>=5&&outlines.size>=5);
})();
