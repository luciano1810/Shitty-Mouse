function buildRat(root,pose){
  const {clamp, sphG, addPart, meshOf, matFur, matGlow, rand}=RIG;
  const S = Math.sin, C = Math.cos, PI = Math.PI;
  const {loft,tube}=FORM3, V=THREE.Vector3;
  const {sat,tint,rgb,whiteHex,hoodDeep}=RatCoat;
  const headPivot=new THREE.Group();
  headPivot.position.set(0,.122,.12);
  const {pivot:bodyMesh,bodyMesh:contact,headMesh}=RatCoat.mount(pose,headPivot);
  const detail=[],lids=[],ears=[];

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
    [.0052,.0142,.0098],[.0095,.0082,.0056]],24,.92),'#bb6768');
  const curve=(list,pts,r,color)=>{
    const path=new THREE.CatmullRomCurve3(pts.map(a=>new V(...a))).getPoints(10);
    addPart(list,tube(path,path.map((_,i)=>r*(1-.84*i/10)),6),color);
  };
  for(const s of [-1,1]){
    addPart(wet,sphG(1,12,7),'#9c4d54',s*.0074,.001,.0090,0,s*.34,s*.30,.0036,.0019,.0012);
    addPart(detail,sphG(1,10,6),'#f8ecda',s*.0028,-.023,.174,0,0,0,.0026,.0038,.0024);
    curve(detail,[[0,-.011,.199],[0,-.018,.197],[s*.009,-.024,.191],[s*.023,-.024,.184]],.00125,'#82474b');
    // 吻垫上两排错开的毛孔，长触须向前探、短须向下收。
    for(let i=0;i<7;i++){
      const f=i/6,z=.168+.006*(i%3),y=-.022+f*.023;
      const x=[.049,.045,.039][i%3]-.004*Math.abs(f-.48);
      const reach=.067+.014*S(i*2.4),rise=(f-.51)*.064;
      const sweep=-reach*(.16+.26*C(i*2.8));
      addPart(detail,sphG(.0014,7,5),'#855f5a',s*x,y,z);
      curve(detail,[[s*(x-.004),y,z],[s*(x+.017),y+.48*rise+.003,z+.002],
        [s*(x+.039),y+.83*rise+.002,z+.38*sweep],[s*(x+reach),y+rise-.007,z+sweep]],
        i%2?.00074:.00088,i%2?'#c5b5a6':'#f3e9df');
    }

    // 蓝灰面罩在 z=.116、y=.031 处半宽约 .064，眼轴沿眼窝法线。
    const eye=new THREE.Group(),rim=[],iris=[],glints=[];
    eye.position.set(s*.060,.031,.116);
    eye.rotation.order='YXZ';
    eye.rotation.set(-.39,s*.98,-s*.08);
    addPart(rim,loft('z',[[-.007,.015,.0146],[-.001,.0146,.0142],[.001,.0133,.0130],
      [.0015,.012,.0118]],28,.98,(i,x,y)=>tint(rgb('#30303b'),hoodDeep,.44-.38*y)),'#ffffff');
    addPart(iris,sphG(1,14,10),'#21191a',0,0,.0005,0,0,0,.0132,.0129,.0075);
    addPart(iris,sphG(1,14,10),'#0e0c12',0,.0007,.0022,0,0,0,.0106,.0106,.0067);
    // 眼缘压在角膜外圈上，整个眼窝随眨眼收合。
    curve(rim,[[-.016,-.001,-.001],[-.009,.010,.002],[0,.013,.0025],[.010,.009,.002],[.017,-.001,-.001]],.0019,'#35272a');
    curve(rim,[[-.015,-.001,0],[-.009,-.010,.002],[0,-.013,.002],[.011,-.008,.001],[.016,0,-.001]],.0013,'#533e3a');
    curve(rim,[[-.021,.001,-.003],[-.011,.013,.001],[0,.015,.002],[.010,.012,.001],[.020,.001,-.003]],.0027,'#343340');
    curve(rim,[[-.019,-.002,-.002],[-.010,-.013,.0008],[0,-.015,.001],[.012,-.011,.0004],[.018,-.001,-.002]],.0017,'#423d42');
    addPart(glints,sphG(.0023,10,7),'#fff6ed',-.0034,.0045,.0071);
    addPart(glints,sphG(.0011,8,6),'#b7c9dd',.0048,.0028,.0076);
    const sparkle=meshOf(glints,matGlow());
    sparkle.castShadow=false;
    eye.add(meshOf(rim,RIG.matSkin()),meshOf(iris,RIG.matCornea()),sparkle);
    headPivot.add(eye);lids.push(eye);

    // 娇俏微立的浅粉郁金香花瓣耳，位置偏高偏侧，轻薄透粉。
    const ear=new THREE.Group(),parts=[];
    ear.position.set(s*.066,.058,.043);
    const shell=loft('z',[
      [-.011,.007,.013,0,.015],[-.009,.021,.028,0,.018],
      [-.004,.030,.037,0,.020],[.0015,.033,.040,0,.021],[.0055,.031,.039,0,.021],
      [.0062,.028,.036,0,.020],[.0035,.025,.032,0,.019],
      [-.0030,.018,.023,0,.016],[-.0065,.009,.011,0,.013]
    ],34,.92,(i,x,y)=>{
      const outer=tint(rgb('#854643'),rgb('#b56a57'),sat(i/4)*.68+.22*y);
      const rim=tint(outer,rgb('#b77061'),sat((i-3)*.55));
      return tint(rim,rgb('#502529'),sat((i-4.7)/3)*(.96-.24*y));
    });
    const pinna=shell.attributes.position;
    for(let i=0;i<pinna.count;i++){
      const y=pinna.getY(i);
      pinna.setXYZ(i,pinna.getX(i)*(.74+4.2*y)+s*y*.16,y,pinna.getZ(i)-1.6*y*y+.0024*S(82*y)*pinna.getX(i)/.033);
    }
    shell.computeVertexNormals();
    addPart(parts,shell,'#ffffff',0,0,0,-.35,s*.65,-s*.34);
    // The folded pink rim reads from the follow camera as well as from the front.
    const helix=[];
    for(let i=0;i<=20;i++){
      const a=-PI*.44+PI*1.88*i/20,y=.021+.039*S(a);
      helix.push(new V(.031*C(a)*(.74+4.2*y)+s*y*.16,y,.005-1.6*y*y));
    }
    addPart(parts,tube(helix,helix.map((_,i)=>.0015+.0018*S(PI*i/20)),6),
      '#c68a74',0,0,0,-.35,s*.65,-s*.34);
    // A double-folded rim on the rear of the ear catches the courtyard light
    // when seen from behind. Keep the ear outline and its rotation unchanged.
    const backArc=helix.slice(6,15).map(pt=>new V(pt.x*.86,pt.y*.94,pt.z-.011));
    addPart(parts,tube(backArc,backArc.map((_,i)=>.0008+.0010*S(PI*i/13)),6),
      '#af6458',0,0,0,-.35,s*.65,-s*.34);
    const fold=[new V(-s*.004,.003,-.003),new V(-s*.012,.014,.002),
      new V(-s*.012,.025,.001),new V(-s*.006,.034,-.004),new V(s*.003,.036,-.007)];
    addPart(parts,tube(fold,[.002,.0033,.0025,.0017,.0004],7),'#9b564d',0,0,0,-.35,s*.65,-s*.34);
    const flap=meshOf(parts,RIG.matSkin());flap.name='ear';
    ear.add(flap);headPivot.add(ear);ears.push(ear);
    const flush=[];
    addPart(flush,sphG(1,12,8),'#ff473d',0,.034,.010,0,0,0,.021,.027,.004);
    const blush=meshOf(flush,matGlow());blush.castShadow=false;
    ear.add(blush);ear.userData.blush=blush;
  }
  const tip=meshOf(wet,RIG.matCornea());tip.name='nose';nose.add(tip);
  headPivot.add(nose,meshOf(detail,RIG.matBody()));

  function paw(parts,y,z,k,hind=false){
    addPart(parts,sphG(1,12,7),'#c07871',0,y,z,0,0,0,.0165*k,.0095,.022*k);
    addPart(parts,sphG(1,10,6),'#d8837f',0,y-.0075,z+.003,0,0,0,.0105*k,.003,.0115*k);
    const edge=hind?2:1.5;
    for(let i=-edge;i<=edge;i++){
      const tip=z+(.028-i*i*.0027)*k,x=i*(hind?.0070:.0075)*k;
      addPart(parts,sphG(1,8,6),'#ca857b',x,y-.0038,tip,0,i*.13,0,.0045*k,.0052,.0112*k);
      addPart(parts,sphG(1,6,4),'#d57971',x,y-.0076,tip+.002,0,i*.13,0,.0034*k,.0016,.0056*k);
      addPart(parts,tube([new V(x,y-.002,tip+.005*k),new V(x*1.10,y-.0024,tip+.0098*k),
        new V(x*1.16,y-.0060,tip+.013*k)],[.0021,.0014,.0004],5),'#f6dfd0');
    }
  }
  function pawJoint(parent,parts,y){
    const foot=new THREE.Group(),mesh=meshOf(parts,limbFur);
    foot.position.y=y;mesh.position.y=-y;
    foot.add(mesh);parent.add(foot);
    return foot;
  }
  const front=[],rear=[],limbFur=SURFACE3.groom(matFur(),-1.28);
  for(const s of [-1,1]){
    const shoulder=new THREE.Group(),elbow=new THREE.Group(),lower=[];
    shoulder.position.set(s*.048,.09,.104);
    elbow.position.set(0,-.046,-.003);
    addPart(lower,sphG(1,10,6),'#ebb0a5',0,-.028,.012,-.34,0,0,.0105,.0105,.0135);
    paw(lower,-.033,.019,.95);
    const foot=pawJoint(elbow,lower,-.032);
    shoulder.add(elbow);pose.add(shoulder);front.push({shoulder,elbow,foot});

    const hip=new THREE.Group(),hind=[];
    hip.position.set(s*.058,.09,-.122);
    addPart(hind,sphG(1,10,6),'#e8a89d',0,-.076,-.013,-.32,0,0,.012,.012,.020);
    paw(hind,-.079,.002,1.16,true);
    const knee=new THREE.Group();
    knee.position.y=-.045;hip.add(knee);
    const pawNode=pawJoint(knee,hind,-.033);
    pawNode.children[0].position.y+=.045;
    pose.add(hip);rear.push({hip,knee,foot:pawNode});
  }

  const legs=[];
  for(let i=0;i<2;i++){
    const s=i?1:-1;
    legs.push({hip:front[i].shoulder,knee:front[i].elbow,foot:front[i].foot,s,front:true,a:.046,b:.032},
      {...rear[i],s,front:false,a:.045,b:.033});
  }
  HeroPelt.build('rat',pose,bodyMesh,headPivot,contact.geometry,headMesh.geometry,legs);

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
    const u=i/TN,k=.86+.18*u+(i%2?.064:-.036);
    tp.push(new V(0,.10,-.195-.43*u));
    tailR.push(i===TN?.0016:(.0162-.0136*Math.pow(u,.80))*(i%2?1:.985));
    for(let j=0;j<sides;j++){
      const back=Math.max(0,-S(j*PI*2/sides))*(1-u);
      const scale=k*(.975+.035*rand(i*41+j+8)-.14*back);
      tints.push((.30+.12*u)*scale,(.126+.05*u)*scale,(.11+.052*u)*scale);
    }
  }
  const skin=tube(tp,tailR,sides,true);
  skin.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
  const tailSkin=RIG.matSkin().clone();
  tailSkin.tideSurface={...RIG.matSkin().tideSurface,tailBands:106};
  const tailMesh=new THREE.Mesh(skin,tailSkin);
  tailMesh.name='rat:tail';tailMesh.castShadow=tailMesh.receiveShadow=true;
  tailMesh.frustumCulled=false;pose.add(tailMesh);
  const step=new V(),tailW=new V(),prevW=new V(),stepW=new V(),poseInv=new THREE.Matrix4();
  let thickness=1;
  function buildTail(puff,t){
    thickness=puff;
    bodyMesh.updateMatrix();
    poseInv.copy(pose.matrix).invert();
    tp[0].set(0,.101,-.199).applyMatrix4(bodyMesh.matrix);
    prevW.copy(tp[0]).applyMatrix4(pose.matrix);
    const segLen=.435/TN;
    for(let i=1;i<=TN;i++){
      const u=i/TN,f=u*u*(3-2*u);
      const pitch=tailA.x+tailB.x*f+.11*C(u*PI*2)-.09;
      const yaw=tailA.y+tailB.y*f+.35*S(u*PI*2-.56)+.15*S(t*2.45-u*5.3);
      step.set(-S(yaw)*C(pitch),S(pitch),-C(yaw)*C(pitch)).multiplyScalar(segLen);
      step.applyAxisAngle(rollAxis,tailA.z*(1-u));
      tp[i].copy(tp[i-1]).add(step);
      // 按根空间地板（y=0）钳制尾巴高度并保持节长，直立坐起时尾尖不会插进地下。
      const floor=tailR[i]*thickness+.004;
      tailW.copy(tp[i]).applyMatrix4(pose.matrix);
      if(tailW.y<floor){
        tailW.y=floor;
        stepW.subVectors(tailW,prevW);
        const d=stepW.length();
        if(d>segLen*1.04)tailW.copy(prevW).addScaledVector(stepW,segLen/d);
        if(tailW.y<floor)tailW.y=floor;
        tp[i].copy(tailW).applyMatrix4(poseInv);
      }
      prevW.copy(tailW);
    }
    // 沿接触线放松曲率。相邻节的凸组合不会把尾巴压入地板。
    for(let pass=0;pass<5;pass++){
      step.copy(tp[0]);
      for(let i=1;i<TN;i++){
        prevW.copy(tp[i]);
        tp[i].multiplyScalar(.48).addScaledVector(step,.26).addScaledVector(tp[i+1],.26);
        tailW.copy(tp[i]).applyMatrix4(pose.matrix);
        const floor=tailR[i]*thickness+.004;
        if(tailW.y<floor){
          tailW.y=floor;
          tp[i].copy(tailW).applyMatrix4(poseInv);
        }
        step.copy(prevW);
      }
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
      cur.pry,
      cur.prz + react.loseRoll
    );
    const pitchLift = Math.max(0, Math.abs(S(pose.rotation.x)) - 0.12) * 0.24;
    const duckLift = Math.max(0, -cur.by - 0.015);
    pose.position.y = Math.max(cur.py + react.bump * 0.012, pitchLift + duckLift);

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
    rear[0].hip.rotation.set(cur.rlRX, 0, cur.rlRZ);
    rear[1].hip.rotation.set(cur.rrRX, 0, cur.rrRZ);
    pose.updateMatrix();
    const plant=clamp(1-speedK*4,0,1);
    for(let i=0;i<2;i++){
      const {shoulder,elbow}=front[i];
      // 捧食时肘部压低，让爪背留在下巴下方。
      shoulder.rotation.x+=.49*cur.feed;
      elbow.rotation.x+=1.19*cur.feed;
      footContact(shoulder,elbow,plant);
      shoulder.position.z+=.044*cur.feed;
      shoulder.position.x*=1-.22*cur.feed;
      footContact(rear[i].hip,null,plant);
    }

    tailA.set(cur.tARX + react.tailX + react.bump * 0.38,
                       cur.tARY + react.tailY - react.loseRoll * 0.8,
                       cur.tARZ + react.loseRoll * 0.35);
    tailB.set(cur.tBRX, cur.tBRY, 0);
    buildTail(clamp(cur.tailPuff,1,1.55),t);

    // Plane lies flat after its X rotation. Local Y, not Z, follows the body length.
    const air = clamp(cur.by / .06, 0, 1);
    blob.scale.set(.74 + slipK*.24 + react.land*.20, 1.16 + slipK*.20 + react.land*.16, 1);
    blob.scale.multiplyScalar(1 - air*.18);
    blob.material.opacity = .86 - .25*air - .07*speedK;
  }

  const soles=[...front,...rear].map(l=>l.foot.children[0]);
  return {bodyMesh,contact,headPivot,ears,jaw:jawPivot,tailA,fitTail,apply,soles,legs,
    tail:{points:tp,refresh:()=>skin.reshape(tp,thickness)},
    anchors:[...front.map(f=>f.shoulder),...rear.map(l=>l.hip)]};
}
