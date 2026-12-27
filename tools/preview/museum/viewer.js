// Offline viewer. The embedded GLB is also the download, including the alternate existing block.
const T=THREE,$=id=>document.getElementById(id),stage=$('stage')
const clean=new URLSearchParams(location.search).has('clean'),{scene:views,palette:P,mount,labels}=design
if(clean)document.body.classList.add('clean')
const scene=new T.Scene(),layers={},materials=[],lamps=[],anchor=new T.Vector3(),pins=[]
let render,cam,R,sun,sky,mouse,key='home',old=false,near=false,env=false,night=false,tags=false
let pitch,yaw,dist,span,minWidth,fov,spanY,zoomFactor=1,queued=false,playing=false,fallen=false,flight
const offset=k=>k==='roof'?27.7:k==='whale'||k==='doors'||k.endsWith('1')&&!k.startsWith('spine')?0:
 /^(floor|fit)[34]$/.test(k)?(k.endsWith('3')?13.2:20.1):6.42
function reset(){
 const v=views[key],e=near?v.close:v.eye
 if(e){
  cam=new T.PerspectiveCamera(44,1,.055,640)
  anchor.set(...e.slice(3,6))
  const d=new T.Vector3(...e.slice(0,3)).sub(anchor)
  dist=d.length();pitch=Math.asin(d.y/dist);yaw=Math.atan2(d.x,d.z);fov=e[6]
 }else{
  cam=new T.OrthographicCamera(-1,1,1,-1,.1,710);dist=245
  anchor.set(...v.pose.slice(0,3));[yaw,pitch,span,minWidth]=v.pose.slice(3)
 }
 zoomFactor=1
}
function draw(){
 queued=false
 const w=stage.clientWidth,h=stage.clientHeight,aspect=w/h
 if(!w||!h)return
 if(R.domElement.width!==Math.floor(w*R.getPixelRatio())||R.domElement.height!==Math.floor(h*R.getPixelRatio()))R.setSize(w,h,false)
 if(cam.isPerspectiveCamera){
  cam.aspect=aspect;cam.fov=Math.min(112,2*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,1.5/aspect)*zoomFactor)*180/Math.PI)
  spanY=2*dist*Math.tan(cam.fov*Math.PI/360)
 }else{
  spanY=Math.max(span,minWidth/aspect)*zoomFactor
  cam.top=spanY*.5;cam.bottom=-cam.top;cam.right=cam.top*aspect;cam.left=-cam.right
 }
 cam.updateProjectionMatrix()
 cam.position.copy(anchor).addScaledVector(new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)),dist)
 cam.lookAt(anchor);cam.updateMatrixWorld()
 render(scene,cam,spanY)
 const used=[]
 for(const [el,p] of pins){
  const q=p.clone().project(cam),x=(q.x+1)*w/2,y=(1-q.y)*h/2,ww=el.offsetWidth/2
  el.style.left=x+'px';el.style.top=y+'px'
  const hit=x<ww||x>w-ww||y<h*.06+35||y>h||used.some(([a,b,d])=>Math.abs(x-a)<ww+d+3&&Math.abs(y-b)<35)
  el.style.visibility=hit?'hidden':'visible'
  if(!hit)used.push([x,y,ww])
 }
}
function redraw(){if(!queued){queued=true;requestAnimationFrame(draw)}}
function zoom(f){zoomFactor=Math.max(.066,Math.min(3,zoomFactor*f));redraw()}
function lights(){
 const v=views[key],walk=near||key==='play',inside=walk||!v.site
 stage.classList.toggle('dark',night);stage.classList.toggle('indoor',!v.site&&!near)
 const r=key==='site'?58:key==='split'?43:walk?18:35
 sun.intensity=night?.292:walk?.215:inside?.735:.873
 sun.color.setHex(night?0x93b8e7:0xffefd7)
 sky.color.setHex(night?0x83afe1:0xf4fbff);sky.groundColor.setHex(night?0x6a5261:0xdcc9b0)
 sky.intensity=night?.236:walk?.53:inside?.695:.544
 sun.target.position.copy(anchor);sun.position.copy(anchor).add(new T.Vector3(72,85,key==='sea'?78:-74))
 sun.target.updateMatrixWorld()
 Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r});sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.017;sun.shadow.bias=-.000073
 for(const {light,type} of lamps){
  light.visible=key!=='split'&&!old&&(night||walk||v.site||key==='lab')
  light.intensity=(night?2.75:walk?.649:.735)*type
 }
 for(const m of materials){
  const {color:c,day}=m.userData
  m.color.copy(day);m.emissive.setHex(0)
  if(c==='#f5ce8d')m.emissive.copy(day).multiplyScalar(night?1.31:.077)
  if(m.userData.sea)m.userData.sea.value=night?0:1
  if(m.userData.nightLevel)m.userData.nightLevel.value=night?1:0
  if(night&&['#81b7b5','#92c6c0','#67adb5','#589aa8','#bfc8ac','#84918b'].includes(c))m.color.multiplyScalar(.31)
  if([P.warm,P.light].includes(c))m.emissive.copy(day).multiplyScalar(night?2.2:.51)
  if([P.glass,P.roofGlass].includes(c)){
   m.opacity=night?.21:walk?.225:c===P.glass?.344:.5
   m.emissive.setHex(night?0x522c0b:0x06141e)
   m.userData.glow.value=night?0:1
  }
  if([P.ivory,'#d3a876'].includes(c))m.emissive.copy(day).multiplyScalar(night?.154:walk?.033:.092)
  if(night&&[P.stone,P.edge,'#ede0c9','#f4e8d3','#efe3cf'].includes(c))m.emissive.setHex(0x080909)
 }
 R.shadowMap.needsUpdate=true
}
function show(){
 const v=views[key],shown=new Set((old?'site existing':near?v.inside:v.show).split(' '))
 if(env&&v.site)shown.add('context')
 if(old&&key==='site')shown.add('outline')
 for(const [id,o] of Object.entries(layers)){
  o.visible=shown.has(id)
  if(!mount.moving.includes(id)||!fallen&&!playing)o.position.y=key==='split'?offset(id):0
 }
 if(fallen)layers.supports.visible=false
 mouse.visible=key==='play'
 $('game').hidden=key!=='play'
 $('near').hidden=!v.close;$('near').textContent=near?'返回楼层　↙':'进入展厅　↗'
 $('before').hidden=$('env').hidden=!v.site
 $('before').textContent=old?'新馆':'原街区'
 $('tag').hidden=!v.pins||old||near;$('pins').hidden=!tags||old||near
 $('title').textContent=old?'原馆与两栋街屋':v.title
 $('desc').textContent=old?'中间是四层的自然博物馆，高 12.8 米。西侧是三层的镜湖街屋 344，东侧是两层的镜湖街屋 554。三栋建筑均依游戏地契简化。':v.desc
 $('night').textContent=night?'日景':'夜景'
 for(const [id,on] of Object.entries({night,env,tag:tags,before:old,near})){
  $(id).classList.toggle('on',on);$(id).setAttribute('aria-pressed',on)
 }
 $('push').disabled=playing||fallen
 $('status').textContent=fallen?'专家改口了！“这分明是一只大老鼠！”　定损 ¥24,000':playing?'小鼠出动，注意头骨！':'专家坚持，画面里的是史前翼龙。'
 lights();redraw()
}
function change(k){
 resetFall()
 key=Object.hasOwn(views,k)?k:'home';const v=views[key]
 env=!!v.env;old=near=false;tags=['site','split'].includes(key)
 $('page').textContent=String(Object.keys(views).indexOf(key)+1).padStart(2,'0')+'　/　'+Object.keys(views).length
 for(const b of $('menu').children){b.classList.toggle('on',b.dataset.key===key);b.setAttribute('aria-pressed',b.dataset.key===key)}
 $('pins').replaceChildren();pins.length=0
 for(const [name,...p] of v.pins||[]){
  const el=document.createElement('span');el.className='pin';el.textContent=name;$('pins').append(el);pins.push([el,new T.Vector3(...p)])
 }
 reset();show()
}
function makeMouse(){
 const g=new T.Group()
 const oval=(x,y,z,a,b,c,col)=>{
  const m=new T.Mesh(new T.SphereGeometry(1,14,10),new T.MeshLambertMaterial({color:col}))
  m.scale.set(a,b,c);m.position.set(x,y,z);m.castShadow=true;g.add(m)
 }
 oval(0,.16,0,.171,.157,.262,0xefe1bb);oval(0,.247,.191,.155,.149,.151,0xe0c699)
 for(const s of [-1,1]){
  oval(s*.121,.342,.119,.077,.092,.039,0xe49985)
  oval(s*.101,.248,.298,.023,.025,.02,0x14272b)
  oval(s*.109,.041,-.124,.048,.036,.088,0xdd9686)
 }
 oval(0,.212,.34,.029,.021,.022,0xd36c5f)
 const path=new T.CatmullRomCurve3([[0,.16,-.182],[-.133,.124,-.34],[-.027,.043,-.511],[.198,.103,-.661]].map(p=>new T.Vector3(...p)))
 g.add(new T.Mesh(new T.TubeGeometry(path,24,.02,7),new T.MeshLambertMaterial({color:0xe49384})))
 scene.add(g);return g
}
function resetFall(){
 cancelAnimationFrame(flight);playing=fallen=false
 mouse.position.set(2.86,4.65,-3.88)
 for(const id of mount.moving){layers[id].rotation.set(0,0,0);layers[id].position.set(0,0,0)}
}
function fall(t){
 layers.supports.visible=t<.36
 const jump=Math.min(1,t*3.25)
 mouse.position.lerpVectors(new T.Vector3(2.86,4.65,-3.88),new T.Vector3(...mount.button),jump)
 mouse.position.y+=jump*(1-jump)*3.5+jump*.076
 mount.moving.forEach((id,i)=>{
  const m=layers[id],b=m.userData.bounds
  const q=Math.max(0,Math.min(1,(t-.29-.047*(6-i))/.417)),s=q*q*(2-q)
  // Rotate each section around its own centre, then lower it to the plinth in sequence.
  const a=s*(1.278+.036*i),co=Math.cos(a),si=Math.sin(a),c=b.getCenter(new T.Vector3()),h=b.getSize(new T.Vector3())
  m.rotation.x=a
  const lift=.5*(co*h.y+si*h.z)
  const end=mount.base+lift+.074+Math.abs(Math.sin(q*2*Math.PI))*.17
  m.position.y=(1-s)*c.y+s*end-co*c.y+si*c.z
  m.position.z=(1-s)*c.z+s*(i%2?.47:-.42)-si*c.y-co*c.z
 })
 R.shadowMap.needsUpdate=true
}
function trigger(){
 if(key!=='play'||playing||fallen)return
 playing=true;show()
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,start=performance.now()
 function tick(now){
  const t=reduced?1:Math.min(1,(now-start)/1930)
  fall(t);redraw()
  if(t<1)flight=requestAnimationFrame(tick)
  else{playing=false;fallen=true;show()}
 }
 flight=requestAnimationFrame(tick)
}
function controls(){
 const cv=R.domElement,M=new Map()
 let startPoint
 cv.addEventListener('contextmenu',e=>e.preventDefault())
 cv.onpointerdown=e=>{
  cv.setPointerCapture(e.pointerId);M.set(e.pointerId,[e.clientX,e.clientY]);cv.style.cursor='grabbing'
  startPoint=M.size===1?[e.clientX,e.clientY]:null
 }
 cv.onpointermove=e=>{
  const p=M.get(e.pointerId);if(!p)return
  const x=e.clientX,y=e.clientY,dx=x-p[0],dy=y-p[1]
  if(M.size===2){
   const q=[...M.entries()].find(([k])=>k!==e.pointerId)[1]
   zoom(Math.hypot(p[0]-q[0],p[1]-q[1])/Math.max(2,Math.hypot(x-q[0],y-q[1])))
  }else if(e.shiftKey||e.buttons===2){
   const k=spanY/stage.clientHeight
   anchor.addScaledVector(new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0),-dx*k)
   anchor.addScaledVector(new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1),dy*k)
  }else{
   yaw-=dx*.006
   pitch=Math.min(1.5707,Math.max(cam.isPerspectiveCamera?-.564:.018,pitch+dy*.005))
  }
  M.set(e.pointerId,[x,y]);redraw()
 }
 cv.onlostpointercapture=cv.onpointercancel=cv.onpointerup=e=>{M.delete(e.pointerId);cv.style.cursor='grab'}
 cv.addEventListener('pointerup',e=>{
  if(!startPoint||key!=='play'||Math.hypot(e.clientX-startPoint[0],e.clientY-startPoint[1])>6)return
  const p=new T.Vector3(...mount.button).project(cam),r=cv.getBoundingClientRect()
  if(Math.hypot(e.clientX-r.left-r.width*(1+p.x)/2,e.clientY-r.top-r.height*(1-p.y)/2)<Math.max(24,r.height*.06))trigger()
 })
 cv.onwheel=e=>{e.preventDefault();zoom(Math.exp(Math.max(-.27,Math.min(.27,e.deltaY*.001))))}
 $('plus').onclick=()=>zoom(.82);$('minus').onclick=()=>zoom(1/.82);$('reset').onclick=()=>{reset();redraw()}
 const action=(id,fn)=>$(id).onclick=()=>{fn();show()}
 action('night',()=>{night=!night})
 action('env',()=>{env=!env})
 action('before',()=>{old=!old})
 action('near',()=>{near=!near;reset()})
 action('tag',()=>{tags=!tags})
 $('push').onclick=trigger;action('again',resetFall)
 document.addEventListener('keydown',e=>{
  if(!e.metaKey&&!e.altKey&&!e.ctrlKey&&!e.repeat&&(e.code==='KeyE'||e.key.toLowerCase()==='e'))trigger()
 })
 for(const [i,[k,v]] of Object.entries(views).entries()){
  const b=document.createElement('button');b.dataset.key=k
  b.innerHTML='<i>'+String(i+1).padStart(2,'0')+'</i>'+v.label+'<small>'+v.tag+'</small>'
  // Commit the selected exhibit before the next keydown. Hash navigation is asynchronous.
  b.onclick=()=>{change(k);if(location.hash!=='#'+k)location.hash=k}
  $('menu').append(b)
 }
 window.onhashchange=()=>{const next=location.hash.slice(1);if(next!==key)change(next)}
 window.onresize=redraw
}
// Gentle, view-dependent sky reflections allow a clear view through the gallery at night.
function glazing(m){
 const glow=m.userData.glow={value:1}
 m.customProgramCacheKey=()=> 'museumGlass'
 m.onBeforeCompile=shader=>{
  shader.uniforms.sunshine=glow
  shader.fragmentShader='uniform float sunshine;\n'+shader.fragmentShader.replace('#include <output_fragment>',[
   'float rim=pow(1.0-clamp(abs(normal.z),0.,1.),2.2);',
   'vec3 reflected=reflect(-normalize(vViewPosition),normal);',
   'float haze=smoothstep(-0.32,0.55,reflected.y);',
   'vec3 daylight=mix(vec3(0.012,0.085,0.094),vec3(0.55,0.76,0.87),haze);',
   'outgoingLight=mix(outgoingLight,daylight,0.44*sunshine+0.29*rim);',
   'diffuseColor.a+=rim*0.29;',
   '#include <output_fragment>'
  ].join('\n'))
 }
}
async function start(){
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
 const bin=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 $('file').href=URL.createObjectURL(new Blob([bin],{type:'model/gltf-binary'}))
 const len=new DataView(bin).getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bin,20,len)))
 R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:clean,alpha:true})
 R.setPixelRatio(clean?1:Math.min(2,devicePixelRatio))
 render=contactPass(R,T)
 R.outputEncoding=T.sRGBEncoding;stage.prepend(R.domElement)
 R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false
 sky=new T.HemisphereLight(0xfffdf4,0xe2ddd4,.72);sun=new T.DirectionalLight(0xffe9c2,1)
 sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);sun.shadow.camera.near=4;sun.shadow.camera.far=380
 scene.add(sun,sun.target,sky)
 for(const [x,y,z,type] of [[5,9.8,-3.34,1.24],[-4.61,9.69,-3.5,1.14],[.25,3.97,-4.76,.951],[-14,3,-4,.78],[14,3,-4,.78],[-1,15.81,1,.84],[0,4,6,.91]]){
  const l=new T.PointLight(0xffc076,.96,12,1.68)
  l.position.set(x,y,z);scene.add(l);lamps.push({light:l,type})
 }
 function attr(i){
  const a=doc.accessors[i],b=doc.bufferViews[a.bufferView],idx=a.type==='SCALAR'
  return new T.BufferAttribute(new(idx?Uint32Array:Float32Array)(bin,28+len+b.byteOffset,b.byteLength/4),idx?1:3)
 }
 for(const n of doc.nodes){
  const g=layers[n.name]=new T.Group()
  scene.add(g);g.name=n.name
  for(const p of doc.meshes[n.mesh].primitives){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',attr(p.attributes.POSITION));geo.setAttribute('normal',attr(p.attributes.NORMAL));geo.setIndex(attr(p.indices))
   const d=doc.materials[p.material],f=d.pbrMetallicRoughness.baseColorFactor
   if(!materials[p.material]){
    const m=materials[p.material]=new T.MeshLambertMaterial({color:new T.Color(f[0],f[1],f[2]),side:T.DoubleSide})
    if(f[3]<1){m.transparent=true;m.opacity=f[3];m.depthWrite=false}
    m.userData.day=m.color.clone();m.userData.color=d.name
    if([P.glass,P.roofGlass].includes(d.name))glazing(m)
    if(d.name==='#63a3ac')waterFinish(m)
    if([P.stone,'#ede0c9','#f4e8d3','#efe3cf'].includes(d.name))limestone(m)
   }
   const a=new T.Mesh(geo,materials[p.material])
   a.castShadow=!a.material.transparent;a.receiveShadow=true
   g.add(a)
  }
  if(mount.moving.includes(n.name))g.userData.bounds=new T.Box3().setFromObject(g)
 }
 for(const [k,t,x,y,z,w,h,a,bg,fg] of labels){
  const c=document.createElement('canvas'),ctx=c.getContext('2d')
  c.height=144;c.width=Math.min(3072,Math.round(144*w/h))
  if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height)}
  ctx.font='600 '+(bg?87:102)+'px "PingFang SC",sans-serif';ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(t,c.width/2,76,c.width*.978)
  const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;tex.anisotropy=4
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:!bg,alphaTest:.08}))
  o.position.set(x,y,z);o.rotation.y=a;layers[k].add(o)
 }
 mouse=makeMouse();controls();change(location.hash.slice(1));draw();$('wait').remove()
 if(clean)window.plate=(k,opt={})=>{
  night=!!opt.night;change(k)
  old=!!opt.old;near=!!opt.near;env=opt.env??env;tags=!!opt.tags
  stage.classList.toggle('withLabels',tags)
  reset()
  if(opt.pose){anchor.set(...opt.pose.slice(0,3));[yaw,pitch,span,minWidth]=opt.pose.slice(3)}
  if(opt.fallen){fall(1);fallen=true}
  show();draw()
  return true
 }
 document.body.dataset.ready='1'
}
start().catch(e=>{console.error(e);$('wait').textContent='模型需要支持 WebGL 的新版浏览器。也可打开随附的设计图册。'})
