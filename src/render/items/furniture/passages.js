function passagesModels({C, FURN, dim, emitter, stairMetal, stairTimber, stairWood}){
  function escalator(K){
    const {run:L,width:D,steps:n,rise:H,deck,span}=OldStairs.shape(K.o);
    const step=L/n,rise=H/n,slope=Math.atan2(H,L),length=Math.hypot(H,L);
    const tilt=K.alongX?{rz:slope}:{rx:-slope},rail=C.metalL;
    for(let i=0;i<n;i++){
      const t=-L/2+(i+.5)*step,y=(i+1)*rise;
      K.lbox(step+.012,D-.106,.043,C.metalD,t-.006,0,y-.0215,stairMetal);
      K.lbox(.024,D-.119,rise-.04,dim(rail,.93),t-step*.5+.014,0,y-rise*.5-.02,stairMetal);
      K.lbox(.013,D-.101,.016,C.gold,t-step*.5-.012,0,y-.012,stairMetal);
      for(let j=1;j<=5;j++)K.lbox(.006,D-.121,.003,C.steel,t+step*(j/6-.5),0,y+.001,stairMetal);
    }
    for(const s of [-1,1]){
      const off=s*(D/2-.032);
      K.lbox(length,.058,.142,rail,0,off,H*.5-.019,{...tilt,...stairMetal});
      K.lbox(length,.052,.052,C.black,0,off,H*.5+.785,tilt);
      for(let i=0;i<4;i++){
        const t=(i+.14)/(4-.72);
        K.lbox(.036,.036,.802,rail,(t-.5)*L,off,t*H+.39,stairMetal);
      }
    }
    const lo=L/2,hi=lo+deck,mid=lo+deck*.5;
    // 商场夹层架在通道上方，楼板、收边和栏杆与可踩区域一致。
    K.box(deck,.115,2*span,C.metalD,mid,H-.059,0,stairMetal);
    K.box(deck-.036,.012,2*span-.036,C.wood,mid,H-.006,0);
    for(let i=1;i<7;i++)K.box(deck-.04,.003,.014,C.woodD,mid,H+.001,span*(i/3.5-1));
    for(const sign of [-1,1]){
      const v=sign*(span-.028);
      K.box(deck,.066,.065,C.gold,mid,H+.773,v,stairMetal);
      K.box(deck,.08,.065,C.metal,mid,H+.04,v,stairMetal);
      K.box(.064,.066,span-D/2,C.gold,lo+.027,H+.773,sign*(span+D/2)*.5,stairMetal);
      K.box(.052,.773,.05,C.metal,lo+.027,H+.387,sign*D*.5,stairMetal);
      for(const a of [lo+.03,mid,hi-.03])K.box(.051,.773,.052,C.metal,a,H+.387,v,stairMetal);
      K.box(.079,H-.12,.08,C.steel,hi-.063,(H-.12)/2,v,stairMetal);
    }
    K.box(.029,.026,span*1.91,C.hintWarm,hi-.014,H-.104,0,{fin:'emit'});
    K.box(.063,.066,2*span,C.gold,hi-.029,H+.773,0,stairMetal);
    for(const v of [-.74,0,.74])K.box(.052,.773,.046,C.metal,hi-.029,H+.387,v,stairMetal);
    K.glow(0,H-.227,0,0x6ea8ff);
  }
  FURN.escalator=escalator;
  FURN.beam = function(K){
    const {edge,lamp}=K.o;
    K.lbox(1,.30,.24,C.woodD,0,0,2.33);
    K.lbox(1,.36,.06,C.wood,0,0,2.18);
    if(edge)K.lbox(.35,.14,.16,C.woodD,edge*.24,0,2.03,{rz:edge*.55});
    if(K.o.y===TERRACE.r0)K.box(.095,.15,.92,C.woodD,0,2.3,-.51);
    if(lamp){
      K.cyl(.013,.39,C.metalD,0,1.991,0,{seg:4,fin:'metal'});
      K.ico(.071,C.warm,0,1.741,0,{fin:'emit',sy:1.2});
      K.cyl(.045,.074,C.metalD,0,1.819,0,{fin:'metal'});
      emitter(K,0,1.733,0,0xffc07a,1.12,5.7,1.38);
      K.glow(0,1.733,0,0xffc07a);
    }
  };

  FURN.rail = function(K){
    // 转角止于南栏内侧。下横档拦住步行，三种角色都能跳过扶手。
    const length=K.alongX?1:1.46,mid=(length-K.L)/2;
    K.lbox(length,.08,.08,C.woodD,mid,0,.58);
    K.lbox(length,.066,.086,C.wood,mid,0,.16);
    for(let t=.25;t<length;t+=.5)K.lbox(.07,.07,.58,C.woodD,t-K.L/2,0,.29);
  };

  FURN.hole = function(K){
    K.box(K.w-.18,.015,K.h-.18,0x0e0a08,0,.009,0);
    for(const side of [-1,1]){
      K.box(.073,.054,K.h-.16,C.woodD,side*(K.w/2-.096),.027,0);
      K.box(K.w-.04,.063,.102,C.wood,0,.035,side*(K.h/2-.083));
      K.box(K.w-.22,.021,.032,C.woodD,0,.014,side*(K.h/2-.155));
      for(const end of [-1,1])K.cyl(.016,.009,C.metalD,end*(K.w/2-.095),.069,side*(K.h/2-.083),{seg:6,fin:'metal'});
    }
  };

  // 以坐垫中心为原点，正面朝 -Z。侧框一直落到抽屉座，不依赖后方墙面。
  function hallBench(K,cx,cz){
    const walnut=0x623923,oak=0x925435,edge=0xba7646,brass=0xd6a353;
    const board=(x,y,z,w,h,d,c=walnut,rx=0)=>
      K.box(w,h,d,c,cx+x,y,cz+z,{fin:'wood',rx});
    const tube=(path,r,color,fin='metal')=>
      K.form(FORM3.tube(path.map(p=>new THREE.Vector3(...p)),r,8),color,cx,0,cz,fin);
    board(0,.041,.008,1.173,.082,.464);
    board(0,.232,0,1.237,.302,.51);
    board(0,.398,0,1.276,.037,.54,edge);
    board(0,1.304,.239,1.199,1.812,.052,walnut);
    for(let i=-4;i<=4;i++)
      board(i*.124,1.134,.202,.12,1.367,.027,i%2?0x375951:0x40655c);
    for(const s of [-1,1]){
      const x=s*.59;
      board(x,1.126,.181,.086,1.466,.17,oak);
      board(x,1.127,.089,.051,1.406,.023,edge);
      board(x,.535,-.035,.082,.242,.443,oak);
      board(x,.674,-.023,.103,.043,.484,edge);
      board(x,1.753,.024,.055,.059,.28,walnut,.78);
      const u=s*.298;
      board(u,.236,-.264,.575,.26,.036,oak);
      board(u,.236,-.286,.508,.198,.017,walnut);
      board(u,.236,-.297,.479,.172,.012,0x895033);
      tube([[u-.079,.26,-.298],[u-.079,.26,-.331],[u-.063,.26,-.346],
        [u+.063,.26,-.346],[u+.079,.26,-.331],[u+.079,.26,-.298]],.009,brass);
    }
    K.box(1.084,.103,.443,0x24605c,cx,.466,cz-.044,{fin:'cloth',soft:true});
    K.box(1.071,.01,.445,0xc49656,cx,.469,cz-.046,{fin:'cloth'});

    // 挂钩埋入横梁上的铜底座，弯起的钩头托住包带。
    board(0,1.524,.15,1.112,.17,.083,oak);
    for(const y of [1.443,1.605])board(0,y,.101,1.118,.017,.031,edge);
    for(const x of [-.352,0,.352]){
      K.cyl(.046,.019,0x85552f,cx+x,1.524,cz+.102,{rx:Math.PI/2,seg:20,fin:'metal'});
      K.cyl(.035,.013,brass,cx+x,1.524,cz+.09,{rx:Math.PI/2,seg:20,fin:'metal'});
      tube([[x,1.525,.089],[x,1.506,.048],[x,1.5,.014],[x,1.51,-.012],
        [x,1.545,-.03],[x,1.569,-.03]],.012,brass);
      K.ico(.019,0xf3c471,cx+x,1.569,cz-.03,{fin:'metal'});
    }
    const bag=.352;
    for(const z of [.024,.116]){
      tube([[bag-.106,1.184,z],[bag-.044,1.457,.041],[bag-.019,1.515,.02],
        [bag,1.526,.014],[bag+.019,1.515,.02],[bag+.044,1.457,.041],[bag+.106,1.184,z]],
        .011,0x773721,'cloth');
    }
    K.form(FORM3.loft('y',[[.876,.135,.048],[.894,.174,.074],[.966,.18,.075],
      [1.172,.154,.061],[1.205,.155,.058],[1.219,.145,.055]],20,.44),
      0xc17742,cx+bag,0,cz+.063,'cloth');
    K.box(.269,.142,.028,0x994b2a,cx+bag,1.132,cz-.009,{fin:'cloth',soft:true});
    K.box(.04,.11,.019,0x63341e,cx+bag,1.06,cz-.026,{fin:'cloth'});
    K.box(.043,.029,.013,brass,cx+bag,1.048,cz-.039,stairMetal);

    // 挑板由两侧斜撑和竖框承托，上方放两只藤编收纳筐。
    board(0,1.858,.08,1.295,.053,.386,oak);
    board(0,1.87,-.114,1.32,.026,.033,edge);
    for(const x of [-.592,0,.592])board(x,2.049,.09,.054,.34,.356,oak);
    board(0,2.227,.077,1.304,.052,.399,walnut);
    board(0,2.258,.072,1.337,.025,.421,edge);
    for(const s of [-1,1]){
      const x=cx+s*.296;
      K.box(.468,.252,.296,0x986341,x,2.01,cz+.087,{fin:'cloth',soft:true});
      for(let i=0;i<7;i++)K.box(.462,.015,.012,i%2?0xba8655:0xcea069,
        x,1.915+.031*i,cz-.061,{fin:'cloth'});
      K.box(.484,.042,.313,0xd3ac78,x,2.115,cz+.087,{fin:'cloth',soft:true});
      K.box(.133,.045,.015,walnut,x,2.037,cz-.073,{fin:'wood'});
      K.box(.106,.027,.009,0xf0d19a,x,2.037,cz-.082,{fin:'matte'});
    }
  }

  FURN.stairs = function(K){
    const s=OldStairs.shape(K.o),w=s.width,r=s.radius,h=s.rise/2;
    const center=K.o.y+K.h/2,toe=s.z-center,turn=s.turn-center,end=s.end-center;
    const oak=C.woodD,tread=C.wood,cap=C.woodL,brass=C.gold;
    const wood=(x,y,z,b,d,l,c=oak,rx=0)=>K.box(b,d,l,c,x,y,z,{...stairWood,rx});
    // 平台与楼板的栏杆均从边梁起算。立柱和扶手不跨过出入口。
    function post(x,y,z){
      wood(x,y+.46,z,.096,.92,.096);
      wood(x,y+.105,z,.124,.21,.124);
      wood(x,y+.878,z,.129,.049,.129,cap);
      K.box(.105,.019,.105,brass,x,y+.831,z,stairMetal);
      wood(x,y+.922,z,.106,.042,.106,tread);
    }
    function guard(x,z,dx,dz,y){
      const n=Math.ceil(Math.hypot(dx,dz)/.168);
      for(let i=1;i<n;i++)wood(x+dx*i/n,y+.465,z+dz*i/n,.029,.799,.029);
      for(const [v,d,c] of [[.062,.104,oak],[.862,.068,cap]])
        wood(x+dx/2,y+v,z+dz/2,dx||.077,d,dz||.077,c);
    }
    const edge=w-.055,back=end-.055;
    if(K.o.to===0){
      const front=toe+.046;
      guard(edge,front,0,back-front,0);
      guard(-edge,back,2*edge,0,0);
      guard(0,front,edge,0,0);
      for(const x of [-edge,0,edge])post(x,0,front);
      for(const x of [-edge,edge])post(x,0,back);
      post(edge,0,(front+back)/2);
      wood(-r,.01,toe,w-.114,.021,.105,cap);
      return;
    }

    hallBench(K,-r,toe+.39);
    // 同一组尺寸同时生成两跑。内侧两条斜梁在半层共用一根转角柱。
    const count=s.steps/2,step=s.flight/count,rise=h/count;
    const slope=Math.atan2(h,s.flight),length=Math.hypot(h,s.flight);
    for(const dir of [1,-1]){
      const cx=dir*r,z0=dir>0?toe:turn,base=dir>0?0:h;
      for(let i=0;i<count;i++){
        const z=z0+dir*step*i,y=base+rise*(i+1);
        wood(cx,y-.024,z+dir*(step/2-.009),w-.104,.048,step+.019,stairTimber(K,tread,i));
        wood(cx,y-rise/2-.024,z+dir*.017,w-.115,rise-.048,.034,oak);
        wood(cx,y-.023,z-dir*.015,w-.1,.04,.024,cap);
        // 织物踏毯翻过鼻口，黄铜压杆固定在下缘。
        K.box(.79,.009,step+.021,0x24504c,cx,y+.005,z+dir*(step/2-.011),{fin:'cloth'});
        K.box(.79,rise,.011,0x1f4440,cx,y-rise/2,z-dir*.026,{fin:'cloth'});
        for(const sign of [-1,1])K.box(.017,.004,step,0xdab67c,cx+sign*.354,y+.011,z+dir*step/2,{fin:'cloth'});
        if(i)K.cyl(.009,.824,brass,cx,y-rise+.014,z-dir*.037,{rz:Math.PI/2,fin:'metal',seg:6});
      }
      for(const sign of [-1,1]){
        const x=cx+sign*(r-.045),z=(turn+toe)/2;
        wood(x,base+h/2-.015,z,.088,.205,length,oak,-dir*slope);
        wood(x,base+h/2+.879,z,.082,.071,length,cap,-dir*slope);
        for(let j=1;j<2*count;j++){
          const t=j/(2*count);
          wood(x,base+t*h+.441,z0+dir*t*s.flight,.032,.894,.032);
        }
      }
    }
    post(edge,0,toe);
    post(0,0,toe);
    // 平台同宽落地，封闭板下暗角，立柱延伸到地面支撑两侧边梁。
    const depth=end-turn,mid=(turn+end)/2;
    wood(0,h-.077,mid,2*w,.154,depth,tread);
    wood(0,h-.171,turn+.039,2*w,.191,.083);
    for(const x of [-edge,edge]){
      guard(x,turn,0,back-turn,h);
      for(const z of [turn,back]){
        wood(x,h/2,z,.109,h,.109);
        post(x,h,z);
      }
    }
    post(0,h,turn);
    guard(-edge,back,2*edge,0,h);
    // 侧板跟着楼梯一起破损。框线与门厅护墙板呼应。
    wood(edge,h/2,mid,.069,h-.092,depth-.1);
    for(let i=0;i<3;i++){
      const z=turn+.085+(depth-.17)*(i+.5)/3;
      wood(edge+.038,h/2,z,.018,h-.27,(depth-.17)/3-.034,tread);
    }
  };
}
