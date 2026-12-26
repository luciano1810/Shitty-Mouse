// 房间的常驻岗位交给日常排班。散客只在检票后使用演出角色的就座和受惊行为。
const jinghuAudience=(()=>{
  const rooms=new WeakMap(),half=Math.PI/2;
  const point=(x,z)=>({x:x*TILE,y:z*TILE});
  // 主馆平日保留开放的商店、健身客及换乘行人。额外岗位和球迷按赛程分批到场。
  function shift(plan,n,staff,index=-1){
    const seed=n.seed>>>0,practice=plan.stadium&&plan.level===1;
    const eventJob=['验票员','餐饮店员'].includes(n.kindName);
    if(staff&&!eventJob||!staff&&index>=0&&index%3===0)return plan.hours;
    return (minute,day)=>{
      const s=JinghuMatch.schedule(minute,day);
      if(s.kind==='rest'||s.kind==='training'&&!practice)return [0,0];
      const before=staff?46:practice?28:34-seed%31;
      const after=staff?51:practice?36:8+seed%28;
      return [s.from-before,s.end+after];
    };
  }
  function stands(plan){
    if(rooms.has(G.npcs))return;
    const tickets=JinghuForm.fans.map(seat=>{
      const {x,y}=(seat.z<442.5?plan.stairs:plan.elevator).approach;
      return {seat,aisle:point(...seat.aisle),door:{x,y},seed:npcHash32('jinghu-stand-'+seat.seed)};
    });
    rooms.set(G.npcs,{tickets});
  }
  function waveOpen(s,wave,m){
    return s.kind==='match'&&wave<JinghuForm.waves-s.day%3&&m>=s.from+wave*5&&m<s.end+wave*2+1;
  }
  function distant(parts,inside){
    const s=JinghuMatch.schedule(),m=CityTime.minute();
    for(let i=0;i<JinghuForm.waves;i++)parts['crowd'+i].visible=!inside&&waveOpen(s,i,m);
  }
  function stock(plan,random,place){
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
      for(const [x,title,text] of [[766,'票务员','楼座从两侧进，池座在二层。'],[780,'寄存员','取件请留好号码牌。']]){
        const desk=plan.objs.find(o=>o.kind==='counter'&&o.x+o.w*.5===x);
        if(!desk||desk.broken)continue;
        const n=at(x,397.37,-half,'staff',title,text);
        if(n)n.post.fixture=desk;
      }
      at(765.6,395.12,half,'shopper','购票人','想要靠过道的座位。',[563,1240]);
      at(767.2,395.28,half,'elder','听众','下午这场还有票吗？',[776,891]);
      at(776.6,409.72,half,'tourist','游客','从南门出去就是湖边。',[525,1130]);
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
    for(const [from,to] of [[820,940],[1120,1260]]){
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
    else n.post={type:'queue',...aisle,ang:seat.ang,clock:0,duration:8};
  }
  function leave(ticket,alarmed){
    const {npc:n,aisle,door}=ticket;
    if(alarmed&&!n.eventNpc.disrupted)EventNPCs.disrupt(ticket.owner);
    if(n.eventNpc.seated&&RoomShifts.onDuty(n)&&!CONTACT3.blocked(aisle.x,aisle.y,10,0,1.65)){
      n.x=aisle.x;n.y=aisle.y;
    }
    Object.assign(n.eventNpc,{ai:'native',seated:false,seatAnchor:null});
    n.seatMix=0;n.post=null;n.path=[];n.restT=0;
    n.shiftExit={...door,clock:0};
  }
  function update(plan){
    const pitch=plan?.program==='pitch';
    if(!pitch&&(!plan?.musicHall||!plan.level))return;
    const state=rooms.get(G.npcs);
    if(!state)return;
    const m=CityTime.minute();
    const start=m<1120?820:1120;
    // 剧情停演后来到下一场，票才重新生效。
    if(!pitch){
      if(Chapter45MirrorMetro.concertDone&&state.story)state.cancelled=CityTime.days+'/'+start;
      state.story=Chapter45MirrorMetro.stage===1&&!Chapter45MirrorMetro.concertDone;
    }
    const match=pitch?JinghuMatch.schedule():null,scheduled=pitch?null:performance();
    const initial=state.minute==null||state.day!==CityTime.days||Math.abs(m-state.minute)>1;
    for(const ticket of state.tickets){
      const {seat,door,aisle,npc:n}=ticket;
      const show=pitch?(waveOpen(match,seat.wave,m)?'match/'+match.day:null):
        scheduled===state.cancelled?null:scheduled;
      const row=pitch?seat:plan.objs[seat.slot];
      const gone=!row||row.broken||row._hidden;
      if(!n){
        if(gone||!show||ticket.show===show||!pitch&&show!=='concert'&&m<start+ticket.admit)continue;
        if(!initial&&G.npcs.some(a=>!a.dead&&Math.hypot(a.x-door.x,a.y-door.y)<.9*TILE))continue;
        admit(ticket,plan,row,show,initial);
        continue;
      }
      if(n.shiftDone||!n.eventNpc||!G.npcs.includes(n)||initial&&ticket.show!==show){
        if(n.eventNpc)EventNPCs.clear(ticket.owner);
        ticket.npc=ticket.owner=null;
        if(initial&&show&&show!==ticket.show&&!gone)admit(ticket,plan,row,show,true);
        continue;
      }
      // 模型缓存可能已经换了一套楼板，人物仍属于同一份房间名单。
      ticket.owner.part=row;
      if(n.eventNpc.seatAnchor)n.eventNpc.seatAnchor.row=row;
      if(n.shiftExit)continue;
      const panic=gone||n.eventNpc.disrupted||ticket.show==='concert'&&Chapter45MirrorMetro.concertDone;
      if(panic||ticket.show!==show){
        leave(ticket,panic);
      }else if(!n.eventNpc.seated&&RoomShifts.onDuty(n)){
        if(Math.hypot(n.x-aisle.x,n.y-aisle.y)<.27*TILE)sit(n,seat,row,plan);
        else if(!n.post)leave(ticket,false);
      }
    }
    state.minute=m;state.day=CityTime.days;
  }
  return Object.assign(stock,{update,shift,stands,distant});
})();
