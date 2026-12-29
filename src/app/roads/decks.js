const CITYDECK=(()=>{
  const deck=roadDecks({site:TIDE_SITE,berth:TIDE_INTERCHANGE.berth,
    openDoor:()=>TIDE_AIRPORT.opening(1),deckYAt:CR3.deckYAt,gap:RoadCuts.gap});
  const advance=deckMotion(deck,{
    tile:TILE,
    streetClear:(x,z)=>!CONTACT3.blocked(x*TILE,z*TILE,11,0,HERO3.active.body.height),
    street:(r,x,z)=>resolveTile(r,11,x,z),
    fall(r,height){if(r===rat&&!G.fall)G.fall={height,speed:0};}
  });
  function move(r,dt){
    if(r.deck?.roof)return ROOFS3.move(dt);
    if(r===rat&&ROOFS3.approach(dt))return true;
    return advance(r,dt);
  }
  function catPoint(c,x,y){
    const p=deck.surface(x/TILE,y/TILE,{h:c.deck,s:c.u,y:c.deckY});
    return p?.h===c.deck&&supportsSurface(p.x,p.z,p.y,'street')?p:null;
  }
  return {...deck,move,catPoint};
})();
