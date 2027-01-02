function decorModels({C, FURN, PI, lampShade, roundProfile}){
  /* =========================================================
     地面 / 软装
     ========================================================= */
  FURN.rug = function(K){
    const w = K.w - 0.08, d = K.h - 0.08;
    const weave={fin:'cloth'};
    if(K.o.woven){
      const ground=K.o.inner,edge=0xc79359,ivory=0xe7cc92;
      K.box(w,.013,d,ground,0,.007,0,weave);
      for(const s of [-1,1]){
        for(const [inset,width,col] of [[.052,.016,edge],[.172,.033,ivory],[.233,.012,edge]]){
          K.box(w-2*inset,.003,width,col,0,.015,(d/2-inset)*s,weave);
          K.box(width,.003,d-2*inset,col,(w/2-inset)*s,.015,0,weave);
        }
        for(let i=0;i<24;i++)K.box(.066,.007,.031,ivory,s*w/2,.005,(i-11.5)*.076,weave);
      }
      for(let i=-1;i<=1;i++){
        const x=i*(w-.8)/3;
        for(const [r,col,y] of [[.594,edge,.015],[.51,ground,.017],[.245,ivory,.019],[.159,0xad5638,.021]]){
          K.box(r,.003,r,col,x,y,0,{...weave,ry:PI/4});
        }
      }
      return;
    }
    /* 毯底压边：一圈深木色把地毯从木地板上“切”出来，
       否则两个色块亮度太近，远看就是一块地板 */
    K.box(w + 0.10, 0.010, d + 0.10, C.woodD, 0, 0.005, 0, weave);
    K.box(w, 0.016, d, K.o.color || C.clothR, 0, 0.014, 0, weave);
    K.box(w - 0.18, 0.006, d - 0.18, K.o.inner || C.clothD, 0, 0.024, 0, weave);
    if (w > 1.8){
      K.box(w - 0.42, 0.004, d - 0.42, C.cream, 0, 0.029, 0, weave);
      K.box(w - 0.58, 0.002, d - 0.58, K.o.inner || C.clothR, 0, 0.032, 0, weave);
    }
    if (K.L > 3){
      /* 长条地毯：几条横向纹样 */
      const n = Math.floor(K.L / 1.2);
      for (let i = 0; i < n; i++){
        const t = -K.L / 2 + (i + .5) * K.L / n;
        if (K.alongX) K.box(0.10, 0.002, d - 0.24, C.cream, t, 0.033, 0, weave);
        else K.box(w - 0.24, 0.002, 0.10, C.cream, 0, 0.033, t, weave);
      }
    }
    /* 两端流苏：地毯和地板的分界更硬，材质对比一眼能读出来 */
    const fn = Math.max(3, Math.round(K.S / 0.20));
    for (let i = 0; i < fn; i++){
      const t = -K.S / 2 + (i + .5) * K.S / fn;
      for (const s of [-1, 1]){
        if (K.alongX) K.box(0.045, 0.004, 0.030, C.cream, s * (w / 2 + 0.028), 0.010, t, weave);
        else K.box(0.030, 0.004, 0.045, C.cream, t, 0.010, s * (d / 2 + 0.028), weave);
      }
    }
  };

  FURN.bathmat = function(K){
    const w = K.w - 0.10, d = K.h - 0.10;
    K.box(w + 0.06, 0.008, d + 0.06, C.woodD, 0, 0.004, 0, {fin:'rubber'});
    K.box(w, 0.025, d, C.cloth, 0, 0.018, 0);
    K.box(w - 0.08, 0.003, d - 0.08, C.cream, 0, 0.028, 0, {fin:'cloth'});
  };

  FURN.books = function(K){
    for (let i = 0; i < 4; i++){
      const source=ReadingRoomModels.book([0x844638,0x374e69,0xb2874d,0x3a6559][i],i);
      K.b.model(source,(K.r()-.5)*.08,.0005+i*.035,(K.r()-.5)*.06,
        (K.r()-.5)*.4,(.30-i*.02)/.28,.035/.04,.22/.21);
    }
  };

  FURN.papers = function(K){
    for (let i = 0; i < 3; i++){
      K.box(0.30, 0.004, 0.22, C.white, (K.r() - .5) * .10, 0.004 + i * 0.005, (K.r() - .5) * .10,
        { ry: (K.r() - .5) * .8 });
    }
  };

  FURN.frame = function(K){
    // 榫接木边和斜撑共用同一个落脚面。
    const tilt=-.164,op={rx:tilt},h=.327,w=.254;
    K.box(w,h,.03,C.woodD,0,.164,0,op);
    K.box(w-.026,h-.026,.006,C.cream,0,.167,.017,op);
    K.box(w-.068,h-.072,.004,0x8faca6,0,.168,.022,op);
    K.box(w-.068,.098,.003,0x526c56,0,.09,.037,op);
    K.cyl(.028,.004,0xe9c589,.046,.239,.013,{rx:PI/2+tilt,seg:16});
    K.box(.069,.192,.018,C.wood,.003,.085,-.073,{rx:.524});
    K.shadow(.39,.27,0,-.06);
  };

  FURN.mirror = function(K){
    const w = Math.min(K.w - .16, .7), h = 1.05;
    K.box(w, h, 0.06, C.woodD, 0, 0.72, -K.h / 2 + .06);
    K.box(w - 0.08, h - 0.08, 0.02, C.glass, 0, 0.72, -K.h / 2 + .095, { fin: 'glass' });
    K.box(w - 0.14, 0.04, 0.03, C.white, 0, 0.95, -K.h / 2 + .11, { fin: 'gloss' });
  };

  FURN.lampitem = function(K){
    const x=(K.r()-.5)*(K.w-.4),z=(K.r()-.5)*(K.h-.4);
    lampShade(K,x,0,z);
  };
  function plantPot(K,big){
    const r=Math.min(K.S*.26,big?.237:.132),h=big?.363:.203;
    K.shadow(r*3,r*3);
    roundProfile(K,[[0,.74*r],[.018,.79*r],[h*.48,r*.847],[h*.84,r*.944],
      [h*.846,r],[h*.98,r],[h,.974*r],[h,.86*r],[h*.85,r*.832]],big?0xa7694b:0xac9983);
    K.cyl(r*.846,h*.08,0x39291c,0,h*.893,0,{fin:'stone'});
    leaves(K,big,h,0,0,0);
  }
  function leaves(K,big,h,cx,base,cz){
    const n=big?13:9;
    for(let i=0;i<n;i++){
      const a=2.39996*i+.215*K.r(),s=i/(n-1),len=(.19+K.r()*.085)*(big?1.85:1)*(1-.45*s);
      const stem=big?.206+s*.884:.027+s*.024,k=(big?.097:.055)*(1-.23*s),lift=.09+s*(big?.231:.13);
      const y=h*.92+stem;
      const off=(big?.059:.046)*(1-.42*s);
      const x=Math.sin(a)*off,z=Math.cos(a)*off;
      K.form(FORM3.tube([new THREE.Vector3(0,h*.894,0),new THREE.Vector3(x*.67,y-stem*.213,z*.67),
        new THREE.Vector3(x,y,z)],[big?.009:.005,.005,.004],5),0x50603c,cx,base,cz);
      // 中脉抬起，两边向下卷。叶尖随植株高度由垂落过渡到上扬。
      K.form(FORM3.loft('z',[[0,.004,.003,0,0],[len*.27,k*.75,.009,0,lift*.55],
        [len*.57,k,.016,.008,lift*.871],[len*.81,k*.68,.009,.009,lift-.058*(1-s)],
        [len,.001,.001,.018,lift-(big?.205:.08)*(1-s)]],6,1,
        (i,u,v)=>[.78+.26*v,.86+.21*v+.032*i,.81+.21*v]),
        [0x52733b,0x466e46,0x789047,0x3b6247][i%4],cx+x,base+y,cz+z,'foliage',a);
    }
  }
  FURN.plantbig=K=>plantPot(K,true);
  FURN.plantlittle=K=>plantPot(K,false);

  FURN.jar=function(K){
    // 二楼茶水柜和罐子共用同一件可翻找、可破坏的家具。
    const y=K.b.oy;
    if(K.w===2){
      FURN.sideboard(K,-1);
      K.b.oy+=.865;
    }else K.shadow(.365,.365);
    roundProfile(K,[[0,.093],[.01,.107],[.028,.111],[.185,.111],[.207,.099],[.22,.078],[.233,.077]],
      0x95b5b4,'glass');
    K.cyl(.08,.025,C.gold,0,.242,0,{fin:'metal'});
    for(let i=0;i<7;i++){
      const a=i*2.4;
      K.ico(.032,i%2?0x95704a:0xd5ac77,Math.cos(a)*.052,.041+i*.019,Math.sin(a)*.052,{sy:.75});
    }
    const face=K.w===2?-1:1;
    K.box(.104,.048,.003,C.cream,0,.125,.11*face);
    K.box(.078,.012,.002,C.rust,0,.125,.112*face);
    K.b.oy=y;
  };

  // 柜面高度为托盘底面，釉盆下收，折沿内的泥土承接每一根叶柄。
  return function tabletopPlant(K,x,y,z){
    K.form(FORM3.loft('y',[[0,.087,.087],[.005,.108,.108],[.018,.117,.117],
      [.024,.117,.117],[.024,.105,.105],[.009,.098,.098]],20),0x9a5034,x,y,z,'ceramic');
    K.form(FORM3.loft('y',[[.009,.072,.072],[.024,.075,.075],[.037,.085,.085],
      [.121,.104,.104],[.155,.101,.101],[.16,.109,.109],[.175,.109,.109],
      [.179,.102,.102],[.179,.09,.09],[.143,.087,.087]],20),0x267578,x,y,z,'ceramic');
    K.cyl(.106,.009,0xe6c28e,x,y+.145,z,{seg:20,fin:'ceramic'});
    K.cyl(.089,.019,0x382820,x,y+.155,z,{seg:20,fin:'stone'});
    leaves(K,false,.176,x,y,z);
  };
}
