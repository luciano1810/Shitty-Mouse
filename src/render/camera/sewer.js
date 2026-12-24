function sewerCamera(pivot,outPos,yaw,wantDist,pitch){
  const {originX,originZ,pipeEnd,SEWER_Y,railDoor,insideTunnel}=SewerLayout;
  const ux = Math.sin(yaw) * Math.cos(pitch);
  const uy = Math.sin(pitch);
  const uz = Math.cos(yaw) * Math.cos(pitch);
  // 进管前降低镜头，接近洞壁时收臂。出口外可看到实际轨道和列车。
  const minDist = 0.12;
  let safeDist = wantDist;
  const steps = 16;
  for (let i = 1; i <= steps; i++) {
    const d = (wantDist * i) / steps;
    const lx = pivot.x + ux * d - originX;
    const lz = pivot.z + uz * d - originZ;
    const wy = pivot.y + uy * d;
    if (lx<pipeEnd+.15 && Math.abs(lz)<3 && lx>=railDoor.x+.86 && Math.abs(lz)>.38) {
      safeDist=Math.max(minDist,d-wantDist/steps-.075);
      break;
    }
    if (lx<railDoor.x+.86 && lx>railDoor.x-3.5 && Math.abs(lz)<3) continue;
    if (!insideTunnel(lx, lz, -0.06) || wy > SEWER_Y + 3.10 ||
        (wy > SEWER_Y + 1.8 && !insideTunnel(lx,lz,(wy-SEWER_Y-1.8)*.7))) {
      safeDist = Math.max(minDist, (wantDist * (i - 1)) / steps - 0.14);
      break;
    }
  }
  // 回程时主角先出洞，镜头还在拱顶下。视线两端都越过砖券后再恢复跟随高度。
  const eyeX=pivot.x+ux*safeDist;
  const clearance=Math.min(pivot.x,eyeX)-originX-pipeEnd;
  const open=CityMath.smooth01((clearance-.36)/2.29);
  const normalY=clamp(pivot.y+uy*safeDist,SEWER_Y+.30,SEWER_Y+3.05);
  const lowY=Math.min(normalY,SEWER_Y+.54);
  outPos.set(eyeX,lowY+(normalY-lowY)*open,pivot.z+uz*safeDist);
  return safeDist;
}
