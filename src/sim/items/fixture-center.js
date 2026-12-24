// 旧城平面中的 x、y 是物件矩形的左上角，以米计。模板以底部中心为原点。
function fixtureCenter(o){
  const w=o.w||1,h=o.h||1;
  return {x:o.x+w/2,z:o.y+h/2,w,h};
}
