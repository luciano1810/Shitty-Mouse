function facadeMid(state,options,geometry,materials){
  const {FACADE_COLS, FACADE_ROWS}=options;
  const {Bucket, boxC, buildingGeometry, cylY, makeMesh}=geometry;
  const {lod1Tint}=materials;
  const {hashStr} = CityMath;
  const {mixHex, shade} = ColorHex;
  const {polyBBox, edgeList} = FacadeShape;
  function buildLOD1(b){
    if (b.lod1Built) return b.lod1;
    const bucket = new Bucket();
    const tint = lod1Tint(b);
    for (const tier of b.tiers){
      const tb = polyBBox(tier.poly);
      const cx = (tb.x0 + tb.x1) * 0.5, cz = (tb.z0 + tb.z1) * 0.5;
      boxC(bucket, cx, (tier.y0 + tier.y1) * 0.5, cz,
        tb.w, tier.y1 - tier.y0, tb.d, tint, 1, 0, 'facade', b, shade(tint, 0.35));
    }
    const top = b.tiers[b.tiers.length - 1];
    const topBB = polyBBox(top.poly);
    // 中景保留屋顶收边，与近景的女儿墙和退台轮廓相接。
    if(b.floorCount>=3 || b.cat==='residential'){
      const h=b.highrise?.32:.19;
      boxC(bucket,(topBB.x0+topBB.x1)/2,top.y1-h*.16,(topBB.z0+topBB.z1)/2,
        topBB.w+.26,h,topBB.d+.26,mixHex(tint,b.style.trim,.5),.86,0,'plain',null,shade(tint,.54));
    }
    /* 冠顶/退台轮廓：远看有轮廓变化，仍只占 1 个 draw call */
    if (b.highrise && b.floorCount >= 8 && !b.wantHelipad){
      const cw = topBB.w * (b.style.roof === 'spire' ? 0.5 : 0.62);
      const cd = topBB.d * (b.style.roof === 'spire' ? 0.5 : 0.62);
      const ch = Math.min(4.8, Math.max(1.2, b.height * 0.055));
      boxC(bucket, (topBB.x0 + topBB.x1) * 0.5, top.y1 + ch * 0.5, (topBB.z0 + topBB.z1) * 0.5,
        cw, ch, cd, shade(tint, 0.34), 0.82, 0, 'plain', null, shade(tint, 0.2));
      if (b.style.roof === 'spire' || b.landmark){
        const sh = Math.min(26, 8 + b.height * 0.14);
        boxC(bucket, (topBB.x0 + topBB.x1) * 0.5, top.y1 + ch + sh * 0.5, (topBB.z0 + topBB.z1) * 0.5,
          0.38, sh, 0.38, shade(tint, 0.5), 0.9, 0, 'plain', null, shade(tint, 0.3));
      }
    } else if (b.style.roof === 'spire' && b.floorCount >= 6){
      const sh = 6 + b.height * 0.12;
      boxC(bucket, (topBB.x0 + topBB.x1) * 0.5, top.y1 + sh * 0.5, (topBB.z0 + topBB.z1) * 0.5,
        0.32, sh, 0.32, shade(tint, 0.5), 0.9, 0, 'plain', null, shade(tint, 0.3));
    }

    /* 入口雨棚/门头小体量：让中景也能看出街面朝向 */
    const ee = b.entranceEdge;
    if (ee && (b.style.storefront || b.front.house || b.front.dock)){
      const {x, z, canopy, width, projection} = b.front;
      const proj = b.raw.complex ? 1.75 : projection;
      boxC(bucket, (b.raw.complex ? ee.mx : x) + ee.nx * proj * 0.5, b.raw.complex ? 2.84 : canopy,
        (b.raw.complex ? ee.mz : z) + ee.nz * proj * 0.5,
        b.raw.complex ? ee.len : width, 0.16, proj, tint, 0.7, ee.rot, 'plain');
    }

    const g=buildingGeometry(bucket);
    const variant = (hashStr(b.id) >>> 1) & 3;
    const mat = state.mats.lod1[b.style.facade + ':' + variant] || state.mats.lod1['concrete:0'];
    /* 每栋偏移 UV，避免整片街区共用同一张亮窗图案 */
    const uvAttr = g.attributes.uv;
    const uOff = (hashStr(b.id + ':u') % FACADE_COLS) / FACADE_COLS;
    const vOff = (hashStr(b.id + ':v') % FACADE_ROWS) / FACADE_ROWS;
    for (let ui = 0; ui < uvAttr.count; ui++){
      uvAttr.setXY(ui, uvAttr.getX(ui) + uOff, uvAttr.getY(ui) + vOff);
    }
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'cb3-lod1:' + b.id;
    mesh.castShadow = false; mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    mesh.frustumCulled = true;
    mesh.userData.buildingId = b.id;

    if(b.raw.complex){
      const strips=new Bucket();
      for(const e of b.edges){
        for(let j=1;j<=b.floorCount;j++){
          const d=j===1 ? .69:.13;
          boxC(strips,e.mx+e.nx*d,j*FLOOR1_Y-.36,e.mz+e.nz*d,
            e.len+.22,.09,.19,j%2?0xffd599:0x7fc2b1,1,e.rot);
        }
      }
      mesh.add(makeMesh(strips,state.mats.neon,'cb3-galleria:'+b.id,true));
    }
    /* 中景也保留冠顶灯：酒店金冠 / 高层顶环 + 信标，避免 70–160 格只剩黑盒子 */
    if (!b.wantHelipad && (b.highrise && b.floorCount >= 8 || b.isHotel)){
      const NB = new Bucket();
      const tb = polyBBox(top.poly);
      const crownHex = b.isHotel ? 0xffc46a : b.style.signColor;
      const yy = top.y1 - 0.15;
      for (const e of edgeList(top.poly)){
        boxC(NB, e.mx + e.nx * 0.12, yy, e.mz + e.nz * 0.12,
          e.len + 0.2, 0.15, 0.12, crownHex, 1, e.rot);
        if (b.isHotel){
          boxC(NB, e.mx + e.nx * 0.22, yy - 1.15, e.mz + e.nz * 0.22,
            e.len + 0.3, 0.09, 0.1, 0xffd9a0, 1, e.rot);
        }
      }
      const acx = (tb.x0 + tb.x1) * 0.5, acz = (tb.z0 + tb.z1) * 0.5;
      const ah = b.isHotel ? 5.5 : (6 + (hashStr(b.id) % 7));
      cylY(NB, acx, top.y1 + 0.1, acz, 0.13, 0.05, ah, crownHex, 1, 5);
      boxC(NB, acx, top.y1 + ah + 0.18, acz, 0.2, 0.2, 0.2, 0xff3b2f, 1, 0);
      const cm = makeMesh(NB, state.mats.neon, 'cb3-lod1-crown:' + b.id, true);
      if (cm){
        cm.userData.buildingId = b.id;
        mesh.add(cm);
      }
    }
    b.lod1 = mesh;
    b.lod1Built = true;
    return mesh;
  }
  return {buildLOD1};
}
