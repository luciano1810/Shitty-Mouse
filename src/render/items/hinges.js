function fixtureHinges(kit,CONTACT3,{fridgeSize,cabinetWidth,setBack}){
  const {Bake, C, GEO, PI} = kit;
  const ANIM = new WeakMap();

  function hingePart(build){
    const b = new Bake();
    build(b);
    return b.finish('hinge');
  }
  function addHinges(group, obj, kind, axis, angle, parts){
    const gs = [];
    const {x:cx,z,w,h}=fixtureCenter(obj);
    const cz=z+setBack(obj.kind,h,w);
    for (const p of parts){
      const g = hingePart(p.build);
      /* 铰链位置是相对家具中心的，世界坐标还要加上家具中心 */
      g.position.set(cx + p.x, p.y, cz + p.z);
      g.userData.sign = p.sign === undefined ? 1 : p.sign;
      g.userData.owner = obj;
      group.add(g);
      if(axis==='y' && kind==='door') CONTACT3.hinge(obj,g);
      gs.push(g);
    }
    let k = 0;
    const a = {
      kind, parts:gs,
      set(v){
        k = clamp(v, 0, 1);
        for (const g of gs) g.rotation[axis] = g.userData.sign * angle * k;
      },
      state(){ return k; }
    };
    a.set(0);
    ANIM.set(obj, a);
    return a;
  }
  /* =========================================================
     门轴实例化
     ---------------------------------------------------------
     家具主体已经烘焙成 1 个网格；这里只给“要动的那块”单独建模。
     每扇门的几何以铰链为原点，Group 放在铰链位置，set(k) 只改
     一个欧拉角 —— 没有逐帧重建几何，也没有新材质。
     ========================================================= */
  function addHingedParts(group, o){
    const kind = o.kind;
    const {x,z,w:sw,h:sh}=fixtureCenter(o);

    if(kind==='trash'){
      const r=.30;
      return addHinges(group,o,'lid','x',-110*PI/180,[{x:0,y:.72,z:-r,build(b){
        b.add(GEO.cyl, C.metalD, 'metal', 0, 0, r, 0, 0, 0, r, 0.06, r);
        b.add(GEO.cyl, C.metalL, 'metal', 0, 0.04, r, 0, 0, 0, r - 0.02, 0.04, r - 0.02);
        b.add(GEO.box, C.metalD, 'metal', 0, 0.10, r + r * 0.55, 0, 0, 0, 0.10, 0.05, 0.10);
        /* 手抠位的一道暗暖线：把“这是个能掀的盖子”读出来 */
        b.add(GEO.box, C.hintWarm, 'emit', 0, 0.104, r * 2.05 + 0.004, 0, 0, 0, 0.086, 0.012, 0.006);
      }}]);
    }
    if (kind === 'fridge'){
      const {w,d,H}=fridgeSize(sw,sh);
      const zf = d / 2 + 0.035;
      const loH = H * 0.62 - 0.045;
      const upH = H - (H * 0.62 + 0.02) - 0.02;
      const xH = -w / 2 + 0.02;
      const door = (dh, top) => function(b){
        const dw = w - 0.03;
        b.add(GEO.box, C.metalL, 'gloss', dw / 2, dh / 2, 0, 0, 0, 0, dw, dh, 0.055);
        /* 门内胆：白塑料面 + 一圈深色密封条，开门时才看得见 */
        b.add(GEO.box, C.white, 'rough', dw / 2, dh / 2, -0.032, 0, 0, 0, dw - 0.06, dh - 0.06, 0.012);
        for (const e of [-1, 1]){
          b.add(GEO.box, C.black, 'rough', dw / 2 + e * (dw / 2 - 0.022), dh / 2, -0.038, 0, 0, 0, 0.03, dh - 0.03, 0.015);
          b.add(GEO.box, C.black, 'rough', dw / 2, e < 0 ? 0.022 : dh - 0.022, -0.038, 0, 0, 0, dw - 0.03, 0.03, 0.015);
        }
        /* 竖向把手靠自由端 */
        b.add(GEO.box, C.metal, 'metal', dw-.09, dh * 0.55, 0.055, 0, 0, 0, 0.045, 0.34, 0.045);
        b.add(GEO.box, C.metal, 'metal', dw-.09, dh * 0.55 - 0.19, 0.03, 0, 0, 0, 0.045, 0.05, 0.06);
        b.add(GEO.box, C.metal, 'metal', dw-.09, dh * 0.55 + 0.19, 0.03, 0, 0, 0, 0.045, 0.05, 0.06);
        /* 把手外侧面的一道暗光：可交互件只有一个识别点，不跟着全柜发光 */
        b.add(GEO.box, C.hintWarm, 'emit', dw-.069, dh * 0.55, 0.056, 0, 0, 0, 0.004, 0.30, 0.030);
        /* 门板内缩缝：把门从一整块钢板里读出来 */
        b.add(GEO.box, C.seam, 'rough', dw / 2, dh - 0.045, 0.034, 0, 0, 0, dw - 0.07, 0.010, 0.006);
        b.add(GEO.box, C.seam, 'rough', dw / 2, 0.045, 0.034, 0, 0, 0, dw - 0.07, 0.010, 0.006);
        b.add(GEO.box, C.seam, 'rough', 0.030, dh / 2, 0.034, 0, 0, 0, 0.010, dh - 0.07, 0.006);
        b.add(GEO.box, C.seam, 'rough', dw - 0.030, dh / 2, 0.034, 0, 0, 0, 0.010, dh - 0.07, 0.006);
        if (top){
          /* 冰箱贴 / 便签：跟着门一起转 */
          b.add(GEO.box, C.red, 'rough', dw * 0.62, dh * 0.72, 0.032, 0, 0, 0, 0.07, 0.09, 0.012);
          b.add(GEO.box, C.gold, 'rough', dw * 0.78, dh * 0.80, 0.032, 0, 0, 0, 0.07, 0.09, 0.012);
        } else {
          b.add(GEO.box, C.cream, 'rough', dw * 0.55, dh * 0.45, 0.032, 0, 0, 0, 0.16, 0.20, 0.008);
        }
      };
      addHinges(group, o, 'door', 'y', -100 * PI / 180, [
        { x: xH, y: 0.015, z: zf, sign: 1, build: door(loH, false) },
        { x: xH, y: H * 0.62 + 0.02, z: zf, sign: 1, build: door(upH, true) }
      ]);
      return;
    }

    if (kind === 'cabinet' && sw >= sh){
      const L=cabinetWidth(sw,'cabinet'), D=Math.min(sh-.12,.52), H = 1.86;
      const dh = 0.92 - 0.02;
      const dw = L / 2 - 0.03;
      const zf = D / 2 + 0.02;
      const y0 = H - 0.06 - 0.92;
      const leaf = (side) => function(b){
        const cx = side * dw / 2;
        // 玻璃嵌在榫接门框内，柜内物品在关门时也可见。把手和框料绕同一铰链转动。
        for(const end of [-1,1]){
          b.add(GEO.box,C.woodL,'wood',cx+end*(dw/2-.04),dh/2,0,0,0,0,.08,dh,.035);
          b.add(GEO.box,C.woodL,'wood',cx,dh/2+end*(dh/2-.048),0,0,0,0,dw-.16,.096,.035);
        }
        b.add(GEO.box,C.wood,'wood',cx,dh*.53,0,0,0,0,dw-.16,.024,.031);
        b.add(GEO.box,C.glass,'glass',cx,dh/2,0,0,0,0,dw-.16,dh-.19,.007);
        /* 把手在内侧边缘 */
        b.add(GEO.box, C.gold, 'metal', side * (dw - 0.07), dh / 2, 0.045, 0, 0, 0, 0.03, 0.18, 0.03);
        /* 把手高光 + 两扇门合拢处的细缝 */
        b.add(GEO.box, C.hintWarm, 'emit', side * (dw - 0.07), dh / 2, 0.061, 0, 0, 0, 0.026, 0.15, 0.004);
        b.add(GEO.box, C.seam, 'rough', side * (dw - 0.008), dh / 2, 0.020, 0, 0, 0, 0.016, dh - 0.02, 0.006);
      };
      addHinges(group, o, 'door', 'y', -95 * PI / 180, [
        { x: -L / 2 + 0.01, y: y0, z: zf, sign: 1,  build: leaf(1) },
        { x:  L / 2 - 0.01, y: y0, z: zf, sign: -1, build: leaf(-1) }
      ]);
      return;
    }

    if (kind === 'wardrobe' && sw >= sh){
      const L=cabinetWidth(sw,'wardrobe'), D=Math.min(sh-.12,.62);
      const dh = 1.95;
      const dw = L / 2 - 0.03;
      const zf = D / 2 + 0.03;
      const leaf = (side, mirror) => function(b){
        const cx = side * dw / 2;
        b.add(GEO.box, C.wood, 'rough', cx, dh / 2, 0, 0, 0, 0, dw, dh, 0.04);
        b.add(GEO.box, C.woodL, 'rough', cx, dh / 2, 0.024, 0, 0, 0, dw - 0.12, dh - 0.14, 0.012);
        if (mirror){
          b.add(GEO.box, C.glass, 'glass', cx, dh * 0.58, 0.036, 0, 0, 0, dw - 0.20, dh * 0.72, 0.012);
        }
        b.add(GEO.box, C.gold, 'metal', side * (dw - 0.09), dh * 0.52, 0.05, 0, 0, 0, 0.03, 0.22, 0.03);
        /* 把手高光 + 门缝 */
        b.add(GEO.box, C.hintWarm, 'emit', side * (dw - 0.09), dh * 0.52, 0.066, 0, 0, 0, 0.026, 0.19, 0.004);
        b.add(GEO.box, C.seam, 'rough', side * (dw - 0.008), dh / 2, 0.028, 0, 0, 0, 0.016, dh - 0.03, 0.006);
      };
      addHinges(group, o, 'door', 'y', -85 * PI / 180, [
        { x: -L / 2 + 0.01, y: 0.05, z: zf, sign: 1,  build: leaf(1, false) },
        { x:  L / 2 - 0.01, y: 0.05, z: zf, sign: -1, build: leaf(-1, true) }
      ]);
      return;
    }

    if (kind === 'trunk' || kind === 'atticChest'){
      const w=Math.min(1.01,sw-.16),d=Math.min(.558,sh-.14),H=.54;
      addHinges(group, o, 'lid', 'x', -105 * PI / 180, [{
        x: 0, y: H + 0.01, z: -d / 2, sign: 1,
        build(b){
          b.add(GEO.box, C.woodD, 'rough', 0, 0.05, d / 2, 0, 0, 0, w + 0.02, 0.10, d + 0.02);
          b.add(GEO.box, C.woodL, 'rough', 0, 0.115, d / 2 - d * 0.12, -0.22, 0, 0, w - 0.06, 0.06, d - 0.02);
          for (const s of [-1, 1]){
            b.add(GEO.box, C.metalD, 'metal', s * (w / 2 - 0.10), 0.11, d / 2, 0, 0, 0, 0.05, 0.02, d + 0.02);
          }
          /* 旧锁扣跟着盖翻 */
          b.add(GEO.box, C.gold, 'metal', 0, -0.02, d + 0.005, 0, 0, 0, 0.12, 0.14, 0.03);
          /* 盖沿的细缝：盖合上时也能看出这条是活的 */
          b.add(GEO.box, C.seam, 'rough', 0, 0.002, d + 0.016, 0, 0, 0, w - 0.02, 0.012, 0.008);
          b.add(GEO.box, C.hintWarm, 'emit', 0, 0.034, d + 0.024, 0, 0, 0, 0.075, 0.010, 0.006);
        }
      }]);
      return;
    }

    if (kind === 'bin'){
      const r=.188;
      addHinges(group, o, 'lid', 'x', -100 * PI / 180, [{
        x:0,y:.559,z:-r,sign:1,
        build(b){
          b.add(GEO.cyl, C.metal, 'metal', 0, 0, r, 0, 0, 0, r + 0.02, 0.05, r + 0.02);
          b.add(GEO.cyl, C.metalD, 'metal', 0, 0.045, r, 0, 0, 0, r - 0.04, 0.02, r - 0.04);
          b.add(GEO.box, C.metal, 'metal', 0, 0.05, r, 0, 0, 0, r * 1.2, 0.05, 0.06);
          /* 抠手位暗光：室内垃圾桶也只点这一小段 */
          b.add(GEO.box, C.hintWarm, 'emit', 0, 0.052, r + 0.031, 0, 0, 0, r * 1.0, 0.010, 0.005);
        }
      }]);
      return;
    }

    if(kind==='shelf'){
      const L=Math.max(sw,sh)-.12,along=sw>=sh,{slot,at}=shelfSlots(L);
      const t=at(slot);
      const g=marketModel(o)?MarketModels.mesh('berry'):hingePart(function(b){
        b.add(GEO.box,C.cream,'rough',0,0,0,0,0,0,.171,.19,.154);
        b.add(GEO.box,C.red,'rough',0,.106,.003,0,0,0,.154,.024,.141);
        b.add(GEO.box,0x538779,'rough',0,.01,.078,0,0,0,.103,.06,.005);
      });
      g.userData.owner=o;
      g.rotation.y=along?0:PI/2;
      group.add(g);
      g.position.set(x+(along?t:.115),.94,z+(along?.115:t));
      drawer(o,[g],(rise,out)=>{
        g.position.y+=rise;
        if(along)g.position.z+=out;
        else g.position.x+=out;
      });
    }
  }
  function drawer(o,parts,move){
    let k=0;
    ANIM.set(o,{
      kind:'drawer',parts,state:()=>k,
      set(v){
        const next=clamp(v,0,1),delta=next-k;
        if(!delta||o.broken)return;
        k=next;
        move(.039*delta,.354*delta);
      }
    });
  }
  function bindDrawer(o){
    const f=o.fragments.find(a=>a.geometry?.name==='berry');
    if(!f)return;
    // 按实例自身的上方、前方移动。旋转、翻面、受损倾斜后仍沿货架抽出。
    drawer(o,[],(rise,out)=>{
      const m=fragmentBuffer(f);
      for(let i=0;i<3;i++)m[12+i]+=m[4+i]*rise+m[8+i]*out;
      if(!f.held)f.attr.needsUpdate=true;
    });
  }
  function hide(o){
    const anim=ANIM.get(o);
    if(anim)for(const g of anim.parts)g.visible=false;
  }
  return {addHingedParts,bindDrawer,hide,anim:o=>ANIM.get(o)};
}
