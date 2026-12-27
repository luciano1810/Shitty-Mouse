// Loaded after chapter registration. Equal priorities retain registration order.
Interactions.register(['sewerAction','sewerExit','sewerEntry'],{
  scan:TideSewer.offer,use:TideSewer.use,priority:0,force:true
});
Interactions.register(['indoorLandmark','indoorProgram'],{
  scan:TideIndoorSystems.offer,use:TideIndoorSystems.use,priority:40,force:true
});
Interactions.register(['vignette'],{
  scan:TideStreetEcology.offer,use:TideStreetEcology.use,priority:50,force:true
});
Interactions.register(['prank'],{scan:Pranks.offer,use:Pranks.use,priority:30,lazy:true});
Interactions.register(['district'],{use:DistrictPlay.use});
Interactions.register(['busSign'],{use:t=>BusRide.read(t.ref)});
Interactions.register(['busSeat'],{use:BusRide.toggleSeat});
Interactions.register(['busButton'],{use:BusRide.pressButton});
Interactions.register(['ebike'],{use:DeliveryTraffic.use});
Interactions.probe(()=>{
  const district=DistrictPlay.offer(),bike=DeliveryTraffic.offer();
  if(!district||!bike)return district||bike;
  return StreetScene.gap(rat,bike)<StreetScene.gap(rat,district)?bike:district;
},60);
Interactions.register(['worldEncounter'],{scan:WorldEncounters.offer,use:WorldEncounters.use,priority:70,lazy:true});
