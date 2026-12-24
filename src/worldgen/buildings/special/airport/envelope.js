// 保留幕墙分缝的实际宽度及一米一格的破坏编号。南侧行李口另有窄挡板。
const TerminalEnvelope=(()=>{
  const paneTop=level=>level?5.51:4.53;
  function curtain(span,edge,level){
    const breaks=edge==='W'?[[18.88,22.12]]:edge==='N'&&!level?[[25.62,27.38]]:
      edge==='E'&&level?[[16.98,20.02]]:edge==='S'&&!level?[[59,61.36]]:
      edge==='S'?TIDE_T1.gates.map(g=>[g.x-1.364,g.x+1.364]):[];
    const pieces=[0,span];
    for(let i=1;i<span;i++)pieces.push(i);
    for(const r of breaks)pieces.push(...r);
    pieces.sort((a,b)=>a-b);
    return {breaks,pieces};
  }
  function cells(p,panel){
    for(let i=0;i<p.w;i++){
      if(p.level||i!==p.sideExit.gx)panel(i+.5,.041,i,0,1,.082);
      if(p.level?!TIDE_T1.gates.some(g=>Math.abs(i+.5-g.x)<1.25):i<59||i>61)
        panel(i+.5,42-.041,i,41,1,.082);
    }
    for(let j=0;j<42;j++){
      if(j<19||j>21)panel(.041,j+.5,0,j,.082,1);
      if(!p.level||j<17||j>19)panel(68-.041,j+.5,67,j,.082,1);
    }
  }
  function pane(edge,x){
    const across=edge==='N'||edge==='S',u=across?x:edge==='W'?0:68,v=across?edge==='N'?0:42:x;
    const i=Math.max(0,Math.min(67,Math.floor(u))),j=Math.max(0,Math.min(41,Math.floor(v)));
    return {u,v,i,j,across};
  }
  // Only edit the current round's copy. The cabin fittings are built
  // separately from the exterior and would otherwise float over the apron.
  function applyDepartures(plan,available){
    for(const g of TIDE_T1.gates){
      if(available(g.id))continue;
      const left=Math.floor(g.x)-TIDE_T1.ramp.offset-1,right=Math.floor(g.axis)+2;
      const inside=(x,z)=>z>=TIDE_T1.hall && x>=left && x<right;
      for(let z=TIDE_T1.hall;z<plan.h;z++)plan.grid[z].fill('#',left,right);
      plan.objs=plan.objs.filter(o=>{
        if(!inside(o.x-plan.x0,o.y-plan.y0))return true;
        o.broken=true;o.solid=false;
        return false;
      });
      plan.rooms=plan.rooms.filter(r=>!inside(r.x,r.y));
    }
  }
  return {curtain,cells,pane,paneTop,applyDepartures};
})();
