// 街景、室内、梯口和电梯全程看同一副骨架与家具。剧情只取得讲台的设备所有权。
function museumBuilding(){
  const T=THREE,{Kit,branch,frame}=TIDE_KIT;
  const {cx,cz,heights,name,gates}=MuseumPlan;
  const root=new T.Group(),parts=Object.create(null),kits=new Map(),glass=[];
  root.name=name;root.position.set(cx,0,cz);
  const furnishings=heights.map(()=>new Map());
  let kit,level;
  function layer(key){
    level=key==='mouse'?2:key.startsWith('fit')?Number(key[3])-1:null;
    if(!kits.has(key)){
      const [x,y,z]=level!=null?[-cx,heights[level],-cz]:key==='lectern'?[1.04,heights[1],-2.9]:[0,0,0];
      const group=parts[key]=branch(root,name+' / '+key,x,y,z);
      const k=new Kit(group,0,false);
      k.matrix.makeTranslation(-x,-y,-z);
      kits.set(key,k);
    }
    kit=kits.get(key);
    kit.owner=null;
  }
  function fixture(key){
    if(!key){kit.owner=null;return;}
    const floor=furnishings[level];
    if(!floor.has(key))floor.set(key,{fragments:[]});
    kit.owner=floor.get(key);
  }
  const sign=(text,x,y,z,w,h,yaw,bg,fg,sub)=>kit.sign(x,y,z,w,h,text,sub,yaw,bg,fg,sub?'#d69d57':null);
  const api=museumTools(T,{layer,fixture,sign,mesh});
  const {P}=api,finishes=new Map();
  for(const [kind,colors] of Object.entries({
    glass:[P.clear],tint:[P.glass,P.roofGlass],wood:[P.wood,P.oak,P.dark],
    metal:[P.copper,P.iron,P.bronze,P.rim,'#ebbf77'],emit:[P.warm,P.light],
    stone:[P.stone,P.chalk,P.edge,P.sand,'#efe3cf','#ede0c9','#f4e8d3']
  }))for(const c of colors)finishes.set(c,kind);
  function mesh(g,c,x,y,z,yaw){
    kit.piece(g,frame(x,y,z,yaw),parseInt(c.slice(1),16),finishes.get(c)||'matte');
  }
  museumForecourt(api,MuseumPlan);
  const plan=museumShell(api,MuseumPlan);
  museumInteriors(api,plan,MuseumPlan);
  museumMouse(api,heights[2]);
  const mount=museumFossils(api,plan,MuseumPlan);
  // 固定侧窗保留图稿开口，闭合时两片玻璃从门袋滑至中线。
  const gate=gates[0],half=gate.width/2-.96;
  for(const side of [-1,1]){
    layer('slide'+side);
    api.box(P.clear,gate.cx-cx+side*half/2,1.63,gate.cz-cz-.081,half,3.01,.052);
    api.box(P.bronze,gate.cx-cx+side*.017,1.63,gate.cz-cz-.081,.034,3.01,.056);
    api.box(P.warm,gate.cx-cx+side*half/2,1.24,gate.cz-cz-.081,half,.033,.057);
  }
  const pieces=key=>Array.from(kits.get(key).groups.values()).flatMap(b=>b.list);
  const equipment=pieces('lectern');
  const cap=pieces('button')[0];
  equipment.push({g:cap.g,m:cap.m.clone().premultiply(kits.get('lectern').matrix)});
  // 每段保留未合批时的局部包围盒，转轴、碰撞和落地高度都跟随实际骨骼。
  const shapes=mount.moving.map(key=>pieces(key).map(({g,m})=>{
    if(!g.boundingBox)g.computeBoundingBox();
    return g.boundingBox.clone().applyMatrix4(m);
  }));
  const sided=new Map();
  for(const [key,k] of kits){
    k.finish();
    for(const mesh of parts[key].children){
      if(!mesh._kitBaked)continue;
      // 曲面和叶片为双面薄壳，材质副本只在本馆内共用。
      const m=mesh.material;
      const keyGlass=m.name==='T1 tint'&&(key==='roof'||key==='wall1'||key==='wall4');
      if(m.name==='T1 tint'&&key!=='roof')mesh._facadePane=true;
      const batch=keyGlass?'roofGlass':m;
      if(!sided.has(batch)){
        const copy=m.clone();
        copy.tideSurface=m.tideSurface;
        copy.side=T.DoubleSide;
        if(m.name==='T1 tint'){
          copy.opacity=copy.dayOpacity=keyGlass?.5:.344;
          copy.emissive.setHex(0xffc47d);
          glass.push(copy);
        }
        if(m.name==='T1 glass')copy.opacity=.22;
        sided.set(batch,copy);
      }
      mesh.material=sided.get(batch);
    }
  }
  // 透过通高窗能同时看见展品、招牌和家具，禁止分帧补交这些部件。
  root.traverse(o=>{if(o.isMesh)o.userData.buildingShell=true;});
  for(const detail of [parts.seal,parts.button]){
    parts.lectern.add(detail);
    detail.position.set(-1.04,-heights[1],2.9);
  }
  // 骨架绕每段自己的几何中心翻转，重心落在 51 厘米承台上。动画没有玩家位移。
  const bones=mount.moving.map(key=>{
    const group=parts[key],bounds=new T.Box3();
    for(const mesh of group.children){
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      bounds.union(mesh.geometry.boundingBox);
    }
    return {group,c:bounds.getCenter(new T.Vector3()),h:bounds.getSize(new T.Vector3())};
  });
  function fall(t){
    parts.supports.visible=t<.36;
    parts.button.position.y=-heights[1]-.079*clamp((t-.245)*19,0,1);
    bones.forEach(({group,c,h},i)=>{
      const q=clamp((t-.29-.047*(6-i))/.417,0,1),s=q*q*(2-q);
      const a=s*(1.278+.036*i),co=Math.cos(a),si=Math.sin(a);
      const lift=.5*(co*h.y+si*h.z);
      const end=mount.base+lift+.074+Math.abs(Math.sin(q*2*Math.PI))*.17;
      group.rotation.x=a;
      group.position.y=(1-s)*c.y+s*end-co*c.y+si*c.z;
      group.position.z=(1-s)*c.z+s*(i%2?.47:-.42)-si*c.y-co*c.z;
    });
  }
  // 只在倒伏动画和首次装配时更新这些小格的上下表面。网格柱本身不移动，
  // 因而无需重建整间展厅的碰撞索引，脚爪、边缘和倒下的头骨都按分件落点处理。
  const box=new T.Box3();
  function contactPose(plan){
    const cells=plan.boneCells;
    if(!cells)return;
    for(const cell of cells){cell.low=10;cell.high=0;}
    bones.forEach(({group},i)=>{
      group.updateMatrix();
      for(const local of shapes[i]){
        box.copy(local).applyMatrix4(group.matrix);
        const {min,max}=box;
        const lo=min.y-heights[1],hi=max.y-heights[1];
        if(lo>2.64)continue;
        const row0=Math.max(0,Math.floor(min.z*4)+12),row1=Math.min(23,Math.floor(max.z*4)+12);
        const col0=Math.max(0,Math.floor(min.x*4)+34),col1=Math.min(61,Math.floor(max.x*4)+34);
        for(let z=row0;z<=row1;z++)for(let x=col0;x<=col1;x++){
          const cell=cells[z*62+x];
          cell.low=Math.min(cell.low,lo);cell.high=Math.max(cell.high,hi);
        }
      }
    });
  }
  return {root,parts,furnishings,equipment,fall,glass,bones,contactPose,levels:plan.levels};
}
