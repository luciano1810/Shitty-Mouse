function facadeEntries(state,geometry,panels){
  const {boxC, cylBetween}=geometry;
  const {addSignBoard}=panels;
  const {shade, warmWhite} = ColorHex;
  function addEntry(b, W, M, WIN, N, S, e){
    const {x, z, width, canopy, projection, signW, signH, house, lobby, civic} = b.front;
    const px = (u, d) => x + e.dx * u / e.len + e.nx * d;
    const pz = (u, d) => z + e.dz * u / e.len + e.nz * d;
    W.opening(e,b.front.left,1.19,1.84,2.38);
    const {frame}=BuildingDoors.doorSpec(b.raw);
    for(const s of [-1,1])
      boxC(M,px(s*.951,.087),1.2,pz(s*.951,.087),.066,2.4,.19,frame,1,e.rot);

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
      // Folded fascia, dark gasket below the exposed hem and panel seams
      // aligned with the supports. Keep the original fascia envelope.
      const joints=Math.max(2,Math.ceil(width/(civic?1.46:house?1.07:1.26)));
      for(let i=1;i<joints;i++){
        const u=width*(i/joints-.5);
        boxC(M,px(u,projection*.48),canopy-.066,pz(u,projection*.48),
          .017,.008,projection*.88,frameColor,.61,e.rot);
      }
      boxC(M,px(0,projection-.04),canopy-.094,pz(0,projection-.04),
        width-.043,.022,.039,frameColor,.46,e.rot);
      boxC(M,px(0,projection+.022),canopy+.032,pz(0,projection+.022),
        width,.018,.014,b.style.trim,1,e.rot);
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
        for(const y of [.31,2.42])
          boxC(M,px(s*1.79,.145),y,pz(s*1.79,.145),.352,.047,.372,b.style.trim,.46,e.rot);
        boxC(N, px(s * 1.79, 0.34), 2.08, pz(s * 1.79, 0.34), 0.13, 0.36, 0.06, b.style.lit, 1, e.rot);
      }
    }
    const signY = canopy + 0.18 + signH * 0.5;
    if(!house)addSignBoard(b, W, M, S, px(0, 0.16), signY, pz(0, 0.16),
      e.nx, e.nz, signW, signH, e.rot, 1);
  }
  return {addEntry};
}
