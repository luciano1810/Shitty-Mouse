/* =========================================================
   fillkit3d —— 城市填充物渲染的共用底座（window.FILLKIT）
   ---------------------------------------------------------
   为什么单独一层：
     green / works 两套填充物渲染分头写，如果各写一套几何拼装，
     最后会出现两种铺装缝隙、两种夜间亮度、两种 draw call 规模。
     这里只统一四件事：几何构造（世界格坐标）、材质缓存、贴图、
     按 32×32 分块合并。

   约定：
     · 所有构造函数的坐标都是世界格（1 格 = 1 世界单位），y 向上。
     · plate()/box() 的 UV 按世界尺寸铺，材质设 RepeatWrapping 即可平铺。
     · Batch 按材质合并成一个 mesh；Kit 再按 32×32 分块，远景整块隐藏。
     · 不创建光源，不读 G/MAP，不改 CITY3D。

   用法：
     const kit = FILLKIT.kit(group, { chunk: 32, detail: 150 });
     kit.add(x, z, FILLKIT.plate(x0, z0, x1, z1, 0.035), FILLKIT.mat('#3a3f47'));
     kit.add(x, z, FILLKIT.box(x0, z0, x1, z1, 0, 2.4), FILLKIT.mat('#6b5237'));
     kit.flush();                       // 每块每材质一个 mesh
     kit.update(camera.position);       // 远块只留 base 层
   ========================================================= */
window.FILLKIT = (function () {
  'use strict';

  const api = {};
  const matCache = new Map();
  const texCache = new Map();
  const signCache = new Map();
  const PALETTE = {
    downtown:   { accent: '#ffce6a', glow: '#ffe6ae', ground: '#3b4048', cool: '#9cc2ff' },
    commercial: { accent: '#ff8a5c', glow: '#ffd0a8', ground: '#40424a', cool: '#d9ff57' },
    residential:{ accent: '#b8d98a', glow: '#ffe6ae', ground: '#3a4038', cool: '#9cc2ff' },
    civic:      { accent: '#8fd6c9', glow: '#c8fff4', ground: '#39424a', cool: '#c7a8ff' },
    industrial: { accent: '#e0a24a', glow: '#ffd08a', ground: '#3b3a36', cool: '#9aa7b2' },
    waterfront: { accent: '#6fc6e8', glow: '#c8f0ff', ground: '#37414a', cool: '#9cc2ff' }
  };

  function hexToInt(hex) {
    const s = String(hex || '#888888').replace('#', '');
    return parseInt(s.length === 3 ? s[0] + s[0] + s[1] + s[1] + s[2] + s[2] : s, 16) || 0x888888;
  }

  /* ---------- 材质 ---------- */
  api.mat = function (color, opts) {
    opts = opts || {};
    const key = color + '|' + (opts.rough == null ? '' : opts.rough) + '|' + (opts.metal == null ? '' : opts.metal) +
      '|' + (opts.emissive || '') + '|' + (opts.emissiveIntensity == null ? '' : opts.emissiveIntensity) +
      '|' + (opts.opacity == null ? '' : opts.opacity) + '|' + (opts.tex || '') + '|' + (opts.side || '') +
      '|' + (opts.depthWrite === false ? 'n' : '') + '|' + (opts.flat ? 'f' : '');
    if (matCache.has(key)) return matCache.get(key);
    const p = {
      color: hexToInt(color),
      roughness: opts.rough == null ? 0.82 : opts.rough,
      metalness: opts.metal == null ? 0.04 : opts.metal
    };
    if (opts.emissive) {
      p.emissive = hexToInt(opts.emissive);
      p.emissiveIntensity = opts.emissiveIntensity == null ? 1 : opts.emissiveIntensity;
    }
    if (opts.opacity != null) { p.transparent = true; p.opacity = opts.opacity; }
    if (opts.depthWrite === false) p.depthWrite = false;
    if (opts.side != null) p.side = opts.side;
    if (opts.flat) p.flatShading = true;
    if (opts.tex) { p.map = api.tex(opts.tex); p.roughness = Math.min(1, p.roughness + 0.05); }
    const m = new THREE.MeshStandardMaterial(p);
    matCache.set(key, m);
    return m;
  };
  api.glowMat = function (color, opacity) {
    const key = 'glow|' + color + '|' + opacity;
    if (matCache.has(key)) return matCache.get(key);
    const m = new THREE.MeshBasicMaterial({
      color: hexToInt(color), transparent: true, opacity: opacity == null ? 0.55 : opacity,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    matCache.set(key, m);
    return m;
  };

  /* ---------- 程序化贴图 ---------- */
  function noise(g, size, base, amp, step) {
    const img = g.getImageData(0, 0, size, size);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * amp;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    g.putImageData(img, 0, 0);
    void base; void step;
  }
  api.tex = function (name) {
    if (texCache.has(name)) return texCache.get(name);
    const S = 128;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const fill = (col) => { g.fillStyle = col; g.fillRect(0, 0, S, S); };
    if (name === 'asphalt') {
      fill('#33363b'); noise(g, S, 0, 26);
      g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        g.beginPath(); g.moveTo(Math.random() * S, Math.random() * S);
        g.lineTo(Math.random() * S, Math.random() * S); g.stroke();
      }
    } else if (name === 'paving') {
      fill('#4a4c51');
      const cell = 32;
      for (let y = 0; y < S; y += cell) for (let x = 0; x < S; x += cell) {
        g.fillStyle = ((x / cell + y / cell) % 2) ? '#54565c' : '#484a4f';
        g.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      }
      noise(g, S, 0, 10);
    } else if (name === 'grass') {
      fill('#2f5b3b'); noise(g, S, 0, 30);
      g.strokeStyle = 'rgba(120,190,120,.22)'; g.lineWidth = 1;
      for (let i = 0; i < 220; i++) {
        const x = Math.random() * S, y = Math.random() * S;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 3, y - 3); g.stroke();
      }
    } else if (name === 'dirt') {
      fill('#5d4630'); noise(g, S, 0, 34);
    } else if (name === 'gravel') {
      fill('#46484c');
      for (let i = 0; i < 500; i++) {
        g.fillStyle = Math.random() > 0.5 ? '#55585d' : '#3b3d41';
        const r = 1 + Math.random() * 2;
        g.fillRect(Math.random() * S, Math.random() * S, r, r);
      }
    } else if (name === 'plank') {
      fill('#6b5237');
      for (let y = 0; y < S; y += 16) {
        g.fillStyle = (y / 16) % 2 ? '#73583c' : '#634b32';
        g.fillRect(0, y + 1, S, 14);
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.strokeRect(0.5, y + 0.5, S, 15);
      }
      noise(g, S, 0, 12);
    } else if (name === 'court') {
      fill('#2f4f45');
      g.strokeStyle = 'rgba(235,240,235,.65)'; g.lineWidth = 2;
      g.strokeRect(6, 6, S - 12, S - 12);
      g.beginPath(); g.arc(S / 2, S / 2, 18, 0, Math.PI * 2); g.stroke();
    } else if (name === 'water') {
      fill('#2b5a6b'); noise(g, S, 0, 16);
      g.strokeStyle = 'rgba(180,230,255,.18)'; g.lineWidth = 2;
      for (let y = 0; y < S; y += 12) {
        g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(S / 3, y + 4, S * 2 / 3, y - 4, S, y); g.stroke();
      }
    } else if (name === 'concrete') {
      fill('#575a5e'); noise(g, S, 0, 18);
    } else if (name === 'brick') {
      fill('#6b4038');
      for (let y = 0; y < S; y += 12) {
        const off = (y / 12) % 2 ? 12 : 0;
        for (let x = -12; x < S; x += 24) {
          g.fillStyle = 'rgba(0,0,0,.16)';
          g.fillRect(x + off + 1, y + 1, 22, 10);
        }
      }
      noise(g, S, 0, 14);
    } else {
      fill('#666a70');
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (THREE.sRGBEncoding != null) t.encoding = THREE.sRGBEncoding;
    texCache.set(name, t);
    return t;
  };

  /* ---------- 文字贴图（招牌 / 广告 / 站牌） ---------- */
  api.signTex = function (text, opts) {
    opts = opts || {};
    const key = String(text) + '|' + (opts.bg || '') + '|' + (opts.fg || '') + '|' + (opts.w || '') + '|' + (opts.h || '');
    if (signCache.has(key)) return signCache.get(key);
    const w = opts.w || 256, h = opts.h || 64;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = opts.bg || '#14171c';
    g.fillRect(0, 0, w, h);
    if (opts.border !== false) {
      g.strokeStyle = opts.borderColor || 'rgba(255,206,106,.55)';
      g.lineWidth = Math.max(2, h * 0.05);
      g.strokeRect(1, 1, w - 2, h - 2);
    }
    g.fillStyle = opts.fg || '#ffd88a';
    g.font = '700 ' + Math.round(h * 0.52) + 'px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(text), w / 2, h / 2 + h * 0.02);
    const t = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding != null) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    signCache.set(key, t);
    return t;
  };

  /* ---------- 几何：世界格坐标 ---------- */
  function scaleUV(g, sx, sy, per) {
    const uv = g.attributes.uv;
    if (!uv) return g;
    per = per || 8;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx / per, uv.getY(i) * sy / per);
    uv.needsUpdate = true;
    return g;
  }
  /** 地面薄板，y 为高度，x0..x1 / z0..z1 是格边界 */
  api.plate = function (x0, z0, x1, z1, y, opts) {
    const w = Math.max(0.01, x1 - x0), d = Math.max(0.01, z1 - z0);
    const g = new THREE.PlaneGeometry(w, d, 1, 1);
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, y == null ? 0.035 : y, (z0 + z1) / 2);
    if (!opts || opts.uv !== false) scaleUV(g, w, d, (opts && opts.per) || 8);
    return g;
  };
  /** 长方体：x0..x1 / z0..z1 为平面范围，y0 为底，h 为高 */
  api.box = function (x0, z0, x1, z1, y0, h) {
    const w = Math.max(0.02, x1 - x0), d = Math.max(0.02, z1 - z0), hh = Math.max(0.02, h);
    const g = new THREE.BoxGeometry(w, hh, d);
    g.translate((x0 + x1) / 2, (y0 || 0) + hh / 2, (z0 + z1) / 2);
    return g;
  };
  /** 以中心点为基准的盒子 */
  api.boxAt = function (cx, cz, w, d, y0, h) {
    return api.box(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, y0, h);
  };
  api.cyl = function (cx, cz, r, y0, h, seg) {
    const g = new THREE.CylinderGeometry(r, r, Math.max(0.02, h), seg || 12, 1);
    g.translate(cx, (y0 || 0) + h / 2, cz);
    return g;
  };
  api.cone = function (cx, cz, r, y0, h, seg) {
    const g = new THREE.ConeGeometry(r, Math.max(0.02, h), seg || 10, 1);
    g.translate(cx, (y0 || 0) + h / 2, cz);
    return g;
  };
  api.prism = function (cx, cz, rTop, rBot, y0, h, seg) {
    const g = new THREE.CylinderGeometry(rTop, rBot, Math.max(0.02, h), seg || 8, 1);
    g.translate(cx, (y0 || 0) + h / 2, cz);
    return g;
  };
  /** 水平细线（球场白线 / 车位线 / 斑马线），y 默认 0.045 */
  api.mark = function (x0, z0, x1, z1, y) {
    const g = new THREE.PlaneGeometry(Math.max(0.02, x1 - x0), Math.max(0.02, z1 - z0), 1, 1);
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, y == null ? 0.045 : y, (z0 + z1) / 2);
    return g;
  };
  /** 自由四边形（用两个三角形拼），p = [[x,z],[x,z],[x,z],[x,z]] */
  api.quad = function (p, y) {
    const g = new THREE.BufferGeometry();
    const yy = y == null ? 0.04 : y;
    const v = [];
    [[0, 1, 2], [0, 2, 3]].forEach(function (tri) {
      tri.forEach(function (i) { v.push(p[i][0], yy, p[i][1]); });
    });
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
    return g;
  };
  /** 斜坡：沿 +x 抬升的楔形（滑板场/台阶用） */
  api.ramp = function (x0, z0, x1, z1, y0, h) {
    const w = Math.max(0.02, x1 - x0), d = Math.max(0.02, z1 - z0), hh = Math.max(0.02, h);
    const g = new THREE.BufferGeometry();
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const xa = x0 - cx, xb = x1 - cx, za = z0 - cz, zb = z1 - cz;
    const v = [
      xa, 0, za, xb, 0, za, xb, hh, za,
      xa, 0, za, xb, hh, za, xa, 0, za,
      xa, 0, za, xa, 0, zb, xb, 0, zb,
      xa, 0, za, xb, 0, zb, xb, hh, za,
      xa, 0, zb, xb, hh, za, xb, 0, zb,
      xa, 0, zb, xa, 0, za, xb, hh, za
    ];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    g.translate(cx, y0 || 0, cz);
    return g;
  };

  /* ---------- 合并 ---------- */
  api.merge = function (geoms) {
    let total = 0;
    for (let i = 0; i < geoms.length; i++) {
      const g = geoms[i];
      total += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
    let o = 0;
    for (let i = 0; i < geoms.length; i++) {
      let g = geoms[i];
      if (g.index) g = g.toNonIndexed();
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
      pos.set(p.array, o * 3);
      if (n) nor.set(n.array, o * 3);
      if (u) uv.set(u.array, o * 2);
      o += p.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    return out;
  };

  /* ---------- Batch：同材质合并 ---------- */
  function Batch() { this.byMat = new Map(); }
  Batch.prototype.add = function (geo, mat) {
    if (!geo) return this;
    let list = this.byMat.get(mat);
    if (!list) { list = []; this.byMat.set(mat, list); }
    list.push(geo);
    return this;
  };
  Batch.prototype.build = function (parent, opts) {
    opts = opts || {};
    const out = [];
    this.byMat.forEach(function (list, mat) {
      if (!list.length) return;
      const geo = api.merge(list);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = false;
      m.receiveShadow = opts.receiveShadow !== false;
      if (opts.layer) m.userData.layer = opts.layer;
      parent.add(m);
      out.push(m);
      for (let i = 0; i < list.length; i++) { try { list[i].dispose(); } catch (e) {} }
    });
    this.byMat.clear();
    return out;
  };
  api.Batch = function () { return new Batch(); };

  /* ---------- Kit：按 32×32 分块 + 远景隐藏 ---------- */
  function Kit(root, opts) {
    opts = opts || {};
    this.root = root;
    this.chunk = opts.chunk || 32;
    this.detail = opts.detail || 150;
    this.blocks = new Map();
    this.meshes = [];
    this.baseMeshes = [];
  }
  Kit.prototype.blockOf = function (x, z) {
    const cx = Math.floor(x / this.chunk), cz = Math.floor(z / this.chunk);
    const key = cx + '|' + cz;
    let b = this.blocks.get(key);
    if (!b) {
      b = { cx: cx, cz: cz, base: new Batch(), detail: new Batch(), group: null };
      this.blocks.set(key, b);
    }
    return b;
  };
  /** layer: 'base'（远景也留：地贴）| 'detail'（近景才显示） */
  Kit.prototype.add = function (x, z, geo, mat, layer) {
    const b = this.blockOf(x, z);
    (layer === 'base' ? b.base : b.detail).add(geo, mat);
    return this;
  };
  Kit.prototype.flush = function () {
    const self = this;
    this.blocks.forEach(function (b) {
      /* 几何直接是世界坐标，group 不再偏移，避免坐标加两次；
         分块只用于按距离整块显隐，剔除交给 geometry.boundingSphere。 */
      const g = new THREE.Group();
      g.position.set(0, 0, 0);
      g.name = 'fk:' + b.cx + ',' + b.cz;
      const baseMeshes = b.base.build(g, { layer: 'base' });
      const detailMeshes = b.detail.build(g, { layer: 'detail' });
      b.group = g;
      b.detailMeshes = detailMeshes;
      self.root.add(g);
      self.meshes.push({ group: g, cx: (b.cx + 0.5) * self.chunk, cz: (b.cz + 0.5) * self.chunk, detail: detailMeshes });
      if (baseMeshes.length) self.baseMeshes.push(baseMeshes);
    });
    this.blocks.clear();
    return this;
  };
  Kit.prototype.update = function (camPos, detailOverride) {
    const R = detailOverride == null ? this.detail : detailOverride;
    const R2 = R * R;
    for (let i = 0; i < this.meshes.length; i++) {
      const m = this.meshes[i];
      const dx = m.cx - camPos.x, dz = m.cz - camPos.z;
      const vis = dx * dx + dz * dz < R2;
      if (m.group.visible === vis) continue;
      m.group.visible = vis;
    }
  };
  Kit.prototype.stats = function () {
    let meshes = 0, meshesVisible = 0;
    this.meshes.forEach(function (m) {
      if (m.group.visible) { meshesVisible++; meshes += m.detail.length; }
    });
    return { chunks: this.meshes.length, visibleChunks: meshesVisible, meshesVisible: meshes, detailRadius: this.detail };
  };
  api.kit = function (root, opts) { return new Kit(root, opts); };

  /* ---------- 常用小件 ---------- */
  api.palette = function (district) { return PALETTE[district] || PALETTE.downtown; };
  /** 地面光池：一张加色圆片 */
  api.lightPool = function (cx, cz, r, color, y) {
    const g = new THREE.CircleGeometry(r, 14);
    g.rotateX(-Math.PI / 2);
    g.translate(cx, y == null ? 0.05 : y, cz);
    return g;
  };
  api.rng = function (seed) {
    let a = seed >>> 0 || 1;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };
  api.pick = function (arr, r) { return arr[Math.floor(r * arr.length) % arr.length]; };

  return api;
})();
