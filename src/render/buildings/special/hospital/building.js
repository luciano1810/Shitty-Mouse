// 设计模型在城市启动时按楼层和材质合批。房间只持有这些网格中的区间和当前游戏状态。
function hospitalBuilding(city,buildCore){
  const T=THREE,{Kit,frame,branch}=TIDE_KIT;
  const {id,wing,cx,cz,C,levels}=HospitalPlan;
  const models=new Map(),kits=new Map(),litPanes=new Map();
  for(const key of [id,wing]){
    const b=city.getBuilding(key),root=new T.Group(),parts={};
    root.name=b.name;
    models.set(key,{root,parts,b,windows:[],theatres:[],cores:[],furnishings:b.floors.map(()=>new Map()),
      layers(i){return [parts[(b.hospitalWest?'W':'E')+i],parts[b.hospitalWest?'skinW'+i:'skinE'+i],parts['B'+i],parts[(b.hospitalWest?'ceilingW':'ceilingE')+(i-1)]].filter(Boolean);}});
  }
  let kit,model,tag,i;
  function layer(name){
    tag=name;
    model=models.get(name.includes('W')?wing:id);
    i=name==='beacon'?0:Number(name.slice(-1));
    if(!kits.has(name)){
      const y=levels[i],group=model.parts[name]=branch(model.root,model.b.name+' / '+name,0,y,0);
      const k=new Kit(group,0,true);
      k.matrix.makeTranslation(cx,-y,cz);
      kits.set(name,k);
    }
    kit=kits.get(name);
    kit.owner=null;
  }
  function fixture(name,kind,x,z){
    kit.owner=null;
    if(!name||tag.startsWith('skin'))return;
    const key=name+'/'+x+'/'+z;
    const owner={fragments:[]};
    model.furnishings[i].set(key,owner);
    kit.owner=owner;
  }
  const paint=c=>parseInt(c.slice(1),16);
  const material=c=>c===C.clear||c===C.screen?'glass':
    c===C.glass||c===C.window?'tint':
    c===C.signal||c===C.led||c===C.light||c===C.lamp?'emit':
    c===C.wood||c===C.oak?'wood':c===C.steel?'metal':
    c===C.porcelain||c===C.pearl?'ceramic':c===C.floor||c===C.linen?'stone':'matte';
  const mesh=(c,g,x=0,y=0,z=0,yaw=0)=>{
    if(!g.attributes.normal)g.computeVertexNormals();
    kit.piece(g,frame(x,y,z,yaw),paint(c),g.userData.hospitalFabric?'cloth':material(c));
  };
  function box(c,x,y,z,w,h,d,yaw=0){
    if(c!==C.litPane)return kit.box(x,y,z,w,h,d,paint(c),material(c),yaw);
    // 夜间直接调真实窗格的发光值，室内没有第二层遮挡视野的假窗。
    let panes=litPanes.get(tag);
    if(!panes){
      panes=new Kit(kit.root,0,true);
      panes.matrix.copy(kit.matrix);
      litPanes.set(tag,panes);
    }
    panes.box(x,y,z,w,h,d,paint(c),'tint',yaw);
  }
  function write(title,x,y,z,width,height,yaw,fg,bg){
    // 图册的无底色字高为 128/166，公共标牌模板为 .64。透明字直接落在面板上。
    kit.sign(x,y,z,width,bg?height:height*128/(166*.64),title,'',yaw,bg||null,fg,null);
  }
  function theatreSign(index,x,y,z){
    const text=(label,color)=>kit.sign(x,y,z,.64,.24*128/(166*.64),label,'',0,null,color,null);
    const idle=text('准备中',C.led),active=text('手术中',C.coral);
    active.visible=false;
    model.theatres[index]={idle,active};
  }
  const api={...hospitalGeometry(T,HospitalPlan,mesh,write,box),playable:true,forms:FORM3,layer,fixture,theatreSign,actor(){}};
  // One two-sided optical surface instead of blending both sides of a
  // box. Keep the ground-floor dye gradient in linear vertex colours.
  const pane=new T.PlaneGeometry(1,1,1,3);
  const dye=[];
  for(const v of [.31,.54,.79,.46])for(let j=0;j<2;j++)dye.push(v*.61,v*.88,v);
  pane.setAttribute('color',new T.Float32BufferAttribute(dye,3));
  api.glazing=(c,x,y,z,w,h,angle)=>{
    kit.piece(pane,frame(x,y,z,angle).scale(new T.Vector3(w,h,1)),paint(c),'tint');
  };
  api.border=(...args)=>plantedBorder(T,mesh,...args);
  Object.assign(api,hospitalDetails(api));
  hospitalShell(api,HospitalPlan);
  hospitalRooms(api,city,HospitalPlan);
  for(const [name,k] of kits){
    const m=models.get(name.includes('W')?wing:id);
    k.finish();
    const regular=k.root.children.length;
    litPanes.get(name)?.finish();
    for(const [index,node] of k.root.children.entries()){
      // 每一层都带真实楼板。延迟提交任一批会从屋面或通透幕墙看到空壳。
      node.userData.buildingShell=true;
      if(!node._kitBaked)continue;
      if(node.material.name==='T1 tint'){
        node._facadePane=true;
        const glass=node.material.clone();
        glass.tideSurface=node.material.tideSurface;
        const street=name==='skinW0'||name==='skinE0';
        if(street)glass.tideSurface={...glass.tideSurface,clinicPane:true};
        glass.opacity=street?.37:.39;
        glass.emissive.setHex(0xffbe78);
        glass.emissiveIntensity=0;
        node.material=glass;
        m.windows.push({node,warm:index>=regular});
      }else if(node.material.side!==T.DoubleSide){
        const surface=node.material.tideSurface;
        node.material=node.material.clone();
        node.material.tideSurface=surface;
        node.material.side=T.DoubleSide;
      }
    }
  }
  for(const m of models.values()){
    const {b,root}=m;
    for(let j=0;j<b.floors.length;j++){
      const plan=FloorPlans.generate(b,j),core=buildCore(plan);
      root.add(core.group);
      m.cores.push(core);
    }
    const door=entryDoor(),{px,pz,nx,nz}=BuildingDoors.mounting(b);
    door.place(b,px,pz,nx,nz);
    door.leafOwner={broken:false};
    door.pose(0,true);
    root.add(door.group);
    m.door=door.group;
    root.updateMatrixWorld(true);
  }
  return models;
}


// 井道位置、每跑的实际步数和每层净高来自 LANDING3。上行层负责唯一一份实体，
// 下行层仍登记相机接触面，沿原路折返时不必增删梯段。
function hospitalFlight(plan,s,batch){
  const {x,side,half,lane,mid,width,front,back,turn}=s;
  const high=LANDING3.segment(plan,s,1),low=LANDING3.segment(plan,s,-1);
  const height=high?2.6:1.16,depth=front-back,z=(front+back)/2;
  const white=0xf6f6ee,pearl=0xdbebe9,steel=0x71959b,oak=0xedc28b;
  const panel=(l,t,r,b,lo,hi)=>plan.slabs.push(slabBox3(l,t,r,b,plan.floorY+lo,plan.floorY+hi));
  const rail=(u,h,v,d,dy=0)=>{
    const len=Math.hypot(d,dy);
    batch.add(FORM3.loft('z',[[-len*.5,.032,.032],[len*.5,.032,.032]],10),
      steel,'gallery',u,h,v,-Math.atan2(dy,d),0,0);
  };
  batch.box(white,lane*2,height,side,x,height/2,back+side/2,'ceramic');
  panel(x-lane,back,x+lane,back+side,0,height);
  if(!high)batch.box(steel,lane*2,.063,.074,x,height,back+side/2,'gallery');
  for(const sign of [-1,1]){
    const u=x+sign*(half-side/2);
    // 左侧紧邻电梯外壳，保留通透扶栏，右侧为半高白墙。
    const solid=high&&sign>0,h=solid?height:1.16;
    panel(u-side/2,back,u+side/2,front,0,h);
    if(solid)batch.box(white,side,h,depth,u,h/2,z,'ceramic');
    else{
      batch.plane(0x98d1d6,depth,h,u,h/2,z,0,Math.PI/2,'glass');
      rail(u,h,z,depth);
      for(const v of [back+.041,front-.041])batch.cyl(steel,.025,h,u,h/2,v,'gallery');
    }
    const a=x+sign*mid;
    if(!(sign<0?high:low)){
      batch.plane(0x98d1d6,width,.86,a,.43,front-.035,0,0,'glass');
      batch.box(steel,width,.052,.066,a,.856,front-.035,'gallery');
      for(const k of [-1,1])batch.cyl(steel,.024,.86,a+k*(width/2-.028),.43,front-.035,'gallery');
    }else{
      // 方向箭头落在入口地面，给楼梯上方留出完整视线。
      for(const k of [-1,1])batch.box(sign<0?0x027e7e:0xb4764d,.035,.007,.19,
        a+.058*k,.009,front+.181,'gallery',-sign*k*.72);
    }
  }
  for(const dir of [1,-1]){
    const flight=dir===1?high:low;
    if(!flight)continue;
    const {rise:pitch,count,run}=flight,rise=pitch/2,dh=rise/count,dz=run/count;
    const base=dir===1?0:-pitch,angle=Math.atan2(rise,run),length=Math.hypot(rise,run);
    const y=plan.floorY+base;
    panel(x-lane,back,x+lane,turn,base+rise-.16,base+rise);
    if(dir===1)batch.box(oak,2*lane,.16,turn-back-side,x,rise-.08,(turn+back+side)/2,'wood');
    for(const sign of [-1,1]){
      const a=x+sign*mid,start=sign<0?0:rise,v=sign<0?front:turn;
      const h=start+rise/2,t=(turn+front)/2;
      ContactMath.inclinedBox(plan.slabs,plan.slabs.length,
        {x:a,y:y+h-.085,z:t},width,.17,length,0,sign*angle,0);
      for(const k of [-1,1]){
        const u=a+k*(width/2-.035);
        ContactMath.inclinedBox(plan.slabs,plan.slabs.length,
          {x:u,y:y+h+.42,z:t},.062,.84*Math.cos(angle),length,0,sign*angle,0);
        if(dir<0)continue;
        rail(u,h+.84,t,run,sign*rise);
        for(let j=0;j<=5;j++){
          const f=(.1+.96*j)/5,step=Math.ceil(f*count)*dh,end=rise*f+.84;
          batch.cyl(steel,.017,end-step,u,start+(end+step)/2,v+sign*f*run,'gallery');
        }
        batch.box(steel,.042,.081,length,u,h-.072,t,'gallery',0,-sign*angle);
      }
      if(dir<0)continue;
      for(let j=0;j<count;j++){
        const upper=start+dh*(j+1),q=v+sign*(j+.5)*dz;
        batch.box(pearl,width,.165,dz,a,upper-.0825,q,'ceramic');
        batch.box(steel,width,.015,.032,a,upper+.007,q-sign*(dz/2-.016),'gallery');
      }
    }
  }
}
