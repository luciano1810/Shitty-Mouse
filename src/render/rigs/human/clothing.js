// 服饰沿用人物现有的头部、躯干关节。共用网格和图集，按角色保留染色与受损状态。
function wearPart(outfit,joint,id,tint){
  const mesh=UniformModels.mesh(id,(m,primary)=>{
    // 第一材质槽使用人物配色。缝边、反光条和扣件保留各自的基色。
    if(tint!=null&&primary)m.color.multiply(RIG.colorOf(tint));
    outfit.push({m,color:m.color.clone()});
  });
  joint.add(mesh);
  return mesh;
}

function updateClothing(outfit,cloth){
  for(const {m,color} of outfit){
    m.color.copy(color).multiply(cloth.color);
    m.roughness=cloth.roughness;
    m.emissive.copy(cloth.emissive);
    m.emissiveIntensity=cloth.emissiveIntensity;
  }
}

// 远近景共用配件判断。奇遇中的 none、hat、beret 是实际造型配置。
function headwearOf(look){
  const kind=look.hatKind||((look.hat||look.hairStyle==='cap')?'cap':look.hairStyle==='hat'?'sunhat':null);
  return kind==='none'?null:kind==='hat'?'sunhat':kind;
}

function packOf(look){
  if(look.prop==='deliverybox')return 'deliverybox';
  if(look.prop==='backpack'||look.prop==='bag'&&look.gait==='bouncy')return 'backpack';
  return null;
}

// 帽子压住头顶的发束。保留鬓发、后脑的卷曲与发尾，束发移到帽后开口下方。
// 全部烘进原来的人体蒙皮，帽檐圆周上不会同时出现几绺穿出的尖发。
function tuckedHair(head,style,hair,highCollar,seed){
  const {addPart,sphG,V3,shadeHex}=RIG;
  const {loft,tube}=FORM3;
  const long=style==='long'||style==='bob',knot=style==='topknot'||style==='bun';
  const close=style==='buzz'||style==='bald',curl=style==='curly';
  const end=long?(style==='bob'?.001:highCollar?-.014:-.072):.054;
  const ribbon=shadeHex(hair,1.31);
  addPart(head,loft('y',[
    [end,long?.081:.067,.016,0,long?.105:.086],
    [.071,.096,.037,0,.071],[.13,.103,.046,0,.065],
    [.163,.103,.076,0,.03],[.181,.102,.1,0,.006],[.204,.081,.088]
  ],14,.94,(i,x,y,j)=>{
    const v=.88+.14*Math.cos(j*2.9-.42*i+seed);
    return [v,v,v];
  }),hair);
  for(const s of [-1,1]){
    addPart(head,tube([new V3(s*.076,.183,.013),new V3(s*.094,.156,.02),
      new V3(s*.098,.128,.033),new V3(s*.1,close?.119:long?.041:.09,.027)],
      [.019,.017,.011,close?.002:long?.009:.004],6),hair);
    if(long||style==='bowl'||style==='wild'){
      for(let j=0;j<3;j++){
        const x=s*(.068+j*.013),y=long?end+.016*j:.107+j*.009;
        addPart(head,tube([new V3(x*.93,.166,-.048),new V3(x,.117,-.064+j*.016),
          new V3(x*1.15,.43*y+.061,-.073+j*.015),new V3(x*1.11,y,-.061+j*.008)],
          [.012,.019,.014,.002],6),j===1?ribbon:hair);
      }
    }
    if(curl)for(let j=0;j<4;j++){
      const a=.34+j*.405;
      addPart(head,sphG(1,7,5),j%2?hair:ribbon,s*.103*Math.cos(a),.118-.021*j,
        -.107*Math.sin(a),0,0,0,.027,.033,.026);
    }
    if(style==='mohawk'||style==='wild')addPart(head,tube([
      new V3(s*.052,.173,.082),new V3(s*.071,.157,.07),new V3(s*.086,.128,.058)
    ],[.012,.011,.002],6),ribbon);
  }
  if(knot){
    addPart(head,sphG(1,11,7),hair,0,.105,-.117,0,0,0,.048,.044,.049);
    addPart(head,tube([new V3(-.037,.118,-.13),new V3(0,.108,-.162),new V3(.037,.094,-.136)],
      [.005,.008,.004],5),ribbon);
  }else if(style==='ponytail'){
    addPart(head,tube([new V3(0,.123,-.086),new V3(0,.127,-.118),
      new V3(.014,.089,-.141),new V3(.022,.029,-.155),new V3(.01,highCollar?-.01:-.072,-.135)],
      [.016,.023,.031,.026,.009],8),hair);
    addPart(head,sphG(1,8,5),'#a2604f',0,.116,-.117,.37,0,0,.027,.009,.024);
  }
}

// 沿用帽徽、檐口和织带的图集。软帽与宽檐帽通过连续截面构成，冠顶高度也供积雪定位。
function fittedHat(head,joint,outfit,kind,color){
  const {addPart,sphG,shadeHex}=RIG;
  const {loft}=FORM3;
  const start=head.length;
  const stripe=shadeHex(color,.62);
  let top=.239;
  if(kind==='cap'||kind==='helmet'||kind==='guardcap'){
    wearPart(outfit,joint,kind==='guardcap'?'serviceCap':kind,color);
    return kind==='cap'?.269:kind==='helmet'?.288:.274;
  }
  if(kind==='surgical'){
    // 软布帽的收口压住发际，后脑留出系带。
    addPart(head,loft('y',[[.159,.112,.117,0,.005],[.17,.118,.123,0,.005],
      [.192,.121,.131,0,.008],[.233,.116,.123,0,.009],[.248,.104,.11],
      [.258,.08,.083],[.261,.024,.028]],24,.86,(i,x,z,j)=>{
      const k=.97+.08*Math.sin(j*2.3)-.12*(i===0);
      return [k,k,k];
    }),color);
    addPart(head,loft('y',[[.157,.113,.117,0,.005],[.163,.118,.123,0,.005],
      [.174,.12,.126,0,.005]],24,.87),shadeHex(color,.83));
    for(const s of [-1,1])addPart(head,FORM3.tube([new RIG.V3(0,.172,-.127),
      new RIG.V3(.021*s,.157,-.145),new RIG.V3(.036*s,.116,-.138)],[.011,.009,.006],6),color);
    top=.261;
  }else if(kind==='beanie'){
    addPart(head,loft('y',[[.169,.116,.12],[.181,.123,.126],[.204,.121,.125],
      [.23,.113,.12],[.257,.088,.098],[.273,.05,.056],[.277,.015,.022]],22,1,
      (i,x,z,j)=>{const k=(j%2?.83:1.08)-.1*(i===0);return [k,k,k];}),color);
    addPart(head,loft('y',[[.163,.122,.126],[.17,.128,.131],[.201,.126,.13],[.208,.119,.123]],20,1,
      (i,x,z,j)=>i===2?[1.31,1.31,1.31]:j%2?[.82,.82,.82]:[1,1,1]),stripe);
    addPart(head,sphG(1,10,7),shadeHex(color,1.18),-.004,.292,-.012,0,0,0,.034,.029,.036);
    top=.317;
  }else if(kind==='sunhat'){
    const brim=loft('y',[[.187,.102,.107],[.182,.132,.138],[.17,.202,.196],
      [.174,.208,.201],[.181,.201,.196],[.193,.139,.143],[.196,.12,.121]],24,1,
      i=>i===3?[.56,.56,.56]:i===5?[.82,.82,.82]:[1,1,1]);
    const p=brim.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+.013*Math.sin(p.getX(i)*11)*Math.min(1,Math.abs(p.getZ(i))/.143));
    brim.computeVertexNormals();
    addPart(head,brim,color);
    addPart(head,loft('y',[[.179,.119,.122],[.223,.117,.118],[.269,.102,.108],
      [.281,.089,.098],[.284,.063,.08],[.272,.038,.057]],16,.84),color);
    addPart(head,loft('y',[[.192,.121,.125],[.215,.12,.122],[.219,.117,.12]],16,.81),'#745035');
    top=.274;
  }else if(kind==='toque'){
    addPart(head,loft('y',[[.168,.113,.117],[.177,.12,.123],[.212,.117,.12],[.219,.11,.116]],16), '#efe8d8');
    addPart(head,loft('y',[[.207,.105,.111],[.239,.112,.12],[.282,.128,.129],
      [.321,.134,.138],[.342,.128,.131],[.36,.096,.102],[.365,.046,.055]],28,.98,
      (i,x,z,j)=>{const k=j%2?.89:1.03;return [k,k,k];}), '#fcfaed');
    top=.362;
  }else if(kind==='beret'){
    addPart(head,loft('y',[[.166,.107,.115],[.172,.115,.119],[.192,.116,.118]],16),stripe);
    addPart(head,loft('y',[[.181,.109,.11],[.192,.144,.131,.021],[.212,.149,.139,.024],
      [.233,.131,.119,.017],[.248,.09,.1,.012],[.252,.036,.051,.014]],16),color);
    addPart(head,sphG(.011,7,5),stripe,.017,.254,.009);
    top=.251;
  }
  for(let i=start;i<head.length;i++)head[i].finish=SURFACE3.codes.cloth;
  return top;
}

// 肩带绕过肩峰，前端扣回包底；背框、盖缝和外袋使用相同躯干关节。
// 背包和配送箱共用装配点，手提包只由手腕挂接，避免再挂一个侧袋。
function fittedPack(torso,pack,bagColor,width,depth,hood,stitch){
  const {addPart,shadeHex,V3}=RIG;
  const {loft,tube,bevel}=FORM3;
  const cargo=pack==='deliverybox',w=cargo?.196:.145,d=cargo?.118:.083;
  const offset=depth*.56+.009+d;
  const top=cargo?.461:.438;
  const shell=cargo?'#cf8c38':bagColor;
  const dark=shadeHex(shell,.58),highlight=shadeHex(shell,1.32);
  const strap='#323741';
  const box=(x,y,z,a,b,c,r,paint,finish='cloth')=>{
    addPart(torso,bevel(a,b,c,r),paint,x,y,z);
    torso.at(-1).finish=SURFACE3.codes[finish];
  };
  addPart(torso,loft('y',[
    [.056,w*.83,d*.78],[.072,w*.966,d*.935],[.102,w,d],
    [top-.066,w,d],[top-.026,w*.979,d*.97],[top,w*.913,d*.886]
  ],12,cargo?.39:.59,(i,x,z,j)=>{
    const k=(i<2?.8:1)-.16*(j%3===1);
    return [k,k,k];
  }),shell,0,0,-offset);
  box(0,.083,-offset,w*1.98,.041,d*1.96,.009,dark);
  box(0,top-.033,-offset,w*2.05,.062,d*2.077,.014,highlight);
  box(0,top-.067,-offset,w*2.026,.015,d*2.052,.0037,dark);
  const back=-offset-d;
  box(0,.213,back-.007,w*1.75,.153,.045,.013,shell);
  box(0,.262,back-.032,w*1.61,.019,.009,.003,cargo?'#e6d89f':highlight);
  box(.068,.25,back-.039,.012,.035,.007,.002,'#dbc6a0','metal');
  if(cargo){
    box(0,.332,back-.006,.111,.055,.015,.003,'#f1e8ce');
    for(let i=0;i<5;i++)box(-.038+i*.018,.335,back-.015,.004+i*.0014,.032,.004,.001,strap);
  }
  for(const s of [-1,1]){
    const x=width*.318*s,buckle=stitch(.331,s*1.17,.018);
    addPart(torso,tube([new V3(s*w*.75,.14,-offset),
      stitch(.183,s*3,.01),stitch(.211,s*1.93,.008),
      buckle,stitch(.42,s*1.003,.008),stitch(.496,s*1.127,.01),
      stitch(.542,s*1.512,.012),new V3(x,.563,-.006),
      new V3(x,.532,hood?-.149:-.106),new V3(x,top-.065,-offset)
    ],[.014,.013,.015,.018,.017,.016,.015,.017,.019,.017],6),strap);
    box(buckle.x,.331,buckle.z+.009,.044,.044,.022,.006,'#20222a','plastic');
    box(buckle.x,.333,buckle.z+.022,.022,.015,.007,.002,'#ceb987','metal');
    box(s*w*.865,.161,back-.003,.029,.097,.022,.006,dark);
    box(s*w*.865,.159,back-.019,.024,.026,.013,.004,strap,'plastic');
  }
}

// 以躯干实际褶皱和三角面插值裁剪贴布，u 每增加 1 跨过一条纵缝。
// 0 在胸前，±3 在两侧，6 是后背。面片烘进已有的躯干顶点与布料材质。
function tailored(torso,rows,sides){
  const data=torso[0].g.attributes.position.array,angle=Math.PI*2/sides;
  function stitch(y,u,lift=.003){
    let row=1;
    while(row<rows.length-1&&rows[row][0]<y)row++;
    const step=u+sides*.75,c=Math.floor(step),f=step-c;
    const t=CityMath.clamp((y-rows[row-1][0])/(rows[row][0]-rows[row-1][0]),0,1);
    const a=3*((row-1)*sides+c%sides),b=3*((row-1)*sides+(c+1)%sides),d=b+sides*3;
    const mid=f<t?a+sides*3:b;
    const one=1-Math.max(f,t),two=Math.abs(t-f),three=Math.min(t,f);
    const x=data[a]*one+data[mid]*two+data[d]*three;
    const z=data[a+2]*one+data[mid+2]*two+data[d+2]*three;
    return new THREE.Vector3(x+lift*Math.sin(u*angle),y,z+lift*Math.cos(u*angle));
  }
  // 裁片每行给出高度、左右边所在的纵缝坐标。补进胸腰断面，衣领可放宽或收尖。
  function panel(color,edges,lift=.004){
    const position=[],index=[];
    let span=1;
    for(const row of edges)span=Math.max(span,Math.ceil(row[2]-row[1]));
    const edge=(y,a,b)=>{
      const start=position.length/3;
      for(let j=0;j<=span;j++){
        const point=stitch(y,a+(b-a)*j/span,lift);
        position.push(point.x,point.y,point.z);
        if(start&&j){
          const k=start+j,lo=k-span-1;
          index.push(lo-1,lo,k,lo-1,k,k-1);
        }
      }
    };
    edge(...edges[0]);
    for(let k=1;k<edges.length;k++){
      const [y,a,b]=edges[k], [h,left,right]=edges[k-1];
      for(const [v] of rows)if(v>h&&v<y){
        const t=(v-h)/(y-h);
        edge(v,left+t*(a-left),right+t*(b-right));
      }
      edge(y,a,b);
    }
    const g=MeshKit.geometry({position,index,sphere:false});
    g.computeVertexNormals();
    RIG.addPart(torso,g,color);
    torso.at(-1).finish=SURFACE3.codes.cloth;
  }
  function strip(c,u,w,lo,hi,lift){
    panel(c,[[lo,u-w/2,u+w/2],[hi,u-w/2,u+w/2]],lift);
  }
  function band(y,h,c,lift=.0025){
    strip(c,0,sides,y-h/2,y+h/2,lift);
  }
  function button(c,u,y,r=.008,lift=.006,finish='metal'){
    const p=stitch(y,u,lift);
    RIG.addPart(torso,RIG.sphG(1,7,4),c,p.x,y,p.z,0,u*angle,0,r,r,r*.53);
    torso.at(-1).finish=SURFACE3.codes[finish];
  }
  return {panel,strip,stitch,band,button};
}
