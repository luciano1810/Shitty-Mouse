function roadSupports(plan,stats,collapsePier,palette,batches,decksKit,signs){
  const {GLOW, METAL}=palette;
  const {addLamp, addBridgeQuad, addOrientedRect, binding}=batches;
  const {barrierOpening}=decksKit;
  const {belowRail,nearestDistance}=signs;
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
          binding.guard={x:mx,z:mz,y:(prev.y+p.y)/2,len,yaw:Math.atan2(x-prev.x,z-prev.z),
            low:Math.min(prev.y,p.y)+.67,height:.34+Math.abs(p.y-prev.y)};
          // 按原碰撞梁的 8 cm 宽度折弯正面，背面闭合。整根梁仍只登记一个可断区间。
          const rail=[[-.036,.67],[.04,.723],[-.011,.84],[.04,.957],[-.036,1.01],[-.036,.67]];
          const at=(point,[off,h])=>[point.x+off*nx,point.y+h,point.z+off*nz];
          const current={x,z,y:p.y};
          for(let j=1;j<rail.length;j++){
            const a=rail[j-1],b=rail[j],dh=b[1]-a[1],dd=b[0]-a[0],size=Math.hypot(dh,dd);
            addBridgeQuad('paint',at(prev,a),at(prev,b),at(current,b),at(current,a),
              [nx*dh/size,-dd/size,nz*dh/size],[0,a[1],0,b[1],len,b[1],len,a[1]],METAL,mx,mz);
          }
        }
        binding.guard=null;prev = { x, z, y: p.y };
      }
    }
  }
  function buildPiers(h){
    for(const p of h.piers){
      const top=p.y-DECK_T-.42;
      // 为避开路面，墩脚可能向外偏移。支座始终压在实际桥板下方。
      const deck=plan.sampleAt(h,nearestDistance(h,p.x,p.z));
      const reach=Math.max(.28,Math.min(p.span*.5-.65,deck.full*.5-.69));
      const draw=()=>{
        for(const f of p.feet) addOrientedRect('walk',f.x,f.z,.88,.88,0,top,p.angle,[.31,.32,.32],3,'shaft');
        const y=p.y-DECK_T;
        addOrientedRect('walk',p.x,p.z,p.span,1.1,top,y-.135,p.angle+Math.PI/2,[.33,.34,.36],3);
        for(const s of [-1,1]){
          const arm=s*reach;
          const x=p.x-Math.sin(p.angle)*arm,z=p.z+Math.cos(p.angle)*arm;
          addOrientedRect('walk',x,z,.82,.91,y-.135,y-.102,p.angle,[.18,.21,.23],2);
          addOrientedRect('walk',x,z,.67,.74,y-.102,y-.032,p.angle,[.035,.041,.052],2);
          addOrientedRect('walk',x,z,.82,.91,y-.032,y+.012,p.angle,[.20,.22,.235],2);
        }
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
      const lamp=CITYPARTS.group('lamp',()=>{
        const ang = Math.atan2(p.tz, p.tx);
        addOrientedRect('paint', x, z, 0.16, 0.16, p.y, p.y + 4.3, ang, [0.18, 0.19, 0.21], 2);
        // 灯臂朝桥面中心
        const armAng = Math.atan2(-p.nz * side, -p.nx * side);
        const armX = x - p.nx * side * 0.7, armZ = z - p.nz * side * 0.7;
        addOrientedRect('paint', armX, armZ, 1.45, 0.13, p.y + 4.16, p.y + 4.28, armAng, [0.18, 0.19, 0.21], 2);
        const lampX = x - p.nx * side * 1.36, lampZ = z - p.nz * side * 1.36;
        addLamp(lampX,lampZ,p.y,armAng,.54,.54,4.12,4.26,GLOW);
      },'road');
      RoadRubble.mount({x,y:p.y,z},lamp);
      side = -side;
    }
  }

  // 按轨道梁、站台、跨线桥与出发层雨棚的实际投影检查灯杆和牌架净空。
  // 只在建造时查询，不为每根灯杆每帧遍历全城线路。
  return {buildGuardrails, buildHighwayLamps, buildPiers};
}
