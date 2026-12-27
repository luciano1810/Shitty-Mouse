function policeRooms(api,proposal,only){
  // 同一张米制布置图驱动模型和逐层家具、座位、道具。建图时不构造任何渲染对象。
  const noop=()=>{}
  const {colors={},layer=noop,box=noop,round=noop,cyl=noop,rod=noop,sign=noop,crest=noop,person=noop,oval=noop,
    fit=noop,fixture=noop,playable=false}=api
  const pi=Math.PI,sides=[-1,1],detail=playable&&!!api.mesh
  const frame=api.frame||((x,y,z,a)=>({b:noop,p:(u,h,v)=>[x+u*Math.cos(a)+v*Math.sin(a),y+h,z+v*Math.cos(a)-u*Math.sin(a)]}))
  let serial,work
  function item(kind,x,z,w,d,h,a=0,name,options={}){
    name=name||kind+'-'+serial++
    fixture(name,kind,x,z,w,d,h,a,options)
    return name
  }
  function pot(x,y,z,s=1){
    item('planter',x,z,.55*s,.55*s,1.1*s,0,null,{round:true})
    api.pot?.(x,y,z,s)
    fixture()
  }
  const {navy,blue,ink,white,stone,silver,wood,glass,clear,glow,coal,gold,azure,ruby,olive}=colors
  const chairBlue='#477d98',file='#d0985b',cream='#ebe6d8'
  function chair(x,y,z,a=0,c=chairBlue,deskName){
    item('chair',x,z,.556,.523,.553,a,deskName&&deskName+'-seat',{seat:true,deskName})
    fit(x-.243*Math.sin(a),z-.243*Math.cos(a),.546,.081,1.03,a,.52,true)
    const {b,p}=frame(x,y,z,a)
    if(detail){
      round(c,...p(0,.494,0),.556,.117,.523,.067,a)
      round(c,...p(0,.766,-.243),.546,.529,.081,.039,a)
      round(ink,...p(0,.429,0),.468,.034,.416,.045,a)
      for(const s of sides){
        b(coal,s*.202,.483,-.223,.033,.245,.034)
        for(const k of sides)cyl(ink,...p(s*.213,.018,k*.184),.03,.036,8)
      }
    }else{
      b(c,0,.494,0,.556,.117,.523)
      b(c,0,.766,-.243,.546,.529,.081)
    }
    for(const s of sides)for(const k of sides)cyl(coal,...p(s*.213,.222,k*.184),.021,.444,6)
    fixture()
  }
  function desk(x,y,z,a=0,width=2.2,name='desk-'+work++){
    item('workstation',x,z,width,.911,.828,a,name)
    fit(x+.114*Math.sin(a),z+.114*Math.cos(a),.828,.073,1.504,a,.823,true)
    const {b,p}=frame(x,y,z,a)
    b(wood,0,.778,0,width,.099,.911)
    for(const s of sides)b(stone,s*(width/2-.129),.373,0,.098,.745,.817)
    b(ink,0,.972,.107,.087,.3,.117)
    b(ink,0,1.257,.114,.828,.493,.073)
    b('#307496',0,1.257,.071,.747,.416,.02)
    b(silver,0,.845,-.217,.499,.027,.137)
    b(white,-.677,.843,-.107,.306,.047,.324)
    cyl(silver,...p(.63,.923,.178),.071,.185,detail?16:9)
    if(detail){
      round(ink,...p(0,.844,.126),.342,.032,.21,.033,a)
      b(azure,.338,1.029,.072,.022,.008,.009)
      // 小键区、空格和纸张在原来的桌面范围内，随同一张桌子损毁。
      for(let j=0;j<3;j++)b('#697f8b',0,.861,-.255+j*.038,.459,.006,.028)
      for(let j=0;j<8;j++)b(silver,-.203+j*.057,.865,-.217,.006,.004,.111)
      b(cream,0,.865,-.255,.156,.006,.021)
      oval(ink,...p(.362,.849,-.219),.048,.025,.077,a)
      for(let j=0;j<3;j++)b('#9baab0',-.677,.868,-.042-j*.041,.217-j*.019,.004,.009)
      cyl(ink,...p(.63,1.017,.178),.057,.005,16)
      for(const k of [-1,1])b(silver,.72,.923+k*.043,.178,.059,.016,.018)
      b(silver,.747,.923,.178,.015,.091,.018)
    }
    chair(...p(0,0,-.922),a,chairBlue,name)
  }
  function partition(x,y,z,l,a=0,h=2.74){
    fit(x,z,l,.138,h,a)
    const {b}=frame(x,y,z,a)
    b(cream,0,.432,0,l,.864,.138)
    b(clear,0,h/2+.376,0,l,h-.761,.057)
    for(const t of [1.148,h])b(navy,0,t,0,l,.112,.127)
    const n=Math.ceil(l/1.926)
    for(let j=0;j<=n;j++)b(ink,-l/2+l*j/n,h/2,0,.078,h,.127)
  }
  function shelf(x,y,z,n,a=0,stock=false){
    item('shelf',x,z,n*.93+.062,.491,2.13,a)
    const {b,p}=frame(x,y,z,a)
    for(let j=0;j<=n;j++)b(navy,j*.93-n*.465,1.066,0,.062,2.125,.469)
    for(let k=0;k<=4;k++){
      b(wood,0,.14+k*.478,0,n*.93,.073,.491)
      if(k===4)continue
      for(let j=0;j<n;j++){
        const X=(j-(n-1)/2)*.93,Y=.18+k*.478
        if(stock&&(j+k)%2){
          b(file,X,Y+.142,0,.662,.28,.393)
          b(white,X,Y+.163,.199,.249,.082,.014)
          if(detail){
            b('#b07d4d',X,Y+.264,0,.681,.044,.408)
            b('#7b5942',X,Y+.221,.198,.078,.018,.008)
            b('#98a7ad',X,Y+.166,.207,.154,.012,.004)
          }
        }else for(let i=0;i<5;i++){
          b([silver,navy,'#208493',ruby,white][(j+k+i*3)%5],X-.304+i*.143,Y+.181,0,.127,.356,.371)
          b(cream,X-.304+i*.143,Y+.244,.189,.061,.118,.019)
          if(detail){
            b(ink,X-.304+i*.143,Y+.074,.189,.024,.029,.012)
            b('#96a8af',X-.304+i*.143,Y+.252,.201,.046,.012,.005)
          }
        }
      }
    }
    fixture()
  }
  function displayCore(i,y,h){
    const x=-4.375,z=-5.162
    if(playable){
      // 原井壁挖出轿厢净空。只有所在层的两扇门由实时电梯接管。
      box('#8096a1',x,y+h/2,z-1.655,3.197,h,.05)
      for(const s of sides){
        box('#8096a1',x+s*1.574,y+h/2,z,.049,h,3.36)
        box('#8096a1',x+s*1.290,y+h/2,z+1.65,.616,h,.06)
        box(ink,x+s*1.075,y+1.359,z+1.711,.179,2.718,.144)
      }
      box('#8096a1',x,y+(h+2.68)/2,z+1.65,2.09,h-2.68,.06)
      box(ink,x,y+2.561,z+1.711,2.328,.314,.144)
      layer('lift'+i)
    }else{
      box('#8096a1',x,y+h/2,z,3.197,h,3.36)
      box(ink,x,y+1.359,z+1.711,2.329,2.718,.144)
    }
    for(const s of sides)box(silver,x+s*.498,y+1.225,z+1.809,.971,2.451,.054)
    if(playable)layer('floor'+i)
    sign((i+1)+'F   ▲',x,y+2.876,z+1.698,1.106,.319,0,ink,glow)
    box(white,-9.876,y+h/2,-4.939,.179,h,5.758)
    box(white,-7.998,y+h/2,-7.738,3.916,h,.142)
    if(i<3){
      const n=12
      for(const k of [0,1]){
        const X=-8.865+1.777*k
        for(let j=0;j<n;j++){
          const q=k*n+j+1
          box(stone,X,y+h*q/(2*n)-.098,k?-6.096+j*.318:-2.577-j*.318,1.709,.196,.325)
        }
        for(const s of sides){
          const x=X+s*.813,a=k?-6.176:-2.432,b=k?-2.432:-6.176
          rod(ink,[x,y+.95+k*h/2,a],[x,y+.95+(k+1)*h/2,b],.044)
          for(let j=0;j<=5;j++)cyl(ink,x,y+.493+(k+j/5)*h/2,a+(b-a)*j/5,.021,.929,6)
        }
      }
      box(stone,-7.974,y+h/2-.109,-6.902,3.543,.218,1.467)
    }else{
      for(const x of [-9.639,-7.996,-6.273]){
        box(clear,x,y+.537,-4.936,.046,1.064,5.22)
        box(ink,x,y+1.065,-4.936,.083,.083,5.22)
      }
      box(ink,-8.806,y+1.066,-2.357,1.811,.074,.067)
    }
  }
  function core(i,y,h){
    displayCore(i,y,h)
    fit(-9.876,-4.939,.179,5.758,h)
    fit(-7.998,-7.738,3.916,.142,h)
    if(i<3)for(const x of [-19.676,-1.731,10.461])for(const z of [-7.36,4.61]){
      if(z>0&&x===-1.731)continue
      if(x===-19.676&&z<0)continue
      fit(x,z,.38,.38,h)
      cyl(white,x,y+h/2,z,.176,h,10)
      cyl(silver,x,y+.189,z,.203,.378,10)
    }
  }
  function lobby(y){
    if(!playable)api.car(-13.17,3.115,0,'028',y+.026)
    fit(-10.761,-4.025,.173,9.038,4.516)
    fit(-10.761,3.888,.173,3.151,4.516)
    fit(-10.761,1.427,.173,1.958,4.51,0,2.77)
    box(cream,-10.761,y+2.258,-4.025,.173,4.516,9.038)
    box(cream,-10.761,y+2.258,3.888,.173,4.516,3.151)
    box(cream,-10.761,y+3.642,1.427,.173,1.739,1.958)
    box('#697983',-15.22,y+.013,-1,8.637,.024,12.819)
    for(const x of [-19.18,-15.15,-11.17])box(white,x,y+.034,-.432,.101,.012,11.389)
    for(let j=0;j<7;j++){
      const x=-18.442+1.09*j
      item('locker',x,-7.388,1.022,.737,2.25)
      box(blue,x,y+1.125,-7.388,1.022,2.25,.737)
      for(let k=0;k<4;k++)box(ink,x,y+1.823+.067*k,-7.014,.447,.028,.027)
      box(gold,x-.265,y+1.062,-7.014,.091,.218,.033)
    }
    fixture()
    sign('巡 逻 装 备',-15.24,y+2.625,-7.036,4.12,.496,0,navy,white)
    // Report desk with a continuous clear passage to its west.
    fit(3.384,-3.411,9.962,.184,4.031)
    box(navy,3.384,y+2.019,-3.411,9.962,4.031,.184)
    for(let j=0;j<13;j++)box('#37647e',6.142+j*.164,y+2.03,-3.273,.078,4.037,.105)
    crest(1.995,y+2.227,-3.27,1.548)
    sign('清 岬 警 察 局',1.947,y+1.061,-3.286,4.364,.429,0,navy,white)
    sign('综合服务   01 — 03',4.521,y+2.096,-3.285,2.938,.535,0,blue,white)
    item('counter',1.625,-.039,8.351,1.32,1.042,0,'service')
    round(navy,1.625,y+.486,-.039,8.248,.958,1.238,.516)
    round(wood,1.625,y+.995,-.039,8.351,.094,1.32,.559)
    round(gold,1.625,y+.818,-.039,8.286,.059,1.265,.529)
    for(let j=0;j<3;j++){
      const x=-.987+2.579*j
      fit(x,-.08,.717,.082,1.64,0,1.04,true)
      box(ink,x,y+1.196,-.082,.084,.322,.104)
      box(ink,x,y+1.446,-.08,.717,.391,.053)
      if(detail){
        round(ink,x,y+1.055,-.086,.347,.025,.238,.044)
        box('#346481',x,y+1.444,-.112,.672,.344,.011)
        box('#324e62',x,y+1.386,-.05,.189,.093,.018)
        box(silver,x,y+1.065,.315,.289,.048,.164)
        box(ink,x,y+1.093,.315,.258,.012,.128)
        box(azure,x-.092,y+1.101,.349,.028,.005,.009)
        box(silver,x+.344,y+1.056,.277,.138,.027,.112)
        rod(ink,[x+.344,y+1.066,.277],[x+.347,y+1.199,.208],.011)
        oval(ink,x+.347,y+1.199,.208,.021,.02,.024)
      }
      sign('0'+(j+1),x+.709,y+.492,.589,.888,.461,0,navy,white)
      if(j!==1)person(x+.379,y,-1.477,0,navy,true)
    }
    fixture()
    person(-.904,y,1.383,3.12,'#c57845')
    person(-4.681,y,3.366,-.38,navy,true,1)
    for(let j=0;j<2;j++){
      const x=-6.671+j*1.19
      item('kiosk',x,1.627,.917,.706,1.704,0,j?'info':'ticket')
      box(white,x,y+.852,1.627,.917,1.704,.706)
      box(blue,x,y+1.221,1.989,.817,.639,.044)
      sign(j?'业务查询':'自助取号',x,y+1.286,2.022,.757,.235,0,navy,white)
      box(ink,x,y+.699,1.996,.452,.104,.037)
      if(detail){
        round(ink,x,y+.056,1.627,.927,.112,.723,.054)
        for(const s of sides)box(s<0?clear:gold,x+s*.164,y+1.093,2.017,.253,.064,.012)
        box(coal,x,y+.673,2.035,.478,.035,.106)
        if(!j)box(white,x,y+.702,2.073,.208,.009,.122)
      }
    }
    for(let k=0;k<2;k++)for(let j=0;j<4;j++)chair(6.956+j*.755,y,1.812+k*1.531,pi,j===0?gold:chairBlue)
    pot(5.992,y,4.288,1.1);pot(-2.992,y,-2.377)
    partition(10.41,y,-2.13,4.912,pi/2)
    partition(10.41,y,3.665,3.039,pi/2)
    fit(10.41,1.236,.124,1.913,2.74,0,2.47)
    box(navy,10.41,y+2.609,1.236,.124,.27,1.913)
    shelf(14.021,y,-3.938,5,0,true)
    for(const u of [12.144,15.148])desk(u,y,-.286,0,2.776)
    person(13.112,y,1.06,pi,'#578f73')
    // 卫生间保留原门板的饰面与标识，门洞内侧留出可通行的开口。
    if(!playable)box(cream,11.447,y+1.275,-5.262,5.16,2.55,.114)
    else for(const [x,w] of [[9.18,.54],[11.332,1.36],[13.585,.83]]){
      box(cream,x,y+1.275,-5.262,w,2.55,.114)
      fit(x,-5.262,w,.114,2.55)
    }
    for(let j=0;j<5;j++){
      item('cabinet',.069+j*1.558,-7.555,1.498,.688,1.913)
      box(silver,.069+j*1.558,y+.956,-7.555,1.498,1.913,.688)
      if(detail)for(const s of sides){
        const x=.069+j*1.558+s*.371
        box('#bfd0d4',x,y+.965,-7.205,.726,1.84,.018)
        box(ink,x-s*.305,y+.909,-7.186,.025,.204,.025)
        box(white,x,y+1.627,-7.193,.222,.096,.012)
      }
    }
    fixture()
    // Two unisex washrooms on the far side of the lobby.
    for(let k=0;k<2;k++){
      const x=10.187+k*2.531
      fit(x,-7.911,2.544,.114,2.55)
      fit(x-1.26,-6.618,.128,2.589,2.55)
      box(cream,x,y+1.275,-7.911,2.544,2.55,.114)
      box(cream,x-1.26,y+1.275,-6.618,.128,2.55,2.589)
      item('toilet',x,-7.102,.584,1.123,.70)
      box(white,x,y+.422,-7.501,.569,.844,.327)
      oval(white,x,y+.405,-7.032,.292,.132,.463)
      item('sink',x+.84,-5.794,.474,.609,.982)
      box(white,x+.84,y+.875,-5.794,.474,.213,.609)
      if(detail){
        oval('#b6cbd2',x+.84,y+.98,-5.794,.189,.026,.235)
        cyl(silver,x+1.019,y+1.043,-5.794,.026,.208)
        box(silver,x+.956,y+1.14,-5.794,.176,.048,.043)
        cyl(white,x+.84,y+.407,-5.794,.121,.766,12,.159)
        box(silver,x+.147,y+.857,-7.497,.093,.023,.051)
        cyl(white,x,y+.193,-7.12,.16,.386,14,.21)
        oval('#b3c7ca',x,y+.526,-6.989,.189,.035,.283)
      }
      fixture()
      if(playable){
        box(cream,x-.126,y+2.409,-5.262,1.264,.282,.114)
        fit(x-.126,-5.262,1.18,.114,2.55,0,2.27)
        layer('wash'+k)
      }
      box(ink,x-.126,y+1.136,-5.216,1.133,2.273,.061)
      sign('WC',x-.126,y+1.606,-5.17,.574,.301,0,ink,white)
      if(playable)layer('floor0')
    }
    fit(13.983,-6.618,.128,2.589,2.55)
    box(cream,13.983,y+1.275,-6.618,.128,2.55,2.589)
    sign('失 物 招 领',13.91,y+2.612,-3.895,3.441,.432,0,navy,white)
  }
  function evidence(y){
    partition(-10.68,y,-2.581,10.717,pi/2)
    for(const z of [-7.537,-3.944,-.377])shelf(-15.68,y,z,7,0,true)
    for(const x of [-17.936,-14.768])desk(x,y,3.025,0,2.786)
    sign('物 证 保 管',-15.718,y+2.496,-7.378,3.85,.457,0,navy,white)
    for(const x of [-7.811,-5.299,-2.787])desk(x,y,2.524,0)
    partition(4.11,y,-.614,8.188,pi/2)
    for(const z of [-6.864,-2.743]){
      item('table',.831,z,3.387,1.434,.798)
      round(wood,.831,y+.751,z,3.387,.094,1.434,.3)
      for(const s of sides){
        box(ink,.831+s*1.142,y+.35,z,.098,.706,1.293)
      }
      for(const s of sides){
        for(const q of sides)chair(.831+s*.735,y,z+q*1.161,q>0?pi:0)
      }
    }
    partition(.924,y,-4.84,5.797)
    // Measuring wall seen from the camera and the photo readout.
    round('#629093',10.296,y+.018,.041,9.081,.032,7.719,.616)
    fit(9.227,-2.65,6.486,.23,3.452)
    box('#e8e5d5',9.227,y+1.726,-2.65,6.486,3.452,.23)
    for(let j=0;j<17;j++){
      const h=.36+j*.162
      box('#78949d',9.22,y+h,-2.519,6.34,.018,.02)
      if(j%4===0)sign((40+j*10)+'',6.55,y+h+.038,-2.485,.51,.201,0,white,ink)
    }
    box(navy,9.231,y+3.247,-2.516,6.5,.458,.075)
    sign('清 岬  ·  影 像 采 集 室',9.231,y+3.239,-2.468,5.128,.401,0,navy,white)
    item('barstool',9.2,-1.671,1.224,1.224,.894,0,'stool',{round:true})
    cyl(wood,9.2,y+.842,-1.671,.612,.103,24)
    cyl(ink,9.2,y+.418,-1.671,.115,.835)
    cyl(ink,9.2,y+.079,-1.671,.501,.14,18)
    {
      const x=6.373,s=-1
      item('lamp',x,-.474,.616,.616,2.59)
      cyl(silver,x,y+.889,-.474,.043,1.719)
      cyl(coal,x,y+.072,-.474,.308,.097)
      box(ink,x,y+2.122,-.474,.648,.934,.167,-s*.5)
      box(glow,x-s*.051,y+2.122,-.374,.563,.837,.071,-s*.5)
    }
    fixture()
    fit(9.2,-.522,2.784,.512,3.75,0,3.52)
    box(ink,9.2,y+3.662,-.522,2.784,.174,.512)
    box(glow,9.2,y+3.552,-.522,2.678,.062,.484)
    item('camera',9.2,2.282,1.025,.93,1.634,0,'camera',{round:true})
    for(let j=0;j<3;j++){
      const a=j*2*pi/3
      rod(ink,[9.2,y+1.258,2.282],[9.2+.529*Math.cos(a),y,2.282+.529*Math.sin(a)],.039)
    }
    box(ink,9.2,y+1.404,2.282,.568,.36,.332)
    rod(coal,[9.2,y+1.416,2.141],[9.2,y+1.416,1.852],.143,14)
    box(ruby,9.387,y+1.611,2.352,.074,.064,.084)
    if(detail){
      for(const [z,r,c] of [[2.035,.151,ink],[1.895,.153,silver],[1.853,.15,ink],[1.835,.117,'#37678b'],[1.828,.083,'#142c47']])
        rod(c,[9.2,y+1.416,z+.02],[9.2,y+1.416,z],r,24)
      box(silver,9.2,y+1.426,2.457,.336,.236,.031)
      box('#346481',9.2,y+1.426,2.476,.302,.202,.01)
      for(let j=0;j<3;j++)cyl(ink,9.394,y+1.217+j*.063,2.422,.02,.023)
      cyl(silver,9.2,y+1.226,2.282,.103,.108)
      box(ink,9.174,y+1.63,2.32,.181,.108,.139)
      box(clear,9.174,y+1.642,2.245,.157,.067,.024)
      for(let j=0;j<3;j++){
        const a=j*2*pi/3
        cyl(coal,9.2+.529*Math.cos(a),y+.05,2.282+.529*Math.sin(a),.058,.094)
      }
    }
    item('tv',14.381,-2.663,3.378,.314,3.328,0,'photo')
    fit(14.381,-2.439,3.689,1.066,1,0,0,true)
    box(navy,14.381,y+1.664,-2.663,3.378,3.328,.314)
    box(wood,14.381,y+.901,-2.439,3.689,.116,1.066)
    box(ink,14.353,y+.502,-2.502,3.381,1.004,.422)
    sign('清 岬 警 察 局   /   影 像',14.344,y+2.902,-2.466,3.158,.362,0,navy,white)
    if(playable)sign('@photo',14.339,y+2.008,-2.482,3.132,1.512,0,navy,white)
    fixture()
    shelf(8.311,y,-7.76,6)
    pot(16.186,y,1.828,1.32)
    person(-3.841,y,1.811,2.252,navy,true,1)
  }
  function dispatch(y){
    partition(-10.716,y,-2.414,10.501,pi/2)
    shelf(-15.186,y,-7.622,7)
    item('meeting',-15.965,-.841,3.142,7.771,.841)
    round(wood,-15.965,y+.778,-.841,3.142,.125,7.771,.784)
    box(ink,-15.965,y+.355,-.841,1.136,.708,5.128)
    for(const s of sides)for(let j=0;j<5;j++)chair(-15.965+s*1.97,y,-3.625+j*1.403,-s*pi/2)
    for(const x of [-8.511,-6.004,-3.497])desk(x,y,2.136,0)
    // Seat back, bent legs and hands at the keyboard, all relative to the same worktop.
    function operator(x,z,a){
      const {p,b,r}=frame(x,y,z,a)
      cyl(navy,...p(0,.863,-.869),.159,.629,8,.237)
      oval('#d99b76',...p(0,1.32,-.846),.164,.199,.162)
      oval(ink,...p(0,1.417,-.882),.17,.131,.16)
      for(const s of sides){
        r(ink,[s*.126,.61,-.881],[s*.133,.573,-.458],.092)
        r(ink,[s*.133,.573,-.458],[s*.139,.076,-.388],.086)
        b(ink,s*.14,.069,-.332,.162,.132,.258)
        r(navy,[s*.195,1.116,-.826],[s*.253,.895,-.683],.078)
        r(navy,[s*.253,.895,-.683],[s*.157,.891,-.236],.066)
        oval('#d99b76',...p(s*.157,.884,-.173),.061,.051,.092)
        oval(ink,...p(s*.167,1.341,-.854),.037,.088,.086)
      }
    }
    item('tv',7.5,-6.3,15.9,.4,3.848,0,'chart')
    box(navy,7.5,y+1.924,-6.3,15.9,3.848,.319)
    for(const s of sides){
      for(let j=0;j<3;j++){
        const x=7.5+s*5.613,h=.861+j*.993
        box('#14304c',x,y+h,-6.044,4.036,.944,.042)
        for(let k=0;k<16;k++){
          const f=.138+.551*(.5+.5*Math.sin(1.2*k+j+s))**2
          box((k+j)%7===0?gold:azure,x-1.702+k*.223,y+h-.367+f/2,-5.99,.121,f,.044)
        }
      }
      sign(s>0?'海 上 救 援':'路 面 巡 逻',7.5+s*5.54,y+3.534,-6.115,3.045,.37,0,navy,white)
    }
    sign('@chart',7.5,y+1.921,-6.116,6.781,3.416,0,navy,white)
    fixture()
    for(let row=0;row<3;row++){
      for(let j=0;j<5;j++){
        const i=j-2,x=7.5+i*2.827,z=-3.438+row*2.592-.169*i*i
        desk(x,y,z,pi+i*.15,2.667,'radio-'+(row*5+j))
        if(!playable&&[0,2,3,6,8,10,14].includes(row*5+j))operator(x,z,pi+i*.15)
      }
    }
    for(const [x,z] of [[-1.406,-5.718],[15.928,-4.438],[15.672,2.579]])pot(x,y,z,1.27)
    person(-.26,y,1.45,1.348,navy,true,1)
    person(13.871,y,3.443,3.458,navy,true,2)
  }
  function watch(y){
    for(const x of [-16.855,-14.482,-12.109])desk(x,y,-4.634,pi)
    // A chart bench along the west wall with radios and safety vests.
    for(let j=0;j<6;j++){
      const x=-17.743+j*1.02
      item('cabinet',x,.829,.998,.619,1.165)
      box(wood,x,y+.45,.829,.998,.9,.619)
      box(j%2?navy:'#d47a4c',x,y+1.023,.869,.758,.244,.443)
      box(silver,x,y+1.16,.869,.143,.034,.428)
    }
    shelf(-14.813,y,2.818,5,pi)
    sign('海 防 值 班',-14.851,y+2.421,2.751,3.22,.423,pi,navy,white)
    const x=2.161,z=-2.188
    item('table',x,z,4.652,4.652,.995,0,'sea-table',{round:true})
    cyl(ink,x,y+.414,z,1.35,.815,24)
    cyl(wood,x,y+.863,z,2.326,.163,36)
    cyl('#488f97',x,y+.966,z,2.185,.047,36)
    for(let i=0;i<11;i++){
      const X=x+Math.sin(i*.926)*1.248,Z=z+Math.cos(i*.85)*.799
      oval('#9dbd87',X,y+1.008,Z,.468,.089,.42)
      if(i%3===0)cyl(i%2?ruby:gold,X,y+1.139,Z,.061,.312,7)
    }
    fixture()
    person(-.66,y,-3.84,.893,navy,true)
    for(const x of [-1.273,2.282,5.837])desk(x,y,-6.556,pi,2.871)
    partition(7.52,y,-3.824,6.512,pi/2)
    fit(8.877,-1.428,2.546,.146,2.616)
    box(navy,8.877,y+1.31,-1.428,2.546,2.616,.146)
    sign('观 海 平 台  →',9.058,y+1.593,-1.342,2.397,.386,0,navy,white)
    for(const x of [12.809,15.776]){
      item('scope',x,-6.03,.738,.738,1.68,0,x<14?'west':'east',{round:true})
      cyl(ink,x,y+.76,-6.03,.103,1.453)
      cyl(silver,x,y+.075,-6.03,.369,.15)
      for(const s of sides)rod(ink,[x+s*.118,y+1.467,-5.785],[x+s*.148,y+1.577,-6.441],.093,10,.146)
      if(detail){
        cyl(ink,x,y+.157,-6.03,.162,.053,20)
        cyl(silver,x,y+1.294,-6.03,.117,.064,20)
        rod(silver,[x-.161,y+1.458,-6.053],[x+.161,y+1.458,-6.053],.061,14)
        for(const s of sides){
          const axis=t=>[x+s*(.118+t*.03),y+1.467+t*.11,-5.785-t*.656]
          rod(coal,axis(-.082),axis(.031),.098,20)
          rod('#548398',axis(-.088),axis(-.082),.069,18)
          rod(ink,axis(-.094),axis(-.088),.042,16)
          rod(silver,axis(.812),axis(.86),.144,20)
          rod(ink,axis(.981),axis(1.042),.15,20)
          rod('#497693',axis(1.042),axis(1.048),.127,20)
          for(const k of sides)cyl(ink,x+s*.182,y+.156,-6.03+k*.182,.021,.019,8)
        }
      }
      item('bench',x,1.338,2.496,.609,.564)
      round(wood,x,y+.487,1.338,2.496,.154,.609,.159)
      for(const s of sides)box(ink,x+s*.924,y+.247,1.338,.091,.459,.54)
    }
    for(const z of [-3.623,-.943,2.441])pot(17.319,y,z,1.071)
    person(12.824,y,-5.111,pi,'#d67534',false,1)
  }

    for(const [i,y] of proposal.floors.entries()){
      if(only!=null&&only!==i)continue
      serial=work=0
      layer('floor'+i)
      core(i,y,(proposal.floors[i+1]??proposal.roof)-y)
      ;[lobby,evidence,dispatch,watch][i](y)
      fixture()
    }
}
if(typeof module!=='undefined')module.exports=policeRooms;
