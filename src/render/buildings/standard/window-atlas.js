function facadeWindows(){
  const {rngFor} = FacadeSeed;
  function makeWindowAtlas(){
    const SIZE = 1024, CELLS = 8, CELL = SIZE / CELLS;
    const c = inkCanvas(SIZE,SIZE);
    const g = c.getContext('2d');
    g.clearRect(0, 0, SIZE, SIZE);

    function cellRect(i){
      return { x: (i % CELLS) * CELL, y: ((i / CELLS) | 0) * CELL, s: CELL };
    }
    function frame(ctx, r, col){
      ctx.strokeStyle = col || 'rgba(8,12,17,.92)';
      ctx.lineWidth = 7;
      ctx.strokeRect(r.x + 4, r.y + 4, r.s - 8, r.s - 8);
      ctx.strokeStyle = 'rgba(210,225,238,.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(r.x + 8, r.y + 8, r.s - 16, r.s - 16);
    }
    function pane(ctx, r, top, bottom){
      const gr = ctx.createLinearGradient(0, r.y + 10, 0, r.y + r.s - 10);
      gr.addColorStop(0, top); gr.addColorStop(1, bottom);
      ctx.fillStyle = gr;
      ctx.fillRect(r.x + 10, r.y + 10, r.s - 20, r.s - 20);
    }
    function blinds(ctx, r, col){
      ctx.save();
      ctx.strokeStyle = col; ctx.lineWidth = 3;
      for (let y = r.y + 20; y < r.y + r.s - 18; y += 12){
        ctx.beginPath(); ctx.moveTo(r.x + 14, y); ctx.lineTo(r.x + r.s - 14, y); ctx.stroke();
      }
      ctx.restore();
    }
    function reflection(ctx, r){
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#dff2ff';
      ctx.beginPath();
      ctx.moveTo(r.x + 16, r.y + r.s - 18);
      ctx.lineTo(r.x + r.s * 0.46, r.y + 14);
      ctx.lineTo(r.x + r.s * 0.64, r.y + 14);
      ctx.lineTo(r.x + 30, r.y + r.s - 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    function curtain(ctx, r, col){
      ctx.save();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(r.x + 10, r.y + 10);
      ctx.lineTo(r.x + 34, r.y + 10);
      ctx.lineTo(r.x + 64, r.y + r.s - 10);
      ctx.lineTo(r.x + 10, r.y + r.s - 10);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#1b2530';
      ctx.fillRect(r.x + 44, r.y + 18, 3, r.s - 36);
      ctx.fillRect(r.x + 68, r.y + 18, 3, r.s - 36);
      ctx.restore();
    }
    function furniture(ctx, r){
      ctx.save();
      ctx.globalAlpha = 0.48;
      ctx.fillStyle = '#2a2018';
      ctx.fillRect(r.x + 24, r.y + r.s * 0.58, r.s * 0.5, r.s * 0.18);
      ctx.fillRect(r.x + 40, r.y + r.s * 0.4, r.s * 0.18, r.s * 0.2);
      ctx.restore();
    }
    function litCell(i, r){
      const rnd = rngFor(0x77e1 + i * 313);
      const warm = i < 12;
      const x0 = r.x + 10, y0 = r.y + 10, w = r.s - 20, h = r.s - 20;
      g.fillStyle = 'rgba(8,11,15,.96)';
      g.fillRect(r.x, r.y, r.s, r.s);
      /* 整格亮起来：夜里 55–70% 的窗应该是清楚的暖光/冷光，不是小黑块。 */
      const gr = g.createLinearGradient(0, y0, 0, y0 + h);
      if (warm){
        gr.addColorStop(0, '#ffe7b0'); gr.addColorStop(0.5, '#f0b869'); gr.addColorStop(1, '#b46828');
      } else {
        gr.addColorStop(0, '#f4fcff'); gr.addColorStop(0.5, '#c2e2f0'); gr.addColorStop(1, '#6f9db8');
      }
      g.fillStyle = gr; g.fillRect(x0, y0, w, h);
      g.save(); g.globalAlpha = 0.72;
      g.fillStyle = warm ? 'rgba(255,248,224,.9)' : 'rgba(240,252,255,.9)';
      g.fillRect(x0 + 3, y0 + 3, w - 6, Math.max(5, h * 0.11));
      g.restore();
      /* 室内结构：百叶/窗帘/家具，少量即可，保留窗格可读性 */
      if (i === 1 || i === 5) blinds(g, r, warm ? 'rgba(120,74,32,.3)' : 'rgba(60,92,108,.28)');
      if (i === 2) curtain(g, r, warm ? 'rgba(140,86,42,.32)' : 'rgba(62,94,110,.3)');
      if (i === 3 || i === 7) furniture(g, r);
      if (i === 6){
        g.save(); g.globalAlpha = 0.32; g.fillStyle = warm ? '#8a5a2a' : '#4f7488';
        g.fillRect(x0 + 5, y0 + 18, 15, h - 30);
        g.fillRect(x0 + 28, y0 + 9, 11, h - 22);
        g.restore();
      }
      /* 窗框 + 中梃 */
      frame(g, r, warm ? 'rgba(40,26,12,.82)' : 'rgba(18,30,38,.82)');
      g.fillStyle = warm ? 'rgba(70,42,16,.35)' : 'rgba(34,58,70,.35)';
      g.fillRect(r.x + r.s * 0.5 - 1.5, r.y + 10, 3, r.s - 20);
      /* 少量室内遮挡，避免亮块死白 */
      g.save(); g.globalAlpha = 0.12; g.fillStyle = '#3a2412';
      for (let k = 0; k < 3; k++) g.fillRect(r.x + 14, r.y + 22 + rnd() * 78, r.s - 28, 2);
      g.restore();
    }

    /* 56–63：通高橱窗内景——暖黄/冷白灯光 + 货架 + 人影剪影 + 吊灯，让底商一眼是“亮着的店”。 */
    function shopInterior(i, r){
      const rnd = rngFor(0x5b0cafe + i * 733);
      const cool = i >= 60;
      const people = (i % 4) >= 2;
      const x0 = r.x + 10, y0 = r.y + 10, w = r.s - 20, h = r.s - 20;
      g.fillStyle = cool ? '#0b1418' : '#140f0a';
      g.fillRect(r.x, r.y, r.s, r.s);
      const gr = g.createLinearGradient(0, y0, 0, y0 + h);
      if (cool){
        gr.addColorStop(0, '#eaf8ff'); gr.addColorStop(0.5, '#b6dcec'); gr.addColorStop(1, '#5f90a8');
      } else {
        gr.addColorStop(0, '#fff2cf'); gr.addColorStop(0.5, '#ffc773'); gr.addColorStop(1, '#a5632c');
      }
      g.fillStyle = gr; g.fillRect(x0, y0, w, h);
      /* 天花板灯带 */
      g.save();
      g.globalAlpha = 0.85;
      g.fillStyle = cool ? '#ffffff' : '#fff8e2';
      g.fillRect(x0 + 6, y0 + 5, w - 12, 7);
      g.restore();
      /* 吊灯 */
      for (let k = 0; k < 3; k++){
        const lx = x0 + w * (0.22 + k * 0.28);
        g.strokeStyle = 'rgba(30,22,14,.55)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(lx, y0 + 8); g.lineTo(lx, y0 + 22); g.stroke();
        g.fillStyle = cool ? '#f4fdff' : '#fff4d0';
        g.beginPath(); g.arc(lx, y0 + 25, 4.5, 0, 6.283); g.fill();
      }
      /* 货架 */
      if (!people || i % 2 === 0){
        g.fillStyle = 'rgba(72,44,22,.78)';
        for (let s = 0; s < 3; s++){
          const sy = y0 + h * (0.36 + s * 0.2);
          g.fillRect(x0 + 8, sy, w - 16, 4);
          for (let b = 0; b < 5; b++){
            const bw = 8 + rnd() * 10, bh = 8 + rnd() * 8;
            const bx = x0 + 12 + b * ((w - 22) / 5) + rnd() * 3;
            g.fillStyle = ['#c9523e', '#e0b04e', '#4f8a6a', '#5d7fa8', '#d6d0c0', '#a45d8e'][(rnd() * 6) | 0];
            g.fillRect(bx, sy - bh, bw, bh);
          }
        }
      }
      /* 柜台 + 人影剪影 */
      g.fillStyle = 'rgba(38,24,14,.82)';
      g.fillRect(x0 + 4, y0 + h * 0.78, w - 8, h * 0.2);
      const np = people ? 2 : 1;
      for (let p = 0; p < np; p++){
        const px = x0 + w * (people ? (0.28 + p * 0.42) : 0.68) + (rnd() - 0.5) * 8;
        const py = y0 + h * 0.72;
        g.fillStyle = 'rgba(28,18,12,.86)';
        g.beginPath();
        g.arc(px, py - 34, 8.5, 0, 6.283);
        g.fill();
        g.beginPath();
        g.moveTo(px - 11, py); g.lineTo(px - 8, py - 25);
        g.quadraticCurveTo(px, py - 31, px + 8, py - 25);
        g.lineTo(px + 11, py); g.closePath(); g.fill();
      }
      /* 玻璃反光 + 窗框 */
      g.save();
      g.globalAlpha = 0.18; g.fillStyle = '#e8f6ff';
      g.beginPath();
      g.moveTo(x0 + 8, y0 + h - 6); g.lineTo(x0 + w * 0.44, y0 + 6);
      g.lineTo(x0 + w * 0.58, y0 + 6); g.lineTo(x0 + 26, y0 + h - 6);
      g.closePath(); g.fill();
      g.restore();
      g.fillStyle = 'rgba(10,10,12,.9)';
      g.fillRect(x0 + w * 0.5 - 1.5, y0, 3, h);
      frame(g, r, 'rgba(22,16,10,.9)');
    }

    /* 64 格：0-7 暗窗；8-15 亮窗；16-23 横向带窗；24-31 底商；32-39 暖帘；40-47 冷办公；48-55 暗玻璃；56-63 橱窗内景 */
    for (let i = 0; i < 64; i++){
      const r = cellRect(i);
      if (i >= 8 && i < 16) litCell(i, r);
      else if (i >= 16 && i < 24){
        g.fillStyle = 'rgba(7,10,14,.96)'; g.fillRect(r.x, r.y, r.s, r.s);
        pane(g, r, '#3b5668', '#12232d');
        if (i % 2){
          /* 亮带窗：只照亮中段，保留上下深色玻璃 */
          const gr = g.createLinearGradient(0, r.y + 34, 0, r.y + r.s - 34);
          gr.addColorStop(0, '#8fb0c4');
          gr.addColorStop(0.55, '#557f98');
          gr.addColorStop(1, '#345a70');
          g.fillStyle = gr; g.fillRect(r.x + 9, r.y + 36, r.s - 18, r.s - 72);
          g.save(); g.globalAlpha = .4; g.fillStyle = '#d8ecf8';
          g.fillRect(r.x + 9, r.y + 36, r.s - 18, 8); g.restore();
        }
        g.fillStyle = 'rgba(5,8,12,.9)';
        for (let x = r.x + 8; x < r.x + r.s - 8; x += 22) g.fillRect(x, r.y + 20, 3, r.s - 40);
        g.fillStyle = 'rgba(220,235,245,.16)'; g.fillRect(r.x + 8, r.y + 24, r.s - 16, 3);
        frame(g, r);
      }
      else if (i >= 24 && i < 32){
        g.fillStyle = 'rgba(12,10,8,.97)'; g.fillRect(r.x, r.y, r.s, r.s);
        const gr = g.createLinearGradient(0, r.y + 12, 0, r.y + r.s - 12);
        gr.addColorStop(0, i % 3 ? '#fff6d8' : '#e8fbff');
        gr.addColorStop(1, i % 3 ? '#ffb562' : '#9fd8e8');
        g.fillStyle = gr; g.fillRect(r.x + 10, r.y + 12, r.s - 20, r.s - 30);
        g.save(); g.globalAlpha = 0.4; g.fillStyle = '#2a1a0e';
        g.fillRect(r.x + 18, r.y + r.s * 0.55, r.s * 0.26, r.s * 0.2);
        g.fillRect(r.x + 56, r.y + r.s * 0.48, r.s * 0.3, r.s * 0.1);
        g.restore();
        g.fillStyle = 'rgba(8,6,4,.9)'; g.fillRect(r.x + 6, r.y + r.s - 20, r.s - 12, 12);
        frame(g, r, 'rgba(20,14,8,.9)');
      }
      else if (i >= 32 && i < 40){
        g.fillStyle = 'rgba(8,10,14,.97)'; g.fillRect(r.x, r.y, r.s, r.s);
        pane(g, r, '#ffe8c0', '#e0a05e'); curtain(g, r, 'rgba(120,72,40,.55)');
        blinds(g, r, 'rgba(120,80,44,.25)');
        frame(g, r);
      }
      else if (i >= 40 && i < 48){
        g.fillStyle = 'rgba(6,9,13,.97)'; g.fillRect(r.x, r.y, r.s, r.s);
        pane(g, r, '#eaf8ff', '#93b9d6'); blinds(g, r, 'rgba(90,130,158,.4)');
        frame(g, r);
      }
      else if (i >= 48 && i < 56){
        g.fillStyle = 'rgba(4,7,10,.98)'; g.fillRect(r.x, r.y, r.s, r.s);
        pane(g, r, '#263b49', '#070c11'); reflection(g, r);
        frame(g, r);
      }
      else {
        shopInterior(i, r);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    tex._releaseCanvas = true;
    return {
      tex, canvas: c, cols: CELLS, rows: CELLS, size: SIZE,
      uv: function(i){
        i = ((i % 64) + 64) % 64;
        const col = i % CELLS, row = (i / CELLS) | 0;
        const pad = 1.5 / SIZE;
        const u0 = col / CELLS + pad, u1 = (col + 1) / CELLS - pad;
        const v1 = 1 - row / CELLS - pad, v0 = 1 - (row + 1) / CELLS + pad;
        return { u0, v0, u1, v1 };
      }
    };
  }
  return {makeWindowAtlas};
}
