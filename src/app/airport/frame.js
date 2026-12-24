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
  function start(){
    const [x,z]=spawn();
    CITYGAME.goto(x-.5,z-.5);
    rat.ang=yaw;
    C3.yaw=-Math.PI/2-yaw;C3.pitch=.25;C3.snap();
  }

  return {...TerminalFrame, ...TerminalView, transfer, street, start};
})();

const TerminalTreads=terminalTreads(TIDE_T1,id=>TIDE_STRUCTURE.available(id));
