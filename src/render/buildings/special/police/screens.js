// 直接从清岬岛海岸线和桥南路网绘制指挥屏，不依赖离线截图。
function policeChart(ctx,w,h,city){
 const roads=city.roads.filter(r=>['cape-coast','cape-main','bridge-cape','hw-bridge-cape','hw-cape','cape-04'].includes(r.id))
 const shore=city.landforms.find(l=>l.id==='cape').points.filter(([x,z])=>x>441&&x<595&&z<750).sort((a,b)=>a[0]-b[0])
 ctx.fillStyle='#103553';ctx.fillRect(0,0,w,h)
 for(let i=0;i<22;i++){
  ctx.fillStyle='#1f4869';ctx.fillRect(i*w/21,0,2,h);ctx.fillRect(0,i*h/11,w,2)
 }
 const u=x=>(x-446)/144*w,V=z=>(z-670)/132*h
 ctx.fillStyle='#397979';ctx.beginPath()
 ctx.moveTo(u(shore[0][0]),V(shore[0][1]))
 for(const [x,z] of shore)ctx.lineTo(u(x),V(z))
 ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill()
 for(const r of roads){
  ctx.beginPath();ctx.moveTo(u(r.points[0].x),V(r.points[0].z))
  for(const {x,z} of r.points)ctx.lineTo(u(x),V(z))
  ctx.strokeStyle=r.id.startsWith('hw')?'#eebb78':'#b8dbce';ctx.lineWidth=6;ctx.stroke()
 }
 for(const [x,z] of [[513,734],[486,769],[555,752],[535,696],[472,687]]){
  ctx.beginPath();ctx.arc(u(x),V(z),x===513?19:11,0,Math.PI*2)
  ctx.fillStyle=x===513?'#ff9851':'#b0ffdd';ctx.fill()
 }
 ctx.fillStyle='white';ctx.font='bold 39px sans-serif';ctx.fillText('清岬岛    /    桥南海域',36,67)
 ctx.font='bold 32px sans-serif';ctx.fillText('清岬警察局',u(513)+31,V(734)+8)
}

function policeIdentity(monitor,step){
 const c=monitor.image,q=c.getContext('2d')
 q.fillStyle=['#173c59','#943a32','#146252'][step];q.fillRect(0,0,1080,524)
 q.textBaseline='middle';q.fillStyle='#fffaf0'
 q.font='bold 46px sans-serif';q.fillText('清岬岛      •      '+['等待采集','影像匹配','湿地档案'][step],406,101)
 q.font='bold 79px sans-serif';q.fillText(['请看镜头','在逃嫌疑鼠','一级保护水鼠'][step],406,235)
 q.font='43px sans-serif';q.fillStyle='#fae2ac';q.fillText(['尾巴也要入镜','特征    腮帮鼓起','请保持观察距离'][step],410,385)
 q.fillStyle='#acc7c6';q.fillRect(38,34,303,453)
 if(!step){
   q.strokeStyle='white';q.lineWidth=6;q.strokeRect(70,85,241,329)
   q.fillStyle='white';q.font='bold 97px sans-serif';q.fillText('?',165,257)
 }else{
   const oval=(x,y,w,h,c)=>{q.beginPath();q.ellipse(x,y,w,h,0,0,Math.PI*2);q.fillStyle=c;q.fill()}
   oval(189,427,123,136,'#e3caae')
   for(const s of [-1,1]){oval(190+s*92,141,46,48,'#edd5bb');oval(190+s*92,141,33,37,'#dd907d')}
   oval(190,244,128,123,'#f8edcf')
   for(const s of [-1,1]){oval(190+s*60,229,15,21,'#223349');oval(190+s*60,223,6,6,'white')}
   oval(190,285,20,14,'#d46b62')
   q.fillStyle='#183652';q.fillRect(86,379,211,86);q.fillStyle='white';q.font='bold 44px monospace';q.fillText('QJ-008',112,427)
 }
 monitor.needsUpdate=true
}

// 取景器里的花枝鼠沿用设计页的坐姿和毛色。挂在玩家根节点上，尾巴从凳沿垂下。
function policePhotoPose(){
  const {addPart,meshOf,sphG,matFur}=RIG;
  const coat=0xe7d3b4,pink=0xe08b7d,parts=[];
  function ellipsoid(x,y,z,w,h,d,c){
    addPart(parts,sphG(1,20,14),c,x,y,z,0,0,0,w,h,d);
  }
  ellipsoid(0,.245,-.042,.204,.249,.232,coat);
  ellipsoid(0,.457,.09,.217,.192,.206,0xf9e4c4);
  for(const s of [-1,1]){
    ellipsoid(.167*s,.601,.04,.089,.106,.048,coat);
    ellipsoid(.167*s,.601,.075,.064,.078,.034,pink);
    ellipsoid(.103*s,.498,.259,.028,.034,.028,0x1f2b37);
    ellipsoid(.101*s,.508,.285,.009,.009,.008,0xffffff);
    ellipsoid(.137*s,.039,.042,.067,.043,.111,pink);
    ellipsoid(.123*s,.238,.173,.042,.068,.04,pink);
  }
  ellipsoid(0,.408,.246,.117,.092,.129,0xfff1d1);
  ellipsoid(0,.422,.368,.038,.026,.024,pink);
  const points=[[0,.098,-.169],[-.274,.02,-.27],[-.486,.02,-.169],[-.597,-.073,.084],[-.494,-.336,.242],[-.383,-.445,.37]];
  const tail=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))).getPoints(25);
  addPart(parts,FORM3.tube(tail,tail.map(()=>.023),8),pink);
  return meshOf(parts,matFur());
}
