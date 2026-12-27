// 房间的常驻岗位交给日常排班。散客只在检票后使用演出角色的就座和受惊行为。
const jinghuAudience=(()=>{
  const rooms=new WeakMap(),half=Math.PI/2;
  const point=(x,z)=>({x:x*TILE,y:z*TILE});
  const concerts=[[840,940],[1140,1260]];
  // 主馆平日保留开放的商店、健身客及换乘行人。额外岗位和球迷按赛程分批到场。
  function shift(plan,n,staff,index=-1){
    const seed=n.seed>>>0,practice=plan.stadium&&(plan.program==='gym'||plan.program==='lobby');
    if(plan.stadium){
      const F=JinghuForm;
      if(plan.level===1){
        const {x,z0,z1}=F.busDoor;
        n.shiftDoor=n.kindName==='球队安保'?point(F.squadDoor.x,F.squadDoor.z-.54):
          seed%3?point(605.5,455.4):point(x-.62,(z0+z1)/2);
      }else if(plan.teamRooms){
        if(n.kindName==='队务'||n.kindName==='记录员')n.shiftDoor=point(...F.squadFlight.door);
        else if(n.x/TILE>=F.concourse.west-.8){
          const link=JinghuSite.link;
          const arrivals=[...F.entryFlights.map(g=>g.door),[(link.x0+link.x1)/2,link.z-.75]];
          n.shiftDoor=point(...arrivals[seed%arrivals.length]);
        }
      }
    }
    if(plan.stadium&&n.shiftDoor&&(plan.teamRooms||plan.level===1)){
      // 公众与赛务各有固定到达点，换班拥堵时不从全层另选空格。
      n.shiftDoor.fixedEntry=true;
    }
    const eventJob=['球队安保','验票员','餐饮店员','队务','记录员','急救员','赛事专员'].includes(n.kindName);
    if(staff&&!eventJob||!staff&&index>=0&&index%3===0)return plan.hours;
    return minute=>{
      const s=JinghuMatch.schedule();
      if(s.kind==='rest'||s.kind==='training'&&!practice)return [0,0];
      const before=staff?46:practice?28:34-seed%31;
      const after=staff?51:practice?36:8+seed%28;
      return JinghuMatch.shift(s,minute,s.from-before,s.end+after);
    };
  }
  function stands(plan){
    if(rooms.has(G.npcs))return;
    // 四角门各自服务同一象限，进出都沿隔离栏外圈，避免寻路抄近道穿过草皮。
    const F=JinghuForm;
    const tickets=F.fans.map(seat=>{
      const g=F.sections.find(f=>f.id===seat.sector).gate;
      const aisle=point(...seat.aisle),door=point(...g.door);
      door.passRadius=(g.rail-.32)*TILE;
      // 梯口到前排转角是一条直道。门前不再排连续打卡点，避让时无需逆流折返。
      const route=seat.path.slice(g.apron.length-1).map(q=>point(...q));
      for(const via of route){via.wait=0;via.passRadius=.42*TILE;}
      // 在楼梯口对准踏步再转弯。直达本排，之后由活动角色侧身入座。
      route[0].passRadius=.34*TILE;
      route.at(-1).passRadius=.19*TILE;
      route.push(aisle);
      return {seat,aisle,door,route,seed:npcHash32('jinghu-stand-'+seat.seed)};
    });
    rooms.set(G.npcs,{tickets});
  }
  function waveOpen(s,wave){
    return s.kind==='match'&&wave<JinghuForm.waves-s.day%3&&s.minute>=s.from+wave*5&&s.minute<s.end+wave*2+1;
  }
  function stock(plan,random,place,sitGuest){
    if(rooms.has(G.npcs))return;
    const {level,x0,y0,musicAisles}=plan;
    const state={tickets:[]};
    rooms.set(G.npcs,state);
    function at(x,z,angle,kind,title,text,hours=plan.hours){
      const n=place(x-x0,z-y0,angle,kind,title,text,kind,0,true);
      if(n){
        n.dutyHours=hours;
        n.shiftDoor=level?plan.elevator.approach:point(773.5,392.6);
      }
      return n;
    }
    if(!level){
      const showTime=(before,after)=>m=>{
        const [curtain]=m<concerts[0][1]?concerts[0]:concerts[1];
        return [curtain-before,curtain+after];
      };
      const foyer=key=>plan.objs.find(o=>o.foyer===key&&!o.broken&&!o._hidden);
      function serve(key,x,z,angle,kind,title,line,hours){
        const obj=foyer(key);
        if(!obj)return;
        const n=at(x,z,angle,kind,title,line,hours);
        if(n)n.post.fixture=obj;
        return n;
      }
      serve('tickets',766,397.37,-half,'staff','票务员','楼座从两侧进，池座在二层。');
      serve('coats',780,397.37,-half,'staff','寄存员','取件请留好号码牌。');
      const host=serve('welcome',775.92,397.44,-half,'staff','前厅接待员','客梯在票务那边，去镜湖站请走西门。');
      if(host)host.dailyRole='host';
      serve('tickets',765.17,395.25,half,'shopper','购票人','能帮我选个靠过道的座位吗？',showTime(62,5));
      serve('tickets',765.17,394.07,half,'elder','听众','今天这场还有票吗？',showTime(43,2));
      serve('coats',779.54,395.27,half,'commuter','寄包人','这个背包麻烦帮我存一下。',showTime(27,7));
      const reader=serve('programme',770.51,395.51,half,'tourist','乐迷','我拿一张节目单，看看今天的曲目。',showTime(33,5));
      if(reader)reader.post.type='browse';
      if(sitGuest)for(const o of plan.objs){
        if(o.foyer!=='wait'||o.broken||o._hidden)continue;
        const west=o.x<773;
        const n=sitGuest(o,o.x+1.5-x0,o.y+.5-y0,-1,west?'elder':'shopper','候场听众',
          west?'开场还早，我先在这儿等朋友。':'我在夜场海报对面，进来就能看见我。',true);
        if(n){
          n.dutyHours=west?[603,839]:showTime(56,-6);
          n.shiftDoor=point(773.5,392.6);
        }
      }
      const guest=at(776.6,409.72,half,'tourist','游客','从南门出去就是湖边。',[525,1130]);
      if(guest){
        const corner=(z)=>({...point(774.32,z),wait:0});
        Object.assign(guest.post,{pace:38,index:0,points:[
          {...point(776.6,409.72),wait:13,ang:half,action:'photo'},corner(409.72),corner(401.73),
          {...point(779.7,401.73),wait:16,ang:-half,action:'browse'},corner(401.73),corner(409.72)
        ]});
      }
    }else if(level===1){
      at(761.77,398.28,half,'staff','引座员','请沿侧廊入座，演出期间请将手机静音。',[557,1290]);
      at(784.97,407.59,-half,'staff','场务','散场从两侧往北走。',[571,1310]);
    }else{
      at(783.93,398.6,half,'staff','包厢引座员','西侧包厢请走南边的横廊。',[565,1288]);
    }
    const start=level?musicAisles.findIndex(a=>a.z>409):1;
    const loop=musicAisles.slice(start).concat(musicAisles.slice(0,start));
    const guard=at(loop[0].x,loop[0].z,0,'guard','巡场员','通道里不要堆行李。',[435,1350]);
    if(guard){
      const points=loop.map(({x,z},i)=>({...point(x,z),wait:i%3===0?2.4:0,action:'survey'}));
      Object.assign(guard.post,{points,index:1,pace:36+Math.floor(random()*7)});
    }
    if(!level)return;
    // 保留台前五张剧情票。普通观众先坐靠过道的一端，散场时从同一侧离开。
    for(const row of plan.objs){
      if(!row.seats||row.broken)continue;
      const available=row.seats.filter(s=>!s.story);
      const edge=level===1?available.at(-1):available[1];
      const seats=level===1&&row.tier>0&&random()<.61?[edge,available[0]]:[edge];
      for(const seat of seats){
        const side=seat.x<773?-1:1;
        const aisle=level===2?773+side*10.31:Math.abs(seat.x-773)<2?773+side*.45:773+side*8.52;
        const door=side<0?plan.elevator.approach:plan.stairs.approach;
        state.tickets.push({seat,aisle:point(aisle,seat.z),door:{x:door.x,y:door.y},
          seed:Math.floor(random()*4294967296),admit:Math.floor(random()*20)});
      }
    }
  }
  function performance(){
    if(Chapter45MirrorMetro.stage===1)return Chapter45MirrorMetro.concertDone?null:'concert';
    // 午后场与晚场都使用城市时钟。提前二十分钟分批入场。
    const minute=CityTime.minute();
    for(const [curtain,to] of concerts){
      const from=curtain-20;
      if(minute>=from&&minute<to)return CityTime.days+'/'+from;
    }
    return null;
  }
  function sit(n,seat,row,plan){
    const rec=n.eventNpc;
    rec.ai='seated_victim';
    rec.seated=true;
    rec.seatAnchor={row,y:plan.floorY+seat.rise};
    n.x=rec.homeX=seat.x*TILE;
    n.y=rec.homeY=seat.z*TILE;
    n.ang=rec.homeAng=seat.ang;
    n.seatMix=1;
    n.post=null;n.path=[];n.vx=n.vy=n.walkSpeed=0;
  }
  function alongRow(n,seat,aisle,y,leaving){
    const r=n.eventNpc,front=point(seat.x+.31*Math.cos(seat.ang),seat.z+.31*Math.sin(seat.ang));
    const points=leaving?[front,aisle]:[front,point(seat.x,seat.z)];
    if(leaving&&r.rowWalk)points.shift();
    r.ai='seated_victim';
    r.rowWalk={points,y,row:seat,index:0,leaving};
    n.post=null;n.path=[];n.seatMix=0;
  }
  function admit(ticket,plan,row,show,alreadyHere){
    const {seat,door,aisle,seed}=ticket;
    const pitch=plan.program==='pitch';
    const owner=ticket.owner={...(pitch?point(...JinghuForm.world(0,0)):point(773,396.5)),part:row};
    const n=ticket.npc=EventNPCs.spawn(owner,{indoor:true,floor:0,...door,
      baseKind:seed%3?'shopper':'commuter',look:['elder','worker','shopper','boss'][seed%4],
      ai:'native',tag:'flee',ang:half,seed,kindName:pitch?'看台球迷':plan.level===1?'池座听众':'包厢听众',
      shirt:pitch&&seed%3?'#'+JinghuForm.squads[seed%5===1?1:0].shirt:null,
      hasUmb:false,lookOverrides:{bag:false,takeaway:false,prop:'none'},
      disruptLines:['先从侧面出去！','别挤，过道这边能走。']});
    ticket.show=show;
    if(alreadyHere)sit(n,seat,row,plan);
    else{
      n.post={type:'queue',...aisle,ang:seat.ang,clock:0,duration:8};
      if(ticket.route)Object.assign(n.post,{points:ticket.route,index:0,followRoute:true,pace:1.65*TILE});
    }
  }
  function leave(ticket,alarmed){
    const {npc:n,aisle,door}=ticket;
    if(alarmed&&!n.eventNpc.disrupted)EventNPCs.disrupt(ticket.owner);
    const r=n.eventNpc,walk=ticket.route&&(r.seated||r.rowWalk)&&NpcRoster.mobile(n)&&n.state==='walk'&&!ticket.seat.broken;
    if(walk)alongRow(n,ticket.seat,aisle,r.seatAnchor?.y??r.rowWalk.y,true);
    else{
      if((r.seated||r.rowWalk)&&NpcRoster.mobile(n)&&!CONTACT3.blocked(aisle.x,aisle.y,10,0,1.65)){
        n.x=aisle.x;n.y=aisle.y;
      }
      r.ai='native';r.rowWalk=null;
    }
    r.seated=false;r.seatAnchor=null;
    n.shiftExit={...door,clock:0};
    if(ticket.route){
      // 中途受惊的人仅原路折返已经走过的部分。
      const reached=n.post?.index??ticket.route.length-1;
      const points=ticket.route.slice(0,reached).reverse().concat(door);
      Object.assign(n.shiftExit,{points,index:0,followRoute:true,pace:(alarmed?2.6:1.65)*TILE});
    }
    n.seatMix=0;n.post=null;n.path=[];n.restT=0;
  }
  function update(plan){
    const pitch=plan?.program==='pitch';
    const match=pitch||plan?.stadium||plan?.jinghuParking?JinghuMatch.schedule():null;
    if(match){
      // 固定民用时刻时值班表仍需响应场次边界。只唤醒动态岗位，由 RoomShifts
      // 按原先门点、离场路线和受惊状态完成交班，不能直接增删房间里的市民。
      const group=RoomShifts.current(),civil=CityTime.minute();
      if(group){
        if(group.eventCivil===civil&&group.eventMinute!==match.minute)for(const n of group.members){
          if(typeof n.dutyHours==='function')n.deferShift=true;
        }
        group.eventCivil=civil;group.eventMinute=match.minute;
      }
    }
    if(!pitch&&(!plan?.musicHall||!plan.level))return;
    const state=rooms.get(G.npcs);
    if(!state)return;
    const m=pitch?match.minute:CityTime.minute(),day=pitch?match.day:CityTime.days;
    const start=(m<concerts[1][0]-20?concerts[0][0]:concerts[1][0])-20;
    // 剧情停演后来到下一场，票才重新生效。
    if(!pitch){
      if(Chapter45MirrorMetro.concertDone&&state.story)state.cancelled=CityTime.days+'/'+start;
      state.story=Chapter45MirrorMetro.stage===1&&!Chapter45MirrorMetro.concertDone;
    }
    const scheduled=pitch?null:performance();
    const initial=state.minute==null||state.day!==day||Math.abs(m-state.minute)>1;
    for(const ticket of state.tickets){
      const {seat,door,aisle,npc:n}=ticket;
      const show=pitch?(waveOpen(match,seat.wave)?'match/'+match.day:null):
        scheduled===state.cancelled?null:scheduled;
      const changed=ticket.show!==show;
      // 外景和看台共用票根。仅在本批入场时段内防止重复就座，
      // 退回赛前或场次结束时释放票根，离场仍按上一帧的场次判断。
      if(pitch&&!show)ticket.show=null;
      const row=pitch?seat:plan.objs[seat.slot];
      const gone=!row||row.broken||row._hidden||pitch&&plan.loss?.gap(seat.x,seat.z);
      if(!n){
        if(gone||!show||!changed||!pitch&&show!=='concert'&&m<start+ticket.admit)continue;
        if(!initial&&G.npcs.some(a=>!a.dead&&Math.hypot(a.x-door.x,a.y-door.y)<(pitch?1.65:.9)*TILE))continue;
        admit(ticket,plan,row,show,initial);
        continue;
      }
      if(n.shiftDone||!n.eventNpc||!G.npcs.includes(n)||initial&&changed){
        if(n.eventNpc)EventNPCs.clear(ticket.owner);
        ticket.npc=ticket.owner=null;
        if(initial&&show&&changed&&!gone)admit(ticket,plan,row,show,true);
        continue;
      }
      // 模型缓存可能已经换了一套楼板，人物仍属于同一份房间名单。
      ticket.owner.part=row;
      if(n.eventNpc.seatAnchor)n.eventNpc.seatAnchor.row=row;
      if(n.shiftExit){
        // 排内侧移途中受到外力或惊吓时，交还给通用受力与逃离行为，清掉座席高度。
        if(n.eventNpc.rowWalk&&(!NpcRoster.mobile(n)||n.state!=='walk'||n.fleeGoal)){
          n.eventNpc.rowWalk=null;n.eventNpc.ai='native';
        }
        continue;
      }
      const panic=gone||n.eventNpc.disrupted||pitch&&n.state==='flee'||ticket.show==='concert'&&Chapter45MirrorMetro.concertDone;
      if(panic||changed){
        leave(ticket,panic);
      }else if(!n.eventNpc.seated&&!n.eventNpc.rowWalk&&RoomShifts.onDuty(n)){
        if(Math.hypot(n.x-aisle.x,n.y-aisle.y)<.27*TILE){
          if(pitch)alongRow(n,seat,aisle,plan.floorY+seat.rise,false);
          else sit(n,seat,row,plan);
        }else if(!n.post)leave(ticket,false);
      }
    }
    state.minute=m;state.day=day;
  }
  return Object.assign(stock,{update,shift,stands});
})();
