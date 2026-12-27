// 定制场馆的活动、柜台和梯口按楼层配套，预留通道不抽取随机设备。
function hasFittedShops(b){
  return !!(b?.newBay||b?.wanxinli||b?.jinghu);
}
function indoorRoomKind(here){
  const b=here?.building;
  if(!b||hasFittedShops(b))return null;
  const prog=b.floors?.[here.level]?.program||'';
  const use=b.use||'',kind=b.kind||'',name=b.name||'';
  if(b.hospital)return !b.hospitalWest&&!here.level?'hospital':null;
  if(prog==='gym'||use==='gym'||/健身|体育馆/.test(name))return 'gym';
  if(use==='hospital'||/医院|急诊|门诊|住院/.test(name))return 'hospital';
  if(kind==='hotel'||use==='hotel'||/酒店|宾馆|大饭店/.test(name))return 'hotel';
  if(prog==='restaurant'||/restaurant|cafe|bakery|tea|diner|food|bar/.test(use)||/餐|茶|面|烤|咖|甜|饭|锅|披萨|冰室|食/.test(name)){
    return 'dining';
  }
  if(prog==='office'||kind==='office'||(kind==='tower'&&use!=='hotel')||/office|government|archive|port|customs/.test(use)||/写字楼|大厦|金融|中心|办公/.test(name)){
    return 'office';
  }
  if(prog==='retail'||kind==='mall'||kind==='shop'||/shop|market|mall|store|grocery/.test(use)||/超市|便利|商场|百货|市场|杂货|商行/.test(name)){
    return 'retail';
  }
  if(kind==='residential'||kind==='house'||use==='residential'||/公寓|小区|宅|里|苑|楼/.test(name))return 'residential';
  return null;
}

const RoomEncounters={
  dining:['indoor_food_photo','indoor_cafe_latte_art'],
  office:['indoor_boss_ppt','indoor_office_coffee_flood'],
  retail:['indoor_egg_rush','indoor_mall_mannequin'],
  hotel:['indoor_hotel_luggage','indoor_hotel_buffet_choco'],
  gym:['indoor_gym_protein','indoor_gym_yoga_balls'],
  hospital:['indoor_hospital_needle'],
  residential:['indoor_apt_cabbage','indoor_apt_mahjong']
};
