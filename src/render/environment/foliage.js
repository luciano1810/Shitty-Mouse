// 树冠内部保留闭合体，外圈用带折脊的叶簇打散剪影。三种模板供行道树、绿篱和花箱共用。
// 直接输出三角形列表，既能烘焙进街区，也能被老城的实例树复用。
const foliageClusters=[];
function leafyCrown(variant=0){
  if(foliageClusters[variant])return foliageClusters[variant];
  const core=FORM3.crown(variant%3).attributes;
  const pos=[],normal=[],color=[];
  const vertex=(x,y,z,nx,ny,nz,k)=>{
    pos.push(x,y,z);normal.push(nx,ny,nz);color.push(k*.96,k,k*.94);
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
      rn.set(pt.x*.92,pt.y*1.08+.16,pt.z*.92).normalize().lerp(v,.18).normalize();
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
        rn.subVectors(pt,centre).normalize().lerp(v,.51).normalize();
        const tone=shade*(.99+.18*pt.y+.167*rn.y);
        vertex(pt.x,pt.y,pt.z,rn.x,rn.y,rn.z,tone);
      }
    }
    for(let j=0;j<5;j++){
      const a=ring[j],b=ring[(j+1)%5];
      const l=lip[j],r=lip[(j+1)%5],tone=1.02+.23*hash(i,variant+18);
      lobeFace(peak,l,r,tone);
      lobeFace(l,a,b,tone*.96);
      lobeFace(l,b,r,tone*.96);
      lobeFace(bottom,b,a,.75);
    }
  }
  const n=variant===2?4:7;
  for(let i=0;i<n;i++){
    const a=i*2.39996+variant*1.73,c=Math.cos(a),s=Math.sin(a);
    const tilt=(i+.5)/n*1.55-.62,ca=Math.cos(tilt),sa=Math.sin(tilt);
    const at=(r,w,h)=>new THREE.Vector3((r*ca-h*sa)*c-s*w,r*sa+h*ca,(r*ca-h*sa)*s+c*w);
    const base=at(.56,0,.02),l=at(.88,-.24,.09),r=at(.86,.24,.07);
    const tip=at(1.039+hash(i,variant+9)*.115,.04,-.089);
    const vein=at(1.018,.018,.084);
    puffFacet(l,vein,tip,1.09);
    puffFacet(vein,r,tip,.95);
    const light=.89+.13*hash(i,variant+2)+.22*Math.max(0,sa);
    puffFacet(base,tip,l,light);
    puffFacet(base,r,tip,light*.96);
    puffFacet(l,r,vein,light*.90);
    // Small folded leaves grow from the same shoot. Stay inside the tip radius.
    for(const side of [-1,1]){
      const spread=.177+.09*hash(i+5,variant+side+2);
      const stem=at(.85,side*.06,.057),ridge=at(.971,.14*side,.131);
      const end=at(1.087,side*spread,.084),wing=at(.945,side*spread,.025);
      const tone=light*(side>0?1.39:1.18);
      puffFacet(stem,side>0?ridge:wing,end,tone);
      puffFacet(stem,end,side>0?wing:ridge,tone*.87);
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
    geo.lods=[{pixels:88,geometry:geo},{pixels:27,geometry:FORM3.crown(variant%3)},
      {pixels:0,geometry:new THREE.IcosahedronGeometry(1,0)}];
  }
  return geo;
};
