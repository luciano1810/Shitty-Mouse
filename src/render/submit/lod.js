// 以投影直径选择精度。同批实例共用离相机最近的可用精度，保持原有实例编号。
const projectedGeometry=(()=>{
  const center=new THREE.Vector3(),matrix=new THREE.Matrix4();
  function diameter(g,m,eye,orthographic){
    const s=g.boundingSphere;
    const scale=m.getMaxScaleOnAxis();
    if(!scale)return 0;
    center.copy(s.center).applyMatrix4(m);
    return s.radius*scale/(orthographic?1:Math.max(.01,center.distanceTo(eye)));
  }
  return function(mesh,camera){
    const g=mesh.geometry,levels=g.lods;
    const ortho=camera.isOrthographicCamera;
    const height=innerHeight*camera.projectionMatrix.elements[5];
    let size=0;
    if(mesh.isInstancedMesh){
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);
        size=Math.max(size,height*diameter(g,matrix.premultiply(mesh.matrixWorld),camera.position,ortho));
        if(size>=levels[0].pixels)return g;
      }
    }else size=height*diameter(g,mesh.matrixWorld,camera.position,ortho);
    for(const l of levels)if(size>=l.pixels)return l.geometry;
  };
})();
