// 只有桥面追踪使用独立模型。回到街面后由常规角色缓存接手。
const BridgeCatModels={
  release(c){
    const model=c.transitModel;
    if(!model)return;
    R3.remove(model.group);
    model.dispose();
    delete c.transitModel;
  },
  sync(cats,elapsed){
    for(const c of cats){
      if(c.dead || G.inBuilding || G.floor){if(c.transitModel)c.transitModel.group.visible=false;continue;}
      if(!c.transitModel){
        c.transitModel=RIGCAT.create(c);
        R3.add(c.transitModel.group);
      }
      const m=c.transitModel,g=m.group;
      m.update(c,elapsed);
      g.visible=true;g.position.set(c.x/TILE,c.deckY,c.y/TILE);g.rotation.y=Math.PI/2-c.ang;
    }
  }
};
