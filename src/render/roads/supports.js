function roadSupports(plan,stats,collapsePier,palette,batches,decksKit,signs){
  const {GLOW, METAL}=palette;
  const {addBox, addBridgeQuad, addOrientedRect, binding, glowBucket}=batches;
  const {barrierOpening}=decksKit;
  const {belowRail}=signs;
  const {lerp}=CityMath;
  const {DECK_T}=RoadDesign;
  function buildGuardrails(h){
    const s = h.samples;
    if (s.length < 2) return;
    const step = 2;
    for (const side of [-1, 1]){
      let prev = null;
      for (let k = 0; k < s.length-1+step; k += step){
        const i=Math.min(k,s.length-1),p=s[i];
        const off = side * (p.full / 2 - 0.26);
        const x = p.x + p.nx * off, z = p.z + p.nz * off;
        if(p.y<0.35 || barrierOpening(h,x,p.y,z)){prev=null;continue;}
        const ang = Math.atan2(p.tz, p.tx);
        binding.guard={x,z,y:p.y};
        addOrientedRect('paint', x, z, 0.17, 0.17, p.y, p.y + 1.06, ang, METAL, 2);
        // 一根横梁跨两个采样间隔，两端都在开口外时也不能横穿车道。
        if(prev&&![.25,.5,.75].some(t=>barrierOpening(h,lerp(prev.x,x,t),lerp(prev.y,p.y,t),lerp(prev.z,z,t)))){
          const mx = (prev.x + x) / 2, mz = (prev.z + z) / 2;
          const len = Math.hypot(x - prev.x, z - prev.z)||1;
          const nx=(z-prev.z)/len, nz=(prev.x-x)/len;
          binding.guard={x:mx,z:mz,y:(prev.y+p.y)/2};
          // 顺纵坡和曲线的连续防撞梁。梁底与梁顶在同一立柱上交接。
          addBridgeQuad('paint',[prev.x,prev.y+.67,prev.z],[prev.x,prev.y+1.01,prev.z],
            [x,p.y+1.01,z],[x,p.y+.67,z],[nx,0,nz],[0,0,0,1,len,1,len,0],METAL,mx,mz);
          addBridgeQuad('paint',[prev.x,prev.y+.67,prev.z],[x,p.y+.67,z],
            [x,p.y+1.01,z],[prev.x,prev.y+1.01,prev.z],[-nx,0,-nz],[0,0,len,0,len,1,0,1],METAL,mx,mz);
        }
        binding.guard=null;prev = { x, z, y: p.y };
      }
    }
  }
  function buildPiers(h){
    for(const p of h.piers){
      const top=p.y-DECK_T-.42;
      const draw=()=>{
        for(const f of p.feet) addOrientedRect('walk',f.x,f.z,.88,.88,0,top,p.angle,[.31,.32,.32],3);
        addOrientedRect('walk',p.x,p.z,p.span,1.1,top,p.y-DECK_T,p.angle+Math.PI/2,[.33,.34,.36],3);
      };
      if(p.y>=2.4 && !RoadDesign.protectedApron(h,p.x,p.z)){
        CITYPARTS.group('viaductPier',o=>{
          draw();
          o.highwayId=h.id;
          o.beforeBreak=()=>collapsePier(h,p);
        },'road','street');
      }else draw();
      stats.piers++;
    }
  }

  function buildHighwayLamps(h){
    if (h.length < 30) return;
    const step = 17;
    let side = 1;
    for (let d = 9; d < h.length - 6; d += step){
      const p = plan.sampleAt(h, d);
      if (!p || belowRail(p,4.32)) continue;
      const off = side * (p.full / 2 - 0.18);
      const x = p.x + p.nx * off, z = p.z + p.nz * off;
      if(barrierOpening(h,x,p.y,z))continue;
      CITYPARTS.group('lamp',()=>{
      const ang = Math.atan2(p.tz, p.tx);
      addOrientedRect('paint', x, z, 0.16, 0.16, p.y, p.y + 4.3, ang, [0.18, 0.19, 0.21], 2);
      // 灯臂朝桥面中心
      const armAng = Math.atan2(-p.nz * side, -p.nx * side);
      const armX = x - p.nx * side * 0.7, armZ = z - p.nz * side * 0.7;
      addOrientedRect('paint', armX, armZ, 1.45, 0.13, p.y + 4.16, p.y + 4.28, armAng, [0.18, 0.19, 0.21], 2);
      const lampX = x - p.nx * side * 1.36, lampZ = z - p.nz * side * 1.36;
      addBox(glowBucket, lampX, lampZ, 0.54, 0.54, p.y + 4.12, p.y + 4.26, GLOW, 2);
      stats.lamps++;
      },'road');
      side = -side;
    }
  }

  // 按轨道梁、站台、跨线桥与出发层雨棚的实际投影检查灯杆和牌架净空。
  // 只在建造时查询，不为每根灯杆每帧遍历全城线路。
  return {buildGuardrails, buildHighwayLamps, buildPiers};
}
