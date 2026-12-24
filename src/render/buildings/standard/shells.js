// 街屋独立显隐，保留批次中其他店面的矩阵。
function tenementShells(){
  const matrix=new THREE.Matrix4();
  let inside=null;
  const shells=new Map();
  const stowed=new THREE.Matrix4().makeScale(0,0,0);
  // 街屋共用批次，进门只隐藏当前楼的外壳。已经撞坏的装饰出门后仍保持损坏。
  // 门牌与外墙共用显隐和倒塌变换，不能在房屋消失后浮在街上。
  function movePlate(arr,transform){
    const plate=arr?.plate;
    if(!plate?.attr)return;
    const {attr,offset,vertices}=plate;
    const point=new THREE.Vector3();
    for(let i=0;i<12;i+=3){
      point.fromArray(vertices,i);
      if(transform)point.applyMatrix4(transform);
      point.toArray(attr.array,offset+i);
    }
    attr.needsUpdate=true;
  }
  function setIndoor(id){
    const next=shells.get(id)||null;
    if(inside===next)return;
    const prev=inside;
    inside=next;
    if(prev)moveShell(prev);
    if(next)moveShell(next);
  }
  function ruin(id,on){
    const arr=shells.get(id);
    if(!arr)return;
    arr.ruined=on;
    moveShell(arr);
  }
  function setReplaced(ids){
    const next=new Set(ids);
    for(const [id,arr] of shells){
      const hide=next.has(id);
      if(!!arr.replaced===hide)continue;
      arr.replaced=hide;
      moveShell(arr);
    }
  }
  // 同一批次里有多家铺面，只变换这栋楼的实例。每帧从原始矩阵出发，
  // 这样暂停、重开和已破碎的店招都不会积累误差或恢复错位。
  function moveShell(arr,transform){
    if(arr.ruined||arr.replaced||arr===inside)transform=stowed;
    movePlate(arr,transform);
    for(const it of arr){
      if(it.broken||it.owner?.broken)continue;
      if(transform===stowed)matrix.copy(stowed);
      else{
        matrix.fromArray(it.m);
        if(transform)matrix.premultiply(transform);
      }
      it.mesh.setMatrixAt(it.index,matrix);
      it.mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {setIndoor,ruin,setReplaced,moveShell,shellFor:id=>shells.get(id),register:(id,arr)=>shells.set(id,arr)};
}
