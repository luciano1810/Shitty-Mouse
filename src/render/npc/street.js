function streetPeople(S, inView, streetActors, clock, inHall, contact) {
  const {MAX_PETS, PED_CAPACITY, WARM_PED_SLOTS} = StreetCapacity;
  const {PI, TAU, _useNativeTrs, boxGeo, bumpTrs, cylGeo, lieTrs, mergeGeos, paintGeo, setTrs, sphereGeo, trsBuf, zeroTrs} = StreetMesh;
  const {clamp, dist2, lerp} = CityMath;
  const {Y_AXIS, X_AXIS, Z_AXIS, _qYaw, _qSwing, _qTmp, _v, _sv, _m} = StreetMesh.matrices();
  const _qHead=new THREE.Quaternion();
  function pick(arr, rng){
    if (!arr || !arr.length) return null;
    return arr[(rng() * arr.length) | 0];
  }
  /* =========================================================
     2. 低多边形行人（各部件共用实例化；腿/臂几何以关节为原点）
     ========================================================= */
  function buildPedGeos(){
    const WHITE = 0xffffff;
    const form=(axis,rows,n,p,c=WHITE)=>paintGeo(FORM3.loft(axis,rows,n,p).toNonIndexed(),c);
    const torsoParts=[
      form('y',[[.812,.161,.103],[.89,.176,.114],[1.019,.158,.104],[1.21,.188,.121],
        [1.317,.204,.114],[1.372,.176,.099],[1.415,.084,.071]],10,.66),
      cylGeo(.051,.103,9,WHITE,0,1.428,0,false)
    ];
    const thigh=form('y',[[-.5,.403,.428],[-.29,.44,.454],[.21,.515,.527],[.5,.518,.52]],8,.83);
    const legParts=[
      form('y',[[-.753,.052,.06],[-.695,.055,.064],[-.66,.05,.058,0,.008],[-.413,.055,.065,0,.019],
        [-.22,.062,.071,0,.016],[.018,.061,.069]],8,.82),
      form('z',[[-.086,.043,.051,0,-.778],[-.053,.06,.081,0,-.747],
        [.023,.058,.076,0,-.754],[.088,.06,.047,0,-.784],[.135,.061,.041,0,-.798],
        [.174,.037,.028,0,-.802]],8,.71,0x686260),
      form('z',[[-.088,.046,.021,0,-.827],[-.052,.063,.022,0,-.832],[.093,.063,.022,0,-.832],
        [.153,.06,.021,0,-.826],[.177,.034,.016,0,-.819]],8,.54,0x393637)
    ];
    const armParts=[
      form('y',[[-.559,.036,.039,0,-.066],[-.417,.042,.044,0,-.032],
        [-.28,.046,.049],[-.149,.05,.054],[-.011,.061,.066],[.044,.043,.048]],8,.91),
      form('y',[[-.641,.019,.016,0,-.081],[-.612,.036,.021,0,-.072],
        [-.578,.039,.026,0,-.066],[-.55,.029,.027,0,-.062]],8,.86)
    ];
    const head=mergeGeos([
      form('y',[[1.434,.048,.068,0,-.019],[1.465,.078,.087,0,-.013],
        [1.511,.093,.096,0,-.006],[1.56,.102,.106],[1.603,.098,.098],
        [1.645,.069,.076],[1.67,.025,.039]],10,.87),
      sphereGeo(.008,6,4,0x271e1a,-.037,1.558,.099),
      sphereGeo(.008,6,4,0x271e1a,.037,1.558,.099),
      form('y',[[1.518,.012,.011,0,-.104],[1.53,.014,.013,0,-.109],
        [1.566,.007,.008,0,-.101]],7,1),
      form('y',[[1.49,.013,.004,0,-.099],[1.495,.022,.005,0,-.099],
        [1.498,.012,.004,0,-.099]],6,1,0x995755)
    ]);
    const scalp=FORM3.loft('y',[[1.571,.104,.105,0,.006],[1.617,.109,.111],
      [1.652,.087,.094],[1.676,.04,.049]],12,.9);
    const hairPos=scalp.attributes.position;
    for(let i=0;i<hairPos.count;i++){
      if(hairPos.getY(i)<1.58){
        const front=hairPos.getZ(i)/.11;
        hairPos.setY(i,1.558+.045*front-.03*Math.max(0,-front)+.085*hairPos.getX(i));
      }
    }
    scalp.computeVertexNormals();
    const hair=paintGeo(scalp.toNonIndexed(),WHITE);
    const hatParts = [];
    (function(){
      let g = new THREE.SphereGeometry(0.142, 8, 4, 0, TAU, 0, PI * 0.5);
      g.translate(0, 1.636, 0);
      g = g.toNonIndexed();
      hatParts.push(paintGeo(g, WHITE));
    })();
    hatParts.push(cylGeo(0.188, 0.022, 10, 0xd8d8d8, 0, 1.636, 0, false));
    /* 宠物狗：全部顶点色，不参与实例换色 */
    const dogParts=[
      RIG.trunk([[-.238,.033,.052,0,.314],[-.196,.095,.107,0,.318],
        [-.092,.084,.093,0,.342],[-.036,.088,.104,0,.325],[.105,.103,.123,0,.321],
        [.164,.098,.121,0,.36],[.21,.066,.088,0,.407]],14,1,(i,x,y)=>{
          const k=1-.42*Math.max(0,y)+.51*Math.max(0,-y);
          return [.29*k,.128*k,.059*k];
        }).toNonIndexed(),
      form('z',[[.153,.045,.048,0,.442],[.209,.089,.089,0,.464],
        [.267,.081,.073,0,.466],[.312,.047,.039,0,.43],[.372,.033,.03,0,.429]],10,1,0x69391c),
      form('z',[[.25,.041,.024,0,.409],[.316,.045,.019,0,.4],
        [.363,.031,.014,0,.403]],10,1,0x855739),
      form('z',[[.344,.018,.014,0,.441],[.368,.031,.022,0,.445],
        [.385,.024,.015,0,.445]],10,.8,0x110c0a),
      cylGeo(.099,.031,12,0x952319,0,.396,.163,false),
      paintGeo(FORM3.tube([new THREE.Vector3(0,.36,-.199),new THREE.Vector3(.017,.402,-.295),
        new THREE.Vector3(.029,.486,-.345),new THREE.Vector3(.02,.53,-.304)],[.025,.023,.019,.006],7).toNonIndexed(),0x381908)
    ];
    for(const s of [-1,1]){
      dogParts.push(sphereGeo(.013,8,5,0x0c0806,s*.049,.483,.296));
      dogParts.push(sphereGeo(.0034,5,4,0xe2d4bc,s*.047,.488,.307));
      dogParts.push(sphereGeo(.005,6,4,0x030203,s*.013,.447,.384));
      dogParts.push(paintGeo(FORM3.tube([new THREE.Vector3(s*.042,.41,.305),new THREE.Vector3(s*.037,.406,.336),
        new THREE.Vector3(s*.024,.409,.37)],[.002,.003,.0018],5).toNonIndexed(),0x190c0b));
      dogParts.push(form('y',[[.39,.011,.026,s*.089,-.215],[.46,.024,.047,s*.083,-.209],
        [.523,.023,.043,s*.062,-.221]],8,.94,0x28140c));
      for(const f of [-1,1]){
        const z=f*.15;
        dogParts.push(form('y',[[.021,.02,.024,s*.062,-z],[.068,.016,.019,s*.062,-z+.009],
          [.112,.022,.023,s*.067,-z+(f<0?.038:.016)],[.174,.024,.028,s*.069,-z+.016],
          [.237,.036,.045,s*.065,-z+(f<0?-.025:.018)],[.307,.041,.058,s*.062,-z]],10,1,0x482314));
        dogParts.push(form('z',[[z-.022,.017,.016,s*.062,.026],[z+.005,.026,.021,s*.062,.023],
          [z+.037,.029,.017,s*.062,.019],[z+.052,.021,.012,s*.062,.014]],8,.8,0x6c3920));
      }
    }
    const dog=mergeGeos(dogParts);
    const ucone=FORM3.loft('y',[[1.929,.484,.484],[1.97,.454,.454],[2.052,.334,.334],
      [2.106,.139,.139],[2.132,.017,.017]],16).toNonIndexed();
    const umbrella = mergeGeos([
      paintGeo(ucone, 0xffffff),
      cylGeo(0.012, 0.60, 4, 0x2a2c30, 0, 1.72, 0, false),
      cylGeo(0.018, 0.04, 4, 0x2a2c30, 0.14, 1.76, 0, true)
    ]);
    /* 公园长椅：木条 + 铸铁腿，顶点色合并后 1 个 draw call */
    // 座面、靠背、四条支脚及扶手的局部尺寸也供接触系统使用。
    const rails=[];
    function rail(w,h,d,color,x,y,z){rails.push({w,h,d,color,x,y,z});}
    for(let i=0;i<4;i++)rail(1.62,.048,.091,i%2?0x835d3c:0x795238,0,.458,-.139+i*.106);
    for(let i=0;i<3;i++)rail(1.62,.082,.042,0x805b40,0,.618+i*.102,-.195-i*.021);
    for(const side of [-.676,.676]){
      rail(.054,.46,.063,0x363a40,side,.23,.129);
      rail(.054,.835,.063,0x363a40,side,.4175,-.185);
      rail(.062,.057,.418,0x383a40,side,.408,.006);
      rail(.051,.226,.051,0x41454a,side,.554,.129);
      rail(.071,.045,.421,0x383a40,side,.666,.004);
      for(const z of [-.185,.129])rail(.1,.022,.098,0x252931,side,.011,z);
    }
    const bench=mergeGeos(rails.map(p=>paintGeo(FORM3.bevel(p.w,p.h,p.d,.009)
      .clone().translate(p.x,p.y,p.z).toNonIndexed(),p.color)));
    return {
      torso: mergeGeos(torsoParts),
      head: head,
      hair: hair,
      hat: mergeGeos(hatParts),
      thigh,bag:FORM3.bevel(1,1,1,.105).clone(),
      leg: mergeGeos(legParts),
      arm: mergeGeos(armParts),
      acc: boxGeo(1, 1, 1, WHITE, 0, 0, 0),
      band: boxGeo(1, 1, 1, WHITE, 0, 0, 0),
      phone: boxGeo(1, 1, 1, 0xd9fbff, 0, 0, 0),
      dog: dog,
      bench,benchParts:rails,
      umbrella: umbrella
    };
  }
  const SKIN_TONES = ['#d8ae8e', '#c8a184', '#b58a68', '#e0c0a4', '#9c7350', '#e6c8ac'];
  const HAIR_COLORS = ['#241d1a', '#3a2a22', '#5a4436', '#8a6a4a', '#1a1a1e', '#6a5a50'];
  const _crateCol = new THREE.Color(0x8a6a3a);
  const _umbCols = [new THREE.Color(0x2a4a6a), new THREE.Color(0x6a2a3a), new THREE.Color(0x2a5a4a), new THREE.Color(0x4a4a5a)];
  // 预热常用实例的颜色属性。保留原居民的色板和抽取顺序，后续车辆沿用同一随机序列。
  function primePedColors(rng){
    const shirts=['#6a7a5a','#8a6a5a','#5a6a8a','#7a5a6a','#8a8a6a'];
    const pants=['#3a465a','#333c48','#4a443a'];
    const hats=['#5a5a62','#7a4a4a','#4a5a6a'];
    const color=palette=>new THREE.Color(pick(palette,rng));
    for(let i=0;i<WARM_PED_SLOTS;i++){
      setPedColors({shirt:color(shirts),pants:color(pants),skin:color(SKIN_TONES),hair:color(HAIR_COLORS),
        accColor:rng()<.5?color(hats):new THREE.Color(0x3a3430)},i);
    }
  }
  function setPedColors(look,i){
    const m=S.meshes;
    m.pedTorso.setColorAt(i, look.shirt);
    m.pedHead.setColorAt(i, look.skin);
    m.pedHair.setColorAt(i, look.hair);
    m.pedThigh.setColorAt(i*2,look.pants);m.pedThigh.setColorAt(i*2+1,look.pants);
    m.pedLegs.setColorAt(i * 2, look.pants);
    m.pedLegs.setColorAt(i * 2 + 1, look.pants);
    m.pedArms.setColorAt(i * 2, look.shirt);
    m.pedArms.setColorAt(i * 2 + 1, look.shirt);
    m.pedAcc.setColorAt(i, look.accColor);
    S._pedColorDirty = true;
  }
  function buildPedMeshes(group){
    const geos = buildPedGeos();
    const lambert = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const lambertVC = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    SURFACE3.group({lambert,lambertVC},{lambert:'cloth',lambertVC:'plaster'},true);
    const basic = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: true });
    const partDefs = [
      ['pedTorso', geos.torso, PED_CAPACITY],
      ['pedHead', geos.head, PED_CAPACITY],
      ['pedHair', geos.hair, PED_CAPACITY],
      ['pedThigh',geos.thigh,PED_CAPACITY*2],
      ['pedLegs', geos.leg, PED_CAPACITY * 2],
      ['pedArms', geos.arm, PED_CAPACITY * 2],
      ['pedAcc', geos.acc, PED_CAPACITY]
    ];
    const parts = {};
    const meshes = {};
    for (let i = 0; i < partDefs.length; i++){
      const name = partDefs[i][0];
      const mat=name==='pedAcc'?basic:(name==='pedHead'||name==='pedLegs'?lambertVC:lambert);
      const mesh = new THREE.InstancedMesh(partDefs[i][1], mat, partDefs[i][2]);
      mesh.name = name;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      group.add(mesh);
      parts[name] = mesh;
      meshes[name] = mesh;
    }
    const hatMesh = new THREE.InstancedMesh(geos.hat, lambertVC, PED_CAPACITY);
    hatMesh.name = 'pedHat';
    hatMesh.frustumCulled = false;
    hatMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    hatMesh.count = 0;
    group.add(hatMesh);

    const bandMesh = new THREE.InstancedMesh(geos.band, basic, PED_CAPACITY);
    bandMesh.name = 'pedBand';
    bandMesh.frustumCulled = false;
    bandMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    bandMesh.count = 0;
    group.add(bandMesh);
    meshes.pedBand = bandMesh;
    meshes.pedHat = hatMesh;

    /* 手机屏：加色小面片，只在等待/排队时出现 */
    const phoneMat = new THREE.MeshBasicMaterial({
      color: 0xd9fbff, toneMapped: false, fog: true, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const phoneMesh = new THREE.InstancedMesh(geos.phone, phoneMat, PED_CAPACITY);
    phoneMesh.name = 'pedPhone';
    phoneMesh.frustumCulled = false;
    phoneMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    phoneMesh.count = 0;
    phoneMesh.renderOrder = 3;
    group.add(phoneMesh);
    meshes.pedPhone = phoneMesh;

    /* 宠物狗：顶点色，1 个 draw call */
    const dogMat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.91});
    SURFACE3.apply(dogMat,'fur',true);
    const dogMesh = new THREE.InstancedMesh(geos.dog, dogMat, MAX_PETS);
    dogMesh.name = 'pedDog';
    dogMesh.castShadow=dogMesh.receiveShadow=true;
    dogMesh.frustumCulled = false;
    dogMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    dogMesh.count = 0;
    group.add(dogMesh);
    meshes.pedDog = dogMesh;

    const umbMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const umbMesh = new THREE.InstancedMesh(geos.umbrella, umbMat, PED_CAPACITY);
    umbMesh.name = 'pedUmbrella';
    umbMesh.frustumCulled = false;
    umbMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    umbMesh.count = 0;
    group.add(umbMesh);
    meshes.pedUmbrella = umbMesh;

    meshes.pedParts = parts;
    meshes.pedGeo = geos;
    return meshes;
  }
  function peopleToDraw(){
    const list=S.drawList;
    list.length=0;
    if(!S.models)return list;
    const actors=streetActors();
    for(const kind of ['npcs','owners'])for(const n of actors[kind]){
      if(n.floor===1 || n.state==='sleep' || S.models[kind].get(n)?.group.visible)continue;
      const x=n.x/40,z=n.y/40;
      if(dist2(x,z,S.playerRef.x,S.playerRef.z)>160*160)continue;
      let y;
      if(n._clWhY!=null && Math.abs(x-n._clWhX)<.35 && Math.abs(z-n._clWhZ)<.35){
        y=n._clWhY;
      }else{
        y=S.city.walkHeightAt?.(x,z)||0;
        n._clWhX=x;n._clWhZ=z;n._clWhY=y;
      }
      if(S.viewValid && !inView(x,z,1.65,y+1))continue;
      if(list.length>=PED_CAPACITY)break;
      let p=S.proxies.get(n);
      if(!p){
        const l=n.look||{};
        const hat=l.hatKind==='helmet'?'helmet':(l.hatKind==='cap'||l.hatKind==='guardcap'?'cap':null);
        const acc=hat||(l.prop==='briefcase'?'briefcase':l.prop==='camera'?'camera':l.bag?'bag':null);
        p={active:true,id:n.seed||0,scale:l.scale||1,pose:'stand',idleSeed:n.bob||0,
          look:{shirt:new THREE.Color(l.shirt||0x95634e),pants:new THREE.Color(l.pants||0x394554),
            hair:new THREE.Color(l.hair||0x382d28),skin:new THREE.Color(l.skin||0xe1b28b),
            accColor:new THREE.Color(hat?(l.hatColor||l.hat||0xf2c94c):(l.bagColor||0x4a362e)),acc,
            band:l.top==='reflective'?'vest':null,bandColor:new THREE.Color(0xd8e030)}};
        S.proxies.set(n,p);
      }
      p.x=x;p.z=z;p.y=y+(n.prankLift||0)+(n.launched?.z||0);
      p.source=n;
      p.yaw=PI/2-(n.ang||0);p.phase=n.stepPhase||0;
      p.moving=(n.walkSpeed??Math.hypot(n.vx,n.vy))>8;
      p.swing=p.moving?Math.cos(p.phase-.19)*.39:0;p.bob=p.moving?.015*Math.sin(p.phase*2):0;
      p.seatMix=n.seatMix||0;p.pose=p.seatMix>.5?'sit':'stand';
      p.crate=!n.dropped && n.look?.prop==='crate';
      p.phone=n.activity==='phoneCheck';p.gesture=n.activity==='greet' || n.activity==='explain' || n.activity==='browse';
      p.lying=n.dead || n.state==='downed' || n.state==='slip' || n.state==='poopBuried' || n.state==='poopFaint';
      p.umbrella=n.umb>.35;
      setPedColors(p.look,list.length);
      list.push(p);
    }
    return list;
  }

  const farLeft={},farRight={};
  function writePeds(){
    const m = S.meshes;
    const peds = peopleToDraw();
    let bandCount = 0;
    let hatCount = 0;
    let phoneCount = 0;
    let dogCount = 0;
    let umbCount = 0;
    let sitting = 0;
    let maxVisSlot = 0;
    let tTorso = null, tHead = null, tHair = null, tThigh = null, tLegs = null, tArms = null;
    let tAcc = null, tShadow = null, tBand = null, tHat = null, tPhone = null, tDog = null, tUmb = null;
    if (_useNativeTrs){
      const pCap = Math.max(peds.length, WARM_PED_SLOTS);
      tTorso = trsBuf(m.pedTorso, pCap);
      tHead = trsBuf(m.pedHead, pCap);
      tHair = trsBuf(m.pedHair, pCap);
      tThigh = trsBuf(m.pedThigh, pCap * 2);
      tLegs = trsBuf(m.pedLegs, pCap * 2);
      tArms = trsBuf(m.pedArms, pCap * 2);
      tAcc = trsBuf(m.pedAcc, pCap);
      tShadow = trsBuf(m.pedShadow, pCap);
      tBand = trsBuf(m.pedBand, pCap);
      tHat = trsBuf(m.pedHat, pCap);
      tPhone = trsBuf(m.pedPhone, pCap);
      tDog = trsBuf(m.pedDog, MAX_PETS);
      tUmb = trsBuf(m.pedUmbrella, pCap);
    }

    // 宠物狗跟随带狗的真实 G.npcs（近景骨骼与远景简模统一渲染）。
    {
      const actors = streetActors();
      for (const n of actors.npcs){
        if (dogCount >= MAX_PETS) break;
        if (!n.pet || n.dead || n.floor === 1) continue;
        const px = n.x / 40, pz = n.y / 40;
        if (dist2(px, pz, S.playerRef.x, S.playerRef.z) > 120 * 120) continue;
        const py = S.city.walkHeightAt?.(px, pz) || 0;
        if (S.viewValid && !inView(px, pz, 2.4, py + 0.6)) continue;
        const s = n.look?.scale || 1;
        let yaw = PI / 2 - (n.ang || 0);
        const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
        const ds = 0.78 * (0.85 + s * 0.15);
        let bx = px - sinY * 0.62 * s + cosY * 0.30 * s;
        let bz = pz - cosY * 0.62 * s - sinY * 0.30 * s;
        let hop = Math.abs(Math.sin((n.stepPhase || 0) * 1.4)) * 0.02;
        if (n.dogReact && n.dogReact.until > clock()){
          const rdx = n.dogReact.x / 40 - bx, rdz = n.dogReact.y / 40 - bz;
          const rd = Math.hypot(rdx, rdz) || 1;
          yaw = Math.atan2(rdx, rdz);
          bx += (rdx / rd) * 0.22;
          bz += (rdz / rd) * 0.22;
          hop = Math.abs(Math.sin(clock() * 14)) * 0.055;
        }
        const dogBlocked = (gx, gz) => !!(S.city?.isSea?.(gx, gz) ||
          (contact.ready && contact.blocked(gx * 40, gz * 40, 8, 0, 0.5)));
        if (dogBlocked(bx, bz)){
          const altX = px - sinY * 0.56 * s - cosY * 0.30 * s;
          const altZ = pz - cosY * 0.56 * s + sinY * 0.30 * s;
          if (!dogBlocked(altX, altZ)){ bx = altX; bz = altZ; }
          else { bx = lerp(px, bx, 0.25); bz = lerp(pz, bz, 0.25); }
        }
        const by = S.city.walkHeightAt?.(bx, bz) ?? py;
        if (_useNativeTrs){
          setTrs(tDog, dogCount++, bx, by + hop, bz, yaw, 0, 0, ds, ds, ds);
        } else {
          _v.set(bx, by + hop, bz);
          _sv.set(ds, ds, ds);
          _qTmp.setFromAxisAngle(Y_AXIS, yaw);
          _m.compose(_v, _qTmp, _sv);
          m.pedDog.setMatrixAt(dogCount++, _m);
        }
      }
    }

    const pedTick = (S._pedTick = ((S._pedTick || 0) + 1));
    const prx = S.playerRef.x, prz = S.playerRef.z;
    for (let i = 0; i < peds.length; i++){
      const p = peds[i];
      const vis = p.active && (!S.viewValid || inView(p.x, p.z, 3.6, (p.y || 0) + 1.2));
      if (vis && S.city.walkHeightAt && p.pathKind==='walk') {
        if (p._wHX === undefined || Math.abs(p.x - p._wHX) > 0.35 || Math.abs(p.z - p._wHZ) > 0.35){
          const y=S.city.walkHeightAt(p.x,p.z);
          p._wHY=(y??(p.x>=0&&p.z>=0&&p.x<99&&p.z<94?0:.013))+.002;
          p._wHX=p.x;p._wHZ=p.z;
        }
        p.y=p._wHY;
      }

      if (!vis){
        if (p.active && p.pose === 'sit') sitting++;
        if (!p._zeroed){
          if (_useNativeTrs){
            zeroTrs(tTorso, i); zeroTrs(tHead, i); zeroTrs(tHair, i);
            zeroTrs(tThigh, i * 2); zeroTrs(tThigh, i * 2 + 1);
            zeroTrs(tLegs, i * 2); zeroTrs(tLegs, i * 2 + 1);
            zeroTrs(tArms, i * 2); zeroTrs(tArms, i * 2 + 1);
            zeroTrs(tAcc, i); zeroTrs(tShadow, i);
          } else {
            _m.makeScale(0, 0, 0);
            m.pedTorso.setMatrixAt(i, _m);
            m.pedHead.setMatrixAt(i, _m);
            m.pedHair.setMatrixAt(i, _m);
            m.pedThigh.setMatrixAt(i*2,_m);m.pedThigh.setMatrixAt(i*2+1,_m);
            m.pedLegs.setMatrixAt(i * 2, _m);
            m.pedLegs.setMatrixAt(i * 2 + 1, _m);
            m.pedArms.setMatrixAt(i * 2, _m);
            m.pedArms.setMatrixAt(i * 2 + 1, _m);
            m.pedAcc.setMatrixAt(i, _m);
            m.pedShadow.setMatrixAt(i, _m);
          }
          p._zeroed = true;
          p._skipSafe = false;
        }
        continue;
      }
      const prevSlots = S._prevSlotSrc || (S._prevSlotSrc = []);
      const sameSlot = prevSlots[i] === p.source;
      prevSlots[i] = p.source;
      if (sameSlot && !p._zeroed && p._skipSafe && !S.wet && !p.lying && ((i & 1) !== (pedTick & 1))){
        const pdx = p.x - prx, pdz = p.z - prz;
        if (pdx * pdx + pdz * pdz > 42 * 42){
          maxVisSlot = i + 1;
          continue;
        }
      }
      p._zeroed = false;
      maxVisSlot = i + 1;
      const _b0 = bandCount, _h0 = hatCount, _ph0 = phoneCount, _u0 = umbCount;
      const s = p.scale;
      const isSit = p.pose === 'sit';
      const n=p.source||p;
      const hip=RIGHUMAN.gaitPose(farLeft,farRight,p.phase,n.stepLength||.54,
        n.runMix||0,n.stepWeight||0,0,0);
      const baseY=p.y+lerp((hip-.832)*s+(p.moving?0:p.bob),.46-.86*s,p.seatMix||0);
      const sinY = Math.sin(p.yaw), cosY = Math.cos(p.yaw);

      /* 头：等待时左右张望，坐下时略低头看手机 */
      let headYaw = 0, headPitch = 0;
      if (isSit){
        headYaw = Math.sin(S.simTime * 0.55 + p.idleSeed) * 0.22;
        headPitch = p.phone ? 0.34 : 0.08;
      } else if (!p.moving){
        headYaw = Math.sin(S.simTime * 0.9 + p.idleSeed) * 0.55;
        if (p.phone) headPitch = 0.30;
      } else {
        headYaw = Math.sin(p.phase * 0.5 + p.idleSeed) * 0.08;
      }
      if(p.survey>0)headYaw=.76*Math.sin(p.survey*5);
      if(n.attention>0){
        const a=n.ang-n.lookAngle;
        headYaw=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-.93,.93);
        headPitch=n.lookDown;
      }else if(n.lookBoth)headYaw=n.lookBoth*.78;

      const hipY = baseY + 0.86 * s;
      const swing = p.swing;
      const legOff = .093 * s;
      const shY = baseY + 1.335 * s;
      const armOff = .224 * s;
      const acc = p.look && p.look.acc;
      const takingPhoto = acc === 'camera' && !p.moving && !p.lying && !p.phone &&
        (n.activity === 'photo' || n.state === 'watch' && n.flash > 0 ||
         n === p && p.routine?.action === 'photo' && (S.simTime + p.idleSeed) % 6 < 1.5);
      const accOn = p.lying ? null : acc;

      if (_useNativeTrs){
        /* 上身 */
        setTrs(tTorso, i, p.x, baseY, p.z, p.yaw, 0, 0, s, s, s);
        /* 头与发 */
        const hYaw = p.yaw + headYaw;
        const neckH = 1.447 * s;
        const shP = headPitch ? Math.sin(headPitch) : 0;
        const chP = headPitch ? Math.cos(headPitch) : 1;
        const hx = p.x - (shP ? Math.sin(hYaw) * shP * neckH : 0);
        const hy = baseY + neckH * (1 - chP);
        const hz = p.z - (shP ? Math.cos(hYaw) * shP * neckH : 0);
        setTrs(tHead, i, hx, hy, hz, hYaw, headPitch, 0, s, s, s);
        setTrs(tHair, i, hx, hy, hz, hYaw, headPitch, 0, s, s, s);
        /* 腿 */
        const sit = p.seatMix || 0;
        for (let side = 0; side < 2; side++){
          const sign = side === 0 ? -1 : 1;
          const foot = side === 0 ? farLeft : farRight;
          const ang = lerp(foot.thigh, -1.48, sit);
          const lx = p.x + cosY * legOff * sign, lz = p.z - sinY * legOff * sign;
          const shift = -.409 * s * Math.sin(ang), drop = .409 * s * Math.cos(ang);
          setTrs(tThigh, i * 2 + side, lx + sinY * shift * .5, hipY - drop * .5, lz + cosY * shift * .5, p.yaw, ang, 0, .15 * s, .441 * s, .17 * s);
          const bend = lerp(foot.thigh + foot.knee + .18 * foot.ankle, .114, sit);
          setTrs(tLegs, i * 2 + side, lx + sinY * shift, hipY - drop, lz + cosY * shift, p.yaw, bend, 0, s, .524 * s, s);
        }
        /* 臂 */
        for (let side = 0; side < 2; side++){
          const sign = side === 0 ? -1 : 1;
          let ang = -sign * swing * 0.72;
          let zRot = sign * 0.10;
          if (isSit){ ang = -0.55 + sign * 0.06; zRot = sign * 0.10; }
          if (p.crate){ ang = -1.28; zRot = sign * 0.18; }
          else if (p.phone && side === 1){ ang = -1.10; zRot = -0.30; }
          else if (takingPhoto){ ang = -1.38; zRot = -sign * .22; }
          else if (acc === 'briefcase' && side === 1){ ang = 0.10; zRot = 0.16; }
          else if (p.gesture && side === 1){ ang = -0.85 + Math.sin(S.simTime * 2.4 + p.idleSeed) * 0.38; zRot = -0.48; }
          setTrs(tArms, i * 2 + side, p.x + cosY * armOff * sign, shY, p.z - sinY * armOff * sign, p.yaw, ang, zRot, s, s, s);
        }
        /* 配件 */
        if (accOn === 'helmet' || accOn === 'cap' || accOn === 'sou'){
          setTrs(tHat, hatCount, hx, hy, hz, hYaw, headPitch, 0, s, s, s);
          m.pedHat.setColorAt(hatCount, p.look.accColor);
          hatCount++;
          zeroTrs(tAcc, i);
        } else if (accOn){
          let ax = 0, ay = 0, az = 0, sx = 0, sy = 0, sz = 0;
          if (accOn === 'bag'){ ax = 0.275; ay = 1.02; az = -0.02; sx = 0.20; sy = 0.30; sz = 0.13; }
          else if (accOn === 'briefcase'){ ax = 0.305; ay = 0.92; az = 0.02; sx = 0.24; sy = 0.22; sz = 0.10; }
          else if (accOn === 'camera'){ ax = 0; ay = takingPhoto ? 1.31 : 1.14; az = takingPhoto ? .554 : .172; sx = 0.19; sy = 0.12; sz = 0.10; }
          else if (accOn === 'backpack'){ ax = 0; ay = 1.16; az = -0.24; sx = 0.29; sy = 0.34; sz = 0.15; }
          else if (accOn === 'headband'){ ay = 1.625; sx = 0.245; sy = 0.04; sz = 0.245; }
          else if (accOn === 'beanie'){ ay = 1.66; sx = 0.245; sy = 0.10; sz = 0.245; }
          setTrs(tAcc, i, p.x + cosY * ax * s + sinY * az * s, baseY + ay * s, p.z - sinY * ax * s + cosY * az * s, p.yaw, 0, 0, sx * s, sy * s, sz * s);
        } else {
          zeroTrs(tAcc, i);
        }
        /* 渔民搬箱 / 背心 */
        if (p.crate && !p.lying){
          setTrs(tBand, bandCount, p.x + sinY * 0.30 * s, baseY + 1.02 * s, p.z + cosY * 0.30 * s, p.yaw, 0, 0, 0.40 * s, 0.27 * s, 0.27 * s);
          m.pedBand.setColorAt(bandCount, _crateCol);
          bandCount++;
        } else if (p.look && p.look.band && !p.lying){
          const by = p.look.band === 'vest' ? 1.18 : 0.96;
          setTrs(tBand, bandCount, p.x, baseY + by * s, p.z, p.yaw, 0, 0, 0.43 * s, (p.look.band === 'vest' ? 0.032 : 0.045) * s, 0.245 * s);
          m.pedBand.setColorAt(bandCount, p.look.bandColor);
          bandCount++;
        }
        /* 手机屏 */
        if (p.phone && !p.crate && !p.lying){
          setTrs(tPhone, phoneCount++, p.x + sinY * 0.24 * s + cosY * 0.17 * s, baseY + 1.24 * s, p.z + cosY * 0.24 * s - sinY * 0.17 * s, p.yaw, -0.25, 0, 0.075 * s, 0.135 * s, 0.012 * s);
        }
        /* 雨伞 */
        if (!p.lying && (p.umbrella ?? S.wet) &&
            !inHall(p.x, p.z)){
          setTrs(tUmb, umbCount, p.x, baseY, p.z, p.yaw, 0, 0, s, s, s);
          m.pedUmbrella.setColorAt(umbCount, _umbCols[p.id & 3]);
          umbCount++;
        }
        p._skipSafe = !p.lying && !isSit && _b0 === bandCount && _h0 === hatCount && _ph0 === phoneCount && _u0 === umbCount;
        if (p.lying){
          const oy = p.y + .86 * s, dy = p.y + .19 * s;
          lieTrs(tTorso, i, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tHead, i, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tHair, i, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tArms, i * 2, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tArms, i * 2 + 1, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tLegs, i * 2, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tLegs, i * 2 + 1, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tThigh, i * 2, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tThigh, i * 2 + 1, p.x, oy, p.z, dy, sinY, cosY);
        }
        /* 影子 */
        const shS = (isSit ? 0.72 : 0.62) * s;
        setTrs(tShadow, i, p.x, p.y + 0.004, p.z, p.yaw, 0, 0, shS, 1, shS);
        if (isSit) sitting++;
        continue;
      }

      _qYaw.setFromAxisAngle(Y_AXIS, p.yaw);

      /* 上身 */
      _v.set(p.x, baseY, p.z);
      _sv.set(s, s, s);
      _m.compose(_v, _qYaw, _sv);
      m.pedTorso.setMatrixAt(i, _m);

      _qTmp.setFromAxisAngle(Y_AXIS, headYaw);
      _qHead.setFromAxisAngle(X_AXIS, headPitch);
      _qSwing.copy(_qYaw).multiply(_qTmp).multiply(_qHead);
      // 绕颈根俯仰，保持低头看手机时头、头发和帽子仍在肩上。
      _v.set(0,1.447*s,0).applyQuaternion(_qSwing);
      _v.set(p.x-_v.x,baseY+1.447*s-_v.y,p.z-_v.z);
      _m.compose(_v,_qSwing,_sv);
      m.pedHead.setMatrixAt(i,_m);m.pedHair.setMatrixAt(i,_m);

      /* 腿：站立反相摆动；坐下时大腿前伸 */
      for (let side = 0; side < 2; side++){
        const sign = side === 0 ? -1 : 1;
        const foot=side===0?farLeft:farRight;
        const sit=p.seatMix||0,ang=lerp(foot.thigh,-1.48,sit);
        const x=p.x+cosY*legOff*sign,z=p.z-sinY*legOff*sign;
        const shift=-.409*s*Math.sin(ang),drop=.409*s*Math.cos(ang);
        _qTmp.copy(_qYaw).multiply(_qSwing.setFromAxisAngle(X_AXIS,ang));
        _v.set(x+sinY*shift*.5,hipY-drop*.5,z+cosY*shift*.5);
        _m.compose(_v,_qTmp,_sv.set(.15*s,.441*s,.17*s));
        m.pedThigh.setMatrixAt(i*2+side,_m);
        const bend=lerp(foot.thigh+foot.knee+.18*foot.ankle,.114,sit);
        _qTmp.copy(_qYaw).multiply(_qSwing.setFromAxisAngle(X_AXIS,bend));
        _v.set(x+sinY*shift,hipY-drop,z+cosY*shift);
        _m.compose(_v,_qTmp,_sv.set(s,.524*s,s));
        m.pedLegs.setMatrixAt(i*2+side,_m);
      }

      /* 臂：行走反相；手机 / 相机 / 货箱 / 公文包各有姿势 */
      _sv.setScalar(s);
      for (let side = 0; side < 2; side++){
        const sign = side === 0 ? -1 : 1;
        let ang = -sign * swing * 0.72;
        let zRot = sign * 0.10;
        if (isSit){
          ang = -0.55 + sign * 0.06;
          zRot = sign * 0.10;
        }
        if (p.crate){
          ang = -1.28; zRot = sign * 0.18;
        } else if (p.phone && side === 1){
          ang = -1.10; zRot = -0.30;
        } else if (takingPhoto){
          ang = -1.38; zRot = -sign * .22;
        } else if (acc === 'briefcase' && side === 1){
          ang = 0.10; zRot = 0.16;
        } else if (p.gesture && side === 1){
          ang = -0.85 + Math.sin(S.simTime * 2.4 + p.idleSeed) * 0.38;
          zRot = -0.48;
        }
        _qSwing.setFromAxisAngle(X_AXIS, ang);
        _qHead.setFromAxisAngle(Z_AXIS, zRot);
        _qTmp.copy(_qYaw).multiply(_qSwing).multiply(_qHead);
        _v.set(p.x + cosY * armOff * sign, shY, p.z - sinY * armOff * sign);
        _m.compose(_v, _qTmp, _sv);
        m.pedArms.setMatrixAt(i * 2 + side, _m);
      }

      /* 配件：安全帽 / 棒球帽 / 渔民雨帽用专用帽型 */
      if (accOn === 'helmet' || accOn === 'cap' || accOn === 'sou'){
        m.pedHead.getMatrixAt(i,_m);
        m.pedHat.setMatrixAt(hatCount,_m);
        m.pedHat.setColorAt(hatCount, p.look.accColor);
        hatCount++;
        _m.makeScale(0, 0, 0);
        m.pedAcc.setMatrixAt(i, _m);
      } else if (accOn){
        let ax = 0, ay = 0, az = 0, sx = 0, sy = 0, sz = 0;
        if (accOn === 'bag'){
          ax = 0.275; ay = 1.02; az = -0.02;
          sx = 0.20; sy = 0.30; sz = 0.13;
        } else if (accOn === 'briefcase'){
          ax = 0.305; ay = 0.92; az = 0.02;
          sx = 0.24; sy = 0.22; sz = 0.10;
        } else if (accOn === 'camera'){
          ax = 0; ay = takingPhoto?1.31:1.14; az = takingPhoto?.554:.172;
          sx = 0.19; sy = 0.12; sz = 0.10;
        } else if (accOn === 'backpack'){
          ax = 0; ay = 1.16; az = -0.24;
          sx = 0.29; sy = 0.34; sz = 0.15;
        } else if (accOn === 'headband'){
          ay = 1.625; sx = 0.245; sy = 0.04; sz = 0.245;
        } else if (accOn === 'beanie'){
          ay = 1.66; sx = 0.245; sy = 0.10; sz = 0.245;
        }
        _v.set(p.x + cosY * ax * s + sinY * az * s, baseY + ay * s, p.z - sinY * ax * s + cosY * az * s);
        _sv.set(sx * s, sy * s, sz * s);
        _m.compose(_v, _qYaw, _sv);
        m.pedAcc.setMatrixAt(i, _m);
      } else {
        _m.makeScale(0, 0, 0);
        m.pedAcc.setMatrixAt(i, _m);
      }

      /* 渔民搬箱：独立的木箱，置于胸前；没有箱时画反光背心 / 腰灯 */
      if (p.crate && !p.lying){
        _v.set(p.x + sinY * 0.30 * s, baseY + 1.02 * s, p.z + cosY * 0.30 * s);
        _sv.set(0.40 * s, 0.27 * s, 0.27 * s);
        _m.compose(_v, _qYaw, _sv);
        m.pedBand.setMatrixAt(bandCount, _m);
        m.pedBand.setColorAt(bandCount, _crateCol);
        bandCount++;
      } else if (p.look && p.look.band && !p.lying){
        let by = p.look.band === 'vest' ? 1.18 : 0.96;
        _v.set(p.x, baseY + by * s, p.z);
        _sv.set(0.43 * s, (p.look.band === 'vest' ? 0.032 : 0.045) * s, 0.245 * s);
        _m.compose(_v, _qYaw, _sv);
        m.pedBand.setMatrixAt(bandCount, _m);
        m.pedBand.setColorAt(bandCount, p.look.bandColor);
        bandCount++;
      }

      /* 手机屏：等待 / 排队 / 坐着时的一块冷光小面片 */
      if (p.phone && !p.crate && !p.lying){
        const py = baseY + 1.24 * s;
        _v.set(p.x + sinY * 0.24 * s + cosY * 0.17 * s, py, p.z + cosY * 0.24 * s - sinY * 0.17 * s);
        _sv.set(0.075 * s, 0.135 * s, 0.012 * s);
        _qHead.setFromAxisAngle(X_AXIS, -0.25);
        _qTmp.copy(_qYaw).multiply(_qHead);
        _m.compose(_v, _qTmp, _sv);
        m.pedPhone.setMatrixAt(phoneCount++, _m);
      }

      /* 雨伞：雨雪天统一复用同一把程序化伞 */
      if (!p.lying && (p.umbrella ?? S.wet) &&
          !inHall(p.x,p.z)){
        _v.set(p.x, baseY, p.z);
        _sv.set(s, s, s);
        _qTmp.copy(_qYaw);
        _m.compose(_v, _qTmp, _sv);
        m.pedUmbrella.setMatrixAt(umbCount, _m);
        m.pedUmbrella.setColorAt(umbCount, _umbCols[p.id & 3]);
        umbCount++;
      }

      p._skipSafe = !p.lying && !isSit && _b0 === bandCount && _h0 === hatCount && _ph0 === phoneCount && _u0 === umbCount;
      // 倒地的人离开骨骼细节范围后仍保持平躺，不能在远景中突然站起。
      if(p.lying){
        const transform=S.fallen||(S.fallen=new THREE.Matrix4());
        const axis=_v.set(cosY,0,-sinY);
        transform.makeRotationAxis(axis,-PI/2);
        _v.set(p.x,p.y+.86*s,p.z).applyMatrix4(transform);
        transform.setPosition(p.x-_v.x,p.y+.19*s-_v.y,p.z-_v.z);
        for(const part of [m.pedTorso,m.pedHead,m.pedHair,m.pedArms,m.pedLegs,m.pedThigh]){
          const count=part===m.pedArms || part===m.pedLegs || part===m.pedThigh?2:1;
          for(let j=0;j<count;j++){
            const id=i*count+j;
            part.getMatrixAt(id,_m);part.setMatrixAt(id,_m.premultiply(transform));
          }
        }
      }
      /* 影子 */
      _v.set(p.x, p.y + 0.004, p.z);
      _sv.set((isSit ? 0.72 : 0.62) * s, 1, (isSit ? 0.72 : 0.62) * s);
      _m.compose(_v, _qYaw, _sv);
      m.pedShadow.setMatrixAt(i, _m);
      if (isSit) sitting++;
    }

    const syncSub=(mesh,cnt,key,hasCol)=>{
      const prev=S[key]||0;
      mesh.count=cnt;mesh.visible=cnt>0;
      if(cnt>0||prev>0){
        if(_useNativeTrs)bumpTrs(mesh);
        else mesh.instanceMatrix.needsUpdate=true;
        if(hasCol&&mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      }
      S[key]=cnt;
    };
    syncSub(m.pedBand,bandCount,'_prevBand',true);
    syncSub(m.pedHat,hatCount,'_prevHat',true);
    syncSub(m.pedPhone,phoneCount,'_prevPhone',false);
    syncSub(m.pedDog,dogCount,'_prevDog',false);
    syncSub(m.pedUmbrella,umbCount,'_prevUmb',true);

    const prevSlots = S._prevPedSlots || 0;
    const flushColors = !!S._pedColorDirty;
    S._pedColorDirty = false;
    for (let k in m.pedParts){
      const mesh = m.pedParts[k];
      mesh.count = (k === 'pedLegs' || k === 'pedArms' || k==='pedThigh') ? maxVisSlot * 2 : maxVisSlot;
      mesh.visible = maxVisSlot > 0;
      if (maxVisSlot > 0 || prevSlots > 0){ if (_useNativeTrs) bumpTrs(mesh); else mesh.instanceMatrix.needsUpdate = true; }
      if (flushColors && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    m.pedShadow.count = maxVisSlot;
    m.pedShadow.visible = maxVisSlot > 0;
    if (maxVisSlot > 0 || prevSlots > 0){ if (_useNativeTrs) bumpTrs(m.pedShadow); else m.pedShadow.instanceMatrix.needsUpdate = true; }
    S._prevPedSlots = maxVisSlot;
    S._sitting = sitting;
  }
  Object.assign(S.meshes, buildPedMeshes(S.group));
  S.proxies=new WeakMap();
  S.drawList=[];
  primePedColors(S.rng);
  return writePeds;
}
