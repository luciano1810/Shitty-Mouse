// 固定网格和分区决定本局摊位，不占奇遇名额。
const StreetStalls=(()=>{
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
      effect: 'oil',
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
      effect: 'produce',
      loose: [['apple', -0.95, 0.8], ['orange', 0.9, 0.8], ['crate', 1.35, -0.4]],
      platforms: [
        [-1.1, 0.35, 0.42, 0.36, 0.42, false],  // 水果木箱阶
        [0.0, 0.0, 0.96, 0.54, 0.78, true],     // 摊位木台
        [0.0, -0.1, 1.42, 0.92, 1.84, false]    // 遮阳棚顶
      ]
    },
    alley_clutter: {
      name: '市井攀爬杂物角', label: '踢翻杂物水桶', food: 'cheese', highFood: 'glow',
      effect: 'water',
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
      effect: 'cement',
      loose: [['drum', -1.25, 0.75], ['cone', 1.25, 0.7], ['crate', 1.35, -0.6]],
      platforms: [
        [-0.85, 0.0, 0.62, 0.56, 0.56, false],
        [0.35, -0.1, 0.74, 0.62, 1.22, false]
      ]
    },
    fish_stand: {
      name: '海鲜活鱼晾晒摊', label: '掀翻活鱼盆', food: 'fish', highFood: 'fish',
      effect: 'fish_wet',
      loose: [['bucket', -1.15, 0.7], ['crate', 1.2, 0.6]],
      platforms: [
        [-1.05, 0.25, 0.42, 0.38, 0.44, false],
        [0.0, 0.0, 0.94, 0.56, 0.74, true],
        [0.0, -0.12, 1.32, 0.85, 1.82, false]
      ]
    },
    cbd_corner: {
      name: '写字楼咖啡外卖节点', label: '撞翻冰咖与外卖堆', food: 'coffee', highFood: 'soda',
      effect: 'coffee_spill',
      loose: [['can', -1.1, 0.75], ['carton', 1.15, 0.68]],
      platforms: [
        [-1.05, 0.1, 0.45, 0.42, 0.46, false],  // 快递箱起跳阶
        [0.0, 0.0, 0.88, 0.52, 0.92, false],    // 现代咖啡车台面
        [0.0, 0.0, 1.18, 0.74, 1.90, false]     // 咖啡车顶棚
      ]
    },
    plaza_node: {
      name: '广场遮阳伞野餐角', label: '翻找野餐冰桶', food: 'ice', highFood: 'rainbow',
      effect: 'picnic',
      loose: [['bottle', -1.05, 0.72], ['ball', 1.05, 0.65]],
      platforms: [
        [-0.95, 0.0, 0.38, 0.38, 0.44, false],
        [0.0, 0.0, 0.78, 0.78, 0.76, true],
        [0.0, 0.0, 1.35, 1.35, 1.94, false]
      ]
    }
  };
  function hash2(x, z) {
    let h = (x * 374761393 + z * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  return {districts:DISTRICT_STYLE,definitions:VIGNETTE_DEFS,hash2};
})();
