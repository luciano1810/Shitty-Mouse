// 每半周期落一只脚。以实际路程（米）驱动，人物缩放、坡度、步幅和步声共用同一拍。
// 相位留在演员身上，换远景模型、重新入镜、换车都不会强制迈出同一只脚。
function humanStride(n,metres,dt,grade=0){
  if(!(dt>0))return;
  const look=n.look||n,scale=look.scale||n.scale||1;
  const speed=metres/(dt*scale);
  const run=clamp((speed-1.95)/1.28,0,1);
  const style=look.gait==='old'?.86:look.gait==='drunk'?.92:look.gait==='bouncy'?.95:1;
  const stride=clamp(.5+.5*(look.stride||1),.87,1.13)*style;
  const target=clamp((.31+.21*speed)*stride,.315,.68+.46*run)*(1-.67*Math.abs(grade));
  const k=1-Math.exp(-dt*8);
  const length=n.stepLength??target;
  n.stepLength=length+(target-length)*k;
  n.runMix=(n.runMix||0)*(1-k)+run*k;
  n.stepWeight=(n.stepWeight||0)*(1-k)+clamp(speed/.65,0,1)*k;
  const phase=n.stepPhase??((n.seed??n.id??0)%97)/97*TAU;
  const next=phase+Math.min(Math.PI*.92,Math.PI*metres/(scale*n.stepLength));
  n.footfall=Math.floor(next/Math.PI)!==Math.floor(phase/Math.PI);
  n.stepPhase=next%TAU;
  n.travel=(n.travel||0)+metres;
}
