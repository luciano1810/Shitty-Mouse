function worksiteMovement({plan,grade,gradeAt,inFrame,inStairwell,stairY},state,moveBody){
  function clear(r){r.siteY=null;r.siteFall=0;}
  function move(r,dt){
    const startX=r.x/TILE,startZ=r.y/TILE;
    const base=gradeAt(startX,startZ);
    if(base==null){
      if(r.siteY!=null)clear(r);
      return false;
    }
    const scale=!state.collapsed && !r.siteFall && !r.spray && !r.pushed &&
      inStairwell(...plan.local(startX,startZ)) ? CFG.stairSpeedScale : 1;
    const dx=r.vx*dt*scale,dz=r.vy*dt*scale;
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/(.084*TILE)));
    r.siteY??=base;
    for(let i=0;i<n;i++){
      const ox=r.x,oz=r.y;
      moveBody(r,dx/n,dz/n,11);
      const x=r.x/TILE,z=r.y/TILE;
      if(!inFrame(x,z) && !r.siteFall && r.siteY<=grade){
        r.siteY=gradeAt(x,z);
        continue;
      }
      if(r.siteFall || state.collapsed || !inFrame(x,z)){
        // 撞开临边护栏之后可以跌落，落地前仍按自身高度查询接触。
        if(r.siteY>grade){
          r.siteFall=(r.siteFall||0)+dt*15/n;
          r.siteY=Math.max(grade,r.siteY-r.siteFall*dt/n);
          if(r.siteY===grade)r.siteFall=0;
        }
        continue;
      }
      const y=stairY(x,z,r.siteY);
      if(Math.abs(y-r.siteY)>.31){r.x=ox;r.y=oz;continue;}
      r.siteY=y;
    }
    return true;
  }
  // siteY 继续描述结构层和跌落状态，钢条等凸起只改变实际落脚高度。
  function elevated(){return rat.siteY>grade+.001||!!rat.siteFall;}
  return {clear,move,elevated};
}
