// 同一批次里保存模型、破坏归属和轨道/楼栋对应的实例索引。
function bayParts(root,chunks,cityPart){
  const unit=52,leafy=[],mode={group:null,shell:null};
  const {panel,finishSheet}=bayWayfinding({unit,root,chunks,mode});
  const cube=new THREE.BoxGeometry(1,1,1);
  const body=new THREE.MeshLambertMaterial({color:0x7a8291});
  SURFACE3.apply(body,'plaster');
  const luminous=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const parts=new Map(),colors=new Map();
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
    const slot=((kz+2)*128+kx+2)*4+(lamp?1:0)+(detail?2:0);
    const key=template?template.name+'/'+slot:mode.shell?'house/'+slot:mode.pier?'pier/'+slot:slot;
    let bin=parts.get(key);
    if(!bin){bin={kx,kz,lamp,detail,template,items:[]};parts.set(key,bin);}
    if(mode.group==='bridge')bin.span=true;
    if(mode.pier)bin.pier=true;
    if(mode.group==='rail')bin.rail=true;
    if(mode.group==='signs')bin.hwy=true;
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,L=Math.hypot(dx,dy,dz);
    if(L<0.0001)return;
    const t=Math.hypot(dx,dz),c=t>1e-7?dx/t:1,s=t>1e-7?dz/t:0;
    matrix.set(dx,-c*h*dy/L,-s*w,x, dy,h*t/L,0,y, dz,-s*h*dy/L,c*w,z, 0,0,0,1);
    // Order the one source buffer before binding owners. A distant batch
    // submits a shorter prefix. Any piece still moves, breaks and resets at
    // its permanent index, including when its band is not currently visible.
    const span=Math.max(Math.min(L,w),Math.min(Math.max(L,w),h));
    const essential=mode.shell||template||Math.max(w,h,L)>7.5||span>=.63;
    const band=essential?0:span>=.28?1:span>=.151?2:span>=.09?3:4;
    const item={m:matrix.elements.slice(),col,owner:CITYPARTS.current(),band};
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
      let counts=null;
      if(bin.items.some(it=>it.band)){
        bin.items.sort((a,b)=>a.band-b.band);
        counts=[0,0,0,0,0];
        for(const item of bin.items)counts[item.band]++;
        for(let i=1;i<5;i++)counts[i]+=counts[i-1];
      }
      const mesh=new THREE.InstancedMesh(shape?.geometry||cube,shape?.material||(bin.lamp?luminous:material),bin.items.length);
      // 用每根斜梁的实际变换包围整个批次，不能按分块边界裁掉跨街或跨海构件。
      const bounds=new THREE.Box3(), corner=new THREE.Vector3();
      for(let i=0;i<bin.items.length;i++){
        const it=bin.items[i];
        mesh.setMatrixAt(i,matrix.fromArray(it.m));
        mesh.setColorAt(i,it.col?.isColor?it.col:color(it.col));
        const e=it.m;
        const dx=(Math.abs(e[0])+Math.abs(e[4])+Math.abs(e[8]))/2;
        const dy=(Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]))/2;
        const dz=(Math.abs(e[2])+Math.abs(e[6])+Math.abs(e[10]))/2;
        bounds.expandByPoint(corner.set(e[12]-dx,e[13]-dy,e[14]-dz));
        bounds.expandByPoint(corner.set(e[12]+dx,e[13]+dy,e[14]+dz));
        if(it.owner){
          CITYPARTS.bind(it.owner,mesh.instanceMatrix,i*16,i*16+16,mesh.instanceColor);
          CITYPARTS.bounds(it.owner,e[12],e[13]-dy,e[14],dx*2,dy*2,dz*2);
        }
        if(it.railPart || it.shell){it.mesh=mesh;it.index=i;}
      }
      const x=(bin.kx+.5)*unit,z=(bin.kz+.5)*unit;
      mesh.name='bay:'+(shape?.name||(bin.detail?'detail':bin.lamp?'light':'structure'))+':'+bin.kx+','+bin.kz;
      mesh.frustumCulled=false;
      // 跨海承台与柱体不属于桥面覆盖层。断桥只裁两层路板，不能截去桥墩中腰。
      if(bin.pier)mesh.roadSurface=false;
      mesh.receiveShadow=!bin.lamp;
      root.add(mesh);
      const track=bin.rail||bin.items.some(it=>it.railPart);
      const range=bin.span?(bin.detail?120:325):(track||bin.hwy)?(bin.detail?108:275):(bin.detail?64:148);
      const hasHouses=bin.items.some(it=>it.shell);
      mesh.userData.buildingShell=hasHouses&&!bin.detail&&!bin.lamp;
      chunks.push({mesh,x,z,bounds:bounds.expandByScalar(shape?.padding||.001),range,counts,
        fine:bin.detail,
        small:bin.detail&&!bin.span&&!track&&!bin.hwy,
        sweepBounds:hasHouses?bounds.clone().expandByScalar(14):bounds});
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
          matrix.makeScale(p.w,p.h,p.w*.84);matrix.setPosition(p.x,p.y,p.z);
          mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color(p.c));
          bounds.expandByPoint(corner.set(p.x-p.w*1.16,p.y-p.h*1.16,p.z-p.w));
          bounds.expandByPoint(corner.set(p.x+p.w*1.16,p.y+p.h*1.16,p.z+p.w));
          if(p.owner){
            CITYPARTS.bind(p.owner,mesh.instanceMatrix,i*16,i*16+16);
            CITYPARTS.bounds(p.owner,p.x,p.y-p.h,p.z,p.w*2,p.h*2,p.w*1.68);
          }
        });
        mesh.name='bay:lake-trees:'+b.kx+','+b.kz;mesh.frustumCulled=false;root.add(mesh);
        chunks.push({mesh,x:(b.kx+.5)*unit,z:(b.kz+.5)*unit,bounds:bounds.expandByScalar(.1),range:180,sweepBounds:bounds});
      }
      leafy.length=0;
    }
    parts.clear();
  }
  return {unit,root,chunks,mode,panel,finishSheet,pt,local,segment,post,box,solid,color,plant,
    cube,body,luminous,captureStation,flush};
}
