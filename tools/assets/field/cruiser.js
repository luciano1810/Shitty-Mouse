// views cruiser-front=12 cruiser-side=12 cruiser-rear=12 cruiser-front-night=12 cruiser-bay=12
routes.cruiser=angle=>{
  switchFloor(0);
  const {x,z}=PolicePlan.fleet[0];
  const [eye,aim,fov]={
    front:[[-3.46,1.27,4.34],[0,.968,.28],41],
    side:[[5.52,1.09,.99],[0,1.09,.02],36],
    rear:[[3.44,1.89,-2.81],[0,.941,-.45],49],
    bay:[[1.89,1.15,-1.14],[4.01,1.16,-5.28],51]
  }[angle];
  const at=([u,h,v])=>[x+u,h,z+v];
  CITYGAME.goto(x,z+3.74);
  Object.assign(rat,{x:x*TILE,y:(z+3.74)*TILE,vx:0,vy:0,inv:100});
  look(at(eye),at(aim),fov);
  note('cruiser',{eye:at(eye),aim:at(aim)});
};
