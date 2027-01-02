function householdModels({C, CONTACT3, FURN, PI, shadowAlong}){
  FURN.toybox = function(K){
    const w=Math.min(1.09,K.w-.16),d=Math.min(.523,K.h-.16),H=.464;
    K.box(w, H, d, C.wood, 0, H / 2, 0);
    K.box(w + 0.02, 0.08, d + 0.02, C.red, 0, H + 0.04, 0);
    K.box(0.12, 0.06, 0.04, C.gold, 0, H + 0.04, d / 2 + 0.01);
    const top=H+.08;
    K.ico(.083,C.gold,w*.22,top+.082,d*.18);
    for(const [x,z,c,a] of [[-.22,.05,C.blue,.5],[-.07,-.089,C.cream,-.31],[-.035,.063,C.greenL,.17]]){
      K.box(.119,.119,.119,c,w*x,top+.0595,z,{ry:a});
    }
  };

  FURN.whiteboard = function(K){
    const w = K.L - 0.16, H = 1.42;
    K.box(w, H, 0.06, C.white, 0, H / 2 + 0.42, 0, { fin: 'gloss' });
    K.box(w + 0.04, 0.06, 0.08, C.metalD, 0, H + 0.45, 0, { fin: 'metal' });
    K.box(w + 0.04, 0.06, 0.08, C.metalD, 0, 0.40, 0, { fin: 'metal' });
    for (const s of [-1, 1]){
      K.box(0.06, 1.05, 0.06, C.metalD, s * (w / 2 - .12), 0.52, 0, { fin: 'metal' });
      K.box(0.10, 0.05, 0.50, C.metalD, s * (w / 2 - .12), 0.03, 0, { fin: 'metal' });
    }
    /* 板书 */
    K.box(w * 0.32, 0.03, 0.03, C.red, -w * .10, 1.20, 0.05);
    K.box(w * 0.22, 0.03, 0.03, C.blue, -w * .04, 1.08, 0.05);
  };

  FURN.shoerack = function(K){
    const L=Math.min(1.32,K.L-.14),D=.354,H=.444,half=L/2;
    for(const side of [-1,1])K.lbox(.042,D,H,C.woodD,side*(half-.021),0,H/2);
    for(const y of [.086,H]){
      K.lbox(L-.08,D,.026,C.wood,0,0,y);
      K.lbox(L-.08,.017,.046,C.woodD,0,-D/2+.009,y+.033);
    }
    const shoe=FORM3.loft('z',[[-.129,.031,.038,0,.059],[-.101,.042,.051,0,.068],
      [-.063,.045,.05,0,.067],[.025,.052,.029,0,.046],[.096,.047,.023,0,.04],
      [.126,.029,.014,0,.03]],12,.74);
    const n=Math.min(4,Math.floor((L-.093)/.257)),step=(L-.093)/n;
    for(let j=0;j<2;j++)for(let i=0;i<n-j;i++)for(const s of [-1,1]){
      const t=step*(i-(n-1)/2)+s*.059,y=(j?H:.086)+.013;
      K.lbox(.109,.277,.02,C.cream,t,0,y+.01,{soft:true});
      K.form(shoe,[0x453a35,0xb38565,0x374355,0x8c4034][(i+j)%4],
        K.alongX?t:0,y,K.alongX?0:t,'rough',K.alongX?0:PI/2);
      K.lbox(.057,.047,.014,C.black,t,-.075,y+.113,{soft:true});
      K.lbox(.07,.014,.012,C.cream,t,-.016,y+.09,{rx:K.alongX?.4:0,rz:K.alongX?0:-.4});
    }
    shadowAlong(K,L*1.17,D*1.6);
  };

  FURN.coatrack = function(K){
    const H = 1.70;
    K.cyl(0.14, 0.05, C.metalD, 0, 0.03, 0, { seg: 8, fin: 'metal' });
    K.cyl(0.035, H, C.metalD, 0, H / 2, 0, { seg: 6, fin: 'metal' });
    for (let i = 0; i < 3; i++){
      const a = i / 3 * PI * 2;
      K.box(0.26, 0.03, 0.03, C.metalD, Math.cos(a) * .12, H - 0.10, Math.sin(a) * .12,
        { ry: -a, fin: 'metal' });
    }
    /* 挂着的外套 + 帽子 */
    K.box(0.34, 0.78, 0.18, C.cloth, 0.18, H - 0.48, 0);
    K.box(0.26, 0.10, 0.26, C.black, 0.18, H - 0.02, 0);
  };

  FURN.bike=function(K){
    const b=K.b,yaw=K.alongX?PI/2:0;
    shadowAlong(K,1.84,.505);
    K.form(RoadModels.bicycle(C.red,CONTACT3.record,b._cur||b.collider,b.ox,b.oz,yaw),0xffffff,0,0,0,'metal',yaw);
  };

  // 两只木脚撑起晾杆，毛巾搭过杆身，前后两片留出不同的垂边。
  FURN.dryingrack = function(K){
    const span=K.w-.32,top=1.47;
    for(const side of [-1,1]){
      const x=side*span/2;
      K.box(.081,.064,.75,C.woodD,x,.032,0);
      K.box(.058,top,.058,C.wood,x,top/2,0);
      for(const s of [-1,1])K.box(.036,.416,.036,C.woodL,x,.22,s*.123,{rx:-s*.67});
    }
    K.box(span+.18,.047,.05,C.woodL,0,top,0);
    K.box(span,.043,.043,C.woodD,0,.17,0);
    for(const [x,w,h,col] of [[-.86,.64,.81,0x437e85],[0,.91,1.08,0xe2c599],[.88,.55,.72,0xb45e45]]){
      const cloth={fin:'cloth'};
      K.box(w,.032,.103,col,x,top+.037,0,cloth);
      for(const s of [-1,1]){
        const len=h+(s>0?0:-.18),z=s*.045;
        K.box(w,len,.019,col,x,top+.023-len/2,z,cloth);
        for(const hem of [.071,.108])K.box(w,.019,.022,C.cream,x,top-len+hem,z,cloth);
      }
    }
  };

  FURN.linenpress = function(K){
    const span=K.L-.11;
    // The shelves at the east wall open towards the room, the bench faces south.
    const front=K.alongX?1:-1,levels=K.alongX?2:4;
    const h=levels*.424;
    K.lbox(span,.047,h,C.woodD,0,-front*.284,h/2);
    for(const s of [-1,1])K.lbox(.061,.621,h,C.wood,s*(span/2-.031),0,h/2);
    for(let j=0;j<=levels;j++){
      const y=.043+j*.424;
      K.lbox(span,.648,.052,C.woodL,0,0,y);
      if(j===levels)break;
      for(let i=0;i<4;i++){
        const t=(i-1.5)*span/4;
        if(i<3)K.lbox(.036,.59,.386,C.wood,t+span/8,0,y+.212);
        if((i+j)%3===0){
          K.lbox(.558,.467,.245,0xb0814a,t,.018*front,y+.151);
          K.lbox(.562,.474,.031,C.woodD,t,.018*front,y+.272);
          K.lbox(.133,.015,.049,C.cream,t,.259*front,y+.165);
        }else{
          for(let n=0;n<3;n++){
            const tint=[0x52847f,0xdebc8c,0xad6346,0xe1d2af][(i+j+n)%4];
            K.lbox(.49,.419,.086,tint,t+n*.009,.04*front,y+.069+n*.086,{soft:true,fin:'cloth'});
          }
        }
      }
    }
  };

  FURN.laundrybasket = function(K){
    const r = Math.min(K.w, K.h) * 0.28;
    K.cyl(r, 0.46, C.wood, 0, 0.23, 0, { seg: 10 });
    for (let i = 0; i < 3; i++){
      K.cyl(r - 0.02, 0.03, C.woodD, 0, 0.10 + i * 0.15, 0, { seg: 10 });
    }
    K.ico(0.20, C.cream, 0, 0.50, 0, { sy: .55, low: true });
    K.ico(0.16, C.clothR, 0.10, 0.53, 0.06, { sy: .5, low: true });
  };

  FURN.cradle = function(K){
    const L=Math.min(1.27,K.L-.1),D=Math.min(.71,K.S-.135),H=.376;
    shadowAlong(K,L*1.16,D*1.37);
    K.lbox(L,D,.061,C.wood,0,0,H);
    K.lbox(L-.075,D-.076,.098,C.cream,0,0,H+.078,{soft:true});
    K.lbox(L*.48,D-.102,.042,0x8bacb3,L*.179,0,H+.144,{soft:true});
    for(const s of [-1,1]){
      const t=s*(L/2-.027),z=s*(D/2-.022);
      for(const q of [-1,1])K.lbox(.054,.046,.934,C.woodD,t,q*(D/2-.023),.467);
      K.lbox(.034,D-.072,.494,C.woodL,t,0,.657);
      K.lbox(.066,D+.016,.048,C.wood,t,0,.912);
      K.lbox(L-.057,.049,.046,C.wood,0,z,.888);
      const n=Math.ceil((L-.1)/.092);
      for(let j=1;j<n;j++)K.lbox(.021,.023,.46,C.woodL,(j/n-.5)*(L-.088),z,.636);
    }
  };

  FURN.clock = function(K){
    K.box(0.34, 0.34, 0.06, C.woodD, 0, 1.55, -K.h / 2 + .06);
    K.cyl(0.14, 0.03, C.cream, 0, 1.55, -K.h / 2 + .095, { seg: 14, rx: PI / 2, fin: 'gloss' });
    K.box(0.02, 0.11, 0.01, C.black, 0, 1.59, -K.h / 2 + .115);
    K.box(0.07, 0.015, 0.01, C.black, 0.035, 1.55, -K.h / 2 + .115);
  };

  FURN.dish = function(K){
    for (let i = 0; i < 3; i++){
      K.cyl(0.15 - i * 0.005, 0.015, C.cream, 0, 0.008 + i * 0.016, 0, { seg: 12, fin: 'gloss' });
    }
    K.cyl(0.10, 0.03, C.white, 0.16, 0.015, 0.10, { seg: 10, fin: 'gloss' });
  };

  FURN.easel = function(K){
    if(K.o.floor===1){
      // The three legs meet behind the stretcher. The board sits inside the
      // lower lip and carries a small harbour study in the room's palette.
      for(const s of [-1,1])K.box(.043,1.68,.046,C.woodD,s*.203,.828,.014,{rz:s*.168});
      K.box(.044,1.69,.051,C.woodD,0,.828,-.155,{rx:.204});
      K.box(.861,.058,.189,C.wood,0,.767,.096);
      K.box(.861,.049,.023,C.woodL,0,.788,.182);
      K.box(.76,.828,.046,C.cream,0,1.21,.079);
      K.box(.682,.742,.008,0x82bdbb,0,1.21,.105);
      K.cyl(.104,.007,0xffb435,-.125,1.422,.113,{rx:PI/2,seg:24});
      K.box(.682,.342,.008,0x27575c,0,1.011,.116);
      K.box(.35,.075,.008,0xa7482b,.044,1.064,.126);
      K.box(.014,.401,.009,C.woodD,.034,1.258,.129);
      for(let i=0;i<13;i++){
        const w=.215-i*.015;
        K.box(w,.023,.008,C.cream,.015-w/2,1.171+i*.022,.138);
        K.box(w*.72,.018,.008,0xf2c66f,.055+w*.36,1.171+i*.017,.138);
      }
      for(let i=0;i<5;i++)K.box(.121,.008,.006,0x93b6a4,.18*Math.cos(i*2),.892+.027*i,.132);
      return;
    }
    const H = 1.65;
    for (const s of [-1, 0, 1]){
      K.box(0.05, H, 0.05, C.woodD, s * 0.28, H / 2, s === 0 ? -0.10 : 0.04,
        { rz: s * 0.14, rx: s === 0 ? -0.12 : 0 });
    }
    K.box(0.66, 0.06, 0.10, C.wood, 0, 0.78, 0.04);
    K.box(0.70, 0.86, 0.04, C.cream, 0, 1.28, 0.02, { rx: -0.05 });
    K.box(0.46, 0.03, 0.03, C.red, -0.06, 1.42, 0.06);
    K.box(0.30, 0.03, 0.03, C.blue, 0.04, 1.26, 0.06);
  };
}
