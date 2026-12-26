function eatIngredient(type,gain){
  digest(type,gain);
  Casebook.event('taste',type);
  Comedy.emit('eat',{kind:type});
  G.evt?.onEat?.(gain);
  Assignments.tick('eat');
  if(BLENDS.includes(pooType()))Assignments.tick('recipe');
}

function eat(f, idx, foods=G.foods){
  if(!ItemStore.take(f,foods,idx))return false;
  eatIngredient(f.type,CFG.eatGain);
  addText(f.x, f.y-16, FOOD[f.type].name + ' 下肚', FOOD[f.type].dark, 12);
  ring(f.x, f.y, FOOD[f.type].hex, 3, 22, 0.3);
  recordSurfaceNoise(2.5, WorldManager.playerSurface());
  Senses.noise(f.x,f.y,2.5);
  sfx.eat();
  hud();
  if(!I3.busy())I3.play('eat',null,null);
  return true;
}
