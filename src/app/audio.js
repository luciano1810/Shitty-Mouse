// 声音只读所在空间和正在播放的新闻。NPC 听觉仍由模拟噪声单独驱动。
AU.scene={
  ferry:TIDE_FERRY,flight:TIDE_RUNAWAY,localFire:TideFire.local,
  eachCarNear:CL3.eachCarNear,
  fittings:()=>CITYGAME.current()?.plan.objs,
  news:TideChannel.now,
  camera:()=>(Tide.lighting||Tide.view)?.matrix,
  emergency:()=>TIDE_DISTRICT.active()||TIDE_CAPSIZE.active()||TIDE_RUNAWAY.fatal(),
  sewer:()=>TideSewer.active(),
  night:()=>CityTime.hour>=19||CityTime.hour<5,
  indoor:()=>!!G.inBuilding||BAYRAIL.active()||DAY3.view.indoor>.5
};
