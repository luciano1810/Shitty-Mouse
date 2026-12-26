// Sand-table coordinates are the same metres as the rail and building plans.
module.exports=function site({T,city,layer,box,cyl,mesh,sign,tree,person}){
  layer('site')
  const edge=[[190,63],[260,63],[262,65],[262,133],[260,135],[190,135],[188,133],[188,65]]
  function sheet(points,color,y,thickness=0){
    if(points.length<3)return
    const s=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
    const g=thickness?new T.ExtrudeGeometry(s,{depth:thickness,bevelEnabled:false}):new T.ShapeGeometry(s)
    mesh(g.rotateX(-Math.PI/2),color,0,y-thickness,0)
  }
  sheet(edge,'986f53',-1.32,.23)
  sheet(edge,'cd9f70',-.52,.8)
  sheet(edge,'f1d8b2',-.44,.08)
  sheet(edge,'dfd4c0',0,.44)

  // Keep the narrow bend of 绸缎街 at the edge of the board. Slice the two
  // pavement ribbons at the crossings so there is no curb through a junction.
  function clip(polygon,distance){
    const out=[]
    for(let i=0;i<polygon.length;i++){
      const a=polygon[i],b=polygon[(i+1)%polygon.length],u=distance(a),v=distance(b)
      if(u>=0)out.push(a)
      if((u<0)!==(v<0))out.push(a.map((x,k)=>x+(b[k]-x)*u/(u-v)))
    }
    return out
  }
  const planes=edge.map(([x,z],i)=>{
    const [u,v]=edge[(i+1)%edge.length]
    return ([a,b])=>(u-x)*(b-z)-(v-z)*(a-x)
  })
  const middle=city.roads.find(r=>r.id==='st-west-ns'),cx=middle.points[0].x
  const streets=city.roads.filter(r=>['seam-h-56','seam-h-73','seam-h-90','st-north-ew'].includes(r.id))
  const junctions=streets.map(r=>({
    road:r,z:city.intersections.find(j=>j.roads.includes(r.id)&&j.roads.includes(middle.id)).z
  })).sort((a,b)=>a.z-b.z)
  const halves=[[([x])=>cx-middle.width/2-x],[([x])=>x-cx-middle.width/2]]
  const blocks=junctions.slice(1).map(({road,z},i)=>{
    const prev=junctions[i]
    return [([,v])=>v-prev.z-prev.road.width/2-.05,([,v])=>z-road.width/2-v-.05]
  })
  for(const road of [middle,...streets]){
    const vertical=road===middle,half=road.width/2
    const p=road.points
    for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
      if(b.x<184||a.x>266||len<.01)continue
      const offset=(q,d)=>[q.x-d*dz/len,q.z+d*dx/len]
      function strip(l,r,color,y,parts=[[]]){
        const band=[offset(a,l),offset(b,l),offset(b,r),offset(a,r)]
        const cut=planes.reduce(clip,band)
        for(const cuts of parts)sheet(cuts.reduce(clip,cut),color,y)
      }
      strip(-half,half,'8c948f',vertical?.042:.035)
      for(const side of [-1,1]){
        const v=half*side,parts=vertical?blocks:halves
        strip(v,v+side*(road.sidewalk+road.verge),'ece3d3',vertical?.066:.06,parts)
        strip(v,v+side*.17,'fff3de',vertical?.078:.075,parts)
      }
    }
  }
  const paint='fff4dc'
  for(const {road,z} of junctions){
    if(z>65)for(const s of [-1,1])for(let j=.38;j<road.width-.22;j+=.51){
      const line=z-road.width/2+j
      if(line<134.8)box(paint,cx+s*4.4,.052,line,2.34,.014,.27)
    }
    for(const s of [-1,1]){
      const at=z+s*(road.width/2+1.65)
      if(at<64||at>134)continue
      for(let j=-4;j<=4;j++)box(paint,cx+j*.51,.053,at,.27,.012,2.34)
      box(paint,cx+s*1.22,.053,at+1.84*s,2.12,.012,.15)
    }
  }
  for(let z=69;z<131;z+=3.55){
    if(junctions.every(j=>Math.abs(z-j.z)>5.6)&&Math.abs(z-120)>4)
      box('f2cf90',cx,.055,z,.105,.012,1.72)
  }
  for(const [name,x,z,angle] of [['油 坊 街',199,76.7,Math.PI],['南 门 街',250,95,Math.PI],
    ['中 街',cx,120,Math.PI/2],['榕 树 街',203,133.65,Math.PI]])
    sign(name,x,.072,z,5,1.28,angle,'8c948f',paint,true)

  layer('context')
  // Muted, height-compressed edge buildings. The converted western shop
  // (0638) and its new frontage are supplied by the architecture layer.
  const walls=['ded8c8','e9dece','d4d2c3','e2d5bc']
  const roof='c6bbab',trim='f7edd8',shade='9aa8a0'
  for(const lot of city.allBuildings){
    if(lot.id==='infill-0638')continue
    const x0=Math.max(188.15,lot.x0),x1=Math.min(261.85,lot.x0+lot.w)
    const z0=Math.max(65.15,lot.y0),z1=Math.min(132.85,lot.y0+lot.d)
    const w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2
    if(w<3||d<3)continue
    const h=lot.height>7?5.65:3.16
    box(walls[lot.x0%4],x,h/2,z,w,h,d)
    box(trim,x,h+.09,z,w+.22,.18,d+.22)
    box(roof,x,h+.205,z,w-.6,.065,d-.6)
    box(trim,x+w*.18,h+.57,z,2.9,.72,2.45)
    box('d0c7b9',x+w*.18,h+.98,z,3.04,.1,2.59)
    for(const n of [-1,1])cyl(shade,x-w*.27,h+.49,z+n*.73,.42,.5)
    for(let i=x0+1.25;i<x1-.72;i+=2.28){
      box(shade,i,1.36,z0,1.65,2.04,.045)
      box(trim,i,1.36,z0-.04,.09,2.09,.08)
      if(h>4)box(shade,i,4.18,z0,1.24,1.35,.045)
    }
    box(trim,x,2.55,z0-.26,w,.15,.76)
    if(x0>240){
      for(let j=z0+1.4;j<z1-.6;j+=2.48){
        box(shade,x0,1.39,j,.06,2.06,1.78)
        if(h>4)box(shade,x0,4.2,j,.06,1.25,1.35)
      }
      box(trim,x0-.32,2.55,z,.8,.15,d)
    }
  }

  const wood='b08359',leaf='8da177',moss='b2bc88'
  function grove(x,z,w,d,trees){
    box('e9d8b9',x,.145,z,w,.29,d)
    box(moss,x,.31,z,w-.28,.09,d-.28)
    for(const [u,v,h] of trees)tree(x+u,.35,z+v,h)
    const count=Math.floor(Math.max(w,d)/1.47)
    for(let j=0;j<count;j++){
      const t=(j+.5)/count-.5
      cyl(j%2?leaf:'a4b674',x+(w>d?t*w:-w*.26),.5,z+(w>d?d*.22:t*d),.59,.45,.49,9)
    }
  }
  grove(226,70.4,8,3.9,[[-2.6,-.5,2.82],[2.3,-.5,3.62]])
  grove(247,86,4.2,7.4,[[.5,-2,4.3],[.55,1.9,3.6]])
  grove(193.1,115,8.4,2,[[-2.8,-.15,3.6],[2.9,-.15,3.35]])
  grove(224,120.45,3.65,2.56,[[.8,0,3.4]])
  grove(241.35,128.2,4,2.65,[[1.1,0,3.2]])
  grove(253.5,70.4,2.52,6.65,[[.28,-2.02,3.65],[.28,1.82,3.14]])

  // Canvas shades and produce crates on the actual market plots. Low open
  // counters on the north edge preserve views across the forecourt.
  function stall(x,z,color,canopy){
    box(wood,x,.45,z,2.46,.9,.96)
    box(color,x,.64,z-.49,2.44,.36,.04)
    box('f6e6c9',x,.92,z,2.62,.1,1.06)
    for(let i=-1;i<=1;i++){
      box('c99762',x+i*.78,1.025,z,.72,.125,.81)
      for(const s of [-1,1])cyl(['759564','d78056','eab34e'][i+1],x+i*.78+s*.16,1.135,z,.175,.18,.105,7)
    }
    if(!canopy)return
    for(const s of [-1,1])cyl(wood,x+1.14*s,1.24,z+.27,.052,2.48)
    for(let i=-3;i<=3;i++){
      const fabric=i%2?color:'fff0d2'
      box(fabric,x+i*.42,2.42,z,.423,.083,2,0,0,-.16)
      box(fabric,x+i*.42,2.17,z-.97,.423,.22,.06)
    }
  }
  stall(198.65,70.85,'b95c43',false)
  stall(202,70.85,'84a98f',false)
  stall(207.45,120,'639388',true)
  stall(207.45,125.5,'cf805f',true)
  stall(245.7,69.85,'d29455',true)
  stall(249,69.85,'73978a',true)
  stall(247.65,123.5,'759988',true)
  for(const [x,z] of [[192.3,88],[208.6,70.3],[257,101.8],[224.2,126.3]]){
    cyl(wood,x,.46,z,.087,.9)
    cyl('f9ebcd',x,.92,z,.69,.11)
    for(const side of [-1,1])cyl('c09063',x+side*1.07,.28,z,.32,.56)
    cyl(wood,x,1.68,z,.044,1.48)
    cyl('e6ba75',x,2.43,z,1.35,.45,.13,10)
  }
  for(const [x,z,c] of [[191.1,85.8,wood],[199,69.4,'728f81'],[207.7,73.7,'bd7054'],
    [206.7,118.55,'658885'],[209.14,124.5,'897452'],[246.2,68.6,'a28362'],
    [246,90.5,'708b7b'],[249.25,116.65,'984e39'],[221.7,127.2,'799287']])
    person(x,.05,z,c,x*.75)
}
