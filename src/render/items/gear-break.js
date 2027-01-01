// 日用品沿装配接缝散开。只在第一次破损时把原始零件重新合批，不增加碰撞体。
const GearBreak=(()=>{
  const cache=new Map(),fallen=[],marks=new WeakMap();
  let material;
  function joint(id,source,i,x,y,z){
    const moving=source==='moving',metal=source==='metal';
    switch(id){
      case 'fan': return moving?3:y<.08?0:y<.78?1:metal?2:4;
      case 'fan2': return moving?2+i:i===0?0:1;
      case 'toy': return source==='cloth'&&i===3?2:y>.062?1:0;
      case 'can':case 'can2': return y>.062?1:0;
      case 'box': return y<.01?0:y>.315?1+(x>0?1:0):Math.abs(x)>.241?3+(x>0?1:0):5+(z>0?1:0);
      case 'box2': return metal?x<-.15?1:x>.15?2:3:y>.285?4:z>.2?5:0;
      case 'yarn': return i===19?2:i>12?1:0;
      case 'boots':case 'slipper': return (x<0?0:1)+(source==='body'&&y<.02?2:0);
      case 'remote': return i===0?0:z<0?1:2;
      case 'bucket': return metal||source==='body'&&i===1?1:y>.2?2:0;
      case 'pot': return metal?i===2?1:0:i===0?1:1+i;
      case 'pfan': return source==='cloth'?0:i===0?1:i===1?2:i===2?0:3+(x<0?1:0);
      case 'lamp2': return source==='gloss'?1:y>.21?2:i>1?3:0;
      case 'clock': return moving?3:y<.07?0:z>.06?1:2;
      case 'bell': return metal?1+i%3:y<1.7?4:0;
      default:return 0;
    }
  }
  function split(id,parts,metal,soft,glass,moving){
    const buckets=new Map(),codes=SURFACE3.codes;
    for(const [source,list,finish] of [
      ['body',parts,/^(box2?|clock|bell)$/.test(id)?codes.wood:codes.plastic],
      ['metal',metal,codes.metal],['cloth',soft,codes.cloth],['gloss',glass,codes.gloss],
      ['moving',moving,id==='clock'?codes.metal:id==='fan2'?codes.wood:codes.plastic]
    ]){
      for(const [i,p] of list.entries()){
        if(!p.g.boundingBox)p.g.computeBoundingBox();
        const center=p.g.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(p.m);
        const k=joint(id,source,i,center.x,center.y,center.z);
        if(!buckets.has(k))buckets.set(k,[]);
        p.finish=finish;
        buckets.get(k).push(p);
      }
    }
    material??=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',true);
    return Array.from(buckets.values(),list=>{
      const geo=RIG.bake(list);
      geo.computeBoundingBox();
      const at=geo.boundingBox.getCenter(new THREE.Vector3());
      const size=geo.boundingBox.getSize(new THREE.Vector3());
      // Choose a stable broad face to land on. Preserve the shape of the part and its own pivot.
      const pitch=size.z<Math.min(size.y,size.x)?Math.PI/2:0;
      const roll=!pitch&&size.y>size.x?Math.PI/2:0;
      geo.translate(-at.x,-at.y,-at.z);
      return {geo,at,size,pitch,roll};
    });
  }
  function impact(o,p,at,model,top){
    const body=model?.group.children.find(m=>m.isMesh&&!m.userData.effect&&m.geometry.attributes.color);
    const a=body?.geometry.attributes.color;
    const paint=a?'#'+new THREE.Color().fromBufferAttribute(a,0).convertLinearToSRGB().getHexString():'#796453';
    const y=(top??p.base)+(o.support==='ceiling'?2.06:.064);
    const contact=at?.directAnimal?at.y+.12:at?.y??y;
    return {paint,x:at?.x??p.x,y:contact,z:at?.z??p.z};
  }
  function release(o,p,model,floorY,table){
    const id=o.id;
    if(!cache.has(id))cache.set(id,EquipmentModel.createItem({id},true));
    const pieces=cache.get(id),base=model?.group.position.y??floorY,yaw=model?.group.rotation.y??0;
    const cs=Math.cos(yaw),sn=Math.sin(yaw),small=/^(toy|can2?|remote|yarn|bell)$/.test(id);
    const spread=small?.22:/^(fan2?|pfan|box2?)$/.test(id)?.71:.39;
    for(const [i,piece] of pieces.entries()){
      const {geo,at,pitch,roll}=piece;
      const a=i*2.39996+p.x*3.6+p.z*.23,r=spread*(.54+.122*(i%4));
      const x=p.x+cs*at.x+sn*at.z,z=p.z+cs*at.z-sn*at.x;
      const y=base+at.y;
      const dx=r*Math.cos(a),dz=r*Math.sin(a);
      const floor=table&&base>floorY+.05?Math.min(base,table(x+dx,z+dz)):floorY;
      const mesh=new THREE.Mesh(geo,material);
      mesh.name='broken:'+id+':'+i;
      mesh.receiveShadow=true;
      mesh.castShadow=piece.size.length()>.105;
      mesh.position.set(x,y,z);
      mesh.rotation.y=yaw;
      R3.add(mesh);
      const spin=i%2?1:-1,twist=.15*(i+1)*spin;
      const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch*spin,yaw+twist,roll*spin,'YXZ'));
      const points=geo.attributes.position,v=new THREE.Vector3();
      let low=0;
      for(let k=0;k<points.count;k++)low=Math.min(low,v.fromBufferAttribute(points,k).applyQuaternion(q).y);
      const land=floor-low+.001,v0=spread*(1.47+.29*(i%3));
      const duration=(v0+Math.sqrt(v0*v0+2*12.7*Math.max(.01,y-land)))/12.7;
      fallen.push({mesh,scope:p.scope,x,y,z,dx,dz,yaw,twist,pitch:pitch*spin,roll:roll*spin,age:0,
        land,duration,spin,arc:v0*duration,life:5.1+(i%4)*.29});
    }
    while(fallen.length>44)fallen.shift().mesh.removeFromParent();
  }
  function update(dt,visible,px,pz){
    for(let i=fallen.length-1;i>=0;i--){
      const c=fallen[i],m=c.mesh;
      c.age+=dt;
      if(c.age>=c.life){m.removeFromParent();fallen.splice(i,1);continue;}
      m.visible=visible(c.scope)&&Math.abs(px-c.x)<25&&Math.abs(pz-c.z)<25;
      const t=Math.min(1,c.age/c.duration),b=Math.min(1,Math.max(0,(c.age-c.duration)*7.5));
      const k=t*.91+.09*b;
      const spin=c.spin*Math.sin(t*Math.PI)*.68;
      m.rotation.set(c.pitch*t+spin,c.yaw+c.twist*k,c.roll*t+spin*.46,'YXZ');
      const scale=Math.min(1,(c.life-c.age)*4);
      m.scale.setScalar(scale);
      m.position.set(c.x+c.dx*k,c.y+(c.land-c.y)*t*t+c.arc*t*(1-t)+Math.sin(b*Math.PI)*c.arc*.043,c.z+c.dz*k);
    }
  }
  // 投影到最近的实际三角面。命中部件可旋转，材质标记保存在它自己的局部坐标中。
  function bind(o,model,meshes){
    const dispose=model.dispose;
    function clear(){
      const mark=marks.get(o);
      if(mark)BuildingCuts.unpatch(mark);
    }
    function markHit(hit){
      const probe=new THREE.Vector3(hit.x,hit.y,hit.z);
      const q=new THREE.Vector3(),n=new THREE.Vector3(),tri=new THREE.Triangle();
      const spot=new THREE.Vector3();
      let best=Infinity,index=-1,axis=0;
      model.group.updateMatrixWorld(true);
      for(const [i,m] of meshes.entries()){
        const a=m.geometry.attributes.position,ix=m.geometry.index;
        const target=m.worldToLocal(probe.clone());
        for(let k=0,count=(ix||a).count;k<count;k+=3){
          tri.a.fromBufferAttribute(a,ix?ix.getX(k):k);
          tri.b.fromBufferAttribute(a,ix?ix.getX(k+1):k+1);
          tri.c.fromBufferAttribute(a,ix?ix.getX(k+2):k+2);
          tri.closestPointToPoint(target,q);
          const distance=q.distanceToSquared(target);
          if(!(distance<best))continue;
          best=distance;index=i;spot.copy(q);
          tri.getNormal(n);
          axis=Math.abs(n.y)>Math.max(Math.abs(n.z),Math.abs(n.x))?2:Math.abs(n.x)>Math.abs(n.z)?1:0;
        }
      }
      if(index<0)return;
      clear();
      const mesh=meshes[index];
      if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
      const radius=Math.min(.16,Math.max(.037,mesh.geometry.boundingSphere.radius*.62));
      const mark={scar:true,index,x:spot.x,y:spot.y,z:spot.z,radius,localAxis:axis};
      BuildingCuts.aperture(mesh,mark);marks.set(o,mark);
    }
    const prior=marks.get(o);
    if(prior&&meshes[prior.index])BuildingCuts.aperture(meshes[prior.index],prior);
    model.markHit=markHit;
    model.dispose=()=>{clear();dispose();};
    return model;
  }
  function reset(){
    for(const c of fallen)c.mesh.removeFromParent();
    fallen.length=0;
  }
  return {split,release,update,reset,bind,impact};
})();

