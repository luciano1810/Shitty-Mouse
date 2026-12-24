// Offline parcel fitter. Run with node tools/data/fit_lots.cjs from the repository root.
// The base plan remains responsible for addresses, owners, tenants, floors,
// ferry piers, line clearances, protected parkland and unique façades.
// Fit discrete rectangles, including a protected path back to a real sidewalk.
const fs=require('node:fs'),path=require('node:path'),d=require('./parcel_data.cjs');
// Frozen first Godot pass, by permanent address. Dimensions followed by the
// navigable area of each floor before the second urban design pass.
const reference=require('./room_reference.json');
const {left,top}=d.fringe;
const W=d.COLS-left+4,H=d.ROWS-top+4,O=(2-top)*W+(2-left),N=W*H;
const at=(x,y)=>x+y*W+O;
const onMap=(x,y)=>x>=left&&y>=top&&x<d.COLS&&y<d.ROWS;
const chars=Array(N).fill('~'),area=new Uint8Array(N),walk=new Uint8Array(N),front=new Uint8Array(N);
const dirs=[['W',1,0],['E',-1,0],['N',0,1],['S',0,-1]];
let seed=18652854;
function random(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;}
for(let y=top;y<d.ROWS;y++)for(let x=left;x<d.COLS;x++){
  const i=at(x,y),idx=y*d.COLS+x;
  if(x<0||y<0){
    const cell=d.fringe.cell(x,y);
    chars[i]=cell==='#'?'y':cell;
    if(chars[i]!=='y'||(x<0&&x>-21&&y>=19&&y<44)||x>304||y>196)continue;
    walk[i]=1;
    let safe=true;
    for(let z=y-2;z<=y+2&&safe;z++)for(let u=x-2;u<=x+2;u++){
      if(u>=0&&z>=0)continue;
      if(d.fringe.cell(u,z)==='~'||(Math.abs(u-x)+Math.abs(z-y)<=1&&d.fringe.cell(u,z)==='=')){safe=false;break;}
    }
    if(safe)area[i]=1;
    continue;
  }
  chars[i]=d.virgin[y][x]||'~';
  if(!d.isNew(x,y)||d.stationApproachAt(x,y))continue;
  if(d.vacant[idx]&&!d.worksite.access(x+.5,y+.5))area[i]=d.districtGrid[idx];
  if(!d.reserved[idx]&&chars[i]==='y')walk[i]=d.districtGrid[idx];
}
const oldtown=d.plan.districts.find(z=>z.id==='oldtown').index;
for(let y=top;y<d.ROWS;y++)for(let x=left;x<d.COLS;x++)if(x<0||y<0){
  if(area[at(x,y)])area[at(x,y)]=oldtown;
  if(walk[at(x,y)])walk[at(x,y)]=oldtown;
}
// A road-facing edge may have a short garden path, but never a synthetic
// entrance in the sea, on a reserved rail platform, or behind another shop.
function faces(zone){
  const starts=[],dupes=new Set();
  for(let y=top+1;y<d.ROWS-1;y++)for(let x=left+1;x<d.COLS-1;x++){
    const k=at(x,y);
    if(walk[k]!==zone)continue;
    for(const [dir,dx,dy] of dirs){
      const delta=dx+dy*W;
      if(chars[k-delta]!=='=')continue;
      for(let n=0;n<=15;n++){
        const p=k+delta*n;
        if(walk[p]!==zone&&area[p]!==zone)break;
        if(area[p+delta]!==zone)continue;
        // Both shoulders of the door and path must stay clear, even on the
        // inside of a bend. A 3 m path allows a customer to pass a resident.
        const step=dx?W:1;
        if(![p-step,p+step].every(j=>walk[j]===zone||area[j]===zone))break;
        if(n<1)continue;
        const q=p*4+'/'+dir;
        if(dupes.has(q))continue;
        dupes.add(q);
        starts.push({x:x+(n+1)*dx,y:y+(n+1)*dy,ex:x+n*dx,ey:y+n*dy,dx,dy,dir,span:n+1,delta});
      }
    }
  }
  return starts;
}
function family(b){
  if(b.complex)return 'mall';
  if(b.infill)return b.kind==='house'?'home':'shop';
  return b.kind==='house'?'house':['office','tower','hotel','mall','hospital','factory','school','apartment'].includes(b.kind)?'workplace':'business';
}
const taken=new Uint8Array(N),aprons=new Uint8Array(N),doors=new Uint8Array(N);
function restore(r,sign){
  for(let y=r.y;y<r.y+r.h;y++){
    const s=at(r.x,y);
    taken.fill(sign>0?1:0,s,s+r.w);
  }
  const p=at(r.ex,r.ey);
  doors[p]+=sign;
  const step=Math.abs(r.delta)===1?W:1;
  for(let i=0;i<r.span;i++){
    const j=p-r.delta*i;
    aprons[j-step]+=sign;aprons[j]+=sign;aprons[j+step]+=sign;
  }
}
function free(r){
  const e=at(r.ex,r.ey);
  if(doors[e])return false;
  const step=Math.abs(r.delta)===1?W:1;
  for(let i=0;i<r.span;i++){
    const k=e-r.delta*i;
    if(taken[k-step]||taken[k]||taken[k+step])return false;
  }
  for(let j=at(r.x,r.y),n=0;n<r.h;n++,j+=W)
    for(let i=j;i<j+r.w;i++)if(taken[i]||aprons[i])return false;
  return true;
}
function clearance(r){
  const start=at(r.x,r.y),end=start+W*(r.h-1);
  let k=0;
  for(let i=start-1;i<=end+1;i+=W)k+=taken[i]+taken[i+r.w+1];
  for(let i=0;i<r.w;i++)k+=taken[start+i-W]+taken[end+i+W];
  return k;
}
const output={},all=[];
// Keep the surveyed street frontages clear during a subsequent parcel fit.
// IDs 101+ belong to the fixed blocks along the realigned highway.
const fixed={
  "arcade-101":[234,345,14,13,248,351,"E",2,"residential-mid","榕荫茶室",2,"restaurant"],
  "arcade-102":[234,362,14,13,248,368,"E",2,"residential-mid","青石书屋",3,"retail"],
  "arcade-103":[255,359,14,13,254,365,"W",2,"residential-mid","春晓花店",2,"retail"],
  "arcade-104":[254,373,14,13,253,379,"W",3,"residential-mid","榕记面馆",2,"restaurant"],
  "arcade-105":[233,388,14,13,239,387,"N",2,"residential-mid","顺安粮油",2,"retail"],
  "arcade-106":[324,354,13,12,337,359,"E",2,"residential-mid","港城小厨",2,"restaurant"],
  "arcade-107":[345,353,11,10,344,357,"W",2,"residential-mid","家和裁缝",1,"retail"],
  "arcade-108":[362,336,10,11,366,335,"N",2,"residential-mid","榕里报刊",1,"retail"],
  "arcade-109":[432,336,14,13,438,335,"N",2,"residential-mid","东来饼家",2,"restaurant"],
  "arcade-110":[297,270,12,12,302,269,"N",2,"commercial","新桥文具",2,"retail"],
  "arcade-111":[1328,443,11,10,1333,442,"N",2,"sail-quay","帆影渔具",1,"retail"],
  "arcade-112":[-26,27,11,10,-21,37,"S",2,"oldtown","海角早点",1,"restaurant"],
  "arcade-113":[-27,44,14,11,-20,43,"N",2,"oldtown","堤西书店",2,"retail"],
  "arcade-114":[-11,44,10,11,-6,43,"N",2,"oldtown","小满花铺",1,"retail"],
  "arcade-115":[-10,60,10,11,-5,71,"S",2,"oldtown","海风茶楼",2,"restaurant"],
  "arcade-116":[-10,77,10,11,-5,88,"S",2,"oldtown","阿福杂货",1,"retail"],
  "arcade-117":[-44,-17,14,12,-30,-11,"E",7,"oldtown","望海冰室",3,"restaurant"],
  "arcade-118":[145,-22,13,12,151,-23,"N",2,"oldtown","北堤饼家",2,"restaurant"],
  "arcade-119":[160,-22,14,12,167,-23,"N",2,"oldtown","堤北咖啡",2,"retail"]
};
for(const [key,row] of Object.entries(fixed)){
  const [x,y,w,h,ex,ey,dir,span]=row;
  const [,dx,dy]=dirs.find(v=>v[0]===dir);
  const r={x,y,w,h,ex,ey,dir,span,delta:dx+dy*W};
  // The station forecourt lies outside the positive-coordinate parcel grid.
  let clear=true;
  if(x<0||y<0){
    for(let z=y;z<y+h;z++)for(let u=x;u<x+w;u++){
      if(d.fringe.cell(u,z)!=='y'||d.stationApproachAt(u,z))clear=false;
    }
  }else clear=d.rectFree(x,y,x+w-1,y+h-1);
  if(!free(r)||!clear)throw Error('Blocked frontage '+key);
  restore(r,1);
}
const widths=[
  [9,10],[9,11],[10,10],[10,11],[10,12],[11,11],[11,12],[11,13],
  [12,12],[12,13],[12,14],[12,15],[13,13],[13,14],[13,15],[13,16],
  [14,14],[14,15],[14,16],[14,17],[15,15],[15,16],[15,17],[15,18],
  [16,16],[16,17],[16,18],[16,19],[16,20],[17,18],[17,19],[17,20],
  [18,18],[18,19],[18,20],[18,21],[18,22],[19,20],[19,21],[20,20],
  [20,21],[20,22],[20,24],[21,22],[22,22],[22,24],[22,26],[23,25],
  [24,24],[24,26],[24,28],[26,26],[26,28],[26,30],[28,30],[30,32],[32,34]];
// Floor-area targets describe buildings, not a zoom factor. Small shops,
// studios and row houses use perimeter walls; hotels and big institutions
// reserve space for distinct rooms, foyers and a pair of vertical shafts.
function brief(b){
  const ref=reference[b.id];
  if(!ref||ref[2].length!==b.floorCount)throw Error('No registered floors: '+b.id);
  const set=(short,low,ideal)=>{
    const occupied=ref[0]*ref[1],was=Math.max(...ref[2]);
    const min=Math.max(low,occupied,Math.ceil(was*1.22)+(b.floorCount===1?4:15));
    const scale=.92+(b.style.seed>>>0)%173/1000;
    return {short,low:min,was,goal:Math.max(min,Math.round(ideal*scale),Math.ceil(occupied*1.25))};
  };
  if(b.complex)return set(21,520,816);
  if(b.fringe)return set(10,120,202);
  if(b.kind==='house')return b.infill?set(10,120,224):set(14,240,352);
  if(b.kind==='warehouse')return b.infill?set(11,144,207):set(14,Math.max(264,Math.ceil(Math.max(...ref[2])*1.53)),444);
  if(b.infill)return b.floorCount===1?set(10,110,154):set(10,110,185);
  if(b.kind==='shop')return set(12,156,247);
  if(['school','hospital','factory'].includes(b.kind))return set(18,380,582);
  if(['hotel','apartment'].includes(b.kind))return set(17,323,477);
  if(['tower','office','mall'].includes(b.kind))return set(16,300,b.landmark?579:460);
  return set(13,210,349);
}
function rank(a,pressure){
  const {b,goal,short,low,was}=a,target=low+(goal-low)*pressure;
  const sizes=[];
  for(const [w,h] of widths){
    if(w<short||w*h<low)continue;
    for(const [u,v] of w===h?[[w,h]]:[[w,h],[h,w]]){
      // Account for a rendered inner lining on floors with separate rooms.
      const thick=!b.complex && b.floorCount>1 && u>=16 && v>=18;
      if(thick && (u-2)*(v-2)<was*1.17+20)continue;
      const score=-Math.abs(Math.log((w*h)/target))*121-Math.max(0,h/w-1.38)*12;
      sizes.push({w:u,h:v,score});
    }
  }
  return sizes.sort((l,r)=>r.score-l.score);
}
const arcade=[];
let growArcade;
function solve(district){
  const name=district.id,zone=district.index,starts=faces(zone);
  const group=d.allBuildings.filter(b=>b.district===name).map(b=>({b,...brief(b),r:null}));
  if(!group.length)return;
  const prefix=new Int32Array(N);
  for(let i=W;i<N;i++)if(i%W)prefix[i]=+(area[i]===zone)+prefix[i-W]+prefix[i-1]-prefix[i-W-1];
  const available=prefix[N-1],demand=group.reduce((sum,a)=>sum+a.goal,0);
  console.log(name,'buildable',available,'requested',demand,'minimum',group.reduce((n,b)=>n+b.low,0));
  const cache=new Map();
  function options(w,h){
    const k=w*100+h;
    if(cache.has(k))return cache.get(k);
    const candidates=[];
    for(const e of starts){
      const x=e.x+(e.dx===-1?1-w:e.dx===1?0:-Math.floor((w-1)*.5));
      const y=e.y+(e.dy===-1?1-h:e.dy===1?0:-Math.floor((h-1)*.5));
      if(!onMap(x,y)||!onMap(x+w-1,y+h-1))continue;
      const l=at(x-1,y-1),r=l+h*W;
      if(prefix[r+w]-prefix[r]-prefix[l+w]+prefix[l]!==w*h)continue;
      const near=Math.hypot(Math.max(0,x-99),Math.max(0,y-94));
      candidates.push({x,y,w,h,ex:e.ex,ey:e.ey,dir:e.dir,delta:e.delta,span:e.span,near});
    }
    cache.set(k,candidates);
    return candidates;
  }
  function pick(a,pressure,separate,shuffle=0){
    const b=a.b,old=a.r;
    if(old)restore(old,-1);
    let best=null,value=-Infinity;
    const road=(b.complex||b.landmark) ? .76 : b.infill ? .087 : .19;
    for(const size of rank(a,pressure)){
      if(size.score+shuffle<value)break;
      const sites=options(size.w,size.h);
      for(const r of sites){
        if(!b.fringe&&b.floorCount>2&&r.near<(b.floorCount>4?27:13))continue;
        const d=Math.hypot(r.ex-b.entrance.x,r.ey-b.entrance.y);
        let initial=size.score-Math.min(d*road,86)-Math.max(0,r.span-3)*(b.infill?2.15:1.65)-
          (r.dir===b.entrance.dir?0:2.5)-(r.span===1?b.infill?3:6:0);
        if(initial+shuffle<=value||!free(r))continue;
        const overlap=clearance(r);
        if(overlap&&separate)continue;
        // Prefer one clear metre on all sides. Actual party walls are only
        // allowed for row buildings after trying every detached fit.
        if(overlap&&(!b.infill||b.kind==='house'&&!b.fringe))continue;
        initial-=overlap*.55;
        if(!overlap) {
          const left=at(r.x-2,r.y-2),right=left+r.w+3,bottom=left+(r.h+3)*W;
          let near=0;
          for(let j=left;j<=bottom;j+=W)near+=taken[j]+taken[j+r.w+3];
          for(let j=left+1;j<right;j++)near+=taken[j]+taken[j+(r.h+3)*W];
          initial-=near*.17;
        }
        if(shuffle)initial+=random()*shuffle;
        if(initial>value){best=r;value=initial;}
      }
    }
    a.r=best||old;
    if(a.r)restore(a.r,1);
    return !!a.r;
  }
  // Start at full size. Fall back only after packing the entire district.
  const attempts=[[1,true],[.74,true],[.43,true],[.18,true],[0,true],[.25,false],[0,false]];
  let winner=null,n=0;
  for(const [pressure,separate] of attempts){
    for(const a of group){
      if(a.r)restore(a.r,-1);
      a.r=null;a.order=a.goal+random()*(a.b.infill?22:45)+(a.b.landmark?500:0)+(a.b.complex?500:0);
    }
    group.sort((a,b)=>b.order-a.order);
    let bad=null,placed=0;
    for(const a of group){
      if(!pick(a,pressure,separate,n?4:0)){bad=a;break;}
      placed++;
    }
    n++;
    if(!bad){winner={pressure,separate};break;}
    if(placed<group.length-6)console.log(name,'squeeze',n,placed,'/',group.length,bad.b.id,pressure.toFixed(2));
  }
  if(!winner)throw Error('Cannot rehouse '+name);
  for(let pass=0;pass<3;pass++){
    for(const a of group)a.order=a.r.w*a.r.h/a.goal+random()*.14;
    group.sort((a,b)=>a.order-b.order);
    for(const a of group)pick(a,pass===0?(1+winner.pressure)*.5:1,winner.separate,pass===0?3:0);
  }
  console.log(name,'count land target actual',group.length,available,demand,group.reduce((sum,a)=>sum+a.r.w*a.r.h,0),'attempts',n);
  all.push(...group);
  // A second pass over the *real* free plots. Give priority to frontages
  // with no neighbours, then form a rhythm of small, walkable shop courts.
  // Run after fitting the existing homes, including the boundary blocks.
  if(name==='commercial')growArcade=()=>{
    const names=[
      '榕记早茶','檐下花店','北堤冰室','文兴书局','阿婆云吞','梧桐布庄',
      '同和米铺','德昌茶楼','永泰钟表','长乐糕点','陈家杂货','星辉照相',
      '德安凉茶','日新百货','城门小厨','和记鞋铺','月台面馆','蓝桥文具',
      '荣发五金','四季糖水','顺兴药行','阿梅果栏','永顺车行','光明理发',
      '彩云绸庄','新记粥铺','春晖书社','海棠花坊','李记肠粉','锦华瓷器',
      '渔灯小馆','明记针织','东街酱园','得意饼家','嘉禾琴行','秀英裁缝',
      '良友眼镜','南风咖啡','德兴厨房','文记竹器','丝路食堂','同福皮具',
      '晴天花房','兴记茶餐厅','新月凉果','银星音像','金桂烧味','永发干货'
    ];
    // Traditional arcades share a party wall. Keep the back service alley
    // and the entire shopfront open and allow one adjoining side only.
    function partyWall(r){
      let left=0,right=0;
      const ns=r.dir==='S'||r.dir==='N';
      for(let i=0;i<r.w;i++){
        const n=at(r.x+i,r.y);
        if(ns&&(taken[n-W]||taken[n+r.h*W]))return false;
        if(!ns){left+=taken[n-W];right+=taken[n+r.h*W];}
      }
      for(let j=0;j<r.h;j++){
        const n=at(r.x,r.y+j);
        if(!ns&&(taken[n-1]||taken[n+r.w]))return false;
        if(ns){left+=taken[n-1];right+=taken[n+r.w];}
      }
      return !left||!right;
    }
    const offers=[];
    for(const [fw,depth] of [[12,16],[12,14],[11,15],[11,13],[12,12],[10,13],[10,12],[11,11],[10,11]]){
      for(const horiz of [true,false]){
        if(fw===depth&&!horiz)continue;
        const sites=options(horiz?fw:depth,horiz?depth:fw);
        for(const r of sites){
          if(fw!==depth&&horiz!==(r.dir==='N'||r.dir==='S'))continue;
          if(r.span<2||r.span>8||!free(r)||!partyWall(r))continue;
          const cx=r.x+r.w/2,cy=r.y+r.h/2;
          if(Math.hypot(cx-231,cy-24)<29||Math.hypot(cx-225,cy-107)<23)continue;
          offers.push({r,cx,cy,fw,depth,nearest:1e9});
        }
      }
    }
    function mark(r){
      for(const a of offers){
        const dx=Math.max(r.x-a.cx,0,a.cx-r.x-r.w),dy=Math.max(r.y-a.cy,0,a.cy-r.y-r.h);
        a.nearest=Math.min(a.nearest,dx*dx+dy*dy);
      }
    }
    for(const a of all)if(a.r.x<560&&a.r.y<380)mark(a.r);
    let n=0;
    while(n<names.length){
      let best=null,score=-Infinity;
      for(const a of offers){
        if(a.nearest<24)continue;
        const {r,nearest,cx,cy}=a;
        const value=Math.min(26,Math.sqrt(nearest))*.95+(a.depth-11)*1.55+
          (a.fw-10)*.83-Math.abs(r.span-3)*1.6+(cy<104?3:0)+(cx<205?2.25:0);
        if(value<=score)continue;
        if(!free(r)||!partyWall(r)){a.nearest=0;continue;}
        best=a;score=value;
      }
      if(!best)break;
      const r=best.r,name=names[n];
      const use=/茶|冰室|云吞|糕点|小厨|面馆|糖水|粥铺|肠粉|小馆|饼家|咖啡|厨房|食堂|烧味/.test(name)?'restaurant':'retail';
      const floorCount=r.w*r.h<130||r.near<19?1:((n%4)||r.w*r.h<161?2:3);
      const id='arcade-'+String(++n).padStart(3,'0');
      restore(r,1);mark(r);
      arcade.push({id,name,floorCount,use,r});
    }
    if(!n)throw Error('No shop frontage left on the market streets');
    console.log('Commercial arcade shops',n,'levels',arcade.reduce((s,b)=>s+b.floorCount,0));
  };

}
for(const district of d.plan.districts)solve(district);
growArcade();
// Reject any unintended encroachment before the runtime asset is written.
for(const {b,r} of all){
  restore(r,-1);
  if(!free(r)||r.w*r.h<brief(b).low||Math.min(r.w,r.h)<brief(b).short)throw Error('Blocked approach or shrunken footprint '+b.id);
  restore(r,1);
}
for(const a of all){
  const r=a.r;
  output[a.b.id]=[r.x,r.y,r.w,r.h,r.ex,r.ey,r.dir,r.span,r.district||a.b.district];
}
for(const b of arcade){
  const {r}=b;
  restore(r,-1);
  if(!free(r)||clearance(r)>Math.max(r.w,r.h)+4||r.w*r.h<110||r.span<2)throw Error('Blocked arcade '+b.id);
  restore(r,1);
  output[b.id]=[r.x,r.y,r.w,r.h,r.ex,r.ey,r.dir,r.span,'commercial',b.name,b.floorCount,b.use];
}
Object.assign(output,fixed);
function metrics(group){
  if(!group.length)return {buildings:0,floors:0};
  const stats=values=>{
    values.sort((a,b)=>a-b);
    return {minimum:values[0],median:(values[(values.length-1)>>1]+values[values.length>>1])*.5,maximum:values.at(-1),total:values.reduce((sum,x)=>sum+x,0),under30:values.filter(n=>n<30).length};
  };
  return {buildings:group.length,floors:group.reduce((n,a)=>n+a.b.floorCount,0),
    prior:stats(group.map(a=>reference[a.b.id][0]*reference[a.b.id][1])),
    before:stats(group.map(a=>a.b.w*a.b.d)),after:stats(group.map(a=>a.r.w*a.r.h)),
    newDistrict:group.filter(a=>a.r.district&&a.b.district!==a.r.district).length,
    shortSide:Math.min(...group.map(a=>Math.min(a.r.w,a.r.h)))};
}
const report={all:metrics(all),types:{},districts:{},marketAdditions:{buildings:arcade.length,
  floors:arcade.reduce((s,b)=>s+b.floorCount,0),area:arcade.reduce((s,b)=>s+b.r.w*b.r.h,0)}};
for(const district of d.plan.districts){
  const id=district.id;
  report.districts[id]=metrics(all.filter(a=>(a.r.district||a.b.district)===id));
}
for(const [kind,group] of Object.entries(Object.groupBy(all,v=>family(v.b)))){
  report.types[kind]=metrics(group);
  const sizes=group.map(o=>o.r.w*o.r.h).sort((a,b)=>a-b);
  console.log(kind,'minimum, median, maximum, narrowest, changed district, total: ',sizes[0],sizes[sizes.length>>1],sizes.at(-1),Math.min(...group.map(o=>Math.min(o.r.w,o.r.h))),group.filter(o=>o.r.district&&o.r.district!==o.b.district).length,sizes.reduce((sum,v)=>sum+v,0));
}
// 生产地块包含手工调整，重拟合结果先单独输出。
const outDir=path.resolve(process.argv[2]||path.join(__dirname,'../../verification/city'));
fs.mkdirSync(outDir,{recursive:true});
fs.writeFileSync(path.join(outDir,'lots.js'),'// Generated by tools/data/fit_lots.cjs. [x,z,width,depth,doorX,doorZ,side,approach,district].\nconst TIDE_PARCELS='+JSON.stringify(output,null,0)+";\nif(typeof module!=='undefined')module.exports=TIDE_PARCELS;\n");
fs.writeFileSync(path.join(outDir,'lot-generation.json'),JSON.stringify(report,null,2)+'\n');

