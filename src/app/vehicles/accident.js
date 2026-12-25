function igniteCar(c, cause, delay){
  if (!c || c.exploded || c.dead) return false;
  const burn = delay ?? (cause === 'boom' ? rnd(0.85, 1.45) : cause === 'fire' ? rnd(2.0, 3.0) : rnd(2.2, 3.2));
  if (c.burning > 0){
    c.burning = Math.min(c.burning, burn);
    return true;
  }
  c.burning = burn;
  c.burnMax = burn;
  c.warned = false;
  c.douseT = 0;
  c.rainProof = Math.random() < 0.62;
  c.extinguished = false;
  CITYDAMAGE.trafficFx(c, false, true);
  TideFire.light({x:c.x/TILE, z:c.y/TILE, base:c.deckY||0, scope:'street'}, 18, !!c.ratCrash);
  Response3.crash(c);
  if (cause !== 'boom') addText(c.x, c.y - 54, '起火了！要炸了！', '#ff9a42', 15);
  return true;
}

function tickCrashedCar(body,dt){
  body.crashT+=dt;
  if(body.exploded||!(body.burning>0))return;
  const wet=surfaceWetness(body.x,body.y,body.deckY);
  if(body.rainProof===undefined)body.rainProof=Math.random()<.62;
  if(wet>.55&&!body.rainProof){
    body.douseT=(body.douseT||0)+dt*wet*.72;
    body.burning-=dt*.55;
    if(body.douseT>=2.2)return extinguishCar(body);
  }else{
    body.douseT=Math.max(0,(body.douseT||0)-dt*.4);
    body.burning-=dt;
    if(body.burning<1.1&&!body.warned){
      body.warned=true;
      WRECK3.scatter({x:body.x/TILE,z:body.y/TILE,base:body.deckY,y:body.deckY+.52,scope:'street'},'fire',12,1.2);
    }
  }
  if(body.burning<=0)explodeCar(body);
}

function extinguishCar(c){
  if (!c || c.exploded || !(c.burning > 0)) return false;
  c.burning = 0;
  c.warned = false;
  c.douseT = 0;
  c.extinguished = true;
  WRECK3.plume({x:c.x/TILE, z:c.y/TILE, y:(c.deckY||0)+.45, base:c.deckY||0, scope:'street'}, 'dust', 1.25, 1.3);
  addText(c.x, c.y - 40, '火灭了', '#bdeaff', 14);
  return true;
}

function crashCar(c, cause, other){
  const fromRat=!!(c.ratCrash || playerSkid(c) || other?.ratCrash || playerSkid(other));
  if(G.pursuit && !fromRat)return;
  if (c.crashed){
    if (fromRat) c.ratCrash = true;
    // 已撞毁抛锚的车辆再次遭遇连环撞击、爆炸波及或持续大火时引燃爆炸
    if (!c.exploded && (cause === 'car' || cause === 'boom' || cause === 'fire')){
      const root=Evidence.active||Evidence.of(c)||Evidence.of(other)||
        Evidence.begin('impact','连环碰撞',null,{x:c.x/TILE,z:c.y/TILE});
      Evidence.attach(c,root);
      Evidence.within(root, igniteCar, c, cause);
    }
    return;
  }
  const root=Evidence.active||((playerSkid(c)||c.ratCrash)&&Evidence.of(c))||
    ((playerSkid(other)||other?.ratCrash)&&Evidence.of(other))||
    Evidence.begin('impact','车辆碰撞',null,{x:c.x/TILE,z:c.y/TILE});
  Evidence.attach(c,root);
  if(other&&!other.crashed)Evidence.attach(other,root);
  return Evidence.within(root,crashImpact,c,cause,other,fromRat);
}
function crashImpact(c,cause,other,fromRat){
  const kind = c.kind || c.type || 'sedan';
  const {hotSkid,shouldIgnite}=crashVehicle(c,cause,kind);
  const isFuelTruck = kind === 'fuelTruck';
  const isMixer = kind === 'concreteMixer';
  const isWaterTruck = kind === 'waterTruck';
  G.carCrashes++;
  Assignments.tick('carcrash', 1);

  const big = cause === 'car';
  c.ratCrash = fromRat;
  Response3.crash(c);
  if (c.ratCrash && other) other.ratCrash=true;
  const indirect=cause==='boom' || (big && !other);
  const fee=bookIncident(c.ratCrash && 'carCrashes',null,{indirect,asset:c,at:{x:c.x/TILE,z:c.y/TILE,scope:'street'}});
  if (fee) popText(c.x, c.y - 40, (big ? '连环撞 ' : shouldIgnite ? '高速撞毁 ' : '撞毁抛锚 ') + fee, shouldIgnite ? '#ff9a6a' : '#ffd28e', 30);
  burst(c.x, c.y, 22, '#ffb070', 300);
  if (shouldIgnite) burst(c.x, c.y, 10, '#ff6a3a', 220);
  ring(c.x, c.y, '#ffa860', 10, 160, 0.6);
  sfx.carCrash();
  G.shake = 1.3; G.shakeT = 0.20;
  G.hitStop = 0.06;
  G.flash = Math.max(G.flash, shouldIgnite ? 0.20 : 0.10);
  addNoise(38, c.x, c.y);

  // 撞毁当刻就把身边的东西撞烂；只有起火事故才点火并触发爆炸预警
  CITYDAMAGE.trafficFx(c,false,shouldIgnite);
  carSmashAt(c.x, c.y, c, 30);
  const wx = c.x / TILE, wz = c.y / TILE, wy = c.deckY || 0;
  if (isFuelTruck){
    // 油罐车事故泄漏长条燃油带
    const ang = c.yaw || 0;
    for (let k = -1; k <= 2; k++){
      TideFire.spillFuel(wx + Math.sin(ang) * k * 1.6, wy, wz + Math.cos(ang) * k * 1.6, 'street', 1.85, fromRat);
    }
    addText(c.x, c.y - 72, '油罐车漏油起火！快躲开！', '#ff7040', 17);
  } else if (isMixer){
    CITYDAMAGE.addCementZone({x: wx, z: wz, base: wy, scope: 'street'}, 4.5, 25);
    addText(c.x, c.y - 62, '湿水泥倾泻！路面黏住了！', '#cfd6da', 16);
  } else if (isWaterTruck){
    TideFire.douse(wx, wy, wz, 6.5, 'street');
    CITYDAMAGE.addWetZone({x: wx, z: wz, base: wy, scope: 'street'}, 6.5, 16);
    WRECK3.plume({x: wx, z: wz, base: wy, y: wy + .5, scope: 'street'}, 'water', 2.6, 2.7);
    WRECK3.scatter({x: wx, z: wz, base: wy, y: wy + .7, scope: 'street'}, 'water', 28, 2.2);
    addText(c.x, c.y - 62, '洒水车爆裂！水幕扑灭火势！', '#8ee6ff', 16);
  } else if (!shouldIgnite){
    // 普通撞毁抛锚车会漏出一滩燃油，可被火花/油桶/火焰顺线引燃
    TideFire.spillFuel(wx, wy, wz, 'street', 1.65, fromRat);
  }
  if (shouldIgnite){
    TideFire.light({x:wx,z:wz,base:wy,scope:'street'},18,c.ratCrash);
    if(cause!=='boom'&&!isFuelTruck){
      const warning={ambulance:'救护车氧气瓶起火！',fireTruck:'消防车撞毁起火！',flatbed:'板车液压油起火！'};
      const reason=warning[kind]??(hotSkid?'辣油打滑起火！':'起火了！');
      addText(c.x,c.y-62,reason+'要炸了！','#ff9a42',15);
    }
  }

  if (big && other) crashCar(other, 'car');
}

/* 爆炸：炸开一圈，引燃一片 */
function explodeCar(c){return Evidence.within(c,explodeImpact,c);}
function explodeImpact(c){
  if(c.exploded)return;
  c.exploded = true;
  c.burning = 0;
  // 爆炸后由同一副残骸车架计算弹跳、落地和装载。
  c.launched=null;
  // 清障车的原车架由所属作业转交给残骸库，不能再生成第二份路网车壳。
  if(c.kind!=='flatbed'){
    WRECK3.trafficWreck(c);
    Response3.crash(c);
  }

  const fee = bookIncident(c.ratCrash && 'carExplodes', null, { at: { x: c.x / TILE, z: c.y / TILE, base: c.deckY || 0 } });
  G.carExplodes = (G.carExplodes || 0) + 1;
  Assignments.tick('carexplode', 1);

  popText(c.x, c.y - 52, fee ? '车辆爆炸 ' + fee : '车辆爆炸', '#ff7a4a', 34);

  const isFuelTruck = c.kind === 'fuelTruck' || c.type === 'fuelTruck';
  const largeCar = isFuelTruck || isVolatileServiceCar(c) || c.kind === 'bus' || c.kind === 'truck' || c.kind === 'concreteMixer' || c.type === 'bus' || c.type === 'truck' || (c.w || 0) >= 128;
  const roll=isFuelTruck ? CITYDAMAGE.blastRoll(7.4,2.25,2.15,2.45) :
    largeCar ? CITYDAMAGE.blastRoll(6.35,1.96,1.88,2.18) : CITYDAMAGE.blastRoll(5.35,1.65,1.54,1.82);

  // 视觉
  burst(c.x, c.y, Math.round(40 * roll.scale), '#ffd070', 420 * roll.scale);
  burst(c.x, c.y, Math.round(26 * roll.scale), '#ff6a30', 320 * roll.scale);
  burst(c.x, c.y, Math.round(14 * roll.scale), '#6a6058', 200 * roll.scale);
  ring(c.x, c.y, '#ffb060', 12, Math.round(roll.r * TILE * 1.15), 0.8);
  ring(c.x, c.y, '#fff0c0', 6, Math.round(roll.r * TILE * 0.72), 0.45);
  sfx.carExplode();
  G.shake = 1.9; G.shakeT = 0.30;
  G.hitStop = 0.10;
  G.flash = Math.max(G.flash, 0.38);
  addNoise(70, c.x, c.y);

  const p=CITYDAMAGE.trafficFx(c,true,true,roll.r*.94);
  CITYDAMAGE.detonate(p,roll.r,roll.power,c);
  if(!G.floor && !G.inBuilding && !(c.deckY>.55)){
    for(const n of G.npcs){
      if(n.dead||n.launched||n.floor||n.deckY>.55)continue;
      const d=dist(c.x,c.y,n.x,n.y);
      if(d>=roll.r*TILE*1.45&&d<600)npcPanic(n,d<340?3:2,true,c);
    }
    npcMakeCrowd(c.x,c.y,450,'boom',.85);
    sfx.scream();
  }
}

/* 车打滑撞到东西：把周围物件/墙都撞烂一些 */
function carSmashAt(x,y,car,radius){return Evidence.within(car,smashImpact,x,y,car,radius);}
function smashImpact(x, y, car, radius){
  const R = radius || (car ? car.w*0.55 : 26);
  const fromRat = !!(car?.ratCrash || playerSkid(car));
  const p={x:x/TILE,z:y/TILE,y:car?.deckY||0,scope:'street'};
  let hitAny=CITYDAMAGE.area(p,R/TILE,fromRat,{skipLegacy:true,cars:false,facades:1,guards:p.y>.55})>0;
  if(p.y>.55)return hitAny;

  for (const o of MAP[0].objs){
    if (o.broken) continue;
    if (!o.breakable) continue;
    const ox = o.x*TILE, oy = o.y*TILE, ow = o.w*TILE, oh = o.h*TILE;
    if (x < ox - R || x > ox + ow + R) continue;
    if (y < oy - R || y > oy + oh + R) continue;
    CITYDAMAGE.damage(o, 99, true, fromRat);
    hitAny = true;
  }

  // 撞墙
  const cx = Math.floor(x/TILE), cy = Math.floor(y/TILE);
  for (let dy=-1; dy<=1; dy++) for (let dx=-1; dx<=1; dx++){
    if (tileFloorKind(cx+dx, cy+dy) !== '#') continue;
    if (CITY3D.buildingAt(cx+dx,cy+dy))continue;
    if (G.floor===0) damageWall(cx+dx, cy+dy, 99, true, fromRat);
    hitAny = true;
  }

  if (hitAny && car){
    car.slipT = Math.min(car.slipT, 0.12);
    G.shake = Math.max(G.shake, 0.9); G.shakeT = 0.14;
  }
  return hitAny;
}
