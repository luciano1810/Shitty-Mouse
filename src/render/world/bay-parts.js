// 同一批次里保存模型、破坏归属和轨道/楼栋对应的实例索引。
function bayParts(root,chunks,cityPart){
  const unit=52,leafy=[],mode={shell:null};
  const {panel,finishSheet}=bayWayfinding({unit,root,chunks});
  const cube=new THREE.BoxGeometry(1,1,1);
  const body=new THREE.MeshLambertMaterial({color:0x7a8291});
  SURFACE3.apply(body,'plaster');
  const luminous=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const lantern=new THREE.MeshBasicMaterial({color:0xffffff});
  const parts=new Map(),colors=new Map();
  const blocks=new Map();
  function houseBlock(x,z,w,h,d,wall){
    const key=Math.floor(x/unit)+','+Math.floor(z/unit);
    let block=blocks.get(key);
    if(!block){
      block={key,lots:[],members:[],bounds:new THREE.Box3(),coarse:false};
      blocks.set(key,block);
    }
    block.lots.push({x,z,w,h,d,wall});
    return block;
  }
  // One instance per lot, with the existing skyline window shader and
  // a continuous footprint. A modified batch always uses its real panels.
  function finishBlocks(){
    if(!blocks.size)return;
    const geo=new THREE.BoxGeometry(1,1,1).translate(0,.5,0);
    const mat=SURFACE3.apply(new THREE.MeshStandardMaterial({
      color:0xffffff,roughness:.76,metalness:.08,emissive:0xffffff,emissiveIntensity:.86
    }),'plaster');
    mat.tideSurface.facade={pitch:2.75,strip:0};
    for(const block of blocks.values()){
      const mesh=block.mesh=new THREE.InstancedMesh(geo,mat,block.lots.length);
      mesh.name='bay:row:'+block.key;
      mesh.roadSurface=false;
      mesh.visible=false;
      mesh.userData.farLOD=true;
      // Only the distant opaque boxes have a continuous silhouette. Shrink
      // each lot separately so a gap between neighbours can never close.
      block.cover=[];
      block.lots.forEach(({x,z,w,h,d,wall},i)=>{
        if(Math.min(w,h,d)>.2)block.cover.push(new THREE.Box3(
          new THREE.Vector3(x-w*.5,.0,z-d*.5),new THREE.Vector3(x+w*.5,h,z+d*.5)
        ).expandByScalar(-.06));
        mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,0,z));
        mesh.setColorAt(i,color(wall));
      });
      root.add(mesh);
      block.lots=null;
    }
  }
  let stationBag=null;
  const matrix = new THREE.Matrix4();
  function captureStation(bag,fn){
    const prev=stationBag;stationBag=bag;
    try{return fn();}finally{stationBag=prev;}
  }
  function plant(x,y,z,w,h,c){leafy.push({x,y,z,w,h,c,owner:CITYPARTS.current()});}
  function solid(x,z,w,h,d,base=0,angle=0){
    cityPart(x,z,w,d,base,h,angle);
  }
  const color = c => {
    if (!colors.has(c)) {
      const tone=new THREE.Color(c);
      if(THREE.ColorManagement.legacyMode)tone.convertSRGBToLinear();
      colors.set(c,tone);
    }
    return colors.get(c);
  };
  const pt = (x,y,z) => ({x,y,z});
  const local = (a,along,off,y) => pt(a.x+a.dx*along-a.dz*off,y,a.z+a.dz*along+a.dx*off);

  // 每个矩阵的局部 X 是构件纵轴，Z 是水平法线。斜梁随纵坡连续变化。
  function segment(a,b,w,h,col,lamp=false,detail=false,template=null) {
    const x=(a.x+b.x)/2,y=(a.y+b.y)/2,z=(a.z+b.z)/2;
    // 街屋的玻璃、墙板、楼板按同一个楼心分块，跨区块时不能先卸掉一面外墙。
    const kx=Math.floor((mode.house?.x??x)/unit), kz=Math.floor((mode.house?.z??z)/unit);
    const slot=((kz+2)*128+kx+2)*4+(lamp?1:0)+(mode.shell&&detail?2:0);
    const key=template?(mode.shell?'house/':'')+template.name+'/'+slot:mode.shell?'house/'+slot:mode.pier?'pier/'+slot:slot;
    let bin=parts.get(key);
    if(!bin){bin={kx,kz,lamp,detail:!!mode.shell&&detail,template,items:[]};parts.set(key,bin);}
    if(mode.house)bin.block=mode.house.block;
    if(mode.pier)bin.pier=true;
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,L=Math.hypot(dx,dy,dz);
    if(L<0.0001)return;
    const t=Math.hypot(dx,dz),c=t>1e-7?dx/t:1,s=t>1e-7?dz/t:0;
    matrix.set(dx,-c*h*dy/L,-s*w,x, dy,h*t/L,0,y, dz,-s*h*dy/L,c*w,z, 0,0,0,1);
    const item={m:matrix.elements.slice(),col,owner:CITYPARTS.current()};
    if(mode.shell){item.shell=true;mode.shell.push(item);}
    if(stationBag && !item.owner){item.railPart=true;stationBag.push(item);}
    bin.items.push(item);return item;
  }
  function box(x,y,z,l,h,w,col,lamp=false,detail=false) {
    return segment(pt(x-l/2,y,z),pt(x+l/2,y,z),w,h,col,lamp,detail);
  }
  function post(p,y0,y1,w,col,lamp=false,detail=false){
    const owner=CITYPARTS.current();
    if(owner && y1-y0>.3)(owner.feet??=[]).push({x:p.x,z:p.z,r:w*.55});
    const item=y1>y0?box(p.x,(y0+y1)/2,p.z,w,y1-y0,w,col,lamp,detail):null;
    if(!lamp && y0<.33 && y1>.23 && y1>y0)
      cityPart(p.x,p.z,w,w,y0,y1-y0);
    return item;
  }
  function flush(material=body) {
    for(const bin of parts.values()){
      const shape=bin.template;
      const mesh=new THREE.InstancedMesh(shape?.geometry||cube,shape?.material||(bin.lamp?luminous:material),bin.items.length);
      // 用每根斜梁的实际变换包围整个批次，不能按分块边界裁掉跨街或跨海构件。
      const bounds=new THREE.Box3(), corner=new THREE.Vector3();
      let walls;
      // 门板、百叶和屋顶模板不一定以单位立方体为界。将实际轮廓并入批次，
      // 避免转动镜头时先裁掉伸出地块或超过一层高的构件。
      const templateBox=shape&&(bin.items[0].shell||shape.damageGeometry)?new THREE.Box3():null;
      if(templateBox&&!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      for(let i=0;i<bin.items.length;i++){
        const it=bin.items[i];
        mesh.setMatrixAt(i,matrix.fromArray(it.m));
        if(it.outlet)it.outlet.mount=mesh.instanceMatrix.array.subarray(i*16+12,i*16+15);
        mesh.setColorAt(i,it.col?.isColor?it.col:color(it.col));
        const e=it.m;
        const dx=(Math.abs(e[0])+Math.abs(e[4])+Math.abs(e[8]))/2;
        const dy=(Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]))/2;
        const dz=(Math.abs(e[2])+Math.abs(e[6])+Math.abs(e[10]))/2;
        bounds.expandByPoint(corner.set(e[12]-dx,e[13]-dy,e[14]-dz));
        bounds.expandByPoint(corner.set(e[12]+dx,e[13]+dy,e[14]+dz));
        if(templateBox)bounds.union(templateBox.copy(mesh.geometry.boundingBox).applyMatrix4(matrix));
        if(it.streetWall){
          const box=new THREE.Box3(new THREE.Vector3(e[12]-dx,e[13]-dy,e[14]-dz),
            new THREE.Vector3(e[12]+dx,e[13]+dy,e[14]+dz)).expandByScalar(-.025);
          (walls??=[]).push({box,it});
        }
        if(it.owner){
          CITYPARTS.bind(it.owner,mesh.instanceMatrix,i*16,i*16+16,mesh.instanceColor,shape?.damageGeometry?mesh.geometry:null);
          if(shape?.damageGeometry){
            const {min,max}=templateBox;
            CITYPARTS.bounds(it.owner,(min.x+max.x)*.5,min.y,(min.z+max.z)*.5,max.x-min.x,max.y-min.y,max.z-min.z);
          }else CITYPARTS.bounds(it.owner,e[12],e[13]-dy,e[14],dx*2,dy*2,dz*2);
        }
        if(it.railPart || it.shell){it.mesh=mesh;it.index=i;}
      }
      mesh.name='bay:'+(shape?.name||(bin.detail?'detail':bin.lamp?'light':'structure'))+':'+bin.kx+','+bin.kz;
      mesh.frustumCulled=false;
      // 跨海承台与柱体不属于桥面覆盖层。断桥只裁两层路板，不能截去桥墩中腰。
      if(bin.pier)mesh.roadSurface=false;
      mesh.receiveShadow=!bin.lamp;
      if(shape?.castShadow)mesh.castShadow=true;
      root.add(mesh);
      const hasHouses=bin.items.some(it=>it.shell);
      mesh.userData.buildingShell=hasHouses&&!bin.detail&&!bin.lamp;
      // Reuse the live solid matrices (including broken and folded sections).
      // Never project an opaque quad across the window or a lit sign.
      if(mesh.userData.buildingShell&&(!shape||shape.name==='street-frame'||shape.name==='shop-frame'||
        shape.name?.startsWith('street-frame:')))mesh.castShadow=true;
      if(mesh.material.tideSurface?.window)mesh._windowBounds=bounds;
      if(bin.block){
        bin.block.members.push(mesh);
        bin.block.bounds.union(bounds);
      }
      chunks.push({mesh,walls,block:bin.block,detailReach:shape?.detailReach,bounds:bounds.expandByScalar(shape?.padding||.001),
        sweepBounds:hasHouses?bounds.clone().expandByScalar(14):null});
    }
    if(leafy.length){
      // 沿用公园的折脊叶簇。仅更换提交用几何体，受损树的实例序号保持不变。
      const crownGeo=leafyCrown.lod(1);
      const leaves=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88}),'foliage',true);
      const treeBins=new Map();
      for(const p of leafy){
        const kx=Math.floor(p.x/unit),kz=Math.floor(p.z/unit),key=kx+','+kz;
        let b=treeBins.get(key);
        if(!b){b={kx,kz,items:[]};treeBins.set(key,b);}
        b.items.push(p);
      }
      for(const b of treeBins.values()){
        const mesh=new THREE.InstancedMesh(crownGeo,leaves,b.items.length);
        const bounds=new THREE.Box3(),corner=new THREE.Vector3();
        b.items.forEach((p,i)=>{
          // Vary the silhouette without changing plant or destruction indices.
          matrix.makeRotationY(p.x*1.74+p.z*.86);
          matrix.scale(corner.set(p.w,p.h,p.w*.84));matrix.setPosition(p.x,p.y,p.z);
          mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color(p.c));
          bounds.expandByPoint(corner.set(p.x-p.w*1.16,p.y-p.h*1.16,p.z-p.w*1.16));
          bounds.expandByPoint(corner.set(p.x+p.w*1.16,p.y+p.h*1.16,p.z+p.w*1.16));
          if(p.owner){
            CITYPARTS.bind(p.owner,mesh.instanceMatrix,i*16,i*16+16);
            CITYPARTS.bounds(p.owner,p.x,p.y-p.h,p.z,p.w*2,p.h*2,p.w*1.68);
          }
        });
        mesh.castShadow=mesh.receiveShadow=true;
        mesh.name='bay:lake-trees:'+b.kx+','+b.kz;mesh.frustumCulled=false;root.add(mesh);
        chunks.push({mesh,bounds:bounds.expandByScalar(.1)});
      }
      leafy.length=0;
    }
    parts.clear();
  }
  return {unit,root,chunks,mode,blocks,houseBlock,finishBlocks,panel,finishSheet,pt,local,segment,post,box,solid,color,plant,
    cube,body,luminous,lantern,captureStation,flush};
}
