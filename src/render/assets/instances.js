// 同一件道具可以有多个材质槽和子件。保留每份变换与家具的关系，按原模型合批。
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
  *build(group){
    let start=performance.now();
    for(const {source,owners,matrices} of this.batches.values()){
      const im=new THREE.InstancedMesh(source.geometry,source.material,owners.length);
      im.instanceMatrix.array.set(matrices);
      for(let i=0;i<owners.length;i++){
        CITYPARTS.bind(owners[i],im.instanceMatrix,i*16,i*16+16,null,source.geometry);
      }
      im.instanceMatrix.needsUpdate=true;
      im.castShadow=source.castShadow;
      im.receiveShadow=source.receiveShadow;
      im.frustumCulled=false;
      im.name=source.name;
      group.add(im);
      if(performance.now()-start>=2.5){yield;start=performance.now();}
    }
  }
}
