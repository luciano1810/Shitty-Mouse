// Multi-stage regional sabotage at Baifan Nuclear Power Station.
// Driven by physical campus devices, a duty officer and real player actions.
const TIDE_DISTRICT=(()=>{
  'use strict';
  const {rooms,gate,valves,rotors,console:panel}=TIDE_SITE.plant;
  const post=[gate[0]-2.25,133.85];
  const route=[post,[gate[0],133.85],[gate[0],120],[rooms[1][0],120],[rooms[1][0],124.2]];
  const segs=[];
  let routeLen=0;
  for(let i=1;i<route.length;i++){
    const [ax,az]=route[i-1],[bx,bz]=route[i],len=Math.hypot(bx-ax,bz-az);
    segs.push({ax,az,bx,bz,len,yaw:Math.atan2(bx-ax,bz-az),start:routeLen});
    routeLen+=len;
  }
  const WALK_SPEED=5.4,NOTICE_T=.65,REPAIR_T=17,ESCAPE_T=22;
  let phase,valvesShut,valveSpin,rotorsHit,rotorAt,consoleDirty,consoleAt,overridePulled,overrideAt;
  let previous,started,escapeAt,nextAlarm,nextSpray,warnAt,guard,blocks,broken,total,completed,legacy,show,cause;
  let queue=[],falling=[],bursts=[],cursor=0,serial=0,nextSound=0,shock=0,fatal=false,yardHit=false;
  function freshGuard(){
    return {phase:'watch',x:post[0],z:post[1],yaw:.24,dist:0,speed:0,age:0,away:false,
      slipT:0,slipCd:0,fleeT:0,lookDown:.12};
  }
  function sampleRoute(d){
    const s=Math.max(0,Math.min(routeLen,d));
    for(const seg of segs){
      if(s<=seg.start+seg.len||seg===segs.at(-1)){
        const u=seg.len>0?(s-seg.start)/seg.len:0;
        return {x:seg.ax+(seg.bx-seg.ax)*u,z:seg.az+(seg.bz-seg.az)*u,yaw:seg.yaw};
      }
    }
    return {x:post[0],z:post[1],yaw:.24};
  }
  function reset(){
    for(const item of falling)restore(item);
    queue=[];falling=[];bursts=[];cursor=serial=nextSound=shock=0;
    fatal=yardHit=false;
    phase='ready';
    valvesShut=[false,false];valveSpin=[-10,-10];
    rotorsHit=[false,false];rotorAt=[-10,-10];
    consoleDirty=false;consoleAt=-10;
    overridePulled=false;overrideAt=-10;
    previous=null;started=0;escapeAt=0;nextAlarm=0;nextSpray=0;warnAt=-10;
    guard=freshGuard();
    blocks=[];broken=total=completed=0;legacy=false;show=cause=null;
  }
  const near=()=>!G.inBuilding&&!G.floor&&!G.inPipe&&!rat.deck&&TIDE_SITE.plantZone(rat.x/TILE,rat.y/TILE);
  const inRoom=(i,x,z)=>{
    const [u,v,,w,d]=rooms[i];
    return Math.abs(x-u)<w*.5&&Math.abs(z-v)<d*.5;
  };
  function hint(text,kind='info'){
    if(G.t<warnAt)return;
    warnAt=G.t+2.1;
    UI3.toast(text,kind,3.2);
  }
  function target(){
    const v=valvesShut.findIndex(done=>!done);
    if(v>=0)return [valves[v][0]-1.2,valves[v][1],'白帆核电站 · '+valves[v][2]];
    const r=rotorsHit.findIndex(done=>!done);
    if(r>=0)return [rotors[r][0]+(r?-1.8:1.8),rotors[r][1],'白帆核电站 · 汽机大厅'];
    if(phase!=='escape'&&phase!=='wave'&&phase!=='done')
      return [panel[0]+.4,panel[1]+1.2,'白帆核电站 · 值班室'];
    return [gate[0],gate[1]+3,'白帆核电站 · 南门'];
  }
  function dispatchGuard(){
    if(guard.phase==='panic')return;
    if(guard.phase==='return'){guard.phase='walk';guard.age=0;return;}
    guard.phase='notice';guard.age=0;guard.speed=0;
  }
  function nearby(){
    if(!near()||G3.catchState()||phase==='wave'||phase==='done'||BAYRAIL.active())return [];
    const rx=rat.x/TILE,rz=rat.y/TILE,out=[];
    for(let i=0;i<valves.length;i++){
      if(valvesShut[i])continue;
      const [vx,vz,name]=valves[i];
      if(Math.hypot(rx-vx,rz-vz)>4.2)continue;
      const verb=i===0?'咬断 ':'咬破 ';
      out.push({kind:'street',ref:{isle:true,plant:true,action:'valve',index:i,x:vx-.72,z:vz},
        label:verb+name,x:(vx-.72)*TILE,y:vz*TILE,r:2.35*TILE,
        anchor:{x:vx-.48,z:vz,base:.14,r:.42,h:.56}});
    }
    if(!overridePulled&&Math.hypot(rx-panel[0],rz-panel[1])<=4.2){
      const ready=guard.away&&phase==='console'&&consoleDirty;
      out.push({kind:'street',ref:{isle:true,plant:true,action:'override',x:panel[0],z:panel[1]+.68},
        label:ready?'踩下超载红钮':'低位应急红钮',x:panel[0]*TILE,y:(panel[1]+.68)*TILE,r:2.4*TILE,
        anchor:{x:panel[0],z:panel[1]+.62,base:.05,r:.34,h:.36}});
    }
    return out;
  }
  function use(ref){
    if(!ref?.plant||!near()||G3.catchState()||phase==='wave'||phase==='done'||BAYRAIL.active())return false;
    if(ref.action==='valve'){
      const i=ref.index;
      if(valvesShut[i])return false;
      const [vx,vz,name]=valves[i];
      if(Math.hypot(rat.x/TILE-vx,rat.y/TILE-vz)>2.75)return false;
      valvesShut[i]=true;valveSpin[i]=G.t;
      const now=AU.now();
      if(i===0){
        // Unit 01: chew through cooling pump power cable -> sparks + trip.
        AU.noise(now,.16,2600,.11,'highpass');
        AU.tone(now,740,180,.24,'sawtooth',.085);
        AU.noise(now+.09,.38,1500,.08,'bandpass');
        WRECK3.scatter({x:vx-.35,z:vz,y:.42,base:.05,scope:'street'},'fire',14,1.05);
        WRECK3.plume({x:vx+.2,z:vz,y:.65,base:.05,scope:'street'},'water',.9,1.05);
      }else{
        // Unit 02: bite open flexible cooling hose -> pressurized water gush.
        AU.tone(now,260,120,.18,'triangle',.09);
        AU.noise(now+.04,.62,1180,.12,'bandpass');
        WRECK3.plume({x:vx-.45,z:vz,y:.55,base:.05,scope:'street'},'water',1.35,1.65);
        nextSpray=G.t+.45;
      }
      C3.kick(.12,.14);
      const count=valvesShut.filter(Boolean).length;
      if(count>=valves.length){
        phase='turbines';
        Casebook.event('plantStep','冷却系统已失效 · 去汽机大厅糊住两组叶轮');
      }else{
        phase='cooling';
        Casebook.event('plantStep',(i===0?name+'已咬断':name+'已咬破')+'  1 / 2');
      }
      return true;
    }
    if(ref.action==='override'){
      if(overridePulled)return false;
      if(Math.hypot(rat.x/TILE-panel[0],rat.y/TILE-panel[1])>2.85)return false;
      if(!guard.away){
        hint(valvesShut.every(Boolean)?'值班员正盯着主控台 · 去汽机大厅糊住两组叶轮引开他':
          '值班员正盯着主控台 · 先去东侧咬断冷却线和冷却管，再去汽机大厅引开他','warn');
        return false;
      }
      if(phase!=='console'){
        hint('安全连锁仍在线 · 先破坏东侧冷却管线并糊住汽机叶轮','info');
        return false;
      }
      if(!consoleDirty){
        hint('主控台保护未失效 · 先对着控制台拉一坨弄短路','info');
        return false;
      }
      overridePulled=true;overrideAt=G.t;phase='escape';escapeAt=G.t;nextAlarm=G.t;
      previous=[rat.x/TILE,rat.y/TILE];
      guard.phase='panic';guard.fleeT=0;
      const now=AU.now();
      AU.tone(now,180,68,.55,'sawtooth',.14);
      AU.tone(now+.14,520,260,.36,'triangle',.11);
      AU.noise(now+.06,.34,1900,.095,'bandpass');
      sfx.warn();C3.kick(.22,.24);
      WRECK3.scatter({x:panel[0],z:panel[1]+.62,y:.28,base:.05,scope:'street'},'fire',15,1.1);
      Casebook.event('plantStep','超载红钮已踩下 · 立刻从南门逃离！');
      return true;
    }
    return false;
  }
  function drop(info={}){
    if(info.escaping||!near()||G3.catchState()||phase==='wave'||phase==='done'||phase==='escape'||BAYRAIL.active())return null;
    const rx=rat.x/TILE,rz=rat.y/TILE;
    const px=info.poo?info.poo.x/TILE:rx,pz=info.poo?info.poo.y/TILE:rz;
    const reach=(u,v,r)=>Math.hypot(rx-u,rz-v)<=r||Math.hypot(px-u,pz-v)<=r;
    // Turbine hall: jam both spinning rotors once cooling water is cut off.
    if(inRoom(1,rx,rz)||inRoom(1,px,pz)){
      if(!valvesShut.every(Boolean)){
        hint('冷却系统仍在供流 · 先去东侧咬断 01 号冷却线、咬破 02 号冷却管','info');
        return null;
      }
      const rad=(info.poo?.runny||0)>=.7?4.4:3.6;
      for(let i=0;i<rotors.length;i++){
        if(rotorsHit[i]||!reach(rotors[i][0],rotors[i][1],rad))continue;
        rotorsHit[i]=true;rotorAt[i]=G.t;
        const now=AU.now();
        AU.noise(now,.34,920,.11,'bandpass');
        AU.tone(now,.01+240,78,.32,'sawtooth',.085);
        WRECK3.plume({x:rotors[i][0],z:rotors[i][1],y:1.4,base:.05,scope:'street'},'fire',.9,1.15);
        if(rotorsHit.every(Boolean)){
          phase='console';
          dispatchGuard();
          sfx.warn();
          return '汽机告警！趁值班员去检修，潜入值班室破坏主控台';
        }
        return rotors[i][2]+'已卡住  1 / 2';
      }
      if(!rotorsHit.every(Boolean))hint('靠近汽机大厅南端的两组旋转叶轮再下手','info');
      return null;
    }
    // Control room: short-circuit the console while the duty officer is away.
    if(inRoom(0,rx,rz)||inRoom(0,px,pz)){
      if(!guard.away){
        hint(valvesShut.every(Boolean)?'值班员正盯着主控台 · 先去汽机大厅糊住两组叶轮引开他':
          '值班员正盯着主控台 · 先去东侧破坏冷却管线，再去汽机大厅引开他','warn');
        return null;
      }
      if(phase==='console'&&!consoleDirty&&(reach(panel[0],panel[1]+.5,3.8)||Math.abs(rx-gate[0])<5.8&&rz<135.4)){
        consoleDirty=true;consoleAt=G.t;
        const now=AU.now();
        AU.noise(now,.26,2400,.1,'highpass');
        AU.tone(now,680,190,.24,'sawtooth',.075);
        WRECK3.scatter({x:panel[0],z:panel[1]+.2,y:1.05,base:.05,scope:'street'},'fire',12,.95);
        return '主控台已短路 · 按 E 踩下低位超载红钮';
      }
    }
    return null;
  }
  function updateGuard(dt){
    const g=guard;
    if(phase==='wave'||phase==='done'){g.speed=0;return;}
    if(g.phase==='panic'){
      g.fleeT+=dt;
      const fx=gate[0]+22,fz=136;
      const dx=fx-g.x,dz=fz-g.z,d=Math.hypot(dx,dz);
      if(d>.4){
        const step=Math.min(d,6.4*dt);
        g.x+=dx/d*step;g.z+=dz/d*step;g.yaw=Math.atan2(dx,dz);g.speed=6.4;
      }else g.speed=0;
      g.away=true;g.lookDown=0;
      return;
    }
    if(g.phase==='watch'){
      g.x=post[0];g.z=post[1];g.dist=0;g.speed=0;g.away=false;g.lookDown=.12;
      if(near()&&!G3.catchState()){
        const rx=rat.x/TILE,rz=rat.y/TILE;
        const dx=rx-g.x,dz=rz-g.z,d=Math.hypot(dx,dz);
        if(d<5.2)g.yaw=Math.atan2(dx,dz);
        const intrude=d<1.65||(Math.abs(rx-panel[0])<2.25&&rz>131.2&&rz<134.85);
        if(intrude){
          const ux=d>.05?dx/d:.55,uz=d>.05?dz/d:.83;
          const nx=(rx+ux*.52)*TILE,ny=(rz+Math.max(.35,uz)*.52)*TILE;
          if(!isBlockedAt(nx,ny,8)){rat.x=nx;rat.y=ny;}
          rat.vx=ux*95;rat.vy=Math.max(.35,uz)*95;
          AU.tone(AU.now(),390,260,.11,'triangle',.06);
          hint(valvesShut.every(Boolean)?'值班员拦住了你 · 去汽机大厅糊住两组叶轮引开他':
            '值班员正盯着主控台 · 先去东侧破坏冷却管线，再去汽机大厅引开他','warn');
        }
      }
      return;
    }
    if(g.phase==='notice'){
      g.age+=dt;g.speed=0;g.yaw=Math.PI*.5;g.away=false;
      if(g.age>=NOTICE_T){g.phase='walk';g.age=0;}
      return;
    }
    if(g.phase==='walk'||g.phase==='return'){
      if(g.slipT>0){
        g.slipT=Math.max(0,g.slipT-dt);g.speed=0;g.lookDown=.65;
        return;
      }
      // Let the player delay the duty officer by tripping him on fresh poop.
      if(G.t>=g.slipCd&&G.poops){
        for(const p of G.poops){
          if(!p.fromRat||p.floor||p.grip<=0)continue;
          if(Math.hypot(p.x/TILE-g.x,p.y/TILE-g.z)<.88){
            p.grip=Math.max(0,p.grip-1);
            g.slipT=2.6;g.slipCd=G.t+5;g.speed=0;
            addText(g.x*TILE,g.z*TILE-26,'值班员踩滑了！','#ffe192',14);
            AU.tone(AU.now(),720,240,.16,'sine',.07);
            return;
          }
        }
      }
      const dir=g.phase==='walk'?1:-1;
      g.dist=Math.max(0,Math.min(routeLen,g.dist+dir*WALK_SPEED*dt));
      const p=sampleRoute(g.dist);
      g.x=p.x;g.z=p.z;g.yaw=dir>0?p.yaw:p.yaw+Math.PI;g.speed=WALK_SPEED;g.lookDown=.08;
      g.away=g.dist>4.2;
      if(g.phase==='return'&&!g.away&&phase==='console'&&!overridePulled){
        consoleDirty=false;
        phase='turbines';
      }
      if(g.phase==='walk'&&g.dist>=routeLen){g.phase='repair';g.age=0;g.speed=0;g.yaw=0;}
      else if(g.phase==='return'&&g.dist<=0){
        g.phase='watch';g.age=0;g.speed=0;g.away=false;
      }
      return;
    }
    if(g.phase==='repair'){
      g.age+=dt;g.speed=0;g.away=true;g.lookDown=.56;
      g.yaw=Math.sin(G.t*1.6)*.55;
      if(g.age>=REPAIR_T){
        g.phase='return';g.age=0;
        if(!overridePulled){
          rotorsHit=[false,false];
          if(near())hint('值班员修好了叶轮，正返回值班室！','warn');
        }
      }
    }
  }
  function exitGate(){
    if(!near()||G3.catchState()){previous=null;return;}
    const x=rat.x/TILE,z=rat.y/TILE,prev=previous;
    previous=[x,z];
    if(!prev)return;
    const threshold=gate[1]+1.4;
    // Intersect the player's actual movement segment with the gate.
    if(prev[1]>threshold||z<=threshold||Math.hypot(x-prev[0],z-prev[1])>3)return;
    const t=(threshold-prev[1])/(z-prev[1]);
    if(Math.abs(prev[0]+(x-prev[0])*t-gate[0])<3.95)startWave();
  }
  // One continuous front. Its clock also drives the depth shader and the
  // camera so the visible edge and the first moving facade always agree.
  const origin=[gate[0]+8,111],ignition=1.02,opening=7.1,westCut=13.38,returnAt=19.86;
  const ease=n=>n<=0?0:n>=1?1:n*n*(3-2*n);
  // Spend the most screen time in the occupied streets, cross water quickly.
  const track=[[ignition,0],[5.38,201],[7.2,553],[12.6,980],[13.88,1231],[17.94,1482],[19.32,1690]];
  function front(age){
    for(let j=1;j<track.length;j++){
      const [at,r]=track[j];
      if(age>at)continue;
      const [last,base]=track[j-1];
      return base+(r-base)*(age-last)/(at-last);
    }
    return track.at(-1)[1]+(age-track.at(-1)[0])*150;
  }
  const cues=[
    [.65,rooms[1],5,8],[ignition,origin,6,25],
    [1.22,TIDE_SITE.plant.domes[0],8,13],[1.38,TIDE_SITE.plant.towers[0],8,16],
    [1.52,TIDE_SITE.plant.domes[1],7,12],[1.68,TIDE_SITE.plant.towers[1],10,17],
    [1.83,rooms[0],3,9],[2.07,[gate[0]-26,104],2,11]
  ];
  function plot(b){
    const x=b.airport?b.cx:(b.x0+b.x1+1)*.5,z=b.airport?b.cy:(b.y0+b.y1+1)*.5;
    const w=b.w||b.x1-b.x0+1,d=b.d||b.y1-b.y0+1;
    const height=b.height||b.floorCount*3||8;
    // First contact is at the closest facade, not the middle of the lot.
    const range=Math.hypot(Math.max(0,Math.abs(x-origin[0])-w*.5),Math.max(0,Math.abs(z-origin[1])-d*.5));
    return {x,z,b,range,height,size:Math.min(19,Math.max(6,Math.sqrt(w*d)*.61+height*.13))};
  }
  function startWave(){
    const all=new Map(CITY3D.districts.map(d=>[d.id,{d,left:0,done:false}]));
    for(const b of CITY3D.allBuildings){
      const p=plot(b);
      p.block=all.get(b.district)||all.get(CITY3D.districtAt(p.x,p.z)?.id)||all.get('oldtown');
      p.block.left++;
      queue.push(p);
    }
    queue.sort((a,b)=>a.range-b.range);
    blocks=[...all.values()].filter(q=>q.left||q.d.id==='oldtown');
    total=queue.length;
    cause=Evidence.begin('cityWave','白帆核电站 · 全城连锁爆炸',null,{x:origin[0],z:origin[1]});
    Evidence.hop(cause,'咬断 01 号冷却线并咬破 02 号冷却管，卡死汽机叶轮引开值班员');
    Evidence.hop(cause,'短路值班室主控台并踩下低位超载红钮');
    phase='wave';started=G.t;
    rat.dashT=0;rat.charging=false;rat.vx=rat.vy=0;
    rat.inv=Math.max(2,rat.inv);
    sfx.warn();
    show={x:origin[0],z:origin[1],u:0,age:0,name:TIDE_SITE.plant.name,opening:true,last:0};
  }
  function burst(x,z,y,size,main=false,lot=null){
    bursts.push({x,z,y,size,born:G.t,seed:++serial,lot});
    if(main||G.t>=nextSound){
      nextSound=G.t+(lot?.48:.34);
      shock=G.t;
      sfx.blast({power:main?2:lot?.66:1.06,noGlass:true,noChain:!main});
      if(main)sfx.thunder();
    }
  }
  function account(p){
    broken++;p.block.left--;
  }
  function hit(p){
    if(CITYBREACH.ruined(p.b.id)){account(p);return;}
    const dir=Math.atan2(p.z-origin[1],p.x-origin[0]);
    const duration=.76+Math.min(.91,p.height*.012)+.14*(.5+.5*Math.sin(p.x*7+p.z));
    // Model both kinds of building. The small houses are instances scattered
    // across several mesh batches, the larger blocks have one group per lot.
    const shell=CB3.buildingAt(p.b.id)?.group,rows=CBAY.shellFor(p.b.id);
    falling.push({p,shell,rows,born:G.t,dir,duration,moved:false});
    if(Math.hypot(show.x-p.x,show.z-p.z)<248)
      burst(p.x,p.z,Math.min(10,p.height*.39),p.size,false,[p.b.w,p.b.d,p.height,duration]);
  }
  const pivot=new THREE.Matrix4(),tilt=new THREE.Matrix4(),axis=new THREE.Vector3(),fall=new THREE.Matrix4();
  function restore({shell,rows,moved}){
    if(!moved)return;
    if(shell){shell.matrix.identity();shell.matrixWorldNeedsUpdate=true;}
    if(rows)CBAY.moveShell(rows,null);
  }
  function settle(){
    for(let i=falling.length-1;i>=0;i--){
      const item=falling[i],{p,shell,rows,dir,born,duration}=item;
      const u=(G.t-born)/duration;
      if(u<1){
        if((!rows&&!shell)||Math.abs(show.x-p.x)>362||Math.abs(show.z-p.z)>420)continue;
        // First lean away from the front, then lose height at the base.
        // Keep the floor spacing and the roof line intact as they descend.
        const f=u*u,lean=ease(u*1.23)*Math.min(.41,12/p.height);
        axis.set(Math.sin(dir),0,-Math.cos(dir));
        tilt.makeRotationAxis(axis,lean);
        fall.makeTranslation(p.x,-p.height*f*.98,p.z).multiply(tilt)
          .multiply(pivot.makeTranslation(-p.x,0,-p.z));
        if(shell){shell.matrix.copy(fall);shell.matrixWorldNeedsUpdate=true;}
        if(rows)CBAY.moveShell(rows,fall);
        item.moved=true;
        continue;
      }
      if(shell){shell.matrix.identity();shell.matrixWorldNeedsUpdate=true;}
      Evidence.within(cause,CITYBREACH.sweep,p.b);
      if(CITYBREACH.ruined(p.b.id))account(p);
      falling.splice(i,1);
    }
  }
  function oldTown(){
    if(legacy)return;
    legacy=true;
    let removed=0;
    for(const f of [0,1]){
      const grid=MAP[f]?.grid;
      if(!grid)continue;
      for(let j=0;j<CITY3D.LEGACY.h;j++)for(let i=0;i<CITY3D.LEGACY.w;i++){
        if(grid[j]?.[i]!=='#')continue;
        grid[j][i]=f?'*':'x';removed++;
        if(G.wallHp)delete G.wallHp[f*ROWS*COLS+j*COLS+i];
      }
      CITYDAMAGE.dirtyFloor(f);
    }
    // No unbounded debris or per-wall sound effects at a distance.
    G.wallsBroken=(G.wallsBroken||0)+removed;
    W3.invalidateWalls();TideDynamics.invalidate();CITYUI.invalidateDamage();
  }
  function focus(age){
    show.last=show.age;show.age=age;
    show.opening=age<opening;show.ending=age>=returnAt;
    if(show.opening||show.ending){
      show.x=origin[0];show.z=origin[1];
      show.name=TIDE_SITE.plant.name;
      show.u=show.ending?Math.min(1,(age-returnAt)/1.9):age/opening;
      return;
    }
    if(age<westCut){
      const u=(age-opening)/(westCut-opening);
      show.u=u;show.x=811-263*u;show.z=135+8*u;
    }else{
      const u=(age-westCut)/(returnAt-westCut);
      show.u=u;show.x=204-122*u;show.z=184-15*u;
    }
    show.name=CITY3D.districtAt(show.x,show.z)?.name||'潮湾市';
  }
  function tick(dt){
    if(dt>0)updateGuard(dt);
    if(dt>0&&valvesShut[1]&&phase!=='wave'&&phase!=='done'&&near()&&G.t>=nextSpray){
      nextSpray=G.t+.52;
      const [vx,vz]=valves[1];
      WRECK3.plume({x:vx-.68,z:vz,y:.48,base:.05,scope:'street'},'water',.85,1.15);
    }
    if(phase==='escape'&&dt>0){
      if(G.t>=nextAlarm&&near()){
        nextAlarm=G.t+1.45;
        AU.tone(AU.now(),580,310,.26,'sawtooth',.065);
      }
      exitGate();
      if(phase==='escape'&&G.t-escapeAt>=ESCAPE_T)startWave();
    }
    if(phase!=='wave'||dt<=0)return;
    rat.inv=Math.max(2,rat.inv);
    const age=G.t-started,radius=front(age);
    focus(age);
    bursts=bursts.filter(b=>G.t-b.born<4.5);
    for(const [at,[x,z],y,size] of cues){
      if(show.last<at&&age>=at)burst(x,z,y,size,at===ignition);
    }
    if(!fatal&&radius>=Math.hypot(rat.x/TILE-origin[0],rat.y/TILE-origin[1])){
      fatal=true;G.lives=0;
      rat.charge=rat.dashT=rat.vx=rat.vy=0;
      rat.charging=rat.sprinting=false;
      Evidence.hop(cause,'冲击波越过南门');
      AU.duck(.51,.58);
    }
    while(cursor<queue.length&&queue[cursor].range<=radius)hit(queue[cursor++]);
    settle();
    const tower=TIDE_SITE.yard.tower;
    if(!yardHit&&radius>=Math.hypot(origin[0]-tower.x,origin[1]-tower.z)){
      yardHit=true;
      Evidence.within(cause,SITE3.sweep);
    }
    if(!legacy&&radius>=Math.hypot(origin[0]-51,origin[1]-56))oldTown();
    for(const q of blocks){
      if(q.done||q.left||q.d.id==='oldtown'&&!legacy||q.d.id==='industrial'&&!yardHit)continue;
      q.done=true;completed++;
    }
    if(!show.ending||show.u<1||broken!==total||!legacy||!yardHit||completed!==blocks.length)return;
    phase='done';
    Casebook.event('cityWave');
    gameOver(false,'nuclear');
  }
  function fx(){
    if(phase!=='wave'&&phase!=='done')return null;
    const nearby=bursts.filter(b=>Math.hypot(b.x-show.x,b.z-show.z)<226);
    const hits=nearby.map(b=>[b.x,b.z,b.y,b.size,G.t-b.born,b.seed,b.lot]);
    return {age:show.age-ignition,x:origin[0],z:origin[1],front:Math.max(0,front(show.age)),
      opening:show.opening,ending:show.ending,hits};
  }
  function summary(){
    if(phase==='done')return '全城已损毁';
    if(phase==='wave')return completed+' / '+blocks.length+' 区';
    if(phase==='escape')return '立刻跑出南门';
    if(phase==='console')return consoleDirty?'踩下超载红钮':'去值班室短路主控';
    if(phase==='turbines')return '汽机叶轮 '+rotorsHit.filter(Boolean).length+' / 2';
    return '冷却管线 '+valvesShut.filter(Boolean).length+' / 2';
  }
  const gone=()=>phase==='done'||phase==='wave'&&G.t-started>=2.97;
  function status(){
    return {phase,visited:[overridePulled,rotorsHit.every(Boolean)],
      valves:[...valvesShut],rotors:[...rotorsHit],consoleDirty,overridePulled,
      guardAway:guard.away,guardPhase:guard.phase,
      escapeLeft:phase==='escape'?Math.max(0,+(ESCAPE_T-(G.t-escapeAt)).toFixed(1)):0,
      target:target(),legacy,gone:gone(),count:broken,total,completed,regions:blocks.length,
      districts:blocks.filter(q=>q.done).map(q=>[q.d.labelX,q.d.labelY,q.d.name])};
  }
  function plantState(){
    return {phase,valves:valvesShut,valveSpin,rotors:rotorsHit,rotorAt,
      consoleDirty,consoleAt,overridePulled,overrideAt,escapeAt,guard,
      alert:phase==='escape'||phase==='console'};
  }
  function hud(){
    return phase==='wave'?{kind:'wave',title:show.name,fatal,regions:blocks.length,text:summary()+'  ·  '+broken+' / '+total+' 栋',
      progress:broken/Math.max(total,1)}:null;
  }
  function camera(cam){
    if(!show)return;
    const {x,z,age,u}=show;
    // Stay in a single take from intact roofs through the flash, the
    // neighbouring blocks and the rolling crown. Allow for the user's FOV.
    const lens=.52/Math.tan(cam.fov*Math.PI/360);
    const kick=shock>0?Math.max(0,1-(G.t-shock)*2.9):0;
    if(show.ending){
      const a=-.21-.12*u,dist=(178+6*u)*lens;
      cam.position.set(x-19+Math.sin(a)*dist,61+4*u,z+Math.cos(a)*dist);
      cam.lookAt(x-19,49,z);
    }else if(show.opening){
      const pull=ease((age-.88)/3.72),arc=ease(age/opening);
      const a=.39-.58*arc,dist=(87+64*pull+8*arc)*lens;
      const target=x-6-13*pull;
      cam.position.set(target+Math.sin(a)*dist,34+4*arc,z+Math.cos(a)*dist);
      cam.lookAt(target,16+29*pull+3*arc,z);
    }else{
      if(age<westCut){
        // Look down the row of towers with the smaller shops in front.
        cam.position.set(x-28+44*u,78-26*u,z-(162-22*u)*lens);
        cam.lookAt(x,33-7*u,z);
      }else{
        // Now low enough to see windows, awnings and separate roof ridges.
        cam.position.set(x-54+32*u,38-13*u,z+(91-17*u)*lens);
        cam.lookAt(x,13-6*u,z);
      }
    }
    const shake=kick*(age<1.31?1.38:.5);
    cam.position.x+=shake*Math.sin(age*49);
    cam.position.y+=shake*Math.sin(age*41);
    cam.updateMatrixWorld(true);
  }
  reset();
  return {tick,reset,drop,nearby,use,status,plant:plantState,hud,summary,target,near,camera,gone,fx,
    active:()=>phase==='wave',fatal:()=>fatal,done:()=>phase==='done',show:()=>show};
})();
