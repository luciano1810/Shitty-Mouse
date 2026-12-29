// 站厅与城区间的交接。地铁口、机场、帆影汇和新湾城保留各自的通行条件。
function stationAccess({session,cabins,service,number,pos,place,stopMoving,hubRuined,floorName,departure}){
  const {platformY}=RailSection.station;
  const {hubs,lines,entries,levels,hubOf,lineOf,levelFor}=CITY3D.stationIndex;
  const venue=StationEntry.jinghu.venue;
  const entryHub=s=>s.entry||hubOf(s.st);
  const isOpen=entry=>!entry._entryRuined&&!hubRuined(entry.branch?hubs.get(entry.hubId):entry);
  const stadium=hubs.get('mirror')?.branches?.stadium;
  function jinghuOpen(z){
    if(!stadium||!isOpen(stadium)||CITYBREACH.ruined(venue.id))return false;
    const floor=BuildingDamage.floor(venue.id,venue.level);
    if(!floor?.removed)return true;
    // 按实际门外落脚处检查塌洞，西馆的局部缺口不会封死整座东厅。
    const clear=t=>!floor.gap(venue.x-.03,t)&&!floor.gap(venue.x-.64,t);
    if(z!=null)return clear(z);
    for(let t=venue.z0+.22;t<venue.z1;t+=.5)if(clear(t))return true;
    return false;
  }
  const hubFloor=(hub,id)=>hub.accessLevels.findIndex(v=>v.id===id);
  const lobby=(s,a,b)=>{s.a=a;s.b=b;s.mode='lobby';};
  const ready=(cab,i)=>cab.level===i && cab.phase==='open';
  function liftAt(s){
    if(s.bayOrigin||bayInside(s))return session.bayCab;
    if(s.mode==='lift' || s.mode==='choose' || s.mode==='lobby' && interior(s)){
      return cabins.get(entryHub(s).id);
    }
    return null;
  }
  function signal(hub,i){
    const cab=cabins.get(hub.id);
    if(cab.phase==='open' && cab.level!==i)cab.go(i);
  }
  // The north arcade and the public lift overlap at grade. Only this
  // threshold can hand control directly from the retail floor to StationEntry.
  const bayLobby=()=>G.inBuilding?.id==='xinwancheng'&&G.inBuilding.level===2&&
    !G.inBuilding.riding&&!CITYGAME.onStairs();
  // Take over before the nose hits the raised edge of the tactile paving.
  const apronEdge=hub=>hub.branch?StationEntry.branchApron.front:hub.id==='central'?4.52+CONTACT3.mouse.reach+.1:4.52;
  // 音乐厅西墙离铺装前沿只有 19 厘米。把最外一段铺装留给街面碰撞，
  // 避免吻部已经越过墙线才接管。按键范围仍覆盖完整站牌和铺装。
  const streetEdge=hub=>hub.branch==='music'?2.5:apronEdge(hub);
  // 铁路接管镜头期间，街面的一整块梯井碰撞会被略过。只取正对
  // 轿门的西墙及其实际敞口，不能隔着墙拍进音乐厅。
  function musicWall(x,z,dx,dz,range,pad){
    const b=CITY3D.getBuilding(JinghuSite.music);
    if(!b||dx<=0||x+dx*range<b.x0-pad||CITYBREACH.ruined(b.id))return range;
    const t=(b.x0-x)/dx,at=z+dz*t;
    const openings=CITYBREACH.entrances(b.id);
    const open=v=>openings.some(h=>h.nx===-1&&Math.abs(h.cz-v)<=.5);
    const margin=pad/dx;
    if(open(at)&&open(at-margin)&&open(at+margin))return range;
    return Math.max(0,t-margin);
  }
  function stepInside(hub,r,called=false){
    if(session.active || !hub || !entries.includes(hub) || !isOpen(hub) || r.bayTunnel ||
       G.inBuilding&&!(hub.id==='central'&&bayLobby()) || G.floor!==0 || r.deck)return false;
    const {a,b}=CITY3D.entryLocal(hub,r.x/TILE,r.y/TILE),cab=cabins.get(hub.id);
    if(hub.branch&&(b< -1.25||b>StationEntry.branchApron.right||a<1.38||a>(called?apronEdge(hub):streetEdge(hub))))return false;
    if(called){
      if(a<1.24 || a>6.6 || b< -2.6 || b>3.85)return false;
      signal(hub,cab.ground);
      if(!ready(cab,cab.ground))UI3.toast('已呼叫电梯');
    }
    // 地图上的站口位于 a≈3.8 的门楣下。按键进站覆盖整块入口，
    // 普通路过仍只在越过内侧门槛时切换到站内步行。
    if(hub.id==='central'&&a<1.72)return called;
    if(a<1.26 || a>(called||hub.id==='central'?apronEdge(hub):3.28) || b< -1.34 || b>3.04)return called;
    if(!called && (a>2.28 && r.vx*hub.facing.x+r.vy*hub.facing.z>=0))return false;
    if(G.inBuilding&&!CITYGAME.leaveBuilding({walk:true}))return false;
    session.active={mode:'lobby',st:hub.branch?hubs.get(hub.hubId):hub,a,b,level:cab.ground,y:StationEntry.apronY(a,b,hub)??StationEntry.street,dir:0,u:0,v:0};
    if(hub.branch){
      session.active.entry=hub;
      rememberLanding();
    }
    signal(hub,cab.ground);
    return true;
  }
  function enter(st){return stepInside(st,rat,true);}
  function terminalOpen(v){
    return !!levels.get(TIDE_SITE.terminal.station)?.terminalLink && TIDE_STATION_LINK.open(v);
  }
  function fromTerminal(v,r){
    if(session.active || r!==rat || r.deck || G.inBuilding || G.floor!==0 || !Number.isFinite(v) || !terminalOpen(v))return false;
    const st=levels.get(TIDE_SITE.terminal.station),link=st.terminalLink;
    const [x,z]=TIDE_SITE.local(r.x/TILE,r.y/TILE);
    if(!(Math.abs(x-TIDE_SITE.terminal.w)<=1 && Math.abs(z-v)<=.35))return false;
    const u=v-link.centre,w=clamp(link.start-x,link.end-.31,link.end);
    session.active={mode:'platform',st,line:lineOf(st),level:hubFloor(hubOf(st),st.id),
      dir:1,u,v:w,preferred:st.lineId,grace:session.time+.25};
    session.previousView=null;
    place(pos(st,u,w,platformY));
    return true;
  }
  // The indoor solver uses a different coordinate frame. Release the rail
  // owner only at the actual doorway and keep this platform if entry fails.
  function toTerminal(s,u){
    const link=s.st.terminalLink,v=link.centre+u;
    if(!terminalOpen(v))return false;
    place(pos(s.st,u,link.end,platformY));
    session.active=null;
    if(!TIDE_AIRPORT.fromPlatform(v,rat)){session.active=s;return false;}
    session.previousView=null;session.reentry=session.time+.18;session.nearPerson=null;
    return true;
  }
  // 北翼站厅与商场 3F 共用一整层。跨过共有边界时接续室内控制，保留移动方向和实际落点。
  const inConcourse=s=>!!session.marina && s.mode==='lobby' && s.st===session.marina.hub && s.level===session.marina.level;
  function marinaBridgeOpen(){return !!session.marina?.open();}
  function previewMarina(visible){
    if(visible===session.marinaPreview)return;
    session.marinaPreview=visible;
    TIDE_MARINA.previewBridge(visible);
  }
  // 室内交回共用梯厅时，沿用电梯到层的站点、线路和朝向，不另建移动状态。
  function resumeLanding(st,level,x,z,y){
    if(session.active || G.inBuilding || G.floor!==0 || rat.deck)return false;
    const {a,b}=CITY3D.entryLocal(hubOf(st),x,z);
    session.active={st,a,b,dir:0,u:0,v:0};
    reachLevel(session.active,level);
    place({x,z,y});
    rememberLanding();
    return true;
  }
  function rememberLanding(){
    // 下一帧的普通跟拍会先运行，交接前保留玩家实际看到的机位。
    const cam=C3.camera;
    session.previousView=cam?{pos:cam.position.clone(),q:cam.quaternion.clone(),time:0}:null;
    session.nearPerson=null;
  }
  function leaveLanding(s,x,z,y,enterRoom){
    place({x,z,y});
    session.active=null;
    if(!enterRoom(x,z)){session.active=s;return false;}
    session.reentry=session.time+.18;session.nearPerson=null;
    return true;
  }
  function marinaBridge(x,z){
    if(!marinaBridgeOpen() || !Number.isFinite(x+z) ||
        Math.abs(x-session.marina.x)>session.marina.clear || Math.abs(z-session.marina.z)>.76)return false;
    z=Math.min(z,session.marina.z-.005);
    return resumeLanding(session.marina.hub,session.marina.level,x,z,session.marina.height(z));
  }
  function toMarina(s,x,z){
    return marinaBridgeOpen() && leaveLanding(s,x,z,session.marina.height(z),TIDE_MARINA.enterBridge);
  }
  function wanxinliBridge(id,x,z){
    const gate=StationEntry.wanxinliGate(id,x,z),st=levels.get(id);
    if(!gate || !st || st._ruined || hubRuined(hubOf(st)))return false;
    const inset=Math.max(0,.01+gate.distance(x,z));
    x-=gate.nx*inset;z-=gate.nz*inset;
    if(!resumeLanding(st,hubFloor(hubOf(st),id),x,z,st.hallHeight))return false;
    if(gate.hall)intoHall(session.active,x,z);
    return true;
  }
  function jinghuBridge(x,z){
    if(!Number.isFinite(x+z)||!jinghuOpen(z)||session.active||G.inBuilding||G.floor||rat.deck||
       Math.abs(x-venue.x)>.64||z<venue.z0||z>venue.z1)return false;
    const st=hubs.get(stadium.hubId),level=hubFloor(stadium,'stadium');
    const {a,b}=CITY3D.entryLocal(stadium,Math.max(venue.x+.005,Math.min(x,venue.x+.035)),z);
    const s=session.active={st,entry:stadium,a,b,dir:0,u:0,v:0};
    reachLevel(s,level);place({...CITY3D.entryPoint(stadium,a,b),y:s.y});
    signal(stadium,level);rememberLanding();
    return true;
  }
  // 东厅相机越过闸外门槛后，沿用站口的轿门开度与梯前实墙。
  // 没有穿过净开口的射线仍由室内碰撞全程处理。
  function jinghuLens(from,to,pad){
    const dx=to.x-from.x,dz=to.z-from.z;
    if(!stadium||dx<=.0001||from.x>venue.x+.35||to.x<venue.x-pad)return null;
    const start=clamp((venue.x-from.x)/dx,0,1),z=from.z+dz*start;
    const margin=Math.min(z-venue.z0,venue.z1-z)-pad;
    if(margin<=0||!jinghuOpen(z))return null;
    const level=hubFloor(stadium,'stadium'),s={entry:stadium,level};
    const y=stadium.accessLevels[level].y,step=.045/Math.hypot(dx,dz);
    const end=start+(1-start)*CityMath.smooth01(margin/.34);
    for(let t=start;t<end;){
      const next=Math.min(end,t+step);
      const {a,b}=CITY3D.entryLocal(stadium,from.x+dx*next,from.z+dz*next);
      const h=from.y+(to.y-from.y)*next-y;
      if(!inVestibule(s,a,b,true)||h>2.24-pad||b>StationEntry.bottom-pad)return t;
      t=next;
    }
    return end;
  }
  function toStadium(s,x,z){
    if(!jinghuOpen(z)||z<venue.z0||z>venue.z1)return false;
    // 同帧的东厅检查以 x>=门线为回站条件，恰好踩线也只交接一次。
    x=Math.min(x,venue.x-.001);
    const px=rat.x,pz=rat.y;
    if(leaveLanding(s,x,z,s.y,()=>{
      if(!CITYGAME.enterBuilding(venue.id,venue.level,{passage:true}))return false;
      rat.x=x*TILE;rat.y=z*TILE;
      return true;
    }))return true;
    rat.x=px;rat.y=pz;
    return false;
  }
  function intoBranch(s,entry,x,z){
    if(!isOpen(entry))return false;
    const {a,b}=CITY3D.entryLocal(entry,x,z);
    s.entry=entry;s.level=0;
    lobby(s,a,b);place({x,z,y:s.st.hallHeight});
    return true;
  }
  // 站厅直接接同高的商场。穿过开口才交接，失败时保留原支撑面和脚点。
  function walkWanxinli(s,x,z,dx,dz){
    const id=s.st.id,gate=StationEntry.wanxinliGate(id,x,z,dx,dz);
    if(!gate || gate.distance(x,z)<0 || !dx&&!dz)return false;
    if(s.st._ruined||hubRuined(hubOf(s.st)))return true;
    const inset=Math.max(0,.01-gate.distance(x,z)),px=rat.x,pz=rat.y;
    if(!leaveLanding(s,x+inset*gate.nx,z+inset*gate.nz,s.y,(u,v)=>WANXINLI.enter(id,u,v))){
      rat.x=px;rat.y=pz;
    }
    return true;
  }
  function nearby(r){
    if(session.active || r.bayTunnel || G.inBuilding&&!bayLobby() || G.floor!==0 || r.deck)return [];
    return entries.filter(st=>(!G.inBuilding||st.id==='central')&&isOpen(st) && Math.hypot(st.entrance.x+.5-r.x/TILE,st.entrance.y+.5-r.y/TILE)<6)
      .map(st=>({kind:'station',ref:st,x:(st.entrance.x+.5)*TILE,y:(st.entrance.y+.5)*TILE,r:46,label:st.name}));
  }
  function interior(s){return Math.abs(s.a)<.91 && Math.abs(s.b)<1.08;}
  // Independent paid-side connector. Never add retail floors to the shared
  // street lift, whose cabin and stairwell remain owned by StationEntry.
  const bayLandings=[
    ['central-b','platform','B4','中央线站台'],['central-b','hall','B3','中央线站厅'],
    ['central','platform','4F','海湾线站台'],['central','hall','5F','海湾线站厅']
  ];
  function buildBayCab(env){
    const red=levels.get('central'),blue=levels.get('central-b');
    if(!red||!blue)return;
    // Project the physical crossing onto each line. Local +a points west on
    // every floor, even though the underground tracks run north/south.
    const shaft={x:blue.x,z:red.z};
    for(const st of [red,blue]){
      let u=0;
      for(let i=0;i<4;i++){
        const q=pos(st,u,0,0);
        u+=(shaft.x-q.x)*q.dx+(shaft.z-q.z)*q.dz;
      }
      st.bayU=u;
    }
    const stops=bayLandings.map(([id,mode,badge,label])=>{
      const st=levels.get(id);
      return {id,st,mode,badge,label,y:mode==='hall'?st.hallHeight:pos(st,st.bayU,0,platformY).y};
    });
    const hub={id:'central-transfer',shaft,facing:{x:-1,z:0},stairSide:1};
    session.bayCab=StationEntryModel.cabin(hub,env,1,stops,[1,1,1,1]);
    session.bayCab.reset();
  }
  function bayLevel(s){
    return session.bayCab.levels.findIndex(l=>l.st===s.st&&l.mode===(s.bayOrigin||s.mode));
  }
  function bayInside(s){
    if(!s.st.island||!(s.bayOrigin||s.mode==='hall'||s.mode==='platform'))return false;
    const {a,b}=CITY3D.entryLocal(session.bayCab.hub,rat.x/TILE,rat.y/TILE);
    return Math.abs(a)<.89&&Math.abs(b)<1.04;
  }
  // Only change movement ownership as the player's feet cross a shared sill.
  // All positions remain in city metres, including intermediate stair heights.
  function enterBayPassage(r,dt){
    const lv=G.inBuilding.level;
    if((lv!==0&&lv!==6)||r.vy>=0||CITYGAME.onStairs()||G.inBuilding.riding)return false;
    const st=levels.get(lv?'central':'central-b');
    if(!st||st._ruined)return false;
    const gate=StationEntry.bayDoor(st.id),x=r.x/TILE,z=r.y/TILE;
    if(z<gate.z-.12||z+r.vy*dt/TILE>gate.z||gate.margin(x,z)<HERO3.active.body.waist)return false;
    if(!CITYGAME.leaveBuilding({curb:true}))return false;
    session.active={st,dir:1,line:lineOf(st),preferred:st.lineId,level:hubFloor(hubOf(st),st.id),grace:session.time+.3};
    intoHall(session.active,x,z);
    if(!lv)session.active.y=-7.2;
    rememberLanding();
    return true;
  }
  function leaveBayPassage(s,x,z){
    if(CITYBREACH.ruined('xinwancheng'))return false;
    const level=s.st.underground?0:6;
    return leaveLanding(s,x,z,newBayFrame.heights[level],()=>CITYGAME.enterBuilding('xinwancheng',level,{passage:true}));
  }
  function walkBayPassage(s,dx,dz){
    const st=s.st,blue=st.underground,d=newBayMarketSteps;
    const {x:centre,z:sill,half}=StationEntry.bayDoor(st.id);
    const seam=blue?st.z+st.hallRight:st.z+7.69;
    const x=rat.x/TILE+dx,z=rat.y/TILE+dz;
    if(z<seam-.56||Math.abs(rat.x/TILE-centre)>half)return false;
    const clear=half-HERO3.active.body.waist-(blue?.09:.02);
    if(z<seam&&Math.abs(x-centre)>clear)return false;
    const a=clamp(x,centre-clear,centre+clear);
    if(z>=sill&&dz>0&&leaveBayPassage(s,a,z))return true;
    const b=Math.min(z,sill);
    intoHall(s,a,b);
    if(blue)s.y+=(-7.2-st.hallHeight)*clamp(1+(b-d.top)/d.run,0,1);
    place({x:a,y:s.y,z:b});
    return true;
  }
  function newBayTimes(){
    return ['central','central-b'].map(id=>departure(levels.get(id),1)?.label||'暂停服务').join('  /  ');
  }
  function bayTarget(s){
    if(!s.st.island||!['platform','hall'].includes(s.mode))return null;
    const i=bayLevel(s),{a,b}=CITY3D.entryLocal(session.bayCab.hub,rat.x/TILE,rat.y/TILE);
    const open=ready(session.bayCab,i),inside=bayInside(s);
    if(open ? !inside : a<1.2||a>2.83||Math.abs(b)>1.49)return null;
    const p=CITY3D.entryPoint(session.bayCab.hub,inside ? .4 : 1.53,inside ? .89 : -1.21);
    p.y=s.y;
    return {i,p,label:inside?'电梯选层':session.bayCab.phase==='open'?'呼叫换乘直梯':'换乘直梯运行中'};
  }
  function useBay(s,point){
    if(!ready(session.bayCab,point.i)){
      if(session.bayCab.go(point.i))UI3.toast('已呼叫换乘直梯 · 请在门外等候');
      else UI3.toast('换乘直梯正在运行');
      return;
    }
    if(!bayInside(s))return;
    const options=[];
    bayLandings.forEach(([id,mode,badge,label],key)=>{
      const st=levels.get(id);
      if(!st||st._ruined||st===s.st&&mode===s.mode)return;
      options.push({key,st,mode,badge,label});
    });
    if(!options.length)return;
    PlayInput.clear(true);stopMoving();
    s.bayOrigin=s.mode;s.mode='choose';s.options=options;s.index=0;

  }
  function requestLift(s){
    const hub=entryHub(s),cab=cabins.get(hub.id);
    if(!cab.levels[s.level].id)return;
    if(!ready(cab,s.level)){signal(hub,s.level);return;}
    if(!interior(s))return;
    const options=[];
    const owner=hubOf(s.st);
    for(const id of hub.lines){
      const to=levelFor(owner,id),line=lines.get(id);
      if(!to || to._ruined || to.id===cab.levels[s.level].id)continue;
      const platform=to.platforms.length>1?number(service(to,1)?.line===line?1:-1)+' 站台 · ':'';
      options.push({line,to,key:line.number,label:line.name+'  ·  '+platform+floorName(to)});
    }
    if(hub===session.marina?.hub && s.level!==session.marina.level && session.marina.open()){
      options.push({key:5,to:cab.levels[session.marina.level],line:null,label:'帆影汇 3F · 餐饮商场'});
    }
    if(hub===stadium&&!cab.levels[s.level].venue&&jinghuOpen()){
      options.push({key:5,to:cab.levels.at(-1),line:null,badge:'3F',label:'体育场 · 观众环廊'});
    }
    if(s.level!==cab.ground)options.push({key:0,to:null,line:null,badge:hub.id==='marina'||hub.branch?'1F':'出',
      label:hub.branch?hub.label+' · 街面':hub.id==='marina'?'1F 商场 · 轮渡':'街面出口'});
    if(!options.length)return;
    PlayInput.clear(true);
    s.options=options;s.index=0;s.mode='choose';stopMoving();
    if(options.length===1)choose(options[0].key);

  }
  function choose(key){
    const s=session.active;
    if(!s||s.mode!=='choose')return;
    if(key===-1){s.mode=s.bayOrigin||'lobby';delete s.bayOrigin;return;}
    if(s.bayOrigin){
      const dest=s.options.find(o=>o.key===key);
      if(!dest)return;
      if(dest.st._ruined||!bayInside(s)||!session.bayCab.go(key)){
        s.mode=s.bayOrigin;delete s.bayOrigin;
      }else{
        s.mode='lift';stopMoving();sfx.click();
        UI3.toast('换乘直梯  ·  前往 '+dest.badge+' '+dest.label);
      }
      return;
    }
    const opt=s.options.find(o=>o.key===key);
    if(!opt)return;
    const hub=entryHub(s),cab=cabins.get(hub.id),goal=opt.to?hubFloor(hub,opt.to.id):cab.ground;
    if(opt.to?.venue&&!jinghuOpen()){s.mode='lobby';return;}
    if(!interior(s)||!cab.go(goal))return;
    s.mode='lift';s.to=opt.to;s.line=opt.line;
    stopMoving();
  }
  function keydown(c){
    const s=session.active;
    if(s?.scenic && !G3.paused && !CITYUI.isOpen() && !G.over && c==='Escape'){
      s.scenic=null;sfx.click();return true;
    }
    if(!s || s.mode!=='choose' || G3.paused || CITYUI.isOpen()||G.over)return false;
    const up=c==='KeyW'||c==='ArrowUp';
    if(up||c==='KeyS'||c==='ArrowDown'){
      s.index=(s.index+(up?-1:1)+s.options.length)%s.options.length;

    }else if(c==='Escape')choose(-1);
    else if((c==='KeyE'||c==='Enter'))choose(s.options[s.index].key);
    return true;
  }
  function reachLevel(s,i){
    const hub=entryHub(s),level=hub.accessLevels[i];
    s.level=i;s.y=level.y;s.mode='lobby';s.st=levels.get(level.id)||hubOf(s.st);
    if(level.marina||level.venue){s.preferred=null;s.line=null;return;}
    if(level.id){
      s.preferred=s.line && levelFor(hubOf(s.st),s.line.id)===s.st?s.line.id:s.st.lineId;
      s.line=level.id==='street'?null:lines.get(s.preferred);
    }
  }
  function intoHall(s,x,z){
    const st=s.st,{u,v}=StationEntry.hallLocal(st,lineOf(st),x,z);
    s.u=u;s.v=v;
    s.y=st.hallHeight;s.mode='hall';
  }
  // 站口与站厅同一世界坐标。这里的开口就是轿门、转角平台和连廊边界。
  function inVestibule(s,a,b,camera=false,i=s.level){
    const hub=entryHub(s),cab=cabins.get(hub.id),l=cab.levels[i];
    // 轿内地板始终可走，门洞是否连通取决于停靠层和开度。
    const onboard=s.mode==='lift'||s.mode==='choose';
    if(onboard||l.id&&cab.level===i){
      const out=a*cab.faces[i];
      if(camera){
        if(Math.abs(a)<=1.12&&Math.abs(b)<=1.11)return true;
        if(out>.95&&out<(hub.branch?1.61:1.98)&&Math.abs(b)<cab.open*.997-.12)return true;
      }else{
        if(Math.abs(a)<=1.02&&Math.abs(b)<=1.02&&(onboard||ready(cab,i)))return true;
        if(onboard)return false;
        if(ready(cab,i)&&Math.abs(b)<.84&&out>.95&&out<(hub.branch?2.12:1.98))return true;
      }
    }
    if(hub.branch){
      const out=i===0?hub.face*a:a;
      if(b>=1.63&&b<=StationEntry.bottom+.001&&Math.abs(a)<1.31)return true;
      if(!l.id)return false;
      if(i===0&&out>1.57&&out<4.02&&b>=-1.41&&b<=3.04)return true;
      if(i===cab.ground&&a>=1.59)return true;
      if(l.venue&&a>=1.59&&a<=1.66&&b>=-.99&&b<=2.71)return true;
      return out>=1.15&&out<=1.67&&b>1.63&&b<2.83;
    }
    if(i===cab.ground && a>=1.72)return true;
    if(i===cab.ground&&hub.id==='central'&&b>1.64&&b<2.87&&a>=1.21)return true;
    const link=l.id && i!==cab.ground && !l.marina ? StationEntry.layout(CITY3D,levels.get(l.id)||s.st) : null;
    const out=a*(link?.face??1);
    if(b>=1.63 && b<=StationEntry.bottom+.001 && Math.abs(a)<1.31)return true;
    if(!l.id)return false;
    if(i===cab.ground)return b>=1.65 && b<2.83 && a>1.21;
    if(l.marina)return a>1.2 && a<2.36 && b>=1.66 && b<2.78 || session.marina.inside(a,b);
    if(hub.id==='west'){
      const {x,z}=CITY3D.entryPoint(hub,a,b);
      const gate=StationEntry.wanxinliGate(l.id,x,z);
      if(gate&&!gate.hall)return true;
      // 两处内角与站厅楼板重叠，允许从两种方向斜穿交界。
      if(l.id==='west-g'&&a>=.9&&a<=1.35&&b<=-1.88&&b>=-2.85)return true;
      if(l.id==='west'&&z>=StationEntry.wanxinli.redWest.z0-.35&&z<StationEntry.wanxinli.redWest.z1+.15&&
         b>=.85&&b<=1.32)return true;
    }
    if(out>=1.17 && out<=2.99 && b>=1.66 && b<2.78)return true;
    if(out>=1.67 && out<=2.99 && b>=(link.axial?-1.06:-2.84) && b<2.78)return true;
    if(s.st.id==='central-b'&&a>=-2.99&&a<=1.17&&b>=-3.26&&b<=-1.62)return true;
    if(!link.axial && b<=-1.65 && b>=-2.85 && a>=-2.71 && a<1.10)return true;
    return link.bridge(a,b);
  }
  function entryMove(s,dx,dz){
    const hub=entryHub(s),cab=cabins.get(hub.id),f=hub.facing,{bottom,turn,outer}=StationEntry;
    const da=dx*f.x+dz*f.z,db=(dz*f.x-dx*f.z)*hub.stairSide;
    let a=s.a+da,b=s.b+db;
    if(s.mode==='lobby'||s.mode==='lift'){
      const street=s.level===cab.ground;
      if(hub.branch&&s.level===0&&s.mode==='lobby'){
        const p=CITY3D.entryPoint(hub,a,b),q=hub.space.clip(p.x,p.z,rat.ang);
        ({a,b}=CITY3D.entryLocal(hub,q.x,q.z));
        if(Math.abs(a)>4.02||b< -1.41||b>bottom||Math.abs(s.a)>4.02||s.b< -1.41||s.b>bottom){
          const gate=StationEntry.jinghu[hub.branch];
          const [x,z]=hub.route[0];
          if(Math.hypot(q.x-x,q.z-z)<gate.half+.6){
            const {u,v}=StationEntry.hallLocal(s.st,lineOf(s.st),q.x,q.z);
            if(hub===stadium?u>=gate.at:v>=gate.at){
              delete s.entry;
              intoHall(s,q.x,q.z);
              place({x:q.x,y:s.y,z:q.z});
              return;
            }
          }
          if(hub.face*a>1.43||Math.abs(a)>4.02||b< -1.41||b>bottom&&Math.abs(a)>1.31){
            s.a=a;s.b=b;place({x:q.x,y:s.y,z:q.z});return;
          }
        }
      }
      if(cab.levels[s.level].venue&&a>=1.66&&da>0){
        const p=CITY3D.entryPoint(hub,a,b);
        if(toStadium(s,p.x,p.z))return;
        a=1.655;
      }
      // 交接帧仍在站内坐标，使用和街面同一组柱脚、墙角、坐凳及其破坏状态。
      if(street&&hub._frontSpace&&a>1.1){
        const angle=(rat.ang-Math.atan2(f.z,f.x))*hub.stairSide;
        const q=hub._frontSpace.clip(a,b,angle);
        a=q.x;b=q.z;
      }
      if(street&&hub.id==='central'){
        // The exit used to drop the centre inside a post or the return
        // wall before the indoor collision solver had taken the body back.
        const limit=CONTACT3.mouse.reach+.13;
        for(const post of [-1.86,3.48]){
          const x=a-4.18,z=b-post,d=Math.hypot(x,z);
          if(d<limit&&d>.0001){a+=x*(limit-d)/d;b+=z*(limit-d)/d;}
        }
        if(a<1.53+CONTACT3.mouse.reach&&s.a>=1.72&&(b< -1.24||b>2.82)){
          if(da<0&&s.b>=-1.24&&s.b<=2.82)b=s.b;
          else if(db>0&&b>2.82||db<0&&b< -1.24)b=clamp(b,-1.24,2.82);
        }
      }
      const leaveFront=hub.branch?a>streetEdge(hub)&&da>0:a>apronEdge(hub)||hub.id!=='central'&&a>3.48&&da>0;
      if(street && a>=1.73 && (leaveFront || b< -1.44 || b>3.16)){
        const p=CITY3D.entryPoint(hub,a,b);
        rat.x=p.x*TILE;rat.y=p.z*TILE;
        session.active=null;session.reentry=session.time+.18;
        if(hub.id==='central'&&p.z>203&&!CITYBREACH.ruined('xinwancheng'))
          CITYGAME.enterBuilding('xinwancheng',2,{passage:true});
        return;
      }
      const step=Math.sign(a),next=s.level+step;
      if(b>bottom && s.b<=bottom && Math.abs(a)>.22 && Math.abs(a)<1.27 &&
          cab.levels[next] && db>0 && s.b>2.55){
        s.mode='flight';s.first=step;s.other=next;
      }else{
        if(!inVestibule(s,a,b)){
          if(inVestibule(s,a,s.b))b=s.b;
          else if(inVestibule(s,s.a,b))a=s.a;
          else{a=s.a;b=s.b;}
        }
        if(inConcourse(s)){
          const p=CITY3D.entryPoint(hub,a,b);
          const q=session.marina.space.clip(p.x,p.z,rat.ang);
          if(q.z>=session.marina.z && Math.abs(q.x-session.marina.x)<=session.marina.clear && dz>0){
            if(toMarina(s,q.x,q.z))return;
            q.z=session.marina.z-.29;
          }
          const t=CITY3D.entryLocal(hub,q.x,q.z);
          if(inVestibule(s,t.a,t.b)){a=t.a;b=t.b;}
          s.y=session.marina.height(CITY3D.entryPoint(hub,a,b).z);
        }else if(s.mode==='lobby'&&!street && cab.levels[s.level].id&&!hub.branch){
          if(hub.id==='west'){
            const {x,z}=CITY3D.entryPoint(hub,a,b),id=s.st.id;
            if(walkWanxinli(s,x,z,dx,dz))return;
            if(id==='west-g'&&a>=1.07&&b<=-1.88 ||
               id==='west'&&z>=StationEntry.wanxinli.redNorth.z&&b>=.85){
              intoHall(s,x,z);
              place({x,z,y:s.y});
              return;
            }
          }
          const link=StationEntry.layout(CITY3D,s.st);
          if(link.bridge(a,b,true)){
            const p=CITY3D.entryPoint(hub,a,b);
            intoHall(s,p.x,p.z);
          }
        }
        if(s.mode==='lobby' && Math.abs(b)<1 && Math.abs(a)<2.29 && cab.levels[s.level].id && !ready(cab,s.level))
          signal(hub,s.level);
      }
    }
    if(s.mode==='flight'){
      a=clamp(a,-1.23,1.23);b=Math.min(b,outer-.28);
      // 先进入转角平台才能横穿，不能穿过中间扶手或在两跑之间上下串层。
      if(b<turn+.24){
        if(Math.abs(a)<.24 && s.b>=turn+.24)b=turn+.24;
        else if(s.b<turn+.24 && Math.sign(s.a)*a<.24)a=Math.sign(s.a)*.24;
      }
      const k=clamp((b-bottom)/(turn-bottom),0,1);
      const first=Math.sign(a)===s.first;
      const y0=cab.levels[s.level].y,y1=cab.levels[s.other].y;
      const from=first?y0:y1,to=first?y1:y0;
      s.y=StationEntry.footY(from,to,b);
      // 脚踩实踏面，镜头沿同一跑的坡线跟随，避免每跨一级都抖动。
      s.grade=(to-from)*.5/(turn-bottom);
      s.plane=from+(to-from)*.5*k;
      if(b<=bottom)reachLevel(s,first?s.level:s.other);
    }
    if(s.level===cab.ground&&s.mode==='lobby'){
      const apron=StationEntry.apronY(a,b,hub);
      const edge=StationEntry.apron.front;
      s.y=apron??(hub.id==='central'&&a>edge ?
        StationEntry.street-.092*clamp((a-edge)/(apronEdge(hub)-edge),0,1):StationEntry.street);
    }
    s.a=a;s.b=b;
    const p=CITY3D.entryPoint(hub,a,b);
    place({...p,y:s.y});
  }
  return {
    entries,entryHub,jinghuOpen,jinghuBridge,jinghuLens,intoBranch,musicWall,streetEdge,
    hubFloor,lobby,ready,liftAt,signal,bayLobby,stepInside,enter,terminalOpen,fromTerminal,toTerminal,inConcourse,
    marinaBridgeOpen,previewMarina,marinaBridge,wanxinliBridge,walkWanxinli,nearby,interior,buildBayCab,bayInside,enterBayPassage,
    walkBayPassage,newBayTimes,bayTarget,useBay,requestLift,choose,keydown,reachLevel,inVestibule,
    entryMove
  };
}
