// 旧城未配置耐久的物件沿用原来的冲撞次数，调价不改变手感。
const sturdyFixtures = new Set(['desk','sofa','wardrobe','cabinet','tv','fridge','washer','tree','hydrant',
  'freezer','vending','trafficlight','parkedcar','parkedcar2','container','bus','forklift','truck',
  'boxcar','building','beacon','gantry','transformer','turnstile','lamp']);
const fixedFixtures=new Set(['hole','stairs','pipe','sewer','elevator','manhole','parkingline','pond','pitmark','sand']);
function prepareDurability(objects){
  for(const o of objects){
    if(fixedFixtures.has(o.kind)){
      o.breakable=false;
      continue;
    }
    if(o.breakable && o.hp>0 && o.hp<999)continue;
    o.breakable=true;
    o.maxHp=o.hp=sturdyFixtures.has(o.kind) ? 4 : 2;
  }
  return objects;
}
