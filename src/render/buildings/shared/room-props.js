function roomProps({ensureGeo,C,shade}){
  // 楼层模板和旧城区使用同一套家具尺寸、材质和零件碰撞，保留车库管线等专用模型。
  const OWN_KINDS={ivStand:1,fossilStand:1,cinemaScreen:1,cinemaBank:1,displayCase:1,rug:1,pipe:1};
  const NEWBAY_WORKBENCH=new Set(['weigh','sound','listen','mix','print','review','draft','dispatch','bind','map','brew','cook','meal','prep']);
  function dedicated(o){
    return o.showcase||NEWBAY_WORKBENCH.has(o.bayKey)||OWN_KINDS[o.kind];
  }
  // 临中庭一侧的玻璃展柜。面向店口建模，以便在不同朝向的店铺里拿到同一件货。
  function buildShowcase(o,b){
    const {ix,iy,name,side}=o.showcase, x=o.x+.5,z=o.y+.5;
    const gold=0xc99d5c,teak=0x693e2c,linen=0xfae6bf,ink=0x273439;
    const box=(u,v,y,w,d,h,c,m)=>b.box(c,ix?d:w,h,ix?w:d,x+u*iy+v*ix,y,z-u*ix+v*iy,m);
    const orb=(u,v,y,w,d,h,c)=>b.add(ensureGeo().ico,c,'gloss',x+u*iy+v*ix,y,z-u*ix+v*iy,
      0,0,0,ix?d:w,h,ix?w:d);
    box(0,-.02,.171,.966,.82,.334,teak);
    box(0,-.02,.345,.976,.835,.04,gold,'metal');
    box(0,-.382,1.018,.95,.074,1.345,ink);
    box(0,-.34,1.04,.848,.019,1.21,side>0?0x85543b:0x3e615e,'emit');
    box(0,-.025,1.698,.97,.86,.082,teak);
    box(0,.19,1.644,.84,.19,.02,0xffebbc,'emit');
    for(const i of [-1,1])box(i*.47,.367,1.02,.032,.042,1.34,gold,'metal');
    if(/服饰|运动装备|户外/.test(name)){
      const suit=side>0?0xc95536:0x568581;
      box(0,0,.398,.43,.41,.055,linen);
      box(0,0,.66,.044,.044,.5,gold,'metal');
      // 衣服沿颈、肩、腰和下摆收放。物品留在玻璃展柜碰撞范围内。
      const geo=ensureGeo(),rot=Math.atan2(ix,iy);
      geo.tunic??=FORM3.loft('y',[[.705,.189,.118],[.739,.19,.12],[.92,.137,.09],
        [1.118,.188,.125],[1.202,.196,.104],[1.255,.092,.078],[1.278,.078,.069]],12,.76);
      geo.sleeve??=FORM3.loft('y',[[.953,.069,.075,.265],[.987,.074,.082,.261],
        [1.156,.074,.09,.212],[1.21,.063,.066,.163]],9);
      const garment=(shape,turn,tint)=>b.add(shape,tint,'rough',x,0,z,0,turn,0,1,1,1,true);
      garment(geo.tunic,rot,suit);
      for(const i of [-1,1])garment(geo.sleeve,rot+(i<0?Math.PI:0),suit);
      box(0,.121,1.125,.01,.011,.164,linen);
      orb(0,0,1.297,.066,.066,.103,linen);
      orb(0,0,1.439,.095,.1,.139,linen);
    }else if(/书局|数码|香氛|灯饰|家居/.test(name)){
      const chips=[0xd2b260,0x668aa5,0x80aa95,0xc85e44,0xf3deba];
      for(let row=0;row<3;row++){
        const y=.4+row*.4,books=name.includes('书局'),n=books?8:3;
        box(0,0,y,.88,.6,.032,linen);
        for(let i=0;i<n;i++){
          const h=.18+(i+row*3)%4*.042, u=((i+.5)/n-.5)*.86;
          box(u,.087,y+.018+h/2,.72/n,.157,h,chips[(i+row*2)%5]);
          box(u,.173,y+h-.042,.57/n,.011,.021,linen,'emit');
        }
      }
    }else if(/花房/.test(name)){
      for(let i=-1;i<=1;i++){
        const u=i*.24,y=i===0?1.42:1.12;
        box(u,0,.588,.192,.221,.437,linen,'gloss');
        box(u,0,(y+.8)*.5,.017,.019,y-.8,0x50834f);
        for(let k=0;k<5;k++){
          const phi=Math.PI*.4*k;
          orb(u+.076*Math.cos(phi),.078*Math.sin(phi),y+.047*(k%2),.08,.077,.097,
            [0xf5ce75,0xf88a74,0xb87da4][i+1]);
        }
        orb(u,.02,y-.18,.113,.09,.055,0x50834f);
      }
    }else if(/咖啡|烘焙|餐厅|爆米花/.test(name)){
      for(let i=0;i<3;i++){
        const y=.427+.373*i;
        box(0,0,y,.844,.54,.044,linen);
        for(let k=-1;k<=1;k++)orb(k*.252,.03,y+.103,.117,.145,.09,
          [0xfbb954,0xbd6739,0xeaa16c][i]);
      }
    }else{
      for(let i=-1;i<=1;i++){
        const y=i===0?.99:.75,u=i*.266;
        box(u,0,(y+.37)/2,.222,.278,y-.37,0xdac6a3);
        box(u,0,y,.236,.291,.052,gold,'metal');
        orb(u,0,y+.149,.114,.095,.139,i?0x579688:0xd57664);
        box(u,.187,y-.065,.161,.024,.069,linen,'emit');
      }
    }
    box(0,.379,1.01,.903,.019,1.263,0xb4d2d0,'glass');
  }

  function buildOwnFurniture(o,batch,workbench){
    if(o.showcase)return buildShowcase(o,batch);
    const G = ensureGeo();
    const w = Math.max(1, o.w || 1), h = Math.max(1, o.h || 1);
    const wx = o.x + w / 2, wz = o.y + h / 2;
    const W = Math.max(0.7, w - 0.14), D = Math.max(0.6, h - 0.14);
    const kind = o.kind;
    const bx = (color, bw, bh, bd, ox, oy, oz, fin, ry) =>
      batch.add(G.box, color, fin || 'rough', wx + ox, oy + bh / 2, wz + oz,
        0, ry || 0, 0, bw, bh, bd);
    const cy = (color, rad, bh, ox, oy, oz, fin, seg) =>
      batch.add(seg === 6 ? G.cyl6 : G.cyl, color, fin || 'rough',
        wx + ox, oy + bh / 2, wz + oz, 0, 0, 0, rad, bh, rad);
    const pl = (color, pw, ph, ox, oy, oz, rx, ry, fin) =>
      batch.add(G.plane, color, fin || 'rough', wx + ox, oy, wz + oz,
        rx || 0, ry || 0, 0, pw, ph, 1);

    // 饰件跟随宿主物件切除，禁用额外接触面。
    const trim=(c,w,h,d,x,y,z,fin='metal',ry=0)=>
      batch.add(G.box,c,fin,wx+x,y,wz+z,0,ry,0,w,h,d,true);
    if(NEWBAY_WORKBENCH.has(o.bayKey))return workbench(o,bx,cy);
    if(kind==='ivStand'){
      cy(0x516568,.28,.07,0,0,0);cy(0x9cb8bd,.028,1.85,0,.04,0);
      bx(0x80999f,.49,.04,.04,0,1.86,0);bx(0xbbe1e6,.23,.38,.13,.16,1.48,0);
      trim(0x4c8392,.12,.027,.027,.16,1.669,.084);
      trim(0xe4e8cd,.063,.076,.056,.16,1.447,0,'plastic');
      trim(0x4c8392,.042,.067,.034,.16,1.038,0,'plastic');
      for(const s of [-1,1])trim(0xd0dad0,.034,.076,.035,s*.224,1.901,0);
      bx(0xf5fbec,.17,.14,.02,.16,1.59,.07);cy(0x58a6b7,.012,.83,.16,.65,0);
      // 吊袋封口、剂量刻度、伸缩锁紧环及回折软管随输液架一并移除。
      trim(0x7ebcc3,.205,.019,.14,.16,1.499,0,'plastic');
      trim(0x437579,.122,.025,.008,.16,1.696,.083,'plastic');
      for(let j=0;j<5;j++)trim(0x54898e,j%2?.018:.034,.005,.007,.079,1.54+.047*j,.07,'plastic');
      for(const h of [.167,.97,1.36])batch.add(G.cyl,0x3a656e,'plastic',wx,h,wz,0,0,0,.041,.064,.041,true);
      const tube=[[.16,.66],[.155,.548],[.124,.484],[.076,.472],[.04,.523],[.031,.75]];
      for(let i=1;i<tube.length;i++){
        const [a,b]=tube[i-1],[x,y]=tube[i];
        batch.add(G.cyl,0x7dbbc1,'plastic',wx+(a+x)/2,(b+y)/2,wz,0,0,Math.atan2(a-x,y-b),
          .009,Math.hypot(a-x,b-y)+.006,.009,true);
      }
    }else if(kind==='fossilStand'){
      bx(0x425753,W,.64,D,0,0,0);bx(0xc39e6a,W,.09,D,0,.64,0);
      for(const x of [-.5,.5])cy(0x594538,.024,.43,x,.73,0);
      for(let i=-4;i<=4;i++){
        const y=1.22-i*i*.011;
        bx(0xedd8ad,.17,.12,.12,i*.16,y,0);
        if(Math.abs(i)<4)for(const sign of [-1,1])bx(0xe6cf9c,.064,.27,.08,i*.16,y-.18,sign*.15);
      }
      bx(0xf9e9c3,.33,.24,.36,.72,1.01,0);
    }else if(kind==='cinemaScreen'){
      bx(0x252735,W,2.5,.24,0,0,0);
      bx(0xfff6dc,W-.5,1.9,.045,0,.37,-.145,'cloth');
      trim(0xc59a6b,W-.33,.049,.07,0,.283,-.154);
      for(const s of [-1,1])for(let i=0;i<3;i++)
        trim(i%2?0xaa3743:0x59243a,.069,2.48,.113,s*(W/2-.037-i*.079),1.25,-.193,'cloth');
      for(const sign of [-1,1])bx(0x802936,.21,2.52,.42,sign*(W/2-.11),0,0);
    }else if(kind==='cinemaBank'){
      const rise=.1+.12*(o.tier||0);
      bx(0x383346,W,rise,D,0,0,0);
      for(let i=0;i<w;i++){
        const x=i-(w-1)/2;
        bx(0x582b39,.76,.28,.65,x,rise,0);
        bx(0xc53f42,.76,.16,.62,x,rise+.28,.07,'cloth');
        bx(0x982d3e,.77,.79,.18,x,rise+.21,-.3,'cloth');
        trim(0xb33c48,.663,.312,.104,x,rise+.66,-.181,'cloth');
        trim(0xe06259,.604,.182,.115,x,rise+.899,-.195,'cloth');
        trim(0xc89660,.162,.068,.012,x,rise+.835,-.392);
        // 靠背绗线和座沿收口，装饰件不占用扶手之间的座位净空。
        for(const side of [-1,1])trim(0x912e3b,.013,.26,.009,x+side*.203,rise+.662,-.127,'cloth');
        trim(0x922e3d,.728,.022,.016,x,rise+.32,.381,'cloth');
        trim(0x672635,.523,.27,.034,x,rise+.51,-.402,'plastic');
        for(const s of [-1,1])trim(0x594047,.094,.039,.588,x+s*.4,rise+.614,0,'plastic');
        batch.add(G.cyl,0x977355,'metal',wx+x+.4,rise+.639,wz+.172,0,0,0,.044,.012,.044,true);
        batch.add(G.cyl,0x1d2026,'plastic',wx+x+.4,rise+.647,wz+.172,0,0,0,.035,.008,.035,true);
        for(const sign of [-1,1])bx(0x372d3a,.08,.48,.59,x+sign*.4,rise+.12,0);
      }
    }else if(kind==='displayCase'){
      bx(0x355056,W,.72,D,0,0,0);bx(0xf6dfae,W,.09,D,0,.72,0);
      for(const sign of [-1,1]){
        cy(0xbd753e,.2,.21,sign*.43,.81,0);
        cy(0x348481,.13,.19,sign*.43,1.02,0);
      }
    }else if (kind === 'rug'){
      const col = o.color || (o.seed % 3 === 0 ? 0x6a4a44 : o.seed % 3 === 1 ? 0x46586a : 0x6a5a3a);
      bx(col,W,.023,D,0,0,0);
      for(const sign of [-1,1]){
        bx(shade(col,.65),W-.043,.003,.037,0,.023,sign*(D/2-.052));
        bx(shade(col,.65),.037,.003,D-.14,sign*(W/2-.052),.023,0);
      }
    } else if (kind === 'parkingline'){
      const col = 0xd8c85a;
      if (w >= h){
        /* 沿长边画两条细线，而不是两块大方块 */
        pl(col, W * 0.94, 0.08, 0, 0.04, -D * 0.32, -Math.PI / 2, 0, 'rough');
        pl(col, W * 0.94, 0.08, 0, 0.04, D * 0.32, -Math.PI / 2, 0, 'rough');
        bx(col, 0.08, 0.012, D * 0.72, -W * 0.42, 0.041, 0);
      } else {
        pl(col, 0.08, D * 0.94, -W * 0.32, 0.04, 0, -Math.PI / 2, 0, 'rough');
        pl(col, 0.08, D * 0.94, W * 0.32, 0.04, 0, -Math.PI / 2, 0, 'rough');
        bx(col, W * 0.72, 0.012, 0.08, 0, 0.041, -D * 0.42);
      }
    } else if (kind === 'locker'){
      const n = w >= 2 ? 2 : 1;
      const lw = W / n;
      for (let i = 0; i < n; i++){
        const ox = -W / 2 + lw * (i + 0.5);
        bx(0x6a7480, lw * 0.96, 1.92, D * 0.85, ox, 0, 0, 'metal');
        bx(0x4a525c, lw * 0.82, 0.82, 0.03, ox, 0.98, D * 0.44, 'metal');
        bx(0x4a525c, lw * 0.82, 0.82, 0.03, ox, 0.10, D * 0.44, 'metal');
        bx(C.metalL, 0.04, 0.24, 0.04, ox + lw * 0.28, 0.62, D * 0.46, 'metal');
        for (let k = 0; k < 3; k++) bx(0x2e343a, lw * 0.56, 0.025, 0.01, ox, 1.55 + k * 0.065, D * 0.45);
        // 反向安装的寄存柜面向客流，内侧保留检修盖。锁片和通风口随柜体合批。
        const side=o.flip?-1:1;
        function fitting(x,y,z,a,b,d,c,fin='metal'){
          batch.add(G.box,c,fin,wx+ox+x,y,wz+side*(D*.425+z),0,0,0,a,b,d,true);
        }
        for(const y of [.51,1.39]){
          if(o.flip){
            fitting(0,y,.009,lw*.875,.834,.024,0x243b49);
            fitting(0,y,.026,lw*.84,.799,.018,0x476472);
          }
          fitting(-lw*.213,y+.193,.048,.217,.106,.026,0x233540);
          fitting(-lw*.213,y+.193,.063,.188,.077,.009,0xe7d7b2,'plastic');
          for(let j=0;j<3;j++)fitting(-lw*.267+j*.046,y+.193,.07,.028,.039,.009,0x495b60);
          fitting(lw*.286,y,.052,.097,.222,.032,0x1e3039);
          fitting(lw*.286,y+.018,.074,.056,.139,.024,0xb6aa84);
          for(let j=0;j<3;j++)fitting(0,y-.277+j*.049,.045,lw*.47,.025,.014,0x233842);
        }
      }
    } else if (kind === 'pallet'){
      for (let i = 0; i < 3; i++) bx(C.woodL, W, 0.06, D * 0.24, 0, 0.02 + i * 0.10, 0);
      for (let i = 0; i < 3; i++) bx(C.woodD, 0.10, 0.09, D, -W * 0.40 + i * W * 0.40, 0, 0);
    } else if (kind === 'tank'){
      cy(0x8a9298, W * 0.42, 1.35, 0, 0.18, 0, 'metal', 12);
      batch.add(G.ico, 0x9aa2a8, 'metal', wx, 1.53, wz, 0, 0, 0, W * 0.40, 0.20, W * 0.40);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.10, 0.22, 0.10, sx * W * 0.28, 0, sz * D * 0.28, 'metal');
      cy(C.metalD, 0.06, 1.2, W * 0.44, 0.25, 0, 'metal', 6);
      bx(C.rust, W * 0.82, 0.06, 0.06, 0, 0.55, D * 0.42, 'metal');
    } else if (kind === 'server'){
      bx(0x2a3038, W * 0.82, 1.92, D * 0.82, 0, 0, 0, 'metal');
      bx(0x141820, W * 0.70, 1.72, 0.03, 0, 0.08, D * 0.42, 'metal');
      for (let i = 0; i < 8; i++){
        bx(0x1e242c, W * 0.66, 0.10, 0.04, 0, 0.16 + i * 0.19, D * 0.44, 'metal');
        bx(i % 3 === 0 ? 0x59e0c0 : i % 3 === 1 ? 0x5fa8ff : 0xffb45e,
          W * 0.05, 0.03, 0.02, -W * 0.24, 0.20 + i * 0.19, D * 0.47, 'emit');
      }
      bx(0x3a4450, W * 0.86, 0.06, D * 0.86, 0, 1.94, 0, 'metal');
    } else if (kind === 'rack'){
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.07, 1.90, 0.07, sx * W * 0.40, 0, sz * D * 0.36, 'metal');
      for (let i = 0; i < 3; i++){
        bx(0x343c46, W * 0.82, 0.05, D * 0.72, 0, 0.32 + i * 0.50, 0, 'metal');
        bx(0x1c222a, W * 0.74, 0.28, D * 0.62, 0, 0.37 + i * 0.50, 0, 'metal');
        for (let k = 0; k < 4; k++)
          bx(k % 2 ? 0x59e0c0 : 0xffb45e, 0.03, 0.025, 0.02,
            -W * 0.28 + k * W * 0.18, 0.42 + i * 0.50, D * 0.33, 'emit');
      }
    } else if (kind === 'treadmill'){
      bx(0x2a2e34, W * 0.86, 0.18, D * 0.90, 0, 0, 0, 'metal');
      bx(0x101316, W * 0.62, 0.06, D * 0.72, 0, 0.18, 0, 'metal');
      for (const sx of [-1, 1]) bx(C.metal, 0.06, 0.06, D * 0.86, sx * W * 0.38, 0.18, 0, 'metal');
      bx(C.metalD, 0.06, 1.05, 0.06, -W * 0.34, 0.18, -D * 0.36, 'metal');
      bx(C.metalD, 0.06, 1.05, 0.06, W * 0.34, 0.18, -D * 0.36, 'metal');
      bx(0x1a1e22, W * 0.64, 0.30, 0.10, 0, 1.06, -D * 0.38, 'metal');
      bx(0x59e0c0, W * 0.50, 0.20, 0.02, 0, 1.11, -D * 0.43, 'emit');
    } else if (kind === 'weights'){
      bx(C.metalD, W * 0.90, 0.10, D * 0.30, 0, 0.02, -D * 0.30, 'metal');
      for (const sx of [-1, 1]) bx(C.metalD, 0.08, 1.0, 0.08, sx * W * 0.40, 0, -D * 0.30, 'metal');
      for (let i = 0; i < 3; i++){
        batch.add(G.cyl, 0x22262a, 'metal', wx - W * 0.28 + i * W * 0.28, 0.45, wz + D * 0.12,
          0, 0, Math.PI / 2, 0.26, 0.12, 0.26);
        batch.add(G.cyl, 0x3a3e44, 'metal', wx - W * 0.28 + i * W * 0.28, 0.45, wz + D * 0.12,
          0, 0, Math.PI / 2, 0.10, 0.16, 0.10);
      }
    } else if (kind === 'barstool'){
      cy(0x7a4a3a, W * 0.30, 0.08, 0, 0.68, 0, 'rough', 10);
      cy(C.metalD, 0.035, 0.68, 0, 0, 0, 'metal', 6);
      cy(C.metalD, W * 0.26, 0.05, 0, 0.01, 0, 'metal', 10);
      batch.add(G.cyl, C.metalD, 'metal', wx, 0.30, wz, 0, 0, 0, W * 0.24, 0.03, W * 0.24);
    } else if (kind === 'hoststand'){
      bx(C.woodD, W * 0.62, 1.02, D * 0.62, 0, 0, 0);
      bx(C.woodL, W * 0.72, 0.07, D * 0.72, 0, 1.02, 0);
      bx(0xd8d0c0, W * 0.36, 0.26, 0.03, 0, 0.78, D * 0.34);
      bx(C.gold, W * 0.20, 0.05, 0.03, 0, 1.10, D * 0.20, 'metal');
    } else if(kind==='workstation'){
      const f=o.front;
      bx(0xd5b18a,W,.045,.72,0,.72,0);
      for(const s of [-1,1]){
        bx(0x414f59,.052,.72,.61,s*(W/2-.07),0,0,'metal');
        bx(0x556d7c,.035,.24,.7,s*(W/2-.025),.765,0);
      }
      bx(0x465d6d,W,.34,.04,0,.765,-f*.34);
      // 相向工位的键帽与屏幕朝向座椅，侧柜和鼠标仍在原来的右半格。
      const yaw=f<0?Math.PI:0;
      batch.model(LivingModels.model('workScreen'),wx,.765,wz,1,1,1,yaw);
      batch.model(LivingModels.model('keyDeck'),wx,.765,wz+f*.17,1,1,1,yaw);
      batch.model(LivingModels.model('opticalMouse'),wx+.29,.765,wz+f*.17,1,1,1,yaw);
      if(w>1){
        batch.model(LivingModels.model('workUnit'),wx+.58,0,wz,1,1,1,yaw);
        batch.model(LivingModels.model('porcelainCup'),wx-.55,.765,wz+.08,1,1,1,yaw);
        const sort=(o.x*31+o.y*7)>>>0;
        // 同一排工位按位置分配文件、抽屉标签和软木板便笺，不另设可抓取物品。
        if(sort%3!==1){
          trim(0x504943,.224,.027,.26,-.733,.779,-.127*f,'plastic');
          for(let i=0;i<3;i++)trim(i===1?0xddd3ae:0xf3e8cd,.193,.009,.232,
            -.731+.009*i,.797+.009*i,-.129*f,'rough',(sort%5-2+i)*.041);
        }
        for(let i=0;i<1+sort%3;i++){
          const x=-.665+.108*i;
          trim([0xf0c46a,0x8cb9b3,0xe6cbb1][(sort+i)%3],.092,.093,.008,x,1.012-.027*(i%2),-.315*f,'rough');
          trim(0x5c6567,.047,.007,.006,x,1.022-.027*(i%2),-.309*f,'rough');
        }
      }
    } else if(kind==='files'){
      bx(0x546474,W,.075,.46,0,0,0,'metal');
      const front=o.front||(o.flip?-1:1);
      bx(0x435869,W,1.79,.04,0,.075,-front*.2);
      for(const side of [-1,1])bx(0x718493,.035,1.79,.46,side*(W/2-.02),.075,0,'metal');
      for(let i=0;i<5;i++){
        const y=.075+i*.44;
        bx(0x98a7ad,W,.03,.46,0,y,0,'metal');
        if(i===4)break;
        for(let j=0;j<8;j++){
          const x=-.33+j*.09;
          const folder=LivingModels.model('records'+((i+j+o.seed)%3));
          batch.model(folder,wx+x,y+.03,wz,1,1,1,front<0?Math.PI:0);
        }
        // Wide archive bays retain the centre binders and the same shelf contacts.
        if(W>1.48)for(const s of [-1,1]){
          const u=wx+s*W*.331;
          for(let j=0;j<2;j++){
            const v=y+.104+j*.154;
            batch.add(G.box,j?0xb89259:0x9c743e,'rough',u,v,wz,0,0,0,.384,.142,.329,true);
            batch.add(G.box,0xe3d6b7,'rough',u,v,wz+front*.17,0,0,0,.218,.071,.014,true);
            batch.add(G.box,0x76543a,'rough',u,v,wz+front*.179,0,0,0,.09,.023,.007,true);
          }
        }
      }
    } else if (kind === 'meeting'){
      bx(C.woodL, W * 0.92, 0.08, D * 0.70, 0, 0.72, 0,'wood');
      trim(0x664136,W*.88,.035,D*.66,0,.706,0,'wood');
      // 桌边收口、穿线槽和两端压板只跟随桌面，沿用原有承载面和桌腿。
      for(const s of [-1,1]){
        trim(0x68402d,W*.86,.093,.034,0,.666,s*D*.23,'wood');
        trim(0xc28b46,W*.89,.009,.009,0,.746,s*D*.35);
        trim(0x404c4f,.06,.124,D*.52,s*W*.38,.612,0);
      }
      trim(0x303539,W*.175,.008,.043,0,.804,D*.12);
      trim(0x8b9693,W*.161,.008,.024,0,.809,D*.13);
      for(const s of [-1,1])trim(0x171d1d,.041,.006,.011,s*W*.061,.814,D*.13);
      for(const s of [-1,1]){
        const x=s<0?-W*.18:W*.15,z=s<0?0:.04;
        trim(0x385968,.282,.009,.213,x,.806,z,'cloth',s*.07);
        trim(0x456065,.134,.004,.023,x-.018,.823,z-.048,'rough');
        for(let j=0;j<3;j++)trim(0x817767,.145-j*.017,.003,.004,x-.016,.822,z-.021+j*.014,'rough');
        trim(0xe5a442,.023,.005,.036,x+.093,.823,z-.047,'rough');
        trim(0xb97b37,.123,.011,.009,x+.015,.826,z+.039,'metal',s*.24);
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.08, 0.72, 0.08, sx * W * 0.38, 0, sz * D * 0.26, 'metal');
      bx(0xd8d0c0, 0.26, 0.02, 0.20, -W * 0.18, 0.80, 0);
      bx(0xd8d0c0, 0.24, 0.02, 0.18, W * 0.15, 0.80, 0.04);
      cy(0xd8d0c0, 0.05, 0.08, 0, 0.80, -D * 0.20, 'rough', 8);
      batch.add(G.cyl,0x4b2c20,'rough',wx,.881,wz-D*.20,0,0,0,.042,.003,.042,true);
      batch.add(RIG.torusG(.026,.006,4,10),0xe4dfc7,'ceramic',wx+.052,.845,wz-D*.20,0,0,0,1,1,1,true);
    } else if (kind === 'reception'){
      bx(C.woodD, W * 0.90, 0.98, D * 0.55, 0, 0, D * 0.12,'wood');
      const ribs=Math.min(18,Math.ceil(W*5));
      for(let j=0;j<ribs;j++)trim(0x915336,W*.58/ribs,.62,.035,
        ((j+.5)/ribs-.5)*.86*W,.405,D*.395+.014,'wood');
      trim(0x433838,W*.92,.095,.046,0,.053,D*.397);
      trim(0xffd791,W*.85,.027,.021,0,.943,D*.405,'emit');
      trim(0x414444,.33,.013,.204,W*.225,1.058,D*.171,'plastic');
      trim(0xffeac5,.279,.009,.174,W*.225,1.069,D*.171,'rough',.12);
      bx(C.woodL, W * 0.96, 0.07, D * 0.62, 0, 0.98, D * 0.12);
      bx(0xb08a4a, W * 0.90, 0.05, 0.04, 0, 0.72, D * 0.42, 'metal');
      bx(0x1a1c20, W * 0.24, 0.30, 0.05, -W * 0.18, 1.05, D * 0.05);
      bx(0x59e0c0, W * 0.19, 0.23, 0.01, -W * 0.18, 1.08, D * 0.03, 'emit');
      bx(0xd8d0c0, W * 0.16, 0.02, 0.12, W * 0.20, 1.00, D * 0.10);
    } else if (kind === 'luggage'){
      const paint=[0x923f30,0x315d66,0xae7137,0x46445d][(o.x*7+o.y*3)&3];
      // 两片箱壳共用一道拉链，两侧轮面绕原脚座装配。
      trim(0x312b2a,W*.588,.014,D*.428,0,.364,0,'rubber');
      for(const s of [-1,1]){
        trim(0x4a3031,.039,.331,D*.428,s*W*.153,.22,0,'cloth');
        trim(0x3a3030,.041,.011,D*.39,s*W*.153,.424,0,'cloth');
        for(const t of [-1,1]){
          const u=s*W*.20,v=t*D*.14;
          for(const face of [-1,1]){
            batch.add(G.cyl,0x25282e,'rubber',wx+u+face*.037,.048,wz+v,0,0,Math.PI/2,.043,.018,.043,true);
            batch.add(G.cyl6,0xa49f90,'metal',wx+u+face*.047,.048,wz+v,0,0,Math.PI/2,.021,.005,.021,true);
          }
          trim(0xc19a5c,.046,.064,.027,s*W*.24,.105,t*D*.205);
        }
        for(let j=-2;j<=2;j++)trim(shade(paint,1.18),.014,.185,.012,j*.037,.225,s*D*.21,'plastic');
        trim(0xbba268,.051,.054,.023,s*W*.153,.26,D*.218);
        trim(0x21242b,.071,.069,.071,s*W*.2,.034,-D*.14,'plastic');
      }
      trim(0xffe8b4,.116,.084,.011,-W*.043,.23,D*.226,'rough');
      for(let j=0;j<6;j++)trim(0x292e32,.003+(j%3)*.002,.036,.003,-W*.043-.038+j*.013,.238,D*.235,'rough');
      trim(0xb75936,.072,.009,.003,-W*.043,.203,D*.235,'rough');
      trim(0x382e2f,W*.29,.053,.054,0,.59,-D*.18,'plastic');
      bx(paint, W * 0.58, 0.32, D * 0.42, 0, 0.06, 0, 'plastic');
      bx(shade(paint,.78), W * 0.54, 0.04, D * 0.38, 0, 0.38, 0, 'plastic');
      bx(C.metalL, 0.05, 0.28, 0.04, -W * 0.16, 0.30, -D * 0.18, 'metal');
      bx(C.metalL, 0.05, 0.28, 0.04, W * 0.16, 0.30, -D * 0.18, 'metal');
      bx(C.metalL, W * 0.36, 0.04, 0.04, 0, 0.57, -D * 0.18, 'metal');
      for (const sx of [-1, 1]) bx(0x1a1c20, 0.07, 0.07, 0.07, sx * W * 0.20, 0, D * 0.14, 'metal');
    } else if (kind === 'minibar'){
      bx(C.woodD, W * 0.70, 0.92, D * 0.52, 0, 0, 0);
      bx(0x24303a, W * 0.58, 0.68, 0.03, 0, 0.10, D * 0.28, 'glass');
      for (let i = 0; i < 3; i++)
        cy(i === 0 ? 0x8a4a2a : i === 1 ? 0x4a6a3a : 0x5a7a9a, 0.035, 0.22,
          -W * 0.16 + i * W * 0.16, 0.18, D * 0.18, 'glass', 8);
      bx(0xb08a4a, 0.03, 0.12, 0.03, W * 0.24, 0.42, D * 0.30, 'metal');
    } else if (kind === 'pipe'){
      const alongX = w >= h;
      const len = (alongX ? W : D) * 0.94;
      batch.add(G.cyl,0xb98c55,'metal',wx,.531,wz,0,0,0,.048,.19,.048,true);
      batch.add(RIG.torusG(.136,.019,6,18),0xb53c2a,'metal',wx,.622,wz,Math.PI/2,0,0,1,1,1,true);
      for(const a of [0,Math.PI/3,-Math.PI/3])trim(0x982e21,.268,.021,.018,0,.622,0,'metal',a);
      batch.add(G.cyl6,0xc79e5c,'metal',wx,.643,wz,0,0,0,.033,.034,.033,true);
      batch.add(G.cyl,0x405761,'metal',wx,.46,wz,0,0,0,.084,.112,.084,true);
      for(const s of [-1,1]){
        const m=s*Math.min(.14,len*.2);
        batch.add(G.cyl,0x435a60,'metal',wx+(alongX?m:0),.34,wz+(alongX?0:m),
          alongX?0:Math.PI/2,0,alongX?Math.PI/2:0,.155,.032,.155,true);
      }
      batch.add(G.cyl, 0x8a7a5a, 'metal',
        wx,.34,wz,alongX?0:Math.PI/2,0,alongX?Math.PI/2:0,.13,len,.13);
      for (const t of [-0.36, 0.36]){
        batch.add(G.cyl, 0x6a5a44, 'metal',
          wx + (alongX ? len * t : 0), 0.34, wz + (alongX ? 0 : len * t),
          alongX?0:Math.PI/2,0,alongX?Math.PI/2:0,.18,.10,.18);
        bx(C.metalD,alongX?.081:.23,.182,alongX?.23:.081,alongX?len*t:0,0,alongX?0:len*t,'metal');
      }
      bx(C.metalD, alongX ? len : 0.10, 0.10, alongX ? 0.10 : len, 0, 0, 0, 'metal');
    } else if (kind === 'telescope'){
      for (let i = 0; i < 3; i++){
        const a = i * Math.PI * 2 / 3;
        batch.add(G.cyl, C.metalD, 'metal', wx + Math.cos(a) * W * 0.22, 0.35,
          wz + Math.sin(a) * W * 0.22, Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25,
          0.035, 0.75, 0.035);
      }
      batch.add(G.cyl, 0x6a7a8a, 'gloss', wx, 0.92, wz, Math.PI / 2.6, 0, 0.2, 0.28, 1.15, 0.28);
      bx(C.metalD, 0.08, 0.30, 0.08, 0, 0.66, 0, 'metal');
    } else {
      /* 未知 kind 的兜底：矮柜 + 台面，不能抛错。 */
      bx(C.woodD, W * 0.78, 0.72, D * 0.70, 0, 0, 0);
      bx(C.woodL, W * 0.84, 0.06, D * 0.76, 0, 0.72, 0);
      bx(shade(C.woodL, 0.8), W * 0.34, 0.05, 0.02, 0, 0.48, D * 0.36);
    }
  }
  return {dedicated,buildOwnFurniture};
}
