// 受热只决定警告和引燃时机。已燃烧的车加快原倒计时，不再登记第二次起火。
function heatVehicle(body,heat,limit,warning){
  if(body.burning>0&&body.crashed){
    body.burning=Math.max(.25,body.burning-heat*.15);
    if(body.delayEntry)body.delayEntry.delay=body.burning;
    return false;
  }
  body.fireHeat=(body.fireHeat||0)+heat;
  if(body.fireHeat>=limit)return true;
  if(body.fireHeat>=warning)return 'smoke';
  return false;
}
