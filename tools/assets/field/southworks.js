// views southworks-gate=12 southworks-booth=12 southworks-pipes=12
// views southworks-store=12 southworks-stack=12 southworks-wash-night=12
// views southworks-pallet=12 southworks-lane=12
routes.southworks=angle=>{
  switchFloor(0);
  const [from,to,fov]={
    gate:[[102.2,1.38,387.9],[108.84,2.3,395.29],61],
    booth:[[112.1,1.11,401.42],[115,1.4,397.8],60],
    pipes:[[97.04,.63,402.32],[94,.62,404.1],61],
    store:[[117.7,1.26,419.48],[121.34,1.28,423.43],66],
    pallet:[[118.51,1.79,426.85],[118.62,.648,429.42],67],
    lane:[[111.86,1.42,399.71],[115.19,1.41,396.56],69],
    stack:[[115.46,1.32,426.8],[118.97,.87,429.4],57],
    wash:[[108.35,.53,400.81],[110.85,1.39,395.2],65]
  }[angle];
  const at=([u,h,v])=>{const [x,z]=CITY3D.worksite.world(u,v);return [x,h+.16,z];};
  const [x,,z]=at(from);
  CITYGAME.goto(x,z);
  Object.assign(rat,{x:x*TILE,y:z*TILE,vx:0,vy:0,inv:100});
  look(at(from),at(to),fov);
  note('southworks',{eye:at(from),aim:at(to)});
};
