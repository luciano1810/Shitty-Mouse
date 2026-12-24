function roadTerrain(city,plan,stats,indexTops,palette,materials,batches){
  const {Y_BASE, Y_COARSE}=palette;
  const {mats}=materials;
  const {Bucket, baseGroup}=batches;
  const {NEW_X, NEW_Y}=RoadDesign;
  function buildBase(){
    baseGroup.name = 'cityroads:base';
    const points=path=>path.map(p=>new THREE.Vector2(p[0],-p[1]));
    function land(path,lagoon,cut,island){
      const shape=new THREE.Shape(points(path));
      for(const hole of city.stationCuts || [])if(hole.island===island)
        shape.holes.push(new THREE.Path(points(hole.points)));
      if(lagoon)shape.holes.push(new THREE.Path(points(lagoon.points)));
      if(cut){
        const {x0,x1,z0,z1}=cut;
        shape.holes.push(new THREE.Path(points([[x0,z0],[x0,z1],[x1,z1],[x1,z0]])));
      }
      const geo=new THREE.ShapeGeometry(shape);
      const uv=geo.attributes.uv,pos=geo.attributes.position;
      for(let i=0;i<pos.count;i++) uv.setXY(i,pos.getX(i)/12,pos.getY(i)/12);
      const mesh=new THREE.Mesh(geo,mats.base);
      mesh.rotation.x=-Math.PI/2; mesh.position.y=Y_BASE;mesh.receiveShadow=true;
      baseGroup.add(mesh);
    }
    city.landforms.forEach((l,i)=>{
      const p=i?l.points:[[0,NEW_Y],[NEW_X,NEW_Y],[NEW_X,0]].concat(l.points.slice(1));
      land(p,city.lagoons[i],i===0?city.railCut:null,i);
    });
    if(city.site){
      // Keep the plaza at its pedestrian height, with the same concrete and
      // world-space texture coordinates as the neighbouring city ground.
      const plaza=new Bucket();
      function patch(l,t,r,b,y){
        const quad=[[l,y,t],[l,y,b],[r,y,b],[r,y,t]];
        plaza.quad(...quad,[0,1,0],quad.flatMap(([x,,z])=>[x/12,-z/12]),[1,1,1]);
      }
      for(const [l,t,r,b] of newBayRoads.pavingAreas)patch(l,t,r,b,newBayRoads.plazaY);
      // The recessed sills sit just below the inner gallery floor.
      for(const {w,cx,cz,nz} of newBayArcades){
        const half=(w-3.26)/2,z=cz-nz*1.43;
        patch(cx-half,z-1.43,cx+half,z+1.43,.035);
      }
      const geometry=plaza.geometry();
      indexTops(geometry,'plaza',0,geometry.index.count,null);
      const mesh=new THREE.Mesh(geometry,mats.base);
      mesh.receiveShadow=true;
      baseGroup.add(mesh);
    }
    if(city.fringe){
      land(city.fringe.ring,null,null,-1);
      // 最外一格接到环城街的路边。沿用外围地面的世界 UV，四角共用斜边。
      const rim=new Bucket();
      const corners=d=>[[d,d],[d,NEW_Y-d],[NEW_X-d,NEW_Y-d],[NEW_X-d,d]]
        .map(([x,z])=>[x,d?0:Y_BASE,z]);
      const outer=corners(0),inner=corners(1);
      for(let i=0;i<4;i++){
        const j=(i+1)%4,face=[outer[i],outer[j],inner[j],inner[i]];
        rim.quad(...face,[0,1,0],face.flatMap(([x,,z])=>[x/12,-z/12]),[1,1,1]);
      }
      const mesh=new THREE.Mesh(rim.geometry(),mats.base);
      mesh.receiveShadow=true;
      baseGroup.add(mesh);
    }
  }

  function buildCoarse(){
    // 岛城的铺面和标线均有实景网格。远景底色每格一像素，避免上传四份同值像素。
    const {COLS:cw,ROWS:chh}=plan;
    const c=inkCanvas(cw,chh),g=c.getContext('2d');
    const img=g.createImageData(cw,chh),d=img.data;
    function pix(x,z,r,gg,b,a){
      const o=(z*cw+x)*4;
      d[o]=r;d[o+1]=gg;d[o+2]=b;d[o+3]=a;
    }
    for (let z = 0; z < plan.ROWS; z++){
      for (let x = 0; x < plan.COLS; x++){
        const i = z * plan.COLS + x;
        const ch=city._ground[z][x];
        if(!ch || ch==='w2' || !city.landAt(x,z))continue;
        if(city.site?.airfield(x+.5,z+.5))continue;
        if(ch==='z')pix(x,z,43,74,54,162);
        else if(ch==='g')pix(x,z,96,84,67,96);
        else if(ch==='y' && !plan.walkMask[i])pix(x,z,130,132,124,44);
        else if(ch==='c')pix(x,z,96,95,87,84);
      }
    }
    g.putImageData(img, 0, 0);
    if(city.railCut){
      const {x0,x1,z0,z1}=city.railCut;
      g.clearRect(x0,z0,x1-x0,z1-z0);
    }
    g.save();g.globalCompositeOperation='destination-out';g.fillStyle='#000';
    for(const hole of city.stationCuts||[]){
      g.beginPath();for(const [x,z] of hole.points)g.lineTo(x,z);g.closePath();g.fill();
    }
    g.restore();
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    mats.coarse.map = t;
    mats.coarse.needsUpdate = true;
    const geo = new THREE.PlaneGeometry(plan.COLS, plan.ROWS);
    const coarseMesh = new THREE.Mesh(geo, mats.coarse);
    coarseMesh.rotation.x = -Math.PI / 2;
    coarseMesh.position.set(plan.COLS / 2, Y_COARSE, plan.ROWS / 2);
    coarseMesh.renderOrder = -1;
    coarseMesh.name = 'cityroads:coarse';
    return coarseMesh;
  }
  return {buildBase, buildCoarse};
}
