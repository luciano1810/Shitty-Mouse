// A single read of the city authored by the game. Collect usable blocks
// before buildings and street furniture consume their cells.
const path=require('path');
let layer;
global.TIDE_MARINA_FORM=require('../src/worldgen/buildings/special/marina/form.js');
global.TIDE_SITE=require('../src/worldgen/geography.js');
global.TIDE_INTERCHANGE=require('../src/worldgen/roads/airport.js');
global.TIDE_DEEDS=require('../runtime/deeds.js');
global.TidePlanning=terrain=>{
  const {COLS,ROWS,rectFree}=terrain;
  const vacant=new Uint8Array(COLS*ROWS);
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)vacant[y*COLS+x]=+rectFree(x,y,x,y);
  layer={...terrain,vacant,reserved:terrain.reserved.slice(),structureMask:terrain.structureMask.slice()};
};
global.CityMath=require('../src/core/math.js');
global.stationSites=require('../src/worldgen/transit/rail/stations.js');
global.BuildingCatalog=require('../src/worldgen/buildings/catalog.js');
const plan=require(path.resolve(__dirname,'../game/cityplan3d.js'));
delete global.TidePlanning;
module.exports={plan,...layer};
