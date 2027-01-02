// 同一位居民的肩胯比例在近景蒙皮和街头实例间保持一致。
function humanFrame(girth,gait,seed){
  const build=girth-1,frame=2*RIG.rand(seed+45)-1;
  const shoulders=.354*(1+.29*build+.101*frame+(gait==='run'?.065:gait==='bouncy'?-.075:0));
  const spacing=.095+.025*build-.006*frame;
  return {frame,shoulders,spacing};
}

// 组装人体各关节和可见部件，返回动作需要的引用。
function humanBody(look,seed,seedOff,cabin=false){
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
  const courierCoat=topKind==='jacket'&&look.hatKind==='helmet';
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
  const upper=new THREE.Group();
  upper.position.y=.84;
  pose.add(upper);
  const {frame,shoulders:SW,spacing:legGap}=humanFrame(GW,gait,seed);
  const build=GW-1,athletic=gait==='run';
  const frameDepth=2*rand(seed+306)-1;
  const TW=.312*(1+.62*build-.041*frame);
  const TD=.204*(1+.59*build-.068*frameDepth);
  const legW=1+.43*build-.041*frame;
  const hipW=legGap+.073*legW;
  const hipD=.104*legW;
  const tucked=!['coat','hoodie','jacket','raincoat','sweater','jersey','scrubs','tee','floral'].includes(topKind);
  const armW=.96+.46*build+.08*frame;
  const front=TD*.5+.008;
  const boot=topKind==='raincoat'||topKind==='uniform'||topKind==='vest'||topKind==='reflective';
  const formal=topKind==='suit';
  const shorts = topKind === 'jersey' || topKind === 'tee' && gait === 'bouncy';
  // 小汽车的窗线以下由车身遮住，不生成藏在底盘里的腿。
  const legDefs = cabin?[]:[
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
        const seam=j===0||j===sides/2;
        const turn=Math.cos(a*2+phase*.42);
        const k=.96+2.2*ridge+.035*Math.sin(a*3+.21*i)-.17*(i===0)-.126*seam
          +.042*turn*Math.sin(t*Math.PI)-.058*(i===1);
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
    const side=Math.sign(d.x);
    const knee=new THREE.Group(),shin=[];
    knee.position.set(0,-.384,0);pivot.add(knee);

    // 腰头和裤裆在中线合拢，往下分成两条裤管。膝盖两侧沿用同一圈顶点。
    const cut=formal?.99:topKind==='hoodie'?1.09:1+.068*frameDepth;
    const hem=shorts?-.35:-.755;
    const rows=shorts?[[hem,.069,.074],[-.333,.071,.076]]:[
      [hem,.049,.057,0,.01],[-.734,.052,.062,0,.013],[-.713,.048,.056,0,.014],
      [-.688,.049,.058,0,.016],[-.628,.049,.059,0,.019],[-.54,.057,.065,0,.019],
      [-.481,.058,.065,0,.015],[-.438,.055,.062,0,.006],[-.409,.059,.065],
      [-.385,.06,.07,0,-.004],[-.361,.061,.069,0,-.003],[-.338,.059,.067]
    ];
    for(const row of rows){row[1]*=cut;row[2]*=cut;}
    rows.push([-.312,.064*cut,.073*cut],[-.238,.071*cut,.082*cut,-side*.005,.004],
      [-.166,.078,.09,-side*.009,.007],[-.119,.081,.096,-side*.011,.006]);
    for(const row of rows){row[1]*=legW;row[2]*=legW;}
    const join=rows.length,n=16;
    rows.push([-.096,.082,.097],[-.073,.084,.101],[-.04,.083,.102],[-.008,.08,.101],
      [.017,.079,.098],[.033,.077,.096]);
    const cloth=garment(rows,n,.85,.028,seedOff+d.ph);
    const {position:p,color:c}=cloth.attributes;
    // 从外侧缝线到前后中缝的半圈。两侧中缝共用腰部变换，抬膝也不会裂开。
    for(let i=join;i<rows.length;i++){
      const h=rows[i][0],t=clamp((h+.096)/.096,0,1),belt=clamp((h+.04)/.064,0,1);
      const w=hipW+(TW*.522-hipW)*belt;
      const depth=hipD+(TD*.505-hipD)*belt;
      for(let j=0;j<n;j++){
        const v=i*n+j,angle=j*TAU3/n;
        const k=Math.abs(j-(side>0?8:0));
        const u=8-Math.min(k,n-k);
        const a=Math.min(1,u/7)*Math.PI*.5;
        const x=w*Math.pow(Math.cos(a),.86);
        const z=-Math.sign(Math.sin(angle))*depth*Math.pow(Math.sin(a),.86);
        const f=clamp(t*1.65,0,1);
        const inner=side*(x-legGap);
        const startX=p.getX(v)*legW-side*.012;
        const startZ=p.getZ(v)*legW-.005;
        p.setXYZ(v,u>=7?-d.x:startX+(inner-startX)*f,h,
          u===8?0:u===7?z*(.51+.49*Math.min(1,t*1.65)):startZ+(z-startZ)*f);
        const shade=.94-.13*(u===0)-.058*(u===7)-.21*(1-t)*clamp((u-4)/3,0,1);
        c.setXYZ(v,shade,shade,shade);
      }
    }
    // 腰部无端盖，保留中缝经线，避免远处自动抽样时两片裤管各自收缩。
    const wall=(rows.length-1)*n*6,index=[];
    for(let i=0;i<wall;i+=6){
      const row=Math.floor(i/(6*n)),j=i/6%n;
      if(row>=join&&(side>0?j===7||j===8:j===0||j===15))continue;
      for(let k=0;k<6;k++)index.push(cloth.index.array[i+k]);
    }
    const shell=MeshKit.geometry({position:p.array.subarray(0,rows.length*n*3),
      color:c.array.subarray(0,rows.length*n*3),index,sphere:false});
    shell.computeVertexNormals();
    const normal=shell.attributes.normal;
    for(let j=join*n;j<rows.length*n;j++)if(Math.abs(p.getX(j)+d.x)<.0001){
      const scale=Math.hypot(normal.getY(j),normal.getZ(j))||1;
      normal.setXYZ(j,0,normal.getY(j)/scale,normal.getZ(j)/scale);
    }
    addPart(parts,shell,pants);
    parts.at(-1).flex={
      lower:knee,lowerOffset:new V3(0,.384,0),upper,upperOffset:new V3(d.x,0,0),
      weight(x,y){
        if(y<-.25)return -HumanMotion.rise(-y,.33,.437);
        const centre=1-clamp(Math.abs(x+d.x)/.075,0,1);
        return HumanMotion.rise(y,-.153-.029*centre,-.012-.084*centre);
      }
    };
    bodyParts.push({joint:pivot,parts});
    if(shorts){
      addPart(shin,loft('y',[[-.39,.039,.045,0,.01],[-.296,.041,.047,0,.016],
        [-.174,.05,.056,0,.019],[-.11,.054,.061,0,.016],[-.03,.05,.056],
        [.028,.053,.058],[.08,.054,.059]],12),skin,0,0,0,0,0,0,legW,1,legW);
      addPart(shin,cylG(.051,.045,.099,12),'#e8e0d0',0,-.326,-.014,0,0,0,legW,1,legW*1.12);
    }
    const shoeRows=[[-.097,.033,.028,0,-.403],[-.077,.049,.047,0,-.392],
      [-.027,.052,.055,0,-.386],[.024,.051,.049,0,-.392],
      [.079,.057,.034,0,-.404],[.137,.059,.026,0,-.408],
      [.165,.045,.021,0,-.408],[.176,.024,.012,0,-.409]];
    const ankle=new THREE.Group(),foot=[];
    ankle.rotation.order='XZY';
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

  const torso=[];
  const belly=.008+.069*build-.012*frameDepth+(gait==='old'?.012:0);
  const waist=TW*((athletic?.438:.484)+.06*build-.029*frameDepth);
  const hem=tucked?.014:topKind==='hoodie'?-.053:topKind==='tee'?-.018:-.036;
  const hemW=Math.max(hipW+.012,TW*.55),hemD=Math.max(hipD+.018,TD*.57)+(topKind==='tee'?.008:0);
  const torsoRows=[
    [hem,tucked?TW*.525:hemW,tucked?TD*.51:hemD],
    [.016,tucked?TW*.528:hemW*.995,tucked?TD*.519:hemD*.994],
    [.035,tucked?TW*.526:hemW*.958,tucked?TD*.528:hemD*.965],[.054,TW*.543,TD*.544],
    [.076,TW*.517,TD*.524,0,-belly*.56],[.109,waist*1.053,TD*.554,0,-belly*.9],
    [.165,waist,TD*(.524+.1*build),0,-belly],[.222,waist*1.008,TD*.515,0,-belly*.76],
    [.298,waist*.46+SW*.252,TD*.545,0,-belly*.37],[.365,SW*.492,TD*.59,0,-.008],
    [.412,SW*.5,TD*.584,0,-.005],[.462,SW*.5,TD*.546,0,.002],
    [.501,SW*.513,TD*.503,0,.005],[.524,SW*.466,TD*.464,0,.007],
    [.543,SW*.386,TD*.416,0,.006],[.557,SW*.304,TD*.362,0,.003],[.568,.072,.068]
  ];
  const top=garment(torsoRows,12,.83,formal?.018:.039,seedOff);
  const {position:clothPos,color:clothColor}=top.attributes;
  for(let i=0;i<torsoRows.length;i++)for(let j=0;j<12;j++){
    const v=i*12+j,y=torsoRows[i][0],side=Math.abs(Math.cos(j*TAU3/12));
    const underarm=HumanMotion.bump(y,.249,.512)*side**6;
    const fold=HumanMotion.bump(y,.036,.224)*Math.sin(j*1.7+y*66+seedOff)*side;
    clothPos.setX(v,clothPos.getX(v)*(1+fold*.034));
    const k=clothColor.getX(v)*(1-.31*underarm+.13*fold-.22*HumanMotion.rise(y,.518,.568));
    clothColor.setXYZ(v,k,k,k);
  }
  top.computeVertexNormals();
  addPart(torso,top,shirt);
  const {panel,strip,stitch,band,button}=tailored(torso,torsoRows,12);
  const tails=[];
  const pair=(color,edges,lift)=>{
    panel(color,edges,lift);
    panel(color,edges.map(([y,a,b])=>[y,-b,-a]),lift);
  };
  const neck=.876+.46*build+.059*frame;
  addPart(torso,loft('y',[[.518,.081,.073],[.566,.065,.063],[.603,.054,.056,0,-.006],
    [.634,.056,.058,0,-.011],[.680,.060,.056,0,-.009]],12,1,(i,x,y)=>{
      const k=.78+.16*Math.abs(x)-.12*(i===0);
      return [k,k,k];
    }),skin,0,0,0,0,0,0,neck,1,neck);
  addPart(torso,loft('y',[[.54,.096,.073],[.554,.083,.069],[.569,.074,.067],[.574,.07,.065]],12),
    formal?'#dddbd1':shadeHex(shirt,.76),0,0,-.002,0,0,0,neck,1,neck);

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
      addPart(tails,loft('y',[[-.18,TW*.61,TD*.63],[.045,TW*.543,TD*.57],[.06,TW*.51,TD*.535]],12,.67),shadeHex(shirt,.96));
      for(const s of [-1,1])for(let i=0;i<2;i++)button('#413b32',s*.406,.199-i*.084,.011);
      band(.055,.036,shadeHex(pants,.7),.013);
      addPart(torso,FORM3.bevel(.036,.04,.012,.004),'#c8b070',0,.055,stitch(.055,0,.015).z);
      torso.at(-1).finish=finishes.metal;
    }
  }else if(topKind==='hoodie'){
    // 帽口向前搭过两肩，后片垂在肩胛之间。
    addPart(torso,loft('y',[[.349,.071,.037,0,.11],[.415,.143,.061,0,.114],
      [.503,.167,.071,0,.104],[.549,.139,.074,0,.085],[.579,.108,.062,0,.066]],16,.81),
      shadeHex(shirt,.91),0,pack?.274:0,0,0,0,0,1,pack?.54:1,1);
    panel(shadeHex(shirt,.88),[[.044,-1,1],[.096,-1,1],[.179,-.58,.58],[.201,-.572,.572]],.008);
    pair(shadeHex(shirt,.68),[[.084,.958,1.031],[.175,.521,.61]],.012);
    for(const s of [-1,1]){
      const x=s*.33,eyelet=stitch(.518,x,.016);
      addPart(torso,FORM3.tube([new V3(eyelet.x,.518,eyelet.z-.009),
        new V3(s*.094,.547,.051),new V3(s*.114,.551,-.009),new V3(s*.092,.556,-.084),
        new V3(0,.558,-.117)],[.013,.027,.039,.046,.039],9),shadeHex(shirt,.94));
      addPart(torso,sphG(1,8,5),'#b09969',eyelet.x,eyelet.y,eyelet.z,0,0,0,.009,.009,.004);
      torso.at(-1).finish=finishes.metal;
      addPart(torso,FORM3.tube([eyelet,stitch(.494,x,.019),stitch(.462,x+.02,.017),
        stitch(.412,x+.04,.015),stitch(.361+.015*s,x,.013)],.0045,6),'#e8e2d0');
      button('#b09969',x,.361+.015*s,.007,.013);
    }
    band(-.023,.055,shadeHex(shirt,.82),.006);
  }else if(topKind==='raincoat'){
    addPart(tails,loft('y',[[-.2,TW*.59,TD*.61],[.026,TW*.544,TD*.56],[.06,TW*.513,TD*.52]],12,.65),shirt);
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
    if(courierCoat){
      band(.072,.048,'#213846',.007);
      band(.397,.031,'#d9e4da',.009);
      strip('#213846',0,.064,.065,.53,.013);
    }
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
    pair(shadeHex(shirt,.76),[[.459,.527,.596],[.509,.15,.917],[.55,.384,.788]],.007);
    pair(lightShirt,[[.467,.523,.56],[.521,.053,.938],[.559,.27,.799]],.012);
    button('#e5decf',0,.505,.006,.01,'gloss');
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
  if(tucked){
    band(.028,.035,shadeHex(pants,.66),.009);
    for(const u of [-4.7,-2.8,-1.07,1.07,2.8,4.7])strip(pants,u,.144,.007,.051,.012);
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

  // 使用同一张蒙皮。落座时衣摆收至髋侧，背包可以单独放到身旁。
  let coatHem=null,packJoint=null;
  if(tails.length&&!cabin){
    coatHem=new THREE.Group();upper.add(coatHem);
    bodyParts.push({joint:coatHem,parts:tails});
  }
  if(pack){
    const cargo=[];
    fittedPack(cargo,pack,bagCol,SW,TD,hood,stitch);
    packJoint=new THREE.Group();upper.add(packJoint);
    bodyParts.push({joint:packJoint,parts:cargo});
  }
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
  const headSize=(gait==='bouncy'?1.075:1)+.054*(rand(seed+92)-.5);
  headPivot.scale.set(headSize*(1+.042*build-.043*frame),headSize*(1+.052*frame),headSize);
  headPivot.position.y = NECK_Y+.017*frame-.02*build;   /* upper 坐标系里的脖子高度 */
  upper.add(headPivot);

  const head=[];
  const {eyeGap,EYE_Y,jawPivot,jawMesh,gaze}=humanFace({
    head,headPivot,bodyParts,skin,hair,seed,beard,maskOn,clothMat,gait,girth:GW,
    coveredEars:!hatK&&(style==='long'||style==='bob')
  });
  if(!hatK&&style!=='mohawk')addPart(head,humanScalp(style,seed,hood||!!pack),hair);
  if(hatK||['bowl','ponytail','bun'].includes(style)){
    tuckedHair(head,style,hair,hood||!!pack,seedOff);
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
  }else if(style==='short'||style==='buzz'){
    for(const s of [-1,1]){
      addPart(head,FORM3.tube([new V3(s*.087,.163,.042),new V3(s*.093,.138,.036),
        new V3(s*.092,style==='buzz'?.117:.096,.029)],[.012,.009,.002],6),shadeHex(hair,.89));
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
  }else if(beard==='goatee'||beard==='full'){
    for(const s of [-1,1]){
      const path=[new V3(s*.001,.078,.103),new V3(s*.009,.078,.104),
        new V3(s*.018,.075,.101),new V3(s*.027,.07,.095),new V3(s*.032,.06,.09)];
      addPart(head,FORM3.tube(path,[.002,.0052,.0056,.004,.001],7),hair);
    }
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

  /* ---- 手肘位于肩下 26.6 厘米。袖口、手掌和道具跟着前臂，仍然共用一张蒙皮。 ---- */
  const arms = [];
  const handColor=look.gloves||skin;
  const shortSleeve = topKind === 'tee' || topKind === 'jersey' || topKind === 'floral';
  for (const s of [-1, 1]){
    const pivot = new THREE.Group();
    pivot.position.set(s * SW * .487, 0.493, 0);
    const parts = [];
    // 袖山在锁骨处收窄，内侧跟肩线，外侧跟上臂。长袖跨过肘窝一直延伸到手腕。
    const forearm=[],elbow=new THREE.Group();
    elbow.position.y=-.266;pivot.add(elbow);
    const edge=-.172;
    const sleeveTop=[[-.116,.05,.057,s*.004],[-.078,.053,.064,s*.003],
      [-.047,.057,.07,-s*.001],[-.019,.058,.075,-s*.007],[.004,.055,.074,-s*.015],
      [.019,.048,.067,-s*.028],[.032,.04,.057,-s*.046],[.043,.029,.045,-s*.064]];
    const foreRows=[[-.511,.03,.032,0,-.057],[-.483,.032,.034,0,-.054],
      [-.454,.034,.037,0,-.049],[-.398,.039,.043,0,-.035],[-.35,.044,.049,0,-.02],
      [-.319,.045,.049,0,-.011],[-.295,.043,.046,0,-.005],
      [-.268,.044,.046,0,.002],[-.241,.044,.045],[-.216,.046,.048]];
    const mapping={
      lower:elbow,lowerOffset:new V3(0,.266,0),
      upper,upperOffset:new V3(pivot.position.x,.505,0),
      weight(x,y){
        if(y<-.15)return -HumanMotion.rise(-y,.218,.314);
        return HumanMotion.rise(y,-.062,.045)*(.24+.76*HumanMotion.rise(-s*x,-.017,.071));
      }
    };
    if(shortSleeve){
      addPart(parts,garment([[edge,.054,.058],[edge+.008,.055,.059],[edge+.019,.052,.057],
        ...sleeveTop],12,.88,.024,seedOff+s),shirt,0,0,0,0,0,0,armW,1,armW);
      parts.at(-1).flex=mapping;
      addPart(parts,loft('y',[...foreRows,[-.149,.047,.053]],12),skin,0,0,0,0,0,0,armW,1,armW);
      parts.at(-1).flex=mapping;
      addPart(parts,cylG(.056*armW,.056*armW,.012,12),shadeHex(shirt,.91),0,edge+.005,0,0,0,0,1,1,1.08);
    }else{
      addPart(parts,garment([...foreRows,[-.185,.049,.052],...sleeveTop],12,.9,
        formal?.021:.041,seedOff+s),shirt,0,0,0,0,0,0,armW,1,armW);
      parts.at(-1).flex=mapping;
    }
    if(courierCoat){
      const cuff=loft('y',[[-.168,.048,.052],[-.161,.051,.055],[-.119,.055,.061],[-.113,.052,.058]],12,.87);
      addPart(parts,cuff,'#d6e6dc',0,0,0,0,0,0,armW,1,armW);
      addPart(parts,cylG(.051*armW,.05*armW,.012,12),'#24475b',0,-.166,0);
    }
    if(!shortSleeve&&!look.gloves){
      const cuff=loft('y',[[-.251,.034,.035,0,-.057],[-.247,.035,.037,0,-.057],
        [-.219,.036,.038,0,-.054],[-.215,.035,.036,0,-.053]],12,.85);
      addPart(forearm,cuff,formal?'#f0ece0':shadeHex(shirt,topKind==='shirt'?.95:.83),
        0,0,0,0,0,0,armW,1,armW);
    }
    const wrist=new THREE.Group(),palm=[];
    wrist.position.set(0,-.237,.054);elbow.add(wrist);
    addPart(palm,loft('y',[[-.312,.031,.017,0,-.071],[-.287,.039,.024,0,-.068],
      [-.262,.035,.026,0,-.065],[-.232,.030,.030,0,-.054]],10,.8),handColor);
    if(look.gloves)addPart(forearm,loft('y',[[-.254,.034,.036,0,-.058],
      [-.215,.038,.041,0,-.054],[-.186,.039,.042,0,-.049],
      [-.182,.04,.044,0,-.048]],12),handColor);
    // 拇指贴在掌侧，另外四指围绕掌指关节向内收。两手沿用相同的局部坐标。
    addPart(palm,FORM3.tube([new V3(s*.021,-.265,.075),new V3(s*.033,-.287,.083),
      new V3(s*.032,-.302,.096),new V3(s*.024,-.308,.103),
      new V3(s*.021,-.31,.105)],[.014,.013,.011,.008,.003],7),handColor);
    const fingers=new THREE.Group(),tips=new THREE.Group(),digits=[],ends=[];
    fingers.position.set(0,-.30,.07).sub(wrist.position);
    wrist.add(fingers);
    tips.position.set(0,-.026,.003);
    fingers.add(tips);
    fingerSet(digits,ends,s);
    bodyParts.push({joint:fingers,parts:digits},{joint:tips,parts:ends});
    for(const part of palm)part.m.setPosition(new V3().setFromMatrixPosition(part.m).sub(wrist.position));
    bodyParts.push({joint:wrist,parts:palm});
    bodyParts.push({ joint: pivot, parts });
    bodyParts.push({ joint: elbow, parts: forearm });
    upper.add(pivot);
    arms.push({ pivot, elbow, wrist, fingers, tips, s, y: 0.493 });
  }

  // Faces, hands, soles and textiles stay on the same skinned draw.
  for(const segment of bodyParts)for(const part of segment.parts)
    part.finish??=part.c===skin?finishes.skin:finishes.cloth;
  pose.add(skinOf(bodyParts,clothMat,true));

  function fingerSet(parts,ends,side){
    for(let i=0;i<4;i++){
      const x=side*(1.5-i)*.0162,len=[.027,.035,.031,.018][i],curl=.01+i*.003;
      addPart(parts,FORM3.tube([new V3(x,.003,0),new V3(x,-.025,.003),
        new V3(x,-.031,.004)],[.009,.0085,.006],6),handColor);
      addPart(ends,FORM3.tube([new V3(x,.005,0),new V3(x,-len*.61,curl*.35),
        new V3(x*.96,-len,curl),new V3(x*.94,-len-.002,curl+.005)],
        [.0084,.0074,.0066,.0028],6),handColor);
    }
  }
  const handPivot=arms[1].fingers;
  return {
    skin, hair, shoe, style, phoneUser, bagCol,
    gait, swingScale, restAngle, prop, umbCol, lseed, loft,
    clothMat, outfit, root, pose, legs, upper, SW, front, cameraPivot,
    burnGlow, snowGrp, snowHat, headPivot, EYE_Y, hatK, jawPivot,
    jawMesh, gaze, arms, handPivot, coatHem, packJoint
  };
}
