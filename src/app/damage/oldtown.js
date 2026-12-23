/* =========================================================
   破坏
   ========================================================= */
// 直接、连带共用报价，区别只用于归因与警戒。
function damageObject(o, amount, indirect, fromRat = !indirect){
  if (!o || !o.breakable || o.broken) return false;
  if(typeof CITYDAMAGE!=='undefined' && !CITYDAMAGE.canDamageVehicle(o,fromRat))return false;
  if(o.family==='room' && typeof CITYDAMAGE!=='undefined')
    return CITYDAMAGE.damage(o,amount,indirect,fromRat);
  o.hp -= amount;
  o.hitFlash = 0.22;
  if(window.TideDynamics && o.hp>0 && !indirect)TideDynamics.dent({x:o.x+o.w/2,z:o.y+o.h/2,y:(G.floor?3.2:0)+.37},o.kind==='parkedcar'||o.kind==='parkedcar2'?'metal':'wood',o.hp);

  const px = (o.x + o.w/2)*TILE;
  const py = (o.y + o.h/2)*TILE;
  burst(px, py, 6, '#c8b596', 150);
  addNoise(9, px, py);

  if (o.hp > 0){
    if(indirect)return false;
    sfx.hitBreak();
    addText(px, py - 24, Math.max(1, Math.ceil(o.hp)) + ' 下', '#e0cba8', 11);
    G.shake = Math.max(G.shake, 0.3); G.shakeT = 0.07;
    return false;
  }

  const wasSolid = o.solid !== false;
  o.broken = true;
  o.solid = false;
  const name = o.floor === 1 ? 'attic' : 'ground';
  if (!G.pursuit || wasSolid) unmarkObj(MAP[name].grid, o);
  if(typeof CITYDAMAGE==='undefined')refreshFree(o.floor);
  else if(wasSolid)CITYDAMAGE.dirtyFloor(o.floor||0,o.x,o.y,o.x+(o.w||1)-1,o.y+(o.h||1)-1);
  breakReward(o, px, py, indirect, fromRat);
  if(typeof CITYDAMAGE!=='undefined')CITYDAMAGE.legacy(o,indirect,fromRat);
  return true;
}

function breakReward(o, px, py, indirect, fromRat){
  const fee=bookIncident(fromRat && 'broken',o.kind,{indirect,at:{x:px/TILE,z:py/TILE}});
  if (G.pursuit && fee && !indirect) G.pursuit.directBroken++;
  G.broken = (G.broken || 0) + 1;

  if (!G.pursuit && !indirect) popText(px, py - 20, '砸烂 ' + fee, '#ffd08a', 22);
  burst(px, py, 16, '#b8a288', 260);
  burst(px, py, 8, '#8a7458', 180);
  ring(px, py, '#e8d0a8', 4, 60, 0.35);
  sfx.crashBreak();
  G.shake = Math.max(G.shake, 0.7); G.shakeT = 0.12;
  G.hitStop = 0.03;
  addNoise(14, px, py);

  // 碎片
  for (let i=0;i<6;i++){
    const a = rnd(0, TAU), d = rnd(10, 44);
    addDebris(px + Math.cos(a)*d, py + Math.sin(a)*d, o.floor);
  }
}

function addDebris(x, y, floor){
  Stains.add({
    x, y, type:'debris', r: rnd(5, 9), life:0, runny:0,
    seed: rnd(0,TAU), smear:0, fresh:1, floor,
    washed:0, grip:0, hot:0, debris:true,
    onRoad:false, slipChance:0, flat:true
  });
}

/* ---- 墙：格子里的 '#' 也能打穿 ---- */
function damageWall(cx, cy, amount, indirect, fromRat = !indirect){
  if(typeof CITYDAMAGE!=='undefined'){
    if(G.inBuilding)return CITYDAMAGE.roomWall(cx,cy,amount,indirect,fromRat);
    if(!G.floor){
      const b=CITY3D.buildingAt(cx,cy);
      if(b)return CITYBREACH.hit(b,cx,cy,amount,indirect,fromRat);
    }
  }
  const g = MAP[G.floor].grid;
  if (cy<1||cy>ROWS-2||cx<1||cx>COLS-2) return false;
  if (g[cy][cx] !== '#') return false;

  const key = G.floor*ROWS*COLS + cy*COLS + cx;
  G.wallHp = G.wallHp || {};
  const before = G.wallHp[key] ?? 5, hp = before - amount;
  const px = cx*TILE + TILE/2, py = cy*TILE + TILE/2;

  if (hp > 0){
    G.wallHp[key] = hp;
    // 老宅隔断只有约 21 厘米厚。从朝向玩家的墙面弹出碎屑，避免埋在墙心。
    // 持续火烤只在初次受损和跌破半血时喷屑，冲撞则每次反馈。
    if(typeof WRECK3!=='undefined' && (!indirect || before===5 || before>2.5&&hp<=2.5)){
      const {w,d}=CONTACT3.partition(cx,cy),base=G.floor?FLOOR1_Y:0;
      const dx=(rat.x-px)/TILE,dz=(rat.y-py)/TILE;
      const len=Math.max(.001,Math.hypot(dx,dz));
      const scale=.5/Math.max(.001,Math.abs(dx)/w,Math.abs(dz)/d)+.055/len;
      const p={x:cx+.5+dx*scale,z:cy+.5+dz*scale,y:base+.46,base,dx:dx/len,dz:dz/len};
      WRECK3.scatter(p,'stone',indirect?3:8,indirect?.58:.97);
      if(!indirect)window.TideDynamics?.dent(p,'stone',hp);
    }
    if(indirect)return false;
    burst(px, py, 5, '#8f8b86', 130);
    sfx.hitBreak();
    addNoise(10, px, py);
    return false;
  }

  // 打穿：变成地板
  g[cy][cx] = 'x';
  window.TideDynamics?.invalidate();
  if(typeof CITYDAMAGE!=='undefined')CITYDAMAGE.wallDust(cx,cy);
  if(CONTACT3.ready)CONTACT3.breach(cx,cy);
  delete G.wallHp[key];
  if(typeof CITYDAMAGE==='undefined')refreshFree(G.floor);
  else CITYDAMAGE.dirtyFloor(G.floor,cx,cy,cx,cy);

  const fee = bookIncident(fromRat && 'wallsBroken','wall',{indirect,at:{x:px/TILE,z:py/TILE}});
  if (G.pursuit && fee && !indirect) G.pursuit.directWalls++;
  G.wallsBroken = (G.wallsBroken || 0) + 1;
  if (!G.pursuit && fee) popText(px, py - 16, '墙穿了 ' + fee, '#ffd0a0', 20);
  burst(px, py, 14, '#a8a49c', 240);
  burst(px, py, 7, '#6a665f', 170);
  ring(px, py, '#c8c2b6', 4, 52, 0.34);
  sfx.crashBreak();
  G.shake = Math.max(G.shake, 0.75); G.shakeT = 0.12;
  G.hitStop = 0.03;
  addNoise(20, px, py);
  for (let i=0;i<5;i++) addDebris(px + rnd(-26,26), py + rnd(-26,26), G.floor);
  return true;
}

/* 老鼠冲刺撞物件（撞人另有一套：ratHitNPCs） */
function ratSmashCheck(){
  if (rat.dashT <= 0 || G.inPipe) return;
  if (rat.smashCool > 0) return;
  if (CONTACT3.ready) return CONTACT3.smash();

  const r = 18;
  for (const o of MAP[G.floor].objs){
    if (!o.breakable || o.broken) continue;
    const ox = o.x*TILE, oy = o.y*TILE, ow = o.w*TILE, oh = o.h*TILE;
    const nx = clamp(rat.x, ox, ox+ow);
    const ny = clamp(rat.y, oy, oy+oh);
    if ((rat.x-nx)*(rat.x-nx) + (rat.y-ny)*(rat.y-ny) > r*r) continue;

    rat.smashCool = 0.35;
    damageObject(o, G.pursuit ? 2 : 1);
    rat.dashT = 0;
    rat.vx *= -0.45; rat.vy *= -0.45;
    burst(rat.x, rat.y, 5, '#d8c8a8', 120);
    return;
  }

  // 冲刺撞墙：按冲刺方向找一个"够近"的墙格去磨
  const cx = Math.floor(rat.x/TILE), cy = Math.floor(rat.y/TILE);
  const fwd = Math.hypot(rat.vx, rat.vy) > 20
    ? Math.atan2(rat.vy, rat.vx)
    : rat.ang;
  // 冲刺方向优先，其次是四邻
  const cand = [
    [Math.round(Math.cos(fwd)), Math.round(Math.sin(fwd))],
    [Math.sign(Math.cos(fwd)) || 1, 0],
    [0, Math.sign(Math.sin(fwd)) || 1],
    [1,0], [-1,0], [0,1], [0,-1]
  ];
  for (const [dx,dy] of cand){
    if (!dx && !dy) continue;
    // 沿这个方向找最多两格，命中就砸
    for (let step=1; step<=2; step++){
      const tx = cx + dx*step, ty = cy + dy*step;
      if (tileFloorKind(tx, ty) !== '#') continue;
      rat.smashCool = 0.35;
      damageWall(tx, ty, G.pursuit ? 2 : 1);
      rat.dashT = 0;
      rat.vx *= -0.45; rat.vy *= -0.45;
      return;
    }
  }
}
