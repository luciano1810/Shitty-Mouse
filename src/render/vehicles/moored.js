function mooredBoats(kit,group,map,WATER_Y,specs){
  const {newBatch,buildBatch,addBox,addCyl,addSphere,addTorus,quad}=kit;
  const PI=Math.PI;
  function addHull(b, L, B, deckY, keelY, colSide, colBottom, colDeck, colAccent, colStripe) {
    const secs = [
      { x: -L / 2, w: 0.42, d: deckY - 0.03, k: keelY + 0.12 },
      { x: -L * 0.30, w: 0.50, d: deckY, k: keelY },
      { x: -L * 0.02, w: 0.495, d: deckY + 0.01, k: keelY },
      { x: L * 0.24, w: 0.44, d: deckY + 0.03, k: keelY + 0.06 },
      { x: L * 0.42, w: 0.28, d: deckY + 0.12, k: keelY + 0.18 },
      { x: L / 2, w: 0.045, d: deckY + 0.26, k: keelY + 0.30 }
    ];
    for (let i = 0; i < secs.length; i++) {
      secs[i].zp = secs[i].w * B;
      secs[i].zs = -secs[i].w * B;
    }
    for (let i = 0; i < secs.length - 1; i++) {
      const a = secs[i], c = secs[i + 1];
      quad(b, [a.x, a.k, a.zs], [c.x, c.k, c.zs], [c.x, c.d, c.zs], [a.x, a.d, a.zs], colSide);
      quad(b, [a.x, a.k, a.zp], [a.x, a.d, a.zp], [c.x, c.d, c.zp], [c.x, c.k, c.zp], colSide);
      quad(b, [a.x, a.k, a.zs], [c.x, c.k, c.zs], [c.x, c.k, c.zp], [a.x, a.k, a.zp], colBottom);
      b.finish=SURFACE3.codes.wood;
      quad(b, [a.x, a.d, a.zs], [a.x, a.d, a.zp], [c.x, c.d, c.zp], [c.x, c.d, c.zs], colDeck);
      b.finish=SURFACE3.codes.gloss;
    }
    const s = secs[0], e = secs[secs.length - 1];
    quad(b, [s.x, s.k, s.zs], [s.x, s.d, s.zs], [s.x, s.d, s.zp], [s.x, s.k, s.zp], colBottom);
    quad(b, [e.x, e.k, e.zp], [e.x, e.d, e.zp], [e.x, e.d, e.zs], [e.x, e.k, e.zs], colSide);
    // 船底吃水处保留冷色反光。只烘进船壳的顶点，不染舱室和后续灯具。
    for(let i=0;i<b.p.length;i+=3){
      const wet=clamp((deckY-b.p[i+1])/(deckY-keelY),0,1);
      b.c[i]*=1-.46*wet;
      b.c[i+1]*=1-.29*wet;
      b.c[i+2]*=1-.18*wet;
    }
    for (let i = 0; i < 3; i++) {
      const a = secs[i], c = secs[i + 1];
      // Let sheer and rubbing strakes follow the actual narrowing bow.
      for(const side of [-1,1]){
        const dx=c.x-a.x,dy=c.d-a.d,dz=(c.zp-a.zp)*side;
        const yaw=-Math.atan2(dz,dx),slope=Math.atan2(dy,Math.hypot(dx,dz));
        for(const [raise,h,w,col] of [[.035,.07,.07,colAccent],[-.063,.036,.057,0x283842]])
          addBox(b,(a.x+c.x)/2,(a.d+c.d)/2+raise,side*((a.zp+c.zp)/2+.025),
            Math.hypot(dx,dy,dz),h,w,col,0,yaw,slope);
      }
    }
    if (colStripe) {
      for (let i = 0; i < 4; i++) {
        const a = secs[i], c = secs[i + 1];
        const zpa = a.zp + 0.008, zpc = c.zp + 0.008, zsa = a.zs - 0.008, zsc = c.zs - 0.008;
        quad(b, [a.x, a.d - 0.20, zpa], [a.x, a.d - 0.11, zpa], [c.x, c.d - 0.11, zpc], [c.x, c.d - 0.20, zpc], colStripe);
        quad(b, [a.x, a.d - 0.20, zsa], [c.x, c.d - 0.20, zsc], [c.x, c.d - 0.11, zsc], [a.x, a.d - 0.11, zsa], colStripe);
      }
    }
  }

  function boatFenders(hull, L, B, deckY, n) {
    hull.finish=SURFACE3.codes.rubber;
    for (let i = 0; i < n; i++) {
      const x = -L * 0.7 + (L * 1.3) * (i / Math.max(1, n - 1));
      for (let s = -1; s <= 1; s += 2) {
        addTorus(hull, x, 0.16, s * (B * 0.5 + 0.02), 0.16, 0.06, 9, 5, '#181c1d', PI / 2, 0, 0);
        addBox(hull, x, 0.36, s * (B * 0.5 + 0.02), 0.025, 0.26, 0.025, '#2b2f30');
      }
    }
  }

  function buildFishing(hull, glow, L, B, deckY) {
    addHull(hull, L, B, deckY, -0.30, '#d6d0bc', '#783a2c', '#8f7252', '#1c5660', '#8a3f2e');
    const cx = -0.15, cz = 0, cw = 1.55, cd = 1.05, ch = 1.12;
    addBox(hull, cx, deckY + ch / 2, cz, cw, ch, cd, '#cdd7d2');
    addBox(hull, cx, deckY + ch + 0.06, cz, cw + 0.20, 0.12, cd + 0.22, '#1e464c');
    addBox(hull, cx, deckY + ch + 0.16, cz, cw * 0.45, 0.10, cd * 0.4, '#b0412f');
    for (let i = 0; i < 3; i++) {
      addBox(glow, cx + cw / 2 + 0.015, deckY + 0.78, cz - 0.32 + i * 0.32, 0.04, 0.30, 0.24, '#ffd39a');
    }
    addBox(glow, cx - cw / 2 - 0.015, deckY + 0.78, cz, 0.04, 0.28, 0.62, '#ffc982');
    addBox(glow, cx, deckY + 0.78, cz + cd / 2 + 0.015, 0.55, 0.26, 0.04, '#ffd39a');
    hull.finish=SURFACE3.codes.metal;
    addCyl(hull, 1.62, deckY, 0, 0.055, 0.045, 2.55, 7, '#9d9c90');
    addBox(hull, 1.62, deckY + 2.35, 0, 1.55, 0.06, 0.06, '#9d9c90');
    addBox(hull, 0.42, deckY + 2.16, 0, 2.15, 0.07, 0.07, '#8c8a80', 0, 0, -0.16);
    addBox(hull, 1.0, deckY + 2.52, 0, 0.5, 0.05, 0.05, '#6f6e66');
    addCyl(hull, -1.85, deckY + 0.20, 0, 0.28, 0.28, 0.78, 10, '#30393a', PI / 2, 0, 0);
    addBox(hull, -1.85, deckY + 0.62, 0, 0.42, 0.10, 0.42, '#3f4b4c');
    addBox(hull, 1.9, deckY + 0.44, 0, 0.08, 0.9, 0.08, '#8f8d82');
    addSphere(glow, 2.18, deckY + 0.18, 0, 0.07, 0.07, 0.07, 7, 5, '#fff0c8');
    addSphere(glow, 2.2, deckY + 0.24, -0.24, 0.055, 0.055, 0.055, 6, 4, '#ff5c46');
    addSphere(glow, 2.2, deckY + 0.24, 0.24, 0.055, 0.055, 0.055, 6, 4, '#63ff9e');
    hull.finish=SURFACE3.codes.matte;
    addTorus(hull, -0.95, deckY + 0.62, 0.56, 0.20, 0.055, 10, 5, '#de6a2e', PI / 2, 0, 0);
    boatFenders(hull, L, B, deckY, 3);
  }

  function buildBarge(hull, glow, L, B, deckY) {
    addHull(hull, L, B, deckY, -0.34, '#56402f', '#3e2c22', '#3c3730', '#8d6a3c');
    hull.finish=SURFACE3.codes.matte;
    addBox(hull, 0.25, deckY + 0.28, 0.92, 3.6, 0.56, 0.10, '#6d4a33');
    addBox(hull, 0.25, deckY + 0.28, -0.92, 3.6, 0.56, 0.10, '#6d4a33');
    addBox(hull, -1.55, deckY + 0.28, 0, 0.10, 0.56, 1.9, '#6d4a33');
    addBox(hull, 0.05, deckY + 0.62, 0.02, 1.7, 1.05, 1.15, '#315a66');
    addBox(hull, 1.55, deckY + 0.62, 0.02, 1.25, 1.05, 1.15, '#8a4a2c');
    for (let i = 0; i < 5; i++) {
      addBox(hull, -0.78 + i * 0.42, deckY + 0.62, 0.61, 0.035, 1.0, 0.03, '#264b55');
      addBox(hull, 0.98 + i * 0.26, deckY + 0.62, 0.61, 0.03, 1.0, 0.03, '#713a22');
    }
    addBox(hull, 0.05, deckY + 1.17, 0.02, 1.74, 0.07, 1.19, '#25464f');
    addBox(hull, 1.55, deckY + 1.17, 0.02, 1.29, 0.07, 1.19, '#713a22');
    addBox(hull, -2.35, deckY + 0.72, 0, 1.18, 1.34, 1.35, '#b5ad9a');
    addBox(hull, -2.35, deckY + 1.42, 0, 1.28, 0.10, 1.45, '#3a3e3a');
    addBox(glow, -1.75, deckY + 0.88, 0, 0.04, 0.34, 0.72, '#ffca84');
    addBox(glow, -2.35, deckY + 0.88, 0.69, 0.62, 0.28, 0.04, '#ffd39a');
    hull.finish=SURFACE3.codes.metal;
    addCyl(hull, -2.9, deckY, 0, 0.06, 0.05, 2.3, 7, '#7a766c');
    addBox(hull, -2.1, deckY + 1.95, 0, 1.9, 0.09, 0.09, '#7a766c', 0, 0, -0.2);
    addBox(glow, -2.9, deckY + 2.34, 0, 0.10, 0.10, 0.10, '#ff5c46');
    for (let i = 0; i < 3; i++) {
      addCyl(hull, -1.8 + i * 1.9, deckY + 0.02, -0.98, 0.10, 0.09, 0.28, 8, '#2d2f2e');
      addSphere(hull, -1.8 + i * 1.9, deckY + 0.32, -0.98, 0.12, 0.07, 0.12, 8, 4, '#3b3e3c');
    }
    addBox(hull, 3.05, deckY + 0.16, 0, 0.9, 0.06, 1.1, '#5e5a4e', 0, 0, -0.22);
    boatFenders(hull, L, B, deckY, 4);
  }

  function buildYacht(hull, glow, L, B, deckY) {
    addHull(hull, L, B, deckY, -0.22, '#e4e9e8', '#8a9598', '#c9b895', '#1d4157', '#173e58');
    addBox(hull, -0.15, deckY + 0.34, 0, 2.0, 0.62, 1.25, '#e8eceb');
    addBox(hull, -0.15, deckY + 0.66, 0, 1.7, 0.08, 1.05, '#c9d1d0');
    hull.finish=SURFACE3.codes.glass;
    quad(hull, [0.88, deckY + 0.20, -0.58], [0.88, deckY + 0.20, 0.58],
      [0.42, deckY + 0.88, 0.52], [0.42, deckY + 0.88, -0.52], '#18323c');
    addBox(glow, 0.87, deckY + 0.48, 0, 0.03, 0.22, 0.72, '#ffcf90');
    addBox(glow, -0.2, deckY + 0.46, 0.64, 1.2, 0.22, 0.03, '#ffc27a');
    addBox(glow, -0.2, deckY + 0.46, -0.64, 1.2, 0.22, 0.03, '#ffc27a');
    hull.finish=SURFACE3.codes.wood;
    addBox(hull, -2.42, deckY + 0.02, 0, 0.55, 0.08, 1.35, '#b9a77f');
    hull.finish=SURFACE3.codes.metal;
    addBox(hull, -1.1, deckY + 1.05, 0.55, 0.07, 0.9, 0.07, '#b9c1c0');
    addBox(hull, -1.1, deckY + 1.05, -0.55, 0.07, 0.9, 0.07, '#b9c1c0');
    addBox(hull, -1.1, deckY + 1.50, 0, 0.09, 0.09, 1.18, '#b9c1c0');
    addCyl(hull, -1.1, deckY + 1.53, 0, 0.20, 0.16, 0.12, 9, '#d4dcda');
    addCyl(hull, -1.1, deckY + 1.78, 0, 0.022, 0.018, 0.9, 5, '#c8ccca');
    for (let i = 0; i < 4; i++) {
      const x = 1.32 + i * 0.20;
      for (let s = -1; s <= 1; s += 2) {
        addCyl(hull, x, deckY + 0.08, s * (B * 0.5 - 0.08), 0.012, 0.010, 0.20, 5, '#c9d2d1');
      }
    }
    addBox(hull, 1.66, deckY + 0.28, 0, 0.022, 0.022, B - 0.20, '#c9d2d1');
    boatFenders(hull, L, B, deckY, 2);
  }

  function buildSkiff(hull, glow, L, B, deckY) {
    addHull(hull, L, B, deckY - 0.06, -0.10, '#dcd5c2', '#8d4934', '#b8a986', '#9a4a32');
    hull.finish=SURFACE3.codes.wood;
    addBox(hull, -0.55, deckY + 0.10, 0, 0.30, 0.07, B * 1.02, '#9b7f58');
    addBox(hull, 0.45, deckY + 0.10, 0, 0.28, 0.07, B * 0.92, '#9b7f58');
    hull.finish=SURFACE3.codes.matte;
    addBox(hull, 0.05, deckY + 0.30, 0, 0.30, 0.42, 0.45, '#c4c9c5');
    addBox(glow, 0.21, deckY + 0.38, 0, 0.025, 0.16, 0.30, '#ffd7a2');
    addBox(hull, -L / 2 - 0.05, deckY + 0.22, 0, 0.34, 0.58, 0.30, '#2c3132');
    addBox(hull, -L / 2 - 0.05, deckY - 0.16, 0, 0.15, 0.55, 0.16, '#222728');
    addBox(hull, -L / 2 - 0.10, 0.05, 0.14, 0.10, 0.38, 0.06, '#1c2021');
    addSphere(glow, L / 2 - 0.08, deckY + 0.20, 0, 0.055, 0.055, 0.055, 6, 4, '#fff1cc');
    boatFenders(hull, L, B, deckY, 1);
  }

  function makeBoat(spec, idx) {
    const g = new THREE.Group();
    g.name = 'cwater:boat:' + (idx + 1);
    const hull = newBatch(), glow = newBatch();
    hull.finish=SURFACE3.codes.gloss;
    if (spec.type === 'fishing') buildFishing(hull, glow, spec.L, spec.B, 0.44);
    else if (spec.type === 'barge') buildBarge(hull, glow, spec.L, spec.B, 0.40);
    else if (spec.type === 'yacht') buildYacht(hull, glow, spec.L, spec.B, 0.38);
    else buildSkiff(hull, glow, spec.L, spec.B, 0.36);
    buildBatch(hull, map.boat, 'cwater:boat:' + (idx + 1) + ':hull', g);
    const gm = buildBatch(glow, map.glow, 'cwater:boat:' + (idx + 1) + ':light', g);
    gm.renderOrder=1;
    g.position.set(spec.x, WATER_Y, spec.z);
    g.rotation.y = spec.yaw || 0;
    const vessel=CITYPARTS.asset(spec.type,'boat');
    vessel.group=g;
    const c=Math.abs(Math.cos(g.rotation.y)),s=Math.abs(Math.sin(g.rotation.y));
    CITYPARTS.bounds(vessel,spec.x,WATER_Y,spec.z,spec.L*c+spec.B*s,1.5,spec.B*c+spec.L*s);
    group.add(g);
    return {group:g,phase:spec.phase};
  }
  const boats=specs.map(makeBoat);
  return function roll(t){
    for(const {group,phase} of boats){
      group.position.y=WATER_Y+Math.sin(t*1.02+phase)*.05;
      group.rotation.z=Math.sin(t*.88+phase*1.3)*(1.5*PI/180);
    }
  };
}
