function noPoopLeft(){
  if(rat.gut<=0)Comedy.empty();
  UI3.toast(rat.gut>0?'剩下的料只够挣脱，先找点吃的':'肚子空了，先找点吃的','info');
  return false;
}

function startCharge(src){
  if (!G.running || G.over || TIDE_RUNAWAY.active() || TIDE_ISLES.locked() ||
      rat.cd>0 || rat.spray || rat.charging || G3.catchState())return false;
  if (rat.gut<CFG.gutEmpty)return noPoopLeft();
  rat.charging=true;
  rat.charge=0;
  rat.chargeSrc=src||'ptr';
  const baseHz=rat.hero==='capybara'?125:rat.hero==='hamster'?245:175;
  AU.tone(AU.now(),baseHz,baseHz*1.32,0.055,'triangle',0.052);
  return true;
}

function releaseCharge(){
  if (!rat.charging)return false;
  const f=poopChargeInfo().force;
  rat.charging=false;rat.charge=0;rat.chargeSrc=null;
  return doPoop(f);
}

function updateGut(dt,event){
  chargeGut(dt,event);
  G3.updateChargeInput(dt);
}

function canDribble(){
  return rat.slack>CFG.leakThreshold && rat.gut>4 && !G.inHole && !G.inPipe &&
    !G.fall && !rat.stairway && !G.inBuilding?.riding && !BAYRAIL.active() &&
    !rat.charging && !rat.spray && !G.over && !G3.catchState() && !TIDE_RUNAWAY.active() && !TIDE_ISLES.locked();
}
