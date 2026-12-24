const TIDE_DISTRICT=powerPlant({
  BAYRAIL, BuildingFall, C3, CITYBREACH, CITYDAMAGE, CITYUI, Capture, Casebook, Evidence,
  NpcSafety, SITE3, TideDynamics, UI3, W3, WRECK3, avoidOnShift, gameOver
});

const TIDE_SWARM=islandAmbush({
  ensureArea:CITYCATS.ensureArea,direct:CITYCATS.direct,catAction:ActorModels.catAction,
  sanctuary:TIDE_SITE.sanctuary,hillY:TIDE_SITE.hillY,offshore:TIDE_SITE.offshore,
  hiss:gain=>AU.sfx('a_cat_hiss',{x:rat.x,y:rat.y,gain}),
  caught(){sfx.caught();C3.kick(.94,.24);UI3.pulse('bad');},
  gameOver
});
