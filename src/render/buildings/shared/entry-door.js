// 门框和门扇只建一次。静态立面与可活动门向同一栋楼查询颜色和开合方式。
function entryDoor(){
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
  const signMat = new THREE.MeshStandardMaterial({ color: 0xeae0c8, roughness: 0.72, metalness: 0.05 });

  const block=new THREE.BoxGeometry(1,1,1);
  const box = (w, h, d, mat, x, y, z, parent) => {
    const m=new THREE.Mesh(block,mat);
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

  // 1. glass_auto: 现代自动玻璃滑门（感应横梁 + 防撞腰带 + 双面竖拉手）
  {
    const v = new THREE.Group();
    addSurround(v, { solidSide: false });
    box(0.36, 0.065, 0.09, darkTrimMat, 0, H - 0.02, 0.065, v);
    box(W * 0.58, 0.045, 0.05, lampMat, 0, H + 0.06, 0.05, v);
    const lw = W * 0.47, lh = H - 0.22;
    const makeLeaf = (side) => {
      const leaf = new THREE.Group();
      leaf.position.set(side * W * 0.235, H / 2 - 0.02, 0.035);
      box(lw, lh, 0.055, glassMat, 0, 0, 0, leaf);
      box(lw, 0.05, 0.064, frameMat, 0, lh * 0.5 - 0.025, 0, leaf);
      box(lw, 0.06, 0.064, frameMat, 0, -lh * 0.5 + 0.03, 0, leaf);
      box(lw - 0.02, 0.072, 0.06, frostMat, 0, -0.02, 0, leaf);
      const hx = -side * (W * 0.235 - 0.08);
      for (const zf of [-0.048, 0.048]) box(0.032, 0.72, 0.032, accentMat, hx, 1.08 - (H / 2 - 0.02), zf, leaf);
      v.add(leaf);
      return leaf;
    };
    const left = makeLeaf(-1), right = makeLeaf(1);
    v.visible = false; g.add(v);
    variants.glass_auto = { group: v, left, right };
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
      for (const zf of [-0.052, 0.052]) box(0.036, 0.60, 0.036, accentMat, hx, 1.08, zf, pivot);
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
    box(lw, lh, 0.06, leafMat, cx, lh * 0.5 + 0.04, 0, pivot);
    // 上下立体嵌线门板（双面）
    for (const zf of [-0.034, 0.034]){
      box(lw * 0.68, 0.68, 0.016, leafAltMat, cx, 0.56, zf, pivot);
      box(lw * 0.68, 0.72, 0.016, leafAltMat, cx, 1.58, zf, pivot);
      box(0.22, 0.05, 0.018, accentMat, cx, 0.96, zf, pivot); // 信箱投递口
      box(0.082, 0.082, 0.055, accentMat, lw - 0.11, 1.02, zf * 1.45, pivot); // 球形把手
    }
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
    box(0.13, 0.24, 0.055, darkTrimMat, 0.66, 1.24, 0.08, v);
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
    for (const zf of [-0.05, 0.05]) box(0.036, 0.58, 0.036, accentMat, lw - 0.14, 1.08, zf, pivot);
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
      leaf.position.set(side * W * 0.235, H / 2 - 0.02, 0.035);
      // 实木下裙板 + 外框
      box(lw, 0.74, 0.058, leafMat, 0, -lh * 0.5 + 0.37, 0, leaf);
      box(lw - 0.08, 0.52, 0.066, leafAltMat, 0, -lh * 0.5 + 0.37, 0, leaf);
      box(0.055, lh, 0.06, leafMat, -lw * 0.5 + 0.028, 0, 0, leaf);
      box(0.055, lh, 0.06, leafMat, lw * 0.5 - 0.028, 0, 0, leaf);
      box(lw, 0.07, 0.06, leafMat, 0, lh * 0.5 - 0.035, 0, leaf);
      // 暖色纸窗/磨砂玻璃 + 格栅木条
      const gH = lh - 0.80, gY = 0.34;
      box(lw - 0.09, gH, 0.032, warmGlassMat, 0, gY, 0, leaf);
      box(0.032, gH, 0.056, frameMat, 0, gY, 0, leaf);
      for (const ry of [-0.42, 0, 0.42]) box(lw - 0.08, 0.032, 0.056, frameMat, 0, gY + ry, 0, leaf);
      const hx = -side * (W * 0.235 - 0.085);
      for (const zf of [-0.045, 0.045]) box(0.048, 0.22, 0.034, accentMat, hx, -0.10, zf, leaf);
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
      if (side < 0){
        // 左侧玻璃上的小营业牌
        box(0.22, 0.12, 0.022, signMat, cx, 1.46, 0.025, pivot);
      }
      const hx = -side * (lw - 0.08);
      for (const zf of [-0.046, 0.046]) box(0.032, 0.42, 0.034, accentMat, hx, 1.06, zf, pivot);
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
    // 底部黄黑警示带（双面）
    for (const zf of [-0.038, 0.038]){
      box(lw - 0.06, 0.14, 0.012, accentMat, cx, 0.24, zf, pivot);
      for (let k = -2; k <= 2; k++){
        box(0.085, 0.142, 0.015, darkTrimMat, cx + k * 0.19, 0.24, zf, pivot);
      }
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
  const rig={group:g,W,H,colliders,style:'glass_auto',mode:'slide',swingSign:1,place,pose};

  function place(b,x,z,nx,nz){
    const {style,mode,frame,leaf,accent,glass,lamp}=BuildingDoors.doorSpec(b);
    active.group.visible=false;
    active=variants[style];
    active.group.visible=true;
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
    warmGlassMat.color.setHex(glass);
    lampBase=lamp;
    g.position.set(x,0,z);
    g.rotation.y=Math.atan2(nx,nz);
    g.visible=true;
  }

  // 门扇中心从自身枢轴推算，撞碎玻璃后门框仍可接触。
  function panel(index,leaf,w,d,offset=0,low=.04,high=2.26){
    const col=colliders[index],a=leaf.rotation.y;
    col.lx=leaf.position.x+offset*Math.cos(a);
    col.lz=leaf.position.z-offset*Math.sin(a);
    col.w=w;col.d=d;col.dyaw=a;col.low=low;col.high=high;
    col.visible=leaf.visible;
  }
  function pose(k){
    const {left,right,leafW,slats,bottomBar}=active;
    const visible=!rig.leafOwner.broken;
    left.visible=visible;
    if(right)right.visible=visible;
    colliders[1].visible=false;
    if(rig.mode==='slide'){
      right.position.x=W*(.235+k*.4);
      left.position.x=-right.position.x;
      panel(0,left,W*.47,.055);
      panel(1,right,W*.47,.055);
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
    lampMat.opacity=.69+k*.25;
    lampMat.color.setHex(k>.6?0xa7f5cd:lampBase);
  }
  return rig;
}
