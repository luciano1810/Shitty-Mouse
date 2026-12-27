const NewBayDrive=garagePassage(newBayRoads);
const NEWBAY=(()=>{
  const {nearby,use,actions,jobs}=newBayActivities({
    ruined:CITYBREACH.ruined,onStairs:CITYGAME.onStairs,times:BAYRAIL.newBayTimes,
    toast:UI3.toast,addNoise,eatIngredient
  });
  const layout=newBayFixtures(CONTACT3.bayFixture);
  const model=newBayBuilding({
    layout,cityPart:CONTACT3.cityPart,nearestPanel:CityWalls.nearestPanel,
    actions,jobs,fixtureAnim:o=>OldFixtures.anim(o)
  });
  return {...model,contacts:layout.contacts,nearby,use};
})();
