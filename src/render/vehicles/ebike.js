// 两种涂装共用网格和贴图。车轮和箱盖的变换只属于这一辆车。
const makeEbikeMesh=(()=>{
  const finishes=new Map();
  function panel(brand,id){
    if(!finishes.has(brand)){
      const paint=MobilityModels.model('scooter').material.map(source=>{
        if(source.name!=='enamel')return source;
        const m=copySurface(source);
        m.color.setHex(brand==='yellow'?0xffc61a:0x1e96ff).convertSRGBToLinear();
        m.__keep=true;
        return m;
      });
      finishes.set(brand,paint);
    }
    const part=MobilityModels.mesh(id);
    part.material=finishes.get(brand);
    return part;
  }
  return function(brand){
    const g=new THREE.Group();
    g.name='外卖电动车 · '+(brand==='yellow'?'黄牌车':'蓝牌车');
    const {axles,R,tire}=RoadFleet.dimensions.ebike;
    const wheels=axles.map(z=>{
      const wheel=MobilityModels.mesh('roadTyre');
      wheel.scale.set(tire,R,R);
      wheel.position.set(0,R,z);
      return wheel;
    });
    const body=panel(brand,'scooter');
    const box=panel(brand,'insulatedBox');
    const lid=panel(brand,'scooterLid');
    box.position.set(0,.72,-.54);
    lid.position.set(0,.5,-.24);
    box.add(lid);
    g.add(body,...wheels,box);
    [g.frontWheel,g.rearWheel]=wheels;
    g.lid=lid;
    return g;
  };
})();
