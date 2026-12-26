const AircraftWreckView=(()=>{
  'use strict';
  const {Kit,branch,PI}=TIDE_KIT;
  const V=THREE.Vector3,Q=THREE.Quaternion,M=THREE.Matrix4;
  const matrix=new M(),inv=new M(),xyz=new V(),normal=new V(),q=new Q(),axis=new V(),turn=new THREE.Euler();
  const colour=new THREE.Color(),sizes=new V();
  const chips=[0xbbc7c3,0xe0e3df,0x35414a,0x14435d,0xd3a469,0x1a2629,0x88979b,0x397982];
  const gravel=[0x353737,0x3f3832,0x7e7465,0x523c31,0x232327];
  const templates=[];
  let truss;
  const hot=new THREE.MeshBasicMaterial({toneMapped:false}),steel=new THREE.MeshStandardMaterial({roughness:.64,metalness:.38});
  const pad=new THREE.CircleGeometry(.5,20).rotateX(-PI/2);
  const shade=new THREE.MeshBasicMaterial({transparent:true,opacity:.245,depthWrite:false,side:THREE.DoubleSide});
  const limit=210;
  let scene;
  function prepare(parent,brokenJet){
    if(scene)return;
    scene=parent;
    TIDE_IMPACT_SITE.prepare();
    brokenJet.prepare();
    const plate=new Kit(new THREE.Group(),0);
    plate.panel([[-.52,0,-.43],[.48,0,-.32],[.49,0,.5],[-.15,0,.42],[-.51,0,.28]],[0,1,0],.12,0xffffff,'metal');
    plate.panel([[-.52,0,-.43],[-.31,.62,-.62],[.35,.26,-.48],[.48,0,-.32]],[0,.5,1],.06,0xffffff,'metal');
    templates.push(plate.finish().children[0].geometry,new THREE.BoxGeometry(),new THREE.DodecahedronGeometry(.61,0));
    // Broken sections of the boarding bridge keep their trusses and floor.
    const frame=new Kit(new THREE.Group(),0);
    frame.box(0,-1.03,0,2.23,.24,5.55,0x304851,'metal');
    for(const s of [-1,1]){
      frame.box(s*1.1,.95,0,.133,.16,5.64,0x889a9e,'metal');
      for(let j=-2;j<=2;j+=2)frame.beam([s*1.1,-1,j-.75],[s*1.1,.94,j+.23],.078,0x536470);
      frame.box(s*1.1,0,-1.61,.057,1.59,1.72,0x465e64,'pane');
    }
    frame.box(-.23,1.04,-.7,2.16,.11,3.78,0x9fadaa,'metal',0,.04,-.11);
    truss=frame.finish();
  }
  function batch(root,geometry,n,material=steel){
    const mesh=new THREE.InstancedMesh(geometry,material,n);
    mesh.frustumCulled=false;mesh.count=0;mesh.castShadow=material===steel;mesh.receiveShadow=material!==shade;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0,colour);root.add(mesh);
    return mesh;
  }
  function allocate(i,designs,track){
    const root=branch(scene,'事故现场 '+(i+1)),site=TIDE_IMPACT_SITE.make(root);
    const pieces=designs.map(d=>{
      const mesh=d.group.clone(true),owner={type:'airframeDebris',core:true,_hidden:true};
      for(const section of mesh.children)if(section.isMesh){
        section._kitBaked=true;
        section._impactSection=true;
      }
      root.add(mesh);
      return {d,position:mesh.position,quaternion:mesh.quaternion,owner,contact:d.box?track(owner,...d.box):null,
        v:new V(),spin:new V(),resting:new Q()};
    });
    const fragments=templates.map(g=>batch(root,g,limit));
    const tails=batch(root,templates[1],limit,hot);
    const shadows=batch(root,pad,pieces.length*2,shade);
    const spans=Array.from({length:3},()=>{const m=truss.clone(true);root.add(m);return m;});
    return {root,origin:root.position,site,pieces,fragments,tails,shadows,spans,index:i,debris:[],bridge:[]};
  }
  function prepareBody(a,frame){
    const e=frame.elements;
    a.yaw=Math.atan2(e[8],e[10]);a.c=Math.cos(a.yaw);a.s=Math.sin(a.yaw);
    a.root.position.set(e[12],a.lip.base,e[14]);a.root.rotation.y=a.yaw;a.root.updateMatrix();
    inv.copy(a.root.matrix).invert();
    matrix.multiplyMatrices(inv,frame);q.setFromRotationMatrix(matrix);
    for(const p of a.pieces){
      const {d}=p;
      p.position.copy(d.pivot).applyMatrix4(matrix);
      p.quaternion.copy(q);
      p.v.copy(d.velocity);p.spin.copy(d.spin);
      p.bounces=0;p.sleep=false;p.owner._hidden=true;
    }
    for(const m of [...a.fragments,a.tails,a.shadows])m.count=0;
    a.bridge.length=0;
    for(const [j,m] of a.spans.entries()){
      m.visible=j+1<a.links.length;
      if(!m.visible)continue;
      const u=a.links[j],v=a.links[j+1],dx=v.x-u.x,dz=v.z-u.z;
      m.position.set((u.x+v.x)*.5,(u.y+v.y)*.5,(u.z+v.z)*.5).applyMatrix4(inv);
      m.scale.z=Math.hypot(dx,dz)/5.8;
      m.rotation.set(0,Math.atan2(dx,dz)-a.yaw,0,'YXZ');
      a.bridge.push({position:m.position,rotation:m.rotation,vy:0,bounces:0});
    }
  }
  function crater(a){
    const centre=xyz.set(a.lip.x,a.lip.base,a.lip.z).applyMatrix4(inv.copy(a.root.matrix).invert());
    a.site.crater.position.set(centre.x*.62,0,centre.z*.64);
    a.site.crater.visible=true;
    a.site.track.position.z=-5.2;
    TIDE_IMPACT_SITE.reveal(a.site,0,0);
    return a.site.crater.position.z;
  }
  function rotate(p,dt){
    const {spin,quaternion}=p;
    turn.set(spin.x*dt,spin.y*dt,spin.z*dt,'YXZ');
    quaternion.premultiply(q.setFromEuler(turn)).normalize();
    if(p.bounces)quaternion.slerp(p.resting,1-Math.exp(-dt*2.9));
    normal.set(0,1,0).applyQuaternion(q.copy(quaternion).invert());
    return normal;
  }
  function settle(p){
    const {d,quaternion}=p;
    const yaw=turn.setFromQuaternion(quaternion,'YXZ').y;
    p.resting.setFromEuler(turn.set(d.pitch,yaw+d.spin.y*.24,d.roll,'YXZ'));
  }
  function heading(p){
    axis.set(0,0,1).applyQuaternion(p.quaternion);
    return Math.atan2(axis.x,axis.z);
  }
  function attachment(p,fire){
    return xyz.set(fire[0],fire[1],fire[2]).applyQuaternion(p.quaternion).add(p.position);
  }
  function put(mesh,p,rotation,scale,tint){
    mesh.setMatrixAt(mesh.count,matrix.compose(p,rotation,scale));
    mesh.setColorAt(mesh.count++,colour.set(tint));
  }
  // Keep the contact patches at long camera distances too, beyond the
  // engine's shadow cascade. Only the pieces near pavement cast these.
  function groundShadows(a){
    const m=a.shadows;
    m.count=0;
    for(const p of a.pieces){
      const {d,position:at}=p,wing=Math.abs(d.pivot.x)>7;
      const w=d.box?.[0]??(wing?12.3:1.32),depth=d.box?.[1]??(wing?3.21:1.84);
      const gap=at.y-(d.box?.[2]||1)*.5;
      if(gap>=2.42)continue;
      const scale=p.sleep?1:Math.min(1,1-gap/2.42);
      const yaw=heading(p)-(wing?Math.sign(d.pivot.x)*.34:0);
      q.setFromAxisAngle(normal.set(0,1,0),yaw);
      xyz.set(at.x,.039,at.z);
      put(m,xyz,q,sizes.set(w*1.24*scale,1,depth*1.1*scale),0x10191d);
      xyz.y+=.002;
      put(m,xyz,q,sizes.set(w*.83*scale,1,depth*.93*scale),0x111313);
    }
    if(m.count){m.instanceColor.needsUpdate=true;m.instanceMatrix.needsUpdate=true;}
  }
  function drawDebris(a){
    const list=a.fragments;
    for(const m of [...list,a.tails])m.count=0;
    for(const p of a.debris){
      if(p.age<0)continue;
      q.setFromEuler(turn.set(p.roll*.53,p.yaw,p.roll,'YXZ'));
      const palette=p.kind===2?gravel:chips;
      put(list[p.kind],p.pos,q,p.scale,palette[Math.floor(p.tint*palette.length)]);
      if(p.hot&&!p.bounces&&p.age<1.87){
        const s=Math.min(1,p.age*6,(1.87-p.age)*2),v=p.velocity;
        const len=.136*s;
        xyz.copy(p.pos).addScaledVector(v,-len*.5);
        q.setFromUnitVectors(axis.set(0,0,1),normal.copy(v).normalize());
        put(a.tails,xyz,q,sizes.set(.086*s,.074*s,len*Math.hypot(v.x,v.y,v.z)),p.age<.57?0xffe4a1:0xff7325);
      }
    }
    for(const m of [...list,a.tails])if(m.count){
      m.instanceColor.needsUpdate=true;m.instanceMatrix.needsUpdate=true;
    }
  }
  function draw(a){
    TIDE_IMPACT_SITE.reveal(a.site,a.age,a.lastSlide);
    groundShadows(a);
    drawDebris(a);
  }
  return {prepare,allocate,prepareBody,crater,rotate,settle,heading,attachment,draw,limit};
})();
