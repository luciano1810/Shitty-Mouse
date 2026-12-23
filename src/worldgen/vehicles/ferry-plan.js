// In metres, alongship u, athwartship v. Both wharves berth on +v.
// Furniture, stairs, walking, camera clearance and passengers share this plan.
const TIDE_VESSEL=(()=>{
  const deck={end:11.87,edge:3.27,gate:1.04,y:.94,pier:.16,hinge:3.58,span:2.68,width:2.62,
    lip:5.36,release:6.44,roof:3.89,skyEnd:7.46,skyEdge:3.11,
    cabin:[-11.58,-7.68,-2.09,2.09],wheel:-10.41,post:-7.08,crate:10.58,
    climb:{start:1.18,end:6.37,v:-2.725,half:.695}};
  const salons=[[-6.28,-1.76],[1.64,7.22]],lower=[],upper=[],benches=[],people=[];
  const add=(level,l,h,b,t,height,wall=false)=>(level?upper:lower).push([l,h,b,t,height,wall]);
  const {cabin:[L,H,B,T],climb,crate}=deck;
  add(0,L,-10.53,B,T,1.54,true);
  for(const s of [-1,1]){
    add(0,L,H,2.04*s-.071,2.04*s+.071,2.8,true);
    add(0,H-.065,H+.065,s>0?.84:B,s>0?T:-.84,2.72,true);
  }
  // Include the rear corner's swept extent while the crate tips.
  add(0,crate-.38,crate+.56,-.48,.56,.56,true);
  // A full-width entrance lobby separates the two lounges. All aisles
  // are continuous through to the guarded door and the open stern.
  function bench(level,u,v,n){
    const w=n*.828;
    benches.push({level,u,v,n,w});
    add(level,u-w/2,u+w/2,v-.333,v+.333,1.04,true);
  }
  for(const [l,h] of salons){
    const side=l<0;
    for(const s of [-1,1]){
      add(0,l,h,s*1.915-.072,s*1.915+.072,2.85,true);
      for(const u of [l,h])add(0,u-.06,u+.06,s>0?1:-1.97,s>0?1.97:-1,2.8,true);
      bench(0,(l+h)/2,s*1.508,side?4:5);
    }
  }
  // Continuous sloping walkway, room to turn at both landings. Neither
  // the low deck nor the observation deck can be entered through its rail.
  for(const level of [0,1])for(const s of [-1,1]){
    const v=climb.v+s*climb.half;
    add(level,climb.start,climb.end,v-.044,v+.044,1.1);
  }
  add(0,climb.end-.08,climb.end+.04,climb.v-climb.half,climb.v+climb.half,2.84,true);
  add(1,climb.start-.05,climb.start+.05,climb.v-climb.half,climb.v+climb.half,1);
  bench(1,-3.44,-2.26,4);bench(1,-3.44,2.26,4);bench(1,3.58,2.26,4);
  for(const s of [-1,1])add(1,-7.5,-6.15,s>0?1.48:-2.54,s>0?2.54:-1.48,1.8,true);
  // Individuals stay attached to the ferry throughout both calls. They
  // never join the mainland crowd or disembark on the hidden shore.
  const rows=[[0,2],[1,3],[0,2,4],[1,3],[0,2],[3],[1,2]];
  benches.forEach(({level,u,v,n},i)=>{
    for(const j of rows[i]){
      const x=u+(j-(n-1)*.5)*.828,s=Math.sign(v);
      people.push({u:x,v:v-s*.052,level,yaw:s>0?Math.PI:0,sit:true});
      add(level,x-.209,x+.209,Math.min(v,v-s*.566),Math.max(v,v-s*.566),.57);
    }
  });
  for(const [u,v,level,yaw] of [[-1.12,-2.8,0,Math.PI],[9.13,3.02,0,.24],[-6.45,.23,1,-Math.PI/2],[5.99,2.78,1,.05]]){
    people.push({u,v,level,yaw,sit:false});
    add(level,u-.21,u+.21,v-.21,v+.21,1.72);
  }
  const steps=(u,v)=>u>=climb.start&&u<=climb.end&&Math.abs(v-climb.v)<=climb.half;
  function floor(u,v,level){
    if(steps(u,v))return deck.y+(deck.roof-deck.y)*(u-climb.start)/(climb.end-climb.start);
    return level?deck.roof:deck.y;
  }
  return {deck,salons,benches,people,lower,upper,floor,steps};
})();
