// 命中和反馈在这里交接，暂停时不推进攻击。
const PursuitCombat=(()=>{
  const query={blocked:isBlockedAt,sight:lineOfSight};
  function windup(u,def,p){
    PursuitAttack.windup(u,def,p,rat,G.t,query);
    sfx.warn();
  }
  function strike(u,a,dt){
    if (a.hit || rat.inv>0 || rat.dashT>0 || !PATROL3.sees(u)) return;
    if (u.role!=='drone' && ((rat.jumpY||0)>.48 || rat.rideCar)) return;
    const dx=rat.x-u.x, dy=rat.y-u.y, d=Math.hypot(dx,dy);
    if (a.halfAngle){
      if (d>a.range || dx*Math.cos(u.ang)+dy*Math.sin(u.ang)<d*Math.cos(a.halfAngle)) return;
    } else if (dist(a.x,a.y,rat.x,rat.y)>a.radius) return;
    if (u.role==='drone'){
      a.hit=true;
      G.pursuit.markUntil=G.t+4;
      PursuitRegions.spot(G.pursuit);
      sfx.warn();
      return;
    }
    if (u.role==='dog' && d>HERO3.catchRange(u,30))return;
    if (u.role==='vacuum' && d>30){
      const k=Math.min(d-25,dt*245)/d;
      const px=rat.x, py=rat.y;
      rat.x-=dx*k; rat.y-=dy*k;
      resolveTile(rat,11,px,py);
      return;
    }
    a.hit=true;
    if (u.role==='broom' || u.role==='thrower'){
      const sweep=u.role==='broom';
      if (sweep){
        pushMouse(u.ang,60);
      }
      rat.dazed=sweep ? .55 : 1.05;
      rat.stamina=Math.max(0,rat.stamina-(sweep ? 24 : 36));
      rat.inv=.68;
      G.combo=0; G.comboT=0;
      G.shake=.85; G.shakeT=.15; G.flash=.14;
      popText(rat.x,rat.y-24,sweep ? '扫飞！' : '砸晕！','#ff9873',20);
      sfx.npcHitRat();
    } else {
      Capture.catchPursuer(u);
    }
  }

  function attack(u, def, dt){
    const a=u.attack;
    const activated=PursuitAttack.advance(u,def,dt);
    if(!u.attack)return;
    if(activated){
      if (u.role==='tank'){
        a.hit=true;
        PursuitTank.fireTankShell(u,a);
        return;
      }
      if (u.role==='thrower' || u.role==='army'){
        burst(a.x,a.y,12,u.role==='army'?'#d6e2ab':'#de8954',160);
        sfx.hitBreak();
      } else if(!u.altitude)sfx.npcSwat(u.role==='broom' ? 'sweep' : 'grab');
    }
    if (a.phase==='active' && u.role!=='tank'){
      if(u.role==='dog' && !a.hit)PATROL3.pounce(u,a,dt);
      strike(u,a,dt);
    }
  }
  return {windup,attack};
})();
