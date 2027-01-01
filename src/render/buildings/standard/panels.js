function facadePanels(geometry){
  const {boxC, col3, cylBetween, facadeQuad}=geometry;
  function addAwning(bucket, cx, cy, cz, nx, nz, w, projection, hex, k){
    const rx = nz, rz = -nx;
    const hw = w * 0.5;
    const bx = cx - nx * 0.02, bz = cz - nz * 0.02;
    const fx = cx + nx * projection, fz = cz + nz * projection;
    const bY = cy + 0.26, fY = cy - 0.04;
    const c = col3(hex, k);
    const slope = 0.3 / (projection + 0.02);
    const nrmY = Math.hypot(slope, 1);
    const nx2 = nx * slope / nrmY, ny2 = 1 / nrmY, nz2 = nz * slope / nrmY;
    /* 顶面：bl, fl, fr, br，法线朝上外 */
    bucket.quad(
      bx - rx * hw, bY, bz - rz * hw,
      fx - rx * hw, fY, fz - rz * hw,
      fx + rx * hw, fY, fz + rz * hw,
      bx + rx * hw, bY, bz + rz * hw,
      0, 0, 1, 1, c[0], c[1], c[2], nx2, ny2, nz2
    );
    /* 前檐 */
    bucket.quad(
      fx - rx * hw, fY, fz - rz * hw,
      fx - rx * hw, fY - 0.2, fz - rz * hw,
      fx + rx * hw, fY - 0.2, fz + rz * hw,
      fx + rx * hw, fY, fz + rz * hw,
      0, 0, 1, 1, c[0] * 0.82, c[1] * 0.82, c[2] * 0.82, nx, 0, nz
    );
    /* 底面 */
    bucket.quad(
      bx - rx * hw, bY - 0.22, bz - rz * hw,
      bx + rx * hw, bY - 0.22, bz + rz * hw,
      fx + rx * hw, fY - 0.22, fz + rz * hw,
      fx - rx * hw, fY - 0.22, fz - rz * hw,
      0, 0, 1, 1, c[0] * 0.45, c[1] * 0.45, c[2] * 0.45, 0, -1, 0
    );
    // The old canopy had no end faces. Close them before installing the
    // folded hem and the two wall plates on the same damage owner.
    for(const side of [-1,1]){
      const x=rx*hw*side,z=rz*hw*side;
      const front=[fx+x,fY,fz+z],back=[bx+x,bY,bz+z];
      const [a,d]=side>0?[back,front]:[front,back];
      bucket.quad(...a,...d,d[0],d[1]-.22,d[2],a[0],a[1]-.22,a[2],
        0,0,1,1,c[0]*.73,c[1]*.73,c[2]*.73,rx*side,0,rz*side);
      boxC(bucket,bx+x*.84,bY-.705,bz+z*.84,.106,.15,.085,0x37454a,.88,Math.atan2(nx,nz));
    }
    boxC(bucket,fx,fY-.20,fz,w,.042,.043,hex,.62,Math.atan2(nx,nz));
    /* 斜撑（细杆） */
    for (const side of [-1, 1]){
      const sx = bx + side * rx * hw * 0.84, sz = bz + side * rz * hw * 0.84;
      cylBetween(bucket, sx, bY - 0.72, sz, sx + nx * projection * 0.92, fY - 0.18, sz + nz * projection * 0.92,
        0.023, 0x3a3d40, 1, 4);
    }
  }

  function addSignPanel(b, bucket, cx, cy, cz, nx, nz, w, h){
    if (!b.signSlot) return false;
    addSignSlotPanel(bucket, cx, cy, cz, nx, nz, w, h, b.signSlot, false);
    b.signCount++;
    return true;
  }

  function addSignBoard(b, wallBucket, metalBucket, signBucket, cx, cy, cz, nx, nz, w, h, edgeRot, k){
    if (!b.signSlot) return;
    /* 灯箱背板 + 上下压条 */
    boxC(wallBucket, cx - nx * 0.09, cy, cz - nz * 0.09, w + 0.28, h + 0.16, 0.18,
      0x1b1e22, 1, edgeRot);
    boxC(metalBucket, cx + nx * 0.02, cy + h * 0.5 + 0.06, cz + nz * 0.02, w + 0.36, 0.08, 0.14,
      b.style.accent, 0.85, edgeRot);
    boxC(metalBucket, cx + nx * 0.02, cy - h * 0.5 - 0.06, cz + nz * 0.02, w + 0.36, 0.08, 0.14,
      b.style.accent, 0.7, edgeRot);
    addSignPanel(b, signBucket, cx + nx * 0.07, cy, cz + nz * 0.07, nx, nz, w, h);
  }

  function addSignSlotPanel(bucket, cx, cy, cz, nx, nz, w, h, slot, flipU, tintK){
    if (!slot) return false;
    // 横牌、门牌、竖牌共用方形图集。按有效槽位等比内接，余量露出灯箱底色。
    const aspect = (slot.u1 - slot.u0) / (slot.v1 - slot.v0);
    facadeQuad(bucket, cx, cy, cz, nx, nz, Math.min(w,h*aspect), Math.min(h,w/aspect), null, 0xffffff, tintK == null ? 1 : tintK,
      flipU ? slot.u1 : slot.u0, slot.v0, flipU ? slot.u0 : slot.u1, slot.v1);
    return true;
  }
  return {addAwning, addSignBoard, addSignPanel, addSignSlotPanel};
}
