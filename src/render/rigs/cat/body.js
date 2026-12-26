// 花色、体型和实例化的四肢。
const catBody=(()=>{
  function seedOf(c){
    const raw=c.idx??c.id;
    const len = c.id ? String(c.id).length : 3;
    /* 没有 id 也没有 idx：沿用老公式的默认种子，保证这类模型姿态不变 */
    if (raw === undefined || raw === null) return ((37 + len) % 997 + 997) % 997;
    if (typeof raw === 'number' && isFinite(raw)){
      return (((raw + 1) * 37 + len) % 997 + 997) % 997;
    }
    return CityMath.hashStr(raw)%997;
  }
  /* ---------------- 眼辉贴图（模块级，所有猫共用） ---------------- */
  let _glowTex = null,collarMaterial;
  function glowTex(){
    if (_glowTex) return _glowTex;
    const cv = inkCanvas(64,64);
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.22, 'rgba(255,255,255,.66)');
    gr.addColorStop(0.6, 'rgba(255,255,255,.16)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    _glowTex = new THREE.CanvasTexture(cv);
    return _glowTex;
  }
  return function makeCatBody(cat){
    const {V3, clamp, sphG, addPart, bake, meshOf, matFur, shadeHex, rand}=RIG;
    const c = cat || {};
    const breed=CATS[c.id]?c.id:c.idx;
    const def = c.def || CATS[breed] || CATS.orange;
    const bodyC = def.body || CATS.orange.body;
    const darkC = def.dark || CATS.orange.dark;
    const eyeC = def.eye || CATS.orange.eye;
    const muzzleC = shadeHex(bodyC, 1.22);
    const S = catScale(breed)*1.22;
    /* 每只猫一个稳定的小种子：眨眼、待机小动作错开，不要整队同步。
       seedOf 负责把字符串 id 也换算成有限整数，见函数上方说明。 */
    const seed = seedOf(c);

    const HEAD_Y = 0.198;   /* 颈根高度：歪头/弓背都绕这里转 */

    const root = new THREE.Group();
    const pose = new THREE.Group();     /* 整体倒地 / 滑行翻滚 */
    const spine = new THREE.Group();    /* 躯干下沉 / 俯仰 / 侧倾 */
    root.add(pose);
    pose.add(spine);

    /* ---------------- 躯干 ---------------- */
    const body = [];
    const loft=FORM3.loft,fur=RIG.colorOf(bodyC),stripe=RIG.colorOf(darkC);
    const shade=['r','g','b'].map(k=>clamp(stripe[k]/Math.max(.001,fur[k]),.19,.96));
    const trunk=[
      [-.238,.016,.025,0,.167],[-.227,.053,.058,0,.164],[-.203,.081,.08,0,.161],
      [-.17,.095,.091,0,.161],[-.145,.098,.094,0,.162],[-.129,.096,.091,0,.162],
      [-.104,.092,.088,0,.16],[-.078,.088,.086,0,.16],[-.057,.085,.084,0,.161],
      [-.029,.084,.082,0,.162],[.002,.086,.082,0,.165],[.018,.088,.084,0,.168],
      [.043,.09,.087,0,.168],[.071,.091,.089,0,.17],[.091,.091,.091,0,.171],
      [.117,.09,.092,0,.174],[.142,.082,.086,0,.18],[.17,.069,.07,0,.188],
      [.201,.053,.051,0,.199],[.214,.03,.034,0,.201]
    ];
    // 斑纹随体表和脊柱起伏，腹部柔和过渡到浅毛色。
    const patterned=({tabby:1,orange:.77,fat:.77,kitten:.59})[breed]??.18;
    const bibTint=[.34,.52,.67];
    const tabby=RIG.trunk(trunk,32,1,(i,x,y,j)=>{
      const phase=i*2.48+y*1.82+Math.sin(i*.89+x*3)+.8*x;
      const n=clamp((Math.cos(phase)-.22)*1.52,0,1)*clamp(y+.59+.16*Math.sin(x*5+i),0,1);
      const k=patterned*Math.max(n,clamp((y-.69)*2.4,0,.72));
      const bib=clamp((-y-.38+.27*clamp((i-13)*.24,0,1))*1.6,0,1);
      const a=.935+rand(i*42+j+seed)*.12;
      return shade.map((v,m)=>a*(1+(v-1)*k+bib*bibTint[m]));
    },breed==='fat'?.54:1.18);
    if(breed==='fat'){
      tabby.scale(1.09,1.065,1);
      tabby.translate(0,-.016,0);
    }
    addPart(body,tabby,bodyC);
    const bodyMesh = meshOf(body, matFur());
    const coat=SURFACE3.coat(bodyMesh,.010,2100);
    spine.add(bodyMesh);

    // 颈圈的前后沿分别贴住两排颈毛，跟随弓背和前扑拉长。猫牌偏到一侧，
    // 低头和舔爪时不会顶进下巴，也不会由标签承担整只猫的地面支承。
    const collar=[],wide=breed==='fat'?1.09:1,deep=breed==='fat'?1.065:1;
    const ribbon=({orange:0x286263,black:0x995436,kitten:0x93686d,tabby:0x385561,
      white:0x934145,fat:0x47685a,gray:0x543d59})[breed]||0x9a5139;
    const trim=shadeHex(ribbon,.53);
    addPart(collar,loft('z',[
      [.124,.093*wide,.097*deep,0,.176],[.129,.094*wide,.098*deep,0,.176],
      [.144,.09*wide,.094*deep,0,.179],[.151,.085*wide,.091*deep,0,.181]
    ],18,1,i=>i===0||i===3?[.62,.62,.62]:[1,1,1]),ribbon);
    collar[0].finish=SURFACE3.codes.cloth;
    for(const side of [-1,1]){
      const x=side*.088*wide;
      addPart(collar,RIG.boxG(.01,.026,.03),trim,x,.162,.135,0,0,side*.22);
      addPart(collar,sphG(1,9,5),0xddaa56,x*1.054,.162,.135,0,0,0,.003,.005,.005);
    }
    const tagX=.064*wide;
    addPart(collar,RIG.torusG(.009,.0028,5,10),0xd69b51,tagX,.106,.147,0,.74,0);
    addPart(collar,RIG.cylG(.014,.014,.005,12),0xd6a254,tagX,.09,.15,Math.PI/2,.16,-.76);
    addPart(collar,sphG(1,9,5),0xf3ca7d,tagX+.003,.09,.153,0,.77,0,.007,.007,.002);
    for(let i=1;i<collar.length;i++)collar[i].finish=SURFACE3.codes.metal;
    if(!collarMaterial){
      collarMaterial=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',true);
      collarMaterial.__keep=true;
    }
    const band=meshOf(collar,collarMaterial);
    band.name='cat:collar';
    bodyMesh.add(band);

    /* ---------------- 焦黑外壳 ----------------
       材质是共享的（vertexColors 烘在几何里），不能逐只调色。
       焦尸用一层略大的深色壳：活着时 opacity=0，烧死后淡入。 */
    const sootMat = new THREE.MeshStandardMaterial({
      color: 0x2a221d, roughness: 0.98, metalness: 0,
      transparent: true, opacity: 0, depthWrite: false, flatShading: true
    });
    const bodySoot=new THREE.Mesh(bodyMesh.geometry,sootMat);
    bodySoot.scale.set(1.023,1.026,1.022);bodySoot.position.y=-.004;
    bodySoot.castShadow = false;
    bodySoot.receiveShadow = false;
    bodySoot.visible = false;
    bodySoot.renderOrder = 1;
    spine.add(bodySoot);

    /* ---------------- 头（颈根轴心） ---------------- */
    const headPivot = new THREE.Group();
    headPivot.position.set(0, HEAD_Y, 0.168);
    headPivot.rotation.order = 'YXZ';   /* 先转头再低头，歪头才不会跟着甩 */
    spine.add(headPivot);

    const head = [];
    addPart(head,loft('z',[
      [-.021,.029,.04,0,.033],[0,.056,.057,0,.04],[.033,.078,.071,0,.04],
      [.06,.085,.072,0,.04],[.085,.08,.065,0,.037],[.104,.068,.052,0,.033],
      [.118,.05,.039,0,.027],[.134,.026,.022,0,.017]
    ],28,.92,(i,x,y)=>{
      const notch=Math.abs(Math.abs(x)-.23-.11*Math.sin(i*1.42));
      const mark=clamp(1-notch*6,0,1)*clamp((y-.47)*2.5,0,1);
      const cheek=clamp((Math.abs(x)-.56)*3,0,1)*clamp((Math.cos(y*14+i*.96)-.19)*1.5,0,1);
      const k=patterned*Math.max(mark,cheek*.75);
      return shade.map(v=>1+(v-1)*k+Math.max(0,-y)*.34);
    }),bodyC);
    for(const s of [-1,1]){
      addPart(head,sphG(1,12,8),muzzleC,s*.021,.013,.122,0,0,0,.029,.021,.024);
      addPart(head,sphG(1,10,6),darkC,s*.035,.059,.112,0,s*.34,s*.27,.022,.016,.01);
      addPart(head,FORM3.tube([new V3(s*.014,.056,.126),new V3(s*.028,.068,.122),
        new V3(s*.044,.067,.117),new V3(s*.057,.06,.102)],[.001,.003,.003,.001],5),shadeHex(darkC,.56));
      addPart(head,FORM3.tube([new V3(0,.018,.146),new V3(s*.002,.009,.146),
        new V3(s*.012,.003,.143),new V3(s*.027,.004,.141)],[.001,.0015,.0014,.0006],5),'#633c3a');
      addPart(head,sphG(1,7,5),'#5b3434',s*.008,.027,.151,0,0,s*.25,.003,.0017,.0014);
      for(let i=0;i<4;i++){
        const y=.004+i*.005;
        const mx=.028+.005*(i%2);
        const mz=.122+.024*Math.sqrt(1-((mx-.021)/.029)**2-((y-.013)/.021)**2);
        addPart(head,sphG(1,6,4),shadeHex(darkC,.87),s*mx,y,mz,0,s*.22,0,.0018,.0015,.001);
        addPart(head,FORM3.tube([new V3(s*.032,y,.137),new V3(s*.055,y+.008,.143),
          new V3(s*.091,y+.01,.154-i*.01),new V3(s*.128,y-.008+i*.007,.167-i*.021)],
          [.0011,.00075,.00048,.00018],4),'#efe4ce');
      }
    }
    addPart(head,loft('y',[[.017,.003,.004],[.028,.014,.007],[.033,.012,.004]],9),
      '#ba6a71',0,0,.145);
    const headMesh = meshOf(head, matFur());
    headPivot.add(headMesh);
    const headSoot=new THREE.Mesh(headMesh.geometry,sootMat);
    headSoot.scale.setScalar(1.024);
    headSoot.castShadow = false;
    headSoot.receiveShadow = false;
    headSoot.visible = false;
    headSoot.renderOrder = 1;
    headPivot.add(headSoot);

    /* 下颌：单独一块，绕铰链张开 */
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, 0.006, 0.086);
    headPivot.add(jawPivot);
    const jaw = [];
    addPart(jaw,sphG(1,10,6),'#5a2f36',0,-.002,.03,0,0,0,.023,.008,.025);
    addPart(jaw,sphG(1,10,5),'#b36870',0,.0002,.039,0,0,0,.014,.006,.015);
    addPart(jaw, sphG(1,12,7), muzzleC, 0, -.014, .03,0,0,0,.029,.012,.028);     /* 下巴 */
    const jawMesh = meshOf(jaw, matFur());
    jawPivot.add(jawMesh);

    /* 虹膜外缘有深环，角膜接收场景光，追逐时的眼底反光仍由光点单独处理。 */
    const eyes = [],pupils=[];
    for (const s of [-1, 1]){
      addPart(eyes,sphG(1,12,8),'#2d231b',s*.031,.054,.117,0,s*.27,s*.15,.0177,.0145,.0108);
      addPart(eyes,sphG(1,16,9),eyeC,s*.031,.054,.119,0,s*.27,s*.15,.016,.013,.011);
      const iris=[];
      addPart(iris,sphG(1,10,7),'#110e0e',0,0,0,0,0,0,.0046,.011,.003);
      const slit=meshOf(iris,RIG.matCornea());
      slit.castShadow=false;slit.position.set(s*.031,.054,.129);slit.rotation.y=s*.2;
      headPivot.add(slit);pupils.push(slit);
      addPart(eyes,sphG(.0027,6,4),'#eaf7ef',s*.027,.059,.131);
    }
    const eyeMesh = meshOf(eyes,RIG.matCornea());
    eyeMesh.castShadow = false;
    eyeMesh.receiveShadow = false;
    headPivot.add(eyeMesh);

    /* 眼睑：竖瞳前一层薄片，锚在眼睛上沿，靠 scale.y 从"缝"长到盖住整只眼。
       睁开时只是一条线，干脆隐藏，省一次 draw call。 */
    const lids = [];
    for (const s of [-1, 1]){
      addPart(lids, sphG(0.0185, 8, 6), shadeHex(bodyC, 0.92), s * 0.031, -0.017, 0,
              0, 0, 0, 1, 1, 0.36);
    }
    const lidMesh = meshOf(lids, matFur());
    lidMesh.position.set(0,.0715,.13);
    lidMesh.scale.y = 0.10;
    lidMesh.visible = false;
    lidMesh.castShadow = false;
    headPivot.add(lidMesh);

    /* 耳朵：同一块几何实例化两次，单耳抖/双耳后压都靠每帧写矩阵 */
    const earParts = [];
    const shell=loft('y',[[0,.034,.023],[.019,.036,.018],[.043,.024,.012,0,.004],
      [.068,.009,.006,0,.007],[.075,.003,.003,0,.008]],16,1,(i,x,y)=>{
      const k=.76+.41*Math.abs(x)+.04*i;
      return [k,k,k];
    });
    // 正面内凹，侧缘向前卷，内耳沿凹面由根部肉色过渡到耳尖的短毛。
    const earPos=shell.attributes.position;
    for(let i=16;i<64;i++){
      const v=Math.max(0,-Math.sin(i*TAU/16));
      earPos.setZ(i,earPos.getZ(i)-v**4*(i<48?.011:.004));
    }
    shell.computeVertexNormals();
    addPart(earParts,shell,darkC);
    addPart(earParts,loft('y',[[.015,.021,.005,0,-.009],[.029,.021,.005,0,-.0065],
      [.047,.012,.004,0,.001],[.065,.002,.002,0,.004]],12,1,(i,x,y)=>{
      const k=.65+.115*i+.21*Math.abs(x);
      return [k,k,k];
    }),'#cf8f82');
    for(const s of [-1,1])addPart(earParts,FORM3.tube([new V3(s*.026,.014,.012),
      new V3(s*.021,.031,.009),new V3(s*.013,.048,.002),new V3(s*.004,.064,-.004)],
      [.005,.0037,.0026,.0007],5),shadeHex(bodyC,1.1));
    const earMesh = new THREE.InstancedMesh(bake(earParts), matFur(), 2);
    earMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    earMesh.castShadow = true;
    earMesh.receiveShadow = true;
    earMesh.frustumCulled = false;    /* 矩阵每帧变，包围球不可靠，干脆不剔 */
    headPivot.add(earMesh);

    /* 眼辉：两个加法光点合成一个 Points（等价于两颗精灵，只花一次 draw call） */
    const glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      -0.031, 0.054, 0.1316, 0.031, 0.054, 0.1316
    ]), 3));
    const glowMat = new THREE.PointsMaterial({
      map: glowTex(), color: eyeC, size: 0.26, sizeAttenuation: true,
      transparent: true, opacity: 0.24, depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const eyeGlow = new THREE.Points(glowGeo, glowMat);
    eyeGlow.frustumCulled = false;
    headPivot.add(eyeGlow);

    /* ---------------- 四条腿（实例化 ×4） ---------------- */
    const LEGS = [
      { x: 0.060, z: 0.120, side: 1, front: true, ph: 0 },
      { x: -0.060, z: 0.120, side: -1, front: true, ph: Math.PI },
      { x: 0.064, z: -0.120, side: 1, front: false, ph: Math.PI * 0.5 },
      { x: -0.064, z: -0.120, side: -1, front: false, ph: Math.PI * 1.5 }
    ];
    const legParts = [];
    addPart(legParts,loft('y',[[-.126,.016,.019,0,-.006],[-.102,.018,.018,0,-.002],
      [-.075,.019,.019,0,.008],[-.053,.022,.026,0,.01],[-.034,.026,.032],
      [0,.034,.042,0,-.006],[.037,.031,.039],[.055,.016,.02]],10,1,(i,x,y)=>{
        const k=(i===2||i===4) ? .62*patterned : 0;
        return shade.map(v=>1+(v-1)*k+.3*clamp(1-i*.63,0,1));
      }),bodyC);
    addPart(legParts,sphG(1,10,6),muzzleC,0,-.119,.015,0,0,0,.027,.017,.036);
    for(const k of [-1.5,-.5,.5,1.5])addPart(legParts,sphG(1,6,4),muzzleC,k*.011,-.126,.041-.003*k*k,0,k*.14,0,.009,.01,.014);
    addPart(legParts,sphG(1,8,4),shadeHex(darkC,.74),0,-.133,.014,0,0,0,.015,.0032,.013);
    for(const i of [-1,0,1])addPart(legParts,FORM3.tube([
      new V3(i*.010,-.112,.042),new V3(i*.011,-.116,.048),new V3(i*.012,-.122,.052)],
      [.0005,.0013,.0006],4),shadeHex(muzzleC,.66));
    const legMesh = new THREE.InstancedMesh(bake(legParts), matFur(), 4);
    legMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    legMesh.frustumCulled = false;
    pose.add(legMesh);

    // 复用顶点缓冲，以截面颜色表现尾环，末梢由圆弧收束。
    const knots=[],radii=[],bands=[],aCol=RIG.colorOf(bodyC),bCol=RIG.colorOf(darkC);
    for(let i=0;i<21;i++){
      knots.push(new V3(0,.19+.014*i,-.212));radii.push(i===20?.0005:i===19?.011:.024-.00048*i);
      const ink=aCol.clone().lerp(bCol,(i>=17||i%5===0||i%5===1)?patterned:0);
      for(let k=0;k<8;k++)bands.push(ink.r,ink.g,ink.b);
    }
    const hide=FORM3.tube(knots,radii,8,true);
    hide.setAttribute('color',new THREE.Float32BufferAttribute(bands,3));
    const tailMesh=new THREE.Mesh(hide,matFur());
    tailMesh.frustumCulled=false;tailMesh.castShadow=true;tailMesh.receiveShadow=true;
    spine.add(tailMesh);

    const blob = shadowBlob(0.72, .82);
    root.add(blob);
    return {
      def, bodyC, darkC, S, seed, HEAD_Y, root, pose,
      spine, bodyMesh, coat, band, sootMat, bodySoot, headPivot, headMesh, headSoot,
      jawPivot, jawMesh, pupils, eyeMesh, lidMesh, earMesh, glowMat, eyeGlow,
      LEGS, legMesh, knots, radii, hide, tailMesh, blob
    };
  };
})();
