function facadeFacilities(geometry,glazing){
  const {boxC, cylBetween, facadeQuad}=geometry;
  const {hasBalcony}=glazing;
  const {clamp} = CityMath;
  const {shade} = ColorHex;
  const {polyBBox, edgeList, edgeForDir} = FacadeShape;
  const {windowBays} = FacadeLayout;
  /* 工业装卸口：卷帘门 + 装卸月台 + 防撞柱 + 雨棚 + 通风管 + 外墙管道 */
  function addIndustrialDocks(b, W, M, N, e){
    // 人行入口两侧各保留 1.95 m，月台与踏步只在有余量的一侧生成。
    for (const side of [-1, 1]){
      const bayW = (side < 0 ? b.front.left : b.front.right) - 2.65;
      if (bayW < 3.5) continue;
      const tt = b.entranceT + side * (1.95 + bayW * 0.5) / e.len;
      const cx = e.x0 + e.dx * tt, cz = e.z0 + e.dz * tt;
      const doorW = Math.min(4.2, bayW - 0.95);
      const doorH = 2.28, baseY = 0.38;
      W.opening(e,tt*e.len,doorH*.5+baseY,doorW,doorH);
      /* 门洞 + 卷帘 */
      facadeQuad(W, cx + e.nx * 0.06, doorH * 0.5 + baseY, cz + e.nz * 0.06,
        e.nx, e.nz, doorW + 0.3, doorH + 0.18, null, 0x15181b, 1);
      facadeQuad(M, cx + e.nx * 0.075, doorH * 0.5 + baseY, cz + e.nz * 0.075,
        e.nx, e.nz, doorW, doorH, null, b.style.base, 0.78);
      let slatI = 0;
      for (let y = 0.08; y < doorH; y += 0.27){
        // Rolled seam rather than coplanar stripes. The bottom of each
        // fold faces the loading bay while its narrow upper lip catches sun.
        boxC(M,cx+e.nx*.092,baseY+y,cz+e.nz*.092,doorW-.06,.042,.036,
          slatI%2?0x5d676c:0x323b41,1,e.rot);
        slatI++;
      }
      /* 中缝与卷帘把手 */
      boxC(M, cx + e.nx * 0.135, baseY + doorH * 0.5, cz + e.nz * 0.135,
        0.08, doorH, 0.05, 0x242b30, 1, e.rot);
      boxC(M, cx + e.nx * 0.15, baseY + 0.5, cz + e.nz * 0.15,
        doorW * 0.18, 0.07, 0.05, 0x9aa0a0, 1, e.rot);
      /* 门侧导轨 + 卷帘箱 */
      for (const s of [-1, 1]){
        boxC(M, cx + (e.dx / e.len) * s * (doorW * 0.5 + 0.12) + e.nx * 0.1,
          baseY + doorH * 0.5, cz + (e.dz / e.len) * s * (doorW * 0.5 + 0.12) + e.nz * 0.1,
          0.14, doorH + 0.2, 0.16, 0x4a5054, 1, e.rot);
      }
      boxC(M, cx + e.nx * 0.12, baseY + doorH + 0.16, cz + e.nz * 0.12,
        doorW + 0.5, 0.36, 0.3, 0x3d4246, 1, e.rot);
      /* 连续黄黑警示带（8 段） */
      const hzW = (doorW + 0.35) / 8;
      for (let k = 0; k < 8; k++){
        boxC(M, cx + (e.dx / e.len) * (k - 3.5) * hzW + e.nx * 0.26,
          baseY + doorH + 0.18, cz + (e.dz / e.len) * (k - 3.5) * hzW + e.nz * 0.26,
          hzW * 0.96, 0.14, 0.05, k % 2 ? 0x22221f : 0xd8b33a, 1, e.rot);
      }
      /* 装卸月台 */
      boxC(M, cx + e.nx * 0.72, 0.18, cz + e.nz * 0.72,
        doorW + 0.8, 0.36, 1.35, 0x555b5e, 1, e.rot);
      boxC(M, cx + e.nx * 0.72, 0.375, cz + e.nz * 0.72,
        doorW + 0.86, 0.05, 1.4, 0x6a7072, 1, e.rot);
      boxC(N, cx + e.nx * 1.4, 0.2, cz + e.nz * 1.4,
        doorW + 0.7, 0.08, 0.06, 0xd8b33a, 1, e.rot);
      // Recessed anchors and steel edge trim inside the loading platform.
      for(const s of [-1,1]){
        const u=s*(doorW*.5+.235);
        boxC(M,cx+e.nx*1.391+e.dx*u/e.len,.282,cz+e.nz*1.391+e.dz*u/e.len,
          .142,.13,.041,0x29393e,1,e.rot);
      }
      /* 防撞橡胶垫 + 登车踏步 */
      for (const s of [-1, 1]){
        boxC(M, cx + (e.dx / e.len) * s * (doorW * 0.42) + e.nx * 0.46,
          0.52, cz + (e.dz / e.len) * s * (doorW * 0.42) + e.nz * 0.46,
          0.18, 0.3, 0.18, 0x17191b, 1, e.rot);
      }
      for (let st = 0; st < 2; st++){
        const u = side * (doorW * 0.5 + 0.56 + (1 - st) * 0.28);
        boxC(M, cx + (e.dx / e.len) * u + e.nx * 0.9,
          0.068 * (st + 1), cz + (e.dz / e.len) * u + e.nz * 0.9,
          0.286, 0.136 * (st + 1), 0.64, 0x6a6f70, 1, e.rot);
      }
      /* 门头雨棚 + 门灯 */
      boxC(M, cx + e.nx * 0.84, 3.035, cz + e.nz * 0.84,
        doorW + 0.88, 0.14, 1.68, b.style.trim, 0.72, e.rot);
      facadeQuad(N, cx + e.nx * 0.31, 2.71, cz + e.nz * 0.31,
        e.nx, e.nz, 0.9, 0.06, null, 0xffd36a, 0.95);
    }
    /* 外墙通风口 + 工艺管 + 角柱落水管 */
    const others = b.edges.filter(x => x !== e && x.len > 3.5).slice(0, 2);
    for (let oi = 0; oi < others.length; oi++){
      const oe = others[oi];
      for (let v = 0; v < 2; v++){
        const vt = (0.28 + v * 0.4);
        const vx = oe.x0 + oe.dx * vt, vz = oe.z0 + oe.dz * vt;
        facadeQuad(W, vx + oe.nx * 0.06, 1.31, vz + oe.nz * 0.06,
          oe.nx, oe.nz, 0.95, 0.62, null, 0x1a1d20, 1);
        for (let sl = 0; sl < 4; sl++){
          facadeQuad(M, vx + oe.nx * 0.075, 1.12 + sl * 0.13, vz + oe.nz * 0.075,
            oe.nx, oe.nz, 0.82, 0.04, null, b.style.trim, 0.42);
        }
      }
      for (const s of [-1, 1]){
        const t = clamp(0.5 + s * 0.42, 0.06, 0.94);
        const px = oe.x0 + oe.dx * t, pz = oe.z0 + oe.dz * t;
        cylBetween(M, px + oe.nx * 0.24, 0.15, pz + oe.nz * 0.24,
          px + oe.nx * 0.24, Math.min(b.height, 16), pz + oe.nz * 0.24,
          0.1, oi ? 0x8a5a3a : 0x6f7a7e, 1, 6);
        for (let bd = 0; bd < Math.floor(Math.min(b.height, 16) / 3); bd++){
          boxC(M, px + oe.nx * 0.16, 1.2 + bd * 3, pz + oe.nz * 0.16,
            0.08, 0.1, 0.3, 0x3f4548, 1, oe.rot);
        }
      }
      /* 横向工艺管 */
      cylBetween(M, oe.x0 + oe.dx * 0.08 + oe.nx * 0.3, 3.2, oe.z0 + oe.dz * 0.08 + oe.nz * 0.3,
        oe.x0 + oe.dx * 0.92 + oe.nx * 0.3, 3.2, oe.z0 + oe.dz * 0.92 + oe.nz * 0.3,
        0.09, 0x8a5a3a, 1, 6);
    }
    /* 入口立面外露管道：两端落水管 + 门头上方工艺管，街面可见 */
    for (const s of [-1, 1]){
      const t = s > 0 ? 0.985 : 0.015;
      const px = e.x0 + e.dx * t + e.nx * 0.07;
      const pz = e.z0 + e.dz * t + e.nz * 0.07;
      cylBetween(M, px, 0.1, pz, px, Math.min(b.height, 15), pz,
        0.075, 0x7a4e34, 1, 6);
      for (let bd = 0; bd < Math.floor(Math.min(b.height, 15) / 3); bd++){
        boxC(M, e.x0 + e.dx * t + e.nx * 0.04, 1.1 + bd * 3,
          e.z0 + e.dz * t + e.nz * 0.04, 0.08, 0.09, 0.28, 0x3f4548, 1, e.rot);
      }
    }
    if (b.height > 3.6){
      const hy = FLOOR1_Y + 0.25;
      cylBetween(M, e.x0 + e.dx * 0.03 + e.nx * 0.3, hy,
        e.z0 + e.dz * 0.03 + e.nz * 0.3,
        e.x0 + e.dx * 0.97 + e.nx * 0.3, hy,
        e.z0 + e.dz * 0.97 + e.nz * 0.3, 0.1, 0x9a6a44, 1, 6);
      for (let k = 1; k < 5; k++){
        boxC(M, e.x0 + e.dx * (k / 5) + e.nx * 0.2, hy - 0.18,
          e.z0 + e.dz * (k / 5) + e.nz * 0.2, 0.08, 0.4, 0.08, 0x4f5558, 1, e.rot);
      }
    }
  }

  /* 阳台随楼层退台，外机沿侧墙竖向排列。栏板只在前边和两端封闭。 */
  function addResidentialDetails(b, W, M, G, rng){
    const projection = b.kind === 'house' ? 0.92 : 1.12;
    const glass = b.district === 'sail-north' ? 0x91b7c4 : 0x9fb4ae;
    for (const tier of b.tiers){
      const edges = edgeList(tier.poly);
      const e = edgeForDir(edges, b.entrance.dir);
      const bays = windowBays(b, e.len), step = (e.len - 0.36) / bays;
      const tx = e.dx / e.len, tz = e.dz / e.len;
      const width = Math.min(step * 1.22, 2.78);
      for (let f = Math.max(tier.floor0, 1); f < tier.floor1; f++){
        const y = f * FLOOR1_Y;
        for (let i = 0; i < bays; i++){
          if (!hasBalcony(b, f, i, bays)) continue;
          const u = 0.18 + step * (i + 0.5);
          const w = Math.min(width, 2 * Math.min(u, e.len - u) - 0.15);
          const px = e.x0 + tx * u, pz = e.z0 + tz * u;
          const x = px + e.nx * projection, z = pz + e.nz * projection;
          boxC(W, (px + x) / 2, y + 0.042, (pz + z) / 2, w, 0.15, projection + 0.04, b.style.trim, 0.74, e.rot);
          W.fittings.place(AtelierModels.model('cornice'),x,y+.032,z,w,.64,.59,Math.atan2(e.nx,e.nz));
          // Recess the lower glazing behind a continuous metal shoe.
          // Narrow returns and pickets leave an open view through the upper rail.
          const rail=0x294b50,cap=0x926744;
          facadeQuad(G,x,y+.405,z,e.nx,e.nz,w-.083,.49,null,glass,.66);
          for(const v of [.166,.658,1.083])boxC(M,x+e.nx*.022,y+v,z+e.nz*.022,w,.043,.079,rail,.84,e.rot);
          const pickets=Math.max(3,Math.ceil(w/.203));
          for(let l=1;l<pickets;l++){
            const off=w*(l/pickets-.5);
            boxC(M,x+tx*off+e.nx*.04,y+.637,z+tz*off+e.nz*.04,.032,.974,.033,rail,.91,e.rot);
          }
          if(w>1.18&&f<=4&&((b.seed+i+f)%3!==1)){
            const off=(i%2?1:-1)*(w-1.06)*.36;
            W.fittings.place(AtelierModels.model('windowGarden'),x+tx*off+e.nx*.064,y+1.027,
              z+tz*off+e.nz*.064,.97,1,1,Math.atan2(e.nx,e.nz));
          }
          boxC(M, x, y + 1.15, z, w, 0.06, 0.07, cap, 0.96, e.rot);
          for (const s of [-1, 1]){
            const dx = tx * s * (w / 2 - 0.03), dz = tz * s * (w / 2 - 0.03);
            const cx = (px + x) / 2 + dx, cz = (pz + z) / 2 + dz;
            boxC(M, x + dx, y + 0.635, z + dz, 0.06, 1.06, 0.06, b.style.trim, 0.78, e.rot);
            facadeQuad(G,cx,y+.405,cz,tx*s,tz*s,projection,.49,null,glass,.66);
            boxC(M,cx,y+.658,cz,.072,.041,projection,rail,.87,e.rot);
            for(let j=1;j<5;j++)boxC(M,px+dx+e.nx*projection*j/5,y+.656,pz+dz+e.nz*projection*j/5,
              .041,.94,.035,rail,.91,e.rot);
            boxC(M, cx, y + 1.15, cz, 0.07, 0.06, projection, b.style.trim, 0.88, e.rot);
          }
        }
        const side = edges[(edges.indexOf(e) + (b.seed % 2 ? 1 : 3)) % edges.length];
        if (side.len < 3 || rng() > 0.84) continue;
        // 放在相邻两层窗台之间，不穿窗、压门楣或越过墙角。
        const ax = side.x0 + side.dx / side.len * 1.14, az = side.z0 + side.dz / side.len * 1.14;
        W.fittings.place(AtelierModels.model('condenser'),ax+side.nx*.25,y+.25,az+side.nz*.25,
          1,1,1,Math.atan2(side.nx,side.nz));
      }
    }
  }

  function addOfficeStrips(b, N){
    if (!(b.kind === 'office' || b.kind === 'tower' || b.kind === 'hotel')) return;
    for (let ti = 0; ti < b.tiers.length; ti++){
      const tier = b.tiers[ti];
      const tbb = polyBBox(tier.poly);
      const tcx = (tbb.x0 + tbb.x1) * 0.5, tcz = (tbb.z0 + tbb.z1) * 0.5;
      /* 每个转角一条细灯带；只在角点放一次，避免两面重复叠亮 */
      for (const p of tier.poly){
        const sx = p[0] < tcx ? -1 : 1;
        const sz = p[1] < tcz ? -1 : 1;
        boxC(N, p[0] + sx * 0.08, (tier.y0 + tier.y1) * 0.5, p[1] + sz * 0.08,
          0.09, tier.y1 - tier.y0 - 0.35, 0.09, shade(b.style.accent, 0.55), 1, 0);
      }
      if (ti === b.tiers.length - 1 && b.height > 20){
        for (const e of edgeList(tier.poly)){
          facadeQuad(N, e.mx + e.nx * 0.11, tier.y1 - 0.9, e.mz + e.nz * 0.11,
            e.nx, e.nz, e.len - 0.2, 0.07, null, shade(b.style.signColor, 0.8), 1);
        }
      }
    }
    /* 酒店腰线灯 */
    if (b.isHotel && b.height > 24){
      for (const e of edgeList(b.tiers[b.tiers.length - 1].poly)){
        facadeQuad(N, e.mx + e.nx * 0.12, b.height - 1.1, e.mz + e.nz * 0.12,
          e.nx, e.nz, e.len - 0.15, 0.1, null, 0xffc46a, 1);
      }
    }
  }
  return {addIndustrialDocks, addOfficeStrips, addResidentialDetails};
}
