function facadeGalleries(state,options,geometry,panels,fronts){
  const {WIN_DARK, WIN_LOBBY_WARM, WIN_SHOP}=options;
  const {boxC, facadeQuad, ringY}=geometry;
  const {addSignBoard}=panels;
  const {addBladeSign}=fronts;
  const {hashStr} = CityMath;
  const {polyBBox, edgeList} = FacadeShape;
  const {windowBays} = FacadeLayout;
  const {pick} = FacadeSeed;
  function addParkingShell(b, W, M, N, S, rng){
    const bb = polyBBox(b.poly);
    const floors = b.floorCount;
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    /* 楼梯/电梯核心 */
    const coreW = Math.min(3.8, bb.w * 0.22), coreD = Math.min(3.8, bb.d * 0.22);
    const core=b.raw.core,shafts=core&&{stairs:core.stairs,elevator:core.elevator};
    if(shafts)LANDING3.layout(shafts);
    const coreHoles=shafts?verticalOpenings(shafts,true):[];
    // 梁、灯带和设备间也必须避开贯通楼板的井道。
    const member=(bucket,x,y,z,w,h,d,color,k)=>
      slabPanels3(x-w/2,z-d/2,x+w/2,z+d/2,coreHoles,(l,t,r,bot)=>
        boxC(bucket,(l+r)/2,y,(t+bot)/2,r-l,h,bot-t,color,k,0));
    member(W,bb.x0+coreW/2+.4,b.height/2,bb.z0+coreD/2+.4,coreW,b.height,coreD,b.style.base,1);
    for (let f = 0; f < floors; f++){
      const y = f * FLOOR1_Y;
      // Align the wearing surface with the same landing as the floor plan.
      if(f && coreHoles.length){
        slabPanels3(bb.x0+.12,bb.z0+.12,bb.x1-.12,bb.z1-.12,coreHoles,(l,t,r,bot)=>
          boxC(W,(l+r)*.5,y-.13,(t+bot)*.5,r-l,.28,bot-t,b.style.base,.74,0));
      }else{
        boxC(W,cx,y-.13,cz,bb.w-.24,.28,bb.d-.24,b.style.base,.74,0);
      }
      const ceiling=y+FLOOR1_Y;
      if(f===floors-1)boxC(W,cx,ceiling-.135,cz,bb.w-.24,.27,bb.d-.24,b.style.base,.76,0);
      ringY(W,b.poly,ceiling-.32,.30,.056,b.style.base,.79);
      ringY(M,b.poly,ceiling-.127,.064,.073,b.style.trim,.6);
      ringY(M,b.poly,y+.93,.065,.127,b.style.trim,.85,f===0?b:null);
      /* 每层低矮护墙 */
      ringY(M, b.poly, y + 0.32, 0.6, 0.11, b.style.trim, 0.62, f === 0 ? b : null);
      /* 柱网 */
      const nx = Math.max(2, Math.floor(bb.w / 5.2));
      const nz = Math.max(2, Math.floor(bb.d / 5.2));
      for (let ix = 0; ix <= nx; ix++){
        const x=bb.x0+.35+(bb.w-.7)*ix/nx;
        member(W,x,ceiling-.361,cz,.31,.19,bb.d-.26,b.style.trim,.63);
        if(ix>0&&ix<nx)member(N,x,ceiling-.48,cz,.13,.052,Math.min(3,bb.d*.55),0xffebb7,.78);
        for (let iz = 0; iz <= nz; iz++){
          if (ix !== 0 && ix !== nx && iz !== 0 && iz !== nz && (ix + iz) % 2) continue;
          const z = bb.z0 + 0.35 + (bb.d - 0.7) * iz / nz;
          if (f === 0 && Math.hypot(x - b.front.x, z - b.front.z) < 1.36) continue;
          if(coreHoles.some(([l,t,r,b])=>x+.175>l&&x-.175<r&&z+.175>t&&z-.175<b))continue;
          W.fittings.place(AtelierModels.model('flutedPier'),x,y+1.47,z,.32,2.94,.32);
          if(f<2){
            boxC(M,x,y+.53,z,.337,.81,.337,0x33424c,.82,0);
            for(const dy of [.29,.74])boxC(M,x,y+dy,z,.35,.116,.35,0xf4ae3f,1,0);
          }
        }
      }
      /* 楼层导向霓虹 */
      if (f === 0 || f === floors - 1){
        for (const e of edgeList(b.poly)){
          if (f === 0 && e.nx === b.entranceEdge.nx && e.nz === b.entranceEdge.nz) continue;
          facadeQuad(N, e.mx + e.nx * 0.16, y + 1.0, e.mz + e.nz * 0.16,
            e.nx, e.nz, e.len - 0.4, 0.07, null, b.style.accent, 1);
        }
      }
    }
    /* 地面入口 + 招牌 */
    const e = b.entranceEdge;
    if (e){
      const px = e.x0 + e.dx * b.entranceT, pz = e.z0 + e.dz * b.entranceT;
      geometry.parkingPortal(b,0,(x,y,z,w,h,d,c,rot,lamp)=>boxC(lamp?N:M,x,y,z,w,h,d,c,1,rot));
      boxC(M, px + e.nx * 0.7, 2.9, pz + e.nz * 0.7, 3.0, 0.14, 1.4, b.style.trim, 0.8, e.rot);
      addSignBoard(b, W, M, S, px + e.nx * 0.1, 3.75, pz + e.nz * 0.1,
        e.nx, e.nz, Math.min(e.len * 0.5, 6.5), 0.85, e.rot, 1);
    }
  }

  // 综合体的外壳与中庭共用真实层高。沿街橱窗夹着内退门厅，门上跨两层的
  // 黄铜雨棚、通高格栅和顶部天窗沿用建筑合批材质，远处仍能认出主入口。
  function retailGallery(b,W,M,WIN,N,S,G,rng){
    const edge=b.entranceEdge;
    const palettes=[[0x214745,0xcfaa6c,0x9ed7bb],[0x342a2c,0xddad7a,0xf28e73],
      [0x213344,0xc9ab79,0x75bcdb],[0x472936,0xe9b572,0xe5a9a2]];
    const [base,gold,accent]=palettes[hashStr(b.id)%palettes.length],H=b.height;
    W.opening(edge,b.front.left,1.28,1.94,2.56);
    for(const e of b.edges){
      const L=e.len,entry=e===edge,door=entry?(b.entranceT-.5)*L:0;
      const x=(u,r)=>e.mx+e.dx/L*u+e.nx*r,z=(u,r)=>e.mz+e.dz/L*u+e.nz*r;
      const bar=(B,u,r,y,w,d,h,c,k=1)=>boxC(B,x(u,r),y,z(u,r),w,h,d,c,k,e.rot);
      const windowBay=(u,r,y,w,h,cell,lit)=>{
        const uv=state.win.uv(cell);
        W.opening(e,L/2+u,y,w,h);
        facadeQuad(WIN,x(u,r-.13),y,z(u,r-.13),e.nx,e.nz,w,h,null,lit,1,uv.u0,uv.v0,uv.u1,uv.v1);
      };
      for(const [a,c] of entry?[[-L/2,door-.98],[door+.98,L/2]]:[[-L/2,L/2]]){
        const len=c-a,n=Math.max(1,Math.round(len/2.36));
        for(let j=0;j<n;j++){
          const u=a+len*(j+.5)/n;
          windowBay(u,.018,1.41,len/n-.123,2.42,pick(rng,WIN_SHOP),0xffdaa0);
          bar(M,u+len/n*.5,.07,1.35,.094,.17,2.7,gold);
          bar(W,u,.03,.18,len/n,.16,.23,0x46423f);
          bar(N,u,.092,2.57,len/n-.18,.092,.045,0xffdea4);
          if(j%2===0)bar(M,u,.048,1.34,.042,.06,2.47,0x684c36);
        }
      }
      const can=entry?1.75:.63;
      bar(W,0,can*.42,2.84,L+.20,can+.25,.30,base);
      bar(M,0,can*.86,2.94,L+.18,.135,.26,gold);
      bar(N,0,can*.87,2.79,L+.15,.17,.071,0xffd48b);
      (N.diffusers??=[]).push([x(0,can*.87),2.735,z(0,can*.87),e.dx*(L+.15)/L,e.dz*(L+.15)/L,.94]);
      if(entry){
        bar(M,door,-.28,.083,1.95,1.6,.13,0x9f8a73);
        for(const k of [-1,1]){
          bar(M,door+k*.995,-.395,1.37,.093,1.07,2.73,gold);
          bar(N,door+k*1.04,.164,1.45,.044,.044,2.42,0xffd894);
          for(let j=0;j<3;j++)bar(M,door+k*(1.38+j*.26),.155,4.85,.115,.34,3.71,gold);
        }
        for(let j=-3;j<=3;j++)bar(N,door+j*.48,.79,2.673,.049,1.28,.026,0xffedc0);
        addSignBoard(b,W,M,S,x(door,.41),3.855,z(door,.41),e.nx,e.nz,
          Math.min(6.5,L*.72),.90,e.rot,1);
        if(b.vsignSlot)addBladeSign(b,W,M,N,S,e,L*.405,4.4,Math.min(6.6,H*.5));
      }
      const spans=windowBays(b,L);
      for(let j=1;j<b.floorCount;j++){
        const y=j*FLOOR1_Y;
        const fin=j===b.floorCount-1;
        for(let k=0;k<spans;k++){
          const u=L*((k+.5)/spans-.5),lit=(k+j+b.seed)%5!==0;
          windowBay(u,.033,y+1.41,L/spans-.11,2.37,
            pick(rng,lit?(j===1?WIN_SHOP:WIN_LOBBY_WARM):WIN_DARK),lit?0xffd4a6:0x798fa2);
          bar(M,u+L/spans/2,.103,y+1.53,.068,.19,3.12,gold,.93);
          bar(M,u,.07,y+1.78,L/spans-.05,.098,.062,base);
        }
        bar(W,0,.112,y+2.94,L+.398,.378,.57,fin?gold:base);
        bar(N,0,.30,y+2.7,L+.418,.061,fin ? .108 : .046,j%2?accent:0xffd380);
      }
      for(const side of [-1,1]){
        for(let i=0;i<4;i++){
          const u=side*(L/2-.12-i*.24);
          bar(M,u,.204,H*.5+1.57,.104,.42,H-3.04,gold,.96);
        }
        bar(N,side*(L/2-.12),.438,H*.5+1.56,.047,.055,H-3.16,accent);
      }
      bar(W,0,.042,H+.26,L+.26,.264,.58,0x544b3f);
      bar(N,0,.18,H+.49,L+.35,.125,.063,0xffdf9b);
    }
    const w=b.w-2*Math.max(3,Math.floor(b.w*.32)),d=b.d-2*Math.max(3,Math.floor(b.d*.32));
    // A hollow curb leaves the central atrium open under the skylight.
    for(const s of [-1,1]){
      boxC(M,b.cx+s*(w*.5+.13),H+.18,b.cz,.42,.36,d+.68,gold,.91,0);
      boxC(M,b.cx,H+.18,b.cz+s*(d*.5+.13),w-.16,.36,.42,gold,.91,0);
    }
    boxC(G,b.cx,H+.51,b.cz,w+.23,.41,d+.23,0x8fcbc6,1,0);
    for(let i=0;i<=w;i++)
      boxC(M,b.cx-w/2+i,H+.73,b.cz,.085,.098,d+.3,base,1,0);
    for(let i=0;i<=d;i++)
      boxC(M,b.cx,H+.74,b.cz-d/2+i,w+.35,.09,.085,base,1,0);
  }
  function planningGallery(b,W,M,G,N,S){
    PlanningArchitecture.draw(b,geometry,W,M,N,{panels,glass:G,sign:S});
  }
  return {addParkingShell, retailGallery, planningGallery};
}
