const OldTownStage = (() => {
  'use strict';
  const {fixture,printFace}=StoryProps;
  const navy=0x113753,sea=0x146183,gold=0xf2ae36,ivory=0xffefce,ink=0x293341;
  // Stitched canvas falls in shallow pleats between the two end posts.
  function counter({part,box,rod,lod},w,d,top){
    const y=top-.06;
    box(ivory,0,top-.03,0,w,.06,d,'plastic');
    if(lod===2)return box(sea,0,y/2,0,w-.06,y,d-.04,'cloth');
    for(const s of [-1,1]){
      const x=s*(w/2-.104);
      for(const t of [-1,1]){
        rod(0x6b8186,.018,[x,.059,t*d*.36],[x,y,-t*d*.36]);
        box(ink,x,.06,t*d*.36,.063,.04,.066,'rubber');
      }
      box(navy,s*(w/2-.042),y*.63,0,.028,y*.73,d-.046,'cloth');
      box(gold,s*(w/2-.04),y*.303,0,.032,.017,d-.035,'cloth');
    }
    const pts=[],idx=[],colors=[],n=lod?24:72;
    for(let i=0;i<=n;i++){
      const u=i/n,x=(u-.5)*(w-.06),f=Math.sin(u*Math.PI*16);
      for(let j=0;j<5;j++){
        const flap=[.084,.104,.132,y-.065,y][j];
        const wave=f*.012*(1-j*.23)+.007*Math.sin(u*41+j*.62);
        pts.push(x,flap+.015*Math.sin(Math.PI*u*6)*(1-j*.25),-d*.45+wave);
        const k=.89-.13*f+.085*Math.sin(u*51);
        colors.push(k,j===1?k*.78:k,j===1?k*.39:k);
        if(i&&j){
          const a=i*5+j;
          idx.push(a-6,a-5,a,a-6,a,a-1);
        }
      }
    }
    const skirt=MeshKit.geometry({position:pts,index:idx,color:colors});
    skirt.computeVertexNormals();
    part(skirt,sea,0,0,0,'cloth');
    box(navy,0,y-.021,-d*.46,w-.058,.044,.032,'cloth');
    box(gold,0,y-.048,-d*.465,w-.07,.013,.033,'cloth');
    box(gold,0,.49,-d*.48,w*.807,.257,.023,'cloth');
    if(!lod)for(const s of [-1,1]){
      for(const h of [.382,.596])rod(0x795230,.009,[s*w*.383,h,-d*.48],[s*w*.383,h,-d*.48-.017]);
      box(0x89acaa,s*(w*.5-.051),top-.034,0,.033,.064,d+.001,'metal');
    }
  }
  function handouts({box,lod},x,y,z,w,d,angle){
    const n=lod?1:5;
    for(let j=0;j<n;j++)box(j%2?0xeecf9d:ivory,x,y+(j+.5)*.051/n,z,w,.051/n,d,'matte',0,angle+.027*j);
    if(lod)return;
    const a=angle+.108;
    for(let i=-2;i<=2;i++){
      const v=i*d*.16;
      box(i===-2?0xdc5336:sea,x+Math.sin(a)*v,y+.052,z+Math.cos(a)*v,
        w*(i===2?.4:.81),.002,i===-2?.04:.012,'matte',0,a);
    }
  }
  function eggs({part,box,lod},x,z){
    box(0x946039,x,.84,z,.38,.06,.272,'matte');
    if(lod===2)return box(0xd9ae75,x,.951,z,.37,.18,.27);
    for(const s of [-1,1]){
      box(0xc8975e,x,.896,z+s*.127,.38,.093,.018,'matte',s*.106);
      box(0xbf8857,x+s*.179,.896,z,.018,.093,.25,'matte',0,0,-s*.09);
    }
    for(let i=-1;i<=1;i++)for(const j of [-1,1]){
      const a=x+i*.117,b=z+j*.06;
      part(FORM3.loft('y',[[-.073,.024,.022],[-.05,.046,.046],
        [-.022,.052,.052],[.025,.045,.045],[.057,.029,.029],[.071,.012,.012]],lod?7:13),
        (i+j)%2?0xffe5b6:0xffefd1,a,.972,b,'matte',0,0,.12*i);
      if(!lod)part(RIG.torusG(.052,.009,5,11),0xac7848,a,.924,b,'matte',Math.PI/2);
    }
    box(sea,x,.875,z,.065,.13,.284,'cloth');
    box(0xebb24d,x,.885,z-.144,.05,.048,.005);
  }
  function printCounter(mesh,w,d){
    const h=Math.round(512*.208/(w*.743));
    const canvas=inkCanvas(512,h),c=canvas.getContext('2d');
    c.fillStyle='#f6b73b';c.fillRect(0,0,512,h);
    c.translate(0,(h-96)/2);
    c.fillStyle='#12364b';c.font='900 58px sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillText('潮 湾 保 险',256,49);
    for(const x of [51,461])for(const j of [-1,0,1]){
      c.fillRect(x-21,44+j*10,16,5);c.fillRect(x-5,49+j*10,13,5);c.fillRect(x+8,44+j*10,13,5);
    }
    printFace(mesh,w*.743,.208,0,.49,-d*.48-.013,StoryProps.placard(canvas));
  }
  function poster(){
    const canvas=inkCanvas(384,512),c=canvas.getContext('2d');
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    const disc=(x,y,r,col)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill();};
    const text=(label,size,y,color)=>{
      c.fillStyle=color;c.font='900 '+size+'px sans-serif';
      c.textAlign='center';c.textBaseline='middle';c.fillText(label,192,y,350);
    };
    rect(0,0,384,512,'#fff1cd');rect(0,0,384,81,'#c63630');rect(0,81,384,10,'#f8b42b');
    text('老 街 连 续 七 年',37,42,'#fff8dc');
    text('零鼠患',83,151,'#10364e');
    disc(192,294,90,'#e44b32');disc(192,294,78,'#ffe1a0');
    disc(186,298,46,'#496974');disc(151,265,25,'#496974');disc(151,265,16,'#e69379');
    disc(215,304,29,'#fff3cd');disc(209,285,7,'#14374b');disc(245,301,8,'#14374b');
    c.strokeStyle='#dd3929';c.lineWidth=15;c.beginPath();c.moveTo(127,356);c.lineTo(255,232);c.stroke();
    rect(15,396,354,62,'#145264');text('签单送土鸡蛋',41,428,'#fff2cb');
    text('潮 湾 保 险    •    老 城 服 务 站',19,483,'#123548');
    return StoryProps.placard(canvas);
  }
  function easel({box,rod,lod}){
    box(navy,0,.68,0,.869,1.24,.054,'metal',.12);
    box(ivory,0,.697,-.041,.786,1.068,.012,'matte',.12);
    if(lod<2){
      for(const x of [-.32,.32])box(ink,x,.697,.037,.025,1.06,.018,'metal',.12);
      for(const y of [.247,1.141]){
        const z=.052+(y-.68)*.12;
        box(0x748784,0,y,z,.783,.034,.016,'metal',.12);
        if(!lod)for(const x of [-.32,.32])rod(gold,.011,[x,y,z+.006],[x,y,z+.017]);
      }
    }
    for(const s of [-1,1]){
      const x=s*.405;
      rod(ink,.029,[x,.032,.353],[x,1.271,.083]);
      rod(sea,.034,[x,.032,-.076],[x,1.271,.078]);
      if(lod===2)continue;
      rod(gold,.012,[x,.49,-.021],[x,.51,.247]);
      rod(0xcc8841,.033,[x-.047,1.27,.08],[x+.047,1.27,.08]);
      for(const z of [-.076,.353])box(ink,x,.036,z,.083,.072,.094,'rubber');
    }
    rod(sea,.02,[-.405,.18,.323],[.405,.18,.323]);
    rod(0x87a09a,.026,[-.441,1.291,.082],[.441,1.291,.082]);
  }
  function steamer({box,part,rod,lod}){
    box(0x653d25,0,.416,0,1.15,.832,.58,'wood');
    box(0xc1b397,0,.86,0,1.22,.06,.64,'metal');
    if(lod<2){
      for(let i=-3;i<=3;i++)box(i%2?0x9f6034:0xac7241,i*.151,.429,-.298,.144,.716,.024,'wood');
      for(const s of [-1,1]){
        box(ink,0,.432+s*.363,-.308,1.135,.051,.021,'metal');
        box(ink,s*.536,.418,-.309,.056,.806,.019,'metal');
      }
    }
    for(const x of [-.26,.22]){
      const bamboo=0xe2ae69;
      for(let i=0;i<3;i++){
        const y=.96+i*.14;
        part(RIG.cylG(.189,.178,.137,lod?10:20),i%2?0xca894b:bamboo,x,y,0,'wood');
        if(lod===2)continue;
        for(const a of [-1,1])part(RIG.torusG(.187,.008,5,lod?12:23),0x8f562d,x,y+a*.06,0,'wood',Math.PI/2);
        if(!lod)for(let j=-2;j<=2;j++){
          const a=j*.51;
          box(0xf3c983,x+.187*Math.sin(a),y,-.187*Math.cos(a),.019,.067,.007,'wood',0,-a);
        }
      }
      part(RIG.cylG(.171,.194,.041,16),0xf1c985,x,1.326,0,'wood');
      rod(0x65432e,.017,[x-.048,1.353,0],[x+.048,1.353,0],'wood');
      if(!lod)for(let j=-4;j<=4;j++){
        const r=j*.034;
        box(0xc58c48,x+r,1.348,0,.012,.003,2*Math.sqrt(.164**2-r*r),'wood');
      }
    }
  }
  function booth(spot,gy,beforeBreak){
    const g=new THREE.Group();
    g.name='story:opening_booth';
    g.position.set(spot.x,gy,spot.z);

    const fx=spot.foodX-spot.x,fz=spot.foodZ-spot.z;
    const baseMesh=fixture(k=>{
      counter(k,1.52,.60,.81);
      handouts(k,-.365,.81,-.042,.31,.226,-.16);
      handouts(k,-.017,.81,.028,.248,.193,.11);
      eggs(k,.44,0);
    });
    printCounter(baseMesh,1.52,.60);
    baseMesh.name='story:opening_pr_table';
    g.add(baseMesh);

    const steamerMesh=fixture(steamer);
    steamerMesh.name='story:opening_steamer_stall';
    steamerMesh.position.set(fx,0,fz);
    g.add(steamerMesh);
    g.updateMatrixWorld(true);
    // Keep the measured bounds of the former recipes. Thin canvas and
    // paper signage must never alter the shove distance or adjacent aisle.
    const bounds=(x,z,w,d,lo,hi)=>({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,y0:gy+lo,y1:gy+hi});
    CITYPARTS.registerGroup(baseMesh,{type:'booth',scope:'street',beforeBreak,
      box:bounds(spot.x,spot.z-.0025,1.52,.605,.04,1.08)});
    CITYPARTS.registerGroup(steamerMesh,{type:'foodStall',scope:'street',
      box:bounds(spot.foodX,spot.foodZ,1.22,.64,0,1.37)});

    const boardMesh=fixture(easel);
    boardMesh.name='story:opening_easel';
    // 正反两面和背撑用同一个倾角，避免海报下缘穿过支架。
    printFace(boardMesh,.763,.763*4/3,0,.697,-.049,poster(),.12);
    boardMesh.position.set(-1.12,0,0.04);
    g.add(boardMesh);

    // 4. 扑翻时漫天飞散的传单碎片
    const flyersGroup=StoryProps.fragments(g,10,.20,.005,.15,()=>0xfff6de,THREE.MeshLambertMaterial);

    // 5. 早点蒸笼顶部轻柔白汽（克制写实，纯生活气息）
    const steamGroup=new THREE.Group();
    steamGroup.position.set(fx,1.46,fz);
    for(let i=0;i<4;i++){
      const puff=new THREE.Mesh(
        RIG.sphG(0.11,7,5),
        new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.28,depthWrite:false})
      );
      steamGroup.add(puff);
    }
    g.add(steamGroup);

    R3.add(g);
    return {root:g,boardMesh,flyersGroup,steamGroup};
  }
  function plaza(spot,gy,beforeBreak){
    const g=new THREE.Group();
    g.name='story:east_plaza_station';
    g.position.set(spot.x,gy,spot.z);
    const base=fixture(k=>{
      counter(k,1.66,.74,.85);
      for(const x of [-.95,.95])for(const z of [-.55,.55]){
        k.rod(ink,.03,[x,.04,z],[x,2.3,z]);
        k.rod(0xaeb5a9,.014,[x,1.91,z],[x*.65,2.3,z]);
        k.box(ink,x,.048,z,.06,.096,.06,'rubber');
      }
      k.box(navy,0,2.32,0,2.15,.14,1.35,'cloth');
      for(let i=-4;i<=4;i++){
        k.box(i%2?sea:ivory,i*.234,2.231,-.652,.234,.153,.036,'cloth');
        k.box(i%2?sea:ivory,i*.234,2.387,0,.234,.006,1.341,'cloth');
      }
    });
    printCounter(base,1.66,.74);
    g.add(base);

    // 桌上可踢翻的查勘工具箱与成摞理赔拒赔单
    const plazaCaseMesh=fixture(k=>{
      k.box(0xb6322b,-.32,.98,0,.46,.28,.32,'plastic');
      k.box(ink,-.32,1.031,0,.462,.023,.322,'rubber');
      for(const s of [-1,1])k.box(gold,-.32+s*.13,1.031,-.162,.046,.056,.016,'metal');
      k.rod(ink,.015,[-.404,1.145,0],[-.236,1.145,0]);
      for(let i=0;i<3;i++)handouts(k,.34,.85+i*.051,.04,.36,.26,.15-i*.06);
    });
    g.add(plazaCaseMesh);
    R3.add(g);
    g.updateMatrixWorld(true);
    CITYPARTS.registerGroup(g,{type:'booth',scope:'street',beforeBreak});
    return {plazaRoot:g,plazaCaseMesh};
  }

  return {booth, plaza};
})();
