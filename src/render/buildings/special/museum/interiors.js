// Four strata of the collection. All coordinates and the main cut-outs come from the same shell.
function museumInteriors(api,plan,design){
 const {fixture,T,P,PI,TAU,sin,cos,mesh,box,cyl,ball,disk,layer,rod,tube,beam,slab,grid,ellipse,gem,plant,tree,rand,sign,figure}=api
 const [ground,bones,lab,garden]=plan.floors
 const people=[P.rust,P.chalk,P.sea,P.iron,P.gold,P.ink],sides=[-1,1]
 const {levels}=design
 function table(x,y,z,c=P.oak,size=.73){
  const id='table'+x
  fixture(id)
  cyl(P.bronze,x,y+.37,z,.073,.72)
  cyl(P.ink,x,y+.055,z,.291,.088)
  cyl(c,x,y+.766,z,size,.095)
  for(const s of sides){
   const cz=z+s*(size+.28)
   fixture(id+':'+s)
   cyl(P.wood,x,y+.489,cz,.312,.074)
   box(P.wood,x,y+.698,cz+s*.282,.51,.466,.06)
   for(const j of sides)for(const m of sides)rod(P.iron,[x+j*.212,y,cz+m*.2],[x+j*.16,y+.466,cz+m*.151],.026)
   fixture(id)
   cyl(P.chalk,x+.17,y+.827,z+s*.27,.151,.022)
   cyl(P.rust,x+.17,y+.909,z+s*.27,.072,.153,12)
  }
  fixture()
 }
 function display(x,y,z,w,theme,title,caption,note){
  fixture('case'+x)
  box(P.wood,x,y+.434,z,w,.859,1.11)
  box(P.ink,x,y+.89,z,w+.06,.091,1.19)
  box(P.sand,x,y+.952,z,w-.12,.054,1.03)
  box(P.clear,x,y+1.473,z,w,1.11,1.094)
  for(const s of sides)for(const j of sides)box(P.bronze,x+s*(w/2-.017),y+1.475,z+j*.541,.028,1.143,.028)
  box(P.copper,x,y+2.039,z,w+.033,.047,1.13)
  box(P.light,x,y+2.007,z,w-.146,.024,.86)
  const mineral=theme==='mineral'&&y===bones
  sign(api.playable&&mineral?'矿物晶簇':title,x,y+.621,z-.567,w*.87,.256)
  // 旧牌朝向街窗。面向参观动线补一块低位展签，南柜沿用原有牌位。
  if(api.playable){
   if(z<0)sign(caption,x,y+.49,z+.566,w*.84,.483,0,P.deep,P.chalk,note)
   else sign(note,x,y+.318,z-.567,w*.87,.256,PI,P.deep,P.chalk)
  }
  for(let j=-1;j<=1;j++){
   const xx=x+j*w*.293
   if(theme==='mineral'){
    for(let i=0;i<4;i++){
     const h=.28+rand()*.484
     rod(['#5f8791','#e5b161','#75a59b','#b48061'][i],[xx+i*.063-.09,y+.99,z-.082],[xx+i*.08-.095,y+.99+h,z+.1*i-.166],.147,.051,6)
    }
   }else if(theme==='shell'){
    ball(P.stone,xx,y+1.253,z,.291,.284,.09)
    const line=[]
    for(let k=0;k<60;k++){
     const a=TAU*k/28,d=.031+.221*k/60
     line.push([xx+d*cos(a),y+1.252+d*sin(a),z-.113])
    }
    tube(P.bronze,line,.022,58)
    // 窗边三柜朝展厅的一面也能对着展签辨认螺旋纹，保留原来面向街窗的纹路。
    if(api.playable&&z<0)tube(P.bronze,line.map(([u,h])=>[u,h,z+.113]),.022,58)
   }else{
    cyl(P.pine,xx,y+1.12,z,.21,.27,8,.26)
    plant(xx,y+1.24,z,.62)
   }
  }
  fixture()
 }
 function banner(x,y,z,number,caption,wide=4.49){
  box(P.deep,x,y+1.764,z,wide,3.53,.142)
  sign(number,x,y+2.46,z-.083,wide*.87,1.346,PI,null,P.warm)
  sign(caption,x,y+1.29,z-.083,wide*.96,.728,PI,null,P.chalk)
  for(const s of sides)box(P.oak,x+s*wide/2,y+1.766,z,.071,3.55,.16)
 }
 // Landings face the central public gallery. Each flight climbs half a storey.
 for(const [i,y] of plan.floors.entries()){
  layer('fit'+(i+1))
  const height=(plan.floors[i+1]??16.4)-y
  for(const s of sides){
   const zz=.5
   for(const j of sides)box(P.oak,14.28*s,y+.556,zz+j*1.26,4.82,1.095,.113)
   box(P.sea,16.665*s,y+height*.477,zz,.104,height*.95,2.59)
   sign('0'+(i+1),16.583*s,y+height*.662,zz,1.72,1.03,-s*PI/2,P.sea,P.chalk)
   if(i<3){
    for(const j of [0,1]){
     const cx=(j===0?11.96:15.47)*s,dir=j===0?s:-s,cz=zz+(j===0?-.612:.612)
     const n=13,rise=height/(2*n),step=3.51/n,hy=y+height*.5*j
     for(let k=0;k<n;k++){
      const px=cx+dir*(k+.5)*step,py=hy+(k+1)*rise
      box(P.sand,px,py-.107,cz,step+.014,.214,1.194)
      box(P.bronze,px-dir*step*.41,py+.006,cz,.029,.012,1.184)
      if(k%3===0)for(const q of sides)rod(P.iron,[px,py,cz+q*.558],[px,py+.899,cz+q*.558],.024)
     }
     for(const q of sides)rod(P.wood,[cx,hy+.969,cz+q*.558],[cx+3.51*dir,hy+height/2+.969,cz+q*.558],.048)
    }
    box(P.sand,16.04*s,y+height/2-.118,zz,1.139,.236,2.444)
   }else{
    box(P.wood,16.606*s,y+.545,zz,.141,1.09,2.43)
    box(P.wood,11.957*s,y+.545,zz-.616,.116,1.09,1.218)
   }
  }
  const lx=-10.29,ly=y+(height-.26)*.5
  if(api.playable){
   // 设计稿实心井筒按原边界拆成五块井壁，净空贯通楼板，朝北的厅门单独开闭。
   box(P.deep,lx,ly,2.622,2.18,height-.26,.03)
   for(const k of sides){
    box(P.deep,lx+k*1.07,ly,1.48,.04,height-.26,2.314)
    box(P.deep,lx+k*.97,ly,.336,.24,height-.26,.026)
   }
   box(P.deep,lx,ly+1.238,.336,1.7,height-2.736,.026)
  }else box(P.deep,lx,ly,1.48,2.18,height-.26,2.314)
  for(const k of sides){
   if(api.playable)layer('landing'+i)
   box('#9f9f8e',lx+k*.426,y+1.247,.301,.837,2.457,.053)
   if(api.playable)layer('fit'+(i+1))
   box(P.copper,lx+k*.89,y+1.288,.287,.081,2.574,.093)
  }
  sign('0'+(i+1)+'    /    '+levels[i],lx,y+2.85,.288,2.007,.362)
  box(P.light,lx+.966,y+1.09,.252,.077,.157,.041)
  for(const x of [-18.21,-8.22,8.45,18.18]){
   for(const z of [-3.9,2.42]){
    if((i===2||i===1)&&Math.abs(x)<9&&z<0)continue
    cyl(P.stone,x,y+height/2,z,.182,height,12)
    cyl(P.bronze,x,y+.146,z,.206,.282,12)
    cyl(P.oak,x,y+height-.406,z,.186,.5,12,.491)
   }
  }
 }
 layer('fit1')
 // Continuous clear central aisle. Blue lines on the floor lead to the sea.
 for(const x of [-1.66,1.2])box(P.bronze,x,ground+.004,1.315,.043,.008,11.73)
 for(let i=0;i<7;i++){
  const z=-3.33+i*1.55
  for(const s of sides)beam(P.sea,[-.21,ground+.011,z+.265],[-.21+s*.324,ground+.011,z-.06],.066,.013)
 }
 for(const [x,z] of [[-5.73,-1.66],[5.41,-1.55]]){
  fixture('desk'+x)
  disk(P.bronze,x,ground+.92,z,2.44,.69,.904)
  disk(P.stone,x,ground+1.054,z,2.54,.764,.134)
  for(let j=-6;j<=6;j++)box(P.oak,x+.335*j,ground+.492,z-.68*Math.sqrt(1-(.335*j/2.45)**2),.071,.84,.067)
  for(const j of [-1,1]){
   box(P.iron,x+j*1.21,ground+1.27,z,.09,.436,.09)
   box(P.ink,x+j*1.21,ground+1.524,z,.72,.448,.063)
   figure(x+j*.88,ground,z+.89,PI,P.sea)
  }
  sign(x<0?'参 观 咨 询    /    INFO':'入 馆 票 务    /    TICKETS',x,ground+.574,z-.71,2.26,.338)
 }
 for(const [x,z] of [[-6.71,4.28],[5.36,3.08]]){
  fixture('pot'+x)
  disk(P.sand,x,ground+.391,z,1.93,1.02,.387)
  disk(P.wood,x,ground+.485,z,2.03,1.14,.104)
  disk(P.pine,x,ground+.498,z,1.48,.624,.018)
  for(let j=-1;j<=1;j++)plant(x+j*.791,ground+.492,z,1.54)
 }
 fixture()
 // All five shopfronts remain as compact stalls in the two end bays.
 function stall(x,z,w,label,tint,kind){
  fixture(kind)
  box(tint,x,ground+1.58,z,w,3.16,.16)
  box(P.wood,x,ground+.504,z-1.55,w-.29,1,.653)
  box(P.sand,x,ground+1.052,z-1.55,w-.16,.11,.724)
  sign(label,x,ground+2.704,z-.091,w*.94,.599,PI,tint,P.chalk)
  box(P.copper,x,ground+2.301,z-.157,w,.057,.244)
  for(let j=0;j<2;j++)box(P.oak,x,ground+.886+j*.731,z-.296,w-.273,.058,.417)
  for(let j=-2;j<=2;j++){
   const u=x+j*w*.172
   if(kind==='flowers'){
    cyl(P.oak,u,ground+1.28,z-1.58,.166,.34,8,.22);plant(u,ground+1.44,z-1.58,.66)
    ball(j%2?P.rust:P.gold,u,ground+1.942,z-1.547,.136)
   }else if(kind==='music'){
    for(let m=0;m<2;m++){
     box(people[(j+4+m)%6],u,ground+1.233+m*.722,z-.306,.527,.536,.036)
     rod(P.ink,[u,ground+1.233+m*.722,z-.32],[u,ground+1.233+m*.722,z-.373],.211,.211,16)
    }
   }else if(kind==='market'){
    for(let m=0;m<2;m++)box(people[(j+4+m)%6],u,ground+1.161+m*.736,z-.296,.409,.47,.298)
   }else{
    cyl(P.chalk,u,ground+1.144,z-1.49,.265,.073,12)
    cyl(kind==='food'?P.rust:P.gold,u,ground+1.204,z-1.49,.204,.092,12)
   }
  }
 }
 for(const [x,z,w,label,color,kind] of design.stalls)stall(x,z,w,label,P[color],kind)
 table(-18.72,ground,.06,P.oak,.5)
 table(19.25,ground,-3.06,P.sand,.484)
 for(const [i,[x,z,a]] of [[-4.83,-3.1,.27],[4.22,-3.15,-.65],[-1.87,2.4,1.33],[7.69,.12,2.4],[-8.89,-2.04,-.69],[1.92,4.89,3.14],[-16.66,-3.49,1.03],[12.65,-2.55,.2],[2.47,.64,1.11]].entries())
  figure(x,ground,z,a,people[i%6],i===6?.75:1)
 layer('whale')
 // Sculpted baleen whale, with paired flukes, flippers, ventral pleats and suspension cables.
 const whale=[[-6.48,.19,.14,3.48],[-5.7,.32,.224,3.26],[-4.42,.463,.38,3.14],[-2.67,.63,.53,3.04],[-.3,.85,.679,2.992],[1.91,.906,.751,3.032],[3.26,.776,.67,3.05],[4.11,.612,.442,3.09],[4.74,.23,.201,3.15],[4.915,.035,.032,3.18]]
 function wp(i,a){const [x,w,h,y]=whale[i];return [x,y+h*sin(a),2.18+w*cos(a)]}
 for(let k=0;k<24;k++){
  const a=TAU*(k+.4)/24
  grid(k<13||k>22?'#2b6272':'#b5d6ce',whale.map((_,i)=>[wp(i,a),wp(i,a+TAU/24)]))
 }
 for(let i=0;i<9;i++)tube('#699699',whale.slice(4,9).map((_,j)=>wp(j+4,PI*(1.126+i*.088))),.013,11)
 for(const q of sides){
  ball(P.ink,3.36,3.16,2.18+.756*q,.086,.079,.044)
  tube(P.ink,[wp(6,q===1?-.118:PI+.118),wp(7,q===1?-.107:PI+.107),wp(8,q===1?-.046:PI+.046),[4.92,3.17,2.18]],.025)
  grid('#347485',[[[1.66,2.93,2.18+.62*q],[2.55,2.94,2.18+.62*q]],[[1,2.54,2.18+1.64*q],[1.72,2.52,2.18+1.76*q]],[[.24,2.26,2.18+2.35*q],[.33,2.28,2.18+2.43*q]]])
  grid('#2d6373',[[[-6.47,3.48,2.18],[-5.78,3.39,2.18]],[[-6.87,3.61,2.18+q*.73],[-5.88,3.43,2.18+q*.75]],[[-7.24,3.75,2.18+q*1.61],[-7.16,3.72,2.18+q*1.63]]])
 }
 for(const x of [-5.06,.08,3.63])rod(P.iron,[x,3.32,2.18],[x,4.36,2.18],.012)
 // Second floor side exhibits.
 layer('fit2')
 for(const s of sides){
  banner(20.15*s,bones,1.07,'02',s<0?'远古海洋':'化石工场',3.71)
  display(s*14.23,bones,-3.56,3.18,'mineral','古生物化石',
   s<0?'海水留下的晶体':'矿物的棱与面',s<0?'海水蒸发后，盐分会逐渐结成晶体。':'转个角度，看看哪一面最先反光。')
  display(s*(14.23+5.653),bones,-3.56,3.18,'shell','螺旋的外壳',
   s<0?'菊石的螺旋壳':'化石拓印',s<0?'从壳心往外看，每一圈都比上一圈宽。':'顺着凸起的线条，找出螺旋的起点。')
  figure(17.51*s,bones,-2.03,s,people[s+1])
 }
 layer('fit3')
 for(const s of sides){
  banner(s*20.05,lab,.97,'03',s<0?'岩石与时间':'标本修复室',3.727)
  display(14.3*s,lab,-3.93,3.84,s===1?'shell':'mineral',s===1?'化石切片':'矿物晶体',
   s>0?'小家鼠的骨骼':'晶簇的生长',s>0?'找找弯曲的门齿，再沿脊柱看一节节变细的尾椎。':'这些晶体长在一起，尖端却朝着不同方向。')
  figure(10.69*s,lab,-2.78,-s*1.1,people[2+s])
  figure(4.38*s,lab,3.86,PI,people[3+s])
  for(let j=0;j<2;j++){
   const x=s*(18.53+j*2.31)
   fixture('work'+x)
   box(P.oak,x,lab+.91,-2.83,1.86,.137,1.08)
   for(const u of sides)for(const v of sides)box(P.iron,x+.784*u,lab+.43,-2.83+v*.41,.061,.861,.061)
   box(P.stone,x-.15,lab+.993,-2.81,.754,.034,.61)
   gem(P.bronze,x-.18,lab+1.095,-2.83,.28,.138,.21)
   rod(P.ink,[x+.72,lab+.982,-2.54],[x+.56,lab+1.586,-2.51],.031)
   rod(P.ink,[x+.56,lab+1.586,-2.51],[x,lab+1.49,-2.8],.029)
   cyl(P.pine,x,lab+1.485,-2.8,.173,.178,9,.065)
   cyl(P.warm,x,lab+1.39,-2.8,.154,.022)
   fixture('stool'+x)
   cyl(P.sea,x,lab+.49,-3.717,.367,.117)
   cyl(P.iron,x,lab+.23,-3.717,.069,.462)
   fixture()
  }
 }
 display(-12.87,lab,4.22,3.24,'shell','菊石与贝类',null,'从壳心到壳口，哪一圈最宽？')
 layer('fit4')
 for(const s of sides){
  banner(20.18*s,garden,1.146,'04',s<0?'观海茶室':'种子库',3.61)
  display(s*14.01,garden,-3.88,3.95,'botany','滨海植物标本',
   s<0?'海岸植物的叶片':'从种子到幼苗',s<0?'俯身看看，哪株植物的叶片最贴近地面？':'沿着茎向上找，最新的叶片藏在哪里？')
  for(let k=0;k<2;k++)table(s*(18.64+2.46*k),garden,-2.559,P.sand,.658)
  figure(8.66*s,garden,-1.19,-s*1.24,people[2+s])
 }
 for(let i=0;i<3;i++){
  const [x,z,a,b]=design.islands[i]
  fixture('island'+i)
  disk(P.stone,x,garden+.346,z,a,b,.342)
  disk(P.oak,x,garden+.497,z,a+.033,b+.034,.162)
  disk(i?P.pine:P.pool,x,garden+.523,z,a-.396,b-.41,.034)
  if(i!==1)tree(x,garden+.481,z,i===0?3.3:2.67,2)
  for(let j=0;j<14;j++){
   const t=TAU*j/14
   plant(x+(a-.91)*cos(t),garden+.513,z+(b-.79)*sin(t),.71+rand()*.937)
  }
 }
 for(let j=-2;j<=2;j++){
  const x=-1.42+j*1.916,z=6.89-.31*j*j
  fixture('bench'+j)
  box(P.wood,x,garden+.484,z,1.674,.12,.58,-j*.179)
  for(const u of sides)box(P.bronze,x+u*.594,garden+.224,z+u*j*.099,.14,.44,.42)
 }
 fixture()
 for(const [i,[x,z,a]] of [[1.59,4.68,-.51],[-2.45,-.11,-1.64],[-5.86,-1.66,1.94],[6.5,-2.32,.32],[-3.98,4.1,.13],[-11.81,-3.94,-1.72]].entries())
  figure(x,garden,z,a,people[i])
}
if(typeof module!=='undefined')module.exports=museumInteriors;

// 三楼东柜。原有螺旋壳最高点 1.537 m，灯底 1.995 m。上层展件、托架和展签
// 与玻璃柜同属一个物品槽，柜体损毁时一起移除。局部 +Z 朝向参观者。
function museumMouse(api,y){
 const {P,box,ball,rod,gem,tube,layer,fixture,sign,sin,cos,PI}=api
 layer('mouse')
 fixture('case14.3')
 const x=14.3,z=-3.93,b=y+1.592
 const bone=P.ivory,joint=P.sand
 const point=(u,h,v=0)=>[x+.59+u,b+h,z+.077+v]
 const link=(a,b,r,s=r,c=bone)=>rod(c,point(...a),point(...b),r,s,7)
 const arc=(p,r,c=bone)=>tube(c,p.map(q=>point(...q)),r,10,6)
 box(P.deep,x,b-.019,z,3.22,.038,.7)
 box(P.copper,x,b-.015,z+.354,3.22,.014,.009)
 box(P.deep,x,b+.193,z-.244,3.22,.386,.028)
 box(P.copper,x-.415,b+.19,z-.224,.007,.289,.008)
 for(const side of [-1,1]){
  box(P.bronze,x+side*1.595,y+1.276,z-.24,.025,.594,.031)
  box(P.copper,x+side*1.595,b+.19,z-.22,.014,.38,.012)
 }
 sign('小家鼠骨架',x-1.016,b+.232,z-.222,1.049,.209,0,P.deep,P.chalk)
 sign('放大模型    /    Mus musculus',x-1.016,b+.084,z-.222,1.069,.091,0,P.deep,P.warm)

 // 尾椎由粗至细，沿尾根接入骶骨。背椎上留出椎突和肋骨之间的空隙。
 const tail=t=>[-.113-.785*t,.228-.184*sin(PI*t*.719)-.04*t,.092*sin(t*6.6)]
 for(let i=0;i<29;i++){
  const t=i/29,r=.016-.011*t
  link(tail(t),tail(t+.031),r,r*.78,i%2?bone:joint)
 }
 const spine=t=>[-.113+t*.604,.228+.089*sin(t*PI)-.002*t,0]
 for(let i=0;i<24;i++){
  const t=i/24,[u,h]=spine(t)
  link(spine(t),spine(t+.042),.019,.013)
  link([u,h,0],[u-.009,h+.026+.009*sin(PI*t),0],.009,.0035,joint)
 }
 arc([[.083,.151,0],[.246,.112,0],[.361,.157,0]],.009,joint)
 for(const s of [-1,1]){
  for(let j=0;j<12;j++){
   const t=j/11,[u,h]=spine(.415+.372*t),r=.061+.034*sin(t*PI),a=.02+.031*(1-t)
   arc([[u,h,0],[u-.023,h-.031,s*r*.81],[u-a,h-.099,s*r],
    [u-a*.82,.154+.025*(t-.4)**2,s*r*.63],[u-a*.29,.117+.039*(t-.5)**2,s*(j<3?.032:.006)]],.0058)
  }
  // 骨盆与后肢的折角、肩胛与前爪分开塑形，保留侧面轮廓。
  arc([[-.145,.212,0],[-.089,.205,.05*s],[.014,.248,.045*s]],.022)
  arc([[-.108,.203,s*.052],[-.037,.16,s*.076],[.022,.25,s*.051]],.01,joint)
  const foot=s>0?0:-.099,paw=s>0?.009:.077
  const hip=[-.048,.214,s*.061],knee=[.06+foot*.51,.117,s*.088],heel=[-.102+foot,.046,s*.083]
  const shoulder=[.366,.179,s*.079],elbow=[.281+paw,.086,s*.093]
  const wrist=[.38+paw,.019,s*.106],ankle=[.026+foot,.014,s*.099]
  gem(bone,...point(.326,.237,s*.079),.057,.055,.014)
  link([.314,.241,s*.079],shoulder,.021,.012)
  for(const q of [knee,heel,hip,shoulder,elbow])ball(joint,...point(...q),.017,.016,.015,0,8)
  link(hip,knee,.016,.012);link(knee,heel,.014,.009)
  link([knee[0],knee[1]-.019,knee[2]],heel,.006,.005)
  link(heel,ankle,.012,.007)
  link(shoulder,elbow,.012,.009);link(elbow,wrist,.009,.007)
  link([elbow[0]-.014,elbow[1]+.021,s*.09],wrist,.006,.004)
  for(const [p,count] of [[ankle,5],[wrist,4]])for(let j=0;j<count;j++){
   const a=j-(count-1)*.5
   link(p,[p[0]+.059-.005*a*a,.006,p[2]+a*.016],.0055,.0028)
  }
 }
 // 脑颅、颧弓、下颌与两对门齿。两侧空出的眼眶能透出背板。
 ball(bone,...point(.509,.238,0),.095,.075,.081)
 gem(bone,...point(.633,.206,0),.095,.036,.045)
 link([.49,.258,0],[.708,.201,0],.042,.017)
 for(const s of [-1,1]){
  arc([[.513,.219,s*.059],[.557,.175,s*.081],[.61,.173,s*.065],[.645,.214,s*.026]],.012)
  arc([[.526,.215,s*.04],[.54,.152,s*.049],[.621,.132,s*.035],[.682,.138,s*.011]],.012)
  arc([[.692,.201,s*.011],[.719,.179,s*.01],[.716,.152,s*.009]],.009,P.gold)
  link([.67,.138,s*.01],[.707,.155,s*.01],.008,.005,P.gold)
 }
 fixture()
}
