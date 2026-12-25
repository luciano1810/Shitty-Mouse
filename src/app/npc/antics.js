const Antics=actorAntics({
  BAYRAIL, CITYCATS, CITYGAME, CONTACT3, Capture, Claims, Evidence, Senses,
  safety:NpcSafety,beginSlide:(v,p)=>Mischief.beginSlide(v,p), boxRustle, humanSlipRadius,
  notify:(kind,data)=>Comedy.emit(kind,data), popText,
  prank:(kind,data)=>Pranks.emit(kind,data), robotOnFloor:()=>Pranks.robot(), sfx,
  slipped:(c,p)=>Comedy.slip(c,p)
});
const Mischief=mischief({
  Antics, BAYRAIL, CITYDAMAGE, CONTACT3, Capture, Claims, Evidence, G3,
  TideDynamics, TideFire, WRECK3, WorldManager, addNoise, npcDropFood, npcEndMeeting, npcSay,
  npcStartle, popText, sfx, splat:p=>AU.emit('splat',{x:p.x,y:p.y}), wakeOwner
});
