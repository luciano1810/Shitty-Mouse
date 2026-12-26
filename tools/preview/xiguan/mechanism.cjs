// Clockwork is drawn in city metres. Each moving part owns one group and a
// world-space pivot so the viewer can animate the same meshes as the GLB.
'use strict'
module.exports=function mechanism({T,layer,box,cyl,mesh,sign,beam,p}){
  const {ink,pine,gold,brass,light,wood}=p
  const iron='263b40',steel='93a7a0',bronze='95582b',honey='e4a349',shine='ffe099'
  const floor=26.6,pi=Math.PI,tau=2*pi
  const gearA=[222.27,30.26,91.35],gearB=[224.67,30.26,91.35],ratio=24/16
  const jam=[223.71,30.26,91.13],weight=[226.32,30.45,90.64],drop=3.02
  const bell=[219.27,32.87,91.32],hammer=[219.27,32.03,91.32],mouse=[222.9,floor,88.90]
  const sphere=(c,x,y,z,a,b=a,d=a,rz=0,ry=0)=>
    mesh(new T.SphereGeometry(1,14,10).scale(a,b,d),c,x,y,z,ry,rz)
  const axle=(c,x,y,z,r,len,n=20)=>
    mesh(new T.CylinderGeometry(r,r,len,n).rotateX(pi/2),c,x,y,z)
  const ring=(c,x,y,z,r,t,horizontal=false,n=36)=>
    mesh(new T.TorusGeometry(r,t,6,n),c,x,y,z,0,0,horizontal?pi/2:0)
  function plate(shape,c,x,y,z,depth,angle=0){
    const geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:8})
    mesh(geometry.translate(0,0,-depth/2),c,x,y,z,0,angle)
  }

  layer('machine')
  // A cast-iron bed carries the two rear bearings. The bell hangs between
  // the west standards, and the winding pulley is cantilevered to the east.
  for(const x of [217.96,220.60,225.78]){
    box(iron,x,floor+.15,92.04,.68,.30,1.55)
    box(brass,x,floor+.33,92.04,.54,.086,1.40)
    box(pine,x,30.14,92.31,.31,6.91,.42)
    box(gold,x,30.17,92.085,.055,6.49,.04)
    for(const y of [27.12,28.34,32.32,33.23]){
      box(ink,x,y,92.31,.41,.22,.51)
      axle(honey,x,y,92.037,.072,.09,6)
    }
    beam(pine,[x,32.56,92.3],[x,33.34,91.02],.18)
    box(ink,x,33.43,91.83,.37,.34,1.95)
    for(const k of [-1,1])axle(steel,x+k*.178,floor+.174,91.25,.055,.065,6)
  }
  box(ink,222.27,33.45,92.35,9.13,.39,.48)
  box(gold,222.27,33.60,92.085,9.12,.072,.05)
  box(pine,219.27,33.40,91.32,2.99,.38,.33)
  for(const k of [-1,1]){
    const x=219.27+k*.38
    box(iron,x,33.07,91.32,.14,.70,.25)
    axle(gold,x,32.87,91.32,.133,.37,8)
    beam(ink,[219.27+k*.47,33.3,92.3],[219.27+k*1.33,32.40,92.3],.15)
  }
  box(iron,223.19,30.26,92.32,5.39,.46,.49)
  for(const [x,y] of [gearA,gearB]){
    beam(pine,[x,30.24,92.3],[x-.74,28.26,92.3],.16)
    beam(pine,[x,30.24,92.3],[x+.74,28.26,92.3],.16)
    axle(bronze,x,y,92.05,.46,.42)
    axle(iron,x,y,91.94,.308,.64)
  }
  // Winding cabinet, oil cups and a scale along the fall of the weight.
  box(ink,223.17,28.23,92.21,5.52,.31,.61)
  box(wood,223.15,27.42,92.04,4.33,1.5,.99)
  for(const y of [26.74,28.12])box(bronze,223.15,y,92.03,4.61,.145,1.22)
  for(const x of [221.62,224.68]){
    box(ink,x,27.42,91.528,.86,1.06,.08)
    for(let i=0;i<6;i++)box(steel,x,27.07+i*.14,91.47,.63,.05,.05)
    cyl(honey,x,28.35,91.83,.142,.32,.18)
    cyl(brass,x,28.54,91.83,.10,.10)
  }
  box(gold,223.15,27.44,91.47,1.94,.79,.12)
  sign('西关站  ·  机械钟',223.15,27.53,91.397,1.81,.39,pi,ink,light)
  sign('严 禁 鼠 类 操 作',223.15,27.21,91.396,1.58,.19,pi,gold,ink)
  box(ink,226.43,29.78,92.35,.55,6.24,.15)
  for(let i=0;i<=24;i++){
    const w=i%4?.22:.42
    box(i%4?steel:gold,226.20+w/2,26.90+i*.24,92.25,w,.046,.049)
  }
  cyl(iron,weight[0],floor+.038,weight[2],.58,.076)
  cyl(bronze,weight[0],floor+.089,weight[2],.485,.026)
  const sheave=[225.64,32.87,90.64]
  box(pine,225.64,33.43,91.54,.29,.28,2.14)
  box(iron,225.64,33.10,90.92,.25,.78,.16)
  axle(iron,...sheave,.677,.22,32)
  ring(brass,...sheave,.606,.064)
  axle(gold,sheave[0],sheave[1],sheave[2]-.10,.21,.24,10)
  axle(iron,sheave[0],sheave[1],sheave[2]-.23,.115,.046,6)

  function gear(id,[x,y,z],count,phase,face,spokes){
    layer(id)
    // Same module, matched pitch radii. At rest a tooth of A faces a gap of B.
    const r=count*.06,base=r*Math.cos(pi/9),root=r-.129,tip=r+.103
    const inv=a=>Math.tan(a)-a
    const flank=radius=>pi/(2*count)+inv(pi/9)-inv(Math.acos(Math.min(1,base/radius)))-.004
    const wheel=new T.Shape()
    for(let i=0;i<count;i++){
      const a=phase+i*tau/count
      for(const s of [-1,1]){
        const samples=[root,Math.max(root,base),r,tip]
        if(s===1)samples.reverse()
        for(const radius of samples){
          const b=a+s*flank(radius)
          wheel[!i&&s===-1&&radius===root?'moveTo':'lineTo'](radius*Math.cos(b),radius*Math.sin(b))
        }
      }
    }
    wheel.closePath()
    const cut=new T.Path()
    cut.absarc(0,0,root-.135,0,tau,true)
    wheel.holes.push(cut)
    plate(wheel,face,x,y,z,.39)
    ring(shine,x,y,z-.19,root-.044,.024,false,48)
    ring(bronze,x,y,z-.19,root-.123,.021,false,48)
    for(let i=0;i<spokes;i++){
      const a=i*tau/spokes+phase,cs=Math.cos(a),sn=Math.sin(a)
      const reach=root-.085
      box(face,x+reach*.5*cs,y+reach*.5*sn,z,reach,.148,.244,0,a)
      box(bronze,x+reach*.5*cs,y+reach*.5*sn,z-.127,reach-.055,.038,.018,0,a)
      axle(iron,x+reach*cs,y+reach*sn,z-.20,.046,.045,6)
    }
    axle(bronze,x,y,z,.33,.58)
    axle(face,x,y,z-.23,.268,.23)
    axle(iron,x,y,z-.36,.143,.14,8)
    axle(shine,x,y,z-.44,.073,.03,6)
    if(id==='gearB'){
      axle(ink,x,y,90.787,.308,.35)
      ring(brass,x,y,90.55,.303,.04)
      axle(brass,x,y,90.559,.276,.079)
      axle(iron,x,y,90.50,.136,.099,6)
    }
  }
  gear('gearA',gearA,24,0,honey,8)
  gear('gearB',gearB,16,pi/16,'c38145',6)

  layer('rope')
  const cord='ad6a36'
  for(const [x,bottom] of [[224.96,gearB[1]],[weight[0],weight[1]+.84]]){
    cyl(cord,x,(bottom+sheave[1])/2,weight[2],.055,sheave[1]-bottom,.055,9)
    for(let y=bottom+.075;y<sheave[1];y+=.135)cyl('dfae66',x,y,weight[2],.059,.036,.059,8)
  }
  mesh(new T.TorusGeometry(.68,.055,7,24,pi),cord,...sheave)
  layer('weight')
  {
    const [x,y,z]=weight
    cyl(iron,x,y,z,.408,1.30,.408,24)
    for(const k of [-1,1]){
      cyl(gold,x,y+k*.58,z,.453,.185,.453,24)
      cyl(brass,x,y+k*.698,z,.372,.06,.372,24)
    }
    for(let i=0;i<12;i++){
      const a=i*tau/12
      cyl('53665f',x+.407*Math.sin(a),y,z+.407*Math.cos(a),.023,.92,.023,6)
    }
    ring(brass,x,y+.827,z,.127,.051,false,16)
    cyl(cord,x,y+.968,z,.089,.15)
    axle(bronze,x,y,z-.39,.256,.124)
    axle(gold,x,y,z-.464,.188,.047,8)
    axle(iron,x,y,z-.49,.088,.03,6)
  }

  layer('jam')
  // Open-ended wrench. The returned pivot is its open jaw at the tooth mesh.
  {
    const red='d93122',edge='ff7444',angle=.665,[x,y,z]=jam
    const jaw=new T.Shape()
    const contour=[[-.097,-1.26],[-.092,-.36],[-.28,-.15],[-.32,.123],
      [-.165,.283],[-.165,.022],[0,-.079],[.165,.022],[.165,.283],
      [.32,.123],[.28,-.15],[.092,-.36],[.097,-1.26]]
    for(const [i,[a,b]] of contour.entries())jaw[i?'lineTo':'moveTo'](a,b)
    jaw.closePath()
    plate(jaw,red,x,y,z,.173,angle)
    const xy=t=>[x+Math.sin(angle)*t,y-Math.cos(angle)*t]
    box(edge,...xy(.79),z-.093,.077,.72,.026,0,angle)
    ring(red,...xy(1.395),z,.159,.086,false,16)
    ring(edge,...xy(1.395),z-.059,.155,.024,false,16)
  }

  layer('bell')
  {
    const [x,y,z]=bell
    box(bronze,x,y,z,.91,.201,.27)
    ring(gold,x,y-.22,z,.259,.087,false,24)
    // Return the lip up the inside, leaving the mouth open around the clapper.
    const shape=[[1.22,-2.48],[1.21,-2.33],[1.07,-2.24],[.92,-2.04],
      [.79,-1.44],[.72,-.912],[.63,-.729],[.39,-.582],[.235,-.526],
      [.222,-.389],[.08,-.392],[.08,-.668],[.46,-.752],[.60,-.99],
      [.692,-1.49],[.829,-2.07],[.944,-2.29],[1.074,-2.48],[1.22,-2.48]]
    mesh(new T.LatheGeometry(shape.map(([r,h])=>new T.Vector2(r,h)),40),honey,x,y,z)
    for(const [r,h,t,c] of [[1.192,-2.45,.07,bronze],[1.206,-2.373,.051,shine],
      [.997,-2.122,.043,bronze],[.797,-1.45,.033,brass],[.754,-1.12,.04,shine],
      [.698,-.854,.037,bronze],[.263,-.55,.057,shine]])ring(c,x,y+h,z,r,t,true)
    for(let i=0;i<12;i++){
      const a=tau*i/12
      sphere(brass,x+.852*Math.sin(a),y-1.79,z+.852*Math.cos(a),.09,.136,.09)
    }
  }
  layer('hammer')
  {
    const [x,y,z]=hammer
    axle(ink,x,y,z,.121,.414,10)
    cyl(iron,x,y-1.04,z,.063,2.08)
    sphere(bronze,x,y-2.09,z,.276,.286,.276)
    cyl(gold,x,y-2.09,z,.287,.092)
    cyl(iron,x,y-2.36,z,.089,.222)
    ring(brass,x,y-2.57,z,.135,.041,false,16)
  }

  layer('mouse')
  {
    // Hooded fancy rat, raised snout, exposed pink feet and a curling tail.
    const [x,y,z]=mouse,coat='5c5862',cream='fff4dc',pink='ec9a88',nose='c76157'
    const tail=new T.CatmullRomCurve3([[x-.22,y+.23,z+.11],[x-.66,y+.105,z+.34],
      [x-1.22,y+.075,z+.23],[x-1.42,y+.071,z-.167],[x-1.25,y+.083,z-.405],
      [x-.91,y+.093,z-.49],[x-.83,y+.134,z-.621]].map(pt=>new T.Vector3(...pt)))
    mesh(new T.TubeGeometry(tail,22,.051,7,false),pink,0,0,0)
    sphere(cream,x-.074,y+.31,z+.07,.504,.316,.361,.12,.5)
    sphere(coat,x-.159,y+.453,z+.11,.379,.214,.265,.176,.55)
    sphere(coat,x+.23,y+.56,z-.171,.348,.321,.344)
    sphere(cream,x+.30,y+.474,z-.32,.271,.195,.261)
    sphere(cream,x+.334,y+.664,z-.46,.073,.154,.053,-.37,.37)
    for(const k of [-1,1]){
      const ex=x+.183+k*.263,ez=z-.107+k*.087
      sphere(coat,ex,y+.783,ez,.168,.19,.074,-k*.35,.21)
      sphere(pink,ex-.012,y+.789,ez-.041,.127,.147,.056,-k*.36,.21)
      const px=x+.312+k*.161,pz=z-.452+k*.051
      sphere('221f28',px,y+.611,pz,.069,.077,.069)
      sphere('ffffff',px+.009,y+.64,pz-.059,.022)
      sphere(pink,x-.18+k*.151,y+.074,z-.016+k*.193,.162,.07,.094,.01,.47)
      sphere(pink,x+.309+k*.119,y+.103,z-.223+k*.076,.081,.103,.114,-k*.29)
      for(let i=-1;i<=1;i++)beam(steel,[x+.352+k*.088,y+.46+i*.024,z-.559+k*.038],
        [x+.338+k*.426,y+.483+i*.072,z-.65+k*.111],.009)
    }
    sphere(nose,x+.38,y+.504,z-.564,.074,.054,.058)
  }
  return {gearA,gearB,ratio,weight,drop,jam,bell,hammer,mouse}
}
