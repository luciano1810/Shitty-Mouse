// 书架、桌面书、目录柜与唱片箱共用装帧和烫印。每个尺寸只生成有限套陈列，
// 合并进同一个 LOD 网格，室内外窗景、损毁、翻倒沿用原来的实例与支承数据。
const ReadingRoomModels=(()=>{
  const cache=new Map(),PI=Math.PI,half=PI/2;
  const oak=0x865337,oakLip=0xb87e52,walnut=0x593328,inside=0x462b23;
  const brass=0xc49252,paper=0xe4cd9f,ink=0x1d2a34,steel=0x657578;
  const cloth=[
    [0x304c54,0x385d61,0x516964,0x965041,0x72352e,0x4e3441,0x8d6540,0xc1914c],
    [0xa56c4a,0x693e2c,0x4b627e,0x334059,0x4d3d33,0xac8d67,0x61353f,0x91654a],
    [0xbc9861,0x9e5740,0x395d56,0x244149,0x527888,0x444254,0x804043,0xbb946a]
  ];
  function shared(name,id,make,extent,boxes=[]){
    if(!cache.has(id)){
      const mesh=StoryProps.fixture(make,extent);
      for(const {geometry:g} of mesh.geometry.lods){
        g.__keep=g.__shared=true;
        g.name=name;
      }
      cache.set(id,{name,boxes,geometry:mesh.geometry,material:mesh.material,
        castShadow:true,receiveShadow:true});
    }
    return cache.get(id);
  }
  // 一次写入连续的封面、书芯边和弧形背脊。省去相邻书本间看不到的多重盒面。
  function paperMesh(){
    const position=[],color=[],index=[];
    function face(c,a,b,d,e){
      const i=position.length/3;
      position.push(...a,...b,...d,...e);
      index.push(i,i+1,i+2,i,i+2,i+3);
      const {r,g,b:blue}=RIG.colorOf(c);
      for(let k=0;k<4;k++)color.push(r,g,blue);
    }
    function line(c,x,y,u,v,w,z){
      const f=w/(Math.hypot(x-u,y-v)||1)*.5,dx=(y-v)*f,dy=(u-x)*f;
      face(c,[x-dx,y-dy,z],[u-dx,v-dy,z],[u+dx,v+dy,z],[x+dx,y+dy,z]);
    }
    function finish(api,x,y,z,tilt,kind='cloth',yaw=0,pitch=0){
      if(!index.length)return;
      const g=MeshKit.geometry({position,color,index,sphere:false});
      g.computeVertexNormals();
      api.part(g,0xffffff,x,y,z,kind,pitch,yaw,tilt);
    }
    return {face,line,finish};
  }
  // 每笔独立烫印，墨色和金箔留在完整书脊上，缩小时仅保留卷标和起脊线。
  const glyph={
    山:[[4,8,4,0],[0,5,0,0],[0,0,8,0],[8,0,8,5]],
    川:[[1,8,1,3],[1,3,0,0],[4,7,4,1],[7,8,7,0]],
    文:[[3,8,4.5,6.6],[0,6,8,6],[6,6,4,2.5],[4,2.5,0,0],[2,5,4,2.5],[4,2.5,8,0]],
    史:[[1,6,7,6],[1,6,1,3.9],[7,6,7,3.9],[1,4,7,4],[4,8,4,3],[4,3,3,1.3],[3,1.3,0,0],[1,3,4,1],[4,1,8,0]],
    天:[[1,7.4,7,7.4],[0,4.5,8,4.5],[4,7.3,4,4],[4,4,3,2],[3,2,0,0],[4,4,5.5,2],[5.5,2,8,0]],
    木:[[4,8,4,0],[0,5.6,8,5.6],[4,5.6,0,1],[4,5.6,8,1]],
    本:[[4,8,4,0],[0,5.6,8,5.6],[4,5.6,0,1],[4,5.6,8,1],[2,2,6,2]],
    草:[[0,7,8,7],[2,8,2,6],[6,8,6,6],[1,5.4,7,5.4],[1,5.4,1,3],[7,5.4,7,3],[1,4.2,7,4.2],[1,3,7,3],[4,3,4,0],[0,1.7,8,1.7]]
  };
  const titles=['山川','文史','草木','天文','本草'];
  function stamp(fig,title,color,w,y,z){
    const a=w/8;
    for(const ch of title){
      for(const [x0,y0,x1,y1] of glyph[ch])
        fig.line(color,(x0-4)*a,y+(y0-4)*a,(x1-4)*a,y+(y1-4)*a,a*1.19,z);
      y-=w*1.46;
    }
  }
  function volume(api,x,y,z,w,h,d,c,id,tilt=0,open=false){
    const {lod}=api;
    const u=w/2,v=h/2,f=d/2,side=u*.66;
    const t=paperMesh(),details=paperMesh();
    const page=id%3===2?0xd2bb94:paper,spine=RIG.shadeHex(c,1.13);
    const label=0xf5cf80,lip=Math.min(.011,u*.34);
    const bar=(to,C,l,r,b,a,Z)=>to.face(C,[l,b,Z],[r,b,Z],[r,a,Z],[l,a,Z]);
    if(lod===2&&!open){
      bar(t,c,-u,u,-v,v,f);
      t.finish(api,x,y,z,tilt);
      return;
    }
    bar(t,spine,-side,side,-v,v,f);
    for(const s of [-1,1]){
      const a=u*s,b=side*s,e=f-lip;
      const quad=(C,A,B,P,Q)=>s===1?t.face(C,A,B,P,Q):t.face(C,B,A,Q,P);
      quad(c,[b,-v,f],[a,-v,e],[a,v,e],[b,v,f]);
      quad(c,[a,-v,e],[a,-v,-f],[a,v,-f],[a,v,e]);
      const top=v*s;
      quad(c,[-u,top,e],[u,top,e],[u,top,-f],[-u,top,-f]);
      quad(c,[-side,top,f],[side,top,f],[u,top,e],[-u,top,e]);
      // 纸边略缩入硬壳封面。书页朝向上下，平放时露出内页长边。
      if(!lod||open){
        const q=top+s*.0007,k=u-.0038;
        quad(page,[-k,q,e-.003],[k,q,e-.003],[k,q,-f+.005],[-k,q,-f+.005]);
        if(!lod&&open)for(let i=1;i<=3;i++){
          const l=-k+2*k*i/4,ht=q+.0004*s;
          quad(0xb19974,[l-.0006,ht,e-.003],[l+.0006,ht,e-.003],[l+.0006,ht,-f+.005],[l-.0006,ht,-f+.005]);
        }
      }
    }
    t.face(page,[u,-v,-f],[-u,-v,-f],[-u,v,-f],[u,v,-f]);
    if(lod!==2){
      const index=id%5,theme=id%3;
      if(theme!==1)bar(t,theme?0x602c22:0x23303c,-side,side,v*.11,v*.796,f+.0008);
      bar(details,label,-side,side,-v*.769,-v*.71,f+.0014);
      if(!lod){
        if(theme===0||theme===2)for(const p of [.11,.79])bar(details,label,-side,side,v*p,v*p+.003,f+.0016);
        if(theme!==2)bar(details,label,-side,side,-v*.65,-v*.633,f+.0015);
        if(w>.054||open){
          const size=Math.min(side*1.25,h*.094);
          stamp(details,titles[index],label,size,.571*v,f+.0019);
        }else{
          for(let i=0;i<=index%3;i++)bar(details,label,-side*.6,side*.6,(.58-.115*i)*v,(.61-.115*i)*v,f+.0019);
        }
        if(theme===1||open){
          const g=side*.53;
          details.face(label,[0,-v*.485,f+.0015],[g,-v*.389,f+.0015],
            [0,-v*.293,f+.0015],[-g,-v*.389,f+.0015]);
        }
        if(open){
          const X=u+.0007;
          for(const s of [-1,1]){
            const p=s*(v-.018),k=s*(f-.018);
            details.face(label,[X,p,-f+.017],[X,p+.002,-f+.017],[X,p+.002,f-.017],[X,p,f-.017]);
            details.face(label,[X,-v+.017,k],[X,v-.017,k],[X,v-.017,k+.002],[X,-v+.017,k+.002]);
          }
          details.face(0xb58d52,[X,0,-.042],[X,.049,0],[X,0,.042],[X,-.049,0]);
          details.face(c,[X+.001,0,-.032],[X+.001,.039,0],[X+.001,0,.032],[X+.001,-.039,0]);
        }
      }
    }
    t.finish(api,x,y,z,tilt);
    details.finish(api,x,y,z,tilt,'metal');
  }

  // 碰撞保留原来每层的书本、层板和竖板尺寸。贴花、压条与书挡不另设障碍。
  function shelfContacts(L,D,sign){
    const boxes=[[0,.94,-D/2+.02,L,1.88,.04],
      [-L/2+.025,.94,0,.05,1.88,D],[L/2-.025,.94,0,.05,1.88,D]];
    for(let row=0;row<4;row++){
      const y=.20+row*.42;
      boxes.push([0,y,0,L-.04,.04,D]);
      for(let i=0,x=-L/2+.12;i<27&&x<L/2-.14;i++){
        const w=.055+i%3*.012,h=.26+i%4*.03;
        boxes.push([sign*x,y+.02+h/2,-D*.05,w,h,D*.62]);
        x+=w+.008;
      }
      if(!(row%2))boxes.push([sign*(L/2-.24),y+.10,0,.22,.06,D*.6]);
    }
    boxes.push([0,1.88,0,L+.02,.05,D+.01]);
    return boxes;
  }
  function bookcase(api,L,D,style){
    const {box,lod,part}=api,lip=D/2;
    const n=Math.max(1,Math.round(L)),pitch=(L-.099)/n;
    const wood=[oak,0x6f4636,0x925b3c][style];
    const rail=(x,y,z,w,h,d,c=wood)=>box(c,x,y,z,w,h,d,'wood');
    const edge=(x,y,z,w,h,d,c=brass)=>box(c,x,y,z,w,h,d,'metal');
    // 背板、榫槽侧板、收边与踢脚板。底层依然保留原来的过鼠缝隙。
    rail(0,.937,-lip+.019,L-.065,1.874,.038,inside);
    rail(0,1.88,0,L+.02,.05,D+.01,wood);
    for(const s of [-1,1]){
      const x=s*(L/2-.025);
      rail(x,.928,0,.05,1.856,D);
      if(lod!==2){
        rail(x,.941,lip,.05,1.814,.019,oakLip);
        rail(x+s*.011,.941,lip+.011,.004,1.735,.004,walnut);
        edge(x,.068,lip+.011,.047,.057,.006);
        edge(x,1.814,lip+.011,.047,.06,.006);
        if(!lod)for(const y of [.069,1.816])
          part(RIG.sphG(.007,7,4),0xdab16d,x,y,lip+.016,'metal');
      }
    }
    if(lod!==2){
      rail(0,1.849,.008,L-.086,.022,D,walnut);
      rail(0,1.841,lip+.002,L-.105,.009,.021,oakLip);
      edge(0,1.887,lip+.008,L-.011,.006,.009);
    }
    for(let j=1;j<n;j++){
      const x=(j-n/2)*pitch;
      rail(x,1.035,-.017,.03,1.628,D-.037);
      if(lod<2)rail(x,1.034,lip-.031,.029,1.622,.012,oakLip);
    }
    for(let row=0;row<4;row++){
      const board=.2+row*.42,y=board+.02;
      rail(0,board,0,L-.095,.04,D,wood);
      if(lod!==2){
        rail(0,board,lip+.003,L-.09,.033,.014,oakLip);
        rail(0,board-.021,lip-.002,L-.097,.014,.021,walnut);
        if(!lod)rail(0,board+.007,lip+.011,L-.103,.003,.004,0xca9768);
      }
      for(let j=0;j<n;j++){
        const seed=7*style+j*3+row*5+11;
        const left=-L*.5+.083+j*pitch,right=left+pitch-.066;
        if(right-left<.28)continue;
        const stack=(seed%4===0||seed%7===1)&&pitch>.721;
        const gap=(seed%3===1?.124:.028)+(stack?.282:0);
        const end=right-gap;
        const set=cloth[(seed+style)%3];
        let x=left;
        // 套书连号、短本和线装本混排。最外一本斜靠书挡，厚度和倾角计入占宽。
        for(let i=0;i<16&&x+.042<=end;i++){
          const k=seed+i*29,jitter=k*7%13;
          const same=i<3&&seed%2;
          const w=same?.063:.043+.004*(jitter%8);
          const h=same?.304:.241+((k*13+row)%10)*.011;
          const tilt=end-x<.137&&gap>.1&&seed%3===1?-.216:0;
          const d=D*(same?.631:.533+.037*(jitter%5));
          const width=w*Math.cos(tilt)+h*Math.abs(Math.sin(tilt));
          if(x+width>right-(stack?.261:0))break;
          const base=y+.5*(h*Math.cos(tilt)+w*Math.abs(Math.sin(tilt)));
          volume(api,x+.5*width,base,.018+.003*(jitter%5),w,h,d,
            same?set[0]:set[(i+Math.floor(i/4)+seed)%8],same?seed:k,tilt);
          x+=width+.003+(i===3?.009:0);
        }
        if(stack){
          let page=y;
          for(let i=0;i<2+seed%3;i++){
            const h=.031+.007*((seed+i)%3),w=.251-i*.014;
            volume(api,right-.127,page+h*.5,.017+i%2*.024,h,w,.192,set[(i+4)%8],seed+i,half,true);
            page+=h;
          }
        }else if(x+.03<right&&lod<2){
          edge(x+.005,y+.006,-.01,.041,.012,.165,steel);
          edge(x+.013,y+.089,-.022,.013,.166,.143,steel);
          if(!lod)edge(x+.013,y+.176,-.019,.019,.011,.15,brass);
        }
        if(!lod&&j===(row+style)%n){
          const x=(left+right)/2;
          edge(x,board,lip+.015,.103,.028,.006,brass);
          rail(x,board,lip+.019,.082,.017,.003,paper);
          for(let k=0;k<=row;k++)rail(x+(k-row/2)*.008,board,lip+.021,.0028,.01,.001,walnut);
        }
      }
    }
  }
  function shelf(L,D,style=0,sign=1){
    const key='shelf:'+L+':'+D+':'+style;
    const src=shared('writingShelf',key,api=>bookcase(api,L,D,style),L>=2?1.84:1.36);
    if(!src.boxes.length){
      src.geometry.userData.shelf=[L,D];
      src.boxes=shelfContacts(L,D,1);
    }
    if(sign<0)return {...src,boxes:shelfContacts(L,D,-1)};
    return src;
  }
  function selection(mesh,o){
    const [L,D]=mesh.geometry.userData.shelf;
    const style=((o.x*19+o.y*23+(o.seed||0))>>>0)%3;
    return style?shelf(L,D,style):mesh;
  }
  function book(c,id){
    return shared('boundVolume','book:'+c+':'+id,api=>volume(api,0,.02,0,.04,.28,.21,c,id,half,true),
      .38,[[0,.02,0,.28,.04,.21]]);
  }
  // 黑胶正反面共用同心压纹、彩标和穿孔，旋转轴沿局部 Z，电唱机水平放置。
  function vinyl(api,x,y,z,r,t,c,flat=false,flying=false){
    const p=paperMesh(),{lod}=api,n=lod===2?14:lod?26:46;
    const hz=t*.5,black=0x151821;
    const rows=lod===2?[.024,.31,1]:lod?[.024,.095,.289,.31,.907,1]:
      [.019,.064,.074,.278,.298,.319,.359,.442,.456,.565,.577,.699,.706,.833,.841,.946,.966,1];
    const tint=lod===2?[c,black]:lod?[paper,c,brass,black,0x262c38]:
      [black,paper,c,0xf4d18e,c,black,0x242535,0x393548,0x151821,0x383846,
        0x232133,0x413c4a,0x151b27,0x3d3d4a,0x181924,0x404054,black];
    for(let i=0;i<n;i++){
      const a=PI*2*i/n,b=PI*2*(i+1)/n;
      const ax=r*Math.cos(a),ay=r*Math.sin(a),bx=r*Math.cos(b),by=r*Math.sin(b);
      const A=(k,Z=hz)=>[ax*k,ay*k,Z],B=(k,Z=hz)=>[bx*k,by*k,Z];
      p.face(black,A(1,-hz),B(1,-hz),B(1),A(1));
      if(flying||!lod)p.face(black,A(rows[0]),B(rows[0]),B(rows[0],-hz),A(rows[0],-hz));
      for(let j=1;j<rows.length;j++){
        const u=rows[j-1],v=rows[j];
        const glint=!lod&&u>.319&&Math.abs(Math.sin(a+.68))<.246;
        const col=glint?RIG.shadeHex(tint[j-1],1.8):tint[j-1];
        p.face(col,A(u),A(v),B(v),B(u));
      }
      if(flying||!flat){
        p.face(c,A(rows[0],-hz),B(rows[0],-hz),B(.31,-hz),A(.31,-hz));
        p.face(black,A(.31,-hz),B(.31,-hz),B(1,-hz),A(1,-hz));
      }
    }
    if(!lod){
      for(const y of [-.16,-.201,.173])p.line(0xe9d4a1,-r*.108,r*y,r*.108,r*y,.003,hz+.0008);
      p.face(0xf6e4be,[-.036*r,.103*r,hz+.0008],[0,.068*r,hz+.0008],
        [.036*r,.103*r,hz+.0008],[0,.144*r,hz+.0008]);
    }
    p.finish(api,x,y,z,0,'gloss',0,flat?-half:0);
  }
  function disc(tint=0xc96a46){
    return shared('vinyl:loose','loose45:'+tint,api=>vinyl(api,0,0,0,.174,.012,tint,true,true),.57);
  }
  // 断口按木纹方向错开，端面露出浅色芯材。碎木、抽屉面与散落索引卡均平放在 XZ 面。
  function brokenLeaf(api,name,paint){
    const {box,lod}=api,t=paperMesh(),panel=name==='panel',card=name==='card';
    const a=panel?.155:card?.073:.095,h=panel?.074:card?.046:.029;
    const d=panel?.012:card?.0013:.007;
    const face=panel?RIG.shadeHex(paint,.75):card?0xf2ddb1:oakLip;
    const cut=card?0xb88f63:0xd9ac73;
    const foot=panel?walnut:card?paper:oak;
    const rows=card?[[-1,.9],[-1,1],[-1,1],[-.9,1]]:
      panel?[[-1,.58],[-1,.99],[-1,.72],[-1,.91],[-1,.64],[-1,.68]]:
      [[-.72,.37],[-.95,.96],[-.67,.59],[-1,1],[-.54,.41],[-.42,.59]];
    const point=(i,j,side)=>{
      const offset=card&&i===rows.length-1?.006:0;
      return [rows[i][j]*a,h*(i*2/(rows.length-1)-1),side*d+offset];
    };
    for(let i=1;i<rows.length;i++){
      for(const s of [-1,1]){
        const j=s===1?0:1;
        const c=s<0?foot:!card&&!panel&&i%2?0xa1673e:face;
        t.face(c,point(i-1,j,s),point(i-1,1-j,s),point(i,1-j,s),point(i,j,s));
        t.face(panel&&s<0?oak:cut,point(i-1,1-j,s),point(i-1,1-j,-s),
          point(i,1-j,-s),point(i,1-j,s));
      }
    }
    const end=rows.length-1;
    t.face(foot,point(0,0,-1),point(0,1,-1),point(0,1,1),point(0,0,1));
    t.face(cut,point(end,0,1),point(end,1,1),point(end,1,-1),point(end,0,-1));
    if(lod<2){
      if(card){
        t.line(0x984739,-.062,.014,.065,.014,.004,d+.00045);
        for(let j=0;j<3;j++)t.line(0x716658,-.05,-.012*j,.046-j*.013,-.012*j,.002,d+.00045);
      }else if(panel){
        for(const s of [-1,1])t.line(oak,-.139,s*.058,.084,s*.058,.008,d+.0007);
      }else{
        t.line(oak,-.049,-.011,.047,-.008,.003,d+.0005);
        t.line(0xd9a670,-.044,.012,.036,.01,.002,d+.0005);
      }
    }
    t.finish(api,0,0,0,0,card?'cloth':'wood',0,-half);
    if(!panel)return;
    for(const sign of [-1,1])box(brass,sign*.073,.026,-.026,.019,.029,.019,'metal');
    box(0xd3a160,0,.043,-.026,.167,.014,.016,'metal');
    if(lod===2)return;
    box(brass,0,.017,.023,.112,.009,.039,'metal');
    box(paper,0,.022,.023,.098,.003,.028,'cloth');
    for(const i of [-1,0,1])box(walnut,.024*i,.024,.023,.012,.0015,.003,'wood');
  }
  function loose(name,tint,key,slot){
    if(name==='disc')return disc(tint);
    if(name==='red'||name==='blue'){
      // 四本书仍用所在槽位的布面、烫印与题签，离架时不会骤然换色。
      return book(cloth[key==='books'?0:1][slot],slot+1);
    }
    const color=name==='panel'?tint:oak;
    return shared('wreck:bound-'+name,'loose:'+name+':'+color,
      api=>brokenLeaf(api,name,color),name==='panel'?.45:.27);
  }
  function fixtureContacts({model,key}){
    const b=[[0,.08,0,.72,.12,.61],[0,.44,0,.68,.64,.56],[0,.44,.285,.61,.52,.04],[0,.8,0,.8,.075,.69]];
    if(model==='turntable'){
      if(key==='record'){
        b.push([0,.867,0,.294,.052,.294,'disc'],[0,1.055,0,.05,.35,.05,'disc']);
      }else{
        b.push([0,.9,0,.71,.11,.54],[-.07,.973,0,.462,.027,.462,'disc'],[-.07,.98,0,.16,.035,.16,'disc'],
          [.28,.988,.16,.078,.065,.078,'disc']);
        for(const x of [-.14,.14])b.push([x,.39,.32,.21,.21,.038]);
      }
    }else{
      for(let i=0;i<7;i++){
        b.push([(i-3)*.094,1+i%3*.02,0,.081,.32+i%3*.04,.32],
          [(i-3)*.094,1,.163,.05,.032,.012]);
      }
      if(model==='records')b.push([0,1.16,.208,.404,.404,.036],[0,1.16,.212,.13,.13,.04]);
    }
    return b;
  }
  // 薄唱片套用两层硬纸封套夹住黑胶。开口和抽拉缺口朝上，前翻的套封能看到封面。
  function sleeve(api,x,y,h,c,index){
    const {lod,box}=api,side=index%2?1:-1;
    const edge=RIG.shadeHex(c,.63),gold=0xeec887;
    if(lod===2){
      box(c,x,y+h*.5,0,.076,h,.303,'cloth');
      return;
    }
    const skin=paperMesh(),a=.15,b=.010,u=h/2;
    // 封套上缘冲出半月，露出内侧的压片。
    const notch=[[-a,u-.014],[-a+.019,u],[-.04,u],[-.027,u-.017],[0,u-.024],[.027,u-.017],[.04,u],[a-.016,u],[a,u-.014]];
    for(const s of [-1,1]){
      const wall=(p,q,r,t)=>skin.face(c,p,s>0?q:t,r,s>0?t:q);
      for(let i=1;i<notch.length;i++){
        const [z0,h0]=notch[i-1],[z1,h1]=notch[i],k=b*s;
        wall([k,-u,z0],[k,h0,z0],[k,h1,z1],[k,-u,z1]);
        if(!lod){
          const j=k*.62;
          skin.face(gold,[j,h0,z0],[j,h1,z1],[k,h1,z1],[k,h0,z0]);
        }
      }
      const label=.086*s;
      skin.face(edge,[-b*s,-u,s*a],[b*s,-u,s*a],[b*s,u-.014,s*a],[-b*s,u-.014,s*a]);
      if(!lod&&s>0)for(let j=0;j<2;j++){
        const t=label-.021*j;
        skin.face(gold,[-b,t,a+.001],[b,t,a+.001],[b,t+.006,a+.001],[-b,t+.006,a+.001]);
      }
    }
    skin.face(ink,[-.006,u-.023,-.09],[-.006,u-.023,.09],[.006,u-.023,.09],[.006,u-.023,-.09]);
    skin.face(edge,[-.003,u-.023,-.039],[-.003,u-.023,.039],[-.003,u-.009,.037],[-.003,u-.009,-.038]);
    skin.face(ink,[.003,u-.023,-.039],[.003,u-.009,-.038],[.003,u-.009,.037],[.003,u-.023,.039]);
    // 两端的牒套外翻角度与包络组成硬限，不能插入木挡板或相邻唱片。
    const angle=(index-10)*.009;
    skin.finish(api,x,y+u+.01*Math.abs(angle),-.006+side*.003,-angle,'cloth');
  }
  function musicCupboard(api,{model,key,tint}){
    const {box,rod,lod,part}=api,album=model==='records',console=model==='turntable';
    const rim=console?ink:oak;
    const timber=(x,y,z,w,h,d,col=rim)=>box(col,x,y,z,w,h,d,'wood');
    const metal=(x,y,z,w,h,d,col)=>box(col,x,y,z,w,h,d,'metal');
    // 缩进踢脚线。柜体外角、分层压边、框门和嵌板随整个柜子的 pivot 翻倒。
    timber(0,.064,0,.72,.128,.61,ink);
    timber(0,.44,-.013,.68,.64,.538);
    timber(0,.8,0,.8,.075,.69,0xdbbe94);
    timber(0,.75,0,.714,.036,.587,walnut);
    timber(0,.442,.26,.636,.541,.034,inside);
    const paint=RIG.shadeHex(tint,.75);
    const panels=key==='catalog'?3:console&&key==='listen'?1:2;
    for(let i=0;i<panels;i++){
      const h=.52/panels,y=.18+(i+.5)*h;
      timber(0,y,.289,.608,h-.012,.029,i%2?RIG.shadeHex(paint,.879):paint);
      if(lod===2)continue;
      timber(0,y,.305,.531,h-.071,.006,RIG.shadeHex(paint,.78));
      if(!console||key==='record'){
        for(const s of [-1,1])metal(.073*s,y+.16*h,.315,.019,.019,.026,brass);
        metal(0,y+.16*h,.331,.167,.016,.014,0xd3a160);
        metal(0,y-.133*h,.312,.112,.039,.009,brass);
        timber(0,y-.133*h,.318,.098,.028,.003,paper);
        if(!lod){
          for(let j=0;j<3;j++)timber((j-1)*.024,y-.136*h,.32,.011+.005*j,.005,.002,walnut);
          for(const s of [-1,1])timber(0,y+s*(h/2-.027),.308,.542,.008,.005,RIG.shadeHex(tint,.91));
        }
      }
    }
    if(lod!==2){
      metal(0,.783,.345,.763,.012,.006,brass);
      timber(0,.843,0,.714,.012,.473,walnut);
      for(const s of [-1,1]){
        timber(.321*s,.442,.276,.035,.631,.049,oakLip);
        metal(.324*s,.739,.302,.043,.043,.005,brass);
        metal(.314*s,.065,.307,.032,.082,.007,brass);
        timber(.341*s,.439,-.005,.006,.481,.431,walnut);
        timber(.345*s,.439,-.005,.004,.456,.406,oak);
      }
    }
    if(console){
      const cyl=(r,h,x,y,z,col,kind='metal')=>part(RIG.cylG(r,r,h,lod?12:25),col,x,y,z,kind);
      if(key==='record'){
        cyl(.147,.051,0,.867,0,ink);
        cyl(.023,.344,0,1.055,0,steel);
        part(FORM3.loft('y',[[-.1,.063,.057],[-.055,.088,.072],[.06,.086,.069],[.107,.065,.048]],lod?8:15,.69),
          0xaba295,0,1.257,0,'metal');
        if(!lod)for(let i=-3;i<4;i++)metal(0,1.262+i*.019,.069,.128,.009,.004,ink);
        metal(0,1.26,.074,.017,.161,.009,brass);
        return;
      }
      timber(0,.902,0,.71,.11,.54,walnut);
      cyl(.232,.026,-.07,.972,0,ink);
      vinyl(api,-.07,.991,0,.219,.012,0xc35e4c,true);
      cyl(.007,.022,-.07,1,0,steel);
      for(const s of [-1,1]){
        part(RIG.cylG(.104,.107,.04,lod?12:22),ink,s*.14,.393,.319,'rubber',half);
        if(lod===2)continue;
        part(RIG.cylG(.076,.091,.011,lod?12:22),0x35424a,s*.14,.393,.341,'cloth',half);
        part(RIG.cylG(.042,.049,.023,lod?12:22),brass,s*.14,.393,.346,'metal',half);
      }
      cyl(.051,.06,.253,.992,-.139,steel);
      cyl(.039,.026,.253,1.03,-.139,ink);
      cyl(.039,.058,.28,.985,.16,brass);
      rod(steel,.01,[.253,1.044,-.139],[.156,1.03,.127]);
      rod(steel,.01,[.156,1.03,.127],[.073,1.023,.141]);
      metal(.068,1.018,.139,.056,.027,.031,ink);
      if(!lod){
        metal(.054,1.004,.139,.018,.013,.018,tint);
        for(let i=0;i<3;i++)metal(.211+i*.045,.907,.274,.026,.019,.009,i===1?brass:ink);
      }
      return;
    }
    // 各板块分别装书，也用于目录卡立夹。唱片内袋成组插进翻找箱。
    const colors=cloth[album?2:key==='catalog'?1:0];
    const bottom=lod===2?.8375:.849;
    for(let i=0;i<7;i++){
      const h=.311+i%3*.038,u=(i-3)*.094;
      if(!album){
        volume(api,u,bottom+h/2,0,.077,h,.302,colors[i],i+1,0,i===6);
      }else{
        const count=lod===2?1:3;
        for(let j=0;j<count;j++){
          const hh=h-j*.014;
          sleeve(api,u+(j-(count-1)*.5)*.028,bottom,hh,colors[(i+j)%8],i*3+j);
        }
      }
    }
    if(lod!==2){
      timber(0,.877,.188,.707,.055,.021,oak);
      for(const s of [-1,1]){
        timber(s*.343,.947,.01,.025,.211,.367,s<0?oak:oakLip);
        metal(s*.341,1.053,.01,.034,.01,.378,brass);
      }
      metal(0,.895,.201,.712,.009,.009,brass);
    }
    if(!album)return;
    // 两张向前陈列的独立套封。套口露出内衬和弧形唱片边，留出唱片托的进深。
    if(lod!==2)for(const s of [-1,1]){
      const skin=paperMesh(),a=.146,h=.151,z=.163,col=s<0?0x20465a:0xb85937,trim=s<0?0x97caba:0xf5c980;
      const points=[[-a,h-.013],[-a+.016,h],[-.037,h],[-.026,h-.015],[0,h-.022],[.026,h-.015],
        [.037,h],[a-.013,h],[a,h-.018]];
      for(let i=1;i<points.length;i++){
        const [a,p]=points[i-1],[b,q]=points[i];
        skin.face(col,[a,-h,z],[b,-h,z],[b,q,z],[a,p,z]);
        skin.face(paper,[a,p,z],[b,q,z],[b,q,z-.008],[a,p,z-.008]);
      }
      skin.face(ink,[-.051,h-.023,z-.002],[.051,h-.023,z-.002],[.049,h-.009,z-.002],[-.049,h-.009,z-.002]);
      for(let j=0;j<6;j++){
        const y=-h+.043+j*.021;
        skin.face(j%2?trim:paper,[-a+.008,y,z+.001],[a-.008,y+.079,z+.001],
          [a-.008,y+.091,z+.001],[-a+.008,y+.012,z+.001]);
      }
      for(let i=0;i<3;i++)skin.line(paper,-.129,h-.03-i*.014,-.055,h-.03-i*.014,.006,z+.001);
      skin.finish(api,s*.158,bottom+h+.012,0,-s*.058,'cloth');
      box(col,s*.158,bottom+.014,.159,.271,.028,.009,'cloth');
    }
    // 黑胶下边缘搁在两枚软衬 U 形卡座中，背靠陈列架。正反面都有标签。
    for(const s of [-1,1]){
      const x=.078*s;
      metal(x,.911,.211,.018,.131,.023,steel);
      metal(x,.966,.211,.033,.013,.074,ink);
      metal(x,.977,.239,.033,.032,.01,brass);
    }
    timber(0,.885,.21,.244,.052,.076,walnut);
    vinyl(api,0,1.16,.213,.202,.015,tint);
  }
  function cabinet(v){
    return shared('musicCabinet','cabinet:'+v.key,api=>musicCupboard(api,v),1,fixtureContacts(v));
  }
  return {shelf,selection,book,cabinet,disc,loose};
})();
