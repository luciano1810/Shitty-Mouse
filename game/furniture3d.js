/* =========================================================
   furniture3d —— 室内家具 / 商超货架
   ---------------------------------------------------------
   接口（见 CONTRACT.md 6.3）：
     F3.furnitureMesh(kind, w, h, opts) -> THREE.Object3D
     F3.buildInterior(scene, floor)     -> THREE.Group
     F3.update(dt)

   约定：
     · 脚底 y=0；二层由 game3d 把整个组抬到 3.20，这里不自己抬。
     · 遍历 MAP[floor].objs，只建家具种类；街道道具由 P3 负责。
     · 与 P3 共用顶点色烘焙器：所有家具合并成 5 个大网格，
       几百件家具也只有 5~7 个 draw call。
   ========================================================= */

const F3 = (function(){
  'use strict';

  const api = {};
  api.groups = {};
  const PI = Math.PI;

  const PK = (typeof P3 !== 'undefined' && P3.kit) ? P3.kit : null;
  if (!PK){
    console.error('furniture3d 需要先加载 props3d.js');
  }
  const Bake = PK && PK.Bake;
  const Kit  = PK && PK.Kit;
  const C    = PK ? PK.C : {};
  const GEO  = PK ? PK.GEO : {};
  const dim  = (PK && PK.dim) ? PK.dim : function(h){ return h; };

  /* 家具种类清单（也用于 P3 跳过重复建造） */
  const FURN = {};

  /* =========================================================
     可动门 / 盖 / 抽拉商品
     ---------------------------------------------------------
     为什么单独成 Group：门要绕铰链转，不能和柜体烘焙在一起。
     每个可动件只占 1 个 mesh（同材质通道合并），关着时与静态
     模型一致；家具最多两扇门，draw call 预算 ≤ 2 个可动件。
     用 WeakMap 按 MAP[floor].objs 的条目查表，多层各自命中。
     ========================================================= */
  const ANIM = new WeakMap();

  /* =========================================================
     管道口的风动贴片
     ---------------------------------------------------------
     管道口能把人吹上二楼，所以口子上挂一片贴片，空气一动它就抖。
     每片只有 1 个四边形 + 共享材质，抖动只改 rotation，
     不新建几何、不产生新材质。
     ========================================================= */
  const FLAPS = [];
  let flapGeo = null;
  const flapMat = new THREE.MeshStandardMaterial({
    color: 0xa89b7e, roughness: 0.95, metalness: 0.0, side: THREE.DoubleSide
  });
  window.SURFACE3?.apply(flapMat,'cloth',true);

  function addPipeFlap(group, o){
    if(o.floor===1){
      for(const side of [-1,1]){
        const mesh=hingePart(b=>{
          for(let i=-4;i<=4;i++)
            b.add(GEO.box,C.metal,'metal',0,.01,i*.094,0,0,0,.432,.022,.053);
          for(const t of [-1,1])
            b.add(GEO.box,C.metalD,'metal',.195*t,.017,0,0,0,0,.031,.03,.863);
          b.add(GEO.box,C.gold,'metal',-.195*side,.037,0,0,0,0,.034,.01,.12);
        });
        mesh.userData.owner=o;
        mesh.position.set(o.x+.5+side*.218,0,o.y+.5);
        group.add(mesh);
        FLAPS.push({mesh,side,o});
      }
      return;
    }
    if (!flapGeo){
      flapGeo = new THREE.PlaneGeometry(0.21, 0.15, 1, 1);
      flapGeo.__keep = flapMat.__keep = true;
      flapGeo.translate(0.105, -0.075, 0);     // 以左上角为铰链
    }
    const sw = Number(o.w) > 0 ? Number(o.w) : 1;
    const sh = Number(o.h) > 0 ? Number(o.h) : 1;
    const m = new THREE.Mesh(flapGeo, flapMat);
    m.userData.owner = o;
    m.position.set((Number(o.x) || 0) + sw / 2 + 0.158, 1.3, (Number(o.y) || 0) + sh / 2+.47);
    m.rotation.y = -0.55;
    m.rotation.z = -0.20;
    m.castShadow = false;
    m.receiveShadow = false;
    group.add(m);
    FLAPS.push({ mesh: m, ph: FLAPS.length * 1.9 });
  }

  function clamp3(v, a, b){
    v = Number(v);
    if (!isFinite(v)) v = a;
    return v < a ? a : (v > b ? b : v);
  }

  function hingePart(build){
    const b = new Bake();
    b.origin(0, 0, 0);
    build(b);
    return b.finish('hinge');
  }

  // 靠墙的电器、柜体和铰链必须使用完全相同的外宽、进深与背墙偏移。
  function fridgeSize(w,h){return {w:Math.min(.925,w-.135),d:Math.min(.746,h-.192),H:1.88};}
  function cabinetWidth(l,kind){return Math.min(l-.14,kind==='wardrobe'?1.85:1.56);}
  function setBack(kind,h,w){
    if (w<h && kind!=='fridge')return 0;
    const d=kind==='fridge'?fridgeSize(1,h).d:kind==='wardrobe' ? .62 : kind==='cabinet' ? .52 : null;
    return d==null?0:Math.min(0,(d-h)*.5+.07);
  }
  function addHinges(group, obj, kind, axis, angle, parts){
    const gs = [];
    const sw = Number(obj.w) > 0 ? Number(obj.w) : 1;
    const sh = Number(obj.h) > 0 ? Number(obj.h) : 1;
    const cx = (Number(obj.x) || 0) + sw / 2;
    const cz = (Number(obj.y) || 0) + sh / 2 + setBack(obj.kind,sh,sw);
    for (const p of parts){
      const g = hingePart(p.build);
      /* 铰链位置是相对家具中心的，世界坐标还要加上家具中心 */
      g.position.set(cx + p.x, p.y, cz + p.z);
      g.userData.sign = p.sign === undefined ? 1 : p.sign;
      g.userData.owner = obj;
      group.add(g);
      if(axis==='y' && kind==='door') window.CONTACT3?.hinge(obj,g);
      gs.push(g);
      if (group.userData.hinges) group.userData.hinges.push({ o: obj, g: g });
    }
    let k = 0;
    const a = {
      kind: kind,
      set(v){
        k = clamp3(v, 0, 1);
        for (const g of gs) g.rotation[axis] = g.userData.sign * angle * k;
      },
      state(){ return k; }
    };
    a.set(0);
    ANIM.set(obj, a);
    return a;
  }

  /* =========================================================
     床 / 卧室
     ========================================================= */
  // 格子是预留空间。使用实际床垫宽度，床头朝长轴负方向，床尾留出通道。
  function bedSize(w,h){
    const l=Math.max(w,h),s=Math.min(w,h);
    const L=Math.min(2.17,l-.18),D=Math.min(s>=2?1.68:.90,s-.115);
    const t=Math.min(0,(L-l)*.5+.127);
    return {L,D,t,x:w>=h?t:0,z:w>=h?0:t,yaw:w>=h?-PI/2:PI};
  }
  function bunkSize(w,h){
    return {L:Math.min(2.18,Math.max(w,h)-.16),D:Math.min(1.02,Math.min(w,h)-.13),
      x:0,z:0,yaw:w>=h?-PI/2:PI};
  }
  // 以本次加载的家具表为准。换层回来会重建家具，不能保留旧模型的引用。
  const bedsByFloor=new WeakMap();
  function usableBed(o){
    return !o.broken && !o.thrown && !o.destroyed && !o.toppled && !o.collapsed &&
      (!window.CONTACT3 || CONTACT3.active(o));
  }
  api.restPlace=function(owner,floor=owner.floor||0){
    const list=MAP[floor]?.objs;
    if(!list)return null;
    let beds=bedsByFloor.get(list);
    if(!beds)bedsByFloor.set(list,beds=new WeakMap());
    const saved=beds.get(owner);
    if(saved && list[saved.index]===saved.ref && usableBed(saved.ref))return saved;
    const home=owner.home||owner,box=!G.inBuilding && owner.box;
    const hx=home.x/TILE,hz=home.y/TILE;
    let nearest=null,dist=Infinity;
    for(let index=0;index<list.length;index++){
      const o=list[index];
      if((o.kind!=='bed' && o.kind!=='bunk') || !usableBed(o))continue;
      // 老城整片街区共用一张图。只在自家选床，起床点可能隔着几格家具。
      if(box && (o.x<box.x0 || o.y<box.y0 || o.x+o.w>box.x1+1 || o.y+o.h>box.y1+1))continue;
      const bunk=o.kind==='bunk',alongX=o.w>=o.h;
      const e=bunk?bunkSize(o.w,o.h):bedSize(o.w,o.h);
      if(e.L<1.7)continue;
      // CI3 mirrors beds that rest against the east wall. The pillow
      // offset and the sleeper's heading use the exact model transform.
      const facing=o.flip?-1:1;
      const x=(o.centerX??o.x+o.w/2)+facing*e.x,z=(o.centerZ??o.y+o.h/2)+facing*e.z;
      const d=(x-hx)**2+(z-hz)**2;
      if(nearest && (nearest.bunk!==bunk?bunk:d>=dist))continue;
      // 双人床选靠起床点一侧的枕头。短床稍向床头挪，脚仍在床垫内。
      const across=e.D>1.26?e.D*.25*((alongX?hz-z:hx-x)<0?-1:1):0;
      const head=facing*Math.max(0,.96-e.L/2);
      nearest={ref:o,index,bunk,x:x+(alongX?-head:across),z:z+(alongX?across:-head),
        y:bunk?.49:.50,yaw:e.yaw+(o.flip?PI:0),length:e.L};
      dist=d;
    }
    if(nearest)beds.set(owner,nearest);
    return nearest;
  };
  function shadowAlong(K,w,d,t=0,z=0){
    if(K.alongX)K.shadow(w,d,t,z);else K.shadow(d,w,z,t);
  }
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
    K.lbox(.058,D-.116,.426,0x866858,head+.04,0,.687,soft);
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
    for(const e of [-1,1])K.lbox(.012,D-.065,.004,C.cream,t+L*(.355+.052*e),0,.602);
  };

  FURN.bunk = function(K){
    const {L,D}=bunkSize(K.w,K.h);
    const H = 1.78;
    shadowAlong(K,L*1.15,D*1.22);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      K.lbox(0.10, 0.10, H, C.metalD, sx * (L / 2 - .06), sz * (D / 2 - .06), H / 2, { fin: 'metal' });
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
    const L=cabinetWidth(K.L,'wardrobe'), D=Math.min(K.S-.12,.62), H = 2.02;
    if (!K.alongX){
      /* 数据里没有竖着摆的衣柜；真遇到就退回整块柜体，别做半截 */
      K.lbox(L, D, H, C.wood, 0, 0, H / 2);
      K.lbox(L, 0.03, H - 0.22, C.woodD, 0, D / 2 + 0.01, H / 2);
      K.lbox(L, D, 0.08, C.woodD, 0, 0, 0.04);
      return;
    }
    /* 外壳：背板 + 两侧 + 顶底，前面留给两扇可动门 */
    K.box(L, H, 0.06, C.woodD, 0, H / 2, -D / 2 + 0.03);
    K.box(0.06, H, D, C.wood, -L / 2 + 0.03, H / 2, 0);
    K.box(0.06, H, D, C.wood,  L / 2 - 0.03, H / 2, 0);
    K.box(L, 0.07, D, C.woodD, 0, H - 0.035, 0);
    K.box(L, 0.08, D, C.woodD, 0, 0.04, 0);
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
    for(const y of [.232,.425]){
      K.lbox(L-.045,.026,.178,C.wood,0,D/2-.003,y);
      K.lbox(.093,.024,.014,C.gold,0,D/2+.021,y+.026,{fin:'metal'});
    }
  };

  // Store the luminous part in the same coordinate frame as the baked vertices.
  const emitters=new WeakMap();
  function emitter(K,x,y,z,col,power,reach,beam=0){
    emitters.set(K.o,{x:K.b.ox+x,y:K.b.oy+y,z:K.b.oz+z,col,power,reach,beam});
  }
  api.emitter=o=>emitters.get(o);
  api.placeEmitter=(o,template,x,z)=>{
    const a=emitters.get(template),sign=o.flip?-1:1;
    if(a)emitters.set(o,{...a,x:x+sign*a.x,z:z+sign*a.z});
    else emitters.delete(o);
  };
  function lampShade(K,x,y,z){
    emitter(K,x,y+.227,z,0xffbf77,.73,3.8,1.38);
    K.cyl(.096,.017,C.metalD,x,y+.009,z,{fin:'metal'});
    K.cyl(.01,.284,C.metalL,x,y+.157,z,{fin:'metal'});
    K.cyl(.024,.055,C.metalD,x,y+.284,z,{fin:'metal'});
    K.form(FORM3.loft('y',[[.237,.135,.135],[.245,.137,.137],[.392,.081,.081],[.399,.08,.08]],
      18),0xd4af7e,x,y,z,'cloth');
    K.cyl(.127,.005,0xffdba4,x,y+.235,z,{fin:'emit'});
    K.cyl(.079,.006,0xb68246,x,y+.401,z,{fin:'metal'});
  }
  function book(K,t,z,y,w,d,h,color,angle){
    for(const s of [-1,1])K.lbox(w,d,.005,color,t,z,y+(s<0?.0025:h-.0025),{ry:angle,fin:'cloth'});
    K.lbox(w-.006,d-.007,h-.009,0xe3d2b3,t,z,y+h*.5,{ry:angle,fin:'matte'});
  }
  FURN.desk = function(K){
    const L=Math.min(K.L-.14,1.82),D=Math.min(K.S-.12,.665),H=.756;
    shadowAlong(K,L*1.18,D*1.35);
    K.lbox(L,D,.039,C.woodL,0,0,H-.0195);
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
    for(let i=0;i<5;i++)K.lbox(.384,.019,.006,C.black,mon,back+.42+i*.024,H+.019);
  };

  function chair(K,t,off,side){
    const h=.45;
    K.lbox(.46,.445,.039,C.wood,t,off,h-.019);
    K.lbox(.432,.402,.041,0x92715b,t,off-.013*side,h+.014,{soft:true});
    for(const s of [-1,1]){
      K.lbox(.039,.039,.425,C.woodD,t+s*.183,off-side*.179,.2125);
      K.lbox(.041,.041,.859,C.woodD,t+s*.183,off+side*.188,.43);
      K.lbox(.029,.374,.061,C.wood,t+s*.182,off,.403);
    }
    for(const u of [-.1,0,.1])K.lbox(.033,.024,.281,C.wood,t+u,off+side*.191,.642);
    K.lbox(.456,.05,.106,C.woodL,t,off+side*.194,.828);
    shadowAlong(K,.64,.56,t,off);
  }
  FURN.chair = function(K){chair(K,0,0,-1);};

  FURN.stool = function(K){
    const r = Math.min(K.w, K.h) * 0.26;
    K.cyl(r, 0.05, C.woodL, 0, 0.55, 0, { seg: 10 });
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

  function mug(K,t,z,h){
    const x=K.alongX?t:z,a=K.alongX?z:t;
    const cup=FORM3.loft('y',[[0,.037,.037],[.009,.046,.046],[.102,.049,.049],
      [.106,.047,.047],[.103,.043,.043],[.011,.042,.042]],16);
    K.form(cup,C.cream,x,h,a,'gloss');
    K.cyl(.043,.003,0x452617,x,h+.088,a,{fin:'gloss'});
    const arc=[new THREE.Vector3(.042,.088,0),new THREE.Vector3(.068,.087,0),
      new THREE.Vector3(.076,.071,0),new THREE.Vector3(.073,.048,0),new THREE.Vector3(.046,.025,0)];
    K.form(FORM3.tube(arc,.007,7),C.cream,x,h,a,'gloss');
  }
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
    const L=Math.min(dine?1.91:1.66,K.L-.124),H=.756;
    const both=dine&&K.S>=2,D=Math.min(.9,K.S-(both?.84:.15));
    K.lbox(L,D,.051,C.woodL,0,0,H-.0255);
    for(const sx of [-1,1]){
      K.lbox(L-.16,.032,.069,C.wood,0,sx*(D/2-.068),H-.082);
      K.lbox(.032,D-.166,.069,C.wood,sx*(L/2-.068),0,H-.082);
      for(const sz of [-1,1]){
        const a=sx*(L/2-.074),b=sz*(D/2-.074);
        K.lbox(.061,.061,H-.048,C.woodD,a,b,(H-.048)/2);
        shadowAlong(K,.214,.22,a,b);
      }
    }
    const place=FORM3.loft('y',[[0,.072,.072],[.004,.084,.084],[.021,.126,.126],
      [.027,.122,.122],[.009,.082,.082]],18);
    for(const s of [-1,1]){
      const a=s*L*.214,b=(dine?.19:.09)*s;
      K.lbox(.318,.278,.003,s<0?0x865045:0x7a4340,a,b,H+.0015);
      K.form(place,C.cream,K.alongX?a:b,H+.003,K.alongX?b:a,'gloss');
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

  /* =========================================================
     地面 / 软装
     ========================================================= */
  FURN.rug = function(K){
    const w = K.w - 0.08, d = K.h - 0.08;
    const weave={fin:'cloth'};
    /* 毯底压边：一圈深木色把地毯从木地板上“切”出来，
       否则两个色块亮度太近，远看就是一块地板 */
    K.box(w + 0.10, 0.010, d + 0.10, C.woodD, 0, 0.005, 0, weave);
    K.box(w, 0.016, d, K.o.color || C.clothR, 0, 0.014, 0, weave);
    K.box(w - 0.18, 0.006, d - 0.18, K.o.inner || C.clothD, 0, 0.024, 0, weave);
    if (w > 1.8){
      K.box(w - 0.42, 0.004, d - 0.42, C.cream, 0, 0.029, 0, weave);
      K.box(w - 0.58, 0.002, d - 0.58, K.o.inner || C.clothR, 0, 0.032, 0, weave);
    }
    if (K.L > 3){
      /* 长条地毯：几条横向纹样 */
      const n = Math.floor(K.L / 1.2);
      for (let i = 0; i < n; i++){
        const t = -K.L / 2 + (i + .5) * K.L / n;
        if (K.alongX) K.box(0.10, 0.002, d - 0.24, C.cream, t, 0.033, 0, weave);
        else K.box(w - 0.24, 0.002, 0.10, C.cream, 0, 0.033, t, weave);
      }
    }
    /* 两端流苏：地毯和地板的分界更硬，材质对比一眼能读出来 */
    const fn = Math.max(3, Math.round(K.S / 0.20));
    for (let i = 0; i < fn; i++){
      const t = -K.S / 2 + (i + .5) * K.S / fn;
      for (const s of [-1, 1]){
        if (K.alongX) K.box(0.045, 0.004, 0.030, C.cream, s * (w / 2 + 0.028), 0.010, t, weave);
        else K.box(0.030, 0.004, 0.045, C.cream, t, 0.010, s * (d / 2 + 0.028), weave);
      }
    }
  };

  FURN.bathmat = function(K){
    const w = K.w - 0.10, d = K.h - 0.10;
    K.box(w + 0.06, 0.008, d + 0.06, C.woodD, 0, 0.004, 0, {fin:'rubber'});
    K.box(w, 0.025, d, C.cloth, 0, 0.018, 0);
    K.box(w - 0.08, 0.003, d - 0.08, C.cream, 0, 0.028, 0, {fin:'cloth'});
  };

  FURN.books = function(K){
    for (let i = 0; i < 4; i++){
      K.box(0.30 - i * 0.02, 0.035, 0.22, [C.red, C.blue, C.gold, C.greenD][i],
        (K.r() - .5) * .08, 0.018 + i * 0.035, (K.r() - .5) * .06, { ry: (K.r() - .5) * .4 });
    }
  };

  FURN.papers = function(K){
    for (let i = 0; i < 3; i++){
      K.box(0.30, 0.004, 0.22, C.white, (K.r() - .5) * .10, 0.004 + i * 0.005, (K.r() - .5) * .10,
        { ry: (K.r() - .5) * .8 });
    }
  };

  FURN.frame = function(K){
    // 榫接木边和斜撑共用同一个落脚面。
    const tilt=-.164,op={rx:tilt},h=.327,w=.254;
    K.box(w,h,.03,C.woodD,0,.164,0,op);
    K.box(w-.026,h-.026,.006,C.cream,0,.167,.017,op);
    K.box(w-.068,h-.072,.004,0x8faca6,0,.168,.022,op);
    K.box(w-.068,.098,.003,0x526c56,0,.09,.037,op);
    K.cyl(.028,.004,0xe9c589,.046,.239,.013,{rx:PI/2+tilt,seg:16});
    K.box(.069,.192,.018,C.wood,.003,.085,-.073,{rx:.524});
    K.shadow(.39,.27,0,-.06);
  };

  FURN.mirror = function(K){
    const w = Math.min(K.w - .16, .7), h = 1.05;
    K.box(w, h, 0.06, C.woodD, 0, 0.72, -K.h / 2 + .06);
    K.box(w - 0.08, h - 0.08, 0.02, C.glass, 0, 0.72, -K.h / 2 + .095, { fin: 'glass' });
    K.box(w - 0.14, 0.04, 0.03, C.white, 0, 0.95, -K.h / 2 + .11, { fin: 'gloss' });
  };

  FURN.lampitem = function(K){
    const x=(K.r()-.5)*(K.w-.4),z=(K.r()-.5)*(K.h-.4);
    lampShade(K,x,0,z);
    K.glow(x,.276,z,0xffc07a,.55);
  };

  function roundProfile(K,rows,color,finish='rough',sides=16){
    const b=K.b;
    K.form(FORM3.loft('y',rows.map(([y,r])=>[y,r,r]),sides),color,0,0,0,finish);
    for(let i=1;i<rows.length;i++){
      const lo=rows[i-1],hi=rows[i];
      if(hi[0]<=lo[0])continue;
      window.CONTACT3?.record(b._cur||b.collider,b.ox,b.oz,2*Math.max(lo[1],hi[1]),0,
        lo[0]+b.oy,hi[0]+b.oy,0,true);
    }
  }
  function plantPot(K,big){
    const r=Math.min(K.S*.26,big?.237:.132),h=big?.363:.203;
    K.shadow(r*3,r*3);
    roundProfile(K,[[0,.74*r],[.018,.79*r],[h*.48,r*.847],[h*.84,r*.944],
      [h*.846,r],[h*.98,r],[h,.974*r],[h,.86*r],[h*.85,r*.832]],big?0xa7694b:0xac9983);
    K.cyl(r*.846,h*.08,0x39291c,0,h*.893,0,{fin:'stone'});
    const n=big?13:9;
    for(let i=0;i<n;i++){
      const a=2.39996*i+.215*K.r(),s=i/(n-1),len=(.19+K.r()*.085)*(big?1.85:1)*(1-.45*s);
      const stem=big?.206+s*.884:.027+s*.024,k=(big?.097:.055)*(1-.23*s),lift=.09+s*(big?.231:.13);
      const y=h*.92+stem;
      const off=(big?.059:.046)*(1-.42*s);
      const x=Math.sin(a)*off,z=Math.cos(a)*off;
      K.form(FORM3.tube([new THREE.Vector3(0,h*.894,0),new THREE.Vector3(x*.67,y-stem*.213,z*.67),
        new THREE.Vector3(x,y,z)],[big?.009:.005,.005,.004],5),0x50603c);
      // 中脉抬起，两边向下卷。叶尖随植株高度由垂落过渡到上扬。
      K.form(FORM3.loft('z',[[0,.004,.003,0,0],[len*.27,k*.75,.009,0,lift*.55],
        [len*.57,k,.016,.008,lift*.871],[len*.81,k*.68,.009,.009,lift-.058*(1-s)],
        [len,.001,.001,.018,lift-(big?.205:.08)*(1-s)]],6,1,
        (i,u,v)=>[.78+.26*v,.86+.21*v+.032*i,.81+.21*v]),
        [0x52733b,0x466e46,0x789047,0x3b6247][i%4],x,y,z,'foliage',a);
    }
  }
  FURN.plantbig=K=>plantPot(K,true);
  FURN.plantlittle=K=>plantPot(K,false);

  FURN.jar=function(K){
    K.shadow(.365,.365);
    roundProfile(K,[[0,.093],[.01,.107],[.028,.111],[.185,.111],[.207,.099],[.22,.078],[.233,.077]],
      0x95b5b4,'glass');
    K.cyl(.08,.025,C.gold,0,.242,0,{fin:'metal'});
    for(let i=0;i<7;i++){
      const a=i*2.4;
      K.ico(.032,i%2?0x95704a:0xd5ac77,Math.cos(a)*.052,.041+i*.019,Math.sin(a)*.052,{sy:.75});
    }
    K.box(.104,.048,.003,C.cream,0,.125,.11);
    K.box(.078,.012,.002,C.rust,0,.125,.112);
  };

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
    // 两块玻璃在各自的滑道内错开，货物顶面留在玻璃以下。
    for(const s of [-1,1]){
      const y=H+.004+s*.01;
      K.lbox(L*.5-.055,D-.123,.012,C.glass,s*(L/4-.034),0,y,{fin:'glass'});
      K.lbox(.013,D-.124,.015,C.metalD,-s*.007,0,y,{fin:'metal'});
      K.lbox(.021,.18,.033,C.metalD,s*(L/2-.121),0,y+.019,{fin:'metal'});
    }
    for(let i=0;i<6;i++)K.lbox(Math.min(L*.29,.302),.009,.009,C.metalD,L*.27,D/2+.003,.159+i*.023);
  };

  function shelfSlots(L){
    const n=Math.max(3,Math.min(18,Math.floor((L-.08)/.244)));
    return {n,slot:Math.floor(n*.36),at:i=>(i+.5-n/2)*(L-.112)/n};
  }
  FURN.shelf = function(K){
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

  // 木材色差只烘入顶点，楼梯和楼板仍共用原来的木纹批次。
  const stairWood={fin:'wood'},stairMetal={fin:'metal'};
  function stairTimber(K,base,i){
    return dim(base,.95+.017*((K.seed+i*3)%7));
  }
  function stairFlight(K,metal){
    const {run:L,width:D,steps:n,rise:H,deck,span}=OLDSTAIRS3.shape(K.o);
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

  // 双壁陶瓷。外圈自下向上、内圈反向延伸至盆底，水面独立于缸沿。
  function porcelain(K,w,d,bottom,top,power,z=0){
    const a=w/2,b=d/2,H=top-bottom;
    K.form(FORM3.loft('y',[
      [bottom,a*.8,b*.69],[bottom+H*.10,a*.86,b*.775],
      [bottom+H*.49,a*.93,b*.906],[top-.041,a*.975,b*.962],
      [top-.025,a,b],[top-.006,a,b],[top,a-.009,b-.009],
      [top,a-.051,b-.05],[top-.014,a-.061,b-.061],
      [bottom+H*.5,a*.8,b*.70],[bottom+H*.29,a*.71,b*.57],
      [bottom+H*.24,a*.59,b*.49]
    ],24,power),C.ceramic,0,0,z,'gloss');
    const bke=K.b,owner=bke._cur||bke.collider;
    if(!owner)return;
    // 下半部较窄，分开盆沿。沿长边用带圆头的轮廓近似圆角。
    for(const [lo,hi,k] of [[bottom,bottom+H*.51,.915],[bottom+H*.51,top,1]]){
      const r=Math.min(a,b)*k*(power>.8?.87:.49);
      const x=bke.ox,cz=bke.oz+z,u=a*k-r,v=b*k-r;
      window.CONTACT3?.record(owner,x,cz,2*u,2*b*k,lo,hi);
      window.CONTACT3?.record(owner,x,cz,2*a*k,2*v,lo,hi);
      for(const sx of [-1,1])for(const sz of [-1,1])window.CONTACT3?.record(owner,x+sx*u,cz+sz*v,2*r,2*r,lo,hi,0,true);
    }
  }
  function faucet(K,x,y,z){
    const V=THREE.Vector3;
    K.cyl(.039,.052,C.metal,x,y+.026,z,{seg:12,fin:'metal'});
    K.form(FORM3.tube([new V(0,0,0),new V(0,.147,0),new V(0,.178,.007),
      new V(0,.199,.03),new V(0,.209,.06),new V(0,.205,.097),
      new V(0,.191,.12),new V(0,.157,.132)],.015,10),C.metalL,x,y,z,'metal');
    K.cyl(.018,.018,C.metalD,x,y+.155,z+.132,{fin:'metal'});
    for(const s of [-1,1]){
      K.cyl(.021,.059,C.metalL,x+s*.072,y+.026,z,{fin:'metal'});
      K.cyl(.013,.006,s<0?0xb64d4a:0x4c849f,x+s*.072,y+.057,z);
    }
  }
  FURN.tub=function(K){
    const w=Math.min(K.w-.114,K.alongX?1.79:.842),d=Math.min(K.h-.114,K.alongX?.842:1.79);
    porcelain(K,w,d,.097,.593,.53);
    K.shadow(w*1.22,d*1.34);
    K.form(FORM3.loft('y',[[.447,w*.409,d*.365],[.46,w*.415,d*.374]],24,.53),C.water,0,0,0,'gloss');
    for(const sx of [-1,1])for(const sz of [-1,1])
      K.cyl(.04,.103,C.gold,sx*w*.31,.0515,sz*d*.255,{fin:'metal'});
    faucet(K,0,.584,-d/2+.037);
  };
  FURN.sink=function(K){
    K.cyl(.098,.672,C.ceramic,0,.336,0,{seg:12,fin:'gloss'});
    K.cyl(.132,.058,C.ceramic,0,.029,0,{seg:12,fin:'gloss'});
    porcelain(K,.631,.507,.635,.831,.68);
    K.cyl(.03,.012,C.metalD,0,.685,0,{fin:'metal'});
    faucet(K,0,.827,-.217);
    K.box(.525,.638,.026,C.woodD,0,1.434,-K.h/2+.055);
    K.box(.49,.607,.008,0x9eafb1,0,1.434,-K.h/2+.073,{fin:'gloss'});
    K.box(.525,.019,.108,C.metal,0,1.1,-K.h/2+.096,{fin:'metal'});
    K.shadow(.52,.56);
  };
  FURN.basin=FURN.sink;

  FURN.toilet=function(K){
    K.box(.394,.382,.18,C.ceramic,0,.59,-.239,{fin:'gloss',soft:true});
    K.box(.4,.032,.184,C.ceramic,0,.782,-.239,{fin:'gloss'});
    K.cyl(.031,.005,C.metalL,0,.799,-.239,{fin:'metal'});
    K.box(.222,.399,.322,C.ceramic,0,.2,-.138,{fin:'gloss',soft:true});
    K.cyl(.125,.229,C.ceramic,0,.115,.04,{fin:'gloss'});
    porcelain(K,.382,.523,.146,.403,.924,.059);
    const ring=FORM3.loft('y',[[.404,.183,.24],[.418,.192,.252],[.438,.176,.241],
      [.439,.129,.183],[.421,.121,.174],[.403,.134,.187]],22,.918);
    K.form(ring,C.white,0,0,.059,'gloss');
    K.cyl(.083,.01,C.water,0,.238,.053,{fin:'gloss'});K.shadow(.62,.85);
  };

  FURN.washer = function(K){
    const w=Math.min(.652,K.w-.13),d=Math.min(.606,K.h-.15),y=.421,z=d/2;
    for(const side of [-1,1])for(const end of [-1,1])
      K.cyl(.035,.033,C.black,(w/2-.061)*side,.0165,(z-.053)*end);
    K.box(w,.788,d,C.white,0,.426,0,{fin:'gloss'});
    K.box(w+.013,.034,d+.026,C.ceramic,0,.837,0,{fin:'gloss'});
    const circle=(r,h,color,offset,fin)=>K.cyl(r,h,color,0,y,z+offset,{seg:24,rx:PI/2,fin});
    circle(.241,.032,C.metalD,.014,'metal');
    circle(.224,.037,C.metalL,.031,'metal');
    circle(.199,.011,0x202831,.05,'gloss');
    circle(.179,.008,0x466173,.059,'glass');
    K.box(.031,.129,.024,C.metalD,.209,y,z+.057,{fin:'metal'});
    K.box(w-.043,.106,.016,C.metalD,0,.753,z+.008);
    K.cyl(.038,.04,C.metalL,0,.753,z+.034,{seg:16,rx:PI/2,fin:'metal'});
    K.box(.004,.017,.004,C.black,0,.772,z+.055);
    K.box(.17,.084,.016,C.white,-w*.282,.754,z+.022);
    K.box(.109,.016,.004,C.metalD,-w*.282,.771,z+.031);
    K.box(.127,.038,.005,C.cold,w*.282,.761,z+.017,{fin:'emit'});
    K.box(w-.05,.008,.005,C.seam,0,.11,z+.002);
    K.shadow(w*1.33,d*1.37);
  };

  /* =========================================================
     客厅 / 杂物 / 阁楼
     ========================================================= */
  FURN.tv = function(K){
    const L=Math.min(K.L-.16,1.8),D=Math.min(K.S-.13,.46);
    shadowAlong(K,L*1.17,D*1.56);
    for(const s of [-1,1])for(const u of [-1,1])
      K.lbox(.057,.057,.085,C.woodD,s*(L/2-.086),u*(D/2-.068),.0425);
    K.lbox(L-.027,D-.025,.282,0x503423,0,0,.223);
    K.lbox(L,D,.041,C.wood,0,0,.3845);
    for(let i=-1;i<=1;i++){
      if(i===0){
        // 中间的影音设备略缩进两扇柜门，留出散热缝和面板调节轮。
        const width=L/3-.025;
        K.lbox(width,.01,.246,0x2f241e,0,D/2-.005,.224);
        K.lbox(width,.026,.017,C.wood,0,D/2+.004,.203);
        K.lbox(width*.86,.017,.067,C.black,0,D/2+.004,.25,{fin:'metal'});
        K.lbox(width*.29,.005,.022,0x344c58,0,D/2+.014,.25,{fin:'gloss'});
        const u=width*.333,v=D/2+.017;
        K.cyl(.021,.015,C.metal,K.alongX?u:v,.25,K.alongX?v:u,
          {rx:K.alongX?PI/2:0,rz:K.alongX?0:PI/2,fin:'metal'});
        continue;
      }
      K.lbox(L/3-.022,.022,.252,0x8c6146,i*L/3,D/2-.002,.224,{fin:'wood'});
      K.lbox(.142,.014,.012,C.metalD,i*L/3,D/2+.015,.313,{fin:'metal'});
    }
    // 屏幕按 16∶9 留出边框，底座、颈部、后壳和面板共用一条中心线。
    const sw=Math.min(L*.82,1.225),sh=sw*9/16,off=-.058,y=.505+sh/2;
    K.lbox(.394,.216,.019,C.black,0,off,.415,{fin:'gloss'});
    K.lbox(.106,.065,.164,C.metalD,0,off-.029,.505,{fin:'metal'});
    K.lbox(sw*.61,.07,sh*.56,C.black,0,off-.046,y-.052);
    K.lbox(sw+.032,.039,sh+.049,0x1a1e24,0,off,y-.006,{fin:'metal'});
    K.lbox(sw,.006,sh,0x233746,0,off+.022,y,{fin:'gloss'});
    K.lbox(sw-.004,.002,sh-.004,0x6f8698,0,off+.026,y,{fin:'tv'});
    emitter(K,K.alongX?0:off+.045,y,K.alongX?off+.045:0,0x7cbcff,.55,3.6);
    K.lbox(.044,.003,.005,0xb3b2a8,0,off+.021,.487,{fin:'metal'});
    K.lbox(.008,.004,.006,C.neonTeal,sw/2-.019,off+.021,.487,{fin:'emit'});
  };

  FURN.bookshelf = function(K){
    const L = K.L - 0.12, D = Math.min(K.S - 0.10, 0.36), H = 1.88;
    K.lbox(L, 0.04, H, C.woodD, 0, -D / 2 + .02, H / 2);
    K.lbox(0.05, D, H, C.woodD, -L / 2 + .025, 0, H / 2);
    K.lbox(0.05, D, H, C.woodD, L / 2 - .025, 0, H / 2);
    const books = [C.red, C.blue, C.gold, C.greenD, C.cream, C.rust, C.cloth];
    for (let s = 0; s < 4; s++){
      const y = 0.20 + s * 0.42;
      K.lbox(L - 0.04, D, 0.04, C.wood, 0, 0, y);
      let t = -L / 2 + 0.12;
      let i = 0;
      while (t < L / 2 - 0.14){
        const bw = 0.055 + (i % 3) * 0.012;
        const bh = 0.26 + (i % 4) * 0.03;
        K.lbox(bw, D * 0.62, bh, books[(i + s) % books.length], t, -D * .05, y + 0.02 + bh / 2);
        t += bw + 0.008;
        i++;
        if (i > 26) break;
      }
      /* 一层横放的书 */
      if (s % 2 === 0){
        K.lbox(0.22, D * 0.6, 0.06, C.cream, L / 2 - 0.24, 0, y + 0.10);
      }
    }
    K.lbox(L + 0.02, D + 0.01, 0.05, C.woodD, 0, 0, H);
  };

  FURN.sideboard = function(K){
    const L = K.L - 0.14, D = Math.min(K.S - 0.12, 0.50), H = 0.84;
    K.lbox(L, D, H - 0.06, C.wood, 0, 0, (H - .06) / 2);
    K.lbox(L + 0.03, D + 0.02, 0.05, C.woodL, 0, 0, H);
    for (let i = 0; i < 3; i++){
      K.lbox(L / 3 - 0.04, 0.02, H - 0.18, C.woodD, -L / 3 + i * L / 3, D / 2 + 0.005, H / 2);
      K.lbox(0.10, 0.025, 0.025, C.gold, -L / 3 + i * L / 3, D / 2 + 0.03, H * 0.55);
    }
    K.cyl(0.09, 0.20, C.blue, -L * .30, H + 0.10, 0, { seg: 8 });
    K.ico(0.07, C.greenL, -L * .30, H + 0.24, 0, { low: true });
    K.lbox(0.16, 0.22, 0.03, C.cream, L * .28, 0, H + 0.10, { rx: -0.06 });
  };

  FURN.boxes=function(K){
    const nx=Math.max(1,Math.round(K.w/.87)),nz=Math.max(1,Math.round(K.h/.93));
    const w=Math.min(.632,(K.w-.084)/nx*.884),d=Math.min(.472,(K.h-.113)/nz*.835);
    shadowAlong(K,K.L,K.S);
    function carton(x,y,z,h,color,a){
      const c=Math.cos(a),s=Math.sin(a);
      function part(W,H,D,t,u,v,C){
        K.box(W,H,D,C,x+c*t+s*v,y+u,z-s*t+c*v,{ry:a});
      }
      part(w,h,d,0,h/2,0,color);
      part(.057,.004,d+.002,0,h+.001,0,0xc1aa81);
      for(const sign of [-1,1]){
        part(.057,.095,.003,0,h-.048,sign*(d/2+.001),0xc1aa81);
      }
      part(.002,.003,d-.004,0,h+.004,0,0x786242);
      part(.143,.085,.002,w*.23,h*.524,d/2+.001,0xd9ceaf);
      for(let i=0;i<6;i++)part(.004+((i*7)%3)*.003,.034,.001,w*.23+(i-2.5)*.012,h*.526,d/2+.0025,0x453933);
    }
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const x=(i-(nx-1)*.5)*w*1.183,z=(j-(nz-1)*.5)*d*1.296;
      const n=i+j===0?2:i===1&&j===1?3:1;
      let y=0;
      for(let k=0;k<n;k++){
        const h=.29+.12*K.r();
        carton(x,y,z,h,[0xad8457,0x856345,0xb29672][(k+i+j)%3],(K.r()-.5)*.215);
        y+=h+.004;
      }
    }
  };

  FURN.atticShelf = function(K){
    const w = K.w - 0.10, d = Math.min(K.h - 0.08, 0.30), H = 1.55;
    K.box(w, H, 0.04, C.woodD, 0, H / 2, -K.h / 2 + .04);
    for (const y of [0.42, 0.92, 1.42]){
      K.box(w, 0.05, d, C.wood, 0, y, -K.h / 2 + .04 + d / 2);
      const n = Math.max(2, Math.round(w / 0.3));
      for (let i = 0; i < n; i++){
        const x = -w / 2 + (i + .5) * w / n;
        K.cyl(0.06, 0.16, i % 2 ? C.glass : C.cream, x, y + 0.11, -K.h / 2 + .04 + d / 2,
          { seg: 8, fin: i % 2 ? 'glass' : 'rough' });
      }
    }
    for (const s of [-1, 1]){
      K.box(0.05, H, d, C.woodD, s * (w / 2 - .03), H / 2, -K.h / 2 + .04 + d / 2);
    }
  };

  FURN.atticChest = FURN.trunk = function(K){
    const w=Math.min(1.01,K.w-.16),d=Math.min(.558,K.h-.14),H=.54;
    /* 箱体做成开口的壳，盖子单独绕后沿翻；不然掀开还是一块木头 */
    K.box(w, 0.06, d, C.wood, 0, 0.03, 0);
    K.box(w, H - 0.06, 0.05, C.wood, 0, H / 2, -d / 2 + 0.025);
    K.box(w, H - 0.06, 0.05, C.wood, 0, H / 2,  d / 2 - 0.025);
    K.box(0.05, H - 0.06, d, C.wood, -w / 2 + 0.025, H / 2, 0);
    K.box(0.05, H - 0.06, d, C.wood,  w / 2 - 0.025, H / 2, 0);
    /* 内壁深色 + 旧布料 */
    K.box(w - 0.10, 0.03, d - 0.10, C.woodD, 0, 0.075, 0);
    K.ico(0.14, C.clothR, -w * 0.18, 0.12, 0.02, { sy: .45, low: true });
    /* 铁包角 */
    for (const s of [-1, 1]){
      K.box(0.05, H + 0.01, d + 0.01, C.metalD, s * (w / 2 - .06), H / 2, 0, { fin: 'metal' });
    }
    /* 锁扣留在箱体正面 */
    K.box(0.08, 0.08, 0.03, C.metalD, 0, H * 0.65, d / 2 + 0.03, { fin: 'metal' });
  };

  /* 室内垃圾桶：桶身留在 F3（原本由 P3 建，现在 F3 接管以便挂盖） */
  FURN.bin = function(K){
    const r=.191;
    K.shadow(.573,.573);
    roundProfile(K,[[0,.15],[.032,.155],[.041,.149],[.494,.18],[.515,r],[.535,r],
      [.535,r-.012],[.493,.168],[.186,.141]],C.metal,'metal');
    K.cyl(.151,.009,C.black,0,.283,0);
    K.cyl(.154,.024,C.black,0,.014,0);
    K.box(.115,.018,.081,C.metalD,0,.027,.181,{fin:'metal'});
  };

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
    const {run:L,width:D}=OLDSTAIRS3.shape(K.o);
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
    K.form(A3.bicycle(C.red,b._cur||b.collider,b.ox,b.oz,yaw),0xffffff,0,0,0,'metal',yaw);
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

  /* 兜底：低矮盒子（只在 F3 自己的种类集合里兜底，未知种类交给 P3） */
  FURN.__fallback = function(K){
    K.box(K.w - 0.14, 0.42, K.h - 0.14, C.woodD, 0, 0.21, 0);
    K.box(K.w - 0.24, 0.04, K.h - 0.24, C.wood, 0, 0.44, 0);
  };

  /* =========================================================
     构建
     ========================================================= */
  const FURN_SET = {};
  for (const k in FURN){
    if (k !== '__fallback') FURN_SET[k] = true;
  }

  function pickObjs(floor){
    try {
      if (typeof MAP !== 'undefined' && MAP[floor] && MAP[floor].objs) return MAP[floor].objs;
    } catch (e) {}
    return [];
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
    const sw = Number(o.w) > 0 ? Number(o.w) : 1;
    const sh = Number(o.h) > 0 ? Number(o.h) : 1;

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
      const L=cabinetWidth(sw,'wardrobe'), D=Math.min(sh-.12,.62), H = 2.02;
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
      const t=at(slot),x=o.x+sw*.5,z=o.y+sh*.5;
      const g=hingePart(function(b){
        b.add(GEO.box,C.cream,'rough',0,0,0,0,0,0,.171,.19,.154);
        b.add(GEO.box,C.red,'rough',0,.106,.003,0,0,0,.154,.024,.141);
        b.add(GEO.box,0x538779,'rough',0,.01,.078,0,0,0,.103,.06,.005);
      });
      g.userData.owner=o;
      g.rotation.y=along?0:PI/2;
      group.add(g);
      group.userData.hinges?.push({o,g});
      let k=0;
      const a={
        kind:'drawer',
        set(v){
          k=clamp3(v,0,1);
          const off=.115+.354*k;
          g.position.set(x+(along?t:off),.94+.039*k,z+(along?off:t));
        },
        state(){return k;}
      };
      a.set(0);
      ANIM.set(o,a);
    }
  }

  api.buildInterior = function(scene, floor){
    if ((floor || 0) === 0) resetFurnState();
    const bake = new Bake();
    // 手绘住宅里的反向座椅。在写入零件之前绕家具中心转半圈，网格、阴影、
    // 逐件碰撞和可破坏顶点范围仍由同一个 Bake 记录。柜门等有铰链的模型不使用它。
    const reverseSeat=Object.create(bake);
    reverseSeat.add=function(geo,color,fin,x,y,z,rx,ry,rz,sx,sy,sz,soft){
      bake.add(geo,color,fin,-x,y,-z,-rx,(ry||0)+PI,rz,sx,sy,sz,soft);
    };
    const list = pickObjs(floor || 0);
    /* 移走整层家具后贴片仍有父节点，需解除动画表对旧楼层的引用。 */
    for (let i = FLAPS.length - 1; i >= 0; i--){
      const parent = FLAPS[i].mesh?.parent;
      if (!parent || parent === api.groups[floor || 0]) FLAPS.splice(i, 1);
    }
    let built = 0;
    for (let i = 0; i < list.length; i++){
      const o = list[i];
      if (!o || !o.kind) continue;
      const w = Number(o.w), h = Number(o.h);
      const sw = w > 0 ? w : 1, sh = h > 0 ? h : 1;
      bake.origin((Number(o.x)||0)+sw/2,0,(Number(o.y)||0)+sh/2+setBack(o.kind,sh,sw));
      bake.beginObj(o);
      emitters.delete(o);
      const fn = FURN[o.kind];
      if (fn){
        const seat=o.flip&&(o.kind==='sofa'||o.kind==='chair'||o.kind==='armchair');
        try { fn(new Kit(seat?reverseSeat:bake, sw, sh, o)); built++; }
        catch (e){ /* 单个家具出错不影响整屋 */ }
      } else if ((floor || 0) === 1){
        /* 阁楼层也会有花盆/木箱/杂物这类 P3 模型：复用街景模型 */
        try {
          if (typeof P3 !== 'undefined' && P3.buildInto) P3.buildInto(bake, o.kind, sw, sh, o);
          else FURN.__fallback(new Kit(bake, sw, sh, o));
          built++;
        } catch (e) {}
      }
      bake.endObj();
    }
    bake.origin(0, 0, 0);
    const group = bake.finish('furn' + (floor || 0));
    group.userData.count = built;
    group.userData.bake = bake;
    group.userData.hinges = [];
    api.groups[floor || 0] = group;
    /* 门/盖/抽拉商品：主体烘焙完再单独挂轴，按 obj 查表 */
    for (let i = 0; i < list.length; i++){
      const o = list[i];
      if (!o || !o.kind) continue;
      try { addHingedParts(group, o); } catch (e){}
      /* 管道口的风动贴片：薄薄一片，只改旋转 */
      if (o.kind === 'pipe'){
        try { addPipeFlap(group, o); } catch (e){}
      }
    }
    api._lastBake = bake;
    return group;
  };

  api.furnitureMesh = function(kind, w, h, opts){
    const o = opts || {};
    const bake = new Bake();
    bake.origin(0, 0, 0);
    const sw = Number(w) > 0 ? Number(w) : 1;
    const sh = Number(h) > 0 ? Number(h) : 1;
    const fn = FURN[kind] || FURN.__fallback;
    const obj={...o, kind, x:-sw/2,y:-sh/2,w:sw,h:sh};
    bake.origin(0,0,setBack(kind,sh,sw));
    bake.collider=obj;
    fn(new Kit(bake, sw, sh, obj));
    const group=bake.finish('furn:' + kind);
    // 模板也要有关闭的柜门和抽屉，进入新楼层时它们会随主体一起实例化。
    addHingedParts(group,obj);
    return group;
  };

  /* =========================================================
     家具破坏：掀翻 / 开门 / 烧黑 / 塌陷 / 室内碎片
     ---------------------------------------------------------
     家具主体是合并网格，破坏时只把该 obj 的顶点区间藏掉；
     需要翻滚的家具从 P3 的共享动态池里取一个 InstancedMesh 实例
     （≤48），落地后保留翻倒/焦黑终态。
     ========================================================= */
  let HANDLED_F = new WeakMap();
  let CHAR_F = new WeakMap();
  let BLAST_F = new Set();
  const F3ST = { t: 0, fireT: 0, blastT: 0, broken: 0, thrown: 0, tipped: 0, opened: 0, charred: 0, collapsed: 0, blasts: 0 };

  const TIPPY = new Set([
    'table', 'chair', 'stool', 'sofa', 'armchair', 'coffee', 'diningtable',
    'desk', 'deskL', 'tv', 'shelf', 'bookshelf', 'sideboard', 'plantbig',
    'plantlittle', 'lampitem', 'trunk', 'bin', 'boxes', 'toybox'
  ]);
  const CASES = new Set(['fridge', 'wardrobe', 'cabinet', 'freezer']);
  const GLASSY = new Set(['tv', 'mirror', 'frame', 'dish', 'lampitem']);

  function groupFor(floor){ return api.groups[floor === 1 ? 1 : 0] || null; }
  function baseYOf(floor){ return floor === 1 ? (typeof FLOOR1_Y !== 'undefined' ? FLOOR1_Y : 3.2) : 0; }

  function objCenter(o){
    const w = Number(o.w) > 0 ? Number(o.w) : 1;
    const h = Number(o.h) > 0 ? Number(o.h) : 1;
    return { x: (Number(o.x) || 0) + w / 2, z: (Number(o.y) || 0) + h / 2, w: w, h: h };
  }

  function hideFurn(o, floor){
    const g = groupFor(floor);
    if (!g) return false;
    let ok = false;
    try { ok = (typeof P3 !== 'undefined' && P3.hideRange) ? P3.hideRange(g, o) : false; } catch (e){}
    if(ok)window.CONTACT3?.remove(o);
    const hs = g.userData.hinges || [];
    for (let i = 0; i < hs.length; i++){
      if (hs[i].o === o && hs[i].g) hs[i].g.visible = false;
    }
    return ok;
  }

  function spawnFurn(o, floor, opts){
    if (typeof P3 === 'undefined' || !P3.dynSpawn) return null;
    const c = objCenter(o);
    opts = Object.assign({ baseY: baseYOf(floor), bx: c.x, bz: c.z }, opts || {});
    return P3.dynSpawn(o, opts);
  }

  function furnBits(o, floor, n, power){
    if (typeof P3 === 'undefined' || !P3.emitBits) return;
    const c = objCenter(o);
    const pal = o.kind === 'sofa' || o.kind === 'armchair'
      ? [0x6a5a62, 0x4a3f48, 0x80453e, 0x8a7a68]
      : (o.kind === 'fridge' ? [0xd8d6cc, 0x8a8a90, 0x3a3d44] : [0x7a5836, 0x9c7a4e, 0x4a3520, 0x8a6a44]);
    P3.emitBits(c.x, baseYOf(floor) + 0.6, c.z, n, {
      colors: pal, speed: 1.8 + (power || 1) * 0.8, up: 1.8 + (power || 1) * 0.9, size: 0.07
    });
    if (GLASSY.has(o.kind) && P3.emitGlass){
      P3.emitGlass(c.x, baseYOf(floor) + 0.9, c.z, 0, 1, 6, power || 1);
    }
  }

  function handleFurnThrown(o, floor){
    let st = HANDLED_F.get(o);
    if (st && st.thrown) return;
    st = st || {}; st.thrown = true; HANDLED_F.set(o, st);
    hideFurn(o, floor);
    spawnFurn(o, floor, {});
    furnBits(o, floor, 5, 1.2);
    F3ST.thrown++;
  }

  function handleFurnBroken(o, floor){
    let st = HANDLED_F.get(o);
    if (st && st.broken) return;
    st = st || {}; st.broken = true; HANDLED_F.set(o, st);
    if (CASES.has(o.kind)){
      /* 冰箱/柜子被打坏：保留柜体，双门炸开 + 烧黑，读起来更清楚 */
      window.CONTACT3?.keepShell(o);
      openFurn(o, floor);
      charFurn(o, floor, 0.35);
      furnBits(o, floor, 5, 1.2);
    } else {
      hideFurn(o, floor);
      spawnFurn(o, floor, {});
      furnBits(o, floor, 7, 1.3);
    }
    F3ST.broken++;
  }

  function openFurn(o, floor){
    const a = api.anim(o);
    if (a && a.set){ a.set(1); F3ST.opened++; return true; }
    return false;
  }

  function tipFurn(o, floor, blast){
    let st = HANDLED_F.get(o);
    if (st && (st.tipped || st.broken || st.thrown)) return;
    st = st || {}; st.tipped = true; HANDLED_F.set(o, st);
    hideFurn(o, floor);
    const c = objCenter(o);
    let dx = 1, dz = 0;
    if (blast){
      dx = c.x - (Number(blast.x) || 0) / 40;
      dz = c.z - (Number(blast.y) || 0) / 40;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
    }
    const p = Math.min(2.2, (Number(blast && blast.power) || 1) * 0.9);
    spawnFurn(o, floor, {
      vx: dx * (2.2 + p), vz: dz * (2.2 + p), vy: 1.5 + p,
      spin: (hash3((o.x | 0) + 3, (o.y | 0) + 7) - 0.5) * 7
    });
    furnBits(o, floor, 5, p);
    F3ST.tipped++;
  }

  function fireNearObj(o, floor){
    const c = objCenter(o);
    try {
      if (typeof CX !== 'undefined' && CX.fireNear){
        return !!CX.fireNear(c.x * 40, c.z * 40, floor, 48);
      }
    } catch (e){}
    let fires = null;
    try { fires = (typeof G !== 'undefined' && G.fires) || null; } catch (e){}
    if (!fires) return false;
    for (let i = 0; i < fires.length; i++){
      const f = fires[i];
      if (!f) continue;
      if (f.floor !== undefined && f.floor !== floor) continue;
      if (Math.hypot((f.x || 0) / 40 - c.x, (f.y || 0) / 40 - c.z) < 1.5) return true;
    }
    return false;
  }

  function charFurn(o, floor, amount){
    const g = groupFor(floor);
    if (!g) return;
    const old = CHAR_F.get(o) || 0;
    if (old >= 1) return;
    const nv = Math.min(1, old + amount);
    if (nv <= old) return;
    CHAR_F.set(o, nv);
    o.charred = nv;
    const k = Math.pow(0.62, nv - old);
    try {
      if (typeof P3 !== 'undefined' && P3.tintRange) P3.tintRange(g, o, k);
    } catch (e){}
    F3ST.charred++;
    if (nv >= 1){
      let st = HANDLED_F.get(o);
      if (st && (st.collapsed || st.broken || st.thrown)) return;
      st = st || {}; st.collapsed = true; HANDLED_F.set(o, st);
      hideFurn(o, floor);
      spawnFurn(o, floor, { sy: 0.32, vx: 0, vz: 0, vy: 0, spin: 0.3, cat: 'generic' });
      furnBits(o, floor, 8, 1.4);
      F3ST.collapsed++;
    }
  }

  function applyBlastF(b){
    if (!b) return;
    const floor = b.floor === 1 ? 1 : 0;
    const x = (Number(b.x) || 0) / 40;
    const z = (Number(b.y) || 0) / 40;
    let R = Number(b.R) || 40;
    R = R > 12 ? R / 40 : R;
    const power = Number(b.power) || 1;
    const list = pickObjs(floor);
    let n = 0;
    for (let i = 0; i < list.length && n < 9; i++){
      const o = list[i];
      if (!o || !o.kind || !FURN[o.kind]) continue;
      if (HANDLED_F.get(o)) continue;
      const c = objCenter(o);
      const d = Math.hypot(c.x - x, c.z - z);
      if (d > R + 0.7) continue;
      if (CASES.has(o.kind)){
        /* 冰箱/衣柜：先开门、烧黑；只有很近且威力很大才整柜掀翻，
           这样验收镜头里能看到“门被炸开”而不是一瞬间消失 */
        openFurn(o, floor);
        charFurn(o, floor, 0.10);
        if (d < R * 0.30 && power > 2.0) tipFurn(o, floor, b);
      } else if (TIPPY.has(o.kind)){
        tipFurn(o, floor, b);
      } else if (GLASSY.has(o.kind)){
        furnBits(o, floor, 6, power);
        charFurn(o, floor, 0.12);
      }
      n++;
    }
    F3ST.blasts++;
  }

  function pollBlastsF(){
    let list = null;
    try { list = (typeof G !== 'undefined' && G.blasts) || null; } catch (e){}
    if (!list || !list.length) return;
    let maxT = F3ST.blastT || 0;
    for (let i = 0; i < list.length; i++){
      const b = list[i];
      if (!b) continue;
      const key = (b.id !== undefined && b.id !== null) ? ('i' + b.id) : b;
      if (BLAST_F.has(key)) continue;
      BLAST_F.add(key);
      if (b.t !== undefined) maxT = Math.max(maxT, b.t);
      applyBlastF(b);
    }
    if (BLAST_F.size > 160) BLAST_F = new Set();
    F3ST.blastT = maxT;
  }

  function scanFurniture(dt){
    F3ST.t += dt;
    if (F3ST.t >= 0.12){
      F3ST.t = 0;
      for (let floor = 0; floor <= 1; floor++){
        const list = pickObjs(floor);
        for (let i = 0; i < list.length; i++){
          const o = list[i];
          if (!o || !o.kind || !FURN[o.kind]) continue;
          if (o.thrown) handleFurnThrown(o, floor);
          if (o.broken) handleFurnBroken(o, floor);
        }
      }
    }
    F3ST.fireT += dt;
    if (F3ST.fireT < 0.30) return;
    F3ST.fireT = 0;
    let wet = 0, snow = 0;
    try {
      const w = (typeof G !== 'undefined' && G.weather) || null;
      wet = w ? Number(w.wetness) || 0 : 0;
      snow = w ? (w.snowCover !== undefined ? Number(w.snowCover) || 0 : (Number(w.snow) || 0) * 0.5) : 0;
    } catch (e){}
    if (wet > 0.55 || snow > 0.25) return;    // 雨雪压住家具继续烧黑
    for (let floor = 0; floor <= 1; floor++){
      const list = pickObjs(floor);
      for (let i = 0; i < list.length; i++){
        const o = list[i];
        if (!o || !o.kind || !FURN[o.kind]) continue;
        if (HANDLED_F.get(o)) continue;
        if (!fireNearObj(o, floor)) continue;
        charFurn(o, floor, 0.10 + (o.kind === 'sofa' || o.kind === 'armchair' ? 0.04 : 0));
      }
    }
  }

  /* 每建一层重置一次破坏状态（floor 0 先建） */
  function resetFurnState(){
    HANDLED_F = new WeakMap();
    CHAR_F = new WeakMap();
    BLAST_F = new Set();
    F3ST.t = 0; F3ST.fireT = 0; F3ST.blastT = 0;
    F3ST.broken = 0; F3ST.thrown = 0; F3ST.tipped = 0;
    F3ST.opened = 0; F3ST.charred = 0; F3ST.collapsed = 0; F3ST.blasts = 0;
  }
  api._resetFurnState = resetFurnState;

  api.stats = function(){
    return {
      broken: F3ST.broken, thrown: F3ST.thrown, tipped: F3ST.tipped,
      opened: F3ST.opened, charred: F3ST.charred, collapsed: F3ST.collapsed,
      blasts: F3ST.blasts, lastBlastT: F3ST.blastT || 0,
      dyn: (typeof P3 !== 'undefined' && P3.dynStats) ? P3.dynStats() : null
    };
  };

  api.update = function(dt){
    api.t = (api.t || 0) + (dt || 0);
    const t = api.t;
    if (api._lastBake && api._lastBake.glowMat){
      api._lastBake.glowMat.opacity = 0.70 + 0.06 * Math.sin(t * 1.6);
    }
    if (typeof rat !== 'undefined' && (rat.x > 138 * 40 || rat.y > 134 * 40)) return;
    /* 家具破坏：爆点掀翻 / broken / 火烧黑 / 塌陷 */
    try { pollBlastsF(); } catch (e){}
    try { scanFurniture(dt || 0.016); } catch (e){}
    /* 风动贴片：只改 rotation，逐帧零分配 */
    for (let i = 0; i < FLAPS.length; i++){
      const f = FLAPS[i];
      const m = f.mesh;
      if (!m || !m.parent) continue;
      if(f.side){
        const open=G.pipe?.o.pair===f.o.pair?G.pipe.open:0;
        m.position.x=f.o.x+.5+f.side*(.218+.464*open);
        m.position.y=-.063*open;
        continue;
      }
      m.rotation.z = -0.20 + Math.sin(t * 3.6 + f.ph) * 0.30;
      m.rotation.x = Math.sin(t * 2.7 + f.ph * 1.4) * 0.42;
    }
  };

  api.KINDS = FURN_SET;
  api.FURN = FURN;

  /* 按 MAP[floor].objs 的条目取门/盖：没有可动件返回 null。
     多层共用同一张 WeakMap，obj 是区分楼层的天然键。 */
  api.anim = function(obj){
    return obj ? (ANIM.get(obj) || null) : null;
  };

  return api;
})();

window.F3 = F3;
