function facadeGlazing(state,options,geometry){
  const {TAU, WIN_DARK, WIN_LIT_COOL, WIN_LIT_WARM, WIN_RIBBON_DARK, WIN_RIBBON_LIT}=options;
  const {boxC, col3, facadeQuad}=geometry;
  const {shade} = ColorHex;
  const {edgeList} = FacadeShape;
  const {windowBays} = FacadeLayout;
  const {rngFor, pick} = FacadeSeed;
  function isCoolBuilding(b){
    if (b.isHotel) return false;
    if (b.kind === 'office' || b.kind === 'tower') return (b.seed & 3) === 0;
    if (b.districtKind === 'downtown') return (b.seed & 1) === 0;
    return false;
  }

  function addOneWindow(bucket, cx, cy, cz, nx, nz, w, h, cell, tintHex, tintK){
    const uv = state.win.uv(cell);
    facadeQuad(bucket, cx, cy, cz, nx, nz, w, h, null, tintHex, tintK, uv.u0, uv.v0, uv.u1, uv.v1);
  }

  // 阳台和落地窗取同一开间。东西向立面也按边方向量距，退台后重新排布。
  function hasBalcony(b, floor, bay, bays){
    if (floor < 1 || b.cat !== 'residential') return false;
    if (b.kind === 'house') return floor === 1 && bay === Math.floor(bays / 2);
    return bay % 3 === 1 || (bays < 2 && bay === 0);
  }

  // 复用正式图纸的家具和隔墙。相邻开间优先落入对应的房间类型，
  // 无视线或没有图纸的楼层仍沿用原种子，不预生成整栋楼。
  const themes={sofa:0,armchair:0,tv:0,diningtable:1,table:1,fridge:1,stove:1,
    desk:2,workstation:2,bookshelf:2,bed:3,doublebed:3,wardrobe:3};
  const rooms={bedroom:3,guest:3,study:2,kitchen:1,dining:1,living:0};
  function roomAt(plan,x,z){
    const u=x-plan.x0,v=z-plan.y0;
    return plan._featureRooms?.find(r=>rooms[r.kind]!=null&&u>=r.x&&v>=r.y&&u<r.x+r.w&&v<r.y+r.h);
  }
  function windowTheme(plan,x,z,room){
    // 同一间卧室可能有书架，书房也可能有沙发，先认房型，再按可见家具细分开放区域。
    if(room&&room.kind!=='living')return rooms[room.kind];
    let nearest=36,theme;
    for(const o of plan.objs){
      const type=themes[o.kind];
      if(type==null)continue;
      const dx=o.x+o.w*.5-x,dz=o.y+o.h*.5-z,d=dx*dx+dz*dz;
      if(d>=nearest)continue;
      const steps=Math.ceil(Math.sqrt(d)*2);
      let blocked=false;
      for(let j=1;j<steps;j++){
        const u=Math.floor(x+dx*j/steps)-plan.x0,v=Math.floor(z+dz*j/steps)-plan.y0;
        if(plan.grid[v]?.[u]==='#'){blocked=true;break;}
      }
      if(!blocked){nearest=d;theme=type;}
    }
    return theme??rooms[room?.kind];
  }
  function addFacadeWindows(b, bucket, wallBucket, tier, rng, metalBucket){
    const glass = b.style.facade === 'glass', metal = b.style.facade === 'metal';
    const ribbon = b.style.window === 'ribbon', grid = b.style.window === 'grid';
    const cool = isCoolBuilding(b), industrial = b.front.dock;
    const winH = industrial ? 0.94 : ribbon ? (glass ? 2.18 : 1.86) : grid ? 1.78 : 1.5;
    // 工业高侧窗保留整面工作墙，住宅窗台离本层地板约 0.9 m。
    const sill = industrial ? 1.85 : ribbon ? 0.58 : grid ? 0.81 : 0.94;
    for (const e of edgeList(tier.poly)){
      if (e.len < 1.6) continue;
      const entry = Math.abs(e.nx - b.entranceEdge.nx) < 0.01 && Math.abs(e.nz - b.entranceEdge.nz) < 0.01;
      const front = entry && tier.floor0 === 0;
      const ownGlazing = front && (b.front.shop || b.front.lobby || industrial);
      const first = ownGlazing ? b.lobbyH : tier.floor0;
      const bays = windowBays(b, e.len), step = (e.len - 0.36) / bays;
      const winW = ribbon ? step - 0.09 : grid ? Math.min(step * 0.74, 1.74) : Math.min(step * 0.61, 1.58);
      const x = u => e.x0 + e.dx * (u / e.len), z = u => e.z0 + e.dz * (u / e.len);
      const detail = (u, y, d, w, h, col, k) => facadeQuad(wallBucket,
        x(u) + e.nx * d, y, z(u) + e.nz * d, e.nx, e.nz, w, h, null, col, k);

      // 带侧壁的竖梃。比完整盒体少一个背面和两个小端盖，玻璃幕墙贯通整段退台。
      const mullion=(u,y,width,height,depth,col,k)=>{
        detail(u,y,depth,width,height,col,k);
        const span=depth;
        for(const s of [-1,1]){
          const t=u+s*width*.5;
          facadeQuad(wallBucket,x(t)+e.nx*span*.5,y,z(t)+e.nz*span*.5,
            s*e.dx/e.len,s*e.dz/e.len,span,height,null,col,k*.73);
        }
      };
      // 壁柱在入口层起于楣梁上方。
      const bottom = front ? (ownGlazing ? first * FLOOR1_Y : 3.1) : tier.y0;
      const ribs = metal ? Math.min(26, Math.round(e.len / 0.84)) : bays;
      if (tier.y1 - bottom > 0.18){
        const increment = metal || glass || grid || ribbon ? 1 : 2;
        for (let i = 0; i <= ribs; i += increment){
          const u = 0.18 + (e.len - 0.36) * i / ribs;
          const mid=(bottom+tier.y1)*.5,height=tier.y1-bottom-.08;
          if(glass || ribbon)mullion(u,mid,.071,height,.146,b.style.trim,.64);
          else detail(u,mid,.04,metal?.042:increment===2?.16:.068,height,
            metal?b.style.accent:b.style.trim,.48);
        }
      }
      const darkTrim = shade(b.style.base, 0.54);
      const below=[];
      for (let f = first; f < tier.floor1; f++){
        const y = f * FLOOR1_Y;
        if (f > 0){
          detail(e.len / 2, y + 0.06, 0.035, e.len - 0.16, glass ? 0.34 : 0.075,
            glass ? darkTrim : b.style.trim, glass ? 0.88 : 0.46);
          if (glass || f % 5 === 0)
            detail(e.len / 2, y + 0.26, 0.042, e.len - 0.12, 0.054, b.style.accent, 0.58);
        }
        const level=f+(b.raw.streetLevel||0);
        const plan=b.cat==='residential'&&!ribbon&&b.raw.floors?.[level]&&b.raw.floors[level].program!=='roof' ?
          FloorPlans.generate(b.raw,level):null;
        // 记录外窗的实际洞口。近看时同层所有窗借用同一套室内实例。
        const row=(b.cat==='residential'||b.cat==='office'||b.isHotel)&&b.raw.floors?.[level]&&
          !b.raw.floors[level].mezzanine&&b.raw.floors[level].program!=='roof'?
          {edge:e,level,base:y,panes:[]}:null;
        const litFlags = Array.from({length:bays}, () => rng() < b.litRatio);
        if (bays > 1 && litFlags.every(v => v === litFlags[0]))
          litFlags[Math.floor(rng() * bays)] = !litFlags[0];
        let lastCell=-1;
        for (let i = 0; i < bays; i++){
          const u = 0.18 + step * (i + 0.5);
          // 住宅门牌和信箱、公共建筑门柱各自留实墙，避免窗框穿门。
          if (front && f === 0 && Math.abs(u - b.front.left) < (b.front.civic ? 2.06 : 1.76) + winW / 2) continue;
          const balcony = entry && hasBalcony(b, f, i, bays);
          const h = balcony ? 2.28 : winH, w = balcony ? Math.min(1.68, step - 0.3) : winW;
          const wy = y + (balcony ? 0.13 : sill) + h * 0.5;
          const depth=plan?.meta.thinWalls ? .32 : 1.15;
          const wx=x(u)-e.nx*depth,wz=z(u)-e.nz*depth;
          const room=plan&&roomAt(plan,wx,wz);
          const theme=plan?windowTheme(plan,wx,wz,room):undefined;
          // 以楼层及房间定位，转角两边和多个开间的主灯共用开关。
          const key=room&&CityMath.hashStr(plan.seed+':room:'+room.x+':'+room.y);
          const lit=room?(key>>>0)/4294967296<b.litRatio:litFlags[i];
          const useCool=cool&&rng()<.55;
          const business=b.cat==='office'||industrial;
          const cells=business?(lit?WIN_RIBBON_LIT:WIN_RIBBON_DARK):lit ? (useCool ? (ribbon ? WIN_RIBBON_LIT : WIN_LIT_COOL) : WIN_LIT_WARM) :
            (ribbon ? WIN_RIBBON_DARK : WIN_DARK);
          const tint = lit ? (useCool ? 0xe8f6ff : 0xffe8c8) : (glass ? 0x9fb4c4 : 0xb0b6b2);
          const k = lit ? 0.96 + rng() * 0.06 : 0.55 + rng() * 0.18;

          // One pane defines the aperture for both parallax layers.
          wallBucket.opening(e,u,wy,w,h);
          const start = bucket.n;
          // 沿用每个开间一次抽样，避免后续楼层和屋面设备随窗景变化。
          let cell=pick(rng,cells);
          const offset=cells.indexOf(cell);
          let best=Infinity;
          for(let j=0;j<cells.length;j++){
            const candidate=cells[(offset+j)%cells.length],layout=windowLayout(candidate);
            const cost=(theme!=null&&theme!==layout?16:0)+(candidate===lastCell?5:0)+
              (candidate===below[i]?4:0)+(lastCell>=0&&layout===windowLayout(lastCell)?2:0);
            if(cost<best){best=cost;cell=candidate;}
            if(!cost)break;
          }
          below[i]=lastCell=cell;
          if(row){
            if(!row.panes.length)(b.windowRows??=[]).push(row);
            row.panes.push({cx:x(u),cz:z(u),cy:wy,w,h,lit,base:y,nx:e.nx,nz:e.nz,office:business,
              pattern:(key??CityMath.hashStr(b.seed+':'+f+':'+i+':'+e.rot))>>>0});
          }
          addOneWindow(bucket, x(u) - e.nx * 0.112, wy, z(u) - e.nz * 0.112,
            e.nx, e.nz, w, h, cell, tint, k);
          // 保持闪烁和后续屋顶配件的种子序列。住宅灯光由房间统一控制。
          if (litFlags[i]){
            if (!b.flickers.length && b.floorCount > 1 && rng() < 0.045){
              b.flickers.push({
                start, steady:!!room, base:col3(tint, k), phase:rng() * TAU, speed:0.7 + rng() * 1.6,
                on:true, timer:0.2 + rng() * 1.2,
                rng:rngFor((b.seed ^ (i * 977 + f * 131)) >>> 0), mesh:null, attr:null
              });
            }
          }
          if (ribbon && !balcony) continue;
          if(!balcony&&b.cat==='residential'&&f<5){
            const yaw=Math.atan2(e.nx,e.nz);
            const accent=CityMath.hashStr(b.id+':sill:'+f+':'+i+':'+e.nx+':'+e.nz)%7;
            if(step-w>.78&&accent!==2&&((b.seed>>>6)%3!==1||f===1)){
              const a=Math.min(.39,(step-w-.22)*.47);
              for(const s of [-1,1]){
                const p=u+s*(w*.54+.51*a);
                wallBucket.fittings.place(AtelierModels.model('shutter'),x(p)+e.nx*.083,wy,z(p)+e.nz*.083,
                  a,h,1,yaw+s*.089);
              }
            }
            if(accent===1||accent===4)
              wallBucket.fittings.place(AtelierModels.model('windowGarden'),x(u)+e.nx*.055,wy-h*.5-.165,
                z(u)+e.nz*.055,w*.79,1,1,yaw);
          }
          if(!glass&&!balcony&&!industrial&&f<3){
            wallBucket.fittings.place(AtelierModels.model('sash'),x(u)+e.nx*.013,wy,z(u)+e.nz*.013,
              w,h,1,Math.atan2(e.nx,e.nz));
            continue;
          }
          facadeQuad(metalBucket,x(u)+e.nx*.062,wy,z(u)+e.nz*.062,
            e.nx,e.nz,.05,h,null,b.style.trim,.55);
          if (grid && !balcony && f < 9) detail(u, wy + h * 0.19, 0.064, w, 0.05, b.style.trim, 0.58);
          if (glass || balcony) continue;
          if (f < 3){
            boxC(wallBucket, x(u) + e.nx * 0.095, wy - h * 0.5 - 0.058, z(u) + e.nz * 0.095,
              w + 0.22, 0.095, 0.205, b.style.trim, 0.82, e.rot);
          } else {
            detail(u, wy - h * 0.5 - 0.058, 0.06, w + 0.22, 0.095, b.style.trim, 0.8);
          }
        }
      }
    }
  }

  /* 雨棚：斜面 + 前檐 + 底面，合并进 wall bucket */
  return {addFacadeWindows, hasBalcony};
}
