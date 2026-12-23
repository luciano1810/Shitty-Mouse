function feedGut(amount){ rat.gut=Math.min(CFG.gutMax,rat.gut+amount); }
function refill(amount){ rat.stamina=Math.min(CFG.staminaMax,rat.stamina+amount); }
function conceal(seconds){ rat.hidden=Math.max(rat.hidden,seconds); }
function usePouch(){
  if(rat.hero!=='hamster'||!rat.pouch||rat.gut>=CFG.gutEmpty)return;
  feedGut(rat.pouch);rat.pouch=0;rat.usedPouchUntil=G.t+4;
  addText(rat.x,rat.y-35,'取出存粮','#f1d997',14);
}
function eatIngredient(type,gain){
  if(rat.hero==='hamster'&&!rat.pouch&&rat.gut>=CFG.gutMax*.6){
    rat.pouch=Math.min(gain,CFG.eatGain);
    feedGut(gain-rat.pouch);
    addText(rat.x,rat.y-42,'存粮 +1','#f1d997',14);
  }else feedGut(gain);
  mixFood(type);
  if(FOOD[type]?.energy){
    refill(FOOD[type].energy);
    rat.tired=Math.max(0,rat.tired-.25);
  }
  Casebook.event('taste',type);
  Comedy.emit('eat',{kind:type});
  G.evt?.onEat?.(gain);
  questTick('eat');
  if(BLENDS.includes(pooType()))questTick('recipe');
}
function mixFood(type){
  rat.gutTypes.push(type);
  if (rat.gutTypes.length>2) rat.gutTypes.shift();
}

function eat(f, idx, foods=G.foods){
  if(!ItemStore.take(f,foods,idx))return false;
  eatIngredient(f.type,CFG.eatGain);
  addText(f.x, f.y-16, FOOD[f.type].name + ' 下肚', FOOD[f.type].dark, 12);
  ring(f.x, f.y, FOOD[f.type].hex, 3, 22, 0.3);
  G.noise = Math.min(CFG.noiseMax, G.noise + 2.5);
  Senses.noise(f.x,f.y,2.5);
  sfx.eat();
  hud();
  if(!I3.busy())I3.play('eat',null,null);
  return true;
}
