'use strict'

// 西主馆首层。各区与场地共用米制轴网，外墙、楼板与交通核由主体统一装配。
module.exports=({T,layer,box,cyl,rod,mesh,sign,person})=>{
  layer('rooms')
  const F=.13,pi=Math.PI,side=[-1,1]
  const ink='#163b43',deep='#164f57',lake='#247b78',mint='#89bcb0',sky='#599aa5'
  const sun='#ed9d46',orange='#de6337',oak='#cc9058',maple='#e3b87e',white='#fff7dc'
  const wall='#ddd7bd',steel='#638288',black='#293a43',rubber='#44595c',red='#bd4937'
  const at=(c,x,z,w,d,h,y=0)=>box(c,x,F+y+h/2,z,w,h,d)
  const p=(x,h,z)=>[x,F+h,z]
  const bar=(c,a,b,r=.027)=>rod(c,p(...a),p(...b),r,6)
  const ball=(x,h,z,r=.11,c=white)=>mesh(new T.IcosahedronGeometry(r,1),c,x,F+h,z)
  const mat=(c,l,r,a,b,h=.025)=>at(c,(l+r)/2,(a+b)/2,r-l,b-a,h)
  const tag=(text,x,y,z,w,h,yaw,bg=ink)=>sign(text,x,y+F,z,w,h,yaw,bg,white)
  const frame=(x,z,rot,c)=>box(c,x,F+.027,z,.6,.018,.6,rot)

  // 西门进来见到十字厅。橙色路线通往观众楼梯，青色路线绕过场地去更衣和训练。
  mat('#d8d1bb',-35.53,-15.67,-1.8,1.8)
  mat('#d8d1bb',-25.58,-15.72,1.8,13.33)
  mat('#d8d1bb',-24.69,-17.49,13.33,16.53)
  mat('#d8d1bb',-25.58,-23.31,-13.96,-1.8)
  mat('#d8d1bb',-25.58,-19.86,-15.88,-11.17)
  for(const t of side){
    mat('#d4c8a8',-15.58,1.91,13.99*t-1.6,13.99*t+1.6)
    for(let i=0;i<16;i++)at('#bdb596',-15.08+i*1.03,13.99*t,.018,3.19,.005,.026)
    at(lake,-7.3,12.79*t,16.67,.108,.013,.03)
  }
  at(sun,-27.75,-.53,14.16,.21,.009,.028)
  at(sun,-20.78,7.57,.21,17.53,.012,.029)
  at(lake,-24.49,-6.47,.117,14.96,.009,.029)
  at(lake,-20.21,.97,8.68,.117,.009,.029)
  at(lake,-22.31,-13.84,4.36,.117,.009,.029)
  for(const z of [3.46,6.85,10.24,13.63])for(const q of side)
    box(sun,-20.78+q*.16,F+.049,z,.48,.013,.078,q*-.72)
  for(let i=0;i<4;i++)frame(-32.88+i*1.86,-.53,pi/4,sun)

  // 两队各有一间更衣室。另两扇门分别通运动康复和战术会议室。
  const west=-33.32,east=-25.75
  const suites=[
    [-13.18,-7.48,-10.53,'A  /  主队更衣',deep],
    [-7.48,-2,-4.64,'B  /  客队更衣',orange],
    [2,7.72,4.38,'运动康复',lake],
    [7.72,13.18,10.21,'战术室  /  队务',deep]
  ]
  function partition(x,z,w,d){
    at(wall,x,z,w,d,3.24)
    at(deep,x,z,w+.018,d+.018,.196)
    at(ink,x,z,w+.045,d+.045,.09,3.24)
  }
  const upright=(x,a,b)=>partition(x,(a+b)/2,.135,b-a)
  for(const z of [-13.18,-7.48,-2,2,7.72,13.18])partition((west+east)/2,z,east-west,.134)
  for(const [lo,hi,d,title,colour] of suites){
    mat(lo<0?'#b9c6ba':lo<5?'#b7d2c8':'#cdac80',west,east,lo,hi)
    upright(west,lo,hi)
    upright(east,lo,d-.84)
    upright(east,d+.84,hi)
    at(colour,east,d,.16,1.69,.886,2.44)
    for(const t of side)at(colour,east,d+t*.855,.2,.086,2.51)
    tag(title,east+.09,2.83,d,1.64,.36,pi/2,colour)
    // 门扇朝室内贴墙打开，门外不占用公共走廊。
    at(colour,east-.485,d-.807,.91,.057,2.272,.055)
    at(mint,east-.48,d-.774,.623,.024,.765,1.195)
    at(sun,east-.811,d-.74,.162,.032,.052,1.034)
  }
  function changing(lo,hi,index){
    const accent=index?orange:deep,z=(lo+hi)/2
    for(let j=0;j<10;j++){
      const u=-32.69+j*.606,shade=j%2?accent:index?'#ca613c':'#146866'
      at(shade,u,lo+.39,.59,.574,2.025,.058)
      at(white,u,lo+.69,.172,.03,.079,1.717)
      at(sun,u+.16,lo+.703,.047,.05,.164,1.059)
      for(let k=0;k<3;k++)at(ink,u,lo+.686,.194,.02,.025,.208+.047*k)
    }
    for(const x of [-31.18,-28.47]){
      at(oak,x,z,.66,2.74,.101,.431)
      for(const t of side){
        at(ink,x,z+t*1.06,.53,.085,.431)
        at(maple,x+t*.211,z,.023,2.69,.013,.532)
      }
      for(let i=0;i<2;i++)at(i?white:accent,x,z-.73+i*.66,.605,.38,.048,.553)
      at(white,x+.301,z-.07,.042,.38,.255,.324)
    }
    // 靠内墙的开放式挂衣格、鞋柜和长镜。
    at(oak,-32.94,z+.45,.517,3.89,.43)
    at(steel,-33.164,z+.45,.157,3.89,2.18)
    for(let j=0;j<5;j++){
      const q=z-.99+j*.72
      at(wall,-32.92,q-.33,.534,.041,2.06,.4)
      at(accent,-32.86,q,.29,.432,.67,1.039)
      at(white,-32.693,q,.034,.101,.233,1.269)
      at(black,-32.86,q,.379,.291,.14,.447)
    }
    at(sky,-28.72,hi-.129,3.91,.058,1.26,.98)
    at(white,-28.72,hi-.18,3.99,.097,.076,.924)
    person(-29.96,F+.025,z+.411,-1.53,accent)
  }
  changing(-13.18,-7.48,0)
  changing(-7.48,-2,1)

  // 康复床、理疗推车和拉伸垫。两床都能从侧面到达。
  for(const z of [3.38,5.97]){
    for(const t of side)at(steel,-30.31+t*.823,z,.102,.69,.711)
    at(white,-30.31,z,2.174,.83,.125,.654)
    at(lake,-30.31,z,2.144,.824,.124,.78)
    at('#f0ebd0',-31.04,z,.507,.734,.104,.902)
    for(let i=0;i<3;i++)at(i===2?mint:white,-29.53,z,.275,.66,.06,.91+i*.063)
    at(white,-28.51,z,.476,.558,.823)
    at(steel,-28.51,z,.551,.597,.07,.821)
    for(let i=0;i<2;i++)cyl(i?sky:orange,-28.51,F+.995,z+i*.196-.102,.086,.189,8)
    for(const t of side)cyl(ink,-28.333,F+.091,z+t*.19,.065,.142,7)
    mat(lake,-33,-32.18,z-.998,z+.998,.046)
  }
  at(white,-27.62,7.283,2.7,.58,1.99)
  for(let i=0;i<4;i++)at(mint,-28.59+i*.647,6.972,.581,.081,.788,1.138)
  at(red,-27.61,6.913,.66,.046,.179,1.421)
  at(red,-27.61,6.912,.174,.049,.637,1.193)
  person(-29.07,F+.025,4.61,-2.2,white)

  // 战术桌与磁贴战术板，垂直地面上的缩小球场可从桌子两侧观看。
  at(deep,-33.195,10.35,.132,3.762,1.954,.87)
  for(const q of side){
    at(white,-33.119,10.35+q*1.706,.025,.026,1.615,1.04)
    at(white,-33.119,10.35,.025,3.423,.029,1.836+q*.8)
    for(let i=0;i<5;i++)cyl(q>0?orange:mint,-33.047,F+1.26+i*.289,10.34+q*(.28+(i*7%5)*.219),.063,.107,6)
  }
  at(white,-33.119,10.35,.025,.028,1.602,1.037)
  for(const t of side)at(ink,-29.7+t*1.3,10.47,.102,1.026,.737)
  at(oak,-29.7,10.47,3.716,1.304,.102,.722)
  for(const t of side)for(let i=-1;i<=1;i++){
    const x=-29.7+i*1.114,z=10.47+t*1.091
    cyl(ink,x,F+.274,z,.069,.49,6)
    at(lake,x,z,.519,.53,.113,.47)
    at(deep,x,z+t*.247,.509,.086,.488,.5)
    at(white,x,10.47+t*.324,.441,.317,.017,.832)
    at(steel,x,10.47+t*.324,.314,.018,.017,.853)
  }
  at(ink,-31.073,10.414,.482,.693,.031,.835)
  at(steel,-31.276,10.414,.054,.683,.426,.866)

  // 比赛服务台靠练球馆布置，西、南两股客流在台前合流，始终让开楼梯正面。
  at(deep,-18.585,8.48,.742,5.134,1.013)
  at(maple,-18.585,8.48,.891,5.239,.122,1.015)
  for(let i=0;i<22;i++)at(wood(i),-18.979,6.009+i*.235,.062,.127,.846,.104)
  function wood(i){return i%5===1?maple:oak}
  tag('比赛服务   /   球队报到',-19.039,.676,8.48,3.654,.481,-pi/2)
  for(const z of [7.24,9.75]){
    at(black,-18.54,z,.126,.712,.404,1.208)
    at(mint,-18.465,z,.021,.61,.306,1.244)
    at(white,-18.59,z+.643,.32,.424,.036,1.145)
    person(-17.61,F+.028,z,-pi/2,lake)
  }
  at(oak,-16.364,8.51,.637,5.106,1.283)
  for(let i=0;i<7;i++)at(white,-16.698,6.383+i*.692,.051,.624,.96,.185)
  person(-19.66,F+.025,7.446,pi/2,sun)

  // 通高练球馆。两块半区共用一条中线，门后与边界留出独立缓冲带。
  const x=-6.95,y=F+.063
  mat('#26766a',-15.7,1.8,-12,12,.049)
  for(let i=0;i<16;i++){
    const w=13.4/16
    at(i%2?'#57a26c':'#60ab74',x-6.7+w*(i+.5),0,w,19,.023,.04)
  }
  const stripe=(u,v,w,d)=>box(white,x+u,y+.008,v,w,.014,d)
  const arc=(u,v,r,a,n)=>mesh(new T.RingGeometry(r-.04,r+.04,36,1,a,n).rotateX(-pi/2),white,x+u,y+.019,v)
  stripe(0,0,13.4,.089);arc(0,0,2.25,0,pi*2)
  cyl(white,x,y+.014,0,.094,.013,10)
  for(const t of side){
    stripe(6.7*t,0,.085,19)
    stripe(0,9.5*t,13.48,.085)
    arc(0,9.5*t,3.66,t>0?0:pi,pi)
    cyl(white,x,y+.015,t*5.03,.088,.014,10)
    // 可移动的小球门，白色网线向后牵引。
    for(const s of side){
      bar(white,[x+s*1.19,.063,t*9.5],[x+s*1.19,1.73,t*9.5],.054)
      bar(steel,[x+s*1.19,1.73,t*9.5],[x+s*1.19,.072,t*10.38],.039)
      bar(steel,[x+s*1.19,.072,t*10.38],[x+s*1.19,.072,t*9.5],.039)
    }
    bar(white,[x-1.237,1.73,9.5*t],[x+1.237,1.73,9.5*t],.052)
    for(let i=-6;i<=6;i++)bar(white,[x+i*.17,.07,10.38*t],[x+i*.17,1.73,9.5*t],.011)
    for(let i=0;i<9;i++){
      const h=.07+i*.183,v=10.38*t-i*.097*t
      bar(white,[x-1.19,h,v],[x+1.19,h,v],.011)
    }
    // 端部防护网和缓冲软板，在剖视图中保持训练动作可见。
    at(deep,x,t*11.918,17.51,.12,.723,.049)
    for(let i=0;i<=8;i++)at(steel,x+(i-4)*2.164,t*11.918,.069,.089,3.34)
    for(let i=0;i<5;i++)at(mint,x,t*11.918,17.391,.024,.023,1+i*.568)
    for(let i=-20;i<=20;i++)at(mint,x+i*.427,t*11.918,.014,.014,2.589,.767)
    const u=x+t*8.67
    for(const [a,b] of [[-12,-.85],[2.15,12]]){
      at(lake,u,(a+b)/2,.149,b-a,.819,.035)
      at(maple,u,(a+b)/2,.187,b-a,.085,.856)
      for(let q=0;q<=5;q++)at(deep,u,a+(b-a)*q/5,.125,.109,1.19)
    }
    for(const v of [-.857,2.157])at(deep,u,v,.191,.132,3.23)
    at(ink,u,.65,.196,3.162,.62,2.62)
    tag('练 球 馆  /  01',u+t*.107,2.946,.65,2.899,.477,t*pi/2)
    for(const v of [-8.83,-3.51,4.89,9.15])at(white,x+t*7.77,v,.149,.539,.013,.053)
  }
  // 分组练习。橙碟绕杆、绳梯和多球训练各有独立的活动面。
  for(let i=0;i<6;i++){
    const u=x+3.17+.474*(i%2),v=-6.482+i*1.444
    cyl(orange,u,y+.034,v,.193,.058,9)
    mesh(new T.CylinderGeometry(.035,.119,.292,9),orange,u,y+.198,v)
    cyl(white,u,y+.223,v,.073,.04,9)
  }
  for(const t of side)at(ink,x-4.1+t*.373,4.35,.052,5.25,.026,.066)
  for(let i=0;i<=10;i++)at(sun,x-4.1,1.753+i*.518,.771,.058,.026,.072)
  function athlete(u,v,angle,team,phase){
    const a=Math.cos(angle),b=Math.sin(angle)
    const f=(l,h,d)=>[x+u+l*a+d*b,h+.064,v-l*b+d*a]
    const skin='#cb8a5b'
    for(const t of side){
      const k=phase*t
      bar(ink,f(t*.097,.853,0),f(t*.146,.478+k*.078,.17+k*.206),.108)
      bar(skin,f(t*.146,.478+k*.078,.17+k*.206),f(t*.136,.114,.381*k),.074)
      bar(white,f(t*.136,.107,.381*k),f(t*.136,.068,.381*k+.152),.07)
      bar(team,f(t*.145,1.292,.127),f(t*.26,1.031,.093-k*.188),.081)
      bar(skin,f(t*.26,1.031,.093-k*.188),f(t*.168,1.029-.073*k,.322-.235*k),.062)
    }
    bar(team,f(0,.823,0),f(0,1.34,.138),.19)
    bar(white,f(0,1.149,.087),f(0,1.219,.108),.198)
    bar(skin,f(0,1.296,.123),f(0,1.491,.174),.084)
    ball(...f(0,1.488,.175),.162,skin)
    ball(...f(0,1.579,.162),.135,black)
  }
  athlete(-.54,5.089,-2.95,orange,1)
  athlete(2.52,-3.31,.1,sky,-1)
  athlete(-1.21,-4.51,.21,deep,1)
  athlete(-4.16,3.09,-.159,orange,-1)
  person(-14.575,y,-1.935,pi/2,deep)
  for(const [u,v] of [[-.604,4.46],[2.759,-2.707],[-1.08,-3.883],[-7.6,-5],[-7.74,-5.26],[-7.52,-5.45]]){
    ball(x+u,.184,v,.117)
    ball(x+u+.041,.271,v-.03,.047,ink)
  }

  // 环湖西路侧为体能训练带。面向街道的入口看得到场内，不与跑台排队重叠。
  mat(rubber,2.59,6.37,4.59,12.65,.043)
  for(let i=0;i<4;i++){
    const v=5.78+i*1.85
    at(black,4.47,v,2.18,1.007,.19,.045)
    at(steel,4.38,v,1.85,.788,.039,.232)
    for(const t of side){
      at(white,4.37,v+t*.36,1.802,.032,.02,.274)
      bar(ink,[5.363,.231,v+t*.432],[5.02,1.32,v+t*.432],.052)
      bar(black,[5.12,1.041,v+t*.432],[4.53,1.041,v+t*.432],.043)
    }
    at(black,5.043,v,.133,.919,.391,1.192)
    at(mint,4.964,v,.029,.566,.234,1.292)
    at(sun,4.972,v,.024,.152,.042,1.222)
  }
  mat(rubber,2.55,4.99,-8.81,-2.74,.043)
  for(const v of [-7.89,-5.77,-3.65]){
    at(ink,3.65,v,1.487,.755,.09,.057)
    mesh(new T.CylinderGeometry(.345,.345,.142,14).rotateX(pi/2),steel,3.994,F+.493,v)
    bar(ink,[3.294,1.008,v],[3.631,.16,v],.056)
    bar(ink,[3.53,.25,v],[4.104,1.163,v],.047)
    bar(ink,[4.104,1.163,v-.365],[4.104,1.163,v+.365],.043)
    at(sun,3.294,v,.36,.26,.094,.981)
    for(const t of side)bar(black,[3.59,.477,v],[3.59+t*.161,.448+t*.124,v+t*.22],.031)
  }
}
