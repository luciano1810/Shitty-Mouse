function oldTownFacades(OUTDOOR,moulding,kit){
  let facadeGroup = null;
  let FACADE_OVERHANGS = [];
  let signAtlasTex = null, signMat = null, signGeos = null;
  /* =========================================================
     街区立面：6 种风格 + 阳台/空调/落水管/水箱/消防梯/晾衣绳/
     藤蔓/涂鸦/店招/雨棚
     ---------------------------------------------------------
     墙体仍然是一个 InstancedMesh，风格用逐实例颜色区分；所有
     立面小件按材质通道合并成 2~3 个网格，draw call 不随件数涨。
     ========================================================= */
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
    if (!signMat){
      signMat = new THREE.MeshBasicMaterial({
        map: makeSignAtlas(), vertexColors: true, alphaTest: 0.10,
        side: THREE.DoubleSide, toneMapped: false
      });
    }
    signMat.__keep=true;
    kit.FIN.sign = { mat: signMat, shadow: false, receive: false };
  }

  function buildFacades(tiles,openings,{roofAt,roofTop}){

    let count=0;
    FACADE_OVERHANGS.length=0;
    ensureSignChannel();
    const {Bake,GEO,C}=kit;
    const b=new Bake();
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
    for(const it of openings){
      windows.set((it.y*WORLD_W+it.x)*4+dirs.findIndex(d=>d.nx===it.nx && d.nz===it.nz),it);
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
        const site=roofAt(cx,cz);
        if(site)RoofPlan.item(site,'tank',cx,cz,rr*2,rr*2,ty+.87).wall=t;
        b.add(GEO.cyl, style === 'wood' ? C.wood : C.rust, style === 'wood' ? 'wood' : 'metal', cx, ty + 0.42, cz, 0, 0, 0, rr, 0.78, rr);
        b.add(GEO.cyl, C.metalD, 'metal', cx, ty + 0.84, cz, 0, 0, 0, rr * 0.9, 0.06, rr * 0.9);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]){
          put(0.05, 0.34, 0.05, C.metalD, 'metal', cx + sx * rr * 0.62, ty + 0.17, cz + sz * rr * 0.62, 0);
        }
        put(0.04, 0.62, 0.04, C.metalD, 'metal', cx + rr + 0.06, ty + 0.42, cz, 0);
        count++;
      }
      for (let di = 0; di < 4; di++){
        const d = dirs[di];
        const nch = (grid[t.y + d.nz] || [])[t.x + d.nx];
        if (!OUTDOOR.has(nch)) continue;
        const win=windows.get((t.y*WORLD_W+t.x)*4+di);
        if(win){
          b.add(windowTrim,style==='wood'?C.woodD:C.metalD,style==='wood'?'wood':'metal',
            win.wx,win.wy,win.wz,0,d.ry,0);
          put(.814,.051,.159,C.concreteL,'rough',win.wx+d.nx*.067,win.wy-.49,win.wz+d.nz*.067,d.ry);
          // 玻璃破碎时保留窗套。墙面击穿后，整套线脚随宿主墙格一同移除。
          continue;
        }
        if (count > 620) continue;
        const r = hash(t.x * 17 + di * 37, t.y * 23 + di * 11);
        const rs = hash(t.x * 5 + di * 3, t.y * 9 + di * 7);
        const fx = cx + d.nx * 0.515;
        const fz = cz + d.nz * 0.515;
        const ox = d.tx, oz = d.tz;
        const road = (nch === '=' || nch === 'y' || nch === 't');

        /* 风格底纹：砖缝 / 瓷砖缝 / 木板条 */
        if (rs < 0.26){
          if (style === 'brick'){
            for (let k = 0; k < 4; k++) put(0.92, 0.012, 0.012, 0x4a3328, 'rough', fx, 0.42 + k * 0.42, fz, d.ry);
            for (let k = 0; k < 5; k++) put(0.012, 0.26, 0.012, 0x4a3328, 'rough',
              fx + ox * (-0.38 + k * 0.19), 0.56 + (k % 2) * 0.42, fz + oz * (-0.38 + k * 0.19), d.ry);
            count++;
          } else if (style === 'tile'){
            for (let k = 0; k < 5; k++){
              put(0.92, 0.008, 0.010, 0x5e5a50, 'rough', fx, 0.25 + k * 0.48, fz, d.ry);
              put(0.008, 2.2, 0.010, 0x5e5a50, 'rough', fx + ox * (-0.4 + k * 0.2), 1.35, fz + oz * (-0.4 + k * 0.2), d.ry);
            }
            count++;
          } else if (style === 'wood'){
            for (let k = 0; k < 6; k++) put(0.026, 2.25, 0.018, 0x3e2a18, 'wood',
              fx + ox * (-0.42 + k * 0.168), 1.26, fz + oz * (-0.42 + k * 0.168), d.ry);
            count++;
          }
        }

        /* 空调外机 + 支架 + 落水管 */
        if (r < 0.055){
          put(0.46, 0.30, 0.24, C.metalL, 'metal', fx + ox * 0.12, 1.92, fz + oz * 0.12, d.ry);
          put(0.40, 0.22, 0.02, C.metalD, 'metal', fx + ox * 0.12 + d.nx * 0.125, 1.92, fz + oz * 0.12 + d.nz * 0.125, d.ry);
          put(0.05, 0.04, 0.26, C.metalD, 'metal', fx + ox * 0.12, 1.74, fz + oz * 0.12, d.ry);
          put(0.026, 0.86, 0.026, C.metalD, 'metal', fx + ox * 0.33, 1.33, fz + oz * 0.33, d.ry);
          count++;
        } else if (r < 0.075){
          put(0.055, 2.42, 0.055, C.metalD, 'metal', fx + ox * 0.38, 1.30, fz + oz * 0.38, d.ry);
          put(0.10, 0.04, 0.10, C.metalD, 'metal', fx + ox * 0.38, 0.62, fz + oz * 0.38, d.ry);
          put(0.10, 0.04, 0.10, C.metalD, 'metal', fx + ox * 0.38, 1.88, fz + oz * 0.38, d.ry);
          count++;
        } else if (r < 0.098 && style !== 'shop' && style !== 'neon'){
          /* 阳台：板 + 栏杆 + 晾衣绳 + 花箱 */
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
          FACADE_OVERHANGS.push({ key: ovKey, owner: t, x: fx + d.nx * 0.22, z: fz + d.nz * 0.22, y: 1.61, hw: 0.72, hd: 0.52, hidden: false });
          b.beginObj(t);
          count++;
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
          count++;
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
          count++;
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
          count++;
        } else if (r < 0.205){
          /* 窗台 + 小花箱 */
          put(0.68, 0.05, 0.14, C.concreteL, 'rough', fx + d.nx * 0.07, 1.47, fz + d.nz * 0.07, d.ry);
          put(0.48, 0.14, 0.15, C.woodD, 'rough', fx + d.nx * 0.11, 1.52, fz + d.nz * 0.11, d.ry);
          for (let k = 0; k < 3; k++){
            b.add(GEO.ico0, k % 2 ? C.green : C.leaf, 'foliage',
              fx + d.nx * 0.11 + ox * (-0.15 + k * 0.15), 1.64, fz + d.nz * 0.11 + oz * (-0.15 + k * 0.15),
              0, 0, 0, 0.09, 0.10, 0.09);
          }
          count++;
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
          FACADE_OVERHANGS.push({ key: ovKey, owner: t, x: fx + d.nx * 0.30, z: fz + d.nz * 0.30, y: 1.60, hw: 0.72, hd: 0.55, hidden: false });
          sign(style === 'neon' ? 0 : 4, fx + d.nx * 0.065, 1.95, fz + d.nz * 0.065, d.ry, 0.94, 0.38);
          if (style === 'neon'){
            put(0.92, 0.028, 0.030, C.neonTeal, 'emit', fx + d.nx * 0.10, 1.48, fz + d.nz * 0.10, d.ry);
            put(0.028, 1.24, 0.030, C.neonPink, 'emit', fx + d.nx * 0.10 + ox * 0.47, 1.00, fz + d.nz * 0.10 + oz * 0.47, d.ry);
            put(0.028, 1.24, 0.030, C.neonPink, 'emit', fx + d.nx * 0.10 + ox * -0.47, 1.00, fz + d.nz * 0.10 + oz * -0.47, d.ry);
          }
          count++;
        }

        /* 屋顶/阳台晾衣绳 */
        if (r >= 0.212 && r < 0.232){
          put(0.86, 0.014, 0.014, 0xc8b89a, 'rough', fx + d.nx * 0.26, 2.18, fz + d.nz * 0.26, d.ry);
          for (let k = 0; k < 3; k++){
            const col = [C.cloth, C.clothR, C.cream][k % 3];
            put(0.16, 0.26, 0.010, col, 'rough',
              fx + d.nx * 0.26 + ox * (-0.28 + k * 0.28), 2.04, fz + d.nz * 0.26 + oz * (-0.28 + k * 0.28), d.ry);
          }
          count++;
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

  function update(){
    kit.occlude(facadeGroup,FACADE_OVERHANGS,.35);
  }
  function remove(tile){
    kit.removeParts(facadeGroup,tile,FACADE_OVERHANGS);
  }
  return {build:buildFacades,update,remove};
}
