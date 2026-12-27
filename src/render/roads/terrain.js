function roadTerrain(city,plan,indexTops,palette,materials,batches){
  const {Y_BASE, Y_COARSE}=palette;
  const {mats}=materials;
  const {Bucket, baseGroup}=batches;
  const {NEW_X, NEW_Y}=RoadDesign;
  // 商场地下层的电梯和楼梯穿过地表。海面已有整个地下室的开口。
  const cuts=[...(city.stationCuts||[])];
  if(city.site)for(const [l,t,r,b] of newBayCore){
    const island=city.landforms.indexOf(city.landAt((l+r)/2,(t+b)/2));
    cuts.push({island,points:[[l,t],[r,t],[r,b],[l,b]]});
  }
  function buildBase(){
    baseGroup.name = 'cityroads:base';
    const points=path=>path.map(p=>new THREE.Vector2(p[0],-p[1]));
    function land(path,lagoon,cut,island){
      const shape=new THREE.Shape(points(path));
      for(const hole of cuts)if(hole.island===island)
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
      // A single tiled surface reaches the curved wings without overlapping
      // the interior floor or bridging the station and basement openings.
      const plaza=new Bucket(),up=[0,1,0],tint=[1,.94,.83];
      const rim=points(newBayRoads.pavingRim);
      const inner=points(newBayShell.points.map(([x,z])=>newBayFrame.point(x,z)));
      const faces=THREE.ShapeUtils.triangulateShape(rim,[inner]);
      const paving=rim.concat(inner).map(p=>[p.x,newBayRoads.plazaY,-p.y,p.x/6,p.y/6]);
      for(const [a,b,c] of faces)plaza.tri(paving[a],paving[b],paving[c],up,tint);
      // The recessed sills sit just below the inner gallery floor.
      for(const {w,cx,cz,nz} of newBayArcades){
        const half=(w-3.26)/2,z=cz-nz*1.43;
        const quad=[[cx-half,.035,z-1.43],[cx-half,.035,z+1.43],[cx+half,.035,z+1.43],[cx+half,.035,z-1.43]];
        plaza.quad(...quad,up,quad.flatMap(([x,,v])=>[x/6,-v/6]),tint);
      }
      const geometry=plaza.geometry();
      indexTops(geometry,'plaza',0,geometry.index.count,null);
      const mesh=new THREE.Mesh(geometry,mats.walk);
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
    // 和实体地面使用同一圈洞口。低分辨率贴图即使抹掉像素，缩小时也会把
    // 周围草地的半透明颜色重新采到梯井上，尤其是斜看第一跑时。
    const shape=new THREE.Shape([[0,0],[cw,0],[cw,chh],[0,chh]].map(([x,z])=>new THREE.Vector2(x,-z)));
    for(const hole of cuts)
      shape.holes.push(new THREE.Path(hole.points.map(([x,z])=>new THREE.Vector2(x,-z))));
    const geo=new THREE.ShapeGeometry(shape);
    const {position,uv}=geo.attributes;
    for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/cw,1+position.getY(i)/chh);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    mats.coarse.map = t;
    mats.coarse.needsUpdate = true;
    const coarseMesh = new THREE.Mesh(geo, mats.coarse);
    coarseMesh.rotation.x = -Math.PI / 2;
    coarseMesh.position.y = Y_COARSE;
    coarseMesh.renderOrder = -1;
    coarseMesh.name = 'cityroads:coarse';
    return coarseMesh;
  }
  return {buildBase, buildCoarse};
}
