// 地下市场、裙楼与上层办公塔的标高不同，按楼层提供天花板和临街破坏面。
function newBayWallPanels(plan){
  const {recordPanel}=PartIndex;
  if(plan.level>=2&&plan.level<=4){
    for(let x=plan.x0+1;x<plan.x1;x++)for(const z of [plan.y0,plan.y1]){
      if(plan.exit&&Math.abs(x-(z===plan.y0?624:619))<2)continue;
      recordPanel(plan,x,z,true);
    }
    for(let z=plan.y0+1;z<plan.y1;z++)for(const x of [plan.x0,plan.x1])recordPanel(plan,x,z,true);
  }
}

function newBaySlabs(plan){
  if(plan.level===2||plan.level===3){
    const {offset,rail,toe,top}=newBayGallery;
    const base=plan.floorY+plan.surfaceY,rise=newBayFrame.heights[plan.level+1]-base;
    const length=Math.hypot(top-toe,rise),angle=Math.atan2(rise,top-toe);
    for(const side of [-1,1]){
      const x=newBayTree.x+side*offset,z=(toe+top)/2,y=base+rise/2;
      const panel=(x,y,w,h)=>ContactMath.inclinedBox(plan.slabs,plan.slabs.length,
        {x,y,z},w,h,length,0,angle,0);
      panel(x,y-.06,2.4,.12);
      for(const k of [-1,1])panel(x+k*rail,y+.445,.082,.89*Math.cos(angle));
    }
  }
  if(plan.level>=5){
    const top=plan.ceilY;
    slabPanels3(597,224.2,642,236.45,plan.level===5?newBayCore:[],(l,t,r,b)=>
      plan.slabs.push(slabBox3(l,t,r,b,top,top+.12)));
  }
  if(plan.level===4){
    slabPanels3(595.64,209.88,643.29,223.12,[[627.91,215.26,630.39,217.74]],
      (l,t,r,b)=>plan.slabs.push(slabBox3(l,t,r,b,9.814,9.878)));
  }
  if(plan.level<2){
    const {left,right,north,south}=newBayRoads.basement;
    slabPanels3(left,north,right,plan.level?south:newBayRoads.basement.marketSouth,verticalOpenings(plan,true),(l,t,r,b)=>
      plan.slabs.push(slabBox3(l,t,r,b,plan.floorY+3.18,plan.floorY+3.6)));
    if(plan.level===1)plan.slabs.push(slabBox3(613,south,643,249,-.41,-.21));
  }
}
