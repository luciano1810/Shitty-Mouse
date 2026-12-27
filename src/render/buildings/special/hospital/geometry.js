// Shared geometry operations for the native batches and the offline GLB.
function hospitalGeometry(T,plan,mesh,write,fastBox){
 const {path,C}=plan,pi=Math.PI
 const box=fastBox||((c,x,y,z,w,h,d,a=0)=>mesh(c,new T.BoxGeometry(w,h,d),x,y,z,a))
 const cyl=(c,x,y,z,r,h,n=16,rb=r)=>mesh(c,new T.CylinderGeometry(r,rb,h,n),x,y,z)
 const orb=(c,x,y,z,w,h,d=w,n=0,a=0)=>mesh(c,new T.DodecahedronGeometry(1,n).scale(w,h,d),x,y,z,a)
 const line=(c,a,b,r,n=7)=>{
  const p=new T.Vector3(...a),q=new T.Vector3(...b),v=q.clone().sub(p)
  if(v.length()<1e-6)return
  const g=new T.CylinderGeometry(r,r,v.length(),n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()))
  mesh(c,g,...p.lerp(q,.5).toArray())
 }
 const segment=(c,a,b,y,h,d)=>box(c,(a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1]),h,d,Math.atan2(a[1]-b[1],b[0]-a[0]))
 function label(s,x,y,z,w,h,a=pi,fg=C.white,bg='',weight=700){
  write(s,x,y,z,w,h,a,fg,bg,weight)
 }
 function ring(c,x,y,z,r,t,h,n=64,start=0,len=2*pi){
  const g=new T.LatheGeometry([[r-t/2,-h/2],[r-t/2,h/2],[r+t/2,h/2],[r+t/2,-h/2],[r-t/2,-h/2]].map(p=>new T.Vector2(...p)),n,start,len)
  mesh(c,g,x,y,z)
 }
 // Closed rounded rectangle, with a fixed corner resolution and equal numbers of samples on opposite sides.
 function solid(c,p,y,h,hole){
  const shape=new T.Shape(p.map(([x,z])=>new T.Vector2(x,-z)))
  if(hole)for(const cut of (Array.isArray(hole[0][0])?hole:[hole]))shape.holes.push(new T.Path(cut.map(([x,z])=>new T.Vector2(x,-z))))
  mesh(c,new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}).rotateX(-pi/2),0,y-h/2,0)
 }
 const slab=(c,x,y,z,w,h,d,r=.15,n=8)=>solid(c,path([x,z,w,d,Math.min(w/2-.001,d/2-.001,r)],0,n,1),y,h)
 function surface(c,verts,indices){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  g.setIndex(indices)
  mesh(c,g)
 }
 // Sweep the section from outer bottom to outer top, then inward. Separate faces keep crisp edges.
 function band(c,rect,lo,hi,inset=0,width=.09,omit=null){
  const outer=path(rect,inset),inner=path(rect,inset+width),l=outer.length
  const heights=(val,p)=>typeof val==='function'?val(...p):val
  const edge=(p,v,i)=>[p[i][0],heights(v,outer[i]),p[i][1]]
  const points=[outer.map((p,i)=>edge(outer,lo,i)),outer.map((p,i)=>edge(outer,hi,i)),
   inner.map((p,i)=>edge(inner,hi,i)),inner.map((p,i)=>edge(inner,lo,i))]
  for(let k=0;k<4;k++){
   const v=[],idx=[]
   for(let i=0;i<l;i++){
    v.push(...points[k][i],...points[(k+1)%4][i])
    if(omit&&omit(outer[i],outer[(i+1)%l]))continue
    const j=2*((i+1)%l)
    idx.push(i*2,i*2+1,j,j,i*2+1,j+1)
   }
   surface(c,v,idx)
  }
 }
 function inset([x,z,w,d,r],m){return [x,z,w-2*m,d-2*m,r-m]}
 function cross(x,y,z,r,c=C.white,a=pi){
  for(const [w,h] of [[1,.324],[.324,1]])box(c,x,y,z,r*w,r*h,.066,a)
 }
 return {T,C,pi,mesh,box,cyl,orb,line,segment,sign:label,ring,solid,slab,surface,band,path,inset,cross}
}
if(typeof module!=='undefined')module.exports=hospitalGeometry
