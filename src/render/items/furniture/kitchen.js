function kitchenModels({C, FURN, PI, cabinetShell, emitter, fridgeSize, shadowAlong}){
  /* =========================================================
     厨房 / 卫浴
     ========================================================= */
  // 细条、贴面和支脚均烘进原面片范围。装饰模板与原接触盒分离。
  const strip=new THREE.BoxGeometry(),metal='metal';
  function trim(K,x,y,z,w,h,d,col,fin=metal,yaw=0,tilt=0){
    K.b.add(strip,col,fin,x,y,z,tilt,yaw,0,w,h,d);
  }
  // 台面下沿、柜门压条和拉手均沿柜体长边放样。装饰网格不生成额外接触盒。
  function inset(K,w,h,d,c,u,y,z,finish='wood'){
    K.form(FORM3.bevel(w,h,d,.006),c,K.alongX?u:z,y,K.alongX?z:u,finish,K.alongX?0:PI/2);
  }
  FURN.counter = function(K){
    const L = K.L - 0.12, D = Math.min(K.S - 0.10, 0.62), H = 0.90;
    K.lbox(L, D, H - 0.06, C.wood, 0, 0, (H - .06) / 2);
    K.lmodel(LivingModels.model('quartz'),0,H,0,(L+.04)/1.92,1,(D+.03)/.65);
    inset(K,L-.022,.047,D-.016,0x755241,0,H-.039,0);
    /* 柜门分格 + 把手 */
    const n = Math.max(2, Math.round(L / 0.9));
    for (let i = 0; i < n; i++){
      const t = -L / 2 + (i + .5) * L / n;
      K.lmodel(LivingModels.model('oakFront'),t,(H-.20)/2+.02,D/2-.005,(L/n-.06)/.865);
      K.lmodel(LivingModels.model('pull'),t,H*.62,D/2+.01);
      K.lbox(L / n - 0.04, 0.04, 0.02, C.woodD, t, D / 2 + .005, 0.06);
    }
    /* 台面挡水条 */
    K.lbox(L, 0.03, 0.10, C.concreteL, 0, -D / 2 + .015, H + 0.08);
    // 窗下嵌盆，龙头和沥水槽随整段地柜拆除。
    if(K.o.wash){
      const y=H+.046;
      trim(K,0,y,0,.817,.025,.481,0xbbc6c1);
      trim(K,0,y+.015,0,.704,.012,.375,0x39575b);
      trim(K,0,y+.022,.016,.661,.006,.329,0x708f93);
      K.cyl(.048,.007,0x31414a,0,y+.026,.04,{seg:12,fin:metal});
      const path=[[0,0,-.241],[0,.299,-.241],[0,.352,-.211],
        [0,.352,-.083],[0,.321,-.055],[0,.248,-.055]];
      K.form(FORM3.tube(path.map(v=>new THREE.Vector3(...v)),.018,8),C.metalL,0,y,0,metal);
      for(const s of [-1,1]){
        K.cyl(.032,.051,C.metalL,.136*s,y+.024,-.211,{fin:metal});
        trim(K,.165*s,y+.058,-.211,.094,.019,.029,C.metalL);
      }
      for(let j=0;j<7;j++)trim(K,-.49-.056*j,y,-.002,.018,.009,.32,0xa6b7b3);
    }
    /* 小物：砧板 + 碗 */
    K.lmodel(LivingModels.model('board'),-L*(K.o.wash?.34:.22),H+.045,.02,1,1,1,.1);
    K.lmodel(LivingModels.model('soupBowl'),L*.26,H+.03,.02);
  };

  FURN.cabinet = function(K){
    const {L,D,H}=cabinetShell(K,'cabinet');
    if(!K.alongX)return;
    const doorH=.92,yDoor=H-.06-doorH;
    /* 柜内：深木色内衬 + 一块隔板 + 几只罐子 */
    K.box(L-.12,yDoor-.08,D-.064,C.woodD,0,(yDoor+.08)/2,-.01);
    for(let row=0;row<2;row++){
      const y=yDoor+row*doorH*.52;
      K.box(L-.12,.03,D-.095,C.wood,0,y+.015,-.006);
      for(let i=0;i<3;i++){
        const x=L*(i-1)*.257,h=.162+.033*((i+row*2)%3);
        K.cyl(.064,h,[0xc3a170,0x64857b,0xe2d5b9,0x985748][i+row],x,y+.03+h/2,.018,{fin:'gloss'});
        K.cyl(.067,.019,C.gold,x,y+.039+h,.018,{fin:'metal'});
        K.cyl(.065,.049,C.cream,x,y+.032+h*.48,.018);
      }
    }
    /* 下半：两层抽屉面板 + 把手（烘焙，不参与开门） */
    for (let i = 0; i < 2; i++){
      const y = 0.20 + i * 0.32;
      K.box(L - 0.06, 0.28, 0.025, C.woodL, 0, y, D / 2 + 0.006);
      K.box(0.16, 0.025, 0.03, C.metalD, 0, y + 0.06, D / 2 + 0.025, { fin: 'metal' });
      /* 抽屉分缝 + 把手暗光：和上面能打开的门保持同一套“可碰”线索 */
      K.seam(L - 0.05, 0.010, 0.006, 0, y - 0.150, D / 2 + 0.010);
      K.glint(0.13, 0.010, 0.005, 0, y + 0.06, D / 2 + 0.041);
    }
    /* 柜顶线脚 + 两只罐子 */
    K.box(L + 0.04, 0.06, D + 0.02, C.woodD, 0, H + 0.03, 0);
    K.box(L + 0.02, 0.04, D + 0.01, C.woodL, 0, H - 0.02, 0);
    K.cyl(0.07, 0.16, C.cream, -L * .20, H + 0.11, 0, { seg: 8 });
    K.cyl(0.06, 0.13, C.glass, L * .18, H + 0.09, 0, { seg: 8, fin: 'glass' });
  };

  FURN.island = function(K){
    const L=Math.min(1.72,K.L-.14),D=Math.min(.915,K.S-.14),H=.9;
    shadowAlong(K,L*1.24,D*1.3);
    // The working side has doors, the seating side has fixed framed panels and a recessed toe kick.
    K.lbox(L-.104,D-.106,.108,C.woodD,0,0,.054,{fin:'wood'});
    K.lbox(L,D,.744,C.wood,0,0,.468,{fin:'wood'});
    K.lbox(L+.05,D+.05,.07,C.concreteL,0,0,H,{fin:'stone'});
    const bays=Math.max(2,Math.round(L/.57)),pitch=(L-.064)/bays;
    for(let i=0;i<bays;i++){
      const u=(i-(bays-1)/2)*pitch;
      inset(K,pitch-.019,.654,.018,0x784e37,u,.476,-D/2-.002);
      inset(K,pitch-.052,.607,.018,0xb98959,u,.476,-D/2-.011);
    }
    for(const y of [.124,.824])inset(K,L-.012,.038,.022,C.woodD,0,y,-D/2-.009);
    inset(K,L-.018,.045,D-.02,0x805132,0,H-.045,0);
    inset(K,L-.065,.071,.048,0x573a29,0,.045,D/2-.018);
    for (let i = 0; i < 2; i++){
      const u=(i?1:-1)*L*.23;
      K.lbox(L*.42,.02,.708,C.woodL,u,D/2-.005,.466,{fin:'wood'});
      const front=D*.5+.012;
      inset(K,L*.352,.528,.021,0x98663d,u,.408,front);
      inset(K,L*.321,.473,.021,0xb88754,u,.408,front+.013);
      for(const s of [-1,1])inset(K,.022,.031,.058,0x584335,u+.087*s,.704,front+.012,'metal');
      inset(K,.221,.028,.024,0xc19459,u,.704,front+.045,'metal');
    }
    K.lbox(0.34, 0.24, 0.03, C.woodD, -L * .15, 0.02, H + 0.03);
    for(let j=-1;j<=1;j++)inset(K,.053,.004,.208,j===0?0xb58153:0x9e673f,-L*.15+j*.057,H+.047,.02);
    // A flared glazed fruit bowl with a recessed foot and rolled lip.
    const bowl=FORM3.loft('y',[[0,.064,.064],[.014,.064,.064],[.03,.103,.103],
      [.078,.146,.146],[.093,.15,.15],[.096,.139,.139],[.079,.13,.13],[.034,.074,.074]],18);
    const cx=K.alongX?L*.18:0,cz=K.alongX?0:L*.18;
    K.form(bowl,0x65969b,cx,H+.035,cz,'ceramic');
    for(let j=0;j<3;j++){
      const a=j*2*PI/3+.32,px=cx+.062*Math.cos(a),pz=cz+.062*Math.sin(a);
      K.ico(.061,[C.red,0xd89a39,0xa3b651][j],px,H+.137,pz,{sy:.92,fin:'gloss'});
      K.cyl(.004,.025,C.woodD,px,H+.199,pz,{seg:6,rz:.27,fin:'wood'});
    }
  };

  const grate=new THREE.TorusGeometry(.091,.0066,5,18).rotateX(PI/2);
  const bezel=new THREE.TorusGeometry(.036,.0048,5,14);
  const burner=FORM3.loft('y',[[0,.069,.069],[.006,.074,.074],[.012,.071,.071],[.015,.055,.055]],18);
  FURN.stove = function(K){
    const L=Math.min(K.L-.14,1.85),D=Math.min(K.S-.12,.62),H=.90,Z=D*.5;
    if(K.o.hood)FURN.hood(K);
    const long=K.alongX;
    const part=(u,y,v,l,h,d,color,fin=metal,yaw=0)=>trim(K,long?u:v,y,long?v:u,
      long?l:d,h,long?d:l,color,fin,long?yaw:-yaw);
    K.lbox(L,D,H,C.white,0,0,H/2,{fin:'gloss'});
    K.lbox(L+.03,D+.03,.05,C.metalD,0,0,H+.02,{fin:metal});
    // 珐琅灶框、燃烧器和搁锅架沿同一长短轴排列。
    for(const s of [-1,1]){
      part(s*(L/2-.01),H+.048,0,.024,.018,D+.026,0x8d9d9f);
      part(0,H+.048,s*(Z-.008),L,.019,.019,0x8d9d9f);
      part(s*.237*L,H+.048,0,.016,.014,D-.063,0x252b35);
    }
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const u=sx*L*.237,v=sz*D*.222,x=long?u:v,z=long?v:u,small=sx===sz;
      K.cyl(.099,.016,C.black,x,H+.052,z,{fin:metal,seg:16});
      K.cyl(.068,.017,C.metalD,x,H+.061,z,{fin:metal,seg:16});
      K.cyl(.047,.013,C.black,x,H+.072,z,{fin:metal,seg:16});
      K.form(grate,0x172634,x,H+.068,z,metal);
      K.b.add(burner,small?0x6e777b:0x939289,metal,x,H+.063,z,0,0,0,small?.76:1,1,small?.76:1);
      for(const i of [-1,1]){
        part(u+i*.084,H+.083,v,.064,.017,.012,C.black);
        part(u,H+.083,v+.084*i,.012,.017,.064,C.black);
        part(u+i*.101,H+.066,v,.018,.031,.014,C.black);
        part(u,H+.066,v+i*.101,.014,.031,.018,C.black);
      }
    }
    // 独立的双层玻璃门、灯丝和两层烤架。原暖光位置与触发保留。
    part(0,.056,Z,.94*L,.085,.014,0x343f44);
    part(0,.084,Z+.009,L-.147,.012,.011,C.metalL);
    K.lbox(L-.12,.02,.36,C.metalD,0,Z+.005,H*.40,{fin:metal});
    inset(K,L-.091,.446,.021,0x26343b,0,.371,Z+.011,metal);
    const W=L-.273;
    part(0,.367,Z+.034,W,.234,.014,0x55382b,'gloss');
    for(const y of [.303,.369,.433]){
      part(0,y,Z+.046,W-.037,.006,.018,y>.4?0xc98849:0xb28b74,metal);
      if(y<.42)for(let i=-2;i<=2;i++)part(i*W*.142,y+.009,Z+.046,.005,.024,.004,0x8a5840,metal,i*.125);
    }
    part(0,.464,Z+.046,W-.067,.009,.009,0xffbe77,'emit');
    for(const s of [-1,1]){
      part(s*(W*.5-.012),.365,Z+.046,.007,.198,.008,0x83624e);
      part(s*(.5*L-.076),.367,Z+.021,.018,.401,.012,0x89999e);
      part(s*(.5*L-.115),.178,Z+.026,.091,.041,.018,0x8f9da1);
      part(s*(.5*L-.135),H*.57,Z+.043,.027,.034,.086,0x64747a);
    }
    part(0,.37,Z+.056,W+.019,.234,.006,0x8fafa9,'glass');
    emitter(K,long?0:Z+.04,H*.40,long?Z+.04:0,0xffbe78,.28,1.9);
    inset(K,L-.052,.151,.019,0x829194,0,H*.774,Z+.007,metal);
    for(let i=0;i<4;i++){
      const u=(i-1.5)*Math.min(.142,L*.17),front=Z+.019;
      K.cyl(.031,.041,C.metalL,long?u:front,H*.774,long?front:u,
        long?{rx:PI/2,seg:12,fin:metal}:{rz:PI/2,seg:12,fin:metal});
      K.form(bezel,0x253238,long?u:front,H*.774,long?front:u,metal,long?0:PI/2);
      K.lbox(.005,.006,.018,C.black,u,front+.021,H*.784);
      for(const k of [-1,0,1])part(u+.033*k,.747-.011*Math.abs(k),Z+.02,.006,.009,.003,0x252f34);
    }
    K.lbox(L-.20,.04,.04,C.metalL,0,Z+.05,H*.57,{fin:metal});
    part(0,.819,Z+.001,L-.17,.037,.014,0x2a3335);
    for(let i=-5;i<=5;i++)part(i*(L-.205)/11,.819,Z+.011,.014,.036,.011,0x697576);
    for(const s of [-1,1])for(let i=0;i<4;i++)
      part(s*(.5*L+.001),H-.18-i*.031,-D*.195,.01,.011,D*.354,0x697778);
  };

  FURN.hood = function(K){
    const L = Math.min(K.L - 0.10, 1.0), D = Math.min(K.S - 0.10, 0.55);
    K.box(L, 0.10, D, C.metal, 0, 1.72, 0, { fin: 'metal' });
    if(K.o.hood){
      K.box(.38,.90,.28,C.metal,0,2.25,-.188,{fin:'metal'});
      K.box(L-.03,.048,D-.05,C.metalD,0,1.657,0,{fin:'metal'});
      for(let i=-4;i<=4;i++)trim(K,i*.079,1.631,0,.042,.009,.29,C.metalL);
    }else K.cyl(0.16, 0.55, C.metal, 0, 2.02, 0, { seg: 8, fin: 'metal' });
    K.box(L * 0.7, 0.10, D * 0.7, C.metalL, 0, 1.77, 0, { fin: 'metal' });
    K.cyl(0.10, 0.04, C.warm, 0, 1.66, 0, { seg: 8, fin: 'emit' });
  };

  FURN.fridge = function(K){
    const {w,d,H}=fridgeSize(K.w,K.h);
    K.shadow(w*1.34,d*1.32);
    const t = 0.08;
    /* 外壳：背板 + 两侧 + 顶底，正面留给上下两扇门。
       不这样做的话，门开了后面还是一整块金属，看不到“里面”。 */
    K.box(w, H, 0.08, C.metalL, 0, H / 2, -d / 2 + 0.04, { fin: 'gloss' });
    for (const s of [-1, 1]){
      K.box(t, H, d, C.metalL, s * (w / 2 - t / 2), H / 2, 0, { fin: 'gloss' });
    }
    K.box(w, 0.08, d, C.metalL, 0, H - 0.04, 0, { fin: 'gloss' });
    K.box(w, 0.12, d, C.metalL, 0, 0.06, 0, { fin: 'gloss' });
    // 侧板上的冲压收边、散热检修口、铭牌和底部调平脚。门缝处留出转轴净空。
    for(const side of [-1,1]){
      const edge=w*.5*side;
      for(const [y,h] of [[.638,.946],[1.53,.603]]){
        K.form(FORM3.bevel(.009,h,d-.14,.004),0xb7c8c7,edge,y,-.021,metal);
        K.form(FORM3.bevel(.008,h-.019,d-.158,.003),0xd5e1dc,edge+.003*side,y,-.021,'gloss');
      }
      for(const dir of [-1,1])trim(K,edge+.004*side,H*.5,dir*(d*.5-.041),.008,H-.072,.011,0x96a4a6);
      trim(K,edge+.009*side,.246,-d*.266,.012,.187,d*.295,0x87979b);
      for(let i=0;i<6;i++){
        const y=.182+.025*i;
        trim(K,edge+.016*side,y,-d*.266,.004,.011,d*.245,0x27363a);
        trim(K,edge+.019*side,y+.006,-d*.266,.009,.005,d*.252,0xb3c0bf);
      }
      const z=d*.184,x=edge+.013*side;
      trim(K,x,1.531,z,.008,.193,.119,0xf4eee0,'matte');
      trim(K,x+.005*side,1.598,z,.004,.035,.108,0x277074);
      for(let i=0;i<5;i++){
        const span=.092-.011*i;
        trim(K,x+.006*side,1.563-i*.018,z+(.092-span)*side*.5,.004,.012,span,
          [0x517653,0x87a05b,0xc2b54c,0xc68b43,0xbb6241][i],'matte');
      }
      for(const u of [-1,1])trim(K,x+.006*side,1.454,z+.029*u,.004,.009,.042,0x535d5d);
      trim(K,edge+.012*side,.069,.001,.024,.092,d-.042,0x69787b);
    }
    /* 内胆：深灰内衬，开门后才看得见；两层玻璃隔板 + 一条冷光 */
    K.box(w-t*2,H-.24,.034,0x7b9094,0,H/2,-d/2+.093);
    K.box(w-t*2-.012,.24,d-.112,0x869ba0,0,.226,.045,{fin:'gloss'});
    K.box(w-t*2-.162,.012,.03,C.metalL,0,.30,d/2-.009,{fin:'metal'});
    for(let i=-1;i<=1;i++){
      const x=i*.154;
      K.cyl(.052,.146,i<0?0xa85543:0xcab28a,x,H*.28+.084,.061,{seg:10});
      K.cyl(.054,.011,C.gold,x,H*.28+.16,.061,{seg:10,fin:'metal'});
      K.box(.096,.174,.122,i===0?0xb3cdcf:0xf1eddb,x,H*.50+.098,-.067);
    }
    for (const y of [H * 0.28, H * 0.50]){
      K.box(w - t * 2 - 0.08, 0.022, d - 0.22, C.glass, 0, y, -0.02, { fin: 'glass' });
    }
    K.box(w - t * 2 - 0.10, 0.02, 0.025, C.cold, 0, H * 0.615, d / 2 - 0.11, { fin: 'emit' });
    emitter(K,0,H*.615,d/2-.09,0xb4eaff,1.8,3.6);
    /* 上下门之间的横缝（固定部分） */
    K.box(w + 0.005, 0.03, d + 0.005, C.metalD, 0, H * 0.62, 0);
    K.box(w - 0.06, 0.02, d + 0.01, C.metalD, 0, H * 0.62, 0, { fin: 'metal' });
    /* 门缝冷光 */
    K.glint(w - 0.10, 0.012, 0.006, 0, H * 0.62 + 0.024, d / 2 + 0.012, { c: C.hintCold });
    /* 底部散热格栅 */
    for (let i = 0; i < 4; i++){
      K.box(w - 0.16, 0.015, 0.02, C.metalD, 0, 0.10 + i * 0.03, d / 2 + 0.005);
    }
    // 顶部铰链的中心与活动门一致。
    K.box(.07,.07,.07,C.metalD,-w/2+.041,H+.03,d/2-.024,{fin:metal});
    trim(K,-w/2+.041,H+.024,d/2+.008,.09,.036,.101,0x68797f);
    for(const s of [-1,1])trim(K,s*(w*.5-.065),H-.048,d/2-.054,.021,.057,.111,0x869b9e);
  };

  FURN.freezer = function(K){
    const L=K.L-.12,D=Math.min(K.S-.10,.824),H=.933;
    shadowAlong(K,L*1.12,D*1.3);
    const market=marketModel(K.o);
    if(market)marketFreezer(K,L,D);
    else{
      K.lbox(L-.102,D-.112,.095,C.metalD,0,0,.0475);
      K.lbox(L,D,H-.32,C.metalL,0,0,.095+(H-.32)/2,{fin:'gloss'});
      for(const s of [-1,1]){
        K.lbox(.067,D,.24,C.metalL,s*(L/2-.034),0,H-.11,{fin:'gloss'});
        K.lbox(L-.127,.067,.24,C.metalL,0,s*(D/2-.0335),H-.11,{fin:'gloss'});
        K.lbox(L,.062,.025,C.metalD,0,s*(D/2-.031),H+.022,{fin:'metal'});
        K.lbox(.064,D-.12,.025,C.metalD,s*(L/2-.032),0,H+.022,{fin:'metal'});
        K.lbox(L-.16,.03,.014,C.cold,0,s*(D/2-.071),H-.018,{fin:'emit'});
      }
      K.lbox(L-.127,D-.128,.009,0xa9cccd,0,0,H-.221,{fin:'gloss'});
      const n=Math.max(2,Math.floor((L-.136)/.245)),span=(L-.136)/n;
      for(let i=0;i<n;i++){
        const x=(i+.5-n/2)*span;
        for(const s of [-1,1]){
          const h=.098+.049*K.r(),z=s*(D-.16)*.235;
          K.lbox(span*.92,(D-.18)*.434,h,[C.rust,C.cream,C.blue,C.greenL][(i+s+2)%4],
            x,z,H-.216+h*.5,{soft:true});
          K.lbox(span*.61,.094,.005,C.white,x,z,H-.216+h);
        }
      }
    }
    // 两块玻璃在各自的滑道内错开，货物顶面留在玻璃以下。
    for(const s of [-1,1]){
      const y=H+.004+s*.01;
      K.lbox(L*.5-.055,D-.123,.012,C.glass,s*(L/4-.034),0,y,{fin:'glass'});
      K.lbox(.013,D-.124,.015,C.metalD,-s*.007,0,y,{fin:'metal'});
      K.lbox(.021,.18,.033,C.metalD,s*(L/2-.121),0,y+.019,{fin:'metal'});
    }
    if(!market)for(let i=0;i<6;i++)K.lbox(Math.min(L*.29,.302),.009,.009,C.metalD,L*.27,D/2+.003,.159+i*.023);
  };
}
