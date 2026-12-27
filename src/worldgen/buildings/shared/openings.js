function verticalOpenings(plan,up){
  const holes=[],g=plan.lift,s=plan.flight;
  if(g)holes.push(g.shaft);
  if(s && up){
    const inset=s.side*.5;
    holes.push([s.x-s.lane-inset,s.back+inset,s.x+s.lane+inset,s.front]);
  }
  return holes;
}
