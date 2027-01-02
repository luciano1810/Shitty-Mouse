function roomProps({ensureGeo,C,shade}){
  // 楼层模板和旧城区使用同一套家具尺寸、材质和零件碰撞，保留车库管线等专用模型。
  const OWN_KINDS={ivStand:1,fossilStand:1,cinemaScreen:1,cinemaBank:1,displayCase:1,rug:1,pipe:1};
  const NEWBAY_WORKBENCH=new Set(['weigh','sound','listen','mix','print','review','draft','dispatch','bind','map','ticket','brew','cook','meal','prep']);
  const stadiumDesk=o=>o.programFixture==='broadcast'||o.service==='现场票务'||o.service==='行李寄存'||o.service==='球场参观';
  function dedicated(o){
    return o.galleryTitle||o.bayChair||o.showcase||o.teamShop||o.teamRack||o.sportsBench||o.sportsGym||stadiumDesk(o)||NEWBAY_WORKBENCH.has(o.bayKey)||OWN_KINDS[o.kind];
  }
  // 橱窗人台和挂装共用衣身、袖片。挂在衣架上时只压薄纵深。
  function garment(b,x,y,z,yaw,color,size=1,depth=1,material='rough'){
    const geo=ensureGeo();
    geo.tunic??=FORM3.loft('y',[[.705,.189,.118],[.739,.19,.12],[.92,.137,.09],
      [1.118,.188,.125],[1.202,.196,.104],[1.255,.092,.078],[1.278,.078,.069]],12,.76);
    geo.sleeve??=FORM3.loft('y',[[.953,.069,.075,.265],[.987,.074,.082,.261],
      [1.156,.074,.09,.212],[1.21,.063,.066,.163]],9);
    const piece=(shape,turn)=>b.add(shape,color,material,x,y,z,0,turn,0,size,size,depth,true);
    piece(geo.tunic,yaw);
    for(const turn of [yaw,yaw+Math.PI])piece(geo.sleeve,turn);
  }
  // 临中庭一侧的玻璃展柜。面向店口建模，以便在不同朝向的店铺里拿到同一件货。
  function buildShowcase(o,b){
    const {ix,iy,name,side}=o.showcase, x=o.x+.5,z=o.y+.5;
    const gold=0xc99d5c,teak=0x693e2c,linen=0xfae6bf,ink=0x273439;
    const box=(u,v,y,w,d,h,c,m)=>b.box(c,ix?d:w,h,ix?w:d,x+u*iy+v*ix,y,z-u*ix+v*iy,m);
    const orb=(u,v,y,w,d,h,c)=>b.add(ensureGeo().ico,c,'gloss',x+u*iy+v*ix,y,z-u*ix+v*iy,
      0,0,0,ix?d:w,h,ix?w:d);
    box(0,-.02,.171,.966,.82,.334,teak);
    box(0,-.02,.345,.976,.835,.04,gold,'metal');
    box(0,-.382,1.018,.95,.074,1.345,ink);
    box(0,-.34,1.04,.848,.019,1.21,side>0?0x85543b:0x3e615e,'emit');
    box(0,-.025,1.698,.97,.86,.082,teak);
    box(0,.19,1.644,.84,.19,.02,0xffebbc,'emit');
    for(const i of [-1,1])box(i*.47,.367,1.02,.032,.042,1.34,gold,'metal');
    if(/服饰|运动装备|户外/.test(name)){
      const suit=side>0?0xc95536:0x568581;
      box(0,0,.398,.43,.41,.055,linen);
      box(0,0,.66,.044,.044,.5,gold,'metal');
      garment(b,x,0,z,Math.atan2(ix,iy),suit);
      box(0,.121,1.125,.01,.011,.164,linen);
      orb(0,0,1.297,.066,.066,.103,linen);
      orb(0,0,1.439,.095,.1,.139,linen);
    }else if(/书局|数码|香氛|灯饰|家居/.test(name)){
      const chips=[0xd2b260,0x668aa5,0x80aa95,0xc85e44,0xf3deba];
      for(let row=0;row<3;row++){
        const y=.4+row*.4,books=name.includes('书局'),n=books?8:3;
        box(0,0,y,.88,.6,.032,linen);
        for(let i=0;i<n;i++){
          const h=.18+(i+row*3)%4*.042, u=((i+.5)/n-.5)*.86;
          box(u,.087,y+.018+h/2,.72/n,.157,h,chips[(i+row*2)%5]);
          box(u,.173,y+h-.042,.57/n,.011,.021,linen,'emit');
        }
      }
    }else if(/花房/.test(name)){
      for(let i=-1;i<=1;i++){
        const u=i*.24,y=i===0?1.42:1.12;
        box(u,0,.588,.192,.221,.437,linen,'gloss');
        box(u,0,(y+.8)*.5,.017,.019,y-.8,0x50834f);
        for(let k=0;k<5;k++){
          const phi=Math.PI*.4*k;
          orb(u+.076*Math.cos(phi),.078*Math.sin(phi),y+.047*(k%2),.08,.077,.097,
            [0xf5ce75,0xf88a74,0xb87da4][i+1]);
        }
        orb(u,.02,y-.18,.113,.09,.055,0x50834f);
      }
    }else if(/咖啡|烘焙|餐厅|爆米花/.test(name)){
      for(let i=0;i<3;i++){
        const y=.427+.373*i;
        box(0,0,y,.844,.54,.044,linen);
        for(let k=-1;k<=1;k++)orb(k*.252,.03,y+.103,.117,.145,.09,
          [0xfbb954,0xbd6739,0xeaa16c][i]);
      }
    }else{
      for(let i=-1;i<=1;i++){
        const y=i===0?.99:.75,u=i*.266;
        box(u,0,(y+.37)/2,.222,.278,y-.37,0xdac6a3);
        box(u,0,y,.236,.291,.052,gold,'metal');
        orb(u,0,y+.149,.114,.095,.139,i?0x579688:0xd57664);
        box(u,.187,y-.065,.161,.024,.069,linen,'emit');
      }
    }
    box(0,.379,1.01,.903,.019,1.263,0xb4d2d0,'glass');
  }

  // 球衣、票价牌和寄存牌共用同一组可合批字符。
  function numberPatch(trim,value,color,u,y,v,s=1){
    const digits=String(value),masks=[63,6,91,79,102,109,125,7,127,111];
    const segments=[[0,2],[1,1],[1,-1],[0,-2],[-1,-1],[-1,1],[0,0]];
    for(let i=0;i<digits.length;i++){
      const cx=u+((i-(digits.length-1)/2)*.126-(digits[i]==='1'?.031:0))*s;
      segments.forEach(([a,h],j)=>{
        if(masks[digits[i]]&(1<<j))
          trim(color,cx+a*.042*s,y+h*.048*s,v,(a?.021:.089)*s,(a?.094:.021)*s,.011*s);
      });
    }
  }
  // 商店、球员柜和队史展用同一件队服。由柜体承载碰撞，柜内陈设跟随宿主损毁。
  function clubFurniture(o,b){
    const team=o.teamShop?.team||o.teamRack||JinghuForm.squads[0],product=o.teamShop?.product,G=ensureGeo();
    const face=o.flip?-1:1,yaw=o.flip?Math.PI:0,x=o.centerX??o.x+o.w/2;
    const z=(o.centerZ??o.y+o.h/2)-(o.teamRack?face*.49:0);
    const primary=parseInt(team.shirt,16),dark=parseInt(team.shorts,16),white=0xfff5dc,gold=0xe7af4d;
    const shirt=product==='keeper'?parseInt(team.keeper,16):primary,ink=0x133441,w=o.w-.14;
    const board=(c,u,y,v,width,h,depth,m='metal')=>b.box(c,width,h,depth,x+face*u,y,z+face*v,m);
    const trim=(c,u,y,v,width,h,d,fin='cloth',rz=0)=>
      b.add(G.box,c,fin,x+face*u,y,z+face*v,0,yaw,rz,width,h,d,true);
    const part=(g,c,u,y,v,sx,sy,sz,fin='cloth',rz=0)=>
      b.add(g,c,fin,x+face*u,y,z+face*v,0,yaw,rz,sx,sy,sz,true);
    G.clubShield??=FORM3.loft('y',[[-.55,.04,.045],[-.31,.37,.045],[-.19,.48,.045],[.48,.5,.045]],8,.55);
    function crest(u,y,v,s){
      part(G.clubShield,gold,u,y,v,s,s,s);
      part(G.clubShield,dark,u,y,v+.055*s,s*.81,s*.81,s*.8);
      for(const side of [-1,1])
        trim(white,u+side*s*.132,y+.02*s,v+s*.097,.116*s,.356*s,.018*s,'cloth',side*.74);
    }
    function folded(u,y,v,n){
      for(let i=0;i<n;i++){
        const h=y+.032+.064*i;
        trim(i%2?white:shirt,u,h,v,.404,.064,.29);
        trim(i%2?primary:white,u-.103,h,v+.145,.041,.057,.008);
      }
      trim(dark,u,y+.064*n+.005,v-.061,.126,.011,.048);
    }
    function jersey(u,v,number,color,accent){
      garment(b,x+face*u,.438,z+face*v,yaw,color,1.1,.5,'cloth');
      trim(gold,u,1.895,v,.013,.124,.013,'metal');
      part(G.cyl,accent,u,1.837,v,.091,.027,.043);
      for(const s of [-1,1]){
        part(G.cyl,accent,u+s*.29,1.502,v,.082,.029,.043,'cloth',s*.27);
        trim(accent,u+s*.135,1.781,v+.044,.081,.015,.012,'cloth',-s*.22);
      }
      numberPatch(trim,number,accent,u,1.52,v+.062);
    }
    if(o.teamRack){
      // 上方为吊衣杆，鞋位和抽屉落在柜内，背板紧靠墙面。
      const step=w/o.w,oak=0xb77d4b;
      board(ink,0,.155,0,w,.31,.811);
      board(dark,0,1.22,-.374,w,1.85,.06);
      for(const h of [.325,.635,2.117])board(oak,0,h,0,w,.044,.816,'wood');
      for(let i=0;i<=o.w;i++)board(ink,i*step-w/2,1.22,0,.046,1.78,.805);
      trim(primary,0,2.025,.336,w,.143,.062,'gloss');
      trim(0xffeac2,0,1.952,.11,w-.074,.016,.122,'emit');
      trim(C.metalL,0,1.943,-.057,w,.033,.033,'metal');
      G.cleat??=FORM3.loft('z',[[-.131,.032,.047,0,.072],[-.099,.049,.06,0,.078],
        [-.031,.048,.051,0,.071],[.05,.059,.035,0,.054],[.124,.052,.026,0,.048],[.157,.019,.014,0,.042]],10,.73);
      for(let i=0;i<o.w;i++){
        const u=(i+.5)*step-w/2,num=i+(o.flip?7:1);
        jersey(u,-.057,num,num===1?parseInt(team.keeper,16):primary,num===1?ink:white);
        crest(u,2.027,.37,.107);
        trim(dark,u,.155,.409,step-.045,.24,.022,'gloss');
        trim(C.metalL,u,.201,.435,.189,.026,.039,'metal');
        folded(u,.657,.054,2+i%3);
        for(const s of [-1,1]){
          const a=u+s*.084;
          part(G.cleat,i%2?white:ink,a,.348,.153,1,1,1,'gloss');
          part(G.ico,primary,a,.365,.162,.056,.015,.141,'rubber');
          part(G.ico,0x111d24,a,.475,.078,.035,.015,.039,'rubber');
          for(let j=0;j<3;j++)trim(i%2?dark:white,a,.464-j*.008,.13+j*.021,.069,.008,.009);
        }
      }
      return;
    }
    if(o.honours){
      const era=o.x%4,metal=era%2?gold:0xc2d1d6,teak=0x724433;
      board(ink,0,.295,0,w,.59,.84);
      board(teak,0,1.368,-.368,w,1.568,.07,'wood');
      for(const h of [.599,2.156])board(gold,0,h,0,w,.044,.86);
      for(const s of [-1,1]){
        board(ink,s*(w/2-.032),1.373,0,.064,1.517,.83);
        trim(dark,s*.91,1.434,-.297,.807,1.204,.064,'cloth');
        const old=[0x27616e,0x207686,0x24649b,primary][era];
        jersey(s*.91,-.195,s<0?[10,7,8,9][era]:[1,3,5,11][era],s<0?old:white,s<0?white:old);
        trim(gold,s*.91,1.952,-.181,.56,.022,.041,'metal');
        trim(gold,s*.91,.956,-.239,.237,.079,.028,'metal');
      }
      trim(0xffedc7,0,2.116,.102,w-.09,.019,.13,'emit');
      // 柜门只混合一次透明度，薄玻璃的接触厚度仍随展柜登记。
      const contacts=b.contactOnly;
      b.contactOnly=true;
      board(0xb4cfcd,0,1.377,.411,w-.115,1.513,.013,'glass');
      b.contactOnly=contacts;
      b.plane(0x789395,w-.115,1.513,x,1.377,z+.411,0,0,'glass');
      // 车制杯身、内凹杯口和双耳都复用模板，各届展柜只替换镀层、台座高度及球衣。
      G.cup??=FORM3.loft('y',[[0,.143,.143],[.04,.144,.144],[.09,.058,.058],
        [.24,.042,.042],[.296,.152,.152],[.47,.219,.219],[.59,.224,.224],
        [.605,.235,.235],[.621,.219,.219],[.611,.203,.203],[.438,.184,.184],[.325,.106,.106]],24);
      G.cupEar??=FORM3.tube([[.19,.53],[.298,.571],[.348,.524],[.312,.438],[.228,.368],[.157,.343]]
        .map(([x,y])=>new THREE.Vector3(x,y,0)),.022,8);
      const top=1.027+era*.047;
      trim(ink,0,(.621+top)/2,.04,.47,top-.621,.397,'gloss');
      trim(gold,0,top-.11,.244,.307,.097,.016,'metal');
      part(G.cup,metal,0,top,.04,1,1,1,'metal');
      for(const s of [-1,1]){
        part(G.cupEar,metal,0,top,.04,s,1,s,'metal');
        for(const c of [-1,1])trim(c>0?white:primary,s*(.314+c*.027),top+.333,.06,.044,.461,.009,'cloth',s*.14);
      }
      crest(0,.298,.424,.34);
      return;
    }
    if(product==='checkout'){
      // 与新湾城共用收银台、终端和资产中的原始碰撞盒。
      b.model(MarketModels.model('checkout'),x,0,z,w/2.88);
      b.model(MarketModels.model('till'),x+.49,.989,z+.021);
      trim(dark,0,.526,.41,w-.15,.584,.036,'metal');
      trim(primary,0,.295,.436,w-.15,.085,.018,'gloss');
      crest(0,.565,.445,.303);
      folded(-1.27,.989,0,3);
      folded(-.779,.989,0,2);
      return;
    }

    // 踢脚柜、立柱和层板是实物。衣服、吊牌及折叠陈列固定在柜内。
    board(ink,0,.14,0,w,.28,.618);
    board(dark,0,1.18,-.283,w,1.82,.062);
    for(const side of [-1,1])board(ink,side*(w/2-.027),1.17,0,.054,1.82,.607);
    for(const y of [.302,.872,2.079])board(0xc48c51,0,y,0,w,.047,.631,'wood');
    trim(0xffe9b9,0,2.043,.231,w-.17,.019,.073,'emit');
    trim(0xaab9c1,0,1.989,.035,w-.088,.027,.03,'metal');
    for(const [index,u] of [-.923,-.034].entries()){
      const c=index?white:shirt,accent=index?primary:white;
      garment(b,x+u,.453,z+.035,0,c,1.14,.58,'cloth');
      trim(gold,u,1.949,.035,.015,.096,.016,'metal');
      part(G.cyl,dark,u,1.906,.035,.094,.025,.044);
      for(const s of [-1,1])part(G.cyl,accent,u+s*.302,1.557,.035,.084,.03,.051,'cloth',s*.27);
      crest(u+.096,1.725,.102,.068);
      // 胸号 1 / 7。让数字贴在衣身最前一层纤维上。
      trim(accent,u,1.593,.105,.029,.147,.012,'cloth',index?-.015:-.33);
      trim(accent,u-(index?.017:.006),1.666,.109,index?.062:.113,.027,.012,'cloth',index?.35:0);
      folded(u,.896,-.017,3);
    }
    for(const [i,u] of [.638,.911,1.184].entries()){
      const c=i===1?white:primary,accent=i===1?primary:white;
      trim(c,u,1.538,.055,.199,.922,.066);
      for(const t of [1.16,1.244,1.834,1.918])trim(accent,u,t,.091,.2,.042,.011);
      crest(u,1.548,.094,.126);
      for(let k=-3;k<=3;k++)trim(c,u+k*.027,1.062,.064,.014,.068,.036);
    }
    // 11 厘米比赛用球和同款双色环带，底座固定在货架第一层。
    const {ball,bands}=FORM3.football();
    for(let i=-3;i<=3;i++){
      const u=i*.366,turn=i*.29;
      part(G.cyl,ink,u,.344,.069,.088,.036,.088,'metal');
      part(ball,i?primary:0x27798e,u,.459,.069,1,1,1,'gloss',turn);
      for(const g of bands)part(g,i?white:0xf5dd9d,u,.459,.069,1,1,1,'gloss',turn);
    }
  }

  function sportsBench(o,b){
    const x=o.centerX??o.x+o.w/2,z=o.centerZ??o.y+o.h/2,w=o.w-.14,s=o.flip?-1:1;
    const locker=o.sportsBench==='locker',ink=0x163446,cloth=locker?0x254663:0x246b73,brass=0xdfa957;
    const count=Math.round(w/.59),span=w/count,legs=w>3?3:2;
    const frame=(u,y,v,a,h,d,c=ink)=>b.box(c,a,h,d,x+u,y,z+s*v,'metal');
    // 每组座椅共用一根横梁，梁下只登记实际的脚架，保留椅底的穿行空间。
    frame(0,.337,0,w-.046,.058,.202);
    for(let j=0;j<legs;j++){
      const u=(j/(legs-1)-.5)*(w-.47);
      frame(u,.043,0,.121,.066,.484);
      frame(u,.189,0,.091,.276,.121,C.steel);
      frame(u,.326,0,.118,.058,.446);
      for(const a of [-1,1])frame(u,.016,a*.187,.131,.032,.104,C.black);
    }
    for(let i=0;i<count;i++){
      const u=x-w/2+(i+.5)*span,v=locker?0:.046;
      b.box(cloth,span-.013,.094,locker?.532:.477,u,.413,z+s*v,'cloth');
      b.box(brass,span-.051,.014,.014,u,.407,z+s*(locker?.267:.285),'plastic');
      if(locker)continue;
      frame(u-x,.509,-.201,.089,.342,.069);
      b.box(ink,span-.016,.402,.077,u,.689,z-s*.243,'plastic',0,-s*.119);
      b.box(cloth,span-.054,.339,.067,u,.697,z-s*.198,'cloth',0,-s*.119);
      b.box(brass,.096,.018,.014,u,.801,z-s*.174,'metal');
    }
  }

  // 营业柜台沿 +Z 服务观众，操作面朝内。设备、票纸及所有按键合批到原台面。
  function stadiumService(o,b){
    const G=ensureGeo(),x=o.centerX??o.x+o.w/2,z=o.centerZ??o.y+o.h/2,w=o.w-.14;
    const tour=o.service==='球场参观',top=tour?.76:.98,ink=0x143747,dark=0x14252d,teal=0x257370;
    const paper=0xfff3d9,gold=0xd69a48,red=0xdb5a37,light=0x82dfcb;
    const trim=(c,u,y,v,a,h,d,m='plastic',roll=0)=>b.add(G.box,c,m,x+u,y,z+v,0,0,roll,a,h,d,true);
    const gear=(g,c,u,y,v,a,h,d,rx=0,rz=0,m='metal')=>b.add(g,c,m,x+u,top+y,z+v,rx,0,rz,a,h,d,true);
    const box=(c,u,y,v,a,h,d,m)=>trim(c,u,top+y,v,a,h,d,m);
    const unit=(c,u,y,v,a,h,d)=>b.box(c,a,h,d,x+u,top+y,z+v,'metal');
    function register(u){
      box(ink,u,.01,.135,.279,.02,.345);
      box(paper,u,.026,.135,.241,.012,.318);
      box(C.metalL,u,.037,.008,.097,.016,.045,'metal');
      for(let i=0;i<7;i++)box(0x667b78,u,.033,.071+i*.031,.209,.002,.002);
      box(teal,u+.094,.039,.161,.009,.011,.15);
    }
    if(tour){
      // 与标准书桌相同的桌板、右侧抽柜及四个腿位，左侧桌底仍可穿过。
      b.box(0xd6bf96,1.82,.039,.665,x,top-.0195,z,'wood');
      for(const a of [-1,1])for(const s of [-1,1])b.box(ink,.052,.721,.052,x+a*.845,.3605,z+s*.27,'metal');
      b.box(ink,.41,.61,.545,x+.597,.41,z,'metal');
      for(let j=0;j<3;j++){
        trim(teal,.597,.213+j*.198,.286,.394,.185,.029,'gloss');
        trim(gold,.597,.247+j*.198,.308,.11,.014,.023,'metal');
      }
      // 采用主场的真实弧线缩制一座开顶看台，旁边是报到册和折页架。
      register(-.719);
      const scale=.0104;
      box(ink,-.159,.027,.013,.746,.054,.536);
      box(0x51995a,-.159,.061,.013,.461,.018,.286,'cloth');
      box(paper,-.159,.072,.013,.008,.004,.282);
      gear(RIG.torusG(.047,.003,5,24),paper,-.159,.073,.013,1,1,1,Math.PI/2);
      for(let j=0;j<192;j+=4){
        const [a,,c]=JinghuForm.rim(j,30,20,13,0),[r,,t]=JinghuForm.rim(j+4,30,20,13,0);
        const length=Math.hypot(r-a,t-c)*scale,angle=-Math.atan2(t-c,r-a);
        for(const level of [0,1])b.add(G.box,level?paper:teal,'matte',x-.159+(a+r)*scale/2,
          top+(level?.143:.096),z+.013+(c+t)*scale/2,0,angle,0,length+.006,level?.014:.086,level?.09:.07,true);
      }
      box(ink,.554,.027,.07,.564,.054,.311);
      unit(teal,.554,.165,-.06,.536,.271,.037);
      for(let i=-1;i<=1;i++){
        const u=.554+i*.16;
        box(paper,u,.181,.026,.123,.257,.106);
        box(i%2?teal:gold,u,.199,.081,.12,.215,.008);
        for(let j=0;j<3;j++)box(paper,u,.279-j*.014,.087,.086-j*.014,.006,.005);
        box(ink,u,.131,.086,.083,.044,.005);
      }
      box(ink,.554,.075,.114,.544,.071,.029);
      return;
    }
    b.box(ink,w*.9,top-.068,.47,x,(top-.068)/2,z+.103,'metal');
    b.box(0xd6bf96,w*.96,.068,.533,x,top-.034,z+.103,'wood');
    trim(teal,0,top*.51,.346,w*.88,top*.613,.021,'gloss');
    for(const s of [-1,1])trim(gold,0,top*(.51+s*.319),.358,w*.88,.015,.023,'metal');
    for(let i=-5;i<=5;i++)trim(ink,i*w*.079,top*.51,.359,.013,top*.586,.013,'metal');
    trim(0xffdba2,0,top-.078,.348,w*.87,.015,.018,'emit');
    if(o.service==='现场票务'){
      for(const s of [-1,1]){
        const u=s*.895;
        b.model(MarketModels.model('till'),x+u,top,z+.045);
        box(ink,u,.039,.263,.306,.078,.135);
        box(light,u,.053,.332,.24,.016,.006,'emit');
        // 出票槽、未撕票根和备用热敏纸卷。
        const printer=u+s*.438;
        unit(dark,printer,.083,.032,.273,.166,.256);
        box(C.steel,printer,.161,.053,.243,.029,.161,'metal');
        box(dark,printer,.178,.093,.194,.009,.018);
        box(paper,printer,.234,.093,.169,.105,.007);
        for(let i=-4;i<=4;i++)box(ink,printer+i*.014,.255,.098,i%3?.004:.009,.026,.004);
        gear(G.cyl,paper,u+s*.693,.075,.048,.075,.146,.075,Math.PI/2,0,'rough');
        gear(G.cyl,C.woodD,u+s*.693,.075,.123,.025,.007,.025,Math.PI/2);
        const price=s*.287;
        unit(ink,price,.102,.193,.409,.204,.037);
        box(gold,price,.026,.193,.436,.052,.164,'metal');
        numberPatch(trim,s<0?80:120,paper,price+.048,top+.125,.214,.49);
        for(const t of [-1,1]){
          trim(gold,price-.107+t*.013,top+.154,.214,.009,.046,.005,'metal',t*-.62);
          box(gold,price-.107,.111+t*.008,.214,.051,.006,.005);
        }
        box(gold,price-.107,.105,.214,.009,.065,.005);
      }
      return;
    }
    if(o.service==='行李寄存'){
      register(.176);
      b.model(MarketModels.model('till'),x+1.334,top,z+.088);
      box(ink,-.946,.024,.061,1.386,.048,.316);
      unit(teal,-.946,.301,-.053,1.345,.531,.052);
      for(let i=0;i<12;i++){
        const u=-1.481+i%6*.214,y=.123+Math.floor(i/6)*.247;
        box(gold,u,y+.114,.021,.022,.022,.103,'metal');
        if(i===3||i===7)continue;
        for(const s of [-1,1])trim(paper,u+s*.017,top+y+.082,.05,.007,.086,.007,'cloth',s*.35);
        box(i%2?ink:red,u,y,.05,.142,.098,.026);
        numberPatch(trim,String(i+1).padStart(2,'0'),paper,u,top+y,.064,.278);
      }
      for(const i of [0,1]){
        const u=.622+i*.194;
        gear(RIG.torusG(.066,.006,5,16),gold,u,.012,.086,1,1,1,Math.PI/2);
        box(i?red:ink,u,.015,.184,.156,.029,.106);
        box(paper,u,.029,.191,.096,.005,.028);
      }
      return;
    }
    // 广播机架前后均有操作件。鹅颈伸向值班员，推子不额外划分碰撞格。
    unit(dark,-1.217,.241,.092,.827,.482,.445);
    for(let i=0;i<3;i++){
      const y=.092+i*.148;
      box(C.metalD,-1.217,y,.319,.758,.128,.024,'metal');
      for(let j=0;j<9;j++)box(dark,-1.509+j*.037,y,.335,.014,.079,.012);
      box(i===1?red:light,-1.033,y,.336,.093,.033,.007,'emit');
      gear(G.cyl,C.metalL,-.918,y,.349,.034,.048,.034,Math.PI/2);
    }
    unit(ink,-.086,.058,.096,1.126,.116,.433);
    for(let i=0;i<12;i++){
      const u=-.583+i*.091;
      box(dark,u,.118,.033,.012,.009,.224);
      box(i>9?red:paper,u,.133,.081-.038*(i*7%5),.069,.028,.038);
      gear(G.cyl,i%3?C.steel:gold,u,.136,.194,.027,.04,.027);
      box(i%4===2?red:light,u,.119,.259,.049,.011,.021,'emit');
    }
    box(ink,.738,.026,.058,.214,.052,.239);
    G.gooseneck??=FORM3.tube([[.04,.112],[.23,.104],[.312,.071],[.356,.013],[.385,-.103]]
      .map(([h,v])=>new THREE.Vector3(0,h,v)),.012,8);
    gear(G.gooseneck,dark,.738,0,0,1,1,1);
    gear(G.ico,dark,.738,.391,-.118,.034,.034,.067,.22,0,'cloth');
    box(red,.738,.055,-.017,.078,.012,.025,'emit');
    register(1.347);
  }

  function buildOwnFurniture(o,batch,workbench){
    if(o.galleryTitle)return PlanningFit.furniture(o,batch,ensureGeo());
    if(o.bayChair)return BAY_CONCOURSE.taskChair(batch,o.seatX,o.seatZ);
    if(o.sportsBench)return sportsBench(o,batch);
    if(stadiumDesk(o))return stadiumService(o,batch);
    if(o.teamShop||o.teamRack||o.honours)return clubFurniture(o,batch);
    if(o.showcase)return buildShowcase(o,batch);
    const G = ensureGeo();
    const w = Math.max(1, o.w || 1), h = Math.max(1, o.h || 1);
    const wx = o.x + w / 2, wz = o.y + h / 2;
    const W = Math.max(0.7, w - 0.14), D = Math.max(0.6, h - 0.14);
    const kind = o.kind;
    const bx = (color, bw, bh, bd, ox, oy, oz, fin, ry) =>
      batch.add(G.box, color, fin || 'rough', wx + ox, oy + bh / 2, wz + oz,
        0, ry || 0, 0, bw, bh, bd);
    const cy = (color, rad, bh, ox, oy, oz, fin, seg) =>
      batch.add(seg === 6 ? G.cyl6 : G.cyl, color, fin || 'rough',
        wx + ox, oy + bh / 2, wz + oz, 0, 0, 0, rad, bh, rad);
    const pl = (color, pw, ph, ox, oy, oz, rx, ry, fin) =>
      batch.add(G.plane, color, fin || 'rough', wx + ox, oy, wz + oz,
        rx || 0, ry || 0, 0, pw, ph, 1);

    // 饰件跟随宿主物件切除，禁用额外接触面。
    const trim=(c,w,h,d,x,y,z,fin='metal',ry=0)=>
      batch.add(G.box,c,fin,wx+x,y,wz+z,0,ry,0,w,h,d,true);
    if(NEWBAY_WORKBENCH.has(o.bayKey))return workbench(o,bx,cy);
    if(kind==='ivStand'){
      cy(0x516568,.28,.07,0,0,0,'metal');cy(0x9cb8bd,.028,1.85,0,.04,0,'metal');
      // The locking sleeve and the pump housing share the stand's owner.
      trim(0x224958,.173,.207,.093,-.043,1.192,.047,'plastic');
      trim(0x8db9be,.139,.086,.015,-.043,1.224,.099,'glass');
      for(let i=0;i<3;i++)trim(i===2?0xe8a56b:0xd3e2db,.032,.026,.012,-.087+i*.044,1.138,.1,'plastic');
      for(const h of [1.102,1.283])trim(0x435866,.079,.021,.096,0,h,-.031);
      bx(0x80999f,.49,.04,.04,0,1.86,0);bx(0xbbe1e6,.23,.38,.13,.16,1.48,0);
      trim(0x4c8392,.12,.027,.027,.16,1.669,.084);
      trim(0xe4e8cd,.063,.076,.056,.16,1.447,0,'plastic');
      trim(0x4c8392,.042,.067,.034,.16,1.038,0,'plastic');
      for(const s of [-1,1])trim(0xd0dad0,.034,.076,.035,s*.224,1.901,0);
      bx(0xf5fbec,.17,.14,.02,.16,1.59,.07);cy(0x58a6b7,.012,.83,.16,.65,0);
      // 吊袋封口、剂量刻度、伸缩锁紧环及回折软管随输液架一并移除。
      trim(0x7ebcc3,.205,.019,.14,.16,1.499,0,'plastic');
      trim(0x437579,.122,.025,.008,.16,1.696,.083,'plastic');
      for(let j=0;j<5;j++)trim(0x54898e,j%2?.018:.034,.005,.007,.079,1.54+.047*j,.07,'plastic');
      for(const h of [.167,.97,1.36])batch.add(G.cyl,0x3a656e,'plastic',wx,h,wz,0,0,0,.041,.064,.041,true);
      const tube=[[.16,.66],[.155,.548],[.124,.484],[.076,.472],[.04,.523],[.031,.75]];
      for(let i=1;i<tube.length;i++){
        const [a,b]=tube[i-1],[x,y]=tube[i];
        batch.add(G.cyl,0x7dbbc1,'plastic',wx+(a+x)/2,(b+y)/2,wz,0,0,Math.atan2(a-x,y-b),
          .009,Math.hypot(a-x,b-y)+.006,.009,true);
      }
    }else if(kind==='fossilStand'){
      bx(0x425753,W,.64,D,0,0,0);bx(0xc39e6a,W,.09,D,0,.64,0);
      for(const x of [-.5,.5])cy(0x594538,.024,.43,x,.73,0);
      for(let i=-4;i<=4;i++){
        const y=1.22-i*i*.011;
        bx(0xedd8ad,.17,.12,.12,i*.16,y,0);
        if(Math.abs(i)<4)for(const sign of [-1,1])bx(0xe6cf9c,.064,.27,.08,i*.16,y-.18,sign*.15);
      }
      bx(0xf9e9c3,.33,.24,.36,.72,1.01,0);
    }else if(kind==='cinemaScreen'){
      bx(0x252735,W,2.5,.24,0,0,0);
      bx(0xfff6dc,W-.5,1.9,.045,0,.37,-.145,'cloth');
      trim(0xc59a6b,W-.33,.049,.07,0,.283,-.154);
      for(const s of [-1,1])for(let i=0;i<3;i++)
        trim(i%2?0xaa3743:0x59243a,.069,2.48,.113,s*(W/2-.037-i*.079),1.25,-.193,'cloth');
      for(const sign of [-1,1])bx(0x802936,.21,2.52,.42,sign*(W/2-.11),0,0);
    }else if(kind==='cinemaBank'){
      const rise=.1+.12*(o.tier||0);
      bx(0x383346,W,rise,D,0,0,0);
      // Anti-slip nosing follows each movable bank, with brass caps at aisle ends.
      trim(0x201e28,W,.044,.014,0,rise-.024,D*.5+.004,'rubber');
      trim(0xb78046,W-.042,.009,.016,0,rise-.013,D*.5+.007);
      for(const s of [-1,1])trim(0xf6bd79,.115,.021,.017,s*(W*.5-.086),rise-.048,D*.5+.006);
      for(let i=0;i<w;i++){
        const x=i-(w-1)/2;
        bx(0x582b39,.76,.28,.65,x,rise,0);
        bx(0xc53f42,.76,.16,.62,x,rise+.28,.07,'cloth');
        bx(0x982d3e,.77,.79,.18,x,rise+.21,-.3,'cloth');
        trim(0xb33c48,.663,.312,.104,x,rise+.66,-.181,'cloth');
        trim(0xe06259,.604,.182,.115,x,rise+.899,-.195,'cloth');
        trim(0xf0b172,.51,.008,.008,x,rise+.844,-.134,'cloth');
        for(const s of [-1,1]){
          trim(0x732635,.049,.32,.119,x+s*.32,rise+.657,-.178,'cloth');
          trim(0xe7ae68,.011,.245,.006,x+s*.315,rise+.667,-.116,'cloth');
          trim(0x352631,.089,.018,.399,x+s*.399,rise+.635,-.071,'rubber');
        }
        trim(0xc89660,.162,.068,.012,x,rise+.835,-.392);
        // 靠背绗线和座沿收口，装饰件不占用扶手之间的座位净空。
        for(const side of [-1,1])trim(0x912e3b,.013,.26,.009,x+side*.203,rise+.662,-.127,'cloth');
        trim(0x922e3d,.68,.014,.009,x,rise+.356,.38,'cloth');
        for(const side of [-1,1]){
          const arm=x+side*.4;
          trim(0x563846,.067,.118,.012,arm,rise+.511,.295,'plastic');
          trim(0xca995f,.041,.011,.014,arm,rise+.538,.301);
          trim(0x221f2a,.037,.017,.013,arm,rise+.498,.302,'rubber');
        }
        trim(0x672635,.523,.27,.034,x,rise+.51,-.402,'plastic');
        for(const s of [-1,1])trim(0x594047,.094,.039,.588,x+s*.4,rise+.614,0,'plastic');
        batch.add(G.cyl,0x977355,'metal',wx+x+.4,rise+.639,wz+.172,0,0,0,.044,.012,.044,true);
        batch.add(G.cyl,0x1d2026,'plastic',wx+x+.4,rise+.647,wz+.172,0,0,0,.035,.008,.035,true);
        for(const sign of [-1,1])bx(0x372d3a,.08,.48,.59,x+sign*.4,rise+.12,0);
      }
    }else if(kind==='displayCase'){
      bx(0x355056,W,.72,D,0,0,0);bx(0xf6dfae,W,.09,D,0,.72,0);
      for(const sign of [-1,1]){
        for(const side of [-1,1])
          trim(0x926739,.021,.723,.021,sign*(W*.5-.029),1.17,side*(D*.5-.029));
        trim(0xd5b279,W-.038,.025,.027,0,1.519,sign*(D*.5-.029));
        trim(0x48717e,.159,.009,.099,sign*.43,.817,D*.289,'plastic');
        cy(0xbd753e,.2,.21,sign*.43,.81,0);
        cy(0x348481,.13,.19,sign*.43,1.02,0);
      }
    }else if (kind === 'rug'){
      const col = o.color || (o.seed % 3 === 0 ? 0x6a4a44 : o.seed % 3 === 1 ? 0x46586a : 0x6a5a3a);
      bx(col,W,.023,D,0,0,0,'cloth');
      for(const s of [-1,1]){
        trim(shade(col,1.27),W-.188,.003,.011,0,.025,s*(D/2-.094),'cloth');
        trim(shade(col,1.27),.011,.003,D-.179,s*(W/2-.094),.025,0,'cloth');
      }
      for(const sign of [-1,1]){
        bx(shade(col,.65),W-.043,.003,.037,0,.023,sign*(D/2-.052));
        bx(shade(col,.65),.037,.003,D-.14,sign*(W/2-.052),.023,0);
      }
    } else if (kind === 'parkingline'){
      const col = 0xd8c85a;
      if (w >= h){
        /* 沿长边画两条细线，而不是两块大方块 */
        pl(col, W * 0.94, 0.08, 0, 0.04, -D * 0.32, -Math.PI / 2, 0, 'rough');
        pl(col, W * 0.94, 0.08, 0, 0.04, D * 0.32, -Math.PI / 2, 0, 'rough');
        bx(col, 0.08, 0.012, D * 0.72, -W * 0.42, 0.041, 0);
      } else {
        pl(col, 0.08, D * 0.94, -W * 0.32, 0.04, 0, -Math.PI / 2, 0, 'rough');
        pl(col, 0.08, D * 0.94, W * 0.32, 0.04, 0, -Math.PI / 2, 0, 'rough');
        bx(col, W * 0.72, 0.012, 0.08, 0, 0.041, -D * 0.42);
      }
    } else if (kind === 'locker'){
      const n = w >= 2 ? 2 : 1;
      const lw = W / n;
      for (let i = 0; i < n; i++){
        const ox = -W / 2 + lw * (i + 0.5);
        bx(0x6a7480, lw * 0.96, 1.92, D * 0.85, ox, 0, 0, 'metal');
        bx(0x4a525c, lw * 0.82, 0.82, 0.03, ox, 0.98, D * 0.44, 'metal');
        bx(0x4a525c, lw * 0.82, 0.82, 0.03, ox, 0.10, D * 0.44, 'metal');
        bx(C.metalL, 0.04, 0.24, 0.04, ox + lw * 0.28, 0.62, D * 0.46, 'metal');
        for (let k = 0; k < 3; k++) bx(0x2e343a, lw * 0.56, 0.025, 0.01, ox, 1.55 + k * 0.065, D * 0.45);
        // 反向安装的寄存柜面向客流，内侧保留检修盖。锁片和通风口随柜体合批。
        const side=o.flip?-1:1;
        function fitting(x,y,z,a,b,d,c,fin='metal'){
          batch.add(G.box,c,fin,wx+ox+x,y,wz+side*(D*.425+z),0,0,0,a,b,d,true);
        }
        for(const y of [.51,1.39]){
          if(o.flip){
            fitting(0,y,.009,lw*.875,.834,.024,0x243b49);
            fitting(0,y,.026,lw*.84,.799,.018,0x476472);
          }
          fitting(-lw*.213,y+.193,.048,.217,.106,.026,0x233540);
          fitting(-lw*.213,y+.193,.063,.188,.077,.009,0xe7d7b2,'plastic');
          for(let j=0;j<3;j++)fitting(-lw*.267+j*.046,y+.193,.07,.028,.039,.009,0x495b60);
          fitting(lw*.286,y,.052,.097,.222,.032,0x1e3039);
          fitting(lw*.286,y+.018,.074,.056,.139,.024,0xb6aa84);
          for(let j=0;j<3;j++)fitting(0,y-.277+j*.049,.045,lw*.47,.025,.014,0x233842);
        }
      }
    } else if (kind === 'pallet'){
      for (let i = 0; i < 3; i++) bx(C.woodL, W, 0.06, D * 0.24, 0, 0.02 + i * 0.10, 0);
      for (let i = 0; i < 3; i++) bx(C.woodD, 0.10, 0.09, D, -W * 0.40 + i * W * 0.40, 0, 0);
    } else if (kind === 'tank'){
      cy(0x8a9298, W * 0.42, 1.35, 0, 0.18, 0, 'metal', 12);
      batch.add(G.ico, 0x9aa2a8, 'metal', wx, 1.53, wz, 0, 0, 0, W * 0.40, 0.20, W * 0.40);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.10, 0.22, 0.10, sx * W * 0.28, 0, sz * D * 0.28, 'metal');
      cy(C.metalD, 0.06, 1.2, W * 0.44, 0.25, 0, 'metal', 6);
      bx(C.rust, W * 0.82, 0.06, 0.06, 0, 0.55, D * 0.42, 'metal');
    } else if (kind === 'server'){
      bx(0x2a3038, W * 0.82, 1.92, D * 0.82, 0, 0, 0, 'metal');
      bx(0x141820, W * 0.70, 1.72, 0.03, 0, 0.08, D * 0.42, 'metal');
      for (let i = 0; i < 8; i++){
        bx(0x1e242c, W * 0.66, 0.10, 0.04, 0, 0.16 + i * 0.19, D * 0.44, 'metal');
        bx(i % 3 === 0 ? 0x59e0c0 : i % 3 === 1 ? 0x5fa8ff : 0xffb45e,
          W * 0.05, 0.03, 0.02, -W * 0.24, 0.20 + i * 0.19, D * 0.47, 'emit');
      }
      bx(0x3a4450, W * 0.86, 0.06, D * 0.86, 0, 1.94, 0, 'metal');
    } else if (kind === 'rack'){
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.07, 1.90, 0.07, sx * W * 0.40, 0, sz * D * 0.36, 'metal');
      for (let i = 0; i < 3; i++){
        bx(0x343c46, W * 0.82, 0.05, D * 0.72, 0, 0.32 + i * 0.50, 0, 'metal');
        bx(0x1c222a, W * 0.74, 0.28, D * 0.62, 0, 0.37 + i * 0.50, 0, 'metal');
        for (let k = 0; k < 4; k++)
          bx(k % 2 ? 0x59e0c0 : 0xffb45e, 0.03, 0.025, 0.02,
            -W * 0.28 + k * W * 0.18, 0.42 + i * 0.50, D * 0.33, 'emit');
      }
    } else if (kind === 'treadmill'){
      if(o.sportsGym){
        const f=o.flip?-1:1,ink=0x213646,rubber=0x22282d,teal=0x2c918f;
        // 北向跑带，机头在窗边。踏板与机架保留实体，踏纹和调节标记随宿主合批。
        bx(ink,.808,.11,1.746,0,.043,0,'metal');
        bx(rubber,.596,.031,1.433,0,.153,.148*f);
        bx(0x354c57,.788,.171,.357,0,.153,-.736*f,'plastic');
        for(let j=-3;j<=3;j++)trim(C.black,.016,.005,.129,j*.044,.325,-.754*f,'plastic');
        batch.add(G.cyl,C.metalD,'metal',wx,.12,wz+.86*f,0,0,Math.PI/2,.064,.61,.064);
        for(const s of [-1,1]){
          const x=s*.362;
          for(const t of [-1,1])trim(C.black,.095,.047,.164,x,.0235,t*.754,'plastic');
          bx(C.steel,.115,.043,1.476,x,.153,.163*f,'metal');
          trim(teal,.014,.006,1.389,x-s*.042,.198,.151*f);
          for(let j=0;j<10;j++)trim(C.metalD,.069,.005,.03,x+s*.009,.198,(-.491+.143*j)*f);
          batch.add(G.box,C.steel,'metal',wx+x,.724,wz-.593*f,.167*f,0,0,.075,.967,.09);
          batch.add(G.cyl,C.metalL,'metal',wx+x,1.126,wz-.263*f,Math.PI/2,0,0,.024,.572,.024);
          batch.add(G.cyl,rubber,'plastic',wx+x,1.126,wz-.126*f,Math.PI/2,0,0,.029,.311,.029,true);
          trim(teal,.073,.049,.089,x,1.04,-.54*f);
        }
        bx(ink,.81,.118,.19,0,1.091,-.512*f,'plastic');
        trim(0xd44a35,.093,.055,.063,0,1.144,-.395*f,'plastic');
        // 面板与所有指示灯使用同一倾角，屏幕法线朝跑者并略向上。
        const tilt=.37,c=Math.cos(tilt),s=Math.sin(tilt);
        const panel=(color,x,y,z,a,b,d,mat='emit',detail=true)=>
          batch.add(G.box,color,mat,wx+f*x,1.343+y*c+z*s,wz+f*(-.57-y*s+z*c),-tilt*f,0,0,a,b,d,detail);
        panel(ink,0,0,0,.551,.328,.084,'plastic',false);
        panel(0x0c1f2b,0,.033,.044,.468,.177,.009,'gloss');
        numberPatch(panel,'00',C.neonTeal,-.124,.033,.051,.545);
        for(let i=0;i<6;i++){
          const h=.022+[1,2,4,3,5,2][i]*.015;
          panel(i===4?C.warm:C.neonTeal,.018+i*.033,h/2-.028,.051,.02,h,.005);
        }
        for(const t of [-2,-1,0,1,2])
          panel(t===0?teal:C.steel,t*.087,-.102,.048,.063,.035,.014,'plastic');
        return;
      }
      bx(0x2a2e34, W * 0.86, 0.18, D * 0.90, 0, 0, 0, 'metal');
      bx(0x101316, W * 0.62, 0.06, D * 0.72, 0, 0.18, 0, 'metal');
      for (const sx of [-1, 1]) bx(C.metal, 0.06, 0.06, D * 0.86, sx * W * 0.38, 0.18, 0, 'metal');
      bx(C.metalD, 0.06, 1.05, 0.06, -W * 0.34, 0.18, -D * 0.36, 'metal');
      bx(C.metalD, 0.06, 1.05, 0.06, W * 0.34, 0.18, -D * 0.36, 'metal');
      bx(0x1a1e22, W * 0.64, 0.30, 0.10, 0, 1.06, -D * 0.38, 'metal');
      bx(0x59e0c0, W * 0.50, 0.20, 0.02, 0, 1.11, -D * 0.43, 'emit');
    } else if (kind === 'weights'){
      if(o.sportsGym){
        const f=o.flip?-1:1,frame=0x29434e,rubber=0x232930,hook=0xd99239;
        // 同一副立柱，正面两层哑铃托轨，背面挂杠。套筒和锁扣不另占碰撞体。
        const bar=(color,x,y,r,len,detail=false)=>
          batch.add(G.cyl,color,'metal',wx+x,y,wz-.254*f,0,0,Math.PI/2,r,len,r,detail);
        bx(frame,1.218,.072,.075,0,.064,-.15*f,'metal');
        bar(C.metalL,0,1.24,.018,1.814);
        for(const s of [-1,1]){
          const x=s*.571;
          bx(frame,.114,.064,.842,x,0,0,'metal');
          bx(frame,.077,1.456,.081,x,.064,-.15*f,'metal');
          bx(hook,.089,.054,.156,x,1.168,-.242*f,'metal');
          trim(hook,.089,.071,.028,x,1.244,-.306*f);
          for(let j=0;j<6;j++)trim(C.black,.023,.025,.006,x,.879+j*.052,-.192*f);
          bar(C.steel,s*.77,1.24,.029,.32,true);
          bar(rubber,s*.697,1.24,.184,.073);
          bar(0x395665,s*.762,1.24,.145,.052);
          bar(hook,s*.806,1.24,.047,.033,true);
        }
        // 六角端头的一面平放在轨上，握杆留出手指空间。重件置于下层，色标按对编号。
        G.dumbbellHead??=new THREE.CylinderGeometry(1,1,1,6,1,false,Math.PI/6);
        const colors=[0x47a7a2,0x5795c0,0xd5a14a,0x418e69,0x445988,0xbc523d];
        const digit=(c,x,y,z,a,b,d)=>trim(c,a,b,d,f*x,y,f*z,'plastic');
        for(const [top,z,first] of [[.687,.037,0],[.295,.263,3]]){
          for(const s of [-1,1]){
            bx(frame,.06,.053,z+.32,s*.571,top-.111,(z/2-.011)*f,'metal');
            bx(C.metalD,1.774,.058,.083,0,top-.058,(z+s*.106)*f,'metal');
          }
          for(let i=0;i<3;i++){
            const k=first+i,kg=[2,4,6,8,10,12][k],r=.054+k*.011,y=top+Math.sqrt(.75)*r;
            const center=(i-1)*.568;
            trim(colors[k],.152,.053,.007,center*f,top-.029,(z+.15)*f,'plastic');
            numberPatch(digit,kg,C.white,center,top-.029,z+.155,.202);
            for(const dx of [-.138,.138]){
              const x=wx+f*(center+dx);
              batch.add(G.cyl6,C.metalL,'metal',x,y,wz+f*z,Math.PI/2,0,0,.016,.187,.016,true);
              for(const end of [-1,1])batch.add(G.dumbbellHead,rubber,'rough',x,y,wz+f*(z+end*.106),
                Math.PI/2,0,0,r,.049+.006*k,r);
              batch.add(G.dumbbellHead,colors[k],'plastic',x,y,wz+f*(z+.133+.003*k),
                Math.PI/2,0,0,r*.62,.006,r*.62,true);
            }
          }
        }
        return;
      }
      bx(C.metalD, W * 0.90, 0.10, D * 0.30, 0, 0.02, -D * 0.30, 'metal');
      for (const sx of [-1, 1]) bx(C.metalD, 0.08, 1.0, 0.08, sx * W * 0.40, 0, -D * 0.30, 'metal');
      for (let i = 0; i < 3; i++){
        batch.add(G.cyl, 0x22262a, 'metal', wx - W * 0.28 + i * W * 0.28, 0.45, wz + D * 0.12,
          0, 0, Math.PI / 2, 0.26, 0.12, 0.26);
        batch.add(G.cyl, 0x3a3e44, 'metal', wx - W * 0.28 + i * W * 0.28, 0.45, wz + D * 0.12,
          0, 0, Math.PI / 2, 0.10, 0.16, 0.10);
      }
    } else if (kind === 'barstool'){
      cy(0x7a4a3a, W * 0.30, 0.08, 0, 0.68, 0, 'rough', 10);
      cy(C.metalD, 0.035, 0.68, 0, 0, 0, 'metal', 6);
      cy(C.metalD, W * 0.26, 0.05, 0, 0.01, 0, 'metal', 10);
      batch.add(G.cyl, C.metalD, 'metal', wx, 0.30, wz, 0, 0, 0, W * 0.24, 0.03, W * 0.24);
    } else if (kind === 'hoststand'){
      bx(C.woodD, W * 0.62, 1.02, D * 0.62, 0, 0, 0);
      bx(C.woodL, W * 0.72, 0.07, D * 0.72, 0, 1.02, 0);
      bx(0xd8d0c0, W * 0.36, 0.26, 0.03, 0, 0.78, D * 0.34);
      bx(C.gold, W * 0.20, 0.05, 0.03, 0, 1.10, D * 0.20, 'metal');
    } else if(kind==='workstation'){
      const f=o.front;
      bx(0xd5b18a,W,.045,.72,0,.72,0,'wood');
      trim(0x835636,W-.019,.017,.009,0,.731,f*.361,'wood');
      trim(0x35434b,.185,.001,.196,.29,.765,.17*f,'rubber');
      for(const s of [-1,1]){
        trim(0x273442,.12,.033,.636,s*(W/2-.07),.02,0,'rubber');
        trim(0x7f9196,.017,.012,.682,s*(W/2-.025),1.006,0);
      }
      for(const s of [-1,1]){
        bx(0x414f59,.052,.72,.61,s*(W/2-.07),0,0,'metal');
        bx(0x556d7c,.035,.24,.7,s*(W/2-.025),.765,0);
      }
      bx(0x465d6d,W,.34,.04,0,.765,-f*.34);
      // 相向工位的键帽与屏幕朝向座椅，侧柜和鼠标仍在原来的右半格。
      const yaw=f<0?Math.PI:0;
      batch.model(LivingModels.model('workScreen'),wx,.765,wz,1,1,1,yaw);
      batch.model(LivingModels.model('keyDeck'),wx,.765,wz+f*.17,1,1,1,yaw);
      batch.model(LivingModels.model('opticalMouse'),wx+.29,.765,wz+f*.17,1,1,1,yaw);
      if(w>1){
        batch.model(LivingModels.model('workUnit'),wx+.58,0,wz,1,1,1,yaw);
        batch.model(LivingModels.model('porcelainCup'),wx-.55,.765,wz+.08,1,1,1,yaw);
        const sort=(o.x*31+o.y*7)>>>0;
        // 同一排工位按位置分配文件、抽屉标签和软木板便笺，不另设可抓取物品。
        if(sort%3!==1){
          trim(0x504943,.224,.027,.26,-.733,.779,-.127*f,'plastic');
          for(let i=0;i<3;i++)trim(i===1?0xddd3ae:0xf3e8cd,.193,.009,.232,
            -.731+.009*i,.797+.009*i,-.129*f,'rough',(sort%5-2+i)*.041);
        }
        for(let i=0;i<1+sort%3;i++){
          const x=-.665+.108*i;
          trim([0xf0c46a,0x8cb9b3,0xe6cbb1][(sort+i)%3],.092,.093,.008,x,1.012-.027*(i%2),-.315*f,'rough');
          trim(0x5c6567,.047,.007,.006,x,1.022-.027*(i%2),-.309*f,'rough');
        }
      }
    } else if(kind==='files'){
      bx(0x546474,W,.075,.46,0,0,0,'metal');
      const front=o.front||(o.flip?-1:1);
      bx(0x435869,W,1.79,.04,0,.075,-front*.2);
      for(const side of [-1,1])bx(0x718493,.035,1.79,.46,side*(W/2-.02),.075,0,'metal');
      for(let i=0;i<5;i++){
        const y=.075+i*.44;
        bx(0x98a7ad,W,.03,.46,0,y,0,'metal');
        if(i===4)break;
        for(let j=0;j<8;j++){
          const x=-.33+j*.09;
          const folder=LivingModels.model('records'+((i+j+o.seed)%3));
          batch.model(folder,wx+x,y+.03,wz,1,1,1,front<0?Math.PI:0);
        }
        // Wide archive bays retain the centre binders and the same shelf contacts.
        if(W>1.48)for(const s of [-1,1]){
          const u=wx+s*W*.331;
          for(let j=0;j<2;j++){
            const v=y+.104+j*.154;
            batch.add(G.box,j?0xb89259:0x9c743e,'rough',u,v,wz,0,0,0,.384,.142,.329,true);
            batch.add(G.box,0xe3d6b7,'rough',u,v,wz+front*.17,0,0,0,.218,.071,.014,true);
            batch.add(G.box,0x76543a,'rough',u,v,wz+front*.179,0,0,0,.09,.023,.007,true);
          }
        }
      }
    } else if (kind === 'meeting'){
      bx(C.woodL, W * 0.92, 0.08, D * 0.70, 0, 0.72, 0,'wood');
      trim(0x664136,W*.88,.035,D*.66,0,.706,0,'wood');
      // 桌边收口、穿线槽和两端压板只跟随桌面，沿用原有承载面和桌腿。
      for(const s of [-1,1]){
        trim(0x68402d,W*.86,.093,.034,0,.666,s*D*.23,'wood');
        trim(0xc28b46,W*.89,.009,.009,0,.746,s*D*.35);
        trim(0x404c4f,.06,.124,D*.52,s*W*.38,.612,0);
      }
      trim(0x303539,W*.175,.008,.043,0,.804,D*.12);
      trim(0x8b9693,W*.161,.008,.024,0,.809,D*.13);
      for(const s of [-1,1])trim(0x171d1d,.041,.006,.011,s*W*.061,.814,D*.13);
      for(const s of [-1,1]){
        const x=s<0?-W*.18:W*.15,z=s<0?0:.04;
        trim(0x385968,.282,.009,.213,x,.806,z,'cloth',s*.07);
        trim(0x456065,.134,.004,.023,x-.018,.823,z-.048,'rough');
        for(let j=0;j<3;j++)trim(0x817767,.145-j*.017,.003,.004,x-.016,.822,z-.021+j*.014,'rough');
        trim(0xe5a442,.023,.005,.036,x+.093,.823,z-.047,'rough');
        trim(0xb97b37,.123,.011,.009,x+.015,.826,z+.039,'metal',s*.24);
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.08, 0.72, 0.08, sx * W * 0.38, 0, sz * D * 0.26, 'metal');
      bx(0xd8d0c0, 0.26, 0.02, 0.20, -W * 0.18, 0.80, 0);
      bx(0xd8d0c0, 0.24, 0.02, 0.18, W * 0.15, 0.80, 0.04);
      cy(0xd8d0c0, 0.05, 0.08, 0, 0.80, -D * 0.20, 'rough', 8);
      batch.add(G.cyl,0x4b2c20,'rough',wx,.881,wz-D*.20,0,0,0,.042,.003,.042,true);
      batch.add(RIG.torusG(.026,.006,4,10),0xe4dfc7,'ceramic',wx+.052,.845,wz-D*.20,0,0,0,1,1,1,true);
    } else if (kind === 'reception'){
      bx(C.woodD, W * 0.90, 0.98, D * 0.55, 0, 0, D * 0.12,'wood');
      const ribs=Math.min(18,Math.ceil(W*5));
      for(let j=0;j<ribs;j++)trim(0x915336,W*.58/ribs,.62,.035,
        ((j+.5)/ribs-.5)*.86*W,.405,D*.395+.014,'wood');
      trim(0x433838,W*.92,.095,.046,0,.053,D*.397);
      trim(0xffd791,W*.85,.027,.021,0,.943,D*.405,'emit');
      trim(0x414444,.33,.013,.204,W*.225,1.058,D*.171,'plastic');
      trim(0xffeac5,.279,.009,.174,W*.225,1.069,D*.171,'rough',.12);
      bx(C.woodL, W * 0.96, 0.07, D * 0.62, 0, 0.98, D * 0.12);
      bx(0xb08a4a, W * 0.90, 0.05, 0.04, 0, 0.72, D * 0.42, 'metal');
      bx(0x1a1c20, W * 0.24, 0.30, 0.05, -W * 0.18, 1.05, D * 0.05);
      bx(0x59e0c0, W * 0.19, 0.23, 0.01, -W * 0.18, 1.08, D * 0.03, 'emit');
      bx(0xd8d0c0, W * 0.16, 0.02, 0.12, W * 0.20, 1.00, D * 0.10);
    } else if (kind === 'luggage'){
      const paint=[0x923f30,0x315d66,0xae7137,0x46445d][(o.x*7+o.y*3)&3];
      // 两片箱壳共用一道拉链，两侧轮面绕原脚座装配。
      trim(0x312b2a,W*.588,.014,D*.428,0,.364,0,'rubber');
      for(const s of [-1,1]){
        trim(0x4a3031,.039,.331,D*.428,s*W*.153,.22,0,'cloth');
        trim(0x3a3030,.041,.011,D*.39,s*W*.153,.424,0,'cloth');
        for(const t of [-1,1]){
          const u=s*W*.20,v=t*D*.14;
          for(const face of [-1,1]){
            batch.add(G.cyl,0x25282e,'rubber',wx+u+face*.037,.048,wz+v,0,0,Math.PI/2,.043,.018,.043,true);
            batch.add(G.cyl6,0xa49f90,'metal',wx+u+face*.047,.048,wz+v,0,0,Math.PI/2,.021,.005,.021,true);
          }
          trim(0xc19a5c,.046,.064,.027,s*W*.24,.105,t*D*.205,'metal');
          trim(0x684736,.059,.016,.027,s*W*.24,.145,t*D*.205,'rubber');
          trim(0x4a4140,.013,.012,.006,s*W*.24,.103,t*(D*.205+.014),'metal');
        }
        for(let j=-2;j<=2;j++)trim(shade(paint,1.18),.014,.185,.012,j*.037,.225,s*D*.21,'plastic');
        trim(0xbba268,.051,.054,.023,s*W*.153,.26,D*.218);
        trim(0x21242b,.071,.069,.071,s*W*.2,.034,-D*.14,'plastic');
      }
      trim(0xffe8b4,.116,.084,.011,-W*.043,.23,D*.226,'rough');
      for(let j=0;j<6;j++)trim(0x292e32,.003+(j%3)*.002,.036,.003,-W*.043-.038+j*.013,.238,D*.235,'rough');
      trim(0xb75936,.072,.009,.003,-W*.043,.203,D*.235,'rough');
      trim(0x382e2f,W*.29,.053,.054,0,.59,-D*.18,'plastic');
      bx(paint, W * 0.58, 0.32, D * 0.42, 0, 0.06, 0, 'plastic');
      bx(shade(paint,.78), W * 0.54, 0.04, D * 0.38, 0, 0.38, 0, 'plastic');
      bx(C.metalL, 0.05, 0.28, 0.04, -W * 0.16, 0.30, -D * 0.18, 'metal');
      bx(C.metalL, 0.05, 0.28, 0.04, W * 0.16, 0.30, -D * 0.18, 'metal');
      bx(C.metalL, W * 0.36, 0.04, 0.04, 0, 0.57, -D * 0.18, 'metal');
      for (const sx of [-1, 1]) bx(0x1a1c20, 0.07, 0.07, 0.07, sx * W * 0.20, 0, D * 0.14, 'metal');
    } else if (kind === 'minibar'){
      bx(C.woodD, W * 0.70, 0.92, D * 0.52, 0, 0, 0);
      bx(0x24303a, W * 0.58, 0.68, 0.03, 0, 0.10, D * 0.28, 'glass');
      for (let i = 0; i < 3; i++)
        cy(i === 0 ? 0x8a4a2a : i === 1 ? 0x4a6a3a : 0x5a7a9a, 0.035, 0.22,
          -W * 0.16 + i * W * 0.16, 0.18, D * 0.18, 'glass', 8);
      bx(0xb08a4a, 0.03, 0.12, 0.03, W * 0.24, 0.42, D * 0.30, 'metal');
    } else if (kind === 'pipe'){
      const alongX = w >= h;
      const len = (alongX ? W : D) * 0.94;
      batch.add(G.cyl,0xb98c55,'metal',wx,.531,wz,0,0,0,.048,.19,.048,true);
      batch.add(RIG.torusG(.136,.019,6,18),0xb53c2a,'metal',wx,.622,wz,Math.PI/2,0,0,1,1,1,true);
      for(const a of [0,Math.PI/3,-Math.PI/3])trim(0x982e21,.268,.021,.018,0,.622,0,'metal',a);
      batch.add(G.cyl6,0xc79e5c,'metal',wx,.643,wz,0,0,0,.033,.034,.033,true);
      batch.add(G.cyl,0x405761,'metal',wx,.46,wz,0,0,0,.084,.112,.084,true);
      batch.add(G.cyl6,0x755338,'metal',wx,.531,wz,0,0,0,.063,.039,.063,true);
      batch.add(G.cyl,0x3d3234,'metal',wx,.663,wz,0,0,0,.022,.009,.022,true);
      trim(0xb3a68b,.021,.004,.004,0,.668,0,'metal',.38);
      for(const s of [-1,1]){
        const m=s*Math.min(.14,len*.2);
        for(let j=0;j<6;j++){
          const a=Math.PI*j/3,r=.142*Math.cos(a),t=m+s*.021;
          batch.add(G.cyl6,0xa88e63,'metal',wx+(alongX?t:r),.34+.142*Math.sin(a),wz+(alongX?r:t),
            alongX?0:Math.PI/2,0,alongX?Math.PI/2:0,.011,.014,.011,true);
        }
        batch.add(G.cyl,0x435a60,'metal',wx+(alongX?m:0),.34,wz+(alongX?0:m),
          alongX?0:Math.PI/2,0,alongX?Math.PI/2:0,.155,.032,.155,true);
      }
      batch.add(G.cyl, 0x8a7a5a, 'metal',
        wx,.34,wz,alongX?0:Math.PI/2,0,alongX?Math.PI/2:0,.13,len,.13);
      for (const t of [-0.36, 0.36]){
        batch.add(G.cyl, 0x6a5a44, 'metal',
          wx + (alongX ? len * t : 0), 0.34, wz + (alongX ? 0 : len * t),
          alongX?0:Math.PI/2,0,alongX?Math.PI/2:0,.18,.10,.18);
        bx(C.metalD,alongX?.081:.23,.182,alongX?.23:.081,alongX?len*t:0,0,alongX?0:len*t,'metal');
      }
      bx(C.metalD, alongX ? len : 0.10, 0.10, alongX ? 0.10 : len, 0, 0, 0, 'metal');
    } else if (kind === 'telescope'){
      for (let i = 0; i < 3; i++){
        const a = i * Math.PI * 2 / 3;
        batch.add(G.cyl, C.metalD, 'metal', wx + Math.cos(a) * W * 0.22, 0.35,
          wz + Math.sin(a) * W * 0.22, Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25,
          0.035, 0.75, 0.035);
      }
      batch.add(G.cyl, 0x6a7a8a, 'gloss', wx, 0.92, wz, Math.PI / 2.6, 0, 0.2, 0.28, 1.15, 0.28);
      bx(C.metalD, 0.08, 0.30, 0.08, 0, 0.66, 0, 'metal');
    } else {
      /* 未知 kind 的兜底：矮柜 + 台面，不能抛错。 */
      bx(C.woodD, W * 0.78, 0.72, D * 0.70, 0, 0, 0);
      bx(C.woodL, W * 0.84, 0.06, D * 0.76, 0, 0.72, 0);
      bx(shade(C.woodL, 0.8), W * 0.34, 0.05, 0.02, 0, 0.48, D * 0.36);
    }
  }
  return {dedicated,buildOwnFurniture};
}
