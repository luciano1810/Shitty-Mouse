// 一个现场一个短时模型队列。已由配方挂载的物件保持原来的父节点和顺序。
function temporaryModels(group,limit){
  const effects=[];
  function addFX(mesh,life,tick){
    if(effects.length>=limit)effects.shift().mesh.removeFromParent();
    if(!mesh.parent)group().add(mesh);
    effects.push({mesh,start:G.t,life,tick});
  }
  function updateFX(){
    for(let i=effects.length-1;i>=0;i--){
      const f=effects[i],u=(G.t-f.start)/f.life;
      if(u>=1){f.mesh.removeFromParent();effects.splice(i,1);}
      else if(f.tick)f.tick(f.mesh,u);
    }
  }
  return {addFX,updateFX,clear(){effects.length=0;}};
}
