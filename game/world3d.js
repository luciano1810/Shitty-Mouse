/* =========================================================
   world3d —— 把 MAP 的格子世界翻译成 3D
   ---------------------------------------------------------
   · 一张 24px/格 的城市画布当整块地面（马路/人行道/室内地板/院子）
   · 墙体用 InstancedMesh：一次 draw call 画完整座城，打穿一堵墙就
     把对应实例缩到 0，并把地面重绘成碎砖
   · 外立面随机点亮的窗户
   · 二楼阁楼单独一层，抬到 y = 3.2
   ========================================================= */

const W3 = (function(){
  const api = {};

  const GS = 32;                  // 地面贴图：每格像素
  const WALL_H = 2.70;
  const ATTIC_H = 2.45;
  /* 20× 城市里 world3d 只负责旧城这一块；新城由 city3d 的模块渲染。 */
  const LW = 99, LH = 94;

  let scene = null;
  let root = null;                // 一楼城市
  let attic = null;               // 二楼阁楼
  let groundMesh = null, groundCanvas = null, groundCtx = null, groundTex = null;

  let wallMesh = null, windowMesh = null;
  let houseWallMesh = null, houseBaseMesh = null, houseSet = null;
  let atticWallMesh = null, atticFloor = null;
  let wallTiles = [];             // 城外墙体
  let houseWallTiles = [];        // 住宅隔断与室内墙饰共用厚度
  let atticTiles = [];
  let atticTex = null;

  let wallMat = null, roofMat = null, ceilingLightMat = null, atticMat = null, houseMat=null;
  let windowMat = null, winTex = null;

  let citySet = null;
  let lastSyncT = -1;

  /* ---------- 街区立面风格 ---------- */
  const STYLES = ['brick', 'concrete', 'tile', 'wood', 'shop', 'neon'];
  const STYLE_COL = {
    brick:    0x9a5a45,
    concrete: 0x8e8c84,
    tile:     0xa8a08e,
    wood:     0x6e4c30,
    shop:     0x54525a,
    neon:     0x3a3448
  };
  let BLOCK_STYLE = [];
  let facadeGroup = null;
  let FACADE_OVERHANGS = [];
  let facadeStats = { count: 0, signs: 0, awnings: 0, tanks: 0, escapes: 0, clothes: 0 };
  let signAtlasTex = null, signMat = null, signGeos = null;
  let windowSets = null;
  let lastBlastT = 0;
  let BLAST_SEEN = new Set();
  let wallDamageCount = 0, wallHoleCount = 0, windowShatterCount = 0;
  let snowGround = null, snowRoof = null, snowTex = null;
  let lastWetV = -1, lastSnowV = -1;
  const _wc = new THREE.Color();
  const _wc2 = new THREE.Color();

  /* 湿地面：水坑（静态几何）+ 雨滴涟漪（InstancedMesh 池） */
  let wetMesh = null, wetMat = null, wetNormal = null, puddleTex = null;
  let wetT = 0, lastWetNow = 0;
  /* 只铺在露天硬质地面：马路 / 人行道 / 露台。室内地板不长水坑 */
  const WET_KINDS = new Set(['=', 'y', 't']);
  const puddles=new Map();

  const OUTDOOR = new Set(['=','y','c','a','z','g','o','t','w2','pit','x']);

  const BASE = {
    '.':  '#5e4530', ',':  '#625d55', 'o':  '#403b29', '=':  '#22232a',
    'y':  '#46464e', 't':  '#565550', '*':  '#433a2f', 'w':  '#3a3026',
    'b':  '#4e4235', 'r':  '#4f373a', 'c':  '#3c3b37', 'a':  '#34323a',
    'g':  '#4a4533', 'z':  '#3e5434', 'c2': '#554d43', 'k2': '#5f584d',
    'b2': '#4f4249', 'h2': '#4f4236', 'x':  '#2b2724', 'w2': '#2f4a58',
    'pit':'#171411', '#':  '#101014', 'X':  '#101014', 'V':  '#101014'
  };

  function baseColor(ch){
    return BASE[ch] || '#3d3b3a';
  }

  function shade(hex, k){
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.max(0, ((n >> 16) & 255) * k)) | 0;
    const g = Math.min(255, Math.max(0, ((n >> 8) & 255) * k)) | 0;
    const b = Math.min(255, Math.max(0, (n & 255) * k)) | 0;
    return `rgb(${r},${g},${b})`;
  }

  /* ---------- 地面贴图 ---------- */
  function drawTile(g, ch, px, py, s, x, y){
    g.fillStyle = baseColor(ch);
    g.fillRect(px, py, s, s);

    const v = 0.88 + hash(x, y) * 0.24;

    if (ch === '.' || ch === '*' || ch === 'w' || ch === 'b' || ch === 'h2' ||
        ch === 'c2' || ch === 'c' || ch === 'a' || ch === 'x'){
      // 拼缝在世界空间里按板宽生成，底色只保留连续的明暗。
      const warm = 1.075 + .026*Math.sin(x*.37+y*.12) + .016*Math.sin(y*.41-x*.07);
      g.fillStyle = shade(baseColor(ch),warm);
      g.fillRect(px,py,s,s);
    } else if (ch === ',' || ch === 'k2'){
      const hs = s / 2;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++){
        const vv = 0.9 + hash(x * 2 + i, y * 2 + j) * 0.18;
        g.fillStyle = shade(baseColor(ch), vv);
        g.fillRect(px + i * hs, py + j * hs, hs, hs);
      }
    } else if (ch === 'r' || ch === 'b2'){
      g.fillStyle = shade(baseColor(ch), v);
      g.fillRect(px, py, s, s);
      for (let i = 0; i < 26; i++){
        g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.05)';
        g.fillRect(px + Math.random() * s, py + Math.random() * s, 1, 2);
      }
    } else if (ch === 'z'){
      g.fillStyle = shade(baseColor(ch), v);
      g.fillRect(px, py, s, s);
      for (let i = 0; i < 14; i++){
        g.strokeStyle = Math.random() < 0.5 ? 'rgba(110,140,86,.28)' : 'rgba(40,58,34,.45)';
        const bx = px + Math.random() * s, by = py + Math.random() * s;
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + (Math.random() - 0.5) * 2, by - 2 - Math.random() * 3); g.stroke();
      }
    } else if (ch === 'o' || ch === 'g'){
      g.fillStyle = shade(baseColor(ch), v);
      g.fillRect(px, py, s, s);
      for (let i = 0; i < 10; i++){
        g.fillStyle = Math.random() < 0.5 ? 'rgba(110,96,58,.22)' : 'rgba(28,24,18,.24)';
        g.fillRect(px + Math.random() * s, py + Math.random() * s, 2, 2);
      }
    } else if (ch === '='){
      /* 湿沥青：逐格亮度差压到 ±2.5%，否则镜头一近就是一格格的铺装砖；
         大尺度的补丁用连续的正弦，跨格子不产生缝 */
      const patch = 0.955 + 0.035 * Math.sin(x * 0.21 + y * 0.13) +
                    0.022 * Math.sin(x * 0.061 - y * 0.097);
      g.fillStyle = shade(baseColor(ch), patch + (hash(x, y) - 0.5) * 0.05);
      g.fillRect(px, py, s, s);
      for (let i = 0; i < 18; i++){
        g.fillStyle = 'rgba(160,165,180,' + (0.010 + Math.random() * 0.026) + ')';
        g.fillRect(px + Math.random() * s, py + Math.random() * s, 1, 1);
      }
      /* 车辙：沿路一向的长条暗痕，湿路面才有的反光条纹底子 */
      const tr = hash(x + 3, y + 9);
      if (tr < 0.16){
        g.fillStyle = 'rgba(10,12,16,' + (0.10 + tr * 0.5) + ')';
        g.fillRect(px + 2, py + s * 0.24, s - 4, s * 0.16);
        g.fillRect(px + 2, py + s * 0.60, s - 4, s * 0.14);
      }
      if (tr > 0.92){
        g.fillStyle = 'rgba(150,170,190,.05)';
        g.fillRect(px + 3, py + s * 0.30, s - 6, s * 0.40);
      }
    } else if (ch === 'y' || ch === 't'){
      const hs = s / 2;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++){
        const vv = 0.85 + hash(x * 2 + i + 3, y * 2 + j + 5) * 0.22;
        g.fillStyle = shade(baseColor(ch), vv);
        g.fillRect(px + i * hs, py + j * hs, hs, hs);
        // 院砖接缝与浅色倒角边
        g.strokeStyle = 'rgba(20,24,28,.24)';
        g.lineWidth = 0.8;
        g.strokeRect(px + i * hs + 0.4, py + j * hs + 0.4, hs - 0.8, hs - 0.8);
        g.fillStyle = 'rgba(255,252,240,.055)';
        g.fillRect(px + i * hs + 1, py + j * hs + 1, hs - 2, 1.1);
      }
      if (hash(x + 11, y + 7) < 0.20){
        g.fillStyle = 'rgba(20,22,26,.22)';
        g.beginPath();
        g.ellipse(px + s * 0.5, py + s * 0.55, s * 0.34, s * 0.2, 0.6, 0, Math.PI * 2);
        g.fill();
      }
    } else if (ch === 'w2'){
      g.fillStyle = '#2f4a58';
      g.fillRect(px, py, s, s);
      g.strokeStyle = 'rgba(150,200,220,.12)';
      g.beginPath();
      g.moveTo(px, py + s * 0.45);
      g.lineTo(px + s, py + s * 0.55);
      g.stroke();
    } else if (ch === '#' || ch === 'V' || ch === 'X'){
      // 墙脚/建筑实体：压暗，但别黑成洞；'X' 是家具占位，家具会盖住
      g.fillStyle = ch === 'X' ? '#332b24' : '#121116';
      g.fillRect(px, py, s, s);
    } else if (ch === 'x'){
      g.fillStyle = '#221e1b';
      g.fillRect(px, py, s, s);
      for (let i = 0; i < 8; i++){
        g.fillStyle = 'rgba(120,104,84,' + (0.10 + Math.random() * 0.16) + ')';
        const r = 1 + Math.random() * 2.4;
        g.beginPath();
        g.arc(px + Math.random() * s, py + Math.random() * s, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  // X 标记的是摆放区域。桌下、床尾与柜子两侧都应延续房间地板。
  function floorGrid(level){
    const map=MAP[level],grid=map.grid.slice(0,LH).map(row=>row.slice(0,LW));
    for(const o of map.objs){
      if(!o || o.x>=LW || o.y>=LH)continue;
      for(let y=o.y;y<o.y+o.h;y++)for(let x=o.x;x<o.x+o.w;x++){
        if(grid[y]?.[x]==='X')grid[y][x]=o.floorCh || (level?'*':'.');
      }
    }
    // 薄墙仅占格子的中段，木地板与瓷砖铺到墙脚。
    if(window.CONTACT3)for(let z=HOUSE.dy+1;z<=HOUSE.dy+15;z++)for(let x=HOUSE.dx+1;x<HOUSE.dx+25;x++){
      if(grid[z]?.[x]!=='#')continue;
      const {w,d}=CONTACT3.partition(x,z);
      if(w===1 && d===1)continue;
      const ch=w===1?grid[z-1]?.[x]:grid[z][x-1];
      grid[z][x]=!ch||BLOCK.has(ch)?(level?'*':'.'):ch;
    }
    return grid;
  }
  function drawGroundCanvas(grid){
    const cw = LW * GS, chh = LH * GS;
    if (!groundCanvas){
      groundCanvas = inkCanvas(cw,chh);
      groundCtx = groundCanvas.getContext('2d');
    }
    const g = groundCtx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cw, chh);

    for (let y = 0; y < LH; y++){
      const row = grid[y];
      for (let x = 0; x < LW; x++){
        drawTile(g, row ? row[x] : '#', x * GS, y * GS, GS, x, y);
      }
    }

    /* 外圈的坡道和横道由 CR3 统一铺设，避免重复标线。 */
    const joined=typeof CITY3D!=='undefined' && CITY3D?.landforms && CITY3D.fringe;
    const clearMark=(v,n)=>joined && (v<1 || v+1>n-1);
    /* ---- 马路标线 ---- */
    g.save();
    for (const [a, b] of CITY.roadsX){
      if (a >= LW) continue;
      const cx = (a + (b - a + 1) / 2) * GS;
      for (let py = 0; py < chh; py += GS * 2.1){
        const cy = py / GS | 0;
        if (isRoadTileY(cy) || clearMark(py/GS,LH)) continue;
        g.fillStyle = 'rgba(214,208,184,.30)';
        g.fillRect(cx - 1.4, py, 2.8, GS * 1.0);
      }
    }
    for (const [a, b] of CITY.roadsY){
      if (a >= LH) continue;
      const cy = (a + (b - a + 1) / 2) * GS;
      for (let px = 0; px < cw; px += GS * 2.1){
        const cx = px / GS | 0;
        if (isRoadTileX(cx) || clearMark(px/GS,LW)) continue;
        g.fillStyle = 'rgba(214,208,184,.30)';
        g.fillRect(px, cy - 1.4, GS * 1.0, 2.8);
      }
    }

    /* ---- 人行横道：每个路口四条 ---- */
    for (const [xa, xb] of CITY.roadsX){
      if (xa >= LW) continue;
      for (const [ya, yb] of CITY.roadsY){
        if (ya >= LH) continue;
        // 横穿南北向马路（东西向走）：斑马线在路口北/南
        for (const edgeY of [ya - 1, yb + 1]){
          if (clearMark(edgeY,LH)) continue;
          for (let x = xa; x <= xb + 1; x += 0.55){
            g.fillStyle = 'rgba(226,222,206,.22)';
            g.fillRect(x * GS, edgeY * GS + 1, GS * 0.28, GS * 0.92);
          }
        }
        // 横穿东西向马路（南北向走）
        for (const edgeX of [xa - 1, xb + 1]){
          if (clearMark(edgeX,LW)) continue;
          for (let y = ya; y <= yb + 1; y += 0.55){
            g.fillStyle = 'rgba(226,222,206,.22)';
            g.fillRect(edgeX * GS + 1, y * GS, GS * 0.92, GS * 0.28);
          }
        }
      }
    }

    /* ---- 水洼 / 油渍 / 井盖 ---- */
    const rnd = rng3(20261213);
    for (let i = 0; i < 260; i++){
      const px = rnd() * cw, py = rnd() * chh;
      const cx = px / GS | 0, cy = py / GS | 0;
      const ch = (MAP[0].grid[cy] || [])[cx] || '#';
      if (ch === '#' || ch === 'X' || ch === 'V') continue;
      if (ch === '=' || ch === 'y' || ch === 'a' || ch === 'c'){
        const r = 4 + rnd() * 22;
        const gr = g.createRadialGradient(px, py, 1, px, py, r);
        gr.addColorStop(0, 'rgba(150,180,205,.13)');
        gr.addColorStop(0.7, 'rgba(90,120,150,.06)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.beginPath(); g.ellipse(px, py, r * 1.5, r * 0.7, rnd() * Math.PI, 0, Math.PI * 2); g.fill();
      }
    }
    for (let i = 0; i < 26; i++){
      const px = rnd() * cw, py = rnd() * chh;
      const cx = px / GS | 0, cy = py / GS | 0;
      if (!isRoadTileX(cx) && !isRoadTileY(cy)) continue;
      g.strokeStyle = 'rgba(180,180,190,.16)';
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(px, py, 5 + rnd() * 3, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(10,10,14,.5)';
      g.beginPath(); g.arc(px, py, 4 + rnd() * 2, 0, Math.PI * 2); g.stroke();
    }
    g.restore();
  }

  /* =========================================================
     湿地面：水坑贴片 + 雨滴涟漪
     ---------------------------------------------------------
     · 水坑是静态几何：建场景时把所有水坑合并成 1 个网格，
       之后只漂移 normalMap 的 offset（轻微法线扰动），
       不重建几何、不 new 对象。
     · 涟漪用固定 14 个实例的 InstancedMesh + 一张共享材质，
       逐帧只写 instanceMatrix / instanceColor。
     ========================================================= */
  function wetNormalTexture(){
    /* 周期高度场 → 法线图：偏移时四边接得上，不会出现缝 */
    const N = 64;
    const c = inkCanvas(N,N);
    const g = c.getContext('2d');
    const img = g.createImageData(N, N);
    const hgt = (x, y) => {
      const u = (x % N) / N * Math.PI * 2, v = (y % N) / N * Math.PI * 2;
      return Math.sin(u * 3 + 0.7) * 0.50 + Math.sin(v * 2 + 1.9) * 0.42 +
             Math.sin((u + v) * 1.0 + 2.4) * 0.20 + Math.sin(u * 5 - v * 3) * 0.09;
    };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){
      const dx = hgt(x + 1, y) - hgt(x - 1, y);
      const dy = hgt(x, y + 1) - hgt(x, y - 1);
      const nx = -dx * 0.55, ny = -dy * 0.55, nz = 1;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      const i = (y * N + x) * 4;
      img.data[i]     = (nx / len * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny / len * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz / len * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function buildPuddleTexture(){
    /* 一团不规则软边水洼：颜色比沥青更暗一点，形状靠 alpha 软掉。
       刻意不做成“圆形亮斑”——它是湿痕，不是地面光圈。 */
    const S = 128;
    const c = inkCanvas(S,S);
    const g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    const blobs = [
      [0.50, 0.51, 0.40, 0.62], [0.35, 0.45, 0.24, 0.44],
      [0.64, 0.55, 0.25, 0.40], [0.48, 0.64, 0.20, 0.30],
      [0.41, 0.36, 0.17, 0.28], [0.61, 0.38, 0.15, 0.24]
    ];
    /* 极淡的外沿水线：水洼与沥青之间有一圈亮边，才不像一块刷上去的漆 */
    g.shadowColor = 'rgba(120,150,170,.30)';
    g.shadowBlur = 3.5;
    for (const b of blobs){
      const gr = g.createRadialGradient(b[0] * S, b[1] * S, 1, b[0] * S, b[1] * S, b[2] * S);
      gr.addColorStop(0.00, 'rgba(26,32,39,' + b[3] + ')');
      gr.addColorStop(0.74, 'rgba(24,30,36,' + (b[3] * 0.96) + ')');
      gr.addColorStop(0.93, 'rgba(22,28,34,' + (b[3] * 0.50) + ')');
      gr.addColorStop(1.00, 'rgba(22,28,34,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(b[0] * S, b[1] * S, b[2] * S, 0, Math.PI * 2); g.fill();
    }
    g.shadowBlur = 0;
    g.shadowColor = 'rgba(0,0,0,0)';
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = 4;
    return t;
  }

  function buildWet(){
    const grid = MAP[0].grid;
    const pos = [], uv = [], idx = [];
    let v = 0, count = 0;
    for (let y = 1; y < LH - 1; y++){
      const row = grid[y];
      if (!row) continue;
      for (let x = 1; x < LW - 1; x++){
        const ch = row[x];
        if (!WET_KINDS.has(ch)) continue;
        /* 用格坐标做稳定采样：每次重建水坑位置一致，不会“游走” */
        const pick = hash(x * 5 + 1, y * 7 + 3);
        const lim = ch === '=' ? 0.055 : (ch === 'y' ? 0.042 : 0.022);
        if (pick > lim) continue;
        const rnd = rng3(((x * 73856093) ^ (y * 19349663) ^ 0x9e3779b9) >>> 0);
        const cx = x + 0.18 + rnd() * 0.64;
        const cz = y + 0.18 + rnd() * 0.64;
        const rad = 0.18 + rnd() * 0.22;
        const ex = 1.00 + rnd() * 0.55;
        const ez = 0.82 + rnd() * 0.40;
        puddles.set(x+y*LW,{cx,cz,rx:rad*ex,rz:rad*ez});
        /* 每个水洼贴一张 1x1 的贴片：4 个角，UV 0..1（形状靠纹理软边） */
        const base = v;
        for (let k = 0; k < 4; k++){
          const sx = (k === 0 || k === 3) ? -1 : 1;
          const sz = (k < 2) ? -1 : 1;
          pos.push(cx + sx * rad * ex, 0.0135, cz + sz * rad * ez);
          uv.push(sx < 0 ? 0 : 1, sz < 0 ? 0 : 1);
          v++;
        }
        idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
        count++;
      }
    }
    if (!count) return;
    if (!wetNormal) wetNormal = wetNormalTexture();
    if (!puddleTex) puddleTex = buildPuddleTexture();
    if (!wetMat){
      wetMat = new THREE.MeshStandardMaterial({
        map: puddleTex,
        color: 0xffffff,
        roughness: 0.55,
        metalness: 0.0,
        transparent: true,
        opacity: 0.55,
        normalMap: wetNormal,
        normalScale: new THREE.Vector2(0.16, 0.16),
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
      });
      /* 法线扰动要细：repeat 太大就是一团团“肥皂泡” */
      wetNormal.repeat.set(6, 6);
    }
    if (wetMesh){ root && root.remove(wetMesh); }
    wetMesh = new THREE.Mesh(wetGeoApply(pos, uv, idx, wetMesh), wetMat);
    wetMesh.name = 'wet:puddles';
    wetMesh.renderOrder = 1;
    wetMesh.receiveShadow = true;
    if (root) root.add(wetMesh);
  }

  /* 水坑几何：只建一次，回传给 Mesh 用 */
  function wetGeoApply(pos, uv, idx, reuse){
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    if (reuse && reuse.geometry) reuse.geometry.dispose();
    return geo;
  }

  function updateWet(dt){
    const step = dt > 0 ? dt : 0.016;
    wetT += step;
    if (wetNormal){
      /* 法线缓慢漂移：水坑表面有“活气”，但不重建几何、不生成任何地贴片网格 */
      wetNormal.offset.set(wetT * 0.032, wetT * 0.024);
    }
  }

  /* ---------- 墙体 ---------- */
  function isWallChar(ch){ return ch === '#' || ch === 'V'; }

  function collectWalls(grid, filter){
    const out = [];
    for (let y = 1; y < LH - 1; y++){
      const row = grid[y];
      if (!row) continue;
      for (let x = 1; x < LW - 1; x++){
        const ch = row[x];
        if (!isWallChar(ch)) continue;
        if (filter && !filter(x, y)) continue;
        const dims=window.CONTACT3?.partition(x,y);
        out.push({x,y,ch,w:dims?.w||1,d:dims?.d||1});
      }
    }
    return out;
  }

  function wallColor(x, y, ch, style){
    const r = hash(x * 3 + 7, y * 5 + 11);
    const pal = STYLE_COL[style] || STYLE_COL.concrete;
    const c = new THREE.Color(ch === 'V' ? 0x8e7f70 : pal);
    c.multiplyScalar(0.86 + r * 0.22);
    return c;
  }

  function buildWallInstances(tiles, baseY, h, material){
    const geo = new THREE.BoxGeometry(1, h, 1);
    const mesh = new THREE.InstancedMesh(geo, material, tiles.length);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const m = new THREE.Matrix4();
    for (let i = 0; i < tiles.length; i++){
      const t = tiles[i];
      m.makeScale(t.w,1,t.d).setPosition(t.x+.5,baseY+h/2,t.y+.5);
      mesh.setMatrixAt(i, m);
      const c = material===houseMat || material===atticMat
        ? new THREE.Color(0xfffcf5).multiplyScalar(.976+hash(t.x,t.y)*.026)
        : wallColor(t.x, t.y, t.ch, t.style);
      t.col = c.clone();
      t.mesh = mesh;
      t.slot = i;
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return mesh;
  }

  function hideWall(mesh, tiles, i){
    const m = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
    m.setPosition(tiles[i].x + 0.5, -50, tiles[i].y + 0.5);
    mesh.setMatrixAt(i, m);
    mesh.instanceMatrix.needsUpdate = true;
  }

  // 一圈矩形截面扫出木线脚和窗套。每段保留独立面法线，斜边能在掠射光下显出厚度。
  function moulding(sections,vertical){
    const positions=[],indices=[];
    for(const [depth,w,h] of sections){
      const start=positions.length/3;
      for(const [u,v] of [[-w,-h],[-w,h],[w,h],[w,-h]]){
        if(vertical)positions.push(u,depth-.0485,v);
        else positions.push(u,-v,depth);
      }
      if(!start)continue;
      for(let k=0;k<4;k++){
        const a=start+k,b=start+(k+1)%4;
        indices.push(a-4,b-4,b,a-4,b,a);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setIndex(indices);
    const out=g.toNonIndexed();
    out.computeVertexNormals();
    return out;
  }

  function houseTrim(){
    // 下踢脚线与护墙板压顶分别收进墙面内。与原墙共用实例序号和破坏逻辑。
    return moulding([[0,.5,.5],[.072,.5,.5],[.079,.494,.494],[.088,.503,.503],
      [.097,.5,.5],[.103,.45,.45],[.754,.45,.45],[.754,.494,.494],[.778,.499,.499],
      [.782,.506,.506],[.812,.506,.506],[.825,.499,.499],[.829,.45,.45]],true);
  }

  /* ---------- 外立面窗户 ---------- */
  function makeWindowTex(){
    const c = inkCanvas(64,96);
    const g = c.getContext('2d');
    g.fillStyle = '#0a0a0e'; g.fillRect(0, 0, 64, 96);
    /* 室内暖光：上亮下暗，靠窗一侧有一盏灯 */
    const gr = g.createLinearGradient(0, 0, 0, 96);
    gr.addColorStop(0.00, '#ffe9c2');
    gr.addColorStop(0.42, '#ffc987');
    gr.addColorStop(0.78, '#d28a44');
    gr.addColorStop(1.00, '#7a4a24');
    g.fillStyle = gr; g.fillRect(5, 5, 54, 86);
    /* 窗帘：两侧的暖色褶皱，不是整块纯色玻璃 */
    g.fillStyle = 'rgba(90,46,28,.52)';
    g.beginPath(); g.moveTo(5, 5); g.lineTo(16, 5); g.lineTo(13, 91); g.lineTo(5, 91); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(59, 5); g.lineTo(48, 5); g.lineTo(51, 91); g.lineTo(59, 91); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,214,160,.18)';
    g.lineWidth = 1;
    for (let i = 0; i < 7; i++){
      g.beginPath(); g.moveTo(7 + i * 1.4, 8); g.lineTo(6 + i * 1.4, 90); g.stroke();
      g.beginPath(); g.moveTo(57 - i * 1.4, 8); g.lineTo(58 - i * 1.4, 90); g.stroke();
    }
    /* 室内剪影底子：一盏落地灯 + 桌角 */
    g.fillStyle = 'rgba(58,30,18,.42)';
    g.beginPath(); g.ellipse(22, 70, 7, 4, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(20, 58, 4, 14);
    g.fillRect(15, 72, 16, 3);
    g.fillStyle = 'rgba(255,234,190,.55)';
    g.beginPath(); g.arc(22, 58, 6, 0, Math.PI * 2); g.fill();
    /* 窗框与横竖棂 */
    g.fillStyle = 'rgba(20,16,12,.62)';
    g.fillRect(30, 5, 3, 86);
    g.fillRect(5, 46, 54, 3);
    g.strokeStyle = 'rgba(24,20,16,.92)';
    g.lineWidth = 4;
    g.strokeRect(3, 3, 58, 90);
    /* 玻璃反光 */
    g.fillStyle = 'rgba(255,255,255,.075)';
    g.beginPath(); g.moveTo(7, 7); g.lineTo(18, 7); g.lineTo(7, 34); g.closePath(); g.fill();
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }

  function makeSilhouetteTex(){
    const c = inkCanvas(64,96);
    const g = c.getContext('2d');
    g.clearRect(0, 0, 64, 96);
    /* 窗内人影：半身剪影，边缘用两道更淡的轮廓拉开层次 */
    g.fillStyle = 'rgba(30,18,14,.72)';
    g.beginPath(); g.arc(40, 38, 7, 0, Math.PI * 2); g.fill();
    g.beginPath();
    g.moveTo(31, 48); g.lineTo(49, 48); g.lineTo(52, 86); g.lineTo(28, 86); g.closePath(); g.fill();
    g.fillStyle = 'rgba(20,12,10,.48)';
    g.beginPath(); g.arc(40, 38, 9.5, 0.2, Math.PI * 1.8); g.fill();
    /* 窗台上的盆栽 */
    g.fillStyle = 'rgba(26,34,22,.68)';
    g.fillRect(14, 66, 10, 8);
    g.beginPath(); g.ellipse(19, 61, 7, 9, 0.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(14, 58, 4, 6, -0.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(24, 57, 4, 6, 0.5, 0, Math.PI * 2); g.fill();
    return new THREE.CanvasTexture(c);
  }

  function makeShatterTex(){
    const c = inkCanvas(64,96);
    const g = c.getContext('2d');
    g.fillStyle = '#07070b'; g.fillRect(0, 0, 64, 96);
    /* 窗洞深处的一点冷光 */
    const gr = g.createRadialGradient(32, 58, 2, 32, 58, 36);
    gr.addColorStop(0, 'rgba(42,48,60,.55)');
    gr.addColorStop(1, 'rgba(4,4,7,0)');
    g.fillStyle = gr; g.fillRect(5, 5, 54, 86);
    /* 残留玻璃：沿四边的一圈锯齿 */
    g.fillStyle = 'rgba(150,190,215,.40)';
    for (let i = 0; i < 16; i++){
      const a = (i / 16) * Math.PI * 2;
      const x = 32 + Math.cos(a) * 23, y = 48 + Math.sin(a) * 35;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a + 0.5) * (4 + (i % 3) * 3), y + Math.sin(a + 0.5) * (4 + (i % 3) * 3));
      g.lineTo(x + Math.cos(a - 0.4) * 3, y + Math.sin(a - 0.4) * 3);
      g.closePath(); g.fill();
    }
    /* 裂纹 */
    g.strokeStyle = 'rgba(170,205,225,.28)';
    g.lineWidth = 1;
    for (let i = 0; i < 7; i++){
      g.beginPath();
      g.moveTo(32, 48);
      let x = 32, y = 48, a = (i / 7) * Math.PI * 2;
      for (let k = 0; k < 4; k++){
        a += (hash(i, k) - 0.5) * 0.8;
        x += Math.cos(a) * (5 + hash(k, i) * 7);
        y += Math.sin(a) * (5 + hash(k, i) * 7);
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.strokeStyle = 'rgba(22,18,16,.95)';
    g.lineWidth = 4;
    g.strokeRect(3, 3, 58, 90);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function buildWindows(){
    const grid = MAP[0].grid;
    const items = [];
    const dirs = [
      { dx: 0, dy: 1, ry: 0,             ox: 0.5, oz: 1.006 },
      { dx: 0, dy: -1, ry: Math.PI,      ox: 0.5, oz: -0.006 },
      { dx: 1, dy: 0, ry: Math.PI / 2,   ox: 1.006, oz: 0.5 },
      { dx: -1, dy: 0, ry: -Math.PI / 2, ox: -0.006, oz: 0.5 }
    ];
    for (let y = 1; y < LH - 1; y++){
      const row = grid[y];
      if (!row) continue;
      for (let x = 1; x < LW - 1; x++){
        if (!isWallChar(row[x])) continue;
        // 老宅的墙饰单独生成，不叠加街区的外窗。
        if (x >= HOUSE.dx && x <= HOUSE.dx + HOUSE.iw &&
            y >= HOUSE.dy && y <= HOUSE.dy + 17) continue;
        for (const d of dirs){
          const nx = x + d.dx, ny = y + d.dy;
          const nch = (grid[ny] || [])[nx];
          if (!OUTDOOR.has(nch)) continue;
          const r = hash(x * 13 + d.dx * 3, y * 17 + d.dy * 5);
          if (r > 0.24) continue;
          const wy = 1.55 + hash(x, y) * 0.55;
          items.push({
            x, y, d, r, wy,
            wx: x + d.ox, wz: y + d.oz,
            nx: d.dx, nz: d.dy,
            shattered: false, silIdx: -1, idx: items.length
          });
        }
      }
    }
    if (!items.length) return null;

    if (!winTex) winTex = makeWindowTex();
    if (!windowMat){
      windowMat = new THREE.MeshBasicMaterial({
        map: winTex, transparent: true, opacity: 0.94,
        toneMapped: false, side: THREE.FrontSide, depthWrite: true
      });
    }
    window.SURFACE3?.pane(windowMat);
    const geo = new THREE.PlaneGeometry(0.62, 0.86);
    const base = new THREE.InstancedMesh(geo, windowMat, items.length);
    base.name = 'w3:windows';
    base.frustumCulled = false;

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const col = new THREE.Color();
    for (let i = 0; i < items.length; i++){
      const it = items[i];
      e.set(0, it.d.ry, 0);
      q.setFromEuler(e);
      m.compose(_p3(it.wx, it.wy, it.wz), q, _s3(1, 1, 1));
      base.setMatrixAt(i, m);
      const warm = 0.82 + it.r * 1.25;
      col.setRGB(warm, warm * (0.84 + hash(i, 3) * 0.14), warm * (0.68 + hash(i, 5) * 0.22));
      base.setColorAt(i, col);
    }
    base.instanceMatrix.needsUpdate = true;
    if (base.instanceColor) base.instanceColor.needsUpdate = true;

    /* 剪影层：只给一部分窗户，避免每扇窗都站着同一个人 */
    const sil = [];
    for (let i = 0; i < items.length; i++){
      if (hash(items[i].x * 31 + 5, items[i].y * 17 + 3) < 0.42) sil.push(items[i]);
    }
    let silMesh = null;
    if (sil.length){
      const silTex = makeSilhouetteTex();
      const silMat = new THREE.MeshBasicMaterial({
        map: silTex, transparent: true, opacity: 0.58,
        depthWrite: false, toneMapped: false, side: THREE.FrontSide
      });
      silMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.54, 0.74), silMat, sil.length);
      silMesh.name = 'w3:windowSil';
      silMesh.frustumCulled = false;
      for (let i = 0; i < sil.length; i++){
        const it = sil[i];
        it.silIdx = i;
        e.set(0, it.d.ry, 0); q.setFromEuler(e);
        m.compose(_p3(it.wx + it.nx * 0.004, it.wy, it.wz + it.nz * 0.004), q, _s3(1, 1, 1));
        silMesh.setMatrixAt(i, m);
      }
      silMesh.instanceMatrix.needsUpdate = true;
    }

    /* 碎裂窗：同一位置盖一张破窗贴图；未碎时全部缩成 0 */
    const shatterMat = new THREE.MeshBasicMaterial({
      map: makeShatterTex(), toneMapped: false,
      side: THREE.FrontSide, depthWrite: true
    });
    const shattered = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.64, 0.88), shatterMat, items.length);
    shattered.name = 'w3:windowBroken';
    shattered.frustumCulled = false;
    shattered.visible = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < items.length; i++) shattered.setMatrixAt(i, zero);
    shattered.instanceMatrix.needsUpdate = true;

    windowSets = { base: base, sil: silMesh, broken: shattered, items: items };
    return windowSets;
  }

  /* 小工具：避免每扇窗 new Vector3 */
  let _winP = null, _winS = null;
  function _p3(x, y, z){
    if (!_winP) _winP = new THREE.Vector3();
    return _winP.set(x, y, z);
  }
  function _s3(x, y, z){
    if (!_winS) _winS = new THREE.Vector3();
    return _winS.set(x, y, z);
  }

  /* =========================================================
     街区立面：6 种风格 + 阳台/空调/落水管/水箱/消防梯/晾衣绳/
     藤蔓/涂鸦/店招/雨棚
     ---------------------------------------------------------
     墙体仍然是一个 InstancedMesh，风格用逐实例颜色区分；所有
     立面小件按材质通道合并成 2~3 个网格，draw call 不随件数涨。
     ========================================================= */
  function computeBlockStyles(){
    BLOCK_STYLE = [];
    for (let bi = 0; bi < CITY.blocksX.length; bi++){
      for (let bj = 0; bj < CITY.blocksY.length; bj++){
        const [x0, x1] = CITY.blocksX[bi];
        const [y0, y1] = CITY.blocksY[bj];
        let style = STYLES[(bi * 5 + bj * 7 + ((bi + bj) % 3)) % STYLES.length];
        if (bi === 0 && bj === 0) style = 'brick';       // 玩家自己家：红砖
        BLOCK_STYLE.push({ x0, x1, y0, y1, style });
      }
    }
  }

  function styleAt(x, y){
    for (let i = 0; i < BLOCK_STYLE.length; i++){
      const b = BLOCK_STYLE[i];
      if (x >= b.x0 - 1 && x <= b.x1 + 1 && y >= b.y0 - 1 && y <= b.y1 + 1) return b.style;
    }
    return 'concrete';
  }

  function applyStyles(tiles){
    for (let i = 0; i < tiles.length; i++) tiles[i].style = styleAt(tiles[i].x, tiles[i].y);
  }

  /* ---------- 招牌/涂鸦图集 ---------- */
  function makeSignAtlas(){
    if (signAtlasTex) return signAtlasTex;
    const S = 512, H = 256, T = 128;
    const c = canvas3(S, H), g = c.getContext('2d');
    g.clearRect(0, 0, S, H);
    const glyph = (g, x, y, w, h, col) => {
      g.fillStyle = col;
      const n = 2 + ((x + y) % 3);
      for (let i = 0; i < n; i++){
        const bx = x + i * (w / n);
        g.fillRect(bx, y, Math.max(2, w / n - 3), h * (0.45 + ((i * 7) % 5) * 0.1));
        g.fillRect(bx + 1, y + h * 0.62, Math.max(2, w / n - 5), h * 0.18);
      }
    };
    const tile = (i, fn) => {
      g.save();
      g.translate((i % 4) * T, ((i / 4) | 0) * T);
      fn();
      g.restore();
    };
    /* 0 霓虹店招 */
    tile(0, () => {
      g.fillStyle = '#14121a'; g.fillRect(3, 3, T - 6, T - 6);
      g.strokeStyle = '#ff5f7a'; g.lineWidth = 4; g.strokeRect(8, 8, T - 16, T - 16);
      g.strokeStyle = 'rgba(255,95,122,.45)'; g.lineWidth = 10; g.strokeRect(11, 11, T - 22, T - 22);
      glyph(g, 22, 30, 84, 26, '#ffd2dc');
      glyph(g, 22, 70, 84, 22, '#ffc07a');
      g.fillStyle = '#59e0c0'; g.fillRect(22, 102, 84, 5);
    });
    /* 1 红色促销海报 */
    tile(1, () => {
      g.fillStyle = '#8e2a2a'; g.fillRect(8, 8, T - 16, T - 16);
      g.fillStyle = '#e8d6b0'; g.fillRect(18, 22, 92, 13);
      g.fillRect(18, 42, 70, 9);
      g.fillStyle = '#ffd05a'; g.beginPath(); g.arc(86, 86, 22, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3a1010'; glyph(g, 24, 76, 48, 18, '#3a1010');
    });
    /* 2/3 涂鸦 */
    for (const [i, col] of [[2, '#ff5f7a'], [3, '#59e0c0']]){
      tile(i, () => {
        g.strokeStyle = col; g.lineWidth = 7; g.lineCap = 'round';
        g.beginPath();
        let x = 14, y = 74;
        g.moveTo(x, y);
        for (let k = 0; k < 9; k++){
          x += 10 + (k % 3) * 4;
          y += (k % 2 ? -1 : 1) * (14 + (k * 7) % 18);
          g.quadraticCurveTo(x - 8, y + 12, x, y);
        }
        g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(20, 40); g.lineTo(104, 92); g.stroke();
      });
    }
    /* 4 暖光店铺 */
    tile(4, () => {
      g.fillStyle = '#1a1712'; g.fillRect(3, 3, T - 6, T - 6);
      g.strokeStyle = '#ffc07a'; g.lineWidth = 3; g.strokeRect(7, 7, T - 14, T - 14);
      for (let i = 0; i < 8; i++){
        g.fillStyle = i % 2 ? '#ffd9a0' : '#ff9a4e';
        g.beginPath(); g.arc(12 + i * 15, 14, 2.5, 0, Math.PI * 2); g.fill();
      }
      glyph(g, 20, 34, 88, 30, '#ffe6bc');
      glyph(g, 28, 78, 72, 18, '#ffc07a');
    });
    /* 5 青色面馆 */
    tile(5, () => {
      g.fillStyle = '#10201e'; g.fillRect(3, 3, T - 6, T - 6);
      g.strokeStyle = '#59e0c0'; g.lineWidth = 4; g.strokeRect(8, 8, T - 16, T - 16);
      glyph(g, 22, 26, 84, 28, '#bcffe9');
      g.fillStyle = '#ffcf7a';
      for (let i = 0; i < 3; i++) g.fillRect(24 + i * 28, 70, 20, 5);
      g.fillStyle = 'rgba(255,255,255,.25)';
      for (let i = 0; i < 6; i++) g.fillRect(16 + i * 17, 94, 12, 3);
    });
    /* 6 黄黑警示牌 */
    tile(6, () => {
      g.fillStyle = '#d8b83a'; g.fillRect(8, 8, T - 16, T - 16);
      g.fillStyle = '#16140e';
      g.save(); g.beginPath(); g.rect(8, 8, T - 16, T - 16); g.clip();
      for (let i = -4; i < 8; i++){
        g.save(); g.translate(i * 26, 30); g.rotate(-0.6); g.fillRect(0, 0, 10, 70); g.restore();
      }
      g.restore();
      g.fillStyle = '#16140e'; glyph(g, 34, 48, 60, 30, '#16140e');
    });
    /* 7 旧金属牌 */
    tile(7, () => {
      g.fillStyle = '#6a6d72'; g.fillRect(8, 8, T - 16, T - 16);
      g.fillStyle = '#4a4d52';
      for (const [x, y] of [[16,16],[T-16,16],[16,T-16],[T-16,T-16]]){
        g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#2e3034'; glyph(g, 22, 34, 84, 22, '#2e3034');
      glyph(g, 22, 68, 62, 16, '#2e3034');
    });
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    signAtlasTex = t;
    return t;
  }

  function buildSignGeos(){
    if (signGeos) return signGeos;
    const out = [];
    for (let i = 0; i < 8; i++){
      const geo = new THREE.PlaneGeometry(1, 1);
      const uv = geo.attributes.uv;
      const cx = (i % 4) / 4;
      const cy = 1 - (((i / 4) | 0) + 1) / 2;
      for (let j = 0; j < uv.count; j++){
        uv.setXY(j, cx + uv.getX(j) * 0.25, cy + uv.getY(j) * 0.5);
      }
      uv.needsUpdate = true;
      out.push(geo);
    }
    signGeos = out;
    return out;
  }

  function ensureSignChannel(){
    if (typeof P3 === 'undefined' || !P3.kit || !P3.kit.FIN) return false;
    if (!signMat){
      signMat = new THREE.MeshBasicMaterial({
        map: makeSignAtlas(), vertexColors: true, alphaTest: 0.10,
        side: THREE.DoubleSide, toneMapped: false
      });
    }
    if (!P3.kit.FIN.sign) P3.kit.FIN.sign = { mat: signMat, shadow: false, receive: false };
    buildSignGeos();
    return true;
  }

  function buildFacades(tiles){
    facadeStats = { count: 0, signs: 0, awnings: 0, tanks: 0, escapes: 0, clothes: 0 };
    FACADE_OVERHANGS = [];
    if (typeof P3 === 'undefined' || !P3.kit || !P3.kit.Bake || !ensureSignChannel()) return null;
    const B = P3.kit.Bake, GEO = P3.kit.GEO, C = P3.kit.C;
    const b = new B();
    b.origin(0, 0, 0);
    const S = buildSignGeos();
    const dirs = [
      { nx: 0, nz: 1, ry: 0, tx: -1, tz: 0 },
      { nx: 0, nz: -1, ry: Math.PI, tx: 1, tz: 0 },
      { nx: 1, nz: 0, ry: Math.PI / 2, tx: 0, tz: 1 },
      { nx: -1, nz: 0, ry: -Math.PI / 2, tx: 0, tz: -1 }
    ];
    const grid = MAP[0].grid;
    const put = (w, h, d, color, fin, x, y, z, ry, rx, rz) =>
      b.add(GEO.box, color, fin || 'rough', x, y, z, rx || 0, ry || 0, rz || 0, w, h, d);
    const sign = (idx, x, y, z, ry, w, h) =>
      b.add(S[idx], 0xffffff, 'sign', x, y, z, 0, ry, 0, w, h, 1);
    const windowTrim=moulding([[-.009,.372,.49],[.032,.372,.49],[.052,.352,.47],
      [.052,.322,.44],[.038,.305,.423],[-.004,.305,.423]],false);
    const windows=new Map();
    for(const it of windowSets?.items||[]){
      windows.set((it.y*LW+it.x)*4+dirs.findIndex(d=>d.nx===it.nx && d.nz===it.nz),it);
    }

    for (let ti = 0; ti < tiles.length; ti++){
      const t = tiles[ti];
      const style = t.style || 'concrete';
      const cx = t.x + 0.5, cz = t.y + 0.5;
      /* 记录这一格墙的所有立面小件：墙被打穿时整段藏掉，避免悬空 */
      b.beginObj(t);
      /* 屋顶水箱：每格最多一个，按哈希稀疏摆放 */
      if (hash(t.x * 5 + 1, t.y * 7 + 3) < 0.022 && style !== 'neon'){
        const ty = roofTop(cx,cz);
        const rr = 0.34 + hash(t.x, t.y) * 0.16;
        const site=api.roofAt(cx,cz);
        if(site)ROOFS3.item(site,'tank',cx,cz,rr*2,rr*2,ty+.87).wall=t;
        b.add(GEO.cyl, style === 'wood' ? C.wood : C.rust, style === 'wood' ? 'wood' : 'metal', cx, ty + 0.42, cz, 0, 0, 0, rr, 0.78, rr);
        b.add(GEO.cyl, C.metalD, 'metal', cx, ty + 0.84, cz, 0, 0, 0, rr * 0.9, 0.06, rr * 0.9);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]){
          put(0.05, 0.34, 0.05, C.metalD, 'metal', cx + sx * rr * 0.62, ty + 0.17, cz + sz * rr * 0.62, 0);
        }
        put(0.04, 0.62, 0.04, C.metalD, 'metal', cx + rr + 0.06, ty + 0.42, cz, 0);
        facadeStats.tanks++;
        facadeStats.count++;
      }
      for (let di = 0; di < 4; di++){
        const d = dirs[di];
        const nch = (grid[t.y + d.nz] || [])[t.x + d.nx];
        if (!OUTDOOR.has(nch)) continue;
        const win=windows.get((t.y*LW+t.x)*4+di);
        if(win){
          b.add(windowTrim,style==='wood'?C.woodD:C.metalD,style==='wood'?'wood':'metal',
            win.wx,win.wy,win.wz,0,d.ry,0);
          put(.814,.051,.159,C.concreteL,'rough',win.wx+d.nx*.067,win.wy-.49,win.wz+d.nz*.067,d.ry);
          // 玻璃破碎时保留窗套。墙面击穿后，整套线脚随宿主墙格一同移除。
          continue;
        }
        if (facadeStats.count > 620) continue;
        const r = hash(t.x * 17 + di * 37, t.y * 23 + di * 11);
        const rs = hash(t.x * 5 + di * 3, t.y * 9 + di * 7);
        const fx = cx + d.nx * 0.515;
        const fz = cz + d.nz * 0.515;
        const ox = d.tx, oz = d.tz;
        const at = (along, out) => ({ x: fx + ox * along + d.nx * out, z: fz + oz * along + d.nz * out });
        const road = (nch === '=' || nch === 'y' || nch === 't');

        /* 风格底纹：砖缝 / 瓷砖缝 / 木板条 */
        if (rs < 0.26){
          if (style === 'brick'){
            for (let k = 0; k < 4; k++) put(0.92, 0.012, 0.012, 0x4a3328, 'rough', fx, 0.42 + k * 0.42, fz, d.ry);
            for (let k = 0; k < 5; k++) put(0.012, 0.26, 0.012, 0x4a3328, 'rough',
              fx + ox * (-0.38 + k * 0.19), 0.56 + (k % 2) * 0.42, fz + oz * (-0.38 + k * 0.19), d.ry);
            facadeStats.count++;
          } else if (style === 'tile'){
            for (let k = 0; k < 5; k++){
              put(0.92, 0.008, 0.010, 0x5e5a50, 'rough', fx, 0.25 + k * 0.48, fz, d.ry);
              put(0.008, 2.2, 0.010, 0x5e5a50, 'rough', fx + ox * (-0.4 + k * 0.2), 1.35, fz + oz * (-0.4 + k * 0.2), d.ry);
            }
            facadeStats.count++;
          } else if (style === 'wood'){
            for (let k = 0; k < 6; k++) put(0.026, 2.25, 0.018, 0x3e2a18, 'wood',
              fx + ox * (-0.42 + k * 0.168), 1.26, fz + oz * (-0.42 + k * 0.168), d.ry);
            facadeStats.count++;
          }
        }

        /* 空调外机 + 支架 + 落水管 */
        if (r < 0.055){
          put(0.46, 0.30, 0.24, C.metalL, 'metal', fx + ox * 0.12, 1.92, fz + oz * 0.12, d.ry);
          put(0.40, 0.22, 0.02, C.metalD, 'metal', fx + ox * 0.12 + d.nx * 0.125, 1.92, fz + oz * 0.12 + d.nz * 0.125, d.ry);
          put(0.05, 0.04, 0.26, C.metalD, 'metal', fx + ox * 0.12, 1.74, fz + oz * 0.12, d.ry);
          put(0.026, 0.86, 0.026, C.metalD, 'metal', fx + ox * 0.33, 1.33, fz + oz * 0.33, d.ry);
          facadeStats.count++;
        } else if (r < 0.075){
          put(0.055, 2.42, 0.055, C.metalD, 'metal', fx + ox * 0.38, 1.30, fz + oz * 0.38, d.ry);
          put(0.10, 0.04, 0.10, C.metalD, 'metal', fx + ox * 0.38, 0.62, fz + oz * 0.38, d.ry);
          put(0.10, 0.04, 0.10, C.metalD, 'metal', fx + ox * 0.38, 1.88, fz + oz * 0.38, d.ry);
          facadeStats.count++;
        } else if (r < 0.098 && style !== 'shop' && style !== 'neon'){
          /* 阳台：板 + 栏杆 + 晾衣绳 + 花箱 */
          const along = 0.02;
          const ovKey = { ov: 'balcony', tile: t };
          b.beginObj(ovKey);
          put(0.98, 0.08, 0.42, C.concreteL, 'rough', fx + d.nx * 0.16, 1.64, fz + d.nz * 0.16, d.ry);
          for (let k = 0; k < 5; k++){
            put(0.035, 0.36, 0.035, C.metalD, 'metal',
              fx + d.nx * 0.34 + ox * (-0.42 + k * 0.21), 1.86, fz + d.nz * 0.34 + oz * (-0.42 + k * 0.21), d.ry);
          }
          put(0.96, 0.035, 0.035, C.metalD, 'metal', fx + d.nx * 0.34, 2.04, fz + d.nz * 0.34, d.ry);
          put(0.72, 0.012, 0.012, 0xc8b89a, 'rough', fx + d.nx * 0.38, 2.12, fz + d.nz * 0.38, d.ry);
          put(0.18, 0.28, 0.012, k3hashC(t.x * 3 + 1, t.y * 5 + 2), 'cloth',
            fx + d.nx * 0.38 + ox * -0.18, 1.98, fz + d.nz * 0.38 + oz * -0.18, d.ry);
          put(0.16, 0.24, 0.012, C.clothR, 'rough',
            fx + d.nx * 0.38 + ox * 0.22, 2.00, fz + d.nz * 0.38 + oz * 0.22, d.ry);
          put(0.46, 0.16, 0.18, C.woodD, 'rough', fx + d.nx * 0.20, 1.70, fz + d.nz * 0.20, d.ry);
          for (let k = 0; k < 3; k++){
            b.add(GEO.ico0, C.green, 'foliage',
              fx + d.nx * 0.20 + ox * (-0.14 + k * 0.14), 1.82, fz + d.nz * 0.20 + oz * (-0.14 + k * 0.14),
              0, 0, 0, 0.11, 0.13, 0.11);
          }
          FACADE_OVERHANGS.push({ key: ovKey, tile: t, x: fx + d.nx * 0.22, z: fz + d.nz * 0.22, y: 1.61, hw: 0.72, hd: 0.52, hidden: false });
          b.beginObj(t);
          facadeStats.clothes++;
          facadeStats.count++;
        } else if (r < 0.118 && (style === 'brick' || style === 'concrete')){
          /* 消防梯：两层平台 + 斜梯 + 栏杆 */
          for (let lev = 0; lev < 2; lev++){
            const y = 1.30 + lev * 0.92;
            put(0.96, 0.06, 0.34, C.metalD, 'metal', fx + d.nx * 0.18, y, fz + d.nz * 0.18, d.ry);
            for (let k = 0; k < 4; k++){
              put(0.028, 0.46, 0.028, C.metalD, 'metal',
                fx + d.nx * 0.33 + ox * (-0.42 + k * 0.28), y + 0.24, fz + d.nz * 0.33 + oz * (-0.42 + k * 0.28), d.ry);
            }
            put(0.92, 0.028, 0.028, C.metalD, 'metal', fx + d.nx * 0.33, y + 0.46, fz + d.nz * 0.33, d.ry);
          }
          put(0.05, 1.05, 0.05, C.metalD, 'metal', fx + ox * 0.40, 1.88, fz + oz * 0.40, d.ry, 0, 0.34);
          put(0.05, 1.05, 0.05, C.metalD, 'metal', fx + ox * 0.40, 1.88, fz + oz * 0.40, d.ry, 0, -0.34);
          facadeStats.escapes++;
          facadeStats.count++;
        } else if (r < 0.145 && (style === 'brick' || style === 'wood' || style === 'tile')){
          /* 藤蔓：贴墙的细绿枝 + 叶团 */
          for (let k = 0; k < 3; k++){
            const ax = fx + ox * (-0.30 + k * 0.30);
            const az = fz + oz * (-0.30 + k * 0.30);
            put(0.035, 1.85, 0.025, C.greenD, 'rough', ax, 1.05, az, d.ry);
            for (let j = 0; j < 4; j++){
              b.add(GEO.ico0, j % 2 ? C.green : C.greenL, 'foliage',
                ax + ox * (j % 2 ? 0.09 : -0.07), 0.38 + j * 0.44, az + oz * (j % 2 ? 0.09 : -0.07),
                0, 0, 0, 0.10, 0.08, 0.10);
            }
          }
          facadeStats.count++;
        } else if (r < 0.160){
          /* 涂鸦 / 海报 */
          if (hash(t.x + 2, t.y + 8) < 0.58){
            sign(hash(t.x, t.y) < 0.5 ? 2 : 3,
              fx + d.nx * 0.012, 0.62 + hash(t.x, t.y) * 0.28, fz + d.nz * 0.012, d.ry,
              0.82 + hash(t.x, t.y + 1) * 0.30, 0.44 + hash(t.x + 1, t.y) * 0.16);
          } else {
            sign(1 + ((hash(t.x, t.y) * 3) | 0) * 2,
              fx + d.nx * 0.012, 1.04, fz + d.nz * 0.012, d.ry, 0.46, 0.62);
          }
          facadeStats.signs++;
          facadeStats.count++;
        } else if (r < 0.205){
          /* 窗台 + 小花箱 */
          put(0.68, 0.05, 0.14, C.concreteL, 'rough', fx + d.nx * 0.07, 1.47, fz + d.nz * 0.07, d.ry);
          put(0.48, 0.14, 0.15, C.woodD, 'rough', fx + d.nx * 0.11, 1.52, fz + d.nz * 0.11, d.ry);
          for (let k = 0; k < 3; k++){
            b.add(GEO.ico0, k % 2 ? C.green : C.leaf, 'foliage',
              fx + d.nx * 0.11 + ox * (-0.15 + k * 0.15), 1.64, fz + d.nz * 0.11 + oz * (-0.15 + k * 0.15),
              0, 0, 0, 0.09, 0.10, 0.09);
          }
          facadeStats.count++;
        }

        /* 店面/霓虹：大玻璃、雨棚、店招、霓虹条。用独立哈希稀疏化，
           否则一条街会变成连排大排档 */
        const shopR = hash(t.x * 29 + di * 7, t.y * 31 + di * 13);
        if ((style === 'shop' || style === 'neon') && road && shopR < 0.24){
          const warm = style === 'neon' ? 0x59e0c0 : 0xffc07a;
          /* 店面：黑框 + 暖光橱窗 + 竖棂 + 柜台剪影 + 雨棚 + 店招 */
          put(0.96, 1.30, 0.055, 0x15171d, 'rough', fx + d.nx * 0.035, 1.00, fz + d.nz * 0.035, d.ry);
          put(0.80, 0.94, 0.020, warm, 'emit', fx + d.nx * 0.075, 0.96, fz + d.nz * 0.075, d.ry);
          put(0.14, 0.90, 0.030, 0x2a1c14, 'rough', fx + d.nx * 0.095 + ox * -0.20, 0.80, fz + d.nz * 0.095 + oz * -0.20, d.ry);
          put(0.16, 0.24, 0.040, 0x3a2a1a, 'rough', fx + d.nx * 0.095 + ox * 0.25, 0.62, fz + d.nz * 0.095 + oz * 0.25, d.ry);
          for (const t0 of [-0.22, 0.22]){
            put(0.035, 1.24, 0.035, C.metalD, 'metal', fx + d.nx * 0.085 + ox * t0, 1.00, fz + d.nz * 0.085 + oz * t0, d.ry);
          }
          put(0.86, 0.045, 0.045, C.metalD, 'metal', fx + d.nx * 0.085, 1.45, fz + d.nz * 0.085, d.ry);
          put(0.98, 0.06, 0.10, C.metalD, 'metal', fx + d.nx * 0.06, 1.62, fz + d.nz * 0.06, d.ry);
          put(0.98, 0.06, 0.10, C.metalD, 'metal', fx + d.nx * 0.06, 0.34, fz + d.nz * 0.06, d.ry);
          /* 雨棚：四条斜板，交替色，能看出是布棚 */
          const ovKey = { ov: 'awning', tile: t };
          b.beginObj(ovKey);
          for (let k = 0; k < 4; k++){
            const col = k % 2 ? (style === 'neon' ? 0x2a2438 : 0x6a3a34) : (style === 'neon' ? 0x59e0c0 : 0xa89468);
            put(0.245, 0.055, 0.54, col, 'cloth',
              fx + d.nx * 0.29 + ox * (-0.36 + k * 0.24), 1.63, fz + d.nz * 0.29 + oz * (-0.36 + k * 0.24),
              d.ry, 0.20);
          }
          put(0.98, 0.035, 0.035, C.metalD, 'metal', fx + d.nx * 0.30, 1.78, fz + d.nz * 0.30, d.ry);
          put(0.035, 0.40, 0.035, C.metalD, 'metal', fx + d.nx * 0.44 + ox * -0.40, 1.56, fz + d.nz * 0.44 + oz * -0.40, d.ry);
          put(0.035, 0.40, 0.035, C.metalD, 'metal', fx + d.nx * 0.44 + ox * 0.40, 1.56, fz + d.nz * 0.44 + oz * 0.40, d.ry);
          b.beginObj(t);
          FACADE_OVERHANGS.push({ key: ovKey, tile: t, x: fx + d.nx * 0.30, z: fz + d.nz * 0.30, y: 1.60, hw: 0.72, hd: 0.55, hidden: false });
          sign(style === 'neon' ? 0 : 4, fx + d.nx * 0.065, 1.95, fz + d.nz * 0.065, d.ry, 0.94, 0.38);
          if (style === 'neon'){
            put(0.92, 0.028, 0.030, C.neonTeal, 'emit', fx + d.nx * 0.10, 1.48, fz + d.nz * 0.10, d.ry);
            put(0.028, 1.24, 0.030, C.neonPink, 'emit', fx + d.nx * 0.10 + ox * 0.47, 1.00, fz + d.nz * 0.10 + oz * 0.47, d.ry);
            put(0.028, 1.24, 0.030, C.neonPink, 'emit', fx + d.nx * 0.10 + ox * -0.47, 1.00, fz + d.nz * 0.10 + oz * -0.47, d.ry);
          }
          facadeStats.signs++;
          facadeStats.awnings++;
          facadeStats.count++;
        }

        /* 屋顶/阳台晾衣绳 */
        if (r >= 0.212 && r < 0.232){
          put(0.86, 0.014, 0.014, 0xc8b89a, 'rough', fx + d.nx * 0.26, 2.18, fz + d.nz * 0.26, d.ry);
          for (let k = 0; k < 3; k++){
            const col = [C.cloth, C.clothR, C.cream][k % 3];
            put(0.16, 0.26, 0.010, col, 'rough',
              fx + d.nx * 0.26 + ox * (-0.28 + k * 0.28), 2.04, fz + d.nz * 0.26 + oz * (-0.28 + k * 0.28), d.ry);
          }
          facadeStats.clothes++;
          facadeStats.count++;
        }
      }
      b.endObj();
    }
    b.origin(0, 0, 0);
    const group = b.finish('facade');
    group.traverse(o => {
      if (o.isMesh){
        // 只让结构件投影，避免霓虹贴片和玻璃遮住天光。
        o.castShadow = /:(rough|wood|metal|cloth)$/.test(o.name);
        o.receiveShadow = true;
        if (o.name.indexOf(':sign') >= 0) o.renderOrder = 2;
        if (o.name.indexOf(':emit') >= 0) o.renderOrder = 2;
      }
    });
    facadeGroup = group;
    return group;
  }

  /* 稳定的彩色布条：避免每帧 Math.random */
  function k3hashC(a, b){
    const cols = [0x6a5a62, 0x80453e, 0x3f5a7a, 0xa89468, 0x4a6c36, 0x8a4f34];
    return cols[(hash(a, b) * cols.length) | 0];
  }

  /* =========================================================
     雨雪外观：湿地反光 / 地面积雪 / 屋顶薄雪
     ========================================================= */
  function makeSnowTex(){
    if (snowTex) return snowTex;
    const S = 64;
    const c = canvas3(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    /* 斑驳的薄雪：不是一整张白纸，而是许多软边雪团 + 露出的深色缝隙 */
    for (let i = 0; i < 26; i++){
      const x = hash(i, 1) * S, y = hash(i, 2) * S;
      const r = 5 + hash(i, 3) * 15;
      const a = 0.18 + hash(i, 4) * 0.30;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0.00, 'rgba(214,228,242,' + a + ')');
      gr.addColorStop(0.62, 'rgba(188,208,228,' + (a * 0.72) + ')');
      gr.addColorStop(1.00, 'rgba(180,202,224,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    /* 被风刮开/踩掉的缝隙 */
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 14; i++){
      const x = hash(i, 8) * S, y = hash(i, 9) * S;
      const r = 3 + hash(i, 10) * 7;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,' + (0.18 + hash(i, 11) * 0.22) + ')');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    /* 边缘软掉，平铺时不会出现硬方块 */
    const grad = g.createRadialGradient(S / 2, S / 2, S * 0.18, S / 2, S / 2, S * 0.52);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,.55)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = grad; g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'source-over';
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    snowTex = t;
    return t;
  }

  function buildSnow(tiles){
    /* 地面薄雪：只铺在露天格子，室内保持透明 */
    const SX = 2, SY = 2;
    const c = inkCanvas(LW * SX,LH * SY);
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    const grid = MAP[0].grid;
    for (let y = 0; y < LH; y++){
      for (let x = 0; x < LW; x++){
        const ch = (grid[y] || [])[x];
        if (!OUTDOOR.has(ch)) continue;
        const r = hash(x * 7 + 3, y * 11 + 5);
        if (r < 0.26) continue;
        const px = x * SX, py = y * SY;
        g.fillStyle = 'rgba(159,180,204,' + (0.18 + r * 0.24) + ')';
        g.fillRect(px, py, SX, SY);
        if (r > 0.55){
          g.fillStyle = 'rgba(196,211,230,' + (0.10 + r * 0.12) + ')';
          g.fillRect(px - SX * 0.5, py + SY * 0.2, SX * 2, SY * 0.6);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0, depthWrite: false,
      toneMapped: false, side: THREE.DoubleSide
    });
    snowGround = new THREE.Mesh(new THREE.PlaneGeometry(LW, LH), mat);
    snowGround.name = 'w3:snowGround';
    snowGround.rotation.x = -Math.PI / 2;
    snowGround.position.set(LW / 2, 0.0065, LH / 2);
    snowGround.renderOrder = 1;
    snowGround.visible = false;

    /* 屋顶薄雪：每格墙顶一张软边白片，一个 InstancedMesh */
    const roofMat = new THREE.MeshBasicMaterial({
      map: makeSnowTex(), color: 0x9fb4cc, transparent: true, opacity: 0,
      depthWrite: false, toneMapped: false, side: THREE.DoubleSide
    });
    const roof = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), roofMat, tiles.length);
    roof.name = 'w3:snowRoof';
    roof.frustumCulled = false;
    roof.visible = false;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    for (let i = 0; i < tiles.length; i++){
      const t = tiles[i];
      t.snowIdx = i;
      const x=t.x+.5,z=t.y+.5;
      p.set(x,roofTop(x,z)+.008,z);
      e.set(-Math.PI / 2, hash(t.x, t.y) * Math.PI, 0);
      q.setFromEuler(e);
      s.set(0.94 + hash(t.x + 3, t.y) * 0.12, 0.94 + hash(t.x, t.y + 4) * 0.12, 1);
      m.compose(p, q, s);
      roof.setMatrixAt(i, m);
    }
    roof.instanceMatrix.needsUpdate = true;
    snowRoof = roof;
    if (scene){
      scene.add(snowGround);
      if (citySet && citySet.group) citySet.group.add(roof);
      else scene.add(roof);
    }
    return { ground: snowGround, roof: roof };
  }

  function hideRoofSnow(t){
    if (!snowRoof || !t || t.snowIdx === undefined) return;
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    snowRoof.setMatrixAt(t.snowIdx, m);
    snowRoof.instanceMatrix.needsUpdate = true;
  }

  function updateWeather(dt){
    const lamps=window.DAY3?.view.lamps??1;
    if(windowMat)windowMat.color.setRGB(.37+.7*lamps,.54+.50*lamps,.82+.20*lamps);
    if(windowSets?.sil)windowSets.sil.material.opacity=.12+.6*lamps;
    let w = null;
    try { w = (typeof G !== 'undefined' && G.weather) || null; } catch (e){}
    const wet = w ? Math.max(0, Math.min(1, Number(w.wetness) || 0)) : 0;
    const snow = w ? Math.max(0, Math.min(1, (w.snowCover !== undefined ? Number(w.snowCover) : (Number(w.snow) || 0) * 0.5))) : 0;
    const speed = w && w.windSpeed ? Number(w.windSpeed) : 0;

    if (wetNormal){
      const k = 0.55 + wet * 1.15 + Math.min(0.6, speed * 0.05);
      wetNormal.offset.set(wetT * 0.028 * k, wetT * 0.021 * k);
    }
    if (Math.abs(wet - lastWetV) < 0.004 && Math.abs(snow - lastSnowV) < 0.004) return;
    lastWetV = wet; lastSnowV = snow;

    if (wetMesh && wetMat){
      wetMesh.visible = wet > 0.10 && snow < 0.55;
      wetMat.opacity = (.26 + .42 * wet)*THREE.MathUtils.smoothstep(wet,.10,.36);
      wetMat.roughness = .34-.23*wet+.18*snow;
    }
    if (groundMesh && groundMesh.material){
      const mat = groundMesh.material;
      mat.roughness = snow > 0.12 ? 0.90 : (0.78 - 0.42 * wet);
      mat.metalness = snow > 0.12 ? 0.02 : (0.05 + 0.18 * wet);
      const k = 0.80 + 0.06 * snow - 0.04 * wet;
      mat.color.setRGB(k, k, k * (1 + wet * 0.02));
    }
    if (snowGround){
      snowGround.visible = snow > 0.015;
      snowGround.material.opacity = Math.min(0.40, snow * 0.42);
    }
    if (snowRoof){
      snowRoof.visible = snow > 0.015;
      snowRoof.material.opacity = Math.min(0.42, snow * 0.45);
    }
  }

  function updateFacadeOccluders(){
    if (!FACADE_OVERHANGS.length || !facadeGroup) return;
    if (typeof P3 === 'undefined' || !P3.hideRange) return;
    let cam = null;
    try { cam = (typeof R3 !== 'undefined' && R3.camera) ? R3.camera.position : null; } catch (e){}
    if (!cam) return;
    for (let i = 0; i < FACADE_OVERHANGS.length; i++){
      const it = FACADE_OVERHANGS[i];
      if (it.tile && it.tile.dead){
        /* 整格墙已经被打穿并隐藏，不能单独把雨棚恢复出来，否则会悬空 */
        it.hidden = false;
        continue;
      }
      const dx = Math.abs(cam.x - it.x), dz = Math.abs(cam.z - it.z);
      const inXZ = dx < it.hw + 0.35 && dz < it.hd + 0.35;
      /* 镜头在雨棚/阳台下方 0.65m 内：临时藏掉这一件 */
      const under = cam.y < it.y + 0.65 && cam.y > it.y - 1.7;
      const near = inXZ && under;
      if (near && !it.hidden){
        if (P3.hideRange(facadeGroup, it.key)) it.hidden = true;
      } else if (!near && it.hidden){
        const far = cam.y > it.y + 0.95 || dx > it.hw + 0.85 || dz > it.hd + 0.85;
        if (far && P3.showRange && P3.showRange(facadeGroup, it.key)) it.hidden = false;
      }
    }
  }

  /* =========================================================
     爆炸对墙/窗/屋顶的损伤
     ========================================================= */
  function darkenTile(t, k){
    if (!t || !t.mesh || !t.col || t.dead) return;
    const nd = Math.min(t.dark === undefined ? 1 : t.dark, k);
    t.dark = nd;
    _wc.copy(t.col).multiplyScalar(nd);
    t.mesh.setColorAt(t.slot, _wc);
    if (t.mesh.instanceColor) t.mesh.instanceColor.needsUpdate = true;
  }

  function hMeters(R){
    if (!(Number(R) > 0)) return 1.6;
    return Number(R) > 12 ? Number(R) / 40 : Number(R);
  }

  function damageWallsNear(x, z, R, power){
    const all = wallTiles.concat(houseWallTiles);
    const grid = MAP[0].grid;
    const dirs = [
      { nx: 0, nz: 1, ry: 0 }, { nx: 0, nz: -1, ry: Math.PI },
      { nx: 1, nz: 0, ry: Math.PI / 2 }, { nx: -1, nz: 0, ry: -Math.PI / 2 }
    ];
    let n = 0;
    for (let i = 0; i < all.length && n < 10; i++){
      const t = all[i];
      if (t.dead) continue;
      const cx = t.x + 0.5, cz = t.y + 0.5;
      const dist = Math.hypot(cx - x, cz - z);
      if (dist > R * 1.35 + 0.5) continue;
      let best = null, bd = -2;
      for (let d = 0; d < 4; d++){
        const dd = dirs[d];
        const nch = (grid[t.y + dd.nz] || [])[t.x + dd.nx];
        if (!OUTDOOR.has(nch)) continue;
        const dot = ((x - cx) * dd.nx + (z - cz) * dd.nz) / Math.max(0.01, dist);
        if (dot > bd){ bd = dot; best = dd; }
      }
      if (!best) continue;
      const fx = cx + best.nx * 0.512, fz = cz + best.nz * 0.512;
      const rad = 0.9 + hash(t.x, t.y) * 0.75;
      if (typeof P3 !== 'undefined' && P3.wallDecal){
        const slot = P3.wallDecal(fx, 1.18 + hash(t.x + 2, t.y) * 1.05, fz, best.ry, rad, power);
        if (slot !== undefined && slot >= 0){
          if (!t.decals) t.decals = [];
          t.decals.push(slot);
        }
      }
      darkenTile(t, 0.62 + hash(t.x, t.y + 3) * 0.18);
      n++;
      wallDamageCount++;
    }
    /* 墙皮/砖块碎片：在爆点附近的地面飞出来 */
    if (typeof P3 !== 'undefined' && P3.emitBits){
      P3.emitBits(x, 0.6, z, 8 + Math.round(Math.min(8, R * 2)), {
        colors: [0x9a8a76, 0x8e5a48, 0x6a3f32, 0x5e5c56, 0xaaa69a],
        speed: 2.2 + power * 0.9, up: 2.6 + power * 1.1, size: 0.085
      });
    }
  }

  function shatterWindow(it, power, hideOnly){
    if (!it || it.shattered || !windowSets) return;
    it.shattered = true;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    windowSets.base.setMatrixAt(it.idx, zero);
    windowSets.base.instanceMatrix.needsUpdate = true;
    if (windowSets.sil && it.silIdx >= 0){
      windowSets.sil.setMatrixAt(it.silIdx, zero);
      windowSets.sil.instanceMatrix.needsUpdate = true;
    }
    if (!hideOnly){
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      e.set(0, it.d.ry, 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(it.wx + it.nx * 0.006, it.wy, it.wz + it.nz * 0.006), q, new THREE.Vector3(1, 1, 1));
      windowSets.broken.setMatrixAt(it.idx, m);
      windowSets.broken.visible = true;
      windowSets.broken.instanceMatrix.needsUpdate = true;
    }
    if (typeof P3 !== 'undefined' && P3.emitGlass){
      P3.emitGlass(it.wx, it.wy, it.wz, it.nx, it.nz, 6 + Math.round(power * 3), power);
    }
    windowShatterCount++;
  }

  function shatterWindowsAtTile(t){
    if (!windowSets) return;
    for (let i = 0; i < windowSets.items.length; i++){
      const it = windowSets.items[i];
      if (it.x !== t.x || it.y !== t.y) continue;
      // 爆炸可能先于墙体同步震碎玻璃。墙消失时清掉破窗层，避免重复生成碎片。
      if (it.shattered){
        windowSets.broken.setMatrixAt(it.idx, new THREE.Matrix4().makeScale(0, 0, 0));
        windowSets.broken.instanceMatrix.needsUpdate = true;
      } else {
        shatterWindow(it, 1.0, true);
      }
    }
  }

  function shatterWindowsNear(x, z, R, power){
    if (!windowSets) return;
    let n = 0;
    for (let i = 0; i < windowSets.items.length && n < 26; i++){
      const it = windowSets.items[i];
      if (it.shattered) continue;
      const d = Math.hypot(it.wx - x, it.wz - z);
      if (d > R * 1.25 + 0.4) continue;
      const dot = ((x - it.wx) * it.nx + (z - it.wz) * it.nz) / Math.max(0.01, d);
      if (dot < -0.25) continue;
      shatterWindow(it, power * (1 - Math.min(0.7, d / Math.max(0.1, R * 1.25 + 0.4))));
      n++;
    }
  }

  function processBlasts(){
    let list = null;
    try { list = (typeof G !== 'undefined' && G.blasts) || null; } catch (e){}
    if (!list || !list.length) return;
    let maxT = lastBlastT;
    for (let i = 0; i < list.length; i++){
      const b = list[i];
      if (!b) continue;
      const key = (b.id !== undefined && b.id !== null) ? ('i' + b.id) : b;
      if (BLAST_SEEN.has(key)) continue;
      BLAST_SEEN.add(key);
      if (b.t !== undefined) maxT = Math.max(maxT, b.t);
      if (b.floor !== undefined && b.floor !== 0) continue;
      const x = (Number(b.x) || 0) / 40;
      const z = (Number(b.y) || 0) / 40;
      const R = hMeters(b.R);
      const power = Number(b.power) || 1;
      damageWallsNear(x, z, R, power);
      shatterWindowsNear(x, z, R, power);
      if (typeof P3 !== 'undefined' && P3.groundDecal) P3.groundDecal(x, z, Math.max(0.8, R), 0xffffff);
    }
    if (BLAST_SEEN.size > 160) BLAST_SEEN = new Set();
    if (maxT > lastBlastT) lastBlastT = maxT;
  }

  function onWallBroken(t, mesh){
    if (!t) return;
    wallHoleCount++;
    const cx = t.x + 0.5, cz = t.y + 0.5;
    if (typeof P3 !== 'undefined' && P3.emitBits){
      P3.emitBits(cx, 1.0, cz, 9, {
        colors: [0x9a8a76, 0x8e5a48, 0x6a3f32, 0x5e5c56, 0xaaa69a, 0x3a2d24],
        speed: 2.6, up: 3.0, size: 0.10
      });
      if (P3.groundDecal) P3.groundDecal(cx, cz, 1.0, 0xffffff);
    }
    /* 这一格的立面小件和墙上的焦痕一起藏掉，别让招牌/藤蔓悬空 */
    try {
      if (facadeGroup && typeof P3 !== 'undefined' && P3.hideRange) P3.hideRange(facadeGroup, t);
      if (t.decals && typeof P3 !== 'undefined' && P3.hideDecal){
        for (let i = 0; i < t.decals.length; i++) P3.hideDecal(t.decals[i]);
      }
    } catch (e){}
    try { shatterWindowsAtTile(t); } catch (e){}
    hideRoofSnow(t);
    /* 不在最近爆点里的墙（老鼠挖穿等）：也震碎附近窗户 */
    let recent = false;
    try { recent = lastBlastT > 0 && (typeof G !== 'undefined' && G.t - lastBlastT < 2.0); } catch (e){}
    if (!recent){
      if (windowSets) shatterWindowsNear(cx, cz, 2.2, 0.8);
      if (typeof P3 !== 'undefined' && P3.emitGlass){
        P3.emitGlass(cx, 1.5, cz, 0, 1, 4, 0.7);
      }
    }
  }

  /* ---------- 阁楼 ---------- */
  function drawAtticCanvas(grid){
    const w = HOUSE.iw + 1, h = TERRACE.r1 + 1 - HOUSE.dy;
    const c = inkCanvas(w * 32,h * 32);
    const g = c.getContext('2d');
    for (let y = 0; y < h; y++){
      for (let x = 0; x < w; x++){
        const gx = HOUSE.dx + x, gy = HOUSE.dy + y;
        const ch = (grid[gy] || [])[gx] || '#';
        drawTile(g,ch,x*32,y*32,32,gx,gy);
      }
    }
    return c;
  }

  // 楼板两面、相机和碰撞使用同一组梯井和管道开口。
  function stairOpening(){
    const o=MAP[1].objs.find(o=>o.kind==='stairs');
    const gaps=MAP[1].objs.filter(p=>p.kind==='pipe').map(p=>[p.x+.048,p.y+.048,p.x+.952,p.y+.952]);
    if(o){
      const s=OldStairs.shape(o);
      gaps.push([s.x-s.width/2,s.z,s.x+s.width/2,s.z+s.run]);
    }
    return gaps;
  }
  function atticSurface(w,h,gaps){
    const pos=[],uv=[],idx=[],{dx,dy}=HOUSE;
    slabPanels3(dx,dy,dx+w,dy+h,gaps,(l,t,r,b)=>{
      const n=pos.length/3;
      for(const z of [t,b])for(const x of [l,r]){
        const u=x-dx,v=z-dy;
        pos.push(u-w/2,h/2-v,0);uv.push(u/w,1-v/h);
      }
      idx.push(n,n+2,n+1,n+1,n+2,n+3);
    });
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);geo.computeVertexNormals();
    return geo;
  }

  // 旧城各栋楼连续存在于街道场景中。只有封闭房间有顶，户外地块不参与。
  const roofHeight=new Float32Array(LW*LH);
  const slabs=api.slabs=[];
  const oldRoofs=api.oldRoofs=[];
  const roofCells=new Array(LW*LH);
  api.roofAt=(x,z)=>x>=0&&x<LW&&z>=0&&z<LH?roofCells[Math.floor(z)*LW+Math.floor(x)]:null;
  function registerRoof(b,y){
    const {x0,z0,x1,z1}=b;
    const r=ROOFS3.create(b,y,(x,z)=>x>=x0&&x<x1&&z>=z0&&z<z1?y:null,0);
    for(let j=z0;j<z1;j++)roofCells.fill(r,j*LW+x0,j*LW+x1);
    oldRoofs.push(r);
  }
  // 从临街实墙上选一处可站立的梯脚。梯顶、上楼提示和下楼落点共用这组坐标。
  function buildRoofAccess(){
    const boxes=[];
    function box(x,y,z,w,h,d,color){boxes.push({x,y,z,w,h,d,color});}
    for(const r of oldRoofs){
      const {x0,z0,x1,z1,shop}=r.b,y=r.base;
      const faces=[[0,1],[0,-1],[1,0],[-1,0]];
      search:for(const [dx,dz] of faces){
        const n=dx?z1-z0:x1-x0;
        for(let s=0;s<n-2;s++){
          const k=1+(s+3)%(n-2);
          const i=dx?(dx>0?x1-1:x0):x0+k,j=dz?(dz>0?z1-1:z0):z0+k;
          const ch=MAP[0].grid[j+dz]?.[i+dx];
          if(!isWallChar(MAP[0].grid[j][i])||!OUTDOOR.has(ch)||BLOCK.has(ch))continue;
          const x=i+.5,z=j+.5;
          if(r.items.some(o=>Math.hypot(o.x-x,o.z-z)<.95))continue;
          if(MAP[0].objs.some(o=>!o.broken&&i+dx>=o.x&&i+dx<o.x+(o.w||1)&&
              j+dz>=o.y&&j+dz<o.y+(o.h||1)))continue;
          r.ladder={x:x+dx,z:z+dz};
          ROOFS3.item(r,'hatch',x,z,.7,.7,y+.055);
          const section=CONTACT3.partition(i,j);
          const offset=(dx?section.w:section.d)*.5+.13;
          const rail=(u,v,h,w,d,t,col)=>box(x+dz*u+dx*v,h,z+dx*u+dz*v,dx?d:w,t,dx?w:d,col);
          for(const side of [-1,1]){
            rail(side*.285,offset,y/2+.24,.064,.084,y+.48,0xffbc24);
            rail(side*.285,offset/2,y+.45,.064,offset+.07,.072,0xffbc24);
            rail(side*.285,.03,y+.24,.064,.07,.48,0xffbc24);
          }
          const count=Math.ceil(y/.27);
          for(let a=1;a<=count;a++)rail(0,offset,y*a/count,.56,.085,.054,0xf5d165);
          rail(0,0,y+.025,.74,.78,.05,0x39444c);
          for(let a=-1;a<=1;a++)rail(0,a*.22,y+.055,.49,.065,.012,0xffbc24);
          break search;
        }
      }
      ROOFS3.furnish(r,r.b,box,shop?['fan','food']:['food','bell','fan']);
    }
    const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({roughness:.71}),boxes.length);
    const matrix=new THREE.Matrix4(),color=new THREE.Color();
    boxes.forEach(({x,y,z,w,h,d,color:c},i)=>{
      mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
      mesh.setColorAt(i,color.setHex(c).convertSRGBToLinear());
    });
    mesh.name='w3:roof-access';mesh.castShadow=mesh.receiveShadow=true;
    root.add(mesh);
  }
  function ceilingAt(x,z,level=0){
    if(level===1)return !BuildingDamage.floor(OldTownBuildings.home.id,1)?.exposed(x,z)&&x>=HOUSE.dx && x<HOUSE.dx+HOUSE.iw+1 &&
      z>=HOUSE.dy && z<HOUSE.dy+HOUSE.ih+1 ? FLOOR1_Y+ATTIC_H : Infinity;
    if(x<0 || z<0 || x>=LW || z>=LH)return Infinity;
    return roofHeight[Math.floor(z)*LW+Math.floor(x)]||Infinity;
  }
  api.ceilingAt=ceilingAt;

  // 只在建模时用于定位屋面上的设施。
  function roofTop(x,z){
    let y=WALL_H;
    for(const b of slabs){
      if(b.high>y && Math.abs(x-b.x)<=b.hw && Math.abs(z-b.z)<=b.hd)y=b.high;
    }
    return y;
  }

  let slabMesh,ceilingPanels;
  function mountSlabs(geo){
    const slab=new THREE.InstancedMesh(geo,roofMat,slabs.length);
    slab.name='w3:ceilings';
    slab.frustumCulled=false;slab.castShadow=slab.receiveShadow=true;
    const m=new THREE.Matrix4();
    slabs.forEach(({x,z,hw,hd,low,high},i)=>{
      m.makeScale(2*hw,high-low,2*hd).setPosition(x,(low+high)/2,z);
      slab.setMatrixAt(i,m);
    });
    slab.instanceMatrix.needsUpdate=true;
    root.add(slab);

    return slab;
  }

  // 支撑变化不重建整个老城。屋顶、阁楼木面和相机碰撞一起裁切，灯和梯井仍归原楼层。
  api.removeFloor=function(b,floor){
    if(!slabMesh||b.kind==='house'&&!floor.level)return;
    const home=b.kind==='house';
    const all=[],roof=[];
    for(const r of floor.sections){
      const gap=[r.x0,r.z0,r.x1,r.z1];
      all.push(gap);
      if(r.bay)roof.push(gap);
      for(let j=r.z0;j<r.z1;j++)roofHeight.fill(0,j*LW+r.x0,j*LW+r.x1);
    }
    let next=trimSlabs3(slabs,all,s=>!home||s.low<FLOOR1_Y);
    if(home){
      if(roof.length)next=trimSlabs3(next,roof,s=>s.low>=FLOOR1_Y);
      atticFloor.geometry.dispose();
      atticFloor.geometry=atticSurface(HOUSE.iw+1,TERRACE.r1+1-HOUSE.dy,stairOpening().concat(all));
    }
    slabs.splice(0,slabs.length,...next);
    const geo=slabMesh.geometry;
    slabMesh.removeFromParent();
    slabMesh.dispose();
    slabMesh=mountSlabs(geo);
    const hidden=new THREE.Matrix4().makeScale(0,0,0);
    ceilingPanels.lightBars.forEach((light,i)=>{
      if(light.disabled)return;
      if(light.legacyFloor?floor.exposed(light.x,light.z):floor.lost(light.x,light.z)){
        light.disabled=true;
        ceilingPanels.setMatrixAt(i,hidden);
      }
    });
    ceilingPanels.instanceMatrix.needsUpdate=true;
  };

  function buildRoofs(gaps){
    const lights=[];
    const {dx,dy,iw,ih}=HOUSE;
    roofHeight.fill(0);
    function box(l,t,r,b,lo,hi){
      slabs.push(slabBox3(l,t,r,b,lo,hi));
    }
    function cover(l,t,r,b,y,top,openings=[]){
      for(let row=t;row<b;row++)roofHeight.fill(y,row*LW+l,row*LW+r);
      slabPanels3(l,t,r,b,openings,(x,z,u,v)=>box(x,z,u,v,y,top));
    }
    // 楼板侧边封住墙顶与楼上地板间的半米高差，顶面和阁楼木地板错开。
    // 楼板与二楼地面一起延伸到露台外沿，阁楼屋顶仍止于外墙。
    cover(dx,dy,dx+iw+1,TERRACE.r1+1,WALL_H,FLOOR1_Y-.003,gaps);
    const top=FLOOR1_Y+ATTIC_H;
    box(dx,dy,dx+iw+1,dy+ih+1,top,top+.13);
    registerRoof(OldTownBuildings.home,top+.13);
    for(const lot of [...RESIDENCES,...SUPERMARKETS]){
      const {bx0,by0,bx1,by1}=lot;
      cover(bx0,by0,bx1+1,by1+1,WALL_H,WALL_H+.13);
      registerRoof(CITY3D.getBuilding(lot.buildingId),WALL_H+.13);
    }

    // 商场的整层挑高，夹层上方保留抬头和转动镜头所需的净空。
    for(const mall of OldTownBuildings.buildings){
      if(mall.kind!=='mall')continue;
      const {x0:l,x1:r,z0:t,z1:b}=mall;
      const y=4.42;
      cover(l,t,r,b,y,y+.14);
      registerRoof(mall,y+.14);
      for(const z of [t,b-1])box(l,z,r,z+1,WALL_H,y);
      for(const x of [l,r-1])box(x,t+1,x+1,b-1,WALL_H,y);
      for(let x=l+3;x<r-1;x+=5)for(const z of [t+3,b-3])lights.push([x,y,z,1.8]);
    }
    for(const m of SUPERMARKETS)for(let x=m.bx0+3;x<m.bx1;x+=4)
      for(let z=m.by0+2;z<m.by1;z+=4)lights.push([x,WALL_H,z,1.5]);
    for(const h of RESIDENCES)lights.push([(h.ix0+h.ix1+1)/2,WALL_H,h.iy1-1,.85]);
    for(const x of [dx+6,dx+19])for(const z of [dy+4.5,dy+12])
      for(const y of [WALL_H,top])lights.push([x,y,z,1.04]);

    const geo=new THREE.BoxGeometry(),normal=geo.attributes.normal;
    const colors=[],color=new THREE.Color();
    for(let i=0;i<normal.count;i++){
      const y=normal.getY(i);
      color.setHex(y<-.5?0xeee7db:y>.5?0x837e79:0xb6ab9c).convertSRGBToLinear();
      colors.push(color.r,color.g,color.b);
    }
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    slabMesh=mountSlabs(geo);
    const m=new THREE.Matrix4();
    // 使用同一张实例表生成灯罩与下表面光源，避免家具或角色代替顶灯。
    const panels=new THREE.InstancedMesh(new THREE.BoxGeometry(),ceilingLightMat,lights.length);
    ceilingPanels=panels;
    panels.name='w3:ceiling-lights';panels.frustumCulled=false;
    lights.forEach(([x,y,z,w],i)=>{
      panels.setMatrixAt(i,m.makeScale(w,.036,.29).setPosition(x,y-.017,z));
      const drop=y===top?ATTIC_H:y;
      const light=LIGHT3.bar(panels,x,y-.055,z,w,0,1.48,null,null,drop+.34);
      light.legacyFloor=y===top?1:0;
    });
    panels.instanceMatrix.needsUpdate=true;
    root.add(panels);
  }

  function buildAttic(gaps){
    const group = new THREE.Group();
    const baseY = FLOOR1_Y;

    const w = HOUSE.iw + 1, h = TERRACE.r1 + 1 - HOUSE.dy;
    const grid=floorGrid(1),c=drawAtticCanvas(grid);
    if (atticTex) atticTex.dispose();
    atticTex = new THREE.CanvasTexture(c);
    atticTex.encoding = THREE.sRGBEncoding;
    atticTex.anisotropy = 8;
    const floor = new THREE.Mesh(
      atticSurface(w,h,gaps),
      new THREE.MeshStandardMaterial({ map: atticTex, roughness: 0.82, metalness: 0.02 })
    );
    window.SURFACE3?.ground(floor.material,grid,HOUSE.dx,HOUSE.dy,w,h);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(HOUSE.dx + w / 2, baseY, HOUSE.dy + h / 2);
    floor.receiveShadow = true;
    group.add(floor);
    atticFloor = floor;

    const tiles = collectWalls(MAP[1].grid, (x, y) =>
      x >= HOUSE.dx && x < HOUSE.dx + w && y >= HOUSE.dy && y < HOUSE.dy + h);
    atticTiles = tiles;
    if (tiles.length){
      atticWallMesh = buildWallInstances(tiles, baseY, ATTIC_H, atticMat);
      group.add(atticWallMesh);
    }
    attic = group;
    // 木梯井从下往上也应能看到阁楼，不能随脚下楼层切掉整个上层。
    scene.add(attic);
  }

  /* ---------- 构建入口 ---------- */
  api.build = function(sc){
    scene = sc;
    api.rebuild();
  };

  api.rebuild = function(){
    if (!scene) return;
    api.dispose();
    root = new THREE.Group();

    if (!wallMat){
      /* 平涂墙：低多边形风格里，纹理墙很容易看成木箱；
         颜色变化交给逐实例 color，反而更干净 */
      wallMat = new THREE.MeshStandardMaterial({
        map: TX3.tiled('stucco', 1, 1),
        color: 0xcbbba8,
        roughness: 0.93,
        metalness: 0.0
      });
    }
    if (!roofMat){
      roofMat = new THREE.MeshStandardMaterial({
        vertexColors:true, roughness:.96, metalness:0
      });
      ceilingLightMat=new THREE.MeshBasicMaterial({color:0xffe4ba,toneMapped:false});
    }

    if(!houseMat){
      houseMat=new THREE.MeshStandardMaterial({color:0xd3c7ad,roughness:.88});
      atticMat=new THREE.MeshStandardMaterial({color:0xbbab91,roughness:.91});
      window.SURFACE3?.apply(houseMat,'interior');
      window.SURFACE3?.apply(atticMat,'loftWall');
    }
    const grid=floorGrid(0);
    window.SURFACE3?.apply(wallMat,'plaster');
    window.SURFACE3?.apply(roofMat,'plaster');
    drawGroundCanvas(grid);
    if (groundTex) groundTex.dispose();
    groundTex = new THREE.CanvasTexture(groundCanvas);
    groundTex.encoding = THREE.sRGBEncoding;
    groundTex.anisotropy = 8;


    groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(LW, LH),
      new THREE.MeshStandardMaterial({
        map: groundTex,
        /* 地面整体带一点湿光：月光在沥青上拉出宽反光，才像下过雨 */
        roughness: 0.62,
        metalness: 0.10,
        color: 0xc0c0c4
      })
    );
    window.SURFACE3?.ground(groundMesh.material,grid,0,0,LW,LH);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(LW / 2, 0, LH / 2);
    groundMesh.receiveShadow = true;
    root.add(groundMesh);

    /* 湿地面：水坑贴片叠在沥青上，整个重建只做一次 */
    try { buildWet(); } catch (e) {}

    const allWalls = collectWalls(MAP[0].grid);
    const inHouse = t => t.x >= HOUSE.dx && t.x <= HOUSE.dx + HOUSE.iw &&
                         t.y >= HOUSE.dy && t.y <= HOUSE.dy + 17;
    wallTiles = allWalls.filter(t => !inHouse(t));
    houseWallTiles = allWalls.filter(t => inHouse(t));
    computeBlockStyles();
    applyStyles(wallTiles);
    applyStyles(houseWallTiles);
    lastBlastT = 0;
    BLAST_SEEN = new Set();
    wallDamageCount = 0; wallHoleCount = 0; windowShatterCount = 0;
    lastWetV = -1; lastSnowV = -1;

    const baseMat = new THREE.MeshStandardMaterial({ color: 0x513827, roughness: 0.68 });

    window.SURFACE3?.apply(baseMat,'wood');
    function makeWallSet(tiles){
      const grp = new THREE.Group();
      const wall = buildWallInstances(tiles,0,WALL_H,tiles===houseWallTiles?houseMat:wallMat);
      grp.add(wall);

      const bgeo = tiles===houseWallTiles?houseTrim():new THREE.BoxGeometry(1, .097, 1);
      const base = new THREE.InstancedMesh(bgeo, baseMat, tiles.length);
      base.frustumCulled = false;
      base.receiveShadow = true;
      const m = new THREE.Matrix4();
      for (let i = 0; i < tiles.length; i++){
        const t = tiles[i];
        m.makeScale(t.w+.017,1,t.d+.017).setPosition(t.x+.5,.0485,t.y+.5);
        base.setMatrixAt(i, m);
      }
      base.instanceMatrix.needsUpdate = true;
      grp.add(base);

      return { group:grp,wall,base };
    }

    citySet = makeWallSet(wallTiles);
    wallMesh = citySet.wall;
    root.add(citySet.group);

    houseSet = makeWallSet(houseWallTiles);
    houseWallMesh = houseSet.wall;
    houseBaseMesh = houseSet.base;
    root.add(houseSet.group);

    /* 外立面窗 */
    windowSets = buildWindows();
    windowMesh = windowSets ? windowSets.base : null;
    if (windowSets){
      citySet.group.add(windowSets.base);
      if (windowSets.sil) citySet.group.add(windowSets.sil);
      citySet.group.add(windowSets.broken);
    }

    const gaps=stairOpening();
    buildRoofs(gaps);

    /* 街区立面细节：全部按材质通道合并，只多 3 个 draw call */
    try {
      const fac = buildFacades(wallTiles);
      if (fac) citySet.group.add(fac);
    } catch (e){ console.warn('W3 立面细节构建失败', e); }

    buildRoofAccess();

    /* 雨雪：地面薄雪 + 屋顶薄雪 */
    try {
      buildSnow(wallTiles.concat(houseWallTiles));
    } catch (e){ console.warn('W3 积雪构建失败', e); }

    scene.add(root);
    buildAttic(gaps);
    lastSyncT = -1;
  };

  api.dispose = function(){
    slabMesh=ceilingPanels=null;
    slabs.length=0;oldRoofs.length=0;roofCells.fill(null);
    roofHeight.fill(0);
    if (root && scene){
      scene.remove(root);
      root.traverse(o => {
        if (o.isInstancedMesh){
          o.geometry.dispose();
          o.dispose();
        } else if (o.isMesh){
          if (o.geometry) o.geometry.dispose();
        }
      });
    }
    root = null;
    if (attic && scene){
      scene.remove(attic);
      attic.traverse(o => {
        if (o.isInstancedMesh){ o.geometry.dispose(); o.dispose(); }
        else if (o.isMesh && o.geometry) o.geometry.dispose();
      });
    }
    attic = null;
    if (snowGround){
      if (snowGround.parent) snowGround.parent.remove(snowGround);
      if (snowGround.geometry) snowGround.geometry.dispose();
      if (snowGround.material) snowGround.material.dispose();
      snowGround = null;
    }
    snowRoof = null;
    groundMesh?.material.dispose();
    atticFloor?.material.dispose();
    houseBaseMesh?.material.dispose();
    if (groundTex){ groundTex.dispose(); groundTex = null; }
    if (atticTex){ atticTex.dispose(); atticTex = null; }
    wetMesh = null;
    puddles.clear();
    windowSets = null; facadeGroup = null; FACADE_OVERHANGS = [];
    /* 材质留活：重建时复用，避免每次重建都重编译 shader。
       几何由 root.traverse 释放，这里只断引用。 */
    wallMesh = windowMesh = atticWallMesh = atticFloor = groundMesh = null;
    houseWallMesh = houseBaseMesh = houseSet = citySet = null;
    wallTiles = []; atticTiles = [];
  };

  /* ---------- 每帧同步：打穿的墙 ---------- */
  api.sync = function(now){
    /* 湿地面/雨雪外观：逐帧都走，不受墙体同步节流影响 */
    try {
      const nw = (typeof performance !== 'undefined' && performance.now) ? performance.now() * 0.001 : 0;
      const d = (lastWetNow > 0 && nw > lastWetNow) ? Math.min(0.1, nw - lastWetNow) : 0.016;
      lastWetNow = nw;
      updateWet(d);
      updateWeather(d);
      updateFacadeOccluders();
    } catch (e) {}
    /* 爆点：墙皮焦黑、窗玻璃碎裂。每帧检查一次，按 t 去重 */
    try { processBlasts(); } catch (e) {}
    if (!wallMesh && !atticWallMesh) return;
    const t = now === undefined ? (typeof G !== 'undefined' ? G.t : 0) : now;
    if (lastSyncT >= 0 && t - lastSyncT < 0.18) return;
    lastSyncT = t;

    const g0 = MAP[0].grid;
    const syncSet = (tiles, mesh) => {
      if (!mesh) return;
      for (let i = 0; i < tiles.length; i++){
        const wl = tiles[i];
        if (wl.dead) continue;
        const ch = (g0[wl.y] || [])[wl.x];
        if (isWallChar(ch)) continue;
        wl.dead = true;
        hideWall(mesh, tiles, i);
        const set=mesh===houseWallMesh?houseSet:citySet;
        if(set)hideWall(set.base,tiles,i);
        window.SURFACE3?.update(groundMesh.material,wl.x,wl.y,'x');
        try { onWallBroken(wl, mesh); } catch (e){}
        const g = groundCtx;
        if (g){
          drawTile(g, 'x', wl.x * GS, wl.y * GS, GS, wl.x, wl.y);
          groundTex.needsUpdate = true;
        }
      }
    };
    syncSet(wallTiles, wallMesh);
    syncSet(houseWallTiles, houseWallMesh);

    if (atticWallMesh){
      const g1 = MAP[1].grid;
      for (let i = 0; i < atticTiles.length; i++){
        const wl = atticTiles[i];
        if (wl.dead) continue;
        const ch = (g1[wl.y] || [])[wl.x];
        if (isWallChar(ch)) continue;
        wl.dead = true;
        hideWall(atticWallMesh, atticTiles, i);
        const u=wl.x-HOUSE.dx,v=wl.y-HOUSE.dy;
        drawTile(atticTex.image.getContext('2d'),'x',u*32,v*32,32,wl.x,wl.y);
        atticTex.needsUpdate=true;
        window.SURFACE3?.update(atticFloor.material,wl.x,wl.y,'x');
      }
    }
  };

  api.invalidateWalls=function(){ lastSyncT=-1; };

  /* 进入新城建筑时，旧城整块（含阁楼）一起隐藏，把绘制预算留给室内 */
  api.setVisible = function(v){
    if (root) root.visible = !!v;
    if (attic) attic.visible = !!v;
    if (!v && snowGround) snowGround.visible = false;
  };

  api.groundY = f => (f === 1 ? FLOOR1_Y : 0);
  // 贴图的软边可能伸入相邻格，位置和尺寸直接复用生成水洼时的采样结果。
  api.puddleAt=function(x,z){
    if(!wetMesh?.visible || x<0 || z<0 || x>=LW || z>=LH)return false;
    for(let j=Math.floor(z)-1;j<=Math.floor(z)+1;j++){
      for(let i=Math.floor(x)-1;i<=Math.floor(x)+1;i++){
        const p=puddles.get(i+j*LW);
        if(p && ((x-p.cx)/p.rx)**2+((z-p.cz)/p.rz)**2<=1)return true;
      }
    }
    return false;
  };

  api.nearWindows = function(x,z,visit){
    if(!windowSets || x>LW+6 || z>LH+6)return;
    for(const p of windowSets.items){
      if(p.shattered||Math.abs(p.wx-x)>5||Math.abs(p.wz-z)>5)continue;
      if((x-p.wx)*p.nx+(z-p.wz)*p.nz>-.03)visit(p);
    }
  };

  api.facadeOverhangList = function(){
    return FACADE_OVERHANGS.map(o => ({ x: +o.x.toFixed(2), z: +o.z.toFixed(2), y: +o.y.toFixed(2), hw: o.hw, hd: o.hd, hidden: !!o.hidden }));
  };

  api.styleList = function(){
    return BLOCK_STYLE.map(b => ({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, style: b.style }));
  };

  api.stats = function(){
    let shattered = 0;
    if (windowSets){
      for (let i = 0; i < windowSets.items.length; i++) if (windowSets.items[i].shattered) shattered++;
    }
    return {
      wallTiles: wallTiles.length,
      houseTiles: houseWallTiles.length,
      wallDamage: wallDamageCount,
      wallHoles: wallHoleCount,
      windows: windowSets ? windowSets.items.length : 0,
      shattered: shattered,
      windowShatterCount: windowShatterCount,
      facade: facadeStats,
      facadeOverhangs: { total: FACADE_OVERHANGS.length, hidden: FACADE_OVERHANGS.filter(function(o){ return o.hidden; }).length },
      wetness: lastWetV < 0 ? 0 : lastWetV,
      snow: lastSnowV < 0 ? 0 : lastSnowV,
      snowCover: lastSnowV < 0 ? 0 : lastSnowV,
      lastBlastT: lastBlastT
    };
  };

  Object.defineProperties(api, {
    group: { get: () => root },
    atticGroup: { get: () => attic },
    wall: { get: () => wallMesh },
    houseWall: { get: () => houseWallMesh },
    atticWall: { get: () => atticWallMesh },
    wallHeight: { get: () => WALL_H },
    groundCanvas: { get: () => groundCanvas }
  });

  return api;
})();
