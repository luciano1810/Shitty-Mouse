// 索引供所有城区与查询共用。装配层从内容包传入地契与地块。
var CITY3D;
function buildCity(deeds,lots){
  CITY3D=createCityPlan(TIDE_SITE,deeds,lots);
}
