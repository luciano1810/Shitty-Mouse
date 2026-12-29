// 整城开局先传可见范围内的几何和贴图。走近房间时分帧预热材质与实例。
function scenePrewarm({texture,material,warm},{geometry,batch,parkBuffer}){
  function prepare(root,focus,staged){
    const seen=new Set();
    let compact;
    function surface(m){
      if(m&&!seen.has(m)){seen.add(m);warm(m);}
    }
    function part(o,g,m,mode,i,start,len){
      if(!m||len<(mode?2:3))return;
      const color=vertexPaint(g,m);
      const mesh=geometry(g,mode,i,start,len,color);
      if(!staged)return;
      material(m,color,o.renderOrder,!!o.instanceColor,feathered(g,m,color),roadSurface(o,m));
      if(o.isInstancedMesh&&o.count>0)
        batch(o,g,i,mesh,o.count,o.instanceMatrix.array,o.instanceColor?.array,3);
    }
    const center=new THREE.Vector3();
    function upload(o){
      const m=o.material;
      if(!m)return;
      if(Array.isArray(m))m.forEach(surface);
      else surface(m);
      if(o.isSprite){
        if(staged)material(m,false,o.renderOrder,false,false,false);
        return;
      }
      if(!(o.isMesh||o.isLine))return;
      const g=o.geometry;
      if(!g?.attributes.position)return;
      if(o._tideSplit?.source===g&&!Array.isArray(m)){
        for(const c of o._tideSplit.cells){
          if(focus){
            c.bounds.getCenter(center);
            if(CityMath.dist2(center.x,center.z,focus.x,focus.z)>210*210)continue;
          }
          geometry(VISIBILITY3.compact(c,g),0,0,0,c.count,vertexPaint(g,m));
        }
        return;
      }
      // The large solid park batches are city-wide landmarks. A camera kick
      // or a turn can reveal dozens at once. Upload the same persistent buffers
      // alongside the skyline, without adding them to the visible draw list.
      if(focus&&!o.isInstancedMesh&&!o.userData.farLOD&&!o._plotBounds){
        if(!g.boundingSphere)g.computeBoundingSphere();
        const bs=g.boundingSphere;
        const radius=bs.radius*o.matrixWorld.getMaxScaleOnAxis();
        if(radius<120){
          center.copy(bs.center).applyMatrix4(o.matrixWorld);
          if(CityMath.dist2(center.x,center.z,focus.x,focus.z)>(240+radius)**2)return;
        }
      }
      const mode=o.isLineSegments?1:o.isLine?2:0;
      if(Array.isArray(m)){
        for(let i=0;i<g.groups.length;i++){
          const sub=g.groups[i];
          part(o,g,m[sub.materialIndex],mode,i,sub.start,sub.count);
        }
      }else{
        part(o,g,m,mode,0,0,g.index?.count??g.attributes.position.count);
        if(!staged&&o._plotBounds&&!Tide.fullDetail&&!o.castShadow&&o._parkLod===undefined)
          o._parkLod=parkBuffer(g,compact??=parkProjection());
      }
    }
    if(!staged){
      texture(SURFACE3.detail());
      root.updateMatrixWorld(true);
      root.traverse(upload);
      return;
    }
    const queue=[];
    root.traverse(o=>{if(o.isMesh||o.isLine||o.isSprite)queue.push(o);});
    let index=0;
    return (budgetMs=2.2)=>{
      const start=performance.now(),first=index;
      while(index<queue.length&&(first===index||performance.now()-start<budgetMs))upload(queue[index++]);
      return index===queue.length;
    };
  }
  return {scene:(root,x=0,z=0)=>prepare(root,x||z?{x,z}:null,false),
    room:root=>prepare(root,null,true)};
}
