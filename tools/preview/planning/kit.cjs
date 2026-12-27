// Layered studio model in metres, exported once to glTF and embedded in the viewer.
const T=require('../../../vendor/three.min.js')
function kit(){
  const groups=new Map(),labels=[]
  let key
  const layer=name=>{key=name;if(!groups.has(name))groups.set(name,new Map())}
  const colors={ink:0x183944,ivory:0xf7f1dc,oak:0xbb7749,bronze:0xdda45b,teal:0x177972,sea:0x236275,
    red:0xe7653c,plant:0x52816a,light:0xffda8e,glass:0x27627a,clear:0x72b3ba,steel:0x779297}
  function batch(c){
    const m=groups.get(key)
    if(!m.has(c))m.set(c,{p:[],n:[],i:[]})
    return m.get(c)
  }
  function mesh(c,g,x=0,y=0,z=0,yaw=0){
    if(!g.attributes.normal)g.computeVertexNormals()
    if(yaw)g.rotateY(yaw)
    if(x||y||z)g.translate(x,y,z)
    const {p,n,i}=batch(c),offset=p.length/3
    for(const f of g.attributes.position.array)p.push(f)
    for(const f of g.attributes.normal.array)n.push(f)
    if(g.index)for(const j of g.index.array)i.push(j+offset)
    else for(let j=0;j<g.attributes.position.count;j++)i.push(offset+j)
  }
  function face(c,a,b,r,s){
    const {p,n,i}=batch(c),m=p.length/3,A=new T.Vector3(...a)
    const normal=new T.Vector3(...b).sub(A).cross(new T.Vector3(...s).sub(A)).normalize().toArray()
    for(const v of [a,b,r,s]){p.push(...v);n.push(...normal)}
    i.push(m,m+1,m+2,m,m+2,m+3)
  }
  const box=(c,x,y,z,w,h,d,a=0)=>mesh(c,new T.BoxGeometry(w,h,d),x,y,z,a)
  const cyl=(c,x,y,z,r,h,steps=12)=>mesh(c,new T.CylinderGeometry(r,r,h,steps),x,y,z)
  const orb=(c,x,y,z,r,h=r,d=r)=>mesh(c,new T.DodecahedronGeometry(1).scale(r,h,d),x,y,z,x*4)
  function rod(c,a,b,r){
    const v=new T.Vector3(...a),u=new T.Vector3(...b),dir=u.clone().sub(v)
    const g=new T.CylinderGeometry(r,r,dir.length(),7)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()))
    mesh(c,g,...v.lerp(u,.5).toArray())
  }
  function sign(text,x,y,z,w,h,yaw=0,color=0xfff1c6){
    labels.push({key,text,x,y,z,w,h,yaw,color})
  }
  const {ink,bronze,ivory,plant,oak}=colors
  function tree(x,y,z,h){
    cyl(oak,x,y+h*.3,z,.038*h,h*.6,8)
    for(const s of [-1,1]){
      rod(oak,[x,y+h*.34,z],[x+s*h*.16,y+h*.63,z+s*.08*h],h*.022)
      orb(s===1?plant:0x81a869,x+s*.14*h,y+h*.645,z+s*.06*h,h*.212,h*.27,h*.21)
    }
    orb(0x97b970,x,y+h*.824,z-.081*h,h*.218,h*.23,h*.23)
  }
  function person(x,y,z,a,c,scale=1){
    const t=Math.sin(a),u=Math.cos(a),skin=0xc58e6c
    const pt=(i,j,k)=>[x+(u*i+t*k)*scale,y+j*scale,z+(u*k-t*i)*scale]
    for(const s of [-1,1]){
      rod(ink,pt(s*.092,.77,0),pt(s*.128,.06,.099*s),.073*scale)
      rod(0x483b37,pt(s*.128,.077,.099*s-.043),pt(s*.128,.077,.099*s+.124),.077*scale)
      rod(c,pt(s*.141,1.285,0),pt(s*.238,1,-s*.057),.078*scale)
      rod(skin,pt(s*.238,1,-s*.057),pt(s*.249,.873,.169),.06*scale)
    }
    mesh(c,new T.CylinderGeometry(.205,.17,.645,8).scale(1,.99,.78).scale(scale,scale,scale),...pt(0,1.035,0),a)
    orb(skin,...pt(0,1.531,.018),.137*scale,.2*scale,.146*scale)
    orb(0x3b3733,...pt(0,1.608,-.045),.153*scale,.144*scale,.149*scale)
  }
  function bench(x,y,z,w){
    for(const s of [-1,1])box(ink,x+s*w*.38,y+.23,z,.075,.46,.47)
    for(let j=-2;j<=2;j++)box(j%2?oak:bronze,x,y+.465,z+j*.118,w,.085,.104)
  }
  function exportGLB(){
    const doc={asset:{version:'2.0',generator:'Tide Bay | City Planning Gallery'},scene:0,
      scenes:[{name:'潮湾市规划展览馆',nodes:[]}],nodes:[],meshes:[],materials:[],bufferViews:[],accessors:[]}
    const parts=[],materials=new Map()
    let len=0
    function array(a,indices,positions=false){
      const data=Buffer.from((indices?new Uint32Array(a):new Float32Array(a)).buffer)
      const view=doc.bufferViews.push({buffer:0,byteOffset:len,byteLength:data.length,target:indices?34963:34962})-1
      len+=data.length;parts.push(data)
      const rec={bufferView:view,componentType:indices?5125:5126,count:indices?a.length:a.length/3,type:indices?'SCALAR':'VEC3'}
      if(positions){
        rec.min=[Infinity,Infinity,Infinity];rec.max=[-Infinity,-Infinity,-Infinity]
        a.forEach((f,i)=>{
          if(!Number.isFinite(f))throw Error('Invalid vertex '+f)
          const j=i%3
          rec.min[j]=Math.min(rec.min[j],Math.fround(f));rec.max[j]=Math.max(rec.max[j],Math.fround(f))
        })
      }
      return doc.accessors.push(rec)-1
    }
    for(const [name,m] of groups){
      const primitives=[]
      for(const [c,{p,n,i}] of m){
        if(!materials.has(c)){
          const alpha=c===colors.clear?.28:c===colors.glass?.62:1
          const color=new T.Color(c).convertSRGBToLinear().toArray()
          const mat={name:'#'+c.toString(16).padStart(6,'0'),doubleSided:true,
            pbrMetallicRoughness:{baseColorFactor:[...color,alpha],metallicFactor:c===bronze?.3:0,roughnessFactor:alpha<1?.18:.72}}
          if(alpha<1)mat.alphaMode='BLEND'
          if([colors.light,0xffdd95,0x6ad4cc].includes(c))mat.emissiveFactor=color.map(v=>v*.33)
          materials.set(c,doc.materials.push(mat)-1)
        }
        primitives.push({attributes:{POSITION:array(p,false,true),NORMAL:array(n,false)},indices:array(i,true),material:materials.get(c)})
      }
      if(!primitives.length)continue
      const node=doc.nodes.push({name,mesh:doc.meshes.push({name,primitives})-1})-1
      doc.scenes[0].nodes.push(node)
    }
    doc.buffers=[{byteLength:len}]
    const json=Buffer.from(JSON.stringify(doc)),chunk=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
    const words=(...a)=>Buffer.from(new Uint32Array(a).buffer)
    return Buffer.concat([words(0x46546c67,2,28+chunk.length+len,chunk.length,0x4e4f534a),chunk,words(len,0x004e4942),...parts])
  }
  return {T,colors,layer,mesh,face,box,cyl,orb,rod,sign,labels,tree,person,bench,exportGLB}
}
module.exports=kit
