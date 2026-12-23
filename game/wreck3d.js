/* 物损特效按材质合批。只在当前房间/交通层投放，楼层高度不参与二次换算。 */
const WRECK3=(()=>{
  'use strict';
  const colors={
    stone:[0xa39687,0x736e66,0x999389,0xcbbfa6],
    glass:[0x7fcdd2,0xe0faf8,0xa9dfe3,0x6ea4b7],
    metal:[0x48525a,0xabb8bf,0x747d87,0xdda854],
    wood:[0x966340,0xd29f68,0x885b41,0xb18864],
    green:[0x59914b,0x7fa24a,0x9f7744,0x486b37],
    water:[0x70c4e6,0x97dcf6,0xcfefff,0x41acc7],
    fire:[0xffbc42,0xff6b29,0xffdd92,0xe44516]
  };
  let opaque,oil,bright,billows,haze,wheels,glass,wreckMaterial,time=0;
  const chips=[],clouds=[],marks=[],ruins=new Map(),blasts=[],fallen=[],carWrecks=[];
  const wreckBatches=new Map(),batchSize=16;
  // 城市镜头中可能同时看见上百个地块。废墟按街区缓存，每个街区只在又有
  // 楼落地时上传增量；不会被普通碎屑的容量上限截掉，也不会挤掉近景。
  const rubble=new Map();
  const maxBlasts=8;
  const mat=new THREE.Matrix4(),rot=new THREE.Quaternion(),pos=new THREE.Vector3();
  const euler=new THREE.Euler(),size=new THREE.Vector3(),col=new THREE.Color();
  const hash=n=>{const f=Math.sin(n*85.193+4.1)*47293.17;return f-Math.floor(f);};
  function fireMaterial(){
    // 将噪声固定在各个烟团的局部坐标上，滚动采样三次，火舌随烟团升起。
    const data=new Uint8Array(128*128*4);
    for(let i=0;i<data.length;i+=4)data[i]=255*hash(i);
    const noise=new THREE.DataTexture(data,128,128);
    noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
    noise.minFilter=noise.magFilter=THREE.LinearFilter;
    noise.needsUpdate=true;
    return new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{noiseMap:{value:noise}},
      vertexShader:`
        varying vec3 local,phase;
        varying float facing;
        void main(){
          mat4 mv=modelViewMatrix*instanceMatrix;
          vec4 p=mv*vec4(position,1.);
          local=position;
          phase=instanceColor; // 局部时间、随机偏移、烟团类型
          facing=dot(normalize(-p.xyz),normalize(mat3(mv)*position));
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        uniform sampler2D noiseMap;
        varying vec3 local,phase;
        varying float facing;
        void main(){
          vec2 q=(local.xy+local.z*vec2(.74,-.42))*3.2;
          q+=vec2(phase.y*97.,-phase.x*4.);
          float n=.54*texture2D(noiseMap,q/128.).r
                 +.30*texture2D(noiseMap,(q*2.7+phase.x)/128.).r
                 +.16*texture2D(noiseMap,q*7.3/128.).r;
          float a=smoothstep(.11,.91,facing+(n-.55)*1.35);
          float hot=1.22-phase.x+1.3*(n-.5)-.24*local.y;
          vec3 c=mix(vec3(.09,.085,.106),vec3(.38,.31,.29),n);
          c=mix(c,vec3(.96,.19,.016),smoothstep(.08,.49,hot));
          c=mix(c,vec3(1.,.64,.04),smoothstep(.46,.77,hot));
          c=mix(c,vec3(1.,.99,.74),smoothstep(.73,1.13,hot));
          if(phase.z>.5){
            c=mix(vec3(.55,.46,.4),vec3(1.,.81,.46),n);
            a*=.56*(1.-phase.x);
          }else a*=.78-.5*smoothstep(.75,1.9,phase.x);
          gl_FragColor=vec4(c,a);
          #include <encodings_fragment>
        }`
    });
  }
  // 共用一张带透明轮廓的油膜，按泄漏位置旋转、拉伸。边缘小滴也在同一张图里。
  function oilMaterial(){
    const n=256,data=new Uint8Array(n*n*4);
    const drops=[],baseColor=[21,28,39];
    for(let i=0;i<12;i++){
      const a=i*2.4,r=.82+.1*hash(i);
      drops.push([r*Math.cos(a),r*Math.sin(a),.018+.045*hash(i+17)]);
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=(i+.5)*2/n-1,z=(j+.5)*2/n-1,a=Math.atan2(z,x);
      const edge=.68+.087*Math.sin(3*a)+.061*Math.cos(5*a)+.036*Math.sin(9*a+.6)+.018*Math.cos(15*a);
      let depth=edge-Math.hypot(x,z);
      if(depth<0)for(const [dx,dz,r] of drops)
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
  function drawOil(p){
    const u=Math.min(1,p.age/1.35),seed=hash(p.x*11.3+p.z*9.7);
    const radius=p.r*(1-.77*(1-u)**3)*Math.min(1,p.life/1.2);
    const ground=p.scope==='street'&&RoadDamage.count?RoadDamage.height(p.x,p.z,p.base):p.base;
    add(oil,p.x,ground+.023+seed*.005,p.z,2*radius,radius*(1.56+.37*seed),1,
      0xffffff,seed*Math.PI*2,0,-Math.PI/2);
  }
  function build(scene){
    if(opaque){
      if(scene && opaque.parent!==scene){
        for(const m of [opaque,oil,bright,billows,haze,wheels,glass,...wreckMeshes()])if(m)scene.add(m);
        for(const {mesh} of rubble.values())if(mesh)scene.add(mesh);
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
    opaque=batch(stoneMat,1480,'solids');
    oil=batch(oilMaterial(),64,'oil',new THREE.PlaneGeometry(1,1));
    oil.receiveShadow=true;
    opaque.castShadow=true;
    opaque.receiveShadow=true;
    bright=batch(new THREE.MeshBasicMaterial({toneMapped:false}),360,'sparks');
    // 细薄的三棱玻璃切片。两面的高光随翻滚变化，与木屑、石块分批。
    const shard=new THREE.BufferGeometry();
    const v=[[-.62,-.08,-.36],[.55,-.06,-.26],[.09,-.07,.68],
             [-.62,.08,-.36],[.55,.06,-.26],[.09,.07,.68]];
    const faces=[0,1,2,3,5,4,0,3,1,1,3,4,1,4,2,2,4,5,2,5,0,0,5,3];
    shard.setAttribute('position',new THREE.Float32BufferAttribute(faces.flatMap(i=>v[i]),3));
    shard.computeVertexNormals();
    const glazing=new THREE.MeshPhongMaterial({specular:0xf1fcff,shininess:34,transparent:true,opacity:.77,
      emissive:0x16252d,depthWrite:false});
    glass=batch(glazing,520,'shards',shard);
    SURFACE3.apply(glazing,'glass',true);
    glass.receiveShadow=true;
    // 冲击波结束后可能还有建筑尘埃和慢燃烟柱，避免长期烟尘挤掉近处的新爆炸。
    const vapor=fireMaterial(),cloudGeo=new THREE.IcosahedronGeometry(1,1);
    billows=batch(vapor,maxBlasts*52,'fireballs',cloudGeo);
    haze=batch(vapor,56*14,'plumes',cloudGeo);
    haze.setColorAt(0,col);haze.renderOrder=4;
    billows.setColorAt(0,col); // 预编译着色器时也需要 instanceColor 属性。
    billows.renderOrder=5;
    wheels=batch(new THREE.MeshLambertMaterial(),maxBlasts*4,'wheels',new THREE.CylinderGeometry(1,1,1,12));
    SURFACE3.apply(wheels.material,'rubber',true);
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
  const layer=()=>G.inBuilding ? G.inBuilding.id+':'+G.inBuilding.level :
    G.floor ? 'attic' : BAYRAIL.active()?'metro':'street';
  // 车厢内碎片相对车身运动。车开走时不会在轨道上空留下一排浮着的螺栓。
  const ride=new THREE.Vector3(),inv=new THREE.Quaternion();
  function relative(p){
    if(!p.car)return p;
    const {x,y,z}=ride.set(p.x,p.y,p.z).sub(p.car.position).applyQuaternion(inv.copy(p.car.quaternion).invert());
    return {...p,x,y,z,base:y-(p.y-p.base)};
  }
  function scatter(p,kind='stone',n=12,strength=1){
    if(!p.car)window.TideDynamics?.emit(kind,p,n,strength);
    p=relative(p);
    n=Math.max(1,Math.round(n*(.48+.52*DAY3.preset.detail)));
    const palette=colors[kind]||colors.stone;
    const scope=p.scope??layer();
    for(let i=0;i<n;i++){
      const k=i+time*6,a=k*2.399,v=(.52+hash(k)*2.86)*strength;
      const spark=kind==='fire'||(kind==='metal'&&i%4===1);
      const s=(.041+hash(k+23)*.106)*Math.sqrt(strength);
      chips.push({scope,car:p.car,x:p.x,y:p.y,z:p.z,base:p.base??0,a,
        vx:v*Math.cos(a)+(p.dx||0)*.67,vz:v*Math.sin(a)+(p.dz||0)*.67,
        vy:(1.14+hash(k+7)*3.58)*strength,s,age:0,bounces:0,spark,
        color:spark?colors.fire[i%4]:palette[i%4],glass:kind==='glass',shard:kind==='glass'||kind==='wood',
        life:(spark?.38:kind==='water'?.74:3.6)+hash(k+8)*.65});
    }
    if(chips.length>520)chips.splice(0,chips.length-520);
  }
  function plume(p,kind='dust',duration=1.1,scale=1){
    clouds.push({...p,kind,duration,scale,age:0,scope:p.scope??layer()});
    if(clouds.length>64)clouds.shift();
  }
  // 只读爆心与时间。连爆不额外消耗玩法随机数，也不重新触发伤害。
  const phase=new THREE.Color();
  function carBlast(p,power=4.3,vehicle=true){
    const base=p.base??p.y,seed=p.x*7+p.z*13+time,scope=p.scope??'street';
    const origin={...p,scope,base,y:Math.max(base+.43,p.y)};
    window.TideDynamics?.emit('blast',origin,24,power);
    if(vehicle)window.TideDynamics?.emit('wreck_car',origin,14,power*.86);
    if(scope===layer()){
      FINISH3.shimmer(p.x,base+1.32,p.z,1.45,Math.min(1.35,.55+power*.18));
      FINISH3.shock?.(p.x,base+.22,p.z,3.6+power*1.65,power);
      const dist=Math.hypot((rat.x/40)-p.x,(rat.y/40)-p.z);
      if(dist<18){
        const prox=1-dist/18;
        G.hitStop=Math.max(G.hitStop||0,.022+.028*prox*Math.min(1.4,power/4));
        if(typeof C3!=='undefined'&&C3.kick)C3.kick((.65+.85*prox)*Math.min(1.5,power/3.8),.26+.12*prox);
      }
    }
    blasts.push({x:p.x,z:p.z,base,seed,scope,age:0,scale:.73+power*.135});
    if(blasts.length>maxBlasts)blasts.shift();
    if(!vehicle)return;
    for(let i=0;i<2;i++){
      const a=seed+i*3.53,v=2.8+hash(seed+i)*2.15;
      chips.push({scope,wheel:true,x:p.x,y:base+.65,z:p.z,base,a,
        vx:v*Math.cos(a),vz:v*Math.sin(a),vy:7.6+i*2.25,s:.25,age:0,bounces:0,life:4.2});
    }
  }
  function aircraftBlast(lip,hull,bridge,skidding=false){
    const [center,nose,tail,left,right]=hull,scale=7.25;
    window.TideDynamics?.emit('blast',{...lip,shockRadius:24},32,scale);
    window.TideDynamics?.emit('wreck_aircraft',lip,18,4.4);
    window.TideDynamics?.emit('wreck_aircraft',center,14,3.6);
    FINISH3.shimmer(lip.x,lip.y,lip.z,4.8,1.35);
    FINISH3.shock?.(lip.x,lip.base??0,lip.z,22,scale);
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(1.85,.46);
    G.hitStop=Math.max(G.hitStop||0,.055);
    // Stagger the fireballs across the wreck without repeating the impulse.
    function wave(p,size,delay){
      blasts.push({...p,scale:size,seed:p.x*7+p.z*13+time,age:-delay});
      if(blasts.length>maxBlasts)blasts.shift();
    }
    wave(center,scale,0);
    wave(nose,4.05,.14);
    wave(tail,4.69,.26);
    wave(left,2.73,.42);
    wave(right,3.06,.59);
    // On impact the broken pieces keep their launch height. Fuel left
    // behind by the moving airframe burns on the pavement, then cools.
    function residue(p,duration,size){
      plume({...p,y:p.base+.05},'wreck',skidding?2.45:duration,skidding?size*.65:size);
    }
    scatter(lip,'fire',36,2.6);
    residue(lip,5.6,3.6);
    for(const [i,p] of hull.entries()){
      const s=[5.8,3.6,4.6,3.2,3.2][i];
      scatter(p,'metal',10,2.3);
      residue(p,3+s,s);
      scar(p,'metal');
    }
    for(const [i,p] of bridge.entries()){
      if(i===0 || i===2)wave(p,i===0?3.6:2.45,.34+i*.13);
      scatter(p,'glass',14,1.82);
      scatter(p,'metal',8,1.69);
      plume(p,'dust',2.6,2.1);
      scar(p,'metal');
    }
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
    const n=[10,16,24,30][DAY3.fx];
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
  function scar(p,kind){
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
    }else if(kind==='cement'){
      // 湿水泥滩：浅灰厚浆覆盖路面
      const s0=hash(p.x*9.1+p.z*13.3)*3.14;
      for(let i=0;i<4;i++){
        const a=s0+i*.78,w=2.3+hash(i+p.x)*1.3,d=1.9+hash(i+p.z)*1.2;
        debris.push([p.x+(hash(i+7)-.5)*.9,base+.022+i*.003,p.z+(hash(i+13)-.5)*.9,w,.026,d,i%2?0x9ba0a3:0x868c90,a,0]);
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
    }else{
      for(let i=0;i<6;i++){
        const a=i*2.4+p.x,rad=.08+hash(i+p.z)*.49,s=.068+hash(i+p.x)*.125;
        debris.push([p.x+Math.cos(a)*rad,base+.035,p.z+Math.sin(a)*rad,
          s,.034,s*.72,(colors[kind]||colors.stone)[i%4],a,.1]);
      }
    }
    marks.push({...p,scope:p.scope??layer(),debris});
    if(marks.length>160)marks.shift();
  }
  function remains(b,x,z,offset){
    if(ruins.has(b.id))return;
    ruins.set(b.id,{x,z,parts:[]});
    const w=b.w,d=b.d,yaw=b.airport?-TIDE_SITE.terminal.yaw:0;
    const high=b.height||b.floorCount*3.2||8;
    const seed=x*7.83+z*19.28;
    const rand=i=>hash(seed+i*3.472);
    const height=Math.min(11.8,1.25+high*(.12+.105*rand(2)));
    const parts=[];
    function put(dx,y,dz,a,h,c,tone,turn=0,roll=0,pitch=0){
      const [u,v]=offset(dx,dz);
      parts.push([u,y,v,a,h,c,tone,yaw+turn,roll,pitch]);
    }
    put(0,.028,0,w*.975,.082,d*.98,0x29272a);
    const tint=high>26?0x64636a:b.district==='oldtown'?0x885740:0x756962;
    // Uneven stacks of tilted floor plates, torn corner walls, piers and bent rebar.
    for(let i=0;i<4;i++){
      const sx=i&1?-1:1,sz=i&2?-1:1;
      const h=height*(.33+.66*rand(i+5));
      const u=w*sx*(.17+.085*rand(i)),v=d*sz*(.17+.085*rand(i+11));
      put(u,h*.32,v,w*.42,h*.68,d*.43,i%2?0x474143:0x554d48,rand(i+21)*.31);
      put(u,h*.67,v,w*(.34+.2*rand(i+31)),.31+high*.003,d*.47,
        i%3===0?tint:0x87817b,(rand(i+13)-.5)*.62,(rand(i+42)-.5)*.78,(rand(i+8)-.5)*.51);
      // Protruding bent steel rebar rods emerging from fractured floor slabs.
      for(let r=0;r<2;r++){
        const rl=.75+rand(i*7+r+301)*1.15;
        put(u+sx*(.18+.14*r)*w,h*.72+rl*.32,v+sz*(r-.5)*.22*d,.036,rl,.036,
          r%2?0x3a3230:0x634b3d,rand(i+r*19)*3.14,(rand(i+r*29)-.5)*1.15,(rand(i+r*41)-.5)*1.05);
      }
      if(rand(i+19)>.28){
        const a=h*(1.3+rand(i+84)),s=.32+rand(i+91)*.61;
        put(w*sx*.425,a*.46,v,s,a,d*(.15+.19*rand(i+111)),tint,0,.19*sx,.13*sz);
        put(u,a*.39,d*sz*.415,s*.74,a*.83,s*.74,0x48454a,0,-.13*sx,.09*sz);
      }
    }
    // A broken bay of the original frame above the pile distinguishes the
    // footprint of a tall building from the chipped slabs of a small shop.
    if(high>16){
      const side=rand(240)>.5?1:-1,axis=rand(241)>.5?1:-1;
      const u=w*side*.27,v=d*axis*.37,length=w*(.26+rand(242)*.12);
      const top=height*(1.12+rand(243)*.57),pitch=axis*.12;
      for(const s of [-1,1]){
        put(u+s*length*.42,top*.49,v,.46,top,.52,0x514b48,0,0,pitch);
        put(u+s*length*.42,top*.99,v+pitch*top*.48,.11,1.1+rand(245+s)*1.4,.11,0x28262b,0,s*.24,pitch+.18*s);
      }
      put(u,top*.88,v+pitch*top*.39,length,.53,1.93,tint,0,side*.09,pitch);
    }
    for(let i=0;i<16;i++){
      const u=rand(i+73)-.5,v=rand(132+i)-.5;
      const s=Math.min(3.9,(.78+1.81*rand(i+151))*Math.min(w,d)*.12);
      const h=s*(.34+.79*rand(i+190));
      put(u*w*1.06,.34*h,v*d*1.06,s,h,s*.68,[0x302e32,tint,0x5f6265,0x938a79][i%4],
        i*.86,.48*rand(i+9),.39*rand(i+48));
    }
    const cx=Math.floor(x/72),cz=Math.floor(z/72),key=cx+':'+cz;
    let cell=rubble.get(key);
    if(!cell){
      cell={x:(cx+.5)*72,z:(cz+.5)*72,parts:[],mesh:null};
      rubble.set(key,cell);
    }
    cell.parts.push(...parts);
  }
  function drawRemains(showCutscene){
    const onStreet=showCutscene || layer()==='street';
    const cam=R3.camera,eye=cam?.position;
    const range=(cam?.far||340)*(showCutscene?1.4:1.05)+64;
    for(const cell of rubble.values()){
      let m=cell.mesh;
      if(!onStreet||!eye||Math.hypot(cell.x-eye.x,cell.z-eye.z)>range){
        if(m)m.visible=false;
        continue;
      }
      if(!m||cell.parts.length>m.instanceMatrix.count){
        if(m){m.removeFromParent();m.dispose();}
        m=cell.mesh=new THREE.InstancedMesh(opaque.geometry,opaque.material,Math.max(256,cell.parts.length*2));
        m.name='wreck:street';m.userData.rubble=true;m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;m.count=0;
        opaque.parent.add(m);
      }
      m.visible=true;
      if(m.count<cell.parts.length){
        for(let j=m.count;j<cell.parts.length;j++)add(m,...cell.parts[j]);
        m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
      }
    }
  }
  function collapse(b,wave=false){
    if(!wave)window.TideDynamics?.collapse(b);
    const x=b.airport?b.cx:(b.x0+b.x1+1)/2,z=b.airport?b.cy:(b.y0+b.y1+1)/2;
    const offset=(dx,dz)=>b.airport?TIDE_SITE.world(b.w/2+dx,b.d/2+dz):[x+dx,z+dz];
    // 常规单楼坍塌与区域灾难统一生成立体倾斜楼板、断柱与钢筋废墟山。
    remains(b,x,z,offset);
    if(wave)return;
    FINISH3.shock?.(x,.32,z,Math.max(7.5,Math.hypot(b.w||8,b.d||8)*.82),3.2);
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
  function toppleProp(p,kind,dirX,dirZ,dims={},onLand=null){
    const l=Math.hypot(dirX||0,dirZ||0);
    const dx=l>1e-4?dirX/l:Math.cos(p.x*3.7+p.z*5.1),dz=l>1e-4?dirZ/l:Math.sin(p.x*3.7+p.z*5.1);
    const yaw=Math.atan2(dx,dz);
    const rec={
      x:p.x,z:p.z,base:p.base??0,scope:p.scope??layer(),kind,
      dx,dz,yaw,age:0,landed:false,onLand,
      len:dims.len??4.2,rad:dims.rad??.22,
      topW:dims.topW??0,topH:dims.topH??0,topD:dims.topD??0,
      color:dims.color??0x5a636c,topColor:dims.topColor??0x78828c,
      duration:dims.duration??.9,stay:dims.stay??22
    };
    fallen.push(rec);
    if(fallen.length>42)fallen.shift();
    return rec;
  }
  function* wreckMeshes(){
    for(const batch of wreckBatches.values())for(const pair of batch.pairs){
      yield pair.paint;yield pair.trim;
    }
  }
  // Retain the vehicle silhouette independently of the live traffic batch.
  // Additional batches grow only when many wrecks of one type are visible.
  function wreckBatch(w){
    const kind=w.kind;
    const model=w.model||CL3.vehicleModel(kind);
    const key=model?.paintMesh||A3.fleet[kind]?kind:kind==='flatbed'?'truck':'sedan';
    let batch=wreckBatches.get(key);
    if(!batch){
      const geo=model?.paintMesh ? {paint:model.paintMesh.geometry,trim:model.trimMesh.geometry,len:model.len,wid:model.wid}
        : A3.carGeometry(key,A3.fleet[key].len,A3.fleet[key].wid,true);
      batch={geo,pairs:[],count:0};
      wreckBatches.set(key,batch);
    }
    const n=Math.floor(batch.count++/batchSize);
    if(!batch.pairs[n]){
      if(!wreckMaterial){
        wreckMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.32});
        if(typeof SURFACE3!=='undefined')SURFACE3.apply(wreckMaterial,'metal',true);
      }
      const make=part=>{
        const m=new THREE.InstancedMesh(batch.geo[part],wreckMaterial,batchSize);
        m.name='wreck:cars-'+key+'-'+part+'-'+n;m.count=0;m.frustumCulled=false;
        m.castShadow=true;m.receiveShadow=true;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        opaque.parent.add(m);
        return m;
      };
      batch.pairs.push({paint:make('paint'),trim:make('trim'),geo:batch.geo});
    }
    return batch.pairs[n];
  }
  function trafficWreck(body){
    const kind=body.kind||body.type||'sedan';
    const spec=A3.fleet[kind]||A3.fleet.sedan;
    parkCarWreck({body,kind,scope:'street',exploded:true,
      x:body.x/TILE,z:body.y/TILE,base:body.deckY||0,
      yaw:(body.yaw??CONTACT3.carYaw(body))+(body.skid||0),
      len:body.w/TILE||spec.len,wid:body.h/TILE||spec.wid});
  }
  function parkCarWreck(w,landed=false){
    if(!w)return null;
    let tint;
    if(w.tint && w.tint.isColor)tint=w.tint.clone();
    else{
      tint=new THREE.Color(w.color??0x6f7b86);
      if(THREE.ColorManagement.legacyMode)tint.convertSRGBToLinear();
    }
    w._baseTint=tint;
    w._wreckAge=0;
    w._blastAge=w.exploded?(landed?1:0):null;
    w._jolt=.72;
    if(!carWrecks.includes(w)){
      carWrecks.push(w);
    }
    return w;
  }
  function explodeCarWreck(w){
    if(!w)return;
    w._blastAge=0;
    w._jolt=.9;
  }
  function joltCarWreck(w){
    if(w)w._jolt=1;
  }
  // Only shrink persistent flame sprites near a burned shell. Fire spread,
  // damage, extinguishing and the initial explosion keep their full radii.
  function flameExtent(x,z,base,scope,extent){
    for(const w of carWrecks){
      const owner=w.body||w;
      if(!w.exploded||owner.lost||owner.towed||owner.tow?.lift>.35||
         w.scope!==scope||Math.abs(w.base-base)>.86)continue;
      const dx=x-w.x,dz=z-w.z;
      if(Math.abs(dx)+Math.abs(dz)>w.len+8)continue;
      const sin=Math.sin(w.yaw),cos=Math.cos(w.yaw);
      const end=Math.max(0,Math.abs(dx*sin+dz*cos)-w.len*.5);
      const side=Math.max(0,Math.abs(dx*cos-dz*sin)-w.wid*.5);
      extent=Math.min(extent,.42+.32*Math.hypot(end,side));
    }
    return extent;
  }
  function drawCarWrecks(dt,scope,px,pz,range){
    for(let i=carWrecks.length-1;i>=0;i--){
      const owner=carWrecks[i].body||carWrecks[i];
      if(owner.towed||owner.lost)carWrecks.splice(i,1);
    }
    if(!opaque.parent)return;
    for(const batch of wreckBatches.values())batch.count=0;
    for(const m of wreckMeshes())m.count=0;
    for(const w of carWrecks){
      w._wreckAge=(w._wreckAge||0)+dt;
      if(w._blastAge!=null)w._blastAge+=dt;
      if(w._jolt>0)w._jolt=Math.max(0,w._jolt-dt*4.4);
      if(w.scope!==scope || Math.abs(px-w.x)>=range || Math.abs(pz-w.z)>=range)continue;
      const {paint:wreckPaint,trim:wreckTrim,geo}=wreckBatch(w);
      const tow=(w.body||w).tow;
      const slopeScale=tow?Math.max(0,1-(tow.align||0)):1;
      const yaw=tow?w.yaw+Math.atan2(Math.sin(tow.yaw-w.yaw),Math.cos(tow.yaw-w.yaw))*(tow.align||0):w.yaw;
      const side=w.side||1;
      const jolt=w._jolt>0?Math.sin(w._jolt*24)*.065*w._jolt:0;
      let x=w.x,z=w.z,y,roll,pitch,sy,sz;
      if(w.exploded){
        const t=w._blastAge??1;
        const rise=Math.max(0,t*(5.7-8.6*t));
        roll=((.17+.31*Math.exp(-3*t)*Math.sin(10*t))*side+jolt)*slopeScale;
        pitch=.045*side*slopeScale;
        sy=.66;sz=.91;
        // Support the chassis at its ends over a crater, then lift it to road level.
        const dx=Math.sin(w.yaw)*w.len*.43,dz=Math.cos(w.yaw)*w.len*.43;
        const support=RoadDamage.count?Math.max(RoadDamage.height(x-dx,z-dz,w.base),
          RoadDamage.height(x+dx,z+dz,w.base)):w.base;
        y=w.base+rise+(support-w.base+.07*w.wid)*slopeScale;
        col.setRGB(.125,.099,.082);
      }else{
        roll=(.085*side+jolt)*slopeScale;
        pitch=.032*slopeScale;
        sy=.91;sz=1;
        y=w.base+Math.abs(Math.sin(roll))*w.wid*.22;
        const shade=w.burning>0?.50:.72;
        const bt=w._baseTint;
        col.setRGB(bt.r*shade,bt.g*shade,bt.b*shade);
      }
      if(tow){x+=tow.x;z+=tow.z;y+=tow.lift;}
      rot.setFromEuler(euler.set(pitch,yaw,roll,'YXZ'));
      mat.compose(pos.set(x,y,z),rot,size.set(w.wid/geo.wid,sy*w.wid/geo.wid,sz*w.len/geo.len));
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
  function update(dt){
    if(!opaque)return;
    const view=typeof TIDE_DISTRICT==='undefined'?null:TIDE_DISTRICT.show();
    if(rubble.size)drawRemains(view);
    const scope=layer(),px=view?.x??rat.x/40,pz=view?.z??rat.y/40;
    const range=view?128:58;
    if(carWrecks.length)drawCarWrecks(dt,scope,px,pz,range);
    const near=p=>Math.abs(px-p.x)<range && Math.abs(p.z-pz)<range;
    oil.count=0;
    if(typeof TideFire!=='undefined')for(const p of TideFire.fuelPools()){
      if(p.scope===scope && near(p))drawOil(p);
    }
    if(!oil.count&&!chips.length&&!clouds.length&&!marks.length&&!blasts.length&&!fallen.length){
      opaque.visible=oil.visible=bright.visible=billows.visible=haze.visible=wheels.visible=glass.visible=false;return;
    }
    time+=dt;
    opaque.count=bright.count=billows.count=haze.count=wheels.count=glass.count=0;
    for(let i=blasts.length-1;i>=0;i--){
      const p=blasts[i];
      p.age+=dt;
      if(p.age>=3.1)blasts.splice(i,1);
      else if(p.age>=0 && p.scope===scope && near(p))drawBlast(p);
    }
    for(let i=chips.length-1;i>=0;i--){
      const c=chips[i];
      c.age+=dt;
      if(c.age>c.life){chips.splice(i,1);continue;}
      c.vy-=12.7*dt;c.x+=c.vx*dt;c.z+=c.vz*dt;c.y+=c.vy*dt;
      const road=c.scope==='street'&&!c.car&&RoadDamage.count;
      const ground=(road?RoadDamage.height(c.x,c.z,c.base):c.base)+(c.wheel?c.s:.029);
      if(c.y<ground && c.vy<0){
        c.y=ground;c.vy=c.bounces++<2?-c.vy*.36:0;
        c.vx*=.56;c.vz*=.56;
      }
      if(c.scope!==scope || !near(c.car?.position||c))continue;
      if(c.car){
        c.x=Math.max(-3.33,Math.min(3.33,c.x));
        c.z=Math.max(-.925,Math.min(.925,c.z));
        ride.set(c.x,c.y,c.z).applyQuaternion(c.car.quaternion).add(c.car.position);
      }else ride.set(c.x,c.y,c.z);
      const s=c.s*Math.min(1,(c.life-c.age)*5),a=c.a+Math.min(.86,c.age)*6;
      if(c.wheel){
        const tilt=Math.PI/2+(c.bounces?0:.64*Math.sin(c.age*11));
        add(wheels,c.x,c.y,c.z,s,s*.71,s,0x191a20,a,tilt);
        add(wheels,c.x,c.y,c.z,s*.58,s*.75,s*.58,0xb0aea4,a,tilt);
        continue;
      }
      add(c.spark?bright:c.glass?glass:opaque,ride.x,ride.y,ride.z,s*(c.shard?1.9:1.28),s*(c.shard||c.spark?.18:.6),
        s*(c.spark?.28:.71),c.color,a,c.bounces>1?.08:a*1.4);
    }
    for(let i=clouds.length-1;i>=0;i--){
      const p=clouds[i];
      p.age+=dt;
      if(p.age>=p.duration){clouds.splice(i,1);continue;}
      if(p.scope!==scope||!near(p))continue;
      const wreck=p.kind==='wreck',fire=wreck||p.kind==='fire',water=p.kind==='water',s=p.scale;
      const t=p.age/p.duration,wind=G.weather?.wind;
      const dx=scope==='street'?.098*(wind?.x||0):.06,dz=scope==='street'?.098*(wind?.y||0):0;
      const count=[5,7,11,14][DAY3.fx];
      for(let j=0;j<count;j++){
        const a=j*2.4+hash(p.x+p.z)*6.28;
        const f=(p.age*(water?2.05:wreck?.54:fire?.82:.58)+j/count)%1;
        if(water){
          const d=(.025+f*f*.52)*s,w=.068*s*Math.min(1,(p.duration-p.age)*2.2);
          add(bright,p.x+d*Math.sin(a),p.y+4*f*(1-f)*1.34*s,p.z+d*Math.cos(a),w,w*1.89,w,colors.water[j%4],a,f);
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
    for(const m of marks)if(m.scope===scope && near(m.car?.position||m)){
      if(!m.car)for(const part of m.debris){
        if(m.scope==='street'&&RoadDamage.count){
          const [x,y,z,w,h,d,c,a,r]=part;
          add(opaque,x,RoadDamage.height(x,z,y-.035)+.035,z,w,h,d,c,a,r);
        }else add(opaque,...part);
      }
      else for(const [x,y,z,w,h,d,c,a,r] of m.debris){
        ride.set(Math.max(-3.33,Math.min(3.33,x)),y,Math.max(-.925,Math.min(.925,z)))
          .applyQuaternion(m.car.quaternion).add(m.car.position);
        add(opaque,ride.x,ride.y,ride.z,w,h,d,c,a+m.car.rotation.y,r);
      }
    }
    for(let i=fallen.length-1;i>=0;i--){
      const f=fallen[i];
      f.age+=dt;
      const totalLife=f.duration+f.stay;
      if(f.age>=totalLife){fallen.splice(i,1);continue;}
      const u=Math.min(1,f.age/f.duration);
      const pitch=(Math.PI/2)*(u*u);
      if(u>=1 && !f.landed){
        f.landed=true;
        const tipX=f.x+f.dx*f.len,tipZ=f.z+f.dz*f.len;
        const midX=f.x+f.dx*f.len*.52,midZ=f.z+f.dz*f.len*.52;
        if(f.onLand){
          try{f.onLand(tipX,tipZ,midX,midZ,f);}catch(_){}
        }
      }
      if(f.scope!==scope || !near(f))continue;
      const fade=f.age>totalLife-2?Math.max(0,(totalLife-f.age)/2):1;
      if(fade<=.02)continue;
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
    for(const m of [opaque,oil,bright,billows,haze,wheels,glass]){
      m.visible=m.count>0;
      if(m.visible){
        m.instanceMatrix.needsUpdate=true;
        m.instanceColor.needsUpdate=true;
      }
    }
  }
  function reset(){
    for(const {mesh} of rubble.values())if(mesh){mesh.removeFromParent();mesh.dispose();}
    rubble.clear();
    chips.length=clouds.length=marks.length=blasts.length=fallen.length=carWrecks.length=0;ruins.clear();time=0;
    if(opaque)for(const m of [opaque,oil,bright,billows,haze,wheels,glass,...wreckMeshes()])if(m){m.count=0;m.visible=false;}
  }
  return {build,scatter,plume,carBlast,aircraftBlast,scar,collapse,toppleProp,flameExtent,trafficWreck,parkCarWreck,explodeCarWreck,joltCarWreck,update,reset,layer,fallenCount:()=>fallen.length,carWreckCount:()=>carWrecks.length};
})();
