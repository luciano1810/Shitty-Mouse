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

    if(NEWBAY_WORKBENCH.has(o.bayKey))return workbench(o,bx,cy);
    if(kind==='ivStand'){
      cy(0x516568,.28,.07,0,0,0);cy(0x9cb8bd,.028,1.85,0,.04,0);
      bx(0x80999f,.49,.04,.04,0,1.86,0);bx(0xbbe1e6,.23,.38,.13,.16,1.48,0);
      bx(0xf5fbec,.17,.14,.02,.16,1.59,.07);cy(0x58a6b7,.012,.83,.16,.65,0);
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
      bx(0xfff6dc,W-.5,1.9,.045,0,.37,-.145);
      for(const sign of [-1,1])bx(0x802936,.21,2.52,.42,sign*(W/2-.11),0,0);
    }else if(kind==='cinemaBank'){
      const rise=.1+.12*(o.tier||0);
      bx(0x383346,W,rise,D,0,0,0);
      for(let i=0;i<w;i++){
        const x=i-(w-1)/2;
        bx(0x582b39,.76,.28,.65,x,rise,0);
        bx(0xc53f42,.76,.16,.62,x,rise+.28,.07);
        bx(0x982d3e,.77,.79,.18,x,rise+.21,-.3);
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
      // 显示器底座、窗口、键盘和鼠标。
      bx(0x303944,.25,.018,.17,0,.765,-f*.14);
      bx(0x303944,.05,.25,.05,0,.78,-f*.17);
      bx(0x172432,.59,.35,.04,0,.94,-f*.15);
      bx(0x294966,.55,.31,.008,0,.96,-f*.126);
      for(let i=0;i<5;i++)bx(i===0?0x79d8d2:0xa3c5dc,.31-i*.032,.012,.006,
        -.065,1.204-i*.044,-f*.12,'emit');
      bx(0x323a40,.39,.024,.14,0,.765,f*.17);
      bx(0x465868,.066,.033,.095,.29,.765,f*.17);
      if(w>1){
        bx(0x586775,.39,.65,.55,.58,.04,0,'metal');
        for(let i=0;i<3;i++)bx(0xbac6c8,.14,.025,.03,.58,.19+i*.2,f*.28,'metal');
        cy(0xe8ded1,.047,.105,-.55,.765,.08);
      }
    } else if(kind==='files'){
      bx(0x546474,W,.075,.46,0,0,0,'metal');
      bx(0x435869,W,1.79,.04,0,.075,-o.front*.2);
      for(const side of [-1,1])bx(0x718493,.035,1.79,.46,side*(W/2-.02),.075,0,'metal');
      for(let i=0;i<5;i++){
        const y=.075+i*.44;
        bx(0x98a7ad,W,.03,.46,0,y,0,'metal');
        if(i===4)break;
        for(let j=0;j<8;j++){
          const x=-.33+j*.09;
          bx([0x295575,0xa96545,0x396d72][(i+j+o.seed)%3],.082,.348,.31,x,y+.03,0);
          bx(0xe6deb8,.056,.093,.01,x,y+.226,o.front*.157);
        }
      }
    } else if (kind === 'meeting'){
      bx(C.woodL, W * 0.92, 0.08, D * 0.70, 0, 0.72, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.08, 0.72, 0.08, sx * W * 0.38, 0, sz * D * 0.26, 'metal');
      bx(0xd8d0c0, 0.26, 0.02, 0.20, -W * 0.18, 0.80, 0);
      bx(0xd8d0c0, 0.24, 0.02, 0.18, W * 0.15, 0.80, 0.04);
      cy(0xd8d0c0, 0.05, 0.08, 0, 0.80, -D * 0.20, 'rough', 8);
    } else if (kind === 'reception'){
      bx(C.woodD, W * 0.90, 0.98, D * 0.55, 0, 0, D * 0.12);
      bx(C.woodL, W * 0.96, 0.07, D * 0.62, 0, 0.98, D * 0.12);
      bx(0xb08a4a, W * 0.90, 0.05, 0.04, 0, 0.72, D * 0.42, 'metal');
      bx(0x1a1c20, W * 0.24, 0.30, 0.05, -W * 0.18, 1.05, D * 0.05);
      bx(0x59e0c0, W * 0.19, 0.23, 0.01, -W * 0.18, 1.08, D * 0.03, 'emit');
      bx(0xd8d0c0, W * 0.16, 0.02, 0.12, W * 0.20, 1.00, D * 0.10);
    } else if (kind === 'luggage'){
      bx(0x8a3a32, W * 0.58, 0.32, D * 0.42, 0, 0.06, 0, 'gloss');
      bx(0x6a2a24, W * 0.54, 0.04, D * 0.38, 0, 0.38, 0, 'gloss');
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
