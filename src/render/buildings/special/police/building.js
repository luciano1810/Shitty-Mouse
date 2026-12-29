// 交给城市材质批次的都是设计模型本身。家具使用房间的原点，招牌、车位、院落使用街面坐标。
function policeBuilding(city,vehicles){
  const T=THREE,{Kit,branch,frame}=TIDE_KIT;
  const {cx,cz,heights,proposal,perimeter}=PolicePlan;
  const root=new T.Group(),parts={},kits=new Map(),windows=[];
  const furnishings=heights.map(()=>new Map());
  root.name=proposal.name;
  root.position.set(cx,0,cz);
  let kit,level,monitor;
  function layer(name){
    level=name.startsWith('floor')?Number(name.slice(-1)):null;
    if(!kits.has(name)){
      const [x,y,z]=level!=null?[-cx,heights[level],-cz]:name==='fleet'?[-cx,0,-cz]:[0,0,0];
      const group=parts[name]=branch(root,'清岬警察局 / '+name,x,y,z);
      const batch=new Kit(group,0,name!=='fleet');
      batch.matrix.makeTranslation(-x,-y,-z);
      kits.set(name,batch);
    }
    kit=kits.get(name);
    kit.owner=null;
  }
  function fixture(name){
    if(!name){kit.owner=null;return;}
    const list=furnishings[level];
    if(!list.has(name))list.set(name,{fragments:[]});
    kit.owner=list.get(name);
  }
  const surface=c=>c==='#5793ac'?'tint':c==='#a1d9dc'?'glass':
    c==='#ffeaad'||c==='#6be4ff'?'emit':c==='#be8656'?'wood':
    c==='#a7bbc4'||c==='#e6b15a'||c==='#263744'?'metal':'matte';
  const mesh=(g,c,x=0,y=0,z=0,a=0)=>kit.piece(g,frame(x,y,z,a),parseInt(c.slice(1),16),surface(c));
  function sign(title,x,y,z,w,h,a=0,bg='#153657',fg='#f6f4e9'){
    const board=kit.sign(x,y,z,w,h,title,'',a,bg,fg,null);
    if(title!=='@photo'&&title!=='@chart')return;
    const photo=title==='@photo',canvas=photo?inkCanvas(1080,524):inkCanvas(1280,644);
    const map=new T.CanvasTexture(canvas);
    map.encoding=T.sRGBEncoding;
    board.material=new T.MeshBasicMaterial({map,toneMapped:false});
    if(photo){monitor=map;policeIdentity(map,0);}
    else policeChart(canvas.getContext('2d'),1280,644,city);
  }
  const api=policePrimitives(T,{layer,mesh,sign,person(){},perimeter});
  Object.assign(api,policeVehicles(api),{fixture,playable:true});
  policeEnvelope(api,PolicePlan,PoliceLettering);
  policeRooms(api,proposal);
  layer('fleet');
  // 出勤时从世界原点的 fleet 分支移到街面。车牌、轮毂和灯具都以车身为原点。
  for(const owner of vehicles){
    const {x,y,z,yaw,number}=owner.vehiclePose;
    owner.bay=parts.fleet;
    const root=owner.group=branch(owner.bay,'清岬巡逻车 '+number,x,y,z,yaw);
    const tires=[],flash=[];
    kit=new Kit(root);
    api.wheel=(side,axle)=>{
      const wheel=branch(root,'车轮',side*.89,.385,axle);
      const body=kit;
      kit=new Kit(wheel);
      api.wheelParts(side);
      kit.finish();
      kit=body;
      tires.push(wheel);
    };
    api.car(0,0,0,number,0);
    kit.finish();
    for(const side of [-1,1]){
      const light=new T.Mesh(new T.BoxGeometry(.518,.139,.271),
        new T.MeshBasicMaterial({color:side<0?0xff3925:0x269aff,toneMapped:false}));
      light.position.set(side*.378,1.804,-.264);
      light.userData.effect=true;
      light.visible=false;
      root.add(light);flash.push(light);
    }
    const reverse=branch(root,'倒车灯');
    for(const s of [-1,1]){
      const lamp=new T.Mesh(new T.BoxGeometry(.095,.077,.019),new T.MeshBasicMaterial({color:0xfff9e5}));
      lamp.position.set(s*.487,.849,-2.341);
      reverse.add(lamp);
    }
    reverse.visible=false;
    owner.animate=(c,time)=>{
      for(const tire of tires)tire.rotation.set((c?.wheelRoll||0)%(2*Math.PI),tire.position.z>0?c?.steer||0:0,0,'YXZ');
      for(let i=0;i<2;i++)flash[i].visible=!!c?.responding&&Math.floor(time*5)%2===i;
      reverse.visible=c?.phase==='park';
    };
  }
  for(const [name,k] of kits){
    k.finish();
    const shell=name.startsWith('skin')||['front','roof','yard','westLeaf','eastLeaf'].includes(name);
    parts[name].traverse(m=>{
      if(!m._kitBaked)return;
      if(shell){
        m.userData.buildingShell=true;
        if(m.material.tideSurface?.kind==='glass')m._facadePane=true;
      }
      if(m.material.name==='T1 glass'||m.material.name==='T1 tint'){
        const glass=m.material.clone();
        glass.tideSurface=m.material.tideSurface;
        glass.opacity=m.material.name==='T1 glass'?.288:.693;
        m.material=glass;
      }
      if(!shell||m.material.name!=='T1 tint')return;
      m.material.emissive.setHex(0xffd49c);
      m.material.emissiveIntensity=0;
      windows.push(m);
    });
  }
  root.updateMatrixWorld(true);
  return {root,parts,furnishings,windows,monitor};
}
