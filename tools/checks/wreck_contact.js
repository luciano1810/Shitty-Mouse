// Independent narrow phase on paint + trim triangles in the actual rendered instance matrices.
function wreckContact(a,b,measure=false){
  function faces(w){
    const tris=[],p=w.tow||w.rest;
    for(const part of ['paint','trim']){
      const mesh=w.batch.pairs[0][part],g=mesh.geometry;
      const m=new THREE.Matrix4();
      let match=false;
      for(const pair of w.batch.pairs){
        const o=pair[part];
        for(let i=0;i<o.count;i++){
          o.getMatrixAt(i,m);
          if(Math.hypot(m.elements[12]-p.x,m.elements[13]-p.y,m.elements[14]-p.z)<.001){match=true;break;}
        }
        if(match)break;
      }
      if(!match)throw Error('missing wreck mesh '+w.kind+' '+part);
      const vs=Array.from({length:g.attributes.position.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(g.attributes.position,i).applyMatrix4(m));
      const idx=g.index?.array;
      for(let i=0;i<(idx?.length??vs.length);i+=3){
        const v=[0,1,2].map(k=>vs[idx?idx[i+k]:i+k].clone());
        tris.push({v,box:new THREE.Box3().setFromPoints(v)});
      }
    }
    return tris;
  }
  function tree(tris){
    const box=new THREE.Box3();
    for(const t of tris)box.union(t.box);
    if(tris.length<9)return {tris,box};
    const sizes=box.getSize(new THREE.Vector3());
    const d=sizes.x>sizes.y&&sizes.x>sizes.z?'x':sizes.y>sizes.z?'y':'z';
    tris.sort((a,b)=>a.box.min[d]-b.box.min[d]);
    const mid=tris.length>>1;
    return {box,l:tree(tris.slice(0,mid)),r:tree(tris.slice(mid))};
  }
  const ray=new THREE.Ray(),pt=new THREE.Vector3();
  function pierces(v,w){
    for(let i=0;i<3;i++){
      ray.origin.copy(v[i]);
      ray.direction.subVectors(v[(i+1)%3],v[i]);
      const len=ray.direction.length();
      if(len<.0002)continue;
      ray.direction.normalize();
      if(!ray.intersectTriangle(...w,false,pt))continue;
      const d=pt.distanceTo(ray.origin);
      if(d>.0001&&d<len-.0001)return true;
    }
    return false;
  }
  const bottom=tree(faces(b)),upper=faces(a);
  function count(t,n){
    if(!n.box.intersectsBox(t.box))return 0;
    if(!n.tris)return count(t,n.l)+count(t,n.r);
    let hits=0;
    for(const q of n.tris)if(q.box.intersectsBox(t.box)&&(pierces(t.v,q.v)||pierces(q.v,t.v)))hits++;
    return hits;
  }
  const hits=upper.reduce((sum,t)=>sum+count(t,bottom),0);
  // A contact bound independent of game physics. Move only the copied triangles.
  if(!measure||hits)return {hits};
  for(const drop of [.0005,.001,.002,.005,.01,.02,.03,.05,.075,.1,.2]){
    for(const t of upper){
      for(const v of t.v)v.y-=drop;
      t.box.setFromPoints(t.v);
    }
    const touch=upper.some(t=>count(t,bottom)>0);
    if(touch)return {hits,gapBelow:drop};
    for(const t of upper)for(const v of t.v)v.y+=drop;
  }
  return {hits,gapBelow:null};
}
