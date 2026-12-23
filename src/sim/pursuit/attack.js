// 上一次瞄准的位置在前摇结束前保持固定。跨越前摇边界的这帧立即判定命中。
const PursuitAttack=(()=>{
  const {stand:stop}=PursuitRules;
  function windup(u,def,p,rat,now,query){
    let x=rat.x, y=rat.y;
    if (u.role==='tank'){
      // 坦克炮手过于热情地预判走位并带一点炮术散布，老鼠一变向就会打偏炸毁沿街目标。
      const tx=x+rat.vx*def.lead, ty=y+rat.vy*def.lead;
      const scatterAng=(u.shots||0)*2.399+now*3.7;
      const scatterR=16+(Math.hypot(rat.vx,rat.vy)>40?24:10);
      x=tx+Math.cos(scatterAng)*scatterR;
      y=ty+Math.sin(scatterAng)*scatterR;
      u.vx=u.vy=u.walkSpeed=0;
      u.attack={phase:'windup',progress:0,x,y,range:def.range,radius:def.radius,halfAngle:0};
      p.nextAttack=.95;
      return;
    }
    if (def.lead){
      const tx=x+rat.vx*def.lead, ty=y+rat.vy*def.lead;
      if (!query.blocked(tx,ty,9) && query.sight(x,y,tx,ty) && query.sight(u.x,u.y,tx,ty)){
        x=tx; y=ty;
      }
    }
    stop(u);
    u.ang=Math.atan2(y-u.y,x-u.x);
    u.attack = {phase:'windup',progress:0,x,y,range:def.range,
      radius:def.radius || 0, halfAngle:def.halfAngle || 0};
    // 错开不同追兵的预警，避免两只笼子叠在一起。
    p.nextAttack = u.role==='army' ? .89 : u.duty ? .70 : .48;
  }
  function advance(u,def,dt){
    const a=u.attack;
    a.progress += dt/(a.phase==='windup' ? def.windup : def.active);
    if (a.progress>=1){
      if (a.phase==='active'){
        u.attack=null; u.cooldown=def.cooldown;
        return;
      }
      a.phase='active'; a.progress=0;
      return true;
    }
    return false;
  }
  return {windup,advance};
})();
