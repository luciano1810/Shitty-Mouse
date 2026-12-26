function fixtureSigns(city,catalog){
  const {districtPalettes}=catalog;
  function roundRect(g, x, y, w, h, r){
    const rr = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.lineTo(x + w - rr, y);
    g.quadraticCurveTo(x + w, y, x + w, y + rr);
    g.lineTo(x + w, y + h - rr);
    g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    g.lineTo(x + rr, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - rr);
    g.lineTo(x, y + rr);
    g.quadraticCurveTo(x, y, x + rr, y);
    g.closePath();
  }
  function makePoolTexture(){
    const c = inkCanvas(128, 128), g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 2, 64, 64, 63);
    grd.addColorStop(0, 'rgba(255,236,196,0.82)');
    grd.addColorStop(0.20, 'rgba(255,206,140,0.52)');
    grd.addColorStop(0.50, 'rgba(255,172,92,0.20)');
    grd.addColorStop(0.80, 'rgba(255,140,58,0.05)');
    grd.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }

  function makeBillboardTexture(variant){
    const W = 768, BAND = 448, N = 4, H = BAND * N;
    const c = inkCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#05070a'; g.fillRect(0, 0, W, H);

    const ADS = {
      city:   { bg: ['#081826', '#12344e', '#06121d'], accent: '#7fe3ff', glow: '#4fe6ff', title: '潮湾', sub: '不夜城', box: 'BAY CITY', foot: 'SHITTY MOUSE · NIGHT DISTRICT', titleSize: 156 },
      sky:    { bg: ['#0a1d24', '#184a52', '#071318'], accent: '#8ff5e4', glow: '#3fe0c8', title: '360°', sub: '观景塔', box: 'SKY DECK', foot: '城市全景 · 顶层观景台', titleSize: 132 },
      arcade: { bg: ['#101a0c', '#274a18', '#081006'], accent: '#b8ff7a', glow: '#65e02e', title: 'PLAY', sub: '电玩城', box: 'ARCADE 24H', foot: 'TOKEN · 2F · 霓虹街机', titleSize: 146 },
      neon:   { bg: ['#1a0a22', '#3a1048', '#130718'], accent: '#ff9ed8', glow: '#ff49b0', title: 'NEON', sub: '夜行 · 拉面', box: 'OPEN 24H', foot: 'NOODLE BAR · 2F · 观景平台', titleSize: 132 },
      hotel:  { bg: ['#1c1408', '#4a3410', '#120c05'], accent: '#ffe3af', glow: '#ffb23e', title: 'HOTEL', sub: '白帆旅馆', box: 'VACANCY', foot: '24H FRONT DESK · 电梯直达', titleSize: 120 },
      market: { bg: ['#06181c', '#0c3a42', '#041013'], accent: '#bff7ff', glow: '#36cfe0', title: '鱼市', sub: '东埠水产', box: 'FRESH DAILY', foot: 'PIER 3 · 05:00 · 码头直送', titleSize: 128 }
    };
    const order = variant === 0
      ? ['city', 'sky', 'arcade', 'neon']
      : ['neon', 'city', 'hotel', 'market'];

    function drawAd(i, key){
      const A = ADS[key], y0 = i * BAND;
      g.save();
      g.beginPath(); g.rect(0, y0, W, BAND); g.clip();

      const grd = g.createLinearGradient(0, y0, W, y0 + BAND);
      grd.addColorStop(0, A.bg[0]);
      grd.addColorStop(0.55, A.bg[1]);
      grd.addColorStop(1, A.bg[2]);
      g.fillStyle = grd; g.fillRect(0, y0, W, BAND);

      /* 网格 + 扫描线 */
      g.strokeStyle = 'rgba(255,255,255,.08)';
      g.lineWidth = 2;
      for (let gy = 0; gy <= BAND; gy += 28){
        g.beginPath(); g.moveTo(0, y0 + gy); g.lineTo(W, y0 + gy); g.stroke();
      }
      for (let gx = 0; gx <= W; gx += 48){
        g.beginPath(); g.moveTo(gx, y0); g.lineTo(gx, y0 + BAND); g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,.10)';
      for (let sy = 0; sy < BAND; sy += 4) g.fillRect(0, y0 + sy, W, 1);

      /* 简单图形：城市剪影 / 面碗 / 塔尖 / 街机 */
      g.save();
      g.globalAlpha = 0.30;
      g.fillStyle = A.accent;
      if (key === 'city' || key === 'sky'){
        for (let b = 0; b < 9; b++){
          const bw = 36 + (b * 17) % 52;
          const bh = 70 + (b * 53) % 160;
          g.fillRect(60 + b * 72, y0 + BAND - 60 - bh, bw, bh);
        }
      } else if (key === 'neon' || key === 'market'){
        g.beginPath(); g.arc(W - 120, y0 + 120, 60, 0, Math.PI * 2); g.fill();
        g.strokeStyle = A.accent; g.lineWidth = 8;
        g.beginPath(); g.arc(W - 120, y0 + 120, 92, 0.2, Math.PI - 0.2); g.stroke();
      } else if (key === 'arcade'){
        for (let k = 0; k < 7; k++){
          g.beginPath(); g.arc(W - 110, y0 + 90 + k * 34, 10, 0, Math.PI * 2); g.fill();
        }
      } else {
        g.fillRect(W - 240, y0 + 84, 150, 70);
        g.fillRect(W - 250, y0 + 160, 170, 12);
      }
      g.restore();

      /* 标题与文字 */
      g.save();
      g.textAlign = 'center';
      g.shadowBlur = 24;
      g.shadowColor = A.glow;
      g.fillStyle = A.accent;
      g.font = '900 ' + A.titleSize + 'px "Arial Black", "PingFang SC", "Microsoft YaHei", sans-serif';
      g.fillText(A.title, W / 2, y0 + 184);

      g.shadowColor = A.glow;
      g.fillStyle = 'rgba(255,255,255,.92)';
      g.font = '800 58px "PingFang SC", "Microsoft YaHei", sans-serif';
      g.fillText(A.sub, W / 2, y0 + 258);

      g.shadowBlur = 0;
      g.strokeStyle = 'rgba(255,255,255,.88)';
      g.lineWidth = 6;
      g.strokeRect(W / 2 - 168, y0 + 290, 336, 74);
      g.fillStyle = 'rgba(255,255,255,.96)';
      g.font = '800 46px "PingFang SC", "Arial", sans-serif';
      g.fillText(A.box, W / 2, y0 + 342);

      g.shadowBlur = 10;
      g.shadowColor = A.glow;
      g.fillStyle = 'rgba(255,255,255,.66)';
      g.font = '600 24px "PingFang SC", "Arial", sans-serif';
      g.fillText(A.foot, W / 2, y0 + 406);
      g.restore();

      /* 分隔边框 */
      g.strokeStyle = A.accent;
      g.globalAlpha = 0.78;
      g.lineWidth = 9;
      g.strokeRect(5, y0 + 5, W - 10, BAND - 10);
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(255,255,255,.09)';
      g.fillRect(0, y0, W, 8);
      g.restore();
    }

    for (let i = 0; i < N; i++) drawAd(i, order[i]);

    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function makeNeonTexture(){
    const CW = 256, H = Math.round(CW*2.60/.94), W = CW * 4;
    const c = inkCanvas(W, H), g = c.getContext('2d');
    g.clearRect(0, 0, W, H);

    function frame(ox, color, glow){
      g.save();
      g.shadowBlur = 20;
      g.shadowColor = glow;
      g.strokeStyle = color;
      g.lineWidth = 7;
      g.strokeRect(ox + 10, 10-dy, CW - 20, H - 20);
      g.restore();
    }
    function text(ox, txt, y, size, color, glow, weight){
      g.save();
      g.textAlign = 'center';
      g.shadowBlur = 22;
      g.shadowColor = glow;
      g.fillStyle = color;
      g.font = (weight || 900) + ' ' + size + 'px "PingFang SC", "Microsoft YaHei", "Arial", sans-serif';
      g.fillText(txt, ox + CW / 2, y);
      g.restore();
    }

    // 加高底布，图形连同字形按原像素等比居中，外框仍贴近灯箱四边。
    const dy=(H-512)*.5;
    g.save();g.translate(0,dy);
    /* 0 拉面 */
    frame(0, '#ff6db4', '#ff3d9a');
    text(0, '拉面', 138, 92, '#ffd6ea', '#ff2d8e');
    text(0, 'RAMEN', 200, 44, '#c9f7ff', '#20d7ff', 800);
    g.save();
    g.strokeStyle = '#ffd6ea'; g.lineWidth = 6; g.shadowBlur = 18; g.shadowColor = '#ff3d9a';
    g.beginPath(); g.arc(CW / 2, 258, 46, 0.15, Math.PI - 0.15); g.stroke();
    g.beginPath(); g.moveTo(CW / 2 - 52, 252); g.lineTo(CW / 2 + 52, 252); g.stroke();
    for (let i = 0; i < 3; i++){
      g.beginPath();
      g.moveTo(CW / 2 - 26 + i * 26, 236);
      g.quadraticCurveTo(CW / 2 - 14 + i * 26, 214, CW / 2 - 2 + i * 26, 236);
      g.stroke();
    }
    g.restore();
    text(0, '24H', 358, 52, '#fff3c4', '#ffd34d', 800);
    text(0, 'OPEN', 402, 28, '#c9f7ff', '#20d7ff', 700);

    /* 1 酒吧 */
    const ox1 = CW;
    frame(ox1, '#7fe3ff', '#20b7ff');
    text(ox1, '酒吧', 138, 92, '#d9f8ff', '#20d7ff');
    text(ox1, 'BAR', 202, 46, '#ffd6ea', '#ff3d9a', 800);
    g.save();
    g.strokeStyle = '#d9f8ff'; g.lineWidth = 6; g.shadowBlur = 18; g.shadowColor = '#20b7ff';
    g.beginPath(); g.moveTo(ox1 + 76, 228); g.lineTo(ox1 + 180, 228); g.lineTo(ox1 + 128, 286); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(ox1 + 128, 286); g.lineTo(ox1 + 128, 318); g.stroke();
    g.beginPath(); g.moveTo(ox1 + 100, 318); g.lineTo(ox1 + 156, 318); g.stroke();
    g.restore();
    text(ox1, 'COCKTAIL', 368, 27, '#c9f7ff', '#20d7ff', 700);
    text(ox1, 'OPEN', 414, 30, '#ffd6ea', '#ff3d9a', 800);

    /* 2 旅馆 */
    const ox2 = CW * 2;
    frame(ox2, '#ffc45e', '#ff9a2e');
    text(ox2, '旅馆', 138, 92, '#fff2d2', '#ff9a2e');
    text(ox2, 'HOTEL', 202, 40, '#ffe3af', '#ff9a2e', 800);
    g.save();
    g.strokeStyle = '#fff2d2'; g.lineWidth = 6; g.shadowBlur = 16; g.shadowColor = '#ff9a2e';
    g.strokeRect(ox2 + 54, 246, 148, 62);
    g.beginPath(); g.moveTo(ox2 + 54, 278); g.lineTo(ox2 + 202, 278); g.stroke();
    g.beginPath(); g.arc(ox2 + 94, 264, 14, 0, Math.PI * 2); g.stroke();
    g.restore();
    text(ox2, 'VACANCY', 362, 27, '#ffe3af', '#ff9a2e', 700);
    text(ox2, '24H', 412, 36, '#fff2d2', '#ff9a2e', 800);

    /* 3 电玩 */
    const ox3 = CW * 3;
    frame(ox3, '#7dff9e', '#20c96a');
    text(ox3, '电玩', 138, 92, '#d9ffe3', '#20c96a');
    text(ox3, 'ARCADE', 202, 34, '#c9ffd8', '#20c96a', 800);
    g.save();
    g.strokeStyle = '#d9ffe3'; g.lineWidth = 6; g.shadowBlur = 18; g.shadowColor = '#20c96a';
    g.beginPath(); g.arc(ox3 + 94, 278, 30, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(ox3 + 164, 268, 18, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(ox3 + 54, 318); g.lineTo(ox3 + 202, 318); g.stroke();
    g.restore();
    text(ox3, 'PLAY', 366, 34, '#c9ffd8', '#20c96a', 800);
    text(ox3, 'TOKEN', 412, 24, '#d9ffe3', '#20c96a', 700);
    g.restore();

    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }

  function makeSignAtlas(){
    const S = 512, cell = 128, c = inkCanvas(S, S*2), g = c.getContext('2d');
    g.fillStyle = '#10151a'; g.fillRect(0, 0, S, S*2);

    function base(i, bg, fg, label, sub){
      const x = (i % 4) * cell, y = Math.floor(i / 4) * cell;
      g.fillStyle = bg; g.fillRect(x, y, cell, cell);
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3;
      g.strokeRect(x + 4, y + 4, cell - 8, cell - 8);
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.font = '800 30px "PingFang SC", "Microsoft YaHei", sans-serif';
      if (label) g.fillText(label, x + cell / 2, y + cell - 22);
      if (sub){
        g.font = '600 15px "Arial", sans-serif';
        g.fillText(sub, x + cell / 2, y + cell - 6);
      }
    }
    function cellXY(i){ return { x: (i % 4) * cell, y: Math.floor(i / 4) * cell }; }

    /* 0 公交 */
    base(0, '#1557a0', '#eaf4ff', 'BUS', '');
    {
      const p = cellXY(0);
      g.fillStyle = '#f3f8ff';
      roundRect(g, p.x + 24, p.y + 26, 80, 50, 9); g.fill();
      g.fillStyle = '#1557a0';
      g.fillRect(p.x + 30, p.y + 34, 26, 16);
      g.fillRect(p.x + 62, p.y + 34, 26, 16);
      g.fillStyle = '#0c2748';
      g.beginPath(); g.arc(p.x + 42, p.y + 78, 8, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(p.x + 86, p.y + 78, 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffd34d'; g.fillRect(p.x + 20, p.y + 18, 88, 6);
    }

    /* 1 导览 */
    base(1, '#1c7e77', '#effffb', 'MAP', 'BAY CITY');
    {
      const p = cellXY(1);
      g.strokeStyle = 'rgba(240,255,252,.8)'; g.lineWidth = 4;
      g.beginPath();
      g.moveTo(p.x + 28, p.y + 80); g.lineTo(p.x + 52, p.y + 46);
      g.lineTo(p.x + 74, p.y + 62); g.lineTo(p.x + 102, p.y + 28);
      g.stroke();
      g.fillStyle = '#ffd34d';
      g.beginPath(); g.arc(p.x + 102, p.y + 28, 8, 0, Math.PI * 2); g.fill();
    }

    /* 2 出租 */
    base(2, '#f2c53d', '#1a1510', 'TAXI', '');
    {
      const p = cellXY(2);
      g.fillStyle = '#151515';
      for (let i = 0; i < 8; i++) g.fillRect(p.x + 16 + (i % 2) * 8, p.y + 66 + Math.floor(i / 4) * 8, 8, 8);
      g.fillStyle = '#1a1510'; g.fillRect(p.x + 26, p.y + 46, 76, 16);
    }

    /* 3 人行横道 */
    base(3, '#1b5fa8', '#f2f8ff', '', 'CROSS');
    {
      const p = cellXY(3);
      g.fillStyle = '#f2f8ff';
      for (let i = 0; i < 4; i++) g.fillRect(p.x + 18 + i * 24, p.y + 88, 16, 22);
      g.beginPath(); g.arc(p.x + 64, p.y + 28, 10, 0, Math.PI * 2); g.fill();
      g.fillRect(p.x + 58, p.y + 38, 12, 26);
      g.save(); g.translate(p.x + 64, p.y + 56); g.rotate(-0.45); g.fillRect(-4, 0, 8, 24); g.restore();
      g.save(); g.translate(p.x + 64, p.y + 56); g.rotate(0.5); g.fillRect(-4, 0, 8, 24); g.restore();
      g.save(); g.translate(p.x + 64, p.y + 62); g.rotate(-0.9); g.fillRect(-4, 0, 8, 24); g.restore();
      g.save(); g.translate(p.x + 64, p.y + 62); g.rotate(0.9); g.fillRect(-4, 0, 8, 24); g.restore();
    }

    /* 4 停车 */
    base(4, '#1b5fa8', '#f2f8ff', 'P', 'PARKING');
    {
      const p = cellXY(4);
      g.font = '900 72px "Arial Black", sans-serif';
      g.fillStyle = '#f2f8ff';
      g.fillText('P', p.x + 64, p.y + 92);
    }

    /* 5 咖啡 */
    base(5, '#5a3524', '#ffead8', 'CAFE', '');
    {
      const p = cellXY(5);
      g.strokeStyle = '#ffead8'; g.lineWidth = 5;
      roundRect(g, p.x + 34, p.y + 44, 52, 38, 8); g.stroke();
      g.beginPath(); g.arc(p.x + 88, p.y + 60, 16, -Math.PI / 2, Math.PI / 2); g.stroke();
      g.beginPath(); g.moveTo(p.x + 46, p.y + 30); g.quadraticCurveTo(p.x + 54, p.y + 16, p.x + 62, p.y + 30); g.stroke();
    }

    /* 6 拉面 */
    base(6, '#a5232b', '#fff2e8', '拉面', 'RAMEN');
    {
      const p = cellXY(6);
      g.fillStyle = '#fff2e8';
      g.beginPath(); g.arc(p.x + 64, p.y + 56, 34, 0, Math.PI); g.fill();
      g.fillRect(p.x + 26, p.y + 52, 76, 7);
      g.strokeStyle = '#fff2e8'; g.lineWidth = 4;
      for (let i = 0; i < 3; i++){
        g.beginPath(); g.moveTo(p.x + 46 + i * 16, p.y + 26);
        g.quadraticCurveTo(p.x + 54 + i * 16, p.y + 12, p.x + 62 + i * 16, p.y + 26); g.stroke();
      }
    }

    /* 7 24H */
    base(7, '#0c1a14', '#63f5a8', '24H', 'OPEN');
    {
      const p = cellXY(7);
      g.strokeStyle = '#63f5a8'; g.lineWidth = 4;
      g.strokeRect(p.x + 14, p.y + 14, cell - 28, cell - 28);
    }

    /* 8 地铁 */
    base(8, '#2a2d33', '#f3f5f8', 'M', 'METRO');
    {
      const p = cellXY(8);
      g.font = '900 74px "Arial Black", sans-serif';
      g.fillStyle = '#f3f5f8'; g.fillText('M', p.x + 64, p.y + 90);
    }

    /* 9 公园 */
    base(9, '#2f6b39', '#e9ffe6', 'PARK', '');
    {
      const p = cellXY(9);
      g.fillStyle = '#e9ffe6';
      g.beginPath(); g.arc(p.x + 64, p.y + 44, 25, 0, Math.PI * 2); g.fill();
      g.fillRect(p.x + 59, p.y + 60, 10, 34);
      g.fillStyle = '#2f6b39';
      g.beginPath(); g.arc(p.x + 56, p.y + 38, 7, 0, Math.PI * 2); g.fill();
    }

    /* 10 警示条 */
    {
      const p = cellXY(10);
      g.fillStyle = '#e8b02a'; g.fillRect(p.x, p.y, cell, cell);
      g.fillStyle = '#151515';
      for (let i = -4; i < 10; i++){
        g.save(); g.translate(p.x + i * 20, p.y); g.rotate(-0.6);
        g.fillRect(0, -20, 11, 200); g.restore();
      }
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(p.x + 4, p.y + 4, cell - 8, cell - 8);
      g.fillStyle = '#ffe9a8'; g.font = '800 24px "PingFang SC", sans-serif';
      g.textAlign = 'center'; g.fillText('施工', p.x + 64, p.y + 74);
    }

    /* 11 促销 */
    base(11, '#d83f86', '#fff2f8', 'SALE', '');
    {
      const p = cellXY(11);
      g.fillStyle = '#fff2f8'; g.font = '900 54px "Arial Black", sans-serif';
      g.fillText('50%', p.x + 64, p.y + 70);
    }

    /* 12 电话 */
    base(12, '#1c6b68', '#e9fffb', 'TEL', '');
    {
      const p = cellXY(12);
      g.strokeStyle = '#e9fffb'; g.lineWidth = 6;
      roundRect(g, p.x + 34, p.y + 26, 60, 50, 10); g.stroke();
      g.beginPath(); g.arc(p.x + 64, p.y + 48, 10, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(p.x + 52, p.y + 62); g.quadraticCurveTo(p.x + 64, p.y + 72, p.x + 76, p.y + 62); g.stroke();
    }

    /* 13 鱼市 */
    base(13, '#1d6c8c', '#e8f9ff', '鱼市', 'FISH');
    {
      const p = cellXY(13);
      g.fillStyle = '#e8f9ff';
      g.beginPath(); g.ellipse(p.x + 58, p.y + 54, 30, 17, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(p.x + 84, p.y + 54); g.lineTo(p.x + 104, p.y + 40); g.lineTo(p.x + 104, p.y + 68); g.closePath(); g.fill();
      g.fillStyle = '#1d6c8c'; g.beginPath(); g.arc(p.x + 44, p.y + 50, 4, 0, Math.PI * 2); g.fill();
    }

    /* 14 酒店 */
    base(14, '#5a3b8c', '#f2ecff', 'HOTEL', '');
    {
      const p = cellXY(14);
      g.fillStyle = '#f2ecff';
      for (let i = 0; i < 3; i++) g.fillRect(p.x + 26 + i * 26, p.y + 38, 18, 42);
      g.fillRect(p.x + 20, p.y + 80, 88, 6);
    }

    /* 15 营业 */
    base(15, '#101c22', '#5fe8ff', 'OPEN', '');
    {
      const p = cellXY(15);
      g.strokeStyle = '#5fe8ff'; g.lineWidth = 4;
      g.strokeRect(p.x + 12, p.y + 12, cell - 24, cell - 24);
    }

    // 仍使用同一张站牌图集。街区名使用完整地块归属，避免把白帆北等
    // 地名折叠成与主城相同的“住宅区”，也不为每块地名牌创建新材质。
    for(const d of city.districts){
      const panel=districtPalettes.get(d.id)?.plate;
      if(!panel)continue;
      const p=cellXY(panel);
      g.fillStyle='#183039';g.fillRect(p.x,p.y,cell,cell);
      g.fillStyle=d.color;g.fillRect(p.x+3,p.y+46,5,36);
      g.fillStyle='#fff5db';g.font='700 26px "PingFang SC", sans-serif';
      g.textAlign='center';g.textBaseline='middle';
      g.fillText(d.name,p.x+67,p.y+64,109);
    }
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }

  function cellUV(cell){
    const col = cell % 4, row = Math.floor(cell / 4);
    const pad = 0.006, trim=cell>=16?44/1024:pad*.5;
    return [
      col / 4 + pad, 1 - (row + 1) / 8 + trim,
      (col + 1) / 4 - pad, 1 - row / 8 - trim
    ];
  }
  function buildTextures(){
    return {
      pool: makePoolTexture(),
      billboard0: makeBillboardTexture(0),
      billboard1: makeBillboardTexture(1),
      neon: makeNeonTexture(),
      sign: makeSignAtlas()
    };
  }
  return {buildTextures, cellUV};
}
