function interiorSign(plan, owned){
  // 住宅只有外墙门牌。商铺楼上的住家也不展示租户和房间说明。
  if(plan.program==='apartment'||plan.kind==='house'||plan.kind==='apartment')return null;
  const c = inkCanvas(512, 128);
  const g = c.getContext('2d');
  const pal = FloorPlans.PROGRAMS[plan.program];
  const accent = '#' + ('000000' + pal.accent.toString(16)).slice(-6);
  const light = '#' + ('000000' + pal.light.toString(16)).slice(-6);
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, 'rgba(12,14,20,.96)');
  grd.addColorStop(1, 'rgba(24,20,16,.96)');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = accent; g.lineWidth = 5; g.strokeRect(3, 3, 506, 122);
  g.fillStyle = accent; g.fillRect(18, 22, 7, 84);
  g.fillStyle = '#f2e8d8';
  g.font = 'bold 42px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
  g.textBaseline = 'middle';
  let name = plan.buildingName || plan.tenant || 'CITY';
  if (g.measureText(name).width > 410){
    g.font = 'bold 30px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
  }
  g.fillText(name, 40, 48);
  g.fillStyle = light;
  g.font = 'bold 24px "SF Mono",Menlo,Consolas,monospace';
  g.fillText((plan.floorLabel || '') + '  ·  ' + plan.programLabel + '  ·  ' + plan.tenant, 40, 92, 446);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
  const geo = new THREE.PlaneGeometry(2.6, 0.65);
  const mesh = new THREE.Mesh(geo, mat);
  const e = plan.elevator;
  if(e){
    const ew=Number.isFinite(e.w)?e.w:2, eh=Number.isFinite(e.h)?e.h:2;
    const width=Math.min(2.42,ew+.52);
    mesh.scale.setScalar(width/2.6);
    mesh.position.set(e.x,2.72,e.y+eh*.5+.135);
  }else{
    mesh.scale.setScalar(.72);
    mesh.position.set(plan.x0+plan.w/2,2.5,plan.y0+.225);
  }
  mesh.name = 'ci3:sign';
  mesh.renderOrder = 5;
  owned.texs.push(tex);
  owned.mats.push(mat);
  owned.geos.push(geo);
  return mesh;
}
