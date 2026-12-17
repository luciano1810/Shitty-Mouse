/* 卡皮巴拉、金丝熊。+Z 朝鼻尖，Y=0 在趾底，长度单位和 HERO3 一致。
   和老鼠共用动作时序。躯干、面部截面、毛色、爪趾与支撑步态分别塑形。 */
const RIGPETS = (function(){
  'use strict';
  const {addPart,sphG,meshOf,matFur,matCornea,matGlow,colorOf,rand,clamp}=RIG;
  const {loft,tube}=FORM3, V=THREE.Vector3;
  const {sin,cos,PI}=Math;
  const sat=x=>clamp(x,0,1);
  const bell=x=>Math.exp(-x*x);
  function pivot(parent,x=0,y=0,z=0){
    const node=new THREE.Group();
    parent.add(node);
    node.position.set(x,y,z);
    return node;
  }
  function bake(parent,parts,name,material=matFur()){
    const mesh=meshOf(parts,material);
    mesh.name=name;
    parent.add(mesh);
    return mesh;
  }
  function oval(parts,color,x,y,z,rx,ry,rz,ax=0,ay=0,az=0,n=16){
    addPart(parts,sphG(1,n,Math.max(6,n*2/3|0)),color,x,y,z,ax,ay,az,rx,ry,rz);
  }
  function line(parts,color,points,radii){
    // 触须和唇线的切向连续，细线在近景不会呈现折角。
    const knots=points.map(p=>new V(...p));
    const curve=new THREE.CatmullRomCurve3(knots),segments=(knots.length-1)*3;
    const widths=Array.from({length:segments+1},(_,i)=>{
      const a=Math.floor(i/3),b=Math.min(a+1,radii.length-1);
      return radii[a]+(radii[b]-radii[a])*(i%3)/3;
    });
    addPart(parts,tube(curve.getPoints(segments),widths,6),color);
  }
  const colors=new Map();
  function rgb(hex){
    if(!colors.has(hex))colors.set(hex,colorOf(hex).toArray());
    return colors.get(hex);
  }
  function blend(a,b,t,light=1){
    const x=typeof a==='string'?rgb(a):a,y=rgb(b);
    return x.map((v,i)=>(v+(y[i]-v)*sat(t))*light);
  }

  // 顺着躯干表面轻柔贴伏的极短绒毛，避免任何外翘尖刺。
  function guardHairs(){ /* 使用切向平滑的 SURFACE3.coat 绒边与家族 6 绒毛着色器，保持绘本轮廓洁净。 */ }

  function coat(pose,big){
    const parts=[];
    // 水豚：圆润敦实的面包体态，厚实胸颈自然托起大脑袋，消除头颈断层。
    // 金丝熊：圆滚滚的团子梨形，肥厚肩颈顺滑衔接颊囊。
    const rings=big?[
      [-.354,.014,.024,0,.220],[-.346,.064,.072,0,.225],[-.322,.108,.105,0,.235],
      [-.288,.138,.126,0,.248],[-.244,.156,.139,0,.257],[-.196,.164,.144,0,.260],
      [-.144,.166,.142,0,.258],[-.088,.163,.138,0,.251],[-.026,.157,.133,0,.245],
      [.036,.150,.130,0,.243],[.086,.144,.131,0,.250],[.124,.139,.133,0,.265],
      [.156,.134,.134,0,.282],[.184,.128,.132,0,.296],[.210,.120,.124,0,.308],
      [.232,.110,.114,0,.318],[.250,.096,.100,0,.324],[.266,.078,.082,0,.328],
      [.278,.054,.060,0,.331],[.285,.026,.032,0,.332]
    ]:[
      [-.150,.012,.020,0,.064],[-.144,.044,.042,0,.071],[-.130,.066,.059,0,.078],
      [-.106,.081,.071,0,.083],[-.080,.089,.079,0,.086],[-.052,.091,.080,0,.087],
      [-.022,.090,.079,0,.085],[.008,.088,.076,0,.084],[.036,.085,.074,0,.083],
      [.058,.082,.072,0,.083],[.076,.079,.068,0,.083],[.092,.074,.062,0,.082],
      [.106,.063,.052,0,.080],[.114,.040,.034,0,.078]
    ];
    const skin=RIG.trunk(rings,48,big?.94:.98,(i,x,y,j)=>{
      const grain=(rand(i*58+j*13+17)-.5)*.045;
      if(big){
        // 真实水豚的沉稳灰褐胡桃棕（去橙去艳）：脊背深褐、侧腹与胸颈温润大地灰棕。
        const warm=blend('#654a39','#453125',sat(y*.65+.12*cos(i*.55)));
        const neckWarm=blend(warm,'#6f5341',sat((i-12)*.12)*sat(.6-y));
        const belly=blend(neckWarm,'#836652',sat((-y-.28)*1.15));
        return belly.map(v=>v*(.98+grain));
      }
      // 奶酪白腰金丝熊：温润蜂蜜杏金头肩与臀背 + 大片软糯雪白胸腹与宽白腰。
      const gold=blend('#d69245','#b46c2a',sat(.42*y+.10*sin(i*.65+x*3)+.06));
      const waist=bell((i-5.8)/2.4)*sat((.48-y)*2.4);
      const bib=-.32+.06*sin(i*.85)+.68*bell((i-9.6)/2.6);
      const whiteMask=Math.max(sat((bib-y)*2.8),waist*.88);
      const coatCol=blend(gold,'#ece8df',whiteMask);
      return coatCol.map(v=>v*(.988+grain*.6));
    },big?.58:.20);
    addPart(parts,skin,'#ffffff');
    if(!big){
      // 软萌的小绒球短尾，圆润外露在臀后不穿模。
      oval(parts,'#ecd4bc',0,.065,-.151,.011,.010,.012,.22,0,0,14);
      oval(parts,'#f6e5d2',0,.068,-.158,.0085,.0085,.0085,0,0,0,12);
    }
    const bodyMesh=bake(pose,parts,big?'capybara:coat':'hamster:coat');
    window.SURFACE3?.coat(bodyMesh,big?.0065:.0032,big?4200:2800);
    return {bodyMesh,bodySkin:skin.attributes.position.array};
  }

  // 圆润立体的耳廓。水豚耳位偏高靠后、呈深褐小圆耳；金丝熊耳廓粉润柔和。
  function ear(head,big,s){
    const node=big?pivot(head,s*.074,.087,.044):pivot(head,s*.046,.050,.034);
    const parts=[],w=big?.022:.022,h=big?.026:.026,d=big?.011:.0085;
    const shell=loft('z',[
      [-d,.34*w,.38*h,0,.52*h],[-.76*d,.74*w,.78*h,0,.58*h],
      [-.35*d,.96*w,.95*h,0,.60*h],[.10*d,w,h,0,.62*h],
      [.55*d,.95*w,.97*h,0,.62*h],[.78*d,.84*w,.86*h,0,.60*h],
      [.26*d,.72*w,.70*h,0,.56*h],[-.28*d,.55*w,.53*h,0,.50*h],
      [-.54*d,.25*w,.28*h,0,.44*h]
    ],32,.92,(i,x,y)=>{
      const outer=big?'#2c221e':'#cc9892';
      const rim=big?'#43342e':'#d9a39d';
      const inner=big?'#5c4840':'#f3beb7';
      const base=i<5?blend(outer,rim,(i-1.5)*.45):blend(rim,big?'#1f1715':'#c28e88',(i-4.5)*.45);
      const col=blend(base,inner,sat((-y+.22)*.58+(i>4?.25:0)));
      // 金丝熊耳尖微带一抹极浅的灰褐毛绒边，整体呈粉嫩小圆熊耳。
      return big?col:blend(col,'#9e847e',sat((y-.55)*1.4)*sat((4-i)*.4)*.38);
    });
    const p=shell.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)/w,y=p.getY(i)/h;
      p.setXYZ(i,w*(x*(.82+.16*y)+s*.08*y),h*(y+.10*x*s-.15*x*x),
        p.getZ(i)+d*(.44*x*x-.20*y+.26*x*s*y));
    }
    shell.computeVertexNormals();
    addPart(parts,shell,'#ffffff');
    oval(parts,big?'#4c3b34':'#dfa39c',-.12*w*s,.18*h,.06*d,.22*w,.16*h,.28*d);
    bake(node,parts,'ear',RIG.matSkin());
    return node;
  }

  function eye(head,big,s){
    const node=big?pivot(head,s*.086,.075,.127):pivot(head,s*.038,.020,.090);
    node.rotation.order='YXZ';
    node.rotation.set(big?-.18:-.24,s*(big?1.36:.62),0);
    const gloss=[],spark=[],rim=[],r=big?.0175:.0110,h=big?.0070:.0114;
    // 水豚：高位平直的淡定半眯眼；金丝熊：纯净乌黑小黑豆眼，眼缘自然融入金毛。
    const edge=big?'#2b1e19':'#9c6634';
    oval(rim,edge,0,0,-.0015,1.22*r,1.24*h,.0034,0,0,0,22);
    oval(gloss,big?'#211714':'#131011',0,0,0,r,h,.0052,0,0,0,24);
    oval(gloss,'#080707',-.04*r,.02*h,.0018,.76*r,.84*h,.0038,0,0,0,22);
    if(big){
      line(rim,'#2c1e18',[
        [-1.28*r,-.05*h,-.0008],[-.88*r,.56*h,.0022],[-.25*r,.98*h,.0034],
        [.42*r,.92*h,.0034],[.95*r,.38*h,.0016],[1.24*r,.02*h,-.0015]
      ],[.0004,.0016,.0023,.0020,.0014,.00035]);
      line(rim,'#543e31',[
        [-1.38*r,.72*h,-.0022],[-.62*r,1.50*h,.0006],[.35*r,1.62*h,.0009],[1.30*r,.64*h,-.0018]
      ],[.00045,.0026,.0027,.0005]);
    }else{
      line(rim,'#8f5c2f',[
        [-.95*r,.16*h,-.0006],[-.55*r,.76*h,.0009],[0,.94*h,.0012],
        [.55*r,.76*h,.0009],[.95*r,.16*h,-.0006]
      ],[.00015,.00045,.00058,.00045,.00015]);
    }
    // 绘本风清透双高光。
    oval(spark,'#fffaf0',-.24*r,.25*h,.00575,(big?.14:.20)*r,(big?.19:.20)*h,.00055,0,0,0,12);
    oval(spark,'#cce6f2',.31*r,-.24*h,.00545,(big?.075:.10)*r,(big?.095:.10)*h,.00035,0,0,0,10);
    bake(node,rim,'eye:rim');
    bake(node,gloss,'eye:iris',matCornea());
    bake(node,spark,'eye:light',matGlow()).castShadow=false;
    return node;
  }

  // 用与截面相同的超椭圆反解触须、唇角的起点。
  function widthAt(ring,y,round){
    const [,rx,ry,,oy]=ring;
    return rx*Math.pow(1-sat(Math.abs((y-oy)/ry))**(2/round),round/2);
  }
  function whiskers(parts,big,s,rings,round){
    const count=3;
    for(let i=0;i<count;i++){
      const f=i/(count-1);
      const row=rings[(big?8:12)+i%3];
      const y=(big?-.018:-.026)+f*(big?.030:.013),z=row[0];
      const x=widthAt(row,y,round)-(big?.003:.002);
      const r=big?.00125:.00115;
      const reach=(big?.032:.044)*(.86+.14*(1-Math.abs(f-.5)*2));
      const rise=reach*((f-.5)*(big?.32:.26));
      const sweep=-reach*(.28+.20*f);
      const tint=big?(i===1?'#3b2b23':'#594235'):(i===1?'#d9d0c2':'#f2ece2');
      line(parts,tint,[
        [s*x,y,z],[s*(x+.32*reach),y+.26*rise,z+.05*reach+.18*sweep],
        [s*(x+.70*reach),y+.62*rise-.002,z+.04*reach+.58*sweep],
        [s*(x+reach),y+rise-(big?.008:.0045),z+sweep]
      ],[r,.84*r,.62*r,.30*r]);
    }
  }

  function capybaraFace(head){
    const face=[],gloss=[],chin=[];
    // 标志性真实水豚方砖头：耳、眼、鼻孔同在一条高水平线上，鼻梁平直、吻端宽厚钝方近乎垂直。
    const rings=[
      [-.074,.084,.088,0,-.016],[-.030,.101,.100,0,-.004],[.012,.106,.105,0,.002],
      [.050,.108,.104,0,.004],[.090,.105,.100,0,.007],[.128,.097,.095,0,.010],
      [.164,.089,.091,0,.012],[.196,.081,.087,0,.012],[.220,.075,.083,0,.010],
      [.238,.070,.079,0,.007],[.250,.064,.073,0,.004],[.259,.055,.064,0,.001],
      [.265,.043,.051,0,-.001],[.268,.027,.034,0,-.002],[.270,.010,.015,0,-.002]
    ];
    const round=.68;
    const mask=loft('z',rings,56,round,(i,x,y,j)=>{
      const grain=(rand(i*83+j*11+7)-.5)*.045;
      const cheek=blend('#6a4e3c','#856854',sat((-y-.24)*1.05));
      const orbit=bell((i-5.1)/1.35)*bell((y-.66)/.22);
      const base=blend(cheek,'#33251e',.42*orbit);
      const bridge=blend(base,'#463328',sat(y*.9)*sat((i-4)*.16));
      const muzzle=blend('#4a3a32','#2b221f',sat(y*.42+.52));
      const mix=sat((i-8.2+.75*cos(y*3.2))/3.6);
      return bridge.map((v,k)=>(v+(muzzle[k]-v)*mix)*(.98+grain));
    });
    FORM3.spherize?.(mask,.22,.02);
    addPart(face,mask,'#ffffff');

    // 下颌紧收在方吻下缘内侧，静止时与方吻融为一体、平直利落。
    const jaw=pivot(head,0,-.051,.114);
    addPart(chin,loft('z',[
      [-.035,.046,.016,0,.002],[.010,.055,.018,0,-.003],[.046,.054,.017,0,-.006],
      [.080,.048,.015,0,-.007],[.104,.039,.012,0,-.008],[.116,.025,.009,0,-.007],
      [.122,.011,.005,0,-.006]
    ],32,.80,(i,x,y)=>blend('#755846','#42322a',sat(.10*i+.22*y))),'#ffffff');
    oval(chin,'#3b2822',0,.001,.068,.043,.008,.034);
    const jawSkin=bake(jaw,chin,'jaw').geometry.attributes.position.array;

    // 垂直平钝的吻端人中线。
    line(face,'#2c201c',[[0,.022,.270],[0,-.006,.270],[0,-.034,.2685],[0,-.055,.264]],
      [.0003,.0010,.00125,.00125]);
    for(const s of [-1,1]){
      // 高位侧前方的柔和鼻孔（与眼、耳在一条水平线上）。
      const naris=loft('z',[
        [-.007,.014,.0095],[-.002,.0145,.0098],[.0014,.012,.008],[.002,.009,.0056],
        [.0004,.0072,.0040],[-.0024,.0040,.0022]
      ],24,.88,(i,x,y)=>{
        const k=1+.08*y+.05*x*s;
        return blend('#45332c','#171212',sat((i-2.2)*.64),k);
      });
      addPart(face,naris,'#ffffff',s*.038,.043,.260,-.18,s*.46,-s*.36);
      oval(gloss,'#141010',s*.038,.043,.2608,.0075,.0036,.0013,-.18,s*.46,-s*.36,16);
      // 钝方吻底部的温柔唇线。
      const lip=[[0,-.055,.264]];
      for(const [i,y] of [[12,-.054],[11,-.058],[10,-.062],[9,-.065],[8,-.067]]){
        lip.push([s*(widthAt(rings[i],y,round)+.0005),y,rings[i][0]+.0005]);
      }
      line(face,'#2d211c',lip,[.0012,.0012,.0013,.0010,.0008,.00025]);
      whiskers(face,true,s,rings,round);
    }
    const cheeks=bake(head,face,'capybara:face');
    window.SURFACE3?.coat(cheeks,.0038,1100);
    bake(head,gloss,'nostrils',matCornea());
    return {jaw,jawSkin,faceSkin:mask.attributes.position.array};
  }

  function hamsterFace(head){
    const face=[],noseParts=[],chin=[];
    // 圆润饱满的头颅与厚实肩颈自然融合，彻底消除颊后黑沟。
    const rings=[
      [-.044,.060,.058,0,-.002],[-.022,.073,.068,0,.001],[-.002,.078,.071,0,.003],
      [.014,.080,.071,0,.003],[.028,.080,.070,0,.003],[.040,.078,.068,0,.002],
      [.050,.075,.065,0,.001],[.060,.072,.061,0,-.001],[.068,.068,.057,0,-.002],
      [.076,.063,.052,0,-.004],[.083,.057,.047,0,-.005],[.090,.050,.042,0,-.006],
      [.097,.043,.036,0,-.008],[.104,.036,.031,0,-.010],[.110,.029,.025,0,-.013],
      [.116,.022,.019,0,-.015],[.121,.015,.014,0,-.016],[.124,.008,.009,0,-.017]
    ];
    const round=.96;
    const mask=loft('z',rings,56,round,(i,x,y,j)=>{
      const z=rings[i][0],grain=(rand(i*47+j*11)-.5)*.032;
      // 柔和蜂蜜杏金面颊（无突兀深黑竖条），吻端与下颌自然晕染成奶白毛茸茸小嘴套。
      const gold=blend('#d89548','#b56f2d',sat(.42*y+.22*sat((.082-z)*10)));
      const orbit=bell((z-.090)/.014)*bell((y-.48)/.28);
      const crown=blend(gold,'#945b2c',orbit*.26);
      const snoutWhite=sat((z-.086)*22)*sat(.78-y*.9);
      const muzzle=blend(crown,'#efe7db',snoutWhite*.78);
      const edge=-.42+.52*sat((z-.056)*15);
      const col=blend(muzzle,'#eeeae2',sat((edge-y)*3.2));
      return col.map(v=>v*(.988+grain));
    });
    const pos=mask.attributes.position;
    const swell=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      // 饱满软萌的仓鼠嘟嘟颊囊与圆润小吻垫。
      const k=bell((z-.044)/.042)*bell((y+.016)/.032)*sat((Math.abs(x)-.016)/.042);
      const dx=k*Math.sign(x);
      pos.setXYZ(i,x+.0075*dx,y-.0032*k,z+.0022*k);
      swell[i*3]=.0135*dx;swell[i*3+1]=-.0045*k;swell[i*3+2]=.0038*k;
    }
    mask.computeVertexNormals();
    FORM3.spherize?.(mask,.26,.025);
    addPart(face,mask,'#ffffff');

    // 小巧内收的奶白下颌，消除悬空托盘下巴。
    const jaw=pivot(head,0,-.028,.052),nose=pivot(head,0,-.015,.1225);
    oval(chin,'#eee9e0',0,-.004,.024,.022,.009,.023,.10,0,0,16);
    oval(chin,'#b06d6c',0,.001,.025,.017,.004,.018,0,0,0,14);
    // 圆润饱满的樱花粉小圆鼻头。
    addPart(noseParts,loft('y',[
      [-.0075,.0036,.0026],[-.0038,.0076,.0050],[.001,.0096,.0062],[.0052,.0076,.0050],[.0072,.0040,.0028]
    ],22,.94,(i,x,y)=>blend('#d47b7d','#f1a4a2',.24*i)),'#ffffff');
    for(const s of [-1,1]){
      oval(noseParts,'#96484b',s*.0046,.0005,.0048,.0022,.0010,.0008,0,s*.32,s*.48,12);
      line(face,'#a67b72',[[0,-.021,.124],[0,-.0265,.1222],[s*.0042,-.0305,.1195],
        [s*.0092,-.0325,.114],[s*.0135,-.033,.109]],[.00062,.00068,.00070,.00055,.00015]);
      whiskers(face,false,s,rings,round);
    }
    const cheeks=bake(head,face,'hamster:face');
    window.SURFACE3?.coat(cheeks,.0022,1000);
    // 形变只作用于面皮。眼睛、下颌和鼻尖有独立关节，进食时不会跟着被拉宽。
    const attr=cheeks.geometry.attributes.position;
    const faceSkin=attr.array.subarray(0,swell.length);
    attr.setUsage(THREE.DynamicDrawUsage);
    cheeks.geometry.boundingSphere.radius+=.014;
    let previous=0;
    function inflate(amount){
      const k=Math.round(amount*48)/48;
      if(k===previous)return;
      previous=k;
      for(let i=0;i<faceSkin.length;i++)faceSkin[i]=pos.array[i]+swell[i]*k;
      attr.needsUpdate=true;
    }
    const jawSkin=bake(jaw,chin,'jaw').geometry.attributes.position.array;
    bake(nose,noseParts,'nose',matCornea());
    return {jaw,nose,inflate,jawSkin,faceSkin};
  }

  function leg(pose,big,front,s){
    const x=big?(front?.082:.091):(front?.044:.048);
    const y=big?(front?.244:.262):(front?.061:.071);
    const z=big?(front?.147:-.209):(front?.063:-.078);
    const a=y*(front?.54:.55),b=y*(big?(front?.42:.445):.50);
    const radius=big?(front?.058:.073):(front?.023:.034);
    const ankle=big?.021:.009;
    const hip=pivot(pose,s*x,y,z),knee=pivot(hip,0,-a,0),foot=pivot(knee,0,-b,0);
    const paw=[];
    const footColor=big?'#352a25':'#ebada4';
    // 整条腿用一张蒙皮，肩髋上部平滑内收融入躯干，避免硬折缝。
    const r=radius;
    const rows=[
      [-a-b-ankle*.40,.30*r,.35*r],[-a-b,.39*r,.48*r],
      [-a-.82*b,.38*r,.44*r],[-a-.55*b,.43*r,.49*r],[-a-.27*b,.53*r,.61*r],
      [-a-.13*b,.59*r,.67*r],[-a,.62*r,.74*r],[-a*.88,.68*r,.82*r],
      [-a*.73,.79*r,.92*r,-s*r*.04],[-a*.54,.89*r,1.04*r,-s*r*.09],
      [-a*.29,.96*r,1.16*r,-s*r*.16],[-a*.08,.97*r,1.22*r,-s*r*.24],
      [a*.18,.84*r,1.12*r,-s*r*.34],[a*.40,.54*r,.74*r,-s*r*.46],
      [a*.52,.26*r,.34*r,-s*r*.54]
    ];
    const skin=loft('y',rows,24,.96,(i,x,y,j)=>{
      const grain=(rand(i*19+j*137)-.5)*.04;
      const dark=big?'#3b2d26':'#f0cbc2';
      const middle=big?'#533d30':'#efebe2';
      const upper=big?'#654a39':'#ede8de';
      const base=blend(dark,middle,sat((i-1)/4.6));
      const col=blend(base,upper,sat((i-4.5)/5.0));
      return col.map(v=>v*(.988+grain));
    });
    const {position}=skin.attributes,count=position.count;
    const weights=new Uint8Array(count*4),indices=new Uint16Array(count*4);
    for(let i=0;i<count;i++){
      const t=sat(.5-(position.getY(i)+a)/(.45*a));
      const k=Math.round(255*t*t*(3-2*t));
      indices[4*i+1]=1;
      weights[4*i]=255-k;
      weights[4*i+1]=k;
    }
    skin.setAttribute('skinIndex',new THREE.BufferAttribute(indices,4));
    skin.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4,true));
    const upperBone=new THREE.Bone(),lowerBone=new THREE.Bone();
    hip.add(upperBone);knee.add(lowerBone);
    const legMesh=new THREE.SkinnedMesh(skin,matFur());
    legMesh.name=front?'shoulder':'haunch';
    legMesh.frustumCulled=false;
    legMesh.castShadow=legMesh.receiveShadow=true;
    legMesh.bind(new THREE.Skeleton([upperBone,lowerBone],
      [new THREE.Matrix4(),new THREE.Matrix4().makeTranslation(0,a,0)]),new THREE.Matrix4());
    hip.add(legMesh);

    const width=big?.027:.0125,len=big?(front?.037:.041):(front?.015:.022);
    // 水豚：厚实圆钝的小蹼掌；金丝熊：娇小圆润的粉白小肉爪。
    addPart(paw,loft('z',[
      [-len*.62,.50*width,.52*ankle,0,-.18*ankle],[-len*.24,.84*width,.80*ankle,0,-.14*ankle],
      [len*.18,.94*width,.68*ankle,0,-.28*ankle],[len*.60,width,.50*ankle,0,-.42*ankle],
      [len*.94,width*.92,.28*ankle,0,-.58*ankle],[len*1.06,width*.58,.18*ankle,0,-.68*ankle]
    ],18,.86,(i,x,y)=>blend(big?'#4a382e':'#f3e3ce',footColor,.26*i)),'#ffffff');
    const toes=front?4:big?3:5;
    for(let i=0;i<toes;i++){
      const j=2*i/(toes-1)-1,tz=len*(.95-.20*j*j);
      const tr=width/toes*(big?1.18:1.12);
      oval(paw,footColor,j*width*.80,-ankle*.50,tz,tr,.48*ankle,len*(big?.52:.44),.04,j*.22,0,12);
      const tip=tz+len*(big?.44:.36);
      line(paw,big?'#3b2d28':'#f1ded0',[
        [j*width*.92,-ankle*.44,tip-.12*len],[j*width*.96,-ankle*.54,tip],
        [j*width*1.02,-ankle*.72,tip+(big?.16:.11)*len]
      ],[tr*.62,tr*.52,tr*(big?.34:.14)]);
    }
    const pawSkin=bake(foot,paw,'paw',RIG.matSkin()).geometry.attributes.position.array;
    return {hip,knee,foot,legSkin:position.array,weights,pawSkin,x,y,z,a,b,ankle,s,front};
  }

  // 四足的两段反向解算。支撑相脚掌保持平放，摆动相脚尖先抬起再落下。
  // 交互抬爪时将支撑权交给动作，前肘向后折，后膝向前折。
  function stride(leg,pose,cur,phi,travel,big,action,bob,sit){
    const {hip,knee,foot,y,x,z,s,front,a,b,ankle}=leg;
    const left=s<0;
    const swing=front?(left?cur.flRX:cur.frRX):(left?cur.rlRX:cur.rrRX);
    const roll=front?(left?cur.flRZ:cur.frRZ):(left?cur.rlRZ:cur.rrRZ);
    const flex=front?(left?cur.flEB:cur.frEB):0;
    const full=action==='caught'||action==='leap'||action==='slip'||action==='climb';
    let manual=full?1:0;
    if(!full && action!=='run' && action!=='dash'){
      if(front)manual=sat((-swing-.50)*1.25+Math.abs(flex)*.48);
      if(action==='scratch' && !front && left)manual=sat(-swing*.85);
    }
    const angle=phi+(left?0:PI)+(front?0:(big?.82:1)*PI);
    // 蹲坐时后脚向前迈，膝盖略向两侧打开，脚趾落在髋关节前方。
    const brace=front?0:sit;
    const dz=travel*sin(angle)*(big?.064:.028)+(big?(front?-.013:-.023):.005)+.024*brace;
    const lift=travel*Math.max(0,cos(angle))*(big?.036:.016);
    // 水豚以四肢稳住身体低头咀嚼。金丝熊收肘，掌心朝内合到颊囊下方。
    if(big && front)manual*=1-cur.feed;
    const hold=!big && front?cur.feed:0;
    const tuck=front?0:cur.squeeze*(big?.012:.007);
    hip.position.set(s*(x-.022*hold+.010*brace-tuck),y+bob-.012*hold,z+.027*hold);
    const m=pose.matrix.elements;
    const worldY=m[1]*hip.position.x+m[5]*hip.position.y+m[9]*hip.position.z+m[13];
    // 趾甲有俯角，最低点比掌垫再低约一毫米。
    const down=Math.max(y*.25,worldY-ankle-lift-(big?.0005:.0011));
    const reach=clamp(Math.hypot(down,dz),Math.abs(a-b)+.0001,a+b-.0001);
    const side=front?1:-1;
    const bend=side*Math.acos(clamp((a*a+b*b-reach*reach)/(2*a*b),-1,1))-side*PI;
    const pitch=side*Math.acos(clamp((a*a+reach*reach-b*b)/(2*a*reach),-1,1))
      -Math.atan2(dz,down)-pose.rotation.x;
    hip.rotation.set(pitch+(swing*(big?.74:.91)-pitch)*manual,0,
      roll*(big?.42:.69)-pose.rotation.z*(1-manual));
    knee.rotation.x=bend+((front?-.16:.29)+.59*flex-bend)*manual;
    foot.rotation.set(-(pose.rotation.x+hip.rotation.x+knee.rotation.x)*(1-manual)
      +manual*clamp(-swing*.39,-.47,1.03)-.17*lift/ankle,0,-hip.rotation.z*(1-manual));
    if(hold>.001){
      hip.rotation.x+=(-1.12-hip.rotation.x)*hold;
      knee.rotation.x+=(-1.04-knee.rotation.x)*hold;
      foot.rotation.x+=(1.82+cur.jaw*.19-foot.rotation.x)*hold;
      foot.rotation.y=-s*.45*hold;
    }
  }

  function build(id,root,pose){
    const big=id==='capybara';
    const {bodyMesh,bodySkin}=coat(pose,big);
    const neck=big?.324:.088;
    const headPivot=pivot(pose,0,neck,big?.182:.058);
    const {jaw,nose,inflate,jawSkin,faceSkin}=big?capybaraFace(headPivot):hamsterFace(headPivot);
    const noseY=nose?.position.y;
    let morsel=null;
    if(!big){
      const seed=[];
      addPart(seed,loft('y',[
        [-.015,.003,.003],[-.011,.01,.007],[-.002,.012,.0085],
        [.006,.009,.007],[.014,.003,.003]
      ],14,1,(i,x,y,j)=>blend('#9a5825','#e2b65c',.32+.21*i-.36*(j%2))),'#ffffff');
      morsel=bake(pose,seed,'hamster:food',RIG.matBody());
      morsel.visible=false;
    }
    const ears=[],eyes=[],legs=[];
    for(const s of [-1,1]){
      ears.push(ear(headPivot,big,s));
      const blush=[];
      RIG.addPart(blush,RIG.sphG(1,10,6),'#ff5941',0,big?.023:.017,.009,0,0,0,.015,.016,.005);
      const flush=RIG.meshOf(blush,RIG.matGlow());flush.castShadow=false;
      ears.at(-1).add(flush);ears.at(-1).userData.blush=flush;
      eyes.push(eye(headPivot,big,s));
      legs.push(leg(pose,big,true,s),leg(pose,big,false,s));
    }
    const blob=shadowBlob(big?.88:.405,.75);
    blob.position.set(0,.006,big?-.025:-.009);
    root.add(blob);
    // 将皮肤顶点投影到地面法线。不含毛尖、触须，也不为每一帧创建几何体。
    // 只沿骨架累积到根节点，换层、坐车或缩放角色时仍以脚下为零点。
    const frame=new THREE.Matrix4(),lowerFrame=new THREE.Matrix4();
    function floorY(node,points,leg=null){
      frame.copy(node.matrix);
      for(let p=node.parent;p!==root;p=p.parent)frame.premultiply(p.matrix);
      const m=frame.elements;
      if(leg)lowerFrame.multiplyMatrices(frame,leg.knee.matrix);
      const lower=lowerFrame.elements;
      let low=Infinity;
      for(let i=0;i<points.length;i+=3){
        let y=m[1]*points[i]+m[5]*points[i+1]+m[9]*points[i+2]+m[13];
        if(leg){
          // 和渲染骨骼用同一组权重，前肢弯曲时也按真实肘部轮廓接地。
          const kneeY=lower[1]*points[i]+lower[5]*(points[i+1]+leg.a)+lower[9]*points[i+2]+lower[13];
          y+=(kneeY-y)*(leg.weights[4*(i/3)+1]/255);
        }
        if(y<low)low=y;
      }
      return low;
    }

    function apply(cur,react,speedK,t,phase,action){
      const gait=action==='run'||action==='dash'||action==='idle';
      const preview=gait&&action!=='idle'&&speedK===0;
      const travel=preview?(action==='run'?.69:1):sat(speedK*1.34);
      const phi=preview?t*(big?13:24)*(action==='dash'?1.35:1):phase;
      const bob=cur.by*(big?1.1:.55)-react.land*(big?.025:.008);
      const weight=big?.61:.86;
      const wobble=sin(phi)*travel*(big?.021:.042);
      pose.position.y=cur.py*(big?1.58:.8);
      let sit=big?0:cur.feed*(1-travel*.8);
      if(sit>.01 && root.userData.hero && window.CONTACT3){
        const headroom=CONTACT3.clearance(root.position.x,root.position.z)-HERO3.active.body.height;
        sit*=sat(headroom/.06);
      }
      pose.position.z=.016*sit;
      pose.rotation.set(weight*(cur.prx+react.stop*.18-react.bump*.26)-sit*.43,
        weight*(cur.pry+react.shake*.8),wobble+cur.prz+react.loseRoll*.83);
      pose.updateMatrix();
      const hit=react.land*.12;
      bodyMesh.position.set(0,bob,(cur.bz-react.bump*.034)*(big?1:.52));
      bodyMesh.scale.set(1+(cur.bsx-1)*weight+hit*.4,1+(cur.bsy-1)*weight-hit,
        1+(cur.bsz-1)*(big?.56:.72)+hit*.45);
      bodyMesh.rotation.set(cur.brx*weight,0,cur.brz*weight+react.bump*react.side*.05);
      headPivot.position.y=neck+bob*.78+cur.hY*weight+(cur.bsy-1-hit)*neck*.42;
      headPivot.rotation.set(cur.hRX*weight+.018*sin(t*(big?2.5:6))-pose.rotation.x*.19
          +(big?-.026:.044)+travel*(big?.031:.073)
          +cur.feed*(big?.31:.084),
        (cur.hRY+.5*react.shake)*weight,cur.hRZ*weight+react.shake*.64-wobble*.65);
      const sniff=sin(t*23)*(.55+.45*sin(t*3.2))*(1-travel);
      const chew=sat(cur.jaw);
      jaw.rotation.x=chew*(big?.38:.69)+(big?.035*(1+sin(t*4.2)):.018*sniff);
      if(nose){
        nose.position.y=noseY+.0022*sniff;
        nose.rotation.x=sniff*.13;
        inflate(sat(chew*.9+cur.feed*.4+cur.startled*.8));
        morsel.visible=cur.feed>.45&&cur.startled<.32;
        morsel.position.set(0,.034+.003*chew,.122+.038*cur.feed);
        morsel.rotation.x=-.23+chew*.32;
        morsel.scale.setScalar(sat((cur.feed-.45)*2.4));
      }
      for(let i=0;i<2;i++){
        const s=i?1:-1;
        const twitch=Math.pow(Math.max(0,sin(t*2.8+s*1.84)),30);
        ears[i].rotation.set(-.12+(i?cur.eRRX:cur.eLRX)+.73*(react.earX-s*react.earY)
          -.2*travel+.15*twitch,s*(big?.78:.52),-s*(big?.39:.58)+(i?cur.eRRZ:cur.eLRZ)*weight);
        eyes[i].scale.set(1+.26*cur.startled,1-.95*sat(cur.lid)+.37*cur.startled,1+.22*cur.startled);
        ears[i].userData.blush.visible=cur.red>.04;
        if(ears[i].userData.blush.visible)ears[i].userData.blush.scale.setScalar(cur.red);
      }
      // 要先算腹部、面部和下巴的支撑高度，再解四肢。顺序颠倒会使蹲坐时后爪悬空。
      bodyMesh.updateMatrix();headPivot.updateMatrix();jaw.updateMatrix();
      const support=Math.min(0,floorY(bodyMesh,bodySkin),floorY(headPivot,faceSkin),floorY(jaw,jawSkin));
      if(support<0){
        pose.position.y-=support;
        pose.updateMatrix();
      }
      let floor=0;
      for(const limb of legs){
        stride(limb,pose,cur,phi,travel,big,action,bob*.67,sit);
        const {hip,knee,foot,legSkin,pawSkin}=limb;
        hip.updateMatrix();knee.updateMatrix();foot.updateMatrix();
        floor=Math.min(floor,floorY(hip,legSkin,limb),floorY(foot,pawSkin));
      }
      pose.position.y-=floor;
      blob.scale.set((big?.68:.76)*(1+react.land*.13),1.13,1);
      blob.material.opacity=.76-.26*sat((pose.position.y+support)/neck);
    }
    const ordered=[legs[0],legs[2],legs[1],legs[3]];
    return {bodyMesh,headPivot,apply,soles:ordered.map(l=>l.foot.children[0]),anchors:ordered.map(l=>l.hip)};
  }
  return {build};
})();
