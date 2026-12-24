function facadeRoofs(geometry,equipment,crowns,terraces,features){
  const {boxC, capPoly, cylBetween, cylY, ringY}=geometry;
  const {addAntenna, addChimney, addHVAC, reserveRoof}=equipment;
  const {addHotelCrown, addOfficeCrown, addRooftopSign, addSawRoof, addTank}=crowns;
  const {addGardenRoof, addRoofAccess, addRoofVents, addWaterTankRoof}=terraces;
  const {addHelipad, addLandmarkCrown, addRooftopBillboard}=features;
  const {clamp} = CityMath;
  const {shade} = ColorHex;
  const {polyBBox, edgeList, edgeForDir, pointInPoly} = FacadeShape;
  function addIndustrialRoof(b, R, top, rng, occupied){
    const bb = polyBBox(top.poly), y = top.y1;
    const x = bb.x0 + bb.w * 0.24, z = bb.z0 + bb.d * 0.28;
    if (reserveRoof(bb, occupied, x, z, 2.8, 2.8)){
      addChimney(R, x, z, y, 8 + rng() * 12, 0.72 + rng() * 0.35, 0x8c877b);
    }
    // 厂房设备沿工艺管成排，仓库只保留制冷和通风设备。
    for (let i = 0; i < 2; i++){
      const r = 0.95 + rng() * 0.48, tx = bb.x0 + bb.w * (0.54 + i * 0.27);
      if (!reserveRoof(bb, occupied, tx, z, r * 2.45, r * 2.45)) continue;
      addTank(R, tx, y + 0.1, z, r, 2.2 + rng() * 1.2, i ? 0x8a8f8a : 0x7c807a, true);
    }
    for (let i = 0; i < 2; i++){
      cylBetween(R.metal, x, y + 1.23, z + i * 0.35,
        bb.x0 + bb.w * 0.81, y + 1.23, z + i * 0.35, 0.1, i ? 0x9a6a44 : 0x7a7e80, 1, 6);
    }
  }

  function buildRoof(b, R, rng){
    const top = b.tiers[b.tiers.length - 1];
    const topY = top.y1;
    const bb = polyBBox(top.poly);
    const area = Math.max(1, bb.w * bb.d);
    const tiny = bb.w < 4.6 || bb.d < 4.6;
    const roofHex = shade(b.style.base, 0.52);
    const trim = b.style.trim;
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    /* 女儿墙 + 压顶 + 屋面；每栋楼都要有明确的屋顶边界 */
    ringY(R.wall, top.poly, topY - 0.05, 0.58, 0.22, trim, 0.66);
    ringY(R.metal, top.poly, topY + 0.5, 0.09, 0.3, trim, 0.9);
    capPoly(R.wall, top.poly, topY + 0.01, shade(roofHex, 0.78), 0.95);

    /* 退台露台栏杆 + 小花园/花箱 */
    for (let i = 0; i < b.tiers.length - 1; i++){
      const tier = b.tiers[i];
      ringY(R.metal, tier.poly, tier.y1 - 0.02, 0.48, 0.08, trim, 0.46);
      const tbb = polyBBox(tier.poly);
      if (tbb.w > 4 && tbb.d > 4 && rng() < 0.5){
        boxC(R.wall, tbb.x0 + 0.49, tier.y1 + 0.22, tbb.z0 + 0.49, 0.72, 0.45, 0.72, 0x5b4a38, 1, 0);
        cylY(R.wall, tbb.x0 + 0.49, tier.y1 + 0.42, tbb.z0 + 0.49, 0.34, 0.08, 0.86, 0x42643a, 1, 6);
      }
    }

    const type = b.style.roof;
    const along=bb.w>=bb.d,span=along?bb.d:bb.w;
    const pitch=span/clamp(Math.floor(span/3.2),2,8);
    const r=b.rooftop=R.site=RoofPlan.create(b.raw,topY,(x,z)=>{
      if(!pointInPoly(x,z,top.poly)){
        for(let i=b.tiers.length-2;i>=0;i--)if(pointInPoly(x,z,b.tiers[i].poly))return b.tiers[i].y1;
        return null;
      }
      if(b.hasHelipad && Math.hypot(x-cx,z-cz)<Math.min(span*.426,8.6))return topY+.165;
      if(type==='saw')return topY+.1+1.35*((along?z-bb.z0:x-bb.x0)%pitch)/pitch;
      if(type==='garden')return topY+(Math.min(Math.abs(x-cx),Math.abs(z-cz))<.41?.105:.04);
      return topY+.01;
    },type==='garden'?.94:.58);
    const occupied = [];
    b.hasBillboard = false;
    b.hasHelipad = b.wantHelipad;
    b.roofFeature = type;
    // 大型屋面功能互斥，优先给定净空，再排检修间与小设备。
    if (b.hasHelipad){
      RoofPlan.item(r,'signal',cx,cz,1,1,topY+.205);
      addHelipad(b, R, top, rng);
      b.roofFeature = 'helipad';
    } else if (type === 'garden'){
      addGardenRoof(b, R, top, rng);
    } else if (type === 'saw'){
      addSawRoof(b, R, top, rng);
      if (b.kind === 'factory'){
        addChimney(R, bb.x0 + bb.w * 0.22, bb.z0 + bb.d * 0.25, topY + 1.5,
          9 + rng() * 10, 0.8 + rng() * 0.3, 0x8c877b);
      }
    } else {
      const minDim = Math.min(bb.w, bb.d);
      const crown = (b.landmark && b.highrise && b.floorCount >= 8) || b.use === 'observation';
      const service = type === 'tank' || b.kind === 'factory';
      if (type === 'tank'){
        const width = clamp(minDim * 0.17, 0.52, 1.3) * 2.4 + 1.2;
        reserveRoof(bb, occupied, cx, cz, width, width);
        addWaterTankRoof(R, top, rng);
      } else if (crown){
        const w = minDim * 0.84;
        reserveRoof(bb, occupied, cx, cz, w, w);
        RoofPlan.item(r,null,cx,cz,w,w,topY+9.1);
        addLandmarkCrown(b, R, top, rng);
        b.roofFeature = 'landmark-crown';
      } else if (type === 'spire'){
        const baseR = minDim * 0.3;
        RoofPlan.item(r,null,cx,cz,baseR*2,baseR*2,topY+2.7);
        reserveRoof(bb, occupied, cx, cz, baseR * 2, baseR * 2);
        cylY(R.glass, cx, topY + 0.12, cz, baseR, baseR * 0.62, 2.2, 0x3f5d6a, 0.8, 8);
        cylY(R.metal, cx, topY + 2.2, cz, baseR * 0.66, baseR * 0.48, 0.5, trim, 0.75, 8);
        addAntenna(R, cx, topY + 2.7, cz, Math.min(38, 12 + b.height * 0.17), rng, 0xff6a3a);
      } else if (b.isHotel){
        reserveRoof(bb, occupied, cx, cz, minDim * 0.6, minDim * 0.6);
        addHotelCrown(b, R, top);
      } else if (b.highrise && b.cat === 'office'){
        reserveRoof(bb, occupied, cx, cz, bb.w * 0.75, bb.d * 0.75);
        addOfficeCrown(b, R, top, rng);
      }
      if (b.kind === 'factory'){
        addIndustrialRoof(b, R, top, rng, occupied);
        b.roofFeature += '+industrial';
      }
      if (!service && !crown && type !== 'spire'){
        const sign = (b.isHotel || b.cat === 'office' && b.floorCount >= 8) && (b.seed & 3) === 0;
        if ((b.wantBillboard && b.billSlot) || sign){
          const edge = edgeForDir(edgeList(top.poly), b.entrance.dir);
          const signWidth = Math.min(edge.len * 0.76 + 0.4, 8.5);
          const depth = b.wantBillboard ? 1.55 : 0.6;
          const x = edge.mx - edge.nx * 1.05, z = edge.mz - edge.nz * 1.05;
          if (reserveRoof(bb, occupied, x, z, edge.nx ? depth : signWidth, edge.nx ? signWidth : depth)){
            if (b.wantBillboard && b.billSlot) b.hasBillboard = addRooftopBillboard(b, R, top, rng);
            else addRooftopSign(b, R, top);
          }
        }
      }
      addRoofAccess(b, R, bb, topY + 0.04, occupied);
      const machines = b.kind === 'house' || tiny ? 1 : clamp(Math.round(area / 58), 2, 5);
      addHVAC(R, bb, topY + 0.04, rng, machines, occupied);
      addRoofVents(R, bb, topY + 0.02, rng, tiny || b.kind === 'house' ? 1 : 2, occupied);
      if (!service && !b.hasBillboard && !b.highrise && rng() < 0.35 && bb.w > 5.5 && bb.d > 5){
        for (let i = 0; i < 3; i++){
          const sx = bb.x0 + 1.9 + i * 1.78, sz = bb.z0 + bb.d * 0.72;
          if (!reserveRoof(bb, occupied, sx, sz, 1.45, 1.05)) continue;
          RoofPlan.item(r,'solar',sx,sz,1.45,1.05,topY+.38);
          boxC(R.metal, sx, topY + 0.19, sz, 1.45, 0.22, 1.05, 0x4a5054, 1, 0);
          boxC(R.glass, sx, topY + 0.34, sz, 1.35, 0.08, 0.95, 0x243c4a, 1, 0);
        }
      }
    }
    RoofFixtures.furnish(r,bb,(x,y,z,w,h,d,c)=>boxC(R.metal,x,y,z,w,h,d,c,1,0),
      type==='garden'||b.kind==='house'?['bell','food']:['fan','food']);
  }
  return {buildRoof};
}
