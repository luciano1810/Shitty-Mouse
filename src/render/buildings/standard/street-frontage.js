// 一个实例对应一个开间，局部 +Z 朝街道。只沿 X 缩放到开间宽度。
// 窗头、窗台和布檐都从原有构件取锚点，模型不参与碰撞和室内开口推算。
function streetFrontageKit(model){
  const stone=0xf6e3bb,cream=0xffefd0,brass=0xd89b53,iron=0x223f43,shadow=0x644b39;
  const moduleFor=(name,draw,levels=[146,54,0])=>{
    const piece=model(name,draw,levels,'street-front-');
    // 约 30 cm 的凸出量在屏幕上小于三像素时，整批交给原窗框表现。
    piece.detailReach=.30/3;
    return piece;
  };
  // 沿曲线连接横截面。顶面和侧面独立法线，省略贴墙的背面。
  function strip(n,section){
    const points=[],index=[];
    for(let i=0;i<=n;i++){
      const [a,b]=section(i/n);
      points.push(...a,...b);
      const k=i*2;
      if(i)index.push(k-2,k,k+1,k-2,k+1,k-1);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    g.setIndex(index);g.computeVertexNormals();
    return g;
  }
  // 弧楣保留矩形窗洞。拱心与压顶之间留出一条连续墙带。
  const arch=moduleFor('arch',(lod,box,drum,part)=>{
    const arc=(color,a,b)=>{
      const g=strip([12,8,4][lod],t=>{
        const x=t*2-1,y=.202*(1-x*x);
        return [a,b].map(([w,h,d])=>[x*w,y+h,d]);
      });
      part(g,color,0,0,0,1,1,1,'stone');
    };
    arc(stone,[.372,.058,.173],[.413,.193,.173]);
    arc(cream,[.413,.193,.173],[.413,.193,-.006]);
    arc(shadow,[.372,.058,-.006],[.372,.058,.173]);
    if(lod===2)return;
    for(const s of [-1,1]){
      box(stone,s*.384,.106,.078,.105,.169,.206,'stone');
      box(cream,s*.384,.173,.111,.127,.055,.242,'stone');
    }
    box(cream,0,.321,.106,.081,.216,.242,'stone');
    if(lod)return;
    arc(cream,[.405,.171,.193],[.416,.211,.193]);
    arc(stone,[.416,.211,.193],[.413,.193,.136]);
    arc(shadow,[.405,.171,.17],[.405,.171,.193]);
    box(brass,0,.32,.233,.028,.078,.021);
  });
  // 首层上方的浅挑栏杆。水平杆在两端回接墙面，花槽有独立托架。
  const rail=moduleFor('rail',(lod,box,drum,part)=>{
    box(stone,0,-.108,.195,.883,.126,.42,'stone');
    box(iron,0,.376,.377,.837,.055,.056);
    for(const s of [-1,1]){
      box(iron,s*.408,.16,.374,.023,.434,.049);
      box(iron,s*.408,.376,.18,.023,.055,.377);
    }
    if(lod===2)return;
    box(shadow,0,-.185,.159,.826,.038,.343,'stone');
    box(iron,0,.032,.374,.803,.038,.035);
    for(let i=-4;i<=4;i++)box(iron,i*.081,.204,.374,.009,.317,.029);
    for(const s of [-1,1]){
      box(stone,s*.305,-.265,.118,.079,.153,.255,'stone');
      if(!lod)box(stone,s*.305,-.232,.217,.063,.11,.281,'stone',-.6);
    }
    if(!lod){
      box(brass,0,.409,.377,.845,.018,.059);
      // 锻铁小菱花夹在两条横杆之间，金属套箍咬住左右立杆。
      const right=strip(2,t=>{
        const x=1-Math.abs(t*2-1);
        return [[x*.077,t*.292-.146,0],[x*.066,t*.258-.129,0]];
      });
      const left=right.clone().rotateZ(Math.PI);
      for(const x of [-.243,0,.243]){
        for(const side of [left,right])part(side,iron,x,.202,.381,1,1,1,'metal');
        box(brass,x,.202,.377,.019,.045,.044);
      }
    }
  });
  const planter=moduleFor('planter',(lod,box,drum,part)=>{
    const clay=0xb05636;
    box(clay,0,-.03,.186,.64,.205,.316,'ceramic');
    if(lod!==2){
      box(0xe79b69,0,.049,.187,.67,.066,.343,'ceramic');
      box(0x432e24,0,.085,.186,.634,.017,.312,'rough');
      for(const s of [-1,1]){
        box(iron,s*.24,-.151,.157,.037,.041,.34);
        box(iron,s*.24,-.222,.078,.03,.038,.227,'metal',-.67);
      }
    }
    const leaf=new THREE.IcosahedronGeometry(1,0);
    // 近景用五瓣花冠替换原来的球形花簇。叶片绕中脉折起，垂过陶盆边缘。
    function fan(center,rim){
      const g=new THREE.BufferGeometry(),indices=[];
      for(let i=1;i<=rim.length;i++)indices.push(0,i,i%rim.length+1);
      g.setAttribute('position',new THREE.Float32BufferAttribute([...center,...rim.flat()],3));
      g.setIndex(indices);g.computeVertexNormals();
      return g;
    }
    const bloom=!lod&&fan([0,0,0],Array.from({length:10},(_,j)=>{
      const a=j*Math.PI/5,r=j%2?1:.48;
      return [Math.cos(a)*r,Math.sin(a)*r,.43*r];
    }));
    const spray=!lod&&fan([0,.5,.54],[[0,0,0],[1,.42,.13],[0,1,.24],[-1,.42,.13]]);
    if(!lod){
      box(0x863c29,0,.003,.186,.651,.024,.328,'ceramic');
      box(0xe49657,0,-.104,.186,.636,.018,.322,'ceramic');
    }
    for(const [i,x] of [-.25,-.13,.015,.143,.254].entries()){
      const h=[.145,.23,.155,.194,.117][i];
      part(leaf,[0x457047,0x75963d,0x3b733b,0x678834,0x84a645][i],x,h+.033,
        i%2?.151:.264,.111,h,.165,'foliage');
      if(lod===2)continue;
      if(lod){
        part(leaf,i%2?0xffc954:0xff6046,x,1.85*h+.019,.299,.022,.049,.054,'foliage');
        continue;
      }
      for(const sign of [-1,1]){
        const blade=spray.clone().rotateZ(sign*(.62+i*.094));
        part(blade,sign<0?0x639346:0x9eb946,x,h+.028,.342,.07,h*.92,.115,'foliage');
      }
      if(i%2===0){
        for(const sign of [-1,1]){
          const trail=spray.clone().rotateZ(Math.PI+sign*.47);
          part(trail,sign<0?0x407333:0x74a042,x,.141,.385,.061,i===2?.255:.196,.123,'foliage');
        }
      }
      for(let j=-1;j<=1;j++){
        const y=1.85*h+.031-(j===0?0:.055)+j*.013;
        const z=(i%2?.298:.377)+(j===0?0:.035),u=x+j*.032;
        part(bloom,i%2?0xffbe38:j?0xff6145:0xff9082,u,y,z,.032,.077,.066,'cloth',-.48);
        part(leaf,0xffe58a,u,y+.009,z+.02,.009,.023,.021,'rough');
      }
    }
  },[116,38,0]);
  // 现代街屋的金属折板、木侧翼和下窗槛。局部 Y 从下窗框起算，按窗高缩放。
  const hood=moduleFor('hood',(lod,box)=>{
    const bronze=0xad623e;
    box(iron,0,1.046,.191,1.135,.048,.412);
    box(iron,0,-.066,.128,1.133,.061,.279);
    for(const s of [-1,1])box(bronze,s*.545,.49,.12,.044,1.072,.265,'wood');
    if(lod===2)return;
    box(0xd4dbcf,0,1.061,.407,1.146,.023,.032);
    box(0x486163,0,-.047,.268,1.136,.029,.035);
    for(const s of [-1,1]){
      box(0xf5c687,s*.544,.494,.264,.045,1.062,.029,'wood');
      if(lod)continue;
      box(iron,s*.531,.972,.183,.022,.035,.371);
      box(brass,s*.544,.124,.283,.026,.014,.012);
    }
    if(!lod)for(const t of [.105,.222,.339])
      box(0x916142,0,1.017,t,1.049,.013,.054,'wood');
  });
  // 每跨独立的帆布垂边。条纹顺着圆弧收口，帆布内面从檐下也能看见。
  function valance(name,color){
    return moduleFor(name,(lod,box,drum,part)=>{
      const n=9;
      // 局部 Z 从墙根到檐口，交替布幅沿檐面翻下，与垂边的分色连续。
      const steps=lod?1:4,ridge=t=>.128-.013*Math.sin(Math.PI*t);
      const top=strip(steps,t=>{
        const y=ridge(t);
        return [[t-.5,y,.5],[t-.5,y+.031,-.5]];
      });
      const fold=strip(steps,t=>[[t-.5,0,.506],[t-.5,ridge(t),.5]]);
      if(lod===2){
        part(top,cream,0,0,0,1,1,1,'cloth');
        part(fold,color,0,0,0,1,1,1,'cloth');
        box(color,0,-.149,.5,1,.298,.019,'cloth');
        return;
      }
      const pieces=lod?3:7;
      const hem=t=>-.253-.082*Math.sqrt(Math.max(0,1-(2*t-1)**2));
      const panel=strip(pieces,t=>[[t-.5,hem(t),0],[t-.5,0,0]]);
      const back=strip(pieces,t=>[[t-.5,0,0],[t-.5,hem(t),0]]);
      const piping=!lod&&strip(pieces,t=>[[t-.5,hem(t),0],[t-.5,hem(t)+.018,0]]);
      for(let i=0;i<n;i++){
        const c=i%2?cream:color;
        const x=(i+.5)/n-.5;
        part(top,c,x,0,0,1/n,1,1,'cloth');
        part(fold,c,x,0,0,1/n,1,1,'cloth');
        part(panel,c,x,0,.509,1/n,1,1,'cloth');
        part(back,c,x,0,.491,1/n,1,1,'cloth');
        if(piping)part(piping,i%2?brass:cream,x,0,.513,1/n,1,1,'cloth');
      }
      box(iron,0,.006,.5,1,.054,.032);
      if(!lod)box(brass,0,.012,.52,1,.018,.01);
    },[217,55,0]);
  }
  return {arch,rail,planter,hood,sea:valance('sea',0x277470),clay:valance('clay',0xb64533)};
}
