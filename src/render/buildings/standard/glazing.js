function facadeGlazing(state,options,geometry){
  const {TAU, WIN_DARK, WIN_LIT_COOL, WIN_LIT_WARM, WIN_RIBBON_DARK, WIN_RIBBON_LIT}=options;
  const {boxC, col3, facadeQuad}=geometry;
  const {shade} = ColorHex;
  const {edgeList} = FacadeShape;
  const {windowBays} = FacadeLayout;
  const {rngFor, pick} = FacadeSeed;
  function isCoolBuilding(b){
    if (b.isHotel) return false;
    if (b.kind === 'office' || b.kind === 'tower') return (b.seed & 3) === 0;
    if (b.districtKind === 'downtown') return (b.seed & 1) === 0;
    return false;
  }

  function addOneWindow(bucket, cx, cy, cz, nx, nz, w, h, cell, tintHex, tintK){
    const uv = state.win.uv(cell);
    facadeQuad(bucket, cx, cy, cz, nx, nz, w, h, null, tintHex, tintK, uv.u0, uv.v0, uv.u1, uv.v1);
  }

  // 阳台和落地窗取同一开间。东西向立面也按边方向量距，退台后重新排布。
  function hasBalcony(b, floor, bay, bays){
    if (floor < 1 || b.cat !== 'residential') return false;
    if (b.kind === 'house') return floor === 1 && bay === Math.floor(bays / 2);
    return bay % 3 === 1 || (bays < 2 && bay === 0);
  }

  function addFacadeWindows(b, bucket, wallBucket, tier, rng){
    const glass = b.style.facade === 'glass', metal = b.style.facade === 'metal';
    const ribbon = b.style.window === 'ribbon', grid = b.style.window === 'grid';
    const cool = isCoolBuilding(b), industrial = b.front.dock;
    const winH = industrial ? 0.94 : ribbon ? (glass ? 2.18 : 1.86) : grid ? 1.78 : 1.5;
    // 工业高侧窗保留整面工作墙，住宅窗台离本层地板约 0.9 m。
    const sill = industrial ? 1.85 : ribbon ? 0.58 : grid ? 0.81 : 0.94;
    for (const e of edgeList(tier.poly)){
      if (e.len < 1.6) continue;
      const entry = Math.abs(e.nx - b.entranceEdge.nx) < 0.01 && Math.abs(e.nz - b.entranceEdge.nz) < 0.01;
      const front = entry && tier.floor0 === 0;
      const ownGlazing = front && (b.front.shop || b.front.lobby || industrial);
      const first = ownGlazing ? b.lobbyH : tier.floor0;
      const bays = windowBays(b, e.len), step = (e.len - 0.36) / bays;
      const winW = ribbon ? step - 0.09 : grid ? Math.min(step * 0.74, 1.74) : Math.min(step * 0.61, 1.58);
      const x = u => e.x0 + e.dx * (u / e.len), z = u => e.z0 + e.dz * (u / e.len);
      const detail = (u, y, d, w, h, col, k) => facadeQuad(wallBucket,
        x(u) + e.nx * d, y, z(u) + e.nz * d, e.nx, e.nz, w, h, null, col, k);

      // 带侧壁的竖梃。比完整盒体少一个背面和两个小端盖，玻璃幕墙贯通整段退台。
      const mullion=(u,y,width,height,depth,col,k)=>{
        detail(u,y,depth,width,height,col,k);
        const span=depth;
        for(const s of [-1,1]){
          const t=u+s*width*.5;
          facadeQuad(wallBucket,x(t)+e.nx*span*.5,y,z(t)+e.nz*span*.5,
            s*e.dx/e.len,s*e.dz/e.len,span,height,null,col,k*.73);
        }
      };
      // 壁柱在入口层起于楣梁上方。
      const bottom = front ? (ownGlazing ? first * FLOOR1_Y : 3.1) : tier.y0;
      const ribs = metal ? Math.min(26, Math.round(e.len / 0.84)) : bays;
      if (tier.y1 - bottom > 0.18){
        const increment = metal || glass || grid || ribbon ? 1 : 2;
        for (let i = 0; i <= ribs; i += increment){
          const u = 0.18 + (e.len - 0.36) * i / ribs;
          const mid=(bottom+tier.y1)*.5,height=tier.y1-bottom-.08;
          if(glass || ribbon)mullion(u,mid,.071,height,.146,b.style.trim,.64);
          else detail(u,mid,.04,metal?.042:increment===2?.16:.068,height,
            metal?b.style.accent:b.style.trim,.48);
        }
      }
      const darkTrim = shade(b.style.base, 0.54);
      for (let f = first; f < tier.floor1; f++){
        const y = f * FLOOR1_Y;
        if (f > 0){
          detail(e.len / 2, y + 0.06, 0.035, e.len - 0.16, glass ? 0.34 : 0.075,
            glass ? darkTrim : b.style.trim, glass ? 0.88 : 0.46);
          if (glass || f % 5 === 0)
            detail(e.len / 2, y + 0.26, 0.042, e.len - 0.12, 0.054, b.style.accent, 0.58);
        }
        const litFlags = Array.from({length:bays}, () => rng() < b.litRatio);
        if (bays > 1 && litFlags.every(v => v === litFlags[0]))
          litFlags[Math.floor(rng() * bays)] = !litFlags[0];
        for (let i = 0; i < bays; i++){
          const u = 0.18 + step * (i + 0.5);
          // 住宅门牌和信箱、公共建筑门柱各自留实墙，避免窗框穿门。
          if (front && f === 0 && Math.abs(u - b.front.left) < (b.front.civic ? 2.06 : 1.76) + winW / 2) continue;
          const balcony = entry && hasBalcony(b, f, i, bays);
          const h = balcony ? 2.28 : winH, w = balcony ? Math.min(1.68, step - 0.3) : winW;
          const wy = y + (balcony ? 0.13 : sill) + h * 0.5;
          const lit = litFlags[i], useCool = cool && rng() < 0.55;
          const cells = lit ? (useCool ? (ribbon ? WIN_RIBBON_LIT : WIN_LIT_COOL) : WIN_LIT_WARM) :
            (ribbon ? WIN_RIBBON_DARK : WIN_DARK);
          const tint = lit ? (useCool ? 0xe8f6ff : 0xffe8c8) : (glass ? 0x9fb4c4 : 0xb0b6b2);
          const k = lit ? 0.96 + rng() * 0.06 : 0.55 + rng() * 0.18;

          // 同一扇窗只取一张完整内景贴图，由外侧竖梃分扇。上层不重复做细小压条。
          if (!ribbon && !glass) detail(u, wy, 0.037, w + 0.19, h + 0.17, darkTrim, 0.76);
          const start = bucket.n;
          addOneWindow(bucket, x(u) + e.nx * 0.048, wy, z(u) + e.nz * 0.048,
            e.nx, e.nz, w, h, pick(rng, cells), tint, k);
          if (lit){
            if (!b.flickers.length && b.floorCount > 1 && rng() < 0.045){
              b.flickers.push({
                start, base:col3(tint, k), phase:rng() * TAU, speed:0.7 + rng() * 1.6,
                on:true, timer:0.2 + rng() * 1.2,
                rng:rngFor((b.seed ^ (i * 977 + f * 131)) >>> 0), mesh:null, attr:null
              });
            }
          }
          if (ribbon && !balcony) continue;
          detail(u, wy, 0.062, 0.05, h, b.style.trim, 0.55);
          if (grid && !balcony && f < 9) detail(u, wy + h * 0.19, 0.064, w, 0.05, b.style.trim, 0.58);
          if (glass || balcony) continue;
          if (f < 3){
            if(f<2 && !industrial){
              // 街面两层的窗框内侧有进深，窗玻璃和暗色密封边留在外口后方。
              for(const s of [-1,1])mullion(u+s*(w*.5+.034),wy,.068,h+.073,.119,b.style.trim,.78);
              detail(u,wy+h*.5+.027,.119,w+.136,.055,b.style.trim,.83);
            }
            boxC(wallBucket, x(u) + e.nx * 0.095, wy - h * 0.5 - 0.058, z(u) + e.nz * 0.095,
              w + 0.22, 0.095, 0.205, b.style.trim, 0.82, e.rot);
          } else {
            detail(u, wy - h * 0.5 - 0.058, 0.06, w + 0.22, 0.095, b.style.trim, 0.8);
          }
        }
      }
    }
  }

  /* 雨棚：斜面 + 前檐 + 底面，合并进 wall bucket */
  return {addFacadeWindows, hasBalcony};
}
