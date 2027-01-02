// 在车壳末端截面上开孔。所有局部尺寸以车宽为单位，孔壁、灯腔和外板共用同一条轮廓。
function vehicleFascia({kind,body,trim,lights,tail,paint,black,L,W,lightY,truck,van,pickup,taxi,detail},
  sign,outline,depth){
  const front=sign>0,classic=kind==='classic',compact=kind==='compact',sport=kind==='fastback';
  const jeep=kind==='offroad',utility=truck||pickup||jeep,round=classic||jeep||compact||kind==='camper';
  const bus=kind==='bus',dark='#101720',nickel='#b2c3cd',led='#ecf6ff';
  const holes=[],height=lightY/W,step=detail?.049:.103;
  const at=(x,y,d=0)=>[x*W,y*W,sign*(.496*L-W*(depth(x,y)+d))];
  const point=([x,y])=>new THREE.Vector2(x,y);
  const mesh=(set,c,position,index,finish)=>{
    const g=MeshKit.geometry({position,index});
    g.computeVertexNormals();
    RIG.addPart(set,g,c);
    if(finish)set.at(-1).finish=finish;
  };
  // 长边按车头的横向弧度分段，避免大三角形削平灯眉和引擎盖前缘。
  function patch(set,c,outer,d,cutouts=[],finish){
    const faces=THREE.ShapeUtils.triangulateShape(outer.map(point),cutouts.map(loop=>loop.map(point)));
    const points=outer.concat(...cutouts),p=points.flatMap(([x,y])=>at(x,y,d)),ix=[];
    const mids=new Map(),boundary=new Set();
    const pair=(a,b)=>Math.min(a,b)*65536+Math.max(a,b);
    if(cutouts.length)for(let i=0;i<outer.length;i++)boundary.add(pair(i,(i+1)%outer.length));
    function split(a,b,c){
      const dx=(i,j)=>Math.max(Math.abs(p[i*3]-p[j*3]),.86*Math.abs(p[i*3+1]-p[j*3+1]));
      const ab=dx(a,b),bc=dx(b,c),ca=dx(c,a);
      if(Math.max(ab,bc,ca)<step*W){
        if(front)ix.push(a,b,c);else ix.push(c,b,a);
        return;
      }
      if(bc>ab&&bc>=ca)[a,b,c]=[b,c,a];
      else if(ca>ab&&ca>bc)[a,b,c]=[c,a,b];
      const id=pair(a,b);
      let mid=mids.get(id);
      if(mid==null){
        mid=p.length/3;
        const x=(p[a*3]+p[b*3])/(2*W),y=(p[a*3+1]+p[b*3+1])/(2*W);
        p.push(...at(x,y,d));
        if(boundary.has(id)){
          p[3*mid+2]=(p[3*a+2]+p[3*b+2])*.5;
          boundary.add(pair(a,mid));boundary.add(pair(mid,b));
        }
        mids.set(id,mid);
      }
      split(a,mid,c);split(mid,b,c);
    }
    for(const f of faces)split(...f);
    mesh(set,c,p,ix,finish);
    // 三角剖分跨越开孔后容易出现细长三角形，用相同的曲面导数连接高光。
    const n=set.at(-1).g.attributes.normal;
    for(let i=0;i<n.count;i++){
      const x=p[i*3]/W,y=p[i*3+1]/W;
      const dx=(depth(x+.001,y)-depth(x-.001,y))*500,dy=(depth(x,y+.001)-depth(x,y-.001))*500;
      const inv=1/Math.hypot(dx,dy,1);
      n.setXYZ(i,dx*inv,dy*inv,sign*inv);
    }
  }
  function strip(set,c,a,b,da,db){
    const p=[],ix=[];
    for(let i=0;i<a.length;i++){
      p.push(...at(...a[i],da),...at(...b[i],db));
      const j=i*2,k=(j+2)%(2*a.length);
      ix.push(j,k,j+1,k,k+1,j+1);
    }
    if(!front)ix.reverse();
    mesh(set,c,p,ix);
  }
  function ellipse(x,y,w,h,n=detail?24:12){
    return Array.from({length:n},(_,i)=>{
      const a=i*2*Math.PI/n;
      return [x+w*Math.cos(a),y+h*Math.sin(a)];
    });
  }
  function soften(path,t=.17){
    const out=[];
    for(let i=0;i<path.length;i++){
      const [x,y]=path[i],a=path[(i+path.length-1)%path.length],b=path[(i+1)%path.length];
      for(const f of detail?[0,.5,1]:[0,1]){
        out.push([x+t*((a[0]-x)*(1-f)**2+(b[0]-x)*f*f),y+t*((a[1]-y)*(1-f)**2+(b[1]-y)*f*f)]);
      }
    }
    return out;
  }
  const rect=(x,y,w,h)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]];
  const panel=(set,c,x,y,w,h,d)=>patch(set,c,rect(x,y,w,h),d);
  function recess(loop,wall,back,d,scale=.9,finish){
    // 内外圈同序缝合。只在外板做切口，内底面沿法线方向向里退让。
    if(THREE.ShapeUtils.isClockWise(loop.map(point)))loop.reverse();
    const edge=[];
    for(let i=0;i<loop.length;i++){
      const [x,y]=loop[i],[u,v]=loop[(i+1)%loop.length],n=Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))/step)||1;
      for(let j=0;j<n;j++)edge.push([x+(u-x)*j/n,y+(v-y)*j/n]);
    }
    const cx=loop.reduce((sum,p)=>sum+p[0],0)/loop.length,cy=loop.reduce((sum,p)=>sum+p[1],0)/loop.length;
    const shrink=k=>edge.map(([x,y])=>[cx+(x-cx)*k,cy+(y-cy)*k]);
    const inner=shrink(scale),bezel=shrink(1-(1-scale)*.33);
    holes.push(edge);
    if(detail){
      strip(wall===paint?body:trim,wall,edge,bezel,0,.005);
      strip(trim,black,bezel,inner,.005,d);
    }else strip(trim,wall,edge,inner,0,d);
    patch(trim,back,inner,d,[],finish);
  }
  const optic=(x,y,r,lit,tint)=>{
    const oval=(k)=>ellipse(x,y,r*k,r*k,detail?16:10);
    if(detail){
      strip(trim,nickel,oval(1),oval(.83),.01,.006);
      strip(trim,'#405469',oval(.83),oval(.71),.006,.009);
    }
    patch(lit,tint,oval(detail?.69:.8),.008);
  };
  const slats=(y,w,h,n,vertical=false)=>{
    if(!detail)return;
    for(let i=0;i<n;i++){
      const f=(i+.5)/n-.5;
      panel(trim,vertical?'#56616b':'#394652',vertical?w*f:0,y+(vertical?0:h*f),
        vertical?.007:w,vertical?h:.005,.021);
    }
  };
  // 溜背轿车有独立的横向灯桥、分段矩阵灯和两侧导流槽。尾部回折到同一条腰线。
  if(sport&&front){
    const half=[[0,.326],[.139,.324],[.226,.302],[.342,.308],[.396,.328],[.418,.367],
      [.361,.369],[.244,.361],[.121,.347],[0,.348]];
    const twin=path=>path.concat(path.slice(1,-1).reverse().map(([x,y])=>[-x,y]));
    recess(soften(twin(half),.21),'#273643','#0e1d2e',.018,.951,SURFACE3.codes.glass);
    patch(lights,'#b8efff',twin([[0,.333],[.121,.332],[.245,.347],[.365,.355],[.398,.354],
      [.403,.362],[.361,.364],[.247,.355],[.121,.341],[0,.342]]),.004);
    for(const side of [-1,1]){
      const mirror=path=>path.map(([x,y])=>[x*side,y]);
      for(let i=0;i<3;i++){
        const x=.218+i*.043,y=.317+i*.0026;
        patch(trim,nickel,mirror([[x,y],[x+.032,y],[x+.039,y+.021],[x+.009,y+.02]]),.011);
        patch(lights,led,mirror([[x+.005,y+.003],[x+.028,y+.003],[x+.033,y+.016],[x+.011,y+.016]]),.008);
      }
      patch(lights,'#ff992a',mirror([[.351,.323],[.387,.337],[.395,.347],[.354,.334]]),.005);
      recess(soften(mirror([[.302,.156],[.366,.168],[.403,.225],[.399,.296],[.374,.285],[.355,.222]]),.22),
        paint,dark,.026,.8);
      patch(trim,'#425466',mirror([[.341,.185],[.377,.237],[.393,.278],[.388,.227],[.362,.185]]),.016);
    }
    recess(soften(twin([[0,.15],[.265,.151],[.321,.18],[.238,.247],[.199,.256],[0,.252]]),.23),
      '#1e2b34','#0f141c',.036,.893);
    for(let i=0;i<(detail?4:2);i++)panel(trim,'#364451',0,.17+i*.021,.508-.022*i,.005,.023);
    if(detail)for(let i=-8;i<=8;i++)panel(trim,'#23313f',i*.025,.199,.0035,.077,.028);
    patch(trim,'#151f29',twin([[0,.126],[.294,.13],[.4,.148],[.386,.16],[.283,.143],[0,.139]]),-.004);
    patch(trim,nickel,[[0,.31],[.028,.322],[0,.317],[-.028,.322]],-.002);
  }else if(front&&kind==='patrol'){
    // 巡逻车的盾形中网与双透镜共用眉线。下格栅给实际编号牌留出平面。
    recess(soften([[-.194,.436],[-.167,.348],[-.118,.326],[.118,.326],[.167,.348],[.194,.436]],.16),
      '#8297aa',dark,.032,.91);
    slats(.386,.299,.073,5);
    for(const s of [-1,1]){
      const side=points=>points.map(([x,y])=>[s*x,y]);
      recess(soften(side([[.199,.433],[.209,.365],[.311,.358],[.389,.379],[.413,.434],[.358,.44]]),.19),
        '#28394a','#101d2a',.023,.876,SURFACE3.codes.glass);
      for(const x of [.246,.308])optic(s*x,.394,.023,lights,led);
      patch(lights,'#dbf5ff',side([[.212,.417],[.347,.424],[.391,.419],[.397,.428],[.352,.434],[.211,.427]]),.005);
      patch(lights,'#f59d39',side([[.357,.38],[.381,.387],[.396,.413],[.374,.407]]),.006);
      panel(trim,s<0?'#be272a':'#1264a5',s*.113,.386,.052,.016,.009);
      recess(soften(side([[.274,.179],[.392,.192],[.409,.29],[.329,.28],[.296,.252]]),.21),
        black,'#14202c',.027,.809);
      panel(lights,'#e5f5ff',s*.346,.227,.061,.012,.009);
    }
    const shield=[[0,-.034],[.023,-.014],[.028,.019],[0,.028],[-.028,.019],[-.023,-.014]];
    for(const [k,c,d] of [[1,'#e2b051',.001],[.73,'#173658',-.002],[.38,'#ffcb68',-.004]])
      patch(trim,c,shield.map(([x,y])=>[x*k,.385+y*k]),d);
    recess(soften([[-.25,.171],[.25,.171],[.197,.273],[-.197,.273]],.23),black,dark,.035,.88);
    slats(.22,.364,.068,4);
    panel(trim,'#212b37',0,.23,.243,.072,.002);
    patch(trim,'#1a344b',soften([[-.396,.139],[.396,.139],[.402,.173],[.271,.157],[-.271,.157],[-.402,.173]],.1),-.004);
  }else if(front&&(truck||bus)){
    // 工程车上置防护网和竖向灯组；公路车保留横贯散热器；公交前围延续上部黑色窗带。
    const site=kind==='tipper'||kind==='concreteMixer'||kind==='refuse';
    const fire=kind==='fireTruck';
    const w=site?.242:bus?.198:.268,lo=bus?.483:site?.324:.306,hi=bus?.619:.55;
    const grid=[[-w*.8,lo],[w*.8,lo],[w,lo+.045],[w,hi],[-w,hi],[-w,lo+.045]];
    recess(soften(grid,.157),fire?nickel:black,'#111a23',.039,.905);
    if(detail){
      const rows=site?6:bus?3:4;
      for(let i=0;i<rows;i++){
        const y=lo+.031+(hi-lo-.062)*i/(rows-1);
        const span=(i?1.79:1.46)*w;
        panel(trim,site?'#46545c':fire?'#bac6ca':'#61727f',0,y,span,site?.011:.018,.016);
        panel(trim,'#243342',0,y-.007,span,.005,.019);
      }
      if(site)for(let i=-3;i<=3;i++)panel(trim,'#303c42',i*.05,(lo+hi)/2,.014,hi-lo-.043,.027);
      panel(trim,'#99a9ac',0,hi-.06,.094,.027,.008);
    }
    for(const side of [-1,1]){
      const mirror=loop=>loop.map(([x,y])=>[side*x,y]);
      const cluster=site?[[.28,.344],[.386,.334],[.399,.516],[.287,.522]]:
        bus?[[.22,.48],[.39,.452],[.406,.561],[.33,.596],[.215,.562]]:
        [[.277,.362],[.385,.35],[.409,.411],[.403,.506],[.292,.476]];
      recess(soften(mirror(cluster),.18),black,'#182534',.021,.874,SURFACE3.codes.glass);
      const bulbs=site?[[.333,.396],[.333,.463]]:bus?[[.268,.521],[.342,.51]]:[[.313,.418],[.364,.41]];
      for(const [x,y] of bulbs)optic(side*x,y,site?.03:.024,lights,led);
      if(site){
        panel(lights,'#ff9e26',side*.375,.426,.009,.116,.008);
      }else{
        patch(lights,led,mirror(bus?[[.237,.544],[.335,.566],[.392,.54],[.39,.551],[.335,.579],[.237,.555]]:
          [[.299,.447],[.381,.463],[.385,.422],[.395,.463],[.394,.483],[.301,.459]]),.004);
        panel(lights,'#ffa32e',side*.355,bus?.474:.378,.046,.011,.007);
      }
      if(bus)continue;
      recess(soften(mirror([[.276,.175],[.39,.176],[.397,.269],[.284,.255]])),black,'#202b34',.03,.862);
      panel(lights,'#fff4d3',side*.337,.213,.07,.024,.011);
      if(detail)panel(trim,nickel,side*.337,.235,.076,.007,.013);
    }
    if(!bus){
      recess(soften([[-.224,.167],[.224,.167],[.244,.258],[-.244,.258]]),black,dark,.039,.843);
      slats(.215,.382,.055,3);
      panel(trim,'#dacaa0',0,.211,.176,.039,.007);
      // 灯组与拖车口之间做一道连续的弧形防撞梁，四角随前围向内卷。
      patch(trim,fire?nickel:site?'#283340':'#52616b',soften([[-.42,.269],[-.24,.27],[-.197,.277],
        [.197,.277],[.24,.27],[.42,.269],[.419,.314],[.234,.309],[.195,.296],[-.195,.296],
        [-.234,.309],[-.419,.314]],.132),-.003);
    }
  }else if(front){
    for(const s of [-1,1]){
      const mirror=path=>path.map(([x,y])=>[s*x,y]);
      if(round){
        const r=classic?.073:compact?.062:.066,x=s*(jeep?.323:classic?.312:.3);
        recess(ellipse(x,height,r,r),jeep?black:nickel,dark,.025,.79,SURFACE3.codes.glass);
        optic(x,height,r*.71,lights,classic?'#ffdfae':led);
        if(detail)patch(lights,'#ffa442',ellipse(x,height-r*.73,r*.31,.005),.003);
      }else{
        const broad=utility||van;
        const h=broad?.053:.04,y=height;
        const shape=profile=>mirror(profile.map(([x,t])=>[x,y+t*h]));
        const contour=broad?[[.226,-.86],[.394,-1],[.411,.83],[.361,.98],[.222,.75]]:
          [[.161,.04],[.207,-.77],[.314,-.93],[.377,-.27],[.412,.973],[.334,1.04],[.218,.6]];
        recess(soften(shape(contour),.19),'#29343e','#172330',.021,.875,SURFACE3.codes.glass);
        for(const x of broad?[.274,.344]:[.247,.308]){
          optic(s*x,y-(broad?.13:.085)*h,broad?.025:.016,lights,led);
        }
        // 灯带与转向片嵌在灯腔内，与外侧翼子板齐平。
        const brow=broad?[[.239,.42],[.39,.5],[.39,.72],[.239,.62]]:
          [[.193,.12],[.31,.48],[.39,.88],[.377,.52],[.309,.23],[.218,-.04]];
        patch(lights,led,shape(brow),.004);
        if(detail)patch(lights,'#f69a29',shape(broad?[[.378,-.62],[.39,-.63],[.39,.25],[.38,.25]]:
          [[.352,-.33],[.372,-.12],[.384,.35],[.364,.11]]),.005);
      }
      {
        const air=utility||van?[[.289,.181],[.389,.181],[.397,.258],[.293,.262]]:
          [[.274,.184],[.387,.18],[.395,.225],[.386,.277],[.337,.272],[.302,.256]];
        recess(soften(mirror(air),.24),paint,dark,.033,.72);
        if(detail){
          patch(trim,'#65717c',mirror([[.307,.207],[.373,.21],[.373,.221],[.312,.218]]),.019);
          panel(lights,'#ffedcd',s*.346,.222,.053,.009,.014);
        }
      }
    }
    if(!compact){
      const w=classic?.195:utility||van?.203:taxi?.128:.15;
      const y=height-(classic?.009:0);
      const h=classic||jeep||pickup?.068:van||taxi?.056:.044;
      recess(soften([[-.84*w,y-h],[.84*w,y-h],[w,y+h],[-w,y+h]],classic?.31:.21),
        jeep||kind==='wagon'?black:nickel,dark,.034,.894);
      slats(y,w*1.51,h*1.47,classic?13:jeep?7:pickup?9:taxi?11:4,classic||jeep||pickup||taxi);
    }
    {
      const span=compact?.204:.237;
      recess(soften([[-span,.175],[span,.175],[span-.043,.283],[.139,.292],[-.139,.292],[-span+.043,.283]],.24),
        paint,'#111922',.038,.866);
      slats(.23,span*1.52,.073,4);
      if(detail){
        for(let i=-5;i<=5;i++)panel(trim,'#2e3840',i*.031,.229,.003,.075,.027);
        panel(trim,'#505963',0,.23,.185,.056,.007);
        panel(trim,'#d4dacf',0,.23,.174,.045,.003);
        patch(trim,nickel,ellipse(0,height,.024,.014,16),-.003);
        patch(trim,'#203747',ellipse(0,height,.018,.01,14),-.005);
      }
    }
  }else{
    const tall=van||jeep||compact||kind==='wagon'||pickup;
    for(const s of [-1,1]){
      const y=sport?.413:height-.014,shape=path=>path.map(([x,h])=>[s*x,y+h]);
      const rim=tall?[[.31,-.092],[.405,-.094],[.405,.062],[.31,.066]]:
        [[.156,.024],[.171,-.022],[.338,-.048],[.405,-.027],[.397,.047],[.288,.052]];
      recess(soften(shape(rim),.22),black,'#640e1d',.018,.875,SURFACE3.codes.glass);
      patch(tail,'#ef2a21',shape(tall?[[.326,.048],[.391,.047],[.391,-.08],[.37,-.08],[.37,.026],[.326,.027]]:
        [[.181,.012],[.29,.038],[.385,.034],[.385,-.012],[.364,-.018],[.362,.015],[.289,.019],[.19,-.003]]),.006);
      if(detail)panel(lights,'#ffe6c0',s*(tall?.346:.312),y-.018,.041,.009,.007);
    }
    if(sport){
      panel(trim,'#3f1421',0,.42,.326,.027,-.001);
      panel(tail,'#e33131',0,.42,.366,.012,-.003);
      patch(trim,'#1b2633',soften([[-.397,.134],[.397,.134],[.342,.202],[.231,.201],
        [.143,.167],[-.143,.167],[-.231,.201],[-.342,.202]]),-.004);
    }
    if(!jeep){
      recess(soften(rect(0,.236,.265,.095)),paint,black,.023,.835);
      if(kind!=='patrol')panel(trim,'#dedaca',0,.235,.184,.044,.01);
    }
  }
  patch(body,paint,outline,0,holes);
  return body.at(-1).g;
}
