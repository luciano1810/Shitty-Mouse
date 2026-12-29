// 只有局部形状固定的部件可以进这里。各人的颜色、尺寸和动作在烘焙及骨骼阶段施加。
// 每次仍创建独立的 BufferGeometry，保留对象标识与随机数顺序。烘焙只读模板属性。
const humanPartShapes=new Map();
function humanPart(key,build){
  const cached=humanPartShapes.get(key);
  if(!cached){
    const shape=build();
    humanPartShapes.set(key,shape);
    return shape;
  }
  const g=new THREE.BufferGeometry();
  g.setIndex(cached.index);
  for(const name in cached.attributes)g.setAttribute(name,cached.attributes[name]);
  g._rings=cached._rings;
  return g;
}

// 组装人体各关节和可见部件，返回动作需要的引用。
function humanBody(look,owner,seed,seedOff){
  const {
    V3, TAU3, clamp, num, hexOf, boxG, sphG,
    cylG, coneG, torusG, addPart, meshOf, skinOf, matCloth,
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
  const hatK=headwearOf(look);
  const pack=packOf(look);
  const hood=topKind==='hoodie'||topKind==='raincoat';
  const maskOn = !!look.mask;
  const maskCol = hexOf(look.maskColor, '#f0ece4');
  const beard = look.beard || null;
  const glassesKind = look.glassesKind || 'square';
  const gait = look.gait || 'normal';
  const swingScale=(gait==='old'?.76:gait==='bouncy'?1.12:1)*(.9+.2*rand(seed+17));
  const restAngle=.06+.08*rand(seed+24);
  const prop=pack||(bag&&(!look.prop||look.prop==='none')?'bag':look.prop||'none');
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
  const bodyParts = [], outfit=[];
  root.add(pose);

  /* ---- 腿：髋部为轴；胖瘦影响粗细，运动服/小孩露小腿 ---- */
  const legW = 0.92 + 0.16 * GW;
  const legGap = 0.092 * (0.94 + 0.14 * GW);
  const boot=topKind==='raincoat'||topKind==='uniform'||topKind==='vest'||topKind==='reflective';
  const formal=topKind==='suit';
  const shorts = topKind === 'jersey' || topKind === 'tee' && gait === 'bouncy';
  const legDefs = [
    { x: -legGap, ph: 0 },
    { x: legGap, ph: Math.PI }
  ];
  const legs = [];
  // 共用同一圈顶点做布褶。阴影烘入褶谷，避免在腿部再套相交的圆柱。
  function garment(rows,sides,power,amount,phase){
    // Normals depend on the folds written below, not the input rings.
    const g=loft('y',rows,sides,power,null,true);
    const p=g.attributes.position;
    // The cap rings stay white. The folds below overwrite the side walls.
    const c=new THREE.BufferAttribute(new Float32Array(p.count*3).fill(1),3);
    g.setAttribute('color',c);
    for(let i=0;i<rows.length;i++){
      const [h,rx,rz]=rows[i];
      for(let j=0;j<sides;j++){
        const a=j*TAU3/sides,v=i*sides+j;
        const t=i/(rows.length-1);
        const wave=.6*Math.sin(a*4+phase+h*11)+.4*Math.sin(a*7-h*18-phase);
        const pinch=Math.sin(.76*a+phase+i*2.76)*Math.sin(a*.5);
        const ridge=amount*(.65*wave+.64*pinch)*Math.sin(t*Math.PI);
        p.setXYZ(v,p.getX(v)+Math.cos(a)*rx*ridge,h,p.getZ(v)-Math.sin(a)*rz*ridge);
        const seam=j===0||j===sides/2;
        const k=.96+2.2*ridge+.046*Math.sin(a*3+.21*i)-.17*(i===0)-.126*seam;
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
    addPart(shin,humanPart(shorts?'shin':d.ph?'pant-r':'pant-l',
      ()=>shorts?loft('y',shinRows,12):garment(shinRows,12,.88,.034,d.ph)),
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
    addPart(foot,humanPart('shoe',()=>loft('z',shoeRows,10,.73,(i,x,y)=>{
      const k=.89+.18*y+.13*(i===1||i===5)-.21*(i===2);
      return [k,k,k];
    })),shoe,0,.37,0,0,0,0,legW,1,1);
    const sport=shorts||topKind==='hoodie'||topKind==='jersey';
    addPart(foot,humanPart('sole',()=>loft('z',shoeRows.map(([z,x])=>[z,x+.003,.012,0,-.442+Math.max(0,z-.1)*.16]),10,.49,
      (i,x,y)=>{
        const k=y<-.1?.24:y>.3?.72:1;
        return [k,k,k];
      })),sport?'#c5bdb0':'#332b28',0,.37,0,0,0,0,legW,1,1);
    for(let i=0;i<3;i++){
      const z=.026+i*.018,y=.027-i*.009;
      for(const s of [-1,1])addPart(foot,FORM3.tube([new V3(s*.028*legW,y-.005,z),
        new V3(0,y-.003,.009+z),new V3(-s*.026*legW,y-.014,z+.017)],.0027,4),
        sport?'#efe6d7':shadeHex(shoe,1.6));
    }
    foot[0].finish=boot?finishes.rubber:formal?finishes.gloss:finishes.cloth;
    foot[1].finish=finishes.rubber;
    // 高帮工作鞋随胫骨弯曲，鞋口低于裤腿收口。鞋尖与大底仍跟随原足部关节。
    if(boot){
      addPart(shin,loft('y',[[-.396,.049,.058],[-.364,.055,.063],[-.319,.058,.067],[-.312,.055,.063]],12,.83),
        shadeHex(shoe,1.07),0,0,-.011,0,0,0,legW,1,legW);
      shin.at(-1).finish=finishes.rubber;
      addPart(shin,loft('y',[[-.326,.057,.067],[-.32,.06,.068],[-.31,.057,.066]],12,.86),
        shadeHex(shoe,1.48),0,0,-.011,0,0,0,legW,1,legW);
    }
    if(formal) addPart(foot,FORM3.tube([new V3(-.052*legW,-.034,.096),
      new V3(-.029*legW,-.009,.087),new V3(0,.001,.079),
      new V3(.029*legW,-.009,.087),new V3(.052*legW,-.034,.096)],.0025,4),shadeHex(shoe,.6));
    if(sport)for(const s of [-1,1]){
      addPart(foot,FORM3.tube([new V3(s*.051*legW,-.028,-.009),
        new V3(s*.053*legW,-.044,.03),new V3(s*.058*legW,-.04,.083)],[.005,.006,.003],5),'#e7d8b8');
    }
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
  const {panel,strip,stitch,band,button}=tailored(torso,torsoRows,12);
  const pair=(color,edges,lift)=>{
    panel(color,edges,lift);
    panel(color,edges.map(([y,a,b])=>[y,-b,-a]),lift);
  };
  addPart(torso,humanPart('neck',()=>loft('y',[[.518,.078,.070],[.566,.058,.059],[.603,.051,.053,0,-.006],
    [.634,.056,.058,0,-.011],[.680,.060,.056,0,-.009]],12,1,(i,x,y)=>{
      const k=.78+.16*Math.abs(x)-.12*(i===0);
      return [k,k,k];
    })),skin);
  addPart(torso,humanPart('collar',()=>loft('y',[[.526,.104,.084],[.558,.078,.074],[.570,.067,.066]],12)),
    shadeHex(shirt,.76),0,0,.003);

  /* ---- 12 类上衣的辨识特征 ---- */
  const lightShirt = shadeHex(shirt, 1.16);

  if(formal||topKind==='coat'){
    // 翻领外侧留缺口，内侧折向门襟。衬衣和领带仅露在 V 领之间。
    panel(formal?'#f0ece2':shadeHex(shirt,.61),[[.235,-.037,.037],[.512,-.77,.77],[.553,-.62,.62]]);
    pair(lightShirt,[[.218,.029,.07],[.343,.293,.846],[.459,.554,1.203],
      [.467,.578,.894],[.499,.65,1.137],[.55,.561,.774]],.009);
    pair(shadeHex(shirt,.76),[[.227,.018,.046],[.469,.555,.641],[.542,.574,.632]],.013);
    if(formal){
      panel('#7a2f3a',[[.247,-.038,.038],[.321,-.176,.176],[.474,-.086,.086],[.509,-.15,.15]],.007);
      panel('#562332',[[.478,-.097,.097],[.511,-.194,.194],[.523,-.151,.151]],.010);
      pair('#dddbd1',[[.464,.235,.281],[.529,.098,.599],[.552,.32,.51]],.011);
      panel('#eee5d2',[[.315,-1.319,-.796],[.323,-1.302,-.806],[.349,-1.192,-1.096]],.008);
      strip(shadeHex(shirt,.72),-1.03,.72,.303,.317,.01);
      for(let i=0;i<2;i++)button('#2a2a2e',.091,.19-i*.085);
    }else{
      addPart(torso,loft('y',[[-.18,TW*.61,TD*.63],[.045,TW*.543,TD*.57],[.06,TW*.51,TD*.535]],12,.67),shadeHex(shirt,.96));
      for(const s of [-1,1])for(let i=0;i<2;i++)button('#413b32',s*.406,.199-i*.084,.011);
      band(.055,.036,shadeHex(pants,.7),.013);
      addPart(torso,FORM3.bevel(.036,.04,.012,.004),'#c8b070',0,.055,stitch(.055,0,.015).z);
      torso.at(-1).finish=finishes.metal;
    }
  }else if(topKind==='hoodie'){
    addPart(torso,sphG(1,10,7),shadeHex(shirt,.92),0,pack?.537:.50,-.11,0,0,0,.19,pack?.066:.13,.11);
    panel(shadeHex(shirt,.88),[[.044,-1,1],[.096,-1,1],[.179,-.58,.58],[.201,-.572,.572]],.008);
    pair(shadeHex(shirt,.68),[[.084,.958,1.031],[.175,.521,.61]],.012);
    for(const s of [-1,1]){
      const x=s*.33;
      addPart(torso,FORM3.tube([stitch(.553,x,.015),stitch(.495,x,.014),
        stitch(.412,x+.04,.012),stitch(.361+.015*s,x,.013)],.0045,5),'#e8e2d0');
      button('#b09969',x,.361+.015*s,.007,.013);
    }
    band(.002,.055,shadeHex(shirt,.82),.006);
  }else if(topKind==='raincoat'){
    addPart(torso,loft('y',[[-.2,TW*.59,TD*.61],[.026,TW*.544,TD*.56],[.06,TW*.513,TD*.52]],12,.65),shirt);
    strip(lightShirt,0,.32,.033,.539,.009);
    for(let i=0;i<4;i++)button('#ece6d8',.031,.435-i*.114,.009,.011);
    addPart(torso,sphG(1,10,7),shadeHex(shirt,.94),0,pack?.537:.52,-.10,0,0,0,.2,pack?.066:.14,.12);
    band(.038,.019,shadeHex(shirt,.72),.012);
  }else if(topKind==='vest'||topKind==='reflective'){
    // 完整环身反光带，肩部背带沿前胸收窄，腰部加一条拉链。
    band(.249,.367,lightShirt,.0045);
    pair('#373e44',[[.071,1.063,1.45],[.288,.939,1.23],[.508,.827,1.145],[.555,1.406,1.939]],.009);
    pair('#dedfb4',[[.226,1.061,1.247],[.504,.926,1.074],[.55,1.432,1.633]],.012);
    for(const u of [-1,1])strip('#373e44',6+u,.35,.092,.53,.007);
    for(const y of [.134,.245]){
      band(y,.049,'#dedfb4',.011);
      band(y,.026,'#d7df5e',.015);
    }
    strip('#3b4045',0,.061,.056,.517,.017);
    strip('#ebe6cf',-.693,.507,.325,.381,.014);
  }else if(topKind==='floral'){
    const flowers=['#f0d8a0','#e88a9a','#8ad0b0','#f0a860','#c8a0e8'];
    for(let i=0;i<9;i++){
      const x=(rand(lseed+i*37)-.5)*3.58,y=.08+rand(lseed+i*71+5)*.40;
      button(flowers[(rand(lseed+i*13)*5)|0],x,y,.014,.003,'cloth');
      button('#e8d060',x,y,.006,.009,'cloth');
    }
  }else if(topKind==='jacket'){
    band(.014,.052,shadeHex(shirt,.77),.005);
    addPart(torso,loft('y',[[.501,.1,.087],[.559,.081,.069],[.576,.074,.064]],14,.84),shadeHex(shirt,.82));
    pair(lightShirt,[[.036,.015,.122],[.438,.012,.125],[.552,.42,.611]],.006);
    pair(shadeHex(shirt,.72),[[.114,.397,.528],[.159,1.147,1.342],[.18,1.263,1.37]],.006);
    addPart(torso,FORM3.bevel(.021,.04,.009,.003),'#d1bb87',0,.408,stitch(.408,0,.01).z);
    torso.at(-1).finish=finishes.metal;
  }else if(topKind==='sweater'){
    band(.01,.06,shadeHex(shirt,.8),.005);
    addPart(torso,cylG(.075,.085,.055,10),shadeHex(shirt,.86),0,.535,.004);
    strip(lightShirt,0,.21,.04,.541,.007);
  }else if(topKind==='uniform'){
    addPart(torso,cylG(.062,.07,.06,10),lightShirt,0,.545,.004);
    for(const s of [-1,1]){
      addPart(torso,FORM3.bevel(.095,.017,.048,.004),shadeHex(shirt,1.3),s*SW*.386,.541,0,0,0,-s*.14);
      strip('#c8a84a',s*.997,.31,.342,.365,.011);
      strip(shadeHex(shirt,.79),s*.963,.72,.309,.325,.006);
    }
    strip('#e8d8a0',.757,.48,.247,.306,.008);
    strip(lightShirt,0,.186,.047,.514,.006);
    for(let i=0;i<4;i++)button('#c8b070',.016,.441-i*.102,.008,.009);
  }else if(topKind==='jersey'){
    for(const s of [-1,1]){
      strip('#f0ece0',s*2.717,.606,.017,.436);
      strip('#f0ece0',s*.346,.156,.283,.407);
    }
    for(const y of [.283,.407])strip('#f0ece0',0,.844,y-.008,y+.008,.005);
  }else if(topKind==='scrubs'){
    pair(shadeHex(shirt,.78),[[.432,.003,.064],[.501,.326,.491],[.552,.522,.708]],.008);
    strip(lightShirt,-.742,.57,.292,.386,.006);
    strip(shadeHex(shirt,.84),-.742,.59,.374,.389,.009);
    band(.027,.027,shadeHex(shirt,.89),.006);
  }else if(topKind==='shirt'){
    pair(lightShirt,[[.457,.432,.486],[.517,.067,.792],[.559,.31,.559]],.009);
    strip(shadeHex(shirt,.90),0,.192,.03,.495,.006);
    for(let i=0;i<5;i++)button('#e8e2d0',0,.454-i*.085,.007,.009,'gloss');
  }else{
    addPart(torso,cylG(.058,.064,.032,10),shadeHex(shirt,1.2),0,.55,.004);
  }

  if(pattern==='stripe'){
    for(let i=0;i<4;i++)band(.074+i*.085,.014,patCol);
  }else if(pattern==='plaid'){
    for(let i=0;i<4;i++)band(.09+i*.1,.012,patCol);
    for(const u of [-1,1,5,7])strip(patCol,u,.13,.049,.429,.0036);
  }else if(pattern==='dots'){
    for(let i=0;i<7;i++)button(patCol,(rand(lseed+i*41)-.5)*3.52,.07+rand(lseed+i*59+9)*.36,.012,.003,'cloth');
  }
  if(!['coat','hoodie','jacket','raincoat','sweater','jersey','scrubs'].includes(topKind)){
    band(.028,.034,shadeHex(pants,.72),.008);
    addPart(torso,FORM3.bevel(.042,.026,.011,.004),'#8a7a58',0,.028,stitch(.028,0,.011).z);
    torso.at(-1).finish=finishes.metal;
  }
  if(prop==='none'&&hatK==='toque'){
    pair('#b03a3a',[[.483,.016,.047],[.534,.26,1.15],[.56,.672,.964]],.012);
    panel('#8a2a2a',[[.408,-.24,-.208],[.434,-.338,.115],[.508,-.086,.146]],.017);
  }
  if(apron||topKind==='apron'){
    const bib=wearPart(outfit,upper,'workApron');
    bib.position.z=front;
    bib.scale.set(TW/.306,1,TD/.2014);
  }

  /* 相机：挂带随衣服，机身和镜头一起抬到面前。 */
  let cameraPivot=null;
  if (prop === 'camera'){
    pair('#2a2622',[[.286,.414,.609],[.509,.75,.969],[.552,.989,1.373]],.011);
    const device=[];
    cameraPivot=new THREE.Group();upper.add(cameraPivot);
    addPart(device, boxG(0.14, 0.09, 0.07), '#2c2c30', 0, 0.28, front + 0.040);
    addPart(device, cylG(0.036, 0.040, 0.055, 10), '#1a1a1e', 0, 0.28, front + 0.095, Math.PI / 2);
    addPart(device, cylG(0.026, 0.026, 0.012, 10), '#5a7a8a', 0, 0.28, front + 0.124, Math.PI / 2);
    addPart(device, boxG(0.035, 0.020, 0.02), '#d8d0c0', 0.045, 0.335, front + 0.040);
    bodyParts.push({joint:cameraPivot,parts:device});
  }

  if(pack)fittedPack(torso,pack,bagCol,SW,TD,hood,stitch);
  bodyParts.push({ joint: upper, parts: torso });

  /* ---- 肩上积雪：下雪时慢慢铺一层，停了慢慢化 ---- */
  /* 着火时的暖色光晕：让「身上着火」远看也成立（粒子火焰仍由 FX3D 负责） */
  const burnGlow = glowSprite(0xff7a2a, 1.25, .50);
  burnGlow.position.set(0, 0.72, 0.03);
  burnGlow.visible = false;
  upper.add(burnGlow);

  // 用肩峰而非脚底作为积雪缩放中心，头顶的积雪跟头部单独转动。
  const snowGrp=new THREE.Group(),snow=[];
  snowGrp.position.y=.548;
  for(const s of [-1,1]){
    addPart(snow,sphG(1,9,5),'#f2f7ff',s*(SW*.414),-.01,-.004,0,0,-s*.14,.086,.021,.075);
    addPart(snow,sphG(1,8,5),'#e0e8f4',s*(SW*.282),.005,-.031,0,0,0,.048,.015,.077);
  }
  const shoulderSnow=meshOf(snow,clothMat);
  shoulderSnow.castShadow=false;
  snowGrp.add(shoulderSnow);
  snowGrp.visible=false;
  upper.add(snowGrp);

  /* ---- 头：以脖子为轴 ---- */
  const headPivot = new THREE.Group();
  // 先沿脖子转向，再向视线方向低头，避免看向斜下方时整颗头歪向肩膀。
  headPivot.rotation.order='YXZ';
  headPivot.position.y = NECK_Y;   /* upper 坐标系里的脖子高度 */
  upper.add(headPivot);

  const EYE_Y=.126;
  const head=[];
  // 前额与颧骨稍向前，眼睑内收；下巴缩窄并向嘴唇靠拢。
  const jawWidth=.835+rand(seed+13)*.265;
  const temple=.955+rand(seed+91)*.098;
  const eyeGap=.034+rand(seed+51)*.0047;
  // 取脸部第 5、6 圈的眼眶平面。随眼距贴合颧骨，侧脸不再露出突出的眼球轮廓。
  const EYE_Z=.09676-(eyeGap-.02446)*.459+.00045;
  const eyes=[];
  const noseLength=.86+.29*rand(seed+57),noseWidth=.90+.19*rand(seed+73);
  const smileWidth=.86+.32*rand(seed+107);
  const arch=(rand(seed+79)-.5)*.009,smile=(rand(seed+58)-.5)*.009;
  const iris=['#332524','#553327','#352e2c','#413931'][Math.floor(rand(seed+89)*4)%4];
  const skull=loft('y',[
    [.012,.035*jawWidth,.049,0,-.031],[.028,.055*jawWidth,.067,0,-.024],
    [.05,.074*jawWidth,.082,0,-.014],[.074,.082*(.54+.46*jawWidth),.092,0,-.008],
    [.099,.093,.099,0,-.004],[.116,.095,.098,0,-.001],[.131,.096,.098,0,-.001],
    [.147,.097*temple,.104],[.17,.097*temple,.101],[.199,.081*temple,.088],[.22,.056,.061],[.232,.012,.017]
  ],14,.91,(i,x,y)=>{
    const cheek=Math.abs(x),face=Math.max(0,-y);
    const shadows=(i===5||i===6)?.22*face:0;
    const stubble=beard==='stubble'&&i<4?(1-i*.19)*.46:0;
    const k=1-shadows-stubble-.15*(i<2)-.058*cheek;
    const blush=(i===4?.155:i===3?.068:0)*cheek*face;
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
    // 眼白沿颧骨倾斜。虹膜、高光与瞳孔共用一枚骨骼，转动只在眼眶内进行。
    const socket=new THREE.Group();
    socket.position.set(s*eyeGap,EYE_Y,EYE_Z);
    socket.rotation.y=s*.43;
    headPivot.add(socket);
    addPart(head,sphG(1,12,7),'#f1e3cf',s*eyeGap,EYE_Y,EYE_Z,0,s*.43,0,.0165,.0078,.00212);
    const pupil=new THREE.Group(),lens=[];
    socket.add(pupil);
    addPart(lens,sphG(1,10,6),iris,0,0,.00197,0,0,0,.00642,.0057,.00092);
    addPart(lens,sphG(1,9,5),'#211d20',0,0,.00274,0,0,0,.00415,.004,.00066);
    addPart(lens,sphG(1,6,4),'#fff5dc',-.0019,.0021,.00338,0,0,0,.00141,.00141,.00051);
    for(const part of lens)part.finish=finishes.eye;
    bodyParts.push({joint:pupil,parts:lens});
    addPart(head,FORM3.tube([new V3(s*.019,.126,.0977),new V3(s*.029,.132,.0975),
      new V3(s*.043,.1325,.0913),new V3(s*.052,.127,.0853)],[.0008,.0015,.0017,.0007],5),shadeHex(skin,.54));
    const brow=owner?new THREE.Group():null,edge=owner?[]:head;
    const bx=owner?s*.036:0,by=owner?.148:0;
    addPart(edge,FORM3.tube([new V3(s*.018-bx,.148-by,.104),new V3(s*.038-bx,.151+arch-by,.101),
      new V3(s*.06-bx,.149+arch*.57-by,.089),new V3(s*.069-bx,.146+arch*.46-by,.08)],[.003,.005,.004,.0011],6),hair);
    if(brow){
      brow.position.set(bx,by,0);headPivot.add(brow);
      edge[0].finish=finishes.matte;
      bodyParts.push({joint:brow,parts:edge});
    }
    eyes.push({s,pupil,brow});
  }
  addPart(head,humanPart('nose',()=>loft('y',[[.087,.012,.011,0,-.103],[.093,.015,.014,0,-.109],
    [.104,.012,.013,0,-.11],[.125,.008,.009,0,-.101],[.143,.006,.008,0,-.098]],10)),
    shadeHex(skin,.96),0,.1*(1-noseLength),0,0,0,0,noseWidth,noseLength,1);
  for(const s of [-1,1]){
    addPart(head,sphG(1,8,5),shadeHex(skin,.89),s*.011*noseWidth,.1-.008*noseLength,.111,0,s*.23,0,.008,.006,.007);
    addPart(head,sphG(1,6,4),shadeHex(skin,.48),s*.009*noseWidth,.1-.012*noseLength,.115,0,s*.21,0,.0038,.002,.003);
  }
  addPart(head,FORM3.tube([new V3(-.025*smileWidth,.065+smile,.097),new V3(-.007,.069,.103),
    new V3(0,.068,.104),new V3(.007,.069,.103),new V3(.025*smileWidth,.065+smile,.097)],
    [.001,.0034,.003,.0034,.001],6),'#975c52');
  for(const part of head)part.finish??=part.c===hair?finishes.matte:finishes.skin;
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
    },true);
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
  if(!hatK&&style!=='bald'&&style!=='mohawk')addPart(head,humanPart(style==='buzz'?'buzz':'scalp',()=>scalp(style==='buzz')),hair);
  if(hatK){
    tuckedHair(head,style,hair,hood||!!pack,seedOff);
  }else if(style==='bald'){
    // U 形发际线贴住耳后与枕骨，保留头顶和太阳穴的皮肤。
    for(const s of [-1,1])for(let j=0;j<3;j++){
      const d=j*.012;
      addPart(head,FORM3.tube([
        new V3(s*.092,.126+d,.033),new V3(s*.098,.122+d,-.009),
        new V3(s*.081,.106+d,-.057),new V3(s*.05,.099+d,-.086),
        new V3(0,.094+d,-.098)
      ],[.002,.009,.011,.012,.009],6),shadeHex(hair,.83+.113*j));
    }
  }else if(style==='buzz'){
    for(const s of [-1,1])addPart(head,FORM3.tube([new V3(s*.085,.177,.055),
      new V3(s*.095,.137,.036),new V3(s*.095,.114,.029)],[.009,.007,.002],5),shadeHex(hair,.86));
  }else if(['bob','long','bowl','ponytail','bun'].includes(style)){
    tuckedHair(head,style,hair,hood||!!pack,seedOff);
    const bangs=style==='bowl';
    for(let i=-3;i<=3;i++){
      const u=i/3,root=u*.054;
      addPart(head,FORM3.tube([new V3(root,.211,.039),
        new V3(.081*u,.185,.097-.031*u*u),new V3(.089*u,.166,.108-.048*u*u),
        new V3(.091*u+.004,.158-(bangs?.006:.033*u*u),.11-.058*u*u)],
        [.013,.019,.017,bangs?.012:.002],6),shadeHex(hair,1+.097*Math.cos(seedOff+i*3.66)));
    }
    if(bangs)for(const s of [-1,1])addPart(head,FORM3.tube([new V3(0,.162,-.098),
      new V3(s*.081,.159,-.069),new V3(s*.1,.151,.004),new V3(s*.086,.157,.051)],
      [.026,.03,.025,.019],7),hair);
  }else if(style==='topknot'){
    addPart(head,sphG(1,10,7),hair,0,.237,-.047,0,0,0,.048,.034,.047);
    addPart(head,FORM3.tube([new V3(.021,.226,-.08),new V3(.031,.25,-.054),
      new V3(.015,.262,-.028),new V3(-.018,.266,-.03),new V3(-.032,.24,-.067)],
      [.006,.011,.01,.008,.005],6),shadeHex(hair,1.3));
  }else if(style==='curly'){
    for(let i=0;i<15;i++){
      const a=i*TAU3/15,z=Math.sin(a),width=.029+.011*rand(seed+i*93);
      addPart(head,sphG(1,7,5),shadeHex(hair,.92+rand(seed+i*8)*.243),
        Math.cos(a)*.102,.153+z*.045+.009*Math.sin(a*3),z*.097-.009,0,a,0,width,.034,width);
    }
    for(let i=0;i<7;i++){
      const a=i*TAU3/7;
      addPart(head,sphG(.032,7,5),shadeHex(hair,1.083),Math.cos(a)*.065,.217,Math.sin(a)*.062);
    }
  }else if(style==='mohawk'){
    addPart(head,loft('z',[
      [-.107,.013,.026,0,.136],[-.079,.026,.055,0,.177],[-.023,.035,.046,0,.226],
      [.027,.038,.052,0,.239],[.067,.03,.046,0,.219],[.097,.016,.018,0,.181]
    ],9,.84),hair);
    for(let i=0;i<6;i++){
      const z=.091-i*.036,y=.192+.043*Math.sin(i*.78)-.006*i;
      addPart(head,FORM3.tube([new V3(0,y,z),new V3(-.002,y+.04,z-.021),
        new V3(.004,y+.068,z-.045)],[.017,.018,.002],6),shadeHex(hair,1+i*.047));
    }
  }else if(style==='wild'){
    for(let i=0;i<12;i++){
      const a=i*TAU3/12,x=Math.cos(a),z=Math.sin(a),height=.019*rand(seed+i*19);
      addPart(head,FORM3.tube([new V3(.082*x,.163+.021*z,.081*z),
        new V3(.103*x,.204+.01*z,.089*z),
        new V3(.112*x+.016,.224+height,.094*z-.011),
        new V3(.12*x+.021,.242+height,.098*z-.03)],
        [.021,.024,.013,.0018],6),shadeHex(hair,.89+rand(seed+i*59)*.237));
    }
    for(let i=-1;i<=1;i++)addPart(head,FORM3.tube([new V3(.036*i,.225,0),
      new V3(.041*i+.008,.255,-.014),new V3(.053*i+.022,.277,-.041)],
      [.023,.016,.0018],6),shadeHex(hair,1.133));
  }else{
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

  const crownY=hatK?fittedHat(head,headPivot,outfit,hatK,hatColor):
    style==='mohawk'||style==='wild'?.27:style==='topknot'?.259:.239;
  const crown=[];
  addPart(crown,sphG(1,10,5),'#f1f7ff',0,0,0,0,0,0,.075,.019,.071);
  addPart(crown,sphG(1,8,5),'#e6efff',.029,-.003,-.032,0,0,0,.048,.017,.045);
  const snowHat=meshOf(crown,clothMat);
  snowHat.position.set(0,crownY-.004,.003);
  snowHat.visible=snowHat.castShadow=false;
  headPivot.add(snowHat);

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

  // 镜腿从外缘弯回耳上，普通镜片留出眼睛和眼睑。仅墨镜保留深色镜片。
  if(glasses){
    const rim='#33323a',round=glassesKind==='round',sun=glassesKind==='sun';
    const gap=eyeGap+.005,ry=round?.025:.0205,rx=round?.025:.029;
    const first=head.length;
    for(const s of [-1,1]){
      const curve=[],power=round?1:.48;
      for(let i=0;i<=16;i++){
        const t=i*Math.PI/8,x=Math.cos(t),y=Math.sin(t);
        const u=rx*Math.sign(x)*Math.pow(Math.abs(x),power);
        const v=ry*Math.sign(y)*Math.pow(Math.abs(y),power);
        curve.push(new V3(s*(gap+u),EYE_Y+v,.114-.222*u));
      }
      addPart(head,FORM3.tube(curve,curve.map((_,i)=>i<9?.0033:.0026),5),rim);
      if(sun)addPart(head,boxG(.056,.038,.004),'#1c303c',s*gap,EYE_Y,.114,0,s*.22,0);
      const hinge=s*(gap+rx);
      addPart(head,FORM3.tube([new V3(hinge,.13,.108),new V3(s*.085,.132,.096),
        new V3(s*.1,.135,.044),new V3(s*.104,.129,-.007),new V3(s*.101,.115,-.022)],
        [.0035,.0032,.0028,.0037,.0027],5),rim);
      addPart(head,sphG(.0029,6,4),'#b28b58',hinge,.13,.11);
    }
    const bridge=gap-rx+.002;
    addPart(head,FORM3.tube([new V3(-bridge,.131,.120),new V3(0,.136,.121),
      new V3(bridge,.131,.120)],[.003,.0026,.003],6),rim);
    for(let i=first;i<head.length;i++)head[i].finish=finishes.metal;
  }

  /* 耳机：头梁 + 两只耳罩（夜跑者） */
  if (prop === 'headphones'||prop === 'headset'){
    addPart(head, torusG(0.128, 0.012, 4, 12), '#2a2b32', 0, 0.115, -0.004, 0, 0, 0, 0.98, 0.75, 1);
    for (const s of [-1, 1]){
      addPart(head, cylG(0.040, 0.040, 0.028, 10), '#33343c', s * 0.118, 0.108, -0.006, 0, 0, Math.PI / 2);
      addPart(head, cylG(0.028, 0.028, 0.032, 10), '#181a1e', s * 0.128, 0.108, -0.006, 0, 0, Math.PI / 2);
    }
    if(prop==='headset'){
      const arm=[[-.137,.097,-.006],[-.132,.057,.068],[-.082,.045,.118],[-.043,.049,.125]];
      addPart(head,FORM3.tube(arm.map(v=>new V3(...v)),arm.map(()=>.004),6),'#242d3d');
      addPart(head,sphG(1,9,6),'#182c40',-.038,.049,.125,0,0,0,.018,.01,.011);
    }
  }
  for(const part of head)part.finish??=finishes.matte;
  bodyParts.push({ joint: headPivot, parts: head });

  // 眼皮从眉骨下缘向眼眶中央收拢，位置和两侧斜率跟随眼白。
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0,EYE_Y,EYE_Z+.00185);
  const lidParts = [];
  for (const s of [-1, 1]){
    addPart(lidParts,sphG(1,12,7),shadeHex(skin,.95),s*eyeGap,0,0,0,s*.43,0,.0185,.0093,.00258);
    addPart(lidParts,FORM3.tube([new V3(s*(eyeGap-.014),-.001,.0078),
      new V3(s*eyeGap,-.002,.00294),new V3(s*(eyeGap+.014),0,-.0048)],[.0006,.0014,.0007],4),shadeHex(skin,.55));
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

  // 双眼只在共同注视范围内会聚。视差控制在虹膜半径的十分之一左右。
  function gaze(horizontal,vertical,near,anger,closed){
    const k=1-clamp((closed-.33)*1.52,0,1);
    const dx=clamp(horizontal,-.48,.48)*.009,dy=clamp(vertical,-.41,.32)*.0044;
    for(const {s,pupil,brow} of eyes){
      const u=dx-s*(.00028+.00057*near);
      pupil.position.set(u,dy,-.00028*(u/.006)**2-.00015*(dy/.002)**2);
      pupil.scale.y=.18+.82*k;
      if(brow){
        brow.position.y=.148-.0042*anger;
        brow.rotation.z=s*.185*anger;
      }
    }
  }

  /* ---- 手肘位于肩下 26.6 厘米。袖口、手掌和道具跟着前臂，仍然共用一张蒙皮。 ---- */
  const arms = [];
  const handColor=look.gloves||skin;
  const shortSleeve = topKind === 'tee' || topKind === 'jersey' || topKind === 'floral';
  for (const s of [-1, 1]){
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.198 * (0.92 + 0.10 * GW), 0.502, 0);
    const parts = [];
    const edge=shortSleeve?-.172:-.27;
    addPart(parts,humanPart((shortSleeve?'short':'long')+s,()=>loft('y',[[edge,.047,.05],[edge+.024,.046,.049],[-.116,.052,.058],
      [-.055,.058,.066],[-.009,.062,.067,-s*.006],[.026,.054,.060,-s*.014],[.048,.032,.038,-s*.022]],
      12,.87)),shirt,0,0,0,0,0,0,armW,1,armW);
    // 三角肌圆润肩帽：与躯干肩窝自然互嵌，摆臂/举手都不断开
    addPart(parts,sphG(1,10,8),shirt,-s*.014,.004,0,0,0,0,.066*armW,.060,.068*armW);
    if(shortSleeve)addPart(parts,humanPart('upper-arm',()=>loft('y',[[-.28,.044,.046],[-.226,.043,.046],[-.156,.045,.044]],10)),
      skin,0,0,0,0,0,0,armW,1,armW);
    const forearm=[],elbow=new THREE.Group(),sleeve=shortSleeve?skin:shadeHex(shirt,.965);
    elbow.position.y=-.266;pivot.add(elbow);
    addPart(forearm,humanPart('forearm',()=>loft('y',[
      [-.251,.032,.034,0,-.057],[-.184,.034,.037,0,-.049],[-.103,.04,.045,0,-.026],
      [-.035,.044,.047,0,-.007],[0,.045,.046],[.022,.038,.039],[.041,.011,.016]
    ],10)),sleeve,0,0,0,0,0,0,armW,1,armW);
    // 肘关节圆帽：大幅屈肘（举手机/搬箱/奔跑）时不露缺口
    addPart(forearm,sphG(1,8,6),sleeve,0,.002,-.004,0,0,0,.047*armW,.048,.048*armW);
    if(shortSleeve)addPart(parts,cylG(.049*armW,.05*armW,.018,12),shadeHex(shirt,.88),0,edge+.005,0);
    if(topKind==='suit'||topKind==='sweater'||topKind==='uniform'){
      addPart(forearm,cylG(.039*armW,.04*armW,.033,12),topKind==='suit'?'#f0ece0':shadeHex(shirt,.78),
        0,-.235,.055,-.13,0,0);
    }
    addPart(forearm,humanPart('palm',()=>loft('y',[[-.312,.031,.017,0,-.071],[-.287,.039,.024,0,-.068],
      [-.262,.035,.026,0,-.065],[-.232,.030,.030,0,-.054]],10,.8)),handColor);
    if(look.gloves)addPart(forearm,humanPart('glove',()=>loft('y',[[-.254,.034,.036,0,-.058],
      [-.215,.038,.041,0,-.054],[-.186,.039,.042,0,-.049],
      [-.182,.04,.044,0,-.048]],12)),handColor);
    if(s<0)fingerSet(forearm,-.30,.07,s);
    bodyParts.push({ joint: pivot, parts });
    bodyParts.push({ joint: elbow, parts: forearm });
    upper.add(pivot);
    arms.push({ pivot, elbow, s, y: 0.502 });
  }

  // Faces, hands, soles and textiles stay on the same skinned draw.
  for(const segment of bodyParts)for(const part of segment.parts)
    part.finish??=part.c===skin?finishes.skin:finishes.cloth;
  pose.add(skinOf(bodyParts,clothMat,true));

  /* 右手手指：独立网格，绕掌根收拢，握手机 / 手电 / 拖把杆时能看出指节 */
  function fingerSet(parts,y,z,side){
    for(let i=-1.5;i<=1.5;i++){
      const x=i*.0162,len=.049-.007*Math.abs(i);
      addPart(parts,humanPart((side<0?'left':'right')+i,()=>FORM3.tube([new V3(x,y,z),new V3(x,y-len*.58,z+.004),
        new V3(x*1.04,y-len,z+.013),new V3(x,y-len-.004,z+.016)],
        [.009,.008,.007,.003],6)),handColor);
    }
    addPart(parts,sphG(1,8,5),shadeHex(handColor,.97),-side*.031,y+.003,z+.022,-.72,0,side*.18,.011,.025,.013);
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
    clothMat, outfit, root, pose, legs, upper, SW, front, cameraPivot,
    burnGlow, snowGrp, snowHat, headPivot, EYE_Y, hatK, lidPivot, lidMesh, jawPivot,
    jawMesh, gaze, arms, handPivot
  };
}
