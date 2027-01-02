function restModels({C, FURN, PI, cabinetShell, dim, lampShade, shadowAlong}){
  FURN.bed = function(K){
    const {L,D,t}=bedSize(K.w,K.h),wood=K.o.wood||C.wood;
    const cover=K.o.cover||0x91514b;
    const soft={soft:true},head=t-L*.5;
    shadowAlong(K,L*1.28,D*1.33,t);
    K.lbox(L,D,.172,C.woodD,t,0,.203);
    for(const s of [-1,1]){
      for(const end of [-1,1])K.lbox(.087,.087,.155,wood,t+end*(L/2-.094),s*(D/2-.087),.0775);
      K.lbox(L-.025,.032,.16,wood,t,s*(D/2-.005),.217);
      K.lbox(L-.036,.013,.016,C.woodL,t,s*(D/2+.013),.279);
    }
    K.lbox(L-.042,D-.036,.212,C.cream,t,0,.393,soft);
    K.lbox(L-.046,D-.032,.023,0xb6a991,t,0,.388,soft);
    K.lbox(.093,D+.044,.936,wood,head-.014,0,.47);
    const panels=D>1.26?3:2,space=(D-.116)/panels;
    for(let i=0;i<panels;i++){
      const off=(i-(panels-1)/2)*space;
      K.lbox(.058,space-.009,.426,0x866858,head+.04,off,.687,soft);
      K.lbox(.008,space*.72,.009,0xac8a6a,head+.071,off,.756,{fin:'cloth'});
    }
    K.lbox(.118,D+.062,.043,C.woodL,head-.014,0,.954);
    const n=D>1.26?2:1;
    for(let i=0;i<n;i++){
      const across=D*((i+.5)/n-.5);
      K.lbox(Math.min(.43,L*.26),D/n*.82,.134,0xe5d9c2,head+L*.166,across,.555,
        {soft:true,ry:(i?1:-1)*.048});
    }
    // 被芯与床垫相接；自然下垂的两侧压到床架外，床脚叠一层对比色毯。
    const len=L*.705,mid=t+L*.14;
    K.lbox(len,D+.025,.084,cover,mid,0,.528,soft);
    for(const s of [-1,1]){
      K.lbox(len-.077,.046,.207,cover,mid,s*(D/2+.004),.427,soft);
      K.lbox(len-.089,.048,.013,dim(cover,.82),mid,s*(D/2+.004),.346);
    }
    K.lbox(L*.107,D+.028,.05,0xc3ab92,t-L*.169,0,.571,soft);
    K.lbox(L*.164,D+.01,.045,0x65626a,t+L*.355,0,.58,soft);
    // Fold the runner down the mattress ends and carry its two bands around.
    for(const s of [-1,1]){
      K.lbox(L*.162,.039,.186,0x65626a,t+L*.355,s*(D/2+.014),.492,soft);
      for(const e of [-1,1])K.lbox(.012,.005,.143,C.cream,t+L*(.355+.052*e),s*(D/2+.034),.492,{fin:'cloth'});
    }
    for(const e of [-1,1])K.lbox(.012,D-.065,.004,C.cream,t+L*(.355+.052*e),0,.602);
  };

  FURN.bunk = function(K){
    const {L,D}=bunkSize(K.w,K.h);
    const H = 1.78;
    shadowAlong(K,L*1.15,D*1.22);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      K.lbox(0.10, 0.10, H, C.metalD, sx * (L / 2 - .06), sz * (D / 2 - .06), H / 2, { fin: 'metal' });
    }
    for(const e of [-1,1]){
      K.lbox(.051,.055,1.229,C.metalD,-L/2+.108+e*.116,D/2-.04,.879,{fin:'metal'});
    }
    /* 两层床板 + 床垫 */
    for (const y of [.29,1.29]){
      K.lbox(L, D, 0.10, C.wood, 0, 0, y);
      K.lbox(L-.10,D-.10,.15,C.cream,0,0,y+.125,{soft:true});
      K.lbox(L*.64,D-.06,.063,C.cloth,L*.15,0,y+.221,{soft:true});
      K.lbox(.37,D*.68,.115,C.white,-L/2+.28,0,y+.245,{soft:true});
    }
    /* 护栏 + 梯子 */
    K.lbox(L, 0.05, 0.06, C.metalD, 0, -D / 2 + .04, 1.55, { fin: 'metal' });
    for (let i = 0; i < 4; i++){
      K.lbox(0.20, 0.05, 0.04, C.metalD, -L / 2 + 0.10, D / 2 - .04, 0.55 + i * 0.30, { fin: 'metal' });
    }
  };

  FURN.wardrobe = function(K){
    const {L,D,H}=cabinetShell(K,'wardrobe');
    if(!K.alongX)return;
    // 背板与搁板之间留空，开门后能看到衣架、挂杆和外套的肩线。
    K.cyl(.014,L-.11,C.metal,0,H-.26,-D*.08,{rz:PI/2,fin:'metal'});
    const coat=FORM3.loft('y',[[0,.07,.203],[.037,.074,.209],[.48,.055,.181],
      [.536,.056,.211],[.584,.042,.197],[.639,.028,.074]],8,.65);
    for (let i = 0; i < 4; i++){
      const t = -L * 0.32 + i * L * 0.21;
      K.form(coat,[C.cloth,C.blue,C.clothR,C.board][i],t,H-1.006,-D*.06,'cloth',.105);
      K.cyl(.006,.127,C.metal,t,H-.312,-D*.08,{seg:6,fin:'metal'});
    }
    K.box(L - 0.20, 0.035, D - 0.18, C.wood, 0, 0.92, -0.02);
    K.box(L-.14,.802,D-.10,C.woodD,0,.501,0);
    for(let i=0;i<3;i++){
      K.box(L-.158,.249,.015,C.wood,0,.24+i*.26,D/2-.043);
      K.box(.122,.021,.018,C.gold,0,.286+i*.26,D/2-.027,{fin:'metal'});
    }
    /* 顶部线脚 */
    K.box(L + 0.04, 0.07, D + 0.03, C.woodD, 0, H + 0.035, 0);
    K.box(L + 0.02, 0.05, D + 0.01, C.woodL, 0, H - 0.02, 0);
  };

  FURN.nightstand = function(K){
    const L=Math.min(.536,K.L-.10),D=Math.min(.421,K.S-.12);
    shadowAlong(K,L*1.37,D*1.35);
    for(const s of [-1,1])for(const u of [-1,1])
      K.lbox(.045,.045,.128,C.woodD,s*(L/2-.047),u*(D/2-.046),.064);
    K.lbox(L-.024,D-.022,.40,C.woodD,0,0,.328);
    K.lbox(L,D,.036,C.woodL,0,0,.546);
    if(K.o.lamp)lampShade(K,0,.564,0);
    for(const y of [.232,.425]){
      K.lbox(L-.045,.026,.178,C.wood,0,D/2-.003,y);
      K.lbox(.093,.024,.014,C.gold,0,D/2+.021,y+.026,{fin:'metal'});
    }
  };
}
