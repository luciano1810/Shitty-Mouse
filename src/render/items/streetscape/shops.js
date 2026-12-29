function fixtureShops(kit){
  const {BUILDERS, itPhase, itR, bases, emit}=kit;
  BUILDERS.bikeRack = function (B, it){
    const P = it.pal;
    for (let i = 0; i < 2; i++){
      const x = -0.45 + i * 0.9;
      B.cyl('metal', x - 0.28, 0.38, 0, 0.035, 0.76, P.metal, 7);
      B.cyl('metal', x + 0.28, 0.38, 0, 0.035, 0.76, P.metal, 7);
      B.cyl('metal', x, 0.76, 0, 0.035, 0.62, P.metal, 7, 0, 0, Math.PI / 2);
    }
    if (itR(it, 2) > 0.45){
      // 骑行点车架与栏杆错开，沿用原站位和可互动边界。装饰件只写入现有批次。
      const {box,cycleTire,cycleRim,cyl}=bases();
      const dark=[.08,.113,.135],silver=[.72,.775,.79],paint=P.accent,z=-.267;
      const part=(shape,x,y,d,w,h,l,c,a=0,rx=0)=>emit(B.bucket('solid'),shape,
        B.localM(x,y,z+d,w,h,l,0,rx,a),c,null);
      function tube(x,y,u,v,t,col,d=0){
        part(cyl[5],(x+u)/2,(y+v)/2,d,t,Math.hypot(y-v,x-u),t,col,Math.atan2(x-u,v-y));
      }
      for(const x of [-.36,.56]){
        part(cycleTire,x,.355,0,1,1,1,dark);
        part(cycleRim,x,.355,0,1,1,1,silver);
        part(cyl[7],x,.355,0,.044,.106,.044,dark,0,Math.PI/2);
        for(let i=0;i<6;i++)part(box,x,.355,i%2?.008:-.008,.571,.009,.008,silver,i*Math.PI/6);
      }
      for(const [x,y,u,v] of [[-.36,.355,.07,.31],[.07,.31,-.06,.807],[-.36,.355,-.04,.746],
        [.07,.31,.444,.728],[-.04,.736,.444,.728],[.56,.355,.39,.935]])tube(x,y,u,v,.021,paint);
      tube(-.06,.8,-.083,.894,.017,silver);
      tube(.39,.935,.485,.979,.017,silver);
      // 保留原座位的交互代理，坐垫和手把的外观独立装配。
      B.boxContact(.15,.72,0,.34,.03,.03);
      B.boxContact(.1,.70,0,.20,.035,.10);
      part(bases().rounded,-.056,.887,0,.245,.061,.139,dark);
      part(cyl[7],.485,.979,0,.015,.415,.015,silver,0,Math.PI/2);
      for(const s of [-1,1])part(cyl[7],.485,.979,s*.169,.022,.11,.022,dark,0,Math.PI/2);
      part(cyl[10],.07,.31,.043,.081,.037,.081,dark,0,Math.PI/2);
      tube(-.362,.425,.07,.392,.012,silver,.054);
      tube(-.362,.289,.07,.23,.009,dark,.054);
      for(const s of [-1,1])part(box,.07+s*.065,.31+s*.057,.08*s,.086,.025,.084,dark);
    }
  };

  BUILDERS.newspaperBox = function (B, it){
    const P = it.pal;
    const body = [0.18, 0.34, 0.52];
    B.box('metal', 0, 0.15, 0, 0.44, 0.26, 0.38, P.metal2, 0, 0, 0);
    B.box('solid', 0, 0.65, 0, 0.56, 0.82, 0.46, body, 0, 0, 0);
    B.box('glass', 0, 0.70, 0.235, 0.38, 0.34, 0.02, [0.54, 0.68, 0.70], 0, 0, 0);
    B.box('solid', 0, 0.45, 0.24, 0.40, 0.12, 0.02, [0.82, 0.80, 0.72], 0, 0, 0);
    B.box('solid', 0, 0.36, 0.25, 0.20, 0.03, 0.01, [0.05, 0.05, 0.05], 0, 0, 0);
    B.box('solid', 0, 0.98, 0.0, 0.58, 0.16, 0.48, [0.10, 0.12, 0.16], 0, 0, 0);
    B.cyl('metal', 0.18, 1.08, 0.0, 0.04, 0.16, P.metal, 6);
  };

  BUILDERS.phoneBooth = function (B, it){
    const P = it.pal;
    const red = itR(it, 1) > 0.5 ? [0.55, 0.09, 0.10] : [0.08, 0.35, 0.34];
    for (const s of [-1, 1]){
      for (const t of [-1, 1]){
        B.box('metal', s * 0.42, 1.16, t * 0.38, 0.075, 2.32, 0.075, P.metal2, 0, 0, 0);
      }
    }
    B.box('solid', 0, 0.10, 0, 0.96, 0.20, 0.88, P.metal2, 0, 0, 0);
    B.box('solid', 0, 2.40, 0, 1.04, 0.16, 0.96, red, 0, 0, 0);
    B.box('glass', 0, 1.35, 0.38, 0.74, 1.70, 0.02, [0.58, 0.76, 0.76], 0, 0, 0);
    B.box('glass', -0.425, 1.35, 0, 0.02, 1.70, 0.66, [0.58, 0.76, 0.76], 0, 0, 0);
    B.box('glass', 0.425, 1.35, 0, 0.02, 1.70, 0.66, [0.58, 0.76, 0.76], 0, 0, 0);
    B.box('glass', 0, 1.35, -0.38, 0.74, 1.70, 0.02, [0.44, 0.58, 0.58], 0, 0, 0);
    B.box('solid', 0, 2.16, 0.385, 0.92, 0.22, 0.03, red, 0, 0, 0);
    B.sign(0, 2.16, 0.405, 0.60, 0.19, 12, [1, 1, 1], 0, 0);
    B.box('metal', 0.32, 1.12, 0.40, 0.05, 0.36, 0.05, P.metal, 0, 0, 0);
    B.box('glow', 0, 2.28, 0.10, 0.42, 0.025, 0.20, [1.0, 0.92, 0.68], 0, 0, 0);
    B.bulb(0, 2.24, 0.10, [1.0, 0.86, 0.60], itPhase(it, 2), 0.10);
    B.pool(0, 0, 1.0, [1.0, 0.80, 0.48]);
  };

  const paintColors=new Map();
  BUILDERS.vendingMachine = function (B, it){
    const paint=itR(it,1)>.55?0xa72628:0x18518d;
    B.boxContact(0,.08,0,.86,.16,.62);
    B.boxContact(0,1.04,0,.90,1.88,.66);
    B.boxContact(0,1.2,.338,.64,1.14,.02);
    B.boxContact(0,1.06,-.338,.72,1.58,.02);
    // 远景只实例化大块柜板。瓶罐、封签和按钮在近景随整机一起损毁。
    const model=RetailModels.kit((mat,geo,c,x,y,z,w,h,d,rx,ry,rz)=>{
      const far=w>.05&&h>.05&&d>.04&&d<1?bases().box:null;
      if(!paintColors.has(c)){
        const color=new THREE.Color(c);
        if(THREE.ColorManagement.legacyMode)color.convertSRGBToLinear();
        paintColors.set(c,color.toArray());
      }
      emit(B.bucket(mat),geo,B.localM(x,y,z,w,h,d,ry,rx,rz),paintColors.get(c),null,far);
    });
    RetailModels.vending(model,paint);
    B.bulb(.328,1.437,.368,[.72,.94,1],itPhase(it,3),.008);
    B.pool(0,0,1.2,[.60,.86,1]);
  };

  BUILDERS.billboard = function (B, it){
    const P = it.pal;
    const w = it.kind === 'industrial' ? 5.4 : 4.8;
    const h = it.kind === 'industrial' ? 3.0 : 2.75;
    B.box('metal', -w * 0.34, 2.2, -0.22, 0.16, 4.4, 0.12, P.metal2, 0, 0, 0);
    B.box('metal', w * 0.34, 2.2, -0.22, 0.16, 4.4, 0.12, P.metal2, 0, 0, 0);
    B.box('metal', 0, 4.42, -0.22, w * 0.72, 0.14, 0.12, P.metal2, 0, 0, 0);
    B.box('metal', 0, 2.05, -0.22, w * 0.72, 0.12, 0.12, P.metal2, 0, 0, 0);
    B.box('solid', 0, 4.30, -0.22, w + 0.28, h + 0.28, 0.16, [0.15, 0.16, 0.17], 0, 0, 0);
    const bucket = it.variant % 2 === 0 ? 'bb0' : 'bb1';
    const backBucket = bucket === 'bb0' ? 'bb1' : 'bb0';
    const v0 = (it.variant % 4) * 0.25;
    const vb = ((it.variant + 2) % 4) * 0.25;
    // 768 × 448 的每一格仅裁去上下色边，城市与工业灯箱不拉伸同一幅广告。
    const pad=(1-768*h/(448*w))*.125;
    B.panel(bucket, 0, 4.30, -0.12, w, h, [1, 1, 1], 0, [0, v0+pad, 1, v0 + 0.25-pad]);
    B.panel(backBucket, 0, 4.30, -0.305, w, h, [1, 1, 1], Math.PI, [0, vb+pad, 1, vb + 0.25-pad]);
    B.box('metal', -w / 2 - 0.12, 4.30, -0.20, 0.10, h + 0.3, 0.14, P.metal, 0, 0, 0);
    B.box('metal', w / 2 + 0.12, 4.30, -0.20, 0.10, h + 0.3, 0.14, P.metal, 0, 0, 0);
    B.box('metal', 0, 4.35+h*.5, -0.20, w + 0.3, 0.10, 0.16, P.metal, 0, 0, 0);
    B.box('metal', 0, 4.25-h*.5, -0.20, w + 0.3, 0.10, 0.16, P.metal, 0, 0, 0);
    for (let i = 0; i < 4; i++){
      const x = -w / 2 + 0.55 + i * (w - 1.1) / 3;
      B.box('metal', x, 4.485+h*.5, 0.20, 0.12, 0.10, 0.46, P.metal2, 0, 0, 0);
      B.box('glow', x, 4.405+h*.5, 0.36, 0.16, 0.035, 0.12, [1.0, 0.90, 0.72], 0, 0, 0);
      B.bulb(x, 4.405+h*.5, 0.40, [1.0, 0.86, 0.64], itPhase(it, i + 7), 0.075);
    }
    B.box('metal', w * 0.42, 3.9, -0.24, 0.06, 2.4, 0.06, P.metal, 0, 0, 0);
    for (let i = 0; i < 5; i++) B.box('metal', w * 0.42, 3.0 + i * 0.42, -0.24, 0.28, 0.035, 0.035, P.metal, 0, 0, 0);
    B.box('solid', 0, 0.08, 0, w * 0.78, 0.16, 0.8, [0.22, 0.22, 0.20], 0, 0, 0);
    B.pool(0, 0, 2.4, [1.0, 0.72, 0.34]);
  };

  BUILDERS.neonSign = function (B, it){
    const P = it.pal;
    const w = 1.02, h = 2.7;
    B.cyl('metal', -w / 2 - 0.10, 1.65, 0, 0.055, 3.3, P.metal2, 7);
    B.cyl('metal', w / 2 + 0.10, 1.65, 0, 0.055, 3.3, P.metal2, 7);
    B.box('metal', 0, 3.32, 0, w + 0.28, 0.10, 0.16, P.metal, 0, 0, 0);
    B.box('metal', 0, 0.24, 0, w + 0.22, 0.42, 0.18, P.metal2, 0, 0, 0);
    B.box('solid', 0, 1.80, -0.06, w - 0.02, h, 0.10, [0.05, 0.06, 0.07], 0, 0, 0);
    const nu = (it.variant % 4) * 0.25;
    B.panel('neon', 0, 1.80, 0.015, w - 0.08, h - 0.10, [1, 1, 1], 0, [nu, 0, nu + 0.25, 1]);
    B.panel('neon', 0, 1.80, -0.115, w - 0.08, h - 0.10, [1, 1, 1], Math.PI, [nu, 0, nu + 0.25, 1]);
    B.box('metal', -w / 2, 1.80, 0, 0.055, h, 0.14, P.metal, 0, 0, 0);
    B.box('metal', w / 2, 1.80, 0, 0.055, h, 0.14, P.metal, 0, 0, 0);
    B.box('glow', 0, 0.46, 0, w * 0.62, 0.035, 0.03, [1.0, 0.30, 0.62], 0, 0, 0);
    B.bulb(0, 0.52, 0.02, [1.0, 0.34, 0.66], itPhase(it, 6), 0.10);
    B.pool(0, 0, 1.7, [1.0, 0.28, 0.60]);
  };

  BUILDERS.foodStall = function (B, it){
    const P = it.pal;
    const cart=[.69,.374,.146],ink=[.085,.093,.105],rim=[.68,.72,.76],cream=[.91,.867,.758];
    // 不锈钢工作台距地 97 cm。箱体落在轮轴上，锁扣、踢脚和轮毂随车架一起旋转。
    B.box('metal',0,.238,0,2.084,.085,1.039,P.metal2);
    B.box('solid',0,.583,0,2.111,.65,1.039,cart);
    B.box('metal',0,.937,0,2.259,.064,1.164,rim);
    for(const s of [-1,1]){
      B.box('solid',s*.452,.591,.528,.864,.474,.032,[.587,.292,.127]);
      B.box('metal',s*.149,.721,.554,.145,.025,.03,rim);
      B.cyl('metal',s*.685,.217,0,.034,1.19,P.metal2,8,0,Math.PI/2);
      for(const t of [-1,1]){
        B.cyl('metal',s*.685,.217,t*.562,.217,.089,ink,16,0,Math.PI/2);
        B.cyl('metal',s*.685,.217,t*.61,.151,.011,rim,16,0,Math.PI/2);
        B.cyl('metal',s*.685,.217,t*.621,.119,.014,P.metal2,12,0,Math.PI/2);
        B.cyl('metal',s*.685,.217,t*.643,.054,.038,rim,10,0,Math.PI/2);
        B.cyl('metal',s*1.014,1.618,t*.479,.026,1.313,P.metal,8);
        B.box('metal',s*1.049,.58,t*.51,.038,.668,.039,rim);
      }
      B.box('metal',s*1.014,2.187,0,.045,.042,1.054,P.metal2);
      // 锅沿、锅盖、两只短把手。
      B.box('metal',-.374+s*.229,1.17,.11,.099,.041,.074,ink);
    }
    B.box('metal',-.374,1.018,.11,.546,.098,.439,P.metal2);
    B.cyl('metal',-.374,1.165,.11,.201,.197,rim,16);
    B.cyl('metal',-.374,1.256,.11,.22,.023,P.metal,16);
    B.sphere('metal',-.374,1.265,.11,.205,.052,.205,rim,1);
    B.cyl('solid',-.374,1.332,.11,.041,.049,ink,9);
    B.box('solid',.372,.987,.105,.64,.036,.394,P.wood);
    for(let i=0;i<3;i++){
      const x=.209+.166*i;
      B.cyl('solid',x,1.105,.04,.058,.207,[cream,[.727,.213,.08],[.815,.626,.152]][i],10);
      B.cyl('solid',x,1.221,.04,.048,.035,ink,10);
      B.cyl('metal',x,1.257,.04,.012,.041,rim,7);
    }
    for(let j=0;j<6;j++)B.cyl('solid',.469,1.019+.02*j,.31,.094,.027,cream,12);
    const stripes = [[0.86, 0.22, 0.18], [0.92, 0.89, 0.80]];
    for (let i = 0; i < 5; i++){
      B.box('solid',-.92+i*.46,2.287,0,.46,.054,1.42,stripes[i%2],0,.10,0);
      B.box('solid',-.92+i*.46,2.146,.692,.46,.131,.033,stripes[i%2]);
    }
    B.box('solid', 0, 2.18, -0.70, 2.25, 0.10, 0.10, P.metal2, 0, 0, 0);
    B.sign(-0.62, 1.76, -0.58, 0.78, 0.62, 6, [1, 1, 1], 0, 0);
    B.sign(0.62, 1.76, -0.58, 0.62, 0.52, 11, [1, 1, 1], 0, 0);
    B.box('glow', 0, 2.16, 0.62, 1.8, 0.04, 0.05, [1.0, 0.78, 0.40], 0, 0, 0);
    for (let i = 0; i < 4; i++) B.bulb(-0.78 + i * 0.52, 2.10, 0.62, [1.0, 0.72, 0.36], itPhase(it, i), 0.065);
    B.pool(0, 0, 2.2, [1.0, 0.66, 0.28]);
  };

  BUILDERS.cafeTable = function (B, it){
    const P = it.pal;
    const umbrella = itR(it, 2) > 0.52;
    B.cyl('metal', 0, 0.36, 0, 0.055, 0.72, P.metal2, 7);
    B.cyl('metal', 0, 0.03, 0, 0.28, 0.06, P.metal2, 9);
    B.cyl('solid', 0, 0.74, 0, 0.48, 0.06, P.wood, 12);
    B.cyl('solid', 0, 0.78, 0, 0.50, 0.015, [0.30, 0.22, 0.15], 12);
    const chairCol = itR(it, 5) > 0.5 ? P.metal : P.wood;
    for (let i = 0; i < 2; i++){
      const a = i * Math.PI + itR(it, 9) * 0.4;
      const c=Math.cos(a),s=Math.sin(a),cx=c*.756,cz=s*.756;
      for(const side of [-1,1])for(const t of [-1,1]){
        const h=t>0?.817:.427;
        B.cyl('metal',cx+c*t*.159-s*side*.157,h/2,cz+s*t*.159+c*side*.157,.019,h,P.metal2,7);
      }
      B.box('solid',cx,.448,cz,.414,.048,.414,chairCol,-a);
      for(const y of [.654,.787])B.box('solid',cx+c*.168,y,cz+s*.168,.039,.102,.408,chairCol,-a);
      const mug=itR(it,3)>.5?[.832,.716,.534]:[.477,.577,.677];
      B.cyl('solid',.296*c,.843,.296*s,.046,.115,mug,12);
      B.cyl('solid',.296*c,.901,.296*s,.039,.004,[.205,.111,.093],10);
    }
    if (umbrella){
      B.cyl('metal', 0, 1.65, 0, 0.035, 1.9, P.metal, 6);
      B.cone('solid', 0, 2.42, 0, 1.18, 0.36, P.accent, 0, 0, 0);
      B.cyl('solid', 0, 2.24, 0, 0.10, 0.06, [0.90, 0.88, 0.80], 8);
      B.bulb(0, 2.16, 0, [1.0, 0.76, 0.46], itPhase(it, 4), 0.07);
    }
    B.pool(0, 0, umbrella ? 1.5 : 0.9, [1.0, 0.70, 0.34]);
  };

  BUILDERS.parkFence = function (B, it){
    const c = [0.12, 0.20, 0.15];
    for (const s of [-1, 1]){
      B.cyl('metal', s * 0.98, 0.45, 0, 0.045, 0.90, c, 6);
      B.sphere('metal', s * 0.98, 0.92, 0, 0.07, 0.08, 0.07, c, 0);
    }
    for (const y of [0.34, 0.72]){
      B.cyl('metal', 0, y, 0, 0.032, 1.96, c, 6, 0, 0, Math.PI / 2);
    }
    for (let i = 0; i < 7; i++){
      B.box('metal', -0.84 + i * 0.28, 0.45, 0, 0.045, 0.82, 0.045, c, 0, 0, 0);
      B.cone('metal', -0.84 + i * 0.28, 0.89, 0, 0.055, 0.14, c, 0, 0, 0);
    }
    B.box('solid', 0, 0.04, 0, 2.0, 0.05, 0.28, [0.40, 0.39, 0.34], 0, 0, 0);
  };

  BUILDERS.playground = function (B, it){
    const red = [0.82, 0.20, 0.18], yellow = [0.92, 0.70, 0.18], blue = [0.15, 0.40, 0.68], green = [0.18, 0.58, 0.40];
    B.box('solid', 0, 0.025, 0, 2.96, 0.05, 2.96, [0.16, 0.22, 0.24], 0, 0, 0);
    /* 滑梯 */
    B.box('solid', -0.85, 0.10, 0.15, 1.35, 0.06, 1.35, [0.50, 0.20, 0.18], 0, 0, 0);
    for (const s of [-1, 1]) for (const t of [-1, 1]){
      B.cyl('metal', -0.85 + s * 0.48, 0.85, 0.15 + t * 0.48, 0.05, 1.7, blue, 6);
    }
    B.box('solid', -0.85, 1.60, 0.15, 1.0, 0.08, 1.0, yellow, 0, 0, 0);
    B.box('solid', -0.85, 1.86, 0.15, 1.0, 0.05, 1.0, red, 0, 0, 0);
    B.box('solid', -1.28, 1.10, -0.32, 0.06, 0.98, 0.72, [0.85, 0.85, 0.80], 0, 0, 0.10);
    B.box('solid', -0.05, 0.72, 0.62, 1.55, 0.08, 0.62, yellow, 0, 0, -0.46);
    B.box('solid', 0.70, 0.42, 0.90, 0.10, 0.52, 0.66, [0.85, 0.85, 0.80], 0, 0, -0.46);
    /* 秋千 */
    for (const z of [-1.05, 0.30]){
      B.cyl('metal', 1.15, 0.95, z, 0.055, 1.9, blue, 6);
      B.cyl('metal', 1.15, 1.86, z, 0.045, 1.55, blue, 6, 0, 0, Math.PI / 2);
    }
    B.cyl('metal', 1.15, 1.92, -0.38, 0.05, 1.55, blue, 6, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]){
      B.box('metal', 1.15, 1.28, -0.38 + s * 0.30, 0.025, 0.78, 0.025, [0.72, 0.72, 0.68], 0, 0, 0);
      B.box('solid', 1.15, 0.86, -0.38 + s * 0.30, 0.34, 0.05, 0.16, red, 0, 0, 0);
    }
    /* 弹簧摇椅 */
    B.cyl('metal', 0.85, 0.26, 1.12, 0.07, 0.44, [0.55, 0.55, 0.52], 7);
    B.box('solid', 0.85, 0.56, 1.12, 0.55, 0.12, 0.28, green, 0, 0, 0);
    B.box('solid', 0.85, 0.74, 1.24, 0.48, 0.34, 0.05, green, 0, 0, 0);
    B.bulb(-0.85, 1.98, 0.15, [1.0, 0.86, 0.54], itPhase(it, 2), 0.08);
  };
}
