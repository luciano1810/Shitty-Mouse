function facadeEquipment(geometry){
  const {boxC, cylBetween, cylY, facadeQuad}=geometry;
  const {clamp} = CityMath;
  function roofFree(rects, x0, z0, x1, z1){
    for (let i = 0; i < rects.length; i++){
      const r = rects[i];
      if (!r) continue;
      if (x0 < r.x1 + 0.25 && x1 > r.x0 - 0.25 && z0 < r.z1 + 0.25 && z1 > r.z0 - 0.25) return false;
    }
    return true;
  }

  // 屋顶各类设备共用一个局部占位表，机组的检修面和出管也计算在内。
  function reserveRoof(bb, occupied, x, z, w, d){
    const x0 = x - w / 2, z0 = z - d / 2, x1 = x + w / 2, z1 = z + d / 2;
    if (x0 < bb.x0 + 0.25 || x1 > bb.x1 - 0.25 || z0 < bb.z0 + 0.25 || z1 > bb.z1 - 0.25 ||
        !roofFree(occupied, x0, z0, x1, z1)) return false;
    occupied.push({x0, z0, x1, z1});
    return true;
  }

  function hvacGrid(bb){
    const cols = Math.max(1, Math.floor((bb.w - 0.8) / 2.08));
    const rows = Math.max(1, Math.floor((bb.d - 0.8) / 2.14));
    const mx = 0.62, mz = 0.62;
    const cw = Math.max(0.4, (bb.w - mx * 2) / cols);
    const cd = Math.max(0.4, (bb.d - mz * 2) / rows);
    return {cols,rows,cw,cd,x0:bb.x0+mx,z0:bb.z0+mz};
  }
  /* 空调机组排，底座、风扇格栅、侧面百叶与冷媒管 */
  function addHVAC(R, bb, y, rng, count, avoid, units){
    count = units?.length??clamp(count | 0, 1, 8);
    const area = Math.max(1, bb.w * bb.d);
    const s = clamp(Math.sqrt(area / Math.max(3, count)) * 0.34, 0.38, 1.0);
    const roofCol = 0x5a6066;
    const {cols,rows,cw,cd,x0,z0}=hvacGrid(bb);
    let placed = 0;
    const slots=units?.length??rows*cols;
    for (let i = 0; i<slots && placed<count; i++){
      const unit=units?.[i];
      const col = i % cols, row = (i / cols) | 0;
      const w = unit?.w??Math.min(cw * 0.78, (0.92 + rng() * 0.72) * s);
      const d = unit?.d??Math.min(cd * 0.78, (0.86 + rng() * 0.62) * s);
      const h = unit?.h??(0.5 + rng() * 0.48) * s + 0.26;
      const x = unit?.x??x0 + cw * (col + 0.5);
      const z = unit?.z??z0 + cd * (row + 0.5) - 0.18;
      if (!unit&&!reserveRoof(bb, avoid, x, z + 0.18, w + 0.1, d + 0.42)) continue;
      RoofPlan.item(R.site,'fan',x,z,w,d,y+h+.225);
      /* 底座 + 机身 + 顶部风扇罩 */
      boxC(R.metal, x, y + 0.05, z, w * 0.96, 0.12, d * 0.96, 0x353a3e, 1, 0);
      boxC(R.metal, x, y + 0.11 + h * 0.5, z, w, h, d, roofCol, 1, 0);
      boxC(R.metal, x, y + 0.12 + h + 0.04, z, w * 0.82, 0.09, d * 0.82, 0x2c3136, 1, 0);
      const fanR = Math.min(w, d) * 0.27;
      cylY(R.metal, x, y + 0.17 + h, z, fanR, fanR, 0.039, 0x1e2327, 1, 8);
      // Blades sit below the upper rim of the original fan envelope.
      for(let j=0;j<5;j++){
        const a=j*Math.PI*.4;
        boxC(R.metal,x+Math.cos(a)*fanR*.5,y+.215+h,z-Math.sin(a)*fanR*.5,
          fanR*.77,.008,fanR*.31,0x93a3a3,.95,a+.42);
      }
      cylY(R.metal,x,y+.212+h,z,fanR*.22,fanR*.2,.013,0xa99567,1,10);
      // 顶罩横栅与后侧维护面属于同一机身。检修通道朝向各异，避免背面整面空白。
      for(let j=-3;j<=3;j++){
        const t=j*.248,run=2*fanR*Math.sqrt(1-t*t);
        boxC(R.metal,x+t*fanR,y+.23+h,z,.013,.011,run,0x677379,1,0);
      }
      for(const s of [-1,1]){
        const face=z+s*(d*.5+.006);
        boxC(R.metal,x,y+.14+h*.5,face,w*.887,h*.767,.017,0x3b484a,1);
        for(let j=0;j<7;j++)boxC(R.metal,x,y+.14+h*(.193+j*.101),face+s*.019,
          w*.831,h*.059,.034,0x899493,1);
      }
      /* 侧面百叶 */
      facadeQuad(R.metal, x + w * 0.5 + 0.012, y + 0.14 + h * 0.52, z,
        1, 0, d * 0.6, h * 0.46, null, 0x343a3e, 1);
      for (let l = 0; l < 3; l++){
        facadeQuad(R.metal, x + w * 0.5 + 0.02, y + 0.22 + h * 0.32 + l * h * 0.14, z,
          1, 0, d * 0.54, 0.035, null, 0x596166, 0.8);
      }
      /* 冷媒管 + 检修阀 */
      cylBetween(R.metal, x + w * 0.3, y + 0.14, z + d * 0.5,
        x + w * 0.3, y + 0.14, z + d * 0.5 + 0.35, 0.035, 0x8a8f92, 1, 5);
      boxC(R.metal, x - w * 0.36, y + 0.2, z + d * 0.42, 0.09, 0.28, 0.09, 0x777d80, 1, 0);
      placed++;
    }
    return placed;
  }

  /* 天线桅杆 + 横担 + 航空障碍灯（红色呼吸由共享 beacon 材质驱动） */
  function addAntenna(R, cx, y, cz, h, rng, color){
    h = Math.max(2.4, h || 5);
    const seg = 6;
    cylY(R.metal, cx, y, cz, 0.18, 0.055, h, 0x69727a, 1, seg);
    for (let i = 1; i <= 3; i++){
      const yy = y + h * (0.36 + i * 0.16);
      cylY(R.metal,cx,yy-.061,cz,.162,.153,.122,0xab8851,.94,10);
      const arm = 1.7 * (1 - i * 0.18);
      boxC(R.metal, cx, yy, cz, arm * 2, 0.055, 0.055, 0x4e565c, 1, 0);
      boxC(R.metal, cx, yy, cz, 0.055, 0.055, arm * 2, 0x4e565c, 1, 0);
      boxC(R.metal, cx - arm, yy, cz, 0.06, 0.22, 0.06, 0x6f767c, 1, 0);
      boxC(R.metal, cx + arm, yy, cz, 0.06, 0.22, 0.06, 0x6f767c, 1, 0);
      boxC(R.metal, cx, yy, cz - arm, 0.06, 0.22, 0.06, 0x6f767c, 1, 0);
      boxC(R.metal, cx, yy, cz + arm, 0.06, 0.22, 0.06, 0x6f767c, 1, 0);
    }
    /* 斜拉支撑 */
    for (const s of [[-1, 0], [1, 0], [0, -1], [0, 1]]){
      cylBetween(R.metal, cx + s[0] * 0.85, y + 0.06, cz + s[1] * 0.85,
        cx, y + h * 0.32, cz, 0.028, 0x596167, 1, 4);
    }
    boxC(R.beacon, cx, y + h + 0.12, cz, 0.18, 0.18, 0.18, color || 0xff3b2f, 1, 0);
    cylY(R.beacon, cx, y + h - 0.02, cz, 0.12, 0.12, 0.08, color || 0xff3b2f, 1, 6);
  }

  function addChimney(R, x, z, baseY, h, r, hex){
    if(R.site)RoofPlan.item(R.site,null,x,z,r*2,r*2,baseY+h);
    cylY(R.wall, x, baseY, z, r, r * 0.82, h, hex || 0x8a8478, 1, 12);
    /* 红白警示环 */
    const bands = Math.max(2, Math.floor(h / 3.2));
    for (let i = 0; i < bands; i++){
      const y = baseY + h * (i + 0.5) / bands;
      cylY(R.wall, x, y, z, r * 1.02, r * 0.99, 0.28, i % 2 ? 0xc8c0b2 : 0x9a3a30, 1, 12);
    }
    cylY(R.metal, x, baseY + h - 0.18, z, r * 1.12, r * 0.95, 0.3, 0x3a3e42, 1, 12);
    boxC(R.beacon, x, baseY + h + 0.12, z, 0.18, 0.18, 0.18, 0xff5a3a, 1, 0);
  }
  return {addAntenna, addChimney, addHVAC, reserveRoof};
}
