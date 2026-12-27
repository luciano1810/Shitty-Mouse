const build=require('../../../src/render/buildings/special/police/envelope.js')
const police=require('../../../src/worldgen/buildings/special/police/definition.js')
const letters=require('../../../src/render/buildings/special/police/lettering.js')
module.exports=({roads})=>{
  const kit=require('./kit.cjs')
  build({...kit,...require('./vehicles.cjs')},police,letters)
  const {drive,cx,cz}=police,{points,width}=roads.find(r=>r.id===drive.road)
  // 同一段接坡，预览道路以中心线折点建模，用相邻两段的平均法向求北缘。
  const north=points.map(([x,z],i)=>{
    const a=points[i-1]||points[i],b=points[i+1]||points[i],dx=b[0]-a[0],dz=b[1]-a[1]
    const s=width*.5/Math.hypot(dx,dz)
    return {x:x+dz*s,z:z-dx*s}
  })
  kit.layer('yard')
  for(let i=1;i<north.length;i++){
    const ramp=drive.span(north[i-1],north[i],.063)
    if(!ramp)continue
    const g=new kit.T.BufferGeometry()
    g.setAttribute('position',new kit.T.Float32BufferAttribute(ramp.flatMap(([x,y,z])=>[x-cx,y,z-cz]),3))
    g.setIndex([0,1,2,0,2,3])
    kit.mesh(g,'#899596')
  }
}
