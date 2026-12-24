// 在当前地图寻找出生点，复用已有岗位，坦克与步兵共用增援名额。
const Reinforcements=(()=>{
  const {tiers,extras,serves}=PursuitRules;
  // 旧城的住宅和商场与马路共用地图。增援的出发点也要在对应场所内。
  function location(x,y){
    if(G.inBuilding){
      if(G.inBuilding.building?.airport || G.inBuilding.id===TIDE_SITE.terminal.id)return null;
      return CITYGAME.current()?.plan?.program;
    }
    if(G.floor)return 'apartment';
    const a=x/TILE,b=y/TILE;
    if(TIDE_SITE.airfield(a,b)||TIDE_SITE.sanctuary(a,b))return null;
    if(a>=0 && b>=0 && a<CITY3D.LEGACY.w && b<CITY3D.LEGACY.h){
      const i=CITY.blocksX.findIndex(([l,r])=>a>=l+1 && a<r);
      const j=CITY.blocksY.findIndex(([l,r])=>b>=l+1 && b<r);
      const lot=LOT_PLAN[j]?.[i];
      if(lot==='mall' || lot==='supermarket')return 'retail';
      if((i===0 && j===0 && b<HY(16)) ||
        RESIDENCES.some(r=>a>=r.bx0 && a<r.bx1+1 && b>=r.by0 && b<r.by1+1))return 'apartment';
    }
    return PATROL_POSTS.walkable(a,b)?'street':null;
  }
  function arrival(p, slot, area, target){
    const cx = Math.floor(target.x/TILE), cy = Math.floor(target.y/TILE);
    const q = [{x:cx,y:cy,steps:0}], seen = new Set([0]);
    const angle = rat.ang + [0,.55,-1.1,1.5,-.65,2.3,-2.6][slot];
    let best = null, score = -Infinity;
    for (let i=0; i<q.length; i++){
      const cell = q[i];
      if (cell.steps < 12){
        for (let j=0; j<4; j++){
          const a = cell.x + [1,0,-1,0][j], b = cell.y + [0,1,0,-1][j];
          const k = (a-cx) + 32*(b-cy);
          if (seen.has(k) || isBlockedTile(a,b) || CONTACT3.aiBlocked(a,b,G.floor)) continue;
          seen.add(k);
          q.push({x:a, y:b, steps:cell.steps+1});
        }
      }
      const x = (cell.x+.5)*TILE, y = (cell.y+.5)*TILE;
      const d = dist(target.x,target.y,x,y);
      if (d < 3*TILE || isBlockedAt(x,y,12) || p.units.some(u => dist(x,y,u.x,u.y)<1.4*TILE)) continue;
      if (location(x,y)!==area || actorInView(x,y)||!NpcSafety.canStand({x,y,floor:G.floor}))continue;
      if (area==='street' && (onRoad(x,y) || STREET_SPACE.clearway(x/TILE,y/TILE)))continue;
      const value = -Math.abs(d/TILE-8) + 1.8*Math.cos(Math.atan2(y-rat.y,x-rat.x)-angle)
        - (onRoad(x,y) ? 1 : 0) - .12*cell.steps;
      if (value > score){ score=value; best={x,y}; }
    }
    return best;
  }

  function dispatch(p,target){
    // 执勤者与原有增援共用人数上限。没有对应场所时空出名额。
    const count=PATROL3.capacity(p);
    if(p.units.length>=count)return;
    const area=location(target.x,target.y);
    if(!area)return;
    // 六级街面优先调派一辆主战坦克（占用 6 号位），与 5 号位军队步兵配合围捕。
    if(area==='street' && PursuitRules.unlocked(p,'tank') && !p.units.some(u=>u.role==='tank' || u.slot===6)){
      const spot=PursuitTank.arrivalTank(p,target,location);
      if(spot){
        p.spawnIn=.85;
        const ang=Math.atan2(target.y-spot.y,target.x-spot.x);
        const tank={
          ...spot, slot:6, seed:186, role:'tank', name:extras.tank.name, floor:0,
          vx:0, vy:0, ang, turretAng:ang, pitchKick:0, recoil:0, muzzleT:0,
          trackDist:0, crushT:0, shell:null, shots:0,
          bob:0, state:'chase', path:[], pathT:0, stuck:0, slipT:0, cooldown:1.4, attack:null
        };
        tank.last={x:target.x,y:target.y};
        p.units.push(tank);
        if(!p.tankAnnounced){
          p.tankAnnounced=true;
          const where=CITY3D.districtAt(spot.x/TILE,spot.y/TILE)?.name||'潮湾市';
          CITY_NEWS.breaking('主战坦克已驶入街区！','军队出动重装围捕一只老鼠，沿街商户连夜买保险',{
            topic:'tankDeploy',kind:'chaos',color:'#ff7a5a',where
          });
        }
        return;
      }
    }
    if(area==='street'&&p.level<5){
      if(!p.region.seen||p.units.some(u=>u.borderUntil>G.t))PATROL3.investigate(p,target);
      return;
    }
    for (let slot=1; slot<=count; slot++){
      if (p.units.some(u => u.slot === slot)) continue;
      const tier = tiers[Math.min(slot,tiers.length-1)];
      if (!PursuitRules.unlocked(p,tier.role) || !serves(tier.role,area)) continue;
      const spot = arrival(p,slot,area,target);
      p.spawnIn = .85;
      if (!spot) return;
      p.units.push({
        ...spot, last:{x:target.x,y:target.y}, slot, seed:slot*31, role:tier.role, name:tier.name, floor:G.floor, vx:0, vy:0,
        ang:Math.atan2(target.y-spot.y,target.x-spot.x), bob:0, state:'chase',
        path:[], pathT:0, stuck:0, slipT:0, cooldown:1.15, attack:null
      });
      return;
    }
  }
  return {dispatch};
})();
