// 使用提交给宿主的主镜头，保留刚刚扫过的视域，防止转身后在原地补刷。
const SpawnView=(()=>{
  const box=new THREE.Box3(),recent=[],reuse=[];
  // 每次实际提交的视域都保留 1.6 秒，快速扫过的中间朝向也不能漏掉。
  function remember(view,time){
    if(recent.length&&time<recent.at(-1).at)reset();
    while(recent.length&&time-recent[0].at>1.6)reuse.push(recent.shift());
    const last=recent.at(-1);
    if(last?.at===time){
      last.view.copy(view);
      return;
    }
    if(last&&last.view.planes.every((plane,i)=>plane.equals(view.planes[i]))){
      last.at=time;
      return;
    }
    const sample=reuse.pop()||{view:new THREE.Frustum()};
    sample.view.copy(view);
    sample.at=time;
    recent.push(sample);
  }
  function reset(){recent.length=reuse.length=0;}
  function visible(b,base){
    box.min.set(b.x0,base,b.z0);
    box.max.set(b.x1,base+b.top,b.z1);
    for(let i=recent.length-1;i>=0;i--)if(recent[i].view.intersectsBox(box))return true;
    return false;
  }
  function measure(mesh){
    mesh.updateWorldMatrix(true,true);
    const {min,max}=MeshKit.bounds(mesh,box,null,true);
    return {left:Math.min(min.x,0),right:Math.max(max.x,0),back:Math.min(min.z,0),
      front:Math.max(max.z,0),top:Math.max(max.y,.5)};
  }
  return {measure,remember,visible,reset};
})();
