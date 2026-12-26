function roadSigns(plan,stats,CHUNK,palette,materials,batches,decksKit){
  const {CONCRETE}=palette;
  const {mats}=materials;
  const {CHUNKS_X, CHUNKS_Y, addOrientedRect, bucketOf}=batches;
  const {barrierOpening}=decksKit;
  const {clamp}=CityMath;
  const {DECK_T}=RoadDesign;
  const signTexts = [], signRegions = [];

  function buildSignAtlas(){
    const labels=new Map();
    for(const h of plan.highwayList)if(h.name&&h.kind==='deck')
      labels.set(h.name,h.crossing?'BAY CROSSING':'RING EXPRESSWAY');
    for(const it of plan.interchangeList)if(it.label)labels.set(it.label,
      it.id==='ix-marina'?'EXIT 06   /   AIRPORT T1':it.number?'EXIT '+it.number:'INTERCHANGE');
    if(!labels.size)labels.set('环湾高速','RING EXPRESSWAY');
    signTexts.push(...labels.keys());
    const W=2048,CW=512,CH=192,H=2**Math.ceil(Math.log2(CH*Math.ceil(signTexts.length/4)));
    const cv = inkCanvas(W, H), g = cv.getContext('2d');
    g.clearRect(0, 0, W, H);
    for(let i=0;i<signTexts.length;i++){
      const col=i%4,row=Math.floor(i/4);
      const x = col * CW, y = row * CH;
      g.fillStyle = '#124a32'; g.fillRect(x + 4, y + 4, CW - 8, CH - 8);
      g.strokeStyle = '#dfe8df'; g.lineWidth = 6; g.strokeRect(x + 12, y + 12, CW - 24, CH - 24);
      g.fillStyle = '#f1f5ee';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const t = signTexts[i];
      let fs = 64;
      if (t.length > 6) fs = 54;
      if (t.length > 10) fs = 44;
      g.font = '700 ' + fs + 'px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
      g.fillText(t,x+CW/2+29,y+CH/2-18,CW-132);
      g.font = '500 22px ui-monospace,Menlo,monospace';
      g.fillStyle = '#b9d7c2';
      g.fillText(labels.get(t),x+CW/2+29,y+CH/2+40,CW-132);
      // 箭头
      g.strokeStyle = '#f1f5ee'; g.lineWidth = 7;
      const cx=x+64,cy=y+CH*.5;
      g.beginPath();g.moveTo(cx,cy+25);g.lineTo(cx,cy-24);g.stroke();
      g.beginPath();g.moveTo(cx-18,cy-5);g.lineTo(cx,cy-26);g.lineTo(cx+18,cy-5);g.stroke();
      signRegions.push({
        u0: (x + 4) / W, v0: 1 - (y + CH - 4) / H,
        u1: (x + CW - 4) / W, v1: 1 - (y + 4) / H
      });
    }
    const tx = new THREE.CanvasTexture(cv);
    tx.encoding = THREE.sRGBEncoding;
    tx.anisotropy = 8;
    tx._releaseCanvas = true;
    tx.minFilter = THREE.LinearMipmapLinearFilter;
    mats.sign.map = tx;
    mats.sign.needsUpdate = true;
  }
  function belowRail(p,height){
    const blocked=plan.overheadBlocked(p.x,p.z,p.y,height,p.full/2+.52);
    if(blocked)stats.avoidedOverlaps++;
    return blocked;
  }
  function addGantrySign(h, p, textIdx, small){
    if (!p || !signRegions.length || belowRail(p,5.6)) return;
    const reg = signRegions[textIdx % signRegions.length];
    const tx = p.tx, tz = p.tz, nx = p.nx, nz = p.nz;
    const ang = Math.atan2(tz, tx);
    const y0 = p.y;
    const topY = y0 + (small ? 4.9 : 5.5);
    const halfW = p.full / 2;
    const postOff = halfW - 0.17;
    if([-1,1].some(side=>barrierOpening(h,p.x+nx*postOff*side,y0,p.z+nz*postOff*side)))return;
    RoadRubble.mount(p,()=>{
      for (const side of [-1, 1]){
        addOrientedRect('paint', p.x + nx * postOff * side, p.z + nz * postOff * side, 0.18, 0.18, y0, topY, ang, [0.20, 0.21, 0.22], 2);
      }
      addOrientedRect('paint', p.x, p.z, postOff * 2, 0.16, topY - 0.18, topY, ang + Math.PI / 2, [0.20, 0.21, 0.22], 2);
      const pw = small ? 4.4 : 6.2, ph = small ? 1.5 : 2.1;
      const cy = topY - 0.35 - ph / 2;
      const cx = p.x, cz = p.z;
      // 面板宽沿法线，法线面朝行车方向
      const L = { x: cx + nx * pw / 2, z: cz + nz * pw / 2 };
      const R = { x: cx - nx * pw / 2, z: cz - nz * pw / 2 };
      const yT = cy + ph / 2, yB = cy - ph / 2;
      // 上横梁与双面牌匾之间的悬挂件使用同一安装点。
      for(const side of [-1,1])addOrientedRect('paint',cx+nx*pw*.31*side,cz+nz*pw*.31*side,
        .09,.159,yT+.09,topY-.17,ang,[.17,.19,.18],2);
      // 双面（归入门架立柱所在的同一道路 chunk，避免立柱裁掉后路牌悬空）
      const sb = bucketOf(clamp(Math.floor(cx / CHUNK), 0, CHUNKS_X - 1), clamp(Math.floor(cz / CHUNK), 0, CHUNKS_Y - 1), 'sign');
      sb.quad(
        [R.x, yB, R.z], [L.x, yB, L.z], [L.x, yT, L.z], [R.x, yT, R.z], [-tx, 0, -tz],
        [reg.u0, reg.v0, reg.u1, reg.v0, reg.u1, reg.v1, reg.u0, reg.v1], [1, 1, 1]
      );
      sb.quad(
        [L.x, yB, L.z], [R.x, yB, R.z], [R.x, yT, R.z], [L.x, yT, L.z], [tx, 0, tz],
        [reg.u0, reg.v0, reg.u1, reg.v0, reg.u1, reg.v1, reg.u0, reg.v1], [1, 1, 1]
      );
      // 边框
      addOrientedRect('paint', cx, cz, pw + 0.22, 0.08, yT, yT + 0.09, ang + Math.PI / 2, [0.07, 0.12, 0.09], 2);
      addOrientedRect('paint', cx, cz, pw + 0.22, 0.08, yB - 0.09, yB, ang + Math.PI / 2, [0.07, 0.12, 0.09], 2);
    });
    stats.signs++;
  }

  function buildInterchangeDetails(h){
    for (const ix of h.inter){
      // 上层桥底纵梁
      if (!h.isLower){
        const d = nearestDistance(h, ix.x, ix.z);
        for (const off of [-h.samples[0].full * 0.28, 0, h.samples[0].full * 0.28]){
          for (let k = -10; k <= 10; k += 10){
            const p = plan.sampleAt(h, d + k);
            if (!p) continue;
            const ang = Math.atan2(p.tz, p.tx);
            addOrientedRect('walk', p.x + p.nx * off, p.z + p.nz * off, 10.4, 0.42, p.y - DECK_T - 0.24, p.y - DECK_T - 0.04, ang, CONCRETE, 3);
          }
        }
      }
    }
  }

  function nearestDistance(h, x, z){
    let best = 0, bd = 1e9;
    for (let i = 0; i < h.samples.length; i++){
      const s = h.samples[i];
      const d = (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z);
      if (d < bd){ bd = d; best = h.cum[i]; }
    }
    return best;
  }
  addGantrySign=CITYPARTS.wrap('road','gantry',addGantrySign);
  return {addGantrySign, belowRail, buildInterchangeDetails, buildSignAtlas, nearestDistance, signTexts};
}
