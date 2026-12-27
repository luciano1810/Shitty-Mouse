// 规划展览馆定稿。构件尺寸、颜色和展签只在这里定义。设计模型及游戏各自提供绘制、碰撞和归属。
function planningDesign({T,city,planningModel,planningRelief,box,mesh,cyl,orb,rod,sign,trim,item=(kind,x,z,w,d,h,draw)=>draw()}){
  const colors={ink:0x183944,ivory:0xf7f1dc,oak:0xbb7749,bronze:0xdda45b,teal:0x177972,sea:0x236275,
    red:0xe7653c,plant:0x52816a,light:0xffda8e,glass:0x27627a,clear:0x72b3ba,steel:0x779297}
  const {ink,ivory,oak,bronze,teal,red,plant,light,glass,clear,steel}=colors
  const pi=Math.PI
  function tree(x,y,z,h){
    cyl(oak,x,y+h*.3,z,.038*h,h*.6,8)
    for(const s of [-1,1]){
      rod(oak,[x,y+h*.34,z],[x+s*h*.16,y+h*.63,z+s*.08*h],h*.022)
      orb(s===1?plant:0x81a869,x+s*.14*h,y+h*.645,z+s*.06*h,h*.212,h*.27,h*.21)
    }
    orb(0x97b970,x,y+h*.824,z-.081*h,h*.218,h*.23,h*.23)
  }
  function bench(x,y,z,w){
    for(const s of [-1,1])box(ink,x+s*w*.38,y+.23,z,.075,.46,.47)
    for(let j=-2;j<=2;j++)box(j%2?oak:bronze,x,y+.465,z+j*.118,w,.085,.104)
    trim?.bench(x,y,z,w)
  }
  function plantBox(x,y,z,h=1.41){
    cyl(0xa45935,x,y+.219,z,.34,.43)
    cyl(0xe4af7e,x,y+.428,z,.367,.085)
    trim?.pot(x,y,z)
    tree(x,y+.41,z,h)
  }
  function planting(x,y,z,w,d){
    box(0xc6b79b,x,y+.161,z,w,.322,d)
    box(ivory,x,y+.341,z,w+.046,.07,d+.059)
    box(plant,x,y+.386,z,w-.12,.04,d-.12)
    for(let j=0;j<w*3;j++){
      const u=x-w*.5+.22+(j*.318)%(w-.24)
      orb([plant,0xa0b964,0x659670][j%3],u,y+.53,z+Math.sin(j*2)*d*.192,.27,.227+.049*Math.cos(j*3),.28)
    }
  }
  function garden(hall,H){
    const a=hall.w/2,b=hall.d/2
    box(0xe1dbc8,0,H-.055,0,hall.w,.17,hall.d)
    box(0x93ab72,0,H+.026,0,hall.w-.34,.056,hall.d-.34)
    for(const s of [-1,1]){
      for(const t of [-1,1]){
        const x=s*a*.485,z=t*b*.48
        orb(0x678e53,x,H+.045,z,a*.335,.068,b*.275)
        for(let j=0;j<23;j++){
          const ang=2.39*j,r=Math.sqrt((j+.5)/23),u=x+a*.277*r*Math.cos(ang),v=z+b*.198*r*Math.sin(ang)
          orb([0x5a924c,plant,0x91ae57][j%3],u,H+.144,v,.29,.22,.265)
          if(j%3===1)orb(t===1?0xffc451:0xf4ddc8,u,H+.32,v,.113,.107,.122)
        }
        plantBox(s*(a-1.03),H+.06,t*(b-1.11),2.03)
      }
      bench(s*3.12,H+.06,-1.19,2.41)
      for(let j=0;j<2;j++){
        const x=j?0:s*(a-.29),z=j?s*(b-.29):0,len=j?2*a-.57:2*b-.57
        box(ink,x,H+.951,z,j?len:.06,.061,j?.06:len)
        for(let k=0;k<=10;k++)box(steel,x+(j?len:0)*(k/10-.5),H+.479,z+(j?0:len)*(k/10-.5),.052,.91,.052)
      }
    }
    for(let j=0;j<2;j++){
      const len=j?2*b-.96:2*a-.96
      for(let k=0;k<len/.194;k++){
        const u=-len/2+.1+k*.194
        if(j&&Math.abs(u)<.5)continue
        box(k%3?0xc89564:0xd6a778,j?0:u,H+.082,j?u:0,j?.93:.191,.068,j?.191:.93)
      }
    }
  }

  function frontage(a,b,door,halls){
    for(const s of [-1,1]){
      const x=door+s*1.085
      box(bronze,x,.04,b+1.307,.043,.013,2.46)
      for(const v of [-1,1]){
        const u=s*(a+1.08),z=v*(b-1.56)
        box(0xaa9d86,u,.047,z,1.06,.043,1.17)
        item('tree',u,z,.28,.28,2.73,()=>tree(u,.072,z,3.65+(s===v?.16:.63)))
      }
    }
    const pin=a-1.23
    item('sign',pin,b+1.8,1.026,.177,2.45,()=>{
      box(teal,pin,1.197,b+1.8,1.022,2.343,.174)
      box(bronze,pin,2.405,b+1.8,1.026,.094,.177)
      sign('潮湾市',pin,2.103,b+1.895,.916,.196)
      sign('规划展览馆',pin,1.856,b+1.895,.917,.161)
      sign('↑',pin,.517,b+1.895,.593,.414)
      for(let i=0;i<4;i++)sign((i+1)+'F   '+halls[i],pin,1.524-i*.183,b+1.895,.931,.125)
    })
    for(const [x,w,d] of [[4.718,2.813,.833],[-5.64,2.953,.79]])
      item('planter',x,b+.54,w,d,.41,()=>planting(x,.033,b+.54,w,d))
    item('bench',1.96,b+.649,1.92,.575,.545,()=>bench(1.96,.038,b+.649,1.92))
  }
  function windowBay(a,b,side,i,u,w,j,base){
    const yaw=side%2?pi/2:0,s=side===0||side===3?-1:1
    const panel=(c,dx,v,y,l,h,depth)=>box(c,side%2?s*(a+v):u+dx,base+y,side%2?u+dx:s*(b+v),l,h,depth,yaw)
    panel(i?glass:clear,0,0,1.566,w+.05,2.992,.036)
    panel(ink,w*.5+.018,.027,1.55,.058,3.045,.107)
    panel(steel,w*.5+.022,.086,1.58,.025,3.004,.032)
    panel(ink,0,.041,2.067,w+.052,.042,.055)
    panel(ink,0,.01,.206,w+.055,.238,.103)
    panel(j%3===1?light:ivory,0,-.216,2.719,w*.864,.046,.056)
    if(i&&j===4&&side!==2)for(const k of [-1,0,1])
      panel(0xe8d7ae,k*w*.315,-.16,1.52,w*.288,2.52,.044)
  }
  function stairs(u,y,v){
    box(0xb59872,u,y+.805,v-1.46,1.97,1.61,1.072)
    for(let j=0;j<9;j++)for(const s of [-1,1]){
      const h=s<0?1.6*(j+1)/9:3.2-j*1.6/9
      box(0xc7b8a2,u+s*.495,y+h-.1,v+1.787-j*.311,.957,.2,.317)
      box(oak,u+s*.495,y+h-.016,v+1.931-j*.311,.962,.032,.047)
    }
    for(const s of [-1,1]){
      const start=s<0?.99:4.031
      rod(ink,[u+s*.02,y+start,v+1.892],[u+s*.02,y+2.482,v-.881],.031)
      trim?.rail(u,y,v,s,start)
    }
  }
  function device(theme,x,y,z,rot){
    box(ink,x,y+.52,z,.73,1.031,.596)
    box(bronze,x,y+.992,z,.78,.072,.653)
    box(teal,x,y+1.212,z,.634,.428,.127)
    const f=rot?-1:1
    sign(({stamp:'盖章',blocks:'模型',print:'打印',project:'放映'})[theme],x,y+1.231,z+f*.066,.551,.214,rot)
    box(light,x,y+.674,z+f*.294,.488,.026,.016)
  }
  function furnish(o,x,y,z,title){
    const w=o.w-.13,d=o.h-.14
    const panel=(c,u,h,v,width,height,depth)=>box(c,x+u,y+h,z+v,width,height,depth)
    if(o.diorama){
      planningModel(city,o,{
        trim,
        box:(c,u,h,v,l,t,j,angle,solid)=>box(c,x+u,y+h,z+v,l,t,j,angle,!!solid),
        land:(c,points,base,t,vertical)=>mesh(c,planningRelief(T,points,t,vertical),x,y+(vertical?0:base),z+(vertical?base:0))
      })
      sign(title,x,y+.459,z+d/2-.053,w*.49,.257)
      for(let j=-1;j<=1;j++)panel(bronze,w*.432,.424+j*.056,d/2-.052,.263,.017,.015)
    }else if(o.kind==='bench')bench(x,y,z,w)
    else if(o.kind==='planter')plantBox(x,y,z,1.231)
    else if(o.kind==='locker'||o.kind==='bookshelf'){
      panel(ink,0,1.04,0,w,2.08,.617)
      for(let j=0;j<5;j++){
        panel(oak,0,.17+j*.391,.319,w,.056,.08)
        if(o.kind==='locker')for(let k=0;k<4;k++){
          panel(teal,(k-1.5)*w/4,.37+j*.39,.339,w/4-.026,.36,.06)
          panel(bronze,(k-1.5)*w/4+.116,.371+j*.39,.381,.072,.027,.034)
        }else for(let k=0;k<13;k++){
          const h=.201+((j*45+k*17)%13)*.01
          panel([ivory,red,teal,bronze,steel][(j+k)%5],(k-6)*w/13,.198+h/2+j*.39,.31,w/14,h,.069)
        }
      }
    }else if(o.kind==='desk'||o.kind==='reception'){
      const top=o.kind==='desk'?.764:.98
      for(const s of [-1,1])panel(ink,s*w*.425,top/2,0,.09,top,.74)
      panel(oak,0,top,0,w,.114,.865)
      if(o.kind==='reception'){
        panel(teal,0,.472,.311,w-.082,.883,.15)
        sign('咨询   /   参观导览',x,y+.582,z+.389,1.977,.223)
      }
      for(const s of [-1,1]){
        panel(ink,s*w*.261,top+.231,0,.057,.434,.048)
        panel(ink,s*w*.261,top+.421,0,.641,.396,.077)
        panel(0x85c7c2,s*w*.261,top+.421,.044,.587,.348,.023)
        panel(ivory,s*w*.262,top+.066,.253,.464,.027,.19)
      }
    }else if(o.kind==='chair'){
      cyl(ink,x,y+.262,z,.053,.524)
      panel(teal,0,.507,0,.53,.104,.52)
      panel(teal,0,.747,.237,.54,.485,.084)
    }else if(o.kind==='tv'){
      panel(ink,0,1.321,0,w,1.336,.14)
      panel(teal,0,1.321,.081,w-.076,1.25,.041)
      sign('轨道与桥梁',x,y+1.63,z+.108,w*.713,.239)
      for(let j=0;j<5;j++)panel(ivory,j*.276-.561,1.097+j*.047,.11,.258,.047,.024)
    }
  }
  return {colors,furnish,device,stairs,frontage,garden,windowBay}
}
if(typeof module!=='undefined')module.exports=planningDesign
