function mountVenueVisitor(p,parent,x,y,z){
  const a=p.actor;
  a.look.sig=npcLookKey(a.look);
  const model=p.model=RIGHUMAN.create(a.look);
  model.group.traverse(ch=>{if(ch.isSkinnedMesh)ch._tidePoseSrc=model;});
  p.node=TIDE_KIT.branch(parent,'帆影汇 · '+a.name,x,y,z,p.yaw);
  p.node.add(model.group);
  // 人物自带随姿势移动的柔影，站台不再叠加固定椭圆。
}
