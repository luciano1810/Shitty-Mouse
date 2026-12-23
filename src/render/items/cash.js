// 相同数量的钞票共用烘焙网格，每堆只有一个可见对象。
const CashView=(()=>{
  const model=MeshKit.models('散落钞票 · ');
  function add(scene,wx,baseY,wz,amount){
    if(!scene)return;
    const count=Math.min(18,amount);
    const mesh=model(count,box=>{
      for(let i=0;i<count;i++){
        const a=i*2.399,r=.25+(i%5)*.42;
        box(0x76d687,Math.cos(a)*r,(i%3)*.01,Math.sin(a)*r,.18,.012,.09,a+.5);
      }
    });
    mesh.position.set(wx,baseY+.035,wz);
    scene.add(mesh);
    return mesh;
  }
  function update(p,scope){
    if(!p.mesh)return;
    p.mesh.visible=p.scope===scope;
    if(p.life<2)p.mesh.scale.setScalar(Math.max(.05,p.life/2));
  }
  return {add,update};
})();
