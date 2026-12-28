function lobbyView(group,plan,owned,release,lights,animate,activate){
  group.userData.lights=lights;
  group.userData.plan=plan;
  const shells=(plan.skyLifts||[plan.lift]).map(g=>g&&group.getObjectByName(g.shell||'ci3:lift-shell'));
  let disposed=false;
  return {
    group,plan,
    update(dt){if(!disposed)animate(dt);},
    streetView(eye){
      if(!group.userData.lining)return;
      for(const {face,x,z,nx,nz} of group.userData.lining)
        face.visible=(eye.x-x)*nx+(eye.z-z)*nz>=0;
    },
    // 室内使用活动轿厢；街面和相邻楼层看到闭合的层门。
    setActive(active){
      activate?.(plan,active);
      group.visible=true;
      for(const [i,shell] of shells.entries())if(shell)
        shell.visible=i!==(plan.lift.wing||0)||!active||!!plan.liftAway;
      for(const side of group.userData.lining||[])side.face.visible=true;
      if(group.userData.gallery)group.userData.gallery.group.visible=true;
      for(const light of lights)light.visible=true;
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      activate?.(plan,false);
      group.removeFromParent();
      if(plan.sectionCuts)BuildingCuts.release(plan.sectionCuts);
      release(owned);
    }
  };
}

function hatchMark(batch,{x,z}){
  batch.box(0x323b43,.62,.016,.64,x,.015,z,'metal');
  for(const s of [-1,1])batch.box(0xffc553,.06,.012,.52,x+s*.21,.03,z,'emit');
  for(let k=-1;k<=1;k++)batch.box(0xffc553,.41,.012,.045,x,.03,z+k*.16,'emit');
}
