// 地面污迹的可见半径（格），供模型和行人落脚判定共用。
function poopRadius3(p){
  const r=(Number.isFinite(p.r)?p.r:26)/58;
  const force=clamp(p.runny||0,0,1);
  if(p.giant)return clamp(r,.85,1.35);
  if(p.pellet)return clamp(r,.095,.26+.22*force);
  if(p.trail)return clamp(r,.14,.48);
  if(p.drip)return clamp(r,.085,.42);
  const surface=p.stainSurface;
  const baseCap=surface==='puddle'||surface==='water' ? 1.03 : surface==='carpet' ? .61 : surface==='tile' ? .91 : .8;
  const cap=baseCap*(1+.35*force)*(p.heavy?1.28:1);
  return clamp(r,.17,cap);
}
