function pressStage(p){
  const group=new THREE.Group();
  group.name='story:press_conference';
  group.position.set(p.x,p.groundY,p.z);

  const {parts,box,cyl}=RIG.partList();

  // 1. 低矮写实木质发布会地台 + 前后两级台阶（方便老鼠直接走上去或一跃而上）
  box(0x283544,0,0.12,0,4.8,0.24,2.5);
  box(0x3a4d61,0,0.25,0,4.6,0.03,2.3);
  box(0x8c2f39,0,0.268,0.05,4.2,0.014,2.0); // 舞台深红地毯
  // 南侧与东西侧低台阶
  box(0x334456,0,0.07,1.42,2.2,0.14,0.38);
  box(0x334456,-2.56,0.07,0.1,0.34,0.14,1.2);
  box(0x334456,2.56,0.07,0.1,0.34,0.14,1.2);

  // 2. 写实蓝白企业新闻背板（潮湾保险澄清说明会）
  box(0x163854,0,1.38,-1.06,4.5,2.24,0.12);
  box(0xf4ead3,0,1.44,-0.99,4.24,1.86,0.04); // 米白主版面
  box(0x185272,0,2.06,-0.96,4.24,0.44,0.04); // 顶部深蓝标头带
  box(0xd99b38,0,1.81,-0.95,4.24,0.07,0.04); // 金色细分割条
  // 背板上的克制几何徽记（潮湾保险纯金印章装饰）
  for(let i=-2;i<=2;i++){
    box(0x24678a,i*0.72,1.25,-0.96,0.46,0.14,0.03);
    box(0xd8ccb2,i*0.72,0.92,-0.96,0.52,0.06,0.02);
  }
  // 两侧立柱支撑脚
  for(const s of [-1,1]){
    box(0x1d2630,s*2.26,1.34,-1.04,0.10,2.3,0.18);
    box(0x1d2630,s*2.26,0.28,-0.88,0.12,0.08,0.52);
  }

  // 3. 中央木质演讲台 + 5 支银色麦克风 + 一叠白纸澄清稿
  box(0x5b3b24,0,0.78,0.35,0.88,1.04,0.54);
  box(0x734b2f,0,1.32,0.37,0.98,0.08,0.62,0.12); // 略微倾斜的讲台桌面
  box(0xd99b38,0,0.98,0.63,0.46,0.34,0.03);      // 讲台正面金色铭牌
  box(0xf8f3e6,0.02,1.37,0.35,0.36,0.02,0.26,0.12); // 澄清演讲稿
  // 5 支银色麦克风与黑色防风棉
  for(let i=-2;i<=2;i++){
    const mx=i*0.13;
    cyl(0xbfc8d0,mx,1.49,0.24,0.011,0.24);
    cyl(0x24292e,mx,1.61,0.22,0.028,0.06);
  }

  // 4. 延伸向南侧的红毯与 6 根金色隔离柱 + 折椅记者席
  box(0x9b2d38,0,0.015,3.55,1.8,0.02,4.1);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const rz=2.1+j*1.35;
      cyl(0xd9a742,s*1.25,0.42,rz,0.03,0.82);
      cyl(0x232930,s*1.25,0.02,rz,0.13,0.04);
      if(j<2)box(0x9e2b36,s*1.25,0.68,rz+0.68,0.03,0.03,1.32);
    }
  }
  // 记者区两排写实折叠椅
  for(let row=0;row<2;row++){
    for(const sx of [-2.4,-1.7,1.7,2.4]){
      const cz=2.8+row*1.25;
      box(0x3a4654,sx,0.42,cz,0.46,0.05,0.44);
      box(0x2b3642,sx,0.72,cz+0.20,0.46,0.58,0.05);
    }
  }
  group.add(RIG.meshOf(parts,RIG.matBody()));

  const paint=StoryProps.signPainter({stripe:14,top:142,header:58,headerY:72,baseline:416});
  const backMat=paint('#133652','#cc2233','● LIVE 潮湾保险 · 最终澄清发布会',
    '绝无鼠患 · 坚持零赔付','全城同步直播 · 潮湾新闻频道');
  const backSign=new THREE.Mesh(new THREE.PlaneGeometry(4.26,1.92),backMat(4.26,1.92));
  backSign.position.set(0,1.44,-0.91);
  group.add(backSign);
  const paperBits=StoryProps.fragments(group,14,.22,.006,.16,()=>0xfaf5e6,THREE.MeshLambertMaterial);
  R3.add(group);
  return {stageGroup:group,paperBits};
}
