// 统一事件 NPC 托管与 16 种专属喜剧 AI 引擎
// 所有奇遇里的人物全部作为真实 G.npcs（含统一骨骼、服装、踩屎滑倒、着火、抛飞、目击与气泡）接入游戏。
const EventNPCs=(()=>{
  'use strict';
  const P=Math.PI, TAU2=Math.PI*2, T=TILE;
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const now=()=>G.t||0;
  const openSpot=(x,y,r=11)=>{
    if(!G.inBuilding && !G.floor){
      if(typeof isRoadPoint==='function' && isRoadPoint(x,y))return false;
      if(typeof CITY3D!=='undefined' && CITY3D.isSea?.(x/T,y/T))return false;
    }
    if(typeof CONTACT3!=='undefined'&&CONTACT3.ready)return !CONTACT3.blocked(x,y,r,G.floor,1.65);
    return typeof isBlockedAt==='function'?!isBlockedAt(x,y,r):true;
  };
  // 两套室外奇遇共用。模型尚未挂入场景，先算局部包围盒，再按候选朝向投影到地图格。
  const streetGround=new Set(['y','c','a','z','g','o','t']);
  function streetFootprint(mesh,defs=[]){
    const bounds=new THREE.Box3().setFromObject(mesh);
    const rotated=new THREE.Box3(),rotation=new THREE.Matrix4();
    return (x,y,yaw=0)=>{
      const tx=x/T,tz=y/T;
      if(isRoadCell(Math.floor(tx),Math.floor(tz)))return false;
      rotated.copy(bounds).applyMatrix4(rotation.makeRotationY(yaw));
      const c=Math.cos(yaw),s=Math.sin(yaw);
      const points=[];
      for(const sp of defs){
        const dx=sp.dx||0,dz=sp.dz||0;
        const u=c*dx+s*dz,v=c*dz-s*dx;
        points.push([u,v]);
        rotated.min.x=Math.min(rotated.min.x,u-.2);
        rotated.max.x=Math.max(rotated.max.x,u+.2);
        rotated.min.z=Math.min(rotated.min.z,v-.2);
        rotated.max.z=Math.max(rotated.max.z,v+.2);
      }
      const x0=Math.floor(tx+Math.min(0,rotated.min.x)-.2),x1=Math.floor(tx+Math.max(0,rotated.max.x)+.2);
      const z0=Math.floor(tz+Math.min(0,rotated.min.z)-.2),z1=Math.floor(tz+Math.max(0,rotated.max.z)+.2);
      for(let z=z0;z<=z1;z++)for(let i=x0;i<=x1;i++){
        if(!streetGround.has(tileFloorKind(i,z))||isRoadCell(i,z)||CR3.carriageAt(i+.5,z+.5))return false;
      }
      return openSpot(x,y,14)&&points.every(([u,v])=>openSpot(x+u*T,y+v*T,12));
    };
  }
  function streetList(){
    return (typeof CITYPLAY!=='undefined'&&CITYPLAY.streetActors)?CITYPLAY.streetActors().npcs:G.npcs;
  }
  function activeListFor(isIndoor,isRail){
    if(isRail){
      const rp=typeof BAYRAIL!=='undefined'&&BAYRAIL.actors?BAYRAIL.actors()?.people:null;
      return Array.isArray(rp)?rp:G.npcs;
    }
    return isIndoor?G.npcs:streetList();
  }
  function detachNpc(n){
    if(!n)return;
    n.eventNpc=null;
    const lists=[G.npcs,streetList()];
    if(typeof BAYRAIL!=='undefined'&&BAYRAIL.actors){
      const rp=BAYRAIL.actors()?.people;
      if(Array.isArray(rp))lists.push(rp);
    }
    const idxR=railList.indexOf(n);
    if(idxR>=0)railList.splice(idxR,1);
    for(const list of lists){
      if(!Array.isArray(list))continue;
      const idx=list.indexOf(n);
      if(idx>=0)list.splice(idx,1);
    }
  }
  function speak(n,txt,dur=2.6,kind='chat'){
    if(!n||!txt||n.dead)return;
    n.bubble={txt,life:dur,max:dur};
    if(typeof TideSpeech!=='undefined'&&TideSpeech.npc){
      try{TideSpeech.npc(n,txt,kind);}catch(_){}
    }
  }
  function nearestCat(x,y,maxR){
    let best=null,bd=maxR;
    if(Array.isArray(G.cats))for(const c of G.cats){
      if(!c||c.dead||c.floor!==G.floor)continue;
      const d=Math.hypot(c.x-x,c.y-y);
      if(d<bd && (typeof lineOfSight!=='function' || lineOfSight(x,y,c.x,c.y))){bd=d;best=c;}
    }
    return best;
  }
  function turnToward(n,targetAng,dt){
    const cur=Number.isFinite(n.ang)?n.ang:targetAng;
    const diff=Math.atan2(Math.sin(targetAng-cur),Math.cos(targetAng-cur));
    n.ang=cur+diff*Math.min(1,dt*10);
  }
  function walkToward(n,tx,ty,speed,dt){
    const dx=tx-n.x,dy=ty-n.y,d=Math.hypot(dx,dy);
    if(d<10){n.vx=0;n.vy=0;n.walkSpeed=0;return true;}
    const sp=speed*T;
    const wantA=Math.atan2(dy,dx);
    const nx=n.x+dx/d*sp*dt,ny=n.y+dy/d*sp*dt;
    if(openSpot(nx,ny,10)){
      turnToward(n,wantA,dt);
      n.x=nx;n.y=ny;n.vx=dx/d*sp;n.vy=dy/d*sp;n.walkSpeed=sp;
      n.stepPhase=(n.stepPhase||0)+dt*(3.2+speed*1.3);
    }else{
      // 遇墙尝试左右多角度平滑绕行，绝不穿墙也不贴墙卡死
      let moved=false;
      for(const off of [P/4,-P/4,P/2,-P/2,P*3/4,-P*3/4]){
        const sideA=wantA+off,sx=n.x+Math.cos(sideA)*sp*dt,sy=n.y+Math.sin(sideA)*sp*dt;
        if(openSpot(sx,sy,10)){
          turnToward(n,sideA,dt);
          n.x=sx;n.y=sy;n.vx=Math.cos(sideA)*sp;n.vy=Math.sin(sideA)*sp;n.walkSpeed=sp;
          n.stepPhase=(n.stepPhase||0)+dt*(2.8+speed*1.1);
          moved=true;break;
        }
      }
      if(!moved){n.vx=0;n.vy=0;n.walkSpeed=0;}
    }
    return false;
  }
  function walkAway(n,fx,fy,speed,dt,maxDist=16*T){
    const dx=n.x-fx,dy=n.y-fy,d=Math.hypot(dx,dy)||1;
    if(d>=maxDist){n.vx=0;n.vy=0;n.walkSpeed=0;return true;}
    return walkToward(n,n.x+dx/d*5*T,n.y+dy/d*5*T,speed,dt);
  }

  // ---- 角色外观预设库（接入统一 RIGHUMAN / CL3 骨骼与服装） ----
  const LOOKS={
    boss:{top:'suit',shirt:'#253449',pants:'#1c232d',hatKind:'none',phone:false,scale:1.04,girth:1.12},
    worker:{top:'shirt',shirt:'#5882a8',pants:'#2b3645',hatKind:'none',phone:true,scale:.98,girth:1.0},
    influencer:{top:'jacket',shirt:'#e85a84',pants:'#262c36',hatKind:'beret',hat:'#e85a84',phone:true,scale:.96,girth:.92},
    elder:{top:'jacket',shirt:'#c8b89a',pants:'#3a424d',hatKind:'cap',hat:'#52657a',scale:.95,girth:1.05},
    mover:{top:'tee',shirt:'#e89632',pants:'#2d4870',hatKind:'cap',hat:'#e89632',scale:1.06,girth:1.15},
    cleaner:{top:'reflective',shirt:'#f07822',pants:'#252d38',hatKind:'cap',hat:'#f07822',scale:1.0,girth:1.02},
    groom:{top:'suit',shirt:'#1d232c',pants:'#181c24',hatKind:'none',scale:1.02,girth:1.0},
    bride:{top:'coat',shirt:'#f4f2ee',pants:'#f0ece4',hatKind:'none',scale:.95,girth:.92},
    vendor:{top:'apron',shirt:'#d9683b',pants:'#2c3540',hatKind:'cap',hat:'#c84232',apron:true,scale:1.0,girth:1.06},
    barista:{top:'apron',shirt:'#3b2e28',pants:'#22262c',hatKind:'none',apron:true,scale:.99,girth:.96},
    guard:{top:'suit',shirt:'#2a4566',pants:'#1e2b3d',hatKind:'cap',hat:'#1e324d',scale:1.04,girth:1.06},
    nurse:{top:'coat',shirt:'#f2f6fa',pants:'#dce6f0',hatKind:'none',scale:.96,girth:.94},
    giant:{top:'tee',shirt:'#2e82c8',pants:'#2b3645',hatKind:'none',scale:1.18,girth:1.25},
    sales:{top:'suit',shirt:'#222830',pants:'#1b2026',hatKind:'none',phone:false,scale:1.0,girth:.98},
    clown:{top:'jacket',shirt:'#f0c832',pants:'#d93b3b',hatKind:'beanie',hat:'#42a8f5',scale:1.0,girth:1.04},
    bronze:{top:'coat',shirt:'#d9a834',pants:'#c8962a',hatKind:'hat',hat:'#d9a834',scale:1.03,girth:1.0},
    shopper:{top:'jacket',shirt:'#d9647a',pants:'#3b3545',hatKind:'none',bag:true,scale:.96,girth:1.04},
    artist:{top:'jacket',shirt:'#6e4b3a',pants:'#2d3845',hatKind:'beanie',hat:'#b53838',scale:.99,girth:.96},
    programmer:{top:'hoodie',shirt:'#3c4a5c',pants:'#242b35',hatKind:'none',phone:true,scale:.98,girth:.98},
    reporter:{top:'jacket',shirt:'#2e74b8',pants:'#262f3b',hatKind:'none',phone:true,scale:.98,girth:.95},
    angler:{top:'jacket',shirt:'#4f7858',pants:'#3a424d',hatKind:'hat',hat:'#d8c290',scale:1.0,girth:1.04},
    therapist:{top:'suit',shirt:'#384b63',pants:'#222a36',hatKind:'none',scale:1.0,girth:.98},
    barber:{top:'apron',shirt:'#222830',pants:'#1b2026',hatKind:'none',apron:true,scale:1.0,girth:.96}
  };

  let seq=0;
  const byOwner=new Map();
  const railList=[];

  function spawn(owner,opts={}){
    if(typeof spawnNPC!=='function'||!owner)return null;
    const isIndoor=!!(opts.indoor!=null?opts.indoor:G.inBuilding);
    const isRail=!!opts.rail;
    const wx=opts.x!=null?opts.x:owner.x, wy=opts.y!=null?opts.y:owner.y;
    const seed=opts.seed||(71000+(++seq)*137);
    const baseKind=opts.baseKind||(opts.role==='cleaner'?'cleaner':'commuter');
    const n=spawnNPC(baseKind,Math.floor(wx/T),Math.floor(wy/T),{seed});
    n.x=wx;n.y=wy;
    n.floor=isRail?0:(opts.floor!=null?opts.floor:G.floor);
    if(isRail){
      n.deckY=opts.deckY!=null?opts.deckY:(owner.baseY||0);
      n.railStation=opts.railStation||owner.st||null;
      n.railCar=opts.railCar||owner.car||null;
      n.railCanSee=true;
    }
    n.ang=opts.ang!=null?opts.ang:Math.random()*TAU2;
    n.eventTemp=true;
    if(opts.name)n.name=opts.name;
    n.kindName=opts.kindName||opts.name||'现场市民';
    const preset=LOOKS[opts.look]||LOOKS.worker;
    Object.assign(n.look,preset,opts.lookOverrides||{});
    if(opts.shirt)n.look.shirt=opts.shirt;
    if(opts.hasUmb!=null)n.look.hasUmb=!!opts.hasUmb;
    if(typeof npcLookKey==='function')n.look.sig=npcLookKey(n.look);

    const rec={
      id:seq,owner,npc:n,
      ai:opts.ai||'queue_mob',
      tag:opts.tag||'',
      homeX:wx,homeY:wy,homeAng:n.ang,
      seated:!!opts.seated,
      idleLines:opts.idleLines||[],
      disruptLines:opts.disruptLines||[],
      idleActivity:opts.idleActivity||null,
      disrupted:false,disruptAt:0,
      phase:Math.random()*TAU2,
      nextTalk:now()+2.5+Math.random()*5,
      targetNpc:null,
      followOffset:opts.followOffset||null, // {dx,dz} 相对流动载具同步
      deckY:opts.deckY!=null?opts.deckY:null,
      aggroR:opts.aggroR||null,
      persistentChase:!!opts.persistentChase
    };
    if(rec.seated)n.seatMix=1;
    if(rec.idleActivity)n.activity=rec.idleActivity;
    n.eventNpc=rec;

    if(isRail){
      if(!railList.includes(n))railList.push(n);
    }
    const list=activeListFor(isIndoor,isRail);
    if(Array.isArray(list)&&!list.includes(n))list.push(n);

    let arr=byOwner.get(owner);
    if(!arr){arr=[];byOwner.set(owner,arr);}
    arr.push(n);
    return n;
  }

  function spawnGroup(owner,specs){
    const out=[];
    for(const sp of specs){
      const n=spawn(owner,sp);
      if(n)out.push(n);
    }
    // 自动建立组内关系：protester 自动盯上同组 fleeing_scammer；medical_chase 护士盯上壮汉
    const scammers=out.filter(n=>n.eventNpc?.ai==='fleeing_scammer');
    const giants=out.filter(n=>n.eventNpc?.tag==='giant');
    for(const n of out){
      const r=n.eventNpc;
      if(!r)continue;
      if(r.ai==='protester'&&scammers.length)r.targetNpc=scammers[0];
      if(r.ai==='medical_chase'&&r.tag==='nurse'&&giants.length)r.targetNpc=giants[0];
    }
    return out;
  }

  function list(owner){
    return byOwner.get(owner)||[];
  }

  function disrupt(owner,via='use'){
    const arr=byOwner.get(owner);
    if(!arr||!arr.length)return;
    const t=now();
    for(let i=0;i<arr.length;i++){
      const n=arr[i],r=n?.eventNpc;
      if(!r||n.dead)continue;
      r.disrupted=true;
      r.disruptAt=t;
      if(r.followOffset&&!owner.car)n.deckY=null;
      if(r.seated&&r.ai!=='mover_slacker'){n.seatMix=0;}
      if(r.disruptLines.length){
        speak(n,r.disruptLines[i%r.disruptLines.length],3.0,'panic');
      }
      if(r.ai==='mover_slacker'&&r.tag==='sitter'){
        n.seatMix=1;
      }
    }
  }

  function clear(owner){
    const arr=byOwner.get(owner);
    if(!arr)return;
    for(const n of arr)detachNpc(n);
    byOwner.delete(owner);
  }

  function clearAll(){
    for(const arr of byOwner.values()){
      for(const n of arr)detachNpc(n);
    }
    byOwner.clear();
  }

  // ---- 16 种专属事件 NPC AI 主循环（由 game/npc.js updateNPCs 每帧调用） ----
  function move(n,dt,background){
    const r=n?.eventNpc;
    if(!r)return false;
    const ev=r.owner;
    if(!ev||ev._removed){detachNpc(n);return false;}
    const t=now();
    // 原生状态移交：当故事角色处于原生逃窜/追击/站岗模式（native/flee/rage/fleeGoal）时交还给 game/npc.js 统一状态机驱动！
    if(r.ai==='native'||n.fleeGoal||n.state==='flee'||n.state==='rage')return false;
    if(n.bubble){n.bubble.life-=dt;if(n.bubble.life<=0)n.bubble=null;}
    if(n.stun>0){n.stun=Math.max(0,n.stun-dt);n.vx=0;n.vy=0;n.walkSpeed=0;return true;}

    // 若绑定到流动载具（如婚车新郎、洒水车/宣传车广播员）且未扰乱，跟随载具（地铁车厢由 syncRail 同步）
    if(r.followOffset&&!r.disrupted&&!ev.car){
      const sy=Math.sin(ev.yaw||0),cy=Math.cos(ev.yaw||0);
      n.x=ev.x+(cy*r.followOffset.dx+sy*r.followOffset.dz)*T;
      n.y=ev.y+(-sy*r.followOffset.dx+cy*r.followOffset.dz)*T;
      n.ang=P/2-(ev.yaw||0);
      if(r.deckY!=null)n.deckY=typeof r.deckY==='function'?r.deckY(ev):r.deckY;
      n.vx=0;n.vy=0;n.walkSpeed=0;
      if(r.seated)n.seatMix=1;
      if(r.idleActivity){n.activity=r.idleActivity;n.activityPhase=(t*.65)%1;}
      return true;
    }
    if(r.followOffset && r.disrupted && !r._unstuckAfterDrop){
      r._unstuckAfterDrop=true;
      n.deckY=null;
      if(typeof unstick==='function')unstick(n,11);
    }
    // 室外事件 NPC 遇明火或坦克追捕时主动退避，绝不站在火海或坦克里
    if(!background && !ev.car && ((typeof npcAvoidFire==='function' && npcAvoidFire(n,dt)) ||
        (typeof npcAvoidPursuit==='function' && npcAvoidPursuit(n,dt)))){
      const ox=n.x,oy=n.y;
      n.x+=n.vx*dt;n.y+=n.vy*dt;
      if(typeof resolveTile==='function')resolveTile(n,11,ox,oy);
      const moved=Math.hypot(n.x-ox,n.y-oy);
      n.walkSpeed=dt?moved/dt:0;
      if(moved>.1)n.ang=Math.atan2(n.y-oy,n.x-ox);
      humanStride(n,moved/T,dt);
      return true;
    }

    // 周期性日常台词（仅近景触发，不刷屏）
    if(!background&&!r.disrupted&&r.idleLines.length&&t>=r.nextTalk&&gap(n,rat)<15*T){
      r.nextTalk=t+6+Math.random()*6;
      speak(n,r.idleLines[Math.floor(Math.random()*r.idleLines.length)],2.4,'chat');
    }

    const ai=r.ai;
    // 1. 推销员 / 算命师 / 健身地推 / 托儿：主动凑近路人或主角推销；扰乱后转向追击猫推销或开溜
    if(ai==='pitchman'){
      if(!r.disrupted){
        const dRat=gap(n,rat);
        if(dRat<8*T&&dRat>1.8*T){
          walkToward(n,rat.x,rat.y,1.35,dt);
          n.activity='explain';n.activityPhase=(t*.6)%1;
        }else{
          n.ang=Math.atan2(rat.y-n.y,rat.x-n.x);
          n.vx=0;n.vy=0;n.walkSpeed=0;
          n.activity='greet';n.activityPhase=(t*.5)%1;
        }
      }else{
        const cat=nearestCat(n.x,n.y,14*T);
        if(cat){
          walkToward(n,cat.x,cat.y,2.8,dt);
          n.activity='explain';n.activityPhase=(t*.9)%1;
          if(gap(n,cat)<1.8*T)cat.stun=Math.max(cat.stun||0,1.2);
        }else{
          walkAway(n,ev.x,ev.y,3.2,dt);
        }
      }
      return true;
    }

    // 2. 网红主播 / 摄影师 / 记者 / 观鸟老法师：举手机拍照闪光；见主角自动把镜头对准主角；扰乱后边退边抢救手机
    if(ai==='photographer'){
      if(!r.disrupted){
        const tx=gap(n,rat)<9*T?rat.x:ev.x, ty=gap(n,rat)<9*T?rat.y:ev.y;
        n.ang=Math.atan2(ty-n.y,tx-n.x);
        n.vx=0;n.vy=0;n.walkSpeed=0;
        n.activity='photo';n.activityPhase=(t*.55+r.phase)%1;
        if(Math.sin(t*3.2+r.phase)>.92)n.flash=.18;
      }else{
        walkAway(n,ev.x,ev.y,2.7,dt);
        n.activity='phoneCheck';n.activityPhase=(t*.8)%1;
      }
      return true;
    }

    // 3. 画大饼老板 / 团建老板 / 验收员：在队伍前来回踱步激情演讲；扰乱后立刻狼狈逃离现场
    if(ai==='boss_lecture'){
      if(!r.disrupted){
        const ox=Math.cos(t*.9+r.phase)*1.4*T, oy=Math.sin(t*.9+r.phase)*.5*T;
        walkToward(n,r.homeX+ox,r.homeY+oy,1.2,dt);
        n.activity='explain';n.activityPhase=(t*.7)%1;
      }else{
        walkAway(n,ev.x,ev.y,3.6,dt);
        n.activity=null;
      }
      return true;
    }

    // 4. 摸鱼员工 / 偷睡白领 / 打盹保安 / 刷手机私教 / 疲惫小丑：平时摸鱼打盹，扰乱后欢呼下班并主动挡猫！
    if(ai==='slacker_worker'){
      if(!r.disrupted){
        n.vx=0;n.vy=0;n.walkSpeed=0;
        n.activity=r.idleActivity||'doze';
        n.activityPhase=(t*.35+r.phase)%1;
      }else{
        n.seatMix=0;
        const cat=nearestCat(n.x,n.y,13*T);
        if(cat&&t-r.disruptAt<5.5){
          walkToward(n,cat.x,cat.y,3.1,dt);
          n.activity='greet';n.activityPhase=(t*1.1)%1;
          if(gap(n,cat)<1.7*T)cat.stun=Math.max(cat.stun||0,1.4);
        }else{
          walkAway(n,ev.x,ev.y,2.9,dt);
          n.activity='greet';n.activityPhase=(t*.9)%1;
        }
      }
      return true;
    }

    // 5. 排队/抢购队列（抢鸡蛋、奶茶长龙、外卖柜社畜、挤门族）：平时焦躁看手机，扰乱后争抢散开
    if(ai==='queue_mob'){
      if(!r.disrupted){
        n.vx=0;n.vy=0;n.walkSpeed=0;
        n.ang=r.homeAng+Math.sin(t*1.4+r.phase)*.22;
        n.activity=r.id%2?'phoneCheck':'survey';
        n.activityPhase=(t*.45+r.phase)%1;
      }else{
        const ang=r.phase+Math.sin(t*2.2+r.id)*1.1;
        walkToward(n,ev.x+Math.cos(ang)*4.2*T,ev.y+Math.sin(ang)*4.2*T,3.2,dt);
        n.activity=null;
      }
      return true;
    }

    // 6. 维权群众（车主/食客/顾客）：平时争论；扰乱后真实满街追击跑路摊主/老板！
    if(ai==='protester'){
      if(!r.disrupted){
        n.vx=0;n.vy=0;n.walkSpeed=0;
        n.ang=Math.atan2(ev.y-n.y,ev.x-n.x);
        n.activity='explain';n.activityPhase=(t*.75+r.phase)%1;
      }else if(r.targetNpc&&!r.targetNpc.dead){
        walkToward(n,r.targetNpc.x,r.targetNpc.y,3.5,dt);
        n.activity='greet';n.activityPhase=(t*1.1)%1;
      }else{
        walkToward(n,ev.x+Math.cos(t*2+r.phase)*2.5*T,ev.y+Math.sin(t*2+r.phase)*2.5*T,2.8,dt);
      }
      return true;
    }

    // 7. 跑路老板 / 刺客摊主 / 托儿：扰乱后全力冲刺逃离现场与维权群众
    if(ai==='fleeing_scammer'){
      if(!r.disrupted){
        n.vx=0;n.vy=0;n.walkSpeed=0;
        n.activity='greet';n.activityPhase=(t*.5)%1;
      }else{
        walkAway(n,ev.x,ev.y,4.1,dt);
        n.activity=null;
      }
      return true;
    }

    // 8. 主动拦猫专家（加班程序员/宠物心理师/抢钻戒亲友）：扰乱后锁定追击猫死死缠住控场！
    if(ai==='cat_blocker'){
      if(!r.disrupted){
        n.vx=0;n.vy=0;n.walkSpeed=0;
        n.activity=r.idleActivity||'survey';
        n.activityPhase=(t*.45+r.phase)%1;
      }else{
        const cat=nearestCat(n.x,n.y,18*T);
        if(cat&&t-r.disruptAt<6.5){
          walkToward(n,cat.x,cat.y,4.0,dt);
          if(gap(n,cat)<1.7*T){
            cat.stun=Math.max(cat.stun||0,1.6);
            cat.hunt=0;
          }
        }else{
          walkToward(n,ev.x+Math.cos(t*1.8+r.phase)*3*T,ev.y+Math.sin(t*1.8+r.phase)*3*T,2.6,dt);
        }
      }
      return true;
    }

    // 9. 跨区环卫员 / 卫生督导：持续执行真实 mop 清扫动作；扰乱后沿界线暴走清扫
    if(ai==='sweeper_rival'){
      n.state='mop';
      if(!r.disrupted){
        n.vx=0;n.vy=0;n.walkSpeed=0;
        n.ang=r.homeAng+Math.sin(t*2.4+r.phase)*.45;
      }else{
        const px=ev.x+Math.cos(t*2.5+r.phase)*2.4*T, py=ev.y+Math.sin(t*2.5+r.phase)*2.4*T;
        walkToward(n,px,py,2.6,dt);
        n.state='mop';
      }
      return true;
    }

    // 10. 街头表演者 / 铜人 / 广场舞 / 太极：铜人彻底纹丝不动直到破功暴走；舞者节奏列队律动
    if(ai==='performer'){
      if(!r.disrupted){
        if(r.tag==='bronze'){
          n.vx=0;n.vy=0;n.walkSpeed=0;n.ang=r.homeAng;n.activity=null;
        }else if(r.tag==='taichi'){
          n.vx=0;n.vy=0;n.walkSpeed=0;
          n.ang=r.homeAng+Math.sin(t*1.1+r.phase)*.55;
          n.activity='greet';n.activityPhase=(t*.25)%1;
        }else{
          const ox=Math.cos(t*3.2+r.phase)*.45*T, oy=Math.sin(t*3.2+r.phase)*.45*T;
          walkToward(n,r.homeX+ox,r.homeY+oy,1.3,dt);
          n.activity='greet';n.activityPhase=(t*.8+r.phase)%1;
        }
      }else{
        if(r.tag==='bronze'){
          walkAway(n,ev.x,ev.y,3.8,dt);
        }else{
          walkAway(n,ev.x,ev.y,2.2,dt);
          r._spinAng=((r._spinAng??n.ang)+dt*(r.tag==='taichi'?1.4:7.5));
          n.ang=r._spinAng;
        }
      }
      return true;
    }

    // 11. 就座受害者（按摩椅/理发椅/麻将桌/钓鱼佬/拍菜同伴）：平时坐姿，扰乱或座椅损毁后弹起逃离或气急踱步
    if(ai==='seated_victim'){
      const seatGone=!!(ev.broken||ev.destroyed||ev._removed||ev.mesh?.chair?.visible===false);
      if(seatGone)r.disrupted=true;
      if(!r.disrupted){
        n.seatMix=1;n.vx=0;n.vy=0;n.walkSpeed=0;n.ang=r.homeAng;
        n.activity=r.idleActivity||null;
      }else{
        n.seatMix=0;
        if(r.tag==='flee'||seatGone)walkAway(n,ev.x,ev.y,3.8,dt);
        else{
          const px=r.homeX+Math.cos(t*3+r.phase)*1.6*T, py=r.homeY+Math.sin(t*3+r.phase)*1.6*T;
          walkToward(n,px,py,2.2,dt);
          n.activity='explain';n.activityPhase=(t*.9)%1;
        }
      }
      return true;
    }

    // 12. 搬家摆烂师傅：扰乱后一人直接坐沙发躺平，另一人掏手机溜达；沙发损毁则起身离开
    if(ai==='mover_slacker'){
      const sofaGone=!!(ev.broken||ev.destroyed||ev._removed||ev.mesh?.sofa?.visible===false);
      if(!r.disrupted){
        n.vx=0;n.vy=0;n.walkSpeed=0;n.ang=r.homeAng;
      }else if(r.tag==='sitter'&&!sofaGone){
        if(gap(n,ev)<1.35*T || walkToward(n,ev.x,ev.y,2.4,dt)){
          n.seatMix=1;n.vx=0;n.vy=0;n.walkSpeed=0;
          n.activity='phoneCheck';n.activityPhase=(t*.4)%1;
        }
      }else{
        n.seatMix=0;
        walkAway(n,ev.x,ev.y,1.6,dt);
        n.activity='phoneCheck';n.activityPhase=(t*.5)%1;
      }
      return true;
    }

    // 13. 警惕守卫（HR打卡/物业通缉令/贵宾犬主/门童）：盯着主角/现场，扰乱后追猫打卡或围着现场团团转
    if(ai==='chaser_guard'){
      if(!r.disrupted){
        n.vx=0;n.vy=0;n.walkSpeed=0;
        n.ang=gap(n,rat)<9*T?Math.atan2(rat.y-n.y,rat.x-n.x):r.homeAng;
        n.activity='survey';n.activityPhase=(t*.5+r.phase)%1;
      }else{
        const cat=nearestCat(n.x,n.y,14*T);
        if(r.tag==='hr'&&cat){
          walkToward(n,cat.x,cat.y,3.3,dt);
          if(gap(n,cat)<1.7*T)cat.stun=Math.max(cat.stun||0,1.5);
        }else{
          const px=ev.x+Math.cos(t*3.2+r.phase)*2.2*T, py=ev.y+Math.sin(t*3.2+r.phase)*2.2*T;
          walkToward(n,px,py,2.6,dt);
        }
      }
      return true;
    }

    // 14. 公园喊山复读大爷 / 象棋老头：整齐挥臂呼喊，扰乱后仍闭眼复读“有老鼠！我健康！”
    if(ai==='elder_echo'){
      n.vx=0;n.vy=0;n.walkSpeed=0;
      n.ang=r.homeAng+Math.sin(t*2+r.phase)*.2;
      n.activity='greet';n.activityPhase=(t*(r.disrupted?1.2:.6)+r.phase)%1;
      if(!background&&r.disrupted&&t>=r.nextTalk&&gap(n,rat)<18*T){
        r.nextTalk=t+2.2+Math.random()*1.5;
        const line=r.disruptLines.length?r.disruptLines[Math.floor(Math.random()*r.disruptLines.length)]:'有老鼠！我健康！我长寿！';
        speak(n,line,1.8,'chat');
      }
      return true;
    }

    // 15. 医院大厅晕针壮汉 + 追赶护士：壮汉真冲刺逃跑，护士满大厅紧追不舍！
    if(ai==='medical_chase'){
      if(!r.disrupted){
        n.vx=0;n.vy=0;n.walkSpeed=0;n.ang=r.homeAng;
        n.activity=r.tag==='nurse'?'explain':'survey';
        n.activityPhase=(t*.6)%1;
      }else if(r.tag==='giant'){
        walkAway(n,ev.x,ev.y,4.3,dt);
        const cat=nearestCat(n.x,n.y,2.2*T);
        if(cat)cat.stun=Math.max(cat.stun||0,2.5);
      }else if(r.targetNpc&&!r.targetNpc.dead){
        walkToward(n,r.targetNpc.x,r.targetNpc.y,3.9,dt);
      }else{
        walkAway(n,ev.x,ev.y,3.0,dt);
      }
      return true;
    }

    // 16. 地铁站台/车厢奇遇乘客：随站台/车厢同步，扰乱后惊呼/鼓掌
    if(ai==='rider_passenger'){
      n.vx=0;n.vy=0;n.walkSpeed=0;
      n.activity=r.disrupted?'greet':(r.idleActivity||'survey');
      n.activityPhase=(t*(r.disrupted?1.1:.5)+r.phase)%1;
      return true;
    }

    // 17. 主线捕鼠保安：接入统一 NPC 骨骼与踩屎/榴莲臭气/着火物理；发现主角即展开真实追捕！
    if(ai==='story_guard'){
      if(n.stinkUntil&&n.stinkUntil>t){
        walkAway(n,rat.x,rat.y,1.4,dt);
        n.activity='coverMouth';n.activityPhase=(t*.8)%1;
        return true;
      }
      const canSee=!G.inHole&&!G.inBuilding&&G.floor===n.floor&&!(rat.hidden>0)&&
        (typeof lineOfSight!=='function'||lineOfSight(n.x,n.y,rat.x,rat.y));
      const dRat=canSee?gap(n,rat):Infinity;
      if(canSee&&(r.disrupted||dRat<(r.aggroR||14*T))){
        if(!r.disrupted){
          r.disrupted=true;r.disruptAt=t;
          if(r.disruptLines.length)speak(n,r.disruptLines[0],3.0,'panic');
        }
        if(dRat<28*T||r.persistentChase){
          walkToward(n,rat.x,rat.y,5.4,dt);
          n.activity=null;
          if(dRat<22&&rat.inv<=0&&!rat.rideCar&&(rat.jumpY||0)<=.48&&
             (typeof lineOfSight!=='function'||lineOfSight(n.x,n.y,rat.x,rat.y))&&
             typeof npcKickRat==='function')npcKickRat(n);
          return true;
        }
      }
      if(!walkToward(n,r.homeX,r.homeY,1.6,dt)){
        n.activity=null;
      }else{
        n.vx=0;n.vy=0;n.walkSpeed=0;
        n.ang=dRat<12*T?Math.atan2(rat.y-n.y,rat.x-n.x):r.homeAng;
        n.activity='survey';n.activityPhase=(t*.45+r.phase)%1;
      }
      return true;
    }

    return true;
  }

  const railPoint=new THREE.Vector3();
  function syncRail(dt,targetPeople){
    if(!railList.length)return;
    for(let i=railList.length-1;i>=0;i--){
      const n=railList[i];
      const r=n?.eventNpc;
      if(!r||!r.owner||r.owner._removed){railList.splice(i,1);continue;}
      if(dt>0)move(n,dt,false);
      // 即使眩晕或暂停，脚下位置也随车厢更新。
      if(r.owner.car&&r.followOffset){
        const v=BAYRAIL.carFloorPoint(r.owner.car,r.followOffset.dx,r.followOffset.dz,railPoint);
        n.x=v.x*T;n.y=v.z*T;n.deckY=v.y;
      }
      if(Array.isArray(targetPeople)&&!targetPeople.includes(n))targetPeople.push(n);
    }
  }

  return {
    streetFootprint,spawn,spawnGroup,list,disrupt,clear,clearAll,move,speak,syncRail,
    aiModes:()=>['pitchman','photographer','boss_lecture','slacker_worker','queue_mob',
      'protester','fleeing_scammer','cat_blocker','sweeper_rival','performer',
      'seated_victim','mover_slacker','chaser_guard','elder_echo','medical_chase','rider_passenger','story_guard','native']
  };
})();
