// 未分配到分轨的短音也通过同一个事件表。动作、音乐和环境分轨各注册一次。
for(const [evt,play] of Object.entries({
  jump(){ AU.tone(AU.now(), 260, 420, 0.09, 'triangle', 0.045); },
  land(){ const t = AU.now(); AU.tone(t, 150, 70, 0.1, 'sine', 0.07); AU.noise(t, 0.06, 900, 0.03); },
  dash(){ AU.noise(AU.now(), 0.16, 500, 0.06); },
  floor(){ AU.tone(AU.now(), 300, 500, 0.1, 'triangle', 0.05); },
  chaos(){ const t = AU.now(); AU.tone(t, 500, 120, 0.4, 'sawtooth', 0.07); AU.noise(t, 0.3, 1600, 0.05); },
  warn(){ AU.tone(AU.now(), 400, 300, 0.16, 'square', 0.05); },
  lamp(){ AU.tone(AU.now(), 120, 60, 0.4, 'sine', 0.06); },
  drip(){ const t = AU.now(), f = 420 + Math.random()*260; AU.tone(t, f, f*0.55, 0.07, 'sine', 0.045); AU.noise(t, 0.06, 2600, 0.02); },
  skid(){ const t = AU.now(); AU.noise(t, 0.34, 2400, 0.07); AU.tone(t, 520, 180, 0.30, 'sawtooth', 0.04); },
  horn(){ const t = AU.now(); AU.tone(t, 392, 392, 0.16, 'square', 0.035); AU.tone(t, 494, 494, 0.16, 'square', 0.028); },
  'break'(d){ const t = AU.now(); AU.noise(t, d && d.small ? 0.08 : 0.26, d && d.small ? 1600 : 1200, d && d.small ? 0.045 : 0.1); AU.tone(t, 320, 200, 0.07, 'square', 0.03); },
  turn(){ AU.noise(AU.now(), 0.06, 900, 0.02); },
  fire(){ AU.noise(AU.now(), 0.30, 700, 0.03); },
  startle(){ const t = AU.now(); AU.tone(t, 520, 760, 0.10, 'triangle', 0.05); AU.tone(t+0.09, 760, 460, 0.12, 'triangle', 0.04); },
  camera(){ AU.tone(AU.now(), 1800, 1800, 0.02, 'square', 0.025); },
  mop(){ const t = AU.now(); AU.noise(t, 0.12, 1400, 0.03); AU.tone(t, 520, 320, 0.10, 'triangle', 0.03); },
  'owner:wake'(){ const t = AU.now(); AU.tone(t, 150, 78, 0.34, 'sine', 0.075); AU.noise(t, 0.30, 260, 0.04); },
  'owner:spot'(){ const t = AU.now(); AU.tone(t, 420, 700, 0.11, 'square', 0.055); AU.tone(t+0.10, 700, 980, 0.10, 'square', 0.04); },
  'npc:kick'(){ const t = AU.now(); AU.noise(t, 0.12, 420, 0.10); AU.tone(t, 180, 60, 0.20, 'square', 0.07); },
  'npc:steal'(){ const t = AU.now(); AU.tone(t, 680, 1040, 0.06, 'triangle', 0.05); AU.tone(t+0.05, 1040, 620, 0.09, 'triangle', 0.04); },
  'npc:swat'(d){
    const t = AU.now();
    if (d.kind === 'stomp'){ AU.noise(t, 0.10, 300, 0.09); AU.tone(t, 120, 48, 0.16, 'square', 0.07); }
    else if (d.kind === 'sweep'){ AU.noise(t, 0.16, 1500, 0.05); AU.tone(t, 500, 220, 0.12, 'triangle', 0.035); }
    else { AU.noise(t, 0.08, 900, 0.045); AU.tone(t, 340, 260, 0.10, 'triangle', 0.035); }
  },
  'npc:miss'(){ const t = AU.now(); AU.noise(t, 0.14, 1100, 0.032); AU.tone(t, 300, 180, 0.10, 'sine', 0.022); }
}))AU.on(evt,play);

function auXY(){return {x:rat.x,y:rat.y};}
const sfx = {
  poop(kind, runny){ AU.emit('poop', Object.assign({ kind, runny: runny || 0 }, auXY())); },
  slip(){ AU.emit('slip', Object.assign({ who:'rat' }, auXY())); },
  chaos(){ AU.emit('chaos', auXY()); },
  caught(){ AU.emit('caught', auXY()); },
  eat(){ AU.emit('eat', Object.assign({ kind:'?' }, auXY())); },
  dash(){ AU.emit('dash', auXY()); },
  stairs(){ AU.emit('stairs', auXY()); },
  pipeIn(){ AU.emit('pipe', Object.assign({ dir:'in' }, auXY())); },
  pipeOut(){ AU.emit('pipe', Object.assign({ dir:'out' }, auXY())); },
  click(){ AU.emit('ui', { name:'click' }); },
  quest(){ AU.emit('quest', { done:true }); },
  warn(){ AU.emit('warn', {}); },
  lamp(){ AU.emit('lamp', auXY()); },
  drip(){ AU.emit('drip', auXY()); },
  chain(n){ AU.emit('combo', Object.assign({ n: n || 1 }, auXY())); },

  ownerWake(){ AU.emit('owner:wake', {}); },
  ownerSpot(){ AU.emit('owner:spot', {}); },
  ownerSlip(){ AU.emit('slip', { who:'owner' }); },
  ownerCatch(){ AU.emit('caught', auXY()); },
  mop(){ AU.emit('mop', {}); },

  carSkid(){ AU.emit('skid', {}); },
  carCrash(){ AU.emit('crash', {}); },
  carHit(){ AU.emit('hit', { what:'car' }); },
  catHit(){ AU.emit('hit', { what:'cat' }); },
  ownerHit(){ AU.emit('hit', { what:'owner' }); },
  hitBreak(){ AU.emit('break', { small:true }); },
  crashBreak(){ AU.emit('break', {}); },
  turn(){ AU.emit('turn', {}); },
  fire(){ AU.emit('fire', {}); },
  carExplode(){ AU.emit('explode', {}); },
  tankFire(x, y){ AU.emit('tankFire', x != null ? { x, y } : auXY()); },
  startle(){ AU.emit('startle', {}); },
  horn(){ AU.emit('horn', {}); },

  npcSlip(){ AU.emit('slip', { who:'npc' }); },
  npcKick(){ AU.emit('npc:kick', {}); },
  npcSteal(){ AU.emit('npc:steal', {}); },
  npcHit(){ AU.emit('hit', { what:'npc' }); },
  camera(){ AU.emit('camera', {}); },
  npcSwat(kind){ AU.emit('npc:swat', { kind }); },
  npcHitRat(){ AU.emit('hit', { what:'rat' }); },
  npcMiss(){ AU.emit('npc:miss', {}); },
  scream(){ AU.emit('scream', {}); },

  thunder(data){ AU.emit('thunder', data || auXY()); },
  ignite(data){ AU.emit('ignite', data || auXY()); },
  burn(data){ AU.emit('burn', data || auXY()); },
  blast(data){ AU.emit('blast', data || auXY()); },
  debris(data){ AU.emit('debris', data || auXY()); },
  glass(data){ AU.emit('glass', data || auXY()); },
  siren(data){ AU.emit('siren', data || {}); },
  steam(data){ AU.emit('steam', data || auXY()); }
};
