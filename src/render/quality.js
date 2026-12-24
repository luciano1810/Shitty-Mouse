// 有效画质预算。单项覆盖值跟随宿主设置，不修改时间和存档。
const Graphics=(()=>{
  const presets = [
    {name:'低',   shadow:1024, dpr:1.35, particles:.50, detail:.28, samples:0},
    {name:'中',   shadow:2048, dpr:1.70, particles:.70, detail:.55, samples:0},
    {name:'高',   shadow:4096, dpr:2.25, particles:.88, detail:1,   samples:0},
    {name:'极高', shadow:4096, dpr:2.50, particles:1,   detail:1.5, samples:4}
  ];
  const limits={level:Tide.mobile?1:2,scale:1};
  function quality(renderer,sun){
    const level=limits.shadow??limits.level,p=presets[level],shadow=sun.shadow;
    const n=Math.min(p.shadow,renderer.capabilities.maxTextureSize);
    if(shadow.mapSize.x!==n){
      shadow.map?.dispose();
      shadow.map=null;
      shadow.mapSize.set(n,n);
      shadow.needsUpdate=true;
    }
    // 对齐 Godot 级联阴影最大视距 [23,32,45,64]，消除中景树木与建筑阴影突兀跳变。
    const span=[26,36,50,70][limits.range??limits.level], c=shadow.camera;
    c.left=c.bottom=-span;c.right=c.top=span;c.near=.5;c.far=226;
    c.updateProjectionMatrix();
    shadow.normalBias=[.023,.018,.011,.007][level];
    shadow.bias=[-.00039,-.00029,-.00018,-.00011][level];
  }
  return {limits,presets,quality,
    get fx(){return limits.particles??limits.level;},
    get level(){return limits.level;},
    get shadowRange(){return limits.range??limits.level;},
    get preset(){return presets[limits.level];},
    get ratio(){return Math.min(presets[limits.level].dpr,devicePixelRatio||1)*limits.scale;}
  };
})();
