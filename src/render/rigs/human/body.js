// 组装人体各关节和可见部件，返回动作需要的引用。
function humanBody(look,owner,seed,seedOff){
  const {
    V3, TAU3, clamp, num, hexOf, boxG, sphG, sphCapG,
    cylG, coneG, torusG, addPart, meshOf, skinOf, matCloth, matGlow,
    shadeHex, rand
  }=RIG;
  const NECK_Y = 0.615;
  const skin = hexOf(look.skin, '#c8a184');
  const shirt = hexOf(look.shirt, '#6a6a7a');
  const pants = hexOf(look.pants, '#3a3540');
  const hair = hexOf(look.hair, '#2b2320');
  const shoe = hexOf(look.shoe, '#2a2622');
  const style = look.hairStyle || 'short';
  const hatColor = look.hat || look.hatColor || '#4a4a4a';
  const glasses = !!look.glasses;
  const apron = !!look.apron;
  const bag = !!look.bag;
  const stripes = !!look.stripes;
  const phoneUser = !!look.phone;

  /* ---------- 新外观字段（旧 look 缺字段时全部有默认） ---------- */
  const GW = clamp(num(look.girth, 1), 0.72, 1.42);        // 胖瘦
  const topKind = look.top || (stripes ? 'shirt' : (apron ? 'apron' : 'tee'));
  const pattern = look.pattern || (stripes ? 'stripe' : 'solid');
  const patCol = hexOf(look.patternColor, '#e8e0d0');
  const accent = hexOf(look.accent, '#d8d0c0');
  const bagCol = hexOf(look.bagColor, '#6a4c38');
  const hatKind = look.hatKind || (look.hat ? 'cap' : null);
  const maskOn = !!look.mask;
  const maskCol = hexOf(look.maskColor, '#f0ece4');
  const beard = look.beard || null;
  const glassesKind = look.glassesKind || 'square';
  const gait = look.gait || 'normal';
  const swingScale=(gait==='old'?.76:gait==='bouncy'?1.12:1)*(.9+.2*rand(seed+17));
  const restAngle=.06+.08*rand(seed+24);
  const prop = look.prop || (bag ? 'bag' : 'none');
  const umbCol = hexOf(look.umbColor, '#3a4a5a');
  const lseed = (look.seed | 0) || 11;

  /* 每个实例一份衣服材质：湿了变深、烧了变黑、着火发光。
     共享材质会把整条街一起染黑，所以这里必须 clone；disposeModel 会回收它。 */
  const loft=FORM3.loft;
  const clothMat = matCloth().clone();
  const finishes=SURFACE3.codes;
  SURFACE3.apply(clothMat,'mixedProp',true);
  clothMat.color.setRGB(1, 1, 1);
  clothMat.emissive = new THREE.Color(0x000000);
  clothMat.emissiveIntensity = 0;

  const root = new THREE.Group();
  const pose = new THREE.Group();
  const bodyParts = [];
  root.add(pose);

  /* ---- 腿：髋部为轴；胖瘦影响粗细，运动服/小孩露小腿 ---- */
  const legW = 0.92 + 0.16 * GW;
  const legGap = 0.092 * (0.94 + 0.14 * GW);
  const shorts = topKind === 'jersey' || topKind === 'tee' && gait === 'bouncy';
  const legDefs = [
    { x: -legGap, ph: 0 },
    { x: legGap, ph: Math.PI }
  ];
  const legs = [];
  // 共用同一圈顶点做布褶。阴影烘入褶谷，避免在腿部再套相交的圆柱。
  function garment(rows,sides,power,amount,phase){
    const g=loft('y',rows,sides,power,()=>[1,1,1]);
    const {position:p,color:c}=g.attributes;
    for(let i=0;i<rows.length;i++){
      const [h,rx,rz]=rows[i];
      for(let j=0;j<sides;j++){
        const a=j*TAU3/sides,v=i*sides+j;
        const t=i/(rows.length-1);
        const wave=.6*Math.sin(a*4+phase+h*11)+.4*Math.sin(a*7-h*18-phase);
        const pinch=Math.sin(.76*a+phase+i*2.76)*Math.sin(a*.5);
        const ridge=amount*(.65*wave+.64*pinch)*Math.sin(t*Math.PI);
        p.setXYZ(v,p.getX(v)+Math.cos(a)*rx*ridge,h,p.getZ(v)-Math.sin(a)*rz*ridge);
        const k=.94+1.8*ridge+.046*Math.sin(a*3+.21*i)-.13*(i===0);
        c.setXYZ(v,k,k,k);
      }
    }
    g.computeVertexNormals();
    return g;
  }
  for (const d of legDefs){
    const pivot = new THREE.Group();
    pivot.position.set(d.x, 0.84, 0);
    const parts = [];
    // 股四头肌到膝盖渐收，裤管外缘留出褶量；顶部补髋关节球头，迈步不露缝。
    addPart(parts,garment([
      [-.421,.058,.066,0,-.009],[-.39,.061,.07,0,-.006],[-.367,.062,.068,0,-.003],
      [-.342,.063,.07],[-.317,.063,.073],[-.218,.069,.078,0,.004],
      [-.107,.08,.091,0,.009],[-.036,.086,.097,0,.008],[.036,.079,.083]
    ],14,.86,.028,seedOff+d.ph),pants,0,0,0,0,0,0,legW,1,legW);
    addPart(parts,sphG(1,10,7),pants,0,-.020,0,0,0,0,.078*legW,.062,.082*legW);
    bodyParts.push({ joint: pivot, parts });
    const knee=new THREE.Group(),shin=[];
    knee.position.set(0,-.384,0);pivot.add(knee);
    const shinRows=[[-.39,.043,.051,0,.009],[-.348,.05,.058,0,.014],[-.329,.046,.054,0,.016],
      [-.31,.044,.052,0,.015],[-.23,.048,.056,0,.019],[-.154,.055,.065,0,.019],
      [-.091,.057,.062,0,.01],[-.027,.053,.058],[.018,.054,.063]];
    addPart(shin,shorts?loft('y',shinRows,12):garment(shinRows,12,.88,.034,d.ph),
      shorts?skin:pants,0,0,0,0,0,0,legW,1,legW);
    // 膝关节球帽：屈膝走跑时过渡圆滑，不断裂
    addPart(shin,sphG(1,10,7),shorts?skin:pants,0,.002,.004,0,0,0,.061*legW,.064,.067*legW);
    if(shorts){
      addPart(shin,cylG(.062,.061,.076,12),pants,0,-.037,-.002,0,0,0,legW,1,legW*1.1);
      addPart(shin,cylG(.052,.046,.099,12),'#e8e0d0',0,-.326,-.014,0,0,0,legW,1,legW*1.12);
    }else{
      addPart(shin,cylG(.05,.057,.037,12),shadeHex(pants,.93),0,-.353,-.012,0,0,0,legW,1,legW*1.13);
    }
    const shoeRows=[[-.097,.033,.028,0,-.403],[-.077,.049,.047,0,-.392],
      [-.027,.052,.055,0,-.386],[.024,.051,.049,0,-.392],
      [.079,.057,.034,0,-.404],[.137,.059,.026,0,-.408],
      [.165,.045,.021,0,-.408],[.176,.024,.012,0,-.409]];
    const ankle=new THREE.Group(),foot=[];
    ankle.position.y=-.37;knee.add(ankle);
    addPart(foot,loft('z',shoeRows,10,.73,(i,x,y)=>{
      const k=.89+.18*y+.13*(i===1||i===5)-.21*(i===2);
      return [k,k,k];
    }),shoe,0,.37,0,0,0,0,legW,1,1);
    const sport=shorts||topKind==='hoodie'||topKind==='jersey';
    addPart(foot,loft('z',shoeRows.map(([z,x])=>[z,x+.003,.012,0,-.442+Math.max(0,z-.1)*.16]),10,.49,
      (i,x,y)=>{
        const k=y<-.1?.24:y>.3?.72:1;
        return [k,k,k];
      }),sport?'#c5bdb0':'#332b28',0,.37,0,0,0,0,legW,1,1);
    for(let i=0;i<3;i++){
      const z=.026+i*.018,y=.027-i*.009;
      for(const s of [-1,1])addPart(foot,FORM3.tube([new V3(s*.028*legW,y-.005,z),
        new V3(0,y-.003,.009+z),new V3(-s*.026*legW,y-.014,z+.017)],.0027,4),
        sport?'#efe6d7':shadeHex(shoe,1.6));
    }
    foot[1].finish=finishes.rubber;
    // 踝关节衔接帽，脚踝大幅背屈/跖屈时鞋口与裤脚/袜子不出现黑缝
    addPart(foot,sphG(1,8,6),shorts?'#e8e0d0':shadeHex(pants,.90),0,.006,.004,0,0,0,.044*legW,.046,.048*legW);
    bodyParts.push({ joint: knee, parts: shin });
    bodyParts.push({ joint: ankle, parts: foot });
    pose.add(pivot);
    legs.push({pivot,knee,ankle,x:d.x,ph:d.ph,step:{}});
  }

  /* ---- 上半身：髋部为轴，方便前倾 ---- */
  const upper = new THREE.Group();
  upper.position.y = 0.84;
  pose.add(upper);

  /* 体型：胸宽/肩宽/厚度都跟着 girth 走，远看能分出胖瘦 */
  const TW = 0.30 * (0.90 + 0.12 * GW);
  const TD = 0.19 * (0.90 + 0.16 * GW);
  const SW = 0.362 * (0.88 + 0.16 * GW);
  const armW = 0.90 + 0.16 * GW;
  const front = TD * 0.5 + 0.008;

  /* ---- 骨盆/髋部衔接块（绑在 pose 上）：严格收在衣摆截面之内，迈大步或前倾时腰胯/裆部不露缝也不穿衣摆 ---- */
  const pelvis = [];
  const pelvX = Math.min(legGap + 0.048 * legW, TW * 0.465);
  const pelvZ = Math.min(0.080 * legW, TD * 0.435);
  addPart(pelvis, sphG(1, 12, 8), pants, 0, 0.786, 0, 0, 0, 0, pelvX, 0.066, pelvZ);
  addPart(pelvis, loft('y', [
    [0.742, pelvX * 0.96, pelvZ * 0.96],
    [0.788, pelvX, pelvZ],
    [0.822, TW * 0.445, TD * 0.435]
  ], 14, 0.72), pants);
  bodyParts.push({ joint: pose, parts: pelvis });

  const torso = [];
  const torsoRows=[
    [-.04,TW*.51,TD*.51],[.012,TW*.539,TD*.534],[.068,TW*.51,TD*.516],
    [.151,TW*.495,TD*.53,0,-.004],[.235,TW*.507,TD*.542,0,-.004],
    [.305,SW*.462,TD*.556,0,-.003],[.407,SW*.50,TD*.564,0,-.002],
    [.477,SW*.516,TD*.54],[.511,SW*.486,TD*.508],
    [.535,SW*.41,TD*.447],[.554,SW*.315,TD*.363],[.568,.071,.067]
  ];
  addPart(torso,garment(torsoRows,12,.69,topKind==='suit'?.018:.034,seedOff),shirt);
  // 左右肩窝过渡球面：把躯干肩线柔和包进大臂三角肌，消除手臂与上身之间的竖直暗缝
  for (const s of [-1, 1]){
    addPart(torso, sphG(1, 10, 7), shirt, s * (SW * 0.462), 0.492, 0, 0, 0, -s * 0.14, 0.074 * armW, 0.063, 0.070 * armW);
  }
  function band(y,h,clr,k=1.02){
    let j=1;
    while(j<torsoRows.length-1&&torsoRows[j][0]<y)j++;
    const a=torsoRows[j-1],b=torsoRows[j],u=clamp((y-a[0])/(b[0]-a[0]),0,1);
    const w=(a[1]+(b[1]-a[1])*u)*k,d=(a[2]+(b[2]-a[2])*u)*k;
    addPart(torso,loft('y',[[y-h/2,w,d],[y+h/2,w,d]],12,.64),clr,0,0,-(b[4]||0));
  }
  addPart(torso,loft('y',[[.518,.078,.070],[.566,.058,.059],[.603,.051,.053,0,-.006],
    [.634,.056,.058,0,-.011],[.680,.060,.056,0,-.009]],12,1,(i,x,y)=>{
      const k=.78+.16*Math.abs(x)-.12*(i===0);
      return [k,k,k];
    }),skin);
  addPart(torso,loft('y',[[.526,.104,.084],[.558,.078,.074],[.570,.067,.066]],12),
    shadeHex(shirt,.76),0,0,.003);

  /* ---- 12 类上衣的辨识特征 ---- */
  const lightShirt = shadeHex(shirt, 1.16);

  if (topKind === 'suit'){
    /* 西装：翻领 + 白衬衫 V + 领带 + 扣子 */
    addPart(torso, boxG(0.048, 0.19, 0.018), '#f0ece2', 0, 0.40, front + 0.004);
    for (const s of [-1, 1]){
      addPart(torso, boxG(0.070, 0.20, 0.016), shadeHex(shirt, 1.24),
        s * 0.078, 0.40, front + 0.012, 0, 0, s * 0.34);
    }
    addPart(torso, boxG(0.030, 0.175, 0.012), '#7a2f3a', 0, 0.335, front + 0.020);
    addPart(torso, boxG(0.022, 0.028, 0.014), '#5a2028', 0, 0.248, front + 0.021);
    addPart(torso, boxG(0.026, 0.030, 0.014), shadeHex(accent, 0.8), 0, 0.245, front + 0.021);
    for (let i = 0; i < 2; i++){
      addPart(torso, sphG(0.009, 5, 4), '#2a2a2e', 0.045, 0.16 - i * 0.10, front + 0.010);
    }
    addPart(torso, boxG(0.02, 0.035, 0.006), '#f0ece0', -0.10, 0.30, front + 0.010);
  } else if (topKind === 'hoodie'){
    /* 卫衣：后面的帽子 + 口袋 + 抽绳 + 罗纹下摆 */
    addPart(torso, sphG(1, 8, 6), shadeHex(shirt, 0.92), 0, 0.50, -0.11, 0, 0, 0, 0.19, 0.13, 0.11);
    addPart(torso, boxG(0.20, 0.14, 0.05), shadeHex(shirt, 0.88), 0, 0.10, front + 0.012);
    addPart(torso, boxG(0.205, 0.020, 0.056), shadeHex(shirt, 0.74), 0, 0.035, front + 0.012);
    for (const s of [-1, 1]){
      addPart(torso, boxG(0.012, 0.16, 0.010), '#e8e2d0', s * 0.034, 0.46, front + 0.012);
    }
    band(.002,.055,shadeHex(shirt,.82),1.034);
  } else if (topKind === 'raincoat'){
    /* 雨衣：长下摆、连帽、门襟、扣子；表面更亮（材质 roughness 在 update 里调） */
    addPart(torso,loft('y',[[-.2,TW*.59,TD*.61],[.026,TW*.544,TD*.56],[.06,TW*.513,TD*.52]],12,.65),shirt);
    addPart(torso, boxG(0.030, 0.52, 0.014), shadeHex(shirt, 1.24), 0, 0.24, front + 0.006);
    for (let i = 0; i < 3; i++){
      addPart(torso, sphG(0.011, 5, 4), '#ece6d8', 0.052, 0.34 - i * 0.11, front + 0.012);
    }
    addPart(torso, sphG(1, 8, 6), shadeHex(shirt, 0.94), 0, 0.52, -0.10, 0, 0, 0, 0.20, 0.14, 0.12);
    addPart(torso, boxG(0.26, 0.03, 0.20), shadeHex(shirt, 1.10), 0, 0.05, 0);
  } else if (topKind === 'vest' || topKind === 'reflective'){
    /* 反光背心：亮色前片 + 两道反光条 + 肩带 */
    addPart(torso, boxG(TW * 0.92, 0.34, 0.022), lightShirt, 0, 0.24, front + 0.010);
    for (const s of [-1, 1]){
      addPart(torso, boxG(0.026, 0.34, 0.030), '#3a3f44', s * 0.11, 0.24, front + 0.006);
    }
    for (let i = 0; i < 2; i++){
      addPart(torso, boxG(TW * 0.96, 0.035, 0.026), '#e8f04a', 0, 0.14 + i * 0.14, front + 0.018);
    }
    addPart(torso, boxG(TW * 0.94, 0.28, 0.022), lightShirt, 0, 0.24, -(TD * 0.5 + 0.010));
  } else if (topKind === 'floral'){
    /* 花衬衫：底色 + 一把小碎花，颜色按确定性 hash 撒 */
    for (let i = 0; i < 9; i++){
      const fx = (rand(lseed + i * 37) - 0.5) * TW * 0.82;
      const fy = 0.08 + rand(lseed + i * 71 + 5) * 0.40;
      const fc = ['#f0d8a0', '#e88a9a', '#8ad0b0', '#f0a860', '#c8a0e8'][(rand(lseed + i * 13) * 5) | 0];
      addPart(torso, sphG(0.014, 5, 4), fc, fx, fy, front + 0.008, 0, 0, 0, 1, 1, 0.4);
      addPart(torso, sphG(0.007, 4, 3), '#e8d060', fx, fy, front + 0.014);
    }
  } else if (topKind === 'coat'){
    /* 外套：长下摆 + 大翻领 + 腰带 */
    addPart(torso,loft('y',[[-.18,TW*.61,TD*.63],[.045,TW*.543,TD*.57],[.06,TW*.51,TD*.535]],12,.67),shadeHex(shirt,.96));
    for (const s of [-1, 1]){
      addPart(torso, boxG(0.10, 0.24, 0.020), lightShirt, s * 0.095, 0.38, front + 0.006, 0, 0, s * 0.22);
    }
    band(.055,.036,shadeHex(pants,.7),1.06);
    addPart(torso, boxG(0.036, 0.04, 0.012), '#c8b070', 0, 0.055, front + 0.014);
  } else if (topKind === 'sweater'){
    /* 毛衣：罗纹下摆 + 领口 + 袖口（袖口在手臂上） */
    band(.01,.06,shadeHex(shirt,.8));
    addPart(torso, cylG(0.075, 0.085, 0.055, 8), shadeHex(shirt, 0.86), 0, 0.53, 0.004);
    addPart(torso, boxG(0.022, 0.30, 0.012), shadeHex(shirt, 1.12), 0, 0.22, front + 0.004);
  } else if (topKind === 'uniform'){
    /* 制服：肩章 + 铜扣 + 胸牌 + 立领 */
    addPart(torso, cylG(0.062, 0.070, 0.06, 8), shadeHex(shirt, 1.18), 0, 0.545, 0.004);
    for (const s of [-1, 1]){
      addPart(torso, boxG(0.10, 0.022, 0.05), shadeHex(shirt, 1.30), s * 0.16, 0.535, 0);
      addPart(torso, boxG(0.022, 0.06, 0.012), '#c8a84a', s * 0.10, 0.36, front + 0.008);
    }
    addPart(torso, boxG(0.05, 0.07, 0.010), '#e8d8a0', 0.055, 0.30, front + 0.010);
    addPart(torso, boxG(0.020, 0.30, 0.012), shadeHex(shirt, 1.24), 0, 0.22, front + 0.004);
    for (let i = 0; i < 3; i++){
      addPart(torso, sphG(0.009, 5, 4), '#c8b070', 0.03, 0.36 - i * 0.10, front + 0.012);
    }
  } else if (topKind === 'jersey'){
    /* 运动服：侧边条纹 + 号码牌 + 短袖（手臂上） */
    for (const s of [-1, 1]){
      addPart(torso, boxG(0.030, 0.32, TD * 1.04), '#f0ece0', s * (TW * 0.40), 0.20, 0);
    }
    addPart(torso, boxG(0.12, 0.13, 0.014), '#f0ece0', 0, 0.34, front + 0.008);
    addPart(torso, boxG(0.07, 0.09, 0.010), shadeHex(shirt, 0.72), 0, 0.34, front + 0.014);
  } else if (topKind === 'shirt'){
    /* 衬衫：领子 + 门襟 + 扣子 */
    for (const s of [-1, 1]){
      addPart(torso, boxG(0.055, 0.05, 0.020), lightShirt, s * 0.042, 0.525, front + 0.004, 0, 0, s * 0.26);
    }
    addPart(torso, boxG(0.020, 0.34, 0.012), shadeHex(shirt, 0.90), 0, 0.24, front + 0.004);
    for (let i = 0; i < 4; i++){
      addPart(torso, sphG(0.008, 5, 4), '#e8e2d0', 0, 0.38 - i * 0.085, front + 0.010);
    }
  } else {
    /* 短袖：圆领 */
    addPart(torso, cylG(0.058, 0.064, 0.032, 8), shadeHex(shirt, 1.20), 0, 0.535, 0.004);
  }

  /* ---- 图案：条纹 / 格子 / 圆点（按类型分配，颜色也来自确定性 hash） ---- */
  if (pattern === 'stripe'){
    const n = 4;
    for (let i = 0; i < n; i++){
      band(.06+i*.085,.014,patCol);
    }
  } else if (pattern === 'plaid'){
    for (let i = 0; i < 3; i++){
      band(.09+i*.1,.012,patCol);
    }
    for (let i = 0; i < 2; i++){
      addPart(torso, boxG(0.012, 0.30, TD * 1.03), patCol, (i ? 0.08 : -0.08), 0.24, 0);
    }
  } else if (pattern === 'dots'){
    for (let i = 0; i < 7; i++){
      const dx = (rand(lseed + i * 41) - 0.5) * TW * 0.8;
      const dy = 0.07 + rand(lseed + i * 59 + 9) * 0.36;
      addPart(torso, sphG(0.012, 5, 4), patCol, dx, dy, front + 0.006, 0, 0, 0, 1, 1, 0.35);
    }
  }

  /* 腰带 */
  band(.028,.034,shadeHex(pants,.72),1.037);
  addPart(torso, boxG(0.042, 0.026, 0.014), '#8a7a58', 0, 0.028, front + 0.004);

  /* 厨师：脖子上一条红领巾，围裙下面透一点深色 */
  if (prop === 'none' && hatKind === 'toque'){
    addPart(torso, boxG(0.16, 0.055, 0.020), '#b03a3a', 0, 0.525, front + 0.008);
    addPart(torso, boxG(0.052, 0.075, 0.016), '#8a2a2a', 0, 0.485, front + 0.012);
  }
  /* 围裙（店员/厨师） */
  if (apron || topKind === 'apron'){
    addPart(torso, boxG(0.225, 0.32, 0.018), '#f2eee2', 0, 0.255, front + 0.018);
    addPart(torso, boxG(0.231, 0.012, 0.020), '#8a8274', 0, 0.10, front + 0.018);
    for (const s of [-1, 1]){
      addPart(torso, boxG(0.010, 0.32, 0.020), '#9a9184', s * 0.113, 0.255, front + 0.018);
      addPart(torso, boxG(0.022, 0.20, 0.014), '#ece6d8', s * 0.09, 0.445, front + 0.004, 0, 0, s * 0.15);
    }
    addPart(torso, boxG(0.15, 0.10, 0.016), '#e4dfd0', 0, 0.235, front + 0.030);
    addPart(torso, boxG(0.15, 0.010, 0.018), '#a89e8c', 0, 0.285, front + 0.030);
    addPart(torso, boxG(0.05, 0.03, 0.012), '#4a6a86', 0.062, 0.365, front + 0.030);
  }

  /* 挎包：斜带 + 侧袋 */
  if (bag || prop === 'bag'){
    addPart(torso, boxG(0.052, 0.56, 0.016), bagCol, 0, 0.27, front + 0.010, 0, 0, 0.62);
    addPart(torso, boxG(0.095, 0.165, 0.18), bagCol, 0.225, 0.06, -0.015);
    addPart(torso, boxG(0.10, 0.03, 0.185), shadeHex(bagCol, 1.18), 0.225, 0.13, -0.015);
  }

  /* 相机：挂带随衣服，机身和镜头一起抬到面前。 */
  let cameraPivot=null;
  if (prop === 'camera'){
    addPart(torso, boxG(0.030, 0.30, 0.012), '#2a2622', -0.06, 0.40, front + 0.006, 0, 0, 0.30);
    addPart(torso, boxG(0.030, 0.30, 0.012), '#2a2622', 0.06, 0.40, front + 0.006, 0, 0, -0.30);
    const device=[];
    cameraPivot=new THREE.Group();upper.add(cameraPivot);
    addPart(device, boxG(0.14, 0.09, 0.07), '#2c2c30', 0, 0.28, front + 0.040);
    addPart(device, cylG(0.036, 0.040, 0.055, 10), '#1a1a1e', 0, 0.28, front + 0.095, Math.PI / 2);
    addPart(device, cylG(0.026, 0.026, 0.012, 10), '#5a7a8a', 0, 0.28, front + 0.124, Math.PI / 2);
    addPart(device, boxG(0.035, 0.020, 0.02), '#d8d0c0', 0.045, 0.335, front + 0.040);
    bodyParts.push({joint:cameraPivot,parts:device});
  }

  /* 快递箱：背在身后的大方箱 + 肩带 */
  if (prop === 'deliverybox'){
    addPart(torso, boxG(0.40, 0.42, 0.24), '#c89a52', 0, 0.24, -(TD * 0.5 + 0.14));
    addPart(torso, boxG(0.41, 0.06, 0.25), '#a87a3a', 0, 0.44, -(TD * 0.5 + 0.14));
    addPart(torso, boxG(0.10, 0.10, 0.014), '#f0ece0', 0, 0.28, -(TD * 0.5 + 0.265));
    addPart(torso, boxG(0.060, 0.36, 0.016), '#2f3038', -0.12, 0.34, front + 0.008, 0, 0, 0.16);
    addPart(torso, boxG(0.060, 0.36, 0.016), '#2f3038', 0.12, 0.34, front + 0.008, 0, 0, -0.16);
    addPart(torso, boxG(0.075, 0.055, 0.028), '#1c1d22', -0.03, 0.305, front + 0.020);
    addPart(torso, boxG(0.040, 0.018, 0.010), '#7ae0c0', -0.03, 0.325, front + 0.036);
  }
  bodyParts.push({ joint: upper, parts: torso });

  /* ---- 肩上积雪：下雪时慢慢铺一层，停了慢慢化 ---- */
  /* 着火时的暖色光晕：让「身上着火」远看也成立（粒子火焰仍由 FX3D 负责） */
  const burnGlow = glowSprite(0xff7a2a, 1.25, .50);
  burnGlow.position.set(0, 0.72, 0.03);
  burnGlow.visible = false;
  upper.add(burnGlow);

  const snowGrp = new THREE.Group();
  {
    const sp = [];
    for (const s of [-1, 1]){
      addPart(sp, boxG(0.22, 0.060, 0.19), '#f2f7ff', s * (SW * 0.36), 0.572, 0.01);
      addPart(sp, boxG(0.18, 0.105, 0.050), '#f6faff', s * (SW * 0.34), 0.508, front + 0.012);
      addPart(sp, boxG(0.16, 0.042, 0.13), '#e6efff', s * (SW * 0.30), 0.598, -0.02);
    }
    addPart(sp, boxG(0.26, 0.050, 0.16), '#f2f7ff', 0, 0.576, -0.055);
    /* 头顶 / 帽子上也积一层：放在 upper 里，跟着上身走 */
    addPart(sp, boxG(0.22, 0.050, 0.20), '#f4f8ff', 0, 0.852, 0.005);
    addPart(sp, boxG(0.15, 0.030, 0.13), '#e6efff', 0, 0.882, 0.02);
    const sm = meshOf(sp, clothMat);
    sm.castShadow = false;
    snowGrp.add(sm);
  }
  snowGrp.visible = false;
  upper.add(snowGrp);

  /* ---- 头：以脖子为轴 ---- */
  const headPivot = new THREE.Group();
  // 先沿脖子转向，再向视线方向低头，避免看向斜下方时整颗头歪向肩膀。
  headPivot.rotation.order='YXZ';
  headPivot.position.y = NECK_Y;   /* upper 坐标系里的脖子高度 */
  upper.add(headPivot);

  const EYE_Y=.126,EYE_Z=.101;
  const head=[];
  // 前额与颧骨稍向前，眼睑内收；下巴缩窄并向嘴唇靠拢。
  const jawWidth=.90+rand(seed+13)*.15;
  const skull=loft('y',[
    [.012,.035*jawWidth,.049,0,-.031],[.028,.055*jawWidth,.067,0,-.024],
    [.05,.074*jawWidth,.082,0,-.014],[.074,.082,.092,0,-.008],
    [.099,.093,.099,0,-.004],[.116,.095,.098,0,-.001],[.131,.096,.098,0,-.001],
    [.147,.097,.104],[.17,.097,.101],[.199,.081,.088],[.22,.056,.061],[.232,.012,.017]
  ],14,.91,(i,x,y)=>{
    const cheek=Math.abs(x),face=Math.max(0,-y);
    const shadows=(i===5||i===6)?.22*face:0;
    const stubble=beard==='stubble'&&i<4?(1-i*.19)*.46:0;
    const k=1-shadows-stubble-.15*(i<2)-.058*cheek;
    const blush=i===4?.107*cheek*face:0;
    return [k+blush,k-blush,k-blush];
  });
  addPart(head,skull,skin);
  // 颈根衔接球：低头/仰头/转头时下颌与脖颈无缝贴合
  addPart(head,sphG(1,8,6),skin,0,.010,.004,0,0,0,.052,.038,.050);
  for(const s of [-1,1]){
    addPart(head,sphG(1,10,7),skin,s*.099,.103,0,0,s*-.2,0,.016,.031,.019);
    addPart(head,sphG(1,8,5),shadeHex(skin,.83),s*.112,.104,.004,0,s*.14,0,.005,.017,.011);
    addPart(head,FORM3.tube([new V3(s*.107,.085,.007),new V3(s*.113,.103,-.011),
      new V3(s*.111,.124,-.007),new V3(s*.103,.129,.009)],[.002,.0035,.004,.002],5),skin);
    // 眼球埋入眼眶，眉梢沿额骨向侧面收。
    addPart(head,sphG(1,10,7),'#e5d5c5',s*.036,EYE_Y,.094,0,s*.28,0,.016,.0065,.0065);
    addPart(head,sphG(1,10,6),'#332524',s*.036,EYE_Y,.099,0,s*.28,0,.0063,.0063,.003);
    head.at(-1).finish=finishes.eye;
    addPart(head,sphG(.0015,6,4),'#efe8de',s*.034,.129,.102);
    addPart(head,FORM3.tube([new V3(s*.018,.125,.099),new V3(s*.029,.132,.101),
      new V3(s*.043,.132,.096),new V3(s*.054,.127,.089)],[.0008,.0017,.0019,.0007],5),shadeHex(skin,.6));
    addPart(head,FORM3.tube([new V3(s*.018,.148,.104),new V3(s*.038,.151,.101),
      new V3(s*.06,.149,.089),new V3(s*.069,.146,.08)],[.003,.005,.004,.0011],6),hair);
  }
  addPart(head,loft('y',[[.087,.012,.011,0,-.103],[.093,.015,.014,0,-.109],
    [.104,.012,.013,0,-.11],[.125,.008,.009,0,-.101],[.143,.006,.008,0,-.098]],10),
    shadeHex(skin,.96));
  for(const s of [-1,1]){
    addPart(head,sphG(1,8,5),shadeHex(skin,.89),s*.011,.092,.111,0,s*.23,0,.008,.006,.007);
    addPart(head,sphG(1,6,4),shadeHex(skin,.48),s*.009,.088,.115,0,s*.21,0,.0038,.002,.003);
  }
  addPart(head,FORM3.tube([new V3(-.025,.065,.097),new V3(-.007,.069,.103),
    new V3(0,.068,.104),new V3(.007,.069,.103),new V3(.025,.065,.097)],
    [.001,.0034,.003,.0034,.001],6),'#975c52');
  for(const part of head)part.finish??=part.c===hair?finishes.matte:finishes.skin;
  function hairG(w,h,d){
    const r=w/2,t=d/2;
    return loft('y',[[-h*.5,r*.83,t*.8],[-h*.42,r*.96,t*.97],
      [-h*.08,r,t],[h*.29,r*.94,t*.96],[h*.5,r*.77,t*.83]],10,.68);
  }
  // 发根沿额骨到后脑包住头皮。发际线在太阳穴下降，头顶部位保留厚度。
  function scalp(close){
    const e=close?0:.0055;
    const g=loft('y',[
      [.148,.104+e,.109+e],[.163,.105+e,.11+e],[.179,.103+e,.105+e],
      [.201,.091+e,.098+e],[.218,.075+e,.082+e],[.23,.049+e,.059+e],
      [.235+e,.017,.02]
    ],14,.89,(i,x,y,j)=>{
      const k=.92+.09*Math.sin(j*3.2+i*.35)+.046*i;
      return [k,k,k];
    });
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),forward=p.getZ(i)/.11,side=p.getX(i)/.11;
      const a=Math.max(0,Math.min(1,(.196-y)/.048));
      const rise=.036*forward-.031*side*side-.025*Math.max(0,-forward);
      p.setY(i,y+rise*a);
      p.setX(i,p.getX(i)+.007*(1-a)*Math.max(0,forward));
    }
    g.computeVertexNormals();
    return g;
  }
  /* ---- 头发：12 种发型（旧值 short/bun/long/bald/cap/hat 仍然兼容） ---- */
  if(style!=='bald'&&style!=='mohawk')addPart(head,scalp(style==='buzz'),hair);
  if (style === 'bald'){
    for (const s of [-1, 1]) addPart(head, hairG(0.018, 0.075, 0.10), hair, s * 0.107, 0.120, -0.02);
    addPart(head, hairG(0.10, 0.02, 0.03), hair, 0, 0.120, -0.10);
  } else if (style === 'buzz'){
    addPart(head, hairG(0.17, 0.045, 0.045), hair, 0, 0.158, -0.09);
    addPart(head, hairG(0.176, 0.014, 0.024), shadeHex(hair, 0.86), 0, 0.166, 0.098, -0.20, 0, 0);
  } else if (style === 'bowl'){
    addPart(head, hairG(0.208, 0.052, 0.205), hair, 0, 0.142, 0.004);
    addPart(head, hairG(0.198, 0.030, 0.040), hair, 0, 0.148, 0.112, -0.10, 0, 0);
    addPart(head, hairG(0.196, 0.070, 0.055), hair, 0, 0.135, -0.105);
  } else if (style === 'bob'){
    for (const s of [-1, 1]){
      addPart(head, hairG(0.042, 0.185, 0.155), hair, s * 0.108, 0.082, -0.010);
    }
    addPart(head, hairG(0.196, 0.155, 0.050), hair, 0, 0.095, -0.100);
    addPart(head, hairG(0.188, 0.022, 0.030), hair, 0, 0.170, 0.096, -0.18, 0, 0);
  } else if (style === 'long'){
    addPart(head, hairG(0.196, 0.105, 0.062), hair, 0, 0.145, -0.092);
    for (const s of [-1, 1]){
      addPart(head, hairG(0.030, 0.150, 0.185), hair, s * 0.104, 0.115, -0.018);
    }
    addPart(head, hairG(0.196, 0.300, 0.055), hair, 0, 0.020, -0.100);
    addPart(head, hairG(0.186, 0.020, 0.030), hair, 0, 0.171, 0.098, -0.22, 0, 0);
  } else if (style === 'bun'){
    addPart(head, hairG(0.196, 0.105, 0.062), hair, 0, 0.145, -0.092);
    for (const s of [-1, 1]) addPart(head, hairG(0.030, 0.105, 0.190), hair, s * 0.102, 0.142, -0.018);
    addPart(head, sphG(0.052, 8, 6), hair, 0, 0.197, -0.095);
    addPart(head, hairG(0.186, 0.020, 0.030), hair, 0, 0.171, 0.098, -0.22, 0, 0);
  } else if (style === 'ponytail'){
    addPart(head, hairG(0.196, 0.105, 0.062), hair, 0, 0.145, -0.092);
    for (const s of [-1, 1]) addPart(head, hairG(0.030, 0.105, 0.190), hair, s * 0.102, 0.142, -0.018);
    addPart(head, hairG(0.186, 0.020, 0.030), hair, 0, 0.171, 0.098, -0.22, 0, 0);
    addPart(head, hairG(0.040, 0.040, 0.040), '#8a6a4a', 0, 0.140, -0.125);
    addPart(head, hairG(0.052, 0.230, 0.052), hair, 0, 0.030, -0.150, 0.22, 0, 0);
  } else if (style === 'topknot'){
    addPart(head, hairG(0.150, 0.050, 0.050), hair, 0, 0.165, -0.080);
    addPart(head, sphG(0.042, 8, 6), hair, 0, 0.215, -0.030);
    addPart(head, hairG(0.030, 0.075, 0.030), hair, 0, 0.245, -0.055, -0.35, 0, 0);
  } else if (style === 'curly'){
    for (let i = 0; i < 9; i++){
      const a = (i / 9) * Math.PI * 2;
      addPart(head, sphG(0.045, 6, 5), hair,
        Math.cos(a) * 0.105, 0.150 + Math.sin(a * 2) * 0.020, Math.sin(a) * 0.095 - 0.015);
    }
  } else if (style === 'mohawk'){
    addPart(head, hairG(0.155, 0.055, 0.045), hair, 0, 0.165, -0.085);
    for (let i = 0; i < 4; i++){
      addPart(head, hairG(0.050, 0.100 - i * 0.012, 0.060), hair,
        0, 0.205 - i * 0.022, 0.070 - i * 0.055, 0.10 - i * 0.16, 0, 0);
    }
  } else if (style === 'wild'){
    for (let i = 0; i < 7; i++){
      const a = (i / 7) * Math.PI * 2;
      addPart(head, coneG(0.030, 0.10, 5), hair,
        Math.cos(a) * 0.095, 0.185 + (i % 3) * 0.012, Math.sin(a) * 0.085,
        Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    }
  } else {
    // 短发鬓角贴耳，前额沿分缝向两侧梳。
    addPart(head,hairG(.154,.093,.05),hair,0,.122,-.086);
    for(const side of [-1,1]){
      addPart(head,sphG(1,10,7),hair,side*.089,.131,-.046,0,side*.31,0,.023,.054,.05);
      addPart(head,sphG(1,10,6),hair,side*.098,.14,.038,0,-side*.21,0,.012,.039,.024);
      for(let j=0;j<3;j++){
        const a=side*(.073+j*.008);
        addPart(head,FORM3.tube([
          new V3(.019,.222,-.016-j*.019),new V3(.018+a*.45,.209,.055-j*.014),
          new V3(a*.94,.185,.073-j*.012),new V3(a,.158-j*.004,.069-j*.017)
        ],[.018,.02,.015,.003],7),shadeHex(hair,1.03+j*.067));
      }
    }
  }

  /* 旧值的 cap / hat 当帽子处理 */
  const hatK = hatKind || (style === 'cap' ? 'cap' : (style === 'hat' ? 'sunhat' : null));
  if (hatK === 'cap'){
    addPart(head, cylG(0.118, 0.126, 0.07, 10), hatColor, 0, 0.227, -0.004);
    addPart(head, boxG(0.24, 0.018, 0.105), hatColor, 0, 0.197, 0.088);
    addPart(head, sphG(0.010, 5, 4), shadeHex(hatColor, 1.3), 0, 0.265, 0.0);
  } else if (hatK === 'beanie'){
    addPart(head, cylG(0.116, 0.124, 0.115, 10), hatColor, 0, 0.225, -0.004);
    addPart(head, cylG(0.130, 0.130, 0.038, 10), shadeHex(hatColor, 0.82), 0, 0.178, -0.004);
    addPart(head, sphG(0.036, 7, 5), shadeHex(hatColor, 1.18), 0, 0.292, -0.010);
  } else if (hatK === 'sunhat'){
    addPart(head, cylG(0.205, 0.205, 0.016, 12), hatColor, 0, 0.218, 0);
    addPart(head, cylG(0.112, 0.120, 0.105, 10), hatColor, 0, 0.276, 0);
    addPart(head, cylG(0.118, 0.118, 0.014, 10), '#8a6a4a', 0, 0.235, 0);
  } else if (hatK === 'helmet'){
    addPart(head, sphCapG(0.132, 12, 7, 1.35), hatColor, 0, 0.150, 0.000, 0, 0, 0, 1.02, 1.06, 1.02);
    addPart(head, boxG(0.225, 0.022, 0.090), shadeHex(hatColor, 0.78), 0, 0.165, 0.115, 0.10, 0, 0);
    addPart(head, boxG(0.018, 0.16, 0.015), '#2a2622', -0.105, 0.075, 0.055, 0, 0, 0.20);
    addPart(head, boxG(0.018, 0.16, 0.015), '#2a2622', 0.105, 0.075, 0.055, 0, 0, -0.20);
    addPart(head, boxG(0.040, 0.022, 0.014), '#e8e2d0', 0, 0.176, 0.128);
  } else if (hatK === 'toque'){
    addPart(head, cylG(0.108, 0.118, 0.185, 10), '#f2eee2', 0, 0.290, -0.004);
    addPart(head, cylG(0.120, 0.120, 0.040, 10), '#e4dfd0', 0, 0.205, -0.004);
    addPart(head, cylG(0.100, 0.112, 0.035, 10), '#fbf8f0', 0, 0.395, -0.004);
  } else if (hatK === 'guardcap'){
    addPart(head, cylG(0.120, 0.128, 0.075, 10), hatColor, 0, 0.225, -0.004);
    addPart(head, cylG(0.128, 0.128, 0.018, 10), shadeHex(hatColor, 1.22), 0, 0.268, -0.004);
    addPart(head, boxG(0.235, 0.018, 0.105), '#1c1a20', 0, 0.198, 0.095);
    addPart(head, boxG(0.030, 0.030, 0.008), '#d8b04a', 0, 0.238, 0.125);
  }

  /* 口罩：盖住下半张脸 + 耳后挂绳 */
  if (maskOn){
    addPart(head,loft('y',[[.024,.05,.033,0,-.065],[.044,.072,.046,0,-.067],
      [.062,.082,.055,0,-.069],[.079,.085,.053,0,-.067],[.094,.08,.064,0,-.064],
      [.108,.072,.055,0,-.065]],14,.85,(i,x,y)=>{
        const k=.97-.14*(i%2)-.16*Math.abs(x);
        return [k,k,k];
      }),maskCol);
    for(const s of [-1,1])addPart(head,FORM3.tube([new V3(s*.065,.053,.069),
      new V3(s*.109,.086,.003),new V3(s*.107,.128,.005),new V3(s*.074,.1,.071)],.002,4),maskCol);
  } else if (beard === 'goatee'){
    addPart(head,loft('y',[[.008,.014,.009,0,-.083],[.03,.027,.017,0,-.09],
      [.052,.021,.012,0,-.092]],10),hair);
  } else if (beard === 'full'){
    addPart(head,loft('y',[[-.012,.027,.017,0,-.068],[.012,.059,.039,0,-.065],
      [.038,.073,.051,0,-.06],[.056,.082,.052,0,-.049]],14,.86),hair);
    for(const s of [-1,1])addPart(head,FORM3.tube([new V3(s*.046,.022,.075),
      new V3(s*.078,.056,.05),new V3(s*.089,.093,.034),new V3(s*.093,.126,.027)],
      [.018,.018,.012,.005],7),hair);
  }
  if(!maskOn&&(beard==='goatee'||beard==='full')){
    for(const s of [-1,1])addPart(head,FORM3.tube([new V3(s*.002,.078,.104),
      new V3(s*.018,.077,.104),new V3(s*.032,.07,.1),new V3(s*.037,.058,.095)],
      [.004,.007,.006,.002],6),hair);
  }

  /* 眼镜：方框 / 圆框 / 墨镜 */
  if (glasses){
    for (const s of [-1, 1]){
      if (glassesKind === 'round'){
        addPart(head, torusG(0.027, 0.005, 4, 10), '#3a3a40', s * 0.044, EYE_Y, 0.121);
        addPart(head, cylG(0.022, 0.022, 0.004, 10), '#26323c', s * 0.044, EYE_Y, 0.120, Math.PI / 2, 0, 0);
      } else if (glassesKind === 'sun'){
        addPart(head, boxG(0.062, 0.044, 0.010), '#14161a', s * 0.045, EYE_Y, 0.119);
        addPart(head, boxG(0.068, 0.050, 0.006), '#23272e', s * 0.045, EYE_Y, 0.112);
      } else {
        addPart(head, boxG(0.050, 0.036, 0.010), '#263e54', s * 0.045, EYE_Y, 0.118);
        addPart(head, boxG(0.058, 0.044, 0.006), '#23272e', s * 0.045, EYE_Y, 0.112);
      }
      addPart(head, boxG(0.012, 0.006, 0.095), '#23272e', s * 0.106, 0.133, 0.030);
    }
    addPart(head, boxG(0.040, 0.008, 0.010), '#23272e', 0, EYE_Y, 0.119);
  }

  /* 耳机：头梁 + 两只耳罩（夜跑者） */
  if (prop === 'headphones'){
    addPart(head, torusG(0.128, 0.012, 4, 12), '#2a2b32', 0, 0.115, -0.004, 0, 0, 0, 0.98, 0.75, 1);
    for (const s of [-1, 1]){
      addPart(head, cylG(0.040, 0.040, 0.028, 10), '#33343c', s * 0.118, 0.108, -0.006, 0, 0, Math.PI / 2);
      addPart(head, cylG(0.028, 0.028, 0.032, 10), '#181a1e', s * 0.128, 0.108, -0.006, 0, 0, Math.PI / 2);
    }
  }
  for(const part of head)part.finish??=finishes.matte;
  bodyParts.push({ joint: headPivot, parts: head });

  /* ---- 眼皮：每只眼前一片肤色薄片，平时只留一条上眼睑，眨眼时整片盖下来 ---- */
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0,EYE_Y,EYE_Z+.004);
  const lidParts = [];
  for (const s of [-1, 1]){
    addPart(lidParts,sphG(1,9,6),shadeHex(skin,.97),s*.038,0,0,0,s*.28,0,.02,.011,.005);
  }
  for(const part of lidParts)part.finish=finishes.skin;
  const lidMesh = meshOf(lidParts, clothMat);
  lidMesh.castShadow = false;
  lidPivot.add(lidMesh);
  headPivot.add(lidPivot);

  /* ---- 下颌：嘴/下巴一个转轴，张开时口腔底片露出来 ---- */
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.085, 0.0);
  const jawParts = [];
  addPart(jawParts,sphG(1,10,6),shadeHex(skin,.96),0,-.047,.078,0,0,0,.041,.021,.023);
  addPart(jawParts,sphG(1,10,5),'#a76961',0,-.024,.099,0,0,0,.021,.0045,.007);
  addPart(jawParts,sphG(1,10,4),'#5a302f',0,-.020,.101,0,0,0,.022,.0016,.005);
  for(const part of jawParts)part.finish=finishes.skin;
  const jawMesh = meshOf(jawParts, clothMat);
  jawMesh.visible=!maskOn;
  jawPivot.add(jawMesh);
  headPivot.add(jawPivot);

  /* 发怒时眼睛的红光（仅主人，追人时亮）：两块发光片烘在一起，省 draw call */
  let eyeGlow = null;
  if (owner){
    const g = [];
    for (const s of [-1, 1]) addPart(g, sphG(0.0165, 6, 5), '#ff6a4a', s * 0.044, 0.131, 0.121);
    eyeGlow = meshOf(g, matGlow());
    eyeGlow.castShadow = false;
    eyeGlow.visible = false;
    headPivot.add(eyeGlow);
  }

  /* ---- 手肘位于肩下 26.6 厘米。袖口、手掌和道具跟着前臂，仍然共用一张蒙皮。 ---- */
  const arms = [];
  const shortSleeve = topKind === 'tee' || topKind === 'jersey' || topKind === 'floral';
  for (const s of [-1, 1]){
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.198 * (0.92 + 0.10 * GW), 0.502, 0);
    const parts = [];
    const edge=shortSleeve?-.172:-.27;
    addPart(parts,loft('y',[[edge,.047,.05],[edge+.024,.046,.049],[-.116,.052,.058],
      [-.055,.058,.066],[-.009,.062,.067,-s*.006],[.026,.054,.060,-s*.014],[.048,.032,.038,-s*.022]],
      12,.87),shirt,0,0,0,0,0,0,armW,1,armW);
    // 三角肌圆润肩帽：与躯干肩窝自然互嵌，摆臂/举手都不断开
    addPart(parts,sphG(1,10,8),shirt,-s*.014,.004,0,0,0,0,.066*armW,.060,.068*armW);
    if(shortSleeve)addPart(parts,loft('y',[[-.28,.044,.046],[-.226,.043,.046],[-.156,.045,.044]],10),
      skin,0,0,0,0,0,0,armW,1,armW);
    const forearm=[],elbow=new THREE.Group(),sleeve=shortSleeve?skin:shadeHex(shirt,.965);
    elbow.position.y=-.266;pivot.add(elbow);
    addPart(forearm,loft('y',[
      [-.251,.032,.034,0,-.057],[-.184,.034,.037,0,-.049],[-.103,.04,.045,0,-.026],
      [-.035,.044,.047,0,-.007],[0,.045,.046],[.022,.038,.039],[.041,.011,.016]
    ],10),sleeve,0,0,0,0,0,0,armW,1,armW);
    // 肘关节圆帽：大幅屈肘（举手机/搬箱/奔跑）时不露缺口
    addPart(forearm,sphG(1,8,6),sleeve,0,.002,-.004,0,0,0,.047*armW,.048,.048*armW);
    if(shortSleeve)addPart(parts,cylG(.049*armW,.05*armW,.018,12),shadeHex(shirt,.88),0,edge+.005,0);
    if(topKind==='suit'||topKind==='sweater'||topKind==='uniform'){
      addPart(forearm,cylG(.039*armW,.04*armW,.033,12),topKind==='suit'?'#f0ece0':shadeHex(shirt,.78),
        0,-.235,.055,-.13,0,0);
    }
    addPart(forearm,loft('y',[[-.312,.031,.017,0,-.071],[-.287,.039,.024,0,-.068],
      [-.262,.035,.026,0,-.065],[-.232,.030,.030,0,-.054]],10,.8),skin);
    if(s<0)fingerSet(forearm,-.30,.07,s);
    bodyParts.push({ joint: pivot, parts });
    bodyParts.push({ joint: elbow, parts: forearm });
    upper.add(pivot);
    arms.push({ pivot, elbow, s, y: 0.502 });
  }

  // Faces, hands, soles and textiles stay on the same skinned draw.
  for(const segment of bodyParts)for(const part of segment.parts)
    part.finish??=part.c===skin?finishes.skin:finishes.cloth;
  pose.add(skinOf(bodyParts, clothMat));

  /* 右手手指：独立网格，绕掌根收拢，握手机 / 手电 / 拖把杆时能看出指节 */
  function fingerSet(parts,y,z,side){
    for(let i=-1.5;i<=1.5;i++){
      const x=i*.0162,len=.049-.007*Math.abs(i);
      addPart(parts,FORM3.tube([new V3(x,y,z),new V3(x,y-len*.58,z+.004),
        new V3(x*1.04,y-len,z+.013),new V3(x,y-len-.004,z+.016)],
        [.009,.008,.007,.003],6),skin);
    }
    addPart(parts,sphG(1,8,5),shadeHex(skin,.97),-side*.031,y+.003,z+.022,-.72,0,side*.18,.011,.025,.013);
  }
  const handParts=[];
  fingerSet(handParts,0,0,1);
  const handMesh = meshOf(handParts, clothMat);
  const handPivot = new THREE.Group();
  handPivot.position.set(0, -.30, .07);
  handPivot.add(handMesh);
  arms[1].elbow.add(handPivot);
  return {
    skin, hair, shoe, style, phoneUser, bagCol,
    gait, swingScale, restAngle, prop, umbCol, lseed, loft,
    clothMat, root, pose, legs, upper, SW, front, cameraPivot,
    burnGlow, snowGrp, headPivot, EYE_Y, hatK, lidPivot, lidMesh, jawPivot,
    jawMesh, eyeGlow, arms, handPivot
  };
}
