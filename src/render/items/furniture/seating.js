function seatingModels({C, CONTACT3, FURN, PI, book, chair, lampShade, mug, shadowAlong}){
  FURN.desk = function(K){
    const L=Math.min(K.L-.14,1.82),D=Math.min(K.S-.12,.665),H=.756;
    shadowAlong(K,L*1.18,D*1.35);
    K.lmodel(LivingModels.model('ashTop'),0,H,0,L/1.876,.039/.051,D/.9);
    K.lbox(L-.065,.042,.108,C.woodD,0,-D/2+.047,H-.093);
    for(const s of [-1,1])for(const u of [-1,1])
      K.lbox(.052,.052,H-.039,C.woodD,s*(L/2-.065),u*(D/2-.063),(H-.039)/2);
    if(L>1.2){
      const t=L/2-.313;
      K.lbox(.41,D-.12,.61,C.woodD,t,0,.41);
      for(let i=0;i<3;i++){
        K.lbox(.394,.029,.185,C.wood,t,D/2-.047,.213+i*.198);
        K.lbox(.11,.023,.014,C.gold,t,D/2-.022,.247+i*.198,{fin:'metal'});
      }
    }
    book(K,-L*.217,.03,H,.29,.223,.042,0x445477,.18);
    book(K,-L*.217,.03,H+.042,.233,.172,.032,C.rust,-.12);
    if(L>1.15)lampShade(K,K.alongX?L*.33:-D*.18,H,K.alongX?-D*.18:L*.33);
  };

  FURN.deskL = function(K){
    const L=Math.min(K.L-.16,2.29),D=Math.min(K.S-.11,1.62),H=.753,h=H-.041;
    K.lbox(L,.63,.041,C.woodL,0,-D/2+.315,H-.0205);
    K.lbox(.61,D-.63,.041,C.woodL,-L/2+.305,.315,H-.0205);
    for(const [t,z] of [[.057,.057],[L-.057,.057],[L-.057,.56],[.55,.56],[.057,D-.06],[.55,D-.06]]){
      K.lbox(.046,.046,h,C.woodD,t-L/2,z-D/2,h/2);
    }
    const mon=-L/2+.77,back=-D/2;
    K.lbox(.417,.466,.616,C.wood,L/2-.33,back+.324,.398);
    for(let i=0;i<3;i++)K.lbox(.331,.022,.02,C.metalD,L/2-.33,back+.565,.24+i*.18);
    book(K,-L/2+.31,D/2-.28,H,.295,.224,.031,C.blue,.23);
    K.lbox(.26,.18,.02,C.metalD,mon,back+.216,H+.01,{fin:'metal'});
    K.lbox(.064,.044,.236,C.metalD,mon,back+.17,H+.128,{fin:'metal'});
    K.lbox(.586,.052,.343,C.black,mon,back+.209,H+.289);
    K.lbox(.559,.006,.314,0x5a7885,mon,back+.238,H+.294,{fin:'gloss'});
    K.lbox(.404,.135,.017,C.metalD,mon,back+.469,H+.009);
    K.lbox(.028,.005,.004,0x79cfb9,mon+.232,back+.236,H+.131,{fin:'gloss'});
    K.lbox(.231,.006,.011,0x91bbbe,mon-.112,back+.242,H+.395,{fin:'gloss'});
    for(let i=0;i<5;i++)K.lbox(.258-(i%3)*.057,.005,.009,0x80a1ac,
      mon-.10-(i%3)*.0285,back+.242,H+.346-i*.031,{fin:'gloss'});
    for(let i=0;i<5;i++)K.lbox(.384,.019,.006,C.black,mon,back+.42+i*.024,H+.019);
  };
  FURN.chair = function(K){chair(K,0,0,-1);};
  FURN.casterChair = function(K){
    K.lmodel(LivingModels.model('casterChair'),0,0,0);
    shadowAlong(K,.64,.56);
  };

  FURN.stool = function(K){
    const r = Math.min(K.w, K.h) * 0.26;
    // 自定义旋压凳面不经过基础圆柱的自动碰撞登记。
    const b=K.b;
    CONTACT3.record(b._cur||b.collider,b.ox,b.oz,2*r,2*r,b.oy+.524,b.oy+.575,0,true);
    K.form(FORM3.loft('y',[[.524,r*.91,r*.91],[.538,r,r],[.563,r,r],[.575,r*.937,r*.937]],20),C.woodL,0,0,0,'wood');
    K.form(RIG.torusG(r*.7+.008,.011,5,18).clone().rotateX(PI/2),C.metalD,0,.213,0,'metal');
    for (let i = 0; i < 3; i++){
      const a = i / 3 * PI * 2;
      K.cyl(0.03, 0.55, C.woodD, Math.cos(a) * r * .7, 0.27, Math.sin(a) * r * .7, { seg: 5, rx: Math.sin(a) * .12, rz: -Math.cos(a) * .12 });
    }
  };

  FURN.armchair = function(K){ FURN.sofa(K,true); };
  FURN.sofa = function(K,single=false){
    const L=Math.min(K.L-.135,single ? .86:2.34),D=Math.min(K.S-.081,single ? .865:.97);
    const n=Math.max(1,Math.round((L-.24)/.65)),pitch=(L-.29)/n;
    shadowAlong(K,L*1.17,D*1.47);
    const [base,seat,back,piping]=[
      [0x574547,0x86666a,0x78585e,0xae887b],
      [0x38484b,0x677d7a,0x596f6c,0x93a59a],
      [0x514438,0x94785e,0x83654d,0xbfa68b]
    ][K.seed%3];
    K.lbox(L-.056,D-.042,.223,base,0,0,.211,{soft:true});
    for(const sx of [-1,1])for(const sz of [-1,1])
      K.lbox(.064,.067,.113,C.woodD,sx*(L/2-.12),sz*(D/2-.112),.0565);
    K.lbox(L-.027,.158,.568,base,0,-D/2+.098,.545,{soft:true});
    // 软包在转角处逐渐收紧。沿弧面走一根连续滚边，保留坐垫间的凹缝。
    const hem=FORM3.tube([[-.5,-.058],[-.478,-.023],[-.417,0],[.417,0],[.478,-.023],[.5,-.058]]
      .map(([u,v])=>new THREE.Vector3(u*(pitch-.015),0,v)),.0045,5);
    for(let i=0;i<n;i++){
      const t=(i-(n-1)/2)*pitch;
      K.lbox(pitch-.009,D-.242,.15,seat,t,.111,.389,{soft:true});
      const tilt=K.alongX?{rx:-.128}:{rz:.128};
      K.lbox(pitch-.01,.162,.484,back,t,-D/2+.21,.635,{...tilt,soft:true});
      const front=D/2-.01;
      K.form(hem,piping,K.alongX?t:front,.389,K.alongX?front:t,'cloth',K.alongX?0:PI/2);
      for(const side of [-1,1]){
        const a=t+side*pitch*.211,b=-D/2+.291;
        K.ico(.013,base,K.alongX?a:b,.635,K.alongX?b:a,
          {sx:K.alongX?1:.53,sz:K.alongX?.53:1,low:true,fin:'cloth'});
      }
    }
    for(const s of [-1,1]){
      K.lbox(.151,D,.462,back,s*(L/2-.074),0,.398,{soft:true});
      K.lbox(.156,D+.003,.082,seat,s*(L/2-.076),0,.603,{soft:true});
      if(L>1.22)K.lbox(.347,.157,.354,s>0?0x5c7476:0xd0b38c,s*(L/2-.352),-.049,.639,
        {ry:-s*.26,rz:K.alongX?s*-.19:.14,rx:K.alongX?-.14:s*.19,soft:true});
    }
  };
  FURN.readingtable = function(K){
    const H=.407;
    K.lbox(1.26,.623,.042,C.woodL,0,0,H-.021);
    for(const s of [-1,1]){
      K.lbox(.049,.514,H-.04,C.woodD,s*.52,0,(H-.04)/2);
      K.lbox(1.12,.042,.073,C.wood,0,.234*s,H-.077);
    }
    K.lbox(1.052,.415,.034,C.wood,0,0,.112);
    book(K,-.24,-.012,H,.302,.202,.034,0x803728,-.09);
    book(K,-.22,-.015,H+.034,.258,.172,.026,0x324f57,.08);
    mug(K,.248,.032,H);
    shadowAlong(K,1.42,.78);
  };

  FURN.coffee = function(K){
    const L=Math.min(1.24,K.L-.16),D=Math.min(.615,K.S-.14),H=.407;
    K.lbox(L,D,.043,C.wood,0,0,H-.0215);
    K.lbox(L-.083,D-.086,.023,C.woodD,0,0,.135);
    for(const sx of [-1,1])for(const sz of [-1,1])
      K.lbox(.039,.039,H-.042,C.woodD,sx*(L/2-.064),sz*(D/2-.064),(H-.042)/2);
    shadowAlong(K,L*1.29,D*1.45);
    book(K,-L*.235,.02,H,.231,.17,.026,C.blue,.2);
    K.lbox(.162,.155,.005,C.clothR,L*.22,-D*.09,H+.0025,{ry:-.06});
    mug(K,L*.22,-D*.09,H+.005);
    // 果盘的圈足落在桌面，盘心仍位于食物原来的高度。
    K.form(FORM3.loft('y',[[0,.071,.071],[.008,.073,.073],[.029,.126,.126],
      [.034,.129,.129],[.037,.124,.124],[.018,.087,.087]],20,1,
      i=>i===3?[.33,.53,.56]:[1,1,1]),0xf1ddbd,0,H,0,'gloss');
    if(L>1.1){
      book(K,.117,-.03,.1465,.288,.192,.038,0x7c4832,-.09);
      book(K,.112,-.037,.1845,.256,.17,.024,C.board,.126);
    }
  };

  function mealTable(K,dine){
    const L=Math.min(K.o.breakfast?1.18:dine?1.91:1.66,K.L-.124),H=.756;
    const both=dine&&K.S>=2,D=Math.min(.9,K.S-(both?.84:.15));
    K.lmodel(LivingModels.model('ashTop'),0,H,0,L/1.876,1,D/.9);
    for(const sx of [-1,1]){
      K.lbox(L-.16,.032,.069,C.wood,0,sx*(D/2-.068),H-.082);
      K.lbox(.032,D-.166,.069,C.wood,sx*(L/2-.068),0,H-.082);
      for(const sz of [-1,1]){
        const a=sx*(L/2-.074),b=sz*(D/2-.074);
        K.lbox(.061,.061,H-.048,C.woodD,a,b,(H-.048)/2);
        shadowAlong(K,.214,.22,a,b);
      }
    }
    if(K.o.vanity){
      // Mirror frame stands on two turned posts behind the usable surface.
      for(const side of [-1,1]){
        K.cyl(.022,.68,C.woodD,side*.393,H+.34,-.31);
        K.cyl(.037,.074,C.gold,side*.393,H+.066,-.31,{fin:'metal'});
        K.cyl(.038,.047,C.gold,side*.393,H+.545,-.31,{fin:'metal'});
        K.box(.743,.16,.602,C.wood,side*.38,H-.119,0);
        K.box(.713,.128,.022,C.woodL,side*.38,H-.119,.307);
        K.box(.115,.017,.044,C.gold,side*.38,H-.119,.331,{fin:'metal'});
      }
      K.cyl(.391,.056,C.woodD,0,H+.535,-.311,{rx:PI/2,seg:24});
      K.cyl(.361,.011,C.gold,0,H+.535,-.278,{rx:PI/2,seg:24,fin:'metal'});
      K.cyl(.349,.012,0x9ab3b6,0,H+.535,-.267,{rx:PI/2,seg:24,fin:'gloss'});
      for(const [x,h,c] of [[.522,.154,0x417e72],[.64,.105,0xb36545],[.401,.087,C.cream]]){
        K.cyl(.049,h,c,x,H+h/2,-.046,{fin:'gloss'});
        K.cyl(.029,.032,C.gold,x,H+h+.016,-.046,{fin:'metal'});
      }
      lampShade(K,-.608,H,-.137);
      return;
    }
    for(const s of [-1,1]){
      K.lmodel(LivingModels.model('bayPlace'),s*L*.214,H,(dine?.19:.09)*s,1,1,1,s>0?0:PI);
    }
    if(!dine){mug(K,0,-.085,H);return;}
    K.form(FORM3.loft('y',[[0,.057,.057],[.065,.088,.088],[.12,.076,.076],
      [.175,.033,.033],[.209,.039,.039],[.211,.029,.029],[.17,.026,.026]],14),
      0x577d83,0,H,0,'gloss');
    for(let i=0;i<3;i++){
      const theta=i*2.094;
      const tip=new THREE.Vector3(.057*Math.cos(theta),.323+i*.035,.065*Math.sin(theta));
      K.form(FORM3.tube([new THREE.Vector3(0,.18,0),tip],.0035,5),C.green,0,H,0);
      K.ico(.031,i===1?C.cream:C.clothR,tip.x,H+tip.y,tip.z,{sy:.74});
    }
    // 椅面略收进桌边，椅背在桌外，前腿与桌腿错开。
    if(both){
      const places=L>1.34?[-.214*L,.214*L]:[0];
      for(const s of [-1,1])for(const a of places)chair(K,a,s*(D/2+.157),s);
    }
  }
  FURN.table=function(K){mealTable(K,false);};
  FURN.diningtable=function(K){mealTable(K,true);};
}
