function passagesModels({C, FURN, PI, dim, emitter, stairMetal, stairTimber, stairWood}){
  function stairFlight(K,metal){
    const {run:L,width:D,steps:n,rise:H,deck,span}=OldStairs.shape(K.o);
    const step=L/n,rise=H/n,slope=Math.atan2(H,L),length=Math.hypot(H,L);
    const tilt=K.alongX?{rz:slope}:{rx:-slope};
    const rail=metal?C.metalL:C.woodD;
    const finish=metal?stairMetal:stairWood;
    const riser=dim(rail,.93);
    // 每个踏步的鼻口、背板与下一级共用高程。斜梁按斜边长度切割。
    for(let i=0;i<n;i++){
      const t=-L/2+(i+.5)*step,y=(i+1)*rise;
      K.lbox(step+.012,D-.106,.043,metal?C.metalD:stairTimber(K,C.wood,i),t-.006,0,y-.0215,finish);
      K.lbox(.024,D-.119,rise-.04,riser,t-step*.5+.014,0,y-rise*.5-.02,finish);
      K.lbox(.013,D-.101,.016,metal?C.gold:C.woodL,t-step*.5-.012,0,y-.012,finish);
      if(metal)for(let j=1;j<=5;j++)
        K.lbox(.006,D-.121,.003,C.steel,t+step*(j/6-.5),0,y+.001,stairMetal);
    }
    for(const s of [-1,1]){
      const off=s*(D/2-.032);
      K.lbox(length,.058,.142,rail,0,off,H*.5-.019,{...tilt,...finish});
      K.lbox(length,.052,.052,metal?C.black:C.wood,0,off,H*.5+.785,tilt);
      const count=metal?4:7;
      for(let i=0;i<count;i++){
        const t=(i+.14)/(count-.72);
        K.lbox(.036,.036,.802,metal?rail:stairTimber(K,rail,i),(t-.5)*L,off,t*H+.39,finish);
      }
    }
    if(metal){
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
    }
    K.glow(0,H-.227,0,metal?0x6ea8ff:0xffb45e,.79);
  }
  FURN.escalator=K=>stairFlight(K,true);
  FURN.beam = function(K){
    const L = K.L - 0.10, D = Math.min(K.S, 0.30);
    K.lbox(L, D, 0.24, C.woodD, 0, 0, 2.55);
    K.lbox(L, D + 0.06, 0.06, C.wood, 0, 0, 2.40);
    for (const s of [-1, 1]){
      K.lbox(0.35, 0.14, 0.16, C.woodD, s * (L / 2 - .20), 0, 2.25, { rz: s * 0.55 });
    }
    /* 吊着的一盏裸灯 */
    if (L > 4){
      K.cyl(0.013, 0.39, C.metalD, 0, 2.211, 0, { seg: 4, fin: 'metal' });
      K.ico(0.071, C.warm, 0, 1.961, 0, { fin: 'emit', sy: 1.2 });
      K.cyl(.045,.074,C.metalD,0,2.039,0,{fin:'metal'});
      emitter(K,0,1.953,0,0xffc07a,1.12,5.7,1.38);
      K.glow(0, 1.953, 0, 0xffc07a, .73);
    }
  };

  FURN.rail = function(K){
    const L = K.L - 0.10, H = 1.05;
    K.lbox(L, 0.08, 0.08, C.woodD, 0, 0, H);
    K.lbox(L, 0.055, 0.055, C.wood, 0, 0, H * 0.52);
    const n = Math.max(2, Math.round(L / 0.55));
    for (let i = 0; i < n; i++){
      const t = -L / 2 + (i + .5) * L / n;
      K.lbox(0.07, 0.07, H, C.woodD, t, 0, H / 2);
    }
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

  FURN.pipe = function(K){
    // 铆钉边框同楼板孔配合。竖井在一楼建一次，阁楼只装两扇格栅。
    const loft=K.o.floor===1;
    for(const s of [-1,1]){
      K.box(.065,.047,.99,C.metalD,s*.467,.024,0,{fin:'metal'});
      K.box(.873,.047,.065,C.metalD,0,.024,s*.467,{fin:'metal'});
      K.box(.01,.006,.82,C.metalL,s*.442,.049,0,{fin:'metal'});
      for(const t of [-1,1])K.cyl(.02,.014,C.metalL,s*.462,.054,t*.462,{seg:6,fin:'metal'});
    }
    if(loft)return;
    K.cyl(.405,.019,C.metalD,0,.009,0,{seg:24,fin:'metal'});
    for(let i=-4;i<=4;i++){
      const len=Math.sqrt(.389**2-(i*.079)**2)*2;
      K.box(len,.013,.045,C.metalL,0,.023,i*.079,{fin:'metal'});
    }
    for(const side of [-1,1]){
      const x=side*.434;
      for(const z of [-.426,.426]){
        K.box(.043,FLOOR1_Y-.53,.043,C.metal,x,(FLOOR1_Y+.53)*.5,z,{fin:'metal'});
        K.box(.01,1.91,.015,C.metalL,x+.021,.96+.955,z);
      }
      for(let i=0;i<10;i++)
        K.box(.03,.022,.855,C.metalD,x,.73+i*.254,0,{fin:'metal'});
    }
    for(const y of [.55,1.33,2.1,2.89,FLOOR1_Y-.051]){
      for(const s of [-1,1]){
        K.box(.925,.069,.044,C.metalD,0,y,s*.443,{fin:'metal'});
        K.box(.044,.069,.925,C.metalD,s*.443,y,0,{fin:'metal'});
        for(const t of [-1,1])K.box(.063,.036,.012,C.gold,s*.38,y,t*.468,{fin:'metal'});
      }
    }
    K.cyl(.12,.045,C.rust,.472,1.325,0,{seg:12,rz:PI/2,fin:'metal'});
    K.box(.037,.156,.024,C.gold,.5,1.325,0);
  };

  FURN.stairs = function(K){
    if(K.o.to!==0){stairFlight(K,false);return;}
    const {run:L,width:D}=OldStairs.shape(K.o);
    // 楼板已为梯井开口，从这里能直接看见下方同一跑木踏步。
    K.lbox(.056,D,.024,C.woodL,L/2+.017,0,.012);
    for(const s of [-1,1]){
      const z=s*(D/2-.032);
      K.lbox(L,.053,.056,C.wood,0,z,.915);
      K.lbox(L,.077,.082,C.woodD,0,z,.052);
      for(let i=0;i<7;i++)K.lbox(.035,.035,.91,stairTimber(K,C.woodD,i),(i-3)*(L-.087)/6,z,.455,stairWood);
    }
    K.lbox(.051,D,.054,C.wood,-L/2+.043,0,.916);
    K.lbox(.056,D,.09,C.woodD,-L/2+.043,0,.048);
  };
}
