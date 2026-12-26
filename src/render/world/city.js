// 室内、室外共享同一场景。乘车时只把当前车厢移出街景组。
function cityStage(scene){
  const root=new THREE.Group(),indoorRoot=new THREE.Group();
  root.name='city20:outdoor';
  root.matrixAutoUpdate=false;
  indoorRoot.name='city20:interior';
  scene.add(root,indoorRoot);
  indoorRoot.visible=false;
  const doorRig=entryDoor(true);
  root.add(doorRig.group);
  const groups={};
  const surface=TIDE_KIT.branch(root,'街面');
  // Only layers fully above ground. The rail hall, station shafts, roads
  // through the basement and the current room retain their own visibility.
  const above=new Set(['buildings','props','green','life','works','water','roads']);
  let isolatedCar=null;
  function showCarOnly(car){
    if(isolatedCar===car)return;
    if(isolatedCar)groups.bay.add(isolatedCar);
    isolatedCar=car;
    if(car)scene.add(car);
    root.visible=!car;
  }
  function setIndoorVisible(visible){
    indoorRoot.visible=visible;
    root.visible=true;
  }
  function addRoom(built){
    const {group}=built;
    if(group.parent!==indoorRoot){
      indoorRoot.add(group);
      group.updateMatrixWorld(true);
      group.matrixWorldNeedsUpdate=true;
    }
    group.visible=true;
  }
  function mount(name,g){
    if (g){
      groups[name] = g;
      (above.has(name)?surface:root).add(g);
      // 这些层的变动只涉及可见性、材质、顶点或实例缓冲。
      // 门、电梯、列车、喷泉和船保留逐帧变换。
      if (name === 'roads' || name === 'works' || name === 'props' || name === 'buildings'){
        g.updateMatrixWorld(true);
        g.matrixWorldAutoUpdate = false;
      }
    }
  }
  return {root,scene,groups,surface,doorRig,showCarOnly,addRoom,setIndoorVisible,mount};
}

function interiorSamples(scene){
  // r149 的 compile 会遍历隐藏网格，但只统计可见灯。空几何不参与绘制，
  // 这些常驻的材质引用让关门释放楼层时不用连带删除最后一份着色程序。
  const samples=new THREE.Group();
  samples.name='city20:door-materials';
  samples.visible=false;
  scene.add(samples);
  // 样本只需相同的材质特征。楼层的碰撞、几何和招牌画布均可回收。
  const plain=new Map(),instanced=new Map(),sign=new THREE.Texture();
  sign.encoding=THREE.sRGBEncoding;
  function collect(o){
    if(!o.isMesh)return;
    const set=o.isInstancedMesh?instanced:plain;
    for(const mat of Array.isArray(o.material)?o.material:[o.material]){
      if(set.has(mat))continue;
      const copy=mat.clone();
      if(copy.map?.isCanvasTexture)copy.map=sign;
      set.set(mat,copy);
    }
  }
  function finish(){
    const geo=new THREE.BufferGeometry();
    samples.add(new THREE.Mesh(geo,[...plain.values()]),
      new THREE.InstancedMesh(geo,[...instanced.values()],1));
  }
  return {samples,collect,finish};
}

// 确保远处城市进入视锥，夜雾仍保留在近处。
function cityAtmosphere({scene,camera},indoor,density){
  const fog = scene.fog;
  if (fog && typeof fog.density === 'number'){
    const obscured=THREE.MathUtils.smoothstep(density,.022,.065);
    const cap = indoor ? .0045 : .010+.015*obscured;
    if (fog.density > cap) fog.density = cap;
  }
  if (camera.far < 460){
    camera.far = 460;
    camera.updateProjectionMatrix();
  }
}
