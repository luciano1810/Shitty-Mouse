// 把同一放样环的顶点收至保留的经线。接缝、封口、刚性关节之间不焊点。
// 只保留分段数字和顶点序号，不持有原始零件、动画关节或破坏对象。
const ProfileLevels=(()=>{
  const templates=new Map();
  function profile(g){
    const p=g.parameters;
    if(g._rings)return g._rings;
    if(g.type==='SphereGeometry')return {sides:p.widthSegments,rows:p.heightSegments+1,seam:true};
    if(g.type==='CylinderGeometry'&&p.heightSegments===1&&p.radiusTop>0&&p.radiusBottom>0)
      return {sides:p.radialSegments,rows:2,seam:true,cylinder:!p.openEnded};
    return null;
  }
  // 端盖法线独立，圆柱的端盖还在圆周之前逐面存放中心点。
  function template({sides,rows,seam,cylinder,caps},far){
    const key=[sides,rows,!!seam,!!cylinder,!!caps,far].join('/');
    if(templates.has(key))return templates.get(key);
    const stride=sides+(seam?1:0);
    const n=rows*stride+(cylinder?2*(stride+sides):caps?2*sides:0);
    const delta=new Int32Array(n);
    const columns=Math.min(sides,cylinder&&sides>=16?Math.ceil(sides*.7):
      seam?(far?5:6):caps?(far?6:8):(far?4:5));
    const intervals=rows-1;
    const rings=Math.min(intervals,seam?(far?3:4):far?Math.max(2,Math.ceil(intervals*.54)):intervals);
    const sample=(v,src,dst)=>Math.round(Math.round(v*dst/src)*src/dst);
    function row(base,shift){
      for(let i=0;i<stride;i++){
        const j=sample(i,sides,columns);
        delta[base+i]=shift+(seam?j:j%sides)-i;
      }
    }
    for(let i=0;i<rows;i++){
      let ring=Math.round(i*rings/intervals);
      // 不能把中间一环并到球极，极点处原本就少一个三角形。
      if(seam&&i&&i<intervals)ring=Math.max(1,Math.min(rings-1,ring));
      row(i*stride,(Math.round(ring*intervals/rings)-i)*stride);
    }
    if(cylinder||caps)for(let i=0;i<2;i++)
      row(rows*stride+i*stride+(cylinder?(i+1)*sides:0),0);
    templates.set(key,delta);
    return delta;
  }
  // Reuse work arrays across first sightings. MeshKit.indices copies each
  // completed prefix to a tightly sized 16- or 32-bit stream owned by the LOD.
  let index=new Uint32Array(0),vertices=new Uint32Array(0);
  let shifts=new Int32Array(0),ids=new Uint32Array(0);
  function compact(source,ranges,far){
    const n=source.attributes.position.count;
    if(vertices.length<n){
      vertices=new Uint32Array(n);
      shifts=new Int32Array(n);
      ids=new Uint32Array(n);
    }else{
      // Unprofiled parts keep their original indices. No vertex has a
      // destination in this band until it belongs to a surviving triangle.
      shifts.fill(0,0,n);
      ids.fill(0,0,n);
    }
    for(const {base,shape} of ranges)shifts.set(template(shape,far),base);
    const src=source.index.array;
    if(index.length<src.length)index=new Uint32Array(src.length);
    let written=0,count=0;
    function id(i){
      if(!ids[i]){
        vertices[count]=i;
        ids[i]=++count;
      }
      return ids[i]-1;
    }
    for(let i=0;i<src.length;i+=3){
      const a=src[i]+shifts[src[i]],b=src[i+1]+shifts[src[i+1]],c=src[i+2]+shifts[src[i+2]];
      if(a===b||b===c||c===a)continue;
      index[written++]=id(a);
      index[written++]=id(b);
      index[written++]=id(c);
    }
    const geom=new THREE.BufferGeometry();
    geom.setIndex(new THREE.BufferAttribute(MeshKit.indices(index.subarray(0,written),count),1));
    geom.boundingBox=source.boundingBox;
    geom.boundingSphere=source.boundingSphere;
    const streams=[];
    for(const [key,attr] of Object.entries(source.attributes)){
      const array=new attr.array.constructor(count*attr.itemSize);
      const dest=new THREE.BufferAttribute(array,attr.itemSize,attr.normalized);
      geom.setAttribute(key,dest);
      streams.push({attr,dest,version:-1});
    }
    return {geom,streams,pick:MeshKit.indices(vertices.subarray(0,count),n)};
  }
  function band(source,ranges,pixels,far){
    let data;
    return {pixels,get geometry(){
      data??=compact(source,ranges,far);
      // 椅子折断、框架弯曲、涂色或重新开局后，仅同步改过的属性。
      for(const s of data.streams)if(s.attr.version!==s.version){
        const a=s.attr.array,b=s.dest.array,w=s.attr.itemSize;
        for(let i=0;i<data.pick.length;i++){
          const at=data.pick[i]*w;
          for(let j=0;j<w;j++)b[i*w+j]=a[at+j];
        }
        if(s.version>=0)s.dest.needsUpdate=true;
        s.version=s.attr.version;
      }
      return data.geom;
    }};
  }
  function attach(geo,parts,kind='structure'){
    if(kind==='structure'&&geo.index.count<12000)return;
    if(kind==='fixture'&&geo.index.count<1800)return;
    const skin=kind==='skin';
    let base=0,round=0;
    const ranges=[];
    for(const part of parts){
      const g=part.g||part,shape=profile(g),n=g.attributes.position.count;
      if(shape&&g.index&&shape.rows>=2&&shape.sides>=4&&template(shape,!skin).length===n){
        ranges.push({base,shape});
        round+=g.index.count;
      }
      base+=n;
    }
    if(base!==geo.attributes.position.count||!ranges.length||round<geo.index.count*.37)return;
    // 人物的裁剪球直径 3.2 米，覆盖挥臂。建筑取最近边界处的每米像素。
    const pixels=kind==='fixture'?geo.boundingSphere.radius*180:71;
    geo.lods=skin?[{geometry:geo,pixels:350},band(geo,ranges,157,false),band(geo,ranges,0,true)]:
      [{geometry:geo,pixels},band(geo,ranges,0,true)];
  }
  return {attach};
})();
