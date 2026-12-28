const BuildingDoors = (() => {
  'use strict';
  /* 8 种建筑门型：按街区、功能与建筑 seed 确定性派生，外立面静态门与
     CITYGAME 动态门共用同一规格，远近切换和开关门无跳变。 */
  const DOOR_PALETTES = {
    glass_auto: [
      { frame: 0x29323b, leaf: 0x8fd4e4, accent: 0xc8b07a, glass: 0x8fd4e4, lamp: 0xffc478 },
      { frame: 0x62707b, leaf: 0x9ad9ea, accent: 0xd4dde3, glass: 0x9ad9ea, lamp: 0xd9f2ff },
      { frame: 0x7b6a4a, leaf: 0x9ed8d2, accent: 0xdfc082, glass: 0x9ed8d2, lamp: 0xffd592 },
      { frame: 0x263b4b, leaf: 0x84cde0, accent: 0xc4ccd2, glass: 0x84cde0, lamp: 0xc8ecff }
    ],
    hotel_brass: [
      { frame: 0xb89652, leaf: 0x4a2b20, accent: 0xd7b76e, glass: 0xf4dca8, lamp: 0xffd280 },
      { frame: 0xc4a664, leaf: 0x3a2923, accent: 0xe2c784, glass: 0xf0d69e, lamp: 0xffd98e },
      { frame: 0xb79654, leaf: 0x1f3e38, accent: 0xd8ba70, glass: 0xe8d9aa, lamp: 0xffd284 },
      { frame: 0xc09b58, leaf: 0x54252a, accent: 0xdfbe72, glass: 0xf5daa6, lamp: 0xffcf7e }
    ],
    wood_home: [
      { frame: 0x4d3423, leaf: 0x8b5a34, accent: 0xc9a864, glass: 0xf4d79e, lamp: 0xffcc7a },
      { frame: 0x422b1e, leaf: 0x784329, accent: 0xc6a35e, glass: 0xf2d198, lamp: 0xffc974 },
      { frame: 0x35473e, leaf: 0x4b7362, accent: 0xd0b87a, glass: 0xebe0bc, lamp: 0xffd996 },
      { frame: 0x364752, leaf: 0x4f6e80, accent: 0xc9b478, glass: 0xdfeaf0, lamp: 0xffd792 },
      { frame: 0x4d2a25, leaf: 0x8c4437, accent: 0xd2b36e, glass: 0xf4d59c, lamp: 0xffca78 },
      { frame: 0x473324, leaf: 0x9c825e, accent: 0xbf9f5c, glass: 0xf0ddb4, lamp: 0xffd488 }
    ],
    apt_security: [
      { frame: 0x2c343b, leaf: 0x404c55, accent: 0xc4ccd2, glass: 0x8cc2d4, lamp: 0xffe0a8 },
      { frame: 0x223c3b, leaf: 0x315654, accent: 0xc8d0cc, glass: 0x90cbd4, lamp: 0xffe2b0 },
      { frame: 0x3c322b, leaf: 0x56473d, accent: 0xcab384, glass: 0x9dc4cc, lamp: 0xffd998 },
      { frame: 0x34404a, leaf: 0x4a5966, accent: 0xd0d6db, glass: 0x94c9dc, lamp: 0xe6f2ff }
    ],
    qilou_lattice: [
      { frame: 0x3d2417, leaf: 0x623a23, accent: 0xcfa75e, glass: 0xf2d49a, lamp: 0xffc970 },
      { frame: 0x4b1f1b, leaf: 0x7c3129, accent: 0xd8b164, glass: 0xf6daa2, lamp: 0xffc46b },
      { frame: 0x20413f, leaf: 0x2f5e5a, accent: 0xcfb26e, glass: 0xeed8a8, lamp: 0xffd280 },
      { frame: 0x462b1a, leaf: 0x70462a, accent: 0xcda45b, glass: 0xf2d59c, lamp: 0xffcb74 }
    ],
    cafe_french: [
      { frame: 0x1e3242, leaf: 0x2b485e, accent: 0xd2b16b, glass: 0x9fd0de, lamp: 0xffd388 },
      { frame: 0x1e3f32, leaf: 0x2d5c49, accent: 0xd4b672, glass: 0xa4d4d0, lamp: 0xffd890 },
      { frame: 0x5c2c21, leaf: 0x914836, accent: 0xd8b874, glass: 0xebd4aa, lamp: 0xffcc7c },
      { frame: 0x6b6151, leaf: 0xb9ac94, accent: 0x423830, glass: 0xa6cfd9, lamp: 0xffd994 },
      { frame: 0x5b441d, leaf: 0x8e6a2e, accent: 0xe2c886, glass: 0xebd7aa, lamp: 0xffd482 },
      { frame: 0x2b3944, leaf: 0x425666, accent: 0xd0b476, glass: 0x9bcad9, lamp: 0xffd690 }
    ],
    shutter_roll: [
      { frame: 0x3b4248, leaf: 0x748089, accent: 0x2a3036, glass: 0x5a646c, lamp: 0xffbe62 },
      { frame: 0x33424c, leaf: 0x5a7280, accent: 0x243038, glass: 0x4a5e6a, lamp: 0xffc86e },
      { frame: 0x384640, leaf: 0x5d746c, accent: 0x283430, glass: 0x4c5e58, lamp: 0xffc468 },
      { frame: 0x4c453a, leaf: 0x857a66, accent: 0x363028, glass: 0x6b6252, lamp: 0xffcb74 }
    ],
    industrial_steel: [
      { frame: 0x2c3338, leaf: 0x4b5c4b, accent: 0xd8b03c, glass: 0x7e9ca6, lamp: 0xffb347 },
      { frame: 0x2a3036, leaf: 0x414d56, accent: 0xd8b03c, glass: 0x7a96a2, lamp: 0xffb84d },
      { frame: 0x3b2621, leaf: 0x7c3e32, accent: 0xdab442, glass: 0x889da6, lamp: 0xffb044 },
      { frame: 0x253542, leaf: 0x39556c, accent: 0xd8b440, glass: 0x82a2b2, lamp: 0xffbc54 }
    ]
  };
  const DOOR_MODES = {
    glass_auto: 'slide',
    hotel_brass: 'swing2',
    wood_home: 'swing1',
    apt_security: 'swing1',
    qilou_lattice: 'slide',
    cafe_french: 'swing2',
    shutter_roll: 'roller',
    industrial_steel: 'swing1'
  };
  const DOOR_CACHE = new WeakMap();
  function doorSpec(b){
    const cached=DOOR_CACHE.get(b);
    if(cached)return cached;
    const {id,kind,use,district,complex,marketShop:market,infill,landmark}=b;
    const h=CityMath.hashStr(id+':door');
    const isHotel=kind==='hotel'||use==='hotel'||use==='hospitality';

    let style = 'glass_auto';
    if (b.skyline || b.planningHall || b.policeStation || b.hospital || b.tvTower || b.museum || complex || kind === 'mall' || kind === 'hospital'){
      style = 'glass_auto';
    } else if (kind === 'factory' || use === 'logistics' || use === 'yard' || use === 'silo'){
      style = 'industrial_steel';
    } else if (kind === 'warehouse' || kind === 'parking' || use === 'annex' || use === 'port'){
      style = (kind === 'warehouse' && !infill && (h % 3 === 0)) ? 'industrial_steel' : 'shutter_roll';
    } else if (isHotel || use === 'cinema' || use === 'museum' || use === 'library' ||
               (landmark && (use === 'civic' || (h % 2 === 0)))){
      style = 'hotel_brass';
    } else if (kind === 'tower' || kind === 'office'){
      style = 'glass_auto';
    } else if (kind === 'apartment' || kind === 'school' || use === 'clinic' || (kind === 'civic' && !landmark)){
      style = 'apt_security';
    } else if (market){
      style = (h % 4 === 0) ? 'cafe_french' : 'qilou_lattice';
    } else if (district === 'oldtown'){
      style = (kind === 'shop' || (h % 4 === 0)) ? 'qilou_lattice' : 'wood_home';
    } else if (kind === 'house' || use === 'terrace'){
      style = (district === 'commercial' && infill && (h % 3 === 0)) ? 'qilou_lattice' :
              (district === 'residential-mid' && !infill && (h % 4 === 0)) ? 'apt_security' : 'wood_home';
    } else if (kind === 'shop' || use === 'restaurant' || use === 'retail' || use === 'shopfront'){
      if (district === 'industrial') style = 'shutter_roll';
      else if ((district === 'commercial' || district === 'waterfront') && infill && (h % 10) < 3) style = 'shutter_roll';
      else if ((district === 'commercial' || district === 'cape-village' || district === 'waterfront') &&
               (use === 'restaurant' || (h % 2 === 0))) style = 'qilou_lattice';
      else if ((district === 'downtown' || district === 'sail-city') && use !== 'restaurant' && (h % 3 === 0)) style = 'glass_auto';
      else style = 'cafe_french';
    }

    const list = DOOR_PALETTES[style];
    const pal = list[(h >>> 4) % list.length];
    const spec = {
      style,
      mode: DOOR_MODES[style],
      frame: pal.frame,
      leaf: pal.leaf,
      accent: pal.accent,
      glass: pal.glass,
      lamp: pal.lamp,
      seed: h
    };
    if(b.skyline)Object.assign(spec,{frame:0x203b44,leaf:0x467283,glass:0x467283,accent:0xb99468});
    if(b.hospital)Object.assign(spec,{frame:0x71959b,glass:0x98d1d6,accent:0x027e7e});
    if(b.planningHall)Object.assign(spec,{frame:0x183944,glass:0x72b3ba,accent:0xdda45b});
    if (complex) {
      spec.frame = 0x7b6a4a;
      spec.accent = 0xdfc082;
    }
    if(b.policeStation)Object.assign(spec,{frame:0x1c3344,glass:0xa1d9dc,accent:0x185ca1});
    DOOR_CACHE.set(b,spec);
    return spec;
  }

  function threshold(b){
    if(b.skyEntry){
      const {cx,cz,nx,nz}=b.skyEntry;
      return {id:b.id,x:Math.floor(cx-nx*.32),z:Math.floor(cz-nz*.32),
        cx:cx+nx*.39,cz:cz+nz*.39,nx,nz,main:true,half:1.5};
    }
    if(b.hospital)return {...(b.hospitalWest?HospitalPlan.outpatient:HospitalPlan.main)};
    if(b.policeStation)return {...PolicePlan.entry};
    if(b.museum)return {...MuseumPlan.gates[0]};
    const {dir,x,y}=b.entrance;
    const nx=(dir==='E')-(dir==='W'),nz=(dir==='S')-(dir==='N');
    const tx=nx>0?b.x1:nx<0?b.x0:x,tz=b.stadium?y-1:nz>0?b.y1:nz<0?b.y0:y;
    // The street address stays on the curb. The sliding door is recessed behind the glazing.
    const cx=tx+.5+nx*.5-(b.tvTower?.88:0),cz=tz+.5+nz*.5;
    if(b.planningHall)return {id:b.id,x:tx,z:tz,cx,cz,nx,nz,main:true,half:.88};
    return {id:b.id,x:tx,z:tz,cx,cz,nx,nz,main:true};
  }

  function mounting(b){
    const {cx,cz,nx,nz}=threshold(b);
    const inset=b.skyEntry?0:b.policeStation?.14:b.museum?0:(b.tvTower||b.hospital)?.02:(b.thin||b.infill||b.fringe||b.complex) ? .045:.157;
    return {px:cx+nx*inset,pz:cz+nz*inset,nx,nz};
  }
  return {doorSpec,threshold,mounting};
})();
