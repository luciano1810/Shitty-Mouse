// 服饰沿用人物现有的头部、躯干关节。共用网格和图集，按角色保留染色与受损状态。
function wearPart(outfit,joint,id,tint){
  const mesh=UniformModels.mesh(id,(m,primary)=>{
    // 第一材质槽使用人物配色。缝边、反光条和扣件保留各自的基色。
    if(tint!=null&&primary)m.color.multiply(RIG.colorOf(tint));
    outfit.push({m,color:m.color.clone()});
  });
  joint.add(mesh);
  return mesh;
}

function updateClothing(outfit,cloth){
  for(const {m,color} of outfit){
    m.color.copy(color).multiply(cloth.color);
    m.roughness=cloth.roughness;
    m.emissive.copy(cloth.emissive);
    m.emissiveIntensity=cloth.emissiveIntensity;
  }
}
