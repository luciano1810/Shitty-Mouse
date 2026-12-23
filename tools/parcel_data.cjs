// A single read of the city authored by the game. Collect usable blocks
// before buildings and street furniture consume their cells.
let layer;
const plan=require('./checks/city.cjs').city(base=>{
  const terrain=require('./data/survey.cjs').capture(base);
  const {COLS,ROWS,rectFree}=terrain;
  const vacant=new Uint8Array(COLS*ROWS);
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)vacant[y*COLS+x]=+rectFree(x,y,x,y);
  layer={...terrain,vacant,reserved:terrain.reserved.slice(),structureMask:terrain.structureMask.slice()};
});
module.exports={plan,...layer};
