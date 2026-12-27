'use strict'
const T=THREE,$=id=>document.getElementById(id),stage=$('stage'),clean=new URLSearchParams(location.search).has('clean')
const {levels,signs,emit,district}=model
if(clean)document.body.classList.add('clean')
const sitePins=[['规划展览馆原址',-13,15,-4],['中央医院',10,39,0],['12 路 · 中央医院站',11.599,2.6,-24.914],['滨海步道',4,.1,20.5],['镜湖街屋 260',-31.5,6.4,4],['篮球场',36,.1,4]]
const f4=[['输液厅',10,15.1,-6],['步行训练',-10.6,15.2,-5.5],['海侧病房',11.5,15.1,8]]
const floorCam=i=>[i<4?0:10.12,levels[i]+.82,i<4?0:1,i<4?2.78:2.83,.919,i<4?41:34,i<4?54:35]
const tabs=['院区','楼层','奇遇','全城']
const wardDesc='海侧三间病房与北侧护士站分开，走廊连通双电梯和折返楼梯。床头灯、输液架和床间帘随床位布置。'
const views={
 home:{title:'高架旁的白色双翼',label:'院区全景',code:'01',note:'鸟瞰',site:true,deck:true,cam:[0,17,-.6,2.51,.373,60,66],
  desc:'东侧九层主楼对着南港大道，病房向南看海。西侧诊疗楼保留规划展览馆的北门。两道玻璃连廊越过小巷，顶上是一条通往花园的步道。',
  stats:[['966 m²','两块用地'],['9 F','东楼层数'],['38.2 m','屋面标高']],
  pins:[['住院部',10,36,4],['康复花园',-14,17,-3],['门诊北门',9.5,5.3,-12.7]]},
 site:{title:'从南港大道到海边',label:'街区与交通',code:'02',note:'总平面',site:true,deck:true,cam:[0,5,-2,.00001,1.54,81,99],
  desc:'北边是南港大道和镜湖南匝道，12 路医院站在道路对面。主楼与西翼之间保留 2 米地面通道。球场、海岸和西侧街屋均在改造范围外。',
  pins:sitePins,tags:true},
 gate:{title:'桥下的两个入口',label:'北门与急诊',code:'03',note:'街景',site:true,deck:false,cam:[8.5,4.914,-10,3.043,.078,11.789,23.867],
  desc:'沿用原北门位置，青绿色雨棚通向挂号大厅，西侧红色雨棚下单设急诊入口。二层外墙和住院楼上方各有一处院名，桥上桥下都能认出医院。',
  pins:[['门诊入口',9.5,3.92,-12.22],['急诊',2.9,3.92,-12.23],['暴走空推床',9.5,1.21,-15.9]]},
 sea:{title:'病房转向南侧海湾',label:'滨海立面',code:'04',note:'南侧',site:true,deck:true,cam:[0,16.31,.2,-.57,.256,59,68],
  desc:'三层裙房顺着岸线展开，住院楼在五层向内收。朝海的一排病房可以看到滨海步道，原有篮球场和露天电影场留在院外。'},
 garden:{title:'花园在连廊尽头',label:'康复花园',code:'05',note:'4F',cam:[-11.64,15.31,-3.88,2.353,.574,24.8,29.8],garden:true,close:[-6.33,15.42,-3.51,-15.63,15.173,-4.654,60],
  desc:'从输液厅走过露天连桥，沿浅绿色步道绕行。木格栅下设两排长椅，训练扶手旁留出护理人员陪行的位置。',pins:[['遮阳廊架',-15.66,16.93,-4.2],['训练扶手',-10.3,14.7,-5.62]]},
 split:{title:'从挂号厅到停机坪',label:'分层拆解',code:'06',note:'轴测',split:true,cam:[1.25,43.46,0,2.532,.465,114,70],
  desc:'逐层抽开楼面，查看两翼的连接位置。二、三层是室内廊桥，四层通往屋顶花园。切到「楼层」可近看各层的家具和设备。'},
 lobby:{title:'挂号、急诊与取药',floor:0,close:[9.58,1.716,-9.527,9.5,2.136,-2.878,65],
  desc:'从原北门进来，跟着绿色地线到环形灯下挂号。急诊单独分流，药房和住院登记放在后厅。西翼底层保留独立开放的城市展厅。',
  pins:[['城市沙盘',-13.5,1.632,-4.207],['急诊',2.471,1.3,-2.81],['挂号导诊',9.56,1.82,-3.78],['药房',12.82,1.46,7]]},
 clinic:{title:'两翼门诊',floor:1,desc:'东楼设内科、外科、儿科和眼科。走过玻璃连廊到西翼，可找到口腔、耳鼻喉和皮肤科。候诊排椅面向叫号屏。',
  pins:[['西翼诊室',-13,7.6,-7.9],['玻璃连廊',-3,6.56,-3.87],['候诊',12.47,6.43,-7.8],['东楼诊室',11.5,6.43,7.3]]},
 lab:{title:'检验与影像',floor:2,desc:'东楼有检验台、标本接收和阅片室。西翼两台环形扫描设备旁是隔着玻璃的控制台。',close:[-14.16,11.57,-4.88,-15.927,10.903,-.603,57],
  pins:[['影像检查',-15.9,12.4,-.4],['检验接待',10,11.2,-4.636],['检验室',6,11.11,6.4]]},
 day:{title:'日间治疗与花园',floor:3,desc:'输液厅靠北，南面设治疗和观察空间。两层室内连廊的屋顶与四层楼面齐平，步行即可抵达西翼的康复花园。',pins:f4},
 lounge:{title:'空中休息厅',floor:4,desc:'病房楼下留出一层家属会客空间。玻璃向内退，转角种植池和露台环绕大厅。',pins:[['会客区',14.92,19.32,-5.8],['海侧休息区',9.877,20.664,6.73]]},
 ward:{title:'临海双人病房',floor:5,desc:wardDesc,close:[9.927,23.783,4.373,10.342,23.298,8.311,78]},
 quiet:{title:'住院护理层',floor:6,desc:wardDesc,close:[14.648,27.753,4.612,15.987,27.36,8.714,71]},
 care:{title:'海景双人病房',floor:7,desc:wardDesc,close:[3.887,31.781,4.63,4.946,31.385,8.737,70]},
 single:{title:'单人病房',floor:8,desc:'每间病房设一张病床和两人陪护座，面向海湾。电梯、楼梯与下方病区上下对齐。',close:[9.383,35.729,4.499,10.514,35.317,8.614,69]},
 roof:{title:'屋顶停机坪',floor:9,desc:'保留旧楼醒目的 H 形标志。环形灯带沿平台排布，北侧是屋面用房和风向袋。停机坪用于游戏场景展示。',cam:[10.16,39,1,2.532,.89,29,33]},
 roll:{title:'暴走空推床',label:'踢飞空推床',code:'01',note:'北门',site:true,deck:false,play:true,cam:[5.47,1.836,-14.729,3.076,.418,8.243,19.158],
  desc:'北门外保留镜湖的推床奇遇。按 E 让小鼠把空床沿人行道踢出去，看看它能滑多远。这里演示路线，游戏里的碰撞与定损仍由原系统处理。'},
 chase:{title:'我只是尊重生命！',label:'晕针壮汉',code:'02',note:'挂号厅',play:true,floor:0,cam:[14.59,1.37,-3.319,2.742,.633,10.87,14.23],
  desc:'壮汉躲在挂号厅东侧的圆柱旁。按 E 从他脚边窜过，让护士追着他绕柱跑一圈。这是原有室内奇遇的动线演示。'},
 city:{title:'潮湾市的医疗设施',label:'全城医疗分布',code:'',note:'',map:true,
  desc:'全城有一座综合医院、一座市急救中心和九处社区医疗设施。选择下方名称或图中编号查看原址、入口和层数。'}
}
const floors=Object.keys(views).filter(v=>views[v].floor!=null&&!views[v].play)
for(const [i,id]of floors.entries()){
 const v=views[id]
 v.cam??=floorCam(i);v.code=i===9?'RF':(i+1)+'F';v.note='+'+levels[i].toFixed(2)+' m';v.label=v.title
}
const menus=[['home','site','gate','sea','garden','split'],floors,['roll','chase'],['city']]
const scene=new T.Scene(),layers={},mats=[],anchor=new T.Vector3(),points=[],lamps=[]
let R,cam,sky,sun,key='home',old=false,deck=true,tag=false,night=false,near=false,anim=0,done=false,mapIndex=6
let yaw,pitch,span,width,scale,dist,fov,unit
const group=k=>/^(?:skin)?([EWB])(\d)$/.exec(k)
function reset(){
 const v=views[key]
 if(v.map)return
 if(near){
  cam=new T.PerspectiveCamera(55,1,.036,460)
  const e=v.close
  anchor.set(...e.slice(3,6))
  const offset=new T.Vector3(...e.slice(0,3)).sub(anchor)
  dist=offset.length();yaw=Math.atan2(offset.x,offset.z);pitch=Math.asin(offset.y/dist);fov=e[6]
 }else{
  cam=new T.OrthographicCamera(-1,1,1,-1,.1,600);dist=212
  anchor.set(...v.cam.slice(0,3));[yaw,pitch,span,width]=v.cam.slice(3)
 }
 scale=1
}
function lighting(){
 const v=views[key],dim=night&&!v.map
 stage.classList.toggle('cut',!v.site)
 stage.classList.toggle('dark',dim)
 sky.color.setHex(dim?0x9fbddf:0xf8feff);sky.groundColor.setHex(dim?0x998594:0xb7c5c9)
 sky.intensity=dim?.28:near?.626:.531
 sun.color.setHex(dim?0x87bdff:0xffefda);sun.intensity=dim?.372:near?.396:.687
 const r=v.split?59:v.map||v.site&&key!=='gate'&&key!=='roll'?key==='site'?65:42:near?13:29
 Object.assign(sun.shadow.camera,{left:-r,right:r,bottom:-r,top:r})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=r*.00053;sun.shadow.bias=-.000098
 sun.target.position.copy(anchor);sun.position.copy(anchor).add(new T.Vector3(key==='sea'?-54:v.site?-48:49,80,key==='sea'?69:-66))
 sun.target.updateMatrixWorld()
 for(const mat of mats){
  mat.color.copy(mat.userData.base)
  mat.emissive.setHex(0)
  if(mat.name==='#448392')mat.opacity=.66
  if(mat.name==='#ffbc69'){
   mat.visible=dim
   if(dim)mat.emissive.copy(mat.userData.base).multiplyScalar(.81)
  }
  if(mat.userData.emit)mat.emissive.copy(mat.color).multiplyScalar(dim?mat.userData.emit:.137)
  else if(dim){
   mat.color.multiplyScalar(.57)
   if(mat.transparent){
    mat.emissive.setHex(0x100f11)
    if(mat.name==='#448392')mat.opacity=.45
   }
   if(mat.name==='#f6f6ee')mat.emissive.setHex(0x050d16)
   if(mat.name==='#027e7e')mat.emissive.setHex(0x002626)
  }
 }
 for(const l of lamps){l.visible=dim||near;l.intensity=dim?2.961:.492}
 R.shadowMap.needsUpdate=true
}
function components(){
 const v=views[key],hasFloor=v.floor!=null
 for(const [name,o]of Object.entries(layers)){
  const part=group(name),i=part?Number(part[2]):-1,site=['ground','streets','neighbors','water'].includes(name)
  let show=false
  if(v.site){
   show=site||name==='deck'&&deck||name==='foreground'&&(key==='site'||key==='sea')||name==='parcel'&&key==='site'
   if(name==='old')show=old
   if(!old&&(part||name==='beacon'))show=true
   if(name==='gurney')show=true
  }
  if(v.split||hasFloor){
   show=!!part&&(v.split||v.floor===i)&&(!name.startsWith('skin')||near||i===9||i===4)
   if(key==='chase')show=name==='E0'||['visitor','nurse'].includes(name)
   if(near&&(site||name==='ceiling'+v.floor))show=true
  }
  if(v.garden)show=['W3','B3','W2','skinW2','skinW3','skinE3','E3','ground','neighbors','water','W1','skinW1','W0','skinW0','E2','skinE2','E1','skinE1','E0','skinE0'].includes(name)
  o.visible=show
  o.position.set(0,v.split&&part?i*5.35:0,0)
 }
 layers.visitor.scale.set(1.32,1.21,1.32)
 $('night').textContent=night?'日景':'夜景'
 $('before').textContent=old?'新方案':'原建筑'
 $('deck').textContent=deck?'隐藏高架':'显示高架'
 $('near').textContent=near?'返回分层 ↙':'进入近景 ↗'
 $('near').hidden=!v.close
 $('toggles').hidden=v.map;$('bottom').hidden=v.map
 $('before').hidden=!v.site||v.play;$('deck').hidden=!v.site||v.play
 $('tag').hidden=!v.pins||old||near
 $('pins').hidden=!tag||near||old||v.map
 for(const [id,state] of Object.entries({before:old,night,tag,deck:!deck})){
  $(id).classList.toggle('on',state);$(id).setAttribute('aria-pressed',state)
 }
 $('title').textContent=old?'原中央医院与展览馆':v.title
 $('desc').textContent=old?'原医院是一栋五层方楼，屋面高 16 米，西侧规划展览馆有两层。这里按原地契还原体量，切回新方案可在同一角度比较。':v.desc
 $('measure').innerHTML=old?'':(v.stats||[]).map(([n,t])=>'<span><strong>'+n+'</strong><small>'+t+'</small></span>').join('')
 $('measure').hidden=!v.stats||old
 if(key==='city')showMap()
 if(v.play&&!anim)setAction(done?1:0)
 R.shadowMap.needsUpdate=true
}
function draw(){
 if(views[key].map)return
 const w=stage.clientWidth,h=stage.clientHeight,aspect=w/h
 if(!w||!h)return
 if(R.domElement.width!==Math.floor(w*R.getPixelRatio())||R.domElement.height!==Math.floor(h*R.getPixelRatio()))R.setSize(w,h,false)
 if(cam.isPerspectiveCamera){
  cam.aspect=aspect;cam.fov=Math.min(102,2*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,1.39/aspect)*scale)*180/Math.PI)
  unit=2*dist*Math.tan(cam.fov*Math.PI/360)/h
 }else{
  const size=Math.max(span,width/aspect)*scale
  cam.near=key==='roll'?205.55:key==='gate'&&!deck?201.53:.1
  cam.top=size/2;cam.bottom=-size/2;cam.right=cam.top*aspect;cam.left=-cam.right;unit=size/h
 }
 cam.position.copy(anchor).addScaledVector(new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)),dist)
 cam.updateProjectionMatrix();cam.lookAt(anchor);cam.updateMatrixWorld();R.render(scene,cam)
 for(const [el,p]of points){
  const q=p.clone().project(cam)
  el.style.left=((q.x+1)*w/2)+'px';el.style.top=((1-q.y)*h/2)+'px'
 }
}
function menuButton(label,id,code,note,action){
 const b=document.createElement('button');b.dataset.key=id
 b.innerHTML='<i>'+code+'</i><span>'+label+'</span><small>'+note+'</small>'
 b.onclick=action;$('menu').append(b)
 return b
}
function change(id){
 key=views[id]?id:'home'
 const v=views[key],tab=menus.findIndex(m=>m.includes(key))
 old=near=false;tag=!!v.tags;deck=!!v.deck
 $('play').hidden=!v.play;$('map').hidden=!v.map
 $('part').textContent=['CAMPUS','LEVELS','PLAY','CITY'][tab]+'   /   '+(v.map?'11':v.code)
 $('hint').textContent=v.map?'编号对应地契中的实际位置，北向朝上':'拖动旋转　双指或滚轮缩放　Shift 拖动平移'
 $('menu').replaceChildren();$('tabs').replaceChildren()
 for(const [i,name]of tabs.entries()){
  const b=document.createElement('button')
  b.textContent=name;b.classList.toggle('on',i===tab);b.setAttribute('aria-pressed',i===tab)
  b.onclick=()=>go(menus[i][0]);$('tabs').append(b)
 }
 if(!v.map)for(const k of menus[tab]){
  const u=views[k],b=menuButton(u.label,k,u.code,u.note,()=>go(k))
  b.classList.toggle('on',key===k);b.setAttribute('aria-pressed',key===k)
 }
 points.length=0;$('pins').replaceChildren()
 for(const [t,...p]of v.pins||[]){
  const el=document.createElement('span');el.className='pin';el.textContent=t
  $('pins').append(el);points.push([el,new T.Vector3(...p)])
 }
 stopAction();reset();components();lighting();draw()
}
function go(id){if(location.hash==='#'+id)change(id);else location.hash=id}
function showMap(){
 const {care,coast,lakes,roads}=district,b=care[mapIndex]
 $('title').textContent=b.name
 $('desc').textContent=b.district+' · '+b.floors.length+' 层，原址 '+b.w+' × '+b.d+' 米。'+({N:'北',E:'东',W:'西',S:'南'})[b.dir]+'门坐标（'+b.entrance.join('，')+'）。全市共有 1 座综合医院、1 座急救中心和 9 处社区医疗设施。'
 const el=$('map'),poly=(arr,c)=>arr.map(p=>'<polygon fill="'+c+'" points="'+p+'"/>').join('')
 let svg='<svg viewBox="-160 -100 1920 1170" xmlns="http://www.w3.org/2000/svg" aria-label="医疗设施位置图">'+poly(coast,'#f7f4e7')+poly(lakes,'#b4d4d6')
 svg+='<g stroke="#c9d4c8" stroke-width="4" fill="none">'+roads.map(p=>'<polyline points="'+p+'"/>').join('')+'</g>'
 for(const [s,x,z] of [['主城',363,224],['白帆岛',1328,392],['清岬岛',579,850]])svg+='<text fill="#627e78" font-size="38" x="'+x+'" y="'+z+'">'+s+'</text>'
 $('menu').replaceChildren()
 const offsets=[[16,-34],[-12,46],[-12,-86],[42,31],[-40,-23],[-73,40],[-25,61],[47,40],[48,-44],[-65,-8],[-33,76]]
 for(const [i,r]of care.entries()){
  const active=i===mapIndex,t=String(i+1).padStart(2,'0'),color=active?'#d9563f':i===6||i===7?'#126267':'#347d7a'
  const px=r.x+r.w/2,pz=r.z+r.d/2,[dx,dz]=offsets[i]
  svg+=`<g role="button" tabindex="0" aria-label="`.concat(r.name,`" data-index="`,i,`"><path d="M`,px,' ',pz,'l',dx,' ',dz,`" stroke="`,color,`" stroke-width="4"/><circle cx="`,px,`" cy="`,pz,`" r="8" fill="`,color,`"/><circle cx="`,px+dx,`" cy="`,pz+dz,`" r="`,active?37:29,`" fill="`,color,`" stroke="#fff" stroke-width="4"/><text text-anchor="middle" font-size="29" font-weight="bold" fill="white" x="`,px+dx,`" y="`,pz+dz+10,`">`,t,'</text></g>')
  const btn=menuButton(r.name,'point'+i,t,r.district,()=>{mapIndex=i;showMap()})
  btn.classList.toggle('on',active);btn.setAttribute('aria-pressed',active)
 }
 el.innerHTML=svg+'</svg>'
 for(const g of el.querySelectorAll('g[data-index]')){
  g.onclick=()=>{mapIndex=Number(g.dataset.index);showMap()}
  g.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')g.onclick()}
 }
}
let rat
function mouse(){
 const m=new T.Group()
 function blob(c,x,y,z,w,h,d){
  const o=new T.Mesh(new T.SphereGeometry(1,14,9),new T.MeshLambertMaterial({color:c}))
  o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=true;m.add(o)
 }
 blob(0xe7ddd3,0,.184,0,.155,.177,.262);blob(0xffebd5,0,.254,.199,.139,.145,.163)
 for(const s of [-1,1]){
  blob(0xd79c8f,s*.117,.369,.149,.078,.073,.033)
  blob(0x182c36,s*.094,.289,.299,.026,.024,.026)
  blob(0xe69b8b,s*.126,.055,-.053,.053,.052,.113)
 }
 blob(0xc3736b,0,.24,.354,.041,.037,.029)
 for(let i=0;i<11;i++)blob(0xd98c81,.128*Math.sin(i*.26),.086,-.216-.043*i,.019,.019,.044)
 scene.add(m);return m
}
function setAction(t){
 const chase=key==='chase'
 rat.visible=true
 if(!chase){
  layers.gurney.position.set(-11.94*(1-(1-t)**2),0,0)
  rat.rotation.y=-Math.PI/2
  rat.position.set(10.89-.68*Math.min(t*8,1),.096+.54*Math.sin(Math.min(t*8,1)*Math.PI),-15.99)
 }else{
  rat.rotation.y=Math.PI/2
  rat.position.set(12.89+4.772*Math.min(t*2.6,1),.14+.411*Math.sin(Math.min(t*3,1)*Math.PI),-3.369)
  for(const [o,d]of [[layers.visitor,0],[layers.nurse,-.963]]){
   const a=Math.PI+Math.PI*2*t+d
   o.position.set(15.11+1.878*Math.sin(a),.14,-2.327+1.304*Math.cos(a))
   o.rotation.y=a+Math.PI/2
  }
 }
}
function stopAction(){
 cancelAnimationFrame(anim);anim=0;done=false;rat.visible=false
 $('trigger').disabled=false;$('trigger').textContent=key==='roll'?'踢飞推床　E':'窜过脚边　E'
 $('status').textContent=key==='roll'?'推床停在北门外':'「我不是怕疼，我是尊重生命。」'
}
function trigger(){
 if(anim||!views[key].play)return
 if(done)stopAction()
 const at=performance.now(),roll=key==='roll'
 $('trigger').disabled=true
 $('status').textContent=roll?'空推床自动接诊！':'「站住！你体检表还没盖章呢！」'
 const step=now=>{
  const t=Math.min(1,(now-at)/(roll?3600:3320))
  setAction(t);R.shadowMap.needsUpdate=true;draw()
  if(t<1)anim=requestAnimationFrame(step)
  else{
   done=true;anim=0;$('trigger').disabled=false;$('trigger').textContent='再来一次　E'
   $('status').textContent=roll?'空床滑出约 12 米，停在两栋楼之间。':'绕柱一圈，还是没躲过护士。'
  }
 }
 anim=requestAnimationFrame(step)
}
function controls(){
 const cv=R.domElement,held=new Map()
 const zoom=f=>{scale=Math.min(3.1,Math.max(.061,scale*f));draw()}
 cv.oncontextmenu=e=>e.preventDefault()
 cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);held.set(e.pointerId,[e.clientX,e.clientY])}
 cv.onpointermove=e=>{
  const p=held.get(e.pointerId);if(!p)return
  const x=e.clientX,y=e.clientY,dx=x-p[0],dy=y-p[1]
  if(held.size===2){
   const q=[...held.entries()].find(v=>v[0]!==e.pointerId)[1]
   zoom(Math.hypot(p[0]-q[0],p[1]-q[1])/Math.max(1,Math.hypot(x-q[0],y-q[1])))
  }else if(e.shiftKey||e.buttons===2){
   anchor.addScaledVector(new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0),-dx*unit)
   anchor.addScaledVector(new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1),dy*unit)
  }else{
   yaw-=dx*.0067;pitch=Math.max(near?-1.48:.021,Math.min(1.57,pitch+dy*.006))
  }
  held.set(e.pointerId,[x,y]);requestAnimationFrame(draw)
 }
 cv.onpointerup=cv.onlostpointercapture=cv.onpointercancel=e=>held.delete(e.pointerId)
 cv.onwheel=e=>{e.preventDefault();zoom(Math.exp(Math.min(.23,Math.max(-.23,e.deltaY*.00122))))}
 $('minus').onclick=()=>zoom(1.212);$('plus').onclick=()=>zoom(.825);$('reset').onclick=()=>{reset();lighting();draw()}
 for(const [id,fn]of Object.entries({near:()=>{near=!near;reset()},night:()=>night=!night,deck:()=>deck=!deck,before:()=>old=!old,tag:()=>tag=!tag})){
  $(id).onclick=()=>{fn();components();lighting();draw()}
 }
 $('trigger').onclick=trigger
 $('restart').onclick=()=>{stopAction();setAction(0);R.shadowMap.needsUpdate=true;draw()}
 window.onkeydown=e=>{if(!e.repeat&&e.code==='KeyE')trigger()}
 window.onresize=draw
 window.onhashchange=()=>change(location.hash.slice(1))
}
// Soft sky reflection and a grazing highlight on the curved glazing.
function glass(m){
 m.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <output_fragment>',`
   float rim=pow(1.0-abs(normal.z),2.35);
   float glow=clamp(diffuseColor.g*3.48,0.,1.);
   float refl=exp(-pow(abs(normal.x+.33)*4.1,2.0));
   outgoingLight=mix(outgoingLight,vec3(.37,.69,.76)*glow,rim*.51+refl*.112);
   diffuseColor.a+=rim*.26;
   #include <output_fragment>`)
 }
}
function lettering([key,s,x,y,z,w,h,a,fg,bg,weight]){
 const c=document.createElement('canvas')
 c.width=Math.min(4096,Math.round(166*w/h));c.height=166
 const ctx=c.getContext('2d')
 if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,166)}
 ctx.font=weight+' 128px "PingFang SC","Microsoft YaHei",sans-serif'
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg;ctx.fillText(s,c.width/2,90,c.width*.959)
 const texture=new T.CanvasTexture(c);texture.encoding=T.sRGBEncoding;texture.anisotropy=4
 const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,alphaTest:.19,transparent:true,depthWrite:false}))
 o.position.set(x,y,z);o.rotation.y=a;o.renderOrder=3;layers[key].add(o)
}
async function start(){
 const buf=Uint8Array.from(atob(file),c=>c.charCodeAt(0))
 const bin=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 $('file').href=URL.createObjectURL(new Blob([bin],{type:'model/gltf-binary'}))
 const n=new DataView(bin).getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bin,20,n)))
 R=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:clean})
 R.outputEncoding=T.sRGBEncoding;R.setPixelRatio(clean?1:Math.min(2,devicePixelRatio))
 R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false
 stage.prepend(R.domElement)
 sky=new T.HemisphereLight();sun=new T.DirectionalLight()
 sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);Object.assign(sun.shadow.camera,{near:.2,far:295})
 scene.add(sky,sun,sun.target)
 for(const [x,y,z]of [[9.6,3.44,-4.2],[3.1,3.19,-9.82],[-13.45,3.77,-4.216],[-14.1,17.4,-5.244],[10,19.9,-5.189],[10.441,24.807,6.896]]){
  const l=new T.PointLight(0xffd19a,1.5,13,1.8);l.position.set(x,y,z);lamps.push(l);scene.add(l)
 }
 function attr(i){
  const s=doc.accessors[i],view=doc.bufferViews[s.bufferView],idx=s.type==='SCALAR'
  return new T.BufferAttribute(new(idx?Uint32Array:Float32Array)(bin,n+28+view.byteOffset,view.byteLength/4),idx?1:3)
 }
 for(const d of doc.materials){
  const [r,g,b,a]=d.pbrMetallicRoughness.baseColorFactor
  const color=new T.Color(r,g,b),m=new T.MeshLambertMaterial({color,side:T.DoubleSide})
  m.userData={base:color.clone(),emit:emit[d.name]};m.name=d.name
  if(m.name==='#80b2b7'){
   m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 coastPos;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n coastPos=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader='varying vec3 coastPos;\n'+shader.fragmentShader.replace('#include <output_fragment>',`
     vec2 p=coastPos.xz;
     float wave=sin(p.x*1.7+p.y*13.75)+sin(p.y*9.15-p.x*.28+sin(p.x*1.4+p.y*.31))+sin(p.y*5.3+p.x*.25);
     float glimmer=smoothstep(2.51,2.981,wave)*.48;
     float farSea=smoothstep(32.,127.,p.y);
     vec3 depth=mix(vec3(.82,1.04,1.08),vec3(1.16,1.18,1.22),farSea);
     outgoingLight=outgoingLight*depth*(1.+.029*wave+glimmer);
     #include <output_fragment>`)
   }
  }
  if(m.name==='#f6f6ee'||m.name==='#dbebe9'){
   m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <output_fragment>',`
     float a=pow(1.0-abs(normal.z),2.0);
     outgoingLight*=mix(vec3(.99,.99,.976),vec3(.71,.849,.904),a);
     outgoingLight+=vec3(.03,.059,.063)*a*diffuseColor.r;
     #include <output_fragment>`)
   }
  }
  if(a>0&&a<1){m.transparent=true;m.opacity=a;m.side=T.FrontSide;m.depthWrite=false;glass(m)}
  mats.push(m)
 }
 for(const node of doc.nodes){
  const o=layers[node.name]=new T.Group()
  o.name=node.name;scene.add(o)
  for(const p of doc.meshes[node.mesh].primitives){
   const g=new T.BufferGeometry(),mat=mats[p.material]
   g.setAttribute('position',attr(p.attributes.POSITION))
   g.setAttribute('normal',attr(p.attributes.NORMAL));g.setIndex(attr(p.indices))
   const m=new T.Mesh(g,mat)
   m.castShadow=!mat.transparent&&mat.name!=='#ffbc69';m.receiveShadow=true;o.add(m)
  }
 }
 for(const s of signs)lettering(s)
 rat=mouse();controls();change(location.hash.slice(1));$('loader').remove()
 if(clean)window.plate=(id,opt={})=>{
  night=!!opt.night;change(id);old=!!opt.old;near=!!opt.near;deck=opt.deck??deck;tag=false
  reset()
  if(opt.cam){anchor.set(...opt.cam.slice(0,3));[yaw,pitch,span,width]=opt.cam.slice(3)}
  components();lighting()
  if(opt.time!=null)setAction(opt.time)
  draw()
  return true
 }
 document.body.dataset.ready='1'
}
start().catch(e=>{console.error(e);$('loader').textContent='模型未能加载，请用支持 WebGL 的新版浏览器打开，或查看设计图册。'})
