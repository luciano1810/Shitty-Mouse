function policePrimitives(T,{layer,mesh,sign,person,perimeter}){
  const navy='#153657',blue='#185ca1',ink='#1c3344',white='#f6f4e9',silver='#a7bbc4',gold='#e6b15a',
    stone='#d2d6d0',wood='#be8656',glass='#5793ac',clear='#a1d9dc',coal='#263744',ruby='#ea523e',
    glow='#ffeaad',azure='#6be4ff',olive='#497958',sea='#459eaa'
  const colors={navy,blue,ink,white,silver,gold,stone,wood,glass,clear,coal,ruby,glow,azure,olive,sea}
  const pi=Math.PI,sides=[-1,1]
  const box=(c,x,y,z,w,h,d,a=0)=>mesh(new T.BoxGeometry(w,h,d),c,x,y,z,a)
  const cyl=(c,x,y,z,r,h,n=12,top=r)=>mesh(new T.CylinderGeometry(top,r,h,n),c,x,y,z)
  const oval=(c,x,y,z,w,h,d,a=0)=>mesh(new T.SphereGeometry(1,12,7).scale(w,h,d),c,x,y,z,a)
  function rod(c,A,B,r=.025,n=8,r2=r){
    const a=new T.Vector3(...A),b=new T.Vector3(...B),v=b.clone().sub(a)
    if(v.length()<1e-6)return
    const g=new T.CylinderGeometry(r2,r,v.length(),n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()))
    mesh(g,c,...a.lerp(b,.5).toArray())
  }
  function frame(x,y,z,a=0){
    const ca=Math.cos(a),sa=Math.sin(a),p=(u,h,v)=>[x+u*ca+v*sa,y+h,z+v*ca-u*sa]
    return {p,b:(c,u,h,v,w,l,d,r=0)=>box(c,...p(u,h,v),w,l,d,a+r),
      r:(c,A,B,...args)=>rod(c,p(...A),p(...B),...args),
      t:(s,u,h,v,w,l,bg,fg)=>sign(s,...p(u,h,v),w,l,a,bg,fg)}
  }
  function poly(c,ps,y,h){
    const shape=new T.Shape(ps.map(([x,z])=>new T.Vector2(x,-z)))
    const g=new T.ExtrudeGeometry(shape,{bevelEnabled:false,depth:h})
    mesh(g.rotateX(-pi/2),c,0,y,0)
  }
  function round(c,x,y,z,w,h,d,r=.16,a=0){
    const pts=perimeter(w,d,Math.min(w/2-.001,d/2-.001,r),r>.8?10:4)
    const s=new T.Shape(pts.map(([x,z])=>new T.Vector2(x,-z)))
    const g=new T.ExtrudeGeometry(s,{bevelEnabled:false,depth:h})
    mesh(g.rotateX(-pi/2),c,x,y-h/2,z,a)
  }
  function rim(c,x,y,z,w,h,d,r,thick=.12){
    const s=new T.Shape(perimeter(w,d,r).map(([u,v])=>new T.Vector2(u,-v)))
    s.holes.push(new T.Path(perimeter(w-thick*2,d-thick*2,r-thick).map(([u,v])=>new T.Vector2(u,-v))))
    mesh(new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false}).rotateX(-pi/2),c,x,y-h/2,z)
  }
  // The local crest is a five-point star above two breaking waves.
  function crest(x,y,z,s,a=0){
    const face=(c,pts,k,f,h)=>{
      const sh=new T.Shape(pts.map(([u,v])=>new T.Vector2(s*k*u,s*k*v)))
      const g=new T.ExtrudeGeometry(sh,{depth:h*s,bevelEnabled:false}).translate(0,0,f*s)
      mesh(g,c,x,y,z,a)
    }
    const shield=[[-.53,.49],[-.25,.525],[0,.63],[.25,.525],[.53,.49],[.505,.06],[.46,-.13],[.38,-.31],[.215,-.47],[0,-.60],[-.215,-.47],[-.38,-.31],[-.46,-.13],[-.505,.06]]
    face(gold,shield,1,0,.052);face(navy,shield,.91,.052,.016);face(gold,shield,.816,.068,.013);face(blue,shield,.775,.081,.01)
    const star=Array.from({length:10},(_,i)=>[Math.sin(i*pi/5)*(i%2?.113:.267),.144+Math.cos(i*pi/5)*(i%2?.113:.267)])
    face(glow,star,1,.094,.038)
    const wave=[[-.354,-.108],[-.18,-.055],[.012,-.122],[.18,-.058],[.354,-.108],[.329,-.178],[.18,-.136],[0,-.205],[-.18,-.132],[-.33,-.176]]
    face(white,wave,1,.094,.019);face(azure,wave.map(([u,v])=>[u*.76,v-.124]),1,.094,.019)
  }
  function tree(x,y,z,h=4.3,i=1){
    cyl('#815e47',x,y+h*.345,z,h*.029,h*.69,8,h*.017)
    for(let k=0;k<6;k++){
      const a=k*2.4+i*1.25,w=h*(k===0?.303:.198+.04*Math.sin(k+i)),dx=Math.cos(a)*h*.18,dz=Math.sin(a)*h*.18
      const q=[x+(k?dx:0),y+h*(k?.67+.055*Math.cos(k*7):.88),z+(k?dz:0)]
      rod('#88654a',[x,y+.32*h,z],q,h*.018,6,.01)
      mesh(new T.DodecahedronGeometry(w,k?0:1).scale(1,.93,1.08),['#477961','#77995f','#82a672','#60926b','#94b075'][(k+i)%5],...q,a)
    }
  }
  function pot(x,y,z,s=1){
    cyl(white,x,y+.25*s,z,.197*s,.5*s,9,.28*s)
    cyl('#534533',x,y+.507*s,z,.246*s,.024,9)
    for(let i=0;i<9;i++){
      const a=i*2.4,h=(.44+i*.048)*s
      const g=new T.SphereGeometry(1,6,4).scale(.092*s,h/2,.04*s).rotateX(.7-i*.056)
      mesh(g,i%2?olive:'#82a85d',x+Math.sin(a)*.12*s,y+.47*s+h*.4,z+Math.cos(a)*.12*s,a)
    }
  }
  return {T,colors,pi,sides,layer,mesh,box,cyl,oval,rod,sign,frame,poly,perimeter,round,rim,crest,person,tree,pot}
}
if(typeof module!=='undefined')module.exports=policePrimitives;
