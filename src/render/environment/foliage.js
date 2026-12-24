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
    vertex(.96*p[v],.96*p[v+1],.96*p[v+2],n[v],n[v+1],n[v+2],.80+.22*p[v+1]);
  }
  const v=new THREE.Vector3(),u=new THREE.Vector3(),rn=new THREE.Vector3();
  function puffFacet(a,b,c,k){
    v.subVectors(b,a).cross(u.subVectors(c,a)).normalize();
    for(const pt of [a,b,c]){
      rn.set(pt.x*.92,pt.y*1.08+.16,pt.z*.92).normalize().lerp(v,.18).normalize();
      vertex(pt.x,pt.y,pt.z,rn.x,rn.y,rn.z,k*(.92+.12*pt.y));
    }
  }
  const n=variant===2?0:4;
  for(let i=0;i<n;i++){
    const a=i*2.39996+variant*1.73,c=Math.cos(a),s=Math.sin(a);
    const tilt=(i+.5)/n*1.55-.62,ca=Math.cos(tilt),sa=Math.sin(tilt);
    const at=(r,w,h)=>new THREE.Vector3((r*ca-h*sa)*c-s*w,r*sa+h*ca,(r*ca-h*sa)*s+c*w);
    const base=at(.56,0,.02),l=at(.88,-.24,.09),r=at(.86,.24,.07);
    const tip=at(.99+hash(i,variant+9)*.05,.04,-.03);
    const light=.88+.13*hash(i,variant+2);
    puffFacet(base,tip,l,light);
    puffFacet(base,r,tip,light*.96);
    puffFacet(l,tip,r,light*.90);
  }
  const geo=MeshKit.geometry({position:pos,normal,color,sphere:false});
  return foliageClusters[variant]=geo;
}
