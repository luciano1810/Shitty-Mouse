// 树冠内部保留闭合体，外圈用带折脊的叶簇打散剪影。三种模板供行道树、绿篱和花箱共用。
// 直接输出三角形列表，既能烘焙进街区，也能被老城的实例树复用。
const foliageClusters=[];
function leafyCrown(variant=0){
  if(foliageClusters[variant])return foliageClusters[variant];
  const core=FORM3.crown(variant%3).attributes;
  const pos=[],normal=[],color=[];
  const vertex=(x,y,z,nx,ny,nz,k)=>{
    // 以冠心区分冷色内叶和暖色新梢。同位置共用色阶，不沿三角边断开。
    const skin=Math.min(1,Math.max(0,(Math.hypot(x,y,z)-.79)*2.65));
    const light=Math.min(1,Math.max(0,.43+.43*y+.32*skin));
    pos.push(x,y,z);normal.push(nx,ny,nz);
    color.push(k*(.62+.61*light),k*(.82+.24*light),k*(1.23-.55*light));
  };
  for(let i=0;i<core.position.count;i++){
    const v=i*3,p=core.position.array,n=core.normal.array;
    const y=p[v+1],radius=Math.hypot(p[v],y,p[v+2]);
    // Cool, recessed branch junctions under the outer sprays.
    const shelter=Math.max(0,1-radius)*.47;
    vertex(.88*p[v],.884*y,.88*p[v+2],n[v],n[v+1],n[v+2],.848+.19*y-shelter);
  }
  const v=new THREE.Vector3(),u=new THREE.Vector3(),rn=new THREE.Vector3();
  function puffFacet(a,b,c,k){
    v.subVectors(b,a).cross(u.subVectors(c,a)).normalize();
    for(const pt of [a,b,c]){
      rn.set(pt.x*.92,pt.y*.82+.42,pt.z*.92).normalize().lerp(v,.13).normalize();
      vertex(pt.x,pt.y,pt.z,rn.x,rn.y,rn.z,k*(.92+.12*pt.y));
    }
  }
  // Each outer shoot has a convex, lit cap and a cool return into the core.
  // Five-sided lobes interrupt the outline at a distance as well as up close.
  const count=variant===2?7:10;
  for(let i=0;i<count;i++){
    const a=2.39996*i+variant*1.73,tilt=(i+.5)/count*1.96-.93;
    const radial=new THREE.Vector3(Math.cos(a)*Math.cos(tilt),Math.sin(tilt),Math.sin(a)*Math.cos(tilt));
    const tangent=new THREE.Vector3(-Math.sin(a),0,Math.cos(a));
    const up=new THREE.Vector3().crossVectors(radial,tangent);
    const at=(d,x,y)=>radial.clone().multiplyScalar(d).addScaledVector(tangent,x).addScaledVector(up,y);
    // A broad bevel at the crown of a spray gives it two readable planes
    // in side light. Keep the folded tip leaves on the outer silhouette.
    const peak=at(1.005+.076*hash(i,variant+6),.041,-.062),ring=[],lip=[];
    for(let j=0;j<5;j++){
      const t=1.256637*j+i*.393;
      ring.push(at(.728+.08*hash(i,j+9),.46*Math.cos(t),.413*Math.sin(t)));
      lip.push(at(.926+.059*hash(i+6,j),.292*Math.cos(t),.261*Math.sin(t)));
    }
    const centre=at(.641,0,0),bottom=at(.5,0,0);
    function lobeFace(a,b,c,shade){
      v.subVectors(b,a).cross(u.subVectors(c,a)).normalize();
      for(const pt of [a,b,c]){
        // The shoot and the parent crown share a broad light terminator.
        rn.subVectors(pt,centre).normalize().lerp(pt,.56).lerp(v,.12);
        rn.y+=.24;rn.normalize();
        const tone=shade*(.99+.18*pt.y+.167*rn.y);
        vertex(pt.x,pt.y,pt.z,rn.x,rn.y,rn.z,tone);
      }
    }
    for(let j=0;j<5;j++){
      const a=ring[j],b=ring[(j+1)%5];
      const l=lip[j],r=lip[(j+1)%5],tone=1.01+.19*hash(i,variant+18);
      lobeFace(peak,l,r,tone);
      lobeFace(l,a,b,tone*.96);
      lobeFace(l,b,r,tone*.96);
      lobeFace(bottom,b,a,.75);
    }
  }
  // Small fans at branch ends. Fold each leaf along its midrib so the
  // silhouette has open notches without alpha cards or another draw call.
  const n=variant===2?10:16;
  for(let i=0;i<n;i++){
    const a=2.39996*i+variant*1.73,c=Math.cos(a),s=Math.sin(a);
    const h=(i+.5)/n*1.65-.78,r=Math.sqrt(1-h*h);
    const at=(run,w,lift)=>new THREE.Vector3((r*run-h*lift)*c-s*w,
      h*run+r*lift,(r*run-h*lift)*s+c*w);
    const base=at(.74,0,-.05);
    for(let j=-1;j<=1;j++){
      const turn=j*.284+.08*(hash(i+3,j+8)-.5);
      // 直立的中央新叶与下垂的侧叶错层，保留原来的折面数。
      const reach=1.11+.168*hash(i+7,j+6)-.087*Math.abs(j);
      const lift=(j===0?.137:-.074)+.233*hash(i+11,j+40);
      const tip=at(reach,turn,lift),ridge=at(1.01,turn*.54,lift*.45+.092);
      const l=at(.969,turn*.56-.108,lift*.4),b=at(.969,turn*.56+.108,lift*.4);
      const k=(1.06+.32*hash(i+10,j+17))*(.96+h*.25);
      puffFacet(base,ridge,l,k*.87);puffFacet(l,ridge,tip,k*1.14);
      puffFacet(base,b,ridge,k*.76);puffFacet(b,tip,ridge,k);
    }
  }
  const geo=MeshKit.geometry({position:pos,normal,color,sphere:false});
  return foliageClusters[variant]=geo;
}

// 树篱、海堤和场院共享同一套投影分档。LOD 只换几何，损毁仍由原实例所属片段控制。
leafyCrown.lod=function(variant=1){
  const geo=leafyCrown(variant);
  if(!geo.lods){
    geo.computeBoundingSphere();
    geo.lods=[{pixels:73,geometry:geo},{pixels:19,geometry:FORM3.crown(variant%3)},
      {pixels:0,geometry:new THREE.IcosahedronGeometry(1,0)}];
  }
  return geo;
};
