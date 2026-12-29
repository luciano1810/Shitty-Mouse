// Geometry checks run on the shipped plans, without rendering or mutating saves.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const reportPath=path.join(__dirname,'../../verification/plans.json');
// Parsing the shipped sources first gives a filename and line number even
// when construction of the native JavaScriptCore context cannot complete.
const vm=require('node:vm');
const manifest=require('../build/scripts.cjs').check();
for(const {path:file} of [...manifest.scripts,...manifest.diagnostics]){
  new vm.Script(fs.readFileSync(path.join(__dirname,'../..',file),'utf8'),{filename:file});
}
const c=require('./plans.cjs');
const deeds=require('../../src/content/data/deeds.js');
const actions=new Set(Object.keys(require('../../src/content/street-interactables.js').activities));
const themes={},equipped=new Set();
let activityCount=0,activityFloors=0;
const city={columns:c.COLS,rows:c.ROWS,roads:c.roads.length,highways:c.highways.length,
  routes:c.highwayRoutes.length,rail:c.railways.length,stations:c.stations.length,interchanges:c.interchanges.length,
  transfers:c.stations.filter(h=>h.lines.length>1).length,
  buildings:c.allBuildings.length,floors:0,landings:0,usable:0,reachable:0,doors:0,doorsAccessible:0,workplaces:0,
  newAreas:{},fitted:0,decor:0};
let errors=0;
const issues=[],access=[],airport=[],sizes=[],shaft=new Set(),doors=[],transit=[];
function check(condition,...issue){if(condition)return;errors++;if(issues.length<300)issues.push(issue);}
function walk(p){
  const pass=(x,y)=>x>=0&&y>=0&&y<p.h&&x<p.w&&!['#','V','X','~'].includes(p.grid[y][x]);
  const seen=new Uint8Array(p.w*p.h);
  const index=(x,y)=>x+p.w*y;
  const queue=[];
  function push(x,y){
    const n=index(x,y);
    if(!pass(x,y)||seen[n])return;
    seen[n]=1;queue.push(n);
  }
  function reach(x,y){
    const first=queue.length;
    push(x,y);
    for(let k=first;k<queue.length;k++){
      const v=queue[k],x=v%p.w,y=Math.floor(v/p.w);
      push(x-1,y);push(x+1,y);push(x,y-1);push(x,y+1);
    }
  }
  reach(p.spawn.gx,p.spawn.gy);
  if(p.skyline&&p.skyElevators?.[1])reach(p.skyElevators[1].approach.gx,p.skyElevators[1].approach.gy);
  // A separate team entrance must reach its whole suite without joining the public floor.
  if(p.stadium&&(p.level===p.streetLevel||p.teamRooms)){
    const {squadDoor:d,squadFlight:f}=JinghuForm;
    const cell=([x,z])=>[Math.floor(x)-p.x0,Math.floor(z)-p.y0];
    const from=cell(p.teamRooms?f.door:[d.x,d.z-.5]);
    const targets=(p.teamRooms?p.teamRooms.flatMap(r=>[r.door,r.exit]):[f.entry]).map(cell);
    const isolated=([x,y])=>pass(x,y)&&!seen[index(x,y)];
    check(isolated(from)&&targets.every(isolated),'public crossover or blocked team endpoint',p.label,from,targets);
    reach(...from);
    check(targets.every(([x,y])=>seen[index(x,y)]),'unreachable team route',p.label,targets);
  }
  let total=0;
  for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++)if(pass(i,j))total++;
  const has=(x,y)=>pass(x,y)&&seen[index(x,y)]===1;
  const touches=o=>{
    const a=o.x-p.x0,b=o.y-p.y0;
    for(let j=b;j<b+o.h;j++)if(has(a-1,j)||has(a+o.w,j))return true;
    for(let i=a;i<a+o.w;i++)if(has(i,b-1)||has(i,b+o.h))return true;
    return false;
  };
  return {has,touches,count:queue.length,total};
}
// The vessel plan and route share one script context in the game. Use that
// same pair for both the atlas boarding point and the quay clearance survey.
const ferryContext=vm.createContext({TIDE_SITE});
for(const file of ['src/core/math.js','src/worldgen/vehicles/ferry-plan.js','src/sim/transit/water/ferry.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../..',file),'utf8'),ferryContext,{filename:file});
}
const ferry=vm.runInContext('ferryService(TIDE_SITE,TIDE_VESSEL.deck)',ferryContext);
const rooms=require('../data/room_survey.cjs')(c,check,ferry);
const marina=TIDE_SITE.marina;
const exchange={address:marina.id,floors:[],gates:[],shops:0,officeLevels:0};
function inspectMarina(b,lv,p,a){
  const name=b.id+'/'+lv;
  check(p.marina&&p.floorY===lv*marina.storey,'marina floor',name,p.floorY);
  check(p.program===['retail','retail','restaurant','office','office'][lv],'marina use',name,p.program);
  const area=marina.area(lv);
  const gates=marina.gates.filter(g=>g.level===lv);
  const doors=p.entrances.concat(p.doors.filter(d=>d.terrace));
  check(gates.length===doors.length,'marina portal count',name,doors.length);
  for(const g of gates){
    const d=doors.find(d=>d.side===g.side&&(d.role===g.role||d.terrace&&g.role==='terrace'));
    const [nx,nz]=({N:[0,-1],S:[0,1],W:[-1,0],E:[1,0]})[g.side];
    const x=Math.floor(g.x-nx*.5),z=Math.floor(g.z-nz*.5);
    check(d&&d.gx+Math.floor(d.w/2)===x&&d.gy+Math.floor(d.h/2)===z&&
      (d.width??Math.max(d.w,d.h))===g.width,'marina door alignment',name,g.side,g.role);
    if(g.inside)check(d?.inside&&g.side==='N'&&g.width===6,'marina open concourse',name,g.role);
    // Test all full-metre cells in the opening, and both sides of terrace doors.
    const reach=Math.floor((g.width-1)/2);
    for(let k=-reach;k<=reach;k++)for(let run=g.role==='terrace'?-1:0;run<=1;run++){
      const i=x+k*nz-run*nx,j=z-k*nx-run*nz;
      check(a.has(i,j),'marina doorway blocked',name,g.side,i,j);
    }
    exchange.gates.push({level:lv,role:g.role,side:g.side,width:g.width,x:b.x0+g.x,z:b.y0+g.z});
  }
  const services={};
  if(lv<3){
    check(p.shops.length===[8,11,8][lv]&&p.gates.length===p.shops.length,'marina tenancies',name,p.shops.length);
    services.shops=p.shops.length;
    for(const [index,gate] of p.gates.entries()){
      const {cx,front,face}=gate;
      check(a.has(cx,front)&&a.has(cx,front-face)&&a.has(cx,front+face),'shop door',name,p.shops[index]);
    }
    exchange.shops+=p.shops.length;
    if(lv!==1)for(let z=0;z<p.h;z++)for(let x=35;x<40;x++)
      check(a.has(x,z),'marina central passage',name,x,z);
    if(lv===1)check(!a.has(37,2)&&a.has(37,7),'marina double-height entrance',name);
    if(lv>0)check(!a.has(48,16)&&a.has(48,13)&&a.has(48,25),'marina atrium guard',name);
    else check(p.objs.some(o=>o.kind==='fountain'&&a.touches(o)),'marina atrium fountain',name);
    if(lv===0||lv===2)check(gates.some(g=>g.side==='N'&&g.inside),'marina missing indoor connection',name);
    if(lv===0){
      const desks=p.ferryDesks||[],chairs=p.objs.filter(o=>o.marinaService==='wait');
      const lockers=p.objs.filter(o=>o.ferryLocker);
      services.ferryDesks=desks.length;
      services.seats=chairs.reduce((sum,o)=>sum+o.seats,0);
      services.lockers=lockers.length;
      check(desks.length===2&&new Set(desks.map(d=>d.staffX+','+d.staffZ)).size===2,'marina ferry staff',name);
      for(const kind of ['ticket','check']){
        const desk=desks.find(d=>d.kind===kind),o=p.objs.find(o=>o.marinaService===kind);
        check(o?.kind==='counter'&&o.front===-1&&o.fixture&&desk&&o.x-p.x0+o.w/2===desk.x&&o.y-p.y0+o.h/2===desk.z&&
          a.has(Math.floor(desk.x),o.y-p.y0-1)&&a.has(Math.floor(desk.staffX),Math.floor(desk.staffZ))&&
          desk.staffZ>desk.z&&Math.abs(desk.x-desk.staffX)<o.w/2,'marina ferry desk',name,kind);
      }
      check(services.seats===40&&chairs.length===8&&chairs.every(o=>o.kind==='bench'&&o.seats===5&&a.touches(o)),
        'marina waiting seats',name,services.seats);
      check(lockers.length===3&&lockers.every(o=>o.kind==='locker'&&a.touches(o)),'marina baggage lockers',name);
      // No former storefront may seal the waiting room off from the atrium.
      for(let x=40;x<71;x++)for(let z=26;z<=29;z++)check(a.has(x,z),'marina ferry hall approach',name,x,z);
      check(p.sideExit?.role==='pier'&&p.sideExit.gy===p.h-1&&a.has(p.sideExit.gx,p.sideExit.gy),
        'marina boarding threshold',name);
    }
    if(lv===2){
      const kiosks=p.objs.filter(o=>o.stationKiosk);
      services.railKiosks=kiosks.length;
      check(kiosks.length===3&&kiosks.every(o=>o.kind==='kiosk'&&o.marinaService==='rail'&&o.fixture&&
        a.has(o.x-p.x0,o.y-p.y0+o.h)),'marina station information',name,kiosks.length);
      for(const [code,dir] of [['R',-1],['R',1],['A',1]])check(kiosks.some(o=>o.railCode===code&&o.railDir===dir),
        'marina station direction',name,code,dir);
    }
  }else{
    exchange.officeLevels++;
    check(p.work?.type===(lv===3?'desks':'meeting')&&p.workDevice,'marina workplace',name);
    check(p.objs.some(o=>o.kind===(lv===3?'workstation':'meeting')&&a.touches(o)),'marina office furniture',name);
    check(a.has(69,18)===(lv===3),'terrace only on floor four',name);
  }
  exchange.floors.push({level:lv,program:p.program,area:+area.toFixed(2),...services,
    terrace:lv===3?+(marina.area(0)-area).toFixed(2):0,reachable:a.count,fixtures:p.objs.length});
}
// 将同一座换乘综合体重复接入，或漏装专属入口，都不能偷偷用普通商场替代。
const centralMall=c.getBuilding('xinwancheng');
const assert=require('node:assert/strict');
assert.throws(()=>c.catalog.register({...centralMall},'standard'),/重复建筑 xinwancheng/);
assert.throws(()=>c.catalog.generators([centralMall],FloorPlans.generate,{}),/xinwancheng.*newBay/);
const production={standard:0,special:0};
// 镜湖迁址须同时检查有效门牌、原址及相邻小巷，避免街景自动回填医院用地。
{
  const hall=c.getBuilding(PlanningHall.id),shop=c.getBuilding(PlanningHall.shop);
  const hospital=c.getBuilding(PlanningHall.hospital),land=hospital.expansion;
  check(hall.planningHall&&hall.floorCount===4&&hall.entrance.dir==='S'&&hall.y1===529&&
    c.allBuildings.filter(b=>b.name==='规划展览馆').length===1,'gallery relocation');
  check(land.source===hall.id&&land.x0===696&&land.y0===543&&land.w===18&&land.d===19&&
    hospital.x0===land.x0+land.w+2,'hospital expansion',land);
  const wing=c.getBuilding(HospitalPlan.wing);
  check(wing.hospitalWest&&wing.use==='outpatient'&&wing.x0===land.x0&&wing.y0===land.y0&&
    wing.w===land.w&&wing.d===land.d,'west outpatient wing');
  for(let z=land.y0;z<land.y0+land.d;z++)for(let x=land.x0;x<land.x0+land.w+2;x++){
    const inside=HospitalPlan.contains(true,0,x+.5,z+.5);
    check(c.isReserved(x,z)&&c.landAt(x,z)&&!c.fillAt(x,z)&&
      (inside?c.buildingAt(x,z)===wing:!c.buildingAt(x,z)&&!['#','V','W','~'].includes(c._ground[z][x])),
      'incorrect west wing footprint or occupied alley',x,z);
  }
  check(shop.floors.length===2&&shop.floors[0].tenant.includes('山海茶铺')&&
    shop.floors[1].tenant.includes('红砖披萨'),'missing tenants',shop.id);
  check(c.fillAt(729,524)?.kind==='basketball','missing court east of gallery');
  for(const b of [hall,shop])for(let z=b.y0;z<=b.y1;z++)for(let x=b.x0;x<=b.x1;x++)
    check(c.buildingAt(x,z)===b&&!c.roadAt(x+.5,z+.5)?.onRoad,'relocated lot',b.id,x,z);
}
const used=new Set(),paths=new Map(),addresses=new Set();
for(const b of c.allBuildings){
  const {id}=b, key=(x,y)=>x+4096*y;
  const design=b.skyline?'skyline':b.museum?'museum':b.hospital?(b.hospitalWest?'hospitalWest':'hospital'):b.policeStation?'policeStation':b.tvTower?'tvTower':b.stadium?'stadium':b.jinghuParking?'parkingWing':b.musicHall?'musicHall':b.airport?'terminal':b.wanxinli?'wanxinli':b.newBay?'newBay':b.marina?'marina':undefined;
  check(c.getBuilding(id)===b&&b.production===(design?'special':'standard')&&b.design===design,
    'building production',id,b.production,b.design);
  production[b.production]++;
  const e=b.entrance;
  if(b.kind==='house'||b.kind==='apartment'){
    check(/^.+\d+号$/.test(b.address)&&!/[·#]|街屋|住户/.test(b.address),'address only',id,b.address);
    check(!addresses.has(b.address),'duplicate address',id,b.address);
    addresses.add(b.address);
    if(b.name==='海角里 15 号')check(b.address==='海角里15号','cape address',id);
  }
  check(b.floors.length===b.floorCount&&b.floorCount>0,'missing floors',id);
  check(b.district===b.originalDistrict,'district',id,b.originalDistrict,b.district);
  check(b.w>=5&&b.d>=5&&b.w*b.d>=30,'size',id);
  const unit=({N:[0,-1],W:[-1,0],E:[1,0],S:[0,1]})[e.dir];
  const occupy=(i,j)=>{
    const n=key(i,j);
    check(!used.has(n),'overlap',id,i,j);
    check(!paths.has(n),'building on approach',id,paths.get(n));
    used.add(n);
  };
  if(b.stadium||b.hospital){
    for(const [x,z] of b.groundCells){
      occupy(x,z);
      check(!c.roadAt(x+.5,z+.5).onRoad,'stadium on road',x,z);
    }
  }else if(b.airport||b.marina){
    const area=b.marina?marina.area(0):b.w*b.d;
    check(Math.abs(b.groundCells.length-area)<24,'survey footprint',id,b.groundCells.length);
    if(b.marina){
      check(b.id===marina.id&&b.floorCount===5&&b.height<=17&&b.footprint.length>12,'marina massing',b.id,b.height);
      check(marina.area(3)<.6*area,'marina office setback');
      for(const [x,z] of b.groundCells)
        check(!c.isSea(x,z)&&marina.inside(0,x+.5-b.x0,z+.5-b.y0),'marina ground parcel',x,z);
    }
    for(const [x,z] of b.groundCells)occupy(x,z);
  }else for(let j=b.y0;j<=b.y1;j++)for(let i=b.x0;i<=b.x1;i++){
    if(!b.museum||MuseumPlan.inLot(i,j))occupy(i,j);
  }
  for(let i=0;i<b.path;i++){
    const [x,z]=b.airport?TIDE_SITE.world(-i-.5,TIDE_SITE.terminal.entranceV).map(Math.floor):[e.x+i*unit[0],e.y+i*unit[1]],n=key(x,z);
    const ch=x<0||z<0?c.fringe.cell(x,z):c._ground[z]?.[x];
    check(!used.has(n)&&ch!=null&&!['#','V','W','~'].includes(ch),'entrance',id,x,z,ch);
    if(!b.airport)for(const k of [-1,1]){
      const u=x+k*unit[1],v=z-k*unit[0],side=key(u,v);
      const cell=u<0||v<0?c.fringe.cell(u,v):c._ground[v]?.[u];
      check(!used.has(side)&&cell!=null&&!['#','V','W','~'].includes(cell),'entrance shoulder',id,u,v,cell);
      paths.set(side,id);
    }
    paths.set(n,id);
  }
  for(let lv=0;lv<b.floorCount;lv++){
    const name=id+'/'+lv;
    let p;
    try{p=FloorPlans.generate(b,lv);}catch(err){check(false,'plan',name,err.stack);continue;}
    city.floors++;
    if(b.hospital){
      check(p.hospital&&p.floorY===HospitalPlan.levels[lv]&&b.floorCount===(b.hospitalWest?5:10),
        'hospital levels',name);
      check(p.adjoining===(HospitalPlan.linked(lv)?(b.hospitalWest?HospitalPlan.id:HospitalPlan.wing):undefined),
        'hospital bridges',name);
      check(p.activities.length===(p.ceiling?4:0)&&p.activities.every(d=>actions.has(d.theme)&&
        p.objs.some(o=>o.fixtureName===d.fixtureName)&&Number.isFinite(d.cx+d.cy)),'hospital activities',name);
      check(!p.objs.some(o=>o.diorama),'exhibit left at hospital',name);
    }else if(b.museum){
      check(p.museum&&p.floorY===MuseumPlan.heights[lv]&&b.name===MuseumPlan.name,'museum identity',name);
      check(p.arrivalFlight.axis===-1&&p.flight.axis===1&&p.lift.face===-1,'museum cores',name);
      check(p.activities.every(d=>actions.has(d.theme)&&p.objs.some(o=>o.fixtureName===d.fixtureName)),'museum actions',name);
    }else if(b.policeStation){
      check(p.policeStation&&p.floorY===PolicePlan.heights[lv]&&b.floorCount===4,'police identity',name);
    }else if(b.skyline){
      check(p.skyline===b.skyline&&p.floorY===b.floors[lv].y,'skyline identity',name);
      check(p.activities.every(d=>actions.has(d.theme)&&p.objs.some(o=>o.fixtureName===d.fixtureName)&&
        Number.isFinite(d.cx+d.cy)),'skyline activities',name);
    }else if(b.tvTower){
      check(b.id==='bld-downtown-010'&&b.height===199&&b.floorCount===6&&p.tvTower,'tv tower identity',name);
      check(p.floorY===[.13,5.4,11.4,137,141.5,146][lv],'tv tower level',name,p.floorY);
    }else if(b.wanxinli){
      const devices=p.objs.filter(o=>o.wanxinli);
      check(devices.length===[2,2,2,2,1,3][lv]&&devices.every(o=>o.fixture&&o.anchor),'west devices',name);
      check(p.stairs.first===(lv<4?0:4)&&p.stairs.last===(lv<4?3:5),'disjoint stairways',name);
    }else if(b.newBay){
      const points=p.bayPoints;
      check(lv<7&&points.length===(lv===0||lv===6?3:4),'new bay services',name);
      check(new Set(points.map(d=>d.key)).size===points.length,'new bay duplicate service',name);
      const shops=p.shopDevices||[];
      check(shops.length===(lv>=2&&lv<=4?6:0),'new bay shops',name,shops.length);
      city.newBay??={floors:0,services:0,shops:0};
      city.newBay.floors++;city.newBay.services+=points.length;city.newBay.shops+=shops.length;
    }else if(b.jinghu){
      if(b.musicHall)check(p.musicSeats.length===[0,140,24][lv],'concert seats',name);
      if(b.stadium&&p.program==='pitch')check(p.objs.filter(o=>o.jinghu).length===5,'field equipment',name);
    }else if(!b.airport&&!b.marina){
      const additions=p.activities||[];
      const grid=p.grid.map(row=>[...row]);
      const items=[...(p.shopDevices||[]),...additions];
      for(const d of items)for(let x=d.x;x<d.x+d.w;x++){
        check(!['#','V','X','~'].includes(grid[d.y][x]),'device overlap',name,d);
        grid[d.y][x]='X';
      }
      const path=walk({...p,grid});
      check(path.count===path.total,'device blocks path',name);
      if(b.planningHall){
        const exhibits=p.objs.filter(o=>o.diorama);
        check(p.elevator&&p.stairs&&p.programLabel===PlanningHall.halls[lv],'gallery circulation',name);
        check(exhibits.length===1&&exhibits[0].diorama===['harbour','bay','rail','district'][lv]&&
          path.touches(exhibits[0]),'missing or unreachable exhibit',name);
        if(!lv)check(p.objs.some(o=>o.kind==='reception'),'missing reception',name);
      }
      if(['school','medical'].includes(p.program)||p.use==='museum'&&p.program==='club'){
        const spaces=p.use==='museum'?p._featureRooms.filter(r=>r.kind==='gallery'):p._rooms;
        check(p.tenant.startsWith(p.kit),'public floor name',name,p.tenant,p.kit);
        check(additions.length===4,'public activities',name,p.kit,additions.length);
        check(spaces.length&&spaces.every(r=>r.label),'public room labels',name);
        check(spaces.every(r=>additions.some(d=>d.x>=r.x&&d.x<r.x+r.w&&d.y>=r.y&&d.y<r.y+r.h)),
          'public room without activity',name);
      }
      if(p.kit==='放映厅'&&p.program!=='lobby'){
        const screen=p.objs.find(o=>o.kind==='cinemaScreen');
        const banks=p.objs.filter(o=>o.kind==='cinemaBank');
        check(screen&&banks.length>=4&&banks.every(o=>o.y<screen.y&&path.touches(o)),'auditorium',name,banks.length);
      }
      if(p.shopSuite){
        const doors=p.doors.filter(d=>d.side==='shop');
        check(doors.length===2&&additions.length===2,'shop suite',name);
        for(const d of doors){
          const horizontal=d.axis==='h';
          check((horizontal?d.w:d.h)===2,'shop opening width',name);
          for(let i=0;i<2;i++)for(let step=-1;step<=1;step++){
            check(path.has(d.gx+(horizontal?i:step),d.gy+(horizontal?step:i)),'blocked shop opening',name,d);
          }
        }
        for(const r of [p.shopSuite.guest,p.shopSuite.service]){
          const fixtures=p.objs.filter(o=>o.x>=p.x0+r.x&&o.y>=p.y0+r.y&&
            o.x+o.w<=p.x0+r.x+r.w&&o.y+o.h<=p.y0+r.y+r.h);
          check(fixtures.length>=2&&fixtures.every(path.touches),'shop furnishings',name,r.label);
        }
      }
      for(const d of items)check([d.x,d.x+d.w-1].some(x=>path.has(x,d.y+(d.rot?-1:1))),'device approach',name,d);
      check(p.kit&&additions.every(d=>actions.has(d.theme)),'activity kit',name,p.kit);
      if(additions.length){
        equipped.add(id);activityFloors++;
        themes[p.kit]=(themes[p.kit]||0)+1;
        activityCount+=additions.length;
      }
    }
    const a=walk(p);
    city.reachable+=a.count;city.usable+=a.total;
    // The frozen ordinary-room survey predates this purpose-built complex.
    if(b.newBay)for(const point of p.bayPoints){
      check(p.objs[point.slot]?.bayKey===point.key&&a.touches(p.objs[point.slot]),'unreachable new bay service',name,point.key);
    }
    if(b.jinghu){
      for(const d of p.activities){
        check(actions.has(d.theme)&&a.has(d.x,d.y)&&a.has(d.x,d.y+(d.rot?-1:1)),'venue activity approach',name,d);
      }
      if(b.stadium)for(const d of p.shopDevices){
        const dx=Math.round(Math.sin(d.rot)),dy=Math.round(Math.cos(d.rot));
        check(a.has(d.x,d.y)&&a.has(d.x+dx,d.y+dy),'blocked stadium device',name,d);
      }
      if(b.stadium&&lv===b.streetLevel+2)for(const [x,z] of [[644,442],[654,454],[604,439]])
        check(a.has(x-p.x0,z-p.y0),'inaccessible east hall',name,x,z);
      if(b.jinghuParking&&lv===2)check(a.has(14,0),'no walkway to east hall',name);
      if(b.musicHall&&lv===1)check(a.has(15,5)&&a.has(15,12),'inaccessible stage',name);
    }
    if(b.wanxinli){
      for(const o of p.objs.filter(o=>o.wanxinli||o.tray))
        check(a.touches(o),'unreachable west device',name,o.wanxinli||o.tray);
      check((p.shopDevices?.length||0)===(lv===3?6:lv===4?1:0),'west concourse shops',name);
      for(const d of p.shopDevices||[])
        check(a.touches({x:d.x+p.x0,y:d.y+p.y0,w:1,h:1}),'inaccessible shop fixture',name,d.type);
      for(const q of [p.stairs,p.elevator].filter(Boolean))for(let j=0;j<3;j++)for(let i=0;i<q.w;i++)
        check(a.has(q.gx+i,q.gy+q.h+j),'blocked west landing',name,q.name,i,j);
    }
    const plate=b.newBay?null:rooms.inspect(b,lv,p,a);
    const mode=p.airport?'airport':p.program;
    const stats=city.newAreas[mode]??={levels:0,floorArea:0,furniture:0,free:0};
    stats.levels++;stats.floorArea+=plate?.footprint??p.w*p.h;
    stats.free+=a.count-(plate?.deckCells||0);
    if(plate?.terrace){
      stats.terrace={floorArea:plate.terrace,free:plate.deckCells};
    }
    const fixtures=p.objs.filter(o=>!o.core&&o.solid);
    const area=fixtures.reduce((n,o)=>n+o.w*o.h,0);
    let outside=0;
    if(plate?.terrace){
      for(const o of fixtures)if(!marina.inside(lv,o.x-p.x0+o.w/2,o.y-p.y0+o.h/2))outside+=o.w*o.h;
      stats.terrace.furniture=outside;
    }
    stats.furniture+=area-outside;
    city.decor+=area;
    if(a.count<a.total*.945)access.push([name,a.count,a.total,mode,p.w,p.h]);
    check(a.has(p.spawn.gx,p.spawn.gy),'spawn',name,p.spawn);
    if(lv===(b.streetLevel||0))check(p.exit&&a.has(p.exit.gx,p.exit.gy),'exit',name,p.exit);
    const hasLift=b.production==='special'||b.floorCount>2;
    const lift=hasLift&&b.floors[lv].liftStop!==false;
    check(!!b.elevator===hasLift&&!!p.elevator===lift&&!!(p.stairs||p.arrivalStairs)===(b.floorCount>1),'vertical access',name);
    if(!lift)check(!p.objs.some(o=>o.kind==='elevator'||o.kind==='elevatorButton'),'phantom elevator',name);
    if(b.hospital){
      const shape=HospitalPlan.core(b.hospitalWest);
      for(const [q,[x,z]] of [['stairs',shape.stairs],['elevator',shape.lift],['arrivalStairs',[4,-5.5]]]){
        const k=p[q];
        if(!k)continue;
        check(Math.abs(k.x-HospitalPlan.cx-x)<.001&&Math.abs(k.y-HospitalPlan.cz-z)<.001,
          'hospital shaft alignment',name,q);
        check(a.has(k.approach.gx,k.approach.gy),'hospital landing',name,q);
        city.landings++;shaft.add(id+'/'+q);
      }
    }else if(b.policeStation){
      for(const [q,[x,z]] of [['stairs',PolicePlan.stairs],['elevator',PolicePlan.lift]]){
        const k=p[q];
        check(k&&Math.abs(k.x-PolicePlan.cx-x)<.001&&Math.abs(k.y-PolicePlan.cz-z)<.001,
          'police shaft alignment',name,q);
        if(!k)continue;
        const span=Array.from({length:k.w},(_,i)=>a.has(k.gx+i,k.gy+k.h));
        check(span.every(Boolean),'police landing',name,q,span);
        city.landings++;shaft.add(id+'/'+q);
      }
    }else if(b.skyline){
      check(p.skyElevators.length===p.design.cores.length,'skyline lift count',name);
      for(const [q,k] of [['stairs',p.stairs],['arrivalStairs',p.arrivalStairs],
        ...p.skyElevators.map((e,i)=>['elevator'+i,e])]){
        if(!k)continue;
        check(a.has(k.approach.gx,k.approach.gy),'skyline landing',name,q,k.approach);
        city.landings++;shaft.add(id+'/'+q);
      }
    }else if(b.floorCount>1){
      for(const q of lift?['stairs','elevator']:['stairs']){
        city.landings++;
        const k=p[q],source=(b.wanxinli&&lv>=4?b.serviceCore:b.core)[q];
        check(k&&k.w===source.w&&k.h===source.h&&k.x===source.x&&k.y===source.y,'alignment',name,q);
        if(!k)continue;
        const span=k.landingX!=null?[a.has(k.approach.gx,k.approach.gy)]:Array.from({length:k.w},(_,i)=>a.has(k.gx+i,k.gy+k.h));
        check(span.every(Boolean),'landing',name,q,k.approach,span);
        shaft.add(id+'/'+q);
      }
    }
    for(const d of p.doors){
      city.doors++;
      if(a.has(d.gx,d.gy))city.doorsAccessible++;
      else doors.push([name,d.gx,d.gy]);
    }
    if(p.workDevice){
      city.workplaces++;
      const {x,y}=p.workDevice;
      check(a.has(x,y)&&a.has(x,y-1),'workplace',name,x,y);
    }
    if(b.marina)inspectMarina(b,lv,p,a);
    if(p.airport){
      const services=p.objs.filter(o=>o.service);
      const seats=services.filter(o=>o.service==='seat');
      const list=services.filter(o=>!a.touches(o)).map(o=>[o.service,o.x,o.y]);
      check(!list.length,'unreachable terminal fixtures',lv,list);
      check(a.has(0,20),'curbside',lv);
      check(p.arrivalStairs&&a.has(37,36)&&a.has(39,36),'arrivals landing',lv);
      if(lv)for(let x=12;x<=44;x++)check(a.has(x,40),'inbound gates',x);
      else{
        for(let z=20;z<=37;z++)check(a.has(41,z),'claim aisle',z);
        for(let x=0;x<=41;x++)check(a.has(x,20),'pickup aisle',x);
        check(a.has(26,0)&&p.exit.side==='W','side and main doors');
        const u=Math.floor(TIDE_T1.baggage);
        for(let z=Math.floor(TIDE_T1.feeds[0]);z<TIDE_T1.hall;z++)
          check(a.has(u,z),'carousel to apron',u,z);
      }
      if(lv)check(a.has(67,18)&&a.has(64,18),'train access',lv);
      if(lv){
        for(const x of TIDE_T1.screening)check(a.has(Math.floor(x),22),'lane',x);
        for(const g of TIDE_T1.gates){
          check(a.has(Math.floor(g.axis),81)&&a.has(Math.floor(g.x),59),'boarding',g.id);
          const {ramp,deck,landing}=TIDE_T1,u=g.x-ramp.offset;
          for(let z=ramp.toe;z<=landing;z++)check(a.has(Math.floor(u),z),'cargo ramp',g.id,z);
          for(let x=Math.floor(u);x<g.axis;x++)check(a.has(x,Math.floor(landing)),'cargo landing',g.id,x);
          check(Math.abs(p.floorY+deck(ramp.toe,u)-ramp.apron)<1e-6&&
            Math.abs(deck(ramp.top,u)-deck(landing,g.axis))<1e-6,'ramp height',g.id);
          check(seats.filter(s=>s.gate===g.id).length===38,'seat pairs',g.id);
        }
      }
      airport.push({level:lv,height:p.floorY,walkable:a.count,fixtures:p.objs.length,interactive:services.length,
        seatPairs:seats.length,amenities:[...new Set(services.map(o=>o.service))]});
    }
  }
}
// Raised lots must not share pavement or be cut into overlapping remnants.
const underDeck=c.fillers.filter(f=>f.under);
city.underDeck={plots:underDeck.length,cells:underDeck.reduce((n,f)=>n+f.area,0)};
for(const f of underDeck){
  check(f.area===f.painted,'partial underpass lot',f.id,f.area,f.painted);
  for(let z=f.y0;z<=f.y1;z++)for(let x=f.x0;x<=f.x1;x++){
    check(c.fillAt(x,z)===f,'overlapping underpass lot',f.id,x,z,c.fillAt(x,z)?.id);
    check(!['=','y'].includes(c._ground[z][x]),'underpass lot on pavement',f.id,x,z);
  }
}
const marketShops=c.allBuildings.filter(b=>b.marketShop);
const marketLots=c.fillers.filter(f=>f.district==='commercial');
const pavilionKinds=['market','nightmarket','tempmarket'];
city.market={shops:marketShops.length,levels:marketShops.reduce((sum,b)=>sum+b.floorCount,0),
  frontages:c.allBuildings.filter(b=>b.district==='commercial').length,
  pavilions:marketLots.filter(f=>pavilionKinds.includes(f.kind)&&f.w>=5&&f.h>=5).length,
  courts:marketLots.filter(f=>f.marketCourt).length,shopFootprint:marketShops.reduce((sum,b)=>sum+b.w*b.d,0)};
const northPlots=c.fillers.filter(f=>f.northQuay);
city.market.northShore=northPlots.map(f=>[f.kind,f.x0,f.y0,f.w,f.h,!!f.northWalk]);
check(northPlots.length===7&&northPlots.filter(f=>f.northWalk).length===3,'north promenade',city.market.northShore);
for(const f of northPlots){
  check(f.painted===f.area&&c.fillAt(f.x0,f.y0)===f&&c.fillAt(f.x1,f.y1)===f,'north plot',f.id);
}
// Keep both cross streets accessible from the Haijiao station forecourt.
const haijiao=c.stations.find(s=>s.id==='old').entrance;
const quayShops=marketShops.filter(b=>b.fringe);
const eastTea=FloorPlans.generate(c.allBuildings.find(b=>b.id==='bld-cape-strand-264'),0);
check(eastTea.shopSuite?.guest.label==='茶室'&&eastTea.shopSuite?.service.label==='备餐间'&&
  eastTea.objs.filter(o=>!o.core).length>=18&&eastTea.activities.length+eastTea.shopDevices.length>=5,
  'east entrance tea shop');
check(quayShops.length===36,'missing quay shops',quayShops.length);
const quayActions={
  'arcade-112':[['bao','deskBell']],
  'arcade-113':[['newsRack','deskBell'],['newsRack']],
  'arcade-114':[['rose','daisy','rose','daisy','drawerUnit']],
  'arcade-115':[['tea','deskBell'],['tea','newsRack']],
  'arcade-116':[['deskBell','vendingIndoor','powerBank']],
  'arcade-117':[['ice','deskBell'],['ice','vendingIndoor'],['waterDispenser']]
};
for(const b of quayShops){
  for(let lv=0;lv<b.floorCount;lv++){
    const p=FloorPlans.generate(b,lv),devices=p.shopDevices||[];
    if(quayActions[b.id]){
      check(p.activities.length===(p.program==='apartment'?2:4),'quay activity count',b.id,lv,p.activities);
      const actual=devices.map(d=>d.theme||d.type).sort();
      check(actual.join()===quayActions[b.id]?.[lv]?.slice().sort().join(),'shop interactions',b.id,lv,actual);
    }else{
      check(p.activities.length>=2,'quay suite activity count',b.id,lv,p.activities);
      if(!lv)check(p.shopSuite&&devices.length>=2,'quay shop suite',b.id,lv);
    }
    if(!lv&&['arcade-113','arcade-114'].includes(b.id))
      check(!p.objs.some(o=>['fridge','freezer'].includes(o.kind)),'unexpected cold storage',b.id);
    if(!lv&&b.id==='arcade-113')check(p.objs.filter(o=>o.kind==='bookshelf').length>=3,'book display');
  }
  const e=b.entrance;
  check(c.buildingAt(b.cx,b.cy)===b,'quay shop lookup',b.id);
  const dx=({E:1,W:-1})[e.dir]||0,dz=({N:-1,S:1})[e.dir]||0;
  check(c.fringe.cell(e.x+dx*b.path,e.y+dz*b.path)==='=','quay shop off street',b.id);
  for(let y=b.y0;y<=b.y1;y++)for(let x=b.x0;x<=b.x1;x++){
    check(!c.stationApproachAt(x,y)&&c.fringe.cell(x,y)==='#','quay shop footprint',b.id,x,y);
  }
}
for(let z=23;z<=40;z++)for(let x=haijiao.x-4;x<=haijiao.x;x++){
  check(!['#','V','~'].includes(c.fringe.cell(x,z)),'Haijiao station access',x,z);
}
const axisEntrance=c.stations.find(s=>s.id==='market').entrance;
for(let y=-22;y<=axisEntrance.y;y++)for(let x=axisEntrance.x-1;x<=axisEntrance.x+1;x++){
  const ch=y<0?c.fringe.cell(x,y):c._ground[y][x];
  check(!['#','X','~','V','W'].includes(ch),'north walk',x,y,ch);
}
// 四段新增街面都须有可进入的建筑，门前通路接到真实街道。岸侧留出两格步道。
for(const [first,last,x0,z0,x1,z1] of [
  [120,132,224,-46,430,0], [133,147,-45,185,0,352],
  [148,165,810,232,1006,310], [166,174,458,541,570,603]
]){
  for(let n=first;n<=last;n++){
    const b=c.getBuilding('arcade-'+n);
    check(b?.enterable&&b.x0>=x0&&b.y0>=z0&&b.x1<x1&&b.y1<z1,'missing street frontage',n);
    if(!b)continue;
    const e=b.entrance,dx=({E:1,W:-1})[e.dir]||0,dz=({N:-1,S:1})[e.dir]||0;
    const x=e.x+dx*b.path,z=e.y+dz*b.path;
    check((b.fringe?c.fringe.cell(x,z):c._ground[z][x])==='=','shop off street',b.id);
    for(let j=b.y0;j<=b.y1;j++)for(let i=b.x0;i<=b.x1;i++){
      check(c.buildingAt(i,j)===b&&!c.isSea(i,j)&&!c.isReserved(i,j)&&!c.overheadAt(i,j)&&
        !c.isTrafficIsland(i,j)&&!c.stationApproachAt(i,j),'blocked parcel',b.id,i,j);
      if(j<0)check(!c.isSea(i,j-2),'north shore setback',b.id,i,j);
      if(i<0)check(!c.isSea(i-2,j),'west shore setback',b.id,i,j);
    }
  }
}
const registeredMarkets=marketLots.filter(f=>f.marketCourt&&pavilionKinds.includes(f.kind));
city.market.publicStalls=registeredMarkets.length;
city.market.frontageArea=c.allBuildings.filter(b=>b.district==='commercial').reduce((s,b)=>s+b.w*b.d,0);
city.market.publicArea=marketLots.filter(f=>f.marketCourt).reduce((s,f)=>s+f.area,0);
city.market.shopFloors=Object.fromEntries(marketShops.map(b=>[b.name,b.floorCount]));
check(city.market.shops===101&&city.market.levels===197&&registeredMarkets.length>0,'missing active market',city.market.shops,city.market.levels,registeredMarkets.length);
check(new Set(marketShops.map(b=>b.name)).size===marketShops.length,'duplicate storefront names');
for(const f of marketLots.filter(f=>f.marketCourt)){
  const [x,z]=f.marketEntry||[];
  const ground=c._ground[Math.floor(z)]?.[Math.floor(x)];
  check(ground&&!['#','V','~','W'].includes(ground)&&f.painted>=f.area*.85,'isolated court',f.id,x,z,ground,f.area,f.painted);
}
check(exchange.floors.length===5&&exchange.officeLevels===2&&exchange.shops===27&&exchange.gates.length===7,
  'marina programme',exchange.floors.length,exchange.shops,exchange.gates.length);
check(city.newBay?.floors===7&&city.newBay.services===26&&city.newBay.shops===18,'new bay programme',city.newBay);
check(city.buildings===deeds.length+deeds.fringe.length+3+marketShops.length+1+1-MuseumPlan.absorbed.length-PolicePlan.replaces.length,'lost buildings',city.buildings,deeds.length);
const stadium=c.getBuilding(JinghuSite.stadium);
check(stadium.streetLevel===1&&stadium.floors.map(f=>f.label).join(',')==='B1,1F,2F,3F,4F','stadium floor order');
const hospitalExtra=10+5-deeds.find(row=>row[0]===HospitalPlan.id)[9];
const galleryExtra=PlanningHall.halls.length-deeds.find(row=>row[0]===PlanningHall.id)[9];
const skylineExtra=c.allBuildings.filter(b=>b.skyline).reduce((s,b)=>s+b.floorCount-deeds.find(row=>row[0]===b.id)[9],0);
const replacedFloors=[...MuseumPlan.absorbed,...PolicePlan.replaces].reduce((s,id)=>s+deeds.find(row=>row[0]===id)[9],0);
const policeFloors=c.getBuilding(PolicePlan.id).floorCount;
check(city.floors===3658+city.market.levels+5+7+4+2-14+6+stadium.streetLevel+galleryExtra+hospitalExtra+skylineExtra+policeFloors-replacedFloors,'lost levels',city.floors);
for(const h of c.stations){
  const building=c.getBuilding(h.buildingId);
  const owner=({west:'infill-0638',central:'xinwancheng',marina:'marina-tod',airport:TIDE_SITE.terminal.id})[h.id];
  check(building.stationId===h.id&&building.id===(owner||'station-'+h.id)&&
    building.production===(owner?'special':'standard'),'station building',h.id,building.id);
  for(const id of h.lines){
    const st=c.stationIndex.lines.get(id).stations.find(s=>s.hubId===h.id);
    const platform=c.stationIndex.levelFor(h,id);
    check(st.buildingId===building.id&&platform.id===st.platformId&&
      c.railStops.includes(platform)&&platform.platforms.includes(st.id),'platform mapping',h.id,id);
  }
  const e=h.entrance;
  const ch=e&&(e.x<0||e.y<0?c.fringe.cell(e.x,e.y):c._ground[e.y]?.[e.x]);
  const ok=e&&ch&&!['#','W','V','~'].includes(ch);
  check(ok,'station',h.name,e?.x,e?.y,ch);
  transit.push([h.id,h.name,h.lines,e?.x,e?.y,ch]);
}
check(c.stations.some(h=>h.id==='marina'&&h.lines.includes('airport')&&h.lines.length>=2),'transfer');
check(c.railways.some(l=>l.id==='airport'&&l.stations.length===2&&l.stations[0].s<l.stations[1].s),'airport service');
const {runway,world,local}=TIDE_SITE;
const station=id=>c.stations.find(h=>h.id===id);
const line=id=>c.railways.find(l=>l.id===id);
const hub=station('tide'),cap=station('cape');
check(hub?.lines.join(',')==='red,green,blue'&&cap?.lines.join(',')==='blue','south service');
for(const id of ['red','green']){
  const l=line(id),end=l.stations.at(-1);
  check(end.hubId==='tide'&&end.terminal&&end.y>8&&Math.abs(end.s-l.drawEnd)<.01,'south terminus',id);
  check(Math.hypot(hub.x-end.x,hub.z-end.z)<.025,'shared R/G platform',id);
  check(l.piers.length>10,'elevated supports',id);
}
check(line('blue').stations.at(-2)?.hubId==='tide'&&line('blue').stations.at(-1)===cap&&cap.terminal,'B onward');
check(line('green').points.some(p=>p.x>TIDE_SITE.x(340)&&p.x<TIDE_SITE.x(345)&&p.z<TIDE_SITE.z(448)&&p.z>TIDE_SITE.z(438)),'G north shore');
check(!line('red').points.some(p=>p.z>TIDE_SITE.z(441.5)),'R southern hook');
const shuttle=line('airport'),stop=shuttle.stations.at(-1);
const t1=TIDE_SITE.terminal;
const exit=shuttle.at(stop.s,t1.stationOffset),entry=local(exit.x,exit.z);
const center=local(stop.x,stop.z);
check(Math.abs(center[0]-t1.w-5.18-5.19/2)<.005&&Math.abs(center[1]-t1.stationV)<.005,
  'station and terminal must share a wall',center);
for(let s=-t1.stationHalf;s<=t1.stationHalf;s+=.5){
  const edge=shuttle.at(stop.s+s,t1.stationOffset);
  const [u,v]=local(edge.x,edge.z);
  check(Math.abs(u-t1.w)<.005&&Math.abs(v-s-t1.stationV)<.005&&
    Math.abs(edge.y+.655-t1.storey)<.005,'platform level and alignment',s,u,v,edge.y);
}
check(Math.abs(entry[0]-68)<.04&&Math.abs(entry[1]-18.5)<.04&&Math.abs(exit.y+.655-4.8)<.001&&stop.side<0,
  'station link',entry,exit.y,stop.side);
const rv=shuttle.points;
let rotation=0,curve=0,prior=0,turning=false,maxGrade=0;
for(let i=1;i<rv.length;i++){
  const p=rv[i],q=rv[i-1],heading=Math.atan2(p.z-q.z,p.x-q.x);
  maxGrade=Math.max(maxGrade,Math.abs(p.y-q.y)/(p.s-q.s));
  if(i>1){
    const delta=heading-prior;
    check(delta>-.0001&&delta<.05,'shuttle reverse bend',i,delta);
    if(delta>1e-4&&!turning)curve++;
    turning=delta>1e-4;
    rotation+=delta;
  }
  prior=heading;
}
check(curve===1&&rotation>0&&maxGrade<.125,'shuttle geometry',curve,rotation,maxGrade);
check(c.landforms.length===4&&c.landforms[3].id==='cat-island'&&runway.bridges.length===0,'four shores with the airport on Baifan');
for(const [u,v] of [...runway.apronSurface,[t1.w,t1.stationV],[t1.w+t1.stationOffset,t1.stationV],[0,0],[0,42],[68,42],[-10,42]]){
  const [x,z]=world(u,v),back=local(x,z);
  check(!c.isSea(x,z)&&Math.hypot(u-back[0],v-back[1])<1e-6,'reclaimed apron',u,v,x,z);
}
for(let s=0;s<=221;s+=4)for(let t=28;t<=105;t+=4)check(!c.isSea(...TIDE_SITE.axis(s,t)),'gap under taxi field',s,t);
city.shuttle={curve,maxGrade,platformHeight:exit.y+.655,opening:entry,turnDegrees:rotation*180/Math.PI};
city.airportWorld={arrival:t1.entrance,side:t1.sideEntrance,link:[exit.x,exit.z],taxiwayLinks:runway.links.length,bridges:runway.bridges.length};
for(let s=0;s<runway.length;s+=1){
  for(const t of [-11,0,11,30]){
    const [x,z]=TIDE_SITE.axis(s,t);
    check(Math.abs(TIDE_SITE.survey(x,z).t-t)<1e-6&&!c.isSea(x,z),'runway edge',s,t,x,z);
  }
}
for(const s of runway.links)for(let t=38;t<=89;t++){
  const [x,z]=TIDE_SITE.axis(s,t);
  check(!c.isSea(x,z),'taxiway crossing',s,t);
}
// Check the pavement as a continuous polyline. Several approaches meet
// between two source vertices, which is also how the car graph is built.
const roads=new Map([...c.roads,...c.highways].map(r=>[r.id,r]));
function distance(road,p,hit){
  let gap=Infinity;
  for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i],dx=b.x-a.x,dz=b.z-a.z;
    const k=Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
    const x=p.x-a.x-k*dx,z=p.z-a.z-k*dz,d=x*x+z*z;
    if(d>=gap)continue;
    gap=d;
    if(hit){
      hit.y=a.y+(b.y-a.y)*k;
      hit.w=a.w+(b.w-a.w)*k;
      hit.s=a.s+(b.s-a.s)*k;
    }
  }
  return Math.sqrt(gap);
}
// Check the actual road mouths after projection, corner rounding, joins
// and fixed-width ramps. Quays and gates must end at the water or facility.
const ordinary=c.roads.filter(r=>!r.elevated).concat(c.fringe.roads);
const ends=new Set(['st-i1','st-i2','st-i3','st-p2','st-p3','st-p6','cape-05','cape-l5']);
const designStops=[],junctionGaps=[];
for(const r of ordinary){
  if(r.closed||r.points.length<2)continue;
  for(const k of [0,-1]){
    const p=r.points.at(k);
    if(k===-1&&ends.has(r.id)||k===0&&r.id==='west-yard'||k===-1&&r.id==='plant-way'){
      designStops.push([r.id,r.name,p.x,p.z]);continue;
    }
    let best=Infinity,adjacent='';
    for(const to of ordinary.concat(c.highways)){
      if(to.id===r.id)continue;
      const endpoint=to.points[0],last=to.points.at(-1);
      if(!endpoint||to.elevated&&Math.min(Math.hypot(p.x-endpoint.x,p.z-endpoint.z),Math.hypot(p.x-last.x,p.z-last.z))>1)continue;
      const gap=distance(to,p);
      if(gap<best){best=gap;adjacent=to.id;}
      if(best<.0001)break;
    }
    junctionGaps.push([r.id,k,adjacent,+best.toFixed(5)]);
    check(best<.12,'street hanging past junction',r.id,k,adjacent,best);
  }
}
city.streets={strokes:ordinary.length,joinedEnds:junctionGaps.length,stops:designStops,
  biggestGaps:junctionGaps.sort((a,b)=>b[3]-a[3]).slice(0,8)};
check(designStops.length===ends.size+2,'missing pier or gate',designStops);
// Inspect the shipped lane geometry, including the two-way west port approach.
const ramps=c.highways.filter(r=>r.kind==='ramp');
const mains=c.highways.filter(r=>r.kind==='deck');
const westHub=c.interchanges.find(h=>h.id==='ix-city');
const eastHub=c.interchanges.find(h=>h.id==='ix-east');
const central=roads.get('hw-cross').points.filter(p=>p.x>=102&&p.x<=eastHub.x);
check(central.length>0&&central.every(p=>Math.abs(p.z-westHub.z)<.01)&&
  distance(roads.get('art-central'),westHub)<.01,'cross-city highway deviates from boulevard');
// Bound curvature across the entire western bend, including the join to the straight.
const approach=roads.get('hw-cross').points;
check(minRadius(approach.filter(p=>p.x<122))>65,'tight western highway bend');
// Use the circumcircle of adjacent samples, including both sides of bridge seams.
function minRadius(pts){
  let radius=Infinity;
  for(let i=1;i+1<pts.length;i++){
    const a=pts[i-1],b=pts[i],c=pts[i+1],dx=b.x-a.x,dz=b.z-a.z,ex=c.x-b.x,ez=c.z-b.z;
    const cross=Math.abs(dx*ez-dz*ex);
    if(cross>1e-9)radius=Math.min(radius,Math.hypot(dx,dz)*Math.hypot(ex,ez)*Math.hypot(c.x-a.x,c.z-a.z)/(2*cross));
  }
  return radius;
}
for(const h of mains){
  const r=minRadius(h.points);
  check(r>30,'tight highway bend',h.id,r);
}
for(const main of mains)for(const next of mains){
  if(main===next)continue;
  const p=main.points.at(-1),q=next.points[0];
  if(Math.hypot(q.x-p.x,q.z-p.z)>.01)continue;
  const r=minRadius([main.points.at(-2),p,next.points[1]]);
  check(r>25,'sharp highway seam',main.id,next.id,r);
}
const north=c.interchanges.find(h=>h.id==='ix-north-exit');
check(north?.number==='01'&&north.roads.includes('st-n5')&&north.landings.length===2,'missing Jinsui access');
const airportIds=['fy-dep-in','fy-dep','fy-dep-out','fy-curb-link','fy-arr-in','fy-arr-out'];
const terminalHub=c.interchanges.find(h=>h.id==='ix-marina');
for(const ids of [ramps.filter(r=>r.airport).map(r=>r.id),terminalHub?.ramps||[]]){
  check(ids.length===airportIds.length&&airportIds.every(id=>ids.includes(id)),'airport ramp inventory',ids);
}
const departureDeck=roads.get('fy-dep'),outlets=['fy-curb-link','fy-dep-out'].map(id=>roads.get(id));
function departureOutlet(from,to){
  return from===departureDeck&&outlets.includes(to)&&to.links[0]===from.id&&Number.isFinite(from.outlets?.[to.id]);
}
const supports=[];
for(const h of c.highways)for(const p of h.piers)for(const f of p.feet)supports.push({...f,y:p.y,id:h.id});
for(const h of c.railways)for(const p of h.piers)supports.push({...h.at(p.s,p.offset),id:h.id});
city.rampSurvey=[];
for(const [i,r] of ramps.entries()){
  let grade=0;
  const hit={};
  for(const k of [0,-1]){
    const to=roads.get(r.links.at(k)),p=r.points.at(k);
    // 两个出口在同一横断面分叉，下面分别核对带符号的偏距及两侧路缘。
    if(k===0?departureOutlet(to,r):departureOutlet(r,to))continue;
    // 匝道中心对齐主线外侧车道，距真实桥面边缘 1.55m。
    const offset=to.kind==='deck'&&r.oneWay?to.width*.5-1.55:0;
    const gap=distance(to,p,hit);
    const level=to.kind==='deck'||to.kind==='ramp'?Math.abs(hit.y-p.y)<.05:p.y<.1;
    check(Math.abs(gap-offset)<.04&&level,
      'ramp endpoint',r.id,to.id,k,gap,hit.y,p.y);
  }
  for(const [j,p] of r.points.entries()){
    const prev=r.points[j-1];
    if(prev)grade=Math.max(grade,Math.abs(p.y-prev.y)/(p.s-prev.s));
    for(const main of mains){
      if(distance(main,p,hit)>=(main.width+p.w)/2)continue;
      // A merge can straddle a seam between consecutive decks at a bridge end.
      const dy=Math.abs(hit.y-p.y);
      check(dy>3.6||Math.min(p.s,r.length-p.s)<26&&dy<.05,'ramp deck conflict',r.id,main.id,p.s,dy);
    }
    if(p.y>.11&&p.y<3.3)for(const street of ordinary){
      if(r.links.includes(street.id))continue;
      const width=(street.width+p.w)/2+(street.sidewalk||0);
      check(distance(street,p)>=width,'ramp blocks street or sidewalk',r.id,street.id,p.s,p.y);
    }
    for(const line of c.railways){
      if(distance(line,p,hit)<(p.w+6)/2)check(Math.abs(hit.y-p.y)>4.3,'ramp rail conflict',r.id,line.id,p.s);
    }
    for(const b of c.allBuildings){
      // The rotated terminal and the station concourse have separate footprint checks below.
      if(b.airport||b.marina||p.x<b.x0-p.w/2||p.x>b.x1+1+p.w/2)continue;
      const gap=Math.hypot(Math.max(0,b.x0-p.x,p.x-b.x1-1),Math.max(0,b.y0-p.z,p.z-b.y1-1));
      check(gap>p.w/2,'ramp through building',r.id,b.id,p.s);
    }
  }
  check(grade<(r.airport ? .1 : .15),'steep ramp',r.id,grade);
  const radius=minRadius(r.points);
  check(radius>7,'tight ramp bend',r.id,radius);
  city.rampSurvey.push({id:r.id,length:r.length,maxGrade:grade,minRadius:radius});
  for(const f of supports){
    if(f.id===r.id)continue;
    const d=distance(r,f,hit);
    check(f.y<=hit.y+.65||d>hit.w/2+.95,'pier in ramp',r.id,f.id,f.x,f.z);
  }
  for(const other of ramps.slice(i)){
    const shared=r.access&&r.access.group===other.access?.group&&r.access.side===other.access.side;
    const forward=departureOutlet(r,other),reverse=departureOutlet(other,r);
    const linked=!forward&&!reverse&&r.links.includes(other.id);
    let gap=Infinity;
    for(const p of r.points)for(const q of other.points){
      if(Math.abs(p.y-q.y)>=3.6||r===other&&Math.abs(p.s-q.s)<10)continue;
      if(shared&&p.y<.11&&q.y<.11)continue;
      // 仅放行相接的端部。两条下行匝道彼此之间仍须保持完整间距。
      if(forward&&r.length-p.s+q.s<9||reverse&&other.length-q.s+p.s<9)continue;
      if(linked&&Math.min(p.s,r.length-p.s)+Math.min(q.s,other.length-q.s)<9)continue;
      gap=Math.min(gap,Math.hypot(p.x-q.x,p.z-q.z)-(p.w+q.w)/2);
    }
    check(gap>.5,'overlapping ramps',r.id,other.id,gap);
  }
}

// Drive the game's deck resolver along each access pair. Leave the exit
// laterally onto the street, then enter from ground level on the other ramp.
// 用规划的中心线高度验证连续性，不依赖渲染器或玩家全局变量。
const deck=require('../../src/worldgen/roads/decks.js')({site:TIDE_SITE,berth:TIDE_INTERCHANGE.berth,
  openDoor:()=>1,deckYAt:()=>null,gap:()=>null});
const drive=require('../../src/sim/roads/deck-motion.js')(deck,{tile:40,street(){},fall(){throw Error('unexpected fall');}});
deck.build(c);
function checkDepartureFork(){
  const [bus,through]=outlets;
  if(!departureDeck||!bus||!through)return; // 已由机场匝道清单报告。
  const from=departureDeck.points.at(-2),tip=departureDeck.points.at(-1);
  const tx=(tip.x-from.x)/(tip.s-from.s),tz=(tip.z-from.z)/(tip.s-from.s);
  check(departureDeck.links[1]===through.id&&Object.keys(departureDeck.outlets||{}).length===2&&
    Math.abs(tip.w-9)<.01&&Math.hypot(tx+t1.forward[0],tz+t1.forward[1])<.01,'T1 departure cross section',tip);
  const edges=outlets.map(r=>{
    const [p,q]=r.points,dx=p.x-tip.x,dz=p.z-tip.z,offset=departureDeck.outlets?.[r.id];
    const lateral=dz*tx-dx*tz;
    check(departureOutlet(departureDeck,r)&&Math.hypot(dx+tz*offset,dz-tx*offset)<.04&&
      Math.abs(p.y-tip.y)<.05,'T1 outlet endpoint',r.id,lateral,offset,p.y,tip.y);
    check(Math.hypot((q.x-p.x)/(q.s-p.s)-tx,(q.z-p.z)/(q.s-p.s)-tz)<.01,'T1 outlet tangent',r.id);
    return {left:lateral-p.w/2,right:lateral+p.w/2};
  });
  check(Math.abs(edges[0].left+tip.w/2)<.04&&Math.abs(edges[1].right-tip.w/2)<.04&&
    Math.abs(edges[1].left-edges[0].right-.60)<.04,'T1 outer edges and island',edges);
  // 沿出发车流的实际分道轨迹越过接缝，不重置桥面归属。
  const route=c.highwayRoutes.find(r=>r.id==='fy-departures')?.points||[];
  const end=route.indexOf(through.points[1])-1;
  if(end<10)return check(false,'missing T1 departure route');
  const [ux,uz]=t1.along;
  for(const r of outlets){
    const lane=route.slice(end-10,end+1).map(p=>{
      const off=r===bus?p.busOffset||0:0;
      return {x:p.x+ux*off,z:p.z+uz*off,y:p.y,s:p.s};
    });
    const last=lane.at(-1),start=r.points[0];
    check(Math.hypot(last.x-start.x,last.z-start.z,last.y-start.y)<.04,'T1 vehicle lane seam',r.id);
    let prev={...lane[0],h:departureDeck};
    for(const q of lane.slice(1).concat(r.points.slice(1,11))){
      const hit=deck.surface(q.x,q.z,prev,q.x-prev.x,q.z-prev.z);
      if(!hit||Math.abs(hit.y-q.y)>=.05||hit.h!==departureDeck&&hit.h!==r){
        check(false,'T1 outlet lost deck',r.id,q.x,q.z,hit?.h.id);
        break;
      }
      prev=hit;
    }
    check(prev.h===r,'T1 vehicle missed outlet',r.id);
  }
}
checkDepartureFork();
function driveAccess(foot){
  const down=roads.get(foot.exit),up=roads.get(foot.entry);
  const a=down.points.at(-1),b=up.points[0];
  if(down.id==='village-exit-2'){
    const across=down.points.concat(up.points.slice(1));
    check(minRadius(across)>14,'abrupt bend across Yuren Street');
    for(const [i,p] of across.entries()){
      if(!i)continue;
      const q=across[i-1];
      check(p.x<q.x&&p.z<q.z&&q.z-p.z<1.35*(q.x-p.x),'dogleg at Yuren Street',p.x,p.z);
    }
  }
  check(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.01&&a.y<.1,'open ramp toe',down.id,up.id);
  const route=c.highwayRoutes.find(r=>r.access?.includes(down.id)&&r.access.includes(up.id));
  const path=route?.points,start=path?.indexOf(down.points[0]),end=path?.indexOf(up.points.at(-1));
  if(!route||start<0||end<0)return check(false,'missing access traffic',foot.exit,foot.entry);
  const at=i=>path[(i+path.length)%path.length],p=at(start-4),main=roads.get(down.links[0]),hit={};
  distance(main,p,hit);
  const actor={x:p.x*40,y:p.z*40,deck:{...p,h:main,s:hit.s}};
  function go(q){
    actor.vx=q.x*40-actor.x;actor.vy=q.z*40-actor.y;
    return drive(actor,1)&&Math.hypot(actor.x/40-q.x,actor.y/40-q.z)<.01;
  }
  for(const q of [at(start-3),at(start-2),at(start-1),...down.points]){
    if(!go(q)||!actor.deck||Math.abs(actor.deck.y-q.y)>.1)return check(false,'blocked exit',down.id,q.x,q.z);
  }
  const prev=down.points.at(-2),scale=2/(a.s-prev.s);
  go({x:a.x-(a.z-prev.z)*scale,z:a.z+(a.x-prev.x)*scale});
  check(!actor.deck,'exit trapped above street',down.id);
  Object.assign(actor,{x:b.x*40,y:b.z*40,deck:null});
  for(const q of [...up.points.slice(1),at(end+1),at(end+2),at(end+3),at(end+4)]){
    if(!go(q)||!actor.deck||Math.abs(actor.deck.y-q.y)>.1)return check(false,'blocked entry',up.id,q.x,q.z);
  }
  check(actor.deck.h.kind==='deck','entry misses mainline',up.id);
}
for(const ix of c.interchanges){
  if(['ix-city','ix-port','ix-north-exit'].includes(ix.id)){
    for(const id of ix.ramps)check(roads.get(id).length<130,'oversized interchange ramp',id);
  }
  if(ix.type!=='diamond')continue;
  check(ix.ramps.length===4&&new Set(ix.landings.map(f=>f.side)).size===2,'incomplete access',ix.id);
  for(const foot of ix.landings)driveAccess(foot);
}
const quays=[];
function seam(id,k,other){
  const p=roads.get(id).points.at(k);
  const gap=distance(roads.get(other),p);
  check(gap<.006,'open street end',id,k,other,p.x,p.z,gap);
  quays.push({road:id,joins:other,gap:+gap.toFixed(5)});
}
for(const r of ['sail-l6','sail-12','sail-10']){
  seam(r,0,'sail-loop');seam(r,-1,'sail-15');
}
for(const r of ['sail-05','sail-06']){
  seam(r,0,'sail-loop');seam(r,-1,'sail-loop');
}
seam('sail-08',-1,'sail-05');
for(const r of ['sail-boulevard','sail-07','sail-16'])seam(r,-1,'sail-06');
seam('sail-15',0,'sail-06');seam('sail-15',-1,'sail-loop');
seam('bridge-strait',-1,'sail-loop');
seam('sail-loop',-1,'airlink');seam('airlink',-1,'air-arrive');
seam('fy-arr-in',-1,'air-arrive');seam('air-arrive',-1,'sail-loop');
seam('air-curb',0,'air-arrive');seam('air-curb',-1,'air-arrive');
seam('sail-09',0,'air-arrive');seam('sail-09',-1,'fy-arr-out');
const crossing=roads.get('sail-06'),clearances=[];
for(const id of ['sail-exit-1','sail-exit-3']){
  const r=roads.get(id);
  const span=r.points.filter(p=>distance(crossing,p)<crossing.width/2+crossing.sidewalk+r.width/2);
  const lowest=Math.min(...span.map(p=>p.y));
  check(span.length>0&&lowest>3.3,'ramp obstructs local traffic',id,lowest);
  clearances.push({id,minDeckHeight:+lowest.toFixed(3)});
}
const quay=c.landforms[1].points;
const turn=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
for(let i=0;i<quay.length;i++)for(let j=i+2;j<quay.length;j++){
  const a=quay[i],b=quay[(i+1)%quay.length],d=quay[j],e=quay[(j+1)%quay.length];
  if(Math.max(a[1],b[1])<285||Math.max(d[1],e[1])<285)continue;
  check(turn(a,b,d)*turn(a,b,e)>=0||turn(d,e,a)*turn(d,e,b)>=0,'self crossing airport shoreline',a,b,d,e);
}
// Test the walk outside the building separately from the indoor flood
// fill. Sample the actual hull corners when leaving the reclaimed waterfront.
const berth=TIDE_SITE.ports[0];
check(c.getBuilding('marina-tod').pierEntrance.y===marina.y0+marina.d,'marina south threshold');
check(berth.land===marina.y0+marina.d&&berth.z-berth.land>=16&&Math.abs(berth.x-marina.axis)<1,'ferry quay alignment');
for(const [x,z,height] of [[1289.5,636,.016],[1289.5,675,.016],[1289.5,676.5,.16],
                           [1289,685,.16],[1289,berth.z-1,.16],[1248,641,.065],[1331,647,.065]]){
  check(Math.abs(c.walkHeightAt(x,z)-height)<.001,'marina paving height',x,z,height,c.walkHeightAt(x,z));
}
const bypass=[[1248,610],[1248,679.5],[1331,679.5],[1331,632.8],[1317.65,632.8],[1317.65,610.1]];
let surveyed=0;
for(let i=1;i<bypass.length;i++){
  const [a,b]=bypass[i-1],[u,v]=bypass[i],n=Math.ceil(Math.hypot(u-a,v-b)*2);
  for(let j=0;j<=n;j++){
    const x=a+(u-a)*j/n,z=b+(v-b)*j/n;
    const ch=c._ground[Math.floor(z)][Math.floor(x)];
    check(!c.isSea(x,z)&&!c.buildingAt(x,z)&&ch!=='V'&&marina.surface(x,z)!=null,'blocked waterfront walk',x,z,ch);
    surveyed++;
  }
}
let hullSamples=0;
for(let i=0;i<=320;i++){
  const boat=ferry.sample(ferry.stop+i/40);
  // Include the safety margin for the double-deck catamaran, in metres.
  for(const u of [-13.15,-9.8,0,9.8,13.15])for(const v of [-3.88,3.88]){
    const x=boat.x+u*Math.cos(boat.yaw)+v*Math.sin(boat.yaw);
    const z=boat.z-u*Math.sin(boat.yaw)+v*Math.cos(boat.yaw);
    check(c.isSea(Math.floor(x),Math.floor(z)),'ship touches reclaimed shore',i,x,z);
    hullSamples++;
  }
}
const piers=[];
for(const line of c.railways)for(const p of line.piers){
  const {x,z}=line.at(p.s,p.offset);
  if(z>598&&z<639&&Math.abs(x-marina.axis)<30){
    piers.push([x,z]);check(!marina.inWing(x,z,-.29)&&!marina.passage(x,z),'station pier conflict',line.id,x,z);
  }
}
const wharf=station('marina'),stops=c.railStops.filter(s=>s.hubId===wharf.id);
const landed=wharf.accessLevels.map(l=>l.y);
check(wharf.stairSide===1&&stops.length===2&&landed.includes(2*marina.storey),'station shared floor',landed);
check(marina.inWing(wharf.shaft.x,wharf.shaft.z,1.5)&&marina.wingArea>870,'station inside shopping centre');
for(const s of stops){
  const r=line(s.lineId),d=r.at(s.s),pt=r.at(s.s,s.side*marina.trackOffset);
  check(Math.hypot(pt.x-wharf.shaft.x,pt.z-wharf.shaft.z)<.01,'shared shaft alignment',s.id);
  for(const along of [-19,19]){
    const tip=r.at(s.s+along);
    check(Math.hypot(tip.x-d.x-along*d.dx,tip.z-d.z-along*d.dz)<.02,
      'track bent under train',s.id,along);
  }
}
for(const [x,z] of marina.wing)check(!c.isSea(x,z),'station over water',x,z);
for(let x=1276;x<=1315;x++)for(let z=609;z<636;z++){
  if(!marina.inWing(x+.5,z+.5))continue;
  const {a,b}=c.entryLocal(wharf,x+.5,z+.5);
  // These are the solid lift shaft and the two stair flights, rotated
  // with the station. Both must be present. Any other obstruction is a bug.
  const core=Math.abs(a)<1.38&&Math.abs(b)<1.34||Math.abs(a)<1.55&&b>2.92&&b<8.24;
  check(!c.buildingAt(x,z)&&(c._ground[z][x]==='V')===core,'station core or public floor mismatch',x,z,core);
}
for(const g of marina.gates.filter(q=>q.inside))for(const offset of [-2.74,0,2.74]){
  const x=marina.x0+g.x+offset,z=marina.y0+g.z;
  check(marina.inWing(x,z-1)&&marina.inside(g.level,x-marina.x0,1),'indoor seam',g.level,x);
}
let clearance=Infinity;
for(const p of roads.get('fy-dep-in').points){
  if(p.z<592||p.z>645)continue;
  const x=Math.max(0,1276.25-p.x,p.x-1315),z=Math.max(0,marina.streetZ-p.z,p.z-636);
  clearance=Math.min(clearance,Math.hypot(x,z)-p.w/2);
}
check(clearance>.65,'airport ramp crosses indoor hall',clearance);
exchange.routes={surveyed,hullSamples,piers,berth,landingHeights:landed,shaft:wharf.shaft,
  platforms:stops.map(s=>[s.code,s.x,s.z]),wingArea:marina.wingArea,clearance};
city.marina={joins:quays,clearances,exchange};
city.trafficLoops=[];
for(const route of c.highwayRoutes){
  let gap=0,grade=0;
  const segments=route.open?route.points.length-1:route.points.length;
  if(route.open){
    check(route.points[0].y<.1 && route.points.at(-1).y<.1,'street ramp height',route.id);
  }
  for(let i=0;i<segments;i++){
    const a=route.points[i],b=route.points[(i+1)%route.points.length],d=Math.hypot(a.x-b.x,a.z-b.z);
    gap=Math.max(gap,d);
    grade=Math.max(grade,Math.abs((a.y??0)-(b.y??0))/Math.max(.01,d));
  }
  check(gap<3,'traffic seam',route.id,gap);
  const data={route:route.id,largestGap:gap,maxGrade:grade};
  city.trafficLoops.push(data);
  if(route.airport)sizes.push(data);
}
check(sizes.length===2,'missing loops',sizes.length);
city.activities={buildings:equipped.size,floors:activityFloors,devices:activityCount,themes};
console.log('Activity coverage',JSON.stringify(city.activities));
city.production=production;
check(production.special===21&&production.standard===1138,'building inventory',production);
check(equipped.size===production.standard,'building activity coverage',equipped.size);
city.fitted=shaft.size;city.percentage=+(100*city.reachable/city.usable).toFixed(4);
fs.mkdirSync(path.dirname(reportPath),{recursive:true});
city.rooms=rooms.finish(path.dirname(reportPath));
const output={errors,issues,city,terminal:airport,ramps:sizes,runway:runway.length,transit,
  isolatedArea:access.length,lowest:access.sort((a,b)=>a[1]/a[2]-b[1]/b[2]).slice(0,16),
  disconnectedDoors:doors.length,doorLocations:doors.slice(0,18)};
fs.writeFileSync(reportPath,JSON.stringify(output,null,2)+'\n');
console.log('Geometry',city.buildings,'buildings',city.floors,'floors',city.landings,'landings',
  city.percentage+'%','reachable floor',doors.length,'blocked doors',errors,'errors');
if(errors){console.error(JSON.stringify(issues.slice(0,8)).slice(0,1800));process.exitCode=1;}

