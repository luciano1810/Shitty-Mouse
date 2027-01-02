function fixtureHinges(kit,CONTACT3,{fridgeSize,cabinetSize,setBack}){
  const {Bake, C, GEO, PI} = kit;
  const ANIM = new WeakMap(),jointOf=new WeakMap();

  function hingePart(build){
    const b = new Bake();
    build(b);
    return b.finish('hinge');
  }
  // 同一扇门的玻璃、框和把手共用进度。省略门号仍可整柜播放翻找动画。
  function articulation(count,apply){
    const values=new Array(count).fill(0);
    return {
      state(index){return index==null?Math.max(...values):values[index];},
      set(v,index){
        const next=clamp(v,0,1);
        for(let i=0;i<count;i++){
          if((index!=null&&i!==index)||values[i]===next)continue;
          apply(i,next,next-values[i]);
          values[i]=next;
        }
      }
    };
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
      // Every material of an articulated part is baked around that pivot.
      // Room instances reuse the geometry, never the template's animation.
      const joint={kind,index:gs.length,angle:g.userData.sign*angle,axis};
      g.traverse(m=>{if(m.isMesh)jointOf.set(m.geometry,joint);});
      group.add(g);
      if(axis==='y' && kind==='door') CONTACT3.hinge(obj,g,joint,
        owner=>joint.angle*(ANIM.get(owner)?.state(joint.index)??0));
      gs.push(g);
    }
    const a={kind,parts:gs,...articulation(gs.length,(i,v)=>{
      gs[i].rotation[axis]=gs[i].userData.sign*angle*v;
    })};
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
  // 盖板与底座共用物主。复用室内模板时查询当前实例的开合状态。
  const lidClosed=o=>(ANIM.get(o)?.state()??0)<.04;
  function lid(o,x,z,w,d,low,high,disc=false){
    const part=CONTACT3.record(o,x,z,w,d,low,high,0,disc);
    if(part)part.closedLid=lidClosed;
  }
  function addHingedParts(group, o){
    const kind = o.kind;
    const {x,z,w:sw,h:sh}=fixtureCenter(o);

    if(kind==='trash'){
      const r=.30;
      lid(o,x,z,r*2,r*2,.69,.78,true);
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
      const pull=FORM3.tube([[-.184,.026],[-.181,.048],[-.166,.063],[-.14,.067],
        [.14,.067],[.166,.063],[.181,.048],[.184,.026]].map(([v,u])=>new THREE.Vector3(0,v,u)),.011,9);
      const door = (dh, top) => function(b){
        const dw = w - 0.03;
        b.add(FORM3.bevel(dw,dh,.055,.019),C.metalL,'gloss',dw/2,dh/2,0);
        b.add(FORM3.bevel(dw-.028,dh-.036,.013,.006),0xd4e2dc,'gloss',dw/2,dh/2,.025);
        /* 门内胆：白塑料面 + 一圈深色密封条，开门时才看得见 */
        b.add(GEO.box, C.white, 'rough', dw / 2, dh / 2, -0.032, 0, 0, 0, dw - 0.06, dh - 0.06, 0.012);
        for (const e of [-1, 1]){
          b.add(GEO.box, C.black, 'rough', dw / 2 + e * (dw / 2 - 0.022), dh / 2, -0.038, 0, 0, 0, 0.03, dh - 0.03, 0.015);
          b.add(GEO.box, C.black, 'rough', dw / 2, e < 0 ? 0.022 : dh - 0.022, -0.038, 0, 0, 0, dw - 0.03, 0.03, 0.015);
        }
        // 门皮、密封条、拉手和小物都随原双铰链运动，保留原铰链包围范围。
        const rail=dh*.55;
        b.add(pull,C.metalL,'metal',dw-.09,rail,0);
        for(const s of [-1,1]){
          b.add(GEO.box,0x657779,'metal',dw-.09,rail+.181*s,.036,0,0,0,.046,.034,.022);
          b.add(GEO.box,0x9badab,'metal',.025,dh/2+s*(dh*.5-.052),-.026,0,0,0,.045,.083,.033);
        }
        b.add(GEO.box,C.hintWarm,'emit',dw-.081,rail,.072,0,0,0,.004,.259,.005);
        if(top){
          b.add(FORM3.bevel(.179,.105,.017,.007),0x365667,'gloss',dw*.215,dh*.745,.038);
          for(let j=0;j<3;j++)b.add(GEO.box,j===1?C.cold:0x64918f,'emit',dw*.215+(j-1)*.044,
            dh*.745,.047,0,0,0,.026,j===1?.036:.011,.003);
          for(const [i,tint] of [0xb95546,C.gold].entries()){
            const x=dw*(.544+i*.136),y=dh*(.629+i*.134);
            b.add(FORM3.bevel(.068,.078,.013,.006),tint,'plastic',x,y,.037,0,0,.16-i*.25);
            b.add(GEO.box,0xf2dda3,'matte',x,y,.044,0,0,.16-i*.25,.042,.013,.004);
          }
        }else{
          const x=dw*.457,y=dh*.678;
          b.add(GEO.box,0xebd9ad,'rough',x,y,.035,0,0,.068,.146,.197,.009);
          for(let i=0;i<4;i++)b.add(GEO.box,0x927d66,'matte',x+(i-1.5)*.0019,y+.037-.023*i,.041,
            0,0,.068,i===3?.052:.094,.005,.004);
          b.add(GEO.cyl,0x458779,'gloss',x-.004,y+.082,.047,PI/2,0,0,.022,.014,.022);
        }
      };
      addHinges(group, o, 'door', 'y', -100 * PI / 180, [
        { x: xH, y: 0.015, z: zf, sign: 1, build: door(loH, false) },
        { x: xH, y: H * 0.62 + 0.02, z: zf, sign: 1, build: door(upH, true) }
      ]);
      return;
    }

    if (kind === 'cabinet' && sw >= sh){
      const {L,D,H}=cabinetSize(sw,sh,kind);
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
      const {L,D}=cabinetSize(sw,sh,kind);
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
      lid(o,x,z,w+.02,d+.02,H+.01,H+.136);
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
      lid(o,x,z,2*(r+.02),2*(r+.02),.534,.614,true);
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
      g.traverse(m=>{if(m.isMesh)jointOf.set(m.geometry,{kind:'drawer',index:0});});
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
  const mat=new THREE.Matrix4(),turn=new THREE.Matrix4();
  function bindRoom(o){
    const moving=o.fragments.filter(a=>jointOf.has(a.geometry));
    if(!moving.length)return;
    const groups=[];
    for(const f of moving){
      const i=jointOf.get(f.geometry).index;
      (groups[i]??=[]).push(f);
    }
    const kind=jointOf.get(moving[0].geometry).kind;
    let empty=false;
    const motion=articulation(groups.length,(i,v,delta)=>{
      const group=groups[i],joint=jointOf.get(group[0].geometry);
      if(joint.kind==='drawer')turn.makeTranslation(0,.039*delta,.354*delta);
      else if(joint.axis==='y')turn.makeRotationY(joint.angle*delta);
      else turn.makeRotationX(joint.angle*delta);
      for(const f of group){
        // 在局部坐标转动，并保留受损形变所用的原始姿态。
        const dst=fragmentBuffer(f);
        mat.fromArray(dst).multiply(turn).toArray(dst);
        if(f.orig)mat.fromArray(f.orig).multiply(turn).toArray(f.orig);
        if(!f.held)f.attr.needsUpdate=true;
      }
    });
    ANIM.set(o,{kind,parts:[],state:motion.state,
      take(){
        if(kind!=='drawer'||empty)return;
        empty=true;
        for(const f of moving){
          fragmentBuffer(f).fill(0);
          f.orig?.fill(0);
          if(!f.held)f.attr.needsUpdate=true;
        }
      },
      set(v,index){if(!o.broken&&!empty)motion.set(v,index);}
    });
  }
  function hide(o){
    const anim=ANIM.get(o);
    if(anim)for(const g of anim.parts)g.visible=false;
  }
  return {addHingedParts,bindRoom,hide,anim:o=>ANIM.get(o)};
}
