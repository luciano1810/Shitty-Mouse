// 角色只对同一楼层的设施作出反应，沿用既有避险、行走和维修任务。
function npcService({repairTasks,cashPiles,attractZones,evacScopes,currentScope,getPlan,safety,completeRepair}){
  const T=TILE,now=()=>G.t;
  function steerNpcToward(n, tx, ty, speed, dt) {
    const dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy);
    if (d < 4) { n.vx = 0; n.vy = 0; return d; }
    const step = Math.min(d, speed * dt);
    if(!safety.canApproach(n,n.x+dx/d*step,n.y+dy/d*step)){
      n.vx=n.vy=0;
      return Infinity;
    }
    const vx = (dx / d) * speed, vy = (dy / d) * speed;
    n.vx = vx; n.vy = vy;
    n.ang = Math.atan2(dy, dx);
    const x=n.x,y=n.y;
    stepPedestrian(n,dx/d*step,dy/d*step,12);
    safety.finishStep(n,x,y);
    const travelled=Math.hypot(n.x-x,n.y-y);
    n.walkSpeed=dt>0?travelled/dt:0;
    humanStride(n,travelled/T,dt);
    return Math.hypot(tx-n.x,ty-n.y);
  }
  function sayBubble(n,txt,dur){
    n.bubble={txt,life:dur,max:dur};
  }
  function releaseTask(n) {
    if(n._wsTask?.claimer===n)n._wsTask.claimer=null;
    n._wsTask=null;
  }
  function moveNpc(n, dt, background) {
    if (background || n.dead || n.rail || n.airportStaff || n.eventNpc || Passengers.riding(n) || n.state==='mop') return false;
    const scope = currentScope();

    // 1) 室内火警/喷淋疏散
    const evacUntil = evacScopes.get(scope) || 0;
    if (G.inBuilding && evacUntil > now()) {
      const plan = getPlan();
      const ex = plan?.exit || plan?.stairs;
      if (ex) {
        const tx = ((ex.gx ?? ex.x) + 0.5) * T, ty = ((ex.gy ?? ex.y) + 0.5) * T;
        if ((n._evacLine || 0) < now()) {
          n._evacLine = now() + 4.2;
          sayBubble(n, Math.random() < 0.5 ? '喷淋开了！快往楼梯口撤！' : '火警响了！别管文件了快跑！', 2.4);
        }
        const d = steerNpcToward(n, tx, ty, 132, dt);
        if (d < 1.2 * T) { n.vx = 0; n.vy = 0; }
        return true;
      }
    }

    // 2) 钞票疯抢（最高优先级人群奇观：形成天然人墙）
    if (cashPiles.length) {
      let pile = n._wsCash;
      if (pile && (!cashPiles.includes(pile) || pile.scope !== scope || pile.life <= 0 || !safety.canApproach(n,pile.x,pile.y,pile.base,scope))) {
        pile.grabbers.delete(n);
        n._wsCash = null; pile = null;
      }
      if (!pile) {
        for (const p of cashPiles) {
          if (p.scope !== scope || p.grabbers.size >= 8 || !safety.canApproach(n,p.x,p.y,p.base,scope)) continue;
          if (Math.hypot(p.x - n.x, p.y - n.y) < 18 * T) {
            p.grabbers.add(n); n._wsCash = p; pile = p;
            sayBubble(n, Math.random() < 0.5 ? '哇！满地真钞！先捡为敬！' : '别挤别挤！那张百元大钞我的！', 2.8);
            break;
          }
        }
      }
      if (pile) {
        const idx = Array.from(pile.grabbers).indexOf(n);
        const a = (idx * 2.399) + Math.sin(now() * 1.6 + idx) * 0.35;
        const tx = pile.x + Math.cos(a) * 1.15 * T;
        const ty = pile.y + Math.sin(a) * 1.15 * T;
        const d = steerNpcToward(n, tx, ty, 128, dt);
        if (d < 0.45 * T) {
          n.ang = Math.atan2(pile.y - n.y, pile.x - n.x);
          if ((n._cashShout || 0) < now()) {
            n._cashShout = now() + 3.4;
            sayBubble(n, Math.random() < 0.5 ? '捡到两张！' : '这 ATM 发疯了！', 2.0);
          }
        }
        return true;
      }
    }

    // 3) NPC 真实扶正 / 清理 / 关阀 / 抢修任务（受惊吓的店员/保洁也会立刻过来收拾，除非真的吓跑 flee）
    if (repairTasks.length && n.state === 'walk') {
      let task = n._wsTask;
      if (task && (!repairTasks.includes(task) || task.scope !== scope || task.claimer !== n)) {
        n._wsTask = null; task = null;
      }
      if (!task && (!n._wsClaimCd || n._wsClaimCd < now())) {
        const prefer = n.kind === 'staff' || n.kind === 'guard' || n.kind === 'chef' || n.siteWorker || n.persona?.mop;
        const maxDist = prefer ? 22 * T : 13 * T;
        let best = null, bestD = maxDist;
        for (const rt of repairTasks) {
          if (rt.scope !== scope || rt.claimer || !safety.canApproach(n,rt.x,rt.y,rt.base,scope)) continue;
          const d = Math.hypot(rt.x - n.x, rt.y - n.y);
          if (d < bestD) { bestD = d; best = rt; }
        }
        if (best) {
          best.claimer = n;
          n._wsTask = best;
          task = best;
          sayBubble(n, best.kind === 'hydrant' ? '谁把消防栓拧开了！快去关阀！'
            : best.kind === 'electric' ? '冒火花了！先断电抢修！'
            : '唉，谁又弄翻了，我去扶起来…', 2.8);
        } else {
          n._wsClaimCd = now() + 1.4;
        }
      }
      if (task) {
        if(!safety.canApproach(n,task.x,task.y,task.base,scope)){
          releaseTask(n);
          return false;
        }
        const d = steerNpcToward(n, task.x, task.y, 92, dt);
        if (d <= 1.55 * T) {
          n.vx = 0; n.vy = 0;
          n.ang = Math.atan2(task.y - n.y, task.x - n.x);
          task.progress += dt;
          if ((n._repShout || 0) < now()) {
            n._repShout = now() + 2.2;
            sayBubble(n, task.label + '中…', 1.8);
          }
          if (task.progress >= task.dur) {
            completeRepair(task, n);
            n._wsTask = null;
          }
        }
        return true;
      }
    }

    // 4) 电话亭 / 街头钢琴 / 唱机吸引路人驻足互动
    if (attractZones.length && n.state === 'walk' && !(n.fear > 0.5)) {
      for (const az of attractZones) {
        if (az.scope !== scope) continue;
        const cap = az.kind === 'phone' ? 2 : 5;
        if (!az.visitors.has(n) && az.visitors.size >= cap) continue;
        const d = Math.hypot(az.x - n.x, az.y - n.y);
        if (d > az.r * T) continue;
        az.visitors.add(n);
        if (d > 1.8 * T) {
          steerNpcToward(n, az.x, az.y, 82, dt);
        } else {
          n.vx = 0; n.vy = 0;
          n.ang = Math.atan2(az.y - n.y, az.x - n.x);
          if ((n._attShout || 0) < now()) {
            n._attShout = now() + 4.5;
            sayBubble(n, az.kind === 'phone' ? '喂？谁打公用电话啊？' : '嘿，这曲子挺带劲！', 2.4);
          }
        }
        return true;
      }
    }

    return false;
  }

  return {moveNpc,releaseTask};
}
