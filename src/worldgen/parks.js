function parkPlots(cityRef,props,roads){
  const CHUNK = 48;              // 分块边长（格）
  const Y_PAINT = 0.017;         // 与邻接的厂场、停车场共面，标线只高几毫米。
  const Y_PATH = 0.020;
  const Y_LINE = 0.023;
  const Y_DECAL = 0.026;
  const arcadeLots=new Set(['market','nightmarket','tempmarket','plaza','cafe','newsstands']);
  const flowerCourts=new Set();
  /* 可铺装 / 可落物的地面字符：'=' 'y' '#' 'w2' 'V' 一律不碰 */
  const OPEN = { c: 1, z: 1, g: 1, a: 1 };

  /* 鱼市临水步道由 CWATER 布置，几何边界使用半开区间。 */
  const market=STREET_SPACE.market;
  const APRON = { x0:market.x0,z0:market.y0,x1:market.x1+1,z1:market.y1+1 };
  function apronHit(x0, z0, x1, z1) {
    if (x1 <= APRON.x0 || x0 >= APRON.x1 || z1 <= APRON.z0 || z0 >= APRON.z1) return false;
    return true;
  }
  function apronCircle(cx, cz, r) { return apronHit(cx - r, cz - r, cx + r, cz + r); }
  const GRID=cityRef._ground;
  let F = null;       // 当前 filler 的局部坐标系
  const groundLots=new WeakMap();
  const stationWalk=new Set();
  function surfaceYAt(x,z){
    const ix=Math.floor(x),iz=Math.floor(z);
    if(ix>=0&&ix<cityRef.COLS&&iz>=0&&stationWalk.has(iz*cityRef.COLS+ix))return Y_PATH+.002;
    const f=cityRef.fillAt(ix,iz), lot=f&&groundLots.get(f);
    if(!lot)return null;
    let y=lot.paved?.[(iz-f.y0)*f.w+ix-f.x0]?Y_PAINT:null;
    if(lot.tops){
      const u=lot.t?z-f.y0:x-f.x0,v=lot.t?x-f.x0:z-f.y0;
      for(const p of lot.tops){
        if(p.owner?.broken||p.owner?._hidden||u<p.u0||u>p.u1||v<p.v0||v>p.v1)continue;
        y=Math.max(y??0,p.y+(u-p.u0)*p.du+(v-p.v0)*p.dv);
      }
    }
    return y;
  }
  /* 局部坐标 → 世界坐标（细长地块转置，让 L 沿长边） */
  function frame(f) {
    const w = f.x1 - f.x0 + 1, h = f.y1 - f.y0 + 1;
    const t = h > w;
    F = { x0: f.x0, z0: f.y0, w: w, h: h, t: t, L: t ? h : w, S: t ? w : h, f: f };
    const FEATHER = {
      plaza: 0.95, squares: 0.95, steps: 0.45, basketball: 0.3, tennis: 0.3,
      playground: 0.55, pool: 0.5, fountain: 0.6, skate: 0.5, maze: 0.7
    };
    F.feather = FEATHER[f.kind] || 0.8;
    // 以新地块中心查区名。两岛沿岸、商街、工业港不共享笼统的岛名色板。
    const district=cityRef.districtAt(f.x0+w*.5,f.y0+h*.5);
    F.zone=district?.id||f.district;
    F.arcade=F.zone==='commercial'&&f.district==='commercial'&&(arcadeLots.has(f.kind)||f.marketCourt);
    if(F.arcade&&f.marketEntry){
      const x=f.marketEntry[0]-F.x0,z=f.marketEntry[1]-F.z0;
      const u=t?z:x,v=t?x:z;
      F.entry={u,v,side:v<0||v>F.S};
    }
    F.shore=district?.kind==='waterfront'||F.zone==='cape-village'||F.zone==='sail-north';
    F.grove=F.zone==='cape-park'||F.zone==='residential-mid';
    F.accent=district?.color;
    F.cap = (f.under && f.deckY) ? Math.max(0.5, f.deckY - 1.15) : 1e9;
    const raised=f.kind==='steps'||f.kind==='skate'||f.kind==='dogpark'||f.kind==='allotment';
    const checkPlot=raised||F.arcade||f.northQuay||(F.zone==='commercial'&&f.theme==='grass');
    // 只在布局阶段检查一次。复杂铺装通常整片可用，个别位置紧邻
    // 门前步道、入口折返平台或路缘，才为该块分配一张禁放表。
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=f.x0+i,z=f.y0+j;
      // 部分市集的包围盒内还包含楼前步道，实际分配的每格才可经营。
      const hard=!tileOpen(x,z)||STREET_SPACE.clearway(x+.5,z+.5)||cityRef.isReserved(x,z)||
        checkPlot&&(cityRef.fillAt(x,z)!==f||cityRef.railMarginAt(x,z)||
          cityRef.railBedAt(x,z)||(raised ?
            roads.pavingYAt(x+.5,z+.5)!=null || roads.carriageAt(x+.02,z+.02) ||
            roads.carriageAt(x+.98,z+.02) || roads.carriageAt(x+.02,z+.98) ||
            roads.carriageAt(x+.98,z+.98) : roads.carriageAt(x+.5,z+.5)));
      if(hard)(F.noPave??=new Uint8Array(w*h))[j*w+i]=1;
      // CP3 的城市占地数组从 0 行开始。北岸使用实测街具圆和车道多边形。
      if(!hard&&!f.northWalk&&
         !(f.northQuay?props.roomFor(x+.5,z+.5,.55)===false:props.occupiedCell(x,z))&&
         !((F.arcade||f.northQuay)&&roads.overheadBlocked(x+.5,z+.5,0,24,.68)))continue;
      (F.blocked??=new Uint8Array(w*h))[j*w+i]=1;
    }
    return F;
  }
  function WX(u, v) { return F.t ? F.x0 + v : F.x0 + u; }
  function WZ(u, v) { return F.t ? F.z0 + u : F.z0 + v; }
  function tileOpen(x, z) {
    if(z<0&&F.f.northQuay)return cityRef.fillAt(x,z)===F.f&&!!OPEN[cityRef.fringe.cell(x,z)];
    if (x < 0 || z < 0 || z >= GRID.length) return false;
    const row = GRID[z];
    if (x >= row.length) return false;
    return !!OPEN[row[x]];
  }
  /* 局部矩形是否全部落在可铺装格上 */
  function freeRect(u0, v0, u1, v1, mask=F.blocked) {
    if(u0<-.001||v0<-.001||u1>F.L+.001||v1>F.S+.001)return false;
    if(!mask)return true;
    const xa = Math.floor(WX(u0,v0)+.001)-F.x0, xb = Math.ceil(WX(u1,v1)-.001)-F.x0;
    const za = Math.floor(WZ(u0,v0)+.001)-F.z0, zb = Math.ceil(WZ(u1,v1)-.001)-F.z0;
    for(let z=za;z<zb;z++)for(let x=xa;x<xb;x++)if(mask[z*F.w+x])return false;
    return true;
  }
  function fits(u,v,w,d,h,angle=0){
    if(w<=0||d<=0||h>F.cap)return false;
    const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
    const a=(c*w+s*d)*.5,b=(s*w+c*d)*.5;
    if(!freeRect(u-a,v-b,u+a,v+b))return false;
    return h<.3||!roads.overheadBlocked(WX(u,v),WZ(u,v),.026,h,Math.min(6,Math.hypot(a,b)));
  }
  function tileFreeAt(u, v) {
    return tileOpen(Math.floor(WX(u, v)), Math.floor(WZ(u, v)));
  }
  function capH(y0, h) {
    if (y0 >= F.cap) return 0;
    return Math.min(h, F.cap - y0);
  }
  // 相邻地块的座椅、树根和路灯统一避让。树冠之间的距离按实际尺寸计算。
  const fixtures=new Map();
  const stride=Math.ceil(cityRef.COLS/6)+3;
  function roomFor(x,z,r,kind='',crown=0){
    const tx=Math.floor(x/6),tz=Math.floor(z/6);
    if(STREET_SPACE.clearway(x,z)||props.roomFor(x,z,r)===false)return false;
    for(let j=tz-1;j<=tz+1;j++)for(let i=tx-1;i<=tx+1;i++){
      const group=fixtures.get(j*stride+i);
      if(!group)continue;
      for(const q of group){
        let d=r+q.r+.18;
        if(crown && q.crown)d=Math.max(d,1.16*(crown+q.crown)+.55);
        if(kind==='lamp'&&q.kind==='lamp')d=5.8;
        if((x-q.x)**2+(z-q.z)**2<d*d)return false;
      }
    }
    if(kind){
      const key=tz*stride+tx;
      if(!fixtures.has(key))fixtures.set(key,[]);
      fixtures.get(key).push({x,z,r,kind,crown});
    }
    return true;
  }
  function isBuildingTile(x, z) {
    if (z < 0 || z >= GRID.length) return false;
    return GRID[z][x]==='#';
  }
  function sideHasBuilding(side) {
    const L = F.L, S = F.S, n = 5;
    let hit = 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      let u, v;
      if (side === 0) { u = t * L; v = -0.4; }
      else if (side === 1) { u = t * L; v = S + 0.4; }
      else if (side === 2) { u = -0.4; v = t * S; }
      else { u = L + 0.4; v = t * S; }
      if (isBuildingTile(Math.floor(WX(u, v)), Math.floor(WZ(u, v)))) hit++;
    }
    return hit >= 2;
  }
  function buildingSide() {
    const order = [0, 1, 2, 3];
    for (let i = 0; i < order.length; i++) if (sideHasBuilding(order[i])) return order[i];
    return -1;
  }

  /* 周边矮栏 / 绿篱，gate 指定开口边与宽度 */
  function chunksFor(specs){
    /* 按 48×48 分块收集 */
    const blockMap = new Map();
    const list = cityRef.fillers;
    // 先从真实临街的大广场选取约三分之一。街区只有一座广场时整座留作休憩。
    const squares=list.filter(f=>f.marketCourt&&f.district==='commercial'&&f.kind==='plaza'&&
      Math.min(f.w,f.h)>=9&&Math.max(f.w,f.h)>=12);
    squares.sort((a,b)=>a.seed-b.seed);
    for(let i=0;i<Math.round(squares.length/3);i++)flowerCourts.add(squares[i]);
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if (!specs[f.kind] || STREET_SPACE.reservedLot(f)) continue;
      const cx = Math.floor(((f.x0 + f.x1 + 1) / 2) / CHUNK);
      const cz = Math.floor(((f.y0 + f.y1 + 1) / 2) / CHUNK);
      const key = cx + '|' + cz;
      let rec = blockMap.get(key);
      if (!rec) { rec = { cx: cx, cz: cz, items: [] }; blockMap.set(key, rec); }
      rec.items.push(f);
    }
    const recs = Array.from(blockMap.values());
    recs.sort(function (a, b) { return a.cz - b.cz || a.cx - b.cx; });
    return recs;
  }
  function register(f){
    if(F.paved||F.tops)groundLots.set(f,{paved:F.paved,t:F.t,tops:F.tops});
  }
  return {GRID, WX, WZ, Y_DECAL, Y_LINE, Y_PAINT, Y_PATH, apronCircle, apronHit, buildingSide,
    capH, chunksFor, fits, flowerCourts, frame, freeRect, register, roomFor, stationWalk, surfaceYAt,
    tileFreeAt, tileOpen};
}
