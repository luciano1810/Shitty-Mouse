// 保留原事件先后顺序。任何一帧的结算、新闻与任务都消费这一次上报。
function notifySystems(kind,data){
  Satire.emit(kind,data);
  Pranks.emit(kind,data);
  Luggage.emit(kind,data);
  if(kind==='reset'){
    EventNPCs.clearAll();
    SpawnView.reset();
    Encounters.reset();
    DistrictPlay.reset();
    DeliveryTraffic.reset();
    WorldEncounters.reset();
  }else{
    DistrictPlay.emit(kind,data);
    if(kind==='drop')DeliveryTraffic.spill(data.p);
    WorldEncounters.emit(kind,data);
  }
  TideWorldSystems.emit(kind,data);
  if(kind==='reset'){
    TideStreetEcology.reset();
    TideSewer.reset();
    TideIndoorSystems.reset();
  }
  if(kind!=='bill'&&kind!=='reset'){
    if(kind==='drop'||kind==='eat'){
      OpeningScene.onPlayerEvent(kind);
    }
    const px=data?.p?.x??data?.at?.x??data?.x??rat.x;
    const py=data?.p?.y??data?.at?.y??data?.y??rat.y;
    const mapped=kind==='drop'?'poop':kind;
    const cam=['wedding','copy','shopping','vending','officeChair','turnstile','treadmill',
      'shadowCinema','liveHijack','insSignFlip','dinoFossil','modernArt','protectedRat',
      'morseSOS','artSwap','weatherBalloon','fishTankBreak','cryoFreeze','crabAuction','operaGong'].includes(mapped);
    TideStory.onAction(mapped,px,py,G.floor||0,{camera:cam});
  }
}
function updateWorldSystems(dt){
  Pranks.update(dt);
  Antics.update(dt);
  Satire.update(dt);
  Luggage.update(dt);
  Commute.update(dt);
  Encounters.update(dt);
  DeliveryTraffic.update(dt);
  TideWorldSystems.update(dt);
  TideStreetEcology.update(dt);
  TideSewer.update(dt);
  TideIndoorSystems.update(dt);
  StoryKit.update(dt);
  TrafficContact.carryRider('story');
}
