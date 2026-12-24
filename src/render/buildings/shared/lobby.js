function lobbyView(group,plan,owned,release,lights,animate,furniture){
  group.userData.lights=lights;
  group.userData.plan=plan;
  let disposed=false;
  return {
    group,plan,
    update(dt){if(!disposed)animate(dt);},
    setVisible(v){group.visible=v;},
    dispose(){
      if(disposed)return;
      disposed=true;
      group.removeFromParent();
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
