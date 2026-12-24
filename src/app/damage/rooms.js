// 室内模板不随事故改变。每次进入只恢复当层物件、隔墙、幕墙及离港层的损毁。
const RoomDamage=(()=>{
  const {erase}=DamagedRooms;
  const base=WorldManager.playerBase;
  // Transfer a portable fixture to a rigid body without registering damage.
  function releaseCart(o){
    const plan=CITYGAME.current()?.plan;
    if(!plan?.airport||!o?.wreckKey||o.service!=='cart'||o.broken||!plan.objs.includes(o))return false;
    if(!CITYPARTS.remove(o,true))return false;
    o.solid=false;erase(plan,o);AssetDamage.remove(o.wreckKey);
    return true;
  }
  function roomPlan(source){
    if(!source)return source;
    const p=AssetDamage.roomPlan(source,erase);
    CITYBREACH.applyRoom(p);
    if(p.airport && p.level)TIDE_STRUCTURE.applyDepartures(p);
    return p;
  }
  function wallDust(x,z){
    const y=base(),p={x:x+.5,z:z+.5,y:y+.56,base:y};
    WRECK3.scatter(p,'stone',22,1.32);
    WRECK3.scar(p,'stone');WRECK3.plume(p,'dust',1.08,1.15);
    return p;
  }
  function roomWall(x,z,amount,indirect=false,fromRat=!indirect,at=null){
    const plan=CITYGAME.current()?.plan,panel=plan?.panels?.get(x+','+z);
    if(!panel || panel.broken)return false; // 楼梯井、挑空和门洞不当成墙。
    if(panel.outer){
      const b=G.inBuilding.building;
      return CITYBREACH.hit(b,x,z,amount,indirect,fromRat,plan.level-(b.streetLevel||0),true,{at});
    }
    const key=plan.buildingId+':'+plan.level+':wall:'+x+','+z;
    const hp=AssetDamage.wall(key,amount);
    if(hp>0){
      const y=base();
      CITYDAMAGE.chip({x:x+.5,z:z+.5,y:y+.38,base:y},'stone',hp,indirect);
      return false;
    }
    plan.grid[z-plan.y0][x-plan.x0]=MAP[0].grid[z][x]='x';
    MAP[0].free.push({x,y:z});
    CITYPARTS.remove(panel,true);
    CITYDAMAGE.record('wall',wallDust(x,z),indirect,fromRat);
    return true;
  }
  return {releaseCart,roomPlan,wallDust,roomWall};
})();
