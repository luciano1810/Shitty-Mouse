// 按建筑登记的生产方式生成逐层图纸。特殊建筑可使用不同的分区和边界。
const FloorPlans=(()=>{
  const {hashStr,mulberry32}=CityMath;
  const {PROGRAMS,newGrid,placeLandings}=RoomLayout;
  const layouts=CITY3D.catalog.generators(CITY3D.allBuildings,StandardLayout.generate,{
    terminal:TIDE_T1.layout,marina:TIDE_MARINA_LAYOUT.layout,newBay:newBayLayout,wanxinli:wanxinliLayout,
    musicHall:musicHallLayout,stadium:jinghuLayout,parkingWing:jinghuLayout,skyline:skylineLayout,tvTower:tvTowerLayout,hospital:hospitalLayout,hospitalWest:hospitalLayout,policeStation:policeLayout,museum:museumLayout
  });
  // 缓存只保留已登记楼层的原始图纸。可变的房间、副本和当前损毁另由世界管理。
  const templates=new Map();
  function generate(building,level=0){
    const {id,floors}=building;
    const rec=floors[level];
    if(templates.has(rec))return templates.get(rec);

    const {program,tenant,label,layout,y:floorY}=rec;
    const {x0=building.x0,y0=building.y0,x1=building.x1,y1=building.y1}=rec;
    const w=x1-x0+1,h=y1-y0+1;
    const seed=(hashStr(id+':'+level+':'+program)^layout^
      Math.imul(x0+13,73856093)^Math.imul(y0+7,19349663))>>>0;
    const palette=PROGRAMS[program];
    const plan={
      buildingId:id,production:building.production,
      buildingName:building.name,kind:building.kind,use:building.use,district:building.district,
      x0,y0,x1,y1,w,h,level,storeys:floors.length,program,work:rec.work,
      programLabel:rec.work?.theme||palette.label,tenant,label,floorLabel:label,
      floorY,ceilY:floorY+2.95,ceiling:program!=='roof',seed,
      grid:newGrid(w,h,palette.floor),objs:[],doors:[],rooms:[],
      elevator:null,stairs:null,exit:null,entrance:null,spawn:null,meta:{}
    };
    layouts.get(id)(plan,building,rec,mulberry32(seed));
    placeLandings(plan);
    if(templates.size>=90)templates.delete(templates.keys().next().value);
    templates.set(rec,plan);
    return plan;
  }
  return {generate,PROGRAMS,FLOOR_H:CITY3D.FLOOR_H};
})();
if(typeof module!=='undefined')module.exports=FloorPlans;
