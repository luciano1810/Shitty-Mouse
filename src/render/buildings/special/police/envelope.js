function policeEnvelope(api,plan,glyphs){
  const {T,colors,pi,sides,mesh,box,round,rim,poly,cyl,rod,oval,sign,crest,perimeter,person,tree,pot,layer}=api
  const {navy,blue,ink,white,stone,silver,wood,glass,clear,glow,coal,gold,azure,ruby,olive}=colors
  const {car,launch,playable}=api
  const {section,glazing,plot,local,proposal}=plan
  function title(text,x,y,z,h,spacing,c){
    Array.from(text).forEach((ch,i)=>{
      const pts=glyphs[ch].flat(),xx=pts.map(p=>p[0]),yy=pts.map(p=>p[1])
      const cx=(Math.min(...xx)+Math.max(...xx))/2,cy=(Math.min(...yy)+Math.max(...yy))/2
      const s=h/(Math.max(...yy)-Math.min(...yy))
      const path=new T.ShapePath()
      for(const loop of glyphs[ch]){
        loop.forEach(([a,b],j)=>path[j?'lineTo':'moveTo']((a-cx)*s,(b-cy)*s))
        path.currentPath.closePath()
      }
      mesh(new T.ExtrudeGeometry(path.toShapes(false),{depth:.068,bevelEnabled:false}),c,x+(text==='POLICE'?[-2.46,-1.367,-.343,.302,1.065,2.143][i]+.14:i-(text.length-1)/2)*spacing,y,z)
    })
  }
  function skin(level,y,h){
    const [x,z,w,d,r]=section[level]
    glazing(level,(X,Z,width,angle,X1,Z1,fin,door)=>{
      if(door){
        for(const s of sides)box(ink,X,y+1.4,Z+s*(width/2-.045),.11,2.8,.09)
        box(ink,X,y+2.85,Z,.116,.11,width)
        box(glass,X,y+3.55,Z,.052,1.3,width)
        return
      }
      box(level?glass:clear,X,y+h/2,Z,width+.009,h,.055,angle)
      box(ink,X1,y+h/2,Z1,.072,h,.128,angle)
      box(ink,X,y+h-.68,Z,width+.01,.069,.095,angle)
      if(level){
        box(navy,X,y+.41,Z,width+.016,.82,.113,angle)
        box(silver,X,y+.838,Z,width+.016,.05,.136,angle)
        box(ink,X,y+.797,Z,width+.015,.031,.126,angle)
        if(fin)box(navy,X1-Math.sin(angle)*.106,y+.84,Z1-Math.cos(angle)*.106,.163,.088,.248,angle)
        if(fin)box(level===3?wood:white,X1-Math.sin(angle)*.17,y+h/2,Z1-Math.cos(angle)*.17,.156,h,.395,angle)
      }
    })
    if(level===0)return
    const e=level===3?.44:.66
    rim(ink,x,y+h-.508,z,w+e*2-.16,.16,d+e*2-.16,r+e-.08,.71)
    rim(white,x,y+h-.11,z,w+e*2,.676,d+e*2,r+e,.79)
    rim(silver,x,y+h+.235,z,w+e*2-.042,.072,d+e*2-.042,r+e,.31)
    rim(glow,x,y+h-.449,z,w+e*2-.022,.037,d+e*2-.022,r+e,.14)
  }
  function slab(i,y){
    const [x,z,w,d,r]=section[Math.min(2,Math.max(1,i))]
    // Cap the slit with the stair landing, not a continuous second floor.
    const area=(W,D,R)=>new T.Shape(perimeter(W,D,R).map(([u,v])=>new T.Vector2(x+u,-z-v)))
    const shape=area(w+.01,d+.01,r)
    if(i)for(const [u,v,W,D] of playable?[plan.stairs,plan.lift]:[plan.stairs]){
      shape.holes.push(new T.Path([[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>new T.Vector2(u+a*W/2,-v-b*D/2))))
    }
    mesh(new T.ExtrudeGeometry(shape,{depth:i?.245:.115,bevelEnabled:false}).rotateX(-pi/2),i===3?'#d7c3a4':'#e4ded1',0,y-(i?.245:.115))
    rim(i===0?stone:navy,x,y+.082,z,w,.164,d,r,.154)
  }
  function front(){
    // Painted stripes face the street and follow the current batch (including sliding doors).
    const paint=(c,x,y,z,w,h)=>mesh(new T.PlaneGeometry(w,h),c,x,y,z)
    // Street sign, the two open patrol bays and the level threshold share the same facade line.
    const y=5.56
    for(const x of [-19.18,-15.16,-11.19])box(white,x,2.46,y,.408,4.66,.64)
    for(const [i,x] of [-17.15,-13.16].entries()){
      box(ink,x,4.14,y,3.69,1.28,.48)
      box(silver,x,3.52,y,3.68,.094,.544)
      for(let j=0;j<5;j++)box('#577188',x,3.66+.095*j,y+.247,3.56,.038,.03)
      sign('0'+(i+1)+'   出 勤',x,4.441,5.824,2.37,.398,0,navy,white)
      for(const s of sides)box(glow,x+.975*s,3.432,5.49,.684,.055,.28)
    }
    if(playable){
      for(const x of [-19.18,-15.16,-11.19]){
        box(navy,x,1.03,5.885,.394,1.76,.096)
        box(coal,x,.276,5.893,.454,.275,.163)
        for(let i=0;i<4;i++)paint(i%2?white:gold,x,.619+.25*i,5.937,.391,.118)
        box(ink,x,2.26,5.924,.24,.522,.134)
        for(const s of sides)rod(s<0?'#3aa995':ruby,[x,2.26+s*.116,5.986],[x,2.26+s*.116,6.026],.078,10)
      }
      for(const x of [-17.15,-13.16]){
        for(const s of sides){
          box(silver,x+s*1.757,1.81,5.736,.069,3.31,.128)
          box(blue,x+s*1.527,4.431,5.822,.472,.423,.06)
          for(let j=0;j<3;j++)paint(white,x+s*(1.379+j*.147),4.431,5.856,.082,.195)
        }
        box(ink,x,3.405,5.784,3.53,.108,.193)
        box(glow,x,3.391,5.886,2.813,.035,.016)
      }
    }
    // The vertical signal is visible from the bridge independently of the entry lettering.
    round(navy,-8.47,9.79,5.83,5.777,19.22,2.48,.55)
    round('#0e2949',-8.47,9.8,7.041,4.56,19.20,.245,.11)
    for(const s of sides){
      for(let j=0;j<4;j++)box('#315577',-8.47+s*(2.194+j*.143),9.87,7.081-j*.026,.077,18.93,.143)
      box(gold,-8.47+s*2.075,9.83,7.178,.062,18.63,.057)
      box(glow,-8.47+s*1.963,9.83,7.178,.037,18.63,.057)
    }
    round(white,-8.47,19.407,5.83,5.94,.17,2.59,.59)
    crest(-8.47,16.338,7.202,2.814)
    title('POLICE',-8.47,13.94,7.18,.594,.626,white)
    for(let j=0;j<15;j++)box('#234363',-10.07+j*.228,7.076,7.176,.043,11.375,.064)
    sign('2 4 h   ·   1 1 0',-8.47,2.464,7.235,2.98,.622,0,navy,glow)
    // Pierced glass lobby. The door leaves are parked clear of the passage.
    for(const [l,r] of [[-5.596,-2.63],[.63,3.97]]){
      box(clear,(l+r)/2,2.25,5.52,r-l,4.11,.077)
      for(const u of [l,(l+r)/2,r])box(ink,u,2.25,5.52,.092,4.11,.144)
      box(blue,(l+r)/2,1.277,5.595,r-l,.177,.022)
    }
    for(const s of sides){
      box(silver,-1+s*1.69,1.641,5.64,.148,2.95,.253)
      if(playable)layer(s<0?'westLeaf':'eastLeaf')
      box(clear,-1+s*2.421,1.64,5.714,playable?1.622:1.45,2.925,.045)
      box(blue,-1+s*2.447,1.276,5.756,1.43,.178,.036)
      if(playable){
        for(let j=0;j<7;j++)paint(white,-1+s*2.447+(j-3)*.189,1.277,5.778,.101,.053)
        layer('front')
      }
    }
    if(playable){
      for(const side of sides){
        const x=-1+side*2.489
        box(navy,x,.335,5.619,1.488,.3,.058)
        box(silver,x,.49,5.654,1.488,.041,.029)
        for(const h of [.78,2.63])box(silver,x,h,5.629,1.486,.042,.051)
        box(ink,-1+side*1.72,1.128,5.8,.171,.324,.147)
        box(azure,-1+side*1.72,1.211,5.881,.097,.032,.018)
      }
      box(silver,-1,3.28,5.761,3.566,.043,.123)
      box(coal,-1,3.128,5.794,.457,.141,.16)
      box(azure,-1,3.124,5.881,.129,.023,.016)
    }
    box(ink,-1,3.178,5.611,3.584,.187,.26)
    box(clear,-1,3.746,5.613,3.3,.947,.095)
    box(navy,6.32,2.32,5.768,.445,4.28,.44)
    box(navy,6.32,2.3,8.985,.262,4.24,.258)
    for(const k of [4.48,4.676,4.85]){
      round(k===4.48?wood:k===4.676?navy:white,.32,k,7.207,13.72,.198,5.048,.918)
    }
    for(let j=0;j<24;j++)box('#956441',-5.956+.537*j,4.372,7.259,.095,.052,3.835)
    for(const v of [6.353,8.94])box(glow,.302,4.323,v,11.738,.058,.086)
    round(navy,.26,4.91,9.576,12.326,1.354,.553,.23)
    title('清岬警察局',.26,4.934,9.865,.938,1.656,white)
    box(glow,.26,4.265,9.86,11.63,.027,.04)
    for(const s of sides)pot(-1+s*3.938,.182,6.337,1.09)
    sign('接 报 案   /   综 合 服 务',-1,3.493,5.755,3.23,.412,0,navy,white)
    box(navy,10.752,2.034,5.709,4.991,.612,.143)
    sign('出 入 境    ·    失 物 招 领',10.752,2.04,5.789,4.87,.557,0,navy,white)
  }
  function roof(){
    const [x,z,w,d,r]=section[3]
    round(white,x,17.484,z,w+.024,.268,d+.024,r)
    round('#a5b0af',x,17.664,z,w-.33,.1,d-.33,r-.165)
    rim(white,x,17.91,z,w,.564,d,r,.22)
    rim(silver,x,18.225,z,w+.022,.079,d+.022,r,.254)
    // Raised access core and two ranks of photovoltaic panels.
    round(stone,-6.433,18.544,-4.576,7.761,1.703,5.68,.491)
    round(white,-6.433,19.414,-4.576,7.932,.173,5.847,.543)
    for(let j=0;j<2;j++)for(let i=0;i<4;i++){
      const x=1.24+1.997*i,z=-5.67+2.23*j
      box(silver,x,17.911,z,1.91,.398,2.095)
      box('#295571',x,18.142,z,1.822,.087,2.018)
      for(const s of sides)box('#839cad',x+s*.363,18.19,z,.026,.01,1.998)
    }
    for(const a of [-15.54,-13.18]){
      box(stone,a,18.127,-4.66,2.11,.809,3.223)
      for(const q of [-5.412,-3.886]){
        cyl(coal,a,18.541,q,.684,.027,16)
        cyl(silver,a,18.59,q,.177,.14,10)
        for(let j=0;j<4;j++)box('#93a2a7',a,18.575,q,.086,.031,1.259,j*pi/4)
      }
    }
    cyl(ink,-9.17,19.741,-3.69,.476,.5)
    cyl(silver,-9.17,22.225,-3.69,.103,4.57,10,.061)
    for(const s of sides){
      rod(silver,[-9.17,21.3+s*.223,-3.69],[-9.17+s*.65,21.3+s*.223,-3.69])
      cyl(white,-9.17+s*.65,21.3+s*.223,-3.69,.127,1.559,10)
    }
    cyl(ruby,-9.17,24.655,-3.69,.098,.29)

  }
  function yard(){
    const surface=plot.map(local)
    poly('#e5dfcd',surface,.03,.085)
    for(let x=-22;x<25;x+=2)box('#c7c5bb',x,.118,-1,.021,.006,21.8)
    for(let z=-11;z<=9;z+=2)box('#c7c5bb',.5,.118,z,48.95,.006,.021)
    // 独立图册没有城市道路渲染器。实机场坪和接坡由环海公路一起铺设。
    if(!playable)poly('#899596',[[-21.28,4.633],[-10.252,4.633],[-10.252,18.966],[-21.28,18.966]],.12,.016)
    for(const x of [-19.18,-15.15,-11.18]){
      box(white,x,.14,9.921,.123,.006,8.241)
      for(let i=0;i<3;i++)box(white,x,.143,14.611+i*1.559,.1,.007,.77)
    }
    for(const x of [-17.15,-13.17]){
      box(white,x,.141,15.559,.157,.011,1.522)
      for(const s of sides)box(white,x+s*.175,.141,16.053,.139,.012,.69,-s*.564)
    }
    if(!playable)car(-17.15,8.582,.01,'031',.139)
    for(const x of [-20.746,-10.631]){
      box(navy,x,.791,16.731,.459,1.29,.439);box(glow,x,1.291,16.731,.473,.14,.462)
    }
    for(const x of [-22.55,-9.31,7.546,14.966]){
      const v=x<-10?11.43:x<0?10.837:8.042
      round(stone,x,.366,v,2.011,.496,2.405,.45)
      round('#6f9b74',x,.633,v,1.852,.111,2.216,.42)
      if(api.border){
        round(ink,x,.176,v,2.041,.107,2.425,.451)
        round(silver,x,.57,v,2.06,.084,2.456,.465)
        for(const side of sides)api.border(x,.678,v+side*.66,1.54,.63,.348)
      }
      tree(x,.679,v,x===7.546?3.18:x<-20?3.165:4.261,Math.floor(24+x))
    }
    // Reinstate planted strips along the back and two benches by the public windows.
    function bed(x,z,w,d,n){
      round(stone,x,.253,z,w,.268,d,.334)
      round('#709261',x,.402,z,w-.146,.088,d-.151,.264)
      if(api.border){
        round(ink,x,.17,z,w+.012,.075,d+.012,.337)
        round(silver,x,.358,z,w+.048,.06,d+.048,.34)
        api.border(x,.436,z,w-.39,d-.14,.55)
        return
      }
      for(let i=0;i<n;i++){
        const u=(i+.5)/n-.5,size=.285+.093*Math.sin(3.21*i)
        oval(i%2?'#4d8561':'#98af64',x+u*(w-.54),.474,z+.113*Math.cos(i),.442,size,.353)
      }
    }
    for(const x of [-14.394,.788,15.984])bed(x,-10.883,14.16,1.483,21)
    for(const x of [-22.786,-8.55])bed(x,x<-12?14.434:12.886,1.923,1.348,3)
    bed(-6.013,12.124,2.325,1.064,4)
    bed(11.134,7.516,4.592,.993,8)
    for(const x of [9.942,12.337]){
      for(let j=0;j<4;j++)box(wood,x,.611,8.272+j*.118,2.262,.078,.102)
      for(const s of sides){
        const u=x+s*.843
        box(ink,u,.345,8.451,.117,.456,.424)
        if(playable){
          box(silver,u,.161,8.451,.161,.079,.49)
          box(navy,u,.562,8.45,.148,.061,.489)
          rod(ink,[u,.42,8.34],[u,1.186,8.149],.042)
          rod(silver,[u,.629,8.586],[u,.839,8.586],.027)
          rod(silver,[u,.84,8.584],[u,.84,8.247],.033)
          box(wood,u,.878,8.407,.083,.044,.369)
        }
      }
      if(playable)for(let j=0;j<3;j++){
        const h=.81+.146*j,v=8.313-.037*j
        box(j===1?'#aa7048':wood,x,h,v,2.255,.122,.055)
        for(const s of sides)rod(gold,[x+s*.843,h,v+.025],[x+s*.843,h,v+.04],.015,6)
      }
    }
    // A single approach from the public footway, far from the rolling doors.
    box('#c2c5bb',-1,.141,9.683,7.217,.043,8.488)
    const stripe=(c,x,y,z,w,d)=>mesh(new T.PlaneGeometry(w,d).rotateX(-pi/2),c,x,y,z)
    for(let j=0;j<5;j++)stripe(white,-1,.171,6.544+1.571*j,7.061,.037)
    if(playable){
      for(const s of sides){
        stripe(navy,-1+s*3.47,.175,9.687,.205,8.381)
        stripe(gold,-1+s*3.315,.176,9.687,.045,8.381)
        for(let j=0;j<3;j++)box('#baa571',-1+s*.142,.171,9.363+j*.736,.054,.018,.677)
      }
      box(ink,-1,.172,6.85,3.251,.016,1.631)
      for(let j=0;j<15;j++)stripe('#47666b',-1,.1895,6.134+.1*j,3.105,.053)
      for(const s of sides)box(silver,-1+s*1.608,.184,6.85,.055,.021,1.631)
    }
    for(const x of [-4.44,-3.212,1.202,2.429]){
      if(playable){
        cyl(coal,x,.221,12.43,.147,.11,10,.121)
        cyl(gold,x,.338,12.43,.092,.067)
        cyl(glow,x,.931,12.43,.096,.061)
        cyl(silver,x,1.035,12.43,.089,.047,12,.057)
      }
      if(playable){
        // The foot and upper cap enclose both ends of the shaft.
        mesh(new T.CylinderGeometry(.086,.086,.765,12,1,true),ink,x,.6375,12.43)
        cyl(silver,x,.914,12.43,.094,.134)
      }else{
        cyl(ink,x,.589,12.43,.086,.849);cyl(silver,x,.914,12.43,.094,.134)
      }
    }
    round(navy,4.57,2.101,12.266,1.553,3.938,.436,.15)
    crest(4.57,3.268,12.496,.916)
    sign('POLICE',4.57,2.394,12.495,1.445,.425,0,navy,white)
    sign('110',4.57,1.771,12.495,1.383,.628,0,navy,glow)
    box(azure,4.57,1.255,12.509,1.389,.036,.027)
    sign('24 小时',4.57,.848,12.495,1.344,.379,0,navy,white)
    // Sea rescue slipway is not extended into the public path. The craft stays on its dolly.
    round('#a7b0af',21.59,.139,-1.05,5.526,.045,18.532,.726)
    launch(21.61,1.14)
    for(const x of [19.676,23.482])box(white,x,.172,1.44,.124,.017,10.855)
    for(let i=0;i<3;i++){
      box(navy,20.227+i*1.415,1.025,-6.409,1.354,1.737,.694)
      const torus=new T.TorusGeometry(.405,.105,7,24)
      mesh(torus,ruby,20.227+i*1.415,1.188,-6.024)
      for(const s of sides)box(white,20.227+i*1.415+s*.406,1.188,-6.024,.217,.141,.24)
    }
    for(const [x,z,a,i] of [[-2.112,10.421,2.85,1],[-5.448,8.11,.634,0],[1.22,7.832,-2.716,2],[2.855,12.026,1.078,3],[-19.88,6.82,1.47,0],[19.883,5.28,2.36,0],[9.844,7.416,1.499,1]]){
      person(x,.177,z,a,[navy,'#da7144','#668c79','#905947'][i],!i,i)
    }
  }

    layer('yard');yard()
    for(const [i,y] of proposal.floors.entries()){
      const h=(proposal.floors[i+1]??proposal.roof)-y
      layer('floor'+i);slab(i,y)
      if(i===3){
        rim(silver,-1.5,y+1.045,-1.64,40.056,.065,15.06,3.29,.087)
        rim(clear,-1.5,y+.562,-1.64,40,.928,15.033,3.25,.046)
        for(const [x,z] of perimeter(40,15.06,3.29,5))cyl(silver,x-1.5,y+.54,z-1.64,.037,1.06,7)
        for(let u=-17;u<16;u+=2.05)for(const z of [-9.152,5.85])cyl(silver,u,y+.54,z,.037,1.06,7)
      }
      layer('skin'+i);skin(i,y,h)
    }
    layer('front');front()
    layer('roof');roof()
}
if(typeof module!=='undefined')module.exports=policeEnvelope;
