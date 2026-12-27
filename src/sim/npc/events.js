// 角色只提供专属动作，滑倒、惊逃、受伤和避险由 NPC 系统接管。
function eventBehaviors({passable,speak,npcKickRat}){
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function nearestCat(x,y,maxR){
    let best=null,bd=maxR;
    for(const c of G.cats){
      if(c.dead||c.floor!==G.floor)continue;
      const d=Math.hypot(c.x-x,c.y-y);
      if(d<bd&&lineOfSight(x,y,c.x,c.y)){bd=d;best=c;}
    }
    return best;
  }
  function turnToward(n,targetAng,dt){
    const cur=n.ang;
    const diff=Math.atan2(Math.sin(targetAng-cur),Math.cos(targetAng-cur));
    n.ang=cur+diff*Math.min(1,dt*10);
  }
  const detours=[0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,Math.PI*.75,-Math.PI*.75];
  function stop(n){n.vx=n.vy=n.walkSpeed=0;}
  function walkToward(n,tx,ty,speed,dt){
    const dx=tx-n.x,dy=ty-n.y,d=Math.hypot(dx,dy);
    if(d<10){stop(n);return true;}
    // 远景更新会累积几个帧时长。沿路检查间隔不超过一个行人半径。
    const aim=Math.atan2(dy,dx),step=Math.min(d,speed*TILE*dt);
    const segments=Math.ceil(step/10);
    for(const turn of detours){
      const a=aim+turn,sx=Math.cos(a)*step,sy=Math.sin(a)*step;
      let ok=true;
      for(let i=1;i<=segments;i++){
        if(!passable(n,n.x+sx*i/segments,n.y+sy*i/segments)){ok=false;break;}
      }
      if(!ok)continue;
      turnToward(n,a,dt);
      const pace=speed*TILE;
      n.x+=sx;n.y+=sy;n.vx=Math.cos(a)*pace;n.vy=Math.sin(a)*pace;n.walkSpeed=pace;
      humanStride(n,step/TILE,dt);
      return false;
    }
    stop(n);
    return false;
  }
  function walkAway(n,fx,fy,speed,dt,maxDist=16*TILE){
    const dx=n.x-fx,dy=n.y-fy,d=Math.hypot(dx,dy)||1;
    if(d>=maxDist){stop(n);return true;}
    return walkToward(n,n.x+dx/d*5*TILE,n.y+dy/d*5*TILE,speed,dt);
  }
  // 排内是座椅前的窄踏板，不属于地面寻路网格。只在本排挪步，到梯道就交还给通用行人。
  function walkRow(n,r,dt){
    const a=r.rowWalk,p=a.points[a.index],dx=p.x-n.x,dy=p.y-n.y,d=Math.hypot(dx,dy);
    const step=Math.min(d,(r.disrupted?2.2:1.28)*TILE*dt);
    n.ang=a.row.ang;
    if(d>.001){
      n.x+=dx*step/d;n.y+=dy*step/d;
      n.walkSpeed=step/dt;n.vx=dx*n.walkSpeed/d;n.vy=dy*n.walkSpeed/d;
      humanStride(n,step/TILE,dt);
    }
    if(step<d||++a.index<a.points.length)return;
    stop(n);
    r.rowWalk=null;
    if(a.leaving){r.ai='native';return;}
    r.seated=true;r.seatAnchor={row:a.row,y:a.y};
    r.homeX=n.x;r.homeY=n.y;r.homeAng=n.ang;n.seatMix=1;
  }
  const roles={
    // 推销员 / 算命师 / 健身地推 / 托儿，主动凑近路人或主角推销；扰乱后转向追击猫推销或开溜
    pitchman(n,r,dt,t,ev){
      if(!r.disrupted){
        const dRat=gap(n,rat);
        if(dRat<8*TILE&&dRat>1.8*TILE){
          walkToward(n,rat.x,rat.y,1.35,dt);
          n.activity='explain';n.activityPhase=(t*.6)%1;
        }else{
          n.ang=Math.atan2(rat.y-n.y,rat.x-n.x);
          stop(n);
          n.activity='greet';n.activityPhase=(t*.5)%1;
        }
      }else{
        const cat=nearestCat(n.x,n.y,14*TILE);
        if(cat){
          walkToward(n,cat.x,cat.y,2.8,dt);
          n.activity='explain';n.activityPhase=(t*.9)%1;
          if(gap(n,cat)<1.8*TILE)stunNPC(cat,1.2);
        }else{
          walkAway(n,ev.x,ev.y,3.2,dt);
        }
      }
    },
    // 网红主播 / 摄影师 / 记者 / 观鸟老法师，举手机拍照闪光；见主角自动把镜头对准主角；扰乱后边退边抢救手机
    photographer(n,r,dt,t,ev,background){
      if(!r.disrupted){
        const target=!background&&gap(n,rat)<9*TILE?rat:ev;
        n.ang=Math.atan2(target.y-n.y,target.x-n.x);
        stop(n);
        n.activity='photo';n.activityPhase=(t*.55+r.phase)%1;
        if(Math.sin(t*3.2+r.phase)>.92)n.flash=.18;
      }else{
        walkAway(n,ev.x,ev.y,2.7,dt);
        n.activity='phoneCheck';n.activityPhase=(t*.8)%1;
      }
    },
    // 画大饼老板 / 团建老板 / 验收员，在队伍前来回踱步激情演讲；扰乱后立刻狼狈逃离现场
    boss_lecture(n,r,dt,t,ev){
      if(!r.disrupted){
        if(r.tag==='lectern'){
          // 固定话筒前只转身讲解。受到惊扰后仍由原来的避障与逃跑动作接管。
          stop(n);
          turnToward(n,r.homeAng+Math.sin(t*.86+r.phase)*.16,dt);
        }else{
          const ox=Math.cos(t*.9+r.phase)*1.4*TILE, oy=Math.sin(t*.9+r.phase)*.5*TILE;
          walkToward(n,r.homeX+ox,r.homeY+oy,1.2,dt);
        }
        n.activity='explain';n.activityPhase=(t*.7)%1;
      }else{
        walkAway(n,ev.x,ev.y,3.6,dt);
        n.activity=null;
      }
    },
    // 摸鱼员工 / 偷睡白领 / 打盹保安 / 刷手机私教 / 疲惫小丑，平时摸鱼打盹，扰乱后欢呼下班并主动挡猫
    slacker_worker(n,r,dt,t,ev){
      if(!r.disrupted){
        stop(n);
        n.activity=r.idleActivity||'doze';
        n.activityPhase=(t*.35+r.phase)%1;
      }else{
        n.seatMix=0;
        const cat=nearestCat(n.x,n.y,13*TILE);
        if(cat&&t-r.disruptAt<5.5){
          walkToward(n,cat.x,cat.y,3.1,dt);
          n.activity='greet';n.activityPhase=(t*1.1)%1;
          if(gap(n,cat)<1.7*TILE)stunNPC(cat,1.4);
        }else{
          walkAway(n,ev.x,ev.y,2.9,dt);
          n.activity='greet';n.activityPhase=(t*.9)%1;
        }
      }
    },
    // 排队/抢购队列（抢鸡蛋、奶茶长龙、外卖柜社畜、挤门族），平时焦躁看手机，扰乱后争抢散开
    queue_mob(n,r,dt,t,ev){
      if(!r.disrupted){
        stop(n);
        n.ang=r.homeAng+Math.sin(t*1.4+r.phase)*.22;
        n.activity=r.id%2?'phoneCheck':'survey';
        n.activityPhase=(t*.45+r.phase)%1;
      }else{
        const ang=r.phase+Math.sin(t*2.2+r.id)*1.1;
        walkToward(n,ev.x+Math.cos(ang)*4.2*TILE,ev.y+Math.sin(ang)*4.2*TILE,3.2,dt);
        n.activity=null;
      }
    },
    // 维权群众（车主/食客/顾客），平时争论；扰乱后真实满街追击跑路摊主/老板
    protester(n,r,dt,t,ev){
      if(!r.disrupted){
        stop(n);
        n.ang=Math.atan2(ev.y-n.y,ev.x-n.x);
        n.activity='explain';n.activityPhase=(t*.75+r.phase)%1;
      }else if(r.targetNpc&&!r.targetNpc.dead){
        walkToward(n,r.targetNpc.x,r.targetNpc.y,3.5,dt);
        n.activity='greet';n.activityPhase=(t*1.1)%1;
      }else{
        walkToward(n,ev.x+Math.cos(t*2+r.phase)*2.5*TILE,ev.y+Math.sin(t*2+r.phase)*2.5*TILE,2.8,dt);
      }
    },
    // 跑路老板 / 刺客摊主 / 托儿，扰乱后全力冲刺逃离现场与维权群众
    fleeing_scammer(n,r,dt,t,ev){
      if(!r.disrupted){
        stop(n);
        n.activity='greet';n.activityPhase=(t*.5)%1;
      }else{
        walkAway(n,ev.x,ev.y,4.1,dt);
        n.activity=null;
      }
    },
    // 主动拦猫专家（加班程序员/宠物心理师/抢钻戒亲友），扰乱后锁定追击猫死死缠住控场
    cat_blocker(n,r,dt,t,ev){
      if(!r.disrupted){
        stop(n);
        n.activity=r.idleActivity||'survey';
        n.activityPhase=(t*.45+r.phase)%1;
      }else{
        const cat=nearestCat(n.x,n.y,18*TILE);
        if(cat&&t-r.disruptAt<6.5){
          walkToward(n,cat.x,cat.y,4.0,dt);
          if(gap(n,cat)<1.7*TILE){
            stunNPC(cat,1.6);
            cat.hunt=0;
          }
        }else{
          walkToward(n,ev.x+Math.cos(t*1.8+r.phase)*3*TILE,ev.y+Math.sin(t*1.8+r.phase)*3*TILE,2.6,dt);
        }
      }
    },
    // 跨区环卫员 / 卫生督导，持续执行真实 mop 清扫动作；扰乱后沿界线暴走清扫
    sweeper_rival(n,r,dt,t,ev){
      n.state='mop';
      if(!r.disrupted){
        stop(n);
        n.ang=r.homeAng+Math.sin(t*2.4+r.phase)*.45;
      }else{
        const px=ev.x+Math.cos(t*2.5+r.phase)*2.4*TILE, py=ev.y+Math.sin(t*2.5+r.phase)*2.4*TILE;
        walkToward(n,px,py,2.6,dt);
        n.state='mop';
      }
    },
    // 街头表演者 / 铜人 / 广场舞 / 太极，铜人彻底纹丝不动直到破功暴走；舞者节奏列队律动
    performer(n,r,dt,t,ev){
      if(!r.disrupted){
        if(r.tag==='bronze'){
          stop(n);n.ang=r.homeAng;n.activity=null;
        }else if(r.tag==='taichi'){
          stop(n);
          n.ang=r.homeAng+Math.sin(t*1.1+r.phase)*.55;
          n.activity='greet';n.activityPhase=(t*.25)%1;
        }else{
          const ox=Math.cos(t*3.2+r.phase)*.45*TILE, oy=Math.sin(t*3.2+r.phase)*.45*TILE;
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
    },
    // 就座受害者（按摩椅/理发椅/麻将桌/钓鱼佬/拍菜同伴），平时坐姿，扰乱或座椅损毁后弹起逃离或气急踱步
    seated_victim(n,r,dt,t,ev){
      if(r.rowWalk)return walkRow(n,r,dt);
      const seatGone=ev.part?.broken||ev.destroyed;
      if(seatGone)r.disrupted=true;
      if(!r.disrupted){
        const row=r.seatAnchor?.row;
        n.seatMix=r.seatAnchor&&(!row||row.broken||row._hidden)?0:1;
        stop(n);n.ang=r.homeAng;
        n.activity=r.idleActivity||null;
      }else{
        n.seatMix=0;
        if(r.tag==='flee'||seatGone)walkAway(n,ev.x,ev.y,3.8,dt);
        else{
          const px=r.homeX+Math.cos(t*3+r.phase)*1.6*TILE, py=r.homeY+Math.sin(t*3+r.phase)*1.6*TILE;
          walkToward(n,px,py,2.2,dt);
          n.activity='explain';n.activityPhase=(t*.9)%1;
        }
      }
    },
    // 搬家摆烂师傅，扰乱后一人直接坐沙发躺平，另一人掏手机溜达；沙发损毁则起身离开
    mover_slacker(n,r,dt,t,ev){
      const sofaGone=ev.part?.broken||ev.destroyed;
      if(!r.disrupted){
        stop(n);n.ang=r.homeAng;
      }else if(r.tag==='sitter'&&!sofaGone){
        if(gap(n,ev)<1.35*TILE || walkToward(n,ev.x,ev.y,2.4,dt)){
          n.seatMix=1;stop(n);
          n.activity='phoneCheck';n.activityPhase=(t*.4)%1;
        }
      }else{
        n.seatMix=0;
        walkAway(n,ev.x,ev.y,1.6,dt);
        n.activity='phoneCheck';n.activityPhase=(t*.5)%1;
      }
    },
    // 警惕守卫（HR打卡/物业通缉令/贵宾犬主/门童），盯着主角/现场，扰乱后追猫打卡或围着现场团团转
    chaser_guard(n,r,dt,t,ev){
      if(!r.disrupted){
        stop(n);
        n.ang=gap(n,rat)<9*TILE?Math.atan2(rat.y-n.y,rat.x-n.x):r.homeAng;
        n.activity='survey';n.activityPhase=(t*.5+r.phase)%1;
      }else{
        const cat=nearestCat(n.x,n.y,14*TILE);
        if(r.tag==='hr'&&cat){
          walkToward(n,cat.x,cat.y,3.3,dt);
          if(gap(n,cat)<1.7*TILE)stunNPC(cat,1.5);
        }else{
          const px=ev.x+Math.cos(t*3.2+r.phase)*2.2*TILE, py=ev.y+Math.sin(t*3.2+r.phase)*2.2*TILE;
          walkToward(n,px,py,2.6,dt);
        }
      }
    },
    // 公园喊山复读大爷 / 象棋老头，整齐挥臂呼喊，扰乱后仍闭眼复读“有老鼠！我健康！”
    elder_echo(n,r,_dt,t,_ev,background){
      stop(n);
      n.ang=r.homeAng+Math.sin(t*2+r.phase)*.2;
      n.activity='greet';n.activityPhase=(t*(r.disrupted?1.2:.6)+r.phase)%1;
      if(!background&&r.disrupted&&t>=r.nextTalk&&gap(n,rat)<18*TILE){
        r.nextTalk=t+2.2+Math.random()*1.5;
        const line=r.disruptLines.length?r.disruptLines[Math.floor(Math.random()*r.disruptLines.length)]:'有老鼠！我健康！我长寿！';
        speak(n,line,1.8,'chat');
      }
    },
    // 医院大厅晕针壮汉 + 追赶护士，壮汉真冲刺逃跑，护士满大厅紧追不舍
    medical_chase(n,r,dt,t,ev){
      if(!r.disrupted){
        stop(n);n.ang=r.homeAng;
        n.activity=r.tag==='nurse'?'explain':'survey';
        n.activityPhase=(t*.6)%1;
      }else if(r.tag==='giant'){
        walkAway(n,ev.x,ev.y,4.3,dt);
        const cat=nearestCat(n.x,n.y,2.2*TILE);
        if(cat)stunNPC(cat,2.5);
      }else if(r.targetNpc&&!r.targetNpc.dead){
        walkToward(n,r.targetNpc.x,r.targetNpc.y,3.9,dt);
      }else{
        walkAway(n,ev.x,ev.y,3.0,dt);
      }
    },
    // 地铁站台/车厢奇遇乘客，随站台/车厢同步，扰乱后惊呼/鼓掌
    rider_passenger(n,r,_dt,t){
      stop(n);
      n.activity=r.disrupted?'greet':(r.idleActivity||'survey');
      n.activityPhase=(t*(r.disrupted?1.1:.5)+r.phase)%1;
    },
    // 主线捕鼠保安，接入统一 NPC 骨骼与踩屎/榴莲臭气/着火物理；发现主角即展开真实追捕
    story_guard(n,r,dt,t,ev,background){
      if(!background&&n.stinkUntil&&n.stinkUntil>t){
        walkAway(n,rat.x,rat.y,1.4,dt);
        n.activity='coverMouth';n.activityPhase=(t*.8)%1;
        return;
      }
      // 梯口预览会暂时切换室内环境。保安在原层照常回岗，不能跨楼板追人或踢人。
      const watching=!background&&(r.tag==='indoor'?G.inBuilding&&!G.inBuilding.riding:!G.inBuilding);
      const canSee=!G.inHole&&watching&&G.floor===n.floor&&!(rat.hidden>0)&&
        actorSeesRat(n);
      const dRat=canSee?gap(n,rat):Infinity;
      if(canSee&&(r.disrupted||dRat<(r.aggroR||14*TILE))){
        if(!r.disrupted){
          r.disrupted=true;r.disruptAt=t;
          if(r.disruptLines.length)speak(n,r.disruptLines[0],3.0,'panic');
        }
        if(dRat<28*TILE||r.persistentChase){
          walkToward(n,rat.x,rat.y,5.4,dt);
          n.activity=null;
          if(dRat<22&&rat.inv<=0&&!rat.ride&&(rat.jumpY||0)<=.48&&
             actorSeesRat(n))npcKickRat(n);
          return;
        }
      }
      if(!walkToward(n,r.homeX,r.homeY,1.6,dt)){
        n.activity=null;
      }else{
        stop(n);
        n.ang=dRat<12*TILE?Math.atan2(rat.y-n.y,rat.x-n.x):r.homeAng;
        n.activity='survey';n.activityPhase=(t*.45+r.phase)%1;
      }
    }
  };
  function act(n,dt,background){
    const r=n.eventNpc,t=G.t;
    // 周期性日常台词（仅近景触发，不刷屏）
    if(!background&&!r.disrupted&&r.idleLines.length&&t>=r.nextTalk&&gap(n,rat)<15*TILE){
      r.nextTalk=t+6+Math.random()*6;
      speak(n,r.idleLines[Math.floor(Math.random()*r.idleLines.length)],2.4,'chat');
    }

    roles[r.ai](n,r,dt,t,r.owner,background);
  }
  return {act,roles,walkToward};
}
