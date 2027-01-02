// views waterside-pool=12 waterside-rim=12 waterside-terrace=12 waterside-salon=12
// views waterside-deck=12 waterside-west=12 waterside-corner-night=12
// views waterside-tower=12 waterside-portal-night=12
// views waterside-tiles=12 waterside-parasol=12
// views waterside-clinic=12 waterside-bridge=12 waterside-triage-night=12 waterside-rear=12 waterside-bend=12
routes.waterside=angle=>{
  switchFloor(0);
  const [eye,aim,fov]={
    clinic:[[699,1.35,537],[705,2.47,543.2],64],
    bridge:[[715,.72,545],[715,3.21,554],72],
    triage:[[730,1.46,537],[725,2.47,543.1],68],
    rear:[[731,1.26,574],[725,2.23,568],63],
    bend:[[744,.85,555],[738,2.05,565],67],
    tiles:[[766.21,.48,420.07],[760.54,.1,420.33],62],
    parasol:[[785.07,.84,420.45],[789.19,.29,417.31],67],
    pool:[[776.37,1.58,419.59],[782.62,.47,416.46],61],
    rim:[[781.45,.87,418.93],[782.71,.54,416.38],66],
    terrace:[[769.45,1.74,420.62],[763.61,.69,417.57],62],
    salon:[[776.42,1.17,416.14],[772.38,1.97,412.02],61],
    deck:[[634.41,3.25,457.24],[640.2,4.4,465.82],64],
    west:[[635.68,1.02,466.23],[640.05,1.78,464.46],58],
    corner:[[660.51,1.37,478.48],[650.52,4.42,474.14],67],
    tower:[[741.05,1.09,192.62],[736.15,2.39,195.47],61],
    portal:[[741.73,1.57,199.45],[736.47,2.32,195.46],58]
  }[angle];
  const [x,,z]=eye;
  CITYGAME.goto(x,z);
  Object.assign(rat,{x:x*TILE,y:z*TILE,vx:0,vy:0,inv:100});
  look(eye,aim,fov);
  note('waterside',{eye,aim});
};

// views breezecourt-bar=14 breezecourt-cafe=14 breezecourt-scope=14 breezecourt-rail=14
// views breezecourt-bistro-night=14 breezecourt-west-rain=14 breezecourt-path=14
routes.breezecourt=angle=>{
  const m=TIDE_MARINA_FORM;
  const [from,to,fov]={
    bar:[[67.8,1.57,6.77],[66.32,1.39,2.76],65],
    cafe:[[67.96,1.19,10.41],[65.64,1.12,7.51],61],
    scope:[[69.47,1.14,17.8],[72.56,1.06,15.48],58],
    rail:[[23.58,1.17,33.74],[17.92,.88,35.88],65],
    bistro:[[68.02,1.68,21.96],[65.98,1.24,26.84],63],
    west:[[5.96,.87,24.12],[4.49,1.05,27.61],63],
    path:[[61.3,1.19,18.22],[72,1.49,18.9],68]
  }[angle];
  if(G.inBuilding?.id!==m.id||G.inBuilding.level!==3){
    if(G.inBuilding)CITYGAME.leaveBuilding();
    if(!CITYGAME.enterBuilding(m.id,3))throw Error('garden entry');
  }
  const world=([x,h,z])=>[m.x0+x,m.storey*3+h,m.y0+z];
  const eye=world(from),aim=world(to);
  Object.assign(rat,{x:eye[0]*TILE,y:eye[2]*TILE,vx:0,vy:0,ang:Math.atan2(aim[2]-eye[2],aim[0]-eye[0]),inv:180});
  TIDE_MARINA.step(1/30);
  look(eye,aim,fov);
  note('breezecourt',{eye,aim});
};
