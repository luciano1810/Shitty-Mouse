// Both the plan and lighting surveys read the production layouts in a fresh Node process.
'use strict';
const c=require('./city.cjs').city();
global.TIDE_T1=require('../../src/worldgen/buildings/special/airport/layout.js');
global.MarinaGardenPlan=require('../../src/worldgen/buildings/special/marina/garden.js');
global.TIDE_MARINA_LAYOUT=require('../../src/worldgen/buildings/special/marina/layout.js');
global.newBayShops=require('../../src/worldgen/buildings/special/newbay/shops.js');
global.StationEntry=require('../../src/worldgen/buildings/shared/station-entry.js');
global.newBayLayout=require('../../src/worldgen/buildings/special/newbay/layout.js');
global.LANDING3=require('../../src/worldgen/landings.js');
global.FloorPlans=require('../../src/worldgen/buildings/standard/interiors.js');
global.THREE=require('../../vendor/three.min.js');
global.MeshKit=require('../../src/render/kit.js');
module.exports=c;
