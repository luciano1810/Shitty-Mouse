const OFFICE3=officeShifts({
  seatBroken:npcSeatBroken,objGone:npcObjGone,loseSeat:npcLoseSeat,
  coffeeAvailable:()=>CITYACT.listIndoor(CITYGAME.current().plan).length>0
});
