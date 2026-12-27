// 细部使用定稿构件的轴线、台面和轮廓。家具的坐标以所在展台为原点，
// 楼梯、屋面和室外座椅则沿用母构件所在坐标系。全部进入母构件的绘制批次。
function planningDetails(draw,X=0,Y=0,Z=0){
  const ivory=0xfff6de,cream=0xdfdbc4,ink=0x183944,sea=0x357e91,green=0x317569;
  const brass=0xdda45b,oak=0xb67448,wood=0x805437,silver=0xd9e5df,steel=0x779297;
  const box=(c,x,y,z,w,h,d,a=0)=>draw.box(c,X+x,Y+y,Z+z,w,h,d,a,false);
  const at=([x,y,z])=>[X+x,Y+y,Z+z];
  const rod=(c,a,b,r)=>draw.rod(c,at(a),at(b),r);
  const orb=(c,x,y,z,w,h=w,d=w)=>draw.orb(c,X+x,Y+y,Z+z,w,h,d);
  const cyl=(c,x,y,z,r,h)=>draw.cyl(c,X+x,Y+y,Z+z,r,h,12,true);
  // 两种长椅共用同一套支架。支架、花盆用母构件的绝对坐标。
  function bench(x,y,z,w){
    for(const s of [-1,1]){
      const u=x+s*w*.38;
      draw.box(ink,u,y+.404,z,.12,.043,.557,0,false);
      draw.box(ink,u,y+.014,z,.14,.04,.505,0,false);
      for(let j=-2;j<=2;j++)draw.cyl(wood,u,y+.508,z+j*.118,.009,.004,8,true);
    }
    draw.box(ink,x,y+.294,z,w*.76,.061,.052,0,false);
  }
  function pot(x,y,z){
    draw.cyl(wood,x,y+.471,z,.304,.01,12,true);
    draw.cyl(0xc58559,x,y+.019,z,.348,.05,12,true);
  }
  function rail(x,y,z,s,start){
    const u=x+s*.02;
    // 依坡度取扶手高度。立柱下端逐一落在踏步面，末端在折返平台收口。
    for(const j of [0,2,4,6,8]){
      const v=1.787-j*.311,t=(1.892-v)/2.773;
      const h=y+(s<0?1.6*(j+1)/9:3.2-j*1.6/9);
      draw.rod(ink,[u,h-.016,z+v],[u,y+start+(2.482-start)*t,z+v],.018);
      draw.box(brass,u,h+.013,z+v,.044,.03,.067,0,false);
    }
    draw.rod(ink,[u,y+1.604,z-.976],[u,y+2.482,z-.881],.022);
    draw.rod(brass,[u,y+start-.095,z+1.892],[u,y+start,z+1.892],.028);
    if(s<0){
      draw.rod(ink,[u,y+2.482,z-.881],[x+.02,y+2.482,z-.881],.031);
      draw.box(oak,x,y+1.591,z-.923,1.972,.036,.045,0,false);
    }
  }

  function shop(x,h,sill,head){
    // 楼层挑檐、门框、窗台和骑楼柱脚。首排矮铺的窗上沿止于屋檐。
    const lintel=1.032;
    box(cream,x,lintel,-.139,.316,.021,.078);
    box(oak,x,.944,-.132,.012,.157,.012);
    box(brass,x,.995,-.131,.21,.009,.012);
    for(const s of [-1,1]){
      box(ivory,x+s*.129,.942,-.138,.026,.162,.046);
      box(cream,x+s*.129,.879,-.138,.043,.036,.059);
      box(ivory,x+s*.08,sill,-.153,.092,.012,.025);
      box(cream,x+s*.08,(head+sill)/2,-.155,.008,head-sill,.01);
    }
    box(0x9f5038,x,.854+h,-.155,.38,.015,.018);
  }
  function ferry(x,z){
    const side=Math.sign(x);
    const hull=[[-.43,0],[-.366,-.094],[-.286,-.115],[.326,-.115],[.41,-.084],
      [.43,0],[.41,.084],[.326,.115],[-.286,.115],[-.366,.094]];
    const layer=(c,y,h,k)=>draw.land(c,hull.map(([u,v])=>[x+side*u*k,z+side*v*k]),y,h);
    layer(0xc0d9ce,.807,.024,.945);
    layer(ivory,.831,.065,1);
    // 登船栈桥到船舷为止，柱帽和板缝随船对称排列。
    for(let i=0;i<9;i++)box(0xd99a68,x,.882,.047+i*.052,.257,.006,.047);
    for(const s of [-1,1]){
      for(const v of [.082,.284,.468])cyl(wood,x+s*.143,.865,v,.018,.114);
      for(let j=-3;j<=3;j++)box(ivory,x+j*.081,.926,z+s*.1,.012,.066,.012);
      box(sea,x,1.039,z+s*.091,.283,.039,.007);
      for(const j of [-1,0,1])box(ivory,x+j*.069,1.039,z+s*.096,.01,.04,.007);
      box(sea,x+s*.161,1.039,z,.008,.039,.143);
      box(ivory,x+s*.161,1.039,z,.012,.04,.012);
    }
    box(cream,x,1.075,z,.352,.014,.202);
    cyl(ink,x+side*.218,1.035,z,.035,.081);
    cyl(brass,x+side*.218,1.07,z,.037,.017);
    rod(ink,[x-side*.106,1.081,z],[x-side*.106,1.159,z],.006);
    rod(ink,[x-side*.106,1.14,z-.033],[x-side*.106,1.14,z+.033],.005);
  }

  function landmark(b,x,z,h,k){
    if(b.tvTower){
      for(const s of [-1,1]){
        rod(brass,[x+s*.038,.842,z],[x,.84+h*.64,z],.006);
        rod(brass,[x,.842,z+s*.038],[x,.84+h*.64,z],.006);
      }
      cyl(sea,x,.84+h*.71,z,.043,.04*h);
      cyl(brass,x,.84+h*.83,z,.018,.016);
    }else{
      // 展馆仍在真实地块上。赭色主体上沿各层外挑一条浅色檐线。
      for(let j=1;j<=b.floorCount;j++)
        box(ivory,x,.84+h*j/b.floorCount,z,b.w*k,.0026,b.d*k);
      box(0xe76438,x,.842+h,z,b.w*k*.88,.003,b.d*k*.88);
    }
  }
  function runway([x,z],[u,v]){
    const a=-Math.atan2(v-z,u-x),n=Math.max(4,Math.round(Math.hypot(u-x,v-z)/.067));
    for(let j=1;j<n;j++){
      const t=j/n;
      box(ivory,x+(u-x)*t,.865,z+(v-z)*t,.031,.003,.005,a);
    }
    for(const t of [.023,.977])box(ivory,x+(u-x)*t,.865,z+(v-z)*t,.014,.003,.042,a);
  }
  function bridge([x,z],[u,v]){
    const len=Math.hypot(u-x,v-z),n=Math.ceil(len/.1);
    for(let j=1;j<n;j++)box(steel,x+(u-x)*j/n,.834,z+(v-z)*j/n,.012,.047,.012);
  }

  function cable(a,b){
    rod(ivory,a,b,.0085);
    box(cream,b[0],1.159,b[2],.049,.05,.039);
  }
  function viaduct(w){
    const count=Math.floor((w-.35)/.102);
    for(let j=0;j<=count;j++)box(steel,(j-count/2)*.102,1.15,0,.03,.014,.297);
    for(const s of [-1,1]){
      box(steel,0,1.049,s*.205,w-.29,.043,.039);
      box(cream,0,1.143,s*.284,w-.27,.032,.028);
      for(const t of [-1,1]){
        box(cream,s*1.42,.844,t*.293,.145,.071,.148);
        box(brass,s*1.42,1.994,t*.293,.089,.014,.094);
      }
    }
  }
  function coach(x,j){
    // 轮缘、车门与车窗均在原车厢包络附近，车轮轴心落在两条钢轨上。
    for(const s of [-1,1]){
      box(ink,x+s*.212,1.193,0,.164,.036,.26);
      for(const t of [-1,1]){
        const z=s*.155,u=x+t*.224;
        box(cream,u,1.292,z,.009,.198,.01);
        box(brass,u+t*.039,1.253,z,.027,.009,.009);
        for(const m of [-1,1]){
          const v=x+t*.212+m*.049;
          rod(ink,[v,1.194,s*.102],[v,1.194,s*.156],.024);
          rod(steel,[v,1.194,s*.156],[v,1.194,s*.16],.011);
        }
      }
      box(cream,x,1.281,s*.152,.668,.011,.009);
      box(silver,x+s*.167,1.454,0,.154,.014,.175);
      for(let k=-1;k<=1;k++)box(steel,x+s*.167+.032*k,1.462,0,.012,.004,.127);
    }
    if(j<2)box(ink,x+.3475,1.307,0,.038,.162,.237);
    if(Math.abs(j)===2){
      const s=Math.sign(j);
      box(sea,x+s*.337,1.34,0,.009,.078,.253);
      box(silver,x+s*.343,1.34,0,.009,.082,.012);
      for(const t of [-1,1])box(ivory,x+s*.336,1.239,t*.1,.012,.026,.047);
      box(ink,x+s*.336,1.198,0,.027,.024,.221);
    }
  }

  function canal(){
    for(const s of [-1,1]){
      box(cream,s*.293,.83,0,.036,.046,2.61);
      for(const z of [-.782,0,.782]){
        box(steel,0,.916,z+s*.074,.68,.014,.011);
        for(let j=-2;j<=2;j++)box(steel,j*.166,.89,z+s*.074,.011,.05,.011);
        box(cream,s*.266,.833,z,.041,.051,.158);
      }
    }
  }
  function tower(x,z,h){
    // 楼板原有挑檐保持完整。玻璃和分缝嵌在净高以内，屋面机房留在原位置。
    const hh=h/5-.044;
    for(const s of [-1,1]){
      for(const t of [-1,1]){
        box(steel,x+t*.095,.818+h/2,z+s*.22,.013,h,.011);
        box(steel,x+s*.23,.818+h/2,z+t*.091,.01,h,.012);
      }
      for(let k=0;k<5;k++){
        const y=.819+h*(k+.5)/5;
        box(0x326273,x,y,z+s*.219,.177,hh,.006);
        box(0x326273,x+s*.229,y,z,.006,hh,.164);
      }
      box(wood,x,.924+h,z+s*.107,.082,.038,.006);
    }
    box(0xe5b974,x,.967+h,z,.195,.012,.222);
  }
  function tree(x,z,c){
    cyl(wood,x,.848,z,.013,.08);
    orb(c,x,.91,z,.054,.064,.052);
    orb(c,x+.012,.944,z-.003,.039,.037,.04);
  }
  // 两侧浅色输入板保留定稿尺寸。中央键盘、鼠标对准椅面中线和角色手腕的可达位置。
  function terminal(x,top,local){
    box(ink,x,top+.064,0,.241,.018,.126);
    box(0x448a84,x,top+.57,.056,.583,.043,.006);
    box(cream,x-.241,top+.57,.061,.062,.012,.006);
    box(0x4d898b,x-.218,top+.394,.057,.13,.254,.006);
    for(let j=0;j<4;j++)
      box(silver,x-.231,top+.479-j*.036,.062,j===2?.046:.077,.009,.005);
    // 屏幕里的水街总图与展台同向。咨询台的两屏显示码头导览。
    if(local){
      box(sea,x+.073,top+.397,.061,.05,.263,.006);
      for(const s of [-1,1])for(const t of [-1,1]){
        box(green,x+.073+s*.111,top+.397+t*.067,.061,.122,.083,.008);
        box(silver,x+.073+s*.111,top+.397+t*.067,.066,.077,.041,.007);
      }
      box(ivory,x+.073,top+.397,.065,.407,.014,.007);
    }else{
      box(sea,x+.071,top+.318,.061,.394,.078,.007);
      for(let j=0;j<6;j++)box(j===2?brass:green,x-.09+j*.064,top+.43,.061,.048,.089+j%3*.018,.007);
      for(const s of [-1,1])box(cream,x+.071+s*.095,top+.321,.067,.091,.019,.006);
    }
    for(let j=-1;j<=1;j++)box(cream,x,top+.081,.253+j*.044,.399,.005,.024);
  }
  function room(o){
    const w=o.w-.13;
    if(o.kind==='desk'||o.kind==='reception'){
      const desk=o.kind==='desk',top=desk?.764:.98;
      for(const s of [-1,1])terminal(s*w*.261,top,desk);
      if(desk){
        const z=.336;
        box(ink,0,top+.066,z,.416,.019,.151);
        for(let row=0;row<4;row++)for(let i=-6;i<=6;i++){
          if(row===3&&Math.abs(i)<3)continue;
          box(silver,i*.03,top+.078,z-.049+row*.032,.025,.009,.025);
        }
        box(silver,0,top+.078,z+.047,.144,.009,.025);
        orb(ink,.286,top+.079,.326,.042,.029,.062);
        box(steel,.286,top+.106,.31,.007,.008,.026);
        box(wood,0,top-.133,-.249,w*.825,.181,.045);
      }else{
        box(brass,0,.904,.391,w-.103,.017,.014);
        box(ink,0,.073,.394,w-.103,.058,.02);
      }
    }else if(o.kind==='chair'){
      // 五星脚与脚轮。只将座板、靠背交给现有的座椅碰撞。
      for(let i=0;i<5;i++){
        const a=Math.PI*2*i/5,x=.227*Math.sin(a),z=.227*Math.cos(a);
        rod(ink,[0,.119,0],[x,.072,z],.021);
        cyl(ink,x,.066,z,.019,.047);
        rod(ink,[x-.017,.035,z],[x+.017,.035,z],.035);
        rod(steel,[x-.019,.035,z],[x+.019,.035,z],.014);
      }
      cyl(ink,0,.438,0,.113,.048);
      box(0x328880,0,.771,.193,.464,.361,.029);
    }else if(o.kind==='locker'){
      for(let j=0;j<5;j++)for(let k=0;k<4;k++){
        const x=(k-1.5)*w/4,y=.37+j*.39;
        box(cream,x-.106,y+.105,.372,.103,.041,.009);
        box(ink,x-.106,y+.105,.377,.061,.01,.004);
        for(const v of [-.1,-.076])box(ink,x,y+v,.37,.117,.01,.006);
      }
    }else if(o.kind==='bookshelf'){
      for(let j=0;j<5;j++)for(let k=0;k<13;k++){
        const x=(k-6)*w/13,y=.198+j*.39;
        box((j+k)%5===0?wood:cream,x,y+.053,.346,w/14-.024,.016,.005);
        if(k%3===0)box(cream,x,y+.141,.346,w/14-.047,.049,.005);
      }
    }
  }
  return {bench,pot,rail,shop,ferry,landmark,runway,bridge,cable,viaduct,coach,canal,tower,tree,room};
}
