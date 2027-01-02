// 分区墙、贴地覆盖物和家具拼件复用当前房间的空间索引。
function contactSurfaces(grid,current){
  const {min,max,abs}=Math;
  const {shape}=ContactMath;
  const {Grid,key,begin,candidates}=grid;
  const passage=new Set(['hole','elevator','manhole','railEntrance']);
  const floorCover=new Set(['rug','bathmat','mat','carpet','papers']);
  const pieces=new WeakMap(), rooms=new WeakMap(), retained=new WeakSet();
  const tileBox={x:0,z:0,hw:.5,hd:.5,c:1,s:0,low:0,high:3,disc:false,owner:null,tile:true};
  // 住宅预留整格的隔断两侧可贴墙而行。门洞及十字相接处保留原本的分区。
  const full={w:1,d:1},across={w:1,d:.209},along={w:.209,d:1};
  function partition(i,j,floor=0){
    const x=i-HOUSE.dx,z=j-HOUSE.dy;
    if(x<=0 || x>=25 || z<=0 || z>15)return full;
    if(floor===0){
      if(x===7&&z>=8&&z<=12)return z===8||z===12?full:along;
      if(z===12&&x>=8&&x<=12)return x===12?full:across;
    }
    if(floor===1&&z>=8){
      if(x===15)return z===8||z===15?full:along;
      if(x===12&&z===8)return full;
    }else if(x===12)return z===8||z===15 ? full:along;
    return z===8||z===15 ? across:full;
  }
  // 查询室内某格朝 (dx,dz) 方向紧邻实体墙面的准确贴合点，避免薄隔断墙或空洞处插座悬空。
  function wallFace(i,j,dx,dz,floor=G.floor){
    const cx=i+.5,cz=j+.5,pad=.011;
    if(!G.inBuilding){
      const wi=i+dx,wj=j+dz;
      if(MAP[floor]?.grid?.[wj]?.[wi]!=='#')return null;
      const m=partition(wi,wj,floor),half=dx?m.w*.5:m.d*.5;
      return {x:wi+.5-dx*(half+pad),z:wj+.5-dz*(half+pad)};
    }
    const activeRoom=current();
    if(!activeRoom)return null;
    begin();
    activeRoom.collect(min(cx,cx+dx)-.15,min(cz,cz+dz)-.15,max(cx,cx+dx)+.15,max(cz,cz+dz)+.15,.14,.36);
    let best=Infinity;
    for(let k=0;k<candidates.length;k++){
      const b=candidates[k];
      if(b.disc||b.owner?.broken||b.owner?._hidden||b.owner?.cameraOnly)continue;
      if(b.high<1.5||b.low>.14||min(abs(b.c),abs(b.s))>.05)continue;
      if(dx?(b.z0>cz-.14||b.z1<cz+.14):(b.x0>cx-.14||b.x1<cx+.14))continue;
      const face=dx>0?b.x0-cx:dx<0?cx-b.x1:dz>0?b.z0-cz:cz-b.z1;
      if(face>=.35&&face<=1.05&&face<best)best=face;
    }
    return best<Infinity?{x:cx+dx*(best-pad),z:cz+dz*(best-pad)}:null;
  }
  function atTile(i,j,floor){
    const m=G.inBuilding ? full:partition(i,j,floor);
    tileBox.x=i+.5;tileBox.z=j+.5;tileBox.hw=m.w/2;tileBox.hd=m.d/2;
    tileBox.high=G.inBuilding?3.2:floor===1?2.45:2.70;
    return tileBox;
  }
  const bounds=new WeakMap();
  function include(rect,b){
    rect.x0=min(rect.x0,b.x0);rect.x1=max(rect.x1,b.x1);
    rect.z0=min(rect.z0,b.z0);rect.z1=max(rect.z1,b.z1);
  }
  class Layer extends Grid {
    // 临时平移、转动一件已装配的家具。只移动原来的零件，保留受击归属和楼层。
    motion(o){
      const rect=bounds.get(o);
      begin();
      this.collect(rect.x0,rect.z0,rect.x1,rect.z1,rect.low,rect.high);
      const parts=[];
      for(const b of candidates)if(b.owner===o)parts.push({b,x:b.x,z:b.z,c:b.c,s:b.s});
      return e=>{
        rect.x0=rect.z0=Infinity;rect.x1=rect.z1=-Infinity;
        for(const {b,x,z,c,s} of parts){
          this.release(b);
          b.x=e[0]*x+e[8]*z+e[12];b.z=e[2]*x+e[10]*z+e[14];
          b.c=e[0]*c-e[8]*s;b.s=e[8]*c+e[0]*s;
          this.add(ContactMath.extents(b));
          include(rect,b);
        }
      };
    }
    cover(b){
      for(let j=Math.floor(b.z0);j<=Math.floor(b.z1);j++)
        for(let i=Math.floor(b.x0);i<=Math.floor(b.x1);i++){
          const id=key(i,j);
          let bin=this.covers.get(id);
          if(!bin)this.covers.set(id,bin=[]);
          bin.push(b);
        }
    }
    // 只覆盖已有模型的 X 格。没建成功或无对应模型仍走原格子。
    object(o,source=o,ox=0,oz=0,flip=false){
      if(!o||passage.has(o.kind))return;
      if(o.kind==='sand'){
        const p=sandProfile(o);
        const b=shape(o,p.x,p.z,p.w,p.h,0,p.high,0,false);
        b.profile=p;
        this.cover(b);
        (this.mounds??=[]).push(b);
        // 沙面只承载，露出的铁锹按普通零件继续登记。
      }
      const parts=pieces.get(source);
      if(!parts?.length)return;
      if(floorCover.has(o.kind)){
        // 地垫、纸张只抬高脚底，不拦路。按格检索，再检查实际边缘。
        for(const p of parts){
          if(p.high>.06)continue;
          const b=shape(o,p.x+ox,p.z+oz,p.w,p.d,p.low,p.high,p.yaw,p.disc);
          this.cover(b);
        }
        return;
      }
      let count=0;
      const rect={x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity,low:Infinity,high:0};
      for(const p of parts){
        // 反向模板的中心和铰链与渲染实例共用绕 Y 轴的半圈旋转。
        const b=flip?shape(o,ox-p.x,oz-p.z,p.w,p.d,p.low,p.high,p.yaw+Math.PI,p.disc):
          shape(o,p.x+ox,p.z+oz,p.w,p.d,p.low,p.high,p.yaw,p.disc);
        if(p.closedLid)b.closedLid=p.closedLid;
        include(rect,b);
        rect.low=min(rect.low,b.low);rect.high=max(rect.high,b.high);
        if(p.yawAt){
          b.hinge=p;
          b.restYaw=flip?Math.PI:0;
          b.ax=ox+(flip?-p.pivotX:p.pivotX);b.az=oz+(flip?-p.pivotZ:p.pivotZ);
          const swept=Math.hypot(abs(p.du)+b.hw,abs(p.dv)+b.hd);
          b.x0=b.ax-swept;b.x1=b.ax+swept;b.z0=b.az-swept;b.z1=b.az+swept;
        }
        if(!rect.hasTop&&ItemPlatforms.bearsWeight(b))rect.hasTop=true;
        this.add(b);
        if(b.low<.9 && b.high>.10)count++;
      }
      if(count)bounds.set(o,rect);
      if(count && o.solid!==false && !o.bypassTile && !floorCover.has(o.kind)){
        for(let j=o.y;j<o.y+(o.h||1);j++)for(let i=o.x;i<o.x+(o.w||1);i++)this.cells.set(key(i,j),o);
      }
    }
  }
  function room(plan){
    let r=rooms.get(plan);
    if(!r){r=new Layer();rooms.set(plan,r);}
    return r;
  }
  function record(owner,x,z,w,d,low,high,yaw=0,disc=false){
    if(!owner || typeof owner!=='object' || passage.has(owner.kind) || high<=.008 || low>2.75 || !(w>0))return;
    if(disc)d=w;
    if(!(d>0))return;
    // 忽略薄贴纸、阴影和不构成轮廓的零碎装饰。
    if(!floorCover.has(owner.kind) && (high<.105 || (max(w,d)<.065 && high-low<.13)))return;
    let list=pieces.get(owner);
    if(!list)pieces.set(owner,list=[]);
    const part={x,z,w,d,low,high,yaw,disc};
    list.push(part);
    return part;
  }
  function wall(plan,x,y,z,w,h,d,yaw,panel){
    const layer=room(plan);
    const b=shape(panel||null,x,z,w,d,y-h/2,y+h/2,yaw,false);
    b.tile=!!panel&&panel.portal==null&&!panel.bypassTile;
    if(panel && (!panel.outer || panel.parapet) && Number.isFinite(panel.tx+panel.tz))layer.cells.set(key(panel.tx,panel.tz),panel);
    layer.add(b);
    const i=Math.floor(x),j=Math.floor(z);
    const gx=i-plan.x0,gz=j-plan.y0;
    if(gx>0 && gz>0 && gz<plan.h-1 && gx<plan.w-1 &&
        plan.grid[gz][gx]==='#' && y-h/2<.14 && y+h/2>.28){
      // 预留格已交给实际构件碰撞。家具仍保留形状和损坏归属，不能把整格重新变成墙。
      const id=key(i,j);
      if(layer.cells.get(id)!==true||panel?.panel)layer.cells.set(id,panel||true);
    }
    if(panel && panel.solid!==false && !floorCover.has(panel.kind) && Number.isFinite(panel.x+panel.y) &&
        plan.grid[panel.y-plan.y0]?.[panel.x-plan.x0]==='X'){
      for(let cj=panel.y;cj<panel.y+(panel.h||1);cj++)
        for(let ci=panel.x;ci<panel.x+(panel.w||1);ci++)layer.cells.set(key(ci,cj),panel);
      let rect=bounds.get(panel);
      if(!rect){rect={x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity,low:Infinity,high:-Infinity};bounds.set(panel,rect);}
      include(rect,b);
      rect.low=min(rect.low,b.low);rect.high=max(rect.high,b.high);
    }
  }
  return {Layer, key, begin, candidates, passage, pieces, rooms, retained, bounds, partition, wallFace, atTile, room, record, wall};
}
