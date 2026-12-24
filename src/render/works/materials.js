function worksMaterials(){
  var GROUND_THEMES = ['asphalt', 'paving', 'dirt', 'gravel', 'grass'];
  /* ---------- 颜色 ---------- */
  var HEXCACHE = {}, SRGBCACHE = {};
  function srgbToLin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function srgbRGB(hex) {
    if (SRGBCACHE[hex]) return SRGBCACHE[hex];
    var h = String(hex || '#808080').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16) || 0x808080;
    var a = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    SRGBCACHE[hex] = a;
    return a;
  }
  function hexRGB(hex) {
    if (HEXCACHE[hex]) return HEXCACHE[hex];
    var a = srgbRGB(hex);
    var l = [srgbToLin(a[0]), srgbToLin(a[1]), srgbToLin(a[2])];
    HEXCACHE[hex] = l;
    return l;
  }
  function shadeC(hex, f) {
    var c = hexRGB(hex);
    return [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
  }
  function asC(col) { return typeof col === 'string' ? hexRGB(col) : col; }
  function mulC(col, f) {
    var c = asC(col);
    return [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
  }

  var C = {
    concrete: '#8f9089', concreteD: '#626660', concreteL: '#a8a89f', pad: '#767a76',
    steel: '#3e4956', steelL: '#637587', steelXL: '#93a7b9', dark: '#20262e', black: '#12161b',
    yellow: '#d7a23b', yellowL: '#efc256', amber: '#e08632', orange: '#d66a30', orangeL: '#ee8b40',
    white: '#e9e5d8', offwhite: '#cbc5b6',
    red: '#b04a3c', redD: '#8a3a30', rust: '#955137', brick: '#9d604d', brickD: '#7a4739',
    blue: '#38637f', navy: '#2b4a66', blueL: '#5b88a4', teal: '#376a6c', green: '#41674b', greenD: '#2e4a36', olive: '#6d7043',
    wood: '#7b5c38', woodL: '#96754b', cardboard: '#a1855b', sand: '#b3986c', soil: '#4d3724',
    compost: '#3b2a1b', compostL: '#57402a', mulch: '#5b4229',
    glass: '#20313b', screen: '#0d1a22',
    warm: '#ffd37c', warm2: '#ffb45c', cool: '#bfe2ff', coolW: '#e4f3ff', redglow: '#ff5a3e', greenglow: '#7dffb2',
    tarpBlue: '#3c7091', tarpGreen: '#3f7055', tarpGray: '#59656c',
    porcelain: '#d8d2c0', porcelainB: '#9a7a5a',
    car0: '#c3c7cb', car1: '#b1443a', car2: '#2f5f86', car3: '#d6a23a', car4: '#d9d3c4', car5: '#3b3f47', car6: '#3f7559', car7: '#8a5a9a',
    cont0: '#9d4638', cont1: '#2e5d82', cont2: '#3d7359', cont3: '#c08a3a', cont4: '#6a6f76', cont5: '#7a3f36', cont6: '#2f6e78'
  };
  var CAR_COLS = [C.car0, C.car1, C.car2, C.car3, C.car4, C.car5, C.car6, C.car7];
  var CONT_COLS = [C.cont0, C.cont1, C.cont2, C.cont3, C.cont4, C.cont5, C.cont6];
  var CONTAINER_SIZE = { L: 5.8, W: 2.35, H: 2.55 };

  /* ---------- 标牌图集（canvas 程序化，5×5 瓦片） ---------- */
  var TILE_COLS = 5, TILE_ROWS = 5, TILE_W = 256, TILE_H = 128;
  var SIGN = {
    parking: 0, ada: 1, construction: 2, loading: 3, bus: 4,
    depart: 5, waste: 6, danger: 7, security: 8, storage: 9,
    container: 10, rail: 11, compost: 12, underparking: 13, skate: 14,
    garden: 15, understorage: 16, adCity: 17, adPort: 18, adPower: 19,
    courtyard: 20, noEntry: 21, materials: 22, powerRoom: 23, adWorks: 24
  };
  var TILE_DEFS = [
    { t: 'P 停车', s: 'PARKING', bg: '#102b42', fg: '#ffd57e', ac: '#ffd57e', ic: 'P' },
    { t: '无障碍车位', s: 'ACCESSIBLE', bg: '#123a63', fg: '#f2f6fb', ac: '#7fc4ff', ic: 'wheel' },
    { t: '施工中', s: 'CONSTRUCTION', bg: '#3b2a18', fg: '#ffc069', ac: '#ffb03c', ic: 'crane' },
    { t: '卸货区', s: 'LOADING DOCK', bg: '#17303c', fg: '#cfeaff', ac: '#66c7e8', ic: 'dock' },
    { t: '公交总站', s: 'BUS TERMINAL', bg: '#0f3340', fg: '#ffe08a', ac: '#6fe0c8', ic: 'bus' },
    { t: '发车信息', s: '07:30  18:45', bg: '#07131b', fg: '#8ff3ff', ac: '#ffc85c', ic: 'screen' },
    { t: '垃圾中转站', s: 'WASTE TRANSFER', bg: '#1b3328', fg: '#c9f2b8', ac: '#6fc76f', ic: 'bin' },
    { t: '高压危险', s: 'DANGER · 10kV', bg: '#e6b62e', fg: '#17140c', ac: '#17140c', ic: 'bolt' },
    { t: '门卫', s: 'SECURITY', bg: '#152f46', fg: '#e8f3ff', ac: '#ffd57e', ic: 'shield' },
    { t: '露天仓储', s: 'OPEN STORAGE', bg: '#2b2b30', fg: '#ffd98a', ac: '#e0a24a', ic: 'box' },
    { t: '集装箱堆场', s: 'CONTAINER YARD', bg: '#2b2019', fg: '#ffd08a', ac: '#e58a3a', ic: 'box' },
    { t: '铁路侧线', s: 'RAIL SIDING', bg: '#2c2420', fg: '#f0dcc0', ac: '#c98d58', ic: 'rail' },
    { t: '堆肥场', s: 'COMPOST', bg: '#1f2e1b', fg: '#d7efaa', ac: '#8cc152', ic: 'leaf' },
    { t: '桥下停车', s: 'UNDER-PARKING', bg: '#13283b', fg: '#ffd57e', ac: '#ffd57e', ic: 'P' },
    { t: '滑板场', s: 'SKATE · UNDER DECK', bg: '#2b1f33', fg: '#ffe37a', ac: '#ff7b6b', ic: 'skate' },
    { t: '桥下花园', s: 'GARDEN · UNDER DECK', bg: '#17301f', fg: '#d6f5b0', ac: '#8cd66f', ic: 'leaf' },
    { t: '桥下仓储', s: 'UNDER STORAGE', bg: '#262a31', fg: '#ffd98a', ac: '#e0a24a', ic: 'box' },
    { t: 'CITY WORKS', s: '城市建设 · 夜间施工', bg: '#b3542e', fg: '#fff2d8', ac: '#ffd36b', ic: 'ad' },
    { t: 'PORT LOGISTICS', s: '港口物流 · 24H', bg: '#1f4d70', fg: '#eaf6ff', ac: '#7fd3ff', ic: 'ad' },
    { t: 'POWER GRID', s: '城市电网 · 10kV', bg: '#d4a52c', fg: '#1b160b', ac: '#1b160b', ic: 'bolt' },
    { t: '内部院落', s: 'PRIVATE COURTYARD', bg: '#3a2a28', fg: '#f4dfc2', ac: '#d08a5a', ic: 'shield' },
    { t: '禁止入内', s: 'NO ENTRY', bg: '#8d2f26', fg: '#fff1e0', ac: '#ffd36b', ic: 'warn' },
    { t: '材料堆场', s: 'MATERIALS', bg: '#3a2e20', fg: '#ffe0a8', ac: '#e0a24a', ic: 'box' },
    { t: '配电重地', s: 'HIGH VOLTAGE', bg: '#2b2b30', fg: '#ffe07a', ac: '#ffd048', ic: 'bolt' },
    { t: 'NIGHT SHIFT', s: 'WORKS 24H · SHITTY MOUSE', bg: '#141a24', fg: '#ffd57e', ac: '#ff8a5c', ic: 'ad' }
  ];

  var _atlas = null;
  function buildAtlas() {
    if (_atlas) return _atlas;
    var cv = inkCanvas(TILE_COLS * TILE_W,TILE_ROWS * TILE_H);
    var g = cv.getContext('2d');
    g.fillStyle = '#0a0d12'; g.fillRect(0, 0, cv.width, cv.height);
    for (var i = 0; i < TILE_DEFS.length; i++) {
      var d = TILE_DEFS[i];
      var col = i % TILE_COLS, row = Math.floor(i / TILE_COLS);
      var x = col * TILE_W, y = row * TILE_H;
      g.save();
      g.beginPath(); g.rect(x, y, TILE_W, TILE_H); g.clip();
      var grd = g.createLinearGradient(x, y, x + TILE_W, y + TILE_H);
      grd.addColorStop(0, d.bg);
      grd.addColorStop(1, shadeHex(d.bg, 0.72));
      g.fillStyle = grd; g.fillRect(x, y, TILE_W, TILE_H);
      /* 顶部 / 底部强调条 */
      g.fillStyle = d.ac; g.fillRect(x, y, TILE_W, 7);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y + TILE_H - 6, TILE_W, 6);
      /* 左侧图标块 */
      g.fillStyle = 'rgba(0,0,0,.26)'; g.fillRect(x + 12, y + 20, 54, 88);
      g.strokeStyle = d.ac; g.lineWidth = 3; g.strokeRect(x + 12, y + 20, 54, 88);
      drawIcon(g, d.ic, x + 39, y + 64, d.ac, d.bg);
      /* 文字 */
      g.fillStyle = d.fg; g.textAlign = 'left'; g.textBaseline = 'middle';
      var tSize = d.t.length > 6 ? 29 : d.t.length > 4 ? 35 : 42;
      g.font = '800 ' + tSize + 'px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
      g.fillText(d.t, x + 78, y + 54, TILE_W - 90);
      g.fillStyle = d.ac;
      g.font = '700 17px "Helvetica Neue",Arial,sans-serif';
      g.fillText(d.s, x + 80, y + 96, TILE_W - 92);
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.strokeRect(x + 2, y + 2, TILE_W - 4, TILE_H - 4);
      g.restore();
    }
    var tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    _atlas = tex;
    return tex;
  }
  function shadeHex(hex, f) {
    var c = srgbRGB(hex);
    return 'rgb(' + Math.round(c[0] * 255 * f) + ',' + Math.round(c[1] * 255 * f) + ',' + Math.round(c[2] * 255 * f) + ')';
  }
  function drawIcon(g, kind, cx, cy, fg, bg) {
    g.save();
    g.strokeStyle = fg; g.fillStyle = fg; g.lineWidth = 5; g.lineJoin = 'round'; g.lineCap = 'round';
    if (kind === 'P') {
      g.font = '900 58px "Helvetica Neue",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('P', cx, cy + 2);
    } else if (kind === 'wheel') {
      g.beginPath(); g.arc(cx, cy + 6, 17, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(cx - 10, cy + 24, 5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(cx, cy + 6); g.lineTo(cx, cy - 10); g.lineTo(cx + 13, cy - 4); g.stroke();
      g.beginPath(); g.arc(cx, cy - 16, 5, 0, Math.PI * 2); g.fill();
    } else if (kind === 'crane') {
      g.beginPath(); g.moveTo(cx - 16, cy + 26); g.lineTo(cx - 16, cy - 20); g.lineTo(cx + 22, cy - 20); g.stroke();
      g.beginPath(); g.moveTo(cx - 16, cy - 20); g.lineTo(cx + 8, cy - 32); g.lineTo(cx - 2, cy - 20); g.stroke();
      g.beginPath(); g.moveTo(cx + 6, cy - 20); g.lineTo(cx + 6, cy + 2); g.stroke();
      g.fillRect(cx + 1, cy + 2, 10, 8);
    } else if (kind === 'dock') {
      g.strokeRect(cx - 20, cy - 20, 40, 44);
      for (var i = 0; i < 4; i++) { g.beginPath(); g.moveTo(cx - 18, cy - 10 + i * 10); g.lineTo(cx + 18, cy - 10 + i * 10); g.stroke(); }
    } else if (kind === 'bus') {
      g.strokeRect(cx - 22, cy - 16, 44, 34); g.fillRect(cx - 16, cy - 10, 12, 10); g.fillRect(cx + 4, cy - 10, 12, 10);
      g.beginPath(); g.arc(cx - 12, cy + 20, 5, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(cx + 12, cy + 20, 5, 0, Math.PI * 2); g.fill();
    } else if (kind === 'screen') {
      g.strokeRect(cx - 22, cy - 18, 44, 32);
      g.fillRect(cx - 16, cy - 12, 26, 5); g.fillRect(cx - 16, cy - 2, 18, 5); g.fillRect(cx - 10, cy + 18, 20, 4);
    } else if (kind === 'bin') {
      g.beginPath(); g.moveTo(cx - 18, cy - 10); g.lineTo(cx + 18, cy - 10); g.lineTo(cx + 13, cy + 24); g.lineTo(cx - 13, cy + 24); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(cx - 22, cy - 18); g.lineTo(cx + 22, cy - 18); g.stroke();
    } else if (kind === 'bolt') {
      g.beginPath(); g.moveTo(cx + 6, cy - 30); g.lineTo(cx - 14, cy + 2); g.lineTo(cx, cy + 2); g.lineTo(cx - 8, cy + 30); g.lineTo(cx + 16, cy - 6); g.lineTo(cx + 2, cy - 6); g.closePath(); g.fill();
    } else if (kind === 'shield') {
      g.beginPath(); g.moveTo(cx, cy - 28); g.lineTo(cx + 22, cy - 18); g.lineTo(cx + 18, cy + 8); g.lineTo(cx, cy + 28); g.lineTo(cx - 18, cy + 8); g.lineTo(cx - 22, cy - 18); g.closePath(); g.stroke();
      g.beginPath(); g.arc(cx, cy - 2, 7, 0, Math.PI * 2); g.fill();
    } else if (kind === 'box') {
      g.strokeRect(cx - 22, cy - 14, 44, 32); g.beginPath(); g.moveTo(cx - 22, cy - 2); g.lineTo(cx + 22, cy - 2); g.stroke();
      g.beginPath(); g.moveTo(cx - 6, cy - 14); g.lineTo(cx - 6, cy + 18); g.moveTo(cx + 6, cy - 14); g.lineTo(cx + 6, cy + 18); g.stroke();
    } else if (kind === 'rail') {
      g.beginPath(); g.moveTo(cx - 24, cy - 12); g.lineTo(cx + 24, cy - 12); g.moveTo(cx - 24, cy + 12); g.lineTo(cx + 24, cy + 12); g.stroke();
      for (var j = -2; j <= 2; j++) { g.beginPath(); g.moveTo(cx + j * 10 - 4, cy - 20); g.lineTo(cx + j * 10 - 4, cy + 20); g.lineWidth = 3; g.stroke(); }
    } else if (kind === 'leaf') {
      g.beginPath(); g.moveTo(cx - 16, cy + 22); g.quadraticCurveTo(cx - 20, cy - 20, cx + 20, cy - 26); g.quadraticCurveTo(cx + 18, cy + 12, cx - 16, cy + 22); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(cx - 18, cy + 26); g.lineTo(cx + 10, cy - 10); g.stroke();
    } else if (kind === 'skate') {
      g.beginPath(); g.moveTo(cx - 24, cy + 6); g.quadraticCurveTo(cx - 4, cy + 6, cx + 2, cy - 16); g.quadraticCurveTo(cx + 8, cy - 26, cx + 24, cy - 26); g.stroke();
      g.beginPath(); g.moveTo(cx - 6, cy - 14); g.lineTo(cx + 14, cy - 4); g.stroke();
    } else if (kind === 'warn') {
      g.beginPath(); g.moveTo(cx, cy - 26); g.lineTo(cx + 26, cy + 22); g.lineTo(cx - 26, cy + 22); g.closePath(); g.stroke();
      g.fillRect(cx - 3, cy - 12, 6, 20); g.fillRect(cx - 3, cy + 12, 6, 5);
    } else {
      /* ad：斜条 */
      for (var k = 0; k < 4; k++) { g.fillRect(cx - 24, cy - 22 + k * 13, 48, 5); }
      g.beginPath(); g.arc(cx, cy, 22, 0, Math.PI * 2); g.stroke();
    }
    g.restore();
  }
  function tileUV(idx) {
    var col = idx % TILE_COLS, row = Math.floor(idx / TILE_COLS);
    var pad = 1.5 / (TILE_COLS * TILE_W);
    return {
      u0: col / TILE_COLS + pad, u1: (col + 1) / TILE_COLS - pad,
      v0: 1 - (row + 1) / TILE_ROWS + pad * 2, v1: 1 - row / TILE_ROWS - pad * 2
    };
  }
  var _materials = null;
  var _gtex = {};
  function groundTexture(theme, feather) {
    var key = theme + (feather ? '|f' : '|u');
    if (_gtex[key]) return _gtex[key];
    var S = 128, cv = inkCanvas(S,S);
    var g = cv.getContext('2d');
    var base = { asphalt: '#40464e', paving: '#565a5d', dirt: '#5a4734', gravel: '#55564e', grass: '#3f5f41' }[theme] || '#4a4d52';
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    var img, d, n, i;
    if (theme === 'paving') {
      g.fillStyle = 'rgba(255,255,255,.045)';
      for (var y = 0; y < S; y += 16) for (var x = 0; x < S; x += 16) {
        if (((x + y) / 16) % 2 === 0) g.fillRect(x + 1, y + 1, 14, 14);
      }
    }
    img = g.getImageData(0, 0, S, S); d = img.data;
    for (i = 0; i < d.length; i += 4) {
      n = (Math.random() - 0.5) * (theme === 'grass' ? 26 : 18);
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    g.putImageData(img, 0, 0);
    if (theme === 'gravel') {
      for (i = 0; i < 420; i++) {
        g.fillStyle = Math.random() > 0.5 ? 'rgba(230,230,220,.12)' : 'rgba(0,0,0,.16)';
        g.fillRect(Math.random() * S, Math.random() * S, 1.4, 1.4);
      }
    }
    if (theme === 'asphalt') {
      g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1;
      for (i = 0; i < 7; i++) {
        g.beginPath(); g.moveTo(Math.random() * S, Math.random() * S);
        g.lineTo(Math.random() * S, Math.random() * S); g.stroke();
      }
    }
    if (theme === 'dirt') {
      for (i = 0; i < 80; i++) {
        g.fillStyle = Math.random() > 0.5 ? 'rgba(40,25,12,.2)' : 'rgba(255,230,190,.08)';
        g.fillRect(Math.random() * S, Math.random() * S, 3, 2);
      }
    }
    if (theme === 'grass') {
      g.strokeStyle = 'rgba(150,210,140,.18)'; g.lineWidth = 1;
      for (i = 0; i < 160; i++) {
        var gx = Math.random() * S, gy = Math.random() * S;
        g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + (Math.random() - 0.5) * 3, gy - 3); g.stroke();
      }
    }
    var fade = feather ? 13 : 0;
    if (fade) {
      var im2 = g.getImageData(0, 0, S, S), dd = im2.data;
      for (var yy = 0; yy < S; yy++) for (var xx = 0; xx < S; xx++) {
        var edge = Math.min(xx, yy, S - 1 - xx, S - 1 - yy);
        var a = edge >= fade ? 1 : edge / fade;
        a = a * a * (3 - 2 * a);
        dd[(yy * S + xx) * 4 + 3] = Math.round(255 * a);
      }
      g.putImageData(im2, 0, 0);
    }
    var tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 4;
    _gtex[key] = tex;
    return tex;
  }

  function getMaterials() {
    if (_materials) return _materials;
    var m = {};
    m.solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.06 });
    m.metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.44, metalness: 0.52 });
    m.glass = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.2, metalness: 0.18,
      transparent: true, opacity: 0.44, depthWrite: false, side: THREE.DoubleSide
    });
    m.glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    SURFACE3.group(m,{solid:'stone',metal:'metal',glass:'glass'});
    m.sign = new THREE.MeshBasicMaterial({ map: buildAtlas(), toneMapped: false, side: THREE.FrontSide });
    m.ground = {};
    m.groundUnder = {};
    for (var i = 0; i < GROUND_THEMES.length; i++) {
      var th = GROUND_THEMES[i];
      m.ground[th] = new THREE.MeshStandardMaterial({
        map: groundTexture(th, true), vertexColors: true, transparent: true, opacity: 1,
        depthWrite: false, roughness: 0.94, metalness: 0.015
      });
      m.groundUnder[th] = new THREE.MeshStandardMaterial({
        map: groundTexture(th, false), vertexColors: true, roughness: 0.94, metalness: 0.015
      });
      const surface={asphalt:'asphalt',paving:'stone',dirt:'plaster',gravel:'stone',grass:'foliage'}[th];
      SURFACE3.apply(m.ground[th],surface);
      SURFACE3.apply(m.groundUnder[th],surface);
    }
    m.decal = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.52,
      depthWrite: false, toneMapped: false, side: THREE.DoubleSide
    });
    var poolTex = makePoolTexture();
    m.pool = new THREE.MeshBasicMaterial({
      map: poolTex, vertexColors: true, transparent: true, opacity: 0.68,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide
    });
    m.ada = new THREE.MeshBasicMaterial({
      map: adaTexture(), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide
    });
    _materials = m;
    return m;
  }
  function makePoolTexture() {
    var S = 64;
    var cv = inkCanvas(S,S);
    var g = cv.getContext('2d');
    var grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, 'rgba(255,255,255,.95)');
    grd.addColorStop(0.28, 'rgba(255,255,255,.55)');
    grd.addColorStop(0.62, 'rgba(255,255,255,.16)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    var t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }
  var _adaTex = null;
  function adaTexture() {
    if (_adaTex) return _adaTex;
    var S = 128, cv = inkCanvas(S,S);
    var g = cv.getContext('2d');
    g.clearRect(0, 0, S, S);
    g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.arc(47, 84, 24, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(57, 84); g.lineTo(57, 54); g.lineTo(81, 54); g.stroke();
    g.beginPath(); g.moveTo(57, 54); g.lineTo(57, 38); g.stroke();
    g.beginPath(); g.arc(47, 29, 9, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(81, 54); g.lineTo(81, 70); g.lineTo(93, 70); g.stroke();
    g.beginPath(); g.moveTo(81, 54); g.lineTo(91, 45); g.stroke();
    var t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    _adaTex = t;
    return t;
  }
  return {C, CAR_COLS, CONTAINER_SIZE, CONT_COLS, GROUND_THEMES, SIGN, asC, getMaterials, mulC, shadeC,
    tileUV};
}
