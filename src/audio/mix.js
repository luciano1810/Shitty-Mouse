function updateAudio(dt){
  const active=Tide.playing&&!G.over, live=active&&!G.paused;
  if(live)AU.update(dt);
  for(const src of ongoingSound)src.issue(0);
  transportSound(live);
  if(live)TideSpeech.tickBabble();
  TideSpeech.tickTv(live);

  const v=AU.vol;
  const sceneGain=G.paused ? .36 : live&&AU.scene.emergency() ? .14 : 1;
  const duck=Math.min(sceneGain,AU.duckGain());
  Tide.music=active ? musicBank.mix(Tide.quiet?0:duck) : undefined;
  // 世界预热时 G.t 仍为零。给街声一秒进入，界面和玩家动作保持即时响应。
  const ambience=active?clamp(G.t,0,1)*(G.paused?.25:1):0;
  __bridge(7,Tide.quiet||AU.muted?0:v('master'),active?v('music')*duck:0,
    active?v('sfx')*(G.paused?.3:1):0,v('amb')*ambience,v('ui'),+AU.isIndoor(),+active);
}
