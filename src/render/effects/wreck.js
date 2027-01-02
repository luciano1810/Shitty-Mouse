/* 物损特效按材质合批。临街层可同时绘制室内与门外的物损，楼层高度不参与二次换算。 */
function wreckView(layer,vehicleModel,carWrecks){
  const {fallen}=Toppling;
  const colors={
    stone:[0xa39687,0x736e66,0x999389,0xcbbfa6],
    glass:[0x7fcdd2,0xe0faf8,0xa9dfe3,0x6ea4b7],
    metal:[0x48525a,0xabb8bf,0x747d87,0xdda854],
    wood:[0x966340,0xd29f68,0x885b41,0xb18864],
    green:[0x59914b,0x7fa24a,0x9f7744,0x486b37],
    water:[0x70c4e6,0x97dcf6,0xcfefff,0x41acc7],
    fire:[0xffbc42,0xff6b29,0xffdd92,0xe44516]
  };
  let opaque,oil,cement,bright,billows,haze,glass,drops,wreckMaterial,time=0;
  const chips=[],clouds=[],marks=[],blasts=[];
  const readingBatches=new Map();
  const wreckBatches=new Map(),batchSize=16;
  const maxBlasts=8;
  const mat=new THREE.Matrix4(),rot=new THREE.Quaternion(),pos=new THREE.Vector3();
  const euler=new THREE.Euler(),size=new THREE.Vector3(),col=new THREE.Color();
  const hash=n=>{const f=Math.sin(n*85.193+4.1)*47293.17;return f-Math.floor(f);};
  // 共用一张带透明轮廓的油膜，按泄漏位置旋转、拉伸。边缘小滴也在同一张图里。
  function oilMaterial(){
    const n=256,data=new Uint8Array(n*n*4);
    const spots=[],baseColor=[21,28,39];
    for(let i=0;i<12;i++){
      const a=i*2.4,r=.82+.1*hash(i);
      spots.push([r*Math.cos(a),r*Math.sin(a),.018+.045*hash(i+17)]);
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=(i+.5)*2/n-1,z=(j+.5)*2/n-1,a=Math.atan2(z,x);
      const edge=.68+.087*Math.sin(3*a)+.061*Math.cos(5*a)+.036*Math.sin(9*a+.6)+.018*Math.cos(15*a);
      let depth=edge-Math.hypot(x,z);
      if(depth<0)for(const [dx,dz,r] of spots)
        depth=Math.max(depth,r-Math.hypot(x-dx,z-dz));
      if(depth<0)continue;
      // 弯曲的干涉色带只覆盖部分油面，保留深色中心和一侧的细亮边。
      const wave=3.8*(x*x+z*z)+.48*Math.sin(5*x+2*z)+.28*Math.cos(7*z-x);
      const band=Math.max(0,1-Math.abs(wave-1.12)*1.85);
      const glint=depth<.018?Math.max(0,-x-z)*68:0;
      const k=(j*n+i)*4;
      for(let c=0;c<3;c++)
        data[k+c]=baseColor[c]+glint+band*(42+32*Math.cos(9*wave+2*c));
      data[k+3]=255;
    }
    const map=new THREE.DataTexture(data,n,n);
    map.encoding=THREE.sRGBEncoding;map.generateMipmaps=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    map.needsUpdate=true;
    return new THREE.MeshStandardMaterial({map,alphaTest:.45,roughness:.19,metalness:.22});
  }
  // 浆体和零星飞溅共用一个有真实边界的网格，薄边回落到路面，不投射方形阴影。
  function slurry(){
    const position=[],color=[],index=[];
    function puddle(x,z,r,n,seed){
      const start=position.length/3;
      for(let j=0;j<n;j++){
        const a=2*Math.PI*j/n;
        const size=r*(.78+.081*Math.sin(a*3+seed)+.063*Math.sin(a*7)+.044*Math.cos(a*13+seed)+.05*hash(j));
        for(const [scale,h,v] of [[0,.021,.88],[.46,.017,.93],[.84,.012,1],[.969,.008,.88],[1,0,.57]]){
          const t=scale*size,k=(v+.092*hash(17*j+seed))*.107;
          position.push(x+t*Math.cos(a),h*Math.min(1,r*8),z+t*Math.sin(a));
          color.push(k,k*1.04,k*1.025);
        }
        const u=start+j*5,v=start+((j+1)%n)*5;
        for(let i=0;i<4;i++){
          if(i)index.push(u+i,v+i,u+i+1);
          index.push(u+i+1,v+i,v+i+1);
        }
      }
    }
    puddle(0,0,1,112,2);
    for(let i=0;i<38;i++){
      const a=i*2.4,d=.74+.24*hash(i+7);
      puddle(d*Math.cos(a),d*Math.sin(a),.009+.052*hash(39+i)**2,10,i);
    }
    const g=MeshKit.geometry({position,color,index});
    g.computeVertexNormals();
    return g;
  }
  function drawOil(p){
    const u=Math.min(1,p.age/1.35),seed=hash(p.x*11.3+p.z*9.7);
    const radius=p.r*(1-.77*(1-u)**3)*Math.min(1,p.life/1.2);
    const ground=p.scope==='street'&&RoadCuts.sites.length?RoadCuts.height(p.x,p.z,p.base):p.base;
    add(oil,p.x,ground+.023+seed*.005,p.z,2*radius,radius*(1.56+.37*seed),1,
      0xffffff,seed*Math.PI*2,0,-Math.PI/2);
  }
  function build(scene){
    if(opaque){
      if(scene && opaque.parent!==scene){
        for(const m of [opaque,oil,cement,bright,billows,haze,glass,drops,...readingBatches.values(),...wreckMeshes()])if(m)scene.add(m);
        RubbleView.attach(scene);
      }
      return;
    }
    function batch(material,n,name,geometry=new THREE.BoxGeometry()){
      const m=new THREE.InstancedMesh(geometry,material,n);
      m.name='wreck:'+name;m.count=0;m.visible=false;m.frustumCulled=false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(m);
      return m;
    }
    const stoneMat=new THREE.MeshStandardMaterial({roughness:.84,metalness:.04});
    SURFACE3.apply(stoneMat,'stone',true);
    stoneMat.vertexColors=true;
    const block=FORM3.fracture().clone();
    block.computeBoundingSphere();
    // 斜板和扭曲钢筋保留原位姿。只有折角与缺口低于像素尺度时才换成简化断料。
    block.lods=[{pixels:26,geometry:block},{pixels:0,geometry:new THREE.BoxGeometry()}];
    opaque=batch(stoneMat,1480,'solids',block);
    oil=batch(oilMaterial(),64,'oil',new THREE.PlaneGeometry(1,1));
    oil.receiveShadow=true;
    cement=batch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.405,metalness:.015}),64,'cement',slurry());
    cement.receiveShadow=true;
    opaque.castShadow=true;
    opaque.receiveShadow=true;
    bright=batch(new THREE.MeshBasicMaterial({toneMapped:false}),360,'sparks');
    // 低面数水珠共用一批，空闲时不提交。火星仍使用原有的窄棱。
    drops=batch(new THREE.MeshPhongMaterial({specular:0xe2f7ff,shininess:42,
      transparent:true,opacity:.81,depthWrite:false}),360,'spray',new THREE.IcosahedronGeometry(.54,0));
    // 细薄的三棱玻璃切片。两面的高光随翻滚变化，与木屑、石块分批。
    const v=[[-.62,-.08,-.36],[.55,-.06,-.26],[.09,-.07,.68],
             [-.62,.08,-.36],[.55,.06,-.26],[.09,.07,.68]];
    const faces=[0,1,2,3,5,4,0,3,1,1,3,4,1,4,2,2,4,5,2,5,0,0,5,3];
    const shard=MeshKit.geometry({position:faces.flatMap(i=>v[i])});
    shard.computeVertexNormals();
    const glazing=new THREE.MeshPhongMaterial({specular:0xf1fcff,shininess:34,transparent:true,opacity:.77,
      emissive:0x16252d,depthWrite:false});
    glass=batch(glazing,520,'shards',shard);
    SURFACE3.apply(glazing,'glass',true);
    glass.receiveShadow=true;
    // 冲击波结束后可能还有建筑尘埃和慢燃烟柱，避免长期烟尘挤掉近处的新爆炸。
    const vapor=SURFACE3.apply(new THREE.MeshBasicMaterial({transparent:true,depthWrite:false}),'smoke',true);
    const cloudGeo=new THREE.IcosahedronGeometry(1,1);
    cloudGeo.computeBoundingSphere();
    cloudGeo.lods=[{pixels:44,geometry:cloudGeo},{pixels:0,geometry:new THREE.IcosahedronGeometry(1.085,0)}];
    billows=batch(vapor,maxBlasts*52,'fireballs',cloudGeo);
    haze=batch(vapor,56*14,'plumes',cloudGeo);
    haze.setColorAt(0,col);haze.renderOrder=4;
    billows.setColorAt(0,col); // 预编译着色器时也需要 instanceColor 属性。
    billows.renderOrder=5;
  }
  function add(m,x,y,z,w,h,d,color,yaw=0,roll=0,pitch=0){
    if(m.count>=m.instanceMatrix.count)return;
    rot.setFromEuler(euler.set(pitch,yaw,roll,'YXZ'));
    mat.compose(pos.set(x,y,z),rot,size.set(w,h,d));
    m.setMatrixAt(m.count,mat);
    col.set(color);
    if(m.userData.rubble&&THREE.ColorManagement.legacyMode)col.convertSRGBToLinear();
    m.setColorAt(m.count++,col);
  }
  // 车厢内碎片相对车身运动。车开走时不会在轨道上空留下一排浮着的螺栓。
  const ride=new THREE.Vector3();
  function relative(p){
    if(!p.car)return p;
    if(p.car.bus){
      const pose=VehicleSupport.road(p.car);
      const {lx:x,h:y,lz:z}=RigidSupport.local(pose,p.x,p.y,p.z);
      const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw),dx=p.dx||0,dz=p.dz||0;
      return {...p,x,y,z,base:BusCabin.floor*p.car.scale,dx:dx*c-dz*s,dz:dx*s+dz*c,doors:p.car.bus.doors};
    }
    const {x,y,z}=RailTrain.local(p.car,p.x,p.y,p.z,ride);
    return {...p,x,y,z,base:y-(p.y-p.base)};
  }
  function cabinPoint(car,x,y,z){
    if(car.bus){
      const w=car.width3*.48,l=car.length3*.47;
      RigidSupport.point(VehicleSupport.road(car),clamp(x,-w,w),y,clamp(z,-l,l),ride);
    }else RailTrain.world(car,clamp(x,-3.33,3.33),y,clamp(z,-.925,.925),ride);
  }
  // 主体碎屑沿用陈列物的外观、材质和 LOD。每种装帧共用一批，灰尘和木屑不分配独立节点。
  const piecePos=new THREE.Vector3();
  function readingBatch(c){
    let m=readingBatches.get(c.source);
    if(m)return m;
    const {geometry,material}=c.source;
    m=new THREE.InstancedMesh(geometry,material,c.cover==='splinter'?256:48);
    m.name='wreck:bound-'+c.cover;
    m.count=0;m.frustumCulled=false;m.receiveShadow=true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const b=geometry.boundingBox;
    m.userData.boundCenter=b.getCenter(new THREE.Vector3());
    m.userData.boundHalf=b.getSize(new THREE.Vector3()).multiplyScalar(.5);
    opaque.parent.add(m);
    readingBatches.set(c.source,m);
    return m;
  }
  function readingChip(c,rec,p,i,v,seed){
    const {model,key,tint}=rec.variant;
    const yaw=rec.rot||0,s=Math.sin(yaw),f=Math.cos(yaw);
    const album=model==='records',books=model==='books',gramophone=key==='listen';
    const inventory=books?4:album?3:gramophone?1:0;
    const a=hash(seed+7),b=hash(seed+23),side=2*a-1;
    let name='splinter',col=tint,u=side*.287,w=.288,h=.116+.637*b,normalX=0,normalZ=1;
    let sx=.54+.77*a,sy=.62+.47*b,sz=.69+.3*side,roll=0,pitch=0;
    c.base=rec.baseY??c.base;
    if(!rec.broken){
      // 在柜子仍然完好时只剥掉命中位置的碎木，不提前复制柜上的唱片。
      const x=(p.hitX??p.x)-rec.px/TILE,z=(p.hitZ??p.z)-rec.py/TILE;
      const localX=x*f-z*s,localZ=x*s+z*f;
      h=clamp(p.y-c.base+.086*(b-.5),.08,.846);
      const trim=h>.76||h<.138;
      const width=trim?.406:.348,depth=trim?.352:localZ<0?.287:.328;
      if(Math.abs(localX)*depth>Math.abs(localZ)*width){
        normalX=Math.sign(localX);normalZ=0;
        u=width*normalX;w=clamp(localZ+side*.049,-.272,.272);
      }else{
        normalZ=localZ<0?-1:1;
        u=clamp(localX+side*.049,-.318,.318);w=depth*normalZ;
      }
      sx*=.49;sy*=.74;sz*=.57;
    }else if(i<inventory&&books){
      const j=i*2,height=.311+j%3*.038;
      name=(key==='catalog'?i!==1:i>=2)?'red':'blue';
      u=(j-3)*.094;w=0;h=.849+height*.5;
      sx=height/.28;sy=.077/.04;sz=.302/.21;roll=-Math.PI*.5;
    }else if(i<inventory){
      name='disc';
      u=gramophone?-.07:i?(i===1?-.188:.188):0;
      h=gramophone?.991:i?1.012:1.16;w=album&&!i?.213:0;
      sx=sz=(gramophone?.219:i?.143:.202)/.174;
      sy=album&&!i?1.25:1;
      col=gramophone?0xc35e4c:i?0xc96a46:tint;
      if(album&&!i)pitch=Math.PI*.5;
      else if(!gramophone)roll=Math.PI*.5;
    }else if(i===inventory&&!gramophone){
      name='panel';u=0;w=.289;h=.44;
      sx=sy=sz=1;pitch=Math.PI*.5;
    }else if(key==='catalog'&&i<=inventory+2){
      name='card';u=i%2?.131:-.15;w=.305;h=.61;
      sx=sy=sz=1;
    }
    // 抽屉面、侧板与展示架共用当前翻倒支点。保留正常楼层基准，不跟着玩家跳跃升高。
    piecePos.set(u,h,w);
    if(rec.pivot)piecePos.multiply(rec.pivot.scale).applyQuaternion(rec.pivot.quaternion).add(rec.pivot.position);
    c.x=rec.px/TILE+piecePos.x*f+piecePos.z*s;
    c.z=rec.py/TILE-piecePos.x*s+piecePos.z*f;
    c.y=c.base+Math.max(.036,piecePos.y);
    // 唱片和书从各自槽位向柜前分开，避免统一起点、同向重叠或钻进背墙。
    const released=rec.broken&&i<inventory;
    const lane=released?books?u*1.76:album?u*2.67:0:side*.48;
    const lateral=lane*(.65+.21*v),outward=(.435+.27*b)*v;
    const du=lateral*normalZ+outward*normalX,dv=outward*normalZ-lateral*normalX;
    c.vx=du*f+dv*s;c.vz=dv*f-du*s;
    if(released)c.vy*=.73;
    c.cover=name;c.source=ReadingRoomModels.loose(name,col,key,i*2);
    c.sx=sx;c.sy=sy;c.sz=sz;c.roll=roll+(rec.pivot?.rotation.z??0);c.pitch=pitch;
    c.yaw=yaw;c.spin=side*4.5;
  }
  function drawReading(c){
    const m=readingBatch(c),center=m.userData.boundCenter,half=m.userData.boundHalf;
    const t=Math.min(.86,c.age),fade=Math.min(1,(c.life-c.age)*5);
    const sx=c.sx*fade,sy=c.sy*fade,sz=c.sz*fade;
    // 触地前放平。由网格厚度和转动后的包围盒算最低点，书的原点在底面，盘的在中心。
    const air=clamp((c.y-c.base-.029)/.24,0,1),rise=Math.min(1,t*2.26);
    const yaw=c.yaw+t*c.spin,roll=(c.roll*(1-rise)+.73*Math.sin(t*c.spin*2.34))*air;
    const pitch=(c.pitch*(1-rise)+.43*Math.sin(t*(11+c.spin)))*air;
    const cp=Math.abs(Math.cos(pitch));
    const bottom=half.x*sx*Math.abs(Math.sin(roll))*cp+half.y*sy*Math.abs(Math.cos(roll))*cp+
      half.z*sz*Math.abs(Math.sin(pitch));
    piecePos.set(center.x*sx,center.y*sy,center.z*sz).applyEuler(euler.set(pitch,yaw,roll,'YXZ'));
    const y=Math.max(c.base+.002+bottom,c.y-.029);
    add(m,c.x-piecePos.x,y-piecePos.y,c.z-piecePos.z,sx,sy,sz,0xffffff,yaw,roll,pitch);
  }
  function scatter(p,kind,n,strength,scale=1,reading=null){
    p=relative(p);
    n=Math.max(1,Math.round(n*(.48+.52*Graphics.preset.detail)));
    const palette=colors[kind]||colors.stone;
    const scope=p.scope??layer();
    for(let i=0;i<n;i++){
      const k=i+time*6,a=k*2.399,v=(.52+hash(k)*2.86)*strength;
      const short=kind==='fire'||(kind==='metal'&&i%4===1),spark=short&&!reading;
      const s=(.041+hash(k+23)*.106)*Math.sqrt(strength)*scale;
      chips.push({scope,car:p.car,doors:p.doors,x:p.x,y:p.y,z:p.z,base:p.base??0,a,
        vx:v*Math.cos(a)+(p.dx||0)*.67,vz:v*Math.sin(a)+(p.dz||0)*.67,
        vy:(1.14+hash(k+7)*3.58)*strength,s,age:0,bounces:0,spark,
        color:spark?colors.fire[i%4]:palette[i%4],glass:kind==='glass',shard:kind==='glass'||kind==='wood',
        life:(short?.38:kind==='water'?.74:3.6)+hash(k+8)*.65});
      if(reading)readingChip(chips.at(-1),reading,p,i,v,k);
    }
    if(chips.length>520)chips.splice(0,chips.length-520);
  }
  function plume(p,kind='dust',duration=1.1,scale=1){
    clouds.push({...p,kind,duration,scale,age:0,scope:p.scope??layer()});
    if(clouds.length>64)clouds.shift();
  }
  // 只读爆心与时间。连爆不额外消耗玩法随机数，也不重新触发伤害。
  const phase=new THREE.Color();
  function wave(p,size,delay){
    blasts.push({...p,scale:size,seed:p.x*7+p.z*13+time,age:-delay});
    if(blasts.length>maxBlasts)blasts.shift();
  }
  function drawBlast(p){
    const {x,z,base,age:t,seed,scale=1}=p;
    // 贴地冲击波外沿卷起一圈尘土，先于火球消散。
    if(t<.64){
      const u=t/.64,r=scale*(.48+3.65*(1-(1-u)**3));
      for(let i=0;i<22;i++){
        const a=seed+i*Math.PI/11,s=scale*(.23+.22*hash(seed+i))*Math.sin(Math.PI*u);
        add(billows,x+r*Math.sin(a),base+.09+s*.34,z+r*Math.cos(a),
          s*1.95,s*.84,s*1.3,phase.setRGB(u,hash(a),1),a);
      }
    }
    // 两波错峰的火团。外圈横向炸开，内圈向上翻卷，逐渐冷却成烟。
    const n=[10,16,24,30][Graphics.fx];
    for(let i=0;i<n;i++){
      const k=seed+i,h=hash(k),high=i>=n*.56,age=t-h*.105-(high?.145:0);
      const life=(high?2.2:1.18)+.64*hash(k+31);
      if(age<=0 || age>=life)continue;
      const u=age/life,expand=1-Math.exp(-age*(high?5:10)),a=k*2.4+.48*u;
      const r=scale*(high?.24+h*1.14:.95+h*1.43)*expand;
      const y=base+scale*(.58+expand*(high?1.18+h*1.2:.12+h*.72)+age*(high?1.06:.54));
      const s=scale*(.67+.63*hash(k+71))*Math.min(1,age*5.7)*(1-u**2)*Math.min(1,(1-u)*3);
      phase.setRGB(age*(high?1.18:1.66)+h*.26,h,0);
      add(billows,x+r*Math.sin(a)+u*u*.75,y,z+r*Math.cos(a),
        s,s*(high?1.28:.94),s,phase,a,age*.75);
    }
    // 弧线火尾。沿同一条抛物线回溯，在路面高度截断。
    const reach=Math.sqrt(scale);
    if(t<1.38)for(let i=0;i<Math.min(16,Math.ceil(n*.66));i++){
      const a=seed+i*2.4,v=3.4+hash(a)*5.2,vy=3.2+hash(a+9)*7.7;
      for(let j=0;j<6;j++){
        const u=t-j*.027;
        if(u<=0)break;
        const y=.67+vy*u-8.5*u*u;
        if(y<0)continue;
        const r=reach*v*u,s=reach*(.088-.011*j)*(1-u/1.38);
        add(bright,x+r*Math.sin(a),base+reach*y,z+r*Math.cos(a),s,s,reach*(.035+v*.033),
          j===0?0xfffbd3:j<3?0xffbe37:0xff5515,a,0,-Math.atan2(vy-17*u,v));
      }
    }
  }
  function scar(p,kind,reading=null){
    p=relative(p);
    const debris=[];
    const base=(p.base||0);
    if(kind==='blast'){
      // 车祸爆炸路面焦黑弹坑痕迹：中心碳黑叠层 + 放射状烟熏条纹 + 边缘碎渣
      const s0=hash(p.x*13.7+p.z*7.3)*3.14;
      for(let i=0;i<3;i++){
        const a=s0+i*1.047,w=2.15+hash(i+p.x)*.65,d=1.65+hash(i+p.z)*.55;
        debris.push([p.x,base+.018+i*.003,p.z,w,.016,d,i===0?0x141316:i===1?0x1f1c20:0x2a2526,a,0]);
      }
      for(let i=0;i<6;i++){
        const a=s0+i*1.047+hash(i*5+p.x)*.35;
        const rad=1.15+hash(i+p.z)*.95,len=.95+hash(i*3+p.x)*.85,wid=.28+hash(i*7+p.z)*.24;
        debris.push([p.x+Math.cos(a)*rad,base+.016,p.z+Math.sin(a)*rad,
          len,.012,wid,i%2?0x1d1b1e:0x322b29,a,0]);
      }
      for(let i=0;i<8;i++){
        const a=i*2.4+p.x,rad=1.25+hash(i+p.z)*1.55,s=.08+hash(i+p.x)*.16;
        debris.push([p.x+Math.cos(a)*rad,base+.042,p.z+Math.sin(a)*rad,
          s,.045,s*.75,(i%3?colors.metal:colors.stone)[i%4],a,.12]);
      }
    }else if(kind==='floorHole'){
      // 室内 2F+ 炸穿楼板的黑洞与周边碎混凝土缘口
      const rad=p.r||1.6;
      for(let i=0;i<3;i++){
        const a=i*1.05;
        debris.push([p.x,base+.024+i*.002,p.z,rad*1.75,.018,rad*1.55,0x0b0c10,a,0]);
      }
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5+hash(p.x+i)*.3;
        const rr=rad*(.82+hash(i+p.z)*.24);
        debris.push([p.x+Math.cos(a)*rr,base+.065,p.z+Math.sin(a)*rr,.42,.11,.28,i%2?0x7d7a74:0x4f4d4a,a,.22]);
      }
    }else if(reading){
      // 留痕仍占一条记录，六枚落木片与抛落木屑合批，避免稍后露出通用金属方块。
      const yaw=reading.rot||0,f=Math.cos(yaw),s=Math.sin(yaw);
      const source=ReadingRoomModels.loose('splinter');
      for(let i=0;i<6;i++){
        const u=(hash(i+p.x)-.5)*.65,w=-.144+hash(i+p.z)*.58;
        debris.push({x:p.x+u*f+w*s,z:p.z-u*s+w*f,sx:.52+hash(i+w)*.75,
          sy:.7,sz:.76,yaw:yaw+i*2.4,source,cover:'splinter'});
      }
    }else{
      for(let i=0;i<6;i++){
        const a=i*2.4+p.x,rad=.08+hash(i+p.z)*.49,s=.068+hash(i+p.x)*.125;
        debris.push([p.x+Math.cos(a)*rad,base+.035,p.z+Math.sin(a)*rad,
          s,.034,s*.72,(colors[kind]||colors.stone)[i%4],a,.1]);
      }
    }
    const mark={...p,scope:p.scope??layer(),debris,readingFloor:reading?(reading.baseY??base):null};
    marks.push(mark);
    if(marks.length>160)marks.shift();
    return ()=>{
      const i=marks.indexOf(mark);
      if(i>=0)marks.splice(i,1);
    };
  }
  function collapse(b,{x,z,point:offset},scatter){
    FINISH3.shock(x,.32,z,Math.max(7.5,Math.hypot(b.w||8,b.d||8)*.82),3.2);
    // 外立面从原楼层高度逐批坠下，落地后弹跳衰减。
    const nPanels=Math.min(88,Math.floor(2*(b.w+b.d)*1.55));
    for(let i=0;i<nPanels;i++){
      const side=i%4,k=hash(x+z+i*.56),glass=i%3===0;
      const nx=side===0?1:side===2?-1:0,nz=side===1?1:side===3?-1:0;
      const h=.9+hash(z+.5*i)*Math.min(9.5,Math.max(3,b.height*.45));
      const [rx,rz]=offset((nx||k-.5)*b.w*(nx?.45:.94),(nz||k-.5)*b.d*(nz?.45:.94));
      chips.push({scope:'street',x:rx,z:rz,base:0,y:h,a:i*.7,age:0,
        vx:nx*(.95+1.45*k),vz:nz*(.85+1.35*k),vy:hash(i+9)*1.65,
        s:.28+hash(i)*.48,glass,shard:glass,spark:false,bounces:0,life:3.2+.95*k,
        color:colors[glass?'glass':'stone'][i%4]});
    }
    for(let k=0;k<12;k++){
      const p={x:x+b.w*(hash(k)-.5)*1.04,z:z+b.d*(hash(k+37)-.5)*1.04,
        y:.32,scope:'street',base:0};
      plume(p,'dust',2.75,2.85);scatter(p,'stone',14,1.68);
    }
  }
  function* wreckMeshes(){
    for(const batch of wreckBatches.values())for(const pair of batch.pairs){
      yield pair.paint;yield pair.trim;
    }
  }
  // Retain the vehicle silhouette independently of the live traffic batch.
  // Additional batches grow only when many wrecks of one type are visible.
  function wreckGeometry(w){
    const kind=w.kind;
    const model=w.model||vehicleModel(kind);
    const key=model?.worksKey||(model?.paintMesh||RoadFleet.fleet[kind]?kind:kind==='flatbed'?'truck':'sedan');
    let batch=wreckBatches.get(key);
    if(!batch){
      const source=model?.paintMesh?model:RoadModels.carGeometry(key,RoadFleet.fleet[key].len,RoadFleet.fleet[key].wid,true);
      const {len,wid}=source;
      // 形状与接地点只从近景外壳求一次。低档残骸复用车流的对应轮廓和同一车架。
      const bands=(source.bands||[source]).map((g,i)=>{
        const paint=crushed(g.paintMesh?.geometry||g.paint,len,wid);
        const trim=crushed(g.trimMesh?.geometry||g.trim,len,wid);
        const display=i===2||!source.wheel?trim:burntRims(trim,source.wheel,wid,i===1);
        // 残留轮圈也会先碰到坑沿或斜板，支撑点与碰撞截面取自完整的近景模型。
        return {pixels:g.pixels||0,paint,trim:display,frame:i?null:{paint,trim:display,len,wid},pairs:[],count:0};
      });
      batch={key,geo:bands[0].frame,pairs:[],bands};
      wreckBatches.set(key,batch);
    }
    return batch;
  }
  function burntRims(trim,wheel,wid,coarse){
    const parts=[],{axles,tire,R,track}=wheel;
    for(const s of [-1,1])for(const [i,z] of axles.entries()){
      const r=R*(i===axles.length-1?.668:.789),h=r+wid*.111;
      const tilt=Math.PI*.5+s*(i===0?.132:-.218);
      const hub=(radius,w,c,offset=0)=>RIG.addPart(parts,RIG.cylG(radius,radius,w,coarse?7:11),c,
        s*(track+offset),h,z,0,.14*s,tilt);
      hub(r,tire*.89,'#333135');
      hub(r*.72,tire*.96,'#a59b8f');
      if(!coarse){
        hub(r*.58,tire*.083,'#4d4845',tire*.472);
        hub(r*.235,tire*.112,'#b3a799',tire*.49);
      }
    }
    RIG.addPart(parts,trim,'#ffffff');
    return RIG.bake(parts);
  }
  function crushed(source,len,wid){
    const g=source.clone(),p=g.attributes.position,c=g.attributes.color;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const end=Math.max(0,Math.min(1,z/len*3-.56));
      const side=Math.max(0,Math.min(1,.63+x/wid));
      const bend=end*end*(.38+.62*side);
      const fold=Math.sin(z*13+x*2.7);
      const crush=Math.max(0,Math.min(1,(y-.47)*1.64));
      const dent=crush*(.24+.76*side)*Math.exp(-((z/len-.14)**2)*22);
      p.setXYZ(i,x-.134*bend-.085*dent,
        y+(fold*.081+.036)*bend-.269*dent,z-bend*(.27+.032*fold));
      if(c){
        const heat=Math.min(1,bend+.63*dent);
        const stain=.5+.5*Math.sin(z*8.7+x*3.8+y*12.2+1.16*Math.cos(y*5.1-z*3.8));
        const shade=(.74+.26*stain)*(1-.77*heat);
        const edge=heat*(.13+.47*Math.max(0,fold)*stain);
        c.setXYZ(i,c.getX(i)*shade+edge,c.getY(i)*shade+.33*edge,c.getZ(i)*shade+.11*edge);
      }
    }
    g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    return g;
  }
  function wreckBatch(w,p,camera){
    const batch=w.batch,key=batch.key,{bands}=batch;
    const band=bands.length===1||!camera?.isCamera?bands[0]:bands[ModelProjection.level(bands,camera,p.x,p.y+.57,p.z,w.len*.5)];
    const n=Math.floor(band.count++/batchSize);
    if(!band.pairs[n]){
      if(!wreckMaterial){
        wreckMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.32});
        SURFACE3.apply(wreckMaterial,'metal',true);
      }
      const make=part=>{
        const m=new THREE.InstancedMesh(band[part],wreckMaterial,batchSize);
        m.name='wreck:cars-'+key+'-'+part+'-'+n+(band===bands[0]?'':'-lod'+bands.indexOf(band));m.count=0;m.frustumCulled=false;
        m.castShadow=true;m.receiveShadow=true;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        opaque.parent.add(m);
        return m;
      };
      const pair={paint:make('paint'),trim:make('trim')};
      band.pairs.push(pair);
      batch.pairs.push(pair);
    }
    return band.pairs[n];
  }
  function prepareWreck(w){
    let tint;
    if(Array.isArray(w.tint))tint=new THREE.Color().setRGB(...w.tint);
    else if(w.tint?.isColor)tint=w.tint.clone();
    else{
      tint=new THREE.Color(w.color??w.body?.color??0x6f7b86);
      if(THREE.ColorManagement.legacyMode)tint.convertSRGBToLinear();
    }
    w.batch=wreckGeometry(w);
    w._baseTint=tint;
    const {geo}=w.batch;
    return {geometry:geo,...chassisFootprint(geo,true)};
  }
  function drawCarWrecks(visible,px,pz,range){
    if(!opaque.parent)return;
    const camera=typeof Tide!=='undefined'&&Tide.inspectionCamera||R3.camera;
    for(const batch of wreckBatches.values())for(const band of batch.bands)band.count=0;
    for(const m of wreckMeshes())m.count=0;
    for(const w of carWrecks){
      const {tow,rest,chassis}=w.body||w;
      const p=tow||rest;
      if(!visible(w.scope) || Math.abs(px-p.x)>=range || Math.abs(pz-p.z)>=range)continue;
      const {paint:wreckPaint,trim:wreckTrim}=wreckBatch(w,p,camera);
      if(w.exploded){
        const bt=w._baseTint;
        col.setRGB(.109+.102*bt.r,.082+.097*bt.g,.068+.088*bt.b);
      }
      else{
        const shade=w.burning>0?.50:.72;
        const bt=w._baseTint;
        col.setRGB(bt.r*shade,bt.g*shade,bt.b*shade);
      }
      rot.setFromEuler(euler.set(-p.slope,p.yaw,p.roll,'YXZ'));
      mat.compose(pos.set(p.x,p.y,p.z),rot,size.set(chassis.sx,chassis.sy,chassis.sz));
      const idx=wreckPaint.count++;
      wreckPaint.setMatrixAt(idx,mat);
      wreckPaint.setColorAt(idx,col);
      wreckTrim.count++;
      wreckTrim.setMatrixAt(idx,mat);
      if(w.exploded)col.setRGB(.23,.22,.21);
      else col.setRGB(.58,.56,.54);
      wreckTrim.setColorAt(idx,col);
    }
    for(const m of wreckMeshes()){
      m.visible=m.count>0;
      if(m.visible){
        m.instanceMatrix.needsUpdate=true;
        m.instanceColor.needsUpdate=true;
      }
    }
  }
  // 撤退和超距回收不产生残骸。仅复用已失效坦克的外观，不再登记追兵或碰撞。
  // 一件倒伏物只烘焙一次。街景合批已移除原件，仍可从该物体自己的撤销片段
  // 取回灯罩、信号灯、支臂和树枝。光晕、地面光斑和实例矩阵不当作三角形。
  const fallingBodies=new Map();
  let fallenFinish;
  function fallenModel(f){
    const o=f.source;
    if(!o)return null;
    const b=o.box;
    const props=o.family==='props',yard=!!o.workSlices&&!o.workPaint;
    const tree=f.kind==='tree';
    const x=props?o.x:b?(b.x0+b.x1)*.5:f.x,z=props?o.z:b?(b.z0+b.z1)*.5:f.z;
    const yaw=props?o.rot||0:yard?b.z1-b.z0>b.x1-b.x0?Math.PI/2:0:o.yaw??f.yaw;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const ground=o.gy??b?.y0??f.base;
    const position=[],color=[];
    function vertex(src,i,rgb,j){
      const u=src[i]-x,v=src[i+2]-z;
      position.push(u*c-v*s,src[i+1]-ground,u*s+v*c);
      color.push(rgb[j]*.84,rgb[j+1]*.84,rgb[j+2]*.84);
    }
    if(props||o.family==='park'){
      for(const p of o.fragments||[]){
        if(!p.orig||p.attr.itemSize!==3||p.orig.length%9||p.color?.itemSize!==3)continue;
        for(let i=0;i<p.orig.length;i+=3)vertex(p.orig,i,p.color.array,p.first+i);
      }
    }else if(yard)for(const {g,first,end} of o.workSlices){
      const slice=o.fragments.find(p=>p.attr===g.attributes.position&&p.first<=first&&p.end>=end);
      if(!slice?.orig)continue;
      for(const k of g.index.array){
        const j=k*3;
        if(j>=first&&j<end)vertex(slice.orig,j-slice.first,g.attributes.color.array,j);
      }
    }
    let geo=o.poleShape;
    if(position.length){
      geo=MeshKit.geometry({position,color,box:true});
      geo.computeVertexNormals();
    }else if(tree){
      // 动态行道树和海堤实例不持有非索引顶点，复用植被库和锥形树干。
      const parts=[],leaf=['#426944','#67954a','#709450','#4e7843'];
      RIG.addPart(parts,RIG.cylG(.071,.142,2.88,8),'#734a31',0,1.44,0);
      for(let i=0;i<4;i++){
        const a=i*2.451;
        RIG.addPart(parts,leafyCrown(i%2),leaf[i],.532*Math.sin(a),3.024+i*.31,.45*Math.cos(a),0,a,0,.86,.873,.875);
      }
      geo=RIG.bake(parts);
    }
    if(!geo)return null;
    if(!geo.boundingBox)geo.computeBoundingBox();
    const max=geo.boundingBox.max;
    const scale=tree?f.len/Math.max(1.2,max.y):1;
    fallenFinish??=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.71}),'mixedProp',true);
    const mesh=new THREE.Mesh(geo,fallenFinish);
    mesh.name='wreck:fallen-'+f.kind;mesh.receiveShadow=true;
    opaque.parent.add(mesh);
    return {mesh,x,z,ground,yaw,scale,depth:Math.max(.046,max.z),recycled:!!o.poleShape};
  }
  function disposeFallen(f,r){
    if(r){
      r.mesh.removeFromParent();
      if(!r.recycled)r.mesh.geometry.dispose();
    }
    fallingBodies.delete(f);
  }
  function showFallen(f,u,pitch,fade){
    if(!fallingBodies.has(f))fallingBodies.set(f,fallenModel(f));
    const r=fallingBodies.get(f);
    if(!r)return false;
    const turn=Math.atan2(Math.sin(f.yaw-r.yaw),Math.cos(f.yaw-r.yaw));
    const down=Math.sin(pitch);
    const thick=f.kind==='tree'?.49:f.source.type==='gantry'?1.28:.269;
    const squash=1-down*down*(1-Math.min(1,thick/(r.depth*r.scale)));
    const mesh=r.mesh;
    mesh.scale.set(r.scale*fade,r.scale*fade,r.scale*fade*squash);
    const depth=r.depth*mesh.scale.z,foot=f.source.type==='gantry'?depth:Math.min(f.rad,depth);
    const tilt=Math.atan2(depth-foot,Math.max(.2,f.len*.726*fade));
    mesh.rotation.set(pitch-tilt*down,r.yaw+turn*u*u*(3-2*u),0,'YXZ');
    mesh.position.set(r.x,r.ground+.011+foot*down,r.z);
    mesh.visible=true;return true;
  }
  const disabled=[];
  function disabledTank(unit,base){
    const frame=disabled.length<3?TankParts.wreck():disabled.shift();
    frame.position.set(unit.x/TILE,base,unit.y/TILE);
    frame.rotation.y=Math.PI/2-(unit.ang||0);
    frame.visible=layer()==='street';
    if(!frame.parent)R3.add(frame);
    disabled.push(frame);
  }
  function update(dt,view,pools,wind,street,cementZones=[]){
    if(!opaque)return;
    const scope=layer(),px=view?.x??rat.x/TILE,pz=view?.z??rat.y/TILE;
    const camera=typeof Tide!=='undefined'&&Tide.inspectionCamera||R3.camera;
    const visible=key=>key===scope||street&&key==='street';
    RubbleView.draw(view||street,camera,(camera?.far||340)*(view?1.4:1.05)+64,opaque,add);
    const range=view?128:58;
    if(carWrecks.length||wreckBatches.size)drawCarWrecks(visible,px,pz,range);
    const near=p=>Math.abs(px-p.x)<range && Math.abs(p.z-pz)<range;
    const nearby=p=>p.doors?p.car.active&&p.car.bus.doors===p.doors&&near(p.car):near(p.car?.position||p);
    for(const [f,entry] of fallingBodies){
      if(!fallen.includes(f))disposeFallen(f,entry);
      else if(entry)entry.mesh.visible=false;
    }
    GearBreak.update(dt,visible,px,pz);
    for(const frame of disabled)frame.visible=street&&near(frame.position);
    cement.count=0;
    for(const p of cementZones)if(visible(p.scope)&&near(p)){
      const u=Math.min(1,(p.maxLife-p.life)/1.2),seed=hash(p.x*11.3+p.z*9.7);
      const r=p.r*(1-.84*(1-u)**3)*Math.min(1,p.life/.75);
      const y=p.scope==='street'&&RoadCuts.sites.length?RoadCuts.height(p.x,p.z,p.base):p.base;
      add(cement,p.x,y+.004+seed*.003,p.z,r,1,r,0xffffff,seed*6.28);
    }
    oil.count=0;
    for(const p of pools){
      if(visible(p.scope) && near(p))drawOil(p);
    }
    for(const m of readingBatches.values()){m.count=0;m.visible=false;}
    if(!cement.count&&!oil.count&&!chips.length&&!clouds.length&&!marks.length&&!blasts.length&&!fallen.length){
      opaque.visible=oil.visible=cement.visible=bright.visible=billows.visible=haze.visible=glass.visible=drops.visible=false;return;
    }
    time+=dt;
    opaque.count=bright.count=billows.count=haze.count=glass.count=drops.count=0;
    for(let i=blasts.length-1;i>=0;i--){
      const p=blasts[i];
      p.age+=dt;
      if(p.age>=3.1)blasts.splice(i,1);
      else if(p.age>=0 && visible(p.scope) && near(p))drawBlast(p);
    }
    for(let i=chips.length-1;i>=0;i--){
      const c=chips[i];
      c.age+=dt;
      if(c.age>c.life){chips.splice(i,1);continue;}
      c.vy-=12.7*dt;c.x+=c.vx*dt;c.z+=c.vz*dt;c.y+=c.vy*dt;
      const road=c.scope==='street'&&!c.car&&RoadCuts.sites.length;
      const ground=(road?RoadCuts.height(c.x,c.z,c.base):c.base)+.029;
      if(c.y<ground && c.vy<0){
        c.y=ground;c.vy=c.bounces++<2?-c.vy*.36:0;
        c.vx*=.56;c.vz*=.56;
      }
      if(!visible(c.scope) || !nearby(c))continue;
      if(c.car)cabinPoint(c.car,c.x,c.y,c.z);
      else ride.set(c.x,c.y,c.z);
      const s=c.s*Math.min(1,(c.life-c.age)*5),a=c.a+Math.min(.86,c.age)*6;
      if(c.cover){drawReading(c);continue;}
      add(c.spark?bright:c.glass?glass:opaque,ride.x,ride.y,ride.z,s*(c.shard?1.9:1.28),s*(c.shard||c.spark?.18:.6),
        s*(c.spark?.28:.71),c.color,a,c.bounces>1?.08:a*1.4);
    }
    for(let i=clouds.length-1;i>=0;i--){
      const p=clouds[i];
      p.age+=dt;
      if(p.age>=p.duration){clouds.splice(i,1);continue;}
      if(!visible(p.scope)||!near(p))continue;
      const wreck=p.kind==='wreck',fire=wreck||p.kind==='fire',water=p.kind==='water',s=p.scale;
      const t=p.age/p.duration;
      const dx=p.scope==='street'?.098*(wind?.x||0):.06,dz=p.scope==='street'?.098*(wind?.y||0):0;
      const budget=[5,7,11,14][Graphics.fx];
      const distance=camera?Math.hypot(camera.position.x-p.x,camera.position.z-p.z,camera.position.y-p.y):0;
      // 连锁倒楼同时扬起多团粉尘。远处和大面积重叠时减少内层卷烟，保留破口的风向和时序。
      const thin=!water&&!fire&&clouds.length>16;
      const count=water||distance<10?budget:
        Math.min(budget,distance>43?thin?3:5:distance>24?thin?5:8:thin?8:budget);
      for(let j=0;j<count;j++){
        const a=j*2.4+hash(p.x+p.z)*6.28;
        const f=(p.age*(water?2.05:wreck?.54:fire?.82:.58)+j/count)%1;
        if(water){
          const seed=hash(j+p.z),height=(.47+.69*seed)*s;
          const d=(.031+f*(.49+.36*hash(j+p.x)))*s;
          const w=(.033+.026*seed)*s*Math.min(1,(p.duration-p.age)*2.2);
          const stretch=1+.93*Math.abs(1-2*f);
          add(drops,p.x+d*Math.sin(a),p.y+4*f*(1-f)*height,p.z+d*Math.cos(a),
            w,w*stretch,w,colors.water[j%4],a,0,Math.atan2(.28,1-2*f));
          continue;
        }
        // 尘埃从破口向外卷；残骸先有短火舌，冷却后只留下随风飘散的烟。
        const u=fire?f:Math.min(1,t*(.8+hash(j)*.65));
        const d=(fire?.22+.23*u:.12+1.1*u)*s;
        const w=(fire?.24+.39*u:.21+.42*u)*s*Math.min(1,(1-t)*3.4)*(fire?Math.sin(Math.PI*f)**.56:1);
        const y=p.y+(fire?u*(wreck?2.92:1.83):u*.79)*s;
        const h=fire?u*2.26+(wreck?Math.max(0,t-.24)*7:t*.65):t;
        add(haze,p.x+d*Math.sin(a)+dx*u*u,y,p.z+d*Math.cos(a)+dz*u*u,w,w*(fire?1.55:.8),w,
          phase.setRGB(h,hash(a),fire?0:1),a,.32*u);
      }
    }
    for(const m of marks)if(visible(m.scope) && nearby(m)){
      if(m.readingFloor!=null){
        for(const c of m.debris)
          add(readingBatch(c),c.x,m.readingFloor+.007*c.sy+.002,c.z,c.sx,c.sy,c.sz,0xffffff,c.yaw);
      }else if(!m.car)for(const part of m.debris){
        if(m.scope==='street'&&RoadCuts.sites.length){
          const [x,y,z,w,h,d,c,a,r]=part;
          add(opaque,x,RoadCuts.height(x,z,y-.035)+.035,z,w,h,d,c,a,r);
        }else add(opaque,...part);
      }
      else for(const [x,y,z,w,h,d,c,a,r] of m.debris){
        cabinPoint(m.car,x,y,z);
        add(opaque,ride.x,ride.y,ride.z,w,h,d,c,a+(m.car.bus?m.car.roadPose.yaw:m.car.rotation.y),r);
      }
    }
    for(let i=fallen.length-1;i>=Math.max(0,fallen.length-Toppling.limit);i--){
      const f=fallen[i];
      const totalLife=f.duration+f.stay;
      const u=Math.min(1,f.age/f.duration);
      const pitch=(Math.PI/2)*(u*u);
      if(!visible(f.scope) || !near(f))continue;
      const fade=f.age>totalLife-2?Math.max(0,(totalLife-f.age)/2):1;
      if(fade<=.02||showFallen(f,u,pitch,fade))continue;
      const sp=Math.sin(pitch),cp=Math.cos(pitch);
      const halfL=f.len*.5;
      const cx=f.x+f.dx*sp*halfL,cy=f.base+f.rad+cp*halfL,cz=f.z+f.dz*sp*halfL;
      const r=f.rad*2*fade;
      add(opaque,cx,cy,cz,r,f.len*fade,r,f.color,f.yaw,0,pitch);
      if(f.topW>0 && f.topH>0 && f.topD>0){
        const tipFrac=f.kind==='towerCrane'?.92:.88;
        const tx=f.x+f.dx*sp*(f.len*tipFrac),ty=f.base+f.rad+cp*(f.len*tipFrac),tz=f.z+f.dz*sp*(f.len*tipFrac);
        add(opaque,tx,ty,tz,f.topW*fade,f.topH*fade,f.topD*fade,f.topColor,f.yaw,0,pitch);
        if(f.kind==='towerCrane'){
          // 塔吊倒伏后的横臂与配重块
          const jx=tx+f.dx*sp*3.6,jy=ty+cp*3.6,jz=tz+f.dz*sp*3.6;
          add(opaque,jx,jy,jz,1.1*fade,1.1*fade,f.topD*.85*fade,0xf5ae29,f.yaw+Math.PI/2,0,pitch*.4);
        }
      }
    }
    for(const m of [opaque,oil,cement,bright,billows,haze,glass,drops,...readingBatches.values()]){
      m.visible=m.count>0;
      if(m.visible){
        m.instanceMatrix.needsUpdate=true;
        m.instanceColor.needsUpdate=true;
      }
    }
  }
  function reset(){
    GearBreak.reset();
    for(const [f,entry] of fallingBodies)disposeFallen(f,entry);
    for(const frame of disabled)frame.removeFromParent();
    disabled.length=0;
    chips.length=clouds.length=marks.length=blasts.length=0;time=0;
    if(opaque)for(const m of [opaque,oil,cement,bright,billows,haze,glass,drops,...readingBatches.values(),...wreckMeshes()])if(m){m.count=0;m.visible=false;}
  }
  return {build,disabledTank,scatter,plume,wave,scar,collapse,prepareWreck,update,reset};
}
