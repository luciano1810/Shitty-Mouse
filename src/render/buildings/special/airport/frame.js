const TerminalView = (() => {
  'use strict';
  const {theta,at}=TerminalFrame,t=TIDE_SITE.terminal;
  const fwd=new THREE.Matrix4().makeRotationY(theta).setPosition(t.origin[0],0,t.origin[1])
    .multiply(new THREE.Matrix4().makeTranslation(-t.x0,0,-t.y0));
  const inv=fwd.clone().invert();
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
  function camera(p){
    const [x,z]=at(p.x,p.z);
    return new THREE.Vector3(x,p.y,z);
  }

  return {fwd, inv, stage, street, camera};
})();
