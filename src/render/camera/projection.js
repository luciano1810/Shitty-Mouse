// 点提示和交互包围盒共用主镜头。任务标记可指向画面背后，气泡只在镜头前出现。
const ScreenProjection=(()=>{
  // 投影包围盒的八个角，取画面内的可见部分。俯视时物体高度不会直接变成屏幕高度。
  const viewPoint = new THREE.Vector3();
  function box(camera,a){
    if (!camera) return null;
    let left=innerWidth, right=0, top=innerHeight, bottom=0;
    for (let i=0;i<8;i++){
      viewPoint.set(a.x+(i&1?1:-1)*(a.hx??a.r),a.base+(i&2?(a.height??a.h):0),
        a.z+(i&4?1:-1)*(a.hz??a.r)).applyMatrix4(camera.matrixWorldInverse);
      if (-viewPoint.z<camera.near || -viewPoint.z>camera.far) continue;
      viewPoint.applyMatrix4(camera.projectionMatrix);
      const x=(1+viewPoint.x)*innerWidth*.5, y=(1-viewPoint.y)*innerHeight*.5;
      left=Math.min(left,x); right=Math.max(right,x);
      top=Math.min(top,y); bottom=Math.max(bottom,y);
    }
    left=Math.max(0,left); right=Math.min(innerWidth,right);
    top=Math.max(0,top); bottom=Math.min(innerHeight,bottom);
    if (!(right>left && bottom>top)) return null;
    return {x:(left+right)/2,y:(top+bottom)/2,rx:(right-left)/2,ry:(bottom-top)/2};
  }

  function point(camera,x,y,z,margin){
    const v=viewPoint.set(x,y,z).applyMatrix4(camera.matrixWorldInverse);
    if(margin===undefined&&v.z>-.15){
      const len=Math.hypot(v.x,v.y);
      const dx=len>.001?v.x/len:0,dy=len>.001?-v.y/len:1;
      return {sx:+(innerWidth*.5+dx*2400).toFixed(1),sy:+(innerHeight*.5+dy*2400).toFixed(1),behind:true};
    }
    if(margin!==undefined&&v.z>-.25)return null;
    v.applyMatrix4(camera.projectionMatrix);
    if(margin!==undefined&&!(Math.abs(v.x)<=margin&&Math.abs(v.y)<=margin))return null;
    return {sx:+((1+v.x)*innerWidth*.5).toFixed(1),sy:+((1-v.y)*innerHeight*.5).toFixed(1),behind:false};
  }
  function visible(camera,x,y,z,margin=1,near=0){
    if(!camera)return false;
    const v=viewPoint.set(x,y,z).applyMatrix4(camera.matrixWorldInverse);
    if(v.z>=-near)return false;
    v.applyMatrix4(camera.projectionMatrix);
    return Math.abs(v.x)<=margin&&Math.abs(v.y)<=margin&&Math.abs(v.z)<=1;
  }
  // 透视镜头在给定距离处覆盖的世界高度。屏幕雨幕、闪电和粒子共用同一换算。
  function height(camera,depth=1){
    return 2*Math.tan(camera.fov*Math.PI/360)*depth;
  }
  // 以近裁面的半对角线保护画面四角，跟拍、站厅和车厢用同一余量。
  function lensRadius(camera){
    return clamp(height(camera,camera.near)*.5*Math.hypot(1,camera.aspect)+.014,.05,.115);
  }
  function layer(mesh,camera,depth,scale=1){
    mesh.position.copy(camera.position);
    mesh.quaternion.copy(camera.quaternion);
    mesh.translateZ(-depth);
    const h=height(camera,depth)*scale;
    mesh.scale.set(Math.max(.1,h*camera.aspect),Math.max(.1,h),1);
  }
  return {box,point,visible,height,lensRadius,layer};
})();
