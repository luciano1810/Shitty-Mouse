// 冲击范围在世界坐标内枚举楼栋。转入本栋参考系后，只对实际外墙片计算一次压力与热量。
function facadePressure(hit,scheduleCollapse){
  const {states,state,open,ruined}=BuildingDamage;
  const {pressure,isSmallBuilding}=WallDamage;
  const {nearestPanel,bearingInfo,adjacent}=CityWalls;
  function force(b,h,fromRat,depth){
    const rec=state(b);
    if(rec.ruined||rec.pending?.collapse)return;
    for(const id of bearingInfo(b).zones.keys())rec.bearingBroken.add(id);
    scheduleCollapse(rec,h,true,fromRat,depth);
  }
  function strike(b,x,z,lv,p,r,fromRat,profile,thermal,depth=0){
    if(ruined(b.id)||states.get(b.id)?.pending?.collapse)return 0;
    // 湾心里只有两层骑楼墙面与地契对齐，上层栏杆和钟楼不产生临街破口。
    if(b.streetLevel&&lv<0)return 0;
    if((b.stadium||b.wanxinli)&&lv>=2)return 0;
    const impact={thermal,at:{x,z,y:p.y},depth};
    const indoor=p.scope&&p.scope!=='street';
    if(b.marina){
      const targets=TIDE_MARINA.panels(lv,x,z,r);
      let n=0;
      for(let i=0;i<Math.min(profile.length,targets.length);i++){
        const {o,d}=targets[i],fade=thermal?1:1-.45*clamp((d/r-.6)/.4,0,1);
        if(TIDE_MARINA.strike(o,profile[i]*fade,true,fromRat,impact))n++;
      }
      return n;
    }
    const h=nearestPanel(b,x,z,lv),targets=[];
    const normal=b.skyline?(x-h.cx)*h.nx+(z-h.cz)*h.nz:h.nx?x-h.cx:z-h.cz;
    let n=0;
    if(profile===pressure[2]&&isSmallBuilding(b)&&Math.abs(normal)<=r+1.1){
      adjacent(b,h,1,(tx,tz)=>{
        if(hit(b,tx,tz,24,true,fromRat,lv,true,impact))n++;
      });
      force(b,h,fromRat,depth);
      return Math.max(1,n);
    }
    if(Math.abs(normal)>r)return 0;
    const span=Math.max(1,Math.floor(profile.length/2));
    adjacent(b,h,span,(tx,tz)=>{
      if(open(b.id,lv,tx,tz))return;
      if(indoor&&!CITYGAME.current()?.plan.panels?.get(tx+','+tz)?.outer)return;
      const along=b.skyline?Math.abs((x-tx-.5)*h.dx+(z-tz-.5)*h.dz):Math.abs(h.nx?z-tz-.5:x-tx-.5);
      const d=Math.hypot(normal,Math.max(0,along-.5));
      const reachPad=thermal ? .55 : .55+(Math.random()-.35)*.55;
      if(d<=r+reachPad)targets.push({tx,tz,along:along+(thermal?0:(Math.random()-.5)*.45),d});
    });
    targets.sort((a,b)=>a.along-b.along);
    for(let i=0;i<Math.min(targets.length,profile.length);i++){
      const {tx,tz,d}=targets[i];
      const fade=thermal?1:1-.42*clamp((d/r-.6)/.4,0,1);
      const jitter=thermal?1:.85+Math.random()*.30;
      if(hit(b,tx,tz,profile[i]*fade*jitter,true,fromRat,lv,true,impact))n++;
    }
    return n;
  }
  function street(b,p,r,fromRat,profile,thermal,depth=0){
    const y=p.y??p.base??0;
    if(y>b.height+.32||y<-.52)return 0;
    const [x,z]=b.airport?TIDE_FRAME.plan(p.x,p.z):[p.x,p.z];
    const lv=b.newBay||b.wanxinli||b.jinghu||(b.skyline||b.hospital||b.tvTower||b.policeStation||b.museum)?Math.max(0,b.floors.findLastIndex(f=>f.y<=y)-(b.streetLevel||0)):
      clamp(Math.floor(y/(b.floorHeight||3.2)),0,b.floors.length-1);
    // 井架和天线没有公共楼层的窗墙，不能把高空爆炸投影到下方编辑室。
    if((b.skyline||b.hospital||b.tvTower||b.policeStation||b.museum)&&y>b.floors[lv].y+b.floors[lv].height+r)return 0;
    return strike(b,x,z,lv,p,r,fromRat,profile,thermal,depth);
  }
  function eachBuilding({x,z},r,visit){
    const seen=new Set();
    for(let j=Math.floor(z-r);j<=z+r;j++)for(let i=Math.floor(x-r);i<=x+r;i++){
      const b=CITY3D.buildingAt(i,j);
      if(!b||seen.has(b.id))continue;
      seen.add(b.id);
      visit(b);
    }
  }
  function spread(p,r,fromRat,profile,thermal){
    if(!(r>0))return 0;
    if(p.scope&&p.scope!=='street'){
      if(!G.inBuilding||p.scope!==WorldManager.layer())return 0;
      const {building,level}=G.inBuilding;
      return strike(building,p.x,p.z,level-(building.streetLevel||0),p,r,fromRat,profile,thermal);
    }
    let count=0;
    eachBuilding(p,r,b=>{count+=street(b,p,r,fromRat,profile,thermal);});
    return count;
  }
  // 每个落点只向被砸中的楼各传一次力。小楼直接失稳，大楼依双方高度决定是否受重创。
  function domino({b,height,chainDepth,fromRat},at,r){
    if(chainDepth>=4)return;
    eachBuilding(at,r,other=>{
      if(other===b||ruined(other.id)||states.get(other.id)?.pending?.collapse)return;
      if(isSmallBuilding(other)){
        force(other,nearestPanel(other,at.x,at.z,0),fromRat,chainDepth+1);
      }else if(height>=Math.max(15,CollapseMotion.heightOf(other)*.55)){
        const p={...at,y:Math.min(3.5,height*.35)};
        street(other,p,Math.max(4.5,r+1.2),fromRat,pressure[2],false,chainDepth+1);
      }
    });
  }
  function impact(p,r,fromRat,force=1){
    const level=force>=3?3:force>1?2:1;
    return spread(p,r,fromRat,pressure[level-1],false);
  }
  function heat(p,r,fromRat,amount=1){
    return spread(p,r,fromRat,[amount],true);
  }
  return {impact,heat,domino};
}
