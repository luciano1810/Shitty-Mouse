// Only loaded in an isolated audio check. Give the score a nearby pursuer
// without adding an artificial NPC to physics or changing the mix targets.
(()=>{
  let chase=false;
  const command=Tide.command, mix=musicBank.mix;
  musicBank.mix=duck=>{
    if(!chase)return mix(duck);
    G.cats.push({x:rat.x+TILE*2,y:rat.y,floor:G.floor,state:'chase'});
    try{return mix(duck);}finally{G.cats.pop();}
  };
  Tide.command=cmd=>{
    if(cmd[0]!=='sound_check')return command(cmd);
    rat.inv=999;
    switch(cmd[1]){
      case 'pickup':AU.emit('pickup',{what:'key',...auXY()});break;
      case 'combo':sfx.chain(cmd[2]);break;
      case 'chase':rat.hidden=0;chase=true;sfx.ownerSpot();break;
      case 'impact':sfx.blast({x:rat.x+5*TILE,y:rat.y,power:.75});break;
      case 'caught':sfx.caught();break;
      case 'hide':chase=false;rat.hidden=30;AU.emit('door',{style:'qilou_lattice',...auXY()});break;
      case 'safe':rat.hidden=0;sfx.quest();break;
      case 'over':gameOver('cat');break;
    }
  };
})();
