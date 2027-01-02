// A single local session. All wall-clock, input and persistence enter through
// this boundary. Simulation time remains clamped exactly as in the 3D edition.
Tide.playing=false;
Tide.photo=-1;
Tide.damageSerial=1;
Tide.envTimings=[];
Tide.submitTimings=[0,0,0];
Tide.lastSnapMs=0;
Tide.prof={
  start(){this.since=performance.now();},
  mark(key){const t=performance.now();this.add(key,t-this.since);this.since=t;},
  sum:{},max:{},n:0,reset(){this.sum={};this.max={};this.n=0;},
  add(k,ms){this.sum[k]=(this.sum[k]||0)+ms;if(ms>(this.max[k]||0))this.max[k]=ms;},
  report(){const out={};for(const k in this.sum)out[k]=[+(this.sum[k]/Math.max(1,this.n)).toFixed(2),+(this.max[k]||0).toFixed(1)];return out;}
};
function tideOptions(){
  return {visual:VisualSettings.config,clock:CityTime.hour,phase:CityTime.phase(),camera:C3.getSettings(),
    heroes:HERO3.roster.map(h=>[h.id,h.name,h.trait]),audio:{...Object.fromEntries(soundNames.map(k=>[k,AU.vol(k)])),muted:AU.muted}};
}
function tideSnapshot(presentMap=true){
  const p=G.pursuit,playing=G3.started,paused=G3.paused,catcher=Capture.state();
  const note=UI3.note();
  const result={mode:G.over?'over':!playing?'title':paused?'pause':'play',time:G.t,hero:G3.hero,
    booted:G3.booted,note:playing&&TideSewer.active()&&note?.[1]==='teach'?null:note,locked:PlayInput.locked(),
    scale:Graphics.limits.scale,quality:Graphics.level,clock:CityTime.clock(),phase:CityTime.phase(),weather:G.weather?.type||'clear',
    weatherLabel:G.weather?.label||'晴天',
    actionRate:playing&&!paused&&!G.over?(G.actionRate||1):1,
    fps:Tide.fps??0,damageSerial:Tide.damageSerial};
  if(!playing||paused||Tide.settingsDirty){result.settings=tideOptions();Tide.settingsDirty=false;}
  if(!playing||paused||G.over)result.book=Casebook.snapshot();
  if(G.over)result.result=Tide.conclusion;
  if(Tide.lighting){
    result.env=Tide.lighting;Tide.lighting=null;
    if(playing){
      result.env.cascade=TIDE_DISTRICT.fx();
      result.env.screen=TideBoard.frame();
      result.env.broadcast={story:TideChannel.now(),clock:CityTime.clock()};
    }
  }
  result.physicsSerial=TideDynamics.stats().serial;
  if(Tide.changed){result.prefs=Tide.prefs;Tide.changed=false;}
  if(playing&&!G.over)result.music=Tide.music;
  if(p&&playing){
    result.city=citySnapshot(presentMap,p);
    if(!G.over&&!paused)result.physics=TideDynamics.snapshot();
    if(paused)result.progress={recent:p.recent,pursuer:PURSUIT.label(p.tier)};
    result.hud=HUD.snapshot(result.city,p,catcher,paused);
  }
  if(Tide.diagnostics.length)result.warnings=Tide.diagnostics.splice(0);
  if(Tide.editorHover)result.editor=Tide.editorHover;
  result.speech_mute=!!(Tide.quiet||AU.muted||!playing||paused||G.over||AU.vol('master')*AU.vol('sfx')<0.04);
  if(TideSpeech.tv)result.tv=TideSpeech.tv;
  if(Tide.readback)result.check=Tide.readback();
  if(Tide.benchMode){
    const s0=performance.now();
    const out=JSON.stringify(result);
    Tide.lastSnapMs=performance.now()-s0;
    return out;
  }
  return JSON.stringify(result);
}
function tidePrepare(){
  if(!G3.booted)Tide.resetRound();
  return 'ready';
}
function tideBoot(){
  // 分段装载时只在第一次进入宿主入口处检查脚本边界。
  for(const [name,fn,file] of [
    ['tideTick',tideTick,'session'],['tidePrepare',tidePrepare,'session'],['tideMap',tideMap,'ui/atlas'],
    ['Tide.command',Tide.command,'controls'],['Tide.resetRound',Tide.resetRound,'world/round']
  ]){
    if(typeof fn!=='function')throw new Error('src/app/'+file+'.js -> '+name+' missing');
  }
  C3.loadSettings();
  return tideSnapshot();
}
function tideTick(seconds,commands){
  const dt=Math.max(0,Math.min(.033,seconds));
  Tide.advanceTimers(Math.min(.1,seconds));
  let presentMap=true;
  if(commands&&commands!=='[]'){
    const actions=JSON.parse(commands);
    // main.gd skips interface.present during staged loading. Keep map
    // changes pending until the first frame that reaches the atlas.
    for(const cmd of actions){
      if(cmd[0]==='start_world'||cmd[0]==='start_ai')presentMap=false;
      Tide.command(cmd);
    }
  }
  if(Tide.photo>=0){
    if(Tide.currentPhoto!==Tide.photo){
      Tide.lastPhoto?.dispose();
      Tide.lastPhoto=heroPortrait(Tide.photo,HERO3.roster[Tide.photo],SceneSubmit.draw);Tide.currentPhoto=Tide.photo;
    }
  }else if(G3.started&&!G.over&&(!G3.paused||Tide.redraw)){
    const measure=!!(Tide.readback||Tide.benchMode);
    const t0=measure?performance.now():0;
    G.actionRate=G3.paused?1:AccidentTime.step(Math.min(.1,seconds));
    advanceGame(G3.paused?0:dt*G.actionRate);
    const t1=measure?performance.now():0;
    draw();
    if(measure){
      const drawMs=performance.now()-t1;
      const st=Tide.submitTimings||[0,0,0];
      Tide.envTimings=[t1-t0,drawMs,Math.max(0,drawMs-st[0]-st[1]),st[0],st[1],st[2],Tide.lastSnapMs||0];
    }
    Tide.redraw=false;
  }
  updateAudio(dt);
  return tideSnapshot(presentMap);
}
