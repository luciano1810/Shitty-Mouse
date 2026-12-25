function pooVsCar(c,p,vehicle=c){
  if(!canSkidOn(vehicle,p))return;
  if(rollVehicleSkid(c,p,vehicle))carSlip(c,p,vehicle);
  else carSquash(p);
}

function carSquash(p){
  if (p.squashCool && p.squashCool > G.t) return;
  p.squashCool = G.t + 1.6;
  p.smear = clamp((p.smear||0) + 0.12, 0, 1);
  burst(p.x, p.y, 3, POO[p.type].light, 90);
}

function recordVehicleSkid(c,p){
  G.carSlips++;
  Assignments.tick('carslip',1);
  if(p)Evidence.attach(c,p);
  return bookIncident('carSlips',null,{asset:c,source:p,at:{x:c.x/TILE,z:c.y/TILE,base:c.deckY,scope:'street'}});
}

function carSlip(c,p,vehicle=c){
  skidOnStain(c,p);
  if(c.kind==='taxi'&&!c.brakeCut)TaxiParking.enter(vehicle,c);
  c.ratIncidentUntil=G.t+c.slipT+.1;
  if(spicyStain(p)){
    c.chiliSlip=true;
    c.chiliUntil=G.t+c.slipT+1.2;
  }
  const fee=recordVehicleSkid(c,p);
  const slipLabel = (c.kind==='ambulance'||c.type==='ambulance') ? '救护车打滑 '
    : (c.kind==='fireTruck'||c.type==='fireTruck') ? '消防车打滑 ' : '打滑 ';
  popText(c.x, c.y - 44, slipLabel + fee, '#ffe08a', 26);
  if (c.kind==='fireTruck'||c.type==='fireTruck'){
    addText(c.x, c.y - 72, c.chiliSlip ? '消防车踩辣屎甩尾！没法灭火了！' : '消防车打滑甩尾！没法灭火了！', '#ffcf7a', 16);
  }
  ring(p.x, p.y, '#ffe0a0', 8, 110, 0.5);
  burst(p.x, p.y, 12, '#e8d0a0', 240);
  sfx.carSkid();
  G.shake = Math.max(G.shake, 0.75); G.shakeT = 0.14;
  G.hitStop = 0.03;
  G.flash = Math.max(G.flash, 0.10);
  addNoise(22,c.x,c.y,{scope:'street',base:c.deckY??0});
}
