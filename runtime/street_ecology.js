// 阶段二：分区反差式微场景聚落、流式 Jolt 刚体杂物带与鼠视角立体跳跃平台（雨棚/空调外机/货箱/桌底）。
// 不改动 geography.js / lots.js 坐标；围绕玩家流式加载与回收，全部上限可通过 setBudget() 实测调参。
const TideStreetEcology = (() => {
  'use strict';

  const T = typeof TILE !== 'undefined' ? TILE : 40;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const now = () => (typeof G !== 'undefined' && G ? G.t || 0 : 0);

  // 可实测调优的性能预算
  const BUDGET = {
    vignetteRadius: 68,       // 玩家周围激活半径（米）
    retireRadius: 82,         // 超出此半径回收微场景（米）
    maxVignettes: 18,         // 同屏最大活跃微场景聚落数
    maxLooseBodies: 22,       // 由街景生态流式挂载的最大 Jolt 刚体数
    looseActiveRadius: 34,    // 仅在玩家 34m 内挂载真刚体，更远只保留静态聚落外壳
    scanInterval: 0.42        // 扫网格刷新间隔（秒）
  };

  // 分区风格配置：烟火气密集 vs 现代整洁节点
  const DISTRICT_STYLE = {
    oldtown:            { step: 15, pool: ['night_stall', 'produce_stall', 'alley_clutter'] },
    'residential-west': { step: 16, pool: ['produce_stall', 'alley_clutter', 'night_stall'] },
    commercial:         { step: 15, pool: ['night_stall', 'produce_stall', 'cbd_corner', 'alley_clutter'] },
    'cape-village':     { step: 17, pool: ['fish_stand', 'produce_stall', 'alley_clutter'] },
    'cape-strand':      { step: 17, pool: ['fish_stand', 'night_stall', 'plaza_node'] },
    industrial:         { step: 18, pool: ['cargo_bay', 'alley_clutter'] },
    waterfront:         { step: 17, pool: ['fish_stand', 'cargo_bay', 'night_stall'] },
    downtown:           { step: 21, pool: ['cbd_corner', 'plaza_node'] },
    'sail-city':        { step: 21, pool: ['cbd_corner', 'plaza_node'] },
    'sail-quay':        { step: 20, pool: ['plaza_node', 'fish_stand', 'cbd_corner'] },
    'civic-park':       { step: 22, pool: ['plaza_node'] },
    'residential-mid':  { step: 20, pool: ['alley_clutter', 'plaza_node', 'produce_stall'] },
    'sail-north':       { step: 21, pool: ['plaza_node', 'alley_clutter'] },
    'cape-park':        { step: 23, pool: ['plaza_node'] }
  };

  // 7 种微场景聚落定义：含跳跃台阶/雨棚平台（相对中心）、桌底隐蔽区、流式 Jolt 刚体和中心互动
  const VIGNETTE_DEFS = {
    night_stall: {
      name: '大排档夜宵摊', label: '掀翻夜宵热油锅', food: 'chili', highFood: 'durian',
      effect: 'oil', claim: 680,
      loose: [['bottle', -1.25, 0.7], ['can', 1.25, 0.65], ['carton', -1.35, -0.75]],
      // 相对中心偏移 [lx, lz, hw, hd, topY, coverUnder]
      platforms: [
        [-1.05, 0.0, 0.36, 0.36, 0.44, false],  // 塑料凳起跳阶
        [0.0, 0.0, 0.88, 0.56, 0.74, true],     // 折叠餐桌（桌底可藏身！）
        [0.0, -0.05, 1.38, 0.96, 1.88, false]   // 条纹遮雨棚（高空空投点！）
      ]
    },
    produce_stall: {
      name: '骑楼果蔬摊', label: '翻找果蔬筐', food: 'banana', highFood: 'durian',
      effect: 'produce', claim: 420,
      loose: [['apple', -0.95, 0.8], ['orange', 0.9, 0.8], ['crate', 1.35, -0.4]],
      platforms: [
        [-1.1, 0.35, 0.42, 0.36, 0.42, false],  // 水果木箱阶
        [0.0, 0.0, 0.96, 0.54, 0.78, true],     // 摊位木台
        [0.0, -0.1, 1.42, 0.92, 1.84, false]    // 遮阳棚顶
      ]
    },
    alley_clutter: {
      name: '市井攀爬杂物角', label: '踢翻杂物水桶', food: 'cheese', highFood: 'glow',
      effect: 'water', claim: 260,
      loose: [['carton', -1.0, 0.75], ['bucket', 1.1, 0.65], ['can', 0.2, 0.95]],
      // 天然鼠视角三级跳跃楼梯：纸箱(0.42m) -> 空调外机(1.02m) -> 雨棚挑檐(1.76m)
      platforms: [
        [-0.95, 0.05, 0.44, 0.42, 0.42, false],
        [0.0, 0.0, 0.54, 0.44, 1.02, false],
        [0.95, -0.1, 0.78, 0.58, 1.76, true]
      ]
    },
    cargo_bay: {
      name: '货场水泥与油桶堆', label: '咬破水泥袋造陷坑', food: null, highFood: 'coffee',
      effect: 'cement', claim: 920,
      loose: [['drum', -1.25, 0.75], ['cone', 1.25, 0.7], ['crate', 1.35, -0.6]],
      platforms: [
        [-0.85, 0.0, 0.62, 0.56, 0.56, false],
        [0.35, -0.1, 0.74, 0.62, 1.22, false]
      ]
    },
    fish_stand: {
      name: '海鲜活鱼晾晒摊', label: '掀翻活鱼盆', food: 'fish', highFood: 'fish',
      effect: 'fish_wet', claim: 540,
      loose: [['bucket', -1.15, 0.7], ['crate', 1.2, 0.6]],
      platforms: [
        [-1.05, 0.25, 0.42, 0.38, 0.44, false],
        [0.0, 0.0, 0.94, 0.56, 0.74, true],
        [0.0, -0.12, 1.32, 0.85, 1.82, false]
      ]
    },
    cbd_corner: {
      name: '写字楼咖啡外卖节点', label: '撞翻冰咖与外卖堆', food: 'coffee', highFood: 'soda',
      effect: 'coffee_spill', claim: 580,
      loose: [['can', -1.1, 0.75], ['carton', 1.15, 0.68]],
      platforms: [
        [-1.05, 0.1, 0.45, 0.42, 0.46, false],  // 快递箱起跳阶
        [0.0, 0.0, 0.88, 0.52, 0.92, false],    // 现代咖啡车台面
        [0.0, 0.0, 1.18, 0.74, 1.90, false]     // 咖啡车顶棚
      ]
    },
    plaza_node: {
      name: '广场遮阳伞野餐角', label: '翻找野餐冰桶', food: 'ice', highFood: 'rainbow',
      effect: 'picnic', claim: 320,
      loose: [['bottle', -1.05, 0.72], ['ball', 1.05, 0.65]],
      platforms: [
        [-0.95, 0.0, 0.38, 0.38, 0.44, false],
        [0.0, 0.0, 0.78, 0.78, 0.76, true],
        [0.0, 0.0, 1.35, 1.35, 1.94, false]
      ]
    }
  };

  let root = null;
  let runOwner = null;
  let lastScan = -9;
  const meshCache = new Map();
  const activeVignettes = new Map(); // cellKey -> vignette record
  const looseRegistry = [];          // { key, obj, cellKey }

  function hash2(x, z) {
    let h = (x * 374761393 + z * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function ensureRoot() {
    if (root || typeof R3 === 'undefined' || !R3.scene) return;
    root = new THREE.Group();
    root.name = '潮湾微场景聚落';
    R3.scene.add(root);
  }

  function buildVignetteMesh(kind) {
    if (meshCache.has(kind)) return meshCache.get(kind).clone();
    if (typeof THREE === 'undefined' || typeof RIG === 'undefined') return null;
    const parts = [];
    const box = (c, x, y, z, w, h, d, ry = 0, rz = 0, rx = 0) => RIG.addPart(parts, RIG.boxG(w, h, d), c, x, y, z, rx, ry, rz);
    const cyl = (c, x, y, z, r, h, ry = 0, rz = 0, rx = 0) => RIG.addPart(parts, RIG.cylG(r, r, h, 10), c, x, y, z, rx, ry, rz);
    const sph = (c, x, y, z, rx, ry, rz) => RIG.addPart(parts, RIG.sphG(1, 8, 6), c, x, y, z, 0, 0, 0, rx, ry, rz);

    if (kind === 'night_stall') {
      // 折叠餐桌 + 红塑料凳 + 炭火油锅 + 四角柱 + 条纹雨棚
      box(0x2d7ec2, 0, 0.70, 0, 1.72, 0.08, 1.08);
      for (const [lx, lz] of [[-0.78, -0.45], [0.78, -0.45], [-0.78, 0.45], [0.78, 0.45]]) {
        cyl(0x8894a0, lx, 0.35, lz, 0.035, 0.70);
      }
      box(0xd93c3c, -1.05, 0.22, 0, 0.42, 0.44, 0.42);
      box(0xd93c3c, 1.05, 0.22, 0.1, 0.40, 0.44, 0.40);
      cyl(0x2b3038, 0.2, 0.84, 0, 0.34, 0.18);
      cyl(0xe85a2a, 0.2, 0.92, 0, 0.29, 0.04); // 红油火锅
      for (const [px, pz] of [[-1.32, -0.92], [1.32, -0.92], [-1.32, 0.82], [1.32, 0.82]]) {
        cyl(0x6b7785, px, 0.94, pz, 0.04, 1.88);
      }
      box(0xd94436, 0, 1.88, -0.05, 2.76, 0.10, 1.92);
      box(0xfff1d6, 0, 1.94, -0.05, 2.76, 0.04, 0.62);
    } else if (kind === 'produce_stall') {
      box(0xa87648, 0, 0.74, 0, 1.90, 0.09, 1.04);
      box(0x855a34, -0.82, 0.37, 0, 0.12, 0.74, 0.92);
      box(0x855a34, 0.82, 0.37, 0, 0.12, 0.74, 0.92);
      box(0xc79458, -1.1, 0.21, 0.35, 0.64, 0.42, 0.56); // 左侧果箱阶梯
      // 五彩蔬果堆
      sph(0xffd24c, -0.45, 0.90, 0, 0.28, 0.16, 0.24);
      sph(0x6ebd57, 0.15, 0.92, 0.08, 0.30, 0.18, 0.26);
      sph(0xe6533c, 0.62, 0.88, -0.05, 0.24, 0.15, 0.24);
      for (const [px, pz] of [[-1.36, -0.92], [1.36, -0.92], [-1.36, 0.78], [1.36, 0.78]]) {
        cyl(0x7c5c3e, px, 0.92, pz, 0.045, 1.84);
      }
      box(0x2f8f63, 0, 1.84, -0.1, 2.84, 0.10, 1.84);
      box(0xf5c84c, 0, 1.89, 0.65, 2.84, 0.06, 0.28);
    } else if (kind === 'alley_clutter') {
      // 三级跳跃台阶：纸箱 -> 空调外机 -> 遮雨挑檐
      box(0xc49562, -0.95, 0.21, 0.05, 0.82, 0.42, 0.76);
      box(0xe2e6eb, 0.0, 0.51, 0.0, 1.02, 1.02, 0.78);
      cyl(0x2b323b, 0.0, 0.54, 0.40, 0.32, 0.06, 0, 0, Math.PI / 2); // 空调外机扇叶
      for (const [px, pz] of [[0.25, -0.62], [1.65, -0.62], [0.25, 0.42], [1.65, 0.42]]) {
        cyl(0x636f7a, px, 0.88, pz, 0.04, 1.76);
      }
      box(0x52789c, 0.95, 1.76, -0.1, 1.54, 0.10, 1.14);
    } else if (kind === 'cargo_bay') {
      box(0xb88c56, -0.85, 0.28, 0, 1.22, 0.56, 1.08);
      box(0x9a7140, 0.35, 0.61, -0.1, 1.44, 1.22, 1.20);
      box(0xc9ced4, -0.85, 0.64, 0.1, 0.76, 0.18, 0.48); // 水泥袋
      box(0xd99e26, 0.35, 1.26, 0.35, 1.46, 0.08, 0.14); // 警示黄条
    } else if (kind === 'fish_stand') {
      box(0x4b93b8, 0, 0.70, 0, 1.84, 0.09, 1.06);
      box(0x3a708f, -0.80, 0.35, 0, 0.12, 0.70, 0.94);
      box(0x3a708f, 0.80, 0.35, 0, 0.12, 0.70, 0.94);
      box(0x7cc4e0, -1.05, 0.22, 0.25, 0.68, 0.44, 0.62); // 泡沫冰鲜箱阶梯
      cyl(0x9be3ff, 0, 0.84, 0, 0.48, 0.18);              // 活鱼水盆
      for (const [px, pz] of [[-1.26, -0.86], [1.26, -0.86], [-1.26, 0.68], [1.26, 0.68]]) {
        cyl(0x8899a8, px, 0.91, pz, 0.04, 1.82);
      }
      box(0x286fa8, 0, 1.82, -0.12, 2.64, 0.10, 1.70);
    } else if (kind === 'cbd_corner') {
      // 现代简约咖啡车 + 快递箱台阶
      box(0x2d3540, 0, 0.46, 0, 1.72, 0.92, 0.98);
      box(0xf4efe6, 0, 0.94, 0, 1.78, 0.07, 1.04);
      box(0xd69f62, -1.05, 0.23, 0.1, 0.76, 0.46, 0.72); // 快递堆台阶
      for (const [px, pz] of [[-0.82, -0.44], [0.82, -0.44], [-0.82, 0.44], [0.82, 0.44]]) {
        cyl(0x1f262e, px, 1.42, pz, 0.035, 0.96);
      }
      box(0x249c8e, 0, 1.90, 0, 2.32, 0.11, 1.44);
      box(0xffe192, 0, 1.78, 0.68, 1.15, 0.22, 0.06); // 咖啡招牌灯箱
    } else {
      // plaza_node: 现代圆桌 + 遮阳大伞 + 矮凳
      cyl(0xebe7df, 0, 0.74, 0, 0.78, 0.08);
      cyl(0x525c68, 0, 0.37, 0, 0.09, 0.74);
      cyl(0xd99b52, -0.95, 0.22, 0, 0.36, 0.44);
      cyl(0x525c68, 0, 1.35, 0, 0.045, 1.24);
      cyl(0xe66852, 0, 1.94, 0, 1.38, 0.12);
    }
    const mesh = new THREE.Mesh(RIG.bake(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.name = '微场景 · ' + kind;
    meshCache.set(kind, mesh);
    return mesh.clone();
  }

  function validVignetteSpot(tx, tz) {
    if (typeof CITY3D === 'undefined' || typeof MAP === 'undefined' || !MAP[0]?.grid) return false;
    if (tx < 8 || tz < 8 || tx >= CITY3D.COLS - 8 || tz >= CITY3D.ROWS - 8) return false;
    if (CITY3D.site?.airfield && CITY3D.site.airfield(tx + 0.5, tz + 0.5)) return false;
    if (CITY3D.worksite?.contains && (CITY3D.worksite.contains(tx, tz, 2) || CITY3D.worksite.access(tx, tz))) return false;
    if (CITY3D.isReserved && CITY3D.isReserved(tx, tz)) return false;
    if (CITY3D.railMarginAt && CITY3D.railMarginAt(tx, tz)) return false;
    if (CITY3D.stationApproachAt && CITY3D.stationApproachAt(tx, tz)) return false;
    // 避开出生屋内部，但允许老城街道外摆
    if (tx >= 6 && tx <= 31 && tz >= 5 && tz <= 23) return false;

    const ch = MAP[0].grid[tz]?.[tx];
    if (!['y', 'c', 'z', 'g'].includes(ch)) return false;
    // 确保 3x3 邻域不含机动车道 '='、建筑墙 '#'、水面 '~'
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nc = MAP[0].grid[tz + dz]?.[tx + dx];
        if (!nc || nc === '=' || nc === '#' || nc === '~' || nc === 'w2' || nc === 'V') return false;
      }
    }
    const px = (tx + 0.5) * T, py = (tz + 0.5) * T;
    if (typeof isBlockedAt === 'function' && isBlockedAt(px, py, 24)) return false;
    if (CITY3D.entrancesNear && CITY3D.entrancesNear(px, py, 3.2 * T).length) return false;
    if (CITY3D.stations && CITY3D.stations.some(st => Math.hypot(st.entrance.x - tx, st.entrance.y - tz) < 4.5)) return false;
    if (typeof CITYACT !== 'undefined' && CITYACT.outdoorRecs) {
      for (const r of CITYACT.outdoorRecs()) {
        if (Math.abs(r.px - px) < 2.6 * T && Math.abs(r.py - py) < 2.6 * T) return false;
      }
    }
    return true;
  }

  let gasCylinderMesh = null;
  function buildGasCylinderMesh() {
    if (gasCylinderMesh) return gasCylinderMesh.clone();
    if (typeof THREE === 'undefined' || typeof RIG === 'undefined') return null;
    const parts = [];
    const cyl = (c, x, y, z, r, h) => RIG.addPart(parts, RIG.cylG(r, r, h, 12), c, x, y, z, 0, 0, 0);
    // 醒目的亮红色煤气罐 + 顶部护圈/阀门 + 黄色警示环
    cyl(0xe02828, 0, 0.34, 0, 0.21, 0.62);
    cyl(0xffd23f, 0, 0.36, 0, 0.218, 0.08);
    cyl(0x2a2f36, 0, 0.68, 0, 0.12, 0.08);
    cyl(0xd9a840, 0, 0.74, 0, 0.045, 0.08);
    gasCylinderMesh = new THREE.Mesh(RIG.bake(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
    gasCylinderMesh.name = '夜宵摊红色煤气罐';
    return gasCylinderMesh.clone();
  }

  function spawnVignetteAt(cellKey, tx, tz, kind, yaw) {
    ensureRoot();
    const def = VIGNETTE_DEFS[kind];
    if (!def) return null;
    const wx = tx + 0.5, wz = tz + 0.5;
    if(typeof newBayRoads!=='undefined'&&newBayRoads.site(wx,wz))return null;
    const baseY = typeof CITYGAME !== 'undefined' && CITYGAME.groundYAt ? (CITYGAME.groundYAt(wx * T, wz * T) || 0) : 0;
    const group = new THREE.Group();
    group.position.set(wx, baseY, wz);
    group.rotation.y = yaw;
    const m = buildVignetteMesh(kind);
    if (m) group.add(m);
    // 仅约 35% 的夜宵摊配带醒目红煤气罐：纯冲撞不爆炸，仅被真实明火波及时引爆！
    const hasGasCylinder = kind === 'night_stall' && hash2(tx * 29 + 3, tz * 37 - 5) < 0.35;
    let gasMesh = null;
    if (hasGasCylinder) {
      gasMesh = buildGasCylinderMesh();
      if (gasMesh) {
        gasMesh.position.set(0.76, 0, -0.38);
        group.add(gasMesh);
      }
    }
    if (root) root.add(group);

    // 预计算世界坐标下的跳跃平台 AABB，便于高速查询
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const platforms = def.platforms.map(([lx, lz, hw, hd, topY, coverUnder]) => {
      const px = wx + lx * cos + lz * sin;
      const pz = wz - lx * sin + lz * cos;
      const effHw = Math.abs(hw * cos) + Math.abs(hd * sin);
      const effHd = Math.abs(hw * sin) + Math.abs(hd * cos);
      return { x: px, z: pz, hw: effHw, hd: effHd, top: topY, base: baseY, coverUnder };
    });

    const vig = {
      key: cellKey, kind, def, tx, tz, wx, wz, x: wx * T, y: wz * T, baseY, yaw,
      group, gasMesh, hasGasCylinder, gasExploded: false,
      platforms, disturbed: false, broken: false, looseSpawned: false, highFoodSpawned: false
    };
    if (typeof CITYPARTS !== 'undefined' && CITYPARTS.registerGroup) {
      // 注册实心碰撞与完全可破坏性（Shift 冲撞/爆炸/火焰/车撞均可击碎！）
      const bodyTop = Math.min(1.15, platforms[1]?.top || platforms[0]?.top || 0.85);
      const bodyHw = (platforms[1]?.hw || platforms[0]?.hw || 0.78);
      const bodyHd = (platforms[1]?.hd || platforms[0]?.hd || 0.54);
      vig.partRef = CITYPARTS.registerGroup(group, {
        type: kind === 'cargo_bay' ? 'crate' : kind === 'alley_clutter' ? 'cabinet' : 'stall',
        scope: 'street',
        box: { x0: wx - bodyHw, x1: wx + bodyHw, y0: baseY, y1: baseY + bodyTop, z0: wz - bodyHd, z1: wz + bodyHd },
        beforeBreak: () => {
          vig.broken = true;
          vig.platforms = [];
          if (!vig.disturbed) disruptVignette(vig, 'dash');
        }
      });
    }
    activeVignettes.set(cellKey, vig);
    return vig;
  }

  function spawnLooseForVignette(vig) {
    if (vig.looseSpawned || typeof TideDynamics === 'undefined' || !TideDynamics.spawn) return;
    vig.looseSpawned = true;
    const cos = Math.cos(vig.yaw), sin = Math.sin(vig.yaw);
    for (let i = 0; i < vig.def.loose.length; i++) {
      if (looseRegistry.length >= BUDGET.maxLooseBodies) break;
      const [lkind, lx, lz] = vig.def.loose[i];
      const wx = vig.wx + lx * cos + lz * sin;
      const wz = vig.wz - lx * sin + lz * cos;
      if (typeof isBlockedAt === 'function' && isBlockedAt(wx * T, wz * T, 11)) continue;
      const key = 'eco/' + vig.key + '/' + i;
      const obj = TideDynamics.spawn(key, lkind, wx, vig.baseY + 0.02, wz, 'street', vig.baseY);
      if (obj) looseRegistry.push({ key, obj, cellKey: vig.key });
    }
    // 在高处遮雨棚/台面放一份稀有食材（鼓励玩家跳上去探索/空投！）
    if (!vig.highFoodSpawned && vig.def.highFood && hash2(vig.tx * 7, vig.tz * 13) < 0.42 && Array.isArray(G.foods) && G.foods.length < 90) {
      vig.highFoodSpawned = true;
      G.foods.push({
        x: vig.x, y: vig.y, type: vig.def.highFood, floor: 0,
        born: 0, pop: 0, seed: hash2(vig.tx, vig.tz) * Math.PI * 2,
        elevatedY: vig.platforms[vig.platforms.length - 1]?.top || 0
      });
    }
  }

  function removeVignette(cellKey) {
    const vig = activeVignettes.get(cellKey);
    if (!vig) return;
    if (vig.group && typeof CITYPARTS !== 'undefined' && CITYPARTS.unregisterGroup) {
      CITYPARTS.unregisterGroup(vig.group);
    }
    if (vig.group && root) root.remove(vig.group);
    activeVignettes.delete(cellKey);
    // 回收属于该聚落的远处刚体
    for (let i = looseRegistry.length - 1; i >= 0; i--) {
      if (looseRegistry[i].cellKey === cellKey) {
        const o = looseRegistry[i].obj;
        if (o && !o.broken && typeof TideDynamics !== 'undefined' && TideDynamics.destroy) {
          try { TideDynamics.destroy(o); } catch (_) {}
        }
        looseRegistry.splice(i, 1);
      }
    }
  }

  function streamAroundPlayer() {
    if (typeof rat === 'undefined' || typeof CITY3D === 'undefined' || !CITY3D.districtAt) return;
    if (G.inBuilding || G.floor || (typeof TideSewer !== 'undefined' && TideSewer.active())) return;
    const rx = rat.x / T, rz = rat.y / T;

    // 1) 回收超出半径的旧聚落
    for (const [key, vig] of activeVignettes) {
      if (Math.hypot(vig.wx - rx, vig.wz - rz) > BUDGET.retireRadius) {
        removeVignette(key);
      }
    }

    // 2) 在玩家半径内按分区节奏流式生成微场景聚落
    const r = BUDGET.vignetteRadius;
    const stepBase = 16;
    const gx0 = Math.floor((rx - r) / stepBase), gx1 = Math.floor((rx + r) / stepBase);
    const gz0 = Math.floor((rz - r) / stepBase), gz1 = Math.floor((rz + r) / stepBase);

    for (let gz = gz0; gz <= gz1 && activeVignettes.size < BUDGET.maxVignettes; gz++) {
      for (let gx = gx0; gx <= gx1 && activeVignettes.size < BUDGET.maxVignettes; gx++) {
        const cellKey = gx + ',' + gz;
        if (activeVignettes.has(cellKey)) continue;
        const h1 = hash2(gx, gz), h2 = hash2(gx + 19, gz - 31);
        const cx = gx * stepBase + Math.floor(h1 * (stepBase - 4)) + 2;
        const cz = gz * stepBase + Math.floor(h2 * (stepBase - 4)) + 2;
        if (Math.hypot(cx - rx, cz - rz) > r) continue;
        const distObj = CITY3D.districtAt(cx, cz);
        const style = (distObj && DISTRICT_STYLE[distObj.id]) || { step: 20, pool: ['plaza_node', 'alley_clutter'] };
        // 现代整洁区略降密度、烟火老城/商业区高密度
        const keepProb = style.step <= 16 ? 0.88 : style.step <= 18 ? 0.72 : 0.52;
        if (hash2(gx * 3 + 7, gz * 5 - 11) > keepProb) continue;
        if (!validVignetteSpot(cx, cz)) continue;
        const kind = style.pool[Math.floor(hash2(gx * 11, gz * 17) * style.pool.length)];
        const yaw = Math.floor(hash2(gx * 23, gz * 29) * 4) * (Math.PI / 2);
        spawnVignetteAt(cellKey, cx, cz, kind, yaw);
      }
    }

    // 3) 对 34m 内的近处聚落挂载真实 Jolt 刚体散件
    for (const vig of activeVignettes.values()) {
      if (!vig.looseSpawned && Math.hypot(vig.wx - rx, vig.wz - rz) <= BUDGET.looseActiveRadius) {
        spawnLooseForVignette(vig);
      }
    }
  }

  // 跳跃落地支撑查询：让老鼠能跳上货箱(0.42m) -> 桌台/外机(0.75-1.02m) -> 遮雨棚(1.85m)！
  function supportAt(wx, wz, baseY, curJumpY, jumpVy) {
    if (typeof G === 'undefined' || G.floor || (typeof TideSewer !== 'undefined' && TideSewer.active())) return null;
    // 室内家具跳跃支撑转发给 TideIndoorSystems
    if (G.inBuilding) {
      return (typeof TideIndoorSystems !== 'undefined' && TideIndoorSystems.supportAt)
        ? TideIndoorSystems.supportAt(wx, wz, baseY, curJumpY, jumpVy) : null;
    }
    let best = null;
    for (const vig of activeVignettes.values()) {
      if (Math.abs(vig.wx - wx) > 2.6 || Math.abs(vig.wz - wz) > 2.6) continue;
      for (const pl of vig.platforms) {
        if (Math.abs(wx - pl.x) > pl.hw + 0.14 || Math.abs(wz - pl.z) > pl.hd + 0.14) continue;
        // 只有当前高度接近或高于平台面、且不是正在穿过向上跳时才落在该面上
        const relTop = pl.top + (pl.base - baseY);
        if (relTop <= 0.1) continue;
        if (curJumpY >= relTop - 0.18 && (jumpVy <= 0.6 || curJumpY >= relTop - 0.06)) {
          if (!best || relTop > best.top) {
            best = { top: relTop, moving: false, car: null, platform: pl, vig };
          }
        }
      }
    }
    return best;
  }

  // 检测老鼠是否钻在摊位桌底隐蔽
  function updateUnderCover() {
    if (typeof rat === 'undefined' || G.inBuilding || G.floor || (rat.jumpY || 0) > 0.12) {
      if (typeof rat !== 'undefined') rat.underCover = false;
      return;
    }
    const wx = rat.x / T, wz = rat.y / T;
    let covered = false;
    for (const vig of activeVignettes.values()) {
      if (Math.abs(vig.wx - wx) > 2.2 || Math.abs(vig.wz - wz) > 2.2) continue;
      for (const pl of vig.platforms) {
        if (!pl.coverUnder) continue;
        if (Math.abs(wx - pl.x) <= pl.hw && Math.abs(wz - pl.z) <= pl.hd) {
          covered = true; break;
        }
      }
      if (covered) break;
    }
    rat.underCover = covered;
    if (covered) rat.hidden = Math.max(rat.hidden || 0, 0.25);
  }

  function disruptVignette(vig, mode = 'use') {
    if (!vig || vig.disturbed) return false;
    vig.disturbed = true;
    const def = vig.def;
    const pt = { x: vig.wx, z: vig.wz, base: vig.baseY, y: vig.baseY + 0.45, scope: 'street' };

    if (typeof TideWorldSystems !== 'undefined') {
      if (def.food) TideWorldSystems.dropRealFood(vig.x, vig.y, def.food, mode === 'dash' ? 3 : 2);
    }
    if (def.effect === 'oil' && typeof CITYDAMAGE !== 'undefined') {
      CITYDAMAGE.addOilZone(pt, true, { r: 2.9, scale: 'medium', flammable: false });
      addText(vig.x, vig.y - 36, vig.hasGasCylinder ? '大排档热油翻了一地！（旁边有红煤气罐，遇明火才会炸）' : '大排档热油火锅翻了！地面超级打滑！', '#ffae5c', 15);
    } else if (def.effect === 'cement' && typeof CITYDAMAGE !== 'undefined') {
      CITYDAMAGE.addCementZone(pt, 3.6, 26);
      addText(vig.x, vig.y - 36, '水泥袋破了！形成湿水泥陷坑黏住追兵！', '#d6dde2', 15);
    } else if ((def.effect === 'water' || def.effect === 'fish_wet' || def.effect === 'coffee_spill') && typeof CITYDAMAGE !== 'undefined') {
      CITYDAMAGE.addWetZone(pt, 3.6, 20);
      if (typeof TideWorldSystems !== 'undefined') TideWorldSystems.onWetSpread(vig.wx, vig.wz, vig.baseY, 3.6, 'street', true);
      addText(vig.x, vig.y - 36, def.effect === 'fish_wet' ? '活鱼盆打翻！满地腥水和滑溜活鱼！' : '水桶与饮品洒成一大片湿滑水洼！', '#88ddff', 15);
    } else {
      addText(vig.x, vig.y - 36, def.name + '被翻了个底朝天！', '#ffe192', 14);
    }
    // 冲飞附近所有刚体散件
    if (typeof TideDynamics !== 'undefined' && TideDynamics.nearProps && TideDynamics.impulse) {
      for (const o of TideDynamics.nearProps(vig.wx, vig.baseY, vig.wz, 2.8, 'street')) {
        const a = Math.atan2(o.z - vig.wz, o.x - vig.wx) || Math.random() * Math.PI * 2;
        TideDynamics.impulse(o, Math.cos(a) * 3.8, 1.8, Math.sin(a) * 3.8, 6, true, false);
      }
    }
    if (typeof bookIncident === 'function') bookIncident('stallCrash', def.claim, null, { at: pt });
    if (typeof AU !== 'undefined' && AU.playEvent) AU.playEvent('knock', { x: vig.x, y: vig.y, gain: 0.6 });
    G.shake = Math.max(G.shake || 0, 0.35); G.shakeT = 0.09;
    return true;
  }

  function offer() {
    if (rat.bayTunnel || G.inBuilding || G.floor || (typeof TideSewer !== 'undefined' && TideSewer.active())) return null;
    let best = null, bestD = 2.4 * T;
    for (const vig of activeVignettes.values()) {
      if (vig.disturbed) continue;
      const d = Math.hypot(vig.x - rat.x, vig.y - rat.y);
      if (d < bestD) {
        bestD = d;
        best = {
          kind: 'vignette', ref: vig, x: vig.x, y: vig.y, r: 2.4 * T,
          label: vig.def.label, button: 'E',
          anchor: { x: vig.wx, z: vig.wz, base: vig.baseY, r: 0.9, h: 0.85 }
        };
      }
    }
    return best;
  }

  function use(t) {
    return t?.ref ? disruptVignette(t.ref, 'use') : false;
  }

  function update(dt) {
    const owner = typeof G !== 'undefined' ? G.pursuit : null;
    if (owner && owner !== runOwner) { reset(); runOwner = owner; }
    if (!(dt > 0) || typeof G === 'undefined' || !G.running || G.over) return;

    const inSewer = typeof TideSewer !== 'undefined' && TideSewer.active();
    if (rat.bayTunnel) { if (root) root.visible = false; return; }
    if (root) root.visible = !G.inBuilding && !inSewer;
    if (G.inBuilding || inSewer) return;

    if (now() - lastScan >= BUDGET.scanInterval) {
      lastScan = now();
      streamAroundPlayer();
    }
    updateUnderCover();

    // Shift 冲刺直接撞翻微场景摊位
    if (typeof rat !== 'undefined' && rat.dashT > 0) {
      for (const vig of activeVignettes.values()) {
        if (!vig.disturbed && Math.hypot(vig.x - rat.x, vig.y - rat.y) < 1.65 * T) {
          disruptVignette(vig, 'dash');
          break;
        }
      }
    }

    // 少数带醒目红煤气罐的夜宵摊：仅被真实明火（G.fires）烤到时引爆，纯冲撞绝不炸！
    if (Array.isArray(G.fires) && G.fires.length && typeof CITYDAMAGE !== 'undefined' && CITYDAMAGE.detonate) {
      for (const vig of activeVignettes.values()) {
        if (!vig.hasGasCylinder || vig.gasExploded || vig.broken) continue;
        for (const f of G.fires) {
          if (!f || f.scope !== 'street' || !(f.life > 0) || (f.r || 0) < 10) continue;
          if (Math.hypot((f.x || 0) / T - vig.wx, (f.y || 0) / T - vig.wz) < 2.6) {
            vig.gasExploded = true;
            vig.broken = true;
            vig.platforms = [];
            if (vig.gasMesh && vig.group) vig.group.remove(vig.gasMesh);
            CITYDAMAGE.detonate({ x: vig.wx, z: vig.wz, base: vig.baseY, scope: 'street', fromRat: true }, 4.2, 1.35);
            addText(vig.x, vig.y - 40, '夜宵摊红煤气罐被明火引爆了！', '#ff6b35', 18);
            break;
          }
        }
      }
    }
  }

  function reset() {
    for (const key of Array.from(activeVignettes.keys())) removeVignette(key);
    looseRegistry.length = 0;
    lastScan = -9;
    if (root) {
      while (root.children.length) root.remove(root.children[0]);
      if (typeof R3 !== 'undefined' && R3.scene) R3.scene.remove(root);
      root = null;
    }
    runOwner = typeof G !== 'undefined' ? G.pursuit : null;
  }

  function setBudget(patch = {}) {
    Object.assign(BUDGET, patch);
    return { ...BUDGET };
  }

  function stats() {
    return {
      activeVignettes: activeVignettes.size,
      streamedLoose: looseRegistry.length,
      budget: { ...BUDGET }
    };
  }

  return {
    update, reset, offer, use, supportAt, setBudget, stats,
    activeVignettes: () => activeVignettes
  };
})();

if (typeof window !== 'undefined') window.TideStreetEcology = TideStreetEcology;
