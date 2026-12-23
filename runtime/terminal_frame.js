// Both frames are rigid. A character crossing a threshold keeps its physical
// heading, camera bearing, speed and height. Interior plans, local physics,
// passengers and room maps all use the same one-metre grid as other buildings.
const TIDE_FRAME=(()=>{
  const {terminal:t,world,local}=TIDE_SITE;
  const yaw=t.yaw,theta=-yaw;
  const fwd=new THREE.Matrix4().makeRotationY(theta).setPosition(t.origin[0],0,t.origin[1])
    .multiply(new THREE.Matrix4().makeTranslation(-t.x0,0,-t.y0));
  const inv=fwd.clone().invert();
  const at=(x,z)=>world(x-t.x0,z-t.y0);
  function plan(x,z){
    const [u,v]=local(x,z);
    return [t.x0+u,t.y0+v];
  }
  const inside=()=>G.inBuilding?.id===t.id;
  function map(o,m){
    m.decompose(o.position,o.quaternion,o.scale);
    o.updateMatrix();o.updateMatrixWorld(true);
    // Keep world transforms fresh for same-frame queries, and flag submit.js
    // to bump _mwVer across descendants so cached culling bounds refresh.
    o.matrixWorldNeedsUpdate=true;
  }
  function stage(scene,g){
    const frame=new THREE.Group();
    frame.name='T1 · 门外透景';
    frame.add(g);scene.add(frame);map(frame,fwd);
    return frame;
  }
  function street(root,indoor){
    if(!!root.userData.localT1===indoor)return;
    root.userData.localT1=indoor;
    map(root,indoor?inv:new THREE.Matrix4());
  }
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
    C3.yaw-=a;
    C3.reframe(inward?inv:fwd);
    G3.turnFrame(a,inward?inv:fwd);
  }
  function streetPoint(p){
    const [x,z]=at(p.x,p.z);
    return {...p,x,z,dx:t.along[0]*p.dx+t.forward[0]*p.dz,dz:t.along[1]*p.dx+t.forward[1]*p.dz};
  }
  function camera(p){
    const [x,z]=at(p.x,p.z);
    return new THREE.Vector3(x,p.y,z);
  }
  const spawn=()=>world(-5.15,t.entranceV);
  function start(){
    const [x,z]=spawn();
    CITYGAME.goto(x-.5,z-.5);
    rat.ang=yaw;
    C3.yaw=-Math.PI/2-yaw;C3.pitch=.25;C3.snap();
  }
  return {theta,fwd,at,plan,inside,street,stage,streetPoint,transfer,camera,spawn,start};
})();
