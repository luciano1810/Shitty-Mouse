// 前台和办公区域。按房间朝向布置工位及专用设备。
const WorkLayout = (() => {
  'use strict';
  const {mulberry32,clamp}=CityMath;
  const {furnishing,bayRect,furnishFeatureRoom}=RoomFurnishing;
  // 前台设在入门通道侧面，留出工作人员、访客和服务铃的操作位。
  function fitLobby(p,area,rng){
    const room=furnishing(p,area,rng),door=p.exit||p.entrance;
    const ex=door.gx??door.insideX,ey=door.gy??door.insideY;
    const hotel=p.kind==='hotel'||p.use==='hotel';
    const clinic=p.kind==='hospital'||p.use==='clinic'||p.use==='health';
    const school=p.kind==='school',residential=p.kind==='apartment';
    const museum=p.use==='museum',library=p.use==='library',cinema=p.use==='cinema';
    const side=door.side==='W'?0:door.side==='E'?1:Number((p.elevator||p.stairs)?.gx>=p.w/2);
    for(const r of p._featureRooms||[])if(r.feature&&r.lobbyRoom)furnishFeatureRoom(p,r,rng);
    const positions=[];
    const wide=area.w>=15?3:2;
    for(let y=area.y+1;y<area.y+area.h-1;y++)for(let x=area.x;x+wide<area.x+area.w;x++){
      const distance=Math.hypot(x+wide/2-ex,y-ey);
      if(distance<3)continue;
      const score=Math.abs(distance-4.5)+Math.abs(x+wide/2-(side?area.w:0))*.12;
      positions.push({x,y,score});
    }
    positions.sort((a,b)=>a.score-b.score);
    let desk;
    for(const {x,y} of positions){
      let clear=true;
      for(let j=y-1;j<=y+1;j++)for(let i=x;i<=x+wide;i++){
        if('#XV~'.includes(p.grid[j][i]) || (j===y && p.lanes[j*p.w+i]))clear=false;
      }
      if(!clear)continue;
      desk=p._place('reception',x,y,wide,1,{access:[0,1]});
      if(!desk)continue;
      for(let j=y-1;j<=y+1;j++)for(let i=x;i<=x+wide;i++)p.lanes[j*p.w+i]=1;
      if(p.work)p.workDevice={type:'deskBell',x:x+wide,y,rot:Math.PI};
      break;
    }
    if(!desk){
      if(p.work)return false;
      desk=room.put('reception',side,.5,2,1,[0,1]);
      if(!desk)return false;
    }
    const counterSide=desk.x-p.x0+desk.w/2<p.w/2?0:1;
    (p.finishes ||= []).push({x:Math.max(area.x,desk.x-p.x0-1),y:Math.max(area.y,desk.y-p.y0-1),
      w:desk.w+2,h:3,finish:','});
    if(hotel){
      // 寄存柜靠近前台；接待、行李与客人休息区各自成组。
      const u=clamp((desk.x-p.x0-area.x)/Math.max(1,area.w-wide),0,1);
      const v=clamp((desk.y-p.y0-area.y)/Math.max(1,area.h-1),0,1);
      room.near(u,v,[{kind:'counter',x:0,y:0,w:2,h:1,access:[0,1]},
        {kind:'luggage',x:2,y:0,w:1,h:1},{kind:'luggage',x:3,y:0,w:1,h:1}],true,3);
    }
    // 按核心走廊将大堂拆为南北两厅，各厅均分开间对称布景，避免中轴大面积空白。
    const c=p._corridor;
    const northZone=c.y0-area.y>=4?{x:area.x,y:area.y,w:area.w,h:c.y0-area.y,isSouth:false}:null;
    const southZone=area.y+area.h-(c.walkY2+1)>=4?
      {x:area.x,y:c.walkY2+1,w:area.w,h:area.y+area.h-(c.walkY2+1),isSouth:true}:null;
    const halls=[northZone,southZone].filter(Boolean);
    if(!halls.length)halls.push({...area,isSouth:false});
    for(const hZone of halls){
      const flip=hZone.isSouth,wallV=flip?1:0,acc=flip?[0,-1]:[0,1];
      const hz=furnishing(p,hZone,rng);
      const cols=Math.min(3,Math.max(2,Math.floor(hZone.w/6)));
      const hasDesk=desk.y-p.y0>=hZone.y&&desk.y-p.y0<hZone.y+hZone.h;
      if(clinic){
        if(hasDesk){
          hz.put('counter',counterSide,wallV,3,1,acc,flip);
          hz.wallDevice('waterDispenser',1-counterSide,wallV,flip);
        }else{
          hz.wallConsole(.5,wallV,'files',2,flip);
          hz.wallDevice('vendingIndoor',0,wallV,flip);
        }
        for(let i=0;i<cols;i++){
          const bay=furnishing(p,bayRect(hZone,i,0,cols,1),rng);
          if(hZone.h>=8){
            bay.framedWaiting(.5,.18,true,false);
            bay.framedWaiting(.5,.52,true,false);
            bay.framedWaiting(.5,.86,true,true);
          }else if(hZone.h>=6){
            bay.framedWaiting(.5,.25,true,false);
            bay.framedWaiting(.5,.78,true,true);
          }else bay.framedWaiting(.5,.5,true,flip);
        }
      }else if(school){
        if(hasDesk){
          hz.put('whiteboard',.5,wallV,3,1,acc,flip);
          hz.wallDevice('waterDispenser',1-counterSide,wallV,flip);
        }else hz.wallDevice('vendingIndoor',0,wallV,flip);
        for(let i=0;i<cols;i++){
          const bay=furnishing(p,bayRect(hZone,i,0,cols,1),rng);
          if(p.use==='gym'){
            if(i===Math.floor(cols/2))bay.exhibitIsland(.5,.5,'displayCase',flip)||bay.framedWaiting(.5,.5,true,flip);
            else{
              bay.framedWaiting(.5,.25,true,false);
              if(hZone.h>=7)bay.framedWaiting(.5,.78,true,true);
              else bay.wallConsole(.5,wallV,'locker',2,flip);
            }
          }else if(i===0)bay.readingNook(.5,.5,flip)||bay.framedWaiting(.5,.5,true,flip);
          else if(i===cols-1)bay.exhibitIsland(.5,.5,'displayCase',flip)||bay.table(.5,.5,true);
          else{bay.table(.5,.5,true);bay.wallConsole(.5,wallV,'bookshelf',2,flip);}
        }
      }else if(hotel){
        if(!hasDesk)hz.wallDevice('coffeeCounter',1,wallV,flip,'tea');
        hz.wallConsole(.5,wallV,'sideboard',2,flip);
        for(let i=0;i<cols;i++){
          const bay=furnishing(p,bayRect(hZone,i,0,cols,1),rng);
          if(cols===3&&i===1)bay.twinLounge(.5,.5)||bay.loungeIsland(.5,.5,hZone.h>=6)||bay.exhibitIsland(.5,.5,'displayCase',flip);
          else if(!hasDesk&&i===cols-1){bay.table(.5,.35,true);bay.table(.5,.8,true)||bay.loungeIsland(.5,.5,false);}
          else bay.loungeIsland(.5,.5,hZone.h>=6)||bay.framedWaiting(.5,.5,true,flip);
        }
      }else if(residential){
        if(hasDesk)hz.wallDevice('powerBank',counterSide,wallV,flip);
        else hz.wallDevice('vendingIndoor',0,wallV,flip);
        for(let i=0;i<cols;i++){
          const bay=furnishing(p,bayRect(hZone,i,0,cols,1),rng);
          if(i===0)bay.readingNook(.5,.5,flip)||bay.framedWaiting(.5,.5,true,flip);
          else if(i===cols-1){
            bay.wallConsole(.5,wallV,'locker',2,flip);
            bay.put('bike',.5,.55,2,1)||bay.framedWaiting(.5,.5,false,flip);
          }else bay.loungeIsland(.5,.5,hZone.h>=6)||bay.framedWaiting(.5,.5,true,flip);
        }
      }else if(museum||library||cinema){
        const exhibit=({美术展厅:'easel',音乐展厅:'tv',海图展厅:'bookshelf',自然展厅:'fossilStand'})[p.kit]||'displayCase';
        if(cinema&&hasDesk)hz.put('counter',counterSide,wallV,3,1,acc,flip);
        if(!hasDesk)hz.wallDevice('vendingIndoor',0,wallV,flip);
        for(let i=0;i<cols;i++){
          const bay=furnishing(p,bayRect(hZone,i,0,cols,1),rng);
          if(museum&&exhibit!=='easel'&&exhibit!=='tv')bay.exhibitIsland(.5,.5,exhibit,flip);
          else if(library)bay.readingNook(.5,.5,flip);
          else bay.loungeIsland(.5,.5,hZone.h>=6)||bay.framedWaiting(.5,.5,true,flip);
        }
      }else{
        if(!hasDesk&&!p.work)hz.wallDevice('coffeeCounter',1,wallV,flip,'tea');
        if(hasDesk)hz.wallDevice('newsRack',1-counterSide,wallV,flip);
        hz.wallConsole(.5,wallV,'bookshelf',2,flip);
        for(let i=0;i<cols;i++){
          const bay=furnishing(p,bayRect(hZone,i,0,cols,1),rng);
          if(cols===3&&i===1){
            if(hZone.isSouth&&p.work)bay.conference(.5,.5,false)||bay.twinLounge(.5,.5);
            else bay.twinLounge(.5,.5)||bay.exhibitIsland(.5,.5,'displayCase',flip)||bay.loungeIsland(.5,.5,false);
          }else bay.loungeIsland(.5,.5,hZone.h>=6)||bay.readingNook(.5,.5,flip)||bay.framedWaiting(.5,.5,true,flip);
        }
      }
      if(hZone.h>=5){
        const wallKind=clinic?'cabinet':(school||library)?'bookshelf':'sideboard';
        hz.sideRun(0,.5,wallKind,2);
        hz.sideRun(1,.5,wallKind,2);
      }
    }
    return true;
  }
  // 面向走廊布置工作区。设备只保留一个位置，模型和碰撞交给 CITYACT。
  const workRooms={
    lobby:     ['deskBell',      'reception','sofa','planter','bench','planter'],
    desks:     ['drawerUnit',    'workstation','workstation','workstation'],
    meeting:   ['waterDispenser','meeting','whiteboard'],
    pantry:    ['coffeeCounter'],
    archive:   ['drawerUnit',    'files','files','workstation','files','bookshelf'],
    data:      ['powerBank',     'server','server','rack','workstation','server'],
    mechanical:['drawerUnit',    'rack','tank','locker','pipe','rack'],
    roof:      ['vendingIndoor', 'bench','planter','bench','planter','telescope']
  };
  function fitWorkplace(p){
    const [device,...furniture]=workRooms[p.work.type];
    const x0=p.meta.thinWalls?0:1,x1=p.w-1-x0,back=p.h-1-x0;
    const mid=Math.floor(p.w/2),door=p.exit;
    const zone={x:x0,y:x0,w:x1-x0+1,h:back-x0+1},rng=mulberry32(p.seed);
    if(p.work.type==='lobby' && fitLobby(p,zone,rng))return;
    const inDoorway=(x,y)=>door && (door.side==='N'||door.side==='S'?
      (x===door.gx || x===mid):y===door.gy);
    // 保持设备正前方可站立，尤其是带高脚凳的咖啡台。
    const right=door && door.gx>mid;
    const isFree=(x,y)=>p.grid[y]?.[x]!=null&&!['X','#'].includes(p.grid[y][x]) &&
      !p.lanes?.[y*p.w+x]&&!inDoorway(x,y);
    const slotsForDevice=[];
    for(let x=x0+1;x<x1;x++)if(isFree(x,back)&&isFree(x,back-1))slotsForDevice.push(x);
    const dx=(right?slotsForDevice[0]:slotsForDevice.at(-1))??(right?x0+1:x1-1);
    p.workDevice={type:device,x:dx,y:back,rot:Math.PI};
    const width=device==='coffeeCounter'?1:0;
    for(let x=dx-width;x<=dx+width;x++)for(let y=back-1;y<=back;y++)p.lanes[y*p.w+x]=1;
    if(p.work.type==='pantry'){
      // 咖啡柜台旁只设一条备餐线，水池、台面和冰箱共用操作通道。
      const room=furnishing(p,zone,rng);
      const line=['sink','counter','fridge'].map((kind,x)=>({kind,x,y:0,w:1,h:1,
        access:[0,-1],extra:{flip:true}}));
      const end=dx>mid?1:0;
      room.near(end,1,line,true,4)||room.near(end,1,[line[0],{...line[2],x:1}],true,5);
      room.table(1-end,.75)||room.table(.5,.5);
    }
    const sy=p.stairs?p.stairs.gy+p.stairs.h-1:x0;
    const slots=[];
    // 会议桌后方留出主持人与白板的位置，桌前职员起身后不会落在另一排座椅上。
    const meeting=p.work.type==='meeting';
    if(meeting && back-sy>=7)slots.push([mid-1,back-2]);
    if(p.work.type==='desks' && back-sy>=7){
      for(const x of [x0+2,mid-1,x1-4])slots.push([x,back-2]);
    }
    const mirror=(p.seed>>>5)&1;
    for(const y of new Set([back,x0,sy]))for(let x=x0;x<=x1;x++)slots.push([mirror?x1+x0-x:x,y]);
    for(const kind of furniture){
      if(kind==='whiteboard'){
        const table=p.objs.find(o=>o.kind==='meeting');
        if(table){
          const x=table.x-p.x0,y=table.y-p.y0;
          if(p._place('whiteboard',x,y+2,table.w,1,{access:[0,-1],extra:{flip:true}}))continue;
        }
      }
      const wide=['workstation','reception','meeting','sofa','whiteboard','bench'].includes(kind);
      const seated=kind==='workstation'||kind==='meeting';
      const length=kind==='meeting'?3:wide?2:1;
      let placed=false;
      for(let pass=0;pass<=(seated?1:0)&&!placed;pass++){
        for(let w=length;!placed&&w>=(wide?2:1);w--){
          for(const [x,y] of slots){
            if(x+w-1>x1 || inDoorway(x,y))continue;
            const rear=y>=back-2;
            const set=[{kind,x,y,w,h:1,extra:{front:rear?-1:1,flip:rear}}];
            if(seated&&!pass){
              if(y<back-2||y-2<x0)continue;
              for(let i=0;i<w;i+=2)set.push({kind:'chair',x:x+i,y:y-1,w:1,h:1,access:[0,-1]});
            }
            const group=p._group(set);
            if(!group)continue;
            const desk=group[0];
            for(const seat of group.slice(1)){
              seat.desk=desk.seed;
              seat.seatX=kind==='meeting'?seat.x+.5:desk.x+w/2;
              seat.seatZ=desk.y-.19;
              // 工作椅的中心在两格交界，实际起身的位置在其后方，不放置第二排物品。
              if(kind==='workstation')p.lanes[(y-2)*p.w+x+1]=1;
            }
            placed=true;break;
          }
        }
      }
      // OFFICE3 的主持人以实际会议桌为朝向目标。非标准小开间仍需保留这张桌子。
      if(!placed&&kind==='meeting'){
        const room=furnishing(p,zone,rng);
        room.put('meeting',.5,.75,2)||room.put('meeting',.5,.75);
      }
    }
    fitWorkBays(p,zone,rng);
  }

  function fitSpecialist(p,room,side){
    switch(p.kit){
      case '财务室':case '档案室':
        for(const u of [side,.5])room.put('files',u,1,2,1,[0,-1],true);
        break;
      case '设计室':
        room.put('easel',side,.6);room.put('counter',side,1,3,1,[0,-1],true);break;
      case '传媒室':
        room.put('tv',side,0,2);room.seating(side,.45);break;
      case '研发室':
        room.put('server',side,0);room.put('counter',side,.32,3,1,[0,1]);break;
    }
  }

  function fitWorkBays(p,area,rng){
    const {type,sector}=p.work;
    const room=furnishing(p,area,rng);
    const side=(p.seed>>>9)&1;
    if(type==='roof'){
      // 留出中央观景面，长凳与花箱沿女儿墙排列。
      room.waiting(.15,0,true);room.waiting(.85,0,true);
      return;
    }
    if(type==='lobby')return;
    if(type==='desks'){
      fitSpecialist(p,room,side);
      // 资料密集型部门用文件柜，设计、媒体和技术团队在工位旁留讨论区。
      const records=['shipping','finance','insurance','law','civic'].includes(sector);
      const kind=records?'files':'bookshelf';
      room.near(side,0,[0,2].map(x=>({kind,x,y:0,w:2,h:1,access:[0,1]})),true,2);
      if(area.w>=14)room.conference(1-side,0,!records);
    }
    if(area.w*area.h<140)return;
    const {walkY,walkY2}=p._corridor;
    const zones=[{...area,h:walkY-area.y},
      {...area,y:walkY2+1,h:area.y+area.h-walkY2-1}];
    const storage={archive:'files',data:'server',mechanical:'rack'}[type];
    for(const zone of zones){
      if(zone.h<3)continue;
      if(storage){
        // 柜列之间留检修通道，柜子正面统一朝向通道。
        const spacing=type==='mechanical'?5:4;
        for(let y=zone.y+1;y<zone.y+zone.h-1;y+=spacing){
          for(let x=zone.x+1;x+4<=zone.x+zone.w-1;x+=6){
            p._group([x,x+2].map(i=>({kind:storage,x:i,y,w:2,h:1,access:[0,1]})));
          }
        }
      }else if(type==='desks'){
        // 同排工位共用走道，椅子紧贴对应的桌子，不在余下的角落单放空椅。
        const cols=Math.max(1,Math.floor(zone.w/6));
        const across=sector==='tech'||sector==='creative'||sector==='media';
        for(let y=zone.y+1;y+2<zone.y+zone.h;y+=4){
          const reverse=across && (y-zone.y)%8===1;
          for(let i=0;i<cols;i++){
            const bay=bayRect(zone,i,0,cols,1);
            furnishing(p,{...bay,y,h:3},rng).deskPair(.5,reverse?1:0,reverse);
          }
        }
      }else if(type==='meeting'){
        // 主讲区在南侧；北侧是完整的小组讨论桌，侧边留给会前等候。
        if(zone.y===area.y){
          const cols=Math.min(3,Math.floor(zone.w/6));
          for(let i=0;i<cols;i++){
            const group=furnishing(p,bayRect(zone,i,0,cols,1),rng);
            group.conference(.5,.2)||group.conference(.5,.2,false);
          }
        }else{
          const waiting=furnishing(p,zone,rng);
          waiting.seating(side,0);waiting.waiting(1-side,0);
        }
      }else if(type==='pantry'){
        // 靠近吧台是餐桌，主通道对面是休息区。
        const seats=furnishing(p,zone,rng);
        if(zone.y===area.y){
          seats.seating(0,0,true);seats.seating(1,0,true);
          if(zone.w>=16)seats.seating(.5,0);
        }else{
          const cols=Math.max(1,Math.floor(zone.w/5));
          for(let i=0;i<cols;i++)furnishing(p,bayRect(zone,i,0,cols,1),rng).table(.5,.2,true);
        }
      }
    }
  }

  return {fitLobby, fitWorkplace, fitSpecialist};
})();
if (typeof module !== 'undefined') module.exports = WorkLayout;
