'use strict'
const T=THREE,$=s=>document.querySelector(s),frame=$('#frame'),clean=new URLSearchParams(location.search).has('clean')
if(clean)document.body.className='clean'
T.ColorManagement.legacyMode=false
const {survey,labels}=data
const views={
 home:['01','新馆全景','从南港大道看新馆','四道浅色檐带沿转角起伏，曲线取自地形图上的等高线。馆名设在三层，越过高架护栏也能辨认。',[0,5.56,.35,.62,.32,26.97,33]],
 map:['02','迁址总图','南港大道两侧','新馆南门与旧馆北门隔路相望。旧址 342 平方米整块交给中央医院预留，东侧两米通道保持畅通。'],
 entry:['03','南门街景','檐下的入口','从 12 路规划展览馆站向东步行，沿北侧人行道抵达南门。门楣下有第二块馆名牌。',[-.44,2.28,5.88,-.42,-.072,8.89,50]],
 split:['04','分层剖视','四层展厅，一条参观路线','从南门进入，向西乘电梯或向东走楼梯。上楼后先看全城，再走近桥梁和街区。',[0,13.65,0,.585,.497,36.44,24]],
 f0:['1F','港湾开埠','码头旁的骑楼街','从咨询台往里走，码头、客轮和临水骑楼在同一张展台上。北侧是存包柜和资料架。',[0,.63,0,.26,.862,17.4,35],[.5,1.11,-4.02,.255,.455,4.42,39]],
 f1:['2F','潮湾全景','在沙盘上找自己的位置','按游戏里的海岸、道路与各栋建筑的位置排布。金色细塔是中央电视塔，镜湖南面的橙色小楼就是新馆。',[0,3.995,0,.25,.907,17.95,35],[0,3.97,2,.199,.79,5.54,31]],
 f2:['3F','轨道与桥梁','从桥面看到斜拉索','一列市郊列车穿行于双塔之间。沿展台绕行一周，可以看清斜拉索、桥台和轨道的关系。',[0,7.04,0,-.29,.828,17.85,36],[0,7.651,2,.32,.151,6.54,34]],
 f3:['4F','未来街区','把街区摆上工作台','两岸住宅围绕一条水街展开。桥面连着步行道，屋顶留给花园。北窗前安排了两组设计工位。',[0,10.46,0,.25,.877,17.78,34],[0,10.64,1.48,.56,.501,4.92,34]],
 garden:['RF','屋顶花园','保留旧馆的四座花岛','沿用旧馆的十字木步道，花岛之间布置座椅。从花园向南看，旧址和中央医院就在高架对面。',[0,11.48,0,-.603,.81,20.37,34]]
}
let current='home',night=false,closeup=false,old=false,zoom=1,az=0,el=0,scene,camera,renderer,key,sky,fill,ground
const groups={},materials=[],texts=[],pointers=new Map()
let pose,dirty=false
function renderMap(){
  const {before,hospital,hall,shop,shopBefore,bus,station,blocks,roads,court}=survey
  const ink='#193e43',sea='#106c6c',chalk='#fffcf0',gold='#d3713d'
  let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="646 486 114 93" font-family="Avenir Next,PingFang SC,sans-serif" role="img" aria-label="镜湖展览馆迁址平面图">'
  const rect=(x,z,w,d,c,r=.19,extra='')=>{s+='<rect x="'+x+'" y="'+z+'" width="'+w+'" height="'+d+'" rx="'+r+'" fill="'+c+'" '+extra+'/>'}
  const text=(x,z,t,c=ink,size=1.65,weight=600)=>{s+='<text text-anchor="middle" x="'+x+'" y="'+z+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+c+'">'+t+'</text>'}
  const line=(coords,c,w,dash='')=>{s+='<polyline points="'+coords+'" fill="none" stroke-linejoin="round" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'"/>'}
  const label=(b,t,c)=>text(b.x+b.w/2,b.z+b.d/2+.55,t,c||'#546b69',1.47,500)
  rect(646,486,114,93,'#f0eee5')
  for(const r of roads)if(!r.deck)line(r.points.join(' '),'#e5e2d5',r.width+(r.sidewalk||1)*2)
  for(const r of roads)if(!r.deck)line(r.points.join(' '),'#fdfcf6',r.width)
  for(const r of roads)if(r.deck)line(r.points.join(' '),'#adbcb8',r.width*.95)
  for(const r of roads)if(r.deck)line(r.points.join(' '),'#fdfcf6',.157,'2 1')
  for(const b of blocks){
    rect(b.x,b.z,b.w,b.d,'#d3d9cf')
    if(b.x<650||b.z<489||b.z+b.d>574||b.x+b.w>759)continue
    label(b,b.name.replace('镜湖街屋 ','街屋 '))
  }
  rect(court.x,court.z,court.w,court.d,'#aac9b5')
  text(court.x+court.w/2,court.z+court.d/2+.5,'篮球场',ink,1.48)
  const tag=(b,c,t,n)=>{
    rect(b.x,b.z,b.w,b.d,c,.28)
    const x=b.x+b.w/2,z=b.z+b.d/2
    text(x,z-.36,t,chalk,b.w>14?1.98:1.66,650)
    text(x,z+2.02,n,chalk,1.45,480)
    const [ex,ez]=b.door
    rect(ex-.62,ez-.5,1.24,1,c,0)
  }
  tag(hospital,'#4f8c82','中央医院','24 × 26 m')
  if(old)tag(before,sea,'规划展览馆','旧馆  ·  2 F')
  else{
    s+='<defs><pattern id="lines" patternUnits="userSpaceOnUse" width="1.46" height="1.46" patternTransform="rotate(36)"><rect width=".21" height="1.46" fill="#c7714f" opacity=".57"/></pattern></defs>'
    rect(before.x,before.z,before.w,before.d,'#f3d8bd')
    rect(before.x,before.z,before.w,before.d,'url(#lines)',.1,'stroke="#c36539" stroke-width=".24"')
    rect(696.61,548.11,16.76,8.24,'#f7e8cd')
    text(705,551.3,'医院预留用地','#913e21',2.04)
    text(705,554.41,'旧馆原址   342 m²','#913e21',1.49)
    tag(hall,sea,'规划展览馆','新馆  ·  4 F')
    line('704.5,542.7 704.5,539.8 710.5,533.64 710.5,531.25',gold,.55,'1.12 .53')
    line('709.45,532.95 710.5,531.23 711.55,532.95',gold,.494)
    text(704.66,564.82,'东侧留出 2 m 通道',ink,1.39,500)
  }
  tag(old?shopBefore:shop,'#916447','街屋 517','茶铺  /  披萨')
  rect(station.x-1.17,station.y-1.17,2.34,2.34,ink,.41)
  text(station.x,station.y+.582,'M',chalk,1.56)
  text(station.x,station.y+3.513,'镜湖站',ink,1.46)
  for(const stop of bus){
    rect(stop.x-1.275,stop.z-.856,2.55,1.712,ink,.352)
    text(stop.x,stop.z+.492,'12',chalk,1.234)
  }
  rect(654,534.51,44.56,3.77,'#adbcb8')
  text(676,537.054,'南 港 大 道    /    南 港 高 架',ink,2.01)
  text(677.72,501.99,'天文台路',ink,1.47)
  rect(647.2,487.12,28.26,5.77,ink,.21)
  text(661.31,490.84,old?'迁址前  /  南侧旧馆':'迁址后  /  北侧新馆',chalk,1.892)
  rect(751.38,487.21,6.7,10.68,chalk)
  text(754.73,490.17,'N',ink,2.17)
  s+='<path d="M754.73 491.33L752.91 496.8L754.73 495.73L756.58 496.8Z" fill="'+ink+'"/>'
  rect(646,571.29,114,7.71,'#edf0e8',0)
  rect(649,575.04,10,.34,ink,0)
  for(let i=0;i<=2;i++)rect(649+i*5,574.31,.16,1.07,ink,0)
  text(662.12,575.64,'10 m',ink,1.332)
  text(707,575.82,'12 路站点沿用原位     ·     镜湖区     /     潮湾市',ink,1.508,500)
  $('#map').innerHTML=s+'</svg>'
}
function draw(){
  dirty=false
  if(!renderer||current==='map')return
  const [x,y,z,,,span,fov]=pose
  const sk=frame.clientWidth/frame.clientHeight
  let ratio=sk
  if(!clean)ratio=sk/(innerWidth<=820?1.35:1.07)
  const tall=Math.max(1,(current==='split' ? .87 : 1.32)/ratio)
  camera.fov=fov;camera.aspect=sk
  const h=span*tall*(clean?1:innerWidth<=820?1.24:1.14)/zoom
  const r=h/(2*Math.tan(fov*Math.PI/360)),dy=clean?0:h*(innerWidth<=820?.062:.023)
  const center=new T.Vector3(x,y,z)
  camera.position.set(x+Math.sin(az)*Math.cos(el)*r,y+Math.sin(el)*r,z+Math.cos(az)*Math.cos(el)*r)
  scene.fog.near=r+span*(closeup?2.7:.63)
  scene.fog.far=r+span*(closeup?4.6:1.69)
  camera.lookAt(center)
  const up=new T.Vector3(0,1,0).applyQuaternion(camera.quaternion).multiplyScalar(-dy)
  camera.position.add(up)
  camera.updateProjectionMatrix()
  renderer.render(scene,camera)
}
function repaint(){if(!dirty){dirty=true;requestAnimationFrame(draw)}}
function resize(){
  if(!renderer)return
  renderer.setSize(frame.clientWidth,frame.clientHeight,false)
  repaint()
}
function setView(name,opts={}){
  if(!Object.hasOwn(views,name))return
  const map=name==='map',v=views[name],floor=/^f/.test(name)
  current=name;closeup=!!(v[5]&&opts.near);old=!!opts.old;night=!!opts.night&&!map
  zoom=1;pose=closeup?v[5]:v[4]
  if(pose){az=pose[3];el=pose[4]}
  frame.classList.toggle('night',night)
  for(const b of document.querySelectorAll('nav button')){
    const active=b.dataset.view===name;b.classList.toggle('on',active);b.setAttribute('aria-pressed',active)
  }
  $('#night').hidden=map;$('#night').setAttribute('aria-pressed',night)
  $('#night').textContent=night?'日景':'夜景'
  $('#before').hidden=!map;$('#before').textContent=old?'迁址后':'迁址前'
  $('#near').hidden=!v[5];$('#near').textContent=closeup?'看整层':'看展台'
  $('.tip').hidden=map;$('.credit').hidden=map
  $('#map').hidden=!map;renderer.domElement.hidden=map
  $('#caption h2').textContent=old?'迁址前的街区':v[2]
  $('#caption p').textContent=old?'旧馆在中央医院西侧。街屋 517 原在路北，迁至博物馆街以西后，保留山海茶铺和红砖披萨。':v[3]
  if(map){renderMap();return}
  const split=name==='split'
  for(const [key,group] of Object.entries(groups)){
    const num=key==='roof'?4:Number(key.slice(-1))
    const section=key.startsWith('floor')||key.startsWith('people')||key==='roof'
    if(floor)group.visible=key==='floor'+name[1]||(!closeup&&key==='people'+name[1])
    else if(split)group.visible=section
    else group.visible=key!=='pavement'||name!=='garden'
    group.position.y=split?num*3.41||0:0
  }
  sky.intensity=night ? .64 : .76
  sky.color.setHex(night?0x86bafa:0xf3f9ff);sky.groundColor.setHex(night?0x3e4a76:0xe3ceb9)
  key.intensity=night ? .61 : .96;key.color.setHex(night?0x89b8ff:0xfff5df)
  fill.intensity=night ? .3 : .19
  for(const {mat,emissive,c} of materials){
    mat.emissiveIntensity=night ? (emissive ? 1.51 : c===0x27627a ? .33 : 0) : emissive ? .17 : 0
    mat.opacity=mat.transparent&&night?mat.userData.base*.77:mat.userData.base
  }
  for(const t of texts)t.material.color.setScalar(night?1:.96)
  for(const p of scene.children)if(p.isPointLight)p.intensity=night?1.64:0
  ground.position.y=split?-.65:floor?survey.floors[+name[1]].height-.178:-.676
  ground.material.color.setHex(night?0x1b2e3c:0xd7dbd7)
  scene.fog.color.setHex(night?0x11243b:0xd7dcd8)
  scene.background=scene.fog.color
  key.shadow.camera.top=split?28:19
  key.shadow.camera.updateProjectionMatrix()
  renderer.shadowMap.needsUpdate=true
  resize()
}
function lettering(l){
  const can=document.createElement('canvas')
  can.height=136;can.width=Math.max(96,Math.ceil(can.height*l.w/l.h))
  const g=can.getContext('2d')
  g.font='600 101px "PingFang SC","Microsoft Yahei",sans-serif'
  g.textAlign='center';g.textBaseline='middle';g.fillStyle='#'+l.color.toString(16).padStart(6,'0')
  g.fillText(l.text,can.width*.5,can.height*.531,can.width*.977)
  const texture=new T.CanvasTexture(can)
  texture.encoding=T.sRGBEncoding;texture.anisotropy=8
  const m=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,alphaTest:.08})
  const t=new T.Mesh(new T.PlaneGeometry(l.w,l.h),m)
  t.position.set(l.x,l.y,l.z);t.rotation.y=l.yaw
  t.renderOrder=2;groups[l.key].add(t);texts.push(t)
}
async function openModel(){
  const bytes=Uint8Array.from(atob(source),a=>a.charCodeAt(0))
  const blob=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const glb=await new Response(blob).arrayBuffer()
  const size=new DataView(glb).getUint32(12,true)
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(glb,20,size)))
  const attr=id=>{
    const a=doc.accessors[id],v=doc.bufferViews[a.bufferView],index=a.type==='SCALAR'
    const ArrayType=index?Uint32Array:Float32Array
    return new T.BufferAttribute(new ArrayType(glb,28+size+v.byteOffset,v.byteLength/4),index?1:3)
  }
  scene=new T.Scene()
  scene.fog=new T.Fog(0xe5e6dc,51,112)
  renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2))
  renderer.outputEncoding=T.sRGBEncoding
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.91
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false
  frame.prepend(renderer.domElement)
  camera=new T.PerspectiveCamera(38,1,.035,2400)
  sky=new T.HemisphereLight(0xe1f7fa,0xe9ccbb,1.56)
  key=new T.DirectionalLight(0xfff6dd,2.24)
  key.position.set(-19,33,23)
  key.target.position.set(0,5,0)
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-21,right:21,top:19,bottom:-22,near:1,far:100})
  key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.00025;key.shadow.normalBias=.021
  fill=new T.DirectionalLight(0xb3def0,.39);fill.position.set(15,7,-9)
  scene.add(key,key.target,sky,fill)
  ground=new T.Mesh(new T.PlaneGeometry(5000,5000),new T.MeshStandardMaterial({color:0xede9df}))
  ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground)
  for(let i=0;i<4;i++){
    const p=new T.PointLight(0xffb273,0,11,1.58)
    p.position.set(-1.52,i*3.2+2.44,5.34);scene.add(p)
  }
  for(const spec of doc.materials){
    const p=spec.pbrMetallicRoughness,c=parseInt(spec.name.slice(1),16),alpha=p.baseColorFactor[3]
    const mat=new T.MeshStandardMaterial({color:c,roughness:p.roughnessFactor,metalness:p.metallicFactor,
      side:T.DoubleSide,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1,
      emissive:spec.emissiveFactor?c:c===0x27627a?0xef9863:0x000000})
    mat.userData.base=alpha
    materials.push({mat,c,emissive:!!spec.emissiveFactor})
  }
  for(const node of doc.nodes){
    const group=new T.Group();groups[node.name]=group;scene.add(group)
    for(const p of doc.meshes[node.mesh].primitives){
      const g=new T.BufferGeometry()
      g.setAttribute('position',attr(p.attributes.POSITION))
      g.setAttribute('normal',attr(p.attributes.NORMAL))
      g.setIndex(attr(p.indices))
      const m=new T.Mesh(g,materials[p.material].mat)
      m.castShadow=!m.material.transparent
      m.receiveShadow=true
      group.add(m)
    }
  }
  labels.forEach(lettering)
  for(const [k,v] of Object.entries(views)){
    const b=document.createElement('button')
    b.dataset.view=k;b.innerHTML='<span class="n">'+v[0]+'</span>'+v[1]+'<i>↗</i>'
    b.onclick=()=>{if(location.hash==='#'+k)setView(k,{night});else location.hash=k}
    $('nav').append(b)
  }
  const zoomBy=q=>{zoom=Math.max(.49,Math.min(4.6,zoom*q));repaint()}
  $('#plus').onclick=()=>zoomBy(1.16);$('#minus').onclick=()=>zoomBy(1/1.16)
  $('#night').onclick=()=>{
    const a=az,e=el,z=zoom
    setView(current,{near:closeup,night:!night});az=a;el=e;zoom=z;repaint()
  }
  $('#near').onclick=()=>setView(current,{near:!closeup,night})
  $('#before').onclick=()=>setView('map',{old:!old})
  $('#reset').onclick=()=>setView(current)
  const canvas=renderer.domElement
  canvas.onwheel=e=>{e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0014))}
  canvas.onpointerdown=e=>{pointers.set(e.pointerId,e);canvas.setPointerCapture(e.pointerId)}
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>pointers.delete(e.pointerId)
  canvas.onpointermove=e=>{
    const o=pointers.get(e.pointerId);if(!o)return
    pointers.set(e.pointerId,e)
    if(pointers.size===2){
      const next=[...pointers.values()].find(q=>q.pointerId!==e.pointerId)
      const gap=t=>Math.hypot(next.clientX-t.clientX,next.clientY-t.clientY)
      zoomBy(gap(e)/Math.max(gap(o),1))
    }else{
      az-=(e.clientX-o.clientX)*.008
      el=Math.max(-.09,Math.min(1.56,el+(e.clientY-o.clientY)*.008))
      repaint()
    }
  }
  canvas.ondblclick=()=>setView(current)
  window.addEventListener('resize',resize)
  $('#wait').hidden=true
  const tab=()=>setView(Object.hasOwn(views,location.hash.slice(1))?location.hash.slice(1):'home',{night})
  window.addEventListener('hashchange',tab)
  tab()
  window.plate=setView
  document.body.dataset.ready=1
}
openModel().catch(err=>{$('#wait').textContent='模型载入失败，请用支持 WebGL 的浏览器打开。';console.error(err)})
