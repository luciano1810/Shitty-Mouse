// 旧城物件沿用格子占用、命中闪光和碎片，计价与损毁都从城市入口执行。
function damageOldObject(o,amount,indirect,fromRat,at){
  o.hp -= amount;
  o.hitFlash = 0.22;
  if(o.hp>0 && !indirect)TideDynamics.dent({...at,y:at.base+.37},o.kind==='parkedcar'||o.kind==='parkedcar2'?'metal':'wood',o.hp);

  const px=at.x*TILE,py=at.z*TILE;
  burst(px, py, 6, '#c8b596', 150);
  addNoise(9,px,py,at);

  if (o.hp > 0){
    if(indirect)return false;
    sfx.hitBreak();
    addText(px, py - 24, Math.max(1, Math.ceil(o.hp)) + ' 下', '#e0cba8', 11);
    G.shake = Math.max(G.shake, 0.3); G.shakeT = 0.07;
    return false;
  }

  if(at.scorched)o.charred=1;
  const wasSolid = o.solid !== false;
  o.broken = true;
  o.solid = false;
  const name = o.floor === 1 ? 'attic' : 'ground';
  if (!G.pursuit || wasSolid) unmarkObj(MAP[name].grid, o);
  if(wasSolid)CITYDAMAGE.dirtyFloor(o.floor||0,o.x,o.y,o.x+(o.w||1)-1,o.y+(o.h||1)-1);
  breakReward(o,indirect,fromRat,at);
  return true;
}

function breakReward(o,indirect,fromRat,at){
  const px=at.x*TILE,py=at.z*TILE;
  const fee=CITYDAMAGE.charge(o.kind,at,indirect,fromRat);

  if (!G.pursuit && !indirect) popText(px, py - 20, '砸烂 ' + fee, '#ffd08a', 22);
  burst(px, py, 16, '#b8a288', 260);
  burst(px, py, 8, '#8a7458', 180);
  ring(px, py, '#e8d0a8', 4, 60, 0.35);
  sfx.crashBreak();
  G.shake = Math.max(G.shake, 0.7); G.shakeT = 0.12;
  G.hitStop = 0.03;
  addNoise(14,px,py,at);

  // 只传递外观。留在地面的每条记录保留原坐标、半径、种子与互动标志。
  const chips=fixtureChipStyle(o.kind);
  const burnt=!!at.scorched||o.charred===1;
  for (let i=0;i<6;i++){
    const a = rnd(0, TAU), d = rnd(10, 44);
    addDebris(px + Math.cos(a)*d, py + Math.sin(a)*d, o.floor,chips,burnt);
  }
}

function addDebris(x, y, floor,chips='stone',burnt=false){
  Stains.add({
    x, y, type:'debris', r: rnd(5, 9), life:0, runny:0,
    seed: rnd(0,TAU), smear:0, fresh:1, floor,
    washed:0, grip:0, hot:0, debris:true, chips,burnt,
    onRoad:false, slipChance:0, flat:true
  });
}

/* ---- 墙：格子里的 '#' 也能打穿 ---- */
function damageWall(cx, cy, amount, indirect, fromRat = !indirect, at=null){
  if(G.inBuilding)return CITYDAMAGE.roomWall(cx,cy,amount,indirect,fromRat,at);
  if(!G.floor){
    const b=CITY3D.buildingAt(cx,cy);
    if(b)return CITYBREACH.hit(b,cx,cy,amount,indirect,fromRat,0,false,{at});
  }
  const g = MAP[G.floor].grid;
  if (cy<1||cy>ROWS-2||cx<1||cx>COLS-2) return false;
  if (g[cy][cx] !== '#') return false;

  const key = G.floor*ROWS*COLS + cy*COLS + cx;
  const before = G.wallHp[key] ?? 5, hp = before - amount;
  const px = cx*TILE + TILE/2, py = cy*TILE + TILE/2;

  if (hp > 0){
    G.wallHp[key] = hp;
    // 老宅隔断只有约 21 厘米厚。从朝向玩家的墙面弹出碎屑，避免埋在墙心。
    // 持续火烤只在初次受损和跌破半血时喷屑，冲撞则每次反馈。
    if(!indirect || before===5 || before>2.5&&hp<=2.5){
      const {w,d}=CONTACT3.partition(cx,cy,G.floor),base=G.floor?FLOOR1_Y:0;
      const dx=(rat.x-px)/TILE,dz=(rat.y-py)/TILE;
      const len=Math.max(.001,Math.hypot(dx,dz));
      const scale=.5/Math.max(.001,Math.abs(dx)/w,Math.abs(dz)/d)+.055/len;
      const p={x:cx+.5+dx*scale,z:cy+.5+dz*scale,y:base+.46,base,dx:dx/len,dz:dz/len};
      WRECK3.scatter(p,'stone',indirect?3:8,indirect?.58:.97);
      if(!indirect){
        // 碰撞事件中的 y 是脚底基准。用鼻端高度和横向落点贴合原墙，碎屑冲量仍用 p。
        const spot=at?.directAnimal?{...p,x:at.x,z:at.z,y:Math.max(base+.09,at.y+CONTACT3.mouse.height*.62)}:p;
        if(!(CONTACT3.ready&&W3.strike(cx,cy,G.floor,spot,hp)))TideDynamics.dent(p,'stone',hp);
      }
    }
    if(indirect)return false;
    burst(px, py, 5, '#8f8b86', 130);
    sfx.hitBreak();
    addNoise(10, px, py);
    return false;
  }

  const asset=OldTownDamage.wall(cx,cy,G.floor,indirect,fromRat);
  g[cy][cx] = 'x';
  TideDynamics.invalidate();
  CITYDAMAGE.wallDust(cx,cy);
  if(CONTACT3.ready)W3.invalidateWalls();
  delete G.wallHp[key];
  CITYDAMAGE.dirtyFloor(G.floor,cx,cy,cx,cy);
  const fee=CITYDAMAGE.charge('wall',{x:px/TILE,z:py/TILE},indirect,fromRat,asset);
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
