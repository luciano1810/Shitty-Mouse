const TIDE_FRAME = (() => {
  'use strict';
  const {yaw,spawn}=TerminalFrame,{inv,fwd}=TerminalView;
  function transfer(r,inward){
    const a=TerminalFrame.transfer(r,inward);
    C3.yaw-=a;
    C3.reframe(inward?inv:fwd);
    ActorModels.turnFrame(a,inward?inv:fwd);
  }
  function street(root,indoor){
    TerminalView.street(root,indoor);
    SectionView.terminalShell(BuildingDamage.states.get(TIDE_SITE.terminal.id),!indoor);
  }
  function prepareCover(view){
    TIDE_TERMINAL.prepareCover(view);
    if(!TerminalFrame.inside()||G.inBuilding.level!==1||G.inBuilding.riding)return;
    const {decks}=AirportSession.state();
    for(const gate of TIDE_T1.gates){
      if(TIDE_STRUCTURE.available(gate.id)){
        VISIBILITY3.insideRoom(TIDE_JET.cabinSight(gate,decks[gate.id]?.k||0),view);
      }
    }
  }
  function start(){
    const [x,z]=spawn();
    CITYGAME.goto(x-.5,z-.5);
    rat.ang=yaw;
    C3.controllerCenter(rat.ang);C3.snap();
  }

  return {...TerminalFrame, ...TerminalView, transfer, street, prepareCover, start};
})();

const TerminalTreads=terminalTreads(TIDE_T1,id=>TIDE_STRUCTURE.available(id));
