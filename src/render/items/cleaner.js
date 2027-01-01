// +X is forward. The brush and the rangefinder have their own pivots.
// Texture-free finishes share the same material across the fleet.
const CleanerModels=(()=>{
  let material;
  const mesh=MeshKit.models('保洁机 · ',{sides:14,width:10,height:6,finishes:true,
    material:()=>material??=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',true)});
  // 两个驱动轮中心在机壳原点上方 18 毫米。机壳沿实测地面放置，边刷尖端贴地。
  const axleLift=.036-.018;
  const ink=0x192735,seal=0x31404a,light=0x70fff0,steel=0x9eaeb4;
  const liveries=[[0xf4ecda,0x147e82],[0x29394d,0xd6a060],[0x92d0cb,0xfdf2df],[0xeea835,0x263648]];
  function housing(id,level){
    const [paint,rim]=liveries[id];
    return mesh(id+'/'+level,(box,cyl,dot,form,coat)=>{
      const near=!level,n=[40,24,12][level];
      const lathe=(finish,c,x,y,z,profile)=>coat(finish,()=>form(
        FORM3.loft('y',profile.map(([h,r])=>[h,r,r]),n),c,x,y,z));
      lathe('rubber',ink,0,0,0,[[.013,.251],[.025,.294],[.067,.316],[.091,.316],[.101,.306]]);
      lathe('plastic',paint,0,0,0,[[.095,.305],[.103,.314],[.126,.311],[.141,.297],[.149,.265]]);
      lathe('metal',rim,0,0,0,[[.058,.315],[.062,.319],[.071,.319],[.074,.315]]);
      lathe('gloss',seal,-.104,.149,0,[[0,.081],[.014,.076],[.048,.069]]);
      cyl(rim,-.104,.195,0,.076,.013);
      if(level===2)return;
      lathe('plastic',paint,-.104,.20,0,[[0,.074],[.006,.069],[.009,.058]]);
      // Project the smoked bumper band and sensor windows onto the bumper arc.
      for(const sign of [-1,1]){
        const a=sign*.386;
        coat('glass',()=>form(FORM3.bevel(.017,.048,.092,.007),ink,.313*Math.cos(a),.091,.313*Math.sin(a),-a));
        for(const [r,c] of [[.018,steel],[.013,0x0c1621],[.006,light]]){
          const d=.327-.35*r;
          cyl(c,d*Math.cos(a),.094,d*Math.sin(a),r,.006,-a,Math.PI/2);
        }
        coat('rubber',()=>cyl(ink,-.035,.018,sign*.218,.036,.051,0,0,Math.PI/2));
      }
      form(FORM3.bevel(.132,.008,.055,.004),seal,.131,.151,0);
      for(let i=0;i<3;i++)cyl(i===1?light:steel,.09+i*.041,.157,0,.012,.005);
      if(!near)return;
      // Double-action start key and a ring inset in the scanner cap.
      coat('metal',()=>form(RIG.torusG(.042,.0025,4,24),rim,-.104,.209,0,0,0,Math.PI/2));
      coat('rubber',()=>cyl(seal,-.104,.21,0,.034,.004));
      for(const s of [-1,1]){
        const a=.21*s;
        coat('glass',()=>box(ink,.313*Math.cos(a),.112,.313*Math.sin(a),.009,.022,.043,-a));
        coat('metal',()=>box(steel,.311*Math.cos(a),.126,.311*Math.sin(a),.009,.004,.052,-a));
      }
      coat('metal',()=>form(RIG.torusG(.016,.0016,4,16),steel,.131,.16,0,0,0,Math.PI/2));
      for(const r of [.239,.253])form(RIG.torusG(r,.0024,5,40),r>.24?rim:steel,0,.149,0,0,0,Math.PI/2);
      // Duct slots and a recessed lid catch. The service cover splits around the scanner.
      for(const s of [-1,1]){
        box(steel,-.025,.1495,s*.156,.003,.002,.162);
        for(let i=0;i<8;i++){
          const a=s*(2.19+i*.066);
          box(ink,.309*Math.cos(a),.113,.309*Math.sin(a),.008,.018,.009,-a);
        }
      }
      form(FORM3.bevel(.023,.008,.076,.004),rim,-.216,.151,0);
      for(let i=0;i<4;i++)box(rim,.019,.151,-.034+i*.018,.027,.004,.007,.28);
    });
  }
  function build(id){
    const body=housing(id,0);
    body.geometry.lods??=[100,32,0].map((pixels,i)=>({pixels,geometry:i?housing(id,i).geometry:body.geometry}));
    const brush=mesh('边刷',(box,cyl,dot,form,coat)=>{
      cyl(ink,0,0,0,.038,.018);
      for(let j=0;j<3;j++){
        const a=j*Math.PI*2/3;
        for(const s of [-1,0,1]){
          const k=a+s*.103;
          coat('rubber',()=>box(s?seal:0x38bba5,.067*Math.cos(k),-.001,.067*Math.sin(k),.093,.008,.008,-k));
          const bend=k+.27;
          coat('rubber',()=>box(s?seal:0x38bba5,.11*Math.cos(k)+.014*Math.cos(bend),-.004,
            .11*Math.sin(k)+.014*Math.sin(bend),.032,.006,.006,-bend));
        }
      }
    });
    brush.position.set(.188,-axleLift+.008,-.193);
    const eye=mesh('测距头',(_,cyl)=>cyl(light,.073,0,0,.009,.005,0,Math.PI/2));
    eye.position.set(-.104,.18,0);
    body.add(brush,eye);
    body.castShadow=true;
    return {body,advance(distance,dt){
      brush.rotation.y=(brush.rotation.y+distance*19)%(Math.PI*2);
      eye.rotation.y=(eye.rotation.y-dt*5.2)%(Math.PI*2);
    }};
  }
  return {build,axleLift};
})();
