// 普通建筑先划分通道和房间，再按用途布置家具。窄楼和宽楼沿用同一张核心筒图纸。
const StandardLayout = (() => {
  'use strict';
  const {clamp}=CityMath;
  const {rectsOverlap,fitRoom,installCore,openRoom,innerDoor,entranceInfo,carveEntrance,buildOcc,finishPlan,inRect}=RoomLayout;
  const {furnishing}=RoomFurnishing;
  const {quayKits,floorKit,fitActivities}=ShopLayout;
  const {fitWorkplace}=WorkLayout;
  const {fitSuite}=RoomSuites;
  const OPEN_PLANS = {
    lobby: true, retail: true, gym: true, data: true, parking: true,
    industrial: true, mechanical: true, roof: true, observatory: true,
    restaurant: true, club: true
  };
  function ri(rng, a, b){ return a + Math.floor(rng() * (b - a + 1)); }
  function standardLayout(plan,building,rec,rng){
    plan.kit=rec.publicKit||floorKit(plan,building.complex);
    if(building.thin){
      planOpenRoom(plan,building,rng);
    }else{
      buildLayout(plan,building,rec,rng);
      provideBaths(plan);
      buildOcc(plan);
      if(plan.work)fitWorkplace(plan);
      else fitSuite(plan,rng);
    }
    if(plan.kit)fitActivities(plan);
    if(plan.planningHall)for(const device of plan.activities)device.form='gallery';
    finishPlan(plan);
  }
  function planOpenRoom(p,b,rng){
    const {w,h}=p,mall=b.complex;
    const {ent,dx,dy,front,n}=openRoom(p,b);
    // Protect the entire door swing, both landings and the sightline along the
    // main aisle. These cells also stay clear of auxiliary interactive devices.
    const lanes=p.lanes=new Uint8Array(w*h);
    const eastWest=ent.dir==='W'||ent.dir==='E';
    const mx=Math.floor(w/2),my=Math.floor(h/2);
    const groundShop=!p.level&&!mall&&(p.program==='retail'||p.program==='restaurant');
    function reserved(x,y){
      const vestibule=!p.level && (eastWest ? Math.abs(y-dy)<=1 && Math.abs(x-dx)<=2 :
        Math.abs(x-dx)<=1 && Math.abs(y-dy)<=2);
      const shaft=[p.elevator,p.stairs].some(q=>q && x>=q.gx && x<q.gx+q.w &&
        y>=q.gy+q.h && y<=q.gy+q.h+1);
      if(vestibule||shaft)return true;
      if(mall)return false;
      // 过厅通过两米宽的主通道连接实际存在的楼梯或电梯。
      const transverse=p.stairs?front:my;
      if(groundShop){
        // 首层街铺仅保留入口至核心筒/店心的 L 形主走道，释放两侧沿墙陈列面。
        if(eastWest){
          if((y===dy||y===dy-1)&&x>=Math.min(dx,mx)&&x<=Math.max(dx,mx))return true;
          if((x===mx||x===mx-1)&&y>=Math.min(dy,transverse)&&y<=Math.max(dy,transverse))return true;
        }else if((x===dx||x===dx-1)&&y>=Math.min(dy,transverse)&&y<=Math.max(dy,transverse))return true;
        if(p.stairs&&(y===front||y===front+1)&&x>=Math.min(dx,p.stairs.gx)&&x<=Math.max(dx,p.stairs.gx+p.stairs.w-1))return true;
        return false;
      }
      if(p.stairs && (y===front || y===front+1) && x>0 && x<w-1)return true;
      if(!p.level){
        if(eastWest && (y===dy || y===dy-1) && Math.abs(x-dx)<=Math.ceil(w/2))return true;
        if(!eastWest && (x===dx || x===dx-1) && y>=Math.min(dy,transverse) && y<=Math.max(dy,transverse))return true;
        if(eastWest && (x===mx || x===mx-1) && y>=Math.min(dy,transverse) && y<=Math.max(dy,transverse))return true;
      }
      return false;
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(reserved(x,y))lanes[y*w+x]=1;
    if(b.planningHall){PlanningHall.furnish(p,b);return;}
    if(p.work){buildOcc(p);fitWorkplace(p);return;}
    if(mall){
      const ax=Math.max(3,Math.floor(w*.32)),az=Math.max(3,Math.floor(h*.32));
      const a=p.atrium={x:ax,y:az,w:w-2*ax,h:h-2*az,levels:b.floorCount,stores:[]};
      p.shops=b.floors[p.level].shops;
      if(p.level){
        for(let y=az;y<h-az;y++)for(let x=ax;x<w-ax;x++)p.grid[y][x]='#';
      }else{
        // 首层的水景与周围的环廊呼应，楼上是空洞。
        const inset=a.w>=4?1:0;
        fitRoom(p,'fountain',ax+inset,az,a.w-inset*2,a.h,{fixture:true});
      }
      buildOcc(p);
      const goods={
        lobby:['reception','planter','counter'],retail:['shelf','counter','boxes'],
        restaurant:['counter','fridge','hoststand'],gym:['weights','locker','treadmill'],
        club:['counter','minibar','bench']
      };
      // 三间沿街店铺在同一竖向分区叠放。分开摆柜台，入口一侧不占门道。
      const allFaces=[
        {x:0,y:Math.floor(h/2),ix:1,iy:0},
        {x:Math.floor(w/2),y:h-1,ix:0,iy:-1},
        {x:w-1,y:Math.floor(h/2),ix:-1,iy:0},
        {x:Math.floor(w/2),y:0,ix:0,iy:1}
      ];
      const entIdx='WSEN'.indexOf(ent.dir);
      const entFace=allFaces[entIdx];
      const faces=allFaces.slice();
      faces.splice(entIdx,1);
      const groundMall=!p.level;
      faces.forEach(({x,y,ix,iy},i)=>{
        const len=ix?h:w;
        const span=groundMall?Math.min(7,Math.floor(len/2)-n-2):Math.min(3,Math.floor(len/2)-n-1);
        const s={name:p.shops[i],x,y,ix,iy,span,kind:(goods[p.program]||goods.retail)[i]};
        a.stores.push(s);
        for(let k=-span;k<=span;k++){
          const tx=x+k*iy,ty=y-k*ix;
          if(reserved(tx,ty))continue;
          const absK=Math.abs(k);
          const kind=k===0?s.kind:
            (absK===span||(groundMall&&absK===4))?'planter':
            (groundMall&&absK===3)?'counter':
            p.program==='club'&&i===2?'bench':p.program==='restaurant'?'counter':'shelf';
          const attrs=k===0 ? {store:s.name} : {};
          if((absK===1||(groundMall&&absK===5)) && span>1 && kind!=='bench' && kind!=='planter'){
            attrs.showcase={ix,iy,name:s.name,side:Math.sign(k)};
          }
          p._place(kind,tx,ty,1,1,{extra:attrs,access:[ix,iy]});
        }
      });
      if(groundMall){
        // 入口墙两侧对称设置礼宾台与花箱，呼应其余三面专柜。
        for(const sgn of [-1,1])for(const off of [6,8,10]){
          const tx=entFace.x+sgn*off*entFace.iy,ty=entFace.y-sgn*off*entFace.ix;
          if(tx>=0&&tx<w&&ty>=0&&ty<h&&!reserved(tx,ty)){
            p._place(off===8?'counter':'planter',tx,ty,1,1,{access:[entFace.ix,entFace.iy]});
          }
        }
        // 首层四角设置对称休息亭岛，中庭南北长廊增设展陈中岛与贴墙便民设施。
        if(ax>=7&&az>=7){
          const corners=[
            {x:3,y:2,w:ax-4,h:az-3},{x:w-ax+1,y:2,w:ax-4,h:az-3},
            {x:3,y:h-az+1,w:ax-4,h:az-3},{x:w-ax+1,y:h-az+1,w:ax-4,h:az-3}
          ];
          for(const cr of corners){
            if(cr.w<4||cr.h<4)continue;
            const cf=furnishing(p,cr,rng);
            cf.loungeIsland(.5,.5,cr.h>=5)||cf.framedWaiting(.5,.5,false);
          }
          const mf=furnishing(p,{x:0,y:0,w,h},rng);
          mf.wallDevice('vendingIndoor',.18,0,false);
          mf.wallDevice('powerBank',.82,1,true);
          const midX=Math.floor(w/2)-1;
          for(const ky of [az-4,h-az+3]){
            if(ky>=3&&ky<=h-4)p._group([
              {kind:'planter',x:midX-1,y:ky,w:1,h:1},
              {kind:'displayCase',x:midX,y:ky,w:2,h:1,access:[0,ky<h/2?1:-1]},
              {kind:'planter',x:midX+2,y:ky,w:1,h:1}
            ]);
          }
        }
      }else{
        if(w>=12 && h>=10){
          for(const y of [2,h-3]){
            for(const x of [1,w-2]){
              if(!reserved(x,y))p._place(p.program==='restaurant'?'table':'bench',x,y,1,1);
            }
          }
        }
        // 长边商廊的休息点位于各店之间，保留中庭一圈、柜前与进出口的完整净空。
        if(ax>=7&&az>=7){
          for(const x of [ax-3,w-ax])for(const y of [az-3,h-az+2]){
            if(p.program==='restaurant')p._place('diningtable',x,y-1,2,2);
            else p._group([{kind:'bench',x,y,w:2,h:1},{kind:'planter',x:x+2,y,w:1,h:1}]);
          }
        }
      }
    }else{
      splitThinFloor(p,rng,b);
      provideBaths(p);
      buildOcc(p);
      fitSuite(p,rng);
    }
  }

  // 街铺的后场分成两个独立房间。南门正对后场时，中间留出直通前厅的通道。
  function splitRearRooms(p,{gallery=false,quay=false}={}){
    const {w,h,grid,exit,lanes}=p;
    if(quayKits[p.buildingId]||w<11||h<11||w*h<144)return false;
    const south=exit?.side==='S',side=exit&&['W','E'].includes(exit.side);
    // 海堤单层铺的北门通道一直通到店心，横墙从通道末端的下一格开始。
    const hallEnd=p.stairs?p._corridor.walkY2:quay&&exit?.side==='N'?p._corridor.walkY:4;
    const wallY=Math.max(hallEnd+1,side?exit.gy+2:0,Math.floor(h*.48));
    const depth=h-wallY-1;
    if(depth<4)return false;
    const reverse=exit?.side==='W'||(!side&&p.seed%2);
    // 合桌和阅读区需要更宽的客间，烘焙、裁剪则优先给工作台留空间。
    const bias=['早茶','火锅店','书屋','唱片行'].includes(p.kit)?1:
      ['披萨店','面包房','裁缝店'].includes(p.kit)?-1:0;
    const shift=bias*Math.min(2,Math.floor(w/12));
    const mid=clamp(Math.floor(w/2)+(reverse?-shift:shift),4,w-5);
    // 右隔墙占用 right - 1。海堤街铺的两道隔墙之间要容下入口及左右各一格。
    const left=south?exit.gx-2:mid,right=south?exit.gx+(quay?3:2):mid+1;
    if(left<4||w-right<4)return false;
    const rooms=[{x:0,w:left},{x:right,w:w-right}];
    const walls=[];
    for(const [i,r] of rooms.entries()){
      r.y=wallY+1;r.h=depth;r.feature=true;
      if(gallery)r.kind='gallery';
      else r.shopRoom=true;
      const boundary=i?right-1:left;
      for(let x=r.x;x<r.x+r.w;x++)walls.push([x,wallY]);
      if(!i||south)for(let y=wallY;y<h;y++)walls.push([boundary,y]);
      // 窄间门洞保持居中，宽间可以贴近共用墙，腾出连续的陈列墙面。
      const offset=len=>clamp(Math.floor((len-2)/2)+((p.seed>>>10)%3-1)*Math.floor((len-4)/2),1,len-3);
      const inset=offset(r.w);
      r.opening=south?[boundary,r.y+offset(depth),'v']:[r.x+(i?r.w-2-inset:inset),wallY,'h'];
    }
    if(walls.some(([x,y])=>lanes[y*w+x]||grid[y][x]==='X'))return false;
    for(const [x,y] of walls)grid[y][x]='#';
    for(const r of rooms){
      innerDoor(p,...r.opening,2,gallery?'gallery':'shop');
      p._featureRooms.push(r);
    }
    if(gallery)return true;
    // 靠入口一侧放工作间，另一侧留给顾客。
    if(reverse)rooms.reverse();
    p.shopSuite={wallY,guest:rooms[0],service:rooms[1]};
    return true;
  }
  // 薄外墙也能围出完整卧室和独立卫浴。核心筒外至少留两米，再按真实剩余进深分隔。
  function splitThinFloor(p,rng,b){
    const {w,h,exit,grid:g,program,lanes}=p;
    p._rooms=[];p._featureRooms=[];
    if(program==='retail'||program==='restaurant'){
      if(!splitRearRooms(p,{quay:b.fringe&&b.marketShop})&&!p.level&&!quayKits[p.buildingId]&&w>=11&&h>=11&&w*h>=140){
        const isFood=program==='restaurant'||['茶室','咖啡馆','面包房'].includes(p.kit);
        const pos=exit?.side==='S'?'TL':exit?.side==='W'?'BR':'BL';
        const r=addCornerRoom(p,{w:Math.min(5,Math.floor(w*.4)),h:Math.min(4,Math.floor(h*.36)),
          pos,kind:isFood?'kitchen':'stock',label:isFood?'备餐间':'库房',finish:isFood?',':'c'});
        if(r){r.singleShopBack=true;p._featureRooms.push(r);}
      }
      return;
    }
    if(program==='club'&&p.use==='museum'){splitRearRooms(p,{gallery:true});return;}
    if(!p.level&&program==='lobby'&&w>=15&&h>=14){
      const spec=p.use==='museum'?{w:5,h:4,pos:'BR',kind:'cloakroom',label:'存包服务间',finish:','}:
        p.kind==='apartment'?{w:5,h:4,pos:'BR',kind:'mailroom',label:'信报快递间',finish:'c'}:
        {w:5,h:4,pos:'BR',kind:'security',label:'值班服务间',finish:'c'};
      const r=addCornerRoom(p,spec);
      if(r){r.lobbyRoom=true;p._featureRooms.push(r);}
      return;
    }
    if(!['apartment','hotel','medical','school','office'].includes(program))return;
    if(w<8||h<10)return;
    const north=exit?.side==='S';
    if(north&&p.stairs){
      if(p.level||w<13||h<13)return;
      // 南门薄墙住宅在远离楼梯的一侧围出独立卧室，避免首层整层无隔断。
      const stairRight=p.stairs.gx>=w/2;
      const roomW=clamp(Math.floor((w-2)*.42),5,Math.min(8,w-6));
      const roomH=clamp(Math.floor(h*.4),5,Math.min(7,h-7));
      const x=stairRight?0:w-roomW,wallX=stairRight?roomW:w-roomW-1,wallY=roomH;
      const rx0=Math.min(x,wallX),rx1=Math.max(x+roomW-1,wallX);
      const box={x:rx0,y:0,w:rx1-rx0+1,h:wallY+1};
      for(const q of [p.stairs,p.elevator]){
        if(q&&rectsOverlap(box,{x:q.gx-1,y:q.gy,w:q.w+2,h:q.h+2}))return;
      }
      if(exit&&rectsOverlap(box,{x:exit.gx-2,y:exit.gy-2,w:5,h:5}))return;
      if(exit&&wallX>=exit.gx-1&&wallX<=exit.gx)return;
      const doorX=clamp(x+Math.floor((roomW-2)/2),x+1,x+roomW-3);
      if(g[wallY+1]?.[doorX]==='#'||g[wallY+1]?.[doorX+1]==='#')return;
      for(let i=rx0;i<=rx1;i++)g[wallY][i]='#';
      for(let j=0;j<=wallY;j++)g[j][wallX]='#';
      innerDoor(p,doorX,wallY,'h',2,'N');
      for(let j=0;j<roomH;j++)for(let i=x;i<x+roomW;i++)lanes[j*w+i]=0;
      p._rooms.push({x,y:0,w:roomW,h:roomH,side:'N',index:0,doorX});
      return;
    }
    const sideEntry=exit&&(exit.side==='E'||exit.side==='W');
    const hall=Math.max(p.stairs?p._corridor.walkY2+1:4,sideEntry?exit.gy+2:0);
    const depth=Math.min(h-hall-1,Math.max(5,Math.min(8,Math.round(h*.46))));
    if(depth<5)return;
    const wallY=north?depth:h-depth-1,y=north?0:wallY+1;
    const bath=program==='apartment'&&w>=10;
    const wetWidth=bath?(w>=14?4:3):0;
    const wetLeft=bath&&rng()<.5;
    const x=wetLeft?wetWidth+1:0,rw=w-(bath?wetWidth+1:0);
    const doorX=clamp(x+Math.floor(rw/2)-1+ri(rng,-1,1),x+2,x+rw-4);
    for(let i=0;i<w;i++)g[wallY][i]='#';
    if(bath){
      const wallX=wetLeft?wetWidth:rw,wetX=wetLeft?0:rw+1;
      for(let j=y;j<y+depth;j++)g[j][wallX]='#';
      const wetDoor=wetX+Math.floor((wetWidth-1)/2);
      innerDoor(p,wetDoor,wallY,'h',1,'bath');
      p._featureRooms.push({x:wetX,y,w:wetWidth,h:depth,doorX:wetDoor,feature:true,
        side:north?'N':'S',kind:'bath'});
    }
    const side=north?'N':'S';
    innerDoor(p,doorX,wallY,'h',2,side);
    p._rooms.push({x,y,w:rw,h:depth,side,index:0,doorX});
  }
  /* ---------- 布局：走廊、核心筒、房间、特征房间 ---------- */
  function buildLayout(plan, building, rec, rng){
    const w = plan.w, h = plan.h, g = plan.grid;
    /* 入口位置先算出来：核心筒要避开西/东入口的内侧格。 */
    const ent = entranceInfo(plan, building);
    plan.entrance = ent;

    // 折返楼梯前留出两米通行带。没有电梯的一侧照常安排房门和家具。
    const {gy:cy0,h:stairH}=building.core.stairs;
    const corridorBottom = Math.min(h - 2, cy0 + stairH + 1);
    plan._corridor = {
      y0: cy0, y1: corridorBottom,
      walkY: Math.max(cy0, corridorBottom - 1),
      walkY2: corridorBottom
    };

    for (let y = cy0; y <= corridorBottom; y++){
      for (let x = 1; x <= w - 2; x++) g[y][x] = 'c';
    }

    installCore(plan,building);

    /* 南/北房间：仅住宅化 program；开敞 program 用家具岛和局部房间。 */
    plan._rooms = [];plan._featureRooms=[];
    if (!plan.work && !OPEN_PLANS[plan.program]){
      const north = roomRow(plan, 'N', 1, cy0 - 2, cy0 - 1, rng);
      for (const r of north) plan._rooms.push(r);
      const southTop = corridorBottom + 2;
      const south = roomRow(plan, 'S', southTop, h - 2, corridorBottom + 1, rng);
      for (const r of south) plan._rooms.push(r);
    }

    /* 特征房间：大堂附属间、厨房、库房、更衣室、NOC、门卫亭…… */
    if(!plan.level&&plan.program==='lobby'){
      for(const spec of lobbyFeatureSpecs(plan)){
        const r=addCornerRoom(plan,spec);
        if(r){r.lobbyRoom=true;plan._featureRooms.push(r);}
      }
    }else if(!plan.work)addFeatureRooms(plan);

    /* 停车层结构柱：不挡核心筒和主通道，但让空间像车库。 */
    if (plan.program === 'parking'){
      for (let y = 2; y <= h - 3; y += 6){
        for (let x = 3; x <= w - 4; x += 5){
          if (Math.abs(y - cy0) <= 2) continue;
          const e=plan.elevator;
          if (e&&x>=e.gx-2&&x<=e.gx+e.w+2&&y>=e.gy-1&&y<=e.gy+e.h+1)continue;
          if (g[y][x] === '.') g[y][x] = '#';
        }
      }
    }

    /* 地面层入口：把入口内侧到走廊之间清成门厅，并记录 exit。 */
    if (plan.level === 0){
      carveEntrance(plan, ent);
      plan.exit = {
        x: plan.x0 + ent.insideX + 0.5, y: plan.y0 + ent.insideY + 0.5,
        wx: (plan.x0 + ent.insideX + 0.5) * TILE,
        wz: (plan.y0 + ent.insideY + 0.5) * TILE,
        gx: ent.insideX, gy: ent.insideY, side: ent.dir
      };
    }

    plan.meta.seed = plan.seed;
  }
  // A guest room gets its own bathroom just inside the suite door. Ground
  // floors without bedrooms use the end of a side wall, away from the foyer.
  // Pick a corner with three usable metres on each axis and a sliding door.
  function bathroomCorner(p,r,left,north,guest){
    const x=left?r.x:r.x+r.w-3,y=north?r.y:r.y+r.h-3;
    const wallX=left?x+3:x-1,wallY=north?y+3:y-1;
    const enterX=wallX+(left?1:-1);
    const x0=Math.min(x,wallX),y0=Math.min(y,wallY);
    const avoid=(i,j)=>p.lanes?.[j*p.w+i] || p._entryPath?.some(([a,b])=>a===i&&b===j) ||
      p.grid[j]?.[i]==='#'||p.grid[j]?.[i]==='X' ||
      [p.stairs,p.elevator].some(q=>q&&i>=q.gx&&i<q.gx+q.w&&j>=q.gy&&j<q.gy+q.h+2) ||
      (!guest && p._rooms?.some(rm=>rm!==r&&inRect(i,j,rm)));
    for(let j=y0;j<y0+4;j++)for(let i=x0;i<x0+4;i++)if(avoid(i,j))return false;
    if(p.grid[y+1]?.[enterX]==='#'||p.grid[y+1]?.[enterX]==='X')return false;
    for(let j=y0;j<y0+4;j++)p.grid[j][wallX]='#';
    for(let i=x0;i<x0+4;i++)p.grid[wallY][i]='#';
    innerDoor(p,wallX,y+1,'v',1,'bath');
    p._featureRooms.push({x,y,w:3,h:3,feature:true,kind:'bath',side:north?'N':'S',guest});
    if(guest)r.enSuite=true;
    return true;
  }

  function provideBaths(p){
    if(p.program!=='hotel' && p.program!=='apartment')return;
    if(p.program==='hotel' && p._rooms.length){
      for(const r of p._rooms){
        const left=r.doorX-r.x>=4;
        // Enclose only the entry corner. Opposite the desk and bed there
        // is still room for a chair and a suitcase by the window.
        bathroomCorner(p,r,left,r.side==='S',true);
      }
      return;
    }
    refineDwelling(p);
    if(p._featureRooms.some(r=>r.kind==='bath'))return;
    const m=p.meta.thinWalls?0:1;
    const whole={x:m,y:m,w:p.w-2*m,h:p.h-2*m};
    const west=p.exit?.side!=='W';
    for(const north of [false,true])for(const left of [west,!west]){
      if(bathroomCorner(p,whole,left,north,false))return;
    }
  }

  function refineDwelling(p){
    // A bedroom should be comparable to the large room in the old home.
    // Only divide a deep bay when both sides can have their own hall door.
    for(const r of p._rooms.slice()){
      if(r.w<13||r.w*r.h<=84)continue;
      const north=r.side==='N',wall=north?r.y+r.h:r.y-1;
      const old=p.doors.find(d=>d.gx===r.doorX&&d.gy===wall&&d.side===r.side);
      if(!old)continue;
      const split=r.x+Math.floor((r.w-1)/2);
      const halves=[{...r,w:split-r.x},{...r,x:split+1,w:r.x+r.w-split-1}];
      for(const a of halves){
        const lo=Math.max(a.x+1,north&&p.stairs?p.stairs.gx+p.stairs.w:0);
        const hi=Math.min(a.x+a.w-3,north&&p.elevator?p.elevator.gx-2:p.w);
        a.doorX=lo>hi?null:clamp(a.x+Math.floor(a.w/2)-1,lo,hi);
      }
      if(halves.some(a=>a.doorX==null||a.w<6))continue;
      p.doors.splice(p.doors.indexOf(old),1);
      for(let i=0;i<old.w;i++)p.grid[wall][old.gx+i]='#';
      for(let y=r.y;y<r.y+r.h;y++)p.grid[y][split]='#';
      for(const a of halves)innerDoor(p,a.doorX,wall,'h',2,a.side);
      halves[0].study=(p.seed%3!==0||p._rooms.length>1);
      p._rooms.splice(p._rooms.indexOf(r),1,...halves);
    }
    // Use the far end of a deep wet room as a utility area. The original
    // doorway stays in the hall and there is one metre clear to the washer.
    for(const bath of p._featureRooms.slice()){
      if(bath.kind!=='bath'||bath.h<7)continue;
      const north=bath.side==='N',depth=bath.h-5;
      const y=north?bath.y:bath.y+5,wall=north?y+depth:y-1;
      for(let x=bath.x;x<bath.x+bath.w;x++)p.grid[wall][x]='#';
      const doorX=bath.x+Math.floor((bath.w-1)/2);
      innerDoor(p,doorX,wall,'h',1,'utility');
      p._featureRooms.push({x:bath.x,y,w:bath.w,h:depth,doorX,kind:'utility',feature:true,side:bath.side,finish:','});
      bath.y=north?wall+1:bath.y;bath.h=4;
    }
  }

  function roomRow(plan, side, top, bot, wallY, rng){
    const {w,grid:g,entrance:ent}=plan,depth=bot-top+1;
    if(depth<5||wallY<1||wallY>plan.h-2)return [];
    // 住宅和教室优先保留更宽的开间，不为增加房间数把一个可用大房间劈成狭长小间。
    const minimum=plan.program==='hotel'?7:plan.program==='school'?9:8;
    const splitPair=side==='S'&&w>=15&&w<=20&&['school','medical'].includes(plan.program);
    const n=splitPair?2:plan.program==='apartment'&&w<27?1:Math.max(1,Math.min(Math.floor((w-1)/(minimum+1)),
      Math.round((w-1)/(minimum+1+rng()*1.8))));
    const rooms=[];
    for(let i=0;i<n;i++){
      let a=1+Math.floor(i*(w-1)/n),b=Math.floor((i+1)*(w-1)/n)-1;
      // 入户一侧优先避开入口门厅，在剩余宽度足够时仍保留独立房间。
      if(!plan.level){
        if(ent.dir===side && ent.insideX>=a-1 && ent.insideX<=b+1){
          const leftLen=(ent.insideX-3)-a+1,rightLen=b-(ent.insideX+3)+1;
          if(leftLen>=6&&leftLen>=rightLen)b=ent.insideX-3;
          else if(rightLen>=6)a=ent.insideX+3;
          else continue;
        }else if((ent.dir==='E'||ent.dir==='W') && ent.insideY>=top-1 && ent.insideY<=bot+1){
          if(ent.dir==='E')b=Math.min(b,w-6);
          else a=Math.max(a,5);
          if(b-a+1<6)continue;
        }
      }
      const wet=plan.program==='apartment' && b-a+1>=12;
      const wetW=wet?(b-a+1>=14?4:3):0;
      const end=wet?b-wetW-1:b;
      if(end-a+1<5||(end-a+1)*depth<20)continue;
      const lo=side==='N'?Math.max(a+1,plan.stairs.gx+plan.stairs.w):a+1;
      const hi=side==='N'&&plan.elevator?Math.min(end-2,plan.elevator.gx-2):end-2;
      if(lo>hi)continue;
      let doorX=clamp(Math.round((a+end-1)/2)+ri(rng,-1,1),lo,hi);
      if(plan.program==='hotel'){
        // Allow a 3 m wet room plus its partition clear of the 2 m door.
        if(hi>=a+4 && (lo>end-5||i%2===0))doorX=Math.max(a+4,doorX);
        else doorX=Math.min(end-5,doorX);
      }
      for(let x=Math.max(1,a-1);x<=Math.min(w-2,b+1);x++)g[wallY][x]='#';
      for(let y=top;y<=bot;y++){
        if(a>1)g[y][a-1]='#';
        if(b<w-2)g[y][b+1]='#';
      }
      innerDoor(plan,doorX,wallY,'h',2,side);
      if(wet){
        for(let y=top;y<=bot;y++)g[y][end+1]='#';
        const wetDoor=Math.min(end+3,side==='N'&&plan.elevator?plan.elevator.gx-1:b);
        innerDoor(plan,wetDoor,wallY,'h',1,'bath');
        plan._featureRooms.push({x:end+2,y:top,w:wetW,h:depth,kind:'bath',feature:true,side});
      }
      rooms.push({x:a,y:top,w:end-a+1,h:depth,side,index:i,doorX,study:!plan.level&&side==='N'&&plan.program==='apartment'});
    }
    return rooms;
  }

  function lobbyFeatureSpecs(plan){
    const {kind,use}=plan;
    if(kind==='hospital'||use==='clinic'||use==='health'){
      return [{w:6,h:4,pos:'TL',kind:'pharmacy',label:'药房',finish:','},
        {w:5,h:4,pos:'BR',kind:'triage',label:'导诊室',finish:','}];
    }
    if(kind==='school'){
      return [{w:5,h:4,pos:'TL',kind:'security',label:'门卫收发室',finish:'c'},
        {w:6,h:4,pos:'BR',kind:'readingRoom',label:'阅览角',finish:'r'}];
    }
    if(kind==='hotel'||use==='hotel'){
      return [{w:5,h:4,pos:'TL',kind:'luggageRoom',label:'行李房',finish:'c'},
        {w:5,h:4,pos:'BR',kind:'meeting',label:'礼宾洽谈室',finish:'r'}];
    }
    if(kind==='apartment'){
      return [{w:5,h:4,pos:'TL',kind:'mailroom',label:'信报快递间',finish:'c'},
        {w:5,h:4,pos:'BR',kind:'security',label:'物业值班室',finish:'r'}];
    }
    if(use==='museum'||use==='library'||use==='cinema'){
      return [{w:5,h:4,pos:'TL',kind:'cloakroom',label:'存包服务间',finish:'c'},
        {w:6,h:4,pos:'BR',kind:'readingRoom',label:'导览室',finish:'r'}];
    }
    return [{w:5,h:4,pos:'TL',kind:'security',label:'安保收发室',finish:'c'},
      {w:6,h:4,pos:'BR',kind:'meeting',label:'访客洽谈室',finish:'r'}];
  }

  // 大堂及薄墙楼层要避让已装配的家具、梯井和通道。预留的后勤区沿用原来的一格边距。
  function addCornerRoom(plan,spec,service=false){
    const {w,h,grid:g,_corridor:c,entrance:ent}=plan;
    const m=plan.meta.thinWalls?0:1,clearance=service?1:2;
    const left=spec.pos.endsWith('L'),north=spec.pos.startsWith('T');
    const rw=Math.min(spec.w,Math.floor((w-2*m-1-clearance)/2));
    if(rw<3)return null;
    for(const top of [north,!north]){
      const rh=Math.min(spec.h,top?c.y0-m-1:h-m-c.walkY2-2);
      if(rh<Math.min(4,spec.h)||rh<3)continue;
      for(const west of [left,!left]){
        const x=west?m:w-m-rw,y=top?m:h-m-rh;
        const wallX=west?x+rw:x-1,wallY=top?y+rh:y-1;
        const rect={x:Math.min(x,wallX),y:Math.min(y,wallY),w:rw+1,h:rh+1};
        if(!plan.level&&ent){
          if(ent.dir===(top?'N':'S')&&ent.insideX>=rect.x-clearance&&ent.insideX<rect.x+rect.w+clearance)continue;
          if(ent.dir===(west?'W':'E')&&ent.insideY>=rect.y-clearance&&ent.insideY<rect.y+rect.h+clearance)continue;
        }
        if(plan._featureRooms.some(f=>rectsOverlap(rect,{x:f.x-1,y:f.y-1,w:f.w+2,h:f.h+2})))continue;
        if(!service){
          if([plan.stairs,plan.elevator].some(q=>q&&rectsOverlap(rect,{x:q.gx-1,y:q.gy-1,w:q.w+2,h:q.h+3})))continue;
          let blocked=false;
          for(let j=rect.y;j<rect.y+rect.h&&!blocked;j++)for(let i=rect.x;i<rect.x+rect.w;i++){
            if(g[j]?.[i]==='X'||g[j]?.[i]==='#'||plan.lanes?.[j*w+i]){blocked=true;break;}
          }
          if(blocked)continue;
        }
        const span=rw>=5?2:1;
        const lo=top&&plan.stairs?Math.max(x,plan.stairs.gx+plan.stairs.w):x;
        const hi=top&&plan.elevator?Math.min(x+rw-span,plan.elevator.gx-span):x+rw-span;
        if(lo>hi)continue;
        const doorX=clamp(x+Math.floor((rw-span)/2),lo,hi);
        for(let i=rect.x;i<rect.x+rect.w;i++)g[wallY][i]='#';
        for(let j=rect.y;j<rect.y+rect.h;j++)g[j][wallX]='#';
        innerDoor(plan,doorX,wallY,'h',span,spec.kind);
        const room={x,y,w:rw,h:rh,kind:spec.kind,feature:true,label:spec.label,side:top?'N':'S',doorX};
        if(!service)room.finish=spec.finish;
        return room;
      }
    }
    return null;
  }

  function addFeatureRooms(plan){
    const labels={stock:'库房',locker:'更衣室',studio:'健身房',noc:'监控室',office:'办公室',
      booth:'值班室',vip:'包间',control:'控制室'};
    const specs = {
      restaurant: [{ w: 5, h: 4, pos: 'TR', kind: 'kitchen' }],
      retail: [{ w: 5, h: 4, pos: 'TR', kind: 'stock' }],
      gym: [
        { w: 5, h: 4, pos: 'TL', kind: 'locker' },
        { w: 5, h: 4, pos: 'BR', door: 'N', kind: 'studio' }
      ],
      data: [{ w: 5, h: 4, pos: 'TR', kind: 'noc' }],
      industrial: [{ w: 5, h: 4, pos: 'TL', kind: 'office' }],
      parking: [{ w: 3, h: 3, pos: 'TL', kind: 'booth' }],
      club: [{ w: 5, h: 4, pos: 'TR', kind: 'vip' }],
      mechanical: [{ w: 4, h: 3, pos: 'TR', kind: 'control' }]
    };
    const list=plan.use==='museum'&&plan.program==='club'?
      [{w:6,h:5,pos:plan.level%2?'TR':'TL',kind:'gallery'},
       {w:6,h:5,pos:plan.level%2?'BL':'BR',kind:'gallery'}]:specs[plan.program];
    if (!list) return;
    for (const s of list){
      const r = addCornerRoom(plan,{...s,label:labels[s.kind]},true);
      if (r) plan._featureRooms.push(r);
    }
  }

  return {generate:standardLayout};
})();
if (typeof module !== 'undefined') module.exports = StandardLayout;
