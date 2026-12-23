// One pair of intakes per airframe. All geometry here is in street metres.
// Cabin passengers, the boarding bridge and the station use separate floors.
const JetGeometry=(()=>{
  const pairs=new WeakMap();
  function collect(nearby,matrix,speed,owner){
    const e=matrix.elements;
    if(Math.hypot(e[12]-rat.x/TILE,e[14]-rat.y/TILE)>65)return;
    let pair=pairs.get(matrix);
    if(!pair){
      pair=[new THREE.Vector3(),new THREE.Vector3()];
      pairs.set(matrix,pair);
    }
    const mount=TIDE_JET.engine,len=Math.hypot(e[8],e[10]);
    for(let i=0;i<2;i++){
      const m=pair[i];
      m.set(i?mount.x:-mount.x,mount.y,mount.z+mount.lip).applyMatrix4(matrix);
      // The aircraft nose points along local -Z, not the direction of the
      // airport survey line. Only the inlet side draws an actor towards it.
      m.dx=-e[8]/len;m.dz=-e[10]/len;
      m.owner=owner;m.frame=matrix;
      m.moving=speed!=null;m.speed=speed||0;
      nearby.push(m);
    }
  }
  // Freeze the five ignition points in world space on the impact frame.
  function aircraftHull(frame,base){
    return [[0,2],[0,-10],[0,14],[-10,4],[10,4]].map(([u,v])=>{
      const {x,y,z}=new THREE.Vector3(u,.45,v).applyMatrix4(frame);
      return {x,y,z,base,scope:'street'};
    });
  }
  return {collect,aircraftHull};
})();
