// 平面、实体和幕墙使用相同楼层标识。通用陈设按真实标高换算，地下停车位直接读车队尺寸。
function newBayFixtures(bayFixture){
  const fixtures=new Map(),lining=[],pi=Math.PI;
  // The display model is cut away below grade. In play the two basements
  // have retaining walls, an enclosed transfer shaft and a full lift lobby.
  // Local north-facing view. Keep the entire 3.4 m doorway unobstructed.
  const lobbyFurniture=[
    [-3.61,.16,3.6,.29,2.88],[3.61,.16,3.6,.29,2.88],
    [-3.14,.64,2.35,.64,.46],[3.02,.59,1.51,.59,1.67],
    [-4.88,.62,1,.69,.71],[4.88,.62,1,.69,.71]
  ];
  // Collect solids from the same modelling calls as the rendered shops.
  function solid(floors,level,x,y,z,w,h,d,yaw=0,disc=false,owner=null){
    if(level==null||h<.025||w===2.4&&d<.43)return;
    const base=floors[level].y,lo=y-base-h/2;
    if(lo>2.45||lo+h<.11)return;
    if(!fixtures.has(level))fixtures.set(level,[]);
    const [wx,wz]=newBayFrame.point(x,z);
    fixtures.get(level).push([wx,wz,w,d,lo,lo+h,yaw,disc,owner]);
  }
  function contacts(p){
    for(const args of fixtures.get(p.level)||[])bayFixture(p,...args);
    // The preview lobby participates in street contacts too. Keep the jambs
    // solid on both approaches without closing the outermost metre of floor.
    for(const b of newBayShops.bays)if(b.level===p.level){
      bayFixture(p,b.x,b.z-.245,4.8,.49,0,2.45,0,false);
      bayFixture(p,b.x,b.z-.65,2.79,.39,0,.5,0,false);
      for(const s of [-1,1])bayFixture(p,b.x+s*1.878,b.z-.52,1.04,.22,0,2.42,0,false);
    }
    if(p.level===2)for(const {cx,nz,piers} of newBayArcades){
      for(const [u,v,w,h,d] of piers)bayFixture(p,cx-u,221+nz*v,w,d,0,h,0,false);
    }
    if(p.level===6)for(const [x,z,w,d,h] of lobbyFurniture)
      bayFixture(p,newBayTree.x+x,224.2+z,w,d,0,h,0,false);
    if(p.level>=2&&p.level<=4){
      for(const e of lining)if(e.level===p.level){
        bayFixture(p,e.x,e.z,e.w,.21,0,3.6,e.yaw,false,e);
        // Divide the case at the same joints as the wall. Breaching a panel
        // removes only that length of its plinth and raised back.
        for(const b of newBayShops.south[p.level]){
          if(Math.abs(e.z-.105-b.z)>.01)continue;
          const left=Math.max(e.x-e.w/2,b.x-b.w/2),right=Math.min(e.x+e.w/2,b.x+b.w/2);
          if(right<=left)continue;
          const x=(left+right)/2;
          bayFixture(p,x,b.z-b.depth/2,right-left,b.depth,0,b.base,0,false,e);
          bayFixture(p,x,b.z-.103,right-left,.206,b.base,b.height,0,false,e);
        }
      }
      const {offset,half,toe,top,steps,rail}=newBayGallery;
      for(const side of [-1,1]){
        const x=newBayTree.x+side*offset;
        if(p.level===2){
          // There is a floor under the first flight. Sample the tread and
          // lower stringers at each step instead of closing the space below.
          const run=(top-toe)/steps,rise=(newBayFrame.heights[3]-p.surfaceY)/steps;
          for(let i=0;i<steps;i++){
            const z=toe+(i+.5)*run,y=p.surfaceY+i*rise;
            // 脚下按连续坡面取高，身体前后探针允许跨一阶。板底和两侧扶手仍是实体。
            bayFixture(p,x,z,2.4,run+.002,y-.012,y+rise,0,false).tread=rise;
            for(const s of [-1,1])bayFixture(p,x+s*rail,z,.18,run,y-.135,y+rise+.93,0,false);
          }
          continue;
        }
        for(const d of [-1,1])bayFixture(p,x+d*half,221,.1,top-toe,0,1.15,0,false);
        // Keep side entries out of the stair void. The two mouths are
        // crossed on the sloped surface before ordinary room collision.
        bayFixture(p,x,221,half*2,top-toe-.96,0,3.3,0,false);
        if(p.level===4)bayFixture(p,x,toe,half*2,.1,0,1.1,0,false);
      }
      if(p.level>2){
        const {x,z,w,d}=newBayEntry();
        bayFixture(p,x,z,w+.14,d+.14,0,3.4,0,false);
        const rx=newBayAtrium.rx+.05,rz=newBayAtrium.rz+.05;
        for(let i=0;i<72;i++){
          const a=(i+.5)*pi/36,u=rx*Math.sin(a),v=rz*Math.cos(a);
          bayFixture(p,newBayTree.x+rx*Math.cos(a),221+rz*Math.sin(a),
            Math.hypot(u,v)*pi/36+.03,.15,0,newBayAtrium.top,Math.atan2(-v,-u),false,{parapet:true});
        }
      }
    }
    if(p.level===2){
      const {hub,x,z,w}=newBayEntry();
      // The street walls stop at the actual face of the entrance, not at
      // the next metre of the indoor grid. Leave the turning apron open.
      bayFixture(p,x,z,w,3.03,0,3.08,0,false);
      for(const b of [-1.86,3.48]){
        const q=CITY3D.entryPoint(hub,4.18,b);
        bayFixture(p,q.x,q.z,.19,.19,0,3.23,0,true);
      }
    }
    if(p.level===0){
      for(const x of [600,606,612,618,629,635,641])bayFixture(p,x,237.49,4.7,1,0,1.09,0,false);
      const {x,half,top,run}=newBayMarketSteps;
      for(const s of [-1,1])bayFixture(p,x+s*half,top-run/2-.3,.17,run+.75,0,1.12,0,false);
      bayFixture(p,x,top-run-.34,2*half,.23,0,1.12,0,false);
    }
    if(p.level<=4)bayFixture(p,629.15,216.5,2.78,2.78,0,3.4,0,false);
    if(p.level===1)for(const [x,z,kind] of newBayRoads.parked){
      const spec=RoadFleet.dimensions[kind];
      bayFixture(p,x,z,spec.wid*1.16,spec.len*1.16,0,1.42,0,false);
    }
  }
  return {lining,contacts,solid,clear:()=>fixtures.clear()};
}
