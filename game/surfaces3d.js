/* 批次共用一张可平铺的线性纹理。动态模型用自身坐标，静态模型用世界坐标。
   材质保留原有的颜色、贴花、阴影和天气控制。 */
const SURFACE3 = (function(){
  // Shared with the Godot shader. Untextured batches may store a single
  // finish per triangle in UV.x without splitting by finish or re-indexing.
  const codes=Object.freeze({plaster:1,rough:1,stone:2,asphalt:3,wood:4,cloth:5,fur:6,
    metal:7,gloss:8,glass:9,foliage:10,interior:11,loftWall:12,water:19,
    matte:20,skin:21,eye:22,rubber:23,mixedProp:24});
  const bindings = new WeakMap();
  let grain, sky;
  function detail(){
    if (grain) return grain;
    const n=256, data=new Uint8ClampedArray(n*n*4);
    let seed=794237;
    function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    const lattice=Float32Array.from({length:n*n},()=>rand()-.5);
    function noise(x,y,wx,wy){
      const i=Math.floor(x),j=Math.floor(y),a=i&(wx-1),b=j&(wy-1),c=(i+1)&(wx-1),d=(j+1)&(wy-1);
      x-=i; y-=j;
      x=x*x*(3-2*x); y=y*y*(3-2*y);
      return (1-y)*((1-x)*lattice[b*n+a]+x*lattice[b*n+c])+y*((1-x)*lattice[d*n+a]+x*lattice[d*n+c]);
    }
    for(let j=0,k=0;j<n;j++) for(let i=0;i<n;i++){
      const x=i/n,y=j/n, pore=rand()-.5;
      const large=noise(8*x,8*y,8,8),small=noise(64*x,64*y,64,64);
      const ring=y+.042*noise(4*x,8*y,4,8)+.006*noise(16*x,32*y,16,32);
      const growth=Math.sin(2*Math.PI*ring*27);
      data[k++]=128+78*large+102*small+86*pore; // 碎石、抹灰
      data[k++]=136+26*growth-51*Math.pow(Math.max(0,growth),4)+
        62*noise(8*x,128*ring,8,128)+pore*35; // 木纤维
      data[k++]=128+117*pore+58*((i+j)&1)-29+33*large; // 织物
      data[k++]=128+133*noise(128*x,16*y,128,16)+65*noise(256*x,32*y,256,32)+36*pore; // 毛、拉丝
    }
    grain=new THREE.DataTexture(new Uint8Array(data.buffer),n,n,THREE.RGBAFormat);
    grain.name='磨砂 / 木纹 / 织纹 / 拉丝';
    grain.wrapS=grain.wrapT=THREE.RepeatWrapping;
    grain.generateMipmaps=true;
    grain.minFilter=THREE.LinearMipmapLinearFilter;
    grain.magFilter=THREE.LinearFilter;
    grain.anisotropy=4; grain.needsUpdate=true;
    return grain;
  }

  // 低分辨率夜景反射，无需下载全景图或每帧渲染反射。
  function reflection(){
    if(sky) return sky;
    const w=128,h=64,data=new Uint8ClampedArray(w*h*4);
    for(let y=0,k=0;y<h;y++) for(let x=0;x<w;x++){
      const a=y/h-.5,block=Math.floor(x/7),roof=.03+.105*Math.abs(Math.sin(block*4.3));
      const lamp=(x%7===1||x%7===4) && y%3===1 && a>-.03 && a<roof && (x+y)%4;
      const b=a>roof ? 1-.92*a : .16;
      const strip=120*Math.exp(-Math.pow((a-.22)*18,2))*Math.pow(Math.sin((x+.7)*Math.PI/32),12);
      data[k++]=(lamp?230:47*b)+strip;
      data[k++]=(lamp?174:61*b)+strip;
      data[k++]=(lamp?112:89*b)+strip;
      data[k++]=255;
    }
    sky=new THREE.DataTexture(new Uint8Array(data.buffer),w,h,THREE.RGBAFormat);
    sky.mapping=THREE.EquirectangularReflectionMapping;
    sky.magFilter=sky.minFilter=THREE.LinearFilter;
    sky.needsUpdate=true;
    return sky;
  }

  // 纹理坐标不依赖 UV，批处理和实例化共用同一物理尺度。
  const kinds={
    plaster:[.88,.88,.38,0,0,0],stone:[1.25,1.25,.53,0,0,0],
    asphalt:[1.35,1.35,.62,0,0,0],wood:[.67,1.45,.06,.69,0,0],
    cloth:[3.7,3.7,.1,0,.47,0],fur:[2.6,3,.11,0,0,.54],
    metal:[.92,1.4,.08,0,0,.15],gloss:[1,1,.055,0,0,.03],
    glass:[.55,.55,.045,0,0,0],foliage:[1.55,1.55,.48,0,.14,0]
  };
  const floorShader=`
    vec4 smCell = texture2D(smPlan,(smPoint.xz-smArea.xy)*smArea.zw)*255.;
    float smType = floor(smCell.r+.5);
    vec2 smIn = fract(smPoint.xz);
    vec2 smWallL = mix(vec2(1.),smIn,mod(floor(smCell.gb+.5),2.));
    vec2 smWallR = mix(vec2(1.),1.-smIn,step(vec2(1.5),smCell.gb));
    vec2 smWall = min(smWallL,smWallR);
    float smOcclusion = 1.-.31*(1.-smoothstep(0.,.28,min(smWall.x,smWall.y)));
    vec2 smXZ = smPoint.xz;
    vec4 smGrain = texture2D(smDetail,smXZ*vec2(.7,1.32))-.5;
    float smChange = .45*smGrain.r;
    float smFinish = .055;
    float smHeight = .00072*smGrain.r;
    vec2 smAA = max(fwidth(smXZ),vec2(.0001));
    float smNear = 1.-smoothstep(.009,.048,max(smAA.x,smAA.y));
    if(smType==1. || smType==2. || smType==5.){
      bool smBoard = smType==1.;
      vec2 smSize = smBoard ? vec2(1.74,.18) : vec2(.5);
      vec2 smId = smXZ/smSize;
      if(smBoard) smId.x+=fract(floor(smId.y)*.381966+sin(floor(smId.y)*7.3)*.125);
      vec2 smDist = abs(fract(smId+.5)-.5)*smSize;
      float smWidth = smBoard ? .0016 : .003;
      vec2 smGap = 1.-smoothstep(vec2(smWidth)-.5*smAA,vec2(smWidth)+.5*smAA,smDist);
      float smJoint = max(smGap.x,smGap.y)*smNear;
      vec2 smIdx = fract(floor(smId)*vec2(.1031,.11369));
      float smTint = fract((smIdx.x+smIdx.y+1.)*(smIdx.x*13.07+smIdx.y*7.37))-.5;
      smChange = (smBoard ? .74*smGrain.g+.16*smTint :
        (smType==5. ? .39 : .14)*smGrain.r+.066*smTint) - smJoint*.42;
      smHeight = .00024*smGrain.g - smJoint*.0014;
      smFinish = (smBoard ? .035 : (smType==5. ? .12 : -.13)) + .18*smJoint;
    } else if(smType==3.){
      smChange = .4*smGrain.b+.18*smGrain.r; smFinish=.29;
    } else if(smType==4.){
      smChange = .85*smGrain.r+.46*smGrain.a; smFinish=.26;
    } else if(smType==6.){
      smChange = .71*smGrain.r+.23*smGrain.b; smFinish=-.06;
    }
    diffuseColor.rgb*=smOcclusion*(1.+smChange);
  `;
  // 室内木护墙板按世界坐标连续排布，隔断被打穿时所有饰面随墙体一起移除。
  const wallShader=`
    float smY=smPoint.y-smLevel;
    float smAlong=smPoint.x+smPoint.z;
    vec2 smWallUV=vec2(smAlong,smY);
    vec2 smFilter=max(fwidth(smWallUV),vec2(.0001));
    float smBoard=abs(fract(smAlong/.165+.5)-.5)*.165;
    float smNail=1.-smoothstep(.001-smFilter.x*.5,.001+smFilter.x*.5,smBoard);
    float smRail=1.-smoothstep(.017-smFilter.y,.017+smFilter.y,abs(smY-.736));
    float smPlank=1.-smoothstep(.725-smFilter.y,.725+smFilter.y,smY);
    float smBase=1.-smoothstep(.101-smFilter.y,.101+smFilter.y,smY);
    vec4 smGrain=texture2D(smDetail,smWallUV*vec2(.69,.82))-.5;
    float smWood=texture2D(smDetail,smWallUV.yx*vec2(.73,1.44)).g-.5;
    vec3 smPaint=vec3(.335,.249,.196)*(1.+smWood*.82-smNail*.37);
    float smTop=smLevel>.1?2.45:2.7;
    float smCornice=1.-smoothstep(.005,.043,abs(smY-smTop+.081));
    diffuseColor.rgb*=mix(vec3(1.+smGrain.r*.215),smPaint,smPlank);
    diffuseColor.rgb*=1.-.382*smRail-.262*smCornice-.31*smBase;
    diffuseColor.rgb*=.69+.31*smoothstep(0.,.23,min(smY,smTop-smY));
    float smHeight=smPlank*(.00075*smWood-smNail*.0012)+.004*smRail+.0037*smCornice;
    float smFinish=-.139*smPlank;
  `;
  // 屏幕导数合成切平面扰动，旋转镜头时凹缝的明暗保持一致。
  const relief=`
    vec3 smDx=dFdx(-vViewPosition), smDy=dFdy(-vViewPosition);
    vec3 smRx=cross(smDy,normal), smRy=cross(normal,smDx);
    float smDet=dot(smDx,smRx);
    vec3 smGrad=dFdx(smHeight)*smRx+dFdy(smHeight)*smRy;
    normal=normalize(normal-smGrad*sign(smDet)/max(abs(smDet),.0000001));
  `;
  // 共享 uniform 避免每次改变天气、昼夜、画质都重新编译整城材质。
  const weather={value:new THREE.Vector4()},skyLight={value:new THREE.Color()},
    sun={value:new THREE.Vector3()},groundWet={value:0};
  function updateWeather(){
    const s=DAY3.view;
    weather.value.set(s.day,s.wet*(1-s.indoor),DAY3.level,DAY3.elapsed);
    groundWet.value=s.wet*(1-(G.weather?.snowCover||0));
    skyLight.value.copy(DAY3.horizon).lerp(DAY3.zenith,.43);
    sun.value.copy(s.key);
  }
  const dampRoad=`
    vec2 smQ=smPoint.xz;
    float smPond=smoothstep(-.55,1.1,sin(smQ.x*2.8+sin(smQ.y*4.))+sin(smQ.y*2.2+sin(smQ.x*4.1))+
      .36*sin(dot(smQ,vec2(8.,3.))));
    float smWater=smWeather.z>.5?smPond*.78+.22:.44;
    smWater*=smGroundWet;
    diffuseColor.rgb*=1.-.32*smWater;
    smFinish-=.48*smWater;
    smHeight*=1.-.76*smWater;
    if(smWater>.35 && smWeather.z>1.5){
      vec2 smTile=smQ*2.6;
      float smSeed=fract(dot(floor(smTile),vec2(.317,.823)));
      float smPhase=fract(smWeather.w*1.7+smSeed*17.);
      float smDist=length(fract(smTile)-.5);
      float smRing=sin(65.*(smDist-smPhase*.52))*smoothstep(0.,.12,smPhase)*
        (1.-smoothstep(.20,.48,smDist))*(1.-smoothstep(.0,.15,abs(smDist-smPhase*.5)));
      smHeight+=.00065*smRing*smWater;
    }`;
  const coatShader=`
    vec3 smV=normalize(vViewPosition);
    float smRim=pow(1.-abs(dot(smV,normal)),2.6);
    float smLight=max(.0,dot(normal,mat3(viewMatrix)*smSun));
    float smBack=max(.0,dot(-smV,mat3(viewMatrix)*smSun));
    float smEar=smoothstep(.09,.24,diffuseColor.r-diffuseColor.g)*smoothstep(.2,.63,diffuseColor.r);
    outgoingLight+=diffuseColor.rgb*(.11+.46*smLight)*smRim*(1.-.38*smWeather.y);
    outgoingLight+=vec3(.44,.076,.042)*smEar*(.18+.82*smBack)*smWeather.x;
    outgoingLight+=vec3(.55,.64,.69)*pow(smLight,9.)*smWeather.y*.055;`;
  const polish=`
    vec3 smV=normalize(vViewPosition);
    float smF=pow(1.-abs(dot(normal,smV)),4.);
    vec3 smR=inverseTransformDirection(reflect(-smV,normal),viewMatrix);
    vec3 smWorld=mix(vec3(.048,.042,.041),smSky,smoothstep(-.17,.58,smR.y));
    float smSunspot=pow(max(0.,dot(smSun,smR)),110.);
    outgoingLight+=(smWorld*(smF*.54+.06)+smSunspot*vec3(.83,.69,.51)*smWeather.x)*smSheen;`;
  // 在沿街窗的原有窗框、百叶和帘影上叠加天光。日间的玻璃反射取自
  // 同一片天空，夜间回到各户自己的室内灯色。保留原材质供破口裁切复用。
  function pane(mat){
    if(!mat||bindings.has(mat))return;
    mat.tideSurface={kind:'glass'};bindings.set(mat,{});
    const key=mat.customProgramCacheKey(),before=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=>key+'|daylit-window';
    mat.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      Object.assign(shader.uniforms,{smWeather:weather,smSky:skyLight,smSun:sun});
      const vary='varying vec3 smPaneEye,smPaneN;\n';
      shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        smPaneEye=-mvPosition.xyz;
        vec3 smFace=normal;
        #ifdef USE_INSTANCING
          smFace=mat3(instanceMatrix)*smFace;
        #endif
        smPaneN=normalMatrix*smFace;
      `);
      shader.fragmentShader=vary+'uniform vec4 smWeather;uniform vec3 smSky,smSun;\n'+
        shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 smV=normalize(smPaneEye),smN=normalize(smPaneN);
          vec3 smRay=inverseTransformDirection(reflect(-smV,smN),viewMatrix);
          float smF=pow(clamp(1.-abs(dot(smV,smN)),0.,1.),3.);
          float smY=dot(diffuseColor.rgb,vec3(.25,.62,.13));
          float smFrame=smoothstep(.005,.077,smY);
          float smStrips=smoothstep(-.28,.43,smRay.y);
          vec3 smRef=mix(vec3(.025,.052,.092),smSky,.08+.49*smStrips);
          smRef+=pow(max(0.,dot(smRay,smSun)),275.)*vec3(1.,.72,.51)*.55;
          vec3 smGlass=smRef*(.23+.77*smFrame)*(.54+.30*smF+smY)+
            smY*vec3(.14,.22,.29)+diffuseColor.rgb*.13;
          diffuseColor.rgb=mix(diffuseColor.rgb,smGlass,smWeather.x*.95);
        `);
    };
    mat.needsUpdate=true;
  }

  // 电视上的潮湾天气画面与室外同步。每个电视共用一份材质，无额外相机或贴图。
  function television(){
    return new THREE.ShaderMaterial({
      name:'Tide TV',toneMapped:false,uniforms:{smWeather:weather,smSky:skyLight},
      vertexShader:`
        varying vec2 screenUV;
        void main(){
          screenUV=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 screenUV;
        uniform vec4 smWeather;
        uniform vec3 smSky;
        void main(){
          vec2 p=screenUV;float day=smWeather.x,t=smWeather.w;
          vec3 c=mix(vec3(.016,.03,.09),smSky*.68+.09,.77-.41*p.y);
          vec2 s=(p-vec2(.72,.67))*vec2(1.778,1.);
          float disc=1.-smoothstep(.13,.146,length(s));
          c=mix(c,mix(vec3(.5,.81,1.),vec3(1.,.69,.21),day),disc);
          float n=floor((p.x+t*.002)*19.);
          float top=.29+.27*fract(sin(n*4.24)*137.);
          vec3 tower=mix(vec3(.013,.051,.1),vec3(.032,.099,.17),fract(n*.39));
          if(p.y<top){
            vec2 w=fract(vec2((p.x+t*.002)*57.,p.y*27.));
            c=tower+.17*vec3(.76,.72,.44)*step(.7,w.x)*step(.57,w.y)*(1.-.75*day);
          }
          if(p.y<.22)c=mix(vec3(.024,.092,.13),vec3(.034,.21,.31),day)+
            .055*sin(108.*p.y+t+sin(25.*p.x));
          if(p.y<.115)c=vec3(.026,.075,.116);
          if(p.y>.05&&p.y<.085&&fract(p.x+t*.047)<.35)c=vec3(.28,.62,.61);
          if(p.x>.06&&p.x<.19&&p.y>.81&&p.y<.91)c=vec3(.77,.23,.16);
          gl_FragColor=vec4(c*(.83+.028*sin(t*4.15)+.012*sin(t*13.7)),1.);
          #include <encodings_fragment>
        }`
    });
  }

  function coat(mesh,length,count){
    mesh.userData.furLength=length;
    if(!window.DAY3)return;
    // 按三角形面积分配细小的毛束。根跟随躯干几何，尖端向后倾斜并随湿度贴伏。
    const g=mesh.geometry,{position:p,normal:n,color:c}=g.attributes,index=g.index;
    const at=i=>index?index.getX(i):i;
    const area=[],a=new THREE.Vector3(),b=a.clone(),d=a.clone(),vec=a.clone();
    const countT=(index?.count||p.count)/3;
    let total=0;
    for(let i=0;i<countT;i++){
      a.fromBufferAttribute(p,at(3*i));b.fromBufferAttribute(p,at(3*i+1)).sub(a);
      d.fromBufferAttribute(p,at(3*i+2)).sub(a);total+=b.cross(d).length();area.push(total);
    }
    const points=[],colors=[],normals=[],tips=[],random=rng3(8031);
    for(let i=0;i<count;i++){
      let lo=0,hi=countT-1;const r=random()*total;
      while(lo<hi){const mid=(lo+hi)>>1;if(area[mid]<r)lo=mid+1;else hi=mid;}
      const u=Math.sqrt(random()),v=random();
      const blend=(t,target)=>target.fromBufferAttribute(t,at(lo*3)).multiplyScalar(1-u)
        .addScaledVector(vec.fromBufferAttribute(t,at(lo*3+1)),u*(1-v))
        .addScaledVector(vec.fromBufferAttribute(t,at(lo*3+2)),u*v);
      blend(p,a);blend(n,b).normalize();blend(c,d).multiplyScalar(.73+random()*.52);
      const l=length*(.46+.66*random());
      const drift=(random()-.5)*.53;
      for(const k of [0,1]){
        points.push(a.x,a.y,a.z);normals.push(b.x,b.y,b.z);
        colors.push(d.x,d.y,d.z);
        tips.push(k*l,k*l*drift,i/count);
      }
    }
    const geo=new THREE.BufferGeometry();
    for(const [name,arr] of Object.entries({position:points,color:colors,normal:normals,tip:tips}))
      geo.setAttribute(name,new THREE.Float32BufferAttribute(arr,3));
    const mat=new THREE.ShaderMaterial({
      uniforms:{smWeather:weather,smSun:sun},transparent:true,depthWrite:false,vertexColors:true,
      vertexShader:`
        attribute vec3 tip;
        varying vec4 col;
        uniform vec4 smWeather;
        uniform vec3 smSun;
        void main(){
          vec3 flow=vec3(0.,-.24,-1.);
          vec3 tang=flow-normal*dot(flow,normal);
          float tl=max(length(tang),.0001);
          vec3 strand=normal*tip.x*(.26-.14*smWeather.y)+(tang/tl)*tip.x*.78+vec3(tip.y*.45,0.,0.);
          vec4 pos=modelViewMatrix*vec4(position+strand,1.);
          float rim=max(0.,1.-abs(dot(normalize(normalMatrix*normal),normalize(-pos.xyz))));
          float lambert=max(0.,dot(normalize(normalMatrix*normal),mat3(viewMatrix)*smSun));
          float alpha=(.06+.36*rim)*(1.-smoothstep(1.7,4.5,-pos.z));
          if(tip.z>smWeather.z-1.57)alpha=0.;
          col=vec4(color*(.66+.24*smWeather.x+.42*lambert),alpha);
          gl_Position=projectionMatrix*pos;
        }`,
      fragmentShader:`
        varying vec4 col;
        void main(){
          gl_FragColor=col;
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`
    });
    const hairs=new THREE.LineSegments(geo,mat);
    hairs.name='coat:guard-hairs';hairs.raycast=()=>{};
    // 三角形选择已经打散，缩短提交区间可以降低密度而不秃掉某个部位。
    hairs.onBeforeRender=()=>geo.setDrawRange(0,2*Math.floor(count*[0,0,.43,1][DAY3.level]));
    mesh.add(hairs);
    return hairs;
  }
  function apply(m,kind,local=false,plan=null){
    if(!m || bindings.has(m)) return m;
    const q=kinds[kind] || kinds.plaster,wall=kind==='interior'||kind==='loftWall';
    const previous=m.onBeforeCompile,baseKey=m.customProgramCacheKey();
    const fur=kind==='fur',street=kind==='asphalt',pbr=m.isMeshStandardMaterial;
    const sheen=({glass:.82,metal:.54,gloss:.27})[kind]||0;
    if(m.isMeshStandardMaterial && !m.envMap && (kind==='gloss'||kind==='metal'||kind==='glass')){
      m.envMap=reflection(); m.envMapIntensity=kind==='metal' ? .52 : .39;
    }
    m.tideSurface={kind,plan,local}; bindings.set(m,{plan});
    m.customProgramCacheKey=()=>baseKey+'|surface-'+(plan?'floor':wall?'wall':local?'local':'world')+(fur?'|fur':street?'|street':sheen?'|polish':'');
    m.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer);
      shader.uniforms.smDetail={value:detail()};
      Object.assign(shader.uniforms,{smWeather:weather,smSky:skyLight,smSun:sun,smGroundWet:groundWet,
        smSheen:{value:sheen},smRelief:{value:({stone:.0017,plaster:.00093,asphalt:.0023,fur:.00053,cloth:.00073,wood:.00049})[kind]||.00018}});
      if(wall)shader.uniforms.smLevel={value:kind==='loftWall'?FLOOR1_Y:0};
      shader.uniforms.smScale={value:new THREE.Vector2(q[0],q[1])};
      shader.uniforms.smGain={value:new THREE.Vector4(q[2],q[3],q[4],q[5])};
      if(plan){
        shader.uniforms.smPlan={value:plan.tex};
        shader.uniforms.smArea={value:plan.area};
      }
      // 织物采样跟随关节的局部坐标，避免迈步时纹理在衣服上滑动。
      const src=local ? 'smPoint=position;' : `
        vec4 smPos=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          smPos=instanceMatrix*smPos;
        #endif
        smPoint=(modelMatrix*smPos).xyz;`;
      shader.vertexShader='varying vec3 smPoint;\n'+shader.vertexShader.replace(
        '#include <project_vertex>', '#include <project_vertex>\n'+src);
      const color=plan ? floorShader : wall ? wallShader : `
        vec2 smUV=smPoint.xz+smPoint.y*vec2(.49,.86);
        vec4 smGrain=texture2D(smDetail,smUV*smScale)-.5;
        float smChange=dot(smGrain,smGain);
        float smFinish=smChange*.35;
        float smHeight=smChange*smRelief;
        diffuseColor.rgb*=1.+smChange;
        ${fur?`
          float smTress=texture2D(smDetail,smPoint.xz*vec2(9.,1.73)+smPoint.y*vec2(5.,.55)).a-.5;
          diffuseColor.rgb*=(1.+smTress*.48)*(1.-smWeather.y*.23);
          smHeight+=smTress*.00068;
          smFinish-=smWeather.y*.38;`:''}
        ${street?dampRoad:''}`;
      shader.fragmentShader='uniform vec4 smWeather; uniform vec3 smSky,smSun; uniform float smSheen,smRelief,smGroundWet;\n'+
        'varying vec3 smPoint;\nuniform sampler2D smDetail;\nuniform vec2 smScale;\nuniform vec4 smGain;\n'+
        (wall?'uniform float smLevel;\n':'')+
        (plan?'uniform sampler2D smPlan;\nuniform vec4 smArea;\n':'')+
        shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n'+color+(plan?'\nif(smType==6.||smType==5.){'+dampRoad+'}':''))
          .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+smFinish,.045,1.);');
      if(pbr && (fur||sheen))shader.fragmentShader=shader.fragmentShader.replace(
        '#include <output_fragment>',(fur?coatShader:polish)+'\n#include <output_fragment>');
      if(pbr) shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+relief);
    };
    m.needsUpdate=true;
    return m;
  }
  const floorCodes={'.':1,'*':1,w:1,b:1,h2:1,c2:1,',':2,k2:2,r:3,b2:3,z:4,o:4,g:4,y:5,t:5,c:5,a:5,'=':6};
  function ground(m,grid,x,z,w,h,originX=x,originZ=z){
    const data=new Uint8Array(4*w*h),tex=new THREE.DataTexture(data,w,h,THREE.RGBAFormat);
    const plan={tex,area:new THREE.Vector4(originX,originZ,1/w,1/h)};
    function solid(i,j){const ch=grid[j]?.[i];return +(ch==='#'||ch==='V');}
    function set(i,j,ch){
      const a=((j-z)*w+i-x)*4;
      data[a]=floorCodes[ch]||0;
      data[a+1]=solid(i-1,j)+2*solid(i+1,j);
      data[a+2]=solid(i,j-1)+2*solid(i,j+1);
      data[a+3]=255;
    }
    for(let j=z;j<z+h;j++)for(let i=x;i<x+w;i++)set(i,j,grid[j]?.[i]);
    tex.needsUpdate=true;
    plan.update=(i,j,ch)=>{
      if(i<x||j<z||i>=x+w||j>=z+h) return;
      grid[j][i]=ch;
      for(let b=Math.max(z,j-1);b<=Math.min(z+h-1,j+1);b++)
        for(let a=Math.max(x,i-1);a<=Math.min(x+w-1,i+1);a++)set(a,b,grid[b][a]);
      tex.needsUpdate=true;
    };
    m.addEventListener('dispose',()=>tex.dispose());
    return apply(m,'stone',false,plan);
  }
  function update(m,i,j,ch){ bindings.get(m)?.plan?.update(i,j,ch); }
  function group(mats,kinds,local=false){
    for(const name in kinds)if(mats[name])apply(mats[name],kinds[name],local);
  }
  return {apply,group,ground,update,updateWeather,coat,pane,television,detail,codes};
})();
window.SURFACE3=SURFACE3;
