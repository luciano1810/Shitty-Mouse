// 材质、耐久、引燃条件与可破坏性共用物件分类。
const DamageMaterial = (() => {
  'use strict';
  const core=new Set(['stairs','escalator','elevator','lift','doorButton','elevatorButton','hole','manhole','railEntrance','pipe']);
  const kind=o=>o.type||o.kind||o.id||'fixture';
  const parked=t=>/^(car|parkedcar2?|bus|truck|van|pickup|z4|waterTruck|fuelTruck|ambulance|fireTruck|container|tractor|excavator|dumpTruck|concreteMixer|pumpTruck|roadRoller|wheelLoader|forklift|reachStacker|boxcar|taxi|sedan|scooter|motorbike|motorcycle)$/i.test(t);
  // 老城物件和新区模型在扣血之前共用同一个判定，雷击和环境火不能引爆停放车辆。
  const canDamageVehicle=(o,fromRat)=>!G.pursuit || fromRat || !(parked(kind(o))||o.family==='boat'||kind(o)==='aircraft');
  const explosive=t=>/^(barrel|drum|transformer|substationTransformer|gasTank|fuel|gas|propane|fuelTank|fuelPump)$/i.test(t);
  const sparkFire=t=>/^(stove|generator|utilityCabinet|server|rack)$/i.test(t);
  const heavyConcrete=t=>/^(viaductPier|stationPier|stationColumn|stationWall|stationCanopy|concretePost|bridgeTower|bridgeCable|gantry|towerCrane)$/i.test(t);
  function material(t){
    if(/hydrant|fountain|sprinkler|water|basin|sink|toilet|bath|pool|buoy/i.test(t))return 'water';
    if(/tree|shrub|bush|hedge|planter|plant|flower|palm|grass|garden|windrow/i.test(t))return 'green';
    if(/window|screen|glass|lamp|mirror|tv|phone|display|light|sign|neon|kiosk|stationGlass|stationSign/i.test(t))return 'glass';
    if(/shelf|case|stair|bench|crate|box|wood|pallet|desk|bed|cafe|umbrella|couch|chair|stall|sofa|cabinet|table|shed|wardrobe|mat|rug|carton|coffee|paper|fence|book|curtain|stool/i.test(t))return 'wood';
    if(/wall|post|brick|stone|beacon|block|bollard|dock|fixture|viaductPier|viaductSpan|railParapet|stationPier|stationColumn|stationWall/i.test(t))return 'stone';
    return 'metal';
  }
  function strength(t){
    if(/^(bus|truck|fireTruck|dumpTruck|concreteMixer|pumpTruck|roadRoller|wheelLoader|excavator|reachStacker|boxcar)$/i.test(t))return 18;
    if(/^(van|pickup|tractor|forklift)$/i.test(t))return 13;
    if(/^(car|parkedcar2?|taxi|sedan|z4)$/i.test(t))return 9;
    if(/^(scooter|motorbike|motorcycle)$/i.test(t))return 5;
    if(t==='stoneWall'||t==='stonePile')return 7;
    if(t==='stoneSlab'||t==='stoneLintel'||t==='stonePier')return 5;
    if(/^stationPier$/i.test(t))return 16;
    if(/^towerCrane$/i.test(t))return 16;
    if(/^bridgeTower$/i.test(t))return 24;
    if(/^bridgeCable$/i.test(t))return 8;
    if(/^(transformer|substationTransformer)$/i.test(t))return 10;
    if(/^fuelPump$/i.test(t))return 4;
    if(/^gantry$/i.test(t))return 10;
    if(/^stationColumn$/i.test(t))return 12;
    if(/^(stationCanopy|stationWall)$/i.test(t))return 10;
    if(/^stationSign$/i.test(t))return 6;
    if(/^stationGlass$/i.test(t))return 5;
    if(/aircraft|jetbridge|viaductPier/.test(t))return 8;
    if(/beacon|gantry|crane|scaffold|transformer|container|hoarding|tower|shed|substation/i.test(t))return 6;
    if(/tree|barrel|vendor|vending|hydrant|light|lamp|freezer|fridge|dryer|cabinet|trash|busstop|phone|desk|dumpster|fountain|planter|stall|booth|fence|bollard|generator|kiosk|large|bench|wall|dock|turnstile/i.test(t))return 4;
    return 2;
  }
  function canBreak(o){
    if(!o || o.broken || o._hidden || o.core || (!o.__act && core.has(kind(o))))return false;
    return !!(o.family || o.__act || o.breakable || G.items.includes(o));
  }
  const FLAMMABLE = new Set([
    'tree','fence','crate','barrel','bench','trash','vending','building','scaffold',
    'dumpster','planter','shelf','freezer','cart','container','hedge'
  ]);
  function fuel(o){
    const t=kind(o);
    const mat=material(t);
    return mat==='wood'||mat==='green'||parked(t)||explosive(t)||FLAMMABLE.has(t)||
      /^(trashcan|bin|junk|ball|cone|bucket|tire|luggage|suitcase|awning)$/i.test(o.kind||t);
  }

  return {core, kind, parked, canDamageVehicle, explosive, sparkFire, heavyConcrete, material, strength, canBreak, fuel};
})();
