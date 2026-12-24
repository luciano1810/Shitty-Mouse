function facadeEntries(state,geometry,panels){
  const {boxC, cylBetween, facadeQuad}=geometry;
  const {addSignBoard}=panels;
  const {shade, warmWhite} = ColorHex;
  // 真实门由 CITYGAME 管理。远看时这里按同一门型补全静态门扇，靠近时
  // CITYBREACH 裁掉中央洞口内的门扇与把手；固定侧柱与 2.4 m 门楣留在洞口以外。
  function addEntry(b, W, M, WIN, N, S, e){
    const {x, z, width, canopy, projection, signW, signH, house, lobby, civic} = b.front;
    const px = (u, d) => x + e.dx * u / e.len + e.nx * d;
    const pz = (u, d) => z + e.dz * u / e.len + e.nz * d;
    const doorH = 2.36;
    const ds=BuildingDoors.doorSpec(b.raw);
    const frame = ds.frame;
    facadeQuad(W, px(0, 0.022), 1.19, pz(0, 0.022), e.nx, e.nz, 1.84, 2.38, null, 0x19252a, 1);

    if (ds.style === 'shutter_roll'){
      // 卷帘门：顶部金属卷盒留在洞口上方，门洞内排满横向瓦楞金属条与底梁。
      boxC(M, px(0, 0.11), 2.47, pz(0, 0.11), 1.88, 0.24, 0.24, shade(ds.frame, 0.92), 1, e.rot);
      boxC(N, px(0.76, 0.235), 2.47, pz(0.76, 0.235), 0.08, 0.05, 0.03, ds.lamp, 1, e.rot);
      facadeQuad(M, px(0, 0.042), 1.17, pz(0, 0.042), e.nx, e.nz, 1.48, 2.26, null, ds.leaf, 0.95);
      for (let sy = 0.16; sy < 2.24; sy += 0.15){
        facadeQuad(M, px(0, 0.056), sy, pz(0, 0.056), e.nx, e.nz, 1.44, 0.032, null,
          shade(ds.leaf, sy % 0.3 < 0.15 ? 0.72 : 1.12), 1);
      }
      boxC(M, px(0, 0.068), 0.09, pz(0, 0.068), 1.46, 0.11, 0.07, ds.accent, 1, e.rot);
      boxC(M, px(0, 0.082), 0.78, pz(0, 0.082), 0.16, 0.06, 0.04, 0xc8ccd0, 1, e.rot);
    } else if (ds.style === 'industrial_steel'){
      // 工业防火铁门：深色钢板 + 高位视窗 + 底部黄黑警示条 + 横推逃生杆。
      facadeQuad(M, px(0, 0.044), 1.18, pz(0, 0.044), e.nx, e.nz, 1.38, 2.28, null, ds.leaf, 1);
      facadeQuad(M, px(0, 0.054), 1.72, pz(0, 0.054), e.nx, e.nz, 0.44, 0.40, null, ds.frame, 1);
      facadeQuad(WIN, px(0, 0.060), 1.72, pz(0, 0.060), e.nx, e.nz, 0.34, 0.30, null, ds.glass, 0.9,
        0.02, 0.02, 0.12, 0.12);
      facadeQuad(M, px(0, 0.056), 0.24, pz(0, 0.056), e.nx, e.nz, 1.28, 0.14, null, ds.accent, 1);
      for (let k = -2; k <= 2; k++){
        facadeQuad(M, px(k * 0.22, 0.060), 0.24, pz(k * 0.22, 0.060), e.nx, e.nz, 0.09, 0.14, null, 0x1e2226, 1);
      }
      boxC(M, px(0, 0.056), 1.04, pz(0, 0.056), 0.92, 0.055, 0.038, 0xcad2d8, 1, e.rot);
      boxC(N, px(0, 0.10), 2.46, pz(0, 0.10), 0.32, 0.09, 0.10, ds.lamp, 1, e.rot);
    } else if (ds.style === 'wood_home'){
      // 民居木门：实木门板 + 上下嵌线框 + 暖色小亮窗 + 黄铜球形把手。
      facadeQuad(W, px(0, 0.042), 1.18, pz(0, 0.042), e.nx, e.nz, 1.38, 2.28, null, ds.leaf, 1);
      facadeQuad(W, px(0, 0.052), 0.56, pz(0, 0.052), e.nx, e.nz, 0.86, 0.72, null, shade(ds.leaf, 0.80), 1);
      facadeQuad(W, px(0, 0.052), 1.62, pz(0, 0.052), e.nx, e.nz, 0.86, 0.76, null, shade(ds.leaf, 0.84), 1);
      facadeQuad(N, px(0, 0.058), 1.72, pz(0, 0.058), e.nx, e.nz, 0.50, 0.42, null, ds.glass, 0.82);
      facadeQuad(W, px(0, 0.063), 1.72, pz(0, 0.063), e.nx, e.nz, 0.50, 0.036, null, ds.frame, 1);
      facadeQuad(W, px(0, 0.063), 1.72, pz(0, 0.063), e.nx, e.nz, 0.036, 0.42, null, ds.frame, 1);
      boxC(M, px(-0.42, 0.056), 1.02, pz(-0.42, 0.056), 0.08, 0.08, 0.038, ds.accent, 1, e.rot);
      boxC(N, px(0, 0.10), 2.46, pz(0, 0.10), 0.28, 0.12, 0.10, ds.lamp, 1, e.rot);
    } else if (ds.style === 'apt_security'){
      // 公寓/校园单元防盗门：宽钢框 + 竖向观察玻璃 + 门禁键盘 + 不锈钢推杆。
      facadeQuad(M, px(0, 0.042), 1.18, pz(0, 0.042), e.nx, e.nz, 1.48, 2.30, null, ds.leaf, 1);
      facadeQuad(WIN, px(0.06, 0.052), 1.32, pz(0.06, 0.052), e.nx, e.nz, 0.54, 1.52, null, ds.glass, 0.88,
        0.02, 0.02, 0.12, 0.22);
      facadeQuad(M, px(0, 0.055), 0.18, pz(0, 0.055), e.nx, e.nz, 1.38, 0.24, null, ds.accent, 0.9);
      boxC(M, px(-0.36, 0.056), 1.08, pz(-0.36, 0.056), 0.04, 0.56, 0.038, ds.accent, 1, e.rot);
      boxC(M, px(-0.84, 0.095), 1.24, pz(-0.84, 0.095), 0.12, 0.22, 0.045, 0x20262b, 1, e.rot);
      boxC(N, px(-0.84, 0.122), 1.30, pz(-0.84, 0.122), 0.04, 0.03, 0.02, 0x7ef5b4, 1, e.rot);
    } else if (ds.style === 'qilou_lattice'){
      // 骑楼/老街木格栅推拉门：暖色透光格栅 + 下部雕木裙板 + 传统花格横楣。
      facadeQuad(W, px(0, 0.040), 1.18, pz(0, 0.040), e.nx, e.nz, 1.52, 2.30, null, ds.leaf, 1);
      facadeQuad(N, px(0, 0.048), 1.54, pz(0, 0.048), e.nx, e.nz, 1.32, 1.36, null, ds.glass, 0.72);
      for (const u of [-0.66, -0.34, 0, 0.34, 0.66]){
        facadeQuad(W, px(u, 0.056), 1.54, pz(u, 0.056), e.nx, e.nz, 0.042, 1.38, null, ds.frame, 1);
      }
      for (const y of [0.88, 1.22, 1.56, 1.90, 2.22]){
        facadeQuad(W, px(0, 0.056), y, pz(0, 0.056), e.nx, e.nz, 1.44, 0.042, null, ds.frame, 1);
      }
      facadeQuad(W, px(0, 0.052), 0.44, pz(0, 0.052), e.nx, e.nz, 1.36, 0.72, null, shade(ds.leaf, 0.85), 1);
      for (const s of [-1, 1]){
        boxC(M, px(s * 0.10, 0.075), 1.06, pz(s * 0.10, 0.075), 0.055, 0.24, 0.05, ds.accent, 1, e.rot);
      }
    } else if (ds.style === 'hotel_brass'){
      // 酒店/地标黄铜红木对开门：亮铜框 + 格窗玻璃 + 底部踢脚铜板 + 门头暖灯。
      const uv = state.win.uv(58);
      facadeQuad(WIN, px(0, 0.036), 1.34, pz(0, 0.036), e.nx, e.nz, 1.50, 1.88, null, ds.glass, 0.88,
        uv.u0, uv.v0, uv.u1, uv.v1);
      facadeQuad(W, px(0, 0.046), 0.34, pz(0, 0.046), e.nx, e.nz, 1.52, 0.62, null, ds.leaf, 1);
      facadeQuad(M, px(0, 0.054), 0.10, pz(0, 0.054), e.nx, e.nz, 1.48, 0.14, null, ds.accent, 1);
      for (const s of [-1, 1]){
        facadeQuad(M, px(s * 0.54, 0.054), 1.18, pz(s * 0.54, 0.054), e.nx, e.nz, 0.08, doorH, null, ds.frame, 1);
        boxC(M, px(s * 0.10, 0.082), 1.08, pz(s * 0.10, 0.082), 0.042, 0.62, 0.065, ds.accent, 1, e.rot);
      }
      facadeQuad(M, px(0, 0.054), 1.18, pz(0, 0.054), e.nx, e.nz, 0.055, doorH, null, ds.frame, 1);
      for (const y of [0.66, 1.32, 1.92]){
        facadeQuad(M, px(0, 0.054), y, pz(0, 0.054), e.nx, e.nz, 1.50, 0.045, null, ds.frame, 1);
      }
    } else if (ds.style === 'cafe_french'){
      // 街铺/餐馆法式对开木玻门：彩漆门框 + 分格玻璃 + 下裙木板 + 铜拉手。
      const uv = state.win.uv(40);
      facadeQuad(WIN, px(0, 0.036), 1.44, pz(0, 0.036), e.nx, e.nz, 1.48, 1.66, null, ds.glass, 0.88,
        uv.u0, uv.v0, uv.u1, uv.v1);
      facadeQuad(W, px(0, 0.046), 0.38, pz(0, 0.046), e.nx, e.nz, 1.52, 0.70, null, ds.leaf, 1);
      for (const s of [-1, 1]){
        facadeQuad(W, px(s * 0.54, 0.052), 1.18, pz(s * 0.54, 0.052), e.nx, e.nz, 0.08, doorH, null, ds.leaf, 1);
        boxC(M, px(s * 0.10, 0.078), 1.06, pz(s * 0.10, 0.078), 0.036, 0.44, 0.055, ds.accent, 1, e.rot);
      }
      facadeQuad(W, px(0, 0.052), 1.18, pz(0, 0.052), e.nx, e.nz, 0.05, doorH, null, ds.frame, 1);
      for (const y of [0.74, 1.38, 1.98]){
        facadeQuad(W, px(0, 0.052), y, pz(0, 0.052), e.nx, e.nz, 1.48, 0.04, null, ds.leaf, 1);
      }
    } else {
      // 现代自动玻璃滑门：细金属框 + 宽玻璃门扇 + 防撞腰带 + 感应横梁。
      const uv = state.win.uv(house ? 32 : b.isHotel ? 58 : 40);
      facadeQuad(WIN, px(0, 0.033), 1.2, pz(0, 0.033), e.nx, e.nz, 1.6, 2.28, null,
        b.style.lit, 0.82, uv.u0, uv.v0, uv.u1, uv.v1);
      facadeQuad(M, px(0, 0.046), 1.16, pz(0, 0.046), e.nx, e.nz, 1.54, 0.075, null, 0xdbe6ec, 0.85);
      for (const s of [-1, 1]){
        facadeQuad(M, px(s * 0.53, 0.05), 1.18, pz(s * 0.53, 0.05), e.nx, e.nz, 0.065, doorH, null, frame, 1);
        boxC(M, px(s * 0.09, 0.075), 1.1, pz(s * 0.09, 0.075), 0.034, 0.52, 0.055, ds.accent, 1, e.rot);
      }
      facadeQuad(M, px(0, 0.049), 1.18, pz(0, 0.049), e.nx, e.nz, 0.045, doorH, null, frame, 1);
    }

    for (const s of [-1, 1]){
      boxC(M, px(s * 0.951, 0.087), 1.2, pz(s * 0.951, 0.087), 0.066, 2.4, 0.19, frame, 1, e.rot);
    }
    // 门前步道顶高 .137。门垫与收边齐平，保留中央整条通道。
    const level = b.raw.path ? 0.137 : 0;
    boxC(M, px(0, 0.47), level + 0.009, pz(0, 0.47), 1.36, 0.018, 0.66, 0x393932, 1, e.rot);
    boxC(M, px(0, 0.17), level + 0.022, pz(0, 0.17), 1.42, 0.01, 0.06, b.style.trim, 0.66, e.rot);

    // 雨棚挂在首层楣梁上；双层大堂只抬高到第二层起点，挑出长度按门前净距控制。
    boxC(M, px(0, projection * 0.5), canopy, pz(0, projection * 0.5),
      width, 0.13, projection, b.style.trim, 0.82, e.rot);
    // 门廊以挑梁和金属封边承托，下方留出原有的滑门净高。
    if(width>1.2){
      const frameColor=shade(b.style.trim,.56);
      for(const side of [-1,1]){
        const u=side*(width*.5-.079);
        boxC(M,px(u,projection*.51),canopy-.087,pz(u,projection*.51),
          .066,.071,projection*.98,frameColor,1,e.rot);
      }
      boxC(M,px(0,projection),canopy-.031,pz(0,projection),
        width+.037,.157,.046,frameColor,.92,e.rot);
    }
    const lampX=px(0,projection-.12),lampZ=pz(0,projection-.12),length=width-.36;
    boxC(N,lampX,canopy-.078,lampZ,length,.025,.065,warmWhite(b.style.signColor,.35),1,e.rot);
    if(length>0)(N.diffusers??=[]).push([lampX,canopy-.11,lampZ,length*Math.cos(e.rot),-length*Math.sin(e.rot),1.12]);
    if (lobby && b.lobbyH === 2){
      for (const s of [-1, 1]){
        const u = s * width * 0.42;
        cylBetween(M, px(u, 0.05), canopy + 1.13, pz(u, 0.05),
          px(u, projection - 0.12), canopy + 0.055, pz(u, projection - 0.12),
          0.029, b.style.trim, 0.82, 5);
      }
    }
    if (civic){
      for (const s of [-1, 1]){
        boxC(W, px(s * 1.79, 0.145), 1.25, pz(s * 1.79, 0.145), 0.34, 2.5, 0.36, b.style.trim, 0.78, e.rot);
        boxC(N, px(s * 1.79, 0.34), 2.08, pz(s * 1.79, 0.34), 0.13, 0.36, 0.06, b.style.lit, 1, e.rot);
      }
    }
    const signY = canopy + 0.18 + signH * 0.5;
    if(!house)addSignBoard(b, W, M, S, px(0, 0.16), signY, pz(0, 0.16),
      e.nx, e.nz, signW, signH, e.rot, 1);
  }
  return {addEntry};
}
