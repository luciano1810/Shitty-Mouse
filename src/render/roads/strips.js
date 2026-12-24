function roadStrips(batches){
  const {addChunkQuad}=batches;
  function addPolyLine(road, a, b, off, width, col, y){
    const al = { x: a.x + a.nx * (off + width / 2), z: a.z + a.nz * (off + width / 2) };
    const ar = { x: a.x + a.nx * (off - width / 2), z: a.z + a.nz * (off - width / 2) };
    const bl = { x: b.x + b.nx * (off + width / 2), z: b.z + b.nz * (off + width / 2) };
    const br = { x: b.x + b.nx * (off - width / 2), z: b.z + b.nz * (off - width / 2) };
    const midX = (a.x + b.x) / 2, midZ = (a.z + b.z) / 2;
    addChunkQuad('mark',
      [ar.x, y, ar.z], [al.x, y, al.z], [bl.x, y, bl.z], [br.x, y, br.z],
      [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], col, midX, midZ,true);
  }

  // 过街坡道、桥面和其上的标线共用坡度法线，湿路反光不会在白线上突然变平。
  function gradeNormal(a,b,y0,y1){
    const dy=y1-y0;
    if(!dy)return [0,1,0];
    const dx=b.x-a.x,dz=b.z-a.z,run=Math.hypot(dx,dz);
    if(run<.0001)return [0,1,0];
    const length=Math.hypot(run,dy),k=-dy/(length*run);
    return [dx*k,run/length,dz*k];
  }
  function addPolyStrip(name, a, b, o0, o1, y, col, uvScale, endY=y,cuts=null){
    const p1 = { x: a.x + a.nx * o0, z: a.z + a.nz * o0 };
    const p2 = { x: a.x + a.nx * o1, z: a.z + a.nz * o1 };
    const p3 = { x: b.x + b.nx * o1, z: b.z + b.nz * o1 };
    const p4 = { x: b.x + b.nx * o0, z: b.z + b.nz * o0 };
    const s = uvScale || 3;
    const midX = (p1.x + p3.x) / 2, midZ = (p1.z + p3.z) / 2;
    addChunkQuad(name,
      [p1.x, y, p1.z], [p2.x, y, p2.z], [p3.x, endY, p3.z], [p4.x, endY, p4.z],
      gradeNormal(a,b,y,endY),
      [0, a.d/s, (o1 - o0) / s, a.d/s, (o1 - o0) / s, b.d/s, 0, b.d/s],
      col, midX, midZ,true,cuts);
  }
  return {addPolyLine, addPolyStrip, gradeNormal};
}
