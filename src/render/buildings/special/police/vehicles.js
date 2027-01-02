function policeVehicles(api){
  const {T,colors,mesh,frame,round,rod,oval,cyl,box,pi,sides,sign}=api
  const {navy,blue,white,silver,ink,glow,azure,ruby,coal,gold}=colors
  function car(x,z,a,id,y=.11){
    const {p,b,r,t}=frame(x,y,z,a)
    const shell=(c,h,v,w,l,d,s)=>round(c,...p(0,h,v),w,l,d,s,a)
    const tire='#1b2632',window='#294759'
    shell(tire,.411,0,1.84,.28,4.62,.28)
    shell(white,.734,0,1.92,.549,4.66,.31)
    shell(blue,.606,0,1.947,.212,4.64,.288)
    shell(white,.998,-.07,1.865,.148,4.29,.296)
    // Continuous sloping windscreen, wrapped roof and quarter lights.
    const profile=[[-1.74,1.03],[-1.35,1.635],[.52,1.635],[1.28,1.03]]
    const g=new T.ExtrudeGeometry(new T.Shape(profile.map(([v,h])=>new T.Vector2(-v,h))),{depth:1.71,bevelEnabled:false})
    mesh(g.translate(0,0,-.855).rotateY(pi/2),window,x,y,z,a)
    shell(white,1.654,-.424,1.758,.096,2.01,.16)
    for(const s of sides){
      for(const v of [-1.43,1.408]){
        if(api.wheel){api.wheel(s,v);continue}
        r(tire,[s*.76,.385,v],[s*1.015,.385,v],.382,16)
        r(silver,[s*1.018,.385,v],[s*1.034,.385,v],.246,14)
        r(coal,[s*1.036,.385,v],[s*1.05,.385,v],.129,9)
      }
      for(const i of [0,1,2]){
        const [v,h]=profile[i],u=i===1?-.32:v
        r(white,[s*.862,1.038,i===1?u:i===0?-1.73:1.266],[s*.862,1.64,i===1?u:i===0?-1.33:.52],.045)
      }
      b(ink,.971*s,1.16,.838,.26,.106,.185)
      b(ink,.968*s,.916,-.01,.03,.048,.216)
      b(glow,s*.626,.857,2.311,.379,.145,.04)
      b(ruby,s*.625,.871,-2.309,.382,.17,.042)
      b(s===1?azure:ruby,s*.378,1.804,-.264,.512,.134,.266)
      if(api.playable){
        // 窗沿、前后门缝、后视镜臂、灯罩分色和挡泥缘落在原车壳表面。
        b(silver,s*.864,1.081,-.27,.023,.029,2.86)
        b(coal,s*.966,.827,-.325,.014,.28,.013)
        b(ink,s*.971,.916,-1.092,.03,.048,.216)
        b(ink,s*.922,1.107,.826,.134,.084,.081)
        b(silver,s*.981,1.161,.741,.201,.073,.015)
        b(gold,s*.785,.854,2.337,.069,.107,.016)
        b(navy,s*.619,.963,2.313,.418,.034,.047)
        for(const offset of [-.142,0,.142]){
          b(ink,s*.378+offset,1.805,-.264,.015,.136,.272)
          b(glow,s*.378+offset,1.806,-.126,.038,.065,.012)
        }
        b(silver,s*.378,1.878,-.264,.522,.015,.261)
        b(gold,s*.793,.582,2.296,.14,.051,.027)
        b(white,s*.487,.849,-2.335,.095,.077,.014)
        b(gold,s*.736,.907,-2.335,.11,.051,.014)
        b(ink,s*.664,.427,2.291,.281,.081,.061)
        b(silver,s*.733,.436,-2.282,.236,.052,.075)
        for(const v of [-1.43,1.408])for(let j=0;j<12;j++){
          const f=i=>[s*.965,.379+.408*Math.sin(i*pi/12),v+.408*Math.cos(i*pi/12)]
          r(coal,f(j),f(j+1),.029,6)
        }
      }
      sign('警 察',...p(.984*s,.864,.416),.789,.259,a+s*pi/2,white,ink)
    }
    b(ink,0,.8,2.336,.82,.251,.035)
    b(silver,0,.806,2.36,.732,.04,.02)
    b(ink,0,1.733,-.264,1.336,.069,.321)
    b(white,0,1.796,-.264,.238,.134,.27)
    if(api.playable){
      for(const h of [.746,.867])b('#546c78',0,h,2.358,.77,.014,.011)
      b(navy,0,.811,2.377,.105,.113,.023)
      b(gold,0,.811,2.392,.061,.068,.013)
      b(ink,0,.407,2.306,1.301,.077,.052)
      b(ink,0,.41,-2.304,1.286,.075,.049)
      b(ruby,0,1.481,-1.47,.41,.034,.035)
      sign('海 · '+id+' 警',0,.549,-2.35,.515,.138,pi,white,navy)
    }
    t('海 · '+id+' 警',0,.529,2.349,.522,.137,white,navy)
    sign('POLICE',...p(0,.824,-2.345),.67,.145,a+pi,navy,white)
  }
  function launch(x,z){
    const orange='#ef6632',w='#e4ece8',float='#253c4c'
    // Rescue boat on a trailer. The bow faces the road.
    const rings=[[.63, .62,2.11],[1.11,1.12,2.99],[1.22,1.12,2.98]]
    function contour([h,r,L]){
      return [[-r,h,-2.51],[r,h,-2.51],[r,h,1.12],[r*.80,h,1.99],[r*.42,h,L-.26],[0,h+.11,L],[-r*.42,h,L-.26],[-r*.8,h,1.99],[-r,h,1.12]].map(([u,v,q])=>[x+u,v,z+q])
    }
    for(let j=1;j<3;j++){
      const A=contour(rings[j-1]),B=contour(rings[j]),points=[]
      for(let i=0;i<A.length;i++){
        const n=(i+1)%A.length
        points.push(...A[i],...A[n],...B[n],...B[n],...B[i],...A[i])
        if(j===2)rod(orange,B[i],B[n],.18,10)
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));mesh(g,j===1?navy:orange)
    }
    box(w,x,1.08,z-.447,2.06,.1,4.25)
    for(const s of sides){
      box(silver,x+s*.6,.64,z,.106,.126,5.14)
      rod(float,[x+s*.85,.414,z],[x+s*1.13,.414,z],.32,14)
      rod(silver,[x+s*1.13,.414,z],[x+s*1.15,.414,z],.184,10)
      rod(ink,[x+s*.69,1.22,z-.78],[x+s*.69,2.59,z-.78],.044)
    }
    box(w,x,1.596,z+.2,1.02,1,.8)
    box('#6c9ba7',x,2.21,z+.45,1.02,.434,.11)
    box(white,x,2.589,z-.78,1.72,.098,.329)
    box(azure,x,2.723,z-.78,.32,.18,.189)
    box(ink,x,1.293,z-2.761,.502,.941,.515)
    rod(ink,[x,.79,z-2.78],[x,.414,z-2.78],.116)
    box(white,x,1.29,z+1.799,1.242,.28,.49)
    sign('海 上 救 援',x,1.747,z+.604,.893,.218,0,navy,white)
  }
  function wheelParts(s){
    const axle=(c,l,u,r,n=20)=>rod(c,[s*l,0,0],[s*u,0,0],r,n)
    axle('#1b2632',-.13,.125,.382,24)
    axle('#111c27',.124,.132,.302,24)
    axle(silver,.131,.137,.246)
    axle(coal,.137,.144,.208)
    for(let i=0;i<6;i++){
      const a=i*pi/3,X=s*.147,Y=Math.sin(a),Z=Math.cos(a)
      rod(silver,[X,.059*Y,.059*Z],[X,.215*Y,.215*Z],.022,6,.036)
    }
    axle(silver,.14,.169,.094,12)
    axle(ink,.169,.176,.056,10)
  }
  return {car,launch,wheelParts}
}
if(typeof module!=='undefined')module.exports=policeVehicles;
