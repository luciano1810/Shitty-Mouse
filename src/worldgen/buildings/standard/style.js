const FacadeStyle = (() => {
  'use strict';
  const {num, hashStr} = CityMath;
  const {hexOf, mixHex, shade} = ColorHex;
  const {pick} = FacadeSeed;
  const DISTRICTS = {
    downtown: {
      facades: ['glass', 'metal', 'concrete'],
      base: 0x28333f, accent: 0x5f8fb0, trim: 0xc6d6e2, lit: 0xd6e9ff,
      roof: ['setback', 'spire', 'flat'],
      density: 1.0, warm: 0.32
    },
    commercial: {
      facades: ['glass', 'brick', 'neon', 'concrete'],
      base: 0x4a3a3a, accent: 0xd06a4a, trim: 0xe0bc84, lit: 0xffcf8a,
      roof: ['flat', 'setback'],
      density: 0.8, warm: 0.75
    },
    residential: {
      facades: ['brick', 'concrete'],
      base: 0x6a4a3a, accent: 0xa87450, trim: 0xd2b48c, lit: 0xffd39a,
      roof: ['flat', 'garden', 'tank', 'setback'],
      density: 0.55, warm: 0.9
    },
    industrial: {
      facades: ['metal', 'concrete'],
      base: 0x535a5d, accent: 0x8a5a3a, trim: 0xa8a496, lit: 0xffd08a,
      roof: ['saw', 'flat', 'tank'],
      density: 0.35, warm: 0.6
    },
    waterfront: {
      facades: ['metal', 'concrete'],
      base: 0x3c505b, accent: 0x5b8ca0, trim: 0xa8c0c8, lit: 0xcfe8ff,
      roof: ['flat', 'tank', 'saw'],
      density: 0.45, warm: 0.55
    },
    civic: {
      facades: ['concrete', 'brick'],
      base: 0x736e62, accent: 0xaaa080, trim: 0xded4c0, lit: 0xffe0b0,
      roof: ['flat', 'garden'],
      density: 0.4, warm: 0.7
    },
    oldtown: {
      facades: ['brick', 'concrete'],
      base: 0x76543c, accent: 0x9a6a48, trim: 0xc8ae88, lit: 0xffca8a,
      roof: ['flat', 'tank', 'garden'],
      density: 0.6, warm: 0.9
    },
    generic: {
      facades: ['concrete', 'brick', 'glass', 'metal'],
      base: 0x62646a, accent: 0x8a8c90, trim: 0xc8c4b8, lit: 0xffd39a,
      roof: ['flat', 'setback', 'tank'],
      density: 0.6, warm: 0.7
    }
  };

  const FACADE_COLORS = {
    glass:    { base: 0x628dad, wall: 0x709bba, accent: 0x67b8de, trim: 0xe3eef5, lit: 0xdcf0ff },
    brick:    { base: 0xc47558, wall: 0xcf8063, accent: 0xe08d5e, trim: 0xf0dcc0, lit: 0xffd8a6 },
    concrete: { base: 0xbcb6a8, wall: 0xc7c1b2, accent: 0xd4cbb8, trim: 0xefe9dc, lit: 0xffe4bd },
    metal:    { base: 0x7d8f9c, wall: 0x899ba8, accent: 0xc48554, trim: 0xd6d4c8, lit: 0xffd699 },
    neon:     { base: 0x6e6596, wall: 0x7b72a6, accent: 0xff6192, trim: 0x5ce8c6, lit: 0xffa6d8 }
  };

  const KINDS = {
    tower: 'office', office: 'office', hotel: 'hotel', mall: 'shop', shop: 'shop',
    restaurant: 'shop', cinema: 'shop', apartment: 'residential', house: 'residential',
    factory: 'industrial', warehouse: 'industrial', parking: 'parking',
    civic: 'civic', hospital: 'civic', school: 'civic'
  };

  function kindCategory(kind, use){
    // 码头仓库和物流办公室各自保留卸货门或大堂，业态只决定招牌。
    if (kind === 'factory' || kind === 'warehouse' || kind === 'office') return KINDS[kind];
    if (use){
      const u = String(use).toLowerCase();
      if (u === 'cinema' || u === 'restaurant' || u === 'market' || u === 'retail') return 'shop';
      if (u === 'clinic' || u === 'museum' || u === 'library' || u === 'port') return 'civic';
      if (u === 'logistics' || u === 'silo' || u === 'yard') return 'industrial';
      if (u === 'hotel' || u === 'hospitality') return 'hotel';
      if (u === 'finance' || u === 'observation' || u === 'media') return 'office';
    }
    return KINDS[kind] || 'generic';
  }

  function districtKindOf(v){
    const s = String(v || '').toLowerCase();
    if (s === 'res' || s === 'housing' || s === 'suburb') return 'residential';
    if (s === 'cbd' || s === 'center' || s === 'centre') return 'downtown';
    if (s === 'retail' || s === 'shopping') return 'commercial';
    if (s === 'factory' || s === 'works') return 'industrial';
    if (s === 'port' || s === 'harbor' || s === 'harbour' || s === 'dock') return 'waterfront';
    if (s === 'government' || s === 'institution') return 'civic';
    if (s === 'old' || s === 'legacy') return 'oldtown';
    if (DISTRICTS[s]) return s;
    return 'generic';
  }
  function defaultRoof(kind, dc, nf, rng){
    if (kind === 'factory') return 'saw';
    if (kind === 'warehouse') return rng() < 0.25 ? 'tank' : 'flat';
    if (kind === 'house') return rng() < 0.35 ? 'garden' : (rng() < 0.5 ? 'tank' : 'flat');
    if (kind === 'apartment') return nf >= 10 ? (rng() < 0.4 ? 'setback' : 'flat') : (rng() < 0.35 ? 'tank' : 'flat');
    if (kind === 'tower' || kind === 'office'){
      if (nf >= 24) return rng() < 0.45 ? 'spire' : 'setback';
      return nf >= 12 ? 'setback' : 'flat';
    }
    if (kind === 'hotel') return 'setback';
    if (kind === 'mall') return 'flat';
    if (kind === 'civic' || kind === 'hospital' || kind === 'school' || kind === 'parking') return 'flat';
    const allowed = (DISTRICTS[dc] || DISTRICTS.generic).roof;
    return pick(rng, allowed);
  }

  const ROOFS = { flat: 1, setback: 1, spire: 1, garden: 1, tank: 1, saw: 1 };

  function normalizeStyle(raw, b, rng){
    const ds = DISTRICTS[b.districtKind] || DISTRICTS.generic;
    const src = raw.style;
    let facade = String(src.facade || '').toLowerCase();
    if (ds.facades.indexOf(facade) < 0){
      /* district 决定允许的立面，避免住宅出现玻璃塔、downtown 出现铁皮厂房 */
      if (b.kind === 'factory' || b.kind === 'warehouse') facade = 'metal';
      else if (b.kind === 'house' || b.kind === 'apartment') facade = rng() < 0.62 ? 'brick' : 'concrete';
      else if (b.kind === 'tower' || b.kind === 'office' || b.kind === 'hotel') facade = ds.facades[0] === 'brick' ? 'concrete' : ds.facades[0];
      else facade = pick(rng, ds.facades);
    }
    const fc = FACADE_COLORS[facade] || FACADE_COLORS.concrete;
    let base = hexOf(src.base, fc.base);
    let accent = hexOf(src.accent, fc.accent);
    let trim = hexOf(src.trim, fc.trim);
    let lit = hexOf(src.lit, ds.lit);
    /* 同 district 也拉开色差，但保持明快卡通明度与色温 */
    base = shade(mixHex(base, fc.base, 0.40), 0.90 + rng() * 0.16);
    accent = shade(mixHex(accent, fc.accent, 0.38), 0.92 + rng() * 0.14);
    trim = shade(mixHex(trim, fc.trim, 0.32), 0.96);
    lit = mixHex(lit, fc.lit, 0.28);
    if (b.districtKind === 'residential') lit = mixHex(lit, 0xffc882, 0.32);
    if (b.districtKind === 'downtown') lit = mixHex(lit, 0xd6e9ff, 0.22);
    if (facade === 'neon'){ accent = mixHex(accent, 0xff5f8a, 0.35); trim = mixHex(trim, 0x59e0c0, 0.3); }

    /* 四类建筑各用一套明快卡通色温：住宅暖杏砖色、商业珊瑚/薄荷撞色、工业蓝灰赭石、办公天青玻璃 */
    const fam = b.cat;
    if (fam === 'residential'){
      base = mixHex(base, 0xd68c67, 0.30);
      accent = mixHex(accent, 0xe38a5b, 0.32);
      trim = mixHex(trim, 0xf2dec0, 0.38);
      lit = mixHex(lit, 0xffcf91, 0.34);
    } else if (fam === 'shop'){
      base = mixHex(base, 0xc98276, 0.24);
      accent = mixHex(accent, (b.seed & 1) ? 0xff5f8a : 0x4ee3c0, 0.48);
      trim = mixHex(trim, 0xf5e0c4, 0.28);
      lit = mixHex(lit, 0xffd494, 0.34);
    } else if (fam === 'industrial'){
      base = mixHex(base, 0x7b8d99, 0.42);
      accent = mixHex(accent, 0xd68049, 0.52);
      trim = mixHex(trim, 0xc8d0d4, 0.46);
      lit = mixHex(lit, 0xffc982, 0.24);
    } else if (b.isHotel){
      base = mixHex(base, 0xd9c2a3, 0.32);
      accent = mixHex(accent, 0xffca6e, 0.44);
      trim = mixHex(trim, 0xf7e8ce, 0.36);
      lit = mixHex(lit, 0xffcc88, 0.32);
    } else if (fam === 'office'){
      base = mixHex(base, 0x6590b0, 0.34);
      accent = mixHex(accent, 0x6fd6ff, 0.34);
      trim = mixHex(trim, 0xe2eef7, 0.38);
      lit = mixHex(lit, 0xd6ebff, 0.34);
    } else if (fam === 'civic'){
      base = mixHex(base, 0xbec9be, 0.26);
      trim = mixHex(trim, 0xf2ecdc, 0.32);
      lit = mixHex(lit, 0xffe4b8, 0.22);
    }

    // 街区肌理只影响既有材质的顶点色，不生成额外的材质或纹理。
    const coastal = ['sail-north', 'sail-quay', 'waterfront', 'cape-strand'].includes(b.district);
    const shophouse = ['commercial', 'residential-west', 'cape-village'].includes(b.district);
    if (coastal && fam !== 'industrial'){
      base = mixHex(base, b.isHotel ? 0xb4aba0 : 0x9caeb2, 0.38);
      trim = mixHex(trim, 0xe1e4db, 0.52);
      accent = mixHex(accent, b.seed & 1 ? 0x286976 : 0x36526b, 0.72);
    } else if (shophouse && (fam === 'shop' || fam === 'residential')){
      base = mixHex(base, b.seed & 4 ? 0xc1ab88 : 0x9b7661, 0.42);
      trim = mixHex(trim, 0xe1d1ad, 0.58);
      accent = mixHex(accent, b.seed & 1 ? 0x226151 : 0x963f2e, 0.78);
    } else if (b.district === 'sail-city'){
      trim = mixHex(trim, 0xb2c9cf, 0.5);
      base = mixHex(base, 0x506b75, 0.3);
    }

    let roof = String(src.roof || '').toLowerCase();
    if (!ROOFS[roof]) roof = defaultRoof(b.kind, b.districtKind, b.floorCount, rng);
    /* 数据/地区冲突时优先地区气质：住宅与 downtown 不画锯齿厂房顶 */
    if (roof === 'saw' && (b.districtKind === 'downtown' || b.districtKind === 'residential' || b.districtKind === 'civic')){
      roof = b.districtKind === 'civic' ? 'flat' : 'setback';
    }
    if (roof === 'spire' && b.floorCount < 8) roof = 'flat';

    let win = String(src.window || '').toLowerCase();
    if (['grid', 'ribbon', 'punched'].indexOf(win) < 0) win = facade === 'glass' ? 'ribbon' : 'punched';
    /* 住宅用独立 punched 窗洞，避免整片玻璃带把住宅做成写字楼 */
    if (b.cat === 'residential' && win === 'ribbon') win = 'punched';

    let storefront = src.storefront;
    if (storefront == null){
      storefront = ['shop', 'mall', 'office', 'tower', 'hotel', 'civic', 'hospital'].indexOf(b.kind) >= 0;
    }
    const signText = String(src.signText || raw.name || raw.id || '').slice(0, 28);
    const signColor = hexOf(src.signColor, facade === 'neon' ? accent : lit);

    return {
      facade, base, accent, trim, lit,
      seed: num(src.seed, hashStr(b.id)),
      window: win,
      storefront: !!storefront,
      signText: signText || b.id,
      signColor,
      roof,
      landmark: !!raw.landmark
    };
  }

  return {kindCategory, normalizeStyle, districtKindOf};
})();
