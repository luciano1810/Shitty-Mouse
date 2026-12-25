function textEffects(frame,kit){
  const {FONT_STACK, canvas2} = kit;
  const MAX_TEXT   = 26;
  const MAX_POP    = 10;
  /* =========================================================
     文字（canvas → sprite）
     ========================================================= */
  const texCache = new Map();
  let texTick = 0;
  let _probe = null;
  function probeCtx(){
    if (!_probe) _probe = canvas2(8, 8).getContext('2d');
    return _probe;
  }

  function cacheTex(key, w, h, draw){
    const hit = texCache.get(key);
    if (hit){ hit.last = ++texTick; return hit; }
    const c = canvas2(w, h);
    draw(c.getContext('2d'), c.width, c.height);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    const e = { tex, w: c.width, h: c.height, last: ++texTick };
    texCache.set(key, e);
    if (texCache.size > 200){
      const inUse = new Set();
      for (const arr of [textSprites, popSprites]){
        if (!arr) continue;
        for (const sp of arr){ if (sp.material && sp.material.map) inUse.add(sp.material.map); }
      }
      let oldest = null, ok = null;
      for (const [k, v] of texCache){
        if (v.last < texTick - 2 && !inUse.has(v.tex) && (!oldest || v.last < oldest.last)){ oldest = v; ok = k; }
      }
      if (ok){ texCache.get(ok).tex.dispose(); texCache.delete(ok); }
    }
    return e;
  }

  function textTexture(str, color, px){
    const txt = String(str === undefined ? '' : str);
    const fs = Math.max(18, Math.round(px || 42));
    const key = 't|' + fs + '|' + color + '|' + txt;
    const hit = texCache.get(key);
    if (hit){ hit.last = ++texTick; return hit; }
    /* 先测量宽度（共用一个测量 canvas，避免每帧新建） */
    const probe = probeCtx();
    probe.font = '700 ' + fs + 'px ' + FONT_STACK;
    const tw = Math.ceil(probe.measureText(txt).width);
    const w = Math.min(1024, tw + 28);
    const h = Math.ceil(fs * 1.62);
    return cacheTex(key, w, h, (g, W, H) => {
      g.clearRect(0, 0, W, H);
      g.font = '700 ' + fs + 'px ' + FONT_STACK;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = Math.max(4, fs * 0.16);
      g.strokeStyle = 'rgba(0,0,0,.72)';
      g.strokeText(txt, W / 2, H / 2 + 1);
      g.fillStyle = color || '#f0e4cc';
      g.fillText(txt, W / 2, H / 2 + 1);
    });
  }

  function makeSpritePool(n, order, opts){
    const arr = [];
    const o = opts || {};
    for (let i = 0; i < n; i++){
      const mat = new THREE.SpriteMaterial({
        transparent: true, opacity: 0, depthWrite: false,
        depthTest: o.depthTest !== false, fog: o.fog !== false
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.renderOrder = order || 20;
      frame.scene.add(sp);
      arr.push(sp);
    }
    return arr;
  }

  let textSprites = [], popSprites = [];
  function buildTexts(){
    textSprites = makeSpritePool(MAX_TEXT, 21, { fog: false, depthTest: false });
    popSprites = makeSpritePool(MAX_POP, 23, { fog: false, depthTest: false });
  }

  function setSpriteTex(sp, entry, hWorld){
    if (sp.material.map !== entry.tex){
      sp.material.map = entry.tex;
      sp.material.needsUpdate = true;
    }
    const w = hWorld * entry.w / entry.h;
    sp.scale.set(w, hWorld, 1);
  }

  function updateTexts({texts}, dt){
    const shown = Math.min(MAX_TEXT, texts.length);
    for (let i = 0; i < shown; i++){
      const t = texts[texts.length - shown + i];
      const sp = textSprites[i];
      const k = clamp(t.life / (t.max || 0.9), 0, 1);
      const entry = textTexture(t.txt, t.color, 44);
      const tx = w3x(t.x), tz = w3z(t.y);
      const tdist = Math.max(0.4, Math.hypot(tx - frame.camera.position.x, tz - frame.camera.position.z));
      const hWorld = clamp((t.size || 13) * 0.030, 0.22, 0.55) * clamp(tdist / 12, 0.40, 1.8);
      setSpriteTex(sp, entry, hWorld);
      sp.position.set(tx, frame.floorY + 0.68 + (1 - k) * 0.5, tz);
      sp.material.opacity = Math.min(1, k * 1.6);
      sp.visible = true;
    }
    for (let i = shown; i < textSprites.length; i++) textSprites[i].visible = false;

    /* popText：世界坐标，字号按 px 近似换算 */
    for (let i = 0; i < popSprites.length; i++) popSprites[i].visible = false;
    for (let i = 0; i < popList.length && i < MAX_POP; i++){
      const p = popList[i];
      const sp = popSprites[i];
      const k = clamp(p.life / p.max, 0, 1);
      const entry = textTexture(p.txt, p.color, 64);
      const pdist = Math.max(0.4, Math.hypot(p.x - frame.camera.position.x, p.z - frame.camera.position.z));
      const hWorld = (p.size < 3 ? 0.40 : clamp(p.size * 0.018, 0.26, 0.70)) * clamp(pdist / 12, 0.30, 2.0);
      setSpriteTex(sp, entry, hWorld);
      sp.position.set(p.x, (p.base ?? frame.floorY) + 1.32 + (1 - k) * .9, p.z);
      sp.material.opacity = k;
      sp.visible = true;
    }
    for (let i = popList.length - 1; i >= 0; i--){
      popList[i].life -= dt;
      if (popList[i].life <= 0) popList.splice(i, 1);
    }
  }
  const popList = [];
  function text(x, z, str, color, size, base){
    if (!frame.ready) return;
    popList.push({
      base,
      x: (typeof x === 'number' && isFinite(x)) ? x : 0,
      z: (typeof z === 'number' && isFinite(z)) ? z : 0,
      txt: str === undefined ? '' : String(str),
      color: color || '#f0e4cc',
      size: size || 1,
      life: 1.0, max: 1.0
    });
    while (popList.length > MAX_POP) popList.shift();
  }

  function reset(){
    popList.length=0;
    for(const sprite of textSprites)sprite.visible=false;
    for(const sprite of popSprites)sprite.visible=false;
  }
  function stats(){
    return {
      texts:textSprites.filter(s=>s.visible).length,
      pops:popSprites.filter(s=>s.visible).length
    };
  }
  return {buildTexts,updateTexts,text,stats,reset};
}
