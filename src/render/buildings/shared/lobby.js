function lobbyView(group,plan,owned,release,lights,animate,furniture){
  group.userData.lights=lights;
  group.userData.plan=plan;
  const shell=plan.lift&&group.getObjectByName('ci3:lift-shell');
  let disposed=false;
  return {
    group,plan,
    update(dt){if(!disposed)animate(dt);},
    // 室内使用活动轿厢；街面和相邻楼层看到闭合的层门。
    setActive(active){
      group.visible=true;
      if(shell)shell.visible=!active;
      if(group.userData.gallery)group.userData.gallery.group.visible=true;
      for(const light of lights)light.visible=true;
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      group.removeFromParent();
      if(plan.sectionCuts)BuildingCuts.release(plan.sectionCuts);
      // 模板由所有房间复用，实例矩阵只属于本楼层。
      if(furniture)for(const mesh of furniture.children)if(mesh.isInstancedMesh)mesh.dispose();
      release(owned);
    }
  };
}

function hatchMark(batch,{x,z}){
  batch.box(0x323b43,.62,.016,.64,x,.015,z,'metal');
  for(const s of [-1,1])batch.box(0xffc553,.06,.012,.52,x+s*.21,.03,z,'emit');
  for(let k=-1;k<=1;k++)batch.box(0xffc553,.41,.012,.045,x,.03,z+k*.16,'emit');
}
