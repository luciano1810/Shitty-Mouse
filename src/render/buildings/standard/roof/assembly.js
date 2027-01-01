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

  function reserveSign(b,top,bb,occupied){
    const sign = (b.isHotel || b.cat === 'office' && b.floorCount >= 8) && (b.seed & 3) === 0;
    if(!((b.wantBillboard && b.billSlot)||sign))return false;
    const edge = edgeForDir(edgeList(top.poly), b.entrance.dir);
    const signWidth = Math.min(edge.len * 0.76 + 0.4, 8.5);
    const depth = b.wantBillboard ? 1.55 : 0.6;
    const x = edge.mx - edge.nx * 1.05, z = edge.mz - edge.nz * 1.05;
    return reserveRoof(bb, occupied, x, z, edge.nx ? depth : signWidth, edge.nx ? signWidth : depth);
  }
  const {assign,plan:servicePreview}=facadeRoofLayout(equipment,terraces,reserveSign);
  const courts=roofCourts(geometry,terraces);
  const gardens=roofGardens(geometry,terraces);
  // 远处只能分辨成组的卷材和两侧收边。用同一张无厚度的分色面覆盖中远景。
  function deckTone(b){
    const finish=[0x788e91,0x9b8a73,0x849586,0x736d68,0x986e58,0x687d8e];
    const material={orchard:0x958875,terrace:0xaf8264,laundry:0x647e87,solar:0x84969a,
      court:0x6c736f,utility:0x52606e,conservatory:0x967266};
    const color=finish[(b.seed>>>7)%finish.length];
    return ColorHex.mixHex(b.style.base,ColorHex.mixHex(color,material[b.flatDesign]??color,.63),.83);
  }
  function deckStrips(bucket,x,y,z,w,d,tint){
    const run=(u0,u1,v0,v1,k)=>{
      if(w<d)[u0,u1,v0,v1]=[v0,v1,u0,u1];
      const l=x+w*u0,r=x+w*u1,a=z+d*v0,b=z+d*v1;
      bucket.quad(l,y,a,l,y,b,r,y,b,r,y,a,0,0,1,1,...geometry.col3(tint,k),0,1,0);
    };
    for(let i=0;i<4;i++){
      const a=-.46+i*.23;
      run(-.446,.446,a,a+.22,[.94,1.07,.89,1][i]);
    }
    for(const s of [-1,1])run(s*.457-.006,s*.457+.006,-.46,.45,1.48);
  }
  function membrane(R,bb,y,roofHex){
    // Offset lap joints and a continuous gravel verge. Bake the courses
    // into the same wall buffer, with the original roof showing at seams.
    const {x0,z0,x1,z1,w,d}=bb;
    const along=w>=d,n=clamp(Math.round(Math.min(w,d)/1.48),2,19);
    const length=Math.max(w,d),step=(Math.min(w,d)-.86)/n;
    const tint=ColorHex.mixHex(roofHex,0x79827c,.44);
    for(let i=0;i<n;i++){
      const v=.43+i*step,end=length-.43;
      let u=.43;
      for(let col=0;u<end;col++){
        let e=Math.min(end,u+(!col&&i%2?2.66:5.32));
        if(end-e<.75)e=end;
        const l=x0+(along?u:v),r=x0+(along?e:v+step)-.034;
        const a=z0+(along?v:u),b=z0+(along?v+step:e)-.034;
        capPoly(R.wall,[[l,a],[r,a],[r,b],[l,b]],y+.022,tint,.81+.046*((i*7+col*3)%5));
        u=e;
      }
    }
    for(const s of [-1,1]){
      const x=(x0+x1)*.5,z=(z0+z1)*.5;
      boxC(R.metal,x+s*(w*.5-.319),y+.018,z,.071,.016,d-.86,0x616865,1);
      boxC(R.metal,x,y+.018,z+s*(d*.5-.319),w-.86,.016,.071,0x616865,1);
    }
    for(const x of [x0+.34,x1-.34])for(const z of [z0+.34,z1-.34]){
      boxC(R.metal,x,y+.017,z,.29,.014,.28,0x313c40,1);
      for(let i=-2;i<=2;i++)boxC(R.metal,x+.053*i,y+.029,z,.025,.013,.257,0x88928e,1);
    }
  }
  function buildRoof(b, R, rng){
    const top = b.tiers[b.tiers.length - 1];
    const topY = top.y1;
    if(b.raw.planningHall){
      R.site=PlanningFit.roofPlan(b,topY);
      return;
    }
    const bb = polyBBox(top.poly);
    const area = Math.max(1, bb.w * bb.d);
    const tiny = bb.w < 4.6 || bb.d < 4.6;
    const roofHex = shade(b.generatedRoof?deckTone(b):b.style.base, 0.52);
    const trim = b.style.trim;
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    /* 女儿墙 + 压顶 + 屋面；每栋楼都要有明确的屋顶边界 */
    ringY(R.wall, top.poly, topY - 0.05, 0.58, 0.22, trim, 0.66);
    ringY(R.metal, top.poly, topY + 0.5, 0.09, 0.3, trim, 0.9);
    for(const e of edgeList(top.poly)){
      // Seamed coping along each real edge, with flashing turned down over
      // the existing parapet. No changes to deck height or roof walkways.
      const joints=Math.max(1,Math.round(e.len/(b.front?.dock?2.68:1.82)));
      boxC(R.metal,e.mx+e.nx*.273,topY+.49,e.mz+e.nz*.273,
        e.len,.044,.043,trim,.48,e.rot);
      for(let j=1;j<joints;j++){
        const u=j/joints;
        boxC(R.metal,e.x0+e.dx*u+e.nx*.15,topY+.587,e.z0+e.dz*u+e.nz*.15,
          .023,.015,.298,trim,.54,e.rot);
      }
    }
    // Low houses retain a flat traversable roof. Only the outward coping
    // receives pantiles, so neither walk height nor roof access changes.
    if(b.kind==='house'){
      const tiles=new FixtureInstances();
      for(const e of edgeList(top.poly)){
        const n=Math.max(1,Math.round(e.len/.26));
        for(let i=0;i<n;i++){
          const u=(i+.5)/n;
          tiles.place(AtelierModels.model('pantile'),e.x0+u*e.dx+e.nx*.15,
            topY+.59,e.z0+u*e.dz+e.nz*.15,e.len/n,1,1,Math.atan2(e.nx,e.nz));
        }
      }
      R.fittings=tiles;
    }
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
      if(type==='garden')return topY+((!b.gardenDesign||b.gardenDesign==='cross')&&
        Math.min(Math.abs(x-cx),Math.abs(z-cz))<.41?.105:.04);
      return topY+.01;
    },type==='garden'?.94:.58);
    const layout=b.roofPreview;
    const occupied=layout?layout.occupied.slice():[];
    b.hasBillboard = false;
    b.hasHelipad = b.wantHelipad;
    b.roofFeature = type;
    // 大型屋面功能互斥，优先给定净空，再排检修间与小设备。
    if (b.hasHelipad){
      RoofPlan.item(r,'signal',cx,cz,1,1,topY+.205);
      addHelipad(b, R, top, rng);
      b.roofFeature = 'helipad';
    } else if (b.gardenDesign&&b.gardenDesign!=='cross'){
      gardens(b,top,R);
    } else if (type === 'garden'){
      addGardenRoof(b, R, top, rng);
    } else if (type === 'saw'){
      addSawRoof(b, R, top);
      if (b.kind === 'factory'){
        const x=bb.x0+bb.w*.22,z=bb.z0+bb.d*.25;
        if(b.generatedRoof)addChimney(R,x,z,topY,10+b.seed%6,.87,0x9e7261);
        else addChimney(R,x,z,topY+1.5,9+rng()*10,.8+rng()*.3,0x8c877b);
      }
    } else {
      if(!tiny&&top.poly.length===4&&!b.raw.complex)membrane(R,bb,topY,roofHex);
      const minDim = Math.min(bb.w, bb.d);
      const crown = (b.landmark && b.highrise && b.floorCount >= 8) || b.use === 'observation';
      const service = type === 'tank' || b.kind === 'factory';
      if (type === 'tank'){
        const width = clamp(minDim * 0.17, 0.52, 1.3) * 2.4 + 1.2;
        if(!layout)reserveRoof(bb,occupied,cx,cz,width,width);
        if(!layout||layout.tank)addWaterTankRoof(R,top,rng,layout?.tank);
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
        lanternShell(cylY,R,'spire',cx,topY,cz,baseR,trim);
        const mast=roofMast(b,'spire');
        addAntenna(R,cx,topY+mast.base,cz,mast.h,rng,mast.color);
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
        if(layout?layout.sign:reserveSign(b,top,bb,occupied)){
          if (b.wantBillboard && b.billSlot) b.hasBillboard = addRooftopBillboard(b, R, top, rng);
          else addRooftopSign(b, R, top);
        }
      }
      addRoofAccess(b, R, bb, topY + 0.04, occupied);
      const machines = b.kind === 'house' || tiny ? 1 : clamp(Math.round(area / 58), 2, 5);
      addHVAC(R, bb, topY + 0.04, rng, machines, occupied,layout?.units);
      addRoofVents(R, bb, topY + 0.02, rng, tiny || b.kind === 'house' ? 1 : 2, occupied);
      if(layout)courts(b,topY,R);
      else if (!service && !b.hasBillboard && !b.highrise && rng() < 0.35 && bb.w > 5.5 && bb.d > 5){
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
  return {buildRoof,assign,servicePreview,deckTone,deckStrips,courts,gardens,groundCover:terraces.groundCover,rockBed:terraces.rockBed};
}
