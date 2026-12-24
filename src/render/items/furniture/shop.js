function shopModels({C, FURN, dim}){
  FURN.shelf = function(K){
    if(marketModel(K.o)){
      marketShelf(K);
      K.spill(0,.33,(K.L-.12)*.70,1.15,dim(C.neonTeal,.45));
      return;
    }
    const L = K.L - 0.12, D = Math.min(K.S - 0.10, 0.62), H = 1.68;
    /* 背板 + 两侧立板 */
    K.lbox(L, 0.05, H, C.metalD, 0, -D / 2 + .025, H / 2);
    K.lbox(0.05, D, H, C.metalD, -L / 2 + .025, 0, H / 2);
    K.lbox(0.05, D, H, C.metalD, L / 2 - .025, 0, H / 2);
    /* 三层搁板 + 商品 */
    const goods = [C.red, C.gold, C.greenL, C.cream, C.blue, C.rust, C.white];
    /* 前排贴着价签，后排退半格，间或叠一盒：远看是满架子的货，
       而不是一排等高的色块 */
    for (let s = 0; s < 3; s++){
      const y = 0.30 + s * 0.52;
      K.lbox(L - 0.04, D - 0.04, 0.05, C.woodL, 0, 0, y);
      const {n,slot,at}=shelfSlots(L);
      for(let i=0;i<n;i++){
        const t=at(i),gi=(i*3+s*2)%goods.length,base=y+.025,hh=.153+((i*7+s*3)%5)*.022;
        if(s!==1 || i!==slot){
          if((gi+s)%4===0){
            const x=K.alongX?t:.115,z=K.alongX?.115:t;
            K.cyl(.054,hh,goods[gi],x,base+hh/2,z,{fin:'gloss'});
            K.cyl(.0545,.06,C.cream,x,base+hh*.54,z);
            K.cyl(.038,.017,C.metalD,x,base+hh+.008,z,{fin:'metal'});
          }else{
            K.lbox(.146,.157,hh,goods[gi],t,.115,base+hh/2);
            K.lbox(.105,.004,.049,C.cream,t,.195,base+hh*.61);
            K.lbox(.083,.005,.009,goods[(gi+3)%goods.length],t,.195,base+hh*.62);
            if(i%4===1 && hh<.207)K.lbox(.114,.122,.06,C.cream,t,.106,base+hh+.03);
          }
        }
        if((i+s)%3!==2){
          const hb=.13+((i+s)%4)*.02;
          K.lbox(.13,.15,hb,goods[(gi+2)%goods.length],t+.016,-.088,base+hb*.5);
        }
        K.lbox(.094,.003,.031,0xf4e7cb,t,D/2+.001,y-.012);
      }
    }
    /* 价签条 */
    for (const y of [0.27, 0.79, 1.31]){
      K.lbox(L - 0.12, 0.02, 0.05, C.gold, 0, D / 2 - .01, y + 0.02);
    }
    K.lbox(L + 0.02, D, 0.05, C.metalD, 0, 0, H);
    /* 货架灯箱：一条窄光带 + 正下方的地面溢色（商店的“招牌”）。
       颜色压到 ~45%：近看是灯箱，不是一根荧光管 */
    const neon = dim([C.neonTeal, 0xffb45e, C.neonPink][(K.seed >> 3) % 3], 0.45);
    K.lbox(L - 0.12, 0.06, 0.09, C.metalD, 0, D / 2 - .03, H - 0.08);
    K.lbox(L - 0.24, 0.014, 0.05, neon, 0, D / 2 - .005, H - 0.08, { fin: 'emit' });
    K.spill(0, D / 2 + 0.02, L * 0.70, 1.15, neon);
  };

  FURN.counter2 = function(K){
    const L = K.L - 0.12, D = Math.min(K.S - 0.10, 0.80), H = 0.96;
    if(marketModel(K.o)){
      const place=marketAxis(K);
      place('checkout',0,0,0,L/2.82,1,D/.8);
      place('till',L/2-.34,.97,0);
      K.spill(-L*.16,D/2+.02,L*.30,1.45,dim(C.neonTeal,.52));
      return;
    }
    K.lbox(L, D, H - 0.06, C.wood, 0, 0, (H - .06) / 2);
    K.lbox(L + 0.03, D + 0.03, 0.06, C.concreteL, 0, 0, H);
    /* 传送带 */
    K.lbox(L - 0.30, D * 0.46, 0.03, C.black, 0.06, 0, H + 0.035);
    for (let i = 0; i < 4; i++){
      K.lbox(L - 0.34, 0.02, 0.02, C.metalD, 0.06, -D * .15 + i * D * .10, H + 0.055);
    }
    /* 收银机 */
    K.lbox(0.38, 0.30, 0.24, C.metalD, L / 2 - 0.34, 0, H + 0.16);
    K.lbox(0.24, 0.04, 0.16, C.cold, L / 2 - 0.34, 0, H + 0.30, { rx: -0.5, fin: 'emit' });
    K.box(0.05, 0.05, 0.05, C.gold, L / 2 - 0.34, H + 0.36, 0, { fin: 'metal' });
    /* 扫码柱 + 分格 */
    K.cyl(0.035, 0.30, C.metalD, -L / 2 + .18, H + 0.15, -D / 2 + .12, { seg: 6, fin: 'metal' });
    K.box(0.10, 0.10, 0.08, C.red, -L / 2 + .18, H + 0.33, -D / 2 + .12, { fin: 'emit' });
    /* 收银台灯箱：店面招牌，地面溢色就在它正下方 */
    const signCol = dim((K.seed % 2) ? C.neonTeal : C.neonPink, 0.52);
    K.lbox(L * 0.30, 0.26, 0.05, C.metalD, -L * 0.16, D / 2 + 0.008, H * 0.72);
    K.lbox(L * 0.26, 0.18, 0.02, signCol, -L * 0.16, D / 2 + 0.018, H * 0.72, { fin: 'emit' });
    K.spill(-L * 0.16, D / 2 + 0.02, L * 0.30, 1.45, signCol);
    K.glow(-L * 0.16, H * 0.72, D / 2 + 0.12, signCol, 0.9);
  };
}
