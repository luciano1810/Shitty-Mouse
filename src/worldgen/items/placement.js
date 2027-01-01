function fixturePlacement(city,streetItems,catalogue,clearway){
  const {OUT_TYPES,TYPE_BY_KEY,shopMischief,shopVariants}=catalogue;
  function groundChar(x,y){
    return x<0||y<0?city.fringe.cell(x,y):city._ground[y]?.[x];
  }
  function hash32(x){
    x = x | 0;
    x = Math.imul(x ^ (x >>> 16), 2246822507);
    x = Math.imul(x ^ (x >>> 13), 3266489909);
    return (x ^ (x >>> 16)) >>> 0;
  }
  function hash01(seed, x, y){
    return hash32(seed ^ Math.imul(x + 17, 73856093) ^ Math.imul(y + 31, 19349663)) / 4294967296;
  }
  /* =========================================================
     摆放：街头
     ---------------------------------------------------------
     只认 CITY3D 的地面字符与建筑入口，不自己生成城市：
       · 立面人行道 'y' / 广场 'c'，紧贴建筑 '#'
       · 离任何建筑入口 ≥3 格（不挡门）
       · 离车道 '=' 至少本身不在车道上；公交牌才贴路缘
       · 与 CP3 已有街具保持 ≥2.5 格，避免两套模型叠在一起
       · 全城按区分配，保证 15 种都出现
     ========================================================= */
  const OUT_SEED = 0x1c17ac7;
  /* 不写死区名/区数：按 district.kind 分配，世界尺寸读 CITY3D.COLS/ROWS。
     新增 sail-* / cape-* 这类分区只要 kind 落在 KIND_PLAN 里就自动有内容。 */
  const DEFAULT_PLAN = ['trash', 'vending', 'hydrant', 'mailbox', 'bike',
    'foodStall', 'newsstand', 'cone', 'manhole'];
  /* 按 district.kind 分配，而不是按区名：CITY3D 以后再加区，
     只要 kind 落在这些类里就自动有内容；未知 kind 走 DEFAULT_PLAN。 */
  const KIND_PLAN = {
    downtown: ['vending', 'atm', 'phone', 'trash', 'newsstand', 'piano', 'hydrant', 'foodStall', 'mailbox', 'manhole'],
    commercial: ['vending', 'foodStall', 'newsstand', 'atm', 'bike', 'phone', 'trash', 'piano', 'barrier', 'manhole'],
    residential: ['trash', 'mailbox', 'parcel', 'bike', 'hydrant', 'vending', 'cone', 'manhole'],
    civic: ['piano', 'foodStall', 'bike', 'trash', 'mailbox', 'newsstand', 'hydrant', 'manhole'],
    industrial: ['cone', 'barrier', 'hydrant', 'trash', 'vending', 'foodStall', 'mailbox', 'manhole'],
    waterfront: ['foodStall', 'bike', 'piano', 'newsstand', 'trash', 'atm', 'phone', 'manhole']
  };
  function buildingKindOf(b){ return (b && b.kind) || ''; }

  function collectOutdoorCandidates(){
    const list = [];
    // 先把所有门前的净空存起来，避免每个候选位置都重扫上千个入口。
    const buildings = city?.allBuildings || city?.buildings || [];
    const clear = new Set();
    for (const {entrance:e} of buildings){
      if (!e) continue;
      for(let y=e.y-2;y<=e.y+2;y++) for(let x=e.x-2;x<=e.x+2;x++) clear.add(x+','+y);
    }
    const seen = new Set();
    const add = (x, y, rot, b) => {
      const key = x + ',' + y;
      if (seen.has(key) || (city.isReserved && city.isReserved(x,y))) return;
      const ch = groundChar(x, y);
      if (!['y','c','g','z'].includes(ch)) return;
      // 场馆广场已布置专用摊位和通行带，避免二次随机投放报亭、钢琴等。
      if (clear.has(key) || clearway?.(x+.5,y+.5) || city.fillAt?.(x,y)?.forecourt) return;
      const n = [groundChar(x + 1, y), groundChar(x - 1, y), groundChar(x, y + 1), groundChar(x, y - 1)];
      const d = (city.districtAt ? city.districtAt(x, y) : null);
      if (!d || (d.id === 'oldtown' && x>=0 && y>=0)) return;
      if (!n.some(c=>['y','c','g','z','a'].includes(c))) return;
      seen.add(key);
      list.push({
        x: x, y: y, rot: rot, district: d.id, dkind: d.kind || '', bkind: buildingKindOf(b),
        plaza: ch === 'c', road: n.indexOf('=') >= 0,
        park: ch==='z' || n.indexOf('z') >= 0, yard: ch==='g' || n.indexOf('g') >= 0,
        hash: hash01(OUT_SEED, x, y)
      });
    };
    for (const b of buildings){
      if (!b || !isFinite(b.x0) || !isFinite(b.y1)) continue;
      const x0 = b.x0, y0 = b.y0, x1 = b.x1, y1 = b.y1;
      for (let x = x0 - 1; x <= x1 + 1; x++){
        add(x, y0 - 1, Math.PI, b);
        add(x, y1 + 1, 0, b);
      }
      for (let y = y0; y <= y1; y++){
        add(x0 - 1, y, -Math.PI / 2, b);
        add(x1 + 1, y, Math.PI / 2, b);
      }
    }
    // 海滨、湖畔、工业堆场和新开的西北街巷也要有活动。
    for(let y=city.fringe?city.fringe.top:0;y<city.ROWS-1;y+=3){
      for(let x=city.fringe?city.fringe.left:0;x<city.COLS-1;x+=3){
        if(x>=0 && y>=0 && x<99 && y<94)continue;
        const ch=groundChar(x,y);
        if(!['y','c','z','g'].includes(ch))continue;
        const q=hash01(OUT_SEED^0x51ed,x,y);
        add(x,y,Math.floor(q*4)*Math.PI/2,null);
      }
    }
    return list;
  }

  function planOutdoor(fitCart){
    const cands = collectOutdoorCandidates();
    if (!cands.length) return [];
    // Reserve real footprints once. Nearby bins keep selection linear even
    // when thousands of existing benches, kiosks and bins are on the map.
    const occupied=new Map();
    function mark(x,y,r){
      const id=Math.floor(x/9)+','+Math.floor(y/9);
      if(!occupied.has(id))occupied.set(id,[]);
      occupied.get(id).push({x,y,r});
    }
    for(const [,x,z,,height] of BUS_PLAN.stops)if(!height)mark(x,z,1.75);
    for(const a of streetItems())mark(a.x,a.z,.8+.45*Math.max(a.fw||1,a.fd||1));
    for(const st of city.stations||[])mark(st.entrance.x+.5,st.entrance.y+.5,3.5);
    const chosen=[];
    const okay = (c,gap) => {
      const x=c.x+.5,y=c.y+.5,i=Math.floor(x/9),j=Math.floor(y/9);
      for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++){
        const bin=occupied.get(u+','+v);
        if(!bin)continue;
        for(const a of bin){
          const r=a.r || gap;
          if((a.x-x)**2+(a.y-y)**2<r*r)return false;
        }
      }
      return true;
    };
    const filterFor = (type, c) => {
      if (type === 'piano') return c.plaza || c.park;
      if (type === 'foodStall') return c.plaza || c.bkind === 'shop' || c.bkind === 'mall' || c.bkind === 'market';
      if (type === 'newsstand') return c.plaza || c.bkind === 'shop' || c.bkind === 'mall' || c.bkind === 'office';
      if (type === 'bike') return c.park || c.plaza || c.bkind === 'apartment' || c.bkind === 'office';
      if (type === 'parcel') return ['apartment', 'house', 'hotel', 'dorm', 'office'].indexOf(c.bkind) >= 0 || c.bkind === '';
      if (type === 'atm') return ['tower', 'office', 'mall', 'shop', 'hotel', 'bank'].indexOf(c.bkind) >= 0;
      if (type === 'phone') return c.dkind === 'downtown' || c.dkind === 'commercial' || c.bkind === 'shop' || c.bkind === 'hotel';
      if (type === 'cone' || type === 'barrier') return c.yard || c.dkind === 'industrial';
      return true;
    };
    // Choose within blocks so the edges of a district are as useful as its
    // centre. The shuffle is deterministic, independent of building order.
    const blocks=new Map();
    for(const c of cands){
      const side=c.dkind==='commercial'||c.dkind==='downtown'?16:21;
      const key=c.district+'|'+Math.floor(c.x/side)+','+Math.floor(c.y/side);
      if(!blocks.has(key))blocks.set(key,[]);
      blocks.get(key).push(c);
    }
    function variantFor(c,type){
      const variants=TYPE_BY_KEY[type].variants;
      return variants[Math.floor(hash01(OUT_SEED^0x9e37,c.x,c.y)*variants.length)];
    }
    function accepts(c,type,gap){
      if(!filterFor(type,c)||!okay(c,gap))return false;
      if(type!=='foodStall'||!fitCart)return true;
      // A ramp edge is not a valid stall site. Try the next candidate in
      // this same block, keeping the seeded type and variant selection.
      c.feet=fitCart(c,variantFor(c,type).key);
      return !!c.feet;
    }
    function place(c,type){
      mark(c.x+.5,c.y+.5,0);
      c.type=type; c.variant=variantFor(c,type);
      chosen.push(c);
    }
    for(const list of blocks.values()){
      list.sort((a,b)=>a.hash-b.hash);
      const want=KIND_PLAN[list[0].dkind] || DEFAULT_PLAN;
      const start=Math.floor(hash01(OUT_SEED^0x3c21,list[0].x,list[0].y)*want.length);
      for(let i=0;i<want.length;i++){
        const type=want[(start+i)%want.length];
        const c=list.find(v=>accepts(v,type,8.5));
        if(!c)continue;
        place(c,type); break;
      }
    }
    for(const def of OUT_TYPES){
      if(chosen.some(c=>c.type===def.type))continue;
      const c=cands.find(c=>accepts(c,def.type,4.5));
      if(c)place(c,def.type);
    }
    return chosen;
  }

  /* =========================================================
     摆放：室内
     ---------------------------------------------------------
     设备按墙面摆，正面朝房间。通道、门、已预留的家具操作位和地毯不放设备。
     入口和电梯用模型上已有的门框与召唤面板，不再生成独立的按钮立柱。
     ========================================================= */
  const indoorRear={coffeeCounter:.36,newsRack:.17,powerBank:.19,fireCabinet:.18,
    plantPot:.29,deskBell:.24,drawerUnit:.27,waterDispenser:.26,vendingIndoor:.31};
  const indoorOrder={
    apartment:['drawerUnit','plantPot','waterDispenser'],
    hotel:['waterDispenser','plantPot','newsRack','fireCabinet','powerBank'],
    lobby:['deskBell','plantPot','powerBank','newsRack','coffeeCounter','fireCabinet'],
    restaurant:['deskBell','waterDispenser','plantPot','coffeeCounter','powerBank'],
    retail:['powerBank','plantPot','vendingIndoor','deskBell','waterDispenser'],
    medical:['waterDispenser','plantPot','newsRack','fireCabinet'],
    office:['drawerUnit','waterDispenser','plantPot','newsRack'],
    school:['waterDispenser','plantPot','drawerUnit','fireCabinet'],
    gym:['waterDispenser','vendingIndoor','powerBank','plantPot'],
    club:['powerBank','plantPot','waterDispenser'],
    roof:['plantPot','vendingIndoor'],
    service:['fireCabinet','waterDispenser','drawerUnit','vendingIndoor'],
    atrium:['powerBank','vendingIndoor','coffeeCounter','plantPot']
  };
  const privateRooms=new Set(['bedroom','guest','bath','utility','study','ward','kitchen',
    'locker','stock','studio','classroom']);
  const insideNormals=[[0,1,0,'N'],[0,-1,Math.PI,'S'],[1,0,Math.PI/2,'W'],[-1,0,-Math.PI/2,'E']];
  function indoorCells(plan){
    const {w,h,grid,meta}=plan,thin=meta?.thinWalls;
    const at=(x,y)=>y*w+x,valid=(x,y)=>x>=0&&y>=0&&x<w&&y<h;
    const open=(x,y)=>valid(x,y)&&!['#','X','V','~'].includes(grid[y][x]);
    const occ=new Uint8Array(w*h);
    function block(r,pad=0){
      if(!r)return;
      const x=r.gx??r.x,y=r.gy??r.y;
      for(let j=Math.max(0,y-pad);j<Math.min(h,y+(r.h||1)+pad);j++)
        for(let i=Math.max(0,x-pad);i<Math.min(w,x+(r.w||1)+pad);i++)occ[at(i,j)]=1;
    }
    for(const r of [plan.elevator,plan.stairs,plan.exit,plan.spawn])block(r,2);
    for(const r of plan.activities||[])block(r,1);
    for(const d of plan.doors||[])block(d,1);
    for(const [x,y] of plan._entryPath||[])block({x,y});
    for(const r of plan._featureRooms||[])if(privateRooms.has(r.kind))block(r);
    // 一字厨房的瓷砖范围包括灶台、冰箱和水池前的操作面。
    for(const r of plan.finishes||[])if(r.finish===',')block(r);
    const desks=[];
    for(const o of plan.objs||[]){
      const r={x:o.x-(plan.x0||0),y:o.y-(plan.y0||0),w:o.w||1,h:o.h||1};
      // 软装仍能走，不能把落地机器插进软装。开间没有独立房门时也留出床边。
      block(r,o.core||o.kind==='bed'?2:o.solid?1:0);
      if(['reception','hoststand','counter','counter2'].includes(o.kind))desks.push(r);
    }
    if(plan.atrium){
      block(plan.atrium,1);
      for(const s of plan.atrium.stores||[])block({x:s.x+s.ix,y:s.y+s.iy},1);
    }
    if(plan._corridor&&!thin){
      const {walkY,walkY2}=plan._corridor;
      block({x:0,y:walkY,w,h:walkY2-walkY+1});
    }
    const spare=(x,y)=>open(x,y)&&!occ[at(x,y)]&&!plan.lanes?.[at(x,y)];
    const cells=[];
    const entrance=plan.entrance?.dir||plan.exit?.side;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      if(!spare(x,y))continue;
      for(const [nx,ny,rot,side] of insideNormals){
        const bx=x-nx,by=y-ny;
        const edge=!valid(bx,by);
        if(edge ? !thin : grid[by][bx]!=='#')continue;
        const outer=edge||(!thin&&(bx===0||by===0||bx===w-1||by===h-1));
        // 一截隔墙的端面只有 20 厘米，不能当作整面背墙。
        if(!outer&&grid[by+nx]?.[bx-ny]!=='#'&&grid[by-nx]?.[bx+ny]!=='#')continue;
        const u=nx?y:x;
        // 薄外墙贴地块边界，常规外墙和隔墙沿格心。避开玻璃、窗帘和凸出的窗台。
        const windowed=outer&&!plan.atrium&&(edge ? !!nx||u%3===1 :
          side===entrance ? Math.abs(u-((nx?plan.exit?.gy:plan.exit?.gx)??Math.floor((nx?h:w)/2)))<=3 : u%4===0);
        const setback=edge ? (windowed ? .28 : .42) : outer ? (windowed ? .82 : .85) : .90;
        // 机器靠墙后，两侧原本可走的格子都应能从正面绕过去，不能截断一格宽的路。
        function clear(width){
          for(let j=-width;j<=width;j++){
            const a=x+ny*j,b=y-nx*j;
            if(!spare(a,b)||!open(a+nx,b+ny))return false;
            // 咖啡台两侧有高脚凳，连凳子前一排也不能占用家具操作面。
            if(width&&(!spare(a+nx,b+ny)||!open(a+nx*2,b+ny*2)||
              (!edge&&grid[b-ny]?.[a-nx]!=='#')))return false;
          }
          for(const j of [-width-1,width+1]){
            const a=x+ny*j,b=y-nx*j;
            if(open(a,b)&&!open(a+nx,b+ny))return false;
          }
          return true;
        }
        if(!clear(0))continue;
        const byDesk=desks.some(d=>x>=d.x-2&&x<d.x+d.w+2&&y>=d.y-2&&y<d.y+d.h+2);
        cells.push({x,y,nx,ny,rot,setback,wall:true,windowed,byDesk,
          wide:!windowed&&clear(1),hash:hash01(plan.seed||1,x,y)});
        break;
      }
    }
    return cells;
  }

  function indoorPanels(plan,chosen){
    if(plan.skyline){
      // 两翼的按钮与各自梯井同向，使用同一块已安装的面板。
      function panel(type,x,z,rot){
        const cx=x-plan.x0,cy=z-plan.y0;
        chosen.push({type,x:Math.floor(cx),y:Math.floor(cy),cx,cy,rot,mounted:true});
      }
      for(const g of plan.skyLifts){
        const {x,z}=LANDING3.world(g,g.x+(g.half+g.gap)*.5,g.z+1.11);
        panel('elevatorButton',x,z,-Math.atan2(g.frame.s,g.frame.c));
      }
      if(plan.exit){
        const {px,pz,nx,nz}=BuildingDoors.mounting(city.getBuilding(plan.buildingId));
        panel('doorButton',px+1.7*nz-.08*nx,pz-1.7*nx-.08*nz,Math.atan2(nx,nz));
      }
      return;
    }
    // 门框平面和电梯前脸均由 CI3 生成。挂件留在已存在的框面之内，
    // 交互中心、模型和呼梯距离都按同一套米制坐标取值。
    const {lift}=plan;
    if(lift){
      const x=lift.x-plan.x0+(plan.museum?.966:plan.planningHall?.877:(lift.half+lift.gap)*.5);
      const y=lift.front-plan.y0+(plan.museum?.11:plan.planningHall?.034:.085)*lift.face;
      chosen.push({type:'elevatorButton',x:plan.elevator.gx,y:plan.elevator.gy,
        cx:x,cy:y,rot:lift.face<0?Math.PI:0,mounted:true,form:plan.planningHall?'gallery':undefined});
    }
    const e=plan.exit;
    if(plan.policeStation)return; // 宽幅滑门的感应器装在横梁上。
    if(!e||plan.level!==(plan.streetLevel||0)||plan.program==='apartment')return;
    if(plan.museum){
      const {cx,cz}=MuseumPlan.gates[0];
      chosen.push({type:'doorButton',x:e.gx,y:e.gy,cx:cx+2.17-plan.x0,cy:cz+.09-plan.y0,rot:0,mounted:true});
      return;
    }
    const side=e.side||plan.entrance?.dir;
    const face=insideNormals.find(n=>n[3]===side);
    if(!face)return;
    const [nx,ny,rot]=face,thin=plan.meta?.thinWalls;
    const depth=plan.tvTower?.982:thin?.121:.689,offset=plan.planningHall?.923:plan.hospital?(plan.hospitalWest?HospitalPlan.outpatient:HospitalPlan.main).half+.14:plan.tvTower?.632:thin?.47:.46;
    const cx=nx?(nx>0?depth:plan.w-depth):e.gx+.5+ny*offset;
    const cy=plan.hospital?(plan.hospitalWest?HospitalPlan.outpatient:HospitalPlan.main).cz-plan.y0+.106:ny?(ny>0?depth:(plan.stadium?e.gy+1:plan.h)-depth):e.gy+.5-nx*offset;
    chosen.push({type:'doorButton',x:e.gx,y:e.gy,cx,cy,rot,mounted:true});
  }

  function planIndoor(plan){
    if(plan.airport)return [];
    if(plan.planningHall){
      const controls=[];
      indoorPanels(plan,controls);
      return controls;
    }
    if(plan.workDevice){
      const d=plan.workDevice;
      const chosen=[{...d,variant:TYPE_BY_KEY[d.type].variants[0]}];
      indoorPanels(plan,chosen);
      return chosen;
    }
    if(plan.shopDevices){
      const chosen=plan.shopDevices.map(d=>{
        const variant=d.theme?{key:d.theme,...shopVariants[d.theme]}:
          {...TYPE_BY_KEY[d.type].variants[0],...shopMischief[d.type]};
        return {...d,variant:{...variant,hint:'',shop:true}};
      });
      indoorPanels(plan,chosen);
      return chosen;
    }
    const cells=indoorCells(plan),chosen=[];
    const order=plan.atrium?indoorOrder.atrium:(indoorOrder[plan.program]||indoorOrder.service);
    const budget=plan.atrium?4:Math.max(1,Math.min(plan.program==='apartment'?2:6,Math.floor(plan.w*plan.h/75)));
    const minGap=plan.meta?.thinWalls?3.4:3;
    for(const type of order){
      if(chosen.length>=budget)break;
      let best=null,score=-Infinity;
      for(const cell of cells){
        if(cell.windowed&&type!=='plantPot')continue;
        if(type==='deskBell'&&!cell.byDesk)continue;
        if(type==='coffeeCounter'&&!cell.wide)continue;
        const gap=chosen.reduce((d,o)=>Math.min(d,Math.hypot(o.x-cell.x,o.y-cell.y)),8);
        if(gap<minGap)continue;
        const rank=gap+cell.hash+(type==='plantPot'&&cell.windowed?2:0);
        if(rank>score){score=rank;best=cell;}
      }
      if(!best)continue;
      const {x,y,rot,nx,ny,setback}=best;
      const offset=indoorRear[type]+.05-setback;
      chosen.push({x,y,rot,cx:x+.5+nx*offset,cy:y+.5+ny*offset,type,cell:best,
        variant:TYPE_BY_KEY[type].variants[0]});
    }
    indoorPanels(plan,chosen);
    return chosen;
  }
  return {planOutdoor,planIndoor,indoorCells};
}
