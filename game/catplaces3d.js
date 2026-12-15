/* 街面坐标以米计，含旧城一楼和北岸负坐标。只管地形与用途，
   角色碰撞、门扇和家具仍由移动与选窝时的实体检查处理。 */
const CATPLACES = (function(){
  'use strict';
  const city=CITY3D, old=city.LEGACY;
  const noHome=new Set([
    'pool','fountain','construction','loading','busterminal','wastetransfer',
    'substation','walled','openstorage','containeryard','railsiding','compost',
    'understorage','dock','pier','boardwalk','bikeshare','basketball','tennis',
    'skate','underskate','dogpark'
  ]);
  const edgeOnly=new Set(['parking','underparking','market','nightmarket','tempmarket',
    'cafe','newsstands','opencinema','playground']);
  // clearway 覆盖站口和转弯平台。楼梯后半段也要留空，尤其是地下站的开口。
  const stairwells=new Set(),stride=city.COLS+128;
  for(const hub of city.stations){
    const p=city.entryPoint(hub,0,5.6),cx=Math.floor(p.x),cz=Math.floor(p.z);
    for(let j=cz-5;j<=cz+5;j++)for(let i=cx-5;i<=cx+5;i++){
      const {a,b}=city.entryLocal(hub,i+.5,j+.5);
      if(Math.abs(a)<2.3 && b>=2.4 && b<8.95)stairwells.add(j*stride+i);
    }
  }
  function ground(i,j){
    return i<0 || j<0 ? city.fringe.cell(i,j) : MAP.ground.grid?.[j]?.[i];
  }
  function wet(ch){
    return ch==null || ch==='~' || ch==='w2' || ch==='pit';
  }
  function inset(f,x,z){
    return Math.min(x-f.x0,z-f.y0,f.x1+1-x,f.y1+1-z);
  }

  // 即使追逐时也不下水。按 citygreen3d 的池沿与喷泉水面计算，
  // 保留周围铺装，跳过被鱼市或机场替换、实际未绘制的设施。
  function hard(x,z){
    if(wet(ground(Math.floor(x),Math.floor(z))))return true;
    const f=city.fillAt(x,z);
    if(!f || (f.kind!=='pool' && f.kind!=='fountain') || STREET_SPACE.reservedLot(f))return false;
    const short=Math.min(f.w,f.h);
    if(f.kind==='pool')return inset(f,x,z)>=(short<3.2 ? .6 : 1);
    const r=Math.min(3,short*.34,Math.max(f.w,f.h)*.24);
    const dx=x-f.x0-f.w/2,dz=z-f.y0-f.h/2;
    return r<.8 ? Math.max(Math.abs(dx),Math.abs(dz))<=.5 : dx*dx+dz*dz<=(r-.35)**2;
  }

  // 旧城的商场、车场和住宅入口不在新城 fillAt 里。每次建图只标一次。
  const legacy=new Int8Array(old.w*old.h);
  let indexed;
  function indexLegacy(grid){
    indexed=grid;
    legacy.fill(0);
    for(let row=0;row<CITY.blocksY.length;row++)for(let col=0;col<CITY.blocksX.length;col++){
      const kind=LOT_PLAN[row][col];
      if(!['mall','supermarket','lot','construction'].includes(kind))continue;
      const [x0,x1]=CITY.blocksX[col],[z0,z1]=CITY.blocksY[row];
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
        const edge=x===x0 || x===x1 || z===z0 || z===z1;
        legacy[z*old.w+x]=edge && kind!=='construction' ? 1 : -1;
      }
      if(kind==='mall')entrance(x0+1,x1-1,z1-1);
    }
    // 老宅和邻居的对外门都在南墙，一栋住宅可有多个门洞。
    function entrance(left,right,z,front=z+1){
      for(let x=left;x<=right;x++){
        if(grid[z][x]==='#')continue;
        for(let j=z-1;j<=front;j++)legacy[j*old.w+x]=-1;
      }
    }
    entrance(HX(1),HX(HOUSE.iw),HY(15));
    for(const b of RESIDENCES)entrance(b.bx0,b.bx1,b.by1);
    for(const b of SUPERMARKETS)entrance(b.bx0,b.bx1,b.by1,b.y1);
    for(const o of MAP.ground.objs){
      if(!['stairs','sewer','hole','pipe','escalator','parkingline','parkedcar'].includes(o.kind))continue;
      const pad=o.kind==='stairs' || o.kind==='escalator' ? 1 : 0;
      for(let z=o.y-pad;z<o.y+o.h+pad;z++)for(let x=o.x-pad;x<o.x+o.w+pad;x++)legacy[z*old.w+x]=-1;
    }
  }

  // 自主活动只在非负分的地点进行。不能只查地表字符，停车场与胡同
  // 共用 a，栈桥、人行道和部分桥面也共用 y。
  function outdoor(x,z){
    if(!MAP.ground.grid)return -1;
    const i=Math.floor(x),j=Math.floor(z),ch=ground(i,j);
    if(wet(ch) || BLOCK.has(ch) || ch==='=')return -1;
    if(city.site?.sanctuary(x,z))return z<city.site.offshore.land ? 1.25 : -1;
    // 与街具共用机场全域、站口、建筑门前通道的边界。
    if(STREET_SPACE.clearway(x,z) || stairwells.has(j*stride+i))return -1;
    if(city.bridgeAt(x,z) || city.pierAt(x,z) || city.railMarginAt(x,z) || city.railBedAt(x,z) ||
       city.worksite.contains(x,z,1) || city.worksite.access(x,z))return -1;
    if(city.isTrafficIsland(x,z) || CR3.carriageAt(x,z,-2,.16) || CITYDECK.below(x,z,2.85))return -1;
    if(i>=0 && j>=0 && i<old.w && j<old.h){
      if(isRoadCell(i,j))return -1;
      if(indexed!==MAP.ground.grid)indexLegacy(MAP.ground.grid);
      const flag=legacy[j*old.w+i];
      if(flag)return flag<0 ? -1 : .05;
    }else if(city.buildingAt(i,j))return -1;
    if(STREET_SPACE.inMarket(x,z))return 1.45;
    const f=city.fillAt(i,j);
    if(f){
      if(noHome.has(f.kind))return -1;
      if(edgeOnly.has(f.kind))return inset(f,x,z)<=1 ? .05 : -1;
      if(f.kind==='fishmarket')return 1.45;
      if(f.kind==='courtyard')return 1.25;
    }
    switch(ch){
      case 'g': return -1;
      case 'o': return 1.25;
      case 'z': return 1.1;
      case 'a': return 1;
      case 'y': return .45;
      case 'c': return .25;
      default: return .85;
    }
  }
  return {outdoor,hard};
})();
