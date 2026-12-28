// 从楼层模板提取结构，0 为挑空或井道，1 为楼板，2 为交通核心和设备基础，3 为直接落地的楼面。
function floorLayout(plan,shape){
  const {w,h:d,x0,y0:z0,level}=plan;
  const slab=new Uint8Array(w*d);
  const a=plan.atrium;
  const cores=[plan.stairs,plan.arrivalStairs,...(plan.skyElevators||[plan.elevator])].filter(Boolean);
  for(let z=0;z<d;z++)for(let x=0;x<w;x++){
    const i=z*w+x;
    if(level&&a&&x>=a.x&&z>=a.y&&x<a.x+a.w&&z<a.y+a.h)continue;
    slab[i]=shape?shape(x,z):1;
    if(!slab[i])continue;
    for(const c of cores){
      if(x<c.gx||z<c.gy||x>=c.gx+c.w||z>=c.gy+c.h)continue;
      slab[i]=level?0:2;
      break;
    }
  }
  return {x0,z0,w,d,slab,level,base:plan.floorY,suspended:level>0};
}

// 两侧的终止线分别取实际柱列。连接关系只跨越共用这些柱列的楼层。
function wingBays({x0,z0,x1,z1},limits,linked=()=>true){
  const bays=new Map();
  for(const side of ['n','s'])for(const face of ['w','e']){
    const edge=limits[side];
    const region={bay:true,x0:face==='w'?x0:edge.e,x1:face==='w'?edge.w:x1,
      z0:side==='n'?z0:edge.z,z1:side==='n'?edge.z:z1};
    bays.set(side+face,{region:()=>region,linked});
  }
  return bays;
}
function cornerBays(bounds,linked){
  const {x0,z0,x1,z1}=bounds;
  const x=Math.floor((x0+x1)/2),edge={w:x,e:x,z:Math.floor((z0+z1)/2)};
  return wingBays(bounds,{n:edge,s:edge},linked);
}
function buildingFrame(b){
  if(b.legacy)return oldTownFrame(b);
  if(b.musicHall)return musicHallStructure(b);
  if(b.stadium)return jinghuStructure(b);
  if(b.newBay)return newBayStructure(b);
  if(b.wanxinli)return wanxinliStructure(b);
  if(b.marina)return marinaStructure(b);
  if(b.airport)return terminalStructure(b);
  if((b.skyline||b.hospital||b.tvTower||b.policeStation||b.museum)){
    const floors=b.floors.map((_,level)=>{
      const p=FloorPlans.generate(b,level);
      return floorLayout(p,(i,j)=>p.lanes[j*p.w+i]);
    });
    return {floors,bays:cornerBays({x0:b.x0,x1:b.x1+1,z0:b.y0,z1:b.y1+1})};
  }
  const floors=b.floors.map((_,i)=>floorLayout(FloorPlans.generate(b,i)));
  return {floors,bays:cornerBays({x0:b.x0,x1:b.x1+1,z0:b.y0,z1:b.y1+1})};
}

function wallSupports(){
  const zones=new Map(),cellToZones=new Map();
  const bind=(id,tx,tz)=>{
    const k=BuildingDamage.key(0,tx,tz);
    let z=zones.get(id);
    if(!z)zones.set(id,z=new Set());
    z.add(k);
    let list=cellToZones.get(k);
    if(!list)cellToZones.set(k,list=[]);
    if(!list.includes(id))list.push(id);
  };
  return {zones,cellToZones,bind,faces:[]};
}

// 厚墙与薄墙只取两端靠近角柱的实际墙段。门、橱窗开口不计入整面墙的总数。
function perimeterSupports(bounds,ok){
  const info=wallSupports();
  const {bind}=info;
  const {x0:xL,x1:xR,z0:yT,z1:yB}=bounds;
  const xInL=Math.min(xL+1,xR),xInR=Math.max(xR-1,xL);
  const yInT=Math.min(yT+1,yB),yInB=Math.max(yB-1,yT);
  const addCorner=(id,cands)=>{
    for(const [tx,tz,nx,nz] of cands){
      if(tx<xL||tx>xR||tz<yT||tz>yB)continue;
      if(ok(tx,tz,nx,nz))bind(id,tx,tz);
    }
    if(!info.zones.has(id)&&bounds.fallback)bind(id,cands[0][0],cands[0][1]);
  };
  addCorner('nw',[[xL,yInT,-1,0],[xInL,yT,0,-1]]);
  addCorner('ne',[[xR,yInT,1,0],[xInR,yT,0,-1]]);
  addCorner('sw',[[xL,yInB,-1,0],[xInL,yB,0,1]]);
  addCorner('se',[[xR,yInB,1,0],[xInR,yB,0,1]]);
  const faceList=(pts)=>{
    const arr=[];
    for(const [tx,tz,nx,nz] of pts){
      if(ok(tx,tz,nx,nz))arr.push(BuildingDamage.key(0,tx,tz));
    }
    return arr;
  };
  const nPts=[],sPts=[],wPts=[],ePts=[];
  for(let tx=xL+1;tx<=xR-1;tx++){nPts.push([tx,yT,0,-1]);sPts.push([tx,yB,0,1]);}
  for(let tz=yT+1;tz<=yB-1;tz++){wPts.push([xL,tz,-1,0]);ePts.push([xR,tz,1,0]);}
  const faces=[faceList(nPts),faceList(sPts),faceList(wPts),faceList(ePts)].filter(f=>f.length>0);
  info.faces=faces;
  return info;
}
