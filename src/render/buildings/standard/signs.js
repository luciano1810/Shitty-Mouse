function interiorSign(plan, owned){
  // 住宅只有外墙门牌。商铺楼上的住家也不展示租户和房间说明。
  if(plan.program==='apartment'||plan.kind==='house'||plan.kind==='apartment')return null;
  const c = inkCanvas(512, 128);
  const g = c.getContext('2d');
  const e=plan.elevator;
  const directory=plan.atrium&&e&&plan.floorLabel;
  const pal = FloorPlans.PROGRAMS[plan.program];
  const accent = '#' + ('000000' + pal.accent.toString(16)).slice(-6);
  const light = '#' + ('000000' + pal.light.toString(16)).slice(-6);
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, 'rgba(12,14,20,.96)');
  grd.addColorStop(1, 'rgba(24,20,16,.96)');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = accent; g.lineWidth = 5; g.strokeRect(3, 3, 506, 122);
  g.fillStyle = accent;
  g.textBaseline = 'middle';
  if(directory){
    g.fillRect(12,12,111,104);
    g.fillStyle='#151922';
    g.font='bold 64px sans-serif';
    g.textAlign='center';
    g.fillText(plan.floorLabel,67,65,99);
    g.textAlign='left';
  }else g.fillRect(18,22,7,84);
  const left=directory?141:40;
  g.fillStyle = '#f2e8d8';
  g.font = 'bold 42px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
  const name = plan.buildingName || plan.tenant || 'CITY';
  if (g.measureText(name).width > 450-left){
    g.font = 'bold 30px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
  }
  g.fillText(name,left,48,492-left);
  g.fillStyle = light;
  g.font = directory?'bold 29px sans-serif':'bold 24px "SF Mono",Menlo,Consolas,monospace';
  const prefix=directory?'':(plan.floorLabel || '')+'  ·  ';
  g.fillText(prefix+plan.programLabel+'  ·  '+plan.tenant,left,92,486-left);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
  const geo = new THREE.PlaneGeometry(2.6, 0.65);
  const mesh = new THREE.Mesh(geo, mat);
  if(e){
    const ew=Number.isFinite(e.w)?e.w:2, eh=Number.isFinite(e.h)?e.h:2;
    // 靠窗的梯厅要让开窗框和顶角压条，牌面两端都收在门楣内。
    const half=Math.min(1.21,plan.atrium?ew/2-.04:ew/2+.26);
    const l=plan.atrium?Math.max(e.x-half,plan.x0+.25):e.x-half;
    const r=plan.atrium?Math.min(e.x+half,plan.x0+plan.w-.25):e.x+half;
    const width=r-l;
    mesh.scale.setScalar(width/2.6);
    mesh.position.set((l+r)/2,2.72,e.y+eh*.5+.135);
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
