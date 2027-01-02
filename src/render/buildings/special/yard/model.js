// 现场几何和动态作业共用一个测绘原点。实心部件绑定到真实机械或承重构件。
function worksiteModel(parent,layout,state,{cityPart,trackingPart}){
  const {plan,grade,apron}=layout;
  const {assets,frameParts,columns,vehicles}=state;
  const PI=Math.PI,half=PI/2;
  const yellow=0xf5ae29,amber=0xe17c26,ink=0x263038,tire=0x22272c,steel=0x77818a,
    silver=0xbdc6cb,glass=0x3b616f,white=0xeeeae0,red=0xd44431,rust=0x874b36,
    cement=0xb8b5aa,shadow=0x777572,blue=0x215573,teal=0x1e756d,timber=0xbb8154;
  const codes=SURFACE3.codes;
  const finishes=new Map([[steel,codes.metal],[silver,codes.metal],[rust,codes.metal],
    [tire,codes.rubber],[glass,codes.glass],[timber,codes.wood],[cement,codes.stone],
    [shadow,codes.stone],[yellow,codes.gloss],[amber,codes.gloss],[red,codes.gloss],
    [blue,codes.gloss],[teal,codes.gloss],[white,codes.gloss]]);
  let meshGroup,parts,transform,yaw;
  const rand=CityMath.lcg(187453);
  function branch(parent,x=0,y=0,z=0){
    const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);
    return g;
  }
  function at(x,y,z,angle,fn){
    const m=transform,a=yaw;
    transform=m.clone().multiply(new THREE.Matrix4().makeRotationY(angle).setPosition(x,y,z));
    yaw+=angle;
    fn();
    transform=m;yaw=a;
  }
  function put(g,c,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0,glow=false){
    const list=glow?parts.light:parts.solid;
    RIG.addPart(list,g,c,x,y,z,rx,ry,rz,w,h,d);
    const p=list.at(-1);
    p.m.premultiply(transform);
    p.owner=CITYPARTS.current();
  }
  function box(x,y,z,w,h,d,c,rx=0,ry=0,rz=0){put(boxGeo,c,x,y,z,w,h,d,rx,ry,rz);}
  function lamp(x,y,z,w,h,d,c){put(boxGeo,c,x,y,z,w,h,d,0,0,0,true);}
  function cyl(x,y,z,r,h,c,rx=0,rz=0,n=10,top=1){
    put(RIG.cylG(top,1,1,n),c,x,y,z,r,h,r,rx,0,rz);
  }
  const up=new THREE.Vector3(0,1,0);
  function beam(a,b,r,c,tube=false){
    const v=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length=v.length();
    const q=new THREE.Quaternion().setFromUnitVectors(up,v.normalize());
    const p=new THREE.Vector3((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    const m=new THREE.Matrix4().compose(p,q,new THREE.Vector3(r,length,r));
    parts.solid.push({g:tube?RIG.cylG(.5,.5,1,7):boxGeo,c,m:m.premultiply(transform),owner:CITYPARTS.current()});
  }
  function batch(parent,fn){
    const old=[meshGroup,parts,transform,yaw];
    meshGroup=parent;parts={solid:[],light:[],shade:[]};transform=new THREE.Matrix4();yaw=0;
    fn();
    for(const [list,material] of [[parts.solid,mat],[parts.light,lit]]){
      if(!list.length)continue;
      if(material===mat)for(const p of list)p.finish=finishes.get(p.c)??codes.matte;
      const g=RIG.bake(list),mesh=new THREE.Mesh(g,material);
      if(list===parts.solid&&parts.treadEnd)paving.addTreads(g,.005,.26,parts.treadEnd);
      mesh.castShadow=mesh.receiveShadow=material===mat;
      parent.add(mesh);
      MeshKit.bindOwners(list,g);
    }
    if(parts.shade.length)shadows(parent,parts.shade);
    [meshGroup,parts,transform,yaw]=old;
  }
  // 相机移出太阳阴影范围时，底盘、堆料和立柱仍应有贴地感。
  // 内外两圈之间淡出，损毁时和投影物一起移除。
  function shadows(parent,list){
    const xyz=[],rgba=[],ix=[],v=new THREE.Vector3();
    for(const [m,x,z,w,d,y] of list){
      const start=xyz.length/3,falloff=Math.min(.51,Math.min(w,d)*.26+.108);
      for(const r of [0,1])for(let j=0;j<4;j++){
        const u=(w*.466+r*falloff)*(j<2?-1:1),q=(d*.466+r*falloff)*(j===1||j===2?1:-1);
        v.set(x+u,y+.014,z+q).applyMatrix4(m);
        // 门柱阴影伸出场地的部分要顺坡落下，避免阴影片穿过尾巴和脚掌。
        if(parent===root&&v.y<=grade+.015&&v.z<apron.z1&&v.x>apron.x0-.25&&v.x<apron.x1+.25)
          v.y=apron.start+(grade-apron.start)*clamp((v.z-apron.z0)/(apron.z1-apron.z0),0,1)+.001;
        xyz.push(v.x,v.y,v.z);rgba.push(.03,.023,.017,r?0:.43);
      }
      ix.push(start,start+1,start+2,start,start+2,start+3);
      for(let i=0;i<4;i++){
        const a=start+i,b=start+(i+1)%4;
        ix.push(a,a+4,b,b,b+4,a+4);
      }
    }
    const g=MeshKit.geometry({position:xyz,color:rgba,channels:4,index:ix});
    const shade=new THREE.Mesh(g,shadeMat);
    shade.name='site:contact-shadow';parent.add(shade);
    list.forEach((p,i)=>CITYPARTS.bind(p[6],g.attributes.position,i*24,i*24+24));
  }
  function asset(type,fn){
    const owner=CITYPARTS.group(type,fn,'site');
    assets.push(owner);
    if(meshGroup===structure)frameParts.push(owner);
    return owner;
  }
  function movable(o,x,y,z){
    // 固定车架与运动关节分开。180 度偏航分解后也可能是 X、Z 各转半圈，
    // 直接给同一节点写 rotation.x 会让翻斗、搅拌筒反向。
    const mount=branch(meshGroup);
    mount.applyMatrix4(transform);
    const group=branch(mount,x,y,z);
    o.group=group;
    return group;
  }
  // Only surveyed, axis-aligned solid volumes. The camera may cross the site
  // boundary and individual hoarding panels can be destroyed independently.
  const covers=[],decks=[];
  function floorCover(x0,z0,x1,z1,y){
    const corners=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
    decks.push(VISIBILITY3.slab(corners.map(([x,z])=>{
      const [u,v]=plan.world(x,z);
      return [u,y,v];
    })));
  }
  function cover(x,y,z,w,h,d,structural=false){
    const a=new THREE.Vector3(x-w/2,y-h/2,z-d/2).applyMatrix4(transform);
    const b=new THREE.Vector3(x+w/2,y+h/2,z+d/2).applyMatrix4(transform);
    const local=new THREE.Box3();
    for(const p of [a,b]){
      const [u,v]=plan.world(p.x,p.z);
      local.expandByPoint(new THREE.Vector3(u,p.y,v));
    }
    covers.push({owner:CITYPARTS.current(),bounds:local,structural});
  }
  function prepareCover(eye,view){
    if(!eye?.isPerspectiveCamera||eye.position.y>14||!root.parent)return;
    const {x,z}=eye.position;
    if(x<plan.x0-46||x>plan.x1+46||z<plan.y0-46||z>plan.y1+46)return;
    for(let n=root;n;n=n.parent)if(!n.visible)return;
    if(structure.visible&&!state.collapsed)for(const slab of decks)VISIBILITY3.blockSlab(slab,view);
    for(const {owner,bounds,structural} of covers){
      if((structural&&(!structure.visible||state.collapsed))||owner.broken||!view.intersectsBox(bounds)||bounds.containsPoint(eye.position))continue;
      VISIBILITY3.detailWall(bounds);
    }
  }
  function solid(x,z,w,d,y,h){
    const p=new THREE.Vector3(x,y,z).applyMatrix4(transform),o=CITYPARTS.current();
    const [wx,wz]=plan.world(p.x,p.z),angle=yaw+plan.yaw;
    const co=Math.abs(Math.cos(angle)),si=Math.abs(Math.sin(angle));
    cityPart(wx,wz,w,d,p.y,h,angle,false,o);
    if(h>.24 && Math.abs((p.y-grade)/plan.storey-Math.round((p.y-grade)/plan.storey))<.005)
      parts.shade.push([transform,x,z,w,d,y,o]);
    CITYPARTS.bounds(o,wx,p.y,wz,co*w+si*d,h,co*d+si*w);
    return o;
  }
  function sign(parent,x,y,z,w,h,title,caption,color,angle=PI){
    const canvas=inkCanvas(768,Math.round(768*h/w));
    const ctx=canvas.getContext('2d'),hh=canvas.height;
    ctx.fillStyle=color;ctx.fillRect(0,0,768,hh);
    ctx.strokeStyle='#ebeae1';ctx.lineWidth=4;ctx.strokeRect(9,9,750,hh-18);
    ctx.fillStyle='#ffcb4e';ctx.fillRect(26,hh*.23,10,hh*.54);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#fffdfa';ctx.font='bold '+hh*.43+'px sans-serif';
    ctx.fillText(title,392,hh*.39,687);
    ctx.fillStyle='#ffe7a7';ctx.font='bold '+hh*.19+'px sans-serif';
    ctx.fillText(caption,392,hh*.76,680);
    const map=new THREE.CanvasTexture(canvas);
    map.encoding=THREE.sRGBEncoding;
    const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map}));
    face.position.set(x,y,z);face.rotation.y=angle;parent.add(face);
  }

  // 车辆局部原点在底盘中心，+Z 为车头方向。作业器械和车身共用一个物件。
  const root=branch(parent,plan.origin[0],0,plan.origin[1]);root.name=plan.name;
  root.rotation.y=plan.yaw;
  const structure=branch(root);structure.name='1号楼 · 主体结构';
  const boxGeo=new THREE.BoxGeometry(1,1,1);
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.81,metalness:.032});
  SURFACE3.apply(mat,'mixedProp',true);
  const lit=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const shadeMat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.86,
    depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const paving=Treads.layer();
  const kit={...layout,state,columns,vehicles,cityPart,trackingPart,rand,branch,at,put,box,lamp,cyl,
    beam,batch,asset,movable,solid,cover,floorCover,sign,PI,half,yellow,amber,ink,tire,steel,silver,glass,white,red,rust,
    cement,shadow,blue,teal,timber,get parts(){return parts;}};
  const {cab,roadFleet,earthFleet}=yardVehicles(kit);
  const crane=yardCrane({...kit,cab});
  const {stock,driveway,yard,perimeter}=yardGrounds(kit);
  const frame=yardFrame({...kit,stock});
  batch(root,()=>{
    driveway();
    at(0,grade,0,0,()=>{yard();perimeter();});
    roadFleet();earthFleet();crane.towerCrane();
  });
  batch(structure,()=>{frame.concreteFrame();frame.stairRails();});
  const stone=new THREE.DodecahedronGeometry(1,0);
  const aggregate=new THREE.MeshStandardMaterial({color:0x927663,roughness:.92});
  const cementMix=new THREE.MeshStandardMaterial({color:0x9a9c9a,roughness:.86});
  const moving=new Map();
  function spawn(l){
    const m=new THREE.Mesh(stone,l.mix?cementMix:aggregate);
    m.scale.set(l.r*1.1,l.r*.93,l.r);m.castShadow=true;
    root.add(m);moving.set(l,m);
  }
  function remove(l){
    root.remove(moving.get(l));
    moving.delete(l);
  }
  function pose(dt,pulse){
    if(!state.mast.broken){
      crane.slewing.rotation.y=state.slew;
      crane.trolley.position.z=10.19+3.72*Math.sin(state.time*.26);
    }
    for(const o of vehicles)if(!o.broken)o.pose(dt,pulse(o));
    for(const [l,m] of moving){
      m.position.set(l.x,l.y,l.z);
      m.rotation.set(l.rx,0,l.rz);
    }
  }
  // 预览工具可显式显示工地，正常游玩时由相机逐网格判断可见性。
  function visible(){root.visible=true;}
  function reset(){
    for(const m of moving.values())root.remove(m);
    moving.clear();
    structure.visible=true;
    frame.shaft.broken=false;
  }
  function collapse(){
    structure.visible=false;
    frame.shaft.broken=true;
  }
  return {root,paving,pose,visible,prepareCover,spawn,remove,collapse,reset,stats:{itemCount:assets.length,topMax:grade+28.94}};
}
