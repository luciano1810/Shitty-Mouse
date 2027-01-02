// 专用上装与车身一起烘焙。横向和高度以车宽为单位，纵向以车长为单位。
function fleetFittings({kind,L,W,belt,roof,topBack,topFront,paint,black,steel,body,trim,glass,lights,tail,detail,distant,truck}){
  const {addPart,addSeg,V3,boxG,cylG,torusG}=RIG;
  const box=(parts,c,x,y,z,w,h,d,rx,ry,rz)=>
    addPart(parts,boxG(W*w,W*h,L*d),c,x*W,y*W,z*L,rx,ry,rz);
  const bar=(c,a,b,r)=>{
    const pos=([x,y,z])=>new V3(x*W,y*W,z*L);
    addSeg(trim,pos(a),pos(b),r*W,r*W,c,detail?8:5);
  };
  const disc=(parts,c,x,y,z,r,d)=>addPart(parts,cylG(W*r,W*r,W*d,detail?20:10),c,x*W,y*W,z*L,Math.PI/2);
  const loft=(parts,c,rows,p=.35)=>addPart(parts,FORM3.loft('z',
    rows.map(([z,x,y,r])=>[L*z,W*x,W*r,0,W*y]),distant?8:detail?20:12,p),c);
  const cream='#f7e8bf',slate='#45505a',amber='#ffb636',h=roof/W,b=belt/W;
  const back=topBack/L,front=topFront/L;
  if(truck){
    const quarry=kind==='tipper'||kind==='concreteMixer',rescue=kind==='fireTruck';
    const shade=quarry?black:kind==='refuse'?cream:rescue?'#902620':slate;
    if(!rescue)box(trim,shade,0,h-.037,front+.012,quarry?.813:.798,.054,.053,-.14);
    if(!distant){
      for(const x of [-.2,0,.2])box(lights,amber,x,h-.032,front+.039,.05,.021,.006);
      if(quarry||kind==='refuse'){
        box(trim,black,0,h+.024,.31,.65,.037,.035);
        for(const x of [-.267,.267])addPart(lights,cylG(.037*W,.045*W,.058*W,10),amber,x*W,roof+.069*W,.31*L);
      }
      if(detail&&quarry)for(const s of [-1,1]){
        bar(steel,[s*.393,.582,.148],[s*.393,1.285,.148],.028);
        bar(black,[s*.393,1.28,.148],[s*.393,1.323,.134],.024);
      }
    }
  }
  if(kind==='tipper'){
    // 翻斗两侧上宽下窄，斗内保留凹面和分散的碎石堆。
    box(trim,slate,0,.6,-.174,.805,.152,.588);
    box(body,paint,0,.949,-.45,.902,.623,.033,-.178);
    box(body,paint,0,.948,.105,.902,.746,.035,.059);
    box(body,paint,0,1.306,.133,.94,.058,.093);
    if(detail)for(const y of [.794,1.141])box(body,paint,0,y,y<1?-.456:-.478,.852,.062,.022);
    for(const s of [-1,1]){
      box(body,paint,s*.414,.924,-.17,.051,.67,.561,0,0,-s*.157);
      box(trim,slate,s*.463,1.255,-.178,.061,.048,.591);
      box(body,paint,s*.392,.628,-.167,.083,.101,.562);
      if(!distant)for(let i=0;i<6;i++){
        const z=-.423+.099*i;
        box(body,'#dddbd6',s*.446,.926,z,.052,.636,.019,0,0,-s*.157);
        box(trim,cream,s*.477,.754,z,.015,.039,.031);
      }
      if(detail){
        box(trim,black,s*.344,.734,-.465,.073,.22,.025,-.178);
        bar(steel,[s*.341,.691,-.485],[s*.341,.816,-.479],.022);
        for(const z of [-.42,-.243,-.066])box(trim,amber,s*.496,1.253,z,.014,.022,.049);
      }
    }
    if(!distant){
      box(trim,'#766655',0,.881,-.169,.758,.425,.522);
      const stone=new THREE.IcosahedronGeometry(W*.178,0);
      for(let i=0;i<(detail?15:5);i++){
        const x=(i%3-1)*.211,z=-.366+.094*(i%5);
        addPart(trim,stone,['#877361','#897e74','#64584c','#655d54'][i%4],
          W*x,W*(1.068+.047*Math.sin(i*9)),L*z,.13*i,.55*i,.34*i,1,.81,1.27);
      }
      bar('#314a41',[-.445,1.315,.091],[.445,1.315,.091],.043);
    }
  }else if(kind==='refuse'){
    // 压缩箱与尾部投料斗分件，斜撑和压板按铰点定位。
    loft(body,paint,[[-.341,.39,.938,.35],[-.299,.465,.954,.439],[.086,.465,.954,.439],[.124,.413,.956,.406]],.51);
    loft(trim,'#e3e5d7',[[-.401,.415,.99,.237],[-.341,.485,.992,.41],[-.302,.465,.994,.41]],.42);
    box(trim,black,0,.827,-.406,.807,.468,.034,-.25);
    box(trim,slate,0,.636,-.422,.856,.079,.144);
    box(body,paint,0,.699,-.483,.864,.143,.031);
    for(const s of [-1,1]){
      box(trim,cream,s*.424,.887,-.419,.065,.551,.098,-.318);
      box(trim,cream,s*.464,1.013,-.106,.013,.13,.39);
      if(distant)continue;
      bar(black,[s*.467,1.23,-.344],[s*.467,.915,-.411],.039);
      bar(steel,[s*.467,.926,-.41],[s*.467,.731,-.453],.021);
      for(const z of [-.25,-.17,-.09,-.01,.07])
        box(trim,'#31735b',s*.473,1.013,z,.009,.123,.022,-.54);
      box(lights,amber,s*.383,1.34,-.36,.067,.046,.038);
      if(detail){
        for(const z of [-.257,.052])box(trim,slate,s*.461,.835,z,.034,.385,.016);
        bar(steel,[s*.411,.486,-.478],[s*.411,.486,-.394],.018);
        box(trim,black,s*.34,.475,-.476,.146,.029,.055);
      }
    }
    if(detail)for(let i=-4;i<=4;i++)box(trim,i%2?'#c44130':cream,i*.087,.705,-.5,.081,.108,.006,0,0,-.4);
  }else if(kind==='offroad'){
    // 尾门外挂备胎、越野踏板、车顶框与辅助远光。
    disc(trim,black,0,.585,-.49,.202,.122);
    disc(trim,slate,0,.585,-.515,.124,.034);
    box(trim,black,0,h+.045,-.106,.756,.066,.421);
    for(const s of [-1,1]){
      box(trim,black,s*.482,.152,0,.084,.064,.392);
      if(distant)continue;
      bar(steel,[s*.351,h+.125,-.311],[s*.351,h+.125,.1],.014);
      for(const z of [-.29,-.117,.085])bar(black,[s*.351,h+.038,z],[s*.351,h+.127,z],.014);
      for(const x of [.077,.225]){
        disc(trim,black,s*x,h+.124,.088,.061,.065);
        disc(lights,'#ffe3a3',s*x,h+.124,.104,.044,.012);
      }
      if(detail){
        bar(steel,[s*.484,.18,-.19],[s*.484,.18,.19],.012);
        bar(black,[s*.212,.198,.511],[s*.212,.364,.511],.021);
        for(const z of [-.204,.167])for(const y of [.284,.474])box(trim,black,s*.498,y,z,.023,.036,.037);
      }
    }
    if(detail){
      bar(black,[-.212,.364,.511],[.212,.364,.511],.021);
      disc(trim,steel,0,.585,-.524,.061,.024);
      for(let i=0;i<20;i++){
        const a=i*Math.PI/10;
        box(trim,black,.194*Math.cos(a),.585+.194*Math.sin(a),-.491,.031,.047,.051,0,0,a);
        if(i%4===0)disc(trim,black,.088*Math.cos(a),.585+.088*Math.sin(a),-.522,.02,.012);
      }
    }
  }else if(kind==='camper'){
    // 行车状态的折叠升顶，右侧收卷遮阳篷，尾门爬梯。
    loft(trim,cream,[[-.405,.277,h+.028,.03],[-.361,.374,h+.061,.082],[.177,.375,h+.065,.088],[.268,.307,h+.018,.029]]);
    for(const s of [-1,1]){
      box(trim,cream,s*.488,b-.116,-.043,.013,.08,.727);
      box(trim,cream,s*.411,h-.089,-.155,.027,.113,.491);
      if(distant)continue;
      box(trim,slate,s*.376,h+.045,-.096,.012,.026,.53);
      // 百叶位于后轮拱前方，避开轮胎行程。
      for(let i=0;i<5;i++)box(trim,slate,s*.487,.238+i*.028,-.176,.014,.011,.081);
      if(detail)for(const z of [-.331,-.125])box(trim,cream,s*.43,(h+b)*.5,z,.023,h-b-.086,.016,0,0,s*.082);
    }
    if(!distant){
      bar(cream,[.418,h,-.392],[.418,h,.142],.036);
      for(const x of [.183,.361])bar(steel,[x,.31,-.505],[x,h+.054,-.469],.012);
      for(let i=0;i<7;i++)bar(steel,[.183,.387+i*.124,-.503+i*.005],[.361,.387+i*.124,-.503+i*.005],.011);
      box(glass,'#344853',0,h+.154,-.079,.489,.013,.231);
      if(detail)for(let i=0;i<8;i++)box(trim,steel,0,h+.162,-.176+.028*i,.485,.006,.002);
    }
  }else if(kind==='wagon'){
    for(const s of [-1,1]){
      bar(black,[s*.314,h+.032,back+.02],[s*.314,h+.032,front-.02],.017);
      if(!distant)for(const z of [back+.037,front-.039])box(trim,black,s*.314,h+.009,z,.033,.056,.036);
    }
    loft(trim,slate,[[-.365,.113,h+.067,.021],[-.302,.259,h+.092,.064],[-.049,.269,h+.093,.079],[.091,.166,h+.064,.024]]);
    if(!distant)for(const z of [-.262,.01])box(trim,steel,0,h+.04,z,.694,.025,.019);
    box(body,paint,0,h-.015,back-.024,.731,.036,.069,.097);
  }else if(kind==='compact'){
    box(trim,black,0,h-.022,back-.034,.743,.056,.088,.155);
    if(!distant)box(glass,'#253944',0,h+.002,-.063,.49,.008,.292);
  }else if(kind==='classic'){
    if(!distant){
      bar(steel,[0,b+.008,.216],[0,b-.009,.414],.008);
      disc(trim,steel,0,b+.016,.414,.032,.014);
      for(const s of [-1,1]){
        bar(steel,[s*.421,b-.047,-.386],[s*.381,b-.069,-.453],.008);
      }
    }
  }
}
