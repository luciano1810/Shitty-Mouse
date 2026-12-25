// 危险指向按紧迫程度排列。只读取还在当前空间的实体。
function nearbyThreats(p){
  const threats=[];
  const rx=rat.x/TILE,rz=rat.y/TILE;
  const pushThreat=(x,z,kind,urg)=>{
    if(!Number.isFinite(x+z)||urg<=.05)return;
    threats.push([+x.toFixed(2),+z.toFixed(2),kind,+Math.min(1,urg).toFixed(2)]);
  };
  for(const c of G.cats){
    if(!c||c.dead||c.floor!==G.floor||c.slideT>0||c.stun>0||c.state!=='chase')continue;
    const d=Math.hypot(c.x/TILE-rx,c.y/TILE-rz);
    if(d>1.1&&d<14)pushThreat(c.x/TILE,c.y/TILE,'cat',1-d/14);
  }
  if(p.map===MAP[G.floor]){
    for(const u of p.units){
      if(!u||u.dead||u.slipT>0)continue;
      const d=Math.hypot(u.x/TILE-rx,u.y/TILE-rz);
      const maxD=u.role==='tank'?24:15;
      if(d>1.2&&d<maxD){
        const windup=u.attack?.phase==='windup'?.35:0;
        pushThreat(u.x/TILE,u.y/TILE,u.role==='tank'?'tank':'unit',Math.min(1,1-d/maxD+windup));
      }
    }
  }
  for(const o of G.owners){
    if(!o||o.dead||o.floor!==G.floor||o.state!=='chase')continue;
    const d=Math.hypot(o.x/TILE-rx,o.y/TILE-rz);
    if(d>1.1&&d<12)pushThreat(o.x/TILE,o.y/TILE,'npc',1-d/12);
  }
  for(const n of G.npcs){
    if(!n||n.dead||n.floor!==G.floor||n.state!=='rage')continue;
    const d=Math.hypot(n.x/TILE-rx,n.y/TILE-rz);
    if(d>1.1&&d<10)pushThreat(n.x/TILE,n.y/TILE,'npc',(1-d/10)*.85);
  }
  if(!G.inBuilding&&G.floor===0){
    const base=WorldManager.playerBase();
    for(const c of G.cars){
      if(!c||c.crashed||!(c.speed>4.2*TILE))continue;
      const cx=c.x/TILE,cz=c.y/TILE,dx=rx-cx,dz=rz-cz,d=Math.hypot(dx,dz);
      if(d<2||d>14)continue;
      const heading=vehicleHeading(c);
      if(Math.abs(base-c.deckY)>1.25||(dx*Math.sin(heading)+dz*Math.cos(heading))/d<.45)continue;
      pushThreat(cx,cz,'car',(1-d/14)*.9);
    }
  }
  threats.sort((a,b)=>b[3]-a[3]);
  if(threats.length>4)threats.length=4;
  return threats;
}
