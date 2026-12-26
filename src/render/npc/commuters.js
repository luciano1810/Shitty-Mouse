// 近景由角色系统渲染。远景按可见人数写入实例，不另建人群。
function railCrowdModels(crowd,geo,{cube,body,root,color}){
  const group=new THREE.Group(),meshes={},mat=new THREE.Matrix4();
  const poseLod=new Uint8Array(crowd.people.length);
  const head=body.clone();head.vertexColors=true;
  for(const name of ['torso','hair','head','leg','thigh','arm','bag']){
    const count=crowd.people.length*(['leg','thigh','arm'].includes(name)?2:1);
    const mesh=new THREE.InstancedMesh(geo[name]||cube,name==='head'?head:body,count);
    if(mesh.geometry.lods){
      mesh._poseLod=poseLod;
      mesh._poseSize=['leg','thigh','arm'].includes(name)?2:1;
    }
    mesh.frustumCulled=false;mesh.name='metro:'+name;mesh.count=0;group.add(mesh);meshes[name]=mesh;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  root.add(group);
  const rot=new THREE.Matrix4(),scale=new THREE.Vector3();
  function step(name,x,y,z,yaw,s,col,swing=0,h=s,d=s){
    const mesh=meshes[name],i=mesh.count++;
    mat.makeRotationY(yaw);
    if(swing)mat.multiply(rot.makeRotationX(swing));
    mat.scale(scale.set(s,h,d));mat.setPosition(x,y,z);
    mesh.setMatrixAt(i,mat);mesh.setColorAt(i,color(col));
  }
  const farLeft={},farRight={};
  function person(p,time){
    const {id,x,z,sit}=p,n=p.actor;
    const lying=n.dead || n.state==='slip' || n.state==='downed' || n.state==='poopBuried' || n.state==='poopFaint';
    const bag=n.carries && !lying;
    const yaw=Math.PI/2-n.ang;
    const swing=Math.cos(p.phase-.19)*.41*(n.stepWeight||0);
    const {shirt:c,pants,scale:s,hair,skin}=p.actor.look;
    const eye=Tide.inspectionCamera||R3.camera;
    poseLod[meshes.torso.count]=eye?ModelProjection.level(geo.torso.lods,eye,x,p.y+.85*s,z,.85*s):0;
    const hip=RIGHUMAN.gaitPose(farLeft,farRight,p.phase,n.stepLength||.54,n.runMix||0,
      n.stepWeight||0,p.grade,0);
    const y=p.y+(.47-.86*s)*sit+(hip-.832)*s*(1-sit)+.003*Math.sin(time*1.8+id);
    step('torso',x,y,z,yaw,s,c);
    const glance=n.ang-n.lookAngle;
    const look=yaw+(n.attention?clamp(Math.atan2(Math.sin(glance),Math.cos(glance)),-.9,.9):
      Math.sin(time*(.84+.04*(id%5))+id)*(.3-.22*p.walk));
    step('head',x,y,z,look,s,skin);
    step('hair',x,y+.01,z,look,s,hair);
    const co=Math.cos(yaw),si=Math.sin(yaw);
    for(const sign of [-1,1]){
      const r=sign*s,hipX=x+co*.093*r,hipZ=z-si*.093*r;
      const foot=sign<0?farLeft:farRight;
      const bend=foot.thigh*(1-sit)-1.47*sit,forward=-.407*s*Math.sin(bend),drop=.407*s*Math.cos(bend);
      step('thigh',hipX+si*forward*.5,y+.86*s-drop*.5,hipZ+co*forward*.5,yaw,.15*s,pants,bend,.44*s,.17*s);
      const shin=(foot.thigh+foot.knee+.18*foot.ankle)*(1-sit)+.14*sit;
      step('leg',hipX+si*forward,y+.86*s-drop,hipZ+co*forward,yaw,s,pants,shin,.53*s,s);
      step('arm',x+co*.224*r,y+1.335*s,z-si*.224*r,yaw,s,c,bag&&sign<0?-.34:-sign*swing*.75-.47*sit);
    }
    if(bag)step('bag',x-co*.28+si*.21,y+.69*s,z+si*.28+co*.21,yaw,.23,'#e7b569',0,.26,.18);
  }
  const crowdBound=new THREE.Sphere(new THREE.Vector3(),1.52);
  function render(view,farPeople,time){
    for(const m of Object.values(meshes))m.count=0;
    for(const p of farPeople){
      crowdBound.center.set(p.x,p.y+.95,p.z);
      if(view.intersectsSphere(crowdBound))person(p,time);
    }
    group.visible=meshes.torso.count>0;
    for(const m of Object.values(meshes)){
      if(m.count>0 || m._hadInstances){
        m.instanceMatrix.needsUpdate=true;
        if(m.instanceColor)m.instanceColor.needsUpdate=true;
      }
      m._hadInstances=m.count>0;
    }
  }
  return {group,render};
}
