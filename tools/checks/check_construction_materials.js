// 同一块空地转向后，钢管和砖垛也应跟着转向，且生成的网格坐标有效。
(()=>{
  const city={_ground:Array(16).fill('g'.repeat(16))};
  const layout=worksPlots(city),materials=worksMaterials();
  const painter=worksPainter(()=>{},materials),paving=worksPaving(layout,materials,painter);
  const fixtures=worksFixtures(()=>{},layout,materials,paving);
  const {genConstruction}=worksConstruction(materials,fixtures);
  function generate(w,h){
    const {Site}=worksSites(layout,materials,painter,paving);
    const s=new Site({kind:'construction',x0:0,y0:0,x1:w-1,y1:h-1,w,h,seed:1});
    s.reserve=()=>{}; // 测试地块没有道路或预留格。
    genConstruction(s);
    const parts=new Map();
    for(const buf of Object.values(s.p.buf)){
      for(const {owner} of buf.cuts||[])parts.set(owner.type,owner);
      const g=buf.geometry();
      assert.ok(g.attributes.position.array.every(Number.isFinite),'工地顶点含无效坐标');
    }
    return parts;
  }
  const wide=generate(16,10),tall=generate(10,16);
  for(const type of ['steelPipes','brickStack']){
    const a=wide.get(type)?.box,b=tall.get(type)?.box;
    assert.ok(a&&b,'两种地块均应生成 '+type);
    if(type==='steelPipes')assert.ok(Math.max(a.x1-a.x0,a.z1-a.z0)>2,'钢管应沿管轴展开');
    assert.ok(Math.abs(a.x0-b.z0)<.001&&Math.abs(a.x1-b.z1)<.001,type+' 横向范围不匹配');
    assert.ok(Math.abs(a.z0-b.x0)<.001&&Math.abs(a.z1-b.x1)<.001,type+' 纵向范围不匹配');
  }
})();
