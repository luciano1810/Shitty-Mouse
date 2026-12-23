function mountVenueVisitor(p,parent,x,y,z,station=false){
  const a=p.actor;
  a.look.sig=npcLookKey(a.look);
  const model=p.model=RIGHUMAN.createHuman(a.look);
  model.group.traverse(ch=>{if(ch.isSkinnedMesh)ch._tidePoseSrc=model;});
  p.node=TIDE_KIT.branch(parent,'帆影汇 · '+a.name,x,y,z,p.yaw);
  p.node.add(model.group);
  const shade=new TIDE_KIT.Kit(p.node,0);
  shade.ellipse(0,station?.006:.005,0,station?.575:.57,.008,.42,0x243638,'shadow');
  shade.finish();
}
