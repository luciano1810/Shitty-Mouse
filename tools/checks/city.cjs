// 地图、照明、地契生成和地块拟合只需要城市的空间数据。生产与离线测绘共用生成器。
'use strict';
Object.assign(global,require('../../src/core/units.js'));
global.CityMath=require('../../src/core/math.js');
global.TIDE_MARINA_FORM=require('../../src/worldgen/buildings/special/marina/form.js');
global.TIDE_SITE=require('../../src/worldgen/geography.js');
global.TIDE_INTERCHANGE=require('../../src/worldgen/roads/airport.js');
global.stationSites=require('../../src/worldgen/transit/rail/stations.js');
global.BuildingCatalog=require('../../src/worldgen/buildings/catalog.js');
Object.assign(global,require('../../src/worldgen/buildings/special/newbay/form.js'));
global.newBayRoads=require('../../src/worldgen/roads/newbay.js');
global.roadCurves=require('../../src/worldgen/roads/curves.js');
global.surfaceStreets=require('../../src/worldgen/roads/streets.js');
global.highwayAlignments=require('../../src/worldgen/roads/highways.js');
global.railNetwork=require('../../src/worldgen/transit/rail/network.js');
global.stationApproachesPlan=require('../../src/worldgen/transit/rail/entrances.js');
global.buildingPrograms=require('../../src/worldgen/buildings/standard/programs.js');
global.PlanningHall=require('../../src/worldgen/buildings/standard/planning-hall.js');
global.terminalDefinition=require('../../src/worldgen/buildings/special/airport/definition.js');
global.marinaDefinition=require('../../src/worldgen/buildings/special/marina/definition.js');
global.LANDING3=require('../../src/worldgen/landings.js');
global.JinghuForm=require('../../src/worldgen/buildings/special/jinghu/form.js');
global.JinghuSite=require('../../src/worldgen/buildings/special/jinghu/definition.js');
global.musicHallDefinition=require('../../src/worldgen/buildings/special/jinghu/music.js');
global.MuseumPlan=require('../../src/worldgen/buildings/special/museum/definition.js');
global.PolicePlan=require('../../src/worldgen/buildings/special/police/definition.js');
global.HospitalPlan=require('../../src/worldgen/buildings/special/hospital/definition.js');
global.SkylineDraft=require('../../src/worldgen/buildings/special/skyline/draft.js');
global.SkylinePlan=require('../../src/worldgen/buildings/special/skyline/definition.js');
global.TVTowerPlan=require('../../src/worldgen/buildings/special/tvtower/definition.js');
global.wanxinliDefinition=require('../../src/worldgen/buildings/special/wanxinli/definition.js');
global.newBayDefinition=require('../../src/worldgen/buildings/special/newbay/definition.js');
global.surveyDistricts=require('../../src/worldgen/planning/districts.js');
global.PlotUses=require('../../src/worldgen/planning/uses.js');
global.planOpenSpaces=require('../../src/worldgen/planning/open-space.js');
global.createCityPlan=require('../../src/worldgen/cityplan.js');

function city(planning,options){
  const deeds=require('../../src/content/data/deeds.js');
  const lots=planning?null:require('../../src/content/data/lots.js');
  return global.CITY3D=createCityPlan(TIDE_SITE,deeds,lots,planning,options);
}
function survey(){
  return createCityPlan(null,null,null,require('../data/survey.cjs').seed);
}
module.exports={city,survey};
