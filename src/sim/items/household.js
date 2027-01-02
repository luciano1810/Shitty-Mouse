const DEFAULT_LOOT = ['cheese','cheese','milk','chili','glow','cheese','milk'];
const PANTRY={
  trash:['cheese','milk','chili'],
  dumpster:['cheese','milk','chili','fish','glow','rice','coffee','milk'],
  fridge:['milk','fish','soda','chili','ice','durian'],
  freezer:['ice','milk','glow','soda','fish','chili'],
  coffee:['banana','coffee','durian','rainbow','glow','rice'],
  cabinet:['chili','rice','cheese','coffee','milk','rainbow'],
  jar:['fish','chili','rice','cheese','glow','fish'],
  desk:['coffee','cheese','milk','glow','rice','chili']
};

/* 容器类型 → 显示名 */
const SOURCE_LABEL = {
  trash:'垃圾桶', dumpster:'街边垃圾箱',
  fridge: '冰箱', cabinet: '橱柜', bin: '垃圾桶', desk: '抽屉',
  shelf: '货架', freezer: '冰柜', counter2: '柜台', island: '料理台',
  coffee: '果盘', garden: '花池', atticShelf: '旧书架', atticChest: '旧衣箱',
  jar: '点心罐', trunk: '旧木箱', gutter: '排水沟',
  /* 下面这几个以前没写，界面上直接显示成"容器" —— 名字对不上物件。 */
  bookshelf: '书架', counter: '料理台', washer: '洗衣机',
  nightstand: '床头柜', boxes: '纸箱', crate: '木箱',
  toybox: '玩具箱', deskL: '书桌', sideboard: '边柜', shoerack: '鞋柜',
  stove: '灶台', tub: '浴缸', bins: '垃圾桶'
};

/* 食物来源：坐标跟着新地图走 */
function buildSources(){
  ItemStore.resetSources();

  /* ---- 1) 地图上所有"能翻的容器"自动成为食物源 ----
     住宅的冰箱/橱柜、超市的货架/冰柜、商场的柜台……
     只要物件带 src 字段，就在它脚下生成一个可搜索点。
     这样每一家都有吃的，而不是只有起点那一栋。 */
  const walkObjs = (objs, floor) => {
    for (const o of objs){
      if (!o || o.broken) continue;
      // 街道和住宅模板分别生成桶，按最终落地的物件登记，保留已有库存配置。
      if (!o.src && ['trash','bin','dumpster'].includes(o.kind)){
        o.src = o.kind === 'bin' ? 'bin' : 'outdoorBin';
        o.stock ??= o.kind === 'dumpster' ? 8 : 3;
      }
      if (!o.src) continue;
      const cx = o.x + Math.floor(o.w/2);
      const cy = o.y + Math.floor(o.h/2);
      const center=o.kind==='coffee'||o.insetX||o.insetZ?fixtureCenter(o):null;
      const stock=o.loot||PANTRY[o.kind]||DEFAULT_LOOT;
      ItemStore.addSource({
        obj: o, key: o.src,
        label: SOURCE_LABEL[o.kind] || '容器',
        floor,
        tx: cx, ty: cy,
        // 果盘在两格交界处，翻找和掉落以盘心为准。
        x: (center?.x??cx+.5)*TILE,
        y: (center?.z??cy+.5)*TILE,
        stock: o.stock || 6,
        per: [...stock],
        searchTime: 0.55,
        noise: 9,
        searching: 0,
        loot: [...stock]
      });
    }
  };
  walkObjs(MAP[0].objs, 0);
  walkObjs(MAP[1].objs, 1);

  /* ---- 2) 一定有的几个"公共"来源（街上） ---- */
  const extras = [
    { key:'sewer', label:'排水口', floor:0, tx:4,  ty:25, stock:8,
      per:['glow','glow','milk','glow','cheese'], searchTime:0.46, noise:2 }
  ];
  for (const d of extras){
    ItemStore.addSource({ ...d,
      x: d.tx*TILE+TILE/2, y: d.ty*TILE+TILE/2,
      searching: 0, loot:[...d.per] });
  }
}
