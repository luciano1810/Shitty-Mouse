// 屋顶装配、街区合批和远景实例共用同一功能优先级。这里不消耗设备随机序列。
function skylineFeature(b){
  if(b.raw.complex||b.kind==='parking')return null;
  if(b.wantHelipad)return 'helipad';
  if(['garden','saw','tank'].includes(b.style.roof)||b.kind==='factory')return null;
  if((b.landmark&&b.highrise&&b.floorCount>=8)||b.use==='observation')return 'landmark';
  if(b.style.roof==='spire')return 'spire';
  if(b.isHotel)return 'hotel';
  return b.highrise&&b.cat==='office'?'office':null;
}

// 保留每种种子造型的最高一栋，其余办公塔楼优先补齐本城缺少的造型。
function assignOfficeCrowns(buildings){
  const towers=buildings.filter(b=>skylineFeature(b)==='office').sort((a,b)=>b.height-a.height||a.id.localeCompare(b.id));
  const missing=new Set([0,1,2,3]),spare=[];
  for(const b of towers){
    b.crownDesign=(b.seed>>>5)%4;
    if(!missing.delete(b.crownDesign))spare.push(b);
  }
  for(const design of missing){
    if(!spare.length)break;
    spare.pop().crownDesign=design;
  }
}

const observationSteps=[[1,2.8],[.76,2.4],[.54,2.1],[.34,1.8]];
// 外壳、屋面实物和地平线共用相同的立杆标高。独立种子避免依赖装配顺序。
function roofMast(b,kind){
  if(kind==='office')return {base:.2,h:7+9*((b.seed>>>8)&65535)/65536,color:b.landmark?0xff3b2f:0xff6a3a};
  if(kind==='spire')return {base:2.7,h:Math.min(38,12+b.height*.17),color:0xff6a3a};
  if(kind==='landmark')return {base:.05+observationSteps.reduce((s,q)=>s+q[1],0),
    h:Math.min(24,6+Math.max(0,b.floorCount-14)*.35),color:0xff3b2f};
}
function lanternShell(cylY,R,kind,x,y,z,r,trim){
  if(kind==='hotel'){
    cylY(R.glass,x,y+.1,z,r,r*8/15,2.6,0xffe2b0,.9,8);
    cylY(R.metal,x,y+2.7,z,r*.6,.05,1.2,0xc8a46a,1,8);
  }else{
    cylY(R.glass,x,y+.12,z,r,r*.62,2.2,0x3f5d6a,.8,8);
    cylY(R.metal,x,y+2.2,z,r*.66,r*.48,.5,trim,.75,8);
  }
}
function crownBands(b,kind,put){
  const top=b.tiers.at(-1),bb=FacadeShape.polyBBox(top.poly),y=top.y1;
  const cx=(bb.x0+bb.x1)/2,cz=(bb.z0+bb.z1)/2;
  const color=b.style.signColor;
  if(kind==='hotel'){
    for(const e of FacadeShape.edgeList(top.poly)){
      for(let r=0;r<2;r++){
        const grow=.28+r*.16;
        put(e.mx+e.nx*grow,y+.35+r*1.15,e.mz+e.nz*grow,e.len+.4,.12,.16,r?0xffb45e:0xffd9a0,e.rot);
      }
    }
    put(cx,y+4,cz,.18,.18,.18,0xffd27a);
  }else if(kind==='office'){
    const w=bb.w*.72,d=bb.d*.72;
    for(const h of [.8,3.4])for(const s of [-1,1]){
      put(cx,y+h,cz+s*d*.5,w,.17,.16,color);
      put(cx+s*w*.5,y+h,cz,.16,.17,d,color);
    }
    if(b.landmark||b.floorCount>=24)for(const e of FacadeShape.edgeList(top.poly))
      put(e.mx+e.nx*.2,y-1.3,e.mz+e.nz*.2,e.len,.12,.14,0xbfe6ff,e.rot);
  }else if(kind==='landmark'){
    let base=y;
    for(const [scale,h] of observationSteps){
      const w=Math.max(.9,Math.min(bb.w,bb.d)*.84*scale);
      for(const [sx,sz] of [[0,1],[0,-1],[1,0],[-1,0]]){
        const x=cx+sx*(w*.5+.05),z=cz+sz*(w*.5+.05);
        put(x,base+h-.07,z,sx?.12:w+.16,.11,sz?.12:w+.16,color);
        put(x,base+.12,z,sx?.1:w+.12,.08,sz?.1:w+.12,ColorHex.warmWhite(color,.35));
      }
      base+=h;
    }
  }
}
function crownSilhouette(b,kind,put,near=false){
  const top=b.tiers[b.tiers.length-1],bb=FacadeShape.polyBBox(top.poly);
  const cx=(bb.x0+bb.x1)/2,cz=(bb.z0+bb.z1)/2,span=Math.min(bb.w,bb.d);
  const piece=(y,w,h,d,c,x=0,z=0)=>put(cx+x,top.y1+y+h/2,cz+z,w,h,d,c);
  if(kind==='landmark'){
    let y=0;
    for(const [i,[scale,h]] of observationSteps.entries()){
      const width=Math.max(.9,span*.84*scale);
      piece(y,width,h,width,i%2?ColorHex.shade(b.style.base,.9):b.style.base);
      y+=h;
    }
  }else if(kind==='office'){
    const w=bb.w*.72,d=bb.d*.72,design=b.crownDesign??((b.seed>>>5)%4);
    const steel=[0x376075,0x526456,0x475262,0x77584a][design];
    for(const s of [-1,1])for(const t of [-1,1])piece(0,.16,4.2,.16,0x4d555c,s*w*.5,t*d*.5);
    piece(3.76,w+.34,.44,d+.34,steel);
    function screen(x,z,width,depth,h,tint){
      piece(4.2,width,h,depth,tint,x,z);
      // 检修塔上缘包板收口。近视点可见逐片通风百叶，所有轮廓仍共用一套尺寸。
      piece(4.2+h,width+.14,.093,depth+.14,0x91a6a6,x,z);
      if(!near)return;
      for(const s of [-1,1]){
        const n=Math.min(5,Math.max(2,Math.round(h/.38)));
        for(let j=0;j<n;j++){
          const y=4.2+(j+.5)*h/n;
          piece(y,width*.84,.074,.058,0x253941,x,z+s*depth*.5);
          piece(y,.058,.074,depth*.84,0x253941,x+s*width*.5,z);
        }
      }
    }
    if(design===0){
      screen(0,0,w*.81,d*.81,1.07,0x66909b);
      piece(5.363,w*.86,.132,d*.86,0xc2d4d2);
    }else if(design===1){
      for(const s of [-1,1])screen(s*w*.34,0,w*.22,d*.89,2.27,steel);
    }else if(design===2){
      for(let i=0;i<3;i++){
        const span=w*(.81-i*.21),depth=d*(.87-i*.18);
        piece(4.2+i*.87,span,.87,depth,i===1?0x82afb8:steel);
        if(near&&i===1)for(const s of [-1,1])for(let j=-3;j<=3;j++){
          piece(5.07,.074,.87,.09,steel,j*span*.133,s*depth*.5);
          piece(5.07,.09,.87,.074,steel,s*span*.5,j*depth*.133);
        }
      }
    }else{
      for(const s of [-1,1])screen(0,s*d*.29,w*.96,d*.32,s<0?.76:2.15,steel);
    }
    if(near)for(const s of [-1,1]){
      for(const y of [2.63,2.91,3.19,3.59]){
        piece(y,w,.093,.19,steel,0,s*d*.5);
        piece(y,.19,.093,d,steel,s*w*.5);
      }
      for(const t of [-.25,0,.25]){
        piece(2.61,.068,1.15,.23,0xbcbbab,w*t,s*d*.5);
        piece(2.61,.23,1.15,.068,0xbcbbab,s*w*.5,d*t);
      }
    }
  }
}

function facadeCrowns(geometry,panels,equipment){
  const {boxC, cylY, facadeQuad}=geometry;
  const {addSignPanel}=panels;
  const {addAntenna}=equipment;
  const {clamp} = CityMath;
  const {shade} = ColorHex;
  const {polyBBox, edgeList, edgeForDir} = FacadeShape;
  function addTank(R, cx, y, cz, r, h, hex, domed){
    if(R.site)RoofPlan.item(R.site,'tank',cx,cz,r*2,r*2,y+h+(domed?r*.55:.18));
    cylY(R.metal, cx, y, cz, r, r, h, hex, 1, 12);
    cylY(R.metal, cx, y + h, cz, r * 1.03, r * 0.92, 0.18, shade(hex, 0.7), 1, 12);
    if (domed) cylY(R.metal, cx, y + h, cz, r * 0.98, 0.02, r * 0.55, shade(hex, 0.9), 1, 10);
    /* 梯子/箍带 */
    for (let i = 1; i < 4; i++){
      cylY(R.metal, cx, y + h * i / 4, cz, r * 1.02, r * 1.02, 0.06, 0x4a5055, 1, 12);
    }
    boxC(R.metal, cx + r + 0.08, y + h * 0.5, cz, 0.08, h * 0.9, 0.08, 0x3a3e42, 1, 0);
  }

  function addSawRoof(b, R, top, rng){
    const bb = polyBBox(top.poly);
    const y = top.y1;
    const alongX = bb.w >= bb.d;
    const n = clamp(Math.floor((alongX ? bb.d : bb.w) / 3.2), 2, 8);
    const seg = (alongX ? bb.d : bb.w) / n;
    for (let i = 0; i < n; i++){
      const a = (alongX ? bb.z0 : bb.x0) + i * seg;
      const c = a + seg;
      const high = y + 1.45;
      const low = y + 0.1;
      if (alongX){
        /* 斜面：从低边 a 到高边 c */
        const nx = 0, nz = -0.82, ny = 0.57;
        R.wall.quad(
          bb.x0, low, a, bb.x0, high, c, bb.x1, high, c, bb.x1, low, a,
          0, 0, 1, 1, 0.34, 0.36, 0.36, nx, ny, nz
        );
        /* 北向采光玻璃 */
        R.glass.quad(
          bb.x0, low, c, bb.x1, low, c, bb.x1, high, c, bb.x0, high, c,
          0, 0, 1, 1, 0.36, 0.55, 0.62, 0, 0, 1
        );
        boxC(R.metal, (bb.x0 + bb.x1) * 0.5, high, c, bb.w, 0.12, 0.18, 0x4a5054, 1, 0);
      } else {
        const nx = -0.82, nz = 0, ny = 0.57;
        R.wall.quad(
          a, low, bb.z0, a, low, bb.z1, c, high, bb.z1, c, high, bb.z0,
          0, 0, 1, 1, 0.34, 0.36, 0.36, nx, ny, nz
        );
        R.glass.quad(
          c, low, bb.z0, c, high, bb.z0, c, high, bb.z1, c, low, bb.z1,
          0, 0, 1, 1, 0.36, 0.55, 0.62, 1, 0, 0
        );
        boxC(R.metal, c, high, (bb.z0 + bb.z1) * 0.5, 0.18, 0.12, bb.d, 0x4a5054, 1, 0);
      }
    }
    /* 屋脊梁 */
    boxC(R.metal, (bb.x0 + bb.x1) * 0.5, y + 1.62, (bb.z0 + bb.z1) * 0.5,
      alongX ? bb.w : 0.2, 0.16, alongX ? 0.2 : bb.d, 0x3d4246, 1, 0);
  }

  function addRooftopSign(b, R, top){
    if (!b.signSlot) return;
    const e = edgeForDir(edgeList(top.poly), b.entrance.dir);
    if (!e) return;
    const boardW = Math.min(e.len * 0.68, 7.8);
    const boardH = Math.max(0.56, boardW / 8);
    const cx = e.mx - e.nx * 1.0;
    const cz = e.mz - e.nz * 1.0;
    const baseY = top.y1;
    /* 支撑柱 */
    for (const s of [-1, 1]){
      const ox = cx + (e.dx / Math.max(0.001, e.len)) * s * boardW * 0.34;
      const oz = cz + (e.dz / Math.max(0.001, e.len)) * s * boardW * 0.34;
      boxC(R.metal, ox, baseY + (boardH + 1.4) * 0.5, oz, 0.16, boardH + 1.4, 0.16, 0x4a5056, 1, e.rot);
    }
    const cy = baseY + 1.4 + boardH * 0.5;
    boxC(R.wall, cx + e.nx * 0.02, cy, cz + e.nz * 0.02, boardW + 0.3, boardH + 0.2, 0.18, 0x171b20, 1, e.rot);
    boxC(R.metal, cx + e.nx * 0.12, baseY + 1.4 + boardH + 0.08, cz + e.nz * 0.12,
      boardW + 0.4, 0.1, 0.22, b.style.accent, 0.85, e.rot);
    addSignPanel(b, R.sign, cx + e.nx * 0.14, cy, cz + e.nz * 0.14, e.nx, e.nz, boardW, boardH);
    /* 顶部两盏小灯 */
    for (const s of [-1, 1]){
      facadeQuad(R.neon,
        cx + e.nx * 0.18 + (e.dx / Math.max(0.001, e.len)) * s * boardW * 0.4,
        baseY + 1.4 - 0.08,
        cz + e.nz * 0.18 + (e.dz / Math.max(0.001, e.len)) * s * boardW * 0.4,
        e.nx, e.nz, 0.28, 0.12, null, 0xffd27a, 1);
    }
  }

  function addHotelCrown(b, R, top){
    const y = top.y1;
    const poly = top.poly;
    const edges = edgeList(poly);
    crownBands(b,'hotel',(x,y,z,w,h,d,c,r)=>boxC(R.neon,x,y,z,w,h,d,c,1,r));
    /* 冠顶竖向鳍片 */
    for (const e of edges){
      const n = clamp(Math.floor(e.len / 2.2), 2, 7);
      for (let i = 0; i < n; i++){
        const t = (i + 0.5) / n;
        const px = e.x0 + e.dx * t, pz = e.z0 + e.dz * t;
        facadeQuad(R.neon, px + e.nx * 0.2, y + 1.5, pz + e.nz * 0.2,
          e.nx, e.nz, 0.13, 2.9, null, 0xffc46a, 0.95);
      }
    }
    /* 中央小冠 */
    const bb = polyBBox(poly);
    lanternShell(cylY,R,'hotel',(bb.x0+bb.x1)/2,y,(bb.z0+bb.z1)/2,Math.min(bb.w,bb.d)*.3);
  }

  function addOfficeCrown(b, R, top, rng){
    const y = top.y1;
    const bb = polyBBox(top.poly);
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    /* 顶框：四角柱 + 两道灯环 */
    const w = bb.w * 0.72, d = bb.d * 0.72;
    for (const s of [[-1, -1], [1, -1], [1, 1], [-1, 1]]){
      RoofPlan.item(R.site,null,cx+s[0]*w*.5,cz+s[1]*d*.5,.16,.16,y+4.2);
    }
    crownBands(b,'office',(x,y,z,w,h,d,c,r)=>boxC(R.neon,x,y,z,w,h,d,c,1,r));
    crownSilhouette(b,'office',(x,y,z,w,h,d,c)=>boxC(R.metal,x,y,z,w,h,d,c,1,0),true);
    rng(); // 保持后续设备与旧存档生成的配方一致。
    const mast=roofMast(b,'office');
    addAntenna(R,cx,y+mast.base,cz,mast.h,rng,mast.color);
  }
  return {addHotelCrown, addOfficeCrown, addRooftopSign, addSawRoof, addTank};
}
