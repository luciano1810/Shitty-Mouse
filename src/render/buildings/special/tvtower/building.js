// The offline model uses the same metre-based generators. Only the game cuts
// the wells, supplies working doors, and replaces standing figures with NPCs.
function tvTowerBuilding(city){
  const T=THREE,{Kit,branch,frame}=TIDE_KIT;
  const {cx,cz,levels}=TVTowerPlan;
  const root=new T.Group(),parts=Object.create(null),kits=new Map();
  root.position.set(cx,0,cz);
  root.name='中央电视塔';
  // Damage rotates each appliance about its base. Keep its individual parts
  // for contact tests so the player can land on the controls and copier lid.
  const pivots={desk:[-3.22,5.4,-5.921],copier:[-6.445,5.4,-4.846],paper:[-6.445,5.4,-4.846]};
  const equipment={};
  // 模型仅保留材质合批中的区间。当前楼层的家具记录才拥有生命值、库存和碰撞。
  const storeys={lobby:0,studio:1,edit:2,lookout:3,tea:4,terrace:5};
  const furnishings=TVTowerPlan.heights.map(()=>new Map());
  let kit,level;
  function fixture(name){
    if(!name){kit.owner=null;return;}
    const list=furnishings[level];
    if(!list.has(name))list.set(name,{fragments:[]});
    kit.owner=list.get(name);
  }
  function layer(name){
    level=storeys[name];
    if(!kits.has(name)){
      // 家具破坏和碎片取城市平面坐标、相对所在楼板的高度。
      const [x,y,z]=level==null?(pivots[name]||[0,0,0]):[-cx,TVTowerPlan.heights[level],-cz];
      const group=parts[name]=branch(root,'电视塔 / '+name,x,y,z);
      const batch=new Kit(group,0,!pivots[name]);
      batch.matrix.makeTranslation(-x,-y,-z);
      kits.set(name,batch);
    }
    kit=kits.get(name);
    kit.owner=null;
  }
  const paint=c=>parseInt(c.slice(1),16);
  // 细木、织物和器皿沿用室内材质批次。避免石材的整米砖缝穿过屏幕、茶具与沙盘。
  const finishes=new Map();
  for(const [kind,colors] of Object.entries({
    wood:['#b5764c','#c38650','#975836','#815132','#8c5038','#75422c','#c79363','#aa6941'],
    cloth:['#345766','#387a75','#bf7959','#28635f','#325a64','#ad6547','#d7c5a4','#ead8b1'],
    metal:['#899ba1','#dfa759','#b88a55','#ce9861','#bb8e4f','#939d9e','#d2b985'],
    ceramic:['#fffae5','#e4edda','#ede6cf','#468c85'],
    glass:['#add7d6'],emit:['#ffe7a1','#ffeac1','#97f2d7']
  }))for(const color of colors)finishes.set(color,kind);
  const surface=c=>c==='#658c9d'||c==='#728c98'?'tint':
    c==='#9bdada'||c==='#9fcfd6'?'glass':
    c==='#ff3e29'||c==='#fff1ad'||c==='#ff2814'?'emit':
    c==='#d9dedd'||c==='#d7d9d5'||c==='#ecece6'?'metal':
    finishes.get(c)??(level>=2&&level<=4&&kit.owner?'matte':'stone');
  const mesh=(g,c,x=0,y=0,z=0,yaw=0)=>kit.piece(g,frame(x,y,z,yaw),paint(c),surface(c));
  const box=(c,x,y,z,w,h,d,yaw=0)=>kit.box(x,y,z,w,h,d,paint(c),surface(c),yaw);
  const rod=(c,a,b,r)=>kit.beam(a,b,r,paint(c),surface(c));
  const cylinders=new Map();
  function cyl(c,x,y,z,r,h,n=12){
    if(!cylinders.has(n))cylinders.set(n,new T.CylinderGeometry(1,1,1,n));
    kit.piece(cylinders.get(n),frame(x,y,z).scale(new T.Vector3(r,h,r)),paint(c),surface(c));
  }
  const sign=(title,x,y,z,w,h,yaw=0,bg='#113b40',fg='#fff5da')=>
    kit.sign(x,y,z,w,h,title,'',yaw,bg,fg,null);
  const api={T,city,levels,stage:TVTowerPlan.stage,skin:tvTowerSkin(levels),playable:true,layer,fixture,mesh,box,cyl,rod,sign,person(){}};
  tvTowerEnvelope(api);
  tvTowerStudio(api);
  tvTowerGalleries(api);
  for(const [name,k] of kits){
    if(name==='desk'||name==='copier')
      equipment[name]=Array.from(k.groups.values()).flatMap(batch=>batch.list);
    k.finish();
  }
  for(const name of ['base','shaft','pod','mast','roof']){
    parts[name].traverse(m=>{if(m._kitBaked)m.userData.buildingShell=true;});
  }
  // Let the illuminated rooms read from the skyline. Keep the shared kit
  // material unchanged so it cannot light the street or a nearby building.
  const windows=[];
  for(const group of [parts.base,parts.pod])for(const m of group.children){
    if(m.material?.name!=='T1 tint')continue;
    m._facadePane=true;
    const glass=m.material.clone();
    glass.tideSurface=m.material.tideSurface;
    glass.emissive.setHex(0xffbc74);
    glass.emissiveIntensity=0;
    m.material=glass;
    windows.push(m);
  }
  // The continuous glazing profile is a single surface. Its opaque jambs
  // and sills need an inside face too, including at the slab edges.
  for(const m of parts.base.children)if(m._kitBaked&&m.material.side!==T.DoubleSide){
    m.material=m.material.clone();
    m.material.side=T.DoubleSide;
  }
  root.updateMatrixWorld(true);
  return {root,parts,equipment,windows,furnishings};
}
