'use strict'

// 坐标原点在中圈。装配器将场地和看台一起抬到设计标高，保留下方原有街区。
module.exports=({T,layer,box,cyl,rod,mesh,sign,person})=>{
  const deck=8.40,pi=Math.PI,sides=[-1,1]
  const chalk='#fffef0',ink='#13384a',deep='#104961',lake='#147782',pool='#1d9d96'
  const sky='#419db4',cream='#f4ebce',amber='#ef9d48',copper='#d66d3c',rail='#66858b'
  const precast='#bfc7bb',tread='#d9dece',step='#f8b944',under='#879d98'
  const count={north:0,south:0,east:0,west:0,corners:0}
  let spectators=0

  // 连续折面按颜色一次提交。弧形线条是一圈薄带，离远后仍有完整的轮廓。
  const faces=new Map()
  function quad(color,a,b,c,d){
    if(!faces.has(color))faces.set(color,[])
    faces.get(color).push(...a,...b,...c,...a,...c,...d)
  }
  function flush(){
    for(const [color,xyz] of faces){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      geo.computeVertexNormals()
      mesh(geo,color)
    }
    faces.clear()
  }

  layer('field')
  const grass=deck+.066,paint=grass+.008
  // 46 × 22 小场。场外缓冲区与草皮齐平，东西端留出完整的门后空间。
  box('#2d725c',0,deck+.029,0,51.1,.058,25.5)
  for(let j=0;j<16;j++){
    const w=46/16,x=(j-7.5)*w
    box(j%2?'#4b9d59':'#58ab61',x,grass-.018,0,w,.036,22)
  }
  for(const s of sides){
    box('#398657',0,grass-.013,11.82*s,46,.026,1.64)
    box('#398657',24.19*s,grass-.013,0,2.38,.026,25.28)
    box(ink,0,deck+.036,12.92*s,50.94,.072,.32)
    for(let j=-34;j<=34;j++)box(rail,j*.73,deck+.076,12.92*s,.046,.011,.243)
    box(ink,25.68*s,deck+.034,0,.19,.068,24.76)
  }
  const stripe=(x,z,w,d)=>box(chalk,x,paint,z,w,.012,d)
  function arc(x,z,r,a,b,n,w=.09){
    const at=(i,t)=>[x+(r+t)*Math.cos(a+(b-a)*i/n),paint+.008,z+(r+t)*Math.sin(a+(b-a)*i/n)]
    for(let i=0;i<n;i++)quad(chalk,at(i,-w/2),at(i+1,-w/2),at(i+1,w/2),at(i,w/2))
  }
  stripe(0,0,.09,22)
  arc(0,0,3,0,2*pi,64)
  cyl(chalk,0,paint,0,.105,.014,16)
  for(const s of sides){
    stripe(23*s,0,.09,22.09)
    stripe(0,11*s,46,.09)
    stripe(17*s,0,.09,3)
    for(const x of [13,17])cyl(chalk,x*s,paint+.004,0,.106,.017,16)
    for(const t of sides){
      // 两个门柱各为一个六米圆弧的圆心，弧端以直线相接。
      const a=s>0?(t>0?pi/2:pi):(t>0?0:-pi/2)
      arc(23*s,1.5*t,6,a,a+pi/2,24)
      const corner=s>0?(t>0?pi:pi/2):(t>0?-pi/2:0)
      arc(23*s,11*t,.32,corner,corner+pi/2,8,.077)
    }
    // 两队共用南侧技术区。换人标线跨过边线。
    for(const u of [5,10])stripe(s*u,11,.085,.79)
    // 替补席向端线侧退开，给 x=±5.95 的两条看台步梯留出正面通路。
    for(const u of [6.85,12.95])stripe(s*u,12.11,.055,1.12)
    stripe(9.9*s,12.65,6.1,.055)
    const team=s<0?deep:copper
    box(team,s*9.9,grass+.254,12.41,4.8,.13,.426)
    for(let i=-3;i<=3;i++){
      const x=s*9.9+i*.67
      box(ink,x,grass+.119,12.41,.095,.232,.322)
      box(team,x,grass+.461,12.6,.587,.389,.076)
      box(cream,x,grass+.311,12.35,.566,.052,.306)
    }
    for(const u of [7.24,12.55]){
      box('#f8f1d2',s*u,grass+.172,12.37,.439,.343,.384)
      box(team,s*u,grass+.33,12.37,.471,.07,.409)
      for(let k=-1;k<=1;k++)cyl(sky,s*u+k*.105,grass+.454,12.37,.039,.172,7)
    }
  }
  flush()

  // 球网斜向后撑，门线和网底之间留出约一米。用四棱细杆代替密集的圆管。
  function goal(s){
    const net='#f0f5dc',tint=s<0?deep:copper
    const point=(u,h,z)=>[s*(23+u),grass+h,z]
    const twine=(a,b)=>rod(net,a,b,.009,4)
    const depth=h=>1.13-.205*h
    for(const t of sides){
      const z=1.54*t
      rod(chalk,point(0,0,z),point(0,2.06,z),.051,10)
      for(let i=0;i<5;i++)rod(tint,point(0,.175+i*.405,z),point(0,.362+i*.405,z),.053,10)
      rod(cream,point(0,2.045,z),point(depth(2),2.045,z),.031)
      rod(cream,point(depth(2),2.045,z),point(depth(0),.028,z),.029)
      rod(cream,point(0,.028,z),point(depth(0),.028,z),.032)
      for(let i=1;i<6;i++)twine(point(depth(2)*i/6,2.03,z),point(depth(0)*i/6,.035,z))
      for(let i=1;i<12;i++){
        const h=2*i/12
        twine(point(0,h,z),point(depth(h),h,z))
      }
    }
    rod(chalk,point(0,2.05,-1.59),point(0,2.05,1.59),.052,10)
    rod(cream,point(depth(0),.03,-1.54),point(depth(0),.03,1.54),.03)
    for(let i=0;i<=18;i++){
      const z=(i/9-1)*1.54
      twine(point(0,2.032,z),point(depth(2),2.032,z))
      twine(point(depth(2),2.032,z),point(depth(0),.03,z))
    }
    for(let i=1;i<=12;i++){
      const h=2.03*i/12
      twine(point(depth(h),h,-1.54),point(depth(h),h,1.54))
    }
    for(let i=1;i<5;i++)twine(point(depth(2)*i/5,2.03,-1.54),point(depth(2)*i/5,2.03,1.54))
  }
  sides.forEach(goal)

  // 每队四名场上球员和一位门将。局部 u 为身体左右，v 为跑动方向。
  function player(x,z,heading,kit,shorts,phase,keeper=false){
    const dx=Math.cos(heading),dz=Math.sin(heading)
    const pos=(u,h,v)=>[x+v*dx-u*dz,grass+h,z+v*dz+u*dx]
    const skin=phase>0?'#c98a5a':'#edb47a',hair='#342b28',stride=keeper?.23:.43
    const height=keeper?.83:.93
    const limb=(c,a,b,r)=>rod(c,a,b,r,7)
    for(const t of sides){
      const k=phase*t,hip=pos(t*.095,height,0),knee=pos(t*(keeper?.259:.114),.472+.111*k,.18+k*.196)
      const ankle=pos(t*(keeper?.363:.137),k<0?.19:.112,stride*k)
      limb(shorts,hip,pos(t*.113,(height+.48)/2,.1+k*.096),.117)
      limb(skin,pos(t*.113,(height+.48)/2,.1+k*.096),knee,.087)
      limb(kit,knee,ankle,.065)
      limb(ink,ankle,pos(t*(keeper?.363:.137),k<0?.142:.074,stride*k+.158),.074)
      const shoulder=pos(.164*t,height+.455,.096),elbow=pos(t*(keeper?.411:.261),height+.199,.052-.168*k)
      const hand=pos(t*(keeper?.61:.225),height+(keeper?.37:.147-.148*k),.168-.238*k)
      limb(kit,shoulder,elbow,.077)
      limb(skin,elbow,hand,.057)
      mesh(new T.IcosahedronGeometry(keeper?.089:.053,0),keeper?step:skin,...hand)
    }
    limb(kit,pos(0,height-.03,0),pos(0,height+.431,.108),.201)
    limb(cream,pos(0,height+.202,.049),pos(0,height+.275,.068),.206)
    limb(skin,pos(0,height+.435,.106),pos(0,height+.58,.122),.084)
    mesh(new T.IcosahedronGeometry(.153,1).scale(.93,1.16,1),skin,...pos(0,height+.619,.143))
    mesh(new T.IcosahedronGeometry(.163,1).scale(.97,.71,1),hair,...pos(0,height+.715,.117))
  }
  for(const s of sides){
    const blue=s<0,kit=blue?'#087598':'#ed593d',shorts=blue?ink:'#8e3941'
    player(s*21.68,s*.353,blue?0:pi,blue?'#ffd04d':'#9049a2',ink,s,true)
    const shape=blue?[[-12,-1.3],[-4.47,-5.64],[2.5,1.65],[11.2,6.9]]:[[9.58,-3.38],[4.55,2.54],[14.79,3.63],[-5.29,4.71]]
    shape.forEach(([x,z],i)=>player(x,z,Math.atan2(1.953-z,3.118-x),kit,shorts,i%2?-1:1))
  }
  mesh(new T.IcosahedronGeometry(.116,1),chalk,3.118,grass+.115,1.953)
  for(let i=0;i<5;i++){
    const a=i*2*pi/5
    mesh(new T.IcosahedronGeometry(.042,0),ink,3.118+.092*Math.cos(a),grass+.165,1.953+.092*Math.sin(a))
  }
  person(-1.18,grass,11.84,pi,'#efb550')
  person(6.36,grass,-11.85,0,'#efb550')

  layer('stands')
  const run=.8,rise=.4,cx=25.55,cz=12.25,inner=.95
  const sideStart=cz+inner,endStart=cx+inner
  const marks=['#0d4363','#105574','#196681','#097a85','#268e92']
  // 端看台两组白色座椅排出 J、H，隔着正中的球员通道。
  const letters=[['11111','00100','00100','00100','00100','10100','01100'],
                 ['10001','10001','10001','11111','10001','10001','10001']]
  function colour(kind,row,section,i,n,offset,vip){
    if(vip)return i===0||i===n-1?amber:row===3?'#8c583d':'#264860'
    if(kind==='end'){
      if((section===2||section===3)&&row>0&&row<8&&letters[section-2][7-row][i]==='1')return cream
      if(section===2||section===3)return row===8?pool:deep
      if((section===0||section===5)&&row===Math.floor(i/2)+2)return cream
      if((section===0||section===5)&&row===Math.floor(i/2)+3)return amber
      return marks[(Math.floor(row/3)+section%3)%marks.length]
    }
    const wave=1.36+1.24*Math.sin(offset*.39)+.32*Math.cos(offset*.79)
    if(Math.abs(wave-row)<.31)return offset<-14||offset>14?amber:cream
    return wave>row?(row?lake:pool):(row===3?marks[0]:deep)
  }
  // 座斗用双面材质的连续折板表示坐垫、靠背和圆肩，每席 8 个三角面。
  function seat(kind,x,z,nx,nz,y,c,wide=false){
    count[kind]++
    const at=(u,h,v)=>[x+nz*u+nx*v,y+h,z-nx*u+nz*v]
    const scale=wide?1.14:1
    const profile=[[-.232,.376,.18],[-.167,.409,.216],[.122,.375,.214],[.221,.722,.21],[.236,.788,.159]]
    let a,b
    for(const [v,h,r] of profile){
      const l=at(-r*scale,h,v),d=at(r*scale,h,v)
      if(a)quad(c,a,l,d,b)
      a=l;b=d
    }
    const seed=Math.abs(Math.round(x*151+z*413+y*317))
    if(seed%11>2&&seed%37!==1)return
    spectators++
    const jersey=[deep,cream,copper,sky,pool,amber][seed%6],skin=seed%2?'#e6ad7b':'#b77a55'
    rod(jersey,at(0,.507,.035),at(0,.886,-.052),.173,6)
    mesh(new T.IcosahedronGeometry(.138,0),skin,...at(0,1.042,-.088))
    mesh(new T.IcosahedronGeometry(.143,0).scale(1,.68,1),ink,...at(0,1.114,-.071))
    for(const s of sides){
      rod(ink,at(.078*s,.471,0),at(.107*s,.409,-.241),.076,5)
      rod(ink,at(.107*s,.409,-.241),at(.104*s,.098,-.292),.061,5)
      rod(jersey,at(.127*s,.811,-.029),at(.197*s,seed%3?.581:1.17,-.224),.051,5)
    }
  }
  // 连续底座、踏面、座椅下的同排长凳。沿球门和边线共用同一参数化断面。
  function rowBox(axis,s,a,b,v,top,h,d,c){
    if(axis==='end')box(c,s*v,top-h/2,s*(a+b)/2,d,h,b-a)
    else box(c,(a+b)/2,top-h/2,s*v,b-a,h,d)
  }
  function bank(axis,s,a,b,k,section,n,vip=false){
    const end=axis==='end',tag=end?(s>0?'east':'west'):(s>0?'south':'north')
    const v=(end?endStart:sideStart)+(k+.5)*run,y=deck+rise*(k+1)
    const band=(c,vv,top,h,d,start=a,finish=b)=>rowBox(axis,s,start,finish,vv,top,h,d,c)
    band(precast,v,y,y-deck,run)
    band(tread,v,y+.015,.025,.785)
    band(under,v+.019,y+.373,.36,.137,a+.09,b-.09)
    band(ink,v+.029,y+.385,.077,.203,a+.045,b-.045)
    for(let i=0;i<n;i++){
      const u=a+(i+.5)*(b-a)/n
      seat(tag,end?s*v:u,end?s*u:s*v,end?s:0,end?0:s,y,colour(axis,k,section,i,n,u,vip),vip)
    }
  }
  function stairs(axis,s,u,w,start,n,level=0){
    for(let i=0;i<2*n;i++){
      const v=start+(i+.5)*run/2,y=deck+level+(i+1)*rise/2
      rowBox(axis,s,u-w/2,u+w/2,v,y,y-deck,run/2,precast)
      rowBox(axis,s,u-w/2+.022,u+w/2-.022,v-.162,y+.014,.019,.059,step)
    }
  }
  const longBlocks=[[-cx,-18.45,14],[-17.25,-6.55,21],[-5.35,5.35,21],[6.55,17.25,21],[18.45,cx,14]]
  const shortBlocks=[[-cz,-9,6],[-7,-4.54,5],[-3.46,-1,5],[1,3.46,5],[4.54,7,5],[9,cz,6]]
  for(const s of sides){
    for(let k=0;k<4;k++)longBlocks.forEach(([a,b,n],i)=>{
      const vip=s<0&&i===2
      bank('side',s,a,b,k,i,vip?18:n,vip)
    })
    for(const x of [-17.85,-5.95,5.95,17.85])stairs('side',s,x,1.2,sideStart,4)
    // C 口的独立直梯占东南切角 x=26.5..29、z=10.6..13.1，西侧直达场坪。
    for(let k=0;k<9;k++)shortBlocks.forEach(([a,b,n],i)=>{
      const recess=s>0&&i===5&&k<4
      bank('end',s,a,recess?10.55:b,k,i,recess?3:n)
    })
    if(s>0)box(precast,29.36,deck+.8,11.855,.68,1.6,2.61)
    for(const z of [-4,4])stairs('end',s,z,1.08,endStart,9)
    // 最后一排背后的连续 1.60 米看台通道。
    const top=deck+9*rise
    rowBox('end',s,-cz,cz,34.5,top,top-deck,1.6,precast)
    rowBox('end',s,-cz,cz,34.49,top+.016,.027,1.56,tread)
    for(const z of [-8,0,8]){
      // x=27..32 留给下层来的双向梯段，不在楼板洞口上铺台阶。
      rowBox('end',s,z-1,z+1,32.05,deck+2.8,2.8,.1,precast)
      stairs('end',s,z,2,32.1,2,2.8)
      for(const q of sides){
        const lip=z+q*.996
        for(const v of [26.68,28.38,30.05,31.988]){
          const h=rise*(1+Math.floor((v-endStart)/run))
          cyl(rail,s*v,deck+h+.467,lip,.031,.934,6)
        }
        for(const h of [.499,.959]){
          rod(rail,[s*26.656,deck+.4+h,lip],[s*32.029,deck+2.8+h,lip],.031)
        }
      }
      for(const h of [.47,.948])box(rail,s*32.046,deck+2.8+h,z,.074,.061,2.04)
    }
    for(let i=-8;i<=8;i++)cyl(rail,s*35.247,top+.501,i*1.528,.026,1.002,6)
    for(const h of [.23,.618,1])box(ink,s*35.247,top+h,0,.059,.053,24.48)
    for(const t of sides){
      // 端席两侧从第四排平台继续升到第九排，接回上层后通道。
      stairs('end',s,t*12.84,1.18,29.7,5,1.6)
      for(const h of [.45,1.008])rod(rail,[s*29.7,deck+1.67+h,t*13.401],[s*33.68,top+h,t*13.401],.032)
      for(let j=0;j<=4;j++)cyl(rail,s*(29.79+j*.95),deck+2.175+j*.483,t*13.401,.034,1.07,6)
      box(precast,s*34.225,(deck+top)/2,t*12.84,1.05,top-deck,1.18)
      box(ink,s*35.025,top+.488,t*12.23,.55,.963,.07)
      box(ink,s*34.742,top+.488,t*12.84,.073,.963,1.18)
      box(ink,s*34.225,top+.488,t*13.407,1.05,.963,.07)
    }
    for(let i=-15;i<=15;i++)cyl(rail,i*1.698,deck+2.09,s*16.372,.031,.98,6)
    for(const h of [.45,.99])box(ink,0,deck+1.6+h,s*16.372,cx*2,.05,.053)
  }
  // 四个弧角与两侧前四排同高。东南角按直梯背墙分排裁切，保留西侧门前净空。
  for(const sx of sides)for(const sz of sides){
    const recess=sx>0&&sz>0
    const pt=(r,a,y)=>[sx*(cx+r*Math.cos(a)),y,sz*(cz+r*Math.sin(a))]
    const face=(c,p,q,r,t)=>sx===sz?quad(c,p,q,r,t):quad(c,t,r,q,p)
    function band(r,R,y,H,c){
      const start=t=>recess?Math.asin(.91/t):0
      const at=(t,j,h)=>pt(t,start(t)+(pi/2-start(t))*j/14,h)
      for(let j=0;j<14;j++){
        face(c,at(r,j,H),at(r,j+1,H),at(R,j+1,H),at(R,j,H))
        face(c,at(r,j,y),at(r,j+1,y),at(r,j+1,H),at(r,j,H))
        face(c,at(R,j+1,y),at(R,j,y),at(R,j,H),at(R,j+1,H))
      }
      if(recess)face(c,at(r,0,y),at(r,0,H),at(R,0,H),at(R,0,y))
    }
    for(let k=0;k<4;k++){
      const r=inner+k*run,R=r+run,v=(r+R)/2,y=deck+rise*(k+1)
      band(r,R,deck,y+.015,precast)
      band(v-.063,v+.112,y,y+.381,under)
      const n=[3,6,8,11][k]
      for(let j=recess?2:0;j<n;j++){
        const a=(j+.5)*pi/(2*n),[x,,z]=pt(v,a,y)
        seat('corners',x,z,sx*Math.cos(a),sz*Math.sin(a),y,k===1?amber:k===0?pool:k===2?deep:marks[0])
      }
    }
    for(let j=0;j<=6;j++){
      const a=j*pi/12
      cyl(rail,...pt(4.1,a,deck+2.093),.031,.988,6)
      if(j<6)for(const h of [.45,.99])rod(ink,pt(4.1,a,deck+1.6+h),pt(4.1,a+pi/12,deck+1.6+h),.028)
    }
  }
  flush()
  // 前沿分区牌留出全部步梯净宽。
  for(const s of sides){
    for(const [i,[a,b]] of longBlocks.entries()){
      const x=(a+b)/2,vip=s<0&&i===2,bg=vip?copper:i%2?lake:deep
      box(bg,x,deck+.277,s*13.163,b-a-.12,.445,.071)
      const title=vip?'主 席 台   ·   CLUB':i===2?'镜 湖    J I N G H U':(s>0?'S':'N')+' 0'+(i+1)
      sign(title,x,deck+.284,s*13.122,vip?3.4:i===2?4.18:1.01,.346,s<0?0:pi,bg,chalk)
      for(const t of sides)box(amber,x+t*((b-a)/2-.225),deck+.284,s*13.121,.185,.368,.013)
    }
    for(const [a,end] of shortBlocks){
      const b=s>0&&a===9?10.55:end
      box(s>0?deep:lake,s*26.45,deck+.282,(a+b)/2,.084,.449,b-a-.084)
      box(cream,s*26.401,deck+.341,(a+b)/2,.022,.045,b-a-.264)
    }
  }
  const seats=Object.values(count).reduce((n,k)=>n+k,0)
  return {seats,sections:count,club:72,technical:14,spectators,pitch:[46,22],
    gates:[-8,0,8].flatMap(z=>sides.map(s=>[s*27,z]))}
}
