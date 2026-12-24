/* 键盘起跑已经有当帧的方向，直接使用它，避免延迟动作在松键后才发动。 */
function tryDash(direction){
  if (Capture.active()) return;
  if (direction?.run){
    if (dash(direction)) I3.play('dash', null, null);
    return;
  }
  if (!G3.started || G3.paused || I3.busy() || !I3.play('dash', null, dash)){
    dash();
  }
}

function dash(direction){
  if(TIDE_ISLES.locked())return;
  if (!G.running || G.over || G.inPipe || TIDE_RUNAWAY.active()) return;
  if(!beginDash(direction,PlayInput.movement,()=>Evidence.begin('dash','冲刺撞击',rat)))return;
  Senses.noise(rat.x,rat.y,16*(G.evt?.noise??1)*(G.quietT>0?.45:1));
  sfx.dash();
  burst(rat.x, rat.y, 5, '#c8b79c', 70);
  return true;
}

function ratSmashCheck(){
  if(rat.dashT>0&&rat.smashCool<=0&&CONTACT3.ready)CONTACT3.smash();
}
