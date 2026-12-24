const CBAY=bayScene(CITY3D,{
  roads:CR3,fixtures:CP3,cityPart:CONTACT3.cityPart,doorSpec:BuildingDoors.doorSpec,inMerge:CITYDECK.inMerge,
  railway:kit=>railwayStructure(CITY3D,kit,CONTACT3.cityPart,TideSewer.railDoor,BAYTRACK,BAYRAIL)
});
