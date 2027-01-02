const HumanCranium=(()=>{
  // 各行依次为高度、半宽、耳前截面深度、枕骨深度，及正中至太阳穴的前向深度。
  const columns=[0,6,11,16,22,29,36,44,52,61,71,80,87,91];
  const sections=[
    [  9,29, 36,  9, 72, 72, 71, 70, 68, 66, 64, 62, 60, 57, 54, 50, 46, 42],
    [ 16,43, 23, 16, 89, 89, 88, 87, 86, 83, 80, 77, 73, 69, 63, 54, 45, 36],
    [ 28,55, 12, 31, 98, 98, 97, 96, 94, 91, 87, 83, 78, 72, 64, 54, 42, 30],
    [ 41,69,  7, 47, 99, 99, 98, 97, 95, 92, 88, 83, 78, 72, 64, 53, 40, 26],
    [ 51,74,  3, 60, 97, 97, 97, 96, 94, 91, 88, 83, 78, 72, 64, 53, 39, 23],
    [ 60,77,  1, 68,102,102,101, 99, 96, 92, 88, 84, 79, 73, 65, 54, 40, 23],
    [ 67,80,  0, 75,103,103,102,100, 97, 93, 89, 85, 80, 74, 66, 55, 41, 24],
    [ 76,83,  0, 81,102,103,102,100, 97, 94, 90, 86, 82, 76, 68, 57, 42, 24],
    [ 84,85, -1, 87,105,104,103,101, 98, 94, 91, 88, 84, 79, 70, 58, 43, 25],
    [ 89,87, -1, 90,115,112,112,109,100, 96, 93, 90, 86, 80, 71, 59, 43, 25],
    [ 95,89, -2, 94,124,121,116,112,101, 96, 94, 92, 87, 81, 71, 59, 43, 25],
    [101,90, -2, 96,124,121,113,105,100, 96, 94, 92, 88, 81, 71, 59, 43, 25],
    [110,91, -2, 99,117,113,105,100, 97, 95, 93, 91, 87, 80, 70, 57, 42, 24],
    [117,92, -2,101,112,109,103, 98, 95, 92, 90, 88, 84, 78, 68, 55, 40, 23],
    [126,93, -2,103,108,105,101, 97, 93, 90, 88, 86, 83, 76, 66, 54, 39, 22],
    [134,93, -2,104,107,105,102, 99, 95, 92, 90, 88, 84, 77, 66, 53, 38, 21],
    [143,93, -2,105,107,106,104,103,102,100, 98, 95, 90, 81, 68, 54, 39, 22],
    [152,93, -2,105,106,105,104,103,102,100, 98, 95, 90, 81, 69, 55, 40, 23],
    [170,92, -3,102,102,102,101,100, 99, 97, 95, 91, 86, 78, 66, 53, 38, 22],
    [186,88, -4, 97, 95, 95, 94, 93, 92, 90, 88, 84, 79, 72, 61, 49, 35, 19],
    [201,79, -5, 86, 82, 82, 81, 81, 79, 77, 75, 71, 66, 60, 52, 41, 29, 16],
    [214,64, -6, 71, 64, 64, 63, 63, 62, 60, 58, 55, 51, 46, 39, 31, 22, 11],
    [225,43, -6, 50, 41, 41, 41, 40, 39, 38, 37, 35, 32, 29, 24, 18, 12,  6],
    [231,18, -6, 25, 13, 13, 13, 13, 12, 12, 11, 10,  9,  8,  6,  4,  1, -2]
  ];
  return {columns,sections};
})();

// 头部局部尺寸用毫米。正面横截面密集取样鼻翼、眼窝及颧骨，后脑共用稀疏圆弧。
function humanFace({head,headPivot,bodyParts,skin,hair,seed,beard,maskOn,clothMat,gait,girth,coveredEars}){
  const {V3,rand,shadeHex,addPart,meshOf,sphG,clamp}=RIG;
  const finish=SURFACE3.codes;
  const mm=(x,y,z)=>new V3(.001*x,.001*y,.001*z);
  const child=gait==='bouncy',old=gait==='old';
  const jawWidth=.864+.217*rand(seed+13)+.19*(girth-1)-(child?.084:0);
  const temple=.956+.079*rand(seed+91);
  const fullness=clamp((girth-1)*1.9+.52*(rand(seed+28)-.5)+(child?.45:0),-.61,.86);
  const gap=31+5*rand(seed+51),arch=6.5*rand(seed+79)-2.3;
  const nose=.76+.4*rand(seed+57)-(child?.19:0),mouth=21+5*rand(seed+107);
  const smile=7.6*rand(seed+58)-1.82;
  const iris=['#453027','#603e2c','#352e2c','#494331'][Math.floor(rand(seed+89)*4)];
  const full=beard==='full'&&!maskOn,goatee=beard==='goatee'&&!maskOn;
  const {columns,sections}=HumanCranium;
  const sides=2*columns.length+12;
  const skull=FORM3.loft('y',sections.map(([y])=>[y*.001,.1,.1]),sides,1,()=>[1,1,1]);
  const {position:p,color:c}=skull.attributes;
  const bell=(v,w)=>Math.exp(-(v*v)/(w*w));
  const tint=RIG.colorOf(hair),base=RIG.colorOf(skin);
  for(const key of ['r','g','b'])tint[key]/=Math.max(.012,base[key]);
  for(let i=0;i<sections.length;i++){
    const [y,r,side,back,...depth]=sections[i];
    const w=r*(1+(jawWidth-1)*clamp((104-y)/69,0,1)+(temple-1)*clamp((y-108)/50,0,1));
    for(let j=0;j<sides;j++){
      // 与通用放样一致，正脸落在 3/4 圈，简化档也会保留鼻尖。
      const u=j-columns.length,k=Math.abs(u),v=i*sides+(u+sides*.75)%sides;
      let x,y1=y,z,shade=1,red=0,whisker=0;
      if(k<columns.length){
        x=w*columns[k]/93;
        z=depth[k]+(nose-1)*Math.max(0,depth[k]-103);
        const socket=bell(x-gap,21)*bell(y-127,11);
        const cheek=bell(x-51,23)*bell(y-96,19);
        z+=fullness*(cheek*7+bell(x-47,27)*bell(y-65,29)*6);
        x+=fullness*bell(x-64,24)*bell(y-81,26)*7;
        const hollow=bell(x-35,11)*bell(y-115,6);
        const nostril=bell(x-10,8)*bell(y-88,4);
        shade-=.41*socket+.38*nostril+(old?.32:.14)*hollow+.14*bell(x,19)*bell(y-51,5);
        shade-=.08*bell(x-28,7)*bell(y-75,13)+.09*bell(x,14)*bell(y-83,4);
        red=.24*cheek+.125*bell(x,16)*bell(y-98,8)+.094*socket;
        if(full||goatee||beard==='stubble'){
          const edge=52+4*bell(x,10)+Math.max(0,x-16)*.66+Math.max(0,x-68)*1.26;
          whisker=clamp((edge-y+8)/14,0,1)*(goatee?clamp((28-x)/11,0,1):1);
          if(full||goatee){
            const length=whisker*clamp((75-y)/45,0,1);
            z+=length*(8+1.5*Math.cos(x*.34));
            y1-=length*(full?12:8);
            x*=1+.045*length;
            whisker*=.96;
          }else whisker*=.32;
        }
        x*=Math.sign(u);
      }else{
        const a=(j<columns.length?j+12:j-2*columns.length)*Math.PI/12;
        x=w*Math.cos(a);z=side-(side+back)*Math.sin(a);
      }
      shade*=.99-.19*clamp((37-y)/26,0,1)-.09*(x/w)**2;
      const strand=whisker*(.8+.25*Math.sin(2.7*j+i*.43));
      const a=shade*(1-whisker);
      p.setXYZ(v,x*.001,y1*.001,z*.001);
      c.setXYZ(v,a*(1+.34*red)+tint.r*strand,a*(1-red)+tint.g*strand,a*(1-.73*red)+tint.b*strand);
    }
  }
  // 放样端盖的边界与重新雕刻后的首尾两圈一致。
  for(let j=0;j<2*sides;j++){
    const v=sections.length*sides+j,k=j<sides?j:v-2*sides;
    p.copyAt(v,p,k);c.copyAt(v,c,k);
  }
  skull.computeVertexNormals();
  addPart(head,skull,skin);
  addPart(head,sphG(1,10,7),skin,0,.023,.002,0,0,0,.034,.032,.035);
  for(const s of [-1,1]){
    if(!coveredEars){
      const ear=.093*temple;
      addPart(head,sphG(1,10,7),skin,s*ear,.108,0,.21,0,-s*.17,.015,.031,.017);
      addPart(head,sphG(1,8,5),shadeHex(skin,.80),s*(ear+.009),.109,.007,.24,-s*.48,0,.005,.018,.010);
      addPart(head,FORM3.tube([mm(s*102,92,5),mm(s*106,105,-8),mm(s*107,125,-6),
        mm(s*101,133,6),mm(s*96,121,12)],[.002,.004,.004,.0035,.002],6),skin);
    }
    addPart(head,sphG(1,7,4),shadeHex(skin,.51),s*.009,.089,.112,-.48,s*.24,0,.0036,.0016,.0025);
  }
  // 由内眼角到外眼角的曲线同时决定眼白形状、睑缘和眨眼时的闭合线。
  const eyes=[],EYE_Y=.126,eyeGap=.001*gap;
  const aperture=(old?.86:child?1.24:.97)+rand(seed+62)*.26;
  const tilt=rand(seed+29)*2.1-.45;
  for(const s of [-1,1]){
    const socket=new THREE.Group(),pupil=new THREE.Group(),white=[],lens=[];
    socket.position.set(s*eyeGap,EYE_Y,.0918-(gap-34)*.00031);
    socket.rotation.y=s*.32;
    socket.add(pupil);headPivot.add(socket);
    const position=[],index=[],color=[],upper=[],lower=[],fold=[];
    for(let i=0;i<=10;i++){
      const u=i*.2-1,bow=1-u*u,x=16.8*u;
      const a=aperture*bow*(5.96-.72*u)+u*tilt,b=-aperture*bow*4.58+u*tilt;
      const z=1.07*bow;
      upper.push(mm(s*x,a,z+.42));
      lower.push(mm(s*x,b,z+.22));
      fold.push(mm(s*x,a+1.4+1.8*bow,z+.12+bow*1.55));
      for(let j=0;j<3;j++){
        const l=.65+.32*bow-.19*(j===2);
        position.push(s*x*.001,(b+(a-b)*j*.5)*.001,(z+(j===1?.65*bow:0))*.001);
        color.push(l,l,l);
        if(i&&j){
          const k=i*3+j;
          if(s>0)index.push(k-4,k-1,k,k-4,k,k-3);
          else index.push(k-4,k,k-1,k-4,k-3,k);
        }
      }
    }
    const sclera=MeshKit.geometry({position,index,color,sphere:false});
    sclera.computeVertexNormals();
    addPart(white,sclera,'#e6dccd');
    const rim=(points,radius,tone)=>addPart(white,FORM3.tube(points,
      points.map((_,i)=>radius*(.21+.79*Math.sin(Math.PI*i/10))),5),tone);
    rim(upper,.00145,shadeHex(hair,.69));
    rim(lower,.00074,shadeHex(skin,.68));
    rim(fold,.00085,shadeHex(skin,.82));
    for(const part of white)part.finish=finish.skin;
    bodyParts.push({joint:socket,parts:white});
    addPart(lens,sphG(1,12,7),iris,0,.00042,.00207,0,0,0,.00645,.00577,.00086);
    addPart(lens,sphG(1,10,6),'#19171b',0,.00057,.00278,0,0,0,.00413,.00435,.00055);
    addPart(lens,sphG(1,6,4),'#fff3df',-.00191,.00249,.00326,0,0,0,.00122,.0012,.00042);
    for(const part of lens)part.finish=finish.eye;
    bodyParts.push({joint:pupil,parts:lens});
    const brow=new THREE.Group(),edge=[];
    brow.position.set(s*.036,.148,0);
    headPivot.add(brow);
    const curve=[[-20,-1,103],[-16,.3,102],[-7,1+arch*.5,100],[4,2+arch,97],
      [14,2+arch,92],[23,arch*.75,84],[31,-3+arch*.45,74]];
    const slope=rand(seed+76)*.16-.08;
    const browGeo=FORM3.tube(curve.map(([x,y,z])=>mm(s*x,y+x*slope,z)),
      [.0016,.0033,.00365,.00358,.0032,.00236,.00055],6);
    addPart(edge,browGeo,hair,0,0,0,0,0,0,1,.8+rand(seed+37)*.4,1);
    edge[0].finish=finish.matte;
    bodyParts.push({joint:brow,parts:edge});
    eyes.push({s,pupil,socket,brow});
  }

  // 嘴角随人物种子变化。下唇沿颌关节转动，口腔开度与同一个角度同步。
  const jawPivot=new THREE.Group(),jaw=[],inside=new THREE.Group(),cavity=[];
  jawPivot.position.set(0,.085,0);headPivot.add(jawPivot);
  inside.position.set(0,.065,.104);inside.scale.y=.065;headPivot.add(inside);
  const lipTint=new THREE.Color(skin).lerp(new THREE.Color('#ad5249'),.46);
  const lip='#'+lipTint.getHexString();
  const line=[[-mouth,smile,94],[-mouth*.8,smile*.68,98],[-mouth*.54,.28,101.8],
    [-6,.74,103.5],[0,.1,104],[6,.74,103.5],[mouth*.54,.28,101.8],
    [mouth*.8,smile*.68,98],[mouth,smile,94]];
  // 唇峰、嘴角和闭合线在嘴角汇合，避免两条平行管线悬在脸前。
  const lipPath=(offset,lift)=>line.map(([x,y,z])=>{
    const t=1-(x/mouth)**2;
    return mm(x,65+y+offset*t,z+lift*t);
  });
  if(!maskOn){
    addPart(head,FORM3.tube(lipPath(1.68,0),
      [.0003,.001,.0016,.00245,.00197,.00245,.0016,.001,.0003],6),shadeHex(lip,.85));
    addPart(head,FORM3.tube(lipPath(0,1.3),
      [.0004,.0008,.00095,.001,.001,.001,.00095,.0008,.0004],5),shadeHex(lip,.49));
    addPart(cavity,sphG(1,12,6),'#51272a',0,-.007,-.003,0,0,0,mouth*.00090,.008,.0047);
    addPart(cavity,sphG(1,10,5),'#aa5653',0,-.012,-.001,0,0,0,.012,.0025,.003);
    for(const part of cavity)part.finish=finish.matte;
    bodyParts.push({joint:inside,parts:cavity});
  }
  addPart(jaw,FORM3.tube(lipPath(-2.18,0),
    [.0003,.0007,.0016,.0024,.0027,.0024,.0016,.0007,.0003],6),lip,0,-.085,0);
  jaw[0].finish=finish.skin;
  const jawMesh=meshOf(jaw,clothMat);
  jawMesh.visible=!maskOn;jawPivot.add(jawMesh);
  for(const part of head)part.finish??=finish.skin;

  function gaze(horizontal,vertical,near,anger,closed){
    const k=clamp(1-closed*1.18,.035,1);
    const dx=clamp(horizontal,-.48,.48)*.009,dy=clamp(vertical,-.41,.32)*.003;
    for(const {s,pupil,socket,brow} of eyes){
      const u=dx-s*(.00024+.00055*near);
      socket.scale.y=k;
      socket.position.y=EYE_Y-.0018*(1-k);
      pupil.position.set(u,dy,-.00022*(u/.005)**2);
      brow.position.y=.148-.0038*anger-.0013*closed;
      brow.rotation.z=s*.166*anger;
    }
    const a=clamp(jawPivot.rotation.x,0,.4);
    inside.scale.y=.065+6.9*a;
    jawMesh.position.z=.027*a+.05*a*a;
  }
  return {eyeGap,EYE_Y,jawPivot,jawMesh,gaze};
}

// 发际线围绕耳朵下沉。分缝和大束发流在同一张曲面上转向，不在额头叠圆管。
function humanScalp(style,seed,highCollar){
  const {TAU3,rand}=RIG;
  const buzz=style==='buzz',bowl=style==='bowl',bald=style==='bald';
  const dir=rand(seed+39)<.5?-1:1;
  const long=style==='long'||style==='bob';
  const end=style==='bob'?.019:highCollar?-.026:-.078;
  const volume=buzz||bald?0:bowl?1.28:1;
  const n=40,rows=[0,.055,.14,.25,.39,.54,.68,.81,.92,1];
  const g=FORM3.loft('y',rows.map(t=>[t,.1,.1]),n,1,()=>[1,1,1]);
  const {position:p,color:c}=g.attributes;
  for(let i=0;i<rows.length;i++)for(let j=0;j<n;j++){
    const t=rows[i],a=j*TAU3/n,x=Math.cos(a),z=-Math.sin(a);
    const front=Math.max(0,z),back=Math.max(0,-z);
    const part=Math.exp(-(((dir*x+.42-.17*t)/.114)**2))*front;
    const wave=Math.sin(21*a+dir*(4*t+z*2))+.38*Math.sin(37*a+dir*3*t);
    const tuft=volume*(.0031*wave-.008*part);
    const edge=bowl?.115+.044*front-.034*back:
      .123+.064*front-.055*back-.017*Math.exp(-(((front-.34)/.124)**2))+.008*part;
    const fringe=RIG.clamp((front-.35)/.42,0,1);
    const fall=long?1-fringe*fringe*(3-2*fringe):0;
    const start=edge+volume*front*(.003*wave+.013*x*dir-.011);
    const h=bald?.113-.043*back+.009*front:start+fall*(end-start+.008*wave+.012*x*x);
    const top=bald?.148+.024*back-.017*front:.241+.011*volume;
    const y=h+(top-h)*Math.sin(t*1.51);
    const radius=bald?1:Math.sqrt(Math.max(.002,1-(Math.max(0,y-.153)/(top-.151))**2));
    const taper=Math.max(0,.131-y);
    const base=bald?1-.44*front:1.034+.036*volume;
    const nape=long?0:taper*back*3.6;
    const r=base+tuft*8-nape-(i===0?.093:i===1?.012:0)-(bald?.047*t*t:0);
    const v=i*n+j;
    const turn=fall*taper*(style==='bob'?-.071:.054);
    p.setXYZ(v,(.101*r*radius+turn)*x+dir*t*.01*volume,
      y+tuft*t*(1-t),.111*z*r*radius-.003+.008*front*volume*(1-t)-fall*taper*.23);
    const k=.77+.28*t+.135*wave-.33*part-(i===0?.27:0);
    c.setXYZ(v,k,k,k);
  }
  for(let j=0;j<2*n;j++){
    const v=rows.length*n+j,k=j<n?j:v-2*n;
    p.copyAt(v,p,k);c.copyAt(v,c,k);
  }
  if(long){
    // 下缘的封口改成贴着后脑的内衬，仰视时不会有一片头发横穿下巴。
    const indices=g.index.array,wall=(rows.length-1)*n*6,inner=rows.length*n;
    const index=Array.from(indices.subarray(0,wall));
    for(let j=0;j<n;j++){
      const a=inner+j,k=(j+1)%n;
      p.setXYZ(a,p.getX(j)*.73,.142,p.getZ(j)*.69);
      c.setXYZ(a,.32,.32,.32);
      index.push(j,a,inner+k,j,inner+k,k);
    }
    g.setIndex(index.concat(Array.from(indices.subarray(wall+(n-2)*3))));
    delete g._rings;
  }
  g.computeVertexNormals();
  return g;
}
