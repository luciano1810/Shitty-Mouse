function kitchenModels({C, FURN, PI, cabinetWidth, emitter, fridgeSize, shadowAlong}){
  /* =========================================================
     厨房 / 卫浴
     ========================================================= */
  FURN.counter = function(K){
    const L = K.L - 0.12, D = Math.min(K.S - 0.10, 0.62), H = 0.90;
    K.lbox(L, D, H - 0.06, C.wood, 0, 0, (H - .06) / 2);
    K.lbox(L + 0.04, D + 0.03, 0.06, C.concreteL, 0, 0, H);
    /* 柜门分格 + 把手 */
    const n = Math.max(2, Math.round(L / 0.9));
    for (let i = 0; i < n; i++){
      const t = -L / 2 + (i + .5) * L / n;
      K.lbox(L / n - 0.06, 0.02, H - 0.22, C.woodL, t, D / 2 - .005, (H - .20) / 2 + 0.02);
      K.lbox(0.16, 0.025, 0.025, C.metalD, t, D / 2 + .01, H * 0.62);
      K.lbox(L / n - 0.04, 0.04, 0.02, C.woodD, t, D / 2 + .005, 0.06);
    }
    /* 台面挡水条 */
    K.lbox(L, 0.03, 0.10, C.concreteL, 0, -D / 2 + .015, H + 0.08);
    /* 小物：砧板 + 碗 */
    K.lbox(0.36, 0.26, 0.03, C.woodL, -L * .22, 0.02, H + 0.03, { ry: 0.1 });
    K.cyl(0.11, 0.06, C.cream, L * .26, H + 0.05, 0.02, { seg: 10 });
  };

  FURN.cabinet = function(K){
    const L=cabinetWidth(K.L,'cabinet'), D=Math.min(K.S-.12,.52), H = 1.86;
    /* 上半 0.92 是双开门，下半留成两层抽屉面板 —— 门打开后能看见
       柜子里，而不是一块实心木头。 */
    const doorH = 0.92;
    const yDoor = H - 0.06 - doorH;
    if (!K.alongX){
      K.lbox(L, D, H, C.wood, 0, 0, H / 2);
      K.lbox(L, 0.03, H - 0.22, C.woodD, 0, D / 2 + 0.01, H / 2);
      K.lbox(L, D, 0.08, C.woodD, 0, 0, 0.04);
      return;
    }
    K.box(L, H, 0.05, C.woodD, 0, H / 2, -D / 2 + 0.025);
    K.box(0.06, H, D, C.wood, -L / 2 + 0.03, H / 2, 0);
    K.box(0.06, H, D, C.wood,  L / 2 - 0.03, H / 2, 0);
    K.box(L, 0.07, D, C.woodD, 0, H - 0.035, 0);
    K.box(L, 0.08, D, C.woodD, 0, 0.04, 0);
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
    K.lbox(L, D, H - 0.06, C.wood, 0, 0, (H - .06) / 2);
    K.lbox(L + 0.05, D + 0.05, 0.07, C.concreteL, 0, 0, H);
    for (let i = 0; i < 2; i++){
      K.lbox(L * 0.42, 0.02, H - 0.18, C.woodL, (i ? 1 : -1) * L * 0.23, D / 2 - .005, (H - .18) / 2 + .02);
    }
    K.lbox(0.34, 0.24, 0.03, C.woodD, -L * .15, 0.02, H + 0.03);
    K.cyl(0.10, 0.22, C.glass, L * .18, H + 0.12, 0, { seg: 8 });
    K.ico(0.06, C.red, L * .18, H + 0.26, 0, { low: true });
  };

  FURN.stove = function(K){
    const L=cabinetWidth(K.L,'wardrobe'), D=Math.min(K.S-.12,.62), H = 0.90;
    K.lbox(L, D, H, C.white, 0, 0, H / 2);
    K.lbox(L + 0.03, D + 0.03, 0.05, C.metalD, 0, 0, H + 0.02);
    /* 四个炉圈 */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      const x=K.alongX?sx*L*.22:sz*D*.21,z=K.alongX?sz*D*.21:sx*L*.22;
      K.cyl(.099,.016,C.black,x,H+.052,z,{fin:'metal'});
      K.cyl(.068,.017,C.metalD,x,H+.061,z,{fin:'metal'});
      K.cyl(.047,.013,C.black,x,H+.072,z,{fin:'metal'});
    }
    /* 烤箱门 + 窗 + 旋钮 */
    K.lbox(L - 0.12, 0.02, 0.36, C.metalD, 0, D / 2 + 0.005, H * 0.40);
    K.lbox(L - 0.30, 0.02, 0.20, C.warm, 0, D / 2 + 0.02, H * 0.40, { fin: 'emit' });
    emitter(K,K.alongX?0:D/2+.04,H*.40,K.alongX?D/2+.04:0,0xffbe78,.28,1.9);
    for (let i = 0; i < 4; i++){
      const along=(i-1.5)*Math.min(.142,L*.17),front=D/2+.019;
      K.cyl(.031,.041,C.metalL,K.alongX?along:front,H*.774,K.alongX?front:along,
        K.alongX?{rx:PI/2,fin:'metal'}:{rz:PI/2,fin:'metal'});
      K.lbox(.005,.006,.018,C.black,along,front+.021,H*.784);
    }
    K.lbox(L - 0.20, 0.04, 0.04, C.metalL, 0, D / 2 + 0.05, H * 0.57, { fin: 'metal' });
  };

  FURN.hood = function(K){
    const L = Math.min(K.L - 0.10, 1.0), D = Math.min(K.S - 0.10, 0.55);
    K.box(L, 0.10, D, C.metal, 0, 1.72, 0, { fin: 'metal' });
    K.cyl(0.16, 0.55, C.metal, 0, 2.02, 0, { seg: 8, fin: 'metal' });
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
    K.box(0.07, 0.07, 0.07, C.metalD, w / 2 - .10, H + 0.03, 0, { fin: 'metal' });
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
