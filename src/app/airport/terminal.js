const TIDE_DECK=flightDeck({
  session:AirportSession,game:G3,captured:Capture.active,inside:TerminalFrame.inside,flight:TIDE_RUNAWAY,
  available:TIDE_STRUCTURE.available,isOpen:CITYUI.isOpen,toast:UI3.toast,wall:CONTACT3.wall
});
const Luggage=terminalLuggage({
  session:AirportSession,game:G3,captured:Capture.active,inside:TerminalFrame.inside,contacts:CONTACT3,
  special:CITY_NEWS.special,world:CITYGAME,scanning:TIDE_PASSENGERS.scanning,toast:UI3.toast
});

// 模型建在 T1 坐标系中。室内墙、街景幕墙和轨道出入口读取同一轮的结构状态。
const TIDE_TERMINAL=terminalExterior({
  structure:TIDE_STRUCTURE,indexBridge:TerminalTreads.indexBridge,buildPilot:TIDE_RUNAWAY.build,
  opening:AirportSession.opening,onStairs:CITYGAME.onStairs,ruined:CITYBREACH.ruined,
  preview(){
    const plan=AirportSession.preview()?.plan||CITYGAME.previewPlan();
    return plan?.airport?plan:null;
  }
});
const TIDE_AIRPORT={
  ...AirportSession,
  ...airportServices({
    session:AirportSession,ruined:CITYBREACH.ruined,facility:TIDE_TERMINAL.facility,deck:TIDE_DECK,
    luggage:Luggage,available:TIDE_STRUCTURE.available,inside:TerminalFrame.inside,
    loose:TideDynamics.airportLoose,seated:()=>Casebook.event('seated'),
    refill,eatIngredient,feedGut,addNoise,transfer:RailGuide.airport,
    water(o){
      const base=CITYGAME.floorBaseY();
      WRECK3.plume({x:o.x+o.w/2,y:base+.692,z:o.y+o.h/2,base,scope:WorldManager.layer()},'water',.941,.72);
    }
  })
};
const TIDE_LOBBY=terminalRooms({
  contacts:CONTACT3,available:TIDE_STRUCTURE.available,request:TIDE_PASSENGERS.request,
  deck:TIDE_DECK,luggageRide:Luggage,indexFloor:TerminalTreads.indexFloor,state:TIDE_AIRPORT.state,
  shellWalls(p){
    function panel(x,z,gx,gz,w,d){
      const tx=gx+p.x0,tz=gz+p.y0;
      const item={outer:true,tx,tz,ranges:[],broken:CITYBREACH.open(TIDE_SITE.terminal.id,p.level,tx,tz)};
      p.panels.set(tx+','+tz,item);
      CONTACT3.wall(p,p.x0+x,2.21,p.y0+z,w,4.42,d,0,item);
    }
    TerminalEnvelope.cells(p,panel);
    if(!p.level)CONTACT3.wall(p,p.x0+61.68,1.36,p.y0+41.96,.64,2.72,.08,0,null);
    TIDE_STRUCTURE.threshold(p,p.level,.041,20.5,.082,3.11);
    if(!p.level)TIDE_STRUCTURE.threshold(p,2,26.5,.041,1.76,.082);
    else{
      const stop={outer:true,get broken(){return BAYRAIL.terminalOpen(18.5);}};
      CONTACT3.wall(p,p.x0+67.96,1.494,p.y0+18.5,.081,2.98,3.012,0,stop);
    }
  }
});
