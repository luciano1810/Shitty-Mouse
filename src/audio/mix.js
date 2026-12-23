function updateAudio(dt){
  if(Tide.playing)AU.update(dt);
  for(const src of ongoingSound)src.issue(0);
  const live=Tide.playing&&!G.over&&!G.paused;
  transportSound(live);
  if(live)TideSpeech.tickBabble();
  TideSpeech.tickTv(live);
  const v=AU.vol;
  const sceneGain=live&&AU.scene.emergency()?.12:1;
  __bridge(7,Tide.quiet||AU.muted?0:v('master'),v('music')*musicBank.gain()*(Tide.time<Tide.duckUntil?1-Tide.duck:1)*(G.paused?.28:sceneGain),
    v('sfx'),Tide.playing?v('amb')*(G.paused?.25:1):0,v('ui'),+AU.isIndoor());
}
