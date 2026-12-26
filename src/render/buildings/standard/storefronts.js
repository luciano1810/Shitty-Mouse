function facadeFronts(state,options,geometry,panels,entries,facilities){
  const {WIN_LIT_WARM, WIN_LOBBY_COOL, WIN_LOBBY_WARM, WIN_RIBBON_LIT, WIN_SHOP}=options;
  const {boxC, col3, cylBetween, facadeQuad}=geometry;
  const {addAwning, addSignPanel, addSignSlotPanel}=panels;
  const {addEntry}=entries;
  const {addIndustrialDocks}=facilities;
  const {clamp} = CityMath;
  const {mixHex, warmWhite} = ColorHex;
  const {pick} = FacadeSeed;
  /* 侧挂竖招：双面发光灯箱，垂直于立面，沿街可见 */
  function addBladeSign(b, W, M, N, S, e, tOffset, yBase, h){
    if (!b.vsignSlot || !b.signSlot || h < 1.25) return false;
    const t = clamp(b.entranceT + tOffset / e.len, 0.36 / e.len, 1 - 0.36 / e.len);
    const px = e.x0 + e.dx * t, pz = e.z0 + e.dz * t;
    const tx = e.dx / e.len, tz = e.dz / e.len;
    const sw = clamp(h * 0.2, 0.36, 0.72);
    const out = sw + 0.08;
    const cx = px + e.nx * (0.12 + out * 0.5);
    const cz = pz + e.nz * (0.12 + out * 0.5);
    const cy = yBase + h * 0.5;
    /* 上下钢支架 */
    for (const yy of [yBase + h - 0.18, yBase + 0.2]){
      boxC(M, px + e.nx * 0.3, yy, pz + e.nz * 0.3, 0.07, 0.07, 0.58, 0x383c40, 1, e.rot);
      cylBetween(M, px + e.nx * 0.08, yy, pz + e.nz * 0.08,
        px + e.nx * 0.12, yy, pz + e.nz * 0.12, 0.035, 0x555a5e, 1, 5);
    }
    boxC(W, cx, cy, cz, 0.08, h + 0.14, sw + 0.12, 0x15181c, 1, e.rot);
    addSignSlotPanel(S, cx + tx * 0.05, cy, cz + tz * 0.05, tx, tz, sw, h, b.vsignSlot, false);
    addSignSlotPanel(S, cx - tx * 0.05, cy, cz - tz * 0.05, -tx, -tz, sw, h, b.vsignSlot, false);
    for (const yy of [yBase + 0.06, yBase + h - 0.06]){
      boxC(N, cx, yy, cz, 0.1, 0.055, sw + 0.04, b.style.signColor, 1, e.rot);
    }
    b.signCount++;
    return true;
  }

  function addStorefront(b, W, M, WIN, N, S, rng){
    const e = b.entranceEdge;
    if (!e || e.len < 2) return;
    const a = b.front;
    addEntry(b, W, M, WIN, N, S, e);
    if (a.dock){
      addIndustrialDocks(b, W, M, N, e);
    } else if (a.house){
      addHouseFront(b, W, M, N, S, e);
    } else if (a.shop || a.lobby){
      addGlazedFront(b, W, M, WIN, N, S, e, rng);
    }
  }

  // 两侧橱窗从门框向墙角分别排，避免用半栋楼的固定宽度挤出重复窗。
  // 双层大堂分别采样上下玻璃，消除把货架、人物拉伸到六米高的现象。
  function addGlazedFront(b, W, M, WIN, N, S, e, rng){
    const a = b.front, shop = a.shop;
    const cells = shop ? WIN_SHOP : b.isHotel ? WIN_LOBBY_WARM : WIN_LOBBY_COOL;
    const px = (u, d) => a.x + e.dx * u / e.len + e.nx * d;
    const pz = (u, d) => a.z + e.dz * u / e.len + e.nz * d;
    const two = b.lobbyH === 2;
    const h = two ? 2.73 : 2.14, base = shop ? 0.32 : 0.23, mid = base + h * 0.5;
    const historic = ['commercial', 'cape-village', 'waterfront', 'sail-quay'].includes(b.district);
    const fabric = shop && (historic || b.use === 'restaurant' || b.use === 'market');
    const bladeSide = a.left >= a.right ? -1 : 1;
    const blade = b.vsignSlot && (shop || b.isHotel);
    for (const side of [-1, 1]){
      const end = (side < 0 ? a.left : a.right) - 0.35;
      const start = 1.09, span = end - start;
      if (span < 0.62) continue;
      const n = Math.max(1, Math.round(span / (shop ? 2.18 : 1.67)));
      const step = span / n, w = step - 0.095, center = side * (start + span / 2);
      for (let i = 0; i < n; i++){
        const u = side * (start + (i + 0.5) * step), post = u + side * step * 0.5;
        W.opening(e,a.left+u,mid,w,h);
        if(two)W.opening(e,a.left+u,4.74,w,2.75);
        const uv = state.win.uv(pick(rng, cells));
        facadeQuad(WIN, px(u, -.105), mid, pz(u, -.105), e.nx, e.nz, w, h,
          null, b.style.lit, 0.94, uv.u0, uv.v0, uv.u1, uv.v1);
        if (two){
          const upper = state.win.uv(pick(rng, b.isHotel ? WIN_LIT_WARM : WIN_RIBBON_LIT));
          facadeQuad(WIN, px(u, -.105), 4.74, pz(u, -.105), e.nx, e.nz, w, 2.75,
            null, b.style.lit, 0.79, upper.u0, upper.v0, upper.u1, upper.v1);
        }
        const postH = two ? 6.12 - base : h + 0.1;
        boxC(M, px(post, 0.08), base + postH * 0.5, pz(post, 0.08),
          0.078, postH, 0.13, b.style.trim, 0.62, e.rot);
      }
      boxC(M, px(center, 0.105), base - 0.04, pz(center, 0.105),
        span + 0.1, 0.08, 0.22, b.style.trim, 0.68, e.rot);
      // 柜台下方的石材裙边与橱窗顶框，分段留缝落在相同的开间轴线上。
      boxC(W,px(center,.069),base*.5-.027,pz(center,.069),span+.089,base-.064,.154,
        mixHex(b.style.base,0x534d44,.54),.9,e.rot);
      boxC(M,px(center,.088),base+h-.398,pz(center,.088),span,.048,.117,b.style.trim,.73,e.rot);
      for(let i=1;i<n;i++){
        const u=side*(start+i*step);
        facadeQuad(W,px(u,.15),base*.5-.04,pz(u,.15),e.nx,e.nz,.019,base-.08,null,0x25272b,.82);
      }
      // 整段同色帆布，只在门廊及垂直招牌之间设置。分缝依据橱窗的实际跨度。
      const shadeStart = a.width / 2 + 0.13;
      const shadeEnd = end - (blade && side === bladeSide ? 0.55 : 0);
      const clear = shadeEnd - shadeStart;
      if (fabric && clear > 1.05){
        const runs = Math.ceil(clear / 3.7);
        for (let i = 0; i < runs; i++){
          const u = side * (shadeStart + clear * (i + 0.5) / runs);
          addAwning(W, px(u, 0.04), 2.64, pz(u, 0.04), e.nx, e.nz,
            clear / runs - 0.06, Math.min(0.94, a.projection), b.style.accent, 0.9);
        }
      } else {
        const x=px(center,.1),z=pz(center,.1),y=base+h+.05,len=span-.05;
        facadeQuad(N,x,y,z,e.nx,e.nz,len,.038,null,warmWhite(b.style.lit,.28),.88);
        if(len>0)(N.diffusers??=[]).push([x,y-.032,z,e.dx*len/e.len,e.dz*len/e.len,.74]);
      }
    }
    if (two){
      W.opening(e,a.left,4.81,2.07,2.59);
      // 跨门的上亮窗，下沿与门框、上沿与大堂横梁对齐。
      const upper = state.win.uv(pick(rng, cells));
      facadeQuad(WIN, px(0, -.105), 4.81, pz(0, -.105), e.nx, e.nz,
        2.07, 2.59, null, b.style.lit, 0.86, upper.u0, upper.v0, upper.u1, upper.v1);
      boxC(M, e.mx + e.nx * 0.08, FLOOR1_Y, e.mz + e.nz * 0.08,
        e.len - 0.26, 0.17, 0.2, b.style.trim, 0.72, e.rot);
    }
    if (blade){
      const u = bladeSide * (Math.max(a.left, a.right) - 0.62);
      addBladeSign(b, W, M, N, S, e, u, 2.56, Math.min(2.76, b.height - 2.78));
    }
  }

  function addHouseFront(b, W, M, N, S, e){
    const a = b.front;
    const px = (u, d) => a.x + e.dx * u / e.len + e.nx * d;
    const pz = (u, d) => a.z + e.dz * u / e.len + e.nz * d;
    // 信箱、门牌都在固定边框以外，门扇破损后亦不悬在开口中。
    boxC(M, px(-1.37, .06), 1.62, pz(-1.37, .06), .76, .25, .1, 0x231f1c, 1, e.rot);
    addSignPanel(b, S, px(-1.37, .12), 1.62, pz(-1.37, .12), e.nx, e.nz, .73, .21);
    boxC(M, px(1.3, 0.094), 1.13, pz(1.3, 0.094), 0.4, 0.38, 0.18, 0x355044, 1, e.rot);
    boxC(M, px(1.3, 0.19), 1.22, pz(1.3, 0.19), 0.28, 0.036, 0.026, 0x141812, 1, e.rot);
    boxC(N, px(1.3, 0.11), 2.08, pz(1.3, 0.11), 0.16, 0.26, 0.22, b.style.lit, 1, e.rot);
    for (const side of [-1, 1]){
      const length = (side < 0 ? a.left : a.right) - 2.03;
      if (length <= 0.2) continue;
      const mid = side * (1.85 + length * 0.5);
      boxC(W, px(mid, 0.09), 0.36, pz(mid, 0.09),
        length, 0.66, 0.19, mixHex(b.style.base, 0xa48b6d, 0.34), 1, e.rot);
      boxC(M, px(mid, 0.11), 0.72, pz(mid, 0.11),
        length + 0.08, 0.065, 0.24, b.style.trim, 0.82, e.rot);
      if (b.raw.path > 1 && length > 2.1 && (b.seed & 3) !== 0){
        const u = side * 2.53;
        boxC(W, px(u, 0.51), 0.25, pz(u, 0.51), 1.03, 0.46, 0.52, 0x7d6653, 1, e.rot);
        boxC(W, px(u,.51),.486,pz(u,.51),.96,.022,.454,0x362922,1,e.rot);
        const plant=leafyCrown(2).attributes;
        for(let j=-1;j<=1;j++){
          const r=.195+.024*((b.seed+j+4)%3),cx=px(u+j*.298,.505),cz=pz(u+j*.298,.505);
          const c=col3(j===0?0x527246:0x354c37,1);
          const p=plant.position.array,n=plant.normal.array,k=plant.color.array;
          for(let m=0;m<p.length;m+=3){
            W.idx.push(W.n);
            W.vert(cx+r*p[m],.48+r*(.59+p[m+1]),cz+r*p[m+2],
              n[m],n[m+1],n[m+2],0,0,c[0]*k[m],c[1]*k[m+1],c[2]*k[m+2]);
          }
        }
      }
    }
  }
  return {addBladeSign, addStorefront};
}
