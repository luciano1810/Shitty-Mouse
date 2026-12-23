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
Interactions.register(['district'],{scan:DistrictPlay.offer,use:DistrictPlay.use,priority:60,lazy:true});
Interactions.register(['worldEncounter'],{scan:WorldEncounters.offer,use:WorldEncounters.use,priority:70,lazy:true});
