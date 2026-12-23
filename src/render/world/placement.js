// 使用提交给宿主的主镜头，保留刚刚扫过的视域，防止转身后在原地补刷。
const SpawnView=(()=>{
  const box=new THREE.Box3(),recent=[];
  let current,last=-Infinity;
  function remember(view,time){
    if(time<last)reset();
    current=view;
    if(time-last<.4)return;
    last=time;
    const sample=recent.length===4?recent.shift():{view:new THREE.Frustum()};
    sample.view.copy(view);
    sample.at=time;
    recent.push(sample);
  }
  function reset(){current=null;last=-Infinity;recent.length=0;}
  function visible(b,base){
    box.min.set(b.x0,base,b.z0);
    box.max.set(b.x1,base+b.top,b.z1);
    return current?.intersectsBox(box)||recent.some(s=>last-s.at<=1.6&&s.view.intersectsBox(box));
  }
  function measure(mesh){
    mesh.updateWorldMatrix(true,true);
    const {min,max}=MeshKit.bounds(mesh,box,null,true);
    return {left:Math.min(min.x,0),right:Math.max(max.x,0),back:Math.min(min.z,0),
      front:Math.max(max.z,0),top:Math.max(max.y,.5)};
  }
  return {measure,remember,visible,reset};
})();
