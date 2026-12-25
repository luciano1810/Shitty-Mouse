// 站厅与城区间的交接。地铁口、机场、帆影汇和新湾城保留各自的通行条件。
function stationAccess({session,cabins,service,number,pos,place,stopMoving,hubRuined,floorName,departure}){
  const {platformY}=RailSection.station;
  const {hubs,lines,levels,hubOf,lineOf,levelFor}=CITY3D.stationIndex;
  const hubFloor=(hub,id)=>hub.accessLevels.findIndex(v=>v.id===id);
  const lobby=(s,a,b)=>{s.a=a;s.b=b;s.mode='lobby';};
  const ready=(cab,i)=>cab.level===i && cab.phase==='open';
  function liftAt(s){
    if(s.bayOrigin||bayInside(s))return session.bayCab;
    if(s.mode==='lift' || s.mode==='choose' || s.mode==='lobby' && interior(s)){
      return cabins.get(hubOf(s.st).id);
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
  const apronEdge=hub=>hub.id==='central'?4.52+CONTACT3.mouse.reach+.1:4.52;
  function stepInside(hub,r,called=false){
    if(session.active || !hub || !hubs.has(hub.id) || hubRuined(hub) || r.bayTunnel ||
       G.inBuilding&&!(hub.id==='central'&&bayLobby()) || G.floor!==0 || r.deck)return false;
    const {a,b}=CITY3D.entryLocal(hub,r.x/TILE,r.y/TILE),cab=cabins.get(hub.id);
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
    session.active={mode:'lobby',st:hub,a,b,level:cab.ground,y:.13,dir:0,u:0,v:0};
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
  function marinaBridge(x,z){
    if(session.active || G.inBuilding || G.floor!==0 || rat.deck || !marinaBridgeOpen() ||
        !Number.isFinite(x+z) || Math.abs(x-session.marina.x)>session.marina.clear || Math.abs(z-session.marina.z)>.76)return false;
    const st=session.marina.hub;
    z=Math.min(z,session.marina.z-.005);
    const {a,b}=CITY3D.entryLocal(st,x,z);
    session.active={mode:'lobby',st,a,b,level:session.marina.level,y:session.marina.height(z),dir:0,u:0,v:0};
    place({x,z,y:session.active.y});
    session.previousView=null;session.nearPerson=null;
    return true;
  }
  function toMarina(s,x,z){
    if(!marinaBridgeOpen())return false;
    place({x,z,y:session.marina.height(z)});
    session.active=null;
    if(!TIDE_MARINA.enterBridge(x,z)){session.active=s;return false;}
    session.reentry=session.time+.18;session.nearPerson=null;
    return true;
  }
  function nearby(r){
    if(session.active || r.bayTunnel || G.inBuilding&&!bayLobby() || G.floor!==0 || r.deck)return [];
    return [...hubs.values()].filter(st=>(!G.inBuilding||st.id==='central')&&!hubRuined(st) && Math.hypot(st.entrance.x+.5-r.x/TILE,st.entrance.y+.5-r.y/TILE)<6)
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
    const d=newBayMarketSteps,x=r.x/TILE,z=r.y/TILE;
    const sill=lv?224.42:d.top;
    if(z<sill-.12||z+r.vy*dt/TILE>sill||Math.abs(x-(lv?newBayTree.x:d.x))>(lv?1.68:d.half)-HERO3.active.body.waist)return false;
    if(!CITYGAME.leaveBuilding({curb:true}))return false;
    session.active={st,dir:1,line:lineOf(st),preferred:st.lineId,level:hubFloor(hubOf(st),st.id),grace:session.time+.3};
    intoHall(session.active,x,z);
    if(!lv)session.active.y=-7.2;
    session.previousView=null;session.nearPerson=null;
    return true;
  }
  function leaveBayPassage(s,x,z){
    if(CITYBREACH.ruined('xinwancheng'))return false;
    session.active=null;
    if(!CITYGAME.enterBuilding('xinwancheng',s.st.underground?0:6,{passage:true})){
      session.active=s;return false;
    }
    rat.x=x*TILE;rat.y=z*TILE;
    session.previousView=null;session.nearPerson=null;session.reentry=session.time+.18;
    return true;
  }
  function walkBayPassage(s,dx,dz){
    const st=s.st,blue=st.underground,d=newBayMarketSteps;
    const centre=blue?d.x:newBayTree.x,half=blue?d.half:1.75;
    const seam=blue?st.z+st.hallRight:st.z+7.69;
    const sill=blue?d.top:224.42;
    const x=rat.x/TILE+dx,z=rat.y/TILE+dz;
    if(z<seam-.56||Math.abs(rat.x/TILE-centre)>half)return false;
    const clear=half-HERO3.active.body.waist-.09;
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
    const hub=hubOf(s.st),cab=cabins.get(hub.id);
    if(!cab.levels[s.level].id)return;
    if(!ready(cab,s.level)){signal(hub,s.level);return;}
    if(!interior(s))return;
    const options=[];
    for(const id of hub.lines){
      const to=levelFor(hub,id),line=lines.get(id);
      if(!to || to._ruined || to.id===cab.levels[s.level].id)continue;
      const platform=to.platforms.length>1?number(service(to,1)?.line===line?1:-1)+' 站台 · ':'';
      options.push({line,to,key:line.number,label:line.name+'  ·  '+platform+floorName(to)});
    }
    if(hub===session.marina?.hub && s.level!==session.marina.level && session.marina.open()){
      options.push({key:5,to:cab.levels[session.marina.level],line:null,label:'帆影汇 3F · 餐饮商场'});
    }
    if(s.level!==cab.ground)options.push({key:0,to:null,line:null,badge:hub.id==='marina'?'1F':'出',
      label:hub.id==='marina'?'1F 商场 · 轮渡':'街面出口'});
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
    const hub=hubOf(s.st),cab=cabins.get(hub.id),goal=opt.to?hubFloor(hub,opt.to.id):cab.ground;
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
    const hub=hubOf(s.st),level=hub.accessLevels[i];
    s.level=i;s.y=level.y;s.mode='lobby';s.st=levels.get(level.id)||hub;
    if(level.marina){s.preferred=null;s.line=null;return;}
    if(level.id){
      s.preferred=s.line && levelFor(hub,s.line.id)===s.st?s.line.id:s.st.lineId;
      s.line=level.id==='street'?null:lines.get(s.preferred);
    }
  }
  function intoHall(s,x,z){
    const st=s.st,l=lineOf(st);
    let u=st.exitU;
    for(let i=0;i<3;i++){
      const p=l.at(st.s+u);
      u+=(x-p.x)*p.dx+(z-p.z)*p.dz;
    }
    const p=l.at(st.s+u);
    s.u=u;s.v=(z-p.z)*p.dx-(x-p.x)*p.dz;
    s.y=st.hallHeight;s.mode='hall';
  }
  // 站口与站厅同一世界坐标。这里的开口就是轿门、转角平台和连廊边界。
  function inVestibule(s,a,b){
    const hub=hubOf(s.st),cab=cabins.get(hub.id),i=s.level,l=cab.levels[i];
    if(i===cab.ground && a>=1.72)return true;
    if(i===cab.ground&&hub.id==='central'&&b>1.64&&b<2.87&&a>=1.21)return true;
    const link=l.id && i!==cab.ground && !l.marina ? StationEntry.layout(CITY3D,s.st) : null;
    const out=a*(link?.face??1);
    if(l.id && ready(cab,i)){
      if(Math.abs(a)<=1.02 && Math.abs(b)<=1.02)return true;
      if(Math.abs(b)<.84 && out<=1.98 && out>.95)return true;
    }
    if(b>=1.63 && b<=StationEntry.bottom+.001 && Math.abs(a)<1.31)return true;
    if(!l.id)return false;
    if(i===cab.ground)return b>=1.65 && b<2.83 && a>1.21;
    if(l.marina)return a>1.2 && a<2.36 && b>=1.66 && b<2.78 || session.marina.inside(a,b);
    if(out>=1.17 && out<=2.99 && b>=1.66 && b<2.78)return true;
    if(out>=1.67 && out<=2.99 && b>=(link.axial?-1.06:-2.84) && b<2.78)return true;
    if(s.st.id==='central-b'&&a>=-2.99&&a<=1.17&&b>=-3.26&&b<=-1.62)return true;
    if(!link.axial && b<=-1.65 && b>=-2.85 && a>=-2.71 && a<1.10)return true;
    return link.bridge(a,b);
  }
  function entryMove(s,dx,dz){
    const hub=hubOf(s.st),cab=cabins.get(hub.id),f=hub.facing,{bottom,turn,outer}=StationEntry;
    const da=dx*f.x+dz*f.z,db=(dz*f.x-dx*f.z)*hub.stairSide;
    let a=s.a+da,b=s.b+db;
    if(s.mode==='lobby'){
      const street=s.level===cab.ground;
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
      if(street && a>=1.73 && (a>apronEdge(hub) || hub.id!=='central' && a>3.48 && da>0 || b< -1.44 || b>3.16)){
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
        }else if(!street && cab.levels[s.level].id){
          const link=StationEntry.layout(CITY3D,s.st);
          if(link.bridge(a,b,true)){
            const p=CITY3D.entryPoint(hub,a,b);
            intoHall(s,p.x,p.z);
          }
        }
        if(Math.abs(b)<1 && Math.abs(a)<2.29 && cab.levels[s.level].id && !ready(cab,s.level))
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
    if(hub.id==='central'&&s.level===cab.ground&&s.mode==='lobby')
      s.y=.13-.092*clamp((a-4.48)/(apronEdge(hub)-4.48),0,1);
    s.a=a;s.b=b;
    const p=CITY3D.entryPoint(hub,a,b);
    place({...p,y:s.y});
  }
  return {
    hubFloor,lobby,ready,liftAt,signal,bayLobby,stepInside,enter,terminalOpen,fromTerminal,toTerminal,inConcourse,
    marinaBridgeOpen,previewMarina,marinaBridge,nearby,interior,buildBayCab,bayInside,enterBayPassage,
    walkBayPassage,newBayTimes,bayTarget,useBay,requestLift,choose,keydown,reachLevel,inVestibule,
    entryMove
  };
}
