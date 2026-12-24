let CWATER;
function buildWaterfront(scene,city){
  CWATER=waterfrontView(city,waterfrontPlan(city),CONTACT3.cityPart);
  return CWATER.group;
}
