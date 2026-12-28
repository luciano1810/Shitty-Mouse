// 天气初始化时一次性生成。
function weatherTextures(){
  function canvasTex(w, h, draw){
    const c = inkCanvas(w,h);
    const g = c.getContext('2d');
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function softDotTexture(size){
    return canvasTex(size || 64, size || 64, (g, w, h) => {
      const gr = g.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.35, 'rgba(255,255,255,0.75)');
      gr.addColorStop(0.75, 'rgba(255,255,255,0.20)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
  }
  const texDot = softDotTexture(64);
  const texSnow = canvasTex(48, 48, (g, w, h) => {
    const gr = g.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.26, 'rgba(240,248,255,0.96)');
    gr.addColorStop(0.62, 'rgba(205,226,255,0.48)');
    gr.addColorStop(0.86, 'rgba(150,180,225,0.16)');
    gr.addColorStop(1, 'rgba(140,175,225,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.translate(w/2, h/2);
    g.strokeStyle = 'rgba(155,185,230,0.70)';
    g.lineWidth = 2.4;
    for (let i = 0; i < 6; i++){
      g.rotate(Math.PI / 3);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -w * 0.33); g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = 1.1;
    for (let i = 0; i < 6; i++){
      g.rotate(Math.PI / 3);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -w * 0.30); g.stroke();
    }
  });
  const texAsh = canvasTex(32, 32, (g, w, h) => {
    const gr = g.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const texAshFlake = canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    /* 不规则暗灰碎片：多个偏移小多边形叠在一起 */
    for (let k = 0; k < 5; k++){
      g.save();
      g.translate(w/2 + (Math.random() - 0.5) * 12, h/2 + (Math.random() - 0.5) * 12);
      g.rotate(Math.random() * Math.PI * 2);
      g.beginPath();
      const n = 5 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++){
        const a = i / n * Math.PI * 2;
        const r = w * (0.10 + Math.random() * 0.18);
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath();
      g.fillStyle = 'rgba(255,255,255,' + (0.22 + Math.random() * 0.30).toFixed(3) + ')';
      g.fill();
      g.restore();
    }
  });
  const texSplash = canvasTex(64, 64, (g, w, h) => {
    g.strokeStyle = 'rgba(255,255,255,0.90)';
    g.lineWidth = 2.4;
    /* 不规则的水花环：半径抖动，不是完美圆 */
    for (let i = 0; i < 11; i++){
      const a0 = i / 11 * Math.PI * 2;
      const a1 = a0 + 0.38 + Math.random() * 0.32;
      const r = w * (0.25 + Math.random() * 0.10);
      g.beginPath(); g.arc(w/2, h/2, r, a0, a1); g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 1.2;
    g.beginPath(); g.arc(w/2, h/2, w*0.40, 0, Math.PI*2); g.stroke();
    /* 溅起的小水珠 */
    g.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 7; i++){
      const a = Math.random() * Math.PI * 2;
      const r = w * (0.28 + Math.random() * 0.18);
      g.beginPath(); g.arc(w/2 + Math.cos(a)*r, h/2 + Math.sin(a)*r, 1 + Math.random()*2, 0, Math.PI*2); g.fill();
    }
    const gr = g.createRadialGradient(w/2, h/2, 0, w/2, h/2, w*0.22);
    gr.addColorStop(0, 'rgba(255,255,255,0.30)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(w/2, h/2, w*0.22, 0, Math.PI*2); g.fill();
  });
  const texPrint = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = 'rgba(255,255,255,0.92)';
    /* 老鼠脚印：一个掌垫 + 三个脚趾 */
    g.beginPath(); g.ellipse(w*0.50, h*0.62, w*0.20, h*0.13, 0, 0, Math.PI*2); g.fill();
    g.beginPath(); g.ellipse(w*0.30, h*0.30, w*0.075, h*0.10, -0.5, 0, Math.PI*2); g.fill();
    g.beginPath(); g.ellipse(w*0.50, h*0.24, w*0.075, h*0.10, 0, 0, Math.PI*2); g.fill();
    g.beginPath(); g.ellipse(w*0.70, h*0.30, w*0.075, h*0.10, 0.5, 0, Math.PI*2); g.fill();
  });
  const texLeaf = canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.96)';
    g.beginPath();
    g.moveTo(w * 0.50, h * 0.06);
    g.bezierCurveTo(w * 0.94, h * 0.24, w * 0.82, h * 0.72, w * 0.50, h * 0.94);
    g.bezierCurveTo(w * 0.18, h * 0.72, w * 0.06, h * 0.24, w * 0.50, h * 0.06);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.20)';
    g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(w * 0.50, h * 0.14); g.lineTo(w * 0.50, h * 0.92); g.stroke();
    g.lineWidth = 0.8;
    for (let i = 0; i < 4; i++){
      const y = h * (0.30 + i * 0.14);
      g.beginPath(); g.moveTo(w * 0.50, y); g.lineTo(w * (0.30 - i * 0.02), y + h * 0.05); g.stroke();
      g.beginPath(); g.moveTo(w * 0.50, y); g.lineTo(w * (0.70 + i * 0.02), y + h * 0.05); g.stroke();
    }
  });
  const texCover = canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 60; i++){
      const x = Math.random() * w, y = Math.random() * h;
      const r = 8 + Math.random() * 22;
      const a = 0.08 + Math.random() * 0.16;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(220,232,248,' + a.toFixed(3) + ')');
      gr.addColorStop(0.55, 'rgba(200,215,235,' + (a * 0.5).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 120; i++){
      g.fillStyle = 'rgba(230,240,255,' + (0.04 + Math.random() * 0.10).toFixed(3) + ')';
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3);
    }
  });
  const texCloud = canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 90; i++){
      const x = Math.random() * w, y = Math.random() * h;
      const r = 16 + Math.random() * 60;
      const a = 0.05 + Math.random() * 0.20;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(3) + ')');
      gr.addColorStop(0.5, 'rgba(255,255,255,' + (a * 0.55).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  });
  return {texDot,texSnow,texAsh,texAshFlake,texSplash,texPrint,texLeaf,texCover,texCloud};
}

// 提交层把点转换为面向镜头的实例，尺寸和透明度分别来自 aSize、aAlpha。
function weatherPointMaterial(map, color, blending=THREE.NormalBlending){
  return new THREE.PointsMaterial({
    map, color, blending, transparent:true, depthWrite:false, fog:false
  });
}
