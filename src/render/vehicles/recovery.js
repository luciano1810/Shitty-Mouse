const RecoveryView = (() => {
  'use strict';
  const {flatbedWindow,ease}=Flatbed;
  const crews=[],workers=[],loads=new WeakMap();
  function hide(trucks=0,people=0){
    for(let i=trucks;i<crews.length;i++)crews[i].group.visible=false;
    for(let i=people;i<workers.length;i++)workers[i].group.visible=false;
  }
  function makeCrew(scene){
    const group=new THREE.Group(),barrier=new THREE.Group();
    group.name='市政抢修';group.add(barrier);scene.add(group);
    const pieces=[],lights=[];
    for(const side of [-1,1]){
      const z=1.73*side;
      for(const x of [-.74,.74]){
        RIG.addPart(pieces,RIG.boxG(.32,.066,.32),0x333c4d,x,.034,z);
        RIG.addPart(pieces,RIG.cylG(.048,.133,.47,10),0xf17328,x,.279,z);
        RIG.addPart(pieces,RIG.cylG(.07,.087,.086,10),0xffedcb,x,.362,z);
      }
      for(let i=-3;i<=3;i++)
        RIG.addPart(pieces,RIG.boxG(.222,.128,.053),i%2?0xffbd33:0x26333a,i*.22,.407,z);
      RIG.addPart(lights,RIG.boxG(.118,.096,.083),0xffac26,0,.548,z);
    }
    const lamp=new THREE.Mesh(RIG.bake(lights),new THREE.MeshBasicMaterial({vertexColors:true}));
    barrier.add(new THREE.Mesh(RIG.bake(pieces),new THREE.MeshLambertMaterial({vertexColors:true})),lamp);
    const truck=FlatbedModel.vehicle();
    const water=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),new THREE.MeshBasicMaterial({color:0xbdeaff}),32);
    water.frustumCulled=false;
    group.add(truck.group,water);
    return {group,barrier,lamp,truck,water,matrix:new THREE.Matrix4()};
  }
  function draw(j,i,world){
    const c=crews[i]??=makeCrew(world.scene()),t=G.t-j.at;
    c.group.position.set(j.x,j.base,j.z);
    c.group.rotation.y=j.yaw||0;
    c.barrier.position.y=.017;
    c.group.visible=true;
    const {truck,water,barrier}=c;
    const needFire=j.road&&j.fire;
    const win=flatbedWindow(j);
    const {arriveT,leaveT}=win;
    const pose=j.truck?.pose;
    truck.group.visible=!!pose;
    if(pose){
      const {lx,lz,angle}=j.truck,{roll,slope,ramp}=pose;
      truck.group.position.set(lx,pose.y-j.base,lz);
      truck.group.rotation.set(-slope,angle,roll,'YXZ');
      truck.ramp.rotation.x=slope-Math.atan2(ramp.drop,ramp.run);
      truck.ramp.scale.z=Math.hypot(ramp.drop,ramp.run);
    }
    for(const car of j.cars){
      const mesh=loads.get(car),p=car.tow;
      if(!mesh||!p)continue;
      ImpactModels.place(mesh,p);
    }
    const truckOn=!!pose;
    const tPhase=(t*3.8)%1;
    truck.beacon.visible=truckOn && tPhase<.52;
    truck.beaconB.visible=truckOn && tPhase>=.48;
    if(truck.group.visible){
      const tz=truck.group.position.z;
      if(truck.lastZ!=null){
        const dz=tz-truck.lastZ;
        if(Math.abs(dz)>.0005 && Math.abs(dz)<8){
          truck.roll+=dz;
          truck.spinWheels(truck.roll);
        }
      }
      truck.lastZ=tz;
    }else truck.lastZ=null;
    const fc=j.fireCar;
    const spraying=!!(needFire&&fc&&fc.active&&fc.fireJob&&fc.fireJob.state==='spraying'&&fc.fireJob.spraying&&!fc.effect?.crashed&&!fc.effect?.slipT);
    water.visible=spraying;
    if(spraying){
      const sc=fc.scale||1;
      const spec=RoadFleet.fleet.fireTruck;
      const nozY=spec.wid*1.59*sc,nozZ=spec.len*.27*sc;
      const fSin=Math.sin(fc.yaw),fCos=Math.cos(fc.yaw);
      const wx0=fc.x+fSin*nozZ,wy0=fc.y+nozY,wz0=fc.z+fCos*nozZ;
      const jYaw=j.yaw||0,jSin=Math.sin(jYaw),jCos=Math.cos(jYaw);
      const dx0=wx0-j.x,dz0=wz0-j.z;
      const p0x=dx0*jCos-dz0*jSin,p0y=wy0-j.base,p0z=dx0*jSin+dz0*jCos;
      const p1x=0,p1y=.45,p1z=0;
      const distArc=Math.hypot(p1x-p0x,p1z-p0z);
      const arcH=Math.min(2.6,Math.max(.85,distArc*.22));
      const invLen=1/Math.max(.01,distArc);
      const perpX=-(p1z-p0z)*invLen,perpZ=(p1x-p0x)*invLen;
      for(let k=0;k<32;k++){
        const u=(k/32+t*1.8)%1,r=.08+.075*u;
        const sweep=(Math.sin(t*3.2)*.55+.13*Math.sin(k*8))*u;
        c.matrix.makeScale(r,r,r*1.6);
        c.matrix.setPosition(
          p0x+(p1x-p0x)*u+perpX*sweep,
          p0y+(p1y-p0y)*u+4*arcH*u*(1-u),
          p0z+(p1z-p0z)*u+perpZ*sweep
        );
        water.setMatrixAt(k,c.matrix);
      }
      water.instanceMatrix.needsUpdate=true;
    }
    const barStart=arriveT+6,barEnd=leaveT;
    barrier.visible=!!pose&&!j.truck.sliding&&!j.truck.crashed&&j.truck.lz<=j.stopZ+.25&&t>barStart&&t<barEnd;
    barrier.scale.setScalar(Math.min(ease(t-barStart),ease(barEnd-t)));
    c.lamp.visible=(t*2)%1<.57;
  }
  function makeWorker(index,scene){
    const worker=RIGHUMAN.create({seed:413+index,shirt:'#de6726',accent:'#ffdc40',pants:'#264059',
      hat:'#edaa2d',top:'reflective',hairStyle:'short'},{});
    worker.group.name='市政工人';
    scene.add(worker.group);
    return worker;
  }
  function drawWorker(n,i,dt,world){
    const worker=workers[i]??=makeWorker(i,world.scene());
    const x=n.x/TILE,z=n.y/TILE;
    const ground=n.deckY??world.walkHeightAt(x,z);
    worker.group.visible=true;
    worker.group.position.set(x,ground+.017,z);
    if(n.boarding)worker.group.position.y+=.46*ease(n.boarding);
    worker.group.rotation.y=Math.PI/2-n.ang;
    worker.update(n,dt);
  }

  return {draw, drawWorker, hide, bind:(car,mesh)=>loads.set(car,mesh), truckModel:()=>crews[0]?.truck.model};
})();
