// Live locations from the generated city. The fixture probes exist only in staged field builds.
// views tour-stalls=8 tour-bazaar-night=8 tour-papers=8 tour-arcade-rain=8 tour-grove=8 tour-pines=8
// views tour-paws=8 tour-den=8 tour-dusk=8 tour-offices-night=8 tour-bay=8 tour-corner-night=8
routes.tour=angle=>{
  switchFloor(0);
  const pose=(x,z,dx,dz)=>{
    const at=(u,h,v)=>[x+dz*u+dx*v,h,z-dx*u+dz*v];
    return (eye,aim,fov)=>look(at(...eye),at(...aim),fov);
  };
  const visit=(x,z)=>{
    CITYGAME.goto(x,z);
    Object.assign(rat,{x:x*TILE,y:z*TILE,inv:70,vx:0,vy:0,hidden:0});
  };
  if(angle==='den'){
    visit(HX(18),HY(12));
    look([HX(17.36),1.09,HY(12.63)],[HX(21.9),.89,HY(9.1)],69);
  }else if(['offices','bay','dusk'].includes(angle)){
    const towers=CITY3D.allBuildings.map(q=>CB3.buildingAt(q.id))
      .filter(b=>b&&!b.replaced&&skylineFeature(b)==='office').sort((a,b)=>b.height-a.height);
    const b=towers[(angle==='offices'?3:angle==='bay'?6:8)%towers.length];
    const {cx:x,cz:z,height:h}=b;
    visit(b.x0-2,z);
    if(angle==='dusk')VisualSettings.setHour(17.55);
    if(angle==='offices')look([x+34,h*.66,z+39],[x,h*.55,z],54);
    if(angle==='bay')look([x-114,h+52,z+137],[x,25,z],58);
    if(angle==='dusk')look([x+94,h*.74,z-95],[x,h*.43,z],62);
  }else{
    const [kind,pick,eye,aim,fov]=({
      stalls:['fruit',.43,[.65,1.42,2.17],[0,1.18,0],58],
      bazaar:['fruit',.72,[-1.74,1.27,2.13],[.83,1.51,0],68],
      papers:['booth',.36,[-1.36,1.53,4.21],[0,1.59,0],50],
      arcade:['booth',.79,[2.75,.73,3.05],[-1.6,1.37,0],62],
      grove:['seat',.23,[2.36,.69,1.62],[-1,.96,-.66],64],
      pines:['pine',.64,[2.63,1.06,4.72],[0,2.11,0],62],
      corner:['seat',.77,[1.42,1.56,3.13],[-1,1.28,-.82],63],
      paws:['seat',.51,[.57,.31,1.28],[0,.17,.86],42]
    })[angle];
    const rows=Tide.tourPoints[kind],{x,z,dx,dz}=rows[Math.floor(rows.length*pick)];
    visit(x+dx*.86,z+dz*.86);
    if(angle==='paws'){
      Object.assign(rat,{hero:'hamster',ang:Math.atan2(dz,dx)-.43});
      ActorModels.preparePlayer();
    }
    pose(x,z,dx,dz)(eye,aim,fov);
  }
  note('tour',{angle,eye:cam.position});
};
