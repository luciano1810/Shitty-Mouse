// 一个模板可以有多个材质槽，多个零件也可以指向同一家具或墙板。
class FixtureInstances {
  constructor(){
    this.batches=new Map();
  }
  add(source,owner,matrix){
    const key=source.geometry.lods?source.geometry:source;
    let batch=this.batches.get(key);
    if(!batch)this.batches.set(key,batch={source,owners:[],matrices:[]});
    matrix.toArray(batch.matrices,batch.owners.length*16);
    batch.owners.push(owner);
  }
  place(source,x,y,z,sx=1,sy=1,sz=1,yaw=0,space=null,owner=null){
    const local=new THREE.Matrix4().makeRotationY(yaw);
    local.scale(new THREE.Vector3(sx,sy,sz)).setPosition(x,y,z);
    if(space)local.premultiply(space);
    this.add(source,owner,local);
    return local;
  }
  *build(group,tintable=false,owned=null){
    let start=performance.now();
    for(const {source,owners,matrices} of this.batches.values()){
      const im=new THREE.InstancedMesh(source.geometry,source.material,owners.length);
      im.instanceMatrix.array.set(matrices);
      if(tintable)im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(owners.length*3).fill(1),3);
      for(let i=0;i<owners.length;i++){
        CITYPARTS.bind(owners[i],im.instanceMatrix,i*16,i*16+16,im.instanceColor,source.geometry);
      }
      im.instanceMatrix.needsUpdate=true;
      im.castShadow=source.castShadow;
      im.receiveShadow=source.receiveShadow;
      im.frustumCulled=false;
      im.name=source.name;
      group.add(im);
      if(owned)(owned.instances??=[]).push(im);
      if(performance.now()-start>=2.5){yield;start=performance.now();}
    }
  }
  finish(group,tintable=false,owned=null){
    const steps=this.build(group,tintable,owned);
    while(!steps.next().done){}
  }
  // 同尺寸物件共用一池。每个槽有一份刚体姿态，各零件保留相对中心的变换。
  pool(scene,name,capacity,initPoolMesh){
    const batches=[];
    for(const {source,owners,matrices} of this.batches.values()){
      const count=owners.length;
      const mesh=new THREE.InstancedMesh(source.geometry,source.material,capacity*count);
      mesh.name=name+':'+source.name;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      initPoolMesh(mesh,capacity*count);
      scene.add(mesh);
      batches.push({mesh,count,matrices});
    }
    const part=new THREE.Matrix4();
    // 物理池允许按槽覆盖。绘制端保持稠密，归还空位时把末件连同实例颜色一起搬回。
    // 不能仅把矩阵归零，否则一件正在翻倒的家具也会绘制整个池的三角形。
    const row=new Int32Array(capacity).fill(-1),slotAt=new Int32Array(capacity);
    let live=0;
    function move(slot,matrix,color){
      let at=row[slot],tail=-1;
      if(matrix){
        if(at<0){
          at=row[slot]=live++;
          slotAt[at]=slot;
        }
      }else{
        if(at<0)return;
        tail=--live;
        row[slot]=-1;
        if(at!==tail){
          slotAt[at]=slotAt[tail];
          row[slotAt[at]]=at;
        }
      }
      for(const {mesh,count,matrices} of batches){
        const start=at*count;
        if(matrix){
          for(let i=0;i<count;i++){
            mesh.setMatrixAt(start+i,part.fromArray(matrices,i*16).premultiply(matrix));
            if(color)mesh.setColorAt(start+i,color);
          }
          if(color)mesh.instanceColor.needsUpdate=true;
        }else if(at!==tail){
          const src=tail*count;
          mesh.instanceMatrix.array.copyWithin(start*16,src*16,(src+count)*16);
          if(mesh.instanceColor){
            mesh.instanceColor.array.copyWithin(start*3,src*3,(src+count)*3);
            mesh.instanceColor.needsUpdate=true;
          }
        }
        mesh.count=live*count;
        mesh.visible=live>0;
        mesh.instanceMatrix.needsUpdate=true;
      }
    }
    function hide(){
      live=0;
      row.fill(-1);
      for(const {mesh} of batches){mesh.visible=false;mesh.count=0;}
    }
    return {move,hide};
  }
}
