function buildRat(root,pose){
  const {clamp, sphG, addPart, meshOf, matFur, matGlow, rand}=RIG;
  const S = Math.sin, C = Math.cos, PI = Math.PI;
  const {loft,tube}=FORM3, V=THREE.Vector3;
  // 蓝灰头巾花枝鼠：柔润蓝灰头巾披肩 + 奶白圆滚身躯，鼻吻浅银绒毛、粉嫩花瓣耳与小粉爪。
  const hoodHex='#5f6878',deepHex='#485161',whiteHex='#eaecef';
  const rgb=c=>RIG.colorOf(c).toArray();
  const hoodCol=rgb(hoodHex),hoodDeep=rgb(deepHex),light=rgb(whiteHex);
  const muzzleSilver=rgb('#bfc3cb'),bellyTint=rgb('#cfd4dc');
  const sat=v=>clamp(v,0,1);
  const tint=(a,b,w,k=1)=>a.map((v,i)=>(v+(b[i]-v)*sat(w))*k);
  const bell=(a,r)=>Math.exp(-((a/r)**2));
  const body=[];
  // 更圆润饱满的梨形身躯：宽臀软腹、厚实肩颈无缝衔接圆润头颅。
  const rows=[
    [-.226,.014,.016,0,.090],[-.220,.045,.048,0,.093],[-.207,.068,.070,0,.100],
    [-.188,.086,.086,0,.107],[-.160,.100,.098,0,.112],[-.124,.106,.102,0,.115],
    [-.088,.105,.100,0,.116],[-.048,.100,.096,0,.114],[-.012,.095,.092,0,.112],
    [.020,.091,.090,0,.112],[.050,.089,.088,0,.113],[.074,.087,.087,0,.115],
    [.094,.086,.086,0,.117],[.114,.084,.085,0,.119],[.134,.081,.083,0,.121],
    [.154,.076,.078,0,.123],[.174,.065,.067,0,.124],[.192,.044,.046,0,.125]
  ];
  addPart(body,RIG.trunk(rows,56,1,(i,x,y,j)=>{
    const grain=(rand(i*73+j*97+1)-.5)*.024;
    // 柔和圆滑的蓝灰头巾披肩（胸前微垂如小斗篷，背脊收出柔顺的蓝灰短背纹）。
    const shoulder=sat((i-10.0-.52*y+.82*bell(y+.18,.58))*1.8);
    const stripe=sat((.40+.05*S(i*1.0)+.14*bell(i-6.4,1.9)-Math.abs(x+.04*S(i*.5)))*2.4)
      *sat(y*2.8)*sat((i-3.2)*1.4);
    const hood=Math.max(stripe,shoulder*sat((y+.72)*4.5));
    const base=tint(light,bellyTint,sat((-y-.18)*1.1));
    const grey=tint(hoodCol,hoodDeep,sat(y*.55+.20));
    return tint(base,grey,hood,.98+grain+y*.028);
  },.42),'#ffffff');
  const bodyMesh=meshOf(body,matFur());
  bodyMesh.name='rat:coat';
  SURFACE3.coat(bodyMesh,.0034,3400);
  pose.add(bodyMesh);

  const headPivot=new THREE.Group();
  headPivot.position.set(0,.122,.12);pose.add(headPivot);
  const head=[],detail=[],lids=[],ears=[];
  // 圆润乖巧的花枝鼠脸颊：后颅与脸颊饱满蓬松，吻端柔和收拢出浅银白小胡须垫。
  const mask=loft('z',[
    [-.028,.066,.064,0,.002],[-.002,.079,.075,0,.006],[.026,.087,.081,0,.009],
    [.054,.090,.082,0,.011],[.080,.088,.078,0,.011],[.100,.082,.072,0,.009],
    [.116,.073,.064,0,.007],[.131,.064,.056,0,.004],[.145,.056,.048,0,.001],
    [.158,.049,.042,0,-.002],[.170,.043,.036,0,-.004],[.181,.036,.030,0,-.005],
    [.190,.028,.023,0,-.004],[.196,.019,.016,0,-.003],[.199,.011,.010,0,-.002]
  ],56,1,(i,x,y,j)=>{
    const grain=(rand(j*39+61*i+3)-.5)*.022;
    const crown=tint(hoodCol,hoodDeep,sat(y*.65+.15)*sat((10-i)*.15));
    // 吻端与胡须垫逐渐过渡为浅银白绒毛，衔接粉嫩小鼻尖。
    const snoutMix=sat((i-9.2)/4.5)*sat(.92-y*.55);
    const face=tint(crown,muzzleSilver,.82*snoutMix);
    const chin=sat((-.68-y+.08*S(i*.5))*4.2)+sat((i-11.8)/2.8)*sat((-y+.08)*2.0)*.55;
    return tint(face,light,chin,.98+grain+.035*y);
  });
  const p=mask.attributes.position;
  for(let i=0;i<p.count;i++){
    let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const cheek=bell(z-.162,.026)*bell(y+.012,.024);
    const jowl=bell(z-.065,.046)*bell(y+.016,.036);
    const socket=bell(z-.115,.020)*bell(y-.028,.018);
    p.setXYZ(i,x*(1+.13*cheek+.07*jowl-.055*socket),y-.0018*cheek,z);
  }
  mask.computeVertexNormals();
  FORM3.spherize?.(mask,.30,.025);
  addPart(head,mask,'#ffffff');
  const headMesh=meshOf(head,matFur());
  headMesh.name='rat:face';
  headPivot.add(headMesh);
  SURFACE3.coat(headMesh,.0028,2200);

  // 内收轻巧的奶白下颌，静止时贴合吻部下缘，轮廓软萌干净。
  const jawPivot=new THREE.Group();
  jawPivot.position.set(0,-.017,.082);
  headPivot.add(jawPivot);
  const jaw=[],nose=new THREE.Group(),wet=[];
  addPart(jaw,loft('z',[[0,.027,.011,0,-.007],[.025,.033,.013,0,-.009],
    [.053,.028,.011,0,-.008],[.076,.020,.008,0,-.006],[.088,.010,.005,0,-.004]],24),whiteHex);
  addPart(jaw,sphG(1,12,7),'#b06b72',0,-.001,.056,0,0,0,.023,.005,.026);
  const chin=meshOf(jaw,matFur());chin.name='jaw';jawPivot.add(chin);

  nose.position.set(0,-.002,.199);
  addPart(wet,loft('y',[[-.0105,.0055,.0045],[-.0052,.0132,.0092],[0,.0162,.0112],
    [.0052,.0142,.0098],[.0095,.0082,.0056]],24,.92),'#ec9692');
  const curve=(list,pts,r,color)=>{
    const path=new THREE.CatmullRomCurve3(pts.map(a=>new V(...a))).getPoints(10);
    addPart(list,tube(path,path.map((_,i)=>r*(1-.84*i/10)),6),color);
  };
  for(const s of [-1,1]){
    addPart(wet,sphG(1,12,7),'#9c4d54',s*.0074,.001,.0090,0,s*.34,s*.30,.0036,.0019,.0012);
    addPart(detail,sphG(1,10,6),'#f8ecda',s*.0028,-.023,.174,0,0,0,.0026,.0038,.0024);
    curve(detail,[[0,-.011,.198],[s*.003,-.017,.194],[s*.012,-.021,.187],[s*.024,-.022,.179]],.0011,'#a37b7e');
    // 纤细飘逸的银白胡须，从鼓鼓的银白胡须垫向两侧轻柔散开下垂。
    for(let i=0;i<4;i++){
      const f=i/3;
      const z=.162+i*.005,y=-.016+i*.0062,x=.043-i*.0020;
      const reach=.054*(.90+.14*(1-Math.abs(f-.5)*2));
      const rise=reach*(f-.58)*.30;
      const sweep=-reach*(.20+.16*f);
      curve(detail,[[s*(x-.003),y,z],[s*(x+.34*reach),y+.24*rise,z+.03*reach+.18*sweep],
        [s*(x+.70*reach),y+.56*rise-.003,z+.01*reach+.58*sweep],
        [s*(x+reach),y+rise-.009,z+sweep]],.00105,i%2?'#d6d8de':'#f2f3f7');
    }

    // 乌黑水灵的大黑豆眼，紧贴蓝灰脸颊，神态机灵乖巧。
    const eye=new THREE.Group(),rim=[],iris=[],glints=[];
    eye.position.set(s*.0535,.031,.115);
    eye.rotation.order='YXZ';
    eye.rotation.set(-.28,s*.78,-s*.08);
    addPart(rim,loft('z',[[-.008,.0172,.0158],[0,.0172,.0156],[.0026,.0152,.0140],
      [.0030,.0138,.0128]],28,.96,(i,x,y)=>tint(rgb('#5b6270'),hoodDeep,.25*i+.25*y)),'#ffffff');
    addPart(iris,sphG(1,26,16),'#171621',0,0,.0016,0,0,0,.0148,.0144,.0084);
    addPart(iris,sphG(1,22,14),'#080910',0,.0007,.0038,0,0,0,.0116,.0114,.0070);
    addPart(glints,sphG(.0034,10,7),'#ffffff',-.0036,.0054,.0096);
    addPart(glints,sphG(.00145,8,6),'#c8e6f5',.0044,-.0028,.0102);
    const sparkle=meshOf(glints,matGlow());
    sparkle.castShadow=false;
    eye.add(meshOf(rim,RIG.matSkin()),meshOf(iris,RIG.matCornea()),sparkle);
    headPivot.add(eye);lids.push(eye);

    // 娇俏微立的浅粉郁金香花瓣耳，位置偏高偏侧，轻薄透粉。
    const ear=new THREE.Group(),parts=[];
    ear.position.set(s*.058,.053,.046);
    const shell=loft('z',[
      [-.011,.007,.013,0,.015],[-.009,.021,.028,0,.018],
      [-.004,.030,.037,0,.020],[.0015,.033,.040,0,.021],[.0055,.031,.039,0,.021],
      [.0062,.028,.036,0,.020],[.0035,.025,.032,0,.019],
      [-.0030,.018,.023,0,.016],[-.0065,.009,.011,0,.013]
    ],34,.92,(i,x,y)=>{
      const outer=tint(rgb('#c8a3a0'),rgb('#e5a8a0'),.42+.50*(y+.36));
      return tint(outer,rgb('#f5c1b8'),sat((i-2.4)*.50),1.0-.08*sat(i-5)+y*.12);
    });
    const pinna=shell.attributes.position;
    for(let i=0;i<pinna.count;i++){
      const y=pinna.getY(i);
      pinna.setXYZ(i,pinna.getX(i)*(.74+4.2*y)+s*y*.16,y,pinna.getZ(i)-1.6*y*y);
    }
    shell.computeVertexNormals();
    addPart(parts,shell,'#ffffff',0,0,0,-.18,s*.52,-s*.26);
    addPart(parts,sphG(1,12,6),'#7a808d',-s*.003,.002,-.004,-.22,s*.44,-s*.20,.009,.008,.008);
    ear.add(meshOf(parts,RIG.matSkin()));headPivot.add(ear);ears.push(ear);
    const flush=[];
    addPart(flush,sphG(1,12,8),'#ff473d',0,.034,.010,0,0,0,.021,.027,.004);
    const blush=meshOf(flush,matGlow());blush.castShadow=false;
    ear.add(blush);ear.userData.blush=blush;
  }
  const tip=meshOf(wet,RIG.matCornea());tip.name='nose';nose.add(tip);
  headPivot.add(nose,meshOf(detail,RIG.matBody()));

  function paw(parts,y,z,k,hind=false){
    addPart(parts,sphG(1,12,7),'#eca49a',0,y,z,0,0,0,.0165*k,.0095,.022*k);
    addPart(parts,sphG(1,10,6),'#d8837f',0,y-.0075,z+.003,0,0,0,.0105*k,.003,.0115*k);
    const edge=hind?2:1.5;
    for(let i=-edge;i<=edge;i++){
      const tip=z+(.028-i*i*.0027)*k,x=i*(hind?.0070:.0075)*k;
      addPart(parts,sphG(1,8,6),'#f3b2a7',x,y-.0038,tip,0,i*.13,0,.0045*k,.0052,.0112*k);
      addPart(parts,tube([new V(x,y-.002,tip+.005*k),new V(x*1.10,y-.0024,tip+.0098*k),
        new V(x*1.16,y-.0060,tip+.013*k)],[.0021,.0014,.0004],5),'#f6dfd0');
    }
  }
  const front=[],rear=[];
  for(const s of [-1,1]){
    const shoulder=new THREE.Group(),elbow=new THREE.Group(),upper=[],lower=[];
    shoulder.position.set(s*.048,.09,.104);
    // 奶白小前肢从蓝灰披肩下自然伸出，不再有突兀黑袖套。
    addPart(upper,loft('y',[[-.050,.0145,.0145],[-.039,.017,.0185,0,.003],
      [-.018,.0215,.024,-s*.003,.003],[.008,.0245,.030,-s*.008,0],[.025,.016,.024,-s*.014,0]],20,1,
      (i)=>tint(light,hoodCol,sat((i-2.4)*.48))),'#ffffff');
    shoulder.add(meshOf(upper,matFur()));
    elbow.position.set(0,-.046,-.003);
    addPart(lower,loft('y',[[-.034,.010,.0115,0,-.007],[-.021,.0125,.0145,0,-.003],
      [-.007,.0148,.0155],[.009,.0142,.0145]],20),whiteHex);
    addPart(lower,sphG(1,12,8),whiteHex,0,0,0,0,0,0,.0145,.0145,.015);
    addPart(lower,sphG(1,10,6),'#ebb0a5',0,-.028,.012,-.34,0,0,.0105,.0105,.0135);
    paw(lower,-.033,.019,.95);
    elbow.add(meshOf(lower,matFur()));
    shoulder.add(elbow);pose.add(shoulder);front.push({shoulder,elbow});

    const hip=new THREE.Group(),hind=[];
    hip.position.set(s*.058,.09,-.122);
    // 圆润饱满的雪白大腿，上端柔和内收融入胖臀。
    addPart(hind,loft('y',[[-.079,.0115,.014,0,.014],[-.068,.0155,.018,0,.016],
      [-.052,.019,.023,-s*.002,.009],[-.034,.025,.030,-s*.005,0],
      [-.015,.032,.038,-s*.010,-.006],[.012,.036,.047,-s*.017,-.006],[.042,.024,.036,-s*.023,0]],24,1,
      (i)=>tint(bellyTint,light,sat((i-1)*.28))),'#ffffff');
    addPart(hind,sphG(1,10,6),'#e8a89d',0,-.076,-.013,-.32,0,0,.012,.012,.020);
    paw(hind,-.079,.002,1.16,true);
    hip.add(meshOf(hind,matFur()));pose.add(hip);rear.push(hip);
  }

  // 足跟与趾端分别采样，转身、减速时用肩胛和髋部的小幅滑动消除穿地。
  // 摆动腿仍能离地，抬身、翻滚动作不强行吸附到地面。
  const legMatrix=new THREE.Matrix4();
  function footContact(joint,elbow,idle){
    // 跨台阶时落地关节有世界空间修正。下一帧先恢复静置点，不能累加偏移。
    joint.userData.rest??=joint.position.clone();
    joint.position.copy(joint.userData.rest);
    if(Math.abs(pose.rotation.x)>.35 || Math.abs(pose.rotation.z)>.32 || pose.position.y>.042)return;
    joint.updateMatrix();
    legMatrix.multiplyMatrices(pose.matrix,joint.matrix);
    if(elbow){
      elbow.updateMatrix();
      legMatrix.multiply(elbow.matrix);
    }
    const e=legMatrix.elements;
    const heel=elbow ? .006:-.029,tip=elbow ? .063:.058;
    const low=e[13]-e[5]*(elbow ? .043:.089)+Math.min(e[9]*heel,e[9]*tip)-Math.abs(e[1])*.016;
    joint.position.y+=clamp((.0007-low)/pose.matrix.elements[5],-.009*idle,.024);
  }

  // 沿连续曲线积分两节骨骼的姿势。尾根绑定臀部，尾尖柔润渐细。
  const tailA=new THREE.Euler(),tailB=new THREE.Euler();
  const TN=32, sides=16, tp=[],tailR=[],tints=[];
  for(let i=0;i<=TN;i++){
    const u=i/TN,k=.90+.14*u+(i%2?.022:-.015);
    tp.push(new V(0,.10,-.195-.43*u));
    tailR.push(i===TN?.0016:(.0174-.0140*Math.pow(u,.92))*(i%2?1:.985));
    for(let j=0;j<sides;j++){
      const back=Math.max(0,-S(j*PI*2/sides))*(1-u);
      const scale=k*(.975+.035*rand(i*41+j+8)-.14*back);
      tints.push(.68*scale,.415*scale,.385*scale);
    }
  }
  const skin=tube(tp,tailR,sides,true);
  skin.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
  const tailMesh=new THREE.Mesh(skin,RIG.matSkin());
  tailMesh.name='rat:tail';tailMesh.castShadow=tailMesh.receiveShadow=true;
  tailMesh.frustumCulled=false;pose.add(tailMesh);
  const step=new V();
  let thickness=1;
  function buildTail(puff,t){
    thickness=puff;
    bodyMesh.updateMatrix();
    tp[0].set(0,.101,-.199).applyMatrix4(bodyMesh.matrix);
    for(let i=1;i<=TN;i++){
      const u=i/TN,f=u*u*(3-2*u);
      const pitch=tailA.x+tailB.x*f+.11*C(u*PI*2)-.09;
      const yaw=tailA.y+tailB.y*f+.35*S(u*PI*2-.56)+.15*S(t*2.45-u*5.3);
      step.set(-S(yaw)*C(pitch),S(pitch),-C(yaw)*C(pitch)).multiplyScalar(.435/TN);
      step.applyAxisAngle(rollAxis,tailA.z*(1-u));
      tp[i].copy(tp[i-1]).add(step);
      tp[i].y=Math.max(tailR[i]*thickness+.003,tp[i].y);
    }
    skin.reshape(tp,thickness);
  }
  const rollAxis=new V(0,0,1);
  function fitTail(fit){
    fit(root,pose,tp,tailR,skin,thickness,.0142);
  }

  /* ---- 脚下软阴影 ---- */
  const blob = shadowBlob(0.62, .8);
  blob.position.z = -0.02;
  root.add(blob);

  function apply(cur,react,speedK,t,phase,lastPose,slipK){
    /* ---- 4) 应用到骨架 ----
       惯性层（急停/回弹/落地/发抖）用解析包络直接叠，不走阻尼，
       这样「0.18s 衰减」「0.12s 回弹」是精确的，不被一阶滤波拖长。 */
    const landSq = react.land * 0.16;
    bodyMesh.position.set(0, cur.by - react.land * 0.020 - react.bump * 0.008,
                          cur.bz - react.bump * 0.045);
    bodyMesh.scale.set(cur.bsx * (1 + landSq * 0.55),
                       cur.bsy * (1 - landSq),
                       cur.bsz * (1 + landSq * 0.55));
    bodyMesh.rotation.x = cur.brx;
    bodyMesh.rotation.z = cur.brz + react.bump * 0.10 * react.side + react.shake * 0.22;

    pose.rotation.set(
      cur.prx + react.stop * 0.20 - react.bump * 0.30,
      cur.pry + react.shake * 0.90,
      cur.prz + react.loseRoll
    );
    pose.position.y = cur.py + react.bump * 0.012;

    headPivot.position.y = .122 + cur.hY + .55*bodyMesh.position.y;
    // 一次短嗅之后停顿，冲刺时鼻尖收稳。
    const sniff=Math.pow(Math.max(0,C(t*3.6)),3)*S(t*26)*(1-sat(speedK));
    nose.position.y=-.003+.0026*sniff;
    nose.position.z=.201+.0017*sniff;
    headPivot.rotation.set(cur.hRX, cur.hRY + react.shake * 0.50,
                           cur.hRZ + react.shake * 0.70);

    ears[0].rotation.set(cur.eLRX + react.earX + react.earY, 0,
                         cur.eLRZ - react.shake * 0.80);
    ears[1].rotation.set(cur.eRRX + react.earX - react.earY, 0,
                         cur.eRRZ + react.shake * 0.80);

    const lid = clamp(cur.lid, 0, 1);
    for(const eye of lids)eye.scale.set(1+.26*cur.startled,1-.96*lid+.39*cur.startled,1+.3*cur.startled);
    for(const ear of ears){
      ear.userData.blush.visible=cur.red>.04;
      if(ear.userData.blush.visible)ear.userData.blush.scale.setScalar(cur.red);
    }

    jawPivot.rotation.x = clamp(cur.jaw, 0, 1) * 0.85;

    front[0].shoulder.rotation.set(cur.flRX, 0, cur.flRZ);
    front[1].shoulder.rotation.set(cur.frRX, 0, cur.frRZ);
    front[0].elbow.rotation.x = cur.flEB;
    front[1].elbow.rotation.x = cur.frEB;
    rear[0].rotation.set(cur.rlRX, 0, cur.rlRZ);
    rear[1].rotation.set(cur.rrRX, 0, cur.rrRZ);
    pose.updateMatrix();
    const plant=clamp(1-speedK*4,0,1);
    for(let i=0;i<2;i++){
      footContact(front[i].shoulder,front[i].elbow,plant);
      footContact(rear[i],null,plant);
    }

    tailA.set(cur.tARX + react.tailX + react.bump * 0.38,
                       cur.tARY + react.tailY - react.loseRoll * 0.8,
                       cur.tARZ + react.loseRoll * 0.35);
    tailB.set(cur.tBRX, cur.tBRY, 0);
    buildTail(clamp(cur.tailPuff,1,1.55),t);

    blob.scale.set(1 + slipK * 0.25 + react.land * 0.20, 1,
                   1 + slipK * 0.2 + react.land * 0.16);
    blob.material.opacity = 0.8;

    /* 跑起来时阴影略淡，腾空时缩小 */
    const air = clamp(cur.by / 0.06, 0, 1);
    blob.scale.multiplyScalar(1 - air * 0.25);
  }

  const soles=[...front.map(f=>f.elbow.children[0]),...rear.map(hip=>hip.children[0])];
  return {bodyMesh,headPivot,tailA,fitTail,apply,soles,anchors:[...front.map(f=>f.shoulder),...rear]};
}
