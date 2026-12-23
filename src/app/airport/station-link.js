const TIDE_STATION_LINK=(()=>{
  const {clear,apron}=TerminalLink;
  const passage=stationLink(clear,()=>CITYBREACH.ruined(TIDE_SITE.terminal.id));
  let gate;
  function sync(){
    if(!gate)return;
    gate.leds.visible=passage.available();
    gate.shutter.visible=!gate.leds.visible;
  }
  function build(root,platform,axis,base){
    gate=buildTerminalLink(root,platform,axis,base,CITYPARTS,passage.available);
    passage.connect(gate.centre,gate.control,gate.reader);
    gate.control.beforeBreak=gate.reader.beforeBreak=()=>{
      gate.shutter.visible=true;gate.leds.visible=false;
      UI3.toast('T1 直达闸口受损，请从站厅或航站楼正门绕行','warn');
      return sync;
    };
    sync();
    return gate;
  }
  return {build,open:passage.open,sync,clear,apron};
})();
