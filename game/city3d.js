/* =========================================================
   city3d —— 滨海城市核心
   ---------------------------------------------------------
   · 旧城（99×94）完整保留；新城由 CITY3D 提供数据
   · 建筑入口进入后，把 MAP[0] 换成室内碰撞网格
   · 高楼电梯：门关 → 构建目标层 → 换层 → 门开
     全程没有 loading 页、没有黑幕、不改 G.floor
   ========================================================= */

const CITYGAME = (function(){
  const api = {
    ready: false,
    mode: 'outdoor',
    baseY: 0
  };

  const FLOOR_H = (typeof CITY3D !== 'undefined' && CITY3D && CITY3D.FLOOR_H)
    ? CITY3D.FLOOR_H : 3.2;
  const TILE = 40;

  let city = null, totalFloors=0;
  let scene = null;
  let root = null;              // 室外城市根组
  let indoorRoot = null;        // 室内根组
  let standbyLights = null;
  let groups = {};              // CR3/CB3/CP3/CL3 返回的组
  let current = null;           // { building, level, plan, grid, built }
  let saved = null;             // 进入建筑前的室外状态
  let elevatorRig = null;
  let ride = null, lift = null;
  const liftStops = new Map();
  // 楼梯进度只由脚下位置决定。到达另一跑的出口才交接楼层。
  let climb = null;
  let climbLift = 0;
  let uiMounted = false;
  let lastOccluderT = -9;

  /* 临近入口共用一副实体滑门。每户的开合状态与破坏记录按建筑 ID 隔离。 */
  let doorRig = null;
  let doorState = {
    building: null, entrance: null, insideX: 0, insideY: 0,
    k: 0, target: 0, near: false
  };

  /* 新城可交互内容：室内容器 + 街上售货机/小吃摊/垃圾桶/货箱。
     都复用模拟层现有的 SOURCES/searchSource/finishSearch，所以会真的掉食物。 */
  const CITY_SRC_KINDS = {
    workstation:{label:'工位抽屉',loot:['coffee','cheese','glow'],stock:2,noise:6},
    meeting:   {label:'会议茶点',loot:['rice','coffee','milk','cheese'],stock:3,noise:5},
    files:     {label:'档案柜',loot:['glow','cheese'],stock:2,noise:11},
    fridge:    { label: '冰箱',     loot: ['milk','cheese','fish','chili'], stock: 6, noise: 9 },
    freezer:   { label: '冷柜',     loot: ['fish','cheese','glow','milk'], stock: 6, noise: 9 },
    shelf:     { label: '货架',     loot: ['cheese','milk','chili','glow','coffee','rice','fish'], stock: 7, noise: 9 },
    counter:   { label: '柜台',     loot: ['rice','milk','cheese'], stock: 5, noise: 8 },
    minibar:   { label: '迷你吧',   loot: ['coffee','chili','milk'], stock: 5, noise: 7 },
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
    vendingMachine: { label: '自动售货机', loot: ['coffee','milk','rice','cheese'], stock: 4, noise: 8 },
    foodStall:      { label: '小吃摊',     loot: ['fish','rice','chili','cheese','milk'], stock: 5, noise: 10 },
    dumpsterBin:    { label: '大型垃圾箱', loot: ['cheese','milk','chili','fish'], stock: 6, noise: 16 },
    trash:          { label: '垃圾桶',     loot: ['cheese','milk','chili'], stock: 3, noise: 13 },
    newspaperBox:   { label: '报箱',       loot: ['cheese','glow'], stock: 2, noise: 8 },
    crate:          { label: '货箱',       loot: ['cheese','milk','glow'], stock: 4, noise: 12 },
    barrel:         { label: '油桶',       loot: ['cheese','milk'], stock: 3, noise: 12 },
    container:      { label: '集装箱',     loot: ['fish','milk','glow','chili','rice','coffee'], stock: 6, noise: 14 }
  };

  const streetSources = [];
  const floorSources = new Map();

  const BLOCK_CHARS = (typeof BLOCK !== 'undefined' && BLOCK)
    ? BLOCK : new Set(['#', 'X', 'V', '~']);

  function warn(msg, e){
    try { console.warn('[city3d] ' + msg, e || ''); } catch (_){}
  }

  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }

  // 室内保留门牌的全局坐标，包括海角里位于原点以西、以北的街屋。
  // 只复制这间房的行，其他行保持只读墙体。寻路用局部下标，避免全图扫描。
  function buildInteriorGrid(building, plan){
    const {w,h,x0,y0}=plan;
    const wall='#'.repeat(COLS);
    const grid=new Array(ROWS).fill(wall);
    for(let y=0;y<h;y++){
      const row=grid[y+y0]=new Array(COLS).fill('#');
      for(let x=0;x<w;x++)row[x+x0]=plan.grid[y][x];
    }
    if(plan.marina&&plan.level===3){
      // 四楼温室沿斜向站台伸到裙楼矩形外。只扩展真实可走地面，
      // 随机出生点和商场职员的巡回仍使用原有楼层范围。
      const f=TIDE_MARINA_FORM;
      for(let z=Math.floor(f.garden[0][1]);z<y0;z++){
        const row=grid[z]=new Array(COLS).fill('#');
        for(let x=Math.floor(f.garden.at(-1)[0]);x<Math.ceil(f.garden.at(-2)[0]);x++)
          if(f.inGarden(x+.5,z+.5))row[x]='c';
      }
    }
    const free=[], seen=new Uint8Array(w*h);
    function visit(x,y){
      if(x<0 || y<0 || x>=w || y>=h || seen[x+y*w] || BLOCK_CHARS.has(plan.grid[y][x]))return;
      seen[x+y*w]=1;
      free.push({x:x+x0,y:y+y0});
    }
    const sx=plan.spawn.gx,sy=plan.spawn.gy;
    visit(sx,sy);
    if(!free.length){
      for(let r=1;r<Math.max(w,h) && !free.length;r++){
        for(let y=sy-r;y<=sy+r && !free.length;y++)
          for(let x=sx-r;x<=sx+r && !free.length;x++)visit(x,y);
      }
    }
    for(let i=0;i<free.length;i++){
      const x=free[i].x-x0,y=free[i].y-y0;
      visit(x-1,y);visit(x+1,y);visit(x,y-1);visit(x,y+1);
    }
    const p=free[0];
    const spawn=!p || (p.x===sx+x0 && p.y===sy+y0)?plan.spawn:{x:(p.x+.5)*TILE,y:(p.y+.5)*TILE};
    return {grid,free,spawn};
  }

  function disposeBuilt(built){
    if (!built) return;
    try {
      if (built.dispose) built.dispose();
      else if (built.group && built.group.parent) built.group.parent.remove(built.group);
    } catch (e){ warn('dispose interior 失败', e); }
  }

  function fallbackRoom(building, level, plan){
    const g = new THREE.Group();
    const w = building.x1 - building.x0 + 1;
    const h = building.y1 - building.y0 + 1;
    const y = level * FLOOR_H;
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.8, 0.12, h - 0.8),
      new THREE.MeshStandardMaterial({ color: 0x4c4740, roughness: 0.92 })
    );
    floor.position.set(building.x0 + w / 2, y - 0.06, building.y0 + h / 2);
    floor.receiveShadow = true;
    g.add(floor);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x6a6258, roughness: 0.95 });
    const wh = 2.6;
    const walls = [
      [building.x0 + w / 2, y + wh / 2, building.y0 + 0.45, w - 0.8, wh, 0.18],
      [building.x0 + w / 2, y + wh / 2, building.y1 - 0.45, w - 0.8, wh, 0.18],
      [building.x0 + 0.45, y + wh / 2, building.y0 + h / 2, 0.18, wh, h - 0.8],
      [building.x1 - 0.45, y + wh / 2, building.y0 + h / 2, 0.18, wh, h - 0.8]
    ];
    for (const a of walls){
      const m = new THREE.Mesh(new THREE.BoxGeometry(a[3], a[4], a[5]), wallMat);
      m.position.set(a[0], a[1], a[2]);
      g.add(m);
    }
    return { group: g, update(){}, setVisible(v){ g.visible = !!v; }, dispose(){ g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } };
  }

  function makeIndoorRoot(){
    if (!scene) return;
    if (!indoorRoot){
      indoorRoot = new THREE.Group();
      indoorRoot.name = 'city20:interior';
      // Three 按可见灯数生成整套着色器。大堂收起时给 CI3 的两盏灯留位，
      // 占位灯强度为零，开门时换回楼层自带的两盏灯。
      standbyLights = new THREE.Group();
      standbyLights.name = 'city20:standby-lights';
      standbyLights.position.y = -1000;
      standbyLights.add(new THREE.PointLight(0xffffff,0,1),new THREE.PointLight(0xffffff,0,1));
      scene.add(indoorRoot,standbyLights);
      setIndoorVisible(false);
    }
  }

  function setIndoorVisible(visible){
    if(!indoorRoot)return;
    indoorRoot.visible=visible;
    standbyLights.visible=!visible;
  }

  /* ---------- 一层入口 ---------- */
  function buildDoorRig(){
    if (doorRig) return;
    const g = new THREE.Group();
    g.name = 'city20:sliding-door';
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x2a3038, roughness: 0.36, metalness: 0.68
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x8fd4e4, roughness: 0.12, metalness: 0.22,
      transparent: true, opacity: 0.44, emissive: 0x1c5260, emissiveIntensity: 0.35,
      side: THREE.DoubleSide, depthWrite: false
    });
    // 一格入口净宽。外侧固定亮窗与内侧门洞齐边，开门时只有中间两扇滑动。
    const W = 1.10, H = 2.36;
    const sideLight=new THREE.BoxGeometry(.318,H-.17,.049);
    const sidePost=new THREE.BoxGeometry(.057,H,.099);
    for(const sign of [-1,1]){
      const fixed=new THREE.Mesh(sideLight,glassMat);
      fixed.position.set(sign*.71,H/2,0);g.add(fixed);
      const bar=new THREE.Mesh(sidePost,frameMat);
      bar.position.set(sign*.891,H/2,0);g.add(bar);
    }

    const postGeo = new THREE.BoxGeometry(0.10, H, 0.12);
    for (const sx of [-1, 1]){
      const p = new THREE.Mesh(postGeo, frameMat);
      p.position.set(sx * (W / 2 - 0.05), H / 2, 0);
      g.add(p);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.12, 0.14), frameMat);
    lintel.position.set(0, H - 0.02, 0);
    g.add(lintel);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.045, 0.20), frameMat);
    sill.position.set(0, 0.025, 0);
    g.add(sill);

    const panelGeo = new THREE.BoxGeometry(W * 0.47, H - 0.22, 0.055);
    const left = new THREE.Mesh(panelGeo, glassMat);
    const right = new THREE.Mesh(panelGeo, glassMat);
    left.position.set(-W * 0.235, H / 2 - 0.02, 0.035);
    right.position.set(W * 0.235, H / 2 - 0.02, 0.035);
    g.add(left, right);

    const handleMat = new THREE.MeshStandardMaterial({ color: 0xc8b07a, roughness: 0.3, metalness: 0.8 });
    const hGeo = new THREE.BoxGeometry(0.035, 0.72, 0.035);
    const hl = new THREE.Mesh(hGeo, handleMat);
    const hr = new THREE.Mesh(hGeo, handleMat);
    hl.position.set(W*.235-.08,1.08-left.position.y,.055);
    hr.position.set(-W*.235+.08,1.08-right.position.y,.055);
    left.add(hl);right.add(hr);

    /* 门头灯条：给门口一点暖光，不增加动态点光 */
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffc478, transparent: true, opacity: 0.85 });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(W * 0.58, 0.045, 0.05), lampMat);
    lamp.position.set(0, H + 0.06, 0.05);
    g.add(lamp);

    g.visible = false;
    if (root) root.add(g); else if (scene) scene.add(g);
    doorRig = { group: g, left, right, lamp, W };
  }

  function doorInsideTile(b){
    const e = b && b.entrance;
    if (!e) return null;
    const d = String(e.dir || '').toUpperCase().charAt(0);
    if (d === 'W') return { x: b.x0, y: e.y, dir: d };
    if (d === 'E') return { x: b.x1, y: e.y, dir: d };
    if (d === 'N') return { x: e.x, y: b.y0, dir: d };
    if (d === 'S') return { x: e.x, y: b.y1, dir: d };
    return null;
  }

  // 门外和首层使用同一套世界坐标。预览就是实际首层，过门时不再生成新房间。
  let preview=null,staged=null;
  const opened=new Set();
  api.previewPlan=()=>preview?.plan;
  api.previewCats=function(){
    if(!G.pursuit || G.floor)return [];
    // 一楼回望门外仍能看见街上的猫，不把它们加入本层的活动列表。
    if(G.inBuilding)return current?.level===0 && !current.building.airport &&
      !climb && ride?.phase!=='move' && CITYPLAY.inside() ? CITYPLAY.streetActors().cats : [];
    if(!preview)return [];
    const {building,plan}=preview;
    if(!preview.cats)preview.cats=CITYPLAY.previewCats(building,0,plan,()=>
      CITYCATS.preview(building,0,plan,buildInteriorGrid(building,plan)));
    return preview.cats;
  };
  const doorGap=(h,x=rat.x/TILE,z=rat.y/TILE)=>(x-h.cx)*h.nx+(z-h.cz)*h.nz;
  const doorSide=(h,x=rat.x/TILE,z=rat.y/TILE)=>(x-h.cx)*h.nz-(z-h.cz)*h.nx;
  function placeDoor(b){
    const e=b?.entrance,cell=doorInsideTile(b);
    if(!doorRig || !e || !cell)return;
    const {dir:d,x,y}=cell,nx=(d==='E')-(d==='W'),nz=(d==='S')-(d==='N');
    const cx=x+.5+nx*.5,cz=y+.5+nz*.5;
    const inset=b.thin || b.infill || b.fringe || b.complex;
    const px=cx+nx*(inset?.045:.157),pz=cz+nz*(inset?.045:.157);
    doorRig.group.position.set(px,0,pz);
    doorRig.group.rotation.y=Math.atan2(nx,nz);
    doorRig.group.visible=true;
    const wreckKey='door:'+b.id;
    const broken=CITYDAMAGE.destroyed(wreckKey);
    doorRig.leafOwner={x:px,z:pz,family:'entry',type:'glassDoor',wreckKey,broken};
    const target=opened.has(b.id)||broken?1:0;
    Object.assign(doorState,{building:b,entrance:e,insideX:x,insideY:y,target,k:target,
      opening:{id:b.id,x,z:y,cx,cz,nx,nz,main:true},breaches:[]});
  }
  function releasePreview(keepNearby=false){
    if(preview){
      if(keepNearby){
        // 原地反复开关时，复用这一间已上传的大堂。离开入口或重开游戏即释放。
        preview.built.group.removeFromParent();
        staged=preview;
      }else disposeBuilt(preview.built);
      preview=null;
      if(!current)setIndoorVisible(false);
    }
    CITYBREACH.setPortal(null);
    CONTACT3.threshold(null);
  }
  // 只准备当前入口的一层，尚未开门时不挂入场景，也不启用门槛碰撞。
  function prepareLobby(b,finish){
    if(staged && staged.building!==b)discardLobby();
    if(!staged){
      const plan=CITYDAMAGE.roomPlan(CI3.plan(b,0));
      staged={building:b,plan,advance:CI3.prepare(b,0,plan),built:null};
    }
    if(!staged.built)staged.built=staged.advance(finish);
  }
  function discardLobby(){
    if(staged?.built)disposeBuilt(staged.built);
    staged=null;
  }
  function showLobby(b){
    if(!b || CITYBREACH.ruined(b.id))return false;
    if(!G.inBuilding && preview?.building!==b){
      releasePreview();
      prepareLobby(b,true);
      const {plan,built}=staged;
      staged=null;
      // 准备期间外墙可能被撞破，激活同一份户型前同步最新的缺口。
      CITYBREACH.applyRoom(plan);
      addInteriorGroup(b,0,plan,built);
      setIndoorVisible(true);
      preview={building:b,built,plan};
    }
    CITYBREACH.setPortal(b,doorState.opening);
    return true;
  }
  function updateApertures(){
    const d=doorState;
    const p=current?.level===0?current.plan:preview?.plan;
    if(!p || !d.opening || p.buildingId!==d.building?.id || ride || climb){
      CONTACT3.threshold(null);
      return;
    }
    const openings=CITYBREACH.entrances(d.building.id);
    d.breaches=openings;
    CONTACT3.threshold(p,d.k>.035?[d.opening,...openings]:openings);
  }
  function poseDoor(){
    const k=doorState.k;
    const slide=k*doorRig.W*.4;
    doorRig.left.position.x=-doorRig.W*.235-slide;
    doorRig.right.position.x=doorRig.W*.235+slide;
    doorRig.left.visible=doorRig.right.visible=!doorRig.leafOwner?.broken;
    doorRig.lamp.material.opacity=.69+k*.25;
    doorRig.lamp.material.color.setHex(k>.6?0xa7f5cd:0xffc478);
    CONTACT3.door(doorRig);
    updateApertures();
  }
  api.shatterDoor=function(o){
    if(o!==doorRig?.leafOwner || !doorState.building)return;
    opened.add(doorState.building.id);
    doorState.k=doorState.target=1;
    showLobby(doorState.building);
    poseDoor();
  };
  function forgetDoor(){
    doorState.followers=null;
    discardLobby();
    releasePreview();
    Object.assign(doorState,{k:0,target:0,near:false,building:null,entrance:null,opening:null,breaches:[]});
    if(doorRig){
      doorRig.group.visible=false;
      doorRig.leafOwner=null;
      CONTACT3.door(doorRig);
    }
  }
  function updateDoor(dt){
    if(!doorRig || !city)return;
    const d=doorState;
    // 首层仍在视野内时，保留大堂对街面外壳的开孔。提前清除开孔会让
    // 商场的橱窗背板重新盖住平台。通行时由 updateApertures 单独停用门槛。
    if(G.floor || G.inBuilding?.level || TIDE_FRAME.inside() || rat.deck || G.inPipe || BAYRAIL.active()){
      if(d.building||preview)forgetDoor();
      return;
    }
    let b=current?.building;
    const x=rat.x/TILE,z=rat.y/TILE;
    if(!b){
      // 贴门转身时仍跟随这副门，防止相邻两户轮流抢占入口。
      const hole=CITYBREACH.nearby(x,z);
      const keep=d.building && !CITYBREACH.ruined(d.building.id) &&
        Math.abs(doorGap(d.opening))<1.29 && Math.abs(doorSide(d.opening))<.96;
      if(keep)b=d.building;
      else if(hole && Math.hypot(x-hole.cx,z-hole.cz)<1.62)b=findBuilding(hole.id);
      else{
        const e=city.entrancesNear(rat.x,rat.y,8*TILE)?.find(e=>e.buildingId!==TIDE_SITE.terminal.id&&!CITYBREACH.ruined(e.buildingId));
        if(e)b=e.building||findBuilding(e.buildingId);
        if(hole && (!b || Math.hypot(x-hole.cx,z-hole.cz)<Math.hypot(x-b.entrance.x-.5,z-b.entrance.y-.5)))
          b=findBuilding(hole.id);
      }
    }
    if(!b || b.airport || b.marina || CITYBREACH.ruined(b.id)){
      if(d.building||preview)forgetDoor();
      return;
    }
    if(d.building!==b){
      if(d.building && !doorRig.leafOwner?.broken)opened.delete(d.building.id);
      forgetDoor();
      placeDoor(b);
    }
    const gap=doorGap(d.opening),side=doorSide(d.opening);
    const dist=Math.hypot(gap,side);
    d.near=dist<1.82 && Math.abs(side)<1.07;
    if(!G.inBuilding && dist>5.25 && !doorRig.leafOwner.broken){
      opened.delete(b.id);d.target=0;
    }
    if(doorRig.leafOwner.broken)d.target=1;
    // 防夹：玻璃滑门不能在鼠身或尾部穿过门线时合拢。
    if(d.k>.31 && !d.target && Math.abs(gap)<.67 && Math.abs(side)<.83){
      d.target=1;opened.add(b.id);
    }
    d.k=clamp(d.k+dt*(d.target?3.35:-2.62),0,1);
    const needsView=G.inBuilding || d.k>0 && dist<6 ||
      CITYBREACH.entrances(b.id).some(h=>Math.hypot(x-h.cx,z-h.cz)<3.9);
    if(needsView)showLobby(b);
    else if(preview)releasePreview(d.k===0 && dist<=5.25);
    else if(dist<(b.complex?4.5:3) && gap>0)prepareLobby(b,false);
    else if(staged && dist>5.25)discardLobby();
    if(preview)preview.built.update(dt);
    doorRig.group.visible=dist<7.9 || !!G.inBuilding;
    poseDoor();
  }
  api.doorTarget=function(){
    const d=doorState,b=d.building;
    if(!b || !d.near || !doorRig?.group.visible || doorRig.leafOwner?.broken ||
       G.floor || rat.deck || G.inPipe || BAYRAIL.active() || ride || climb ||
       G.inBuilding && (G.inBuilding.id!==b.id || G.inBuilding.level) || CITYBREACH.ruined(b.id))return null;
    const h=d.opening,gap=doorGap(h);
    if(Math.abs(gap)>1.82||Math.abs(doorSide(h))>1.07||d.target&&Math.abs(gap)<.69)return null;
    const facing=Math.cos(rat.ang)*h.nx+Math.sin(rat.ang)*h.nz;
    if(G.inBuilding && (d.target || Math.abs(gap)>.75) && facing<.28)return null;
    // 对准关闭的门时，路人经过门口不应抢走开门键。背向门或已开门仍按距离选择。
    // 视线检测落在玩家这一侧的拉手前，避免玻璃门板本身挡住目标。
    const offset=clamp(gap,-.31,.31),lateral=clamp(doorSide(h),-.34,.34);
    return {kind:G.inBuilding?'exit':'building',ref:{building:b},x:h.cx*TILE,y:h.cz*TILE,
      doorFocus:!d.target && (G.inBuilding?facing:-facing)>.42,
      handle:{x:(h.cx+h.nx*offset+h.nz*lateral)*TILE,y:(h.cz+h.nz*offset-h.nx*lateral)*TILE},
      r:34,label:b.name||'街屋',verb:d.target?'关门':'开门',
      hint:d.target?'门已打开，直接走过门槛':'门开后可自由进出'};
  };
  function toggleDoor(t){
    const focus=api.doorTarget();
    if(!focus || t.ref?.building?.id!==focus.ref.building.id || t.kind!==focus.kind)return false;
    const b=focus.ref.building,d=doorState;
    if(!d.target){
      if(!showLobby(b))return false;
      opened.add(b.id);d.target=1;
    }else{opened.delete(b.id);d.target=0;}
    AU.playEvent('door',auXY());
    return true;
  }
  api.openLobbyDoor=function(){
    if(!G.inBuilding || G.inBuilding.level || ride || climb || !doorState.building)return false;
    const wasShut=!doorState.target;
    opened.add(doorState.building.id);doorState.target=1;
    return wasShut;
  };
  // 门两边共享世界坐标。跟在身后的猫自己走过门槛后才交给另一侧。
  function followThroughDoor(dt){
    const d=doorState,t=d.followers;
    if(!t || !dt)return;
    const {h,from,sign}=t;
    if((h.main && d.k<.43) || ride || climb || from===G.cats || !current && !preview){
      d.followers=null;return;
    }
    for(const c of t.cats){
      const i=from.indexOf(c);
      if(i<0 || !CITYCATS.chasing(c))continue;
      const dx=(h.cx+sign*h.nx*.25)*TILE-c.x,dy=(h.cz+sign*h.nz*.25)*TILE-c.y;
      const k=Math.min(1,c.def.speed*dt/(Math.hypot(dx,dy)||1));
      c.ang=Math.atan2(dy,dx);
      CONTACT3.move(c,dx*k,dy*k,13);
      c.safeX=c.x;c.safeY=c.y;
      if(sign*doorGap(h,c.x/TILE,c.y/TILE)<=0)continue;
      from.splice(i,1);
      CITYCATS.arrive(c);
    }
    if((t.left-=dt)<=0)d.followers=null;
  }
  function tryCross(){
    const d=doorState,b=d.building;
    if(!b || ride || climb || G.inBuilding?.level || !preview && !current || CITYBREACH.ruined(b.id))return;
    const inside=!!G.inBuilding;
    function crossed(h){
      const gap=doorGap(h);
      return Math.abs(doorSide(h))<.51 && (inside?gap>.002 && gap<.9:gap<-.002 && gap>-.9);
    }
    const h=d.k>=.43 && crossed(d.opening)?d.opening:d.breaches.find(crossed);
    if(!h)return;
    if(G.pursuit){
      const cats=G.cats.filter(c=>CITYCATS.chasing(c) &&
        Math.abs(doorGap(h,c.x/TILE,c.y/TILE))<.84 && Math.abs(doorSide(h,c.x/TILE,c.y/TILE))<.43 &&
        CITYCATS.direct(c,h.cx*TILE,h.cz*TILE));
      d.followers=cats.length?{cats,h,from:G.cats,sign:inside?1:-1,left:1}:null;
    }
    if(inside)api.leaveBuilding({walk:true});
    else api.enterBuilding(b.id,0,{walk:true});
  }

  /* ---------- 可交互内容 ---------- */
  function removeCitySources(){
    if (!current || !current.citySources) return;
    for (const src of current.citySources){
      const i = (typeof SOURCES !== 'undefined') ? SOURCES.indexOf(src) : -1;
      if (i >= 0) SOURCES.splice(i, 1);
    }
    current.citySources = [];
  }

  function installCitySources(plan, building, level){
    if (!current || !plan || !plan.objs) return;
    const key = building.id+':'+level;
    if (floorSources.has(key)){
      current.citySources=floorSources.get(key).filter(s=>!CITYDAMAGE.destroyed(s.wreckKey));
      SOURCES.push(...current.citySources);
      return;
    }
    const list = [];
    let n = 0;
    for (const o of plan.objs){
      if(o.broken)continue;
      if(plan.work && ['server','tank','rack'].includes(o.kind))continue;
      const m = (o.store && SHOP_SRC_KINDS[o.kind]) || CITY_SRC_KINDS[o.kind];
      if (!m) continue;
      if (n++ >= 18) break;
      const x = (o.centerX ?? o.x + Math.max(1, o.w || 1) / 2) * TILE;
      const y = (o.centerZ ?? o.y + Math.max(1, o.h || 1) / 2) * TILE;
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
        open: 0, searching: 0,
        city: true, buildingId: building.id, level: level, wreckKey:o.wreckKey,
        box:window.CONTACT3?.sourceBox(o) || { x0:o.x*TILE, y0:o.y*TILE, x1:(o.x+(o.w||1))*TILE, y1:(o.y+(o.h||1))*TILE }
      };
      list.push(src);
    }
    if (typeof SOURCES !== 'undefined'){
      for (const src of list) SOURCES.push(src);
    }
    floorSources.set(key,list);
    current.citySources = list;
  }

  function buildStreetSources(){
    if (streetSources.length) return;
    if (typeof CP3 === 'undefined' || !CP3._debug || !CP3._debug.items) return;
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
    for(const it of CP3._debug.items){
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
        searchTime:.5, noise:m.noise, open:0, searching:0, city:true
      });
    }
    ensureStreetSources();
  }

  function ensureStreetSources(){
    if (typeof SOURCES === 'undefined') return;
    const savedSources=new Set(SOURCES);
    for (const src of streetSources){
      if (src.owner?.broken || savedSources.has(src)) continue;
      src.stock=src.capacity; src.loot=src.per.slice(); src.open=src.searching=0;
      SOURCES.push(src);
    }
  }

  function pitchY(){return current?.building?.floorHeight||FLOOR_H;}
  function currentFloorY(){
    return current ? current.level * pitchY() : 0;
  }

  api.floorBaseY = function(){
    return ride && ride.phase==='move'?ride.y:currentFloorY()+climbLift;
  };

  // 统一按世界坐标查实铺路面。街边留空和草地都不能凭地块字母抬高。
  api.groundYAt = function(px, py){
    if(px===rat.x && py===rat.y && TIDE_FERRY.riding())return TIDE_FERRY.height();
    if(rat.deck && px===rat.x && py===rat.y)return rat.deck.y;
    if(typeof BAYRAIL!=='undefined' && BAYRAIL.active() && px===rat.x && py===rat.y)return BAYRAIL.height();
    if (G.inBuilding) return 0;
    if(typeof SITE3!=='undefined' && city?.worksite?.contains(px/TILE,py/TILE,2.1)){
      const y=SITE3.ground(px,py);
      if(y!=null)return y;
    }
    const x=px/TILE,z=py/TILE;
    const y=city?.walkHeightAt?.(x,z);
    const tread=typeof TIDE_ISLES!=='undefined'?TIDE_ISLES.ground(x,z):null;
    if(tread!=null)return Math.max(y??tread,tread);
    if(y!=null)return y;
    return x>=0&&z>=0&&x<99&&z<94?0:.013;
  };
  api.ratGroundY = function(){
    if (G.inBuilding) return 0;
    return api.groundYAt(rat.x, rat.y);
  };

  function addInteriorGroup(building, level, plan, built){
    makeIndoorRoot();
    if (built && built.group && !built.group.parent) indoorRoot.add(built.group);
    if (built && built.group) built.group.visible = true;
    return built;
  }

  function buildElevator(building, plan){
    if (elevatorRig) {
      try { elevatorRig.dispose(); } catch (e){}
      elevatorRig = null;
    }
    if (!plan?.elevator || typeof CI3 === 'undefined' || !CI3.buildElevatorRig) return;
    try {
      const rig = CI3.buildElevatorRig(scene, building, plan);
      if (rig && rig.group){
        if (!rig.group.parent) indoorRoot.add(rig.group);
        rig.group.visible = false;
        elevatorRig = rig;
      }
    } catch (e){ warn('电梯轿厢构建失败', e); }
  }

  function applyFloorState(building, level, plan, grid, built, opts){
    const old = current;
    if(root)TIDE_FRAME.street(root,!!building.airport);
    removeCitySources();
    if (old && old.built && old.built !== built) disposeBuilt(old.built);
    MAP[0] = {
      grid: (grid && grid.grid) ? grid.grid : grid,
      objs: (plan && plan.objs) || [],
      free: (grid && grid.free) ? grid.free : []
    };
    G.floor = 0;
    G.inBuilding = {
      id: building.id,
      level: level,
      building: building,
      entrance: building.entrance,
      riding: !!(opts && opts.riding)
    };
    current = {
      building: building,
      level: level,
      plan: plan,
      grid: grid,
      built: built || null,
      citySources: []
    };
    window.CONTACT3?.setRoom(plan);
    if(!ride)parkLift();
    installCitySources(plan, building, level);
    if (built && built.group) built.group.visible = true;
    if (built && built.setVisible) { try { built.setVisible(true); } catch (e){} }
    // 旧层已经释放，灯光数保持不变，沿用相同的材质着色程序。
    const model=built?.group?.userData;
    for (const light of model?.lights || []) light.visible = true;
    if (model?.gallery) model.gallery.group.visible=true;
    api.mode = 'indoor';
    api.baseY = level * pitchY();

    if(!opts?.walk){
      const sp=opts?.spawn || grid?.spawn || plan?.spawn || grid;
      rat.x=sp.x;rat.y=sp.y;rat.vx=rat.vy=0;
      if(level===0 && !opts?.riding)
        rat.ang=({N:Math.PI/2,S:-Math.PI/2,W:0,E:Math.PI})[building.entrance.dir] ?? rat.ang;
      rat.path=[];
    }
    if(typeof CITYPLAY!=='undefined') CITYPLAY.enter(building,level,plan);

    if (typeof C3 !== 'undefined'){
      try {
        C3.setIndoor(true);
        C3.setCityOccluders([]);
        C3.setOccluders([built && built.group], [built && built.group]);
        if(!opts?.walk)C3.snap();
      } catch (e){}
    }
    if (typeof W3 !== 'undefined' && W3.setVisible) { try { W3.setVisible(false); } catch (e){} }
    if (typeof CBAY!=='undefined') CBAY.setIndoor(level?building.id:null);
    if (typeof CB3 !== 'undefined' && CB3.setIndoor) { try { CB3.setIndoor(level?building.id:null); } catch (e){} }
    if (uiMounted && typeof CITYUI !== 'undefined'){
      try {
        CITYUI.setIndoor({ building: building, level: level, plan: plan });
        CITYUI.setVisible(true);
      } catch (e){}
    }
  }

  function showInterior(building, level, plan, grid, opts){
    let built = null;
    if (typeof CI3 !== 'undefined' && CI3.build){
      try { built = CI3.build(scene, building, level, plan); }
      catch (e){ warn('室内构建失败，退回简易房间', e); }
    }
    if (!built) built = fallbackRoom(building, level, plan);
    addInteriorGroup(building, level, plan, built);
    showOutdoorGroups(false);
    applyFloorState(building, level, plan, grid, built, opts);
    return built;
  }

  /* 填充物遮挡：CG3/CW3/CWATER 的体块也要进镜头碰撞。
     它们按 32×32 分块合并，一块通常 5-20 个 mesh；只取玩家 40 格内的块，
     按包围盒高度过滤掉纯地贴（h<1），否则镜头会被一张地面薄片顶住。 */
  const fillOccBox = new WeakMap();
  function fillOccludersNear(px, pz, r){
    const out = [];
    const r2 = r * r;
    ['green', 'works', 'water'].forEach(function (k) {
      const g = groups[k];
      if (!g || !g.children) return;
      for (let i = 0; i < g.children.length; i++){
        const ch = g.children[i];
        if (!ch || ch.visible === false) continue;
        let c = fillOccBox.get(ch);
        if (c === undefined){
          try {
            const box = new THREE.Box3().setFromObject(ch);
            c = isFinite(box.min.x)
              ? { x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2, h: box.max.y - box.min.y }
              : null;
          } catch (e){ c = null; }
          fillOccBox.set(ch, c);
        }
        if (!c || c.h < 1.0) continue;
        const dx = c.x - px, dz = c.z - pz;
        if (dx * dx + dz * dz > r2) continue;
        out.push(ch);
      }
    });
    return out;
  }

  function showOutdoorGroups(show){
    /* 进楼不关城市：窗外要看到街道、车流和其他楼。 */
    if (root) root.visible = true;
    setIndoorVisible(!show);
  }

  api.enterBuilding = function(id, level, opts){
    if (typeof BAYRAIL!=='undefined' && BAYRAIL.active()) BAYRAIL.reset();
    if (!api.ready) return false;
    if (G.inBuilding) api.leaveBuilding();
    const b = findBuilding(id);
    if (!b || !b.floors || !b.floors.length || CITYBREACH.ruined(b.id)) return false;
    if(rat.stairway){disembark(rat.stairway);rat.stairway=null;}
    const walk=!!opts?.walk && level===0 && preview?.building===b;
    if(!walk)forgetDoor();
    let lv = (level === undefined) ? 0 : (level | 0);
    lv = clamp(lv, 0, b.floors.length - 1);
    if (typeof CI3 === 'undefined' || !CI3.plan){
      warn('CI3 未就绪，无法进入建筑');
      return false;
    }
    let plan = null;
    try { plan = opts?.curb?.plan || (walk?preview.plan:CITYDAMAGE.roomPlan(CI3.plan(b, lv))); } catch (e){ warn('plan 失败', e); }
    if (!plan) return false;

    const grid = buildInteriorGrid(b, plan);
    if (!saved){
      saved = {
        map: MAP[0],
        floor: G.floor,
        x: rat.x,
        y: rat.y,
        ang: rat.ang
      };
    }
    // buildInteriorGrid 已经把 spawn 吸到最近的可行走格

    makeIndoorRoot();
    buildElevator(b, plan);

    api.mode = 'indoor';
    if(opts?.curb){
      const {built}=opts.curb;
      addInteriorGroup(b,lv,plan,built);
      setIndoorVisible(true);
      applyFloorState(b,lv,plan,grid,built,{walk:true});
    }else if(walk){
      const {built}=preview;
      preview=null;
      applyFloorState(b,0,plan,grid,built,{walk:true});
      updateApertures();
    }else{
      showInterior(b,lv,plan,grid,{riding:false});
      if(!lv)updateDoor(0);
    }
    api.ready = true;
    return true;
  };

  api.leaveBuilding = function(opts){
    if (!G.inBuilding && !current) return false;
    const leavingBuilding=current?.building;
    const walk=opts?.walk && current?.level===0 && !ride && !climb && !CITYBREACH.ruined(leavingBuilding.id);
    const exitAt = (current && current.building && current.building.entrance)
      ? { x: current.building.entrance.wx??(current.building.entrance.x+.5)*TILE,
          y: current.building.entrance.wz??(current.building.entrance.y+.5)*TILE }
      : null;
    removeCitySources();
    if(walk){
      Casebook.outside(leavingBuilding);
      landingDoors(true);
      current.plan.aperture=0;
      preview={building:leavingBuilding,built:current.built,plan:current.plan};
    }else if(current?.built)disposeBuilt(current.built);
    lift=null;
    if (ride?.built && ride.built!==current?.built) disposeBuilt(ride.built);
    if (climb?.built && climb.built!==current?.built) disposeBuilt(climb.built);
    climb=null;climbLift=0;
    current = null;
    ride = null;
    if (elevatorRig){
      try { elevatorRig.dispose(); } catch (e){}
      elevatorRig = null;
    }
    if (saved){
      MAP[0] = saved.map;
      if (!walk && !opts?.curb && !opts?.collapse && exitAt && isFinite(exitAt.x) && isFinite(exitAt.y)){
        rat.x = exitAt.x; rat.y = exitAt.y;
      } else if(!walk&&!opts?.curb&&!opts?.collapse){
        rat.x = saved.x; rat.y = saved.y;
      }
      if(!walk&&!opts?.curb&&!opts?.collapse)rat.ang=saved.ang;
      G.floor = saved.floor || 0;
    }
    if(typeof CITYPLAY!=='undefined') CITYPLAY.leave();
    G.inBuilding = null;
    window.CONTACT3?.setRoom(null);
    api.mode = 'outdoor';
    api.baseY = 0;
    saved = null;
    if(root)TIDE_FRAME.street(root,false);
    showOutdoorGroups(!walk);
    if (typeof W3 !== 'undefined' && W3.setVisible) { try { W3.setVisible(true); } catch (e){} }
    if (typeof CBAY!=='undefined') CBAY.setIndoor(null);
    if (typeof CB3 !== 'undefined' && CB3.setIndoor) { try { CB3.setIndoor(null); } catch (e){} }
    if(!walk){opened.delete(leavingBuilding?.id);forgetDoor();}
    else updateApertures();
    if (typeof C3 !== 'undefined'){
      try {
        C3.setIndoor(false);
        C3.setCityOccluders([]);
        C3.setOccluders([], []);
        if(!walk&&!opts?.curb&&!opts?.collapse)C3.snap();
      } catch (e){}
    }
    if (uiMounted && typeof CITYUI !== 'undefined'){
      try { CITYUI.setIndoor(null); CITYUI.setVisible(true); } catch (e){}
    }
    return true;
  };

  function landingDoors(visible){
    const doors=current?.built?.group?.getObjectByName('ci3:lift-shell');
    if(doors)doors.visible=visible;
  }

  function easeInOut(k){ return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }

  // 换层时，轿厢和楼梯上的实体独立于两端房间。轿厢内的污迹随轿底升降。
  const passagePiles=new Map();
  api.transitPiles=function(){
    if(rat.stairway)return passagePiles.get(rat.stairway.s.o)||[];
    if(!current)return [];
    const list=passagePiles.get(current.building.id);
    if(!list)return [];
    if(climb)return list.filter(p=>!p.lift && p.storey===Math.min(climb.from,climb.to));
    const present=!!ride || lift?.level===current.level;
    const result=list.filter(p=>p.lift?present:!ride &&
      (p.storey===current.level || p.storey===current.level-1));
    for(const p of result)if(p.lift)p.deckY=api.floorBaseY()+.025;
    return result;
  };
  api.onCarFloor=()=>!!lift && !climb && lift.level===current.level &&
    Math.abs(rat.x/TILE-current.plan.lift.x)<current.plan.lift.inner &&
    rat.y/TILE>current.plan.lift.rear && rat.y/TILE<current.plan.lift.door;
  api.dropInTransit=function(p){
    const id=rat.stairway?.s.o??current.building.id;
    if(!passagePiles.has(id))passagePiles.set(id,[]);
    const list=passagePiles.get(id);
    p.lift=!rat.stairway && !climb;
    p.storey=climb && Math.min(climb.from,climb.to);
    if(p.lift)p.deckY=api.floorBaseY()+.025;
    else if(rat.stairway){
      const {y,s}=rat.stairway;
      p.deckY=Math.ceil(y*s.steps/s.rise-.00001)*s.rise/s.steps+.01;
    }else{
      const step=pitchY()/(2*climb.s.count);
      p.deckY=Math.ceil(api.floorBaseY()/step-.00001)*step+.016;
    }
    Stains.prepare(p,'metal');
    Stains.park(p);
    list.push(p);
    if(list.length>POOP_MAX)Stains.resume(list.shift());
  };
  api.transitCats=()=> (ride || climb || rat.stairway)?.cats || [];
  // 关门时仍能看见出发层，换层后再随开门看见目标层。
  api.arrivalCats=()=>climb ? G.cats.concat(climb.residents) :
    ride && ride.phase!=='move' ? G.cats : [];
  api.landingCatY=c=>c.deckY ?? (climb?.residents.includes(c)?climb.to:current.level)*pitchY();
  function boarding(radius,filter){
    const cats=G.pursuit ? CITYCATS.take(radius,filter) : [];
    for(const c of cats){
      c.entry={x:c.x,y:c.y,delay:Math.hypot(c.x-rat.x,c.y-rat.y)/c.def.speed};
      c.deckY=api.floorBaseY();
    }
    return cats;
  }
  function follow(c,x,y,h,dt){
    const dx=x-c.x,dy=y-c.y;
    if(Math.hypot(dx,dy)>.01)c.ang=Math.atan2(dy,dx);
    c.vx=dx/(dt||1);c.vy=dy/(dt||1);
    c.x=x;c.y=y;c.deckY=h;
    c.stun=Math.max(0,c.stun-dt);c.slideT=Math.max(0,c.slideT-dt);
    if(c.stun || !dt || G3.catchState())return;
    for(const p of api.transitPiles()){
      if(p.grip<=0 || p.cool?.[c.idx]>G.t || Math.abs(p.deckY-h)>.31)continue;
      if(!Stains.contact(p,c,9,false))continue;
      startSlide(c,p,c.ang);c.stun=transitSlipTime(p);return;
    }
    c.state='chase';
    if(rat.inv<=0 && Math.abs((rat.stairway?.y??api.floorBaseY())-h)<.34 &&
        Math.hypot(x-rat.x,y-rat.y)<HERO3.catchRange(c,19))G3.catchCat(c);
  }
  function disembark(t){
    for(const c of t.cats){
      delete c.entry;c.floor=G.floor;
      unstick(c,13);CITYCATS.arrive(c);
    }
  }

  // 呼梯不接管玩家。只有轿厢停妥、门完全打开且全身已入内，才允许选层。
  function aperture(k){
    current.plan.aperture=k;
    elevatorRig.setDoor(k,true);
  }
  function parkLift(){
    const g=current.plan.lift;
    if(!elevatorRig || !g){lift=null;return;}
    const level=liftStops.get(current.building.id)??0;
    lift={level,phase:'closed',time:0};
    elevatorRig.group.visible=true;
    elevatorRig.setLevel(level);
    elevatorRig.setCarY(currentFloorY());
    landingDoors(false);
    aperture(0);
  }
  function inCar(){
    return !!lift && !climb && lift.level===current.level &&
      LANDING3.aboard(current.plan.lift,rat.x/TILE,rat.y/TILE,rat.ang,HERO3.active.body);
  }
  function canChoose(){
    return !ride && lift?.phase==='open' && current.plan.aperture===1 && inCar();
  }
  function byLift(){
    return !!lift && !climb && !ride && LANDING3.atDoor(current.plan.lift,rat.x/TILE,rat.y/TILE);
  }
  function callLift(){
    if(!lift || ride || climb)return false;
    if(lift.phase==='closed'){
      lift.time=0;
      lift.wait=.35+Math.min(2.65,Math.abs(lift.level-current.level)*.145);
      lift.phase=lift.level===current.level?'opening':'calling';
    }else if(lift.phase==='closing')lift.phase='opening';
    else if(lift.phase==='open')lift.time=0;
    return true;
  }
  api.callLift=function(button){
    if(!button || button.type!=='elevatorButton' || !current || button.broken ||
       !button.planKey?.startsWith(current.building.id+'|'+current.level+'|') ||
       Math.hypot(button.px-rat.x,button.py-rat.y)>72)return false;
    return callLift();
  };
  function tickLift(dt){
    if(lift.phase==='closed')return;
    const g=current.plan.lift;
    lift.time+=dt;
    if(lift.phase==='calling'){
      const t=Math.min(1,lift.time/lift.wait);
      const n=Math.round(lift.level+(current.level-lift.level)*easeInOut(t));
      if(elevatorRig.level!==n)elevatorRig.setLevel(n);
      if(t<1)return;
      lift.level=current.level;
      liftStops.set(current.building.id,current.level);
      lift.phase='opening';
    }
    if(lift.phase==='opening'){
      aperture(Math.min(1,current.plan.aperture+dt*1.95));
      if(current.plan.aperture===1){lift.phase='open';lift.time=0;}
      return;
    }
    // 有人站在门线或留在轿内就保持开启。已经关到一半也会回开。
    const beam=(p,r)=>Math.abs(p.x/TILE-g.x)<g.gap+r && p.y/TILE<g.front+r+.096 && p.y/TILE>g.back;
    const occupied=beam(rat,HERO3.active.body.reach) ||
      G.cats.some(c=>!c.dead && beam(c,.37)) || G.npcs.some(n=>!n.dead && beam(n,.22));
    if(occupied || CITYUI.isPickerOpen()){
      lift.time=0;
      if(lift.phase==='closing')lift.phase='opening';
    }else if(lift.phase==='open' && lift.time>(byLift()?5:1.45))lift.phase='closing';
    if(lift.phase==='closing'){
      aperture(Math.max(0,current.plan.aperture-dt*1.67));
      if(current.plan.aperture===0)lift.phase='closed';
    }
  }
  api.liftState=function(){
    return lift && {phase:ride?.phase||lift.phase,level:lift.level,open:current.plan.aperture,
      inside:inCar(),canChoose:canChoose(),near:byLift()};
  };
  // 门正在打开或角色跨在门线上时，避免按 E 误触墙后的容器或路过的住户。
  api.atLiftGate=function(){
    if(!lift || ride || climb || !['calling','opening','open'].includes(lift.phase))return false;
    const g=current.plan.lift;
    return Math.abs(rat.x/TILE-g.x)<g.gap+.06 && rat.y/TILE>g.back && rat.y/TILE<g.front+.65 &&
      !api.doorTarget()?.doorFocus;
  };
  api.liftTarget=function(){
    if(!lift || ride || climb)return null;
    const inside=canChoose();
    if(!inside && (!byLift() || !['closed','closing'].includes(lift.phase) || api.doorTarget()?.doorFocus))return null;
    const g=current.plan.lift;
    const label=inside?'选择楼层':lift.level===current.level?'打开电梯门':'呼叫电梯';
    return {kind:'elevator',label,ref:{building:current.building,plan:current.plan},
      x:inside?rat.x:g.x*TILE,y:inside?rat.y:(g.front+.34)*TILE,r:52,
      anchor:{x:g.x,z:inside?g.z:g.front,base:currentFloorY(),r:g.gap,h:1.33}};
  };
  api.useLift=function(){
    if(!lift || ride || climb)return false;
    if(!canChoose()){
      if(byLift())return callLift();
      UI3.toast('走到电梯前按 E 开门，走进轿厢后按 E 选层');
      return false;
    }
    if(!uiMounted || typeof CITYUI==='undefined')return false;
    const {building,level,plan}=current;
    G3.clearInput(true);
    rat.vx=rat.vy=rat.dashT=0;
    return CITYUI.showFloorPicker(building,level,lv=>{
      if(current?.plan===plan)api.enterFloor(lv);
    });
  };
  api.enterFloor=function(to){
    if(!G.inBuilding || !canChoose() || !Number.isInteger(to) || !current.building.floors[to])return false;
    if(to===current.level)return true;
    const {building,level}=current;
    let plan;
    try{plan=CITYDAMAGE.roomPlan(CI3.plan(building,to));}
    catch(e){warn('目标层 plan 失败',e);return false;}
    const e=plan?.elevator,g=current.plan.lift;
    if(!e || e.x!==g.x || e.y!==g.z || e.w!==current.plan.elevator.w || e.h!==current.plan.elevator.h)return false;
    G3.clearInput(true);
    rat.vx=rat.vy=rat.dashT=0;
    // 不把厅外的猫吸进来。只有追到门线的猫才可能随行。
    const cats=boarding(2.5,c=>c.y/TILE<g.front+.045 && c.y/TILE>g.rear &&
      Math.abs(c.x/TILE-g.x)<g.inner);
    ride={cats,from:level,to,t:0,phase:'close',y:currentFloorY(),fromY:currentFloorY(),
      toY:to*pitchY(),duration:.56+Math.min(3.6,Math.abs(to-level)*.145),
      plan,grid:buildInteriorGrid(building,plan),built:null};
    G.inBuilding.riding=true;
    api.mode='riding';
    return true;
  };

  function prepareFloor(t){
    let built;
    try{built=CI3.build(scene,current.building,t.to,t.plan);}
    catch(e){warn('目标层构建失败',e);}
    if(!built)built=fallbackRoom(current.building,t.to,t.plan);
    addInteriorGroup(current.building,t.to,t.plan,built);
    t.built=built;
    return built;
  }
  function updateRide(dt){
    const rig=elevatorRig;
    ride.t+=dt;
    if(ride.phase==='close'){
      const k=Math.min(1,ride.t/.54);
      aperture(1-easeInOut(k));
      const g=current.plan.lift;
      for(const c of ride.cats){
        const z=Math.min(c.entry.y,(g.door-.39)*TILE);
        follow(c,c.x,c.entry.y+(z-c.entry.y)*Math.min(k*2,1),ride.y,dt);
      }
      if(k<1)return;
      prepareFloor(ride).group.visible=false;
      ride.phase='move';ride.t=0;
    }else if(ride.phase==='move'){
      const k=easeInOut(Math.min(1,ride.t/ride.duration));
      ride.y=ride.fromY+(ride.toY-ride.fromY)*k;
      rig.setCarY(ride.y);
      const number=Math.round(ride.y/pitchY());
      if(number!==rig.level)rig.setLevel(number);
      for(const c of ride.cats)follow(c,c.x,c.y,ride.y,dt);
      if(k<1)return;
      // 楼层更替只更新环境，保持玩家进厢时的偏移、朝向和镜头。
      applyFloorState(current.building,ride.to,ride.plan,ride.grid,ride.built,{riding:true,walk:true});
      api.mode='riding';
      lift.level=ride.to;
      liftStops.set(current.building.id,lift.level);
      landingDoors(false);
      ride.phase='open';ride.t=0;
    }else{
      const k=Math.min(1,ride.t/.51);
      aperture(easeInOut(k));
      for(const c of ride.cats)follow(c,c.x,c.y,ride.y,dt);
      if(k<1)return;
      lift.time=0;lift.phase='open';
      G.inBuilding.riding=false;
      api.mode='indoor';
      disembark(ride);
      ride=null;
    }
  }

  function findBuilding(id){
    if (!city || !city.buildings) return null;
    if (typeof id === 'object' && id) return id;
    if (typeof id === 'number') return city.buildings[id] || null;
    const s = String(id);
    const byId=city.getBuilding?.(s);
    if(byId)return byId;
    for (const b of city.allBuildings||city.buildings){
      if (b.id === s || b.name === s) return b;
    }
    return null;
  }

  function addGroup(name, fn){
    try {
      const g = fn(scene, city);
      if (g){
        groups[name] = g;
        root.add(g);
        // 这些层的变动只涉及可见性、材质、顶点或实例缓冲。
        // 门、电梯、列车、喷泉和船保留逐帧变换。
        if (name === 'roads' || name === 'works' || name === 'props' || name === 'buildings'){
          g.updateMatrixWorld(true);
          g.matrixWorldAutoUpdate = false;
        }
      }
    } catch (e){ warn(name + ' 构建失败', e); }
  }

  function prewarmInterior(){
    // r149 的 compile 会遍历隐藏网格，但只统计可见灯。空几何不参与绘制，
    // 这些常驻的材质引用让关门释放楼层时不用连带删除最后一份着色程序。
    const samples=new THREE.Group();
    samples.name='city20:door-materials';
    samples.visible=false;
    scene.add(samples);
    CITYBREACH.prepareMaterials(samples);
    // 样本只需相同的材质特征。楼层的碰撞、几何和招牌画布均可回收。
    const plain=new Map(),instanced=new Map(),sign=new THREE.Texture();
    sign.encoding=THREE.sRGBEncoding;
    function collect(o){
      if(!o.isMesh)return;
      const set=o.isInstancedMesh?instanced:plain;
      for(const mat of Array.isArray(o.material)?o.material:[o.material]){
        if(set.has(mat))continue;
        const copy=mat.clone();
        copy.onBeforeCompile=mat.onBeforeCompile;
        copy.customProgramCacheKey=mat.customProgramCacheKey;
        if(copy.map?.isCanvasTexture)copy.map=sign;
        set.set(mat,copy);
      }
    }
    const buildings=city.buildings||[];
    const tower=buildings.find(b=>b.enterable!==false && b.floors?.length>2);
    const mall=buildings.find(b=>b.complex);
    const house=city.infill?.find(b=>b.w===3 && b.floors?.length>1);
    for(const [b,level] of [[tower,1],[tower,0],[mall,0],[house,0]]){
      if(!b)continue;
      let built;
      try{
        const plan=CITYDAMAGE.roomPlan(CI3.plan(b,level));
        built=CI3.build(scene,b,level,plan);
        built.group.traverse(collect);
      }catch(e){warn('室内预热失败',e);}
      finally{disposeBuilt(built);}
    }
    const geo=new THREE.BufferGeometry();
    samples.add(new THREE.Mesh(geo,[...plain.values()]),
      new THREE.InstancedMesh(geo,[...instanced.values()],1));
  }

  api.build = function(sc){
    if (api.ready) return true;
    scene = sc || (typeof R3 !== 'undefined' && R3.scene);
    if (!scene) return false;
    if (!city){
      city = (typeof CITY3D !== 'undefined') ? CITY3D : null;
    }
    if (!city){
      warn('CITY3D 不存在，城市层留空');
      api.ready = true;
      return false;
    }
    totalFloors=(city.allBuildings||city.buildings).reduce((n,b)=>n+b.floors.length,0);
    root = new THREE.Group();
    root.name = 'city20:outdoor';
    root.matrixAutoUpdate = false;
    scene.add(root);
    makeIndoorRoot();
    buildDoorRig();

    // 护栏开口和角色通行共用同一份桥面索引。
    if(typeof CITYDECK!=='undefined' && city.highways)CITYDECK.build(city);
    if(Tide.loading)__bridge(8,10);
    addGroup('roads', (s, c) => (typeof CR3 !== 'undefined' && CR3.build) ? CR3.build(s, c) : null);
    if(Tide.loading)__bridge(8,18);
    addGroup('buildings', (s, c) => (typeof CB3 !== 'undefined' && CB3.build) ? CB3.build(s, c) : null);
    if(Tide.loading)__bridge(8,35);
    addGroup('props', (s, c) => (typeof CP3 !== 'undefined' && CP3.build) ? CP3.build(s, c) : null);
    if(Tide.loading)__bridge(8,51);
    addGroup('water', (s, c) => (typeof CWATER !== 'undefined' && CWATER.build) ? CWATER.build(s, c) : null);
    if(Tide.loading)__bridge(8,56);
    addGroup('green', (s, c) => (typeof CG3 !== 'undefined' && CG3.build) ? CG3.build(s, c) : null);
    if(Tide.loading)__bridge(8,60);
    addGroup('works', (s, c) => (typeof CW3 !== 'undefined' && CW3.build) ? CW3.build(s, c) : null);
    if(Tide.loading)__bridge(8,68);
    addGroup('bay', (s, c) => typeof CBAY !== 'undefined' ? CBAY.build(s,c) : null);
    addGroup('terminal',TIDE_TERMINAL.build);
    addGroup('airfield',TIDE_AIRFIELD.build);
    addGroup('islands',TIDE_ISLES.build);
    addGroup('marina',TIDE_MARINA.build);
    addGroup('quay',TIDE_MARINA_FERRY.build);
    if(Tide.loading)__bridge(8,78);
    addGroup('life', (s, c) => (typeof CL3 !== 'undefined' && CL3.build) ? CL3.build(s, c) : null);
    if (typeof CITYACT !== 'undefined' && CITYACT.init){
      try { CITYACT.init(scene, city); } catch (e){ warn('CITYACT 初始化失败', e); }
    }
    // 远处桥面和侧壁由 CR3 的常驻网格补全，栏杆和标线随近景分块加载。
    if (typeof CR3 !== 'undefined' && CR3.setViewDistance){
      try { CR3.setViewDistance(66); } catch (e){}
    }
    if (typeof CG3 !== 'undefined' && CG3.setDetail){
      try { CG3.setDetail(46); } catch (e){}
    }
    if (typeof CW3 !== 'undefined' && CW3.setDetailRadius){
      try { CW3.setDetailRadius(72); } catch (e){}
    }
    if (typeof CR3 !== 'undefined' && CR3.setBridgeDistance){
      try { CR3.setBridgeDistance(172); } catch (e){}
    }
    CITYPARTS.commit();
    buildStreetSources();
    WRECK3.build(scene);
    TIDE_WRECKAGE.prepare(scene);
    CITYBREACH.build(scene);
    prewarmInterior();
    if(typeof CITYPLAY!=='undefined') CITYPLAY.register();

    if (typeof CITYUI !== 'undefined' && CITYUI.mount){
      try {
        CITYUI.mount(city);
        uiMounted = true;
        CITYUI.setVisible(false);
      } catch (e){ warn('CITYUI 挂载失败', e); }
    }

    api.ready = true;
    return true;
  };

  api.onStart = function(){
    if (uiMounted && typeof CITYUI !== 'undefined'){
      try { CITYUI.setVisible(true); } catch (e){}
    }
  };

  // The terminal has a second, airside stair. Select the shaft at the
  // threshold once, then retain that same flight through both turns.
  function flightAt(plan,x,z){
    if(climb)return climb.s;
    const a=plan.arrivalFlight;
    return a&&Math.abs(x-a.x)<a.half+1.5&&z>a.back-1&&z<a.front+2?a:plan.flight;
  }
  function overlapFlight(group,from,to,visible){
    const name=to>from?'ci3:stairs-down':'ci3:stairs-up';
    for(const suffix of ['',':arrivals']){
      const mesh=group.getObjectByName(name+suffix);
      if(mesh)mesh.visible=visible;
    }
  }
  api.passageHint=function(){
    if(!current)return OLDSTAIRS3.hint();
    const {plan,level}=current,x=rat.x/TILE,z=rat.y/TILE;
    if(ride){
      const dest=(ride.to+1)+'F';
      if(ride.phase==='open')return dest+' 到达 · 正在开门';
      if(ride.phase==='close')return '正在关门 · 前往 '+dest;
      return (ride.to>ride.from?'↑ ':'↓ ')+(elevatorRig.level+1)+'F  ·  前往 '+dest;
    }
    const s=flightAt(plan,x,z);
    if(climb){
      if(z<=s.turn-HERO3.active.body.waist)
        return '半层平台 · 横穿平台，沿另一侧折返';
      return (climb.to>level?'上楼':'下楼')+' · '+(level+1)+'F → '+(climb.to+1)+'F';
    }
    if(s && z>s.front-.04 && z<s.front+.94 && Math.abs(x-s.x)<s.half+.15){
      if(s.arrivals)return level?'到达旅客 · 右侧下楼到行李提取厅':'到达单向出口 · 出发请走公共大厅';
      const up=level<plan.storeys-1;
      return '楼梯 · '+(up?'左侧上楼':'')+(up && level?'，':'')+(level?'右侧下楼':'');
    }
    const g=plan.lift;
    if(g && (byLift() || Math.abs(x-g.x)<g.inner && z>g.rear && z<g.front)){
      if(lift?.phase==='calling')return '已呼梯 · 电梯在 '+(elevatorRig.level+1)+'F';
      if(lift?.phase==='opening')return '电梯开门中';
      if(lift?.phase==='open' && !canChoose())return '走进轿厢后按 E 选层';
    }
    return '';
  };
  // u 从敞开的楼梯口指向半层平台，v 横跨两跑。入口外也留出镜头过渡距离。
  api.passageView=function(x,z){
    if(!current)return null;
    const s=flightAt(current.plan,x,z);
    if(s && !ride && (!s.arrivals||current.level||climb)){
      const u=s.front-z,v=x-s.x;
      if(climb)return {s,u,v};
      if(u<=0 && u>-1.2 && Math.abs(v)<s.lane+.15 &&
          (v<0?current.level<current.plan.storeys-1:current.level>0))return {s,u,v,gap:-u};
    }
    const g=current.plan.lift;
    if(!g || x<g.left || x>g.right || z<g.rear || z>g.front+.84)return null;
    const out=Math.max(0,z-g.front),opening=current.plan.aperture;
    const edge=clamp((g.inner-Math.abs(x-g.x))/.14,0,1);
    const approach=out>0?opening*edge*(1-out/.84):1;
    if(approach<=0)return null;
    return {left:g.left,right:g.right,rear:g.rear,front:g.door,above:g.half<.6?1.24:1.68,
      opening:g.gap*opening,blend:approach*approach*(3-2*approach)};
  };
  api.stairHeading=function(p,yaw,prev){
    return climb?LANDING3.heading(climb.s,p.x,p.z,yaw,prev,HERO3.active.body):yaw;
  };
  api.fitStairTurn=function(p,yaw){
    if(climb)LANDING3.fitTurn(climb.s,p,yaw,HERO3.active.body);
  };
  api.stairSlope=function(x,z){
    if(!climb)return 0;
    const {s}=climb;
    const fading=clamp(Math.min(z-s.turn,s.front-z)/.121,0,1);
    return Math.sign(x-s.x)*fading*pitchY()*.5/s.run;
  };
  api.stairTail=function(p,r){
    if(!climb)return;
    const {s,from,to}=climb;
    p.x=clamp(p.x,s.x-s.lane+r,s.x+s.lane-r);
    p.z=Math.max(p.z,s.back+s.side+r);
    if(p.z>s.turn-r && rat.y/TILE>s.turn-r){
      p.x=rat.x/TILE<s.x?Math.min(p.x,s.x-s.center-r):Math.max(p.x,s.x+s.center+r);
    }
    const tick=2*s.count;
    const k=Math.ceil(LANDING3.height(s,p.x,p.z)*tick-.00001)/tick;
    p.y=Math.max(p.y,(Math.min(from,to)+k)*pitchY()+r+.018);
  };
  api.onStairs=()=>!!climb;
  api.stairPlan=()=>climb?.plan;
  api.climbFloor=function(to){
    if(!current || ride || climb || !G.inBuilding || !current.building.floors[to])return false;
    const s=flightAt(current.plan,rat.x/TILE,rat.y/TILE),from=current.level;
    if(s?.arrivals && !from)return false;
    if(!s || rat.vy>=0 || rat.y/TILE>s.front || rat.y/TILE<s.front-.061 ||
       to-from!==LANDING3.laneAt(s,rat.x/TILE,HERO3.active.body) || to===from)return false;
    let plan;
    try{plan=CITYDAMAGE.roomPlan(CI3.plan(current.building,to));}
    catch(e){warn('楼梯目标层 plan 失败',e);return false;}
    const shaft=s.arrivals?'arrivalStairs':'stairs';
    if(!plan?.[shaft] || plan[shaft].x!==s.x || plan[shaft].y!==current.plan[shaft].y)return false;
    const cats=boarding(2.7);
    climb={from,to,s,plan,cats,k:0,grid:buildInteriorGrid(current.building,plan)};
    for(const c of cats)c.entry.travel=0;
    const group=prepareFloor(climb).group;
    const b=current.building;
    climb.residents=G.pursuit?CITYPLAY.previewCats(b,to,plan,()=>
      CITYCATS.preview(b,to,plan,climb.grid)):[];
    // 楼梯门楣的导视在出发层和到达层可能恰好贴住镜头，离开梯段后再显示。
    for(const layer of [group,current.built?.group]){
      if(layer?.userData.stairLabel)layer.userData.stairLabel.visible=false;
    }
    // 共享梯段只保留一份，两层共用出发层灯光，防止爬梯中重新编译着色器。
    overlapFlight(group,from,to,false);
    const previewName=to>from?'ci3:landing-preview':'ci3:lower-preview';
    climb.preview=current.built?.group?.getObjectByName(previewName);
    if(climb.preview)climb.preview.visible=false;
    for(const l of group.userData.lights||[])l.visible=false;
    if(group.userData.gallery){
      group.userData.gallery.group.visible=false;
      climb.proxy=current.built?.group?.userData?.gallery?.levels[to];
      if(climb.proxy)climb.proxy.visible=false;
    }
    G.inBuilding.riding=true;
    api.mode='climbing';
    rat.dashT=0;
    return true;
  };
  function leaveStairs(arrived){
    const t=climb;
    if(arrived){
      overlapFlight(t.built.group,t.from,t.to,true);
      applyFloorState(current.building,t.to,t.plan,t.grid,t.built,{walk:true});
      auEmit('floor',{from:t.from,to:t.to});
    }else{
      if(t.proxy)t.proxy.visible=true;
      if(t.preview)t.preview.visible=true;
      disposeBuilt(t.built);
    }
    const sign=current.built?.group?.userData.stairLabel;
    if(sign)sign.visible=true;
    climb=null;climbLift=0;
    G.inBuilding.riding=false;
    api.mode='indoor';
    disembark(t);
  }
  function stepStairs(dx,dz){
    const {s,from,to}=climb;
    const p=LANDING3.walk(s,rat.x/TILE,rat.y/TILE,dx,dz,HERO3.active.body);
    rat.x=p.x*TILE;rat.y=p.z*TILE;
    const h=LANDING3.height(s,p.x,p.z);
    climb.k=to>from?h:1-h;
    climbLift=(to-from)*pitchY()*climb.k;
    if(p.z>=s.front && dz>0)leaveStairs(climb.k>.5);
  }
  // 入口前的最后一步仍检查房间的墙、门和人物。将高速冲刺分段，不能从
  // 一侧穿过中间扶手，或一步冲过狭小楼梯口。松开方向就留在当前踏步。
  api.moveVertical=function(dt,input){
    if(!current)return false;
    if(ride || CITYUI.isPickerOpen()){
      rat.vx=rat.vy=rat.dashT=0;
      return true;
    }
    const s=flightAt(current.plan,rat.x/TILE,rat.y/TILE);
    if(!s)return false;
    if(climb){
      rat.dashT=0;
      const v=Math.hypot(input.x,input.y);
      const grade=rat.y/TILE>s.turn?pitchY()*.5/s.run:0;
      const speed=(input.run?3.35:2.17)*CFG.stairSpeedScale/Math.max(1,v);
      const dx=input.x*speed,dz=input.y*speed/Math.hypot(1,grade);
      rat.vx=dx*TILE;rat.vy=dz*TILE;
      if(!v)return true;
      const parts=Math.max(1,Math.ceil(Math.hypot(dx,dz)*dt/.043));
      for(let i=0;i<parts && climb;i++)stepStairs(dx*dt/parts,dz*dt/parts);
      return true;
    }
    const x=rat.x/TILE,z=rat.y/TILE,dx=rat.vx*dt/TILE,dz=rat.vy*dt/TILE;
    if(dz>=0 || z+dz>s.front+.014 || z<s.front-.061 || Math.abs(x-s.x)>s.half+Math.abs(dx))return false;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.042));
    for(let i=0;i<steps;i++){
      const px=rat.x,pz=rat.y;
      CONTACT3.move(rat,dx*TILE/steps,dz*TILE/steps,11);
      if(rat.y/TILE>s.front || rat.y>=pz)continue;
      const lane=LANDING3.laneAt(s,rat.x/TILE,HERO3.active.body);
      if(!lane || !api.climbFloor(current.level+lane)){
        rat.x=px;rat.y=pz;
      }else stepStairs(0,0);
      break;
    }
    return true;
  };

  function updateClimb(dt){
    // 追击猫按路程追到同一踏步。玩家停下或折返时，猫也不会靠计时器换层。
    const {s,from,to,cats}=climb;
    const up=to>from,progress=LANDING3.progress(s,rat.x/TILE,rat.y/TILE);
    const length=2*(Math.hypot(s.run,pitchY()*.5)+s.mid+(s.turn-s.back)*.5);
    const first=LANDING3.onPath(s,up?0:1);
    for(const c of cats){
      const e=c.entry;
      const dist=Math.hypot(c.x-first.x*TILE,c.y-first.z*TILE);
      if(!e.travel && dist>1.5){
        const step=c.stun?0:Math.min(1,dt*c.def.speed/dist);
        follow(c,c.x+(first.x*TILE-c.x)*step,c.y+(first.z*TILE-c.y)*step,from*pitchY(),dt);
        continue;
      }
      const pace=c.stun?0:c.def.speed*dt/(length*TILE);
      e.travel+=clamp((up?progress:1-progress)-e.travel,-pace,pace);
      const p=LANDING3.onPath(s,up?e.travel:1-e.travel);
      follow(c,p.x*TILE,p.z*TILE,(Math.min(from,to)+p.fraction)*pitchY(),dt);
    }
  }

  api.footwayCats=function(){
    const cats=boarding(2.7);
    for(const c of cats)c.deckY=G.floor?FLOOR1_Y:0;
    return cats;
  };
  api.finishFootway=disembark;
  function followFootway(a,dt){
    const {s,u,v}=a;
    for(const c of a.cats){
      const e=c.entry;
      const span=c.stun?0:dt*c.def.speed/TILE;
      if(e.u==null){
        const start=a.from?s.run:0,p=OLDSTAIRS3.point(s,start,0);
        const d=Math.hypot(p.x-c.x/TILE,p.z-c.y/TILE);
        if(d>span){
          const t=span/d;
          follow(c,c.x+(p.x*TILE-c.x)*t,c.y+(p.z*TILE-c.y)*t,p.y,dt);
          continue;
        }
        e.u=start;e.v=0;
      }
      const speed=e.u>=s.run && u>=s.run?span:span/Math.hypot(1,s.rise/s.run);
      e.u+=clamp(u-e.u,-speed,speed);
      const offset=e.u>s.run+.19?v:clamp(v,-s.side+.17,s.side-.17);
      e.v+=clamp(offset-e.v,-span,span);
      const p=OLDSTAIRS3.point(s,e.u,e.v);
      follow(c,p.x*TILE,p.z*TILE,p.y,dt);
    }
  }
  api.updateVertical=function(dt){
    if(!dt)return;
    if(rat.stairway)return followFootway(rat.stairway,dt);
    if(!current)return;
    if(climb)updateClimb(dt);
    else if(ride)updateRide(dt);
    else if(lift)tickLift(dt);
  };
  api.update = function(dt, opts){
    if (!api.ready) return;
    CITYDAMAGE.update(dt);
    if(!opts?.verticalDone)api.updateVertical(dt);
    updateDoor(dt);
    followThroughDoor(dt);
    tryCross();
    TIDE_AIRPORT.step(dt);
    TIDE_MARINA.step(dt);

    const camera = (typeof R3 !== 'undefined') ? R3.camera : null;
    const p = (typeof rat !== 'undefined') ? rat : { x: 0, y: 0 };
    const inT1=!!current?.plan.airport;
    const eye=inT1&&camera?TIDE_FRAME.camera(camera.position):camera?.position||{x:p.x/TILE,z:p.y/TILE};
    const streetXY=inT1?TIDE_FRAME.at(p.x/TILE,p.y/TILE):[p.x/TILE,p.y/TILE];
    TIDE_TERMINAL.update(eye,current?.plan);
    TIDE_AIRFIELD.update(dt,eye,!!G.inBuilding);
    if(groups.islands)TIDE_ISLES.draw(eye);
    TIDE_MARINA.update(eye);
    if(groups.quay)TIDE_MARINA_FERRY.update(dt,eye);
    const state = {
      player: { x:streetXY[0], z:streetXY[1] },
      // 角色留在南门。街区的可见范围要跟随冲击波镜头，不能改动角色坐标。
      wave: TIDE_DISTRICT.show(),
      rat: p,
      camera: camera,
      cameraYaw: (typeof C3 !== 'undefined') ? C3.yaw : 0,
      indoor: !!G.inBuilding,
      building: current ? current.building : null,
      level: current ? current.level : null,
      plan: current ? current.plan : null,
      paused: (typeof G !== 'undefined') ? !!G.paused : false,
      mode: api.mode,
      climb: climb ? { from: climb.from, to: climb.to, k: +climb.k.toFixed(3), y: +api.floorBaseY().toFixed(3) } : null
    };

    if(groups.bay && typeof CBAY!=='undefined') CBAY.update(dt,state);
    if (!G.inBuilding){
      if (groups.roads && typeof CR3 !== 'undefined' && CR3.update){
        try { CR3.update(dt, camera ? camera.position : null, state); } catch (e){}
      }
      if (groups.buildings && typeof CB3 !== 'undefined' && CB3.update){
        try { CB3.update(dt, camera ? camera.position : null, state); } catch (e){}
      }
      if (groups.props && typeof CP3 !== 'undefined' && CP3.update){
        try { CP3.update(dt, camera ? camera.position : null, state); } catch (e){}
      }
      if (groups.life && typeof CL3 !== 'undefined' && CL3.update){
        try { CL3.update(dt, camera, state); } catch (e){}
      }
      if (groups.water && typeof CWATER !== 'undefined' && CWATER.update){
        try { CWATER.update(dt, camera, state); } catch (e){}
      }
      if (groups.green && typeof CG3 !== 'undefined' && CG3.update){
        try { CG3.update(dt, eye, state); } catch (e){}
      }
      if (groups.works && typeof CW3 !== 'undefined' && CW3.update){
        try { CW3.update(dt, camera, state); } catch (e){}
      }
      if (typeof CITYACT !== 'undefined' && CITYACT.update){
        try { CITYACT.update(dt, { player: { x: p.x, y: p.y }, indoor: false, mode: api.mode, level: null }); } catch (e){}
      }
      if (groups.buildings && typeof CB3 !== 'undefined' && CB3.occludersNear && typeof C3 !== 'undefined'){
        const now = (typeof G !== 'undefined') ? G.t : 0;
        if (now < lastOccluderT || now - lastOccluderT > 0.36){
          lastOccluderT = now;
          try {
            const list = (CB3.occludersNear(p.x / TILE, p.y / TILE, 46) || [])
              .concat(fillOccludersNear(p.x / TILE, p.y / TILE, 40));
            if(groups.terminal)list.push(...TIDE_TERMINAL.nearby());
            if (groups.bay && typeof CBAY !== 'undefined') list.push(...CBAY.occludersNear(p.x/TILE,p.y/TILE,16));
            if (C3.setCityOccluders) C3.setCityOccluders(list || []);
            /* 老城家具（furn0/furn1）一直挂在场景里，一栋老屋 200+ 个 hinge mesh，
               人在市中心时也照画——单这一项就吃掉约 200 个 draw call。
               老城中心在 (49,47)，离它 110 格以外就整组隐藏。 */
            const dOld = Math.hypot(p.x / TILE - 49, p.y / TILE - 47);
            const showOldFurn = dOld < 110;
            const f0 = window.F3?.groups[0];
            const f1 = window.F3?.groups[1];
            if (f0 && f0.visible !== showOldFurn) f0.visible = showOldFurn;
            if (f1 && f1.visible !== showOldFurn) f1.visible = showOldFurn;
          } catch (e){}
        }
      }
    } else {
      if (current && current.built && current.built.update){
        try { current.built.update(dt); } catch (e){}
      }
      if (elevatorRig && elevatorRig.update){
        try { elevatorRig.update(dt); } catch (e){}
      }
      /* 窗外仍然是一座活城市：用“室外”状态更新道路/建筑/街景/车流，
         但室内根组独立；当前建筑外壳由 CB3.setIndoor 隐藏。 */
      const outState = Object.assign({}, state, { indoor: false, mode: 'indoor-view' });
      if (groups.roads && typeof CR3 !== 'undefined' && CR3.update){
        try { CR3.update(dt, camera ? camera.position : null, outState); } catch (e){}
      }
      // 首层保留街面外壳及门洞，楼上沿用楼层视图。
      if (groups.props && typeof CP3 !== 'undefined' && CP3.update){
        try { CP3.update(dt, camera ? camera.position : null, outState); } catch (e){}
      }
      if (groups.life && typeof CL3 !== 'undefined' && CL3.update){
        api._inLifeTick = (api._inLifeTick || 0) + 1;
        const fullGlass = !!(current?.plan?.airport || current?.plan?.marina);
        if (fullGlass || (api._inLifeTick & 1) === 1){
          try { CL3.update(fullGlass ? dt : dt * 2, camera, outState); } catch (e){}
        }
      }
      if (groups.water && typeof CWATER !== 'undefined' && CWATER.update){
        try { CWATER.update(dt, camera, outState); } catch (e){}
      }
      if (groups.green && typeof CG3 !== 'undefined' && CG3.update){
        try { CG3.update(dt, eye, outState); } catch (e){}
      }
      if (groups.works && typeof CW3 !== 'undefined' && CW3.update){
        try { CW3.update(dt, camera, outState); } catch (e){}
      }
      if (typeof CITYACT !== 'undefined' && CITYACT.update){
        try { CITYACT.update(dt, { player: { x: p.x, y: p.y }, indoor: true, mode: api.mode, level: current ? current.level : null }); } catch (e){}
      }
    }

    if (uiMounted && typeof CITYUI !== 'undefined' && CITYUI.update){
      try { CITYUI.update(dt, state); } catch (e){}
    }
  };

  /* 天气系统每帧最后写入雾；这里再放宽一次，保证高楼可见但近处仍有夜雾 */
  api.applyAtmosphere = function(){
    if (!city) return;
    if (typeof R3 === 'undefined' || !R3.scene || !R3.camera) return;
    const indoor = !!G.inBuilding;
    const fog = R3.scene.fog;
    if (fog && typeof fog.density === 'number'){
      const obscured=THREE.MathUtils.smoothstep(G.weather?.fogDensity||0,.022,.065);
      const cap = indoor ? .0045 : .010+.015*obscured;
      if (fog.density > cap) fog.density = cap;
    }
    if (R3.camera.far < 460){
      R3.camera.far = 460;
      R3.camera.updateProjectionMatrix();
    }
  };

  api.interactables = function(){
    if (!api.ready || !city) return [];
    if (G.inBuilding && G.inBuilding.riding) return [];
    const p = (typeof rat !== 'undefined') ? rat : { x: 0, y: 0 };
    if (!G.inBuilding){
      /* 街头可交互物（CITYACT）：自动售货机、食摊、垃圾桶、井盖…… */
      if(rat.deck || typeof BAYRAIL!=='undefined' && BAYRAIL.active())return [];
      const transit=groups.bay && typeof BAYRAIL!=='undefined'?BAYRAIL.nearby(p):[];
      const door=api.doorTarget();
      if(door)transit.push(door);
      if(typeof SITE3!=='undefined')transit.push(...SITE3.nearby());
      transit.push(...TIDE_AIRPORT.nearby(null));
      const hall=TIDE_MARINA_FERRY.nearby();
      if(hall)transit.push(hall);
      if(typeof CITYPLAY!=='undefined') transit.push(...CITYPLAY.nearby());
      if (typeof CITYACT !== 'undefined'){
        if (CITYACT.pushNearbyOutdoor){
          try { return CITYACT.pushNearbyOutdoor(p.x, p.y, 540, transit); } catch (e){}
        } else if (CITYACT.listOutdoor){
          try { return transit.concat(CITYACT.listOutdoor().filter(t=>Math.abs(t.x-p.x)<540 && Math.abs(t.y-p.y)<540)); } catch (e){}
        }
      }
      return transit;
    }
    if (!current) return [];
    const plan = current.plan;
    const out = plan.airport?TIDE_AIRPORT.nearby(plan):[];
    if(plan.marina){
      const desk=TIDE_MARINA_FERRY.nearby();
      if(desk)out.push(desk);
    }
    const liftAction=api.liftTarget();
    if(liftAction)out.push(liftAction);
    const door=api.doorTarget();
    if(door)out.push(door);
    /* 室内可翻的冰箱/货架/柜台/储物柜/机柜/行李…… */
    if (current.citySources){
      for (const src of current.citySources){
        if (src.stock <= 0) continue;
        if (Math.hypot(src.x - rat.x, src.y - rat.y) > 300) continue;
        out.push({
          kind: 'source', ref: src,
          x: src.x, y: src.y, r: 34,
          label:src.label
        });
      }
    }
    /* 室内可交互物（咖啡柜台 / 报刊架 / 充电宝 / 前台铃……） */
    if (typeof CITYACT !== 'undefined' && CITYACT.listIndoor){
      try {
        const extra = CITYACT.listIndoor(plan) || [];
        for (let i = 0; i < extra.length; i++) out.push(extra[i]);
      } catch (e){}
    }
    return out;
  };

  api.isVirtualTarget = function(t){
    return !!t && (t.kind === 'building' || t.kind === 'elevator' ||
      t.kind === 'exit' || t.kind === 'marinaService' || t.kind === 'station' || t.kind === 'street' || t.kind === 'cityact');
  };

  api.useTarget = function(t){
    if (!t) return false;
    if(t.kind==='marinaService'){
      const message=TIDE_MARINA_FERRY.use(t);
      if(message)UI3.toast(message,'info',4);
      return !!message;
    }
    if(t.ref?.airport)return TIDE_AIRPORT.use(t.ref);
    if(t.kind==='street' && t.ref?.machine)return SITE3.operate(t.ref.machine);
    if(t.kind==='street' && typeof CITYPLAY!=='undefined')return CITYPLAY.use(t);
    if(t.kind==='station' && typeof BAYRAIL!=='undefined')return BAYRAIL.enter(t.ref);
    if (t.kind === 'cityact'){
      if (typeof CITYACT !== 'undefined' && CITYACT.use){
        try { return !!CITYACT.use(t); } catch (e){ return false; }
      }
      return false;
    }
    if(t.kind==='building' || t.kind==='exit')return toggleDoor(t);
    if(!G.inBuilding)return false;
    if(t.kind==='elevator' && t.ref?.plan===current?.plan)return api.useLift();
    return false;
  };

  api.goto = function(tx, tz){
    if(rat.stairway){disembark(rat.stairway);rat.stairway=null;}
    rat.deck=null;
    if(typeof SITE3!=='undefined')SITE3.clear(rat);
    if (typeof BAYRAIL!=='undefined') BAYRAIL.reset();
    if (G.inBuilding) api.leaveBuilding();
    let x = clamp(tx, city && city.fringe ? city.fringe.left+1 : 2, ((typeof COLS !== 'undefined' ? COLS : 495) - 3));
    let y = clamp(tz, city && city.fringe ? city.fringe.top+1 : 2, ((typeof ROWS !== 'undefined' ? ROWS : 376) - 3));
    let px = (x + 0.5) * TILE, py = (y + 0.5) * TILE;
    try {
      if (typeof isBlockedAt === 'function' && isBlockedAt(px, py, 10)){
        const sp = (typeof nearestFreeSpot === 'function') ? nearestFreeSpot(px, py, 0) : null;
        if (sp){ px = sp.x; py = sp.y; }
      }
    } catch (e){}
    rat.x = px; rat.y = py; rat.vx = 0; rat.vy = 0;
    climb = null; climbLift = 0;
    lastOccluderT=-9;
    try { if (typeof C3 !== 'undefined' && C3.snap) C3.snap(); } catch (e){}
    return true;
  };

  api.afterReset = function(){
    if(root)TIDE_FRAME.street(root,false);
    rat.deck=null;
    floorSources.clear();
    forgetDoor();opened.clear();
    if (typeof CITYUI !== 'undefined'){
      CITYUI.setIndoor(null);
      if (CITYUI.getWaypoint()) CITYUI.clearWaypoint();
    }
    if(typeof CITYACT!=='undefined') CITYACT.reset();
    if (typeof BAYRAIL!=='undefined') BAYRAIL.reset(true);
    passagePiles.clear();
    lift=null;liftStops.clear();
    if (G.inBuilding || current){
      removeCitySources();
      if (current && current.built) disposeBuilt(current.built);
      if (ride?.built && ride.built!==current?.built) disposeBuilt(ride.built);
      if (climb?.built && climb.built!==current?.built) disposeBuilt(climb.built);
      climb=null;climbLift=0;
      window.CONTACT3?.setRoom(null);
      current = null;
      ride = null;
      if (elevatorRig){ try { elevatorRig.dispose(); } catch (e){} elevatorRig = null; }
      setIndoorVisible(false);
      // reset 里 buildGround 已经把 MAP.ground 换成新地图
      MAP[0] = (typeof MAP !== 'undefined' && MAP.ground) ? MAP.ground : MAP[0];
      G.inBuilding = null;
      saved = null;
      api.mode = 'outdoor';
      api.baseY = 0;
      if (root) root.visible = true;
      if (typeof W3 !== 'undefined' && W3.setVisible) { try { W3.setVisible(true); } catch (e){} }
      if (typeof CBAY!=='undefined') CBAY.setIndoor(null);
      if (typeof CB3 !== 'undefined' && CB3.setIndoor) { try { CB3.setIndoor(null); } catch (e){} }
    }
    CITYDAMAGE.reset();TIDE_AIRPORT.reset();TIDE_ISLES.reset();TIDE_MARINA.reset();

    ensureStreetSources();
  };

  api.listBuildings = function(){
    if (!city || !city.buildings) return [];
    return (city.allBuildings||city.buildings).map(b => ({
      id: b.id, name: b.name, kind: b.kind, district: b.district,
      floors: b.floors ? b.floors.length : 0,
      x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1,
      ruined:CITYBREACH.ruined(b.id), landmark: !!b.landmark, complex:!!b.complex, infill:!!b.infill, entrance:b.entrance && {...b.entrance}
    }));
  };

  api.state = function(){
    return {
      ready: api.ready,
      mode: api.mode,
      indoor: G.inBuilding ? {
        id: G.inBuilding.id,
        level: G.inBuilding.level,
        name: G.inBuilding.building ? G.inBuilding.building.name : '',
        riding: !!G.inBuilding.riding
      } : null,
      current: current ? {
        id: current.building.id,
        level: current.level,
        program: (current.plan && current.plan.program) ? current.plan.program : '',
        tenant: current.plan && current.plan.tenant ? current.plan.tenant : '',
        elevator: current.plan && current.plan.elevator ? current.plan.elevator : null
      } : null,
      baseY: api.baseY,
      buildings: city && city.buildings ? city.buildings.length : 0,
      totalBuildings: city?.allBuildings?.length || city?.buildings?.length || 0,
      allFloors: totalFloors,
      towers: city && city.buildings ? city.buildings.filter(b => b.kind === 'tower' || (b.floors && b.floors.length >= 12)).length : 0,
      floors: city && city.buildings ? city.buildings.reduce((n, b) => n + (b.floors ? b.floors.length : 0), 0) : 0,
      areaRatio: (typeof COLS !== 'undefined' && typeof ROWS !== 'undefined')
        ? +((COLS * ROWS) / (99 * 94)).toFixed(3) : null,
      drawCalls: (typeof R3 !== 'undefined' && R3.renderer && R3.renderer.info)
        ? R3.renderer.info.render.calls : 0,
      climb: climb ? { from: climb.from, to: climb.to, k: +climb.k.toFixed(3), y: +api.floorBaseY().toFixed(3) } : null
    };
  };

  api.debug = api.state;

  api.stats = function(){
    const s = api.state();
    const out = {
      areaRatio: s.areaRatio,
      buildings: s.buildings,
      towers: s.towers,
      floors: s.floors,
      mode: s.mode,
      indoor: s.indoor,
      drawCalls: s.drawCalls
    };
    try {
      if (typeof CR3 !== 'undefined' && CR3.stats) out.roads = CR3.stats();
      if (typeof CB3 !== 'undefined' && CB3.stats) out.buildingsStats = CB3.stats();
      if (typeof CP3 !== 'undefined' && CP3.stats) out.props = CP3.stats();
      if (typeof CL3 !== 'undefined' && CL3.stats) out.life = CL3.stats();
      if (typeof CITYUI !== 'undefined' && CITYUI.state) out.ui = CITYUI.state();
    } catch (e){}
    return out;
  };

  api.city = function(){ return city; };
  api.groups = function(){ return groups; };
  api.current = function(){ return current; };
  api.elevatorRig = function(){ return elevatorRig; };
  api.ride = function(){ return ride ? { from: ride.from, to: ride.to, phase: ride.phase, t: +ride.t.toFixed(3) } : null; };
  api.isRiding = function(){ return !!ride; };
  api.doorState = function(){
    return {
      building: doorState.building ? doorState.building.id : null,
      name: doorState.building ? doorState.building.name : '',
      k: +doorState.k.toFixed(3),
      target: doorState.target,
      near: doorState.near,
      preview:preview?.building.id??null,broken:!!doorRig?.leafOwner?.broken,
      inside: { x: doorState.insideX, y: doorState.insideY },
      visible: !!(doorRig && doorRig.group.visible)
    };
  };
  api.enter = api.enterBuilding;
  api.leave = api.leaveBuilding;
  api.teleport = api.goto;
  api.getBuilding = findBuilding;
  api.setMode = function(m){
    if (m === 'outdoor') return api.leaveBuilding();
    if (m === 'indoor'){
      if (G.inBuilding) return true;
      const b = city && city.buildings && city.buildings[0];
      return b ? api.enterBuilding(b.id, 0) : false;
    }
    return false;
  };

  return api;
})();

if (typeof window !== 'undefined') window.CITYGAME = CITYGAME;
