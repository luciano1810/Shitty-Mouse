function fixtureLamps(cityPart,kit){
  const {BUILDERS, bases, emit, itPhase, itR, shade}=kit;
  const collar=FORM3.loft('y',[[0,.17,.17],[.038,.173,.173],[.054,.136,.136],
    [.152,.097,.097],[.17,.099,.099]],9).toNonIndexed();
  // 小五金只写入父件的材质分区，不改变灯杆或站台接触形状。
  const trim=(B,x,y,z,w,h,d,col,yaw=0,pitch=0,roll=0)=>
    emit(B.bucket('metal'),bases().box,B.localM(x,y,z,w,h,d,yaw,pitch,roll),col);
  const visor=new THREE.CylinderGeometry(.147,.144,.143,10,1,true,-Math.PI*.46,Math.PI*.92).toNonIndexed();
  visor.rotateX(-Math.PI/2);
  BUILDERS.streetlamp = function (B, it){
    const P = it.pal, kind = it.kind;
    const tall = kind === 'downtown' ? 6.4 : kind === 'industrial' ? 5.9 : kind === 'waterfront' ? 5.2 : kind === 'civic' ? 4.9 : 4.4;
    const double = kind === 'downtown' || (kind === 'commercial' && itR(it, 2) < 0.5);
    const arm = kind === 'downtown' ? 1.0 : 0.78;
    const metal = P.metal, dark = P.metal2;
    B.cyl('metal', 0, 0.16, 0, 0.23, 0.32, dark, 8);
    B.cyl('metal', 0, tall / 2, 0, 0.075, tall, metal, 7);
    B.cyl('metal', 0, 0.55, 0, 0.11, 0.24, metal, 7);
    emit(B.bucket('metal'),collar,B.localM(0,.311,0,1,1,1),metal);
    for(const i of [-1,1])for(const j of [-1,1])trim(B,.137*i,.328,j*.137,.042,.026,.041,dark);
    const sides = double ? [1, -1] : [1];
    for (const s of sides){
      B.cyl('metal', s * arm / 2, tall - 0.16, 0, 0.055, arm, metal, 6, 0, 0, Math.PI / 2);
      B.cyl('metal', s * arm, tall - 0.30, 0, 0.045, 0.30, metal, 6);
      B.box('metal', s * (arm + 0.10), tall - 0.34, 0, 0.52, 0.14, 0.30, dark, 0, 0, 0);
      B.box('glow', s * (arm + 0.10), tall - 0.42, 0, 0.38, 0.05, 0.22, P.sodium, 0, 0, 0);
      B.bulb(s * (arm + 0.10), tall - 0.53, 0, P.sodium, itPhase(it, s + 4), kind === 'downtown' ? 0.22 : 0.18);
      B.pool(s * (arm + 0.10), 0, kind === 'downtown' ? 3.6 : kind === 'industrial' ? 3.1 : 2.8, P.pool);
    }
    if (kind === 'downtown' || kind === 'commercial'){
      for(const y of [tall-1.446,tall-2.054]){
        trim(B,.172,y,0,.365,.042,.047,dark);
        trim(B,.34,y,0,.047,.044,.592,metal);
      }
      B.box('solid', 0.34, tall - 1.75, 0, 0.03, 0.62, 0.52, P.accent, 0, 0, 0);
      B.box('solid', 0.34, tall - 1.75, 0, 0.035, 0.16, 0.54, [0.92, 0.92, 0.88], 0, 0, 0);
    }
    if (kind === 'residential'){
      B.box('metal', 0, tall - 1.2, 0, 0.05, 0.55, 0.36, dark, 0, 0, 0);
      B.sign(0, tall - 1.2, 0.19, 0.30, 0.34, 9, [1, 1, 1], 0, 0);
    }
  };

  BUILDERS.trafficlight = function (B, it){
    const P = it.pal;
    const H = 4.35;
    B.cyl('metal', 0, 0.14, 0, 0.24, 0.28, P.metal2, 8);
    B.cyl('metal', 0, H / 2, 0, 0.085, H, P.metal, 8);
    emit(B.bucket('metal'),collar,B.localM(0,.278,0,1.25,1.047,1.25),P.metal);
    trim(B,.437,H-.351,0,1.016,.052,.059,P.metal2,0,0,.487);
    for(const y of [H-.574,H-.124])trim(B,0,y,0,.207,.093,.208,P.metal2);
    B.cyl('metal', 1.25, H - 0.12, 0, 0.065, 2.5, P.metal, 7, 0, 0, Math.PI / 2);
    B.box('metal', 0, H - 0.08, 0, 0.12, 0.12, 0.12, P.metal2, 0, 0, 0);
    B.box('solid', 2.30, H - 0.68, -0.02, 0.46, 1.16, 0.10, [0.05, 0.06, 0.06], 0, 0, 0);
    B.box('solid', 2.30, H - 0.68, 0.06, 0.38, 1.04, 0.32, [0.08, 0.09, 0.09], 0, 0, 0);
    const sigColors = [[1.0, 0.24, 0.12], [1.0, 0.78, 0.18], [0.22, 0.96, 0.46]];
    const axis = Math.abs(Math.cos(it.rot || 0)) > 0.7 ? 0 : 1;
    for (let i = 0; i < 3; i++){
      const y = H - 0.31 - i * 0.34;
      B.cyl('solid', 2.30, y, 0.23, 0.13, 0.035, [0.10, 0.11, 0.10], 10, 0, Math.PI / 2);
      emit(B.bucket('metal'),visor,B.localM(2.3,y,.286,1,1,1),P.metal2);
      B.bulb(2.30, y, 0.25, sigColors[i], 0, 0.115, { signal: i, axis: axis });
    }
    for(const y of [2.415,2.697]){
      trim(B,.17,y,.019,.355,.038,.046,P.metal);
      trim(B,.318,y,.113,.041,.038,.208,P.metal);
    }
    trim(B,.32,2.811,.237,.048,.134,.06,P.metal2);
    trim(B,.32,2.861,.272,.263,.261,.066,P.metal2);
    B.box('solid', 0.32, 2.55, 0.24, 0.30, 0.46, 0.14, [0.06, 0.07, 0.07], 0, 0, 0);
    B.bulb(0.32, 2.50, 0.32, [0.25, 1.0, 0.55], 0, 0.085, { signal: 2, axis: 1 - axis });
    B.sign(0.32, 2.86, 0.314, 0.22, 0.22, 3, [1, 1, 1], 0, 0);
    B.pool(0, 0, 1.8, [1.0, 0.55, 0.28]);
  };

  BUILDERS.crosswalkSign = function (B, it){
    const P = it.pal;
    B.cyl('metal', 0, 0.10, 0, 0.16, 0.20, P.metal2, 7);
    B.cyl('metal', 0, 1.25, 0, 0.055, 2.5, P.metal, 7);
    B.box('solid', 0, 2.14, -0.02, 0.72, 0.72, 0.08, [0.05, 0.06, 0.07], 0, 0, 0);
    B.sign(0, 2.14, 0.035, 0.64, 0.64, 3, [1, 1, 1], 0, 0);
    B.sign(0, 1.52, 0.03, 0.60, 0.30, 10, [1, 1, 1], 0, 0);
    B.sphere('glow', 0, 2.58, 0, 0.08, 0.08, 0.08, [1.0, 0.82, 0.30], 0);
    B.pool(0, 0, 0.9, [1.0, 0.82, 0.36]);
  };

  BUILDERS.busStop = function (B, it){
    const P = it.pal;
    const metal = P.metal, dark = P.metal2;
    B.box('solid', 0, 0.035, 0, 3.15, 0.05, 1.25, [0.18, 0.19, 0.20], 0, 0, 0);
    for (const s of [-1, 1]){
      B.cyl('metal', s * 1.35, 1.25, -0.42, 0.06, 2.5, metal, 7);
    }
    B.box('metal', 0, 2.55, -0.10, 3.25, 0.12, 1.55, dark, 0, 0, 0);
    B.box('solid', 0, 2.64, -0.10, 3.05, 0.05, 1.35, P.accent, 0, 0, 0);
    B.box('glass', 0, 1.45, -0.64, 2.75, 1.85, 0.05, [0.52, 0.74, 0.80], 0, 0, 0);
    B.box('metal', 0, 2.35, -0.64, 2.85, 0.08, 0.08, metal, 0, 0, 0);
    B.box('metal', 0, 0.95, -0.64, 2.85, 0.06, 0.06, metal, 0, 0, 0);
    B.box('solid',-.45,.451,-.12,1.5,.072,.48,dark);
    for(let j=0;j<3;j++){
      trim(B,-.45,.486,-.282+.16*j,1.532,.042,.146,shade(P.wood,.866+j*.094));
      trim(B,-.45,.631+j*.14,-.372-.037*j,1.525,.127,.046,shade(P.wood,1-.062*j),0,-.24);
    }
    for(const side of [-1,1]){
      trim(B,-.45+side*.58,.707,-.405,.046,.579,.044,dark,0,-.24);
      const x=side*1.35;
      trim(B,x,1.416,-.54,.083,1.993,.194,dark);
      trim(B,x,2.196,-.211,.061,.914,.058,dark,0,.88);
      trim(B,x,2.454,-.114,.082,.078,1.396,metal);
      trim(B,x,.133,-.42,.216,.151,.219,dark);
    }
    for(const s of [-1,1])B.box('metal',-.45+s*.58,.224,-.12,.08,.448,.42,dark);
    B.box('solid', 1.48, 1.55, -0.42, 0.16, 2.3, 0.62, P.accent, 0, 0, 0);
    for(const side of [-1,1]){
      const x=1.48+side*.085;
      B.sign(x,2.262,-.42,.519,.519,0,[1,1,1],side*Math.PI*.5,0);
      trim(B,x,1.387,-.42,.011,.989,.541,[.87,.82,.664]);
      for(let j=0;j<5;j++)trim(B,x+side*.009,1.728-.157*j,-.42,.012,j?.029:.071,j%2?.292:.388,dark);
    }
    trim(B,-.26,2.10,-.602,1.561,.515,.043,dark);
    B.sign(-.26,2.10,-.573,1.404,.452,P.plate??16,[1,1,1],0,0);
    B.box('glow', 0, 2.47, 0.55, 2.4, 0.035, 0.06, [1.0, 0.92, 0.72], 0, 0, 0);
    B.bulb(0, 2.44, 0.55, [1.0, 0.90, 0.70], itPhase(it, 5), 0.09);
    B.pool(0, 0, 1.8, [1.0, 0.84, 0.52]);
  };

  BUILDERS.bench = function (B, it){
    const P = it.pal;
    const wood = P.wood, metal = P.metal2;
    const back = itR(it, 2) > 0.32;
    for (let i = 0; i < 3; i++){
      B.box('solid', 0, 0.44, -0.17 + i * 0.17, 1.78, 0.055, 0.14, wood, 0, 0, 0);
    }
    if (back){
      for (let i = 0; i < 3; i++){
        B.box('solid', 0, 0.62 + i * 0.17, -0.30 - i * 0.035, 1.78, 0.11, 0.055, wood, 0, 0.10, 0);
      }
      B.box('metal', -0.70, 0.65, -0.36, 0.07, 0.62, 0.07, metal, 0, 0.10, 0);
      B.box('metal', 0.70, 0.65, -0.36, 0.07, 0.62, 0.07, metal, 0, 0.10, 0);
    }
    for (const s of [-1, 1]){
      B.box('metal', s * 0.72, 0.22, 0.02, 0.08, 0.42, 0.52, metal, 0, 0, 0);
      B.box('metal', s * 0.72, 0.40, 0.02, 0.12, 0.05, 0.64, metal, 0, 0, 0);
      B.box('metal', s * 0.88, 0.52, 0.02, 0.06, 0.08, 0.58, metal, 0, 0, 0);
    }
  };

  BUILDERS.trash = function (B, it){
    const P = it.pal;
    const body = itR(it, 1) > 0.5 ? [0.16, 0.28, 0.22] : [0.20, 0.24, 0.30];
    B.cyl('solid',0,.442,0,.34,.859,body,16);
    B.cyl('metal',0,.035,0,.35,.07,P.metal2,16);
    B.cyl('solid', 0, 0.89, 0, 0.36, 0.09, [0.10, 0.11, 0.12], 9);
    B.cyl('metal', 0, 0.96, 0, 0.12, 0.10, P.metal, 7);
    B.box('solid', 0, 0.80, 0.30, 0.34, 0.20, 0.06, [0.06, 0.07, 0.07], 0, 0, 0);
    B.cyl('metal', 0, 0.22, 0, 0.35, 0.04, P.metal2, 9);
    B.box('solid',.101,.529,.321,.135,.135,.019,[.65,.75,.55],.298,0,0);
  };

  BUILDERS.hydrant = function (B, it){
    const red = itR(it, 1) > 0.35 ? 0xb8372c : 0xc47a24;
    B.cyl('solid', 0, 0.10, 0, 0.27, 0.20, [0.36, 0.36, 0.34], 8);
    B.cyl('solid', 0, 0.48, 0, 0.19, 0.62, red, 9);
    B.sphere('solid', 0, 0.80, 0, 0.20, 0.16, 0.20, red, 0);
    B.cyl('solid', 0, 0.90, 0, 0.08, 0.10, [0.74, 0.62, 0.28], 7);
    for (const s of [-1, 1]){
      B.cyl('solid', s * 0.22, 0.52, 0, 0.09, 0.16, red, 7, 0, 0, Math.PI / 2);
      B.cyl('solid', s * 0.29, 0.52, 0, 0.11, 0.04, [0.80, 0.70, 0.38], 8, 0, 0, Math.PI / 2);
    }
    B.cyl('solid', 0, 0.48, 0.20, 0.075, 0.12, red, 7, 0, Math.PI / 2, 0);
    B.box('solid', 0, 0.48, 0, 0.34, 0.04, 0.34, [0.78, 0.72, 0.54], 0, 0, 0);
    B.sphere('glow', 0, 0.93, 0.02, 0.045, 0.03, 0.045, [1.0, 0.55, 0.22], 0);
  };

  BUILDERS.tree = function (B, it){
    const P = it.pal, kind = it.kind;
    const big = kind === 'residential' ? 1.0 : kind === 'civic' ? 1.1 : kind === 'waterfront' ? 0.9 : 0.72;
    const s = big * (0.82 + itR(it, 1) * 0.45);
    const h = Math.max(2.09,(kind==='waterfront'?2.68:2.2)*s);
    const trunk = P.trunk;
    const stem=.118*s,pose=B.localM(0,0,0,stem,h,stem);
    emit(B.bucket('solid'),bases().trunk,pose,trunk,null);
    const e=pose.elements;
    cityPart(e[12],e[14],2.56*stem,2.56*stem,e[13],.12*h,0,true,it);
    cityPart(e[12],e[14],1.92*stem,1.92*stem,e[13]+.12*h,.88*h,0,true,it);
    if (kind === 'waterfront' && itR(it, 8) < 0.4){
      /* 滨水棕榈：高干 + 放射叶 */
      for(let j=0;j<5;j++)B.cyl('solid',0,h*(.14+j*.153),0,stem*(1.085-j*.069),.023,shade(trunk,.79),9);
      for (let i = 0; i < 6; i++){
        const a = i / 6 * Math.PI * 2 + itR(it, i) * 0.4;
        emit(B.bucket('foliage'),FORM3.frond(),B.localM(0,h,0,s,s,s,-a,0,.14*(i%3)),
          i%2?P.foliage:P.foliage2,null);
      }
      B.sphere('foliage', 0, h + 0.1, 0, 0.42 * s, 0.28 * s, 0.42 * s, shade(P.foliage2, 0.9), 0);
      return;
    }
    const vk = 0.76 + itR(it, 12) * 0.34;
    const seed=itR(it,32);
    const flower=seed<.14 && kind!=='industrial',gold=seed>.78;
    const c1=shade(flower?[.51,.093,.129]:gold?[.63,.274,.032]:P.foliage,vk);
    const c2=shade(flower?[.97,.372,.296]:gold?[.92,.58,.081]:P.foliage2,vk*.96);
    // 每个树冠下都有承托的枝杈。按树的固定种子改变冠幅和分叉方向。
    const a=itR(it,16)*2*Math.PI;
    for(let i=0;i<3;i++){
      const angle=a+i*2.094+.37*itR(it,i+18),c=Math.cos(angle),q=Math.sin(angle);
      const run=s*(.43+.21*itR(it,i+21)),rise=s*(.65+.16*itR(it,i+25));
      const start=h-s*(.49-.079*i);
      B.cyl('solid',run*c/2,start+rise/2,run*q/2,.05*s,Math.hypot(run,rise),
        trunk,5,-angle,0,-Math.atan2(run,rise));
      emit(B.bucket('foliage'),leafyCrown(2),B.localM(run*c,start+rise+.24*s,run*q,
        .789*s,.683*s,.753*s,-angle),i===1?c2:c1,null);
    }
    emit(B.bucket('foliage'),leafyCrown(0),B.localM(.12*s,h+1.04*s,-.09*s,
      (flower?1.08:.93)*s,(gold?1.06:flower?.71:.894)*s,.91*s,-a),shade(c2,1.15),null);
    if (kind !== 'industrial') B.box('solid', 0, 0.02, 0, 0.95, 0.025, 0.95, [0.12, 0.12, 0.11], 0, 0, 0);
  };

  BUILDERS.planter = function (B, it){
    const P = it.pal;
    const w = 0.86, d = 0.58, h = 0.48;
    B.box('solid', 0, h / 2, 0, w, h, d, P.concrete, 0, 0, 0);
    B.box('solid', 0, h + 0.035, 0, w - 0.10, 0.07, d - 0.10, [0.20, 0.15, 0.10], 0, 0, 0);
    B.sphere('foliage', 0, h + 0.28, 0, 0.33, 0.28, 0.25, P.foliage2, 0);
    B.sphere('foliage', 0.22, h + 0.20, 0.08, 0.24, 0.22, 0.20, P.foliage, 0);
    B.sphere('foliage', -0.22, h + 0.22, -0.06, 0.22, 0.20, 0.19, P.foliage2, 0);
    const fl = itR(it, 4) > 0.5 ? [0.95, 0.55, 0.24] : [0.92, 0.35, 0.50];
    for (let i = 0; i < 4; i++){
      B.sphere('foliage', -0.28 + i * 0.18, h + 0.42 + (i % 2) * 0.06, 0.10 - (i % 3) * 0.08, 0.056, 0.042, 0.056, fl, 0);
    }
  };

  BUILDERS.bollard = function (B, it){
    const P = it.pal;
    const moor = it.kind === 'waterfront' && itR(it, 1) > 0.45;
    if (moor){
      B.cyl('metal', 0, 0.08, 0, 0.32, 0.16, P.metal2, 9);
      B.cyl('metal', 0, 0.48, 0, 0.19, 0.78, [0.24, 0.25, 0.24], 9);
      B.sphere('metal', 0, 0.88, 0, 0.24, 0.16, 0.24, [0.28, 0.29, 0.27], 0);
      B.cyl('solid', 0, 0.62, 0, 0.205, 0.06, [0.70, 0.52, 0.26], 9);
    } else {
      B.cyl('metal', 0, 0.04, 0, 0.20, 0.08, P.metal2, 8);
      B.cyl('metal', 0, 0.46, 0, 0.10, 0.86, P.metal, 8);
      B.sphere('metal', 0, 0.92, 0, 0.12, 0.09, 0.12, P.metal, 0);
      B.cyl('solid', 0, 0.69, 0, 0.112, 0.08, P.accent, 8);
      B.cyl('glow', 0, 0.69, 0, 0.117, 0.025, [1.0, 0.88, 0.52], 8);
    }
  };
}
