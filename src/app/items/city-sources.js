const CitySources=(()=>{
  /* 新城可交互内容：室内容器 + 街上售货机/小吃摊/垃圾桶/货箱。
     都复用模拟层现有的 SOURCES/searchSource/finishSearch，所以会真的掉食物。 */
  const CITY_SRC_KINDS = {
    snackBox:  {label:'点心笼',loot:['rice'],stock:3,noise:6},
    workstation:{label:'工位抽屉',loot:['coffee','cheese','glow'],stock:2,noise:6},
    meeting:   {label:'会议茶点',loot:['rice','coffee','milk','cheese'],stock:3,noise:5},
    files:     {label:'档案柜',loot:['glow','cheese'],stock:2,noise:11},
    fridge:    { label: '冰箱',     loot: ['milk','cheese','fish','chili','soda','ice','durian'], stock: 6, noise: 9 },
    freezer:   { label: '冷柜',     loot: ['ice','fish','cheese','glow','milk','soda'], stock: 6, noise: 9 },
    shelf:     { label: '货架',     loot: ['cheese','milk','chili','glow','coffee','rice','fish','banana','rainbow','soda'], stock: 7, noise: 9 },
    counter:   { label: '柜台',     loot: ['rice','milk','cheese','banana','ice'], stock: 5, noise: 8 },
    minibar:   { label: '迷你吧',   loot: ['coffee','chili','milk','soda','ice'], stock: 5, noise: 7 },
    locker:    { label: '储物柜',   loot: ['cheese','glow','milk'], stock: 5, noise: 10 },
    reception: { label: '前台',     loot: ['cheese','milk','glow'], stock: 5, noise: 8 },
    hoststand: { label: '迎宾台',   loot: ['cheese','milk'], stock: 4, noise: 7 },
    server:    { label: '服务器机柜', loot: ['glow','glow','cheese'], stock: 4, noise: 14 },
    rack:      { label: '机架',     loot: ['glow','cheese','milk'], stock: 4, noise: 13 },
    crate:     { label: '货箱',     loot: ['cheese','milk','chili','glow'], stock: 5, noise: 12 },
    boxes:     { label: '纸箱',     loot: ['cheese','milk','glow'], stock: 4, noise: 10 },
    pallet:    { label: '货盘',     loot: ['cheese','milk','chili'], stock: 5, noise: 11 },
    tank:      { label: '储罐',     loot: ['glow','milk','glow'], stock: 3, noise: 15 },
    luggage:   { label: '行李',     loot: ['rice','milk','glow'], stock: 3, noise: 9 },
    desk:      { label: '办公桌',   loot: ['cheese','glow','milk'], stock: 4, noise: 8 },
    wardrobe:  { label: '衣柜',     loot: ['cheese','milk'], stock: 4, noise: 9 }
  };

  // 普通绿植、座椅等仍按原用途交互。只有店面正中的货品会带独立库存。
  const SHOP_SRC_KINDS = {
    planter:   { label:'花篮', loot:['milk','glow','cheese'],stock:3,noise:5 },
    weights:   { label:'健身包',loot:['milk','chili','cheese'],stock:3,noise:9 },
    treadmill: { label:'置物托盘',loot:['milk','glow'],stock:3,noise:6 },
    bench:     { label:'遗落的零食',loot:['cheese','milk','chili'],stock:4,noise:7 }
  };
  const STREET_SRC_KINDS = {
    utilityCabinet: { label:'配电柜',loot:['glow','cheese'],stock:2,noise:15 },
    parcelLocker: { label:'快递柜',loot:['chili','cheese','milk'],stock:3,noise:9 },
    drawerUnit: { label:'抽屉柜',loot:['cheese','milk'],stock:2,noise:5 },
    vendingMachine: { label: '自动售货机', loot: ['coffee','milk','rice','cheese','soda','ice'], stock: 4, noise: 8 },
    foodStall:      { label: '小吃摊',     loot: ['fish','rice','chili','cheese','milk','banana','durian','rainbow','ice'], stock: 5, noise: 10 },
    dumpsterBin:    { label: '大型垃圾箱', loot: ['cheese','milk','chili','fish','banana','durian'], stock: 6, noise: 16 },
    trash:          { label: '垃圾桶',     loot: ['cheese','milk','chili'], stock: 3, noise: 13 },
    newspaperBox:   { label: '报箱',       loot: ['cheese','glow'], stock: 2, noise: 8 },
    crate:          { label: '货箱',       loot: ['cheese','milk','glow'], stock: 4, noise: 12 },
    barrel:         { label: '油桶',       loot: ['cheese','milk'], stock: 3, noise: 12 },
    container:      { label: '集装箱',     loot: ['fish','milk','glow','chili','rice','coffee'], stock: 6, noise: 14 }
  };

  const streetSources = [];
  const floorSources = new Map();
  const skyStorage={bookshelf:'files',cabinet:'locker',nightstand:'minibar',kitchen:'fridge',credenza:'files'};

  function leave(current){
    if(!current)return;
    for(const s of current.citySources){
      ItemStore.removeSource(s);
      s.searching=0;
      s.obj=null;
    }
    current.citySources=[];
  }
  function inventory(plan,building,level){
    const list = [];
    let n = 0;
    for (const o of plan.objs){
      if(o.broken||o.bayKey||o.jinghu||o.programFixture||(plan.stadium&&o.service)||o.teamShop||o.teamRack||o.honours||o.practice||o.foyer)continue;
      if(plan.work && ['server','tank','rack'].includes(o.kind))continue;
      const kind=plan.skyline&&skyStorage[o.kind]||o.kind;
      const m = (o.store && SHOP_SRC_KINDS[kind]) || CITY_SRC_KINDS[kind];
      if (!m) continue;
      const retailFood = plan.program === 'retail' && (o.kind === 'shelf' || o.kind === 'freezer' || o.kind === 'fridge');
      if (n >= 18 && !retailFood) continue;
      n++;
      const x = (o.centerX ?? o.x + Math.max(1, o.w || 1) / 2) * TILE;
      const y = (o.frontZ ?? o.centerZ ?? o.y + Math.max(1, o.h || 1) / 2) * TILE;
      const src = {
        key: 'city-' + (building.id || 'b') + '-' + level + '-' + o.kind + '-' + n,
        store: o.store, label: o.store ? o.store+' · '+m.label : m.label,
        floor: 0,
        tx: Math.floor(x / TILE), ty: Math.floor(y / TILE),
        x: x, y: y,
        stock: m.stock,
        per: m.loot.slice(),
        loot: m.loot.slice(),
        searchTime: 0.55,
        noise: m.noise,
        searching: 0,
        city:true,buildingId:building.id,level,slot:o.roomSlot,wreckKey:o.wreckKey
      };
      list.push(src);
    }

    return list;
  }

  // 只保存库存。模型与碰撞缓存可随时回收，重入时按相同的布局槽位重绑家具。
  function install(current,plan,building,level){
    const key=building.id+':'+level;
    if(!floorSources.has(key))floorSources.set(key,inventory(plan,building,level));
    for(const s of floorSources.get(key)){
      const obj=plan.slots[s.slot];
      if(!obj||obj.broken||obj._hidden)continue;
      s.obj=obj;
      current.citySources.push(s);
      ItemStore.addSource(s);
    }
  }

  function street(city){
    if (streetSources.length) return;
    // 街具中心用于高亮，可接近的位置由摆放时的占地和朝向决定。
    // 对有明确动作的物件全部登记，货场里的成堆货箱每堆保留一个翻找点。
    const anchors=CP3.interactables();
    const positions=anchors.filter(a=>STREET_SRC_KINDS[a.type]);
    // 公园和车站的桶按材质合批，直接用成品模型的边界选取和寻路。
    for(const owner of CITYPARTS.searchable){
      const b=owner.box,x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2;
      positions.push({owner,id:owner.type+'-'+x+','+z,type:owner.sourceKind,
        x,z,cx:x,cz:z,width:b.x1-b.x0,depth:b.z1-b.z0});
    }
    const cargo=new Set();
    for(const it of CP3.items){
      if(!['crate','barrel','container'].includes(it.type))continue;
      const key=it.type+'|'+Math.floor(it.x/5)+','+Math.floor(it.z/5);
      if(cargo.has(key))continue;
      const turn=Math.abs(Math.cos(it.rot||0))<.5;
      const hx=(turn?it.fd:it.fw)/2, hz=(turn?it.fw:it.fd)/2;
      for(const [u,v] of [[hx+.5,0],[0,hz+.5],[-hx-.5,0],[0,-hz-.5]]){
        const x=it.x+u,z=it.z+v;
        const cell=(city._ground[Math.floor(z)]||[])[Math.floor(x)];
        if(!['y','c','g','z','a'].includes(cell))continue;
        positions.push({owner:it,id:key,type:it.type,x,z,cx:it.x,cz:it.z,width:it.fw,depth:it.fd,rot:it.rot});
        cargo.add(key);
        break;
      }
    }
    for(const it of positions){
      const m=it.owner?.marketStock||STREET_SRC_KINDS[it.type];
      const turn=Math.abs(Math.cos(it.rot||0))<.5;
      const hx=(turn?it.depth:it.width)/2, hz=(turn?it.width:it.depth)/2;
      streetSources.push({
        key:'street-'+it.id, owner:it.owner, label:m.label, floor:0,
        tx:Math.floor(it.x),ty:Math.floor(it.z), x:it.x*TILE,y:it.z*TILE,
        box:{x0:(it.cx-hx)*TILE,y0:(it.cz-hz)*TILE,x1:(it.cx+hx)*TILE,y1:(it.cz+hz)*TILE},
        capacity:m.stock, stock:m.stock, per:m.loot.slice(), loot:m.loot.slice(),
        searchTime:.5, noise:m.noise, searching:0, city:true
      });
    }
    ensure();
  }

  function ensure(){
    for (const src of streetSources){
      if (src.owner?.broken || ItemStore.registered(src)) continue;
      src.stock=src.capacity; src.loot=src.per.slice(); src.searching=0;
      ItemStore.addSource(src);
    }
  }

  return {leave,install,street,ensure,reset(){floorSources.clear();}};
})();
