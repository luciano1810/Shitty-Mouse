/* 站内追击沿实际脚印穿越转角、扶手和轿门。静止面使用世界坐标，
   列车和直梯保存相对位置，关门时仍在外面的猫只能留在原地。 */
function stationCats(territory,rail,query){
  'use strict';
  const cats=new Set();
  let run=null,last=null;
  function remove(c){
    if(c.railCar)Passengers.leave(c);
    cats.delete(c);
  }
  function changeRun(next){
    for(const c of cats)remove(c);
    run=next;last=null;
  }
  function rest(c){
    c.cabinSlide=null;
    c.hunt=c.waiting=false;c.state='patrol';c.path=[];c.vx=c.vy=0;
  }
  function clear(){
    // 出站或切场只终止追踪。留在站内、轿厢和列车上的猫都保留最后的落脚点。
    last=null;rat.windowCat=null;
    if(run!==G.pursuit){changeRun(null);return;}
    for(const c of cats)if(c.hunt)rest(c);
  }
  function mark(z,x=rat.x,y=rat.y,h=z.y){
    const p={x,y,h,st:z.st,mode:z.mode,key:z.key,u:z.u,v:z.v,
      car:z.car||null,train:z.train||null,lift:z.lift||null,onTrack:z.onTrack};
    if(p.car)p.local=RailTrain.local(p.car,x/TILE,h,y/TILE,{});
    return p;
  }
  function world(p){
    if(p.car){
      const local=RailTrain.world(p.car,p.local.x,p.local.y,p.local.z);
      p.x=local.x*TILE;p.y=local.z*TILE;p.h=local.y;
    }else if(p.lift)p.h=p.lift.y;
    return p;
  }
  function place(c,p){
    // 只记猫自己走过的轨道和检修梯，追丢后能原路退回站台。
    const prev=c.stepOn;
    if(!p.onTrack)c.railBack=null;
    else if(c.hunt && prev && !prev.car && !prev.lift){
      if(!prev.onTrack)c.railBack=[prev];
      else if(c.railBack && distance(c.railBack.at(-1),prev)>.35*TILE)c.railBack.push(prev);
    }
    c.stepOn=world(p);c.x=p.x;c.y=p.y;c.deckY=p.h;
    if(p.car!==c.railCar){
      if(p.car)Passengers.board(c,p.car,null);
      else Passengers.leave(c);
    }
    c.railStation=p.st;c.railLift=p.lift;c.onTrack=p.onTrack;
  }
  function distance(a,b){
    return Math.hypot(a.x-b.x,a.y-b.y,(a.h-b.h)*TILE);
  }
  function sameRide(a,b){
    return a.train===b.train && a.lift===b.lift;
  }
  function canPass(a,b){
    if(sameRide(a,b))return true;
    const lift=a.lift||b.lift,train=a.train||b.train;
    if((lift || train) && distance(a,b)>1.5*TILE)return false;
    if(lift && (lift.open<.32 || Math.abs(a.h-b.h)>.32))return false;
    if(train && (!train.open || Math.abs(a.h-b.h)>.32))return false;
    return true;
  }
  // 动作只在原来的通路判定拒绝上车时触发，不挪猫的落脚点，也不延后关门。
  function missDoor(c,a,b,target){
    const t=b.train;
    if(!t||!t.stop||t.open||a.mode!=='platform'||target.car!==b.car||
       distance(a,b)>1.54*TILE||distance(a,target)>3.4*TILE||!c.hunt)return;
    if(!(c.windowAfter>G.t)){
      c.windowAt=G.t;c.windowAfter=G.t+5;
      rat.windowCat={x:c.x,y:c.y,until:G.t+1.4};
      query.missedDoor();
    }
    c.ang=Math.atan2(target.y-c.y,target.x-c.x);
  }
  // 只有同一区域能直接走近的猫才接上脚印。对侧站台、上下层和隔壁车厢不互通。
  function notice(c,z,target){
    const a=c.stepOn,path=[];
    if(a.car!==target.car || a.lift!==target.lift)return false;
    if(!a.car && !a.lift && a.key!==z.key)return false;
    if(z.point){
      const steps=Math.ceil(Math.hypot(z.u-a.u,z.v-a.v)/.31);
      for(let i=1;i<steps;i++){
        const u=a.u+(z.u-a.u)*i/steps,v=a.v+(z.v-a.v)*i/steps;
        const q=z.point(u,v);
        if(!q)return false;
        path.push(mark({st:z.st,mode:z.mode,key:z.key,u,v,onTrack:z.onTrack},q.x*TILE,q.z*TILE,q.y));
      }
    }else if(distance(a,target)>1.5*TILE)return false;
    path.push(target);c.path=path;c.hunt=true;c.state='chase';
    return true;
  }
  function step(c,dt,target){
    const oldX=c.x,oldY=c.y;
    if(c._storyChaser&&sameRide(c.stepOn,target)&&distance(c.stepOn,target)<=1.65*TILE){
      c.vx=0;c.vy=0;
      c.ang=Math.atan2(target.y-c.y,target.x-c.x);
      return;
    }
    let left=(c._storyChaser?Math.min(c.def.speed,132):c.def.speed)*dt;
    while(left>0){
      const a=world(c.stepOn),b=world(c.path[0]||target);
      if(a.car!==b.car && b.car && !query.canEnter(c,b)){c.waiting=true;break;}
      if(!canPass(a,b)){c.waiting=true;missDoor(c,a,b,target);break;}
      c.waiting=false;
      const d=distance(a,b);
      if(c._storyChaser&&sameRide(a,target)&&distance(a,target)<=1.65*TILE)break;
      if(d>left){
        const k=left/d;
        // 走到门另一侧的落脚点才换乘，关门后不会被车厢或电梯隔空带走。
        const p=mark(a,a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k,a.h+(b.h-a.h)*k);
        if(a.key===b.key && a.u!=null && b.u!=null){
          p.u=a.u+(b.u-a.u)*k;p.v=a.v+(b.v-a.v)*k;
        }
        if(query.canStep(c,p.x,p.y,p.h))place(c,p);
        else c.waiting=true;
        break;
      }
      if(!query.canStep(c,b.x,b.y,b.h)){c.waiting=true;break;}
      place(c,b);
      if(!c.path.length)break;
      left-=d;c.path.shift();
    }
    c.vx=(c.x-oldX)/dt;c.vy=(c.y-oldY)/dt;
    if(!c.waiting&&Math.hypot(c.vx,c.vy)>1)c.ang=Math.atan2(c.vy,c.vx);
  }
  const catSlideBody={radius:.19,reach:.26,length:.26,tilt:0};
  function slideCat(c,z,dt){
    const vx=c.slideVX||0,vy=c.slideVY||0;
    let stepOn=c.stepOn;
    if(c.railCar){
      const car=c.railCar,yaw=car.rotation.y,co=Math.cos(yaw),si=Math.sin(yaw);
      let f=c.cabinSlide;
      if(!f){
        // 路径脚印还可能被别的追击者使用，滑动只改变本猫的局部坐标。
        c.stepOn=stepOn={...stepOn,local:{...stepOn.local}};
        const angle=c.ang+yaw,k=catScale(c.id);
        f=c.cabinSlide={angle,du:(co*vx-si*vy)/TILE,dv:(si*vx+co*vy)/TILE,
          body:{axisX:Math.cos(angle),axisZ:Math.sin(angle),radius:.29*k,reach:.28*k,offset:.10*k}};
      }
      // 滑倒动画向左侧翻。把碰撞中心随躯干偏移，落脚点仍以四爪中心计。
      const dx=-f.body.axisZ*f.body.offset,dz=f.body.axisX*f.body.offset;
      const spot=CabinSlip.slide(RailCabin.space(car),f,stepOn.local.x+dx,stepOn.local.z+dz,dt,3.2);
      stepOn.local.x=spot.x-dx;stepOn.local.z=spot.z-dz;
      place(c,stepOn);
      c.ang=f.angle-yaw;
      c.slideVX=(co*f.du+si*f.dv)*TILE;c.slideVY=(-si*f.du+co*f.dv)*TILE;
      return;
    }
    const dist=Math.hypot(vx,vy)*dt/TILE;
    const steps=Math.max(1,Math.ceil(dist/.07)),h=dt/steps;
    const damp=Math.exp(-3.2*h);
    const mode=stepOn?.mode;
    if((mode==='platform'||mode==='hall')&&stepOn.key===z.key&&z.point&&stepOn.u!=null&&stepOn.v!=null){
      const space=mode==='hall'?stepOn.st?.hallSpace:stepOn.st?.platformSpace;
      const p0=z.point(stepOn.u,stepOn.v);
      const duStep=z.point(stepOn.u+.05,stepOn.v)?.05:-.05;
      const dvStep=z.point(stepOn.u,stepOn.v+.05)?.05:-.05;
      const pu=z.point(stepOn.u+duStep,stepOn.v),pv=z.point(stepOn.u,stepOn.v+dvStep);
      if(p0&&pu&&pv){
        const ux=(pu.x-p0.x)/duStep,uz=(pu.z-p0.z)/duStep;
        const vxA=(pv.x-p0.x)/dvStep,vzA=(pv.z-p0.z)/dvStep;
        let du=(vx*ux+vy*uz)/TILE,dv=(vx*vxA+vy*vzA)/TILE;
        let u=stepOn.u,v=stepOn.v;
        for(let k=0;k<steps&&(du||dv);k++){
          du*=damp;dv*=damp;
          const tu=u+du*h,tv=v+dv*h;
          const okU=z.point(tu,v)&&(!space||FallBody.clear(space,catSlideBody,tu,v));
          if(okU)u=tu;else du=0;
          const okV=z.point(u,tv)&&(!space||FallBody.clear(space,catSlideBody,u,tv));
          if(okV)v=tv;else dv=0;
          if(!okU&&!okV){c.slideT=0;break;}
        }
        const q=z.point(u,v);
        if(q){
          const next=mark(stepOn,q.x*TILE,q.z*TILE,q.y);
          next.u=u;next.v=v;
          place(c,next);
        }
        c.slideVX=(du*ux+dv*vxA)*TILE;c.slideVY=(du*uz+dv*vzA)*TILE;
        return;
      }
    }
    let svx=vx,svy=vy,sx=c.x,sy=c.y;
    for(let k=0;k<steps&&(svx||svy);k++){
      svx*=damp;svy*=damp;
      const nx=sx+svx*h,ny=sy+svy*h;
      const clear=query.canStep(c,nx,ny,c.deckY)&&(mode!=='street'||!isBlockedAt(nx,ny,10));
      if(clear){sx=nx;sy=ny;}
      else{svx=svy=0;c.slideT=0;break;}
    }
    if(sx!==c.x||sy!==c.y)place(c,mark(stepOn,sx,sy,c.deckY));
    c.slideVX=svx;c.slideVY=svy;
  }
  function update(dt){
    const z=rail.catZone(),target=mark(z);
    if(run!==G.pursuit)changeRun(G.pursuit);
    // 站内没有常住猫。只有追到街面入口的同一只猫能跟进来，包括首帧已踏上楼梯的情况。
    if(!last && !z.lift && (z.mode==='lobby' || z.mode==='flight') && Math.abs(z.y-.13)<.35){
      const ground=c=>query.ground(c.x/TILE,c.y/TILE)||0;
      for(const c of territory.take(9,c=>Math.abs(ground(c)-.13)<.35 && lineOfSight(c.x,c.y,target.x,target.y))){
        c.rail=true;c.hunt=true;c.path=[target];c.pathT=0;
        place(c,mark({mode:'street',st:z.st,key:z.key},c.x,c.y,ground(c)));cats.add(c);
      }
    }
    // 小动物能钻进低踏板下方时，猫只跟到最近能站住的脚印，出来后继续追踪。
    const hold=z.trailBlocked && last?.mode==='platform';
    const moved=last && !hold && (last.mode!==target.mode || !sameRide(last,target) ||
      last.car!==target.car || distance(world(last),target)>.13*TILE);
    if(!last || moved)last=target;
    let near=0,hunters=0;
    const ready=[];
    for(const c of cats){
      if(c.dead){remove(c);continue;}
      if(c.railCar || c.railLift)place(c,c.stepOn);
      if(!c.hunt && (Math.abs(c.x-target.x)>16*TILE || Math.abs(c.y-target.y)>16*TILE))continue;
      const distanceToRat=distance(c.stepOn,target)/TILE;
      if(distanceToRat<16)near++;
      if(!c.hunt){
        if(!c.stun && distanceToRat<6.5)ready.push(c);
        continue;
      }
      tickTransitCat(c,dt);
      c.vx=c.vy=0;
      if(distanceToRat>19 || moved && c.path.length>=220 ||
          c.waiting && !sameRide(c.stepOn,target) && distanceToRat>4){
        rest(c);continue;
      }
      hunters++;
      if(moved)c.path.push(target);
      if(!dt || query.capturing() || rat.hidden>0)continue;
      if(c.slideT>0 && !c.waiting){
        slideCat(c,z,dt);
        continue;
      }
      c.cabinSlide=null;
      if(c.stun)continue;
      c.state='chase';
      step(c,dt,hold?last:target);
      query.slip(c,rail.actors().poops);
      if(!c._storyChaser && !c.stun && !z.crossing && !c.waiting && rat.inv<=0 && rat.dashT<=0 && (rat.jumpY||0)<=.48 &&
          sameRide(c.stepOn,target) && Math.abs(c.deckY-z.y)<.31 &&
          Math.hypot(c.x-rat.x,c.y-rat.y)<query.range(c))query.capture(c);
    }
    if(!z.trailBlocked && !z.crossing && !query.capturing() && rat.hidden<=0){
      for(const c of ready){
        if(hunters>=territory.huntLimit(run))break;
        if(notice(c,z,target))hunters++;
      }
    }
    return near;
  }
  // 列车和直梯在玩家离站后仍然运行，脱离追击的猫也继续走完撤离路线。
  function retreat(dt,liftExit){
    if(!dt || run!==G.pursuit)return;
    for(const c of cats){
      if(c.dead || c.hunt)continue;
      c.vx=c.vy=0;
      tickTransitCat(c,dt);
      if(c.stun)continue;
      if(c.onTrack && c.railBack?.length){
        const next=c.railBack.at(-1);
        step(c,dt,next);
        if(c.stepOn===next)c.railBack?.pop();
        continue;
      }
      if(c.railLift){
        if(c.railLift.phase!=='open'){c.path=[];continue;}
        if(!c.path.length)c.path=liftExit(c.railLift).map(p=>mark(p,p.x*TILE,p.z*TILE));
      }
      if(c.railCar){
        // 追丢后留在车厢里的猫在列车下次开门停站时下车离开，避免永久困在车厢中。
        const t=c.railCar.train;
        if(t && t.stop && t.open){
          remove(c);
          continue;
        }
      }
      if(c.path.length)step(c,dt,c.path.at(-1));
    }
  }
  function hitTrain(){
    if(run!==G.pursuit)return;
    for(const c of cats){
      if(c.dead || !c.onTrack || !query.trainAt(c.x/TILE,c.y/TILE,c.deckY,.19))continue;
      query.hit(c,null,true);query.release(c);remove(c);
    }
  }
  function visible(){
    if(run!==G.pursuit)return [];
    const live=[];
    for(const c of cats){
      if(c.dead)continue;
      if(c.railCar || c.railLift)place(c,c.stepOn);
      if(Math.abs(c.x-rat.x)<=32*TILE && Math.abs(c.y-rat.y)<=32*TILE)live.push(c);
    }
    return live;
  }
  function leave(){
    if(!last)return;
    if(run===G.pursuit && last.mode==='lobby' && !G.inBuilding && !G.floor && !rat.deck){
      for(const c of cats){
        if(!c.hunt || c.stepOn.key!==last.key || c.railLift || Math.abs(c.deckY-.13)>.33 ||
           Math.hypot(c.x-rat.x,c.y-rat.y)>9*TILE || territory.forbidden(c.x/TILE,c.y/TILE) || isBlockedAt(c.x,c.y,6))continue;
        remove(c);c.rail=false;c.railStation=null;c.stepOn=null;c.waiting=false;
        territory.arrive(c);
      }
    }
    clear();
  }
  // 第 5 章蓝线地铁突围专属：刷出一只真的在站台/车厢紧追不舍的大橘猫（可被香蕉屎滑倒，但永远差一步追不上！）
  function ensureStoryOrangeCat(){
    if(!rail.active())return null;
    if(run!==G.pursuit)changeRun(G.pursuit);
    const z=rail.catZone();
    if(!z||z.lift)return null;
    const target=mark(z);
    for(const c of cats){
      if(!c._storyChaser||c.dead)continue;
      if(c.hunt&&sameRide(c.stepOn,target)&&distance(c.stepOn,target)<18*TILE)return c;
      remove(c);
    }
    let sx=target.x, sy=target.y, sh=target.h, su=z.u, sv=z.v, placed=false;
    if(z.point&&z.u!=null&&z.v!=null){
      for(const [du,dv] of [[-3.2,0],[3.2,0],[0,-2.6],[0,2.6],[-1.8,0],[1.8,0],[0,-1.2],[0,1.2]]){
        const q=z.point(z.u+du,z.v+dv);
        if(q){sx=q.x*TILE;sy=q.z*TILE;sh=q.y;su=z.u+du;sv=z.v+dv;placed=true;break;}
      }
    }
    if(!placed){
      const cx=target.x-Math.cos(rat.ang||0)*3.2*TILE, cy=target.y-Math.sin(rat.ang||0)*3.2*TILE;
      if(!isBlockedAt(cx,cy,10)){sx=cx;sy=cy;}
    }
    const c=makeCat('orange',sx/TILE,sy/TILE,0);
    c.def={...c.def,speed:Math.min(c.def.speed,132)};
    c._storyChaser=true;
    c.rail=true;c.hunt=true;c.state='chase';c.path=[target];c.pathT=0;
    place(c,mark({...z,u:su,v:sv},sx,sy,sh));
    cats.add(c);
    return c;
  }
  function clearStoryOrangeCat(){
    for(const c of [...cats])if(c._storyChaser)remove(c);
  }
  return {update,visible,leave,clear,hitTrain,retreat,ensureStoryOrangeCat,clearStoryOrangeCat};
}
