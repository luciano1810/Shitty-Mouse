// views crossbay-catch=14 crossbay-arrive=14 crossbay-hall=14
routes.crossbay=angle=>{
  switchFloor(0);
  const {market}=STREET_SPACE;
  const table=(u,y,v)=>[market.x1+u,y,(market.y0+market.y1+1)*.5+v];
  const airport=(u,y,v)=>{const [x,z]=TIDE_SITE.world(u,v);return [x,y,z];};
  const works=(u,y,v)=>[u+TIDE_SITE.moveX,y,v];
  const [at,from,to,fov]={
    catch:[table,[1.27,1.51,-1.68],[-.85,1.26,-.36],65],
    arrive:[airport,[-5.89,1.23,24.68],[-.3,1.69,20.22],69],
    hall:[works,[1112.61,1.31,132.98],[1101.39,4.02,125.13],69],
  }[angle];
  const eye=at(...from),aim=at(...to),[x,,z]=eye;
  CITYGAME.goto(x,z);
  Object.assign(rat,{x:x*TILE,y:z*TILE,vx:0,vy:0,inv:150});
  look(eye,aim,fov);
  note('crossbay',{eye,aim,fov});
};

// views hallshop-vinyl=15
routes.hallshop=()=>{
  const m=MuseumPlan;
  if(G.inBuilding)CITYGAME.leaveBuilding();
  if(!CITYGAME.enterBuilding(m.id,0))throw Error('museum entry');
  const eye=[m.cx+13.16,1.716,m.cz-4.522],aim=[m.cx+14.22,1.929,m.cz-2.344];
  Object.assign(rat,{x:eye[0]*TILE,y:eye[2]*TILE,vx:0,vy:0,inv:150});
  look(eye,aim,77);
  note('hallshop',{eye,aim});
};
