// A self-contained preview. Keep the three proposed repair costs out of the game's ledger.
// The 8 s rule affects regional alert only. Each asset and the ruined table are charged once.
const M=survey.machine
const incidents=new Map(),parts=Object.fromEntries(layers.map(o=>[o.name,o]))
const attacks=[
 ['weight','啃断配重绳',12800,[226.32,32.12,90.64],'配重砸到铜垫，外墙分针甩过半圈。'],
 ['jam','把扳手塞进齿轮',18600,M.jam,'两枚齿轮咬死，湾心里的钟停了。'],
 ['hammer','扯掉钟锤卡扣',7900,[219.27,29.87,91.32],'铜钟连响，楼下伙计打翻六只瓷碟。一桌茶点报废，追加定损 ¥6,800。']
]
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let loss=0,alertValue=0,lastHit=-Infinity,anim=0,sound
const money=v=>'¥'+v.toLocaleString('en-US')
// The broken crockery lives on the dining floor, separate from the intact stack.
const fragments=new T.Group()
const porcelain=new T.MeshStandardMaterial({color:0xfff5d9,side:T.DoubleSide})
const glaze=new T.MeshStandardMaterial({color:0x267364,side:T.DoubleSide})
for(let i=0;i<6;i++){
 const a=i*2.4,r=.29+.15*i
 for(let j=0;j<4;j++){
   const angle=j*Math.PI/2+i*.44
   const piece=new T.Mesh(new T.CylinderGeometry(.314,.24,.059,7,1,false,0,1.44),j===i%4?glaze:porcelain)
   piece.position.copy(px(206.01+Math.cos(a)*r+Math.sin(angle+.72)*.135,6.58+j*.006,89.1+Math.sin(a)*r+Math.cos(angle+.72)*.135))
   piece.rotation.set(.1*Math.sin(i),angle,.09*Math.cos(j));piece.castShadow=true
   fragments.add(piece)
 }
}
parts.f3.add(fragments)
const accessKeys=attacks.map(([id,title,price,pt],i)=>{
 const key=document.createElement('button'),hot=document.createElement('button')
 key.innerHTML='<b>'+(i+1)+'</b>'+title+'<span>'+money(price)+'</span>'
 hot.textContent=i+1;hot.title=title;hot.setAttribute('aria-label',title)
 key.onclick=hot.onclick=()=>damage(i)
 $('attacks').append(key);$('hotspots').append(hot)
 return {key,hot,pt,id}
})
function placeTargets(){
 for(const {hot,pt,id} of accessKeys){
   const [x,y]=screen(pt)
   hot.hidden=mode!=='clock'||incidents.has(id)||x<16||x>width-16||y<69||y>height-70
   if(!hot.hidden){hot.style.left=x+'px';hot.style.top=y+'px'}
 }
}
function bill(text,combo=false){
 $('loss').textContent=money(loss)
 $('alert').textContent='骑楼街市 · '+(alertValue>=50000?'2 级追捕':'1 级警戒')+'　'+alertValue.toLocaleString('en-US')
 $('news').textContent=(combo?'连击！这次直接破坏的警戒值 ×1.5。':'')+text
 for(const {key,id} of accessKeys){
   const done=incidents.has(id)
   key.disabled=done
   key.querySelector('span').textContent=done?'已定损':money(attacks.find(a=>a[0]===id)[2])
 }
}
function pose(id,pivot,turn=0,dx=0,dy=0,dz=0,tilt=0){
 const o=parts[id],v=px(...pivot)
 o.rotation.set(tilt,0,turn)
 o.position.copy(v).sub(v.applyQuaternion(o.quaternion)).add(new T.Vector3(dx,dy,dz))
}
function poseMechanism(){
 const now=performance.now()
 const elapsed=id=>incidents.has(id)?(reduced||mode!=='clock'?10:(now-incidents.get(id))*.001):0
 const fall=elapsed('weight'),lock=elapsed('jam'),strike=elapsed('hammer')
 const clamp=v=>Math.max(0,Math.min(1,v))
 const crash=clamp(fall/.79),swing=clamp((strike-1.18)/.768)
 const wobble=lock<1.4?Math.sin(lock*27)*Math.exp(-5*lock):0
 const jammed=incidents.has('jam')
 const stop=jammed&&incidents.has('weight')?clamp((incidents.get('jam')-incidents.get('weight'))/790):1
 const turn=4.2*Math.min(crash,stop)**2+wobble*.28
 pose('gearA',M.gearA,turn)
 pose('gearB',M.gearB,-turn*M.ratio)
 pose('hour',survey.dial,-turn/12)
 pose('minute',survey.dial,-turn)
 pose('weight',M.weight,0,0,-M.drop*crash**2)
 parts.rope.visible=parts.weight.visible&&!incidents.has('weight')
 const rise=jammed?1-clamp(lock/.48):1
 pose('jam',M.jam,wobble*.09,rise*.2,-rise*3.54+Math.sin(rise*Math.PI)*.8,-rise*2.93,-rise*Math.PI/2)
 pose('bell',M.bell,.098*Math.sin(strike*11)*Math.exp(-strike*1.32))
 pose('hammer',M.hammer,.55*Math.sin(strike*13)*Math.exp(-strike*.87),0,-2.71*swing*swing)
 const latest=Array.from(incidents.keys()).at(-1)
 const step=latest?clamp(elapsed(latest)/.47):0
 const target=latest==='weight'?225.7:latest==='jam'?223.55:219.75
 pose('mouse',M.mouse,0,(target-M.mouse[0])*step,.34*Math.sin(Math.PI*step),.37*step)
 const spill=clamp((strike-.22)/.64)
 pose('plates',[205.74,7.54,90.77],spill*1.58,.47*spill,-.681*spill*spill,-1.22*spill)
 fragments.visible=spill===1
 parts.plates.visible=parts.f3.visible&&!fragments.visible
 marks.f3[0]=fragments.visible?[206,6.6,89.1,'一地碎瓷',rg]:[204.9,h+1+6.4,90.7,'出品柜',gold]
 // Idle view renders only on demand. Freeze animation before returning to another floor.
 if(mode==='layers')for(const name of ['gearA','gearB','bell','hammer','weight','plates'])
   parts[name].position.y+=groups[layers.indexOf(parts[name])].offset
}
// Short, non-musical impact sounds. No background audio and no network requests.
function impact(id){
 if(!window.AudioContext)return
 sound??=new AudioContext()
 sound.resume().catch(()=>{})
 const t=sound.currentTime
 function hit(delay,pitch,length,gain){
   const o=sound.createOscillator(),v=sound.createGain()
   o.frequency.value=pitch;v.gain.setValueAtTime(gain,t+delay)
   v.gain.exponentialRampToValueAtTime(.0001,t+delay+length)
   o.connect(v);v.connect(sound.destination);o.start(t+delay);o.stop(t+delay+length)
 }
 if(id==='hammer'){
   for(const delay of [0,.47,.96])for(const ratio of [1,2.34,3.68,5.09])
     hit(delay,434*ratio,1.12/Math.sqrt(ratio),.064/ratio)
   hit(1.94,94,.24,.11)
 }else if(id==='weight'){hit(.025,879,.076,.056);hit(.79,73,.32,.19);hit(.81,193,.11,.05)}
 else for(const f of [191,632,1444])hit(.44,f,.163,.056)
}
function damage(i){
 const [id,,price,,event]=attacks[i]
 if(mode!=='clock'||incidents.has(id))return
 const time=performance.now(),combo=time-lastHit<8000,extra=id==='hammer'?6800:0
 incidents.set(id,time);lastHit=time
 loss+=price+extra;alertValue+=price*(combo?1.5:1)+extra
 const locked=incidents.has('jam')
 const text=id==='weight'&&locked?'配重砸到底，卡死的齿轮没让指针挪动半分。':event
 bill(text+(incidents.size===3?' 三处机关全毁，检修梯还能走。':''),combo)
 if(!reduced)try{impact(id)}catch{/* Audio may be unavailable in an embedded WebView. */}
 cancelAnimationFrame(anim)
 const tick=()=>{
   renderer.shadowMap.needsUpdate=true;draw()
   if(!reduced&&performance.now()-lastHit<2600&&mode==='clock')anim=requestAnimationFrame(tick)
 }
 tick()
}
function restore(){
 cancelAnimationFrame(anim);incidents.clear();alertValue=loss=0;lastHit=-Infinity
 if(sound){sound.close().catch(()=>{});sound=null}
 bill('先啃绳，配重会带着指针飞转。先卡齿，钟面就会停在原处。8 秒内连续破坏，警戒值升得更快。')
 renderer.shadowMap.needsUpdate=true
 if(mode)draw()
}
$('again').onclick=restore
$('look').onclick=()=>view('north')
$('plates').onclick=()=>view('f3')
addEventListener('keydown',e=>{
 if(mode==='clock'&&!e.metaKey&&!e.ctrlKey&&!e.repeat&&/^[123]$/.test(e.key))damage(Number(e.key)-1)
})
restore()
