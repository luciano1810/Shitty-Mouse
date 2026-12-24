function roomFurniture({Batch,finishBatch},OldFixtures,CONTACT3,{dedicated,buildOwnFurniture}){
  const matrix=new THREE.Matrix4();
  const streetModels={car:'parkedcar',bench:'bench',crate:'crate'};
  const furnitureTemplates=new Map();
  function furnitureTemplate(kind,w,h,streetModel){
    const key=(streetModel?'street:'+streetModel:kind)+'|'+w+'|'+h;
    let template=furnitureTemplates.get(key);
    if(!template){
      template=OldFixtures.template(streetModel||kind,w,h,!!streetModel);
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
  function* buildFurnitureSteps(plan,owned,workbench){
    const batch = new Batch();
    const used = new Map();
    let ownCount=0,processed=0;
    for (const o of plan.objs){
      if (o.broken || o.core || o.fixture || o.kind === 'elevator' || o.kind === 'stairs') continue;
      o.fragments=[];
      const w = Math.max(1, o.w || 1), h = Math.max(1, o.h || 1);
      const streetModel=streetModels[o.kind],kind=o.kind==='planter'?'plantbig':o.kind;
      if(!dedicated(o) && (streetModel || OldFixtures.has(kind))){
        const template=furnitureTemplate(kind,w,h,streetModel);
        const x=o.seatX??o.centerX??o.x+w/2,z=o.seatZ??o.centerZ??o.y+h/2;
        const model=template.userData.bake.collider;
        OldFixtures.placeEmitter(o,model,x,z);
        CONTACT3.room(plan).object(o,model,x,z,!!o.flip);
        let list=used.get(template);
        if(!list)used.set(template,list=[]);
        list.push({o,x,z});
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
    if (ownCount){
      const own = finishBatch(batch, 'ci3:own-furniture', owned);
      group.add(own);
      yield;
    }
    let instStepT=performance.now();
    for (const [template, items] of used){
      template.traverse(obj => {
        if (!obj.isMesh || !obj.geometry) return;
        const im = new THREE.InstancedMesh(obj.geometry, obj.material, items.length);
        for (let i = 0; i < items.length; i++){
          const it = items[i];
          if(it.o.flip)matrix.makeRotationY(Math.PI).setPosition(it.x,0,it.z);
          else matrix.makeTranslation(it.x,0,it.z);
          matrix.multiply(obj.matrixWorld);
          im.setMatrixAt(i, matrix);
          CITYPARTS.bind(it.o,im.instanceMatrix,i*16,i*16+16,null,obj.geometry);
        }
        im.instanceMatrix.needsUpdate = true;
        im.castShadow=obj.castShadow;
        im.receiveShadow=obj.receiveShadow;
        im.frustumCulled = false;
        group.add(im);
      });
      if (performance.now() - instStepT >= 2.5){ yield; instStepT = performance.now(); }
    }
    for(const o of plan.objs)if(o.fragments?.length){
      o.roomBounds=CONTACT3.bounds(o);
      if(o.dent)CITYPARTS.deform(o,o.dent,1-o.hp/o.maxHp,true);
    }
    return group;
  }
  return {buildFurnitureSteps};
}
