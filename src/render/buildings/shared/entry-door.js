// 门框和门扇只建一次。静态立面与可活动门向同一栋楼查询颜色和开合方式。
function entryDoor(live=false){
  const g = new THREE.Group();
  g.name = 'city20:sliding-door';
  const W = 1.10, H = 2.36;
  const HX = W * 0.47;

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.40, metalness: 0.56 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x7b5334, roughness: 0.68, metalness: 0.12 });
  const leafAltMat = new THREE.MeshStandardMaterial({ color: 0x5f3f26, roughness: 0.72, metalness: 0.10 });
  const metalLeafMat = new THREE.MeshStandardMaterial({ color: 0x62707a, roughness: 0.42, metalness: 0.62 });
  const metalAltMat = new THREE.MeshStandardMaterial({ color: 0x4b565e, roughness: 0.46, metalness: 0.58 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xc8b07a, roughness: 0.28, metalness: 0.78 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x20252a, roughness: 0.45, metalness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x8fd4e4, roughness: 0.12, metalness: 0.22,
    transparent: true, opacity: 0.44, emissive: 0x1c5260, emissiveIntensity: 0.35,
    side: THREE.DoubleSide, depthWrite: false
  });
  const warmGlassMat = new THREE.MeshStandardMaterial({
    color: 0xf4d8a0, roughness: 0.26, metalness: 0.08,
    transparent: true, opacity: 0.66, emissive: 0x7a5724, emissiveIntensity: 0.38,
    side: THREE.DoubleSide, depthWrite: false
  });
  const frostMat = new THREE.MeshStandardMaterial({
    color: 0xdce8ee, roughness: 0.35, metalness: 0.12,
    transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false
  });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffc478, transparent: true, opacity: 0.85 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x7ef5b4 });
  const grip=FrontageModels.mesh('entryPull',m=>{m.color=accentMat.color;});

  function hardware(mesh,parent,x,y,z=0){
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  function pull(parent,x,y,height){
    hardware(grip.clone(),parent,x,y).scale.y=height/.62;
  }

  const block=new THREE.BoxGeometry(1,1,1);
  const box = (w, h, d, mat, x, y, z, parent) => {
    const m=new THREE.Mesh(block,mat);
    m.userData.finish=mat===glassMat||mat===warmGlassMat||mat===frostMat?'glass':
      mat===leafMat||mat===leafAltMat?'wood':'metal';
    m.scale.set(w,h,d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const addSurround = (parent, opts = {}) => {
    const solidSide = !!opts.solidSide;
    const sMat = opts.sideMat || (solidSide ? leafAltMat : glassMat);
    const fMat = opts.frameMat || frameMat;
    for (const s of [-1, 1]){
      box(0.318, H - 0.17, solidSide ? 0.085 : 0.049, sMat, s * 0.71, H / 2, 0, parent);
      box(0.057, H, 0.099, fMat, s * 0.891, H / 2, 0, parent);
      box(0.10, H, 0.12, fMat, s * (W / 2 - 0.05), H / 2, 0, parent);
    }
    box(1.84, 0.12, 0.14, fMat, 0, H - 0.02, 0, parent);
    box(1.84, 0.045, 0.20, fMat, 0, 0.025, 0, parent);
  };

  const variants = {};
  // 地标正门的门扇、把手、按钮和门洞共用外立面图纸的米制尺寸。
  {
    const group=new THREE.Group(),leafW=1.47;
    const leaf=side=>{
      const door=new THREE.Group();
      door.position.set(side*.77,1.51,0);
      const pane=box(leafW,3,.08,glassMat,0,0,0,door);
      if(live){
        // One sheet, so the lobby is composited exactly once. The original
        // leaf width, contact thickness and breakable owner stay unchanged.
        pane.geometry=new THREE.PlaneGeometry(1,1);
        pane.name='entry:lobby-glass';
        pane.material=SURFACE3.apply(new THREE.MeshStandardMaterial({
          color:0x558097,roughness:.14,metalness:.06,transparent:true,
          opacity:.26,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true
        }),'glass');
        pane.material.tideSurface.lobbyPane=true;
      }
      for(const t of [-1,1]){
        box(.041,3,.098,frameMat,t*.715,0,0,door);
        box(1.392,.067,.101,metalLeafMat,0,t*1.46,0,door);
        box(.042,.9,.044,accentMat,-side*.66,-.06,t*.104,door);
        for(const y of [-.41,.29])box(.05,.048,.077,metalLeafMat,-side*.66,y,t*.071,door);
        box(1.38,.018,.009,accentMat,0,-.239,t*.044,door);
      }
      box(1.39,.107,.098,metalLeafMat,0,-1.375,0,door);
      box(.1,3,.43,frameMat,side*1.55,1.5,-.155,group);
      group.add(door);
      return door;
    };
    box(3.2,.066,.18,frameMat,0,3.029,-.031,group);
    box(3.18,.019,.208,metalLeafMat,0,.009,0,group);
    box(.13,.28,.052,frameMat,1.70,1.14,-.101,group);
    box(.074,.074,.016,accentMat,1.70,1.14,-.069,group);
    variants.skyline={group,left:leaf(-1),right:leaf(1),leafW};
    group.visible=false;
    g.add(group);
  }
  // 门诊的中央两扇玻璃与固定侧窗等高、同一条防撞带。开启后退入侧窗前的独立轨道。
  for(const gate of [HospitalPlan.main,HospitalPlan.outpatient]){
    const group=new THREE.Group(),leafW=gate.half;
    function leaf(side){
      const door=new THREE.Group();
      door.position.set(side*leafW/2,1.529,.078);
      box(leafW-.012,2.766,.048,glassMat,0,0,0,door);
      box(leafW-.01,.087,.058,accentMat,0,-.229,0,door);
      for(const edge of [-1,1])box(.03,2.767,.061,frameMat,edge*(leafW/2-.015),0,0,door);
      group.add(door);
      return door;
    }
    variants[gate.id]={group,left:leaf(-1),right:leaf(1),leafW,clinic:true};
    group.visible=false;
    g.add(group);
  }
  // 清岬双扇玻璃门。开足时两扇收在侧窗前，和图纸上的停放中心一致。
  {
    const group=new THREE.Group(),leafW=1.622;
    const leaf=side=>{
      const door=new THREE.Group();
      door.position.set(side*.815,1.64,.014);
      box(leafW,2.925,.045,glassMat,0,0,0,door);
      box(leafW,.178,.036,accentMat,0,-.364,.042,door);
      for(const edge of [-1,1])box(.038,2.926,.065,frameMat,edge*.797,0,0,door);
      group.add(door);
      return door;
    };
    variants.station={group,left:leaf(-1),right:leaf(1),leafW};
    group.visible=false;
    g.add(group);
  }

  // 1. glass_auto: 现代自动玻璃滑门（感应横梁 + 防撞腰带 + 双面竖拉手）
  {
    const v = new THREE.Group();
    addSurround(v, { solidSide: false });
    box(0.36, 0.065, 0.09, darkTrimMat, 0, H - 0.02, 0.065, v);
    box(W * 0.58, 0.045, 0.05, lampMat, 0, H + 0.06, 0.05, v);
    const lw = W * 0.47, lh = H - 0.22;
    const makeLeaf = (side) => {
      const leaf = new THREE.Group();
      leaf.position.set(side * W * 0.235, H / 2 - 0.02, 0.092);
      box(lw, lh, 0.055, glassMat, 0, 0, 0, leaf);
      box(lw, 0.05, 0.064, frameMat, 0, lh * 0.5 - 0.025, 0, leaf);
      box(lw, 0.06, 0.064, frameMat, 0, -lh * 0.5 + 0.03, 0, leaf);
      box(lw - 0.02, 0.072, 0.06, frostMat, 0, -0.02, 0, leaf);
      const hx = -side * (W * 0.235 - 0.08);
      pull(leaf,hx,1.08-(H/2-.02),.72);
      v.add(leaf);
      return leaf;
    };
    const left = makeLeaf(-1), right = makeLeaf(1);
    v.visible = false; g.add(v);
    variants.glass_auto = { group: v, left, right };
    const gallery=new THREE.Group();
    function glazed(side){
      const leaf=new THREE.Group();
      leaf.position.set(side*.444,1.23,-.005);
      box(.875,2.314,.043,glassMat,0,0,0,leaf);
      box(.049,2.314,.098,frameMat,side*.416,0,0,leaf);
      box(.035,2.311,.05,frameMat,-side*.425,0,0,leaf);
      box(.87,.055,.024,frostMat,0,-.383,.032,leaf);
      box(.042,.816,.068,accentMat,-side*.358,-.04,.065,leaf);
      gallery.add(leaf);
      return leaf;
    }
    variants.gallery={group:gallery,left:glazed(-1),right:glazed(1),leafW:.875};
    box(1.87,.086,.118,frameMat,0,2.371,.013,gallery);
    for(const side of [-1,1])box(.049,2.393,.098,frameMat,side*.886,1.235,-.015,gallery);
    gallery.visible=false;
    g.add(gallery);
  }

  // 2. hotel_brass: 酒店/地标黄铜红木对开门（双面铜框格窗 + 铜踢脚 + 暖灯饰带）
  {
    const v = new THREE.Group();
    addSurround(v, { solidSide: false, sideMat: warmGlassMat });
    box(1.90, 0.14, 0.20, accentMat, 0, H + 0.04, 0.02, v);
    box(W * 0.86, 0.05, 0.07, lampMat, 0, H + 0.11, 0.07, v);
    const lw = W * 0.47, lh = H - 0.18;
    const makeLeaf = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * HX, 0, 0.035);
      const cx = -side * lw * 0.5;
      // 门扇外框、下踢脚板与玻璃格栅
      box(lw, 0.62, 0.062, leafMat, cx, 0.35, 0, pivot);
      box(lw - 0.02, 0.14, 0.068, accentMat, cx, 0.11, 0, pivot);
      box(0.065, lh, 0.064, leafMat, cx - lw * 0.5 + 0.032, H / 2 - 0.02, 0, pivot);
      box(0.065, lh, 0.064, leafMat, cx + lw * 0.5 - 0.032, H / 2 - 0.02, 0, pivot);
      box(lw, 0.08, 0.064, leafMat, cx, H - 0.13, 0, pivot);
      box(lw - 0.11, 1.50, 0.036, warmGlassMat, cx, 1.41, 0, pivot);
      for (const my of [1.14, 1.66]) box(lw - 0.10, 0.034, 0.052, accentMat, cx, my, 0, pivot);
      box(0.03, 1.50, 0.052, accentMat, cx, 1.41, 0, pivot);
      const hx = -side * (lw - 0.09);
      pull(pivot,hx,1.08,.60);
      v.add(pivot);
      return pivot;
    };
    const left = makeLeaf(-1), right = makeLeaf(1);
    v.visible = false; g.add(v);
    variants.hotel_brass = { group: v, left, right, leafW: lw };
  }

  // 3. wood_home: 民居实木单开门（木套侧板 + 嵌线板 + 暖色十字小窗 + 黄铜球把手 + 门廊壁灯）
  {
    const v = new THREE.Group();
    addSurround(v, { solidSide: true, sideMat: frameMat });
    box(0.32, 0.16, 0.14, frameMat, 0, H + 0.08, 0.06, v);
    box(0.24, 0.10, 0.10, lampMat, 0, H + 0.08, 0.11, v);
    const lw = W * 0.94, lh = H - 0.16;
    const pivot = new THREE.Group();
    pivot.position.set(-HX, 0, 0.035);
    const cx = lw * 0.5;
    // 十字亮窗有实际透光口，木板和双面嵌线都止于窗框。
    const bottom=1.53,top=1.91,side=(lw-.46)/2;
    box(lw,bottom-.04,.06,leafMat,cx,(bottom+.04)/2,0,pivot);
    box(lw,lh+.04-top,.06,leafMat,cx,(lh+.04+top)/2,0,pivot);
    for(const s of [-1,1]){
      box(side,top-bottom,.06,leafMat,cx+s*(lw-side)/2,1.72,0,pivot);
      box(lw*.68,.68,.016,leafAltMat,cx,.56,s*.034,pivot);
      box(lw*.68,.24,.016,leafAltMat,cx,1.31,s*.034,pivot);
      box(.048,.46,.081,frameMat,cx+s*.254,1.72,0,pivot);
      box(.46,.04,.081,frameMat,cx,1.72+s*.21,0,pivot);
    }
    hardware(FrontageModels.mesh('postSlot'),pivot,cx,.96);
    hardware(FrontageModels.mesh('roundKnob'),pivot,lw-.11,1.02);
    // 顶部十字格亮窗
    box(0.46, 0.38, 0.068, warmGlassMat, cx, 1.72, 0, pivot);
    box(0.48, 0.034, 0.074, frameMat, cx, 1.72, 0, pivot);
    box(0.034, 0.40, 0.074, frameMat, cx, 1.72, 0, pivot);
    v.add(pivot);
    v.visible = false; g.add(v);
    variants.wood_home = { group: v, left: pivot, right: null, leafW: lw };
  }

  // 4. apt_security: 公寓/校园/诊所单元防盗门（钢框 + 竖向观察玻璃 + 门禁键盘 + 不锈钢推拉杆）
  {
    const v = new THREE.Group();
    addSurround(v, { solidSide: true, sideMat: metalAltMat });
    // 右门框门禁对讲机
    hardware(FrontageModels.mesh('intercom'),v,.66,1.24,.08);
    box(0.05, 0.03, 0.02, ledMat, 0.66, 1.31, 0.105, v);
    box(W * 0.52, 0.04, 0.06, lampMat, 0, H + 0.05, 0.05, v);
    const lw = W * 0.94, lh = H - 0.16;
    const pivot = new THREE.Group();
    pivot.position.set(-HX, 0, 0.035);
    const cx = lw * 0.5;
    // 左右钢门柱 + 底部踢脚 + 竖窗
    box(0.28, lh, 0.064, metalLeafMat, 0.14, lh * 0.5 + 0.04, 0, pivot);
    box(0.32, lh, 0.064, metalLeafMat, lw - 0.16, lh * 0.5 + 0.04, 0, pivot);
    box(lw, 0.56, 0.064, metalLeafMat, cx, 0.32, 0, pivot);
    box(lw, 0.24, 0.064, metalLeafMat, cx, lh - 0.08, 0, pivot);
    box(lw - 0.04, 0.22, 0.07, accentMat, cx, 0.15, 0, pivot);
    box(lw - 0.58, lh - 0.78, 0.04, glassMat, cx - 0.02, 1.32, 0, pivot);
    box(lw - 0.56, 0.035, 0.06, accentMat, cx - 0.02, 1.08, 0, pivot);
    pull(pivot,lw-.14,1.08,.58);
    v.add(pivot);
    v.visible = false; g.add(v);
    variants.apt_security = { group: v, left: pivot, right: null, leafW: lw };
  }

  // 5. qilou_lattice: 骑楼/老街木格栅推拉门（雕木下裙 + 2x3 木格子暖窗 + 铜环拉手）
  {
    const v = new THREE.Group();
    addSurround(v, { solidSide: true, sideMat: leafAltMat });
    // 传统花格横楣
    box(1.84, 0.18, 0.16, frameMat, 0, H + 0.03, 0.01, v);
    box(W * 0.72, 0.055, 0.06, lampMat, 0, H + 0.03, 0.085, v);
    const lw = W * 0.47, lh = H - 0.20;
    const makeLeaf = (side) => {
      const leaf = new THREE.Group();
      leaf.position.set(side * W * 0.235, H / 2 - 0.02, 0.092);
      // 实木下裙板 + 外框
      box(lw, 0.74, 0.058, leafMat, 0, -lh * 0.5 + 0.37, 0, leaf);
      box(lw - 0.08, 0.52, 0.066, leafAltMat, 0, -lh * 0.5 + 0.37, 0, leaf);
      box(0.055, lh, 0.06, leafMat, -lw * 0.5 + 0.028, 0, 0, leaf);
      box(0.055, lh, 0.06, leafMat, lw * 0.5 - 0.028, 0, 0, leaf);
      box(lw, 0.07, 0.068, leafMat, 0, lh * 0.5 - 0.035, 0, leaf);
      // 暖色纸窗/磨砂玻璃 + 格栅木条
      const gH = lh - 0.80, gY = 0.34;
      box(lw - 0.09, gH, 0.032, warmGlassMat, 0, gY, 0, leaf);
      box(0.032, gH, 0.062, frameMat, 0, gY, 0, leaf);
      for (const ry of [-0.42, 0, 0.42]) box(lw - 0.11, 0.032, 0.054, frameMat, 0, gY + ry, 0, leaf);
      const hx = -side * (W * 0.235 - 0.085);
      hardware(FrontageModels.mesh('brassRing'),leaf,hx,-.10);
      v.add(leaf);
      return leaf;
    };
    const left = makeLeaf(-1), right = makeLeaf(1);
    v.visible = false; g.add(v);
    variants.qilou_lattice = { group: v, left, right };
  }

  // 6. cafe_french: 街铺/餐馆彩漆法式对开门（分格玻璃 + 营业中挂牌 + 铜拉手）
  {
    const v = new THREE.Group();
    addSurround(v, { solidSide: false, sideMat: glassMat });
    box(W * 0.70, 0.045, 0.06, lampMat, 0, H + 0.055, 0.06, v);
    const lw = W * 0.47, lh = H - 0.18;
    const makeLeaf = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * HX, 0, 0.035);
      const cx = -side * lw * 0.5;
      box(lw, 0.68, 0.058, leafMat, cx, 0.38, 0, pivot);
      for (const zf of [-0.032, 0.032]) box(lw - 0.11, 0.46, 0.014, leafAltMat, cx, 0.38, zf, pivot);
      box(0.06, lh, 0.058, leafMat, cx - lw * 0.5 + 0.03, H / 2 - 0.02, 0, pivot);
      box(0.06, lh, 0.058, leafMat, cx + lw * 0.5 - 0.03, H / 2 - 0.02, 0, pivot);
      box(lw, 0.075, 0.058, leafMat, cx, H - 0.13, 0, pivot);
      box(lw - 0.10, 1.44, 0.032, glassMat, cx, 1.44, 0, pivot);
      for (const my of [1.20, 1.70]) box(lw - 0.09, 0.034, 0.05, leafMat, cx, my, 0, pivot);
      if(side<0)hardware(FrontageModels.mesh('greeting'),pivot,cx,1.46,.026);
      const hx = -side * (lw - 0.08);
      pull(pivot,hx,1.06,.42);
      v.add(pivot);
      return pivot;
    };
    const left = makeLeaf(-1), right = makeLeaf(1);
    v.visible = false; g.add(v);
    variants.cafe_french = { group: v, left, right, leafW: lw };
  }

  // 7. shutter_roll: 仓库/五金铺/停车库瓦楞金属卷帘门（顶部卷盒 + 逐片向上卷收的金属条）
  {
    const v = new THREE.Group();
    addSurround(v, { solidSide: true, sideMat: metalAltMat });
    // 顶部厚重卷帘门盒
    box(1.88, 0.26, 0.26, frameMat, 0, H + 0.07, 0.07, v);
    box(0.14, 0.08, 0.06, lampMat, 0.72, H + 0.07, 0.19, v);
    const curtain = new THREE.Group();
    curtain.position.set(0, 0, 0.035);
    const slats = [];
    const slW = W * 0.96;
    for (let i = 0; i < 12; i++){
      const sy = 0.18 + i * 0.18;
      const m = box(slW, 0.172, 0.046, i % 2 ? metalAltMat : metalLeafMat, 0, sy, 0, curtain);
      m.userData.baseY = sy;
      slats.push(m);
    }
    const bottomBar = new THREE.Group();
    bottomBar.position.set(0, 0.065, 0);
    box(slW + 0.02, 0.095, 0.072, darkTrimMat, 0, 0, 0, bottomBar);
    for (const zf of [-0.042, 0.042]) box(0.18, 0.045, 0.024, accentMat, 0, 0.01, zf, bottomBar);
    curtain.add(bottomBar);
    v.add(curtain);
    v.visible = false; g.add(v);
    variants.shutter_roll = { group: v, left: curtain, right: null, slats, bottomBar };
  }

  // 8. industrial_steel: 工厂/物流重型防火钢门（钢框 + 高位视窗 + 黄黑警示带 + 横向逃生推杆 + 工业防爆灯）
  {
    const v = new THREE.Group();
    addSurround(v, { solidSide: true, sideMat: frameMat });
    box(0.36, 0.14, 0.14, darkTrimMat, 0, H + 0.07, 0.05, v);
    box(0.26, 0.08, 0.08, lampMat, 0, H + 0.07, 0.10, v);
    const lw = W * 0.94, lh = H - 0.16;
    const pivot = new THREE.Group();
    pivot.position.set(-HX, 0, 0.035);
    const cx = lw * 0.5;
    box(lw, lh, 0.066, metalLeafMat, cx, lh * 0.5 + 0.04, 0, pivot);
    // 眼平高位小钢框视窗
    box(0.40, 0.36, 0.078, darkTrimMat, cx, 1.72, 0, pivot);
    box(0.30, 0.26, 0.084, glassMat, cx, 1.72, 0, pivot);
    hardware(FrontageModels.mesh('caution'),pivot,cx,.24);
    for (const zf of [-0.038, 0.038]){
      // 横向金属逃生推杆
      box(lw * 0.78, 0.052, 0.045, frostMat, cx, 1.04, zf * 1.4, pivot);
    }
    v.add(pivot);
    v.visible = false; g.add(v);
    variants.industrial_steel = { group: v, left: pivot, right: null, leafW: lw };
  }

  g.visible = false;

  let active=variants.glass_auto,lampBase;
  const colliders=[{},{}];
  const rig={get parts(){return active;},group:g,W,H,colliders,style:'glass_auto',mode:'slide',swingSign:1,place,pose,impact};

  function place(b,x,z,nx,nz){
    const {style,mode,frame,leaf,accent,glass,lamp}=BuildingDoors.doorSpec(b);
    active.group.visible=false;
    active=b.skyline?variants.skyline:b.hospital?variants[b.id]:b.policeStation?variants.station:b.planningHall?variants.gallery:variants[style];
    rig.W=b.skyline?3.2:b.hospital?active.leafW*2:b.policeStation?3.44:b.planningHall?1.776:W;
    rig.H=b.skyline?3.01:b.hospital?2.92:b.policeStation?3.14:H;
    active.group.visible=true;
    rig.building=b;
    rig.style=style;
    rig.mode=mode;
    rig.swingSign=1;
    frameMat.color.setHex(frame);
    leafMat.color.setHex(leaf);
    leafAltMat.color.setHex(ColorHex.shade(leaf,.78));
    metalLeafMat.color.setHex(leaf);
    metalAltMat.color.setHex(ColorHex.shade(leaf,.80));
    accentMat.color.setHex(accent);
    glassMat.color.setHex(glass);
    glassMat.opacity=b.skyline?.95:b.hospital||b.planningHall?.28:.44;
    warmGlassMat.color.setHex(glass);
    lampBase=lamp;
    lampMat.color.setHex(lamp);
    if(live&&!b.hospital&&!b.planningHall)EntryPanels.bindMoving(active,b,lampMat);
    g.position.set(x,0,z);
    g.rotation.y=Math.atan2(nx,nz);
    g.visible=true;
  }

  // 门扇中心从自身枢轴推算，撞碎玻璃后门框仍可接触。
  function panel(index,leaf,w,d,offset=0,low=.04,high=2.26){
    const col=colliders[index],a=leaf.rotation.y;
    col.lx=leaf.position.x+offset*Math.cos(a);
    col.lz=(rig.mode==='slide'&&!active.clinic&&active!==variants.skyline?.035:leaf.position.z)-offset*Math.sin(a);
    col.w=w;col.d=d;col.dyaw=a;col.low=low;col.high=high;
    col.visible=leaf.visible;
  }
  // 命中时逆变换到各门扇坐标，比较接触点到实际板面的距离。
  // 保存门扇编号、卷帘片编号和局部落点，重新挂接门厅时不依赖旧的节点引用。
  function impact(wx,wy,wz,direction){
    const nx=Math.sin(g.rotation.y),nz=Math.cos(g.rotation.y);
    const u=(wx-g.position.x)*nz-(wz-g.position.z)*nx;
    const v=(wx-g.position.x)*nx+(wz-g.position.z)*nz;
    let best=Infinity,mark=null;
    for(const [side,joint] of [active.left,active.right,active.group].entries()){
      if(!joint)continue;
      const angle=joint.rotation.y,c=Math.cos(angle),s=Math.sin(angle);
      const x=(u-joint.position.x)*c-(v-joint.position.z)*s;
      const z=(u-joint.position.x)*s+(v-joint.position.z)*c;
      const y=wy-g.position.y-joint.position.y;
      const approach=direction.dx*(nx*c+nz*s)+direction.dz*(nz*c-nx*s);
      const face=Math.abs(approach)>.0001?(approach>0?-1:1):(z<0?-1:1);
      const slats=side===0&&active.slats;
      const nodes=slats||active.batches.find(o=>o.mesh.parent===joint)?.nodes;
      if(!nodes)continue;
      for(const [i,n] of nodes.entries()){
        if(!n.userData.finish||slats&&!n.visible)continue;
        const a=n.position,r=n.scale;
        const dx=x-a.x,dy=y-a.y;
        const px=clamp(dx,-r.x/2,r.x/2),py=clamp(dy,-r.y/2,r.y/2);
        const front=face*a.z+r.z/2;
        // 共面的压条、门芯和玻璃叠合时，选择迎击面的最外一层。
        const depth=face*(joint.position.z+(a.z+face*r.z/2)*c-(a.x+px)*s);
        // The sill and jamb can stand in front of a closed roller. Compare
        // depths in the door frame, including the panel's own translation.
        const score=(dx-px)**2+(dy-py)**2+Math.max(0,Math.abs(z)-front)**2-depth*.00001;
        if(score>=best)continue;
        best=score;
        const fit=(size,d)=>Math.min(.31,size*.77,Math.max(.043,1.84*(size/2-Math.abs(d))));
        const sx=fit(r.x,px),sy=fit(r.y,py),span=Math.min(sx,sy),finish=n.userData.finish;
        // A timber split follows the grain. A scrape along a narrow slat
        // can extend horizontally but cannot cross either folded edge.
        const width=finish==='metal'?Math.min(sx,span*5):span;
        const height=finish==='wood'?Math.min(sy,span*5):span;
        const rx=Math.max(0,r.x/2-width*.52),ry=Math.max(0,r.y/2-height*.52);
        mark={side,strip:slats?i:null,face,finish,width,height,
          x:a.x+clamp(px,-rx,rx),y:(slats?0:a.y)+clamp(py,-ry,ry),z:(front+.0014)*face};
      }
    }
    return mark;
  }
  let chip,contact,lastDent;
  function showDamage(){
    const dent=AssetDamage.wound(rig.leafOwner.wreckKey)?.dent;
    if(!dent||rig.leafOwner.broken){
      if(chip)chip.visible=false;
      lastDent=contact=null;
      return;
    }
    if(lastDent!==dent){
      lastDent=dent;
      const mark=dent.entry||impact(dent.x,dent.y,dent.z,dent);
      contact=mark&&{...mark,joint:mark.side===2?active.group:mark.side?active.right:active.left,
        strip:mark.strip==null?null:active.slats[mark.strip]};
      if(contact){
        const {finish,width,height}=contact;
        const geometry=EntryPanels.impact(finish);
        if(!chip){
          chip=new THREE.Mesh(geometry,RIG.matBody());
          chip.name='entry-contact';
          g.add(chip);
        }
        chip.geometry=geometry;
        chip.scale.set(width,height,1);
        const seed=BuildingDoors.doorSpec(rig.building).seed;
        chip.rotation.order='YXZ';
        chip.rotation.z=((seed%31)-15)*(finish==='glass'?.065:finish==='wood'?.009:.02)*Math.min(width/height,height/width);
      }
    }
    if(!chip)return;
    chip.visible=!!contact&&(!contact.strip||contact.strip.visible);
    if(chip.visible){
      const {joint,strip,x,y,z,face}=contact;
      chip.position.set(x,y+(strip?.position.y||0),z).applyQuaternion(joint.quaternion).add(joint.position);
      chip.rotation.y=joint.rotation.y+(face<0?Math.PI:0);
    }
  }
  function pose(k,lobby=false){
    // 关闭且无可见内景时只画合批门。保留父节点、门扇姿态和实时接触体。
    active.group.visible=active!==variants.station&&(lobby||k>0&&!rig.leafOwner.broken||!EntryPanels.registered(rig.building));
    const {left,right,leafW,slats,bottomBar}=active;
    const visible=!rig.leafOwner.broken;
    left.visible=visible;
    if(right)right.visible=visible;
    colliders[1].visible=false;
    if(rig.mode==='slide'){
      right.position.x=active===variants.skyline?.77+k*1.485:active.clinic?leafW*(.5+k):active===variants.station?.815+k*1.606:leafW?.444+k*.87:W*(.235+k*.4);
      left.position.x=-right.position.x;
      for(const [i,leaf] of [left,right].entries()){
        if(active===variants.skyline)panel(i,leaf,leafW,.08,0,.01,3.01);
        else if(active.clinic)panel(i,leaf,leafW,.061,0,.14,2.92);
        else if(active===variants.station)panel(i,leaf,leafW,.055,0,.18,3.1);
        else panel(i,leaf,leafW||W*.47,.055);
      }
    }else if(rig.mode==='roller'){
      const lift=k*(H-.24);
      bottomBar.position.y=.065+lift;
      for(const slat of slats){
        slat.position.y=slat.userData.baseY+lift;
        slat.visible=visible&&slat.position.y<H-.10;
      }
      panel(0,left,W*.96,.064,0,.04+lift,H-.10);
      colliders[0].visible=visible&&.04+lift<H-.18;
    }else{
      left.rotation.y=rig.swingSign*k*(right?1.60:1.62);
      panel(0,left,leafW,right?.062:.064,leafW*.5);
      if(right){
        right.rotation.y=-left.rotation.y;
        panel(1,right,leafW,.062,-leafW*.5);
      }
    }
    if(live)showDamage();
    lampMat.opacity=visible?.69+k*.25:.69;
    lampMat.color.setHex(visible&&k>.6?0xa7f5cd:lampBase);
  }
  return rig;
}

// 只在新配色首次使用时采样一次闭门姿态。贴近时保留五金网格，远处只投影正面。
const EntryPanels=(()=>{
  const templates=new Map(),owners=new WeakSet();
  let source,material;
  // 三套共享断纹，木材顺纹劈裂，金属露底，玻璃裂纹向末梢收窄。
  const imprints=new Map();
  function impact(finish){
    if(imprints.has(finish))return imprints.get(finish);
    const vertices=[],colors=[];
    const glass=finish==='glass',wood=finish==='wood';
    const edge=new THREE.Color(glass?0x98c3ce:wood?0xbf8454:0x849399);
    const core=new THREE.Color(glass?0x183843:wood?0x321809:0x142425);
    function score(points,width){
      let prev;
      for(let i=0;i<points.length;i++){
        const [x,y]=points[i], [u,v]=points[Math.max(0,i-1)], [a,b]=points[Math.min(points.length-1,i+1)];
        const scale=width*(1-i/(points.length-1)*.98)/Math.hypot(a-u,b-v);
        const dx=(v-b)*scale,dy=(a-u)*scale;
        // 共用折点两侧的截面，芯部与外露的细边相接，避免尖角处叠面。
        const next=[-1,glass?.23:.59,1].map(k=>[x+dx*k,y+dy*k,0]);
        if(prev)for(let j=0;j<2;j++){
          const c=j?edge:core;
          for(const v of [prev[j+1],prev[j],next[j],prev[j+1],next[j],next[j+1]]){
            vertices.push(...v);
            colors.push(c.r,c.g,c.b);
          }
        }
        prev=next;
      }
    }
    if(glass){
      score([[0,0],[.08,.05],[.19,.07],[.27,.21],[.41,.32]],.021);
      score([[.19,.07],[.28,.03],[.38,.01]],.013);
      score([[0,0],[-.05,-.12],[-.13,-.16],[-.19,-.33],[-.25,-.39]],.018);
      score([[0,0],[-.09,.05],[-.13,.17],[-.27,.26]],.012);
      score([[-.13,-.16],[.04,-.22],[.1,-.29]],.01);
    }else if(wood){
      score([[.02,-.07],[-.02,.05],[.02,.16],[.01,.32],[.04,.44]],.032);
      score([[0,0],[.01,-.14],[-.03,-.24],[-.02,-.4]],.017);
      score([[-.06,.03],[-.095,.16],[-.081,.25]],.009);
      score([[.074,.09],[.06,-.01],[.092,-.22]],.007);
    }else{
      score([[-.29,-.07],[-.17,-.02],[-.08,-.036],[.08,.038],[.33,.048],[.42,.08]],.027);
      score([[-.27,.024],[-.12,.063],[.19,.09]],.009);
      score([[-.1,-.12],[.08,-.051],[.21,-.043]],.011);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    geo.__keep=true;
    imprints.set(finish,geo);
    return geo;
  }
  function sample(b){
    if(!source){
      source=entryDoor();
      source.leafOwner={broken:false};
      material=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',true);
      material.__keep=true;
    }
    source.place(b,0,0,0,1);
    source.pose(0,true);
    source.group.updateMatrixWorld(true);
    return source.parts;
  }
  function part(node,spec,m){
    const finish=node.userData.finish;
    const pane=finish==='glass';
    const c=finish?node.material.color.getHex():spec.accent;
    return {g:node.geometry,c:pane?ColorHex.mixHex(0x19252a,c,node.material.opacity):c,
      finish:SURFACE3.codes[finish||'metal'],m};
  }
  const printed=node=>['intercom','greeting','caution'].includes(node.geometry.name);
  // 门厅激活时仍按闭门模板的通道、色值和五金分组。只改变原铰链和滑轨，
  // 不烘入遮住门洞的深色背板。卷帘片需要各自沿 Y 轴运动。
  function bindMoving(active,b,lamp){
    const model=template(b),spec=BuildingDoors.doorSpec(b);
    if(!active.batches){
      active.batches=[];
      for(const joint of [active.group,active.left,active.right,active.bottomBar]){
        if(!joint)continue;
        const nodes=joint.children.filter(n=>n.isMesh&&n.material!==lamp&&n.name!=='entry:lobby-glass'&&!printed(n)&&!active.slats?.includes(n));
        if(!nodes.length)continue;
        for(const n of nodes){n.updateMatrix();joint.remove(n);}
        const mesh=new THREE.Mesh(nodes[0].geometry,material);
        mesh.receiveShadow=true;
        joint.add(mesh);
        active.batches.push({nodes,mesh});
      }
      for(const mesh of active.slats||[]){
        const node=mesh.clone();
        node.matrix.identity();
        active.batches.push({nodes:[node],mesh});
      }
    }
    model.moving??=active.batches.map(({nodes})=>{
      const geometry=RIG.bake(nodes.map(node=>part(node,spec,node.matrix)));
      geometry.__keep=true;
      return geometry;
    });
    active.batches.forEach(({mesh},i)=>{
      mesh.geometry=model.moving[i];
      mesh.material=material;
    });
  }
  function template(b){
    const spec=BuildingDoors.doorSpec(b);
    const key=[b.skyline?'skyline':b.policeStation?'station':b.planningHall?'gallery':spec.style,spec.frame,spec.leaf,spec.glass,spec.lamp,spec.accent].join('/');
    if(templates.has(key))return templates.get(key);
    const {group}=sample(b),parts=[],faces=[],markings=[];
    group.traverseVisible(node=>{
      if(!node.isMesh)return;
      const m=node.matrixWorld.clone(),item=part(node,spec,m);
      // 带印字、键盘或警示条的五金使用原图集与切线，不能烘成纯色金属。
      if(printed(node)){
        const source=FrontageModels.model(node.geometry.name);
        markings.push({source:{...source,name:'entry-'+source.name},matrix:m});
        return;
      }
      if(b.planningHall&&node.userData.finish==='glass'&&node.scale.y>2)return;
      parts.push(item);
      if(node.userData.finish){
        const [w,h,d]=node.scale.toArray(),[u,y,v]=new THREE.Vector3().setFromMatrixPosition(m).toArray();
        if(v<-.001)return;
        faces.push({g:new THREE.PlaneGeometry(w,h),c:item.c,finish:item.finish,
          m:new THREE.Matrix4().makeTranslation(u,y,v+d/2)});
      }else{
        // 五金自带多级网格，中景保留把手轮廓。
        const low=node.geometry.lods.at(-1).geometry;
        faces.push({...item,g:low,hardware:true});
      }
    });
    // 只有门组件带内衬。碎门时它和门扇一起裁掉，外壳不再另铺背板。
    const lining={g:new THREE.PlaneGeometry(1.84,2.37),c:0x19252a,finish:SURFACE3.codes.metal,
      m:new THREE.Matrix4().makeTranslation(0,1.185,-.035)};
    if(!b.skyline&&!b.planningHall){parts.push(lining);faces.push(lining);}
    const geometry=RIG.bake(parts);
    const flat=RIG.bake(faces),tiny=RIG.bake(faces.filter(f=>!f.hardware));
    for(const g of [geometry,flat,tiny]){
      g.computeBoundingSphere();
      g.__keep=true;
    }
    geometry.lods=[{geometry,pixels:94},{geometry:flat,pixels:24},{geometry:tiny,pixels:0}];
    const result={name:'entry-'+key,geometry,material,markings,padding:2.2,receiveShadow:true};
    templates.set(key,result);
    return result;
  }
  function model(b){owners.add(b);return template(b);}
  // 老宅沿用木格门扇，双扇完全收进薄隔墙。每层只装配一套门框和左右扇网格。
  function houseKit(floor,height){
    const b={id:'home-lattice-'+floor,district:'oldtown',kind:'shop'};
    const spec=BuildingDoors.doorSpec(b),{left,right}=sample(b);
    const frame=[],head=height-.165;
    function rail(x,y,z,w,h,d,c,finish='wood'){
      RIG.addPart(frame,new THREE.BoxGeometry(w,h,d),c,x,y,z);
      frame.at(-1).finish=SURFACE3.codes[finish];
    }
    for(const s of [-1,1]){
      // 墙端在 ±1，踢脚压线最远伸至 ±.985。内衬与压线留出明确高差。
      rail(s*1.028,head/2,0,.132,head,.264,spec.frame);
      for(const face of [-1,1]){
        rail(s*1.067,head/2,face*.139,.068,head,.026,spec.leaf);
        rail(s*.985,head/2,face*.129,.019,head,.028,spec.accent,'metal');
      }
      rail(s*1.023,.127,0,.144,.254,.321,spec.leaf);
      rail(0,head+.054,s*.112,2.27,.085,.064,spec.frame);
      rail(0,head+.011,s*.142,2.16,.018,.016,spec.accent,'metal');
      rail(0,.009,s*.063,1.92,.018,.019,spec.accent,'metal');
    }
    rail(0,head+.082,0,2.17,.165,.254,spec.leaf);
    // Keep the interior doors frosted. The two exterior doors share one
    // clear sheet per moving leaf, fitted to the original glazing rebate.
    const clear=SURFACE3.apply(new THREE.MeshStandardMaterial({
      color:0xd4e4e9,transparent:true,opacity:.08,depthWrite:false,
      side:THREE.DoubleSide,roughness:.1,forceSinglePass:true
    }),'glass');
    clear.tideSurface.courtyard=true;
    const sheet=new THREE.PlaneGeometry(1,1);
    function leaf(parent,courtyard=false){
      const parts=[];
      let pane=null;
      for(const child of parent.children){
        const m=child.matrix.clone();
        // 加宽格窗而保留铜拉环的原始直径。
        if(child.userData.finish)m.premultiply(new THREE.Matrix4().makeScale(.997/.517,(head-.038)/2.16,1));
        else m.elements[12]*=.997/.517;
        if(courtyard&&child.userData.finish==='glass'){
          pane=m;
        }else parts.push(part(child,spec,m));
      }
      return {solid:RIG.bake(parts),pane};
    }
    // Shadow the entire rebate including the 19 mm track gap and centre seam.
    // One simple caster per moving leaf follows its transform and visibility.
    const shade=new THREE.BoxGeometry(1.012,head+.016,.058);
    const surround={solid:RIG.bake(frame)};
    const inside=[surround,leaf(left),leaf(right)];
    const outside=floor===0?[surround,leaf(left,true),leaf(right,true)]:inside;
    return (courtyard=false)=>{
      const group=new THREE.Group();
      group.name='home-door-'+floor;
      for(const {solid,pane} of courtyard?outside:inside){
        const mesh=new THREE.Mesh(solid,material);
        mesh.receiveShadow=true;
        mesh.castShadow=solid===surround.solid;
        if(!mesh.castShadow){
          const shutter=new THREE.Mesh(shade,material);
          shutter.castShadow=shutter._shadowOnly=true;
          mesh.add(shutter);
        }
        if(pane){
          const glass=new THREE.Mesh(sheet,clear);
          glass.matrixAutoUpdate=false;
          glass.matrix.copy(pane);
          glass.matrixWorldNeedsUpdate=true;
          mesh.add(glass);
        }
        group.add(mesh);
      }
      group.children[1].position.y=group.children[2].position.y=head/2;
      return group;
    };
  }
  return {model,bindMoving,houseKit,impact,registered:b=>owners.has(b)};
})();
