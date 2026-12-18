// 只有主坨扣料、计费、推进任务。附属污迹沿鼠实际走过的路径落地，保留同一条定损来源。
function stopSpray(){
  if(rat.spray)rat.vx=rat.vy=0;
  rat.spray=rat.poopTrail=null;
}

function sprayBlocked(){
  const rail=Tide.railState();
  return G.inHole || G.inPipe || G.fall || rat.jetLift || rat.pushed || G.over ||
    G3.catchState() || TIDE_RUNAWAY.active() || TIDE_ISLES.locked() ||
    rail?.mode==='choose' || rail?.mode==='lift' || CITYGAME.isRiding() || CITYUI.isPickerOpen();
}

function beginSpray(p,overEdge){
  stopSpray();
  if(sprayBlocked())return;
  const full=p.runny===1,fast=rat.sprinting || Math.hypot(rat.vx,rat.vy)>CFG.ratSpeed*.88;
  const rainbow=p.type==='rainbow'&&!p.pellet;
  if(!full && !fast && !p.pellet && !rainbow)return;
  const angle=rat.ang;
  const trail=rat.poopTrail={
    root:p, full, angle, x:Math.cos(angle), y:Math.sin(angle),
    time:full?CFG.sprayTime:rainbow?.68:.17, distance:0, count:0, floor:G.floor, grid:MAP[G.floor],
    rail:Tide.railState(), moving:fast || full || rainbow, spacing:p.pellet?14:rainbow?10:16, overEdge
  };
  if(full){
    rat.spray=trail;
    rat.dashT=rat.slipT=0;
    const spicy=p.type==='chili'||p.type==='chilmilk'||p.type==='hotfish';
    trail.spicy=spicy;
    if(spicy)trail.time=CFG.sprayTime*1.35;
    sfx.dash();
    addText(rat.x,rat.y-38,spicy?'辣椒喷火推进！！':'喷射起步！',spicy?'#ff6e30':'#ffe186',spicy?18:15);
    if(spicy){
      G.shake=Math.max(G.shake,.72);G.shakeT=.16;
      burst(p.x,p.y,18,'#ff6a28',260);
    }
  }
}

// 通过正常的角色碰撞和楼梯、车厢控制器移动，不改变角色的无敌时间。
function sprayInput(dt,input){
  const trail=rat.poopTrail;
  if(!trail)return input;
  if(sprayBlocked() || trail.floor!==G.floor || trail.grid!==MAP[G.floor] ||
      trail.rail!==Tide.railState()){
    stopSpray();
    return input;
  }
  if(!trail.full)return input;
  const speed=(CFG.sprayDistance*(trail.spicy?1.55:1))*TILE/CFG.sprayTime;
  trail.step=Math.min(dt,trail.time)*speed;
  return {x:trail.x,y:trail.y,run:true};
}

function spraySpot(t,x,y,angle,side){
  const p=t.root,rail=BAYRAIL.active(),passage=onPassage();
  // 车厢/电梯坐标依附正在运动的平台，由该平台负责投影到踏面。
  const pos=rail||passage ? {x,y} : rearPoint(x,y,angle,side);
  const radius=p.pellet?clamp(p.r*.65,6,13):clamp(POO[p.type].slip*(.45+.35*p.runny)+(t.full?4:0),12,28);
  const point={
    ...pos,floor:G.floor,type:p.type,runny:p.runny,
    r:radius*(rat.hero==='capybara'?1.2:1),life:0,fresh:1,slipLife:POO[p.type].life*.55,
    grip:1,seed:Math.random()*TAU,hot:1,washed:0,smear:0,fromRat:true,
    trail:true,trailAngle:angle,trailGroup:p.trailGroup,pellet:p.pellet
  };
  point.band=t.count%7;
  Evidence.attach(point,p);
  placePile(point,rail,passage);
  if(!rail && !passage && typeof poopCoverDowned==='function')poopCoverDowned(point,true);
  if(t.full)FX3.spray(point.x/TILE,point.y/TILE,angle,HERO3.active.body.height,t.spicy?'#ff6820':POO[p.type].light);
  else if(!rail && !passage)burst(point.x,point.y,2,POO[p.type].light,64);
  if(t.spicy && !rail && !passage){
    const scope=typeof WRECK3!=='undefined'?WRECK3.layer():'street';
    const baseY=G.inBuilding?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:0;
    const pt={x:point.x/TILE,z:point.y/TILE,base:baseY,y:baseY+.25,scope};
    if(typeof TideFire!=='undefined'){
      TideFire.light(pt,22,true,0,true);
      TideFire.igniteFuelAt?.(pt.x,pt.base,pt.z,2.2,scope,true);
    }
    if(typeof CITYDAMAGE!=='undefined' && scope==='street')CITYDAMAGE.heatCars?.(pt,2.4,true,3.2,true);
    if(typeof CX!=='undefined' && CX.ignite){
      for(const list of [G.cats,G.npcs,G.owners]){
        for(const e of list||[]){
          if(!e||e.dead||e.floor!==G.floor||e.onFire)continue;
          if(Math.hypot(e.x-point.x,e.y-point.y)<2.2*TILE){
            CX.ignite(e,{src:'blast',dur:3.2});
          }
        }
      }
    }
  }
  t.count++;
}

function advanceSpray(dt,x,y){
  const t=rat.poopTrail;
  if(!t || !(dt>0))return;
  const dx=rat.x-x,dy=rat.y-y,d=Math.hypot(dx,dy);
  if(sprayBlocked() || t.floor!==G.floor || t.grid!==MAP[G.floor] ||
      t.rail!==Tide.railState() || d>CFG.dashSpeed*dt+TILE*.45){
    stopSpray();
    return;
  }
  const angle=t.full?t.angle:rat.ang;
  t.time-=dt;
  if(t.moving){
    // 按路程采样，低帧率也不会断成几截。纯转向、顶墙、被平台搬运不额外产出。
    const len=t.distance+d;
    for(let s=t.spacing-t.distance;s<=d+1e-7 && d>.001;s+=t.spacing){
      const u=Math.min(1,s/d);
      spraySpot(t,x+dx*u,y+dy*u,angle,t.root.pellet?(t.count%2?4:-4):0);
    }
    t.distance=len%t.spacing;
    if(t.distance>t.spacing-1e-7)t.distance=0;
  }else if(!t.overEdge && !t.rail && !onPassage()){
    // 原地轻点的金丝熊也会依次落下三粒。
    while(t.count<2 && .17-t.time>=(t.count+1)*.065){
      spraySpot(t,rat.x,rat.y,angle,t.count===0?-10:10);
    }
  }
  if(t.time<=1e-7 || t.full && dx*t.x+dy*t.y<t.step*.12)stopSpray();
}
