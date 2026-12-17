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
  function oval(parts,color,x,y,z,rx,ry,rz,ax=0,ay=0,az=0,n=14){
    addPart(parts,sphG(1,n,Math.max(5,n*2/3|0)),color,x,y,z,ax,ay,az,rx,ry,rz);
  }
  function line(parts,color,points,radii){
    // 触须和唇线的切向连续，细线在近景不会呈现折角。
    const knots=points.map(p=>new V(...p));
    const curve=new THREE.CatmullRomCurve3(knots),segments=(knots.length-1)*3;
    const widths=Array.from({length:segments+1},(_,i)=>{
      const a=Math.floor(i/3),b=Math.min(a+1,radii.length-1);
      return radii[a]+(radii[b]-radii[a])*(i%3)/3;
    });
    addPart(parts,tube(curve.getPoints(segments),widths,5),color);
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

  // 贴着实际截面铺短毛。根部埋入皮毛，尖端沿背部向后梳，侧腹逐渐朝下。
  // 共用躯干的索引网格和材质，轮廓上能保留参差的绒边。
  function guardHairs(parts,skin,sides,big){
    const {position,normal,color}=skin.attributes;
    const rows=position.count/sides-2; // 前后端盖不植毛。
    const p=[],ns=[],c=[],indices=[];
    const base=new V(),n=new V(),flow=new V(),across=new V(),temp=new V();
    const count=big?1850:1150;
    for(let i=1;i<=count;i++){
      const u=rand(7*i+22)*(rows-2)+.45,v=rand(41*i+5)*sides;
      const j=Math.floor(v),k=Math.floor(u),a=k*sides+j,b=k*sides+(j+1)%sides;
      const du=u-k,dv=v-j;
      base.set(0,0,0);n.set(0,0,0);
      for(let q=0;q<4;q++){
        const ix=(q%2?b:a)+(q>1?sides:0);
        const weight=(q%2?dv:1-dv)*(q>1?du:1-du);
        base.addScaledVector(temp.fromBufferAttribute(position,ix),weight);
        n.addScaledVector(temp.fromBufferAttribute(normal,ix),weight);
      }
      n.normalize();
      if(n.y<-.55)continue;
      const size=(big?.025:.008)*(.48+rand(i*17+8)*.92);
      const tuft=sin(base.z*37+base.x*67)*.2;
      flow.set((rand(i+8)-.5)*.42+tuft,big?-1.56:-.75,-1).addScaledVector(n,-n.dot(flow)).normalize();
      across.crossVectors(n,flow).normalize();
      const ix=p.length/3,lum=.80+rand(i*53+17)*.4;
      for(let corner=0;corner<3;corner++){
        temp.copy(base).addScaledVector(n,size*(corner===2?.25:-.09))
          .addScaledVector(across,corner===2?0:(corner?1:-1)*size*.056)
          .addScaledVector(flow,corner===2?size:0);
        p.push(temp.x,temp.y,temp.z);ns.push(n.x,n.y,n.z);
        const m=lum*(corner===2?1.1:.9);
        c.push(color.getX(a)*m,color.getY(a)*m,color.getZ(a)*m);
      }
      indices.push(ix,ix+2,ix+1);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(ns,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
    g.setIndex(indices);
    addPart(parts,g,'#ffffff');
  }

  function coat(pose,big){
    const parts=[];
    // 水豚的腹线高于肘部，颈背从肩峰向头顶抬升。金丝熊沿腹部贴地，
    // 宽后胯到颊囊之间保留厚实的肩毛，不露出细长的颈根。
    const rings=big?[
      [-.352,.011,.022,0,.228],[-.344,.057,.065,0,.231],[-.324,.098,.095,0,.238],
      [-.294,.126,.118,0,.248],[-.251,.146,.131,0,.255],[-.204,.157,.136,0,.258],
      [-.152,.161,.134,0,.255],[-.100,.160,.131,0,.247],[-.035,.155,.128,0,.239],
      [.034,.148,.126,0,.235],[.085,.143,.128,0,.239],[.123,.136,.128,0,.249],
      [.156,.129,.129,0,.263],[.183,.12,.128,0,.279],[.207,.115,.12,0,.295],
      [.225,.109,.109,0,.31],[.243,.099,.098,0,.322],[.261,.082,.082,0,.331],
      [.273,.062,.069,0,.336],[.281,.038,.04,0,.339]
    ]:[
      [-.149,.009,.017,0,.06],[-.143,.036,.036,0,.068],[-.13,.056,.053,0,.076],
      [-.108,.074,.066,0,.081],[-.083,.084,.075,0,.085],[-.057,.087,.077,0,.085],
      [-.027,.086,.076,0,.083],[.001,.084,.073,0,.081],[.032,.08,.071,0,.08],
      [.053,.078,.069,0,.079],[.068,.075,.064,0,.079],[.082,.072,.059,0,.077],
      [.097,.063,.051,0,.075],[.107,.043,.034,0,.073]
    ];
    const skin=RIG.trunk(rings,40,big?.96:1,(i,x,y,j)=>{
      const noise=rand(i*58+j*13+17);
      if(big){
        const tan=blend('#995e35','#633e2d',y*.74+.13*cos(i*.67)+.1*sin(j*6.7));
        const collar=blend(tan,'#9a663f',sat((i-10)*.14));
        return blend(collar,'#c69362',(-y-.39)*1.19,.84+.28*noise);
      }
      const gold=blend('#d78937','#91491f',(.58*y+.19*sin(i*.7+x*4)+noise*.25));
      const bib=-.48+.083*sin(i*.99)+.72*bell((i-10)/1.47);
      return blend(gold,'#f4e2c2',(bib-y+noise*.13)*4.7,.87+.23*noise);
    },big?.73:.27);
    addPart(parts,skin,'#ffffff');
    guardHairs(parts,skin,40,big);
    if(!big){
      oval(parts,'#bc8c69',0,.056,-.143,.011,.01,.013,.48);
      oval(parts,'#d5a089',0,.059,-.153,.006,.006,.006);
    }
    const bodyMesh=bake(pose,parts,big?'capybara:coat':'hamster:coat');
    window.SURFACE3?.coat(bodyMesh,big?.022:.009,big?7600:5200);
    return {bodyMesh,bodySkin:skin.attributes.position.array};
  }

  // 外耳壳的前几环向外翻，接着折向耳腔。耳根在下方，转动时不会脱离头骨。
  function ear(head,big,s){
    const node=big?pivot(head,s*.079,.079,.071):pivot(head,s*.048,.046,.035);
    const parts=[],w=big?.021:.023,h=big?.024:.029,d=big?.010:.008;
    const shell=loft('z',[
      [-d,.31*w,.36*h,0,.55*h],[-.79*d,.7*w,.75*h,0,.59*h],
      [-.38*d,.95*w,.94*h,0,.6*h],[.08*d,w,h,0,.62*h],
      [.56*d,.96*w,h*.98,0,.62*h],[.79*d,.84*w,.86*h,0,.61*h],
      [.25*d,.72*w,.69*h,0,.57*h],[-.3*d,.56*w,.54*h,0,.51*h],
      [-.56*d,.24*w,.27*h,0,.45*h]
    ],32,.91,(i,x,y)=>{
      const rim=big?'#644636':'#4d433e',outer=big?'#48322b':'#312a29';
      const base=i<5?blend(outer,rim,(i-2)*.5):blend(rim,big?'#2c201e':'#291e1f',(i-4)*.6);
      return blend(base,big?'#85614d':'#875956',(-y+.12)*.64);
    });
    // 耳甲向内折。耳尖宽、耳根窄，离开正面看仍可看到薄而卷曲的边缘。
    const p=shell.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)/w,y=p.getY(i)/h;
      p.setXYZ(i,w*(x*(.79+.17*y)+s*.09*y),h*(y+.12*x*s-.18*x*x),
        p.getZ(i)+d*(.49*x*x-.24*y+.3*x*s*y));
    }
    shell.computeVertexNormals();
    addPart(parts,shell,'#ffffff');
    oval(parts,big?'#73503b':'#714845',-.24*w*s,.14*h,.18*d,.31*w,.24*h,.45*d);
    line(parts,big?'#57382d':'#694847',[
      [-s*.27*w,.16*h,.44*d],[-s*.46*w,.42*h,.1*d],
      [-s*.52*w,.75*h,-.14*d],[-s*.36*w,1.12*h,.01*d]
    ],[w*.11,w*.084,w*.052,w*.008]);
    bake(node,parts,'ear',RIG.matSkin());
    return node;
  }

  function eye(head,big,s){
    const node=big?pivot(head,s*.095,.062,.119):pivot(head,s*.045,.014,.087);
    node.rotation.order='YXZ';
    node.rotation.set(big?-.46:-.37,s*(big?1.32:.81),0);
    const gloss=[],spark=[],rim=[],r=big?.017:.0119,h=big?.0068:.0126;
    // 水豚眼皮低垂，眼角沿颧弓延伸。金丝熊的深色眼圈压在绒毛下。
    const edge=big?'#382823':'#302425';
    oval(rim,edge,0,0,-.0014,1.22*r,1.24*h,.0043,0,0,0,20);
    oval(gloss,big?'#2e201b':'#1a1414',0,0,0,r,h,.0056,0,0,0,22);
    oval(gloss,'#0c0b0b',-.06*r,.03*h,.0019,.74*r,.86*h,.004,0,0,0,20);
    line(rim,big?'#513a2c':'#402b27',[
      [-1.33*r,-.06*h,-.001],[-r,.51*h,.002],[-.32*r,h,.0036],
      [.46*r,.93*h,.0036],[1.04*r,.36*h,.0016],[1.31*r,.04*h,-.002]
    ],[.0004,.0016,.0023,.002,.0016,.00035]);
    if(big)line(rim,'#896046',[
      [-1.55*r,.68*h,-.003],[-.74*r,1.67*h,.0006],[.4*r,1.88*h,.0009],[1.47*r,.63*h,-.002]
    ],[.0005,.0035,.0036,.0007]);
    oval(spark,'#fff7e8',-.23*r,.24*h,.00572,(big?.09:.16)*r,.15*h,.0005);
    oval(spark,'#b8c9d2',.34*r,-.22*h,.00546,.069*r,.073*h,.00035);
    bake(node,rim,'eye:rim');
    bake(node,gloss,'eye:iris',matCornea());
    bake(node,spark,'eye:light',matGlow()).castShadow=false;
    return node;
  }

  // 用与截面相同的超椭圆反解触须、唇角的起点。末梢自然下垂，避免从两块
  // 毛皮之间悬空伸出一排等长、同色的直线。
  function widthAt(ring,y,round){
    const [,rx,ry,,oy]=ring;
    return rx*Math.pow(1-sat(Math.abs((y-oy)/ry))**(2/round),round/2);
  }
  function whiskers(parts,big,s,rings,round){
    const count=big?7:9;
    for(let i=0;i<count;i++){
      const f=i/(count-1),a=rand(i*37+682+s),b=rand(i*17+80-s);
      const row=rings[(big?10:12)+i%3];
      const y=(big?-.052:-.032)+f*(big?.043:.019),z=row[0];
      const x=widthAt(row,y,round)-(big?.003:.0019);
      const r=big?.00076:.00055;
      const reach=(big?.059:.082)*(.48+.66*a);
      const rise=reach*((f-.47)*(big?.88:.64)+.23*(b-.5));
      const sweep=reach*(.48-.83*f+.27*(a-.5));
      const tint=big?(b>.54?'#a88966':'#4e3f37'):(b>.49?'#c4b49f':'#6b5044');
      line(parts,tint,[
        [s*x,y,z],[s*(x+.19*reach),y+.17*rise,z+.13*reach],
        [s*(x+.57*reach),y+.61*rise-.007*b,z+.14*reach+.42*sweep],
        [s*(x+reach),y+rise-(big?.022:.010)*(.38+b),z+sweep]
      ],[r,.78*r,.45*r,.08*r]);
    }
  }

  function capybaraFace(head){
    const face=[],gloss=[],chin=[];
    // 枕骨压进颈背，眼眶高于鼻尖。鼻梁缓降，吻端接近垂直，唇边毛色更浅。
    const rings=[
      [-.055,.064,.085,0,-.034],[-.012,.091,.096,0,-.013],[.017,.103,.104,0,-.003],
      [.043,.11,.109,0,.005],[.066,.114,.108,0,.008],[.092,.112,.106,0,.008],
      [.119,.106,.1,0,.006],[.142,.098,.096,0,.001],[.167,.089,.088,0,-.006],
      [.193,.082,.08,0,-.015],[.209,.08,.076,0,-.02],[.224,.078,.071,0,-.024],
      [.237,.074,.067,0,-.026],[.245,.068,.062,0,-.027],[.251,.057,.056,0,-.028],
      [.254,.042,.047,0,-.028],[.256,.023,.034,0,-.028],[.257,.008,.018,0,-.027]
    ];
    const round=.82;
    const mask=loft('z',rings,52,round,(i,x,y,j)=>{
      const noise=rand(i*83+j*11+7);
      const cheek=blend('#9c673e','#c89868',(-y-.17)*1.23);
      const orbit=bell((i-6)/1.3)*bell((y-.54)/.22);
      const base=blend(cheek,'#352824',.73*orbit);
      const bridge=blend(base,'#503a32',sat(y*.97)*sat((i-5)*.18));
      const muzzle=blend('#725446','#3f3332',y*.53+.5);
      const mix=sat((i-9.8+.94*cos(y*4)+.31*sin(j*1.53)+noise*.67)/4.3);
      return bridge.map((v,k)=>(v+(muzzle[k]-v)*mix)*(.86+noise*.25));
    });
    FORM3.spherize?.(mask,.25,.02);
    addPart(face,mask,'#ffffff');
    const jaw=pivot(head,0,-.069,.119);
    addPart(chin,loft('z',[
      [-.04,.055,.025,0,.004],[.013,.071,.029,0,-.007],[.049,.072,.028,0,-.012],
      [.086,.067,.024,0,-.017],[.113,.057,.019,0,-.018],[.124,.043,.014,0,-.017],
      [.131,.02,.008,0,-.015]
    ],32,.89,(i,x,y)=>blend('#a27c5a','#553d33',.11*i+.24*y)),'#ffffff');
    oval(chin,'#392521',0,.0008,.083,.06,.012,.044);
    const jawSkin=bake(jaw,chin,'jaw').geometry.attributes.position.array;
    line(face,'#3b302b',[[0,-.02,.257],[0,-.042,.2572],[0,-.062,.2563],[0,-.075,.2544]],
      [.00035,.0011,.0014,.0014]);
    for(const s of [-1,1]){
      // 朝外上方张开的鼻翼。截面越过外缘后向内折返，让孔洞在侧光下有深度。
      const naris=loft('z',[
        [-.012,.024,.017],[-.004,.025,.017],[.002,.021,.014],[.004,.016,.01],
        [.003,.013,.007],[-.0005,.011,.005],[-.004,.006,.003]
      ],26,.91,(i,x,y)=>{
        const k=1+.14*y+.08*x*s;
        return blend('#59423a','#171315',sat((i-3)*.62),k);
      });
      addPart(face,naris,'#ffffff',s*.046,.008,.2525,-.32,s*.43,-s*.48);
      oval(gloss,'#171314',s*.046,.008,.2535,.011,.005,.0018,-.32,s*.43,-s*.48);
      const lip=[[0,-.075,.2544]];
      for(const [i,y] of [[15,-.074],[14,-.078],[13,-.081],[12,-.084],[11,-.086]]){
        lip.push([s*(widthAt(rings[i],y,round)+.0007),y,rings[i][0]+.0006]);
      }
      line(face,'#422e27',lip,[.0014,.0014,.0015,.0012,.001,.0003]);
      whiskers(face,true,s,rings,round);
    }
    const cheeks=bake(head,face,'capybara:face');
    window.SURFACE3?.coat(cheeks,.010,2300);
    bake(head,gloss,'nostrils',matCornea());
    return {jaw,jawSkin,faceSkin:mask.attributes.position.array};
  }

  function hamsterFace(head){
    const face=[],noseParts=[],chin=[];
    // 金丝熊的黑颊纹从耳根斜向前下方，与后侧浅色的月牙分开。
    // 用真实长度绘制花色，让条纹的位置不随截面细分数量改变。
    const rings=[
      [-.04,.04,.042,0,-.001],[-.014,.064,.063,0,.001],[.004,.071,.068,0,.003],
      [.016,.075,.069,0,.003],[.026,.076,.069,0,.003],[.036,.075,.068,0,.002],
      [.046,.073,.066,0,.001],[.056,.071,.062,0,-.001],[.064,.067,.058,0,-.002],
      [.074,.062,.052,0,-.004],[.081,.056,.047,0,-.005],[.087,.05,.043,0,-.006],
      [.094,.043,.037,0,-.008],[.101,.036,.031,0,-.011],[.108,.029,.026,0,-.014],
      [.115,.022,.019,0,-.016],[.121,.015,.014,0,-.017],[.124,.008,.009,0,-.018]
    ];
    const round=.97;
    const mask=loft('z',rings,56,round,(i,x,y,j)=>{
      const z=rings[i][0],noise=rand(i*47+j*11);
      const gold=blend('#d88a37','#a25724',.56*y+.36*sat((.089-z)*12)+.15*noise);
      const orbit=bell((z-.087)/.015)*bell((y-.47)/.35);
      const crown=blend(gold,'#35241d',orbit*.93);
      const stripeAxis=.046-.031*y-.007*y*y+.0027*(noise-.5);
      const stripe=bell((z-stripeAxis)/.0108)*sat((.59-y)*5)*sat((y+.62)*7);
      const crescent=bell((z-stripeAxis+.019)/.012)*sat((.53-y)*5)*sat((y+.84)*5);
      const cheeks=blend(blend(crown,'#f1d6ab',.78*crescent),'#3b2821',sat(1.24*stripe));
      const edge=-.54+.55*sat((z-.058)*17)+.086*noise;
      const muzzle=blend(cheeks,'#db9d6c',sat((z-.083)*23)*sat(.98-y));
      return blend(muzzle,'#f6e9cb',(edge-y)*4.3,.89+.2*noise);
    });
    const pos=mask.attributes.position;
    const swell=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const k=bell((z-.043)/.037)*bell((y+.019)/.028)*sat((Math.abs(x)-.012)/.037);
      const dx=k*Math.sign(x);
      pos.setXYZ(i,x+.010*dx,y-.005*k,z+.003*k);
      swell[i*3]=.012*dx;swell[i*3+1]=-.005*k;swell[i*3+2]=.004*k;
    }
    mask.computeVertexNormals();
    addPart(face,mask,'#ffffff');
    const jaw=pivot(head,0,-.035,.056),nose=pivot(head,0,-.017,.1215);
    oval(chin,'#e3cfb4',0,-.006,.03,.032,.013,.031,.13);
    oval(chin,'#643e37',0,.001,.033,.026,.005,.024);
    addPart(noseParts,loft('y',[
      [-.008,.003,.002],[-.004,.007,.004],[.001,.009,.0058],[.005,.007,.0047],[.007,.004,.0028]
    ],20,.92,(i,x,y)=>blend('#95594f','#cf8d7b',.22*i)),'#ffffff');
    for(const s of [-1,1]){
      oval(noseParts,'#64302d',s*.0048,.0005,.0045,.0024,.0011,.0009,0,s*.34,s*.51);
      line(face,'#816052',[[0,-.022,.124],[0,-.028,.122],[s*.004,-.033,.12],
        [s*.009,-.036,.114],[s*.014,-.037,.109]],[.00068,.00071,.00073,.0006,.00016]);
      whiskers(face,false,s,rings,round);
    }
    const cheeks=bake(head,face,'hamster:face');
    window.SURFACE3?.coat(cheeks,.0054,2350);
    // 形变只作用于面皮。眼睛、下颌和鼻尖有独立关节，进食时不会跟着被拉宽。
    // 原生渲染适配器传递动态顶点缓冲。把颊囊变化写入首段截面，
    // 让实际接地计算也读到当前形状。进食以外不做逐帧重传。
    const attr=cheeks.geometry.attributes.position;
    const faceSkin=attr.array.subarray(0,swell.length);
    attr.setUsage(THREE.DynamicDrawUsage);
    cheeks.geometry.boundingSphere.radius+=.012;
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
    const x=big?(front?.081:.09):(front?.044:.048);
    const y=big?(front?.244:.262):(front?.061:.071);
    const z=big?(front?.147:-.209):(front?.063:-.078);
    const a=y*(front?.54:.55),b=y*(big?(front?.42:.445):.50);
    const radius=big?(front?.052:.066):(front?.021:.032);
    const ankle=big?.021:.009;
    const hip=pivot(pose,s*x,y,z),knee=pivot(hip,0,-a,0),foot=pivot(knee,0,-b,0);
    const paw=[];
    const footColor=big?'#493831':'#cf9682';
    // 整条腿用一张蒙皮。肘部上下各三圈截面连续分配给大臂和小臂，
    // 弯曲时保留曲面的切线，避免两个刚性球头相交形成接缝。
    const r=radius;
    const rows=[
      [-a-b-ankle*.41,.27*r,.32*r],[-a-b,.36*r,.45*r],
      [-a-.82*b,.35*r,.4*r],[-a-.55*b,.39*r,.44*r],[-a-.27*b,.49*r,.56*r],
      [-a-.13*b,.55*r,.62*r],[-a,.57*r,.7*r],[-a*.88,.62*r,.77*r],
      [-a*.73,.75*r,.88*r],[-a*.54,.88*r,1.03*r],
      [-a*.29,.97*r,1.19*r],[-a*.08,1.01*r,1.27*r],
      [a*.19,.88*r,1.19*r,-s*r*.14],[a*.43,.53*r,.72*r,-s*r*.31],
      [a*.53,.25*r,.33*r,-s*r*.38]
    ];
    const skin=loft('y',rows,20,.96,(i,x,y,j)=>{
      const dark=big?'#4e3b33':'#e2c0a8';
      const middle=big?'#704d37':'#e4d1b9';
      const upper=big?'#99643e':front?'#ecddc2':'#ce8033';
      const base=blend(dark,middle,sat((i-1)/5));
      return blend(base,upper,sat((i-5)/5),.83+.29*rand(i*19+j*137));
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

    const width=big?.026:.012,len=big?(front?.038:.042):(front?.017:.025);
    // 水豚的掌背较深，趾根之间有薄蹼。金丝熊掌部由浅毛过渡到肉色趾尖。
    addPart(paw,loft('z',[
      [-len*.64,.46*width,.5*ankle,0,-.19*ankle],[-len*.25,.8*width,.78*ankle,0,-.15*ankle],
      [len*.18,.91*width,.66*ankle,0,-.29*ankle],[len*.62,width,.49*ankle,0,-.43*ankle],
      [len*.99,width*.94,.25*ankle,0,-.62*ankle],[len*1.12,width*.57,.16*ankle,0,-.72*ankle]
    ],16,.83,(i,x,y)=>blend(big?'#604839':'#e8d6c2',footColor,.27*i)),'#ffffff');
    const toes=front?4:big?3:5;
    for(let i=0;i<toes;i++){
      const j=2*i/(toes-1)-1,tz=len*(1-.22*j*j);
      const radius=width/toes*1.14;
      oval(paw,footColor,j*width*.84,-ankle*.52,tz,radius,.46*ankle,len*.58,.045,j*.26,0,10);
      const tip=tz+len*.49;
      line(paw,big?'#292322':'#e2c6b5',[
        [j*width,-ankle*.43,tip-.13*len],[j*width*1.04,-ankle*.53,tip],
        [j*width*1.13,-ankle*.76,tip+.19*len]
      ],[radius*.67,radius*.6,radius*(big?.32:.09)]);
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
    const neck=big?.327:.087;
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

