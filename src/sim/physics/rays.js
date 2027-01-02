function contactRays(world){
  const {min,max}=Math;
  const {distanceSq,ray,cameraRay,underside,upperSide}=ContactMath;
  const {terrain,near,candidates,solidTile,atTile,cell}=world;
  // 鼠能钻过的桌面、椅面和矮架下沿。相机必须在净空以内跟随。
  // 跳到车顶/桌面之上时，下方物体不再算头顶净空。
  function clearance(x,z,radius){
    if(!world.ready() || rat.deck || rat.stairway || G.inBuilding?.riding ||
        world.railActive())return Infinity;
    const base=terrain(x,z,G.floor),curY=base+(rat.jumpY||0);
    const mouse=world.body(),r=radius??(mouse.waist+.036);
    const minCeil=curY+mouse.height-.03;
    near(x-r,z-r,x+r,z+r,minCeil,curY+1.08);
    let top=Infinity;
    for(const b of candidates){
      const ceiling=underside(b,x,z);
      if(ceiling<minCeil || max(b.hw,b.hd)<.118 || distanceSq(b,x,z)>r*r)continue;
      top=min(top,ceiling-base);
    }
    return top;
  }
  // 井内镜头也要避开两侧的楼板。这里用绝对高度，登梯时脚下高度在不断变化。
  function slabFraction(boxes,from,to,pad){
    if(!boxes?.length)return 1;
    let first=1;
    const low=min(from.y,to.y)-pad,high=max(from.y,to.y)+pad;
    for(const b of boxes){
      if(b.low>high || b.high<low)continue;
      const d=cameraRay(b,from.x,from.y,from.z,to.x-from.x,to.y-from.y,to.z-from.z,pad);
      if(d>0 && d<first)first=d;
    }
    return first;
  }
  function cameraFraction(from,to,base,pad,opening=null){
    if(rat.bayTunnel&&!G.inBuilding){
      for(let i=1;i<=24;i++){
        const t=i/24,x=from.x+(to.x-from.x)*t,z=from.z+(to.z-from.z)*t;
        const p=world.tunnel(x,z);
        if(!p||p.d>2.54||!p.ramp&&from.y+(to.y-from.y)*t>p.y+3.08)return (i-1)/24;
      }
      return 1;
    }
    const activePlan=world.plan();
    if(activePlan?.airport&&G.inBuilding)base=world.floorY();
    if(rat.deck || world.railActive())return 1;
    let earliest=1;
    if(G.inBuilding){
      earliest=slabFraction(activePlan?.slabs,from,to,pad);
      if(world.stairs())
        return min(earliest,slabFraction(world.stairPlan()?.slabs,from,to,pad));
    }else if(max(from.y,to.y)+pad+.036>=world.wallHeight()){
      earliest=slabFraction(world.slabs(),from,to,pad+.036);
    }
    // 贯通阁楼的实物登记在底层，以同一原点查询踏面、侧梁和家具。
    const floor=rat.stairway?0:G.floor;
    if(rat.stairway)base=0;
    const x=from.x,y=from.y-base,z=from.z,dx=to.x-x,dy=to.y-from.y,dz=to.z-z;
    near(min(x,to.x)-pad,min(z,to.z)-pad,max(x,to.x)+pad,max(z,to.z)+pad,
      min(y,to.y-base)-pad,max(y,to.y-base)+pad,floor);
    // 墙体相交测试也使用与脚下相同的厚度，包含震屏后的最后一段镜头。
    for(let j=Math.floor(min(z,to.z)-pad);j<=Math.floor(max(z,to.z)+pad);j++){
      for(let i=Math.floor(min(x,to.x)-pad);i<=Math.floor(max(x,to.x)+pad);i++){
        if(opening&&opening.distance(i+.5,j+.5)<0)continue;
        if(floor===1&&beyondTerrace(i,j))continue;
        if(!solidTile(i,j,floor))continue;
        const ch=cell(i,j,floor);
        if(ch!=='#' && ch!=='V')continue;
        const t=cameraRay(atTile(i,j,floor),x,y,z,dx,dy,dz,pad);
        if(t>0 && t<earliest)earliest=t;
      }
    }
    for(const b of candidates){
      if(b.high<.28&&!b.parkTop)continue;
      const t=cameraRay(b,x,y,z,dx,dy,dz,pad);
      if(t>0 && t<earliest)earliest=t;
    }
    return earliest;
  }
  function airClear(x,z){
    const y=terrain(x,z,0),r=.55;
    near(x-r,z-r,x+r,z+r,y+2.72,y+3.65,0);
    for(const b of candidates){
      if(!b.owner?.cameraOnly&&distanceSq(b,x,z)<r*r&&underside(b,x,z)<y+3.65&&upperSide(b,x,z)>y+2.72)return false;
    }
    return true;
  }
  // 探照灯从机腹投到主角身上。矮栏可越过，顶棚、墙体和树冠都能遮挡。
  // 视线与头顶通路逐格越过网格边界，再对真实物件作精确求交。短斜线也不会越过墙角。
  function clear(x,y,z,tx,ty,tz,f,pad,ignore,skipCamera){
    const dx=tx-x,dy=ty-y,dz=tz-z;
    const sx=Math.sign(dx),sz=Math.sign(dz);
    let i=Math.floor(x),j=Math.floor(z);
    let u=dx?(i+(sx>0?1:0)-x)/dx:Infinity;
    let v=dz?(j+(sz>0?1:0)-z)/dz:Infinity;
    const du=dx?sx/dx:Infinity,dv=dz?sz/dz:Infinity;
    for(;;){
      if(solidTile(i,j,f)&&ray(atTile(i,j,f),x,y,z,dx,dy,dz,pad)<.999)return false;
      if(min(u,v)>=1)break;
      if(u<v){i+=sx;u+=du;}
      else if(v<u){j+=sz;v+=dv;}
      else{i+=sx;j+=sz;u+=du;v+=dv;}
    }
    near(min(x,tx),min(z,tz),max(x,tx),max(z,tz),min(y,ty)-.01,max(y,ty)+.01,f);
    for(const b of candidates){
      if((ignore&&(b.owner===ignore||b.carRef===ignore))||(skipCamera&&b.owner?.cameraOnly))continue;
      const t=ray(b,x,y,z,dx,dy,dz,skipCamera?pad:.002);
      if(t>.001&&t<.999)return false;
    }
    return true;
  }
  function overheadClear(x,z,height,tx,tz,target=.16){
    return clear(x,terrain(x,z,0)+height,z,tx,terrain(tx,tz,0)+target,tz,0,.012,null,true);
  }
  function sight(x,z,tx,tz,ignore=null,fromH=.28,toH=.28){
    x/=TILE;z/=TILE;tx/=TILE;tz/=TILE;
    return clear(x,terrain(x,z,G.floor)+fromH,z,tx,terrain(tx,tz,G.floor)+toH,tz,G.floor,.001,ignore,false);
  }
  return {overheadClear, sight, clearance, airClear, cameraFraction};
}
