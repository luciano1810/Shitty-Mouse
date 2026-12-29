const FacadeLayout = (() => {
  'use strict';
  const {clamp, num, hashStr} = CityMath;
  const {polyBBox, edgeList, edgeForDir, projectOnEdge, insetPoly} = FacadeShape;
  const {kindCategory, normalizeStyle, districtKindOf} = FacadeStyle;
  const {rngFor} = FacadeSeed;
  function makeTiers(b, rng){
    const nf = b.floorCount;
    const bb = polyBBox(b.poly);
    const minDim = Math.max(2, Math.min(bb.w, bb.d));
    const high = (b.towerish || b.landmark) && nf >= 8;

    /* 高层每 6–8 层收进 1 格，形成真正的退台轮廓；
       低层保持完整体量，避免小店/住宅变成奇怪的小方块。 */
    if (high){
      const step = 6 + (hashStr(b.id + ':step') >>> 0) % 3; /* 6/7/8 */
      const maxInset = Math.max(1, Math.min(3.2, minDim * 0.3));
      const splits = [0];
      const insets = [0];
      let f = step, inset = 0;
      while (f <= nf - 2 && inset + 1 <= maxInset + 1e-6){
        splits.push(f);
        inset += 1;
        insets.push(inset);
        f += step;
      }
      splits.push(nf);
      const tiers = [];
      for (let i = 0; i < splits.length - 1; i++){
        const f0 = splits[i], f1 = splits[i + 1];
        if (f1 <= f0) continue;
        tiers.push({
          floor0: f0, floor1: f1,
          y0: f0 * FLOOR1_Y, y1: f1 * FLOOR1_Y,
          inset: insets[i] || 0,
          poly: insetPoly(b.poly, insets[i] || 0)
        });
      }
      if (tiers.length >= 2){
        b.setbackStep = step;
        return tiers;
      }
    }

    /* 低层/中层：至多一段退台（仅当数据明确要求 setback 且体量足够）。 */
    if (b.style.roof === 'setback' && nf >= 6 && minDim >= 7){
      const a = clamp(Math.round(nf * 0.7), 4, nf - 2);
      const inset = Math.min(1.1, minDim * 0.16);
      if (a >= 3){
        return [
          { floor0: 0, floor1: a, y0: 0, y1: a * FLOOR1_Y, inset: 0, poly: b.poly },
          { floor0: a, floor1: nf, y0: a * FLOOR1_Y, y1: nf * FLOOR1_Y, inset, poly: insetPoly(b.poly, inset) }
        ];
      }
    }
    return [{ floor0: 0, floor1: nf, y0: 0, y1: nf * FLOOR1_Y, inset: 0, poly: b.poly }];
  }
  // 从门外格投影到墙面。沿街左右净宽分别计算，绝不把偏置门移回墙中央。
  function entranceLayout(b){
    const e = b.entranceEdge, t = b.entranceT;
    const left = t * e.len, right = e.len - left;
    const house = b.cat === 'residential', shop = b.cat === 'shop';
    const lobby = b.cat === 'office' || b.isHotel;
    const civic = b.cat === 'civic', dock = b.cat === 'industrial';
    const reach = Math.min(left, right) * 2 - 0.6;
    const width = Math.min(reach, house ? 2.64 : lobby ? 6.5 : civic ? 4.8 : dock ? 2.62 : 3.1);
    const path = num(b.raw.path, 3);
    const projection = Math.min(Math.max(0.62, path - 0.12), house ? 0.88 : lobby ? 1.95 : civic ? 1.52 : dock ? 0.9 : 1.18);
    const canopy = b.lobbyH === 2 ? 3.42 : 2.56;
    const signH = b.lobbyH === 2 ? 0.73 : house ? 0.31 : 0.38;
    const signW = Math.min(reach - 0.36, signH * 8);
    return {x:e.x0 + e.dx * t, z:e.z0 + e.dz * t, left, right,
      house, shop, lobby, civic, dock, width, projection, canopy, signH, signW};
  }

  // 每层每面都预留窗格预算。高楼不会在前两面用光 1600 格上限。
  // 中景和远景共享四种开间比例。尺寸相同的楼层共用实例批次。
  const bays={
    gallery:{pitch:2.18,strip:1},factory:{pitch:2.55,strip:2},
    curtain:{pitch:1.64,strip:1},ribbon:{pitch:1.86,strip:1},
    glass:{pitch:1.85,strip:1},grid:{pitch:2.24,strip:0},house:{pitch:2.72,strip:3}
  };
  function windowProfile(b){
    const glass=b.style.facade==='glass';
    if(b.raw.complex)return bays.gallery;
    if(b.cat==='industrial')return bays.factory;
    if(b.style.window==='ribbon')return glass?bays.curtain:bays.ribbon;
    if(b.style.window==='grid')return glass?bays.glass:bays.grid;
    return bays.house;
  }
  function windowBays(b, width){
    const {pitch}=windowProfile(b);
    const limit = Math.floor(1600 / (b.floorCount * b.edges.length));
    return clamp(Math.round((width - 0.36) / pitch), 1, Math.min(16, limit));
  }
  // 地块、层数、入口和楼高均取已登记的普通楼。立面只派生退台、开间和装饰。
  function envelope(raw,districts){
    const {id,name,kind,use,x0,y0:z0,x1,y1:z1,w,d,floorCount,height,landmark,entrance}=raw;
    const district=districts.get(raw.district);
    const seed=raw.style.seed>>>0,rng=rngFor(seed^hashStr(id));
    const b={
      raw,id,name,kind,use,district:raw.district,districtKind:districtKindOf(district.kind),
      x0,z0,x1,z1,w,d,cx:x0+w*.5,cz:z0+d*.5,x1c:x1+1,z1c:z1+1,
      poly:raw.footprint.map(p=>[p.x,p.z]),floorCount,height,landmark,entrance,
      cat:kindCategory(kind,use),isHotel:kind==='hotel'||use==='hotel'||use==='hospitality',
      seed,litRatio:.55+rng()*.15
    };
    b.towerish=kind==='tower'||kind==='office'||kind==='hotel'||landmark||floorCount>=12;
    b.highrise=b.towerish&&(landmark||floorCount>=10);
    b.style=normalizeStyle(raw,b,rng);
    b.edges=edgeList(b.poly);
    b.entranceEdge=edgeForDir(b.edges,entrance.dir);
    b.entranceT=projectOnEdge(b.entranceEdge,entrance.x+.5,entrance.y+.5);
    b.tiers = makeTiers(b, rng);

    /* 视觉 subtype：影院/餐厅/诊所/图书馆/港口/物流等 */
    if (b.use === 'cinema') b.subtype = 'cinema';
    else if (b.use === 'restaurant') b.subtype = 'restaurant';
    else if (b.use === 'clinic') b.subtype = 'clinic';
    else if (b.use === 'museum' || b.use === 'library') b.subtype = 'museum';
    else if (b.use === 'port' || b.use === 'market') b.subtype = 'port';
    else if (b.use === 'logistics' || b.use === 'yard' || b.use === 'silo') b.subtype = 'logistics';
    else b.subtype = '';

    /* 街面 / 屋顶功能标记：决定图集槽位与屋顶小件，全部由 seed 确定性派生。 */
    b.lobbyH = ((b.cat === 'office' || b.isHotel) && floorCount >= 8 && b.style.storefront) ? 2 : 1;
    b.front = entranceLayout(b);
    b.wantVSign = !!b.style.storefront && floorCount >= 2 &&
      (b.front.shop || b.isHotel) &&
      ((hashStr(b.id + ':vs') >>> 0) % 100) < 68;
    const roofBox = polyBBox(b.tiers[b.tiers.length - 1].poly);
    const roofWidth = Math.min(roofBox.w, roofBox.d);
    b.wantBillboard = roofWidth >= 9 && (b.style.roof === 'flat' || b.style.roof === 'setback') &&
      (b.cat === 'shop' || b.cat === 'office') && !b.landmark && !b.raw.complex &&
      ((hashStr(b.id + ':bb') >>> 0) % 100) < 22;
    b.wantHelipad = b.kind === 'hospital' ||
      (roofWidth >= 14 && floorCount >= 18 && (b.style.roof === 'flat' || b.style.roof === 'setback') &&
        ((hashStr(b.id + ':hp') >>> 0) % 100) < 42 && !b.wantBillboard);
    if (b.wantHelipad) b.wantBillboard = false;
    b.signText = b.style.signText || name;
    b.signColor = b.style.signColor;
    return b;
  }
  function buildings(city){
    const districts=new Map(city.districts.map(d=>[d.id,d]));
    return city.buildings.filter(b=>b.production==='standard')
      .map(b=>envelope(b,districts)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  }

  return {buildings, windowBays, windowProfile};
})();
