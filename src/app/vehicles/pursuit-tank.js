// 坦克的道路占地、炮塔和炮弹。追捕调度只决定何时派遣、跟踪和发射。
const PursuitTank=(()=>{
  const {stand:stop}=PursuitRules;
  function tankTileFree(tx,tz){
    const ix=Math.floor(tx), iz=Math.floor(tz);
    if(CITY3D.isSea?.(ix,iz) || TIDE_SITE.airfield(ix,iz) || TIDE_SITE.sanctuary(ix,iz))return false;
    if(CITY3D.railBedAt?.(ix,iz) || CITY3D.bridgeAt?.(ix,iz) || CITY3D.railMarginAt?.(ix,iz))return false;
    if(CITY3D.worksite?.contains?.(ix,iz,0))return false;
    const b=CITY3D.buildingAt?.(ix,iz);
    if(b && !CITYBREACH.ruined(b.id))return false;
    const ch=tileFloorKind(ix,iz);
    return ch!=='#' && ch!=='~' && ch!=='w2' && ch!=='V' && ch!=='w' && ch!=='X';
  }
  function tankClear(x,y,r=54,ang=null){
    const cx=x/TILE, cz=y/TILE;
    if(!tankTileFree(Math.floor(cx),Math.floor(cz)))return false;
    if(ang!=null){
      const ca=Math.cos(ang), sa=Math.sin(ang);
      const hl=2.15, hw=1.35;
      for(const [u,v] of [[hl,hw],[hl,-hw],[-hl,hw],[-hl,-hw],[hl,0],[-hl,0],[0,hw],[0,-hw]]){
        if(!tankTileFree(Math.floor(cx+ca*u-sa*v),Math.floor(cz+sa*u+ca*v)))return false;
      }
      return true;
    }
    const rm=r/TILE;
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      if(!tankTileFree(Math.floor(cx+Math.cos(a)*rm),Math.floor(cz+Math.sin(a)*rm)))return false;
    }
    return true;
  }
  function arrivalTank(p,target,location){
    const cx=Math.floor(target.x/TILE), cy=Math.floor(target.y/TILE);
    let best=null, score=-Infinity;
    for(let dy=-18;dy<=18;dy+=2){
      for(let dx=-18;dx<=18;dx+=2){
        const r2=dx*dx+dy*dy;
        if(r2<36 || r2>324)continue;
        const x=(cx+dx+.5)*TILE, y=(cy+dy+.5)*TILE;
        if(!tankClear(x,y,62))continue;
        if(CL3.anyCarNear(x/TILE,y/TILE,3.6))continue;
        if(p.units.some(u=>dist(x,y,u.x,u.y)<2.8*TILE))continue;
        const road=onRoad(x,y);
        if(!road && location(x,y)!=='street')continue;
        const d=Math.sqrt(r2);
        const hidden=actorInView(x,y)?0:2.2;
        const v=-Math.abs(d-11.5)+(road?4.2:0)+hidden+1.1*Math.cos(Math.atan2(y-rat.y,x-rat.x)-rat.ang);
        if(v>score){score=v;best={x,y};}
      }
    }
    return best;
  }
  function wrapAng(a){
    return Math.atan2(Math.sin(a),Math.cos(a));
  }
  function tankGroundY(x,y){
    return CITYGAME.groundYAt(x,y) ?? CITY3D.walkHeightAt?.(x/TILE,y/TILE) ?? 0;
  }
  // 所有爆炸（包括自己发射的炮弹）按爆心到车体中心的距离判定。
  // 不走行人伤亡流程，连锁爆炸也只保留一次残骸。追击循环自行回收失效单位。
  function blast(at,r){
    const pursuit=G.pursuit;
    if(at.scope!=='street'||!pursuit?.map||pursuit.map!==MAP[0])return 0;
    let hits=0;
    for(const u of pursuit.units){
      if(u.role!=='tank'||u.dead||u.floor||Math.hypot(u.x/TILE-at.x,u.y/TILE-at.z)>r)continue;
      const base=tankGroundY(u.x,u.y);
      if(Math.abs(base-at.base)>1.3)continue;
      u.dead=true;u.attack=null;u.shell=null;u.engaged=false;
      stop(u);
      WRECK3.disabledTank(u,base);
      const p={scope:'street',x:u.x/TILE,z:u.y/TILE,base,y:base+1.03};
      WRECK3.scatter(p,'metal',12,1.3);
      WRECK3.plume(p,'wreck',4.8,1.46);
      WRECK3.scar(p,'metal');
      hits++;
    }
    return hits;
  }
  function tankSees(u,d){
    if(G.inHole || rat.hidden>0 || rat.inv>0 || u.floor!==G.floor)return false;
    if(d>18*TILE)return false;
    const steps=Math.max(1,Math.ceil(d/20));
    for(let i=1;i<steps;i++){
      const t=i/steps;
      const mx=Math.floor((u.x+(rat.x-u.x)*t)/TILE), mz=Math.floor((u.y+(rat.y-u.y)*t)/TILE);
      const b=CITY3D.buildingAt?.(mx,mz);
      if(b && !CITYBREACH.ruined(b.id))return false;
      if(tileFloorKind(mx,mz)==='#')return false;
    }
    return true;
  }
  function updateTurret(u,dt){
    const q=u.attack||u.last;
    const goal=q?Math.atan2(q.y-u.y,q.x-u.x):u.ang;
    const diff=wrapAng(goal-(u.turretAng??u.ang));
    u.turretAng=(u.turretAng??u.ang)+clamp(diff,-2.35*dt,2.35*dt);
    u.recoil=Math.max(0,(u.recoil||0)-dt*1.55);
    u.muzzleT=Math.max(0,(u.muzzleT||0)-dt);
    u.pitchKick=Math.max(0,(u.pitchKick||0)-dt*2.4);
  }
  function crushAhead(u,dt){
    u.crushT=(u.crushT||0)-dt;
    if(u.crushT>0 || (u.walkSpeed||0)<24)return;
    u.crushT=.20;
    const bx=(u.x+Math.cos(u.ang)*74)/TILE, bz=(u.y+Math.sin(u.ang)*74)/TILE;
    const by=tankGroundY(u.x,u.y);
    const at={x:bx,z:bz,y:by+.52,base:by,scope:'street'};
    if(!u.crushEvidence)u.crushEvidence=Evidence.begin('tank','坦克碾压误损',u,at);
    const hits=Evidence.within(u.crushEvidence,()=>
      CITYDAMAGE.area(at,1.85,true,{amount:18,cars:true,guards:true,tracks:true}));
    if(hits>0){
      u.pitchKick=Math.max(u.pitchKick||0,.32);
      WRECK3.scatter(at,'metal',8,1.15);
      WRECK3.plume(at,'dust',.9,1.05);
      if(dist(u.x,u.y,rat.x,rat.y)<22*TILE){
        sfx.hitBreak();
        G.shake=Math.max(G.shake||0,.35);G.shakeT=Math.max(G.shakeT||0,.1);
        if(Math.random()<.35)addText(bx*TILE,bz*TILE-30,'坦克碾过去了！','#ffd080',14);
      }
    }
  }
  function chaseTank(u,def,dt,clear,d){
    u.state=clear?'chase':'search';
    // 停稳开炮：进入最佳炮击距离且有视线时刹车瞄准。
    if(clear && d<def.range*.66 && d>def.minRange){
      const drag=Math.exp(-dt*7);
      u.vx*=drag;u.vy*=drag;
      u.walkSpeed=Math.hypot(u.vx,u.vy);
      return;
    }
    const q=clear?rat:u.last;
    if(!q||!clear&&dist(u.x,u.y,q.x,q.y)<2*TILE){stop(u);return;}
    let gx=q.x, gy=q.y;
    if(!clear || u.stuck>.45){
      u.pathT-=dt;
      if(u.pathT<=0){
        u.pathT=.65;
        u.path=findPath(u.x,u.y,gx,gy,0,false,(tx,tz)=>!tankTileFree(tx,tz),640)||[];
      }
      while(u.path.length && dist(u.x,u.y,u.path[0].x,u.path[0].y)<44)u.path.shift();
      if(u.path.length){gx=u.path[0].x;gy=u.path[0].y;}
    }else{
      u.path.length=0;u.pathT=0;
    }
    const want=Math.atan2(gy-u.y,gx-u.x);
    let diff=wrapAng(want-u.ang);
    // 前方贴墙时往空侧偏转，避免卡死在建筑转角。
    const probeDist=86;
    if(!tankClear(u.x+Math.cos(u.ang)*probeDist,u.y+Math.sin(u.ang)*probeDist,54,u.ang)){
      const leftOk=tankClear(u.x+Math.cos(u.ang+.75)*probeDist,u.y+Math.sin(u.ang+.75)*probeDist,54,u.ang+.75);
      const rightOk=tankClear(u.x+Math.cos(u.ang-.75)*probeDist,u.y+Math.sin(u.ang-.75)*probeDist,54,u.ang-.75);
      if(leftOk && !rightOk)diff=1.1;
      else if(rightOk && !leftOk)diff=-1.1;
      else diff=diff>=0?1.2:-1.2;
    }
    u.ang=wrapAng(u.ang+clamp(diff,-1.65*dt,1.65*dt));
    const align=Math.max(0,Math.cos(diff));
    const targetSpeed=def.speed*(.25+.75*align);
    const accel=1-Math.exp(-dt*4.5);
    u.vx+=(Math.cos(u.ang)*targetSpeed-u.vx)*accel;
    u.vy+=(Math.sin(u.ang)*targetSpeed-u.vy)*accel;
    const px=u.x, py=u.y;
    const nx=px+u.vx*dt, ny=py+u.vy*dt;
    if(tankClear(nx,ny,54,u.ang)){
      u.x=nx;u.y=ny;
    }else if(tankClear(nx,py,54,u.ang)){
      u.x=nx;u.vy*=-.2;
    }else if(tankClear(px,ny,54,u.ang)){
      u.y=ny;u.vx*=-.2;
    }else{
      u.vx*=.2;u.vy*=.2;
    }
    const moved=dist(px,py,u.x,u.y);
    u.walkSpeed=dt?moved/dt:0;
    u.trackDist=(u.trackDist||0)+moved/TILE;
    u.stuck=moved<def.speed*dt*.12?u.stuck+dt:0;
    crushAhead(u,dt);
  }
  function fireTankShell(u,a){
    const ang=u.turretAng??u.ang;
    const gY=tankGroundY(u.x,u.y);
    // 炮管路径检测：若炮管穿入紧贴的薄墙，炮弹直接从墙体表面引爆，不穿墙打出。
    let muzzleD=168;
    for(let md=60;md<=168;md+=24){
      const bx=Math.floor((u.x+Math.cos(ang)*md)/TILE), bz=Math.floor((u.y+Math.sin(ang)*md)/TILE);
      const b=CITY3D.buildingAt?.(bx,bz);
      if(b && !CITYBREACH.ruined(b.id)){ muzzleD=md; break; }
    }
    const sx=u.x+Math.cos(ang)*muzzleD, sy=u.y+Math.sin(ang)*muzzleD, sz=gY+1.68;
    const tz=tankGroundY(a.x,a.y)+.25;
    const dM=Math.max(2,dist(sx,sy,a.x,a.y)/TILE);
    const dur=clamp(dM/26,.14,.74);
    const arc=Math.min(1.75,dM*.065);
    const ev=Evidence.begin('tank','坦克炮击误损',null,{x:a.x/TILE,z:a.y/TILE});
    u.shell={
      x:sx, y:sy, z:sz, base:gY,
      x0:sx, y0:sy, z0:sz,
      tx:a.x, ty:a.y, tz,
      t:0, dur, arc, ang,
      vx:(a.x-sx)/dur, vy:(a.y-sy)/dur, vz:0,
      evidence:ev
    };
    u.recoil=1;u.muzzleT=.24;u.pitchKick=1;u.shots=(u.shots||0)+1;
    const mAt={x:sx/TILE,z:sy/TILE,y:sz,base:gY,scope:'street',dx:Math.cos(ang),dz:Math.sin(ang)};
    WRECK3.scatter(mAt,'fire',18,1.6);
    WRECK3.plume(mAt,'dust',1.45,1.4);
    burst(sx,sy,14,'#ffb84d',260);
    sfx.tankFire(u.x,u.y);
    addNoise(72,u.x,u.y,mAt);
    if(dist(u.x,u.y,rat.x,rat.y)<30*TILE){
      G.shake=Math.max(G.shake||0,.82);G.shakeT=Math.max(G.shakeT||0,.22);
      C3.kick(.72,.22);
      popText(u.x,u.y-48,'开炮！','#ff8c42',21);
    }
  }
  function detonateTankShell(u,s,hitKind){
    const px=s.x, py=s.y, wx=px/TILE, wz=py/TILE;
    const base=tankGroundY(px,py);
    const wy=Math.max(base+.45,s.z);
    const at={x:wx,z:wz,y:wy,base,scope:'street',fromRat:true};
    const prevBroken=G.broken||0, prevWalls=G.wallsBroken||0, prevCars=G.carCrashes||0;
    const prevLoss=G.pursuit?.loss||0;
    Evidence.within(s.evidence,()=>{
      const scale=.90+Math.random()*.28;
      WRECK3.carBlast({...at,shockRadius:13.5*scale,shockPower:5.2*scale},5.8*scale,null);
      WRECK3.scatter(at,'fire',Math.round(34*scale),2.05*scale);
      WRECK3.scatter(at,'stone',Math.round(26*scale),1.85*scale);
      WRECK3.plume(at,'wreck',6.2*scale,2.25*scale);
      CX.blast(px,py,0,{R:Math.round(215*scale),power:2.1,ignite:true,from:'tank',source:{ratCrash:true},lethal:92,base});
      if(hitKind==='building'){
        CITYBREACH.impact(at,4.2*scale,true,3);
      }
    });
    // 友军误伤：爆心附近尚未被炸死或抛飞的其他地面追兵会被冲击波掀翻。
    for(const v of G.pursuit?.units||[]){
      if(v===u || v.altitude || v.role==='tank' || v.dead || v.launched || v.burning || v.onFire)continue;
      const d=dist(px,py,v.x,v.y);
      if(d>215||!NpcSafety.sameLevel(v,at,1.3))continue;
      const a=Math.atan2(v.y-py,v.x-px);
      stop(v);
      beginHumanSlip(v,2.5,Math.cos(a)*290,Math.sin(a)*290);
      v.attack=null;v.cooldown=3.0;
      v.ratIncidentUntil=G.t+v.slipT;
      if(dist(v.x,v.y,rat.x,rat.y)<24*TILE)popText(v.x,v.y-28,'友军误伤！','#ffe08a',17);
    }
    if(dist(px,py,rat.x,rat.y)<32*TILE){
      sfx.carExplode();
      C3.kick(1.42,.36);
    }
    const collateral=(G.broken||0)-prevBroken+(G.wallsBroken||0)-prevWalls+(G.carCrashes||0)-prevCars;
    const deltaLoss=(G.pursuit?.loss||0)-prevLoss;
    if(!G.over && (collateral>0 || deltaLoss>=2000)){
      if(dist(px,py,rat.x,rat.y)<28*TILE){
        const label=deltaLoss>0?'炮弹打偏！误损 +¥'+deltaLoss.toLocaleString('zh-CN'):'误炸沿街设施！';
        popText(px,py-42,label,'#ffca6a',20);
      }
      CITY_NEWS.special('tankFire',{x:px,y:py,floor:0});
    }
  }
  function stepShell(u,dt){
    const s=u.shell;
    if(!s)return;
    s.base=tankGroundY(u.x,u.y);
    const prevT=s.t;
    s.t=Math.min(s.dur,s.t+dt);
    const steps=Math.max(1,Math.ceil(dist(s.tx,s.ty,s.x0,s.y0)*(s.t-prevT)/(s.dur*26)));
    for(let i=1;i<=steps;i++){
      const ft=prevT+(s.t-prevT)*i/steps;
      const f=ft/s.dur;
      const nx=s.x0+(s.tx-s.x0)*f;
      const ny=s.y0+(s.ty-s.y0)*f;
      const nz=s.z0+(s.tz-s.z0)*f+4*s.arc*f*(1-f);
      s.vz=(nz-s.z)/Math.max(.001,(s.t-prevT)/steps);
      s.x=nx;s.y=ny;s.z=nz;
      const flown=dist(s.x0,s.y0,nx,ny);
      if(flown>12){
        const tx=Math.floor(nx/TILE), tz=Math.floor(ny/TILE);
        const b=CITY3D.buildingAt?.(tx,tz);
        if(b && !CITYBREACH.ruined(b.id) && nz<=(b.height||10)+.45){
          u.shell=null;detonateTankShell(u,s,'building');return;
        }
        // 检查是否半途砸中过路车辆！
        let hitCar=false;
        if(nz<2.25){
          CL3.impactCars(nx/TILE,nz,ny/TILE,2.2,(c,mesh)=>{
            if(!hitCar && mesh && !c.effect?.exploded &&
               CONTACT3.carHit(nx/TILE-c.x,ny/TILE-c.z,mesh.len*c.scale,mesh.wid*c.scale,c.yaw+(c.effect?.skid||0),.65)){
              hitCar=true;
            }
          });
        }
        if(hitCar){
          u.shell=null;detonateTankShell(u,s,'car');return;
        }
      }
      const gY=tankGroundY(nx,ny);
      if(f>=1 || nz<=gY+.08){
        s.z=Math.max(gY+.1,nz);
        u.shell=null;detonateTankShell(u,s,'ground');return;
      }
    }
  }
  function aimed(u){
    return Math.abs(wrapAng(Math.atan2(rat.y-u.y,rat.x-u.x)-(u.turretAng??u.ang)))<.52;
  }
  return {blast,arrivalTank,tankSees,updateTurret,chaseTank,fireTankShell,stepShell,aimed};
})();
