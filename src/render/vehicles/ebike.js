// 车架单独倾斜，车轮和保温箱盖各有独立挂点。
function deliveryModel(makeModel){
  const P=Math.PI;
  function makeEbikeMesh(brand='yellow'){
    const g=new THREE.Group();
    const isY=brand==='yellow';
    const mainCol=isY?0xffc61a:0x1e96ff;
    const accentCol=isY?0x22272e:0xffffff;
    g.name='外卖电动车 · '+(isY?'黄牌车':'蓝牌车');
    const body=makeModel('外卖电驴车身_'+brand,(box,cyl,sph)=>{
      box(mainCol,0,.44,.15,.44,.22,1.22); // 脚踏与底盘
      box(mainCol,0,.78,.68,.46,.58,.24,0,0,-.18); // 前护板
      box(0x28323e,0,.64,-.12,.38,.16,.58); // 坐垫
      box(0x1f252c,0,1.06,.56,.78,.06,.06); // 车把
      box(accentCol,-.32,1.16,.56,.12,.09,.04); // 左后视镜
      box(accentCol,.32,1.16,.56,.12,.09,.04); // 右后视镜
      sph(0xfff4b8,0,.86,.82,.1,.1,.08); // 前大灯
      box(0xe83b3b,0,.58,-.56,.24,.09,.06); // 尾灯
    });
    // 轮轴沿 X 方向（rz = P/2），车轮直立并沿 +Z 正常滚动
    const frontWheel=makeModel('电驴车轮_v2',(box,cyl)=>{
      cyl(0x1b2026,0,0,0,.24,.12,0,P/2,0);
      cyl(0x8899a8,0,0,0,.11,.13,0,P/2,0);
    });
    const [front,rear]=RoadFleet.dimensions.ebike.axles;
    frontWheel.position.set(0,.24,front);
    const rearWheel=frontWheel.clone();
    rearWheel.position.set(0,.24,rear);
    const boxGroup=new THREE.Group();
    boxGroup.position.set(0,.72,-.54);
    const cargo=makeModel('外卖保温箱_'+brand,(box)=>{
      box(mainCol,0,.26,0,.5,.48,.48);
      box(accentCol,0,.26,-.25,.38,.12,.03);
    });
    const lid=makeModel('外卖箱盖_'+brand,(box)=>{
      box(mainCol,0,.04,.24,.52,.08,.5);
    });
    lid.position.set(0,.5,-.24);
    boxGroup.add(cargo,lid);
    const frame=new THREE.Group();
    frame.add(body,frontWheel,rearWheel,boxGroup);
    g.frame=frame;g.frontWheel=frontWheel;g.rearWheel=rearWheel;g.lid=lid;
    g.add(frame);
    return g;
  }
  return makeEbikeMesh;
}
