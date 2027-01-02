// 在写入紧凑轮轴数据时选好档位。每辆写一行，交给原生端按轴距、横倾和转向展开。
// 只分配每车 16 个数，原生端直接产生车轮矩阵，不回写 JS 的实例矩阵。
function trafficWheels(group,capacity,thresholds){
  const tyre=MobilityModels.model('roadTyre');
  const levels=tyre.geometry.lods;
  // 行驶时轮辐转动很显眼，保留到约 20 像素再切换成最简轮毂。
  const cuts=thresholds(levels.map(level=>level.pixels*.46));
  const batches=[];
  function batchFor(geometry,material){
    const wheels=new THREE.InstancedMesh(geometry,material,0);
    wheels.name='cars-wheels';
    wheels.frustumCulled=false;
    wheels._tideWheels=new Float32Array(capacity*16);
    wheels._tideWheelsVer=0;
    group.add(wheels);
    wheels.count=wheels._tideWheelCars=0;
    batches.push(wheels);
    return wheels;
  }
  const standard=levels.map(({geometry})=>batchFor(geometry,tyre.material));
  const rims={};
  function select(style,lod){
    if(!style||lod===levels.length-1)return standard[lod];
    const levelsForStyle=rims[style]??=[];
    return levelsForStyle[lod]??=batchFor(RoadModels.rimGeometry(style,lod),RoadModels.vehicleFinish());
  }
  function begin(){
    for(const batch of batches)batch.count=batch._tideWheelCars=0;
  }
  function add(camera,car,wheel,x,y,z,yaw,slope,bank,steer){
    const {axles,R,tire,track}=wheel;
    const {scale}=car;
    const previous=car.wheelLevel??cuts.length-1;
    const lod=camera?ModelProjection.level(cuts[previous],camera,x,y+R*scale,z,R*scale):0;
    car.wheelLevel=lod;
    const batch=select(wheel.rim,lod),data=batch._tideWheels;
    const i=batch._tideWheelCars++*16;
    data[i]=x;data[i+1]=y;data[i+2]=z;
    data[i+3]=yaw;data[i+4]=slope;data[i+5]=scale;
    data[i+6]=car.wheelRoll||0;data[i+7]=steer;
    data[i+8]=track;data[i+9]=R;data[i+10]=tire;
    data[i+11]=axles.length;
    data[i+12]=axles[0];data[i+13]=axles[1];data[i+14]=axles[2]??0;
    data[i+15]=bank;
    batch.count+=axles.length*2;
  }
  function finish(){
    for(const batch of batches){
      batch.visible=batch.count>0;
      if(batch.visible)batch._tideWheelsVer++;
    }
  }
  return {begin,add,finish};
}
