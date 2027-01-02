// 水面只随主镜头切换细分范围。船和码头光池共用游戏时钟。
function waterfrontView(city,plan,cityPart){
  const WATER_Y=.055;
  const map=waterfrontMaterials(city);
  const group=new THREE.Group();
  group.name='cwater3d';
  group.matrixAutoUpdate=false;
  const kit=waterfrontKit(group,cityPart);
  const {batch,buildBatch}=kit;
  const prepare=seaView(group,map,city,WATER_Y,plan);
  const {addPool,buildPools}=waterfrontQuay(kit,map,WATER_Y,plan);
  const roll=mooredBoats(kit,group,map,WATER_Y,moorings(city,plan.isWater));
  const marketCover=harbourMarket(kit,plan.waterRects,WATER_Y,addPool);
  buildPools();
  for(const [name,material,label,order] of [
    ['stone','stone','coping'],['wood'],['iron'],['solid'],['crate','crate','crates'],
    ['rubber'],['net','net','nets',2],['life','life','lifering'],['glass','glass','glass',1],
    ['tankwater','tank','tankwater',1],['glow','glow','glow',1],['awning'],['sign'],['wet','wet','wetground']
  ]){
    const mesh=buildBatch(batch(name),map[material||name],'cwater:'+(label||name));
    if(mesh&&order)mesh.renderOrder=order;
  }
  let t=0;
  function update(dt){
    t+=dt;
    map.pool.opacity=(.62+Math.sin(t*1.15+1.2)*.05)*(1-DAY3.view.day);
    roll(t);
  }
  function prepareCover(camera,view){
    if(group.visible&&group.parent?.visible)marketCover(camera,view);
  }
  return {group,prepare,prepareCover,update,materials:map,piers:plan.piers,drift:seaDrift(city,WATER_Y)};
}
