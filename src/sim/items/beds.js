// 格子是预留空间。使用实际床垫宽度，床头朝长轴负方向，床尾留出通道。
function bedSize(w,h){
  const l=Math.max(w,h),s=Math.min(w,h);
  const L=Math.min(2.17,l-.18),D=Math.min(s>=2?1.68:.90,s-.115);
  const t=Math.min(0,(L-l)*.5+.127);
  return {L,D,t,x:w>=h?t:0,z:w>=h?0:t,yaw:w>=h?-Math.PI/2:Math.PI};
}
function bunkSize(w,h){
  return {L:Math.min(2.18,Math.max(w,h)-.16),D:Math.min(1.02,Math.min(w,h)-.13),
    x:0,z:0,yaw:w>=h?-Math.PI/2:Math.PI};
}

function householdBeds(active){
  // 以本次加载的家具表为准。换层回来会重建家具，不能保留旧模型的引用。
  const bedsByFloor=new WeakMap();
  function usableBed(o){
    return !o.broken && !o.thrown && !o.destroyed && !o.toppled && !o.collapsed &&
      active(o);
  }
  return function restPlace(owner,floor=owner.floor||0){
    const list=MAP[floor]?.objs;
    if(!list)return null;
    let beds=bedsByFloor.get(list);
    if(!beds)bedsByFloor.set(list,beds=new WeakMap());
    const saved=beds.get(owner);
    if(saved && list[saved.index]===saved.ref && usableBed(saved.ref))return saved;
    const home=owner.home||owner,box=!G.inBuilding && owner.box;
    const hx=home.x/TILE,hz=home.y/TILE;
    let nearest=null,dist=Infinity;
    for(let index=0;index<list.length;index++){
      const o=list[index];
      if((o.kind!=='bed' && o.kind!=='bunk') || !usableBed(o))continue;
      // 老城整片街区共用一张图。只在自家选床，起床点可能隔着几格家具。
      if(box && (o.x<box.x0 || o.y<box.y0 || o.x+o.w>box.x1+1 || o.y+o.h>box.y1+1))continue;
      const bunk=o.kind==='bunk',alongX=o.w>=o.h;
      const e=bunk?bunkSize(o.w,o.h):bedSize(o.w,o.h);
      if(e.L<1.7)continue;
      // CI3 mirrors beds that rest against the east wall. The pillow
      // offset and the sleeper's heading use the exact model transform.
      const facing=o.flip?-1:1;
      const x=(o.centerX??o.x+o.w/2)+facing*e.x,z=(o.centerZ??o.y+o.h/2)+facing*e.z;
      const d=(x-hx)**2+(z-hz)**2;
      if(nearest && (nearest.bunk!==bunk?bunk:d>=dist))continue;
      // 双人床选靠起床点一侧的枕头。短床稍向床头挪，脚仍在床垫内。
      const across=e.D>1.26?e.D*.25*((alongX?hz-z:hx-x)<0?-1:1):0;
      const head=facing*Math.max(0,.96-e.L/2);
      nearest={ref:o,index,bunk,x:x+(alongX?-head:across),z:z+(alongX?across:-head),
        y:bunk?.49:.50,yaw:e.yaw+(o.flip?Math.PI:0),length:e.L};
      dist=d;
    }
    if(nearest)beds.set(owner,nearest);
    return nearest;
  };
}
