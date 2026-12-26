// 使用提交给宿主的主镜头，保留刚刚扫过的视域并同步实时朝向，防止快速转镜同帧补刷。
const SpawnView=(()=>{
  const box=new THREE.Box3(),recent=[],reuse=[];
  const liveView=new THREE.Frustum(),liveClip=new THREE.Matrix4();
  let liveReady=false;
  function syncCamera(cam){
    if(!cam?.isCamera||!cam.projectionMatrix||!cam.matrixWorldInverse){liveReady=false;return;}
    cam.updateWorldMatrix(true,false);
    const pe=cam.projectionMatrix.elements,ve=cam.matrixWorldInverse.elements;
    if(!Number.isFinite(pe[0]+pe[5]+ve[12]+ve[14])){liveReady=false;return;}
    liveClip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    liveView.setFromProjectionMatrix(liveClip);
    liveReady=true;
  }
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
  function reset(){recent.length=reuse.length=0;liveReady=false;}
  function visible(b,base){
    box.min.set(b.x0-.85,base,b.z0-.85);
    box.max.set(b.x1+.85,base+b.top+.3,b.z1+.85);
    if(liveReady&&liveView.intersectsBox(box))return true;
    for(let i=recent.length-1;i>=0;i--)if(recent[i].view.intersectsBox(box))return true;
    return false;
  }
  function measure(mesh){
    mesh.updateWorldMatrix(true,true);
    const {min,max}=MeshKit.bounds(mesh,box,null,true);
    return {left:Math.min(min.x,0),right:Math.max(max.x,0),back:Math.min(min.z,0),
      front:Math.max(max.z,0),top:Math.max(max.y,.5)};
  }
  return {measure,remember,syncCamera,visible,reset};
})();
