// 室内以一米一格记录占地。门、井道、家具和成组设备共用通行检查及楼层坐标。
const RoomLayout = (() => {
  'use strict';
  const {hashStr,clamp}=CityMath;
  const PROGRAMS = {
    lobby: {
      label: '大堂', floor: '.', light: 0xffc078,
      wall: 0x6e5c48, outer: 0x93826a, accent: 0xb08a4a
    },
    office: {
      label: '办公', floor: 'r', light: 0xd8e6ff,
      wall: 0x7a8492, outer: 0x9aa4b0, accent: 0x5f8aa8
    },
    apartment: {
      label: '公寓', floor: '.', light: 0xffc890,
      wall: 0x74604c, outer: 0x8e7660, accent: 0xa07850
    },
    hotel: {
      label: '酒店', floor: 'r', light: 0xffbf86,
      wall: 0x6a5646, outer: 0x8c745e, accent: 0xb08a52
    },
    retail: {
      label: '零售', floor: ',', light: 0xffe0b0,
      wall: 0x6c6a60, outer: 0x8e8a7c, accent: 0xa85a48
    },
    restaurant: {
      label: '餐饮', floor: '.', light: 0xffb46a,
      wall: 0x6a4e3e, outer: 0x8a6a50, accent: 0xb07040
    },
    pitch: {
      label: '足球场', floor: 'a', light: 0xfff5d9,
      wall: 0x246c69, outer: 0x143946, accent: 0xd4994a
    },
    gym: {
      label: '健身', floor: 'a', light: 0xcfe8ff,
      wall: 0x4e565c, outer: 0x6e7880, accent: 0x59b0a0
    },
    data: {
      label: '机房', floor: 'c', light: 0x9fd8ff,
      wall: 0x3e4856, outer: 0x5a6674, accent: 0x4a90b8
    },
    parking: {
      label: '停车', floor: 'g', light: 0xc8d8e8,
      wall: 0x565a5e, outer: 0x74787a, accent: 0xc8b040
    },
    industrial: {
      label: '工业', floor: 'g', light: 0xd8e0e8,
      wall: 0x5a5c58, outer: 0x7a7c74, accent: 0xb07a38
    },
    mechanical: {
      label: '设备层', floor: 'c', light: 0xb8d0e0,
      wall: 0x4e5458, outer: 0x6c7276, accent: 0x8a9a48
    },
    roof: {
      label: '屋顶', floor: 'g', light: 0x9fb4e0,
      wall: 0x5e6058, outer: 0x7e8076, accent: 0x5a8a5a
    },
    medical: {
      label: '医疗', floor: ',', light: 0xe8f4ff,
      wall: 0x6a7478, outer: 0x929ca0, accent: 0x5aa8a0
    },
    school: {
      label: '学校', floor: '.', light: 0xffe8c0,
      wall: 0x6e6250, outer: 0x94866c, accent: 0x4a7a9a
    },
    club: {
      label: '俱乐部', floor: 'r', light: 0xff9a7a,
      wall: 0x4c4048, outer: 0x6e5c64, accent: 0xc05a78
    },
    observatory: {
      label: '观景台', floor: 'c', light: 0xbfd4ff,
      wall: 0x5a6068, outer: 0x808890, accent: 0x7a9ac0
    }
  };
  // 只有铺在地面的物件可以与家具共格，椅子、花盆和行李也有实体碰撞。
  const SOFT_KINDS = { rug: 1, parkingline: 1 };
  function newGrid(w, h, floorChar){
    const g = [];
    for (let y = 0; y < h; y++){
      const row = [];
      for (let x = 0; x < w; x++){
        row.push((x === 0 || y === 0 || x === w - 1 || y === h - 1) ? '#' : floorChar);
      }
      g.push(row);
    }
    return g;
  }
  function inRect(x, y, r){
    return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  }
  function rectsOverlap(a, b){
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  // 紧凑楼和商场都采用薄外墙，地板边缘一圈可以走动。入口和井道跨层对齐。
  function roomPoint(p,gx,gy,extra){
    const x=p.x0+gx+.5,y=p.y0+gy+.5;
    return {x,y,wx:x*TILE,wz:y*TILE,gx,gy,...extra};
  }
  function furnishingRecord(p,kind,x,y,w,h,solid,extra){
    return {kind,x:p.x0+x,y:p.y0+y,w,h,floor:p.level,solid,
      seed:hashStr([p.seed,kind,x,y].join('/'))>>>0,...extra};
  }
  function fitRoom(p,kind,x,y,w=1,h=1,opts={}){
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
      if(p.grid[j]?.[i]==null || /[#X]/.test(p.grid[j][i]))return false;
    }
    const obj=furnishingRecord(p,kind,x,y,w,h,true,opts);
    p.objs.push(obj);
    if(obj.solid)for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)p.grid[j][i]='X';
    return obj;
  }
  function installCore(plan,b){
    if(!b.core)return;
    for(const kind of ['elevator','stairs']){
      const q=b.core[kind];
      if(!q)continue;
      plan[kind]={...q,front:'S',name:kind.toUpperCase()};
      const attrs={core:true};
      if(!plan.meta.thinWalls)attrs.seed=kind==='stairs'?2:1;
      fitRoom(plan,kind,q.gx,q.gy,q.w,q.h,attrs);
    }
  }
  function entranceCell(plan){
    if(plan.exit)return plan.exit;
    const q=plan.elevator||plan.stairs||plan.arrivalStairs;
    if(q.landingX!=null)return {gx:Math.floor(q.landingX)-plan.x0,gy:Math.floor(q.landingZ)-plan.y0};
    return {gx:q.gx,gy:q.gy+q.h};
  }
  function openRoom(p,b){
    const {w,h}=p, mall=b.complex;
    const ent=p.entrance=entranceInfo(p,b);
    const dx=ent.insideX=clamp(ent.x-p.x0,0,w-1);
    const dy=ent.insideY=clamp(ent.y-p.y0,0,h-1);
    for(const row of p.grid)row.fill(PROGRAMS[p.program].floor);
    p.meta={compact:!mall,thinWalls:true,seed:p.seed,openPlan:true,roomCount:0};
    if(p.level===(b.streetLevel||0))p.exit=roomPoint(p,dx,dy,{side:ent.dir});
    const n=b.core?.stairs?.w||2;
    const front=b.core?b.core.stairs.gy+b.core.stairs.h:Math.floor(h/2);
    p._corridor={y0:front,y1:Math.min(h-1,front+1),walkY:front,walkY2:Math.min(h-1,front+1)};
    installCore(p,b);
    return {ent,dx,dy,front,n};
  }
  function innerDoor(plan,x,y,axis,span,side){
    const w=axis==='h'?span:1,h=axis==='v'?span:1;
    const d=roomPoint(plan,x,y,{axis,side,w,h});
    d.x+=(w-1)/2;d.y+=(h-1)/2;d.wx=d.x*TILE;d.wz=d.y*TILE;
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)plan.grid[j][i]=PROGRAMS[plan.program].floor;
    plan.doors.push(d);
    return d;
  }
  function entranceInfo(plan, building){
    const {dir,x:ex,y:ey,wx,wz}=building.entrance;
    /* entrance.x/y 是 footprint 外的贴墙人行道格。反向第一格是外墙
       （footprint 边界仍是 '#'），第二格才是室内可走地板。 */
    let ix = Math.round(ex - plan.x0);
    let iy = Math.round(ey - plan.y0);
    const outside = (ex < plan.x0 || ex > plan.x1 || ey < plan.y0 || ey > plan.y1);
    const step = outside ? 2 : 1;
    if (dir === 'S') iy -= step;
    else if (dir === 'N') iy += step;
    else if (dir === 'E') ix -= step;
    else if (dir === 'W') ix += step;
    ix = clamp(ix, 1, plan.w - 2);
    iy = clamp(iy, 1, plan.h - 2);
    return {
      x: ex, y: ey, dir: dir,
      wx,wz,
      insideX: ix, insideY: iy
    };
  }

  function carveEntrance(plan,ent){
    const {w,h,grid:g,_corridor:c}=plan;
    const ix=ent.insideX,iy=ent.insideY;
    const side=ent.dir==='E'||ent.dir==='W';
    const nx=ent.dir==='E'?-1:ent.dir==='W'?1:0;
    const ny=ent.dir==='S'?-1:ent.dir==='N'?1:0;
    const path=plan._entryPath=[];
    function clear(x,y){
      if(x<=0||x>=w-1||y<=0||y>=h-1)return;
      if(g[y][x]!=='#')path.push([x,y]);
    }
    // 门厅的进深朝室内，四个朝向共用同一尺寸。保留侧面的完整隔墙。
    for(let t=0;t<3;t++)for(let s=-1;s<=1;s++)clear(ix+t*nx+s*ny,iy+t*ny+s*nx);
    plan._entryHall={x:Math.max(1,ix+Math.min(0,2*nx)-Math.abs(ny)),
      y:Math.max(1,iy+Math.min(0,2*ny)-Math.abs(nx)),w:3,h:3};
    const mx=side?Math.floor(w/2):ix;
    const end=c.walkY;
    for(let x=Math.min(mx,ix);x<=Math.max(mx,ix);x++){
      clear(x,iy);clear(x,iy===c.walkY?iy+1:iy-1);
    }
    for(let y=Math.min(end,iy);y<=Math.max(end,iy);y++){
      clear(mx,y);clear(mx>1?mx-1:mx+1,y);
    }
  }

  /* =========================================================
     占用表 / 家具放置
     ========================================================= */
  // 一圈哨兵隔离边界。家具布置和曲面建筑的一米步行网使用同一套连通性检查。
  function connectivity(plan){
    const {w,h,grid:g}=plan;
    const pitch=w+2, open=new Uint8Array(pitch*(h+2));
    const queue=new Int32Array(w*h),seen=new Uint8Array(open.length);
    const cell=(x,y)=>x+1+(y+1)*pitch;
    const origin=entranceCell(plan);
    const start=cell(origin.gx,origin.gy);
    let free=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const ch=g[y][x];
      if(ch!=='#'&&ch!=='X'&&ch!=='V'&&ch!=='~'){open[cell(x,y)]=1;free++;}
    }
    function reached(){
      if(!open[start])return 0;
      seen.fill(0);
      let count=1;
      queue[0]=start;seen[start]=1;
      for(let i=0;i<count;i++){
        const n=queue[i];
        if(open[n-1]&&!seen[n-1]){seen[n-1]=1;queue[count++]=n-1;}
        if(open[n+1]&&!seen[n+1]){seen[n+1]=1;queue[count++]=n+1;}
        if(open[n-pitch]&&!seen[n-pitch]){seen[n-pitch]=1;queue[count++]=n-pitch;}
        if(open[n+pitch]&&!seen[n+pitch]){seen[n+pitch]=1;queue[count++]=n+pitch;}
      }
      return count;
    }
    return {pitch,open,cell,seen,free,reached};
  }
  function buildOcc(plan){
    const {w,h,grid:g}=plan, thin=plan.meta.thinWalls;
    const lanes=plan.lanes ||= new Uint8Array(w*h);
    const margin=thin?0:1;
    const at=(x,y)=>x+y*w;
    const protect=(x,y)=>{
      if(x>=0&&x<w&&y>=0&&y<h)lanes[at(x,y)]=1;
    };
    const rooms=plan._rooms||[];
    for(const o of plan.objs){
      if(!o.solid)continue;
      const x=o.x-plan.x0,y=o.y-plan.y0;
      for(let j=y;j<y+o.h;j++)for(let i=x;i<x+o.w;i++)g[j][i]='X';
    }
    for(const q of [plan.stairs,plan.elevator]){
      if(!q)continue;
      for(let y=q.gy+q.h;y<=q.gy+q.h+1;y++)
        for(let x=q.gx;x<q.gx+q.w;x++)protect(x,y);
    }
    if(!thin){
      const {walkY,walkY2}=plan._corridor;
      for(let y=walkY;y<=walkY2;y++)for(let x=1;x<w-1;x++)protect(x,y);
      for(const [x,y] of plan._entryPath||[])protect(x,y);
      // 从北排房门到走廊的短支路。两井道之间的剩余区域仍可作起居厅或接待处。
      for(const d of plan.doors)if(d.side==='N'){
        for(let y=d.gy;y<walkY;y++)for(let i=0;i<d.w;i++)protect(d.gx+i,y);
      }
    }
    if(plan.exit)protect(plan.exit.gx,plan.exit.gy);
    if(plan.atrium){
      const {x,y,w:aw,h:ah}=plan.atrium;
      for(let j=y-1;j<=y+ah;j++)for(let i=x-1;i<=x+aw;i++)protect(i,j);
    }

    // 先修复建筑骨架，再逐组检查家具与门洞的通行。
    let {pitch,open,cell,seen,free,reached}=connectivity(plan);
    if(!thin){
      while(reached()<free){
        let door=null;
        for(let y=1;!door&&y<h-1;y++)for(let x=1;x<w-1;x++){
          if(g[y][x]!=='#')continue;
          const n=cell(x,y);
          for(const step of [pitch,1]){
            if(open[n-step]&&open[n+step]&&seen[n-step]!==seen[n+step]){
              door={x,y,axis:step===pitch?'h':'v'};break;
            }
          }
          if(door)break;
        }
        if(!door)break;
        const {x,y,axis}=door;
        open[cell(x,y)]=1;free++;
        g[y][x]=PROGRAMS[plan.program].floor;
        plan.doors.push(roomPoint(plan,x,y,{axis,w:1,h:1,side:'passage'}));
      }
    }
    // 每扇门两侧保留完整的开口和转身位置，包含两米门洞的第二列。
    for(const d of plan.doors){
      const dx=d.axis==='v'?1:0,dy=1-dx;
      for(let i=0;i<(dx?d.h:d.w);i++)for(let step=-1;step<=1;step++)
        protect(d.gx+dy*i+dx*step,d.gy+dx*i+dy*step);
    }

    const decal=new Uint8Array(w*h);
    const caps=rooms.map(r=>Math.max(6,Math.floor(.26*(r.w*r.h-(r.enSuite?16:0)))+(r.enSuite?4:0)));
    const ground=plan.level===0;
    const ratio={apartment:ground?.24:.21,hotel:.22,restaurant:ground?.25:.21,retail:ground?.25:.20,
      school:.21,medical:.19,lobby:ground?.26:.16,industrial:.17,parking:ground?.35:.29,observatory:.15,roof:.15};
    let capacity=plan.work||plan.atrium?free:Math.ceil(free*(plan.shopSuite ? .26 : ratio[plan.program]||.20));
    if(ground&&!plan.atrium){
      const minWalkable=Math.max(64,Math.ceil(.54*w*h));
      capacity=Math.min(capacity,Math.max(0,free-minWalkable));
    }
    // 单独记住每件实物的一个操作面，未指定时优先共享已有走道。
    // 不把冰箱或桌椅转向墙壁，也不让后放的小件占住唯一可用的那一面。
    function accessOf(item){
      const {x,y,w:ow,h:oh,access}=item;
      let best=-1;
      const edge=(dx,dy)=>{
        const len=dy?ow:oh;
        for(let i=0;i<len;i++){
          const x1=x+(dx<0?-1:dx>0?ow:i),y1=y+(dy<0?-1:dy>0?oh:i);
          if(!open[cell(x1,y1)])continue;
          const k=at(x1,y1);
          if(lanes[k])return k;
          if(best<0)best=k;
        }
        return -1;
      };
      if(access){
        const k=edge(access[0],access[1]);
        return k>=0?k:best;
      }
      for(const dir of accessDirs){
        const k=edge(dir[0],dir[1]);
        if(k>=0)return k;
      }
      return best;
    }
    const accessDirs=[[0,1],[0,-1],[1,0],[-1,0]];
    plan._group=function(list){
      let area=0;
      const claims=[];
      for(const item of list){
        const {x,y,w:ow,h:oh,kind}=item;
        if(x<margin||y<margin||x+ow>w-margin||y+oh>h-margin)return null;
        const flat=SOFT_KINDS[kind]||item.decal;
        if(!flat){
          area+=ow*oh;
          // 补充设备最后放置，数量由楼层模板限定，仍须通过所有净空与寻路检查。
          if(area>capacity&&kind!=='activity')return null;
        }
        for(let j=y;j<y+oh;j++)for(let i=x;i<x+ow;i++){
          const k=at(i,j);
          if(!open[cell(i,j)]||decal[k]||(!flat&&lanes[k]))return null;
        }
        if(flat)continue;
        const id=rooms.findIndex(r=>inRect(x,y,r));
        if(id>=0){
          claims[id]=(claims[id]||0)+ow*oh;
          // 房间的家具配额用满后仍可容纳主题物件，所有碰撞和通行检查照常执行。
          if(claims[id]>caps[id]&&kind!=='activity')return null;
        }
      }
      const changed=[];
      for(const item of list){
        if(SOFT_KINDS[item.kind]||item.decal)continue;
        for(let j=item.y;j<item.y+item.h;j++)for(let i=item.x;i<item.x+item.w;i++){
          const n=cell(i,j);
          if(open[n]){open[n]=0;changed.push(n);}
        }
      }
      const clear=[];
      let valid=changed.length===area;
      if(valid)for(const item of list){
        if(SOFT_KINDS[item.kind]||item.decal)continue;
        const k=accessOf(item);
        if(k<0){valid=false;break;}
        clear.push(k);
      }
      if(!valid || (area && reached()!==free-area)){
        for(const n of changed)open[n]=1;
        return null;
      }
      free-=area;capacity-=area;
      for(const k of clear)lanes[k]=1;
      for(let i=0;i<claims.length;i++)if(claims[i])caps[i]-=claims[i];
      const added=[];
      for(const item of list){
        const {kind,x,y,w:ow,h:oh}=item;
        const solid=!SOFT_KINDS[kind]&&!item.decal;
        const o=furnishingRecord(plan,kind,x,y,ow,oh,solid,{front:1,...item.extra});
        if(item.device){
          const {type,theme,flip}=item.device;
          const devices=type==='activity'?plan.activities:(plan.shopDevices ||= []);
          devices.push({type,theme,x,y,w:ow,cx:x+ow/2,cy:y+.5,rot:flip?Math.PI:0});
        }else plan.objs.push(o);
        added.push(o);
        for(let j=y;j<y+oh;j++)for(let i=x;i<x+ow;i++){
          // 设备只在排布时占用 open，运行时由 CONTACT3 管碰撞，破坏后不留隐形墙。
          if(item.device)protect(i,j);
          else if(solid)g[j][i]='X';
          else decal[at(i,j)]=1;
        }
      }
      return added;
    };
    plan._place=function(kind,x,y,ow,oh,opts={}){
      return plan._group([{kind,x,y,w:ow,h:oh,...opts}])?.[0]||null;
    };
  }
  // The plan keeps a one-metre reservation per partition, but its visible
  // face is only 10–17 cm from the centre line. Align the back of a cabinet
  // with that face. Keep grid coordinates stable for paths and saved damage.
  const wallDepth={fridge:.32,stove:.32,counter:.32,sink:.31,washer:.4,
    wardrobe:.4,cabinet:.4,bookshelf:.42,tv:.44,basin:.31,sideboard:.36,shoerack:.4,shelf:.3};
  function alignBacks(p){
    const g=p.grid;
    for(const o of p.objs){
      if(o.core||o.fixture||o.showcase||p.work||p.atrium)continue;
      const x=o.x-p.x0,y=o.y-p.y0;
      if(o.kind==='bed'||o.kind==='nightstand'){
        const edge=o.kind==='bed'?(o.flip?1:-1):g[y][x-1]==='#'?-1:g[y][x+o.w]==='#'?1:0;
        if(!edge)continue;
        let flush=true;
        for(let j=y;j<y+o.h;j++)if(g[j][edge>0?x+o.w:x-1]!=='#')flush=false;
        if(flush)o.centerX=o.x+o.w*.5+edge*.29;
        continue;
      }
      const inset=wallDepth[o.kind];
      if(!inset)continue;
      if(o.w===1&&o.h>1){
        const back=o.flip?1:-1;
        let flush=true;
        for(let j=y;j<y+o.h;j++)if(g[j]?.[x+back]!=='#')flush=false;
        if(flush)o.centerX=o.x+.5+back*inset;
        continue;
      }
      if(o.h!==1)continue;
      const dz=o.flip?1:-1;
      if(o.kind==='bookshelf'&&g[y-1]?.[x]!=='#'&&g[y+1]?.[x]==='#')o.flip=true;
      const back=o.flip?1:dz;
      let flush=true;
      for(let i=x;i<x+o.w;i++)if(g[y+back]?.[i]!=='#')flush=false;
      if(flush)o.centerZ=o.y+.5+back*inset;
    }
  }

  function finishPlan(p){
    alignBacks(p);
    // 家具与通行网格在同一笔布局提交里更新。缓存只保留楼层数据，不持有寻路工作区。
    delete p._place;delete p._group;
    const core=q=>({x:q.gx,y:q.gy,w:q.w,h:q.h});
    p.meta.core=p.stairs?{elevator:p.elevator&&core(p.elevator),stairs:core(p.stairs)}:null;
    p.rooms=[...(p._rooms||[]),...(p._featureRooms||[]).filter(r=>r.feature)];
    p.meta.roomCount=p.rooms.length;
    p.meta.openPlan=!p.rooms.length;
  }
  // 门扇前预留的是可站立的格子，和井道本身分开。楼梯的上行、下行分列左右。
  function placeLandings(p){
    LANDING3.layout(p);
    for(const k of [p.elevator,p.stairs,p.arrivalStairs]){
      if(!k)continue;
      if(k.landingX!=null){
        k.approach={gx:Math.floor(k.landingX)-p.x0,gy:Math.floor(k.landingZ)-p.y0,
          x:k.landingX*TILE,y:k.landingZ*TILE};
        continue;
      }
      const gx=k.gx,gy=k.gy+k.h;
      k.approach={gx,gy,x:k.wx,y:(p.y0+gy+.5)*TILE};
    }
    const origin=p.exit || (p.elevator||p.stairs||p.arrivalStairs).approach;
    p.spawn={gx:origin.gx,gy:origin.gy,x:origin.wx??origin.x,y:origin.wz??origin.y};
    const kinds=Array.from(new Set(p.objs.map(o=>o.kind))).sort();
    Object.assign(p.meta,{kinds:kinds.length,kindList:kinds,objects:p.objs.length,
      coverage:1,gridCount:p.w*p.h,corridor:{y0:p._corridor.y0,y1:p._corridor.y1}});
  }

  return {PROGRAMS, newGrid, inRect, rectsOverlap, roomPoint, furnishingRecord, fitRoom, installCore, entranceCell, openRoom, placeLandings, innerDoor, entranceInfo, carveEntrance, connectivity, buildOcc, finishPlan};
})();
if (typeof module !== 'undefined') module.exports = RoomLayout;
