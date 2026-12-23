const CITYDECK=(()=>{
  const deck=roadDecks({site:TIDE_SITE,berth:TIDE_INTERCHANGE.berth,
    openDoor:()=>TIDE_AIRPORT.opening(1),deckYAt:CR3.deckYAt,gap:RoadCuts.gap});
  const advance=deckMotion(deck,{
    tile:TILE,
    street:(r,x,z)=>resolveTile(r,11,x,z),
    fall(r,height){if(r===rat&&!G.fall)G.fall={height,speed:0};}
  });
  function move(r,dt){
    if(r.deck?.roof)return ROOFS3.move(dt);
    if(r===rat&&ROOFS3.approach(dt))return true;
    return advance(r,dt);
  }
  return {...deck,move};
})();
