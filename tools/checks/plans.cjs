// Both the plan and lighting surveys read the production layouts in a fresh Node process.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
global.TIDE_MARINA_FORM=require('../../src/worldgen/buildings/special/marina/form.js');
global.TIDE_SITE=require('../../src/worldgen/geography.js');
global.TIDE_DEEDS=require('../../runtime/deeds.js');
global.TIDE_INTERCHANGE=require('../../src/worldgen/roads/airport.js');
global.TIDE_T1=require('../../src/worldgen/buildings/special/airport/layout.js');
global.MarinaGardenPlan=require('../../src/worldgen/buildings/special/marina/garden.js');
global.TIDE_MARINA_LAYOUT=require('../../src/worldgen/buildings/special/marina/layout.js');
const text=fs.readFileSync(path.join(__dirname,'../../runtime/lots.js'),'utf8');
global.TIDE_PARCELS=JSON.parse(text.slice(text.indexOf('TIDE_PARCELS=')+13).trim().replace(/;$/,''));
global.CityMath=require('../../src/core/math.js');
global.stationSites=require('../../src/worldgen/transit/rail/stations.js');
global.BuildingCatalog=require('../../src/worldgen/buildings/catalog.js');
Object.assign(global,require('../../src/worldgen/buildings/special/newbay/form.js'));
global.newBayShops=require('../../src/worldgen/buildings/special/newbay/shops.js');
const files=vm.createContext({TIDE_SITE,newBayTree});
function load(file,name){
  const source=fs.readFileSync(path.join(__dirname,'../..',file),'utf8');
  global[name]=vm.runInContext(source+'\n'+name,files,{filename:file});
}
load('src/worldgen/roads/newbay.js','newBayRoads');
const c=require('../../game/cityplan3d.js');
files.CITY3D=c;
global.StationEntry=require('../../src/worldgen/buildings/shared/station-entry.js');
global.newBayLayout=require('../../src/worldgen/buildings/special/newbay/layout.js');
global.FloorPlans=require('../../src/worldgen/buildings/standard/interiors.js');
global.window=global;
global.THREE=require('../../game/three.min.js');
global.MeshKit=require('../../src/render/kit.js');
module.exports=c;
