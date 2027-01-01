function roomFurniture({Batch,finishBatch},OldFixtures,CONTACT3,{dedicated,buildOwnFurniture}){
  const matrix=new THREE.Matrix4();
  const streetModels={car:'parkedcar',bench:'bench',crate:'crate'};
  const furnitureTemplates=new Map();
  // 只在首次隔窗展示时量一次整套模板，包含子节点偏移、五金及各档网格。
  // 在拆成材质批次之前整件平移，避免柜体与柜门、镜子与托架分离。
  const footprints=new WeakMap();
  function footprint(template){
    let box=footprints.get(template);
    if(box)return box;
    box=new THREE.Box3();
    const part=new THREE.Box3();
    template.traverse(m=>{
      // 地面软影和溢光往往比柜子宽，不能用来推移柜子。
      if(!m.isMesh||m.material.isMeshBasicMaterial&&m.material.transparent)return;
      function include(g){
        if(!g.boundingBox)g.computeBoundingBox();
        box.union(part.copy(g.boundingBox).applyMatrix4(m.matrixWorld));
      }
      include(m.geometry);
      for(const lod of m.geometry.lods||[])if(lod.geometry!==m.geometry)include(lod.geometry);
    });
    footprints.set(template,box);
    return box;
  }
  function furnitureTemplate(kind,w,h,streetModel,retail=false){
    const key=(retail?'retail:':'')+(streetModel?'street:'+streetModel:kind)+'|'+w+'|'+h;
    let template=furnitureTemplates.get(key);
    if(!template){
      template=OldFixtures.template(streetModel||kind,w,h,!!streetModel,retail);
      template.updateMatrixWorld(true);
      furnitureTemplates.set(key,template);
    }
    return template;
  }

  // 首次开门前预热常用模板。
  (function prewarmFurniture(){
    const specs = [
      ['bed', 2, 2], ['wardrobe', 1, 1], ['sofa', 2, 1], ['sofa', 1, 2], ['tub', 2, 1],
      ['desk', 2, 1], ['desk', 1, 2], ['chair', 1, 1], ['table', 2, 2], ['table', 2, 1],
      ['counter', 2, 1], ['counter', 1, 2], ['shelf', 2, 1], ['shelf', 1, 2],
      ['fridge', 1, 1], ['cabinet', 1, 1], ['sink', 1, 1], ['tv', 2, 1],
      ['plantbig', 1, 1], ['boxes', 1, 1]
    ];
    for(const [kind,w,h] of specs)if(OldFixtures.has(kind))furnitureTemplate(kind,w,h);
  })();
  // The street-side view borrows the same cached templates. No owner,
  // contact index, lights or interactive mechanism is mounted a second time.
  function* buildFurnitureSteps(plan,owned,workbench,visible=null){
    const batch = new Batch();
    batch.preview=!!visible;
    const used = new Map();
    let ownCount=0,processed=0;
    for (const o of plan.objs){
      if (o.broken || o.core || o.fixture || o.kind === 'elevator' || o.kind === 'stairs') continue;
      if(!visible)o.fragments=[];
      const w = Math.max(1, o.w || 1), h = Math.max(1, o.h || 1);
      let x=o.seatX??o.centerX??o.x+w/2,z=o.seatZ??o.centerZ??o.y+h/2;
      if(visible&&!visible(x,z))continue;
      const streetModel=streetModels[o.kind];
      const kind=o.kind==='planter'?'plantbig':o.kind==='chair'&&o.desk!=null?'casterChair':o.kind;
      if(!dedicated(o) && (streetModel || OldFixtures.has(kind))){
        const retail=plan.program==='retail'&&(kind==='shelf'||kind==='freezer');
        if(retail)o.retail=true;
        const template=furnitureTemplate(kind,w,h,streetModel,retail);
        if(!visible){
          const model=template.userData.bake.collider;
          OldFixtures.placeEmitter(o,model,x,z);
          CONTACT3.room(plan).object(o,model,x,z,!!o.flip);
        }else if(plan.previewBounds){
          const {x0,x1,z0,z1}=plan.previewBounds,{min,max}=footprint(template);
          // 翻转是绕 Y 轴转半圈。退台过窄时不把放不下的家具挤到另一面墙外。
          if(max.x-min.x>x1-x0||max.z-min.z>z1-z0)continue;
          x=Math.max(x0+(o.flip?max.x:-min.x),Math.min(x,x1+(o.flip?min.x:-max.x)));
          z=Math.max(z0+(o.flip?max.z:-min.z),Math.min(z,z1+(o.flip?min.z:-max.z)));
        }
        let list=used.get(template);
        if(!list)used.set(template,list=[]);
        list.push({o,x,z});
      }else if(visible){
        // 使用同一楼层配方，仅提交外观。新湾城工作台由专属场地的生成器装配。
        if(o.bayKey&&!workbench)continue;
        buildOwnFurniture(o,batch,workbench);
        ownCount++;
      }else{
        batch.collider=o;
        CONTACT3.resetParts(o);
        buildOwnFurniture(o,batch,workbench);
        batch.collider=null;
        CONTACT3.room(plan).object(o);
        ownCount++;
      }
      if (++processed % 8 === 0) yield;
    }
    const group = new THREE.Group();
    group.name = 'ci3:furniture-group';
    // 每扇窗不能再提交几十个仅含把手、脚垫的实例池。只合并少量不透明
    // 小零件，保留原材质通道；成排家具、图集、电器屏幕及带 LOD 的原件继续实例化。
    const previewPart=obj=>{
      const {geometry:g,material:m}=obj,kind=m.tideSurface?.kind;
      if(g.lods||!g.attributes.color||m.map||m.transparent||!m.vertexColors||
          (g.index?.count||g.attributes.position.count)>840)return false;
      if(kind!=='mixedProp'&&!['wood','cloth','metal','gloss'].includes(kind))return false;
      MeshKit.append(batch.b.rough,g,matrix,null,{surface:kind==='mixedProp'?0:SURFACE3.codes[kind]});
      ownCount++;
      return true;
    };
    const instances=new FixtureInstances();
    for(const [template,items] of used){
      template.traverse(obj=>{
        if(!obj.isMesh)return;
        for(const {o,x,z} of items){
          if(visible&&obj.geometry===TvDisplay.geometry&&!Televisions.on(o))continue;
          if(o.flip)matrix.makeRotationY(Math.PI).setPosition(x,0,z);
          else matrix.makeTranslation(x,0,z);
          matrix.multiply(obj.matrixWorld);
          if(visible&&items.length<=2&&previewPart(obj))continue;
          // 各陈列共享原规格的碰撞与枢轴，橱窗和室内均按同一位置取样。
          const model=obj.name==='writingShelf'?ReadingRoomModels.selection(obj,o):obj;
          instances.add(model,visible?null:o,matrix);
        }
      });
    }
    if(ownCount){
      group.add(finishBatch(batch, 'ci3:own-furniture', owned,plan.previewBounds));
      yield;
    }
    yield* instances.build(group,false,owned);
    if(visible)return group;
    for(const o of plan.objs)if(o.fragments?.length){
      o.roomBounds=CONTACT3.bounds(o);
      if(['shelf','wardrobe','cabinet','fridge','bin','atticChest'].includes(o.kind))OldFixtures.bindRoom(o);
      if(o.dent)CITYPARTS.deform(o,o.dent,1-o.hp/o.maxHp,true);
      if(o.kind==='tv')TvDisplay.sync(o);
    }
    return group;
  }
  return {buildFurnitureSteps};
}
