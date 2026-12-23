// Both frames are rigid. A character crossing a threshold keeps its physical
// heading, camera bearing, speed and height. Interior plans, local physics,
// passengers and room maps all use the same one-metre grid as other buildings.
const TerminalFrame = (() => {
  'use strict';
  const {terminal:t,world,local}=TIDE_SITE;
  const yaw=t.yaw,theta=-yaw;
  const at=(x,z)=>world(x-t.x0,z-t.y0);
  function plan(x,z){
    const [u,v]=local(x,z);
    return [t.x0+u,t.y0+v];
  }
  const inside=()=>G.inBuilding?.id===t.id;
  function transfer(r,inward){
    const a=inward?-yaw:yaw,c=Math.cos(a),s=Math.sin(a);
    const [x,z]=(inward?plan:at)(r.x/TILE,r.y/TILE);
    const vx=r.vx||0,vz=r.vy||0;
    r.x=x*TILE;r.y=z*TILE;r.ang+=a;
    r.vx=vx*c-vz*s;r.vy=vx*s+vz*c;
    if(r.pushed){
      const p=r.pushed;
      [p.x,p.y]=[p.x*c-p.y*s,p.x*s+p.y*c];
    }
    r.path=[];
    return a;
  }
  function streetPoint(p){
    const [x,z]=at(p.x,p.z);
    return {...p,x,z,dx:t.along[0]*p.dx+t.forward[0]*p.dz,dz:t.along[1]*p.dx+t.forward[1]*p.dz};
  }
  const spawn=()=>world(-5.15,t.entranceV);

  return {yaw, theta, at, plan, inside, streetPoint, transfer, spawn};
})();
