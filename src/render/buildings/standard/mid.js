function facadeMid(state,options,geometry,materials,crowns,roofs){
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
    const parking=b.kind==='parking',factory=b.kind==='factory';
    // Preserve open storeys instead of wrapping the garage in the window atlas.
    if(!parking)for (const tier of b.tiers){
      const tb = polyBBox(tier.poly);
      // 只登记本次真实绘出的不透明体。停车楼不走此分支。
      if(!b.opaqueTier||tb.w*tb.d*(tier.y1-tier.y0)>b.opaqueVolume){
        b.opaqueVolume=tb.w*tb.d*(tier.y1-tier.y0);
        b.opaqueTier=new THREE.Box3(
          new THREE.Vector3(tb.x0+.067,tier.y0+.063,tb.z0+.067),
          new THREE.Vector3(tb.x1-.067,tier.y1-.063,tb.z1-.067));
      }
      const cx = (tb.x0 + tb.x1) * 0.5, cz = (tb.z0 + tb.z1) * 0.5;
      boxC(bucket, cx, (tier.y0 + tier.y1) * 0.5, cz,
        tb.w, tier.y1 - tier.y0, tb.d, tint, 1, 0, 'facade', b, shade(tint, 0.35));
    }
    const top = b.tiers[b.tiers.length - 1];
    const topBB = polyBBox(top.poly);
    // Suppress window UVs on roof furniture and bands. One neutral texel
    // region per atlas cell lets them stay in the existing facade draw.
    const cx=(topBB.x0+topBB.x1)*.5,cz=(topBB.z0+topBB.z1)*.5,Y=top.y1;
    const detail=(x,y,z,w,h,d,c,rot=0)=>boxC(bucket,x,y,z,w,h,d,c,1,rot,'plain');
    const stone=mixHex(tint,0xf5e4c2,.59),iron=0x486067;
    const garden=b.style.roof==='garden';
    const flatStart=bucket.n;
    if(parking){
      const {w,d,x0,z0}=topBB;
      const coreW=Math.min(3.8,w*.22),coreD=Math.min(3.8,d*.22);
      detail(x0+.4+coreW/2,Y/2,z0+.4+coreD/2,coreW,Y,coreD,tint);
      for(let f=0;f<b.floorCount;f++){
        const y=f*FLOOR1_Y;
        detail(cx,y-.11,cz,w-.11,.24,d-.11,iron);
        geometry.ringY(bucket,b.poly,y+.32,.6,.11,stone,1,f===0?b:null);
      }
      const nx=Math.max(2,Math.floor(w/5.2)),nz=Math.max(2,Math.floor(d/5.2));
      for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
        if(i&&j&&i<nx&&j<nz)continue;
        const x=x0+.35+(w-.7)*i/nx,z=z0+.35+(d-.7)*j/nz;
        const base=Math.hypot(x-b.front.x,z-b.front.z)<1.36?FLOOR1_Y:0;
        if(Y>base)detail(x,(Y+base)/2,z,.37,Y-base,.37,stone);
      }
      geometry.parkingPortal(b,1,detail);
    }
    for(const e of edgeList(top.poly)){
      detail(e.mx,Y+.263,e.mz,e.len+.12,.52,.19,stone,e.rot);
      detail(e.mx,Y+.545,e.mz,e.len+.22,.105,.31,b.kind==='house'?0xa45334:iron,e.rot);
    }
    for(const tier of b.tiers){
      for(const e of edgeList(tier.poly)){
        const n=tier.floor1-tier.floor0,step=n>8?3:1;
        for(let f=tier.floor0+step;f<=tier.floor1;f+=step){
          detail(e.mx+e.nx*.081,f*FLOOR1_Y-.117,e.mz+e.nz*.081,e.len+.13,.21,.212,stone,e.rot);
        }
      }
    }
    const rhythm=(b.seed>>>5)%4;
    if(b.raw.planningHall){
      PlanningArchitecture.draw(b,geometry,bucket,bucket,bucket);
    }else if(!parking&&!factory&&!b.raw.complex){
      for(const tier of b.tiers)for(const e of edgeList(tier.poly)){
        const h=tier.y1-tier.y0;
        if(e.len<5||h<5)continue;
        const count=Math.max(2,Math.round(e.len/(rhythm===2?4.1:7.2)));
        if(rhythm!==3)for(let j=0;j<=count;j++){
          const u=j/count,r=rhythm===1?.247:.147;
          const x=e.x0+e.dx*u,z=e.z0+e.dz*u,width=rhythm===0?.46:.215;
          // 立面竖条在首层门厅上方收口。不能让等分柱线穿过门扇或把手。
          const f=b.front;
          const atDoor=tier.floor0===0&&e.nx===b.entranceEdge.nx&&e.nz===b.entranceEdge.nz&&
            Math.hypot(x-f.x,z-f.z)<Math.max(1.08,f.width*.5)+width*.5;
          const bottom=atDoor?f.canopy+.08:tier.y0;
          if(tier.y1>bottom)detail(x+e.nx*r,(tier.y1+bottom)*.5,z+e.nz*r,
            width,tier.y1-bottom,.12+2*r,rhythm===2?iron:stone,e.rot);
        }
        if(rhythm===3||rhythm===1)
          detail(e.mx+e.nx*.23,tier.y1-.18,e.mz+e.nz*.23,e.len+.63,.35,.69,
            b.cat==='office'?0x366275:0xb97850,e.rot);
      }
    }
    const cap=garden?0x223717:b.generatedRoof?roofs.deckTone(b):
      mixHex(tint,[0x849495,0x93897b,0x718588,0x887c73][b.seed%4],.76);
    // 中档沿用外立面图集，底色亮于近景石材，单独压低屋面与设备的顶面反光。
    detail(cx,Y+.024,cz,topBB.w-.15,.044,topBB.d-.15,garden?cap:shade(cap,.29));
    // Reuse the same ridge pitch, atrium width and industrial equipment
    // anchors as the close roof. All of these stay in the facade bucket.
    const parts={metal:bucket,wall:bucket,glass:bucket};
    const feature=b.farCap;
    if(feature){
      // 楼冠、桅杆和灯环由中远景共用的实例组提交。
    }else if(b.raw.complex){
      const w=b.w-2*Math.max(3,Math.floor(b.w*.32)),d=b.d-2*Math.max(3,Math.floor(b.d*.32));
      detail(cx,Y+.32,cz,w+.7,.6,d+.7,0xb28c57);
      detail(cx,Y+.62,cz,w+.24,.2,d+.24,0x4c939b);
      for(let i=0;i<=w;i+=2)detail(cx-w*.5+i,Y+.76,cz,.095,.12,d+.22,iron);
      for(let j=0;j<=d;j+=2)detail(cx,Y+.76,cz-d*.5+j,w+.22,.12,.095,iron);
    }else if(b.style.roof==='saw'){
      crowns.addSawRoof(b,parts,top);
    }else if(factory){
      const z=topBB.z0+topBB.d*.28;
      for(const k of [.54,.81])crowns.addTank(parts,topBB.x0+topBB.w*k,Y+.1,z,
        Math.min(1,topBB.w*.11),2.56,0x98a39c,true);
      detail(cx,Y+1.33,z,topBB.w*.57,.21,.24,0xb48156);
    }else if(b.gardenDesign&&b.gardenDesign!=='cross'){
      roofs.gardens(b,top,parts);
    }else if(garden){
      roofs.groundCover(bucket,b,top,Y+.046,false);
      const path=0x966e4b;
      detail(cx,Y+.074,cz,topBB.w-1.3,.056,.82,path);
      const run=(topBB.d-2.12)/2;
      if(run>0)for(const sign of [-1,1])detail(cx,Y+.074,cz+sign*(run*.5+.41),.82,.056,run,path);
      for(const x of [-1,1])for(const z of [-1,1]){
        const u=topBB.w*.25,v=topBB.d*.25;
        if(u>2&&v>2){
          detail(cx+x*u,Y+.125,cz+z*(2*v-1.15),u*1.14,.212,.68,0x385e37);
          detail(cx+x*(2*u-.94),Y+.125,cz+z*v,.66,.208,v,0x50814c);
        }
        const tx=cx+x*(topBB.w/2-1),tz=cz+z*(topBB.d/2-1);
        detail(tx,Y+.44,tz,.64,.87,.64,0x875934);
        detail(tx,Y+1.07,tz,.16,1.21,.17,0x554634);
        cylY(bucket,tx,Y+1.36,tz,.542,.94,.66,0x3c7240,1,7);
        cylY(bucket,tx,Y+2.02,tz,.94,.39,.85,0x73a64b,1,7);
      }
    }else if(b.generatedRoof){
      // 远景批次沿用同一组设备位置，退台后按最上层尺寸排布。
      const {access,units,tank}=b.roofPreview=roofs.servicePreview(b,top,topBB);
      roofs.deckStrips(bucket,cx,Y+.064,cz,topBB.w,topBB.d,shade(cap,.39));
      roofs.courts(b,Y,parts);
      if(access?.face){
        const {x,z,face}=access;
        detail(x,Y+1.23,z,2.18,2.38,2.62,shade(tint,.55));
        detail(x,Y+2.48,z,2.4,.12,2.85,iron);
        detail(x,Y+1.09,z+face*1.326,1,2.09,.042,0x222e32);
        cylY(bucket,x,Y+2.54,z-face*.72,.18,.18,.45,iron,1,6);
      }else if(access)detail(access.x,Y+.163,access.z,1.12,.24,1.34,iron);
      if(tank){
        const {x,z,r,h,paint}=tank;
        detail(x,Y+1.11,z,r*2.25,.14,r*2.25,iron);
        for(const i of [-1,1])for(const j of [-1,1])
          detail(x+i*r*.74,Y+.53,z+j*r*.74,.169,1.06,.169,iron);
        cylY(bucket,x,Y+1.18,z,r,r,h,paint,1,10);
        for(const t of [.25,.75])cylY(bucket,x,Y+1.18+h*t,z,r*1.035,r*1.035,.088,0x394855,1,10);
        cylY(bucket,x,Y+1.18+h,z,r,.33*r,.6*r,0x616a69,1,10);
      }
      for(const {x,z,w,d,h} of units){
        detail(x,Y+.09+h*.5,z,w,h+.12,d,0x697575);
        detail(x,Y+h+.2,z,w*.79,.11,d*.79,0x27373d);
        cylY(bucket,x,Y+h+.255,z,.275,.275,.046,0x566466,1,6);
      }
    }
    if(factory){
      const saw=b.style.roof==='saw';
      const x=topBB.x0+topBB.w*(saw?.22:.24),z=topBB.z0+topBB.d*(saw?.25:.28);
      const h=10+b.seed%6;
      cylY(bucket,x,Y,z,.87,.64,h,0x9e7261,1,7);
      for(const y of [h-2.8,h-1.3])cylY(bucket,x,Y+y,z,.73,.71,.72,0xe6d8bc,1,7);
      cylY(bucket,x,Y+h,z,.75,.75,.29,0x313a3b,1,7);
    }
    if(b.cat==='residential'){
      const e=b.entranceEdge;
      const n=FacadeLayout.windowBays(b,e.len),pitch=(e.len-.36)/n;
      for(let f=1;f<Math.min(6,b.floorCount);f++)for(let i=0;i<n;i++){
        if(b.kind==='house'?f!==1||i!==Math.floor(n/2):n>=2&&i%3!==1)continue;
        const t=(.18+pitch*(i+.5))/e.len;
        const x=e.x0+t*e.dx,z=e.z0+t*e.dz;
        detail(x+e.nx*.398,3.2*f,z+e.nz*.398,1.89,.165,.84,stone,e.rot);
        detail(x+e.nx*.796,3.2*f+.51,z+e.nz*.796,1.89,.84,.068,iron,e.rot);
      }
    }
    if(!feature&&b.highrise&&!garden&&!factory&&!parking&&!b.raw.complex){
      detail(cx,Y+.91,cz,topBB.w*.28,1.82,topBB.d*.32,iron);
      detail(cx,Y+1.91,cz,topBB.w*.28+.29,.18,topBB.d*.32+.29,stone);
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

    // Rounded parts and borrowed roof pieces carry their own planar UVs.
    // Sample the non-emitting border for these too, avoiding tiny window grids on pipes.
    for(let i=flatStart;i<bucket.n;i++){
      bucket.uv[i*2]=.008;
      bucket.uv[i*2+1]=.997;
    }
    const g=buildingGeometry(bucket);
    const strip=FacadeLayout.windowProfile(b).strip;
    const variant=strip===3?3:strip===1?1:strip===2?2:(hashStr(b.id)>>>1)&3;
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
    mesh._tideBox=true;
    mesh.userData.buildingId = b.id;
    mesh.userData.buildingShell = true;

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
    b.lod1 = mesh;
    b.lod1Built = true;
    return mesh;
  }
  return {buildLOD1};
}
