// Real street-house plans, independently of CI3's procedural towers. The frozen
// pre-refit plans supply the atlas comparison and the owner/inventory contract.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ref=require('./old_town_reference.json');
const businesses=require('./old_town_businesses.json');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const flat=new Set(['rug','bathmat','papers']);
const oldPassable=new Set(ref.passable);
const directions=[[1,0],[-1,0],[0,1],[0,-1]];
const grid=(w,h,ch)=>Array.from({length:h},()=>Array(w).fill(ch));
function cells(x,y,w,h,visit){
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)visit(i,j);
}

// Load only the map generation code. No user saves, simulation ticks, renderer,
// street traffic or other random spawns enter the baseline or the comparison.
function readWorld(){
  const context=vm.createContext({G:{floor:0,inBuilding:false},
    CITY3D:{COLS:99,ROWS:94,roadSpansX:[],roadSpansY:[],allBuildings:[],LEGACY:{x1:98,y1:93},catalog:new (require('../../src/worldgen/buildings/catalog.js'))()},CONTACT3:{}, // Select the actual 3D forecourt, parking and entrance rules.
    clamp:(v,lo,hi)=>Math.min(hi,Math.max(lo,v))});
  const sources=[
    'core/units','sim/world/grid','app/world/terrain','sim/world/reachability','worldgen/oldtown',
    'worldgen/buildings/special/oldtown/designs','worldgen/buildings/special/oldtown/rooms',
    'worldgen/buildings/special/oldtown/blocks','worldgen/buildings/special/oldtown/stairs'
  ];
  for(const file of sources){
    const filename=path.join(__dirname,'../../src',file+'.js');
    vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
  }
  return vm.runInContext(`(()=>{
    const g=CURRENT_GRID=blankGrid(),lots={},shops={};
    for(let i=0;i<CITY.blocksX.length;i++)for(let j=0;j<CITY.blocksY.length;j++){
      const kind=LOT_PLAN[j][i];
      if(!['residence','mall','supermarket'].includes(kind))continue;
      const start=CITY_OBJS.length,n=RESIDENCES.length;
      buildBlock(g,i,j,...CITY.blocksX[i],...CITY.blocksY[j]);
      if(kind!=='residence'){
        const [left,right]=CITY.blocksX[i],[top,bottom]=CITY.blocksY[j];
        const b={ix0:left+2,iy0:top+2,ix1:right-2,iy1:bottom-(kind==='supermarket'?4:2)};
        const items=CITY_OBJS.slice(start);
        const inside=items.filter(o=>o.x>=b.ix0&&o.x<=b.ix1&&o.y>=b.iy0&&o.y<=b.iy1);
        const esc=inside.find(o=>o.kind==='escalator');
        shops[i+','+j]={kind,b,inside,items,bottom,flight:esc&&OldStairs.shape(esc)};
        continue;
      }
      const b=RESIDENCES[n];
      if(!b)continue;
      const inside=CITY_OBJS.slice(start).filter(o=>o.x>=b.ix0&&o.x<=b.ix1&&o.y>=b.iy0&&o.y<=b.iy1);
      lots[i+','+j]={b,inside};
    }
    const first=CITY_OBJS.length,ground=blankGrid();
    OldTownBuildings.stamp(ground,OldTownBuildings.home);
    OldTownBuildings.stamp(blankGrid(),OldTownBuildings.home,1);
    return {buildings:OldTownBuildings.buildings,city:CITY,house:HOUSE,designs:RESIDENCE_DESIGNS,lots,shops,markets:SUPERMARKETS,
      g,blocked:BLOCK,passable:PASSABLE,
      ground:{g:ground,objs:CITY_OBJS.slice(first)},attic:{g:ATTIC_GRID,objs:ATTIC_OBJS}};
  })()`,context);
}

function spawnHouse(world,check){
  const {dx,dy}=world.house;
  // The yard belongs to the lot even where the attic and roof stop short.
  const [left,right]=ref.city.blocksX[0];
  check(same(world.house,ref.home),'legacy spawn bounds',world.house);
  const stats={x:dx,y:dy,levels:2};
  for(const level of ['ground','attic']){
    const now=world[level],old=ref[level],w=right-left+1,h=18;
    const expected=grid(w,h,'#');
    for(const [x,y,a,b,ch] of [...old.tiles,...old.doors])cells(x,y,a,b,(i,j)=>expected[j][i]=ch);
    for(const [,x,y,a,b,,solid] of old.objects)if(solid)cells(x,y,a,b,(i,j)=>expected[j][i]='X');
    const placed=[];
    for(const o of now.objs){
      const entry=[o.kind,o.x-dx,o.y-dy,o.w,o.h,o.src||'',Number(o.solid!==false)];
      const prev=placed.at(-1);
      if(prev&&(entry[0]==='beam'||entry[0]==='rail')&&prev[0]===entry[0]&&
         prev[2]===entry[2]&&prev[4]===1&&entry[4]===1&&prev[5]===''&&entry[5]===''&&
         prev[6]===0&&entry[6]===0&&prev[1]+prev[3]===entry[1]){
        prev[3]+=entry[3];
      }else placed.push(entry);
    }
    check(same(old.objects,placed),'legacy spawn objects',level);
    for(let y=0;y<h;y++)check(same(now.g[dy+y].slice(dx,dx+w),expected[y]),'legacy spawn floor',level,y);
    // The upper landing is south of the stairwell. Walk from there with the
    // doors open, treating the stair opening and non-solid chests as obstacles.
    const clear=(i,j)=>!world.blocked.has(now.g[dy+j][dx+i])&&
      !placed.some(([kind,x,y,a,b,src])=>(kind==='stairs'||src)&&i>=x&&i<x+a&&j>=y&&j<y+b);
    const route=level==='attic'?walk(w,h,clear,3,14):walk(w,h,clear,20,12);
    for(const [x,y,a,b] of old.doors)cells(x,y,a,b,(i,j)=>
      check(route.has(i,j),'spawn doorway access',level,i,j));
    for(const [kind,x,y,a,b,src] of placed)if(src){
      let near=false;
      cells(x,y,a,b,(i,j)=>{near ||= directions.some(([u,v])=>route.has(i+u,j+v));});
      check(near,'spawn search access',level,kind,x,y);
    }
    if(level==='attic')check(route.has(24,16)&&route.has(22,16),'terrace jump approaches');
    stats[level]={objects:now.objs.length,doors:old.doors.length};
  }
  return stats;
}

function walk(w,h,pass,x,y,seen=new Set()){
  const queue=[];
  function push(i,j){
    if(i<0||j<0||i>=w||j>=h||!pass(i,j))return;
    const k=i+j*w;
    if(!seen.has(k)){seen.add(k);queue.push(k);}
  }
  push(x,y);
  for(let i=0;i<queue.length;i++){
    const k=queue[i];
    for(const [dx,dy] of directions)push(k%w+dx,Math.floor(k/w)+dy);
  }
  return {queue,has:(i,j)=>i>=0&&j>=0&&i<w&&j<h&&seen.has(i+j*w)};
}

function quantities(D){
  return D.objs.filter(o=>o[5]?.src).map(o=>[o[0],o[5].src,o[5].stock]);
}

function inspect(D,lot,world,check){
  const [w,h]=D.size,doorWidth=D.business?4:2,s=[D.front[0]+(D.business?1:0),h-1];
  const g=grid(w,h,'.'),hard=grid(w,h,false),contents=grid(w,h,null);
  const internal=new Set(),inside=(x,y)=>x>=0&&y>=0&&x<w&&y<h;
  const inDoor=(x,y)=>y===h-1&&D.front.some(f=>x>=f&&x<f+doorWidth);
  const m={area:w*h,free:0,clear:0,reachable:0,isolated:0,clearReachable:0,clearIsolated:0,
    objects:D.objs.length,rooms:0,doors:D.doors.length,blockedDoors:0,beds:0,
    sources:0,stock:0,usableSources:0,occupied:0,freeByRoom:[]};
  for(const [axis,a,b,c] of D.walls)for(let t=b;t<=c;t++){
    const [x,y]=axis==='h'?[t,a]:[a,t];
    check(inside(x,y),'partition outside',x,y);
    if(inside(x,y))g[y][x]='#';
  }
  for(const [x,y,a,b] of D.doors){
    check(a*b===doorWidth&&Math.min(a,b)===1,'door width',x,y,a,b);
    cells(x,y,a,b,(i,j)=>{
      check(inside(i,j)&&!hard[j][i],'door outside or duplicate',i,j);
      if(!inside(i,j))return;
      if(!inDoor(i,j)){
        check(g[j][i]==='#','door off partition',i,j);
        internal.add(i+j*w);
      }
      hard[j][i]=true;
      g[j][i]='D';
    });
  }
  const o=[];
  for(const [n,[kind,x,y,a,b,opts={}]] of D.objs.entries()){
    const physical=!flat.has(kind);
    const current=lot?.inside[n];
    const solid=current?current.solid!==false&&!world.passable.has(kind):
      opts.solid!==false&&!oldPassable.has(kind);
    if(lot){
      const actual=current&&[current.kind,current.x-lot.b.ix0,current.y-lot.b.iy0,current.w,current.h,
        current.src||'',current.stock||0,!!current.flip];
      check(same(actual,[kind,x,y,a,b,opts.src||'',opts.stock||0,!!opts.flip]),'stamped object',n,actual);
      check(!opts.flip||['chair','armchair','sofa'].includes(kind),'unsupported rotation',kind,n);
    }
    o.push([kind,x,y,a,b,Number(solid),Number(!!opts.flip)]);
    check([x,y,a,b].every(Number.isInteger)&&a>0&&b>0&&inside(x,y)&&inside(x+a-1,y+b-1),
      'object bounds',kind,x,y,a,b);
    cells(x,y,a,b,(i,j)=>{
      if(!inside(i,j))return;
      check(g[j][i]!=='#','object on wall',kind,i,j);
      if(physical){
        check(!contents[j][i],'object overlap',contents[j][i],kind,i,j);
        check(!hard[j][i],'object in door',kind,i,j);
        contents[j][i]=kind;
      }
      if(solid)g[j][i]='X';
    });
  }
  // The first pass uses the same binary grid as owner movement. Also require
  // an unbroken route with the full footprints of physical decorations removed.
  const pass=(x,y)=>g[y][x]==='.'||g[y][x]==='D';
  const clear=(x,y)=>pass(x,y)&&!contents[y][x];
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    if(lot){
      const tile=world.g[lot.b.iy0+j][lot.b.ix0+i];
      check((g[j][i]==='#')===(tile==='#')&&pass(i,j)===!world.blocked.has(tile),
        'collision mismatch',i,j,tile,g[j][i]);
    }
    if(pass(i,j))m.free++;
    if(clear(i,j))m.clear++;
    if(contents[j][i])m.occupied++;
  }
  const nav=walk(w,h,pass,...s),roomy=walk(w,h,clear,...s);
  m.reachable=nav.queue.length;m.isolated=m.free-m.reachable;
  m.clearReachable=roomy.queue.length;m.clearIsolated=m.clear-m.clearReachable;
  check(!m.isolated,'unreachable floor',m.isolated);
  check(!m.clearIsolated,'isolated clear floor',m.clearIsolated);

  // Room count comes from closed partitions, not the number of material zones.
  const visited=new Set(),room=(x,y)=>g[y][x]!=='#'&&!internal.has(x+y*w);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(!room(x,y)||visited.has(x+y*w))continue;
    const {queue}=walk(w,h,room,x,y,visited);
    const available=queue.filter(k=>clear(k%w,Math.floor(k/w))).length;
    m.rooms++;m.freeByRoom.push([available,queue.length]);
    check(available>=.45*queue.length,'room clearance',x,y,available,queue.length);
  }
  for(const [x,y,a,b] of D.doors){
    let open=true;
    cells(x,y,a,b,(i,j)=>{
      if(!roomy.has(i,j))open=false;
      if(inDoor(i,j)){
        if(!roomy.has(i,j-1))open=false;
      }else{
        const dx=a===1?1:0,dy=1-dx;
        if(!roomy.has(i-dx,j-dy)||!roomy.has(i+dx,j+dy))open=false;
      }
    });
    if(!open)m.blockedDoors++;
    check(open,'door clearance',x,y,a,b);
  }
  for(const x of D.front)for(let i=x;i<x+doorWidth;i++){
    check(g[h-1][i]==='D'&&roomy.has(i,h-2),'entry vestibule',i,h-1);
  }
  for(const [kind,x,y,a,b,opts={}] of D.objs){
    const beside=route=>{
      for(let i=x;i<x+a;i++)if(route.has(i,y-1)||route.has(i,y+b))return true;
      for(let j=y;j<y+b;j++)if(route.has(x-1,j)||route.has(x+a,j))return true;
      return false;
    };
    if(!flat.has(kind))check(beside(nav),'unreachable furniture',kind,x,y);
    if(opts.src){
      m.sources++;m.stock+=opts.stock;
      // The front of bookcases follows the long axis. All other cupboards,
      // fridges and desks in these homes open toward the south.
      let use=false;
      if(a<b && (kind==='bookshelf'||kind==='shelf')){
        for(let j=y;j<y+b;j++)if(roomy.has(x+a,j))use=true;
      }else for(let i=x;i<x+a;i++)if(roomy.has(i,y+b))use=true;
      if(use)m.usableSources++;
      check(use,'container front',opts.src,x,y);
      if(D.business)check(a<b?roomy.has(x+a,y+Math.floor(b/2)):roomy.has(x+Math.floor(a/2),y+b),
        'stock access at centre',opts.src,x,y);
    }
    if(D.business&&kind==='counter2')check(roomy.has(x+Math.floor(a/2),y+b),'checkout access',x,y);
    if(kind==='bed'||kind==='bunk'){
      m.beds++;
      let access=false;
      for(let i=x;i<x+a;i++)if(roomy.has(i,y+b)||roomy.has(i,y-1))access=true;
      check(a>=3&&b===(kind==='bed'?2:1)&&access,'bed clearance',kind,x,y);
    }
    if(kind==='chair'||kind==='sofa'||kind==='armchair')check(opts.flip===true,'seat direction',kind,x,y);
  }
  check(m.sources>=4&&m.stock>=28,'food inventory',m.sources,m.stock);
  if(lot&&!D.business){
    const {b}=lot,bed=D.objs.filter(row=>row[0]==='bed').at(-1);
    const wake=[b.bed.x-b.ix0,b.bed.y-b.iy0];
    check(bed&&same(wake,[bed[1]+Math.floor(bed[3]/2),bed[2]+bed[4]])&&roomy.has(...wake),'wake beside bed',wake);
  }
  return {plan:{w,h,g:g.map(row=>row.join('')),o,s,free:m.free},metrics:m};
}

function addTotals(total,m){
  for(const [key,n] of Object.entries(m))if(typeof n==='number')total[key]=(total[key]||0)+n;
  for(const [free,area] of m.freeByRoom){
    const ratio=free/area;
    total.minRoomClearance=Math.min(total.minRoomClearance??1,ratio);
  }
}

// The two retail lots have a separate yard, queue and inventory contract.
// Read their stamped objects so that neither the drawing nor the measurements
// duplicate the new shop layout. The JSON is only the frozen original.
function inspectBusinesses(world,check,floors){
  const stats={count:0,before:{},after:{},sites:[]};
  check(same(Object.keys(world.shops).sort(),Object.keys(businesses).sort()),'legacy shop addresses');
  for(const [key,old] of Object.entries(businesses)){
    const lot=world.shops[key],valid=(ok,...issue)=>check(ok,'legacy shop',key,...issue);
    if(!lot)continue;
    const {b,kind,inside,items,bottom,flight}=lot,{x,y,name,doorWidth}=old,[w,h]=old.size;
    valid(kind===old.business&&x===b.ix0&&y===b.iy0&&x+w-1===b.ix1&&y+h-1===b.iy1,
      'shop shell',kind,b);
    const D={...old,objs:inside.map(o=>[o.kind,o.x-x,o.y-y,o.w,o.h,
      {src:o.src,stock:o.stock,loot:o.loot,solid:o.solid}])};
    valid(same(D.objs.map(o=>o[0]),old.objs.map(o=>o[0])),'display order');
    valid(same(quantities(D),quantities(old))&&same(D.objs.map(o=>o[5]?.loot),old.objs.map(o=>o[5]?.loot)),
      'source IDs, stock and loot',quantities(D));
    valid(inside.every(o=>o.kind==='escalator'||(o.breakable&&o.hp>0)),'breakable displays');
    const before=inspect(old,null,null,()=>{}),after=inspect(D,lot,world,valid);
    valid(after.metrics.clear>before.metrics.clear,'clear floor did not increase');

    // Keep the whole portal clear from the pavement, across the parking area
    // and three metres into the store. Cars and carts are passable in 2D only.
    const empty=(i,j)=>!world.blocked.has(world.g[j][i])&&!items.some(o=>
      o.kind!=='parkingline'&&i>=o.x&&i<o.x+o.w&&j>=o.y&&j<o.y+o.h);
    for(let i=x-1;i<=x+w;i++){
      const door=old.front.some(f=>i>=x+f&&i<x+f+doorWidth);
      valid(world.g[y-1][i]==='#'&&(door?!world.blocked.has(world.g[y+h][i]):world.g[y+h][i]==='#'),
        'front or back wall',i);
      if(door)for(let j=y+h-3;j<=bottom;j++){
        valid(empty(i,j),'entrance approach',i,j);
        if(kind==='supermarket'&&j<y+h)valid(world.g[j][i]!=='c2','shopper in doorway',i,j);
      }
    }
    for(let j=y;j<y+h;j++)valid(world.g[j][x-1]==='#'&&world.g[j][x+w]==='#','side wall',j);
    const site={key,name,before:before.metrics,after:after.metrics};
    if(kind==='mall'){
      valid(!!flight,'missing escalator');
      if(flight){
        const {rise,run,deck,span,x:sx,z:sz}=flight;
        const angle=Math.atan2(rise,run)*180/Math.PI;
        valid(angle>=25&&angle<=35&&flight.width>=1&&deck>=1.5,'escalator slope or landing',angle);
        const landingX=Math.floor(sx+run),endX=Math.ceil(sx+run+deck);
        for(let j=Math.floor(sz-span);j<Math.ceil(sz+span);j++){
          for(let i=landingX;i<endX;i++){
            if(i<flight.o.x+flight.o.w&&j>=flight.o.y&&j<flight.o.y+flight.o.h)continue;
            valid(empty(i,j),'mezzanine clearance',i,j);
          }
        }
        for(let i=flight.o.x-2;i<flight.o.x;i++)for(let j=flight.o.y;j<flight.o.y+flight.o.h;j++)
          valid(empty(i,j),'escalator approach',i,j);
        site.escalatorDegrees=Number(angle.toFixed(2));
      }
    }else{
      const market=world.markets.find(m=>m.id===34);
      valid(market&&market.bx0===x-1&&market.by0===y-1&&market.bx1===x+w&&market.by1===y+h,
        'customer zone',market);
      let spots=0,cashierSpots=0;
      for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++)if(world.g[j][i]==='c2'){
        valid(empty(i,j),'shopper on display',i,j);
        spots++;
        if(j>=y+h-4)cashierSpots++;
      }
      // Eight shoppers choose first. Three clerks must still have a place
      // near checkout, with three more people assigned across the store.
      valid(spots>=14&&cashierSpots>=11,'customer and staff capacity',spots,cashierSpots);
      site.shopperCells=spots;site.checkoutCells=cashierSpots;
      for(let j=y+1;j<y+h;j++)for(let i=x+4;i<x+7;i++)valid(empty(i,j),'main aisle',i,j);
    }
    addTotals(stats.before,before.metrics);addTotals(stats.after,after.metrics);
    stats.count++;stats.sites.push(site);
    floors.push({id:'legacy-'+key,name,x,y,w,h,business:true,kind,before:before.plan,after:after.plan});
  }
  return stats;
}

module.exports=function oldTownRooms(check){
  const world=readWorld(),floors=[];
  check(world.buildings.length===11&&world.buildings.every(b=>b.production==='special')&&
    world.buildings.find(b=>b.id==='old-4-4')?.floors.length===2,'old town buildings and attic');
  const stats={homes:0,owners:[],rooms:0,objects:0,sources:0,stock:0,before:{},after:{},
    spawn:spawnHouse(world,check)};
  const keys=Object.keys(ref.residences),sorted=[...keys].sort();
  check(same(world.city,ref.city),'legacy street bounds');
  check(same(Object.keys(world.designs).sort(),sorted)&&same(Object.keys(world.lots).sort(),sorted),
    'legacy address list',Object.keys(world.lots));
  for(const key of keys){
    const D=world.designs[key],old=ref.residences[key],lot=world.lots[key];
    const validate=(ok,...issue)=>check(ok,'legacy',key,...issue);
    validate(!!D&&!!lot,'missing residence');
    if(!D||!lot)continue;
    const {b}=lot,[i,j]=key.split(',').map(Number),[w,h]=D.size;
    const x=b.ix0,y=b.iy0;
    const building=world.buildings.find(item=>item.key===key);
    validate(b.buildingId===building.id&&building.x0===b.bx0&&building.x1===b.bx1+1&&
      building.z0===b.by0&&building.z1===b.by1+1,'roof and home bounds',building.id);
    validate(D.owner===old.owner&&D.who===old.who&&b.ownerName===D.owner&&b.who===D.who&&b.id===i*10+j,
      'owner identity',b.ownerName,b.id);
    validate(same(D.size,old.size)&&same(D.front,old.front)&&x===ref.city.blocksX[i][0]+2&&y===ref.city.blocksY[j][0]+2&&
      b.ix1===x+w-1&&b.iy1===y+h-1&&b.bx0===x-1&&b.by0===y-1&&b.bx1===x+w&&b.by1===y+h,
      'residence bounds',x,y,w,h);
    validate(b.door.x===x+D.front[0]&&b.door.y===y+h,'outside doorway',b.door);
    for(let u=x-1;u<=x+w;u++){
      const door=D.front.some(k=>u===x+k||u===x+k+1);
      validate(world.g[y-1][u]==='#'&&(door?!world.blocked.has(world.g[y+h][u]):world.g[y+h][u]==='#'),
        'outside wall',u);
      if(door)validate(!world.blocked.has(world.g[y+h+1][u]),'yard approach',u,y+h+1);
    }
    for(let v=y;v<y+h;v++)validate(world.g[v][x-1]==='#'&&world.g[v][x+w]==='#','side wall',v);
    validate(lot.inside.length===D.objs.length&&same(D.objs.map(o=>o[0]),old.objs.map(o=>o[0])),'furniture order');
    validate(same(quantities(D),quantities(old)),'source IDs and stock');
    // The old floor is for comparison only. It has no geometric pass criteria.
    const before=inspect(old,null,null,()=>{}),after=inspect(D,lot,world,validate);
    addTotals(stats.before,before.metrics);addTotals(stats.after,after.metrics);
    stats.owners.push({id:b.id,key,name:D.owner,who:D.who,rooms:after.metrics.rooms,
      objects:D.objs.length,sources:after.metrics.sources,stock:after.metrics.stock});
    stats.homes++;
    floors.push({id:'legacy-'+key,name:D.owner,x,y,w,h,before:before.plan,after:after.plan});
  }
  for(const key of ['rooms','objects','sources','stock'])stats[key]=stats.after[key];
  stats.businesses=inspectBusinesses(world,check,floors);
  return {stats,floors};
};
