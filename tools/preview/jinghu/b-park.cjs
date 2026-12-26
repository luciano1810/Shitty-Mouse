// B 案湖畔公园。以下地块及门厅坐标均为城市世界坐标，入模时才平移。
'use strict'
module.exports=({T,city,layer,mesh,box,cyl,rod,person,sign})=>{
  layer('park')
  const pi=Math.PI,S=[-1,1],at=(x,y,z)=>[x-623,y,z-437.5]
  const B=(c,x,y,z,...a)=>box(c,...at(x,y,z),...a)
  const C=(c,x,y,z,...a)=>cyl(c,...at(x,y,z),...a)
  const P=(x,y,z,a,c)=>person(...at(x,y,z),a,c)
  const R=(c,a,b,r,n=5)=>rod(c,at(...a),at(...b),r,n)
  const white='#fff8df',pine='#174c49',jade='#34765e',steel='#284e50',oak='#b3794c'
  const stone='#e5d4b8',clay='#d8623e',sand='#f1cb8e',grass='#a0bb79',ink='#283e48'
  const ball=(c,x,y,z,r)=>mesh(new T.IcosahedronGeometry(r,0),c,...at(x,y,z))

  // 透空围网和中网。单层细线网只使用窄条面，避免为每根金属丝生成圆柱。
  function net(x,z,u,v,h,posts,centre=false){
    const length=Math.hypot(u-x,v-z),base=.16
    const p=(t,y)=>at(x+(u-x)*t,y+base,z+(v-z)*t)
    const wire=[],quad=(a,b,c,d)=>wire.push(...a,...b,...c,...c,...d,...a)
    const k=Math.ceil(length/(centre?.17:.33)),n=Math.ceil(h/(centre?.125:.26))
    for(let j=1;j<k;j++){
      const a=(j/k)-.007/length,b=(j/k)+.007/length
      quad(p(a,.04),p(a,h),p(b,h),p(b,.04))
    }
    for(let j=1;j<n;j++){
      const y=h*j/n
      quad(p(0,y-.006),p(0,y+.006),p(1,y+.006),p(1,y-.006))
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(wire,3))
    mesh(g,centre?ink:'#5b8577')
    for(let j=0;j<=posts;j++)rod(pine,p(j/posts,-.04),p(j/posts,h+.05),.043,6)
    rod(centre?white:pine,p(0,h),p(1,h),centre?.032:.024,5)
    rod(pine,p(0,.04),p(1,.04),.018,5)
  }

  // 两位对打球员用分开的手臂、球拍和屈膝姿势。
  function player(x,z,s,shirt){
    const pt=(a,h,b)=>[x+s*a,h+.16,z+s*b]
    const limb=(c,a,b,r)=>R(c,pt(...a),pt(...b),r)
    const skin='#b68361'
    for(const d of S){
      const knee=[.13+.16*d,.46,d*.24],ankle=[d*.28,.1,d*.33]
      limb(white,ankle,[d*.28+.17,.08,d*.33],.085)
      limb(skin,knee,ankle,.077)
      limb(ink,[0,.84,d*.1],knee,.109)
    }
    limb(shirt,[0,.78,0],[.12,1.24,0],.2)
    limb(skin,[.14,1.19,0],[.2,1.46,0],.101)
    ball(skin,...pt(.21,1.46,0),.168)
    C(white,x+s*.2,1.73,z,.166,.12,8)
    B(white,x+s*.36,1.703,z,.21,.038,.23)
    const hand=[.56,1.08,.33]
    limb(shirt,[.11,1.22,.09],[.15,1.13,.32],.099)
    limb(skin,[.15,1.13,.32],[.32,.99,.39],.069)
    limb(skin,[.32,.99,.39],hand,.059)
    limb(shirt,[.12,1.22,-.1],[.2,1.12,-.33],.095)
    limb(skin,[.2,1.12,-.33],[.53,1.15,-.28],.063)
    limb(ink,[.53,1.06,.25],[.7,1.2,.66],.028)
    const ring=new T.TorusGeometry(.192,.022,4,12).scale(1.28,1,1)
    ring.rotateZ(.31).rotateY(-1.18)
    mesh(ring,pine,...at(...pt(.76,1.23,.82)))
    for(const i of [-1,0,1])limb(white,[.685,1.17+i*.062,.65],[.835,1.29+i*.062,.99],.009)
  }
  function court(x,z,w,existing){
    const a=w/2,b=4.5,left=x-a,right=x+a,front=z+b,back=z-b
    const line=(u,v,dx,dz)=>B(white,x+u,.156,z+v,dx,.015,dz)
    B('#8d9c89',x,.05,z,w,.1,9)
    B(existing?'#659377':jade,x,.102,z,w-.03,.055,8.97)
    const l=a-1.19,d=2.71
    B(existing?'#57979a':clay,x,.137,z,l*2+.42,.02,d*2+.42)
    for(const s of S){
      line(s*l,0,.063,2*d+.06)
      line(0,s*d,l*2,.063)
      line(0,s*2.06,l*2,.056)
      line(s*l*.538,0,.054,4.12)
      line(s*(l-.092),0,.185,.047)
    }
    line(0,0,l*1.076,.056)
    net(x,z-3.06,x,z+3.06,.77,1,true)
    for(const u of [left+.06,right-.06])net(u,back+.06,u,front-.06,1.96,4)
    const door=x-1.56
    net(left+.06,back+.06,right-.06,back+.06,1.49,6)
    net(left+.06,front-.06,door-.68,front-.06,1.49,2)
    net(door+.68,front-.06,right-.06,front-.06,1.49,3)
    B(pine,door-1.31,1.32,front-.027,1.16,.48,.07)
    sign(existing?'01':'02',...at(door-1.31,1.32,front+.016),1.09,.42,0,pine,white)
    if(existing){
      P(x-4.33,.16,z-.66,1.86,white)
      P(x+4.87,.16,z+1.21,-1.85,clay)
    }else{
      player(x-l+.54,z-.7,1,'#f7cf52')
      player(x+l-.61,z+.46,-1,'#cbe8f1')
      ball('#e6f842',x-l+1.66,1.47,z+.1,.076)
      for(const v of [.03,.21,.38])ball('#e6f842',left+.53,.21,z+3.61+v,.064)
      B(oak,right-2.42,.52,z+3.91,2.06,.1,.39)
      for(const i of S)B(pine,right-2.42+i*.77,.32,z+3.91,.09,.44,.39)
      B(ink,right-2.68,.71,z+3.91,.74,.29,.34)
      B(sand,right-2.6,.77,z+3.91,.066,.23,.355)
      C('#64b6bf',right-1.92,.73,z+3.91,.08,.3,8)
      C(white,right-1.92,.901,z+3.91,.065,.06,8)
    }
  }
  court(670,406.5,14,true) // fl-0528 原地
  court(659.25,418.75,12,false) // 东南角 (665.25,423.25) 退水线 5.85m

  // 连续铺地随两条东门轴线放坡，对接 ground.cjs 中距水线 2.75m 的环湖路。
  const shore=city.lagoons.find(l=>l.name==='镜湖').points
  const bank=shore.map(([x,z],i)=>{
    const a=shore[(i+shore.length-1)%shore.length],b=shore[(i+1)%shore.length]
    const dx=b[0]-a[0],dz=b[1]-a[1],k=2.62/Math.hypot(dx,dz)
    return [x+k*dz,z-k*dx]
  })
  function shoreX(z){
    let result=Infinity
    for(let i=0;i<bank.length;i++){
      const [x0,z0]=bank[i],[x1,z1]=bank[(i+1)%bank.length]
      if((z0<=z&&z<z1)||(z1<=z&&z<z0))result=Math.min(result,x0+(x1-x0)*(z-z0)/(z1-z0))
    }
    return result
  }
  function mat(c,l,r,a,b,y=.122){B(c,(l+r)/2,y/2,(a+b)/2,r-l,y,b-a)}
  function landing(a,b){
    mat('#ebdfca',650.5,656.82,a,b,.13)
    const pts=[]
    for(let j=0;j<8;j++){
      const z=a+(b-a)*j/8,q=a+(b-a)*(j+1)/8
      const ne=at(shoreX(z),.031,z),se=at(shoreX(q),.031,q)
      const nw=at(656.82,.13,z),sw=at(656.82,.13,q)
      pts.push(...nw,...sw,...se,...nw,...se,...ne)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    mesh(g,'#ebdfca')
    for(let j=0;j<6;j++)B(stone,651.11+j,.135,(a+b)/2,.029,.009,b-a)
  }
  landing(435,438)
  landing(447,450)
  // 12.6×5.45m 的公园范围含门前开敞小径；转角顺着停车连廊止于 Z442.4。
  mat('#bfcc92',651.65,657.1,429.8,442.4,.081)
  mat('#edddc2',650.5,651.98,427.66,447,.098)
  mat(stone,651.98,657.1,433.57,435,.1)
  mat(stone,651.98,657.1,438,439.34,.1)
  mat(stone,655.76,657.1,429.65,433.57,.1)
  mat(stone,655.76,657.1,439.34,442.4,.1)
  // 两座球场入口共用一条步行小街，场南将原有喷泉落到小广场中央。
  mat('#eee1c6',651.66,652.99,412.19,428.97,.116)
  mat(stone,652.99,669.21,411.7,414.22,.096)
  mat(stone,667.68,669.21,411,411.7,.087)
  mat('#e8d4b5',652.99,662.25,423.25,428.97,.108)
  mat('#ebdfca',651.98,657.1,428.97,430.15,.119)
  for(let j=0;j<5;j++)B('#d2bc97',654.12+j*1.47,.111,426.11,.03,.012,5.7)
  C('#c39565',658.86,.237,426.37,1.53,.26,22)
  C(white,658.86,.391,426.37,1.59,.11,22)
  C('#59b2bb',658.86,.454,426.37,1.39,.035,22)
  for(let i=0;i<6;i++){
    const a=pi*i/3,u=Math.cos(a),v=Math.sin(a)
    for(let j=0;j<4;j++){
      const q=t=>[658.86+(1.09-t*.78)*u,.47+1.59*t*(1-t),426.37+(1.09-t*.78)*v]
      R('#c8f2e9',q(j/4),q((j+1)/4),.024,4)
    }
  }
  C('#c7e8d8',658.86,.71,426.37,.052,.49,6)

  function bench(x,z,a,w=2.25){
    const part=(c,u,y,v,dx,h,d)=>B(c,x+Math.cos(a)*u+Math.sin(a)*v,y,z-Math.sin(a)*u+Math.cos(a)*v,dx,h,d,a)
    for(const s of S){
      part(steel,s*w*.39,.29,0,.093,.58,.36)
      part(steel,s*w*.39,.7,-.218,.071,.67,.065)
    }
    for(let j=0;j<3;j++)part(oak,0,.592,j*.15-.15,w,.082,.135)
    for(let j=0;j<2;j++)part(oak,0,.829+j*.168,-.2,w,.14,.076)
  }
  function tree(x,z,h,seed){
    const r=h*.29,leaf=['#518861','#87ac61','#669b6a','#a0ba67']
    C('#825c43',x,h*.31,z,.119,h*.62,7)
    for(let i=0;i<3;i++){
      const angle=seed+i*2*pi/3,dx=Math.sin(angle)*r*.51,dz=Math.cos(angle)*r*.51
      R('#886046',[x,h*.33,z],[x+dx,h*.67,z+dz],.072)
      const g=new T.DodecahedronGeometry(1,0).scale(.77*r,r*(.81+.08*i),.8*r)
      mesh(g,leaf[(seed+(i===0?1:0))%4],...at(x+dx,h*(.668+.036*i),z+dz),angle)
    }
    mesh(new T.DodecahedronGeometry(1,0).scale(r*.73,r*.71,r*.74),leaf[(seed+1)%4],...at(x,h*.83,z))
  }
  function bed(x,z,w,d,h,seed){
    B('#d7c29d',x,.21,z,w,.42,d)
    B(grass,x,.419,z,w-.15,.047,d-.15)
    tree(x,z,h,seed)
    for(let j=0;j<7;j++){
      const a=j*2*pi/7+.28,k=j%3===0?.32:.255
      const u=x+Math.cos(a)*(w*.5-.34),v=z+Math.sin(a)*(d*.5-.34)
      ball(j%2?'#609555':'#83ad61',u,.516,v,k)
      if(j%2)ball(j===3?white:'#ffd17c',u,.516+k,v,.081)
    }
  }
  bed(653.84,431.78,3.43,3.01,4.48,2)
  bed(653.84,440.93,3.43,2.53,3.95,0)
  bench(653.82,433.93,0)
  bench(653.82,439,pi)
  bed(654.44,425.15,1.94,2.28,3.63,1)
  bench(654.4,426.72,0,1.9)
  bench(661.68,426.21,-pi/2)
  bed(664.24,424.85,1.62,1.74,3.52,2)
  bench(657.18,432.35,1.96,1.78)
  bench(656.56,441.23,1.28,1.92)
  tree(659.58,430.65,4.4,0)
  tree(657.45,444.43,3.95,2)
  tree(659.05,445.86,3.45,1)
  // 地下通道上方只铺装，无树穴和构筑物基础。
  for(const [x,z,h] of [[652.14,432.9,2.14],[652.14,439.53,2.14],[656.15,424.12,2.14],[666.04,412.28,2.14]]){
    C(steel,x,h/2,z,.052,h,7)
    C('#fff4c9',x,h+.1,z,.128,.246,7)
    C(pine,x,h+.265,z,.199,.079,8)
  }
  P(652.83,.13,436.2,1.25,clay)
  P(656.8,.13,437.11,-1.83,pine)
  P(655.41,.11,427.74,-.18,white)
  P(660.52,.11,424.61,2.2,'#427e99')
  P(663.83,.096,412.78,1.73,clay)
  P(659.21,.08,448.34,1.42,oak)
  P(661.55,.029,439.63,.07,'#e9ac57')
}
