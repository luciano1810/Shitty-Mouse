const LandmarkModel=(()=>{
  const cached=MeshKit.models('地标机关 · ');
  function build(spec){
    return cached(spec.id,(box,cyl)=>{
      if (spec.id === 'mega_pyramid') {
        // 四层汽水罐金字塔
        for (let row = 0; row < 4; row++) {
          const span = 4 - row;
          for (let i = 0; i < span; i++) {
            cyl(row % 2 ? spec.color : spec.accent, (i - (span - 1) * 0.5) * 0.24, 0.14 + row * 0.26, 0, 0.10, 0.24);
          }
        }
        box(0x8a6440, 0, 0.04, 0, 1.15, 0.08, 0.72);
      } else if (spec.id === 'champagne_tower') {
        cyl(0xf4efe4, 0, 0.36, 0, 0.62, 0.72);
        for (let row = 0; row < 4; row++) {
          cyl(0xffe89e, 0, 0.80 + row * 0.22, 0, 0.44 - row * 0.09, 0.18);
        }
      } else if (spec.id === 'fish_tank') {
        box(0x285675, 0, 0.45, 0, 1.55, 0.90, 1.05);
        box(0x7be0ff, 0, 0.86, 0, 1.42, 0.12, 0.92);
        cyl(0xff5a36, 0.82, 0.35, 0, 0.14, 0.12); // 泄洪红阀
      } else {
        // 服务器机柜/碎纸机/冷排/展台通用精修造型
        box(0x2b333d, 0, 0.95, 0, 1.25, 1.90, 0.78);
        box(spec.color, 0, 1.35, 0.41, 0.98, 0.65, 0.05);
        box(spec.accent, 0, 0.58, 0.41, 0.72, 0.22, 0.06);
      }
    });
  }
  function pose(mesh){
    mesh.rotation.z=.35;mesh.position.y=-.08;
  }
  return {build,pose};
})();
