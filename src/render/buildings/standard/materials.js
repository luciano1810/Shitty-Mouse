function facadeMaterials(state,options){
  const {FACADE_COLS, FACADE_ROWS}=options;
  const {hashStr} = CityMath;
  const {mixHex} = ColorHex;
  const {rngFor} = FacadeSeed;
  function makeFacadeTexture(type, variant){
    const W = 256, H = 512;
    const canvas = inkCanvas(W,H);
    const g = canvas.getContext('2d');
    const em = inkCanvas(W,H);
    const e = em.getContext('2d');
    e.fillStyle = '#000'; e.fillRect(0, 0, W, H);

    const rnd = rngFor(0xc0ffee + hashStr(type) + variant * 7919);
    const cols = FACADE_COLS, rows = FACADE_ROWS;
    const cw = W / cols, ch = H / rows;

    /* 墙体基底：故意偏亮，最终由顶点色染色 */
    const wallTop = type === 'brick' ? '#b09080' : (type === 'metal' ? '#a8b2b8' : (type === 'neon' ? '#7a7e8e' : (type === 'glass' ? '#8a9aa4' : '#bdb8ac')));
    const wallBot = type === 'brick' ? '#7a584a' : (type === 'metal' ? '#6a747a' : (type === 'neon' ? '#4a4e5a' : (type === 'glass' ? '#52646e' : '#7a766e')));
    const wg = g.createLinearGradient(0, 0, 0, H);
    wg.addColorStop(0, wallTop); wg.addColorStop(1, wallBot);
    g.fillStyle = wg; g.fillRect(0, 0, W, H);

    if (type === 'brick'){
      g.globalAlpha = 0.22;
      for (let y = 0; y < H; y += 9){
        g.fillStyle = (y / 9) % 2 ? '#5e3e32' : '#d8b8a6';
        g.fillRect(0, y, W, 1.2);
      }
      for (let y = 0; y < H; y += 9){
        for (let x = ((y / 9) % 2) * 8; x < W; x += 16){
          g.fillStyle = 'rgba(70,42,32,.25)'; g.fillRect(x, y, 1, 9);
        }
      }
    } else if (type === 'concrete'){
      g.globalAlpha = 0.2;
      for (let y = 0; y < H; y += 64){
        g.fillStyle = '#5f5b52'; g.fillRect(0, y, W, 2);
        g.fillStyle = '#e0dcd2'; g.fillRect(0, y + 2, W, 1);
      }
      for (let i = 0; i < 300; i++){
        g.fillStyle = rnd() < 0.5 ? 'rgba(60,58,52,.15)' : 'rgba(235,232,220,.12)';
        g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2);
      }
    } else if (type === 'metal'){
      g.globalAlpha = 0.3;
      for (let x = 0; x < W; x += 7){
        g.fillStyle = x % 14 ? '#59646b' : '#e2e8ea';
        g.fillRect(x, 0, 1.5, H);
      }
      g.globalAlpha = 0.16;
      for (let y = 0; y < H; y += 48){ g.fillStyle = '#3c464c'; g.fillRect(0, y, W, 2); }
    } else if (type === 'glass'){
      g.globalAlpha = 0.2;
      for (let y = 0; y < H; y += 64){ g.fillStyle = '#7fb6ce'; g.fillRect(0, y, W, 8); }
    } else if (type === 'neon'){
      g.globalAlpha = 0.35;
      for (let x = 22; x < W; x += 62){
        g.fillStyle = x % 124 ? '#ff5f8a' : '#59e0c0';
        g.fillRect(x, 0, 3, H);
      }
    }
    g.globalAlpha = 1;

    const litRatio = 0.55 + rnd() * 0.15;
    const warm = type !== 'glass' || (variant % 2 === 0);
    for (let row = 0; row < rows; row++){
      const litFlags = [];
      for (let col = 0; col < cols; col++) litFlags.push(rnd() < litRatio);
      if (litFlags.every(Boolean)) litFlags[(rnd() * cols) | 0] = false;
      if (litFlags.every(function(v){ return !v; })) litFlags[(rnd() * cols) | 0] = true;
      for (let col = 0; col < cols; col++){
        const x = col * cw, y = row * ch;
        // 按实际开间和层高缩放中景玻璃，减少切换精细窗框时的跳变。
        const mx = type === 'glass' ? 2.5 : (type === 'metal' ? 8 : 9);
        const my = type === 'glass' ? 6.5 : (type === 'metal' ? 14 : 11);
        const ww = cw - mx * 2, hh = ch - my * 2;
        const lit = litFlags[col];
        /* 窗框 + 深色玻璃；亮窗只在内部亮一块，中景不会变成白瓷砖 */
        g.fillStyle = 'rgba(24,27,30,.9)';
        g.fillRect(x + mx - 3, y + my - 3, ww + 6, hh + 6);
        const gg = g.createLinearGradient(0, y + my, 0, y + my + hh);
        gg.addColorStop(0, type === 'glass' ? '#2d4756' : '#2a3b45');
        gg.addColorStop(1, '#0a1218');
        g.fillStyle = gg; g.fillRect(x + mx, y + my, ww, hh);
        const ix = x + mx + ww * 0.2, iy = y + my + hh * 0.16;
        const iw = ww * 0.6, ih = hh * 0.66;
        if (lit){
          const lg = g.createLinearGradient(0, iy, 0, iy + ih);
          lg.addColorStop(0, warm ? '#ffe0a4' : '#e8f8ff');
          lg.addColorStop(0.55, warm ? '#e0a25a' : '#a8d2e6');
          lg.addColorStop(1, warm ? '#8a4c20' : '#4f7f9e');
          g.fillStyle = lg; g.fillRect(ix, iy, iw, ih);
          g.save(); g.globalAlpha = 0.62;
          g.fillStyle = warm ? 'rgba(255,240,205,.72)' : 'rgba(230,250,255,.65)';
          g.fillRect(ix + 1, iy + 1, iw - 2, Math.max(2, ih * 0.16));
          g.restore();
          e.save();
          const eg = e.createLinearGradient(0, iy, 0, iy + ih);
          eg.addColorStop(0, warm ? '#ffcf86' : '#d8f2ff');
          eg.addColorStop(0.55, warm ? '#e8a04c' : '#9ed0e8');
          eg.addColorStop(1, warm ? '#a05820' : '#4f88a8');
          e.fillStyle = eg;
          e.shadowColor = warm ? 'rgba(255,190,110,.75)' : 'rgba(180,225,255,.7)';
          e.shadowBlur = 7;
          e.fillRect(ix, iy, iw, ih);
          e.restore();
        }
        /* 竖向中挺 */
        if (type === 'glass' || type === 'metal' || col % 2 === 0){
          g.fillStyle = 'rgba(20,25,30,.5)';
          g.fillRect(x + cw / 2 - 1, y + my, 2, hh);
        }
        /* 窗帘/百叶 */
        if (lit && rnd() < 0.4){
          g.globalAlpha = 0.28;
          g.fillStyle = warm ? '#70441f' : '#355568';
          g.fillRect(ix, iy, iw * 0.34, ih);
          g.globalAlpha = 1;
        }
      }
    }

    /* 统一楼层线 */
    g.save();
    for (let y = 0; y < H; y += ch){
      g.fillStyle = 'rgba(10,14,18,.35)'; g.fillRect(0, y, W, 2);
      g.fillStyle = 'rgba(220,225,228,.08)'; g.fillRect(0, y + 2, W, 1);
    }
    g.restore();

    /* 竖向转角明暗，给盒体一点体积 */
    const vg = g.createLinearGradient(0, 0, W, 0);
    vg.addColorStop(0, 'rgba(0,0,0,.25)');
    vg.addColorStop(0.12, 'rgba(0,0,0,0)');
    vg.addColorStop(0.88, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);

    const map = new THREE.CanvasTexture(canvas);
    map.encoding = THREE.sRGBEncoding;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.anisotropy = 4;
    map._releaseCanvas = true;

    const emissive = new THREE.CanvasTexture(em);
    emissive.encoding = THREE.sRGBEncoding;
    emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
    emissive.minFilter = THREE.LinearMipmapLinearFilter;
    emissive.magFilter = THREE.LinearFilter;
    emissive.anisotropy = 4;
    emissive._releaseCanvas = true;
    return { map, emissive, litRatio };
  }

  function makeMaterials(){
    const mats = {
      wall: new THREE.MeshStandardMaterial({
        color: 0x5e5e5e, vertexColors: true, roughness: 0.93, metalness: 0.02
      }),
      glass: new THREE.MeshStandardMaterial({
        color: 0x66727c, vertexColors: true, roughness: 0.3, metalness: 0.38
      }),
      metal: new THREE.MeshStandardMaterial({
        color: 0x505050, vertexColors: true, roughness: 0.62, metalness: 0.35
      }),
      win: new THREE.MeshBasicMaterial({
        vertexColors: true, map: state.win.tex, fog: true, toneMapped: false
      }),
      neon: new THREE.MeshBasicMaterial({
        vertexColors: true, fog: true, toneMapped: false, color: 0xffffff
      }),
      beacon: new THREE.MeshBasicMaterial({
        color: 0xff3b2f, fog: true, toneMapped: false
      }),
      sign: [],
      bill: [],
      lod1: {}
    };
    SURFACE3.group(mats,{wall:'plaster',metal:'metal',glass:'glass'});
    SURFACE3.apply(mats.win,'glass');
    for (const a of state.signAtlases){
      mats.sign.push(new THREE.MeshBasicMaterial({
        map: a.tex, transparent: true, alphaTest: 0.02, depthWrite: true,
        side: THREE.FrontSide, fog: true, toneMapped: false
      }));
    }
    for (const a of state.billAtlases){
      mats.bill.push(new THREE.MeshBasicMaterial({
        map: a.tex, transparent: true, alphaTest: 0.02, depthWrite: true,
        side: THREE.FrontSide, fog: true, toneMapped: false
      }));
    }
    for (const type of ['glass', 'brick', 'concrete', 'metal', 'neon']){
      for (let v = 0; v < 4; v++){
        const ft = makeFacadeTexture(type, v);
        const lc = type === 'glass' ? 0x929292 : (type === 'concrete' ? 0x707070 : (type === 'brick' ? 0x707070 : (type === 'metal' ? 0x7a7a7a : 0x848484)));
        const m = new THREE.MeshStandardMaterial({
          color: lc, map: ft.map, emissiveMap: ft.emissive, emissive: 0xffc078,
          emissiveIntensity: type === 'glass' ? 1.15 : 0.95, vertexColors: true,
          roughness: type === 'glass' ? 0.62 : 0.86,
          metalness: type === 'metal' ? 0.24 : (type === 'glass' ? 0.08 : 0.02)
        });
        // 中景窗格用原来的发光贴图，材质响应与近景幕墙、金属板和砌体一致。
        const finish=type==='glass'?'glass':type==='metal'?'metal':type==='brick'?'stone':'plaster';
        SURFACE3.apply(m,finish);
        mats.lod1[type + ':' + v] = m;
      }
    }
    return mats;
  }

  function lod1Tint(b){
    let t = mixHex(b.style.base, 0xffffff, b.style.facade === 'glass' ? 0.34 : 0.26);
    if (b.districtKind === 'residential') t = mixHex(t, 0xd8b090, 0.2);
    return t;
  }
  return {lod1Tint, makeMaterials};
}
