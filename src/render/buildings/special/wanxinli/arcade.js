// 西楼的檐廊、店堂和过街茶园。坐标均为城市米，北面朝油坊街。
// 客梯、楼梯和对应的接触面由楼宇系统布置，各层只留出井口。
function wanxinliArcade(kit){
  const {T,p,box,cyl,mesh,beam,sign,part,tree,city}=kit;
  const {ivory,porcelain,pine,jade,ink,brass,gold,clay,wood,deep,stone,light,glass}=p;
  const pi=Math.PI,oak='bb814e',bamboo='e5ad6c',paper='f7dfac',coal='263635';
  const whiteMetal='b3c4bc',linen='e5d7af';
  const lot=city.getBuilding(city.stationIndex.hubs.get('west').buildingId);
  const floors=lot.floors.slice(0,4);
  const heights=floors.map(f=>f.y),east=[211,211,219.26,226.9];
  const titles=floors.map(f=>f.theme);

  function oval(c,x,y,z,w,h,d,n=10){
    mesh(new T.SphereGeometry(1,n,6).scale(w/2,h/2,d/2),c,x,y,z);
  }
  function plaque(text,x,y,z,w,h,color=pine,front=1){
    box(color,x,y,z,w,h,.074);
    for(const s of [-1,1])box(brass,x,y+s*(h/2-.03),z,w,.034,.087);
    sign(text,x,y,z+.046*front,w-.08,h-.074,front<0?pi:0,color,light);
  }
  // 铺面的牌子从排班表排字，营业与否也由同一套作息驱动。
  function hours(i,title,x,y,z,w,front=-1){
    const range=floors[i].hours.map(t=>CityTime.clock(t/60)).join(' – ');
    box(wood,x,y,z-front*.024,w,.368,.091);
    sign(title+'　'+range,x,y,z+.025*front,w-.052,.313,front<0?pi:0,paper,ink);
  }
  function service(i,day,night){
    part('serving'+i,null,day);
    part('closed'+i,null,night);
  }
  function lantern(x,top,z){
    const y=top-.54;
    cyl(ink,x,top-.125,z,.022,.25);
    oval(clay,x,y,z,.423,.58,.423,12);
    for(const s of [-1,1]){
      cyl(gold,x,y+s*.278,z,.109,.062);
      cyl(ink,x,y+s*.241,z,.139,.017);
      cyl(brass,x,y+s*.21,z,.157,.012);
      cyl(light,x,y+s*.149,z,.188,.031);
    }
    cyl(gold,x,y-.394,z,.02,.166);
  }
  function slab(l,n,r,s,y,h,c){
    box(c,(l+r)/2,y-h/2,(n+s)/2,r-l,h,s-n);
  }
  function floor(i,y,r){
    const t=i===0?.13:i===1?.21:.295,stonework=['e8d7b8','ce9f73','e4cda5','d9b484'][i];
    const lay=(l,n,b,s)=>slab(l,n,b,s,y,t,stonework);
    const holes=i?[lot.court,...[lot.core.stairs,lot.core.elevator].map(q=>
      [q.x-q.w/2,q.y-q.h/2,q.x+q.w/2,q.y+q.h/2])]:[];
    slabPanels3(196,80,211,92,holes,lay);
    if(i>=2){
      lay(211,80,r,89.28);lay(211,89.28,217.23,92);
    }
    // 楼板、铜嵌条和铺装缝同时收在挑空边，避免跨在井口上。
    const stripe=(c,l,n,b,s,h)=>slabPanels3(l,n,b,s,holes,(a,u,v,d)=>slab(a,u,v,d,y+h,h,c));
    const spacing=i===1?.69:1.17;
    for(let x=196+spacing;x<r;x+=spacing)stripe(stone,x,80,x+.014,88,.005);
    for(let z=81.13;z<88;z+=1.14)stripe(stone,196,z,r,z+.013,.006);
    for(const s of [-1,1]){
      const x=203.5+s*.72;
      stripe(brass,x-.021,80.33,x+.021,87.85,.014);
      stripe(pine,x+s*.09-.038,80.33,x+s*.09+.038,87.85,.012);
    }
    if(i){
      const [a,b,c,d]=lot.court;
      for(const side of [-1,1]){
        const x=side<0?a:c,z=side<0?b:d;
        for(const [h,color,t] of [[-.166,jade,.239],[-.041,gold,.057],[.1,pine,.1],[.898,brass,.08]]){
          box(color,x,y+h,(b+d)/2,.136,t,d-b);
          box(color,(a+c)/2,y+h,z,c-a+.13,t,.136);
        }
        box(glass,x,y+.5,(b+d)/2,.038,.737,d-b);
        box(glass,(a+c)/2,y+.5,z,c-a,.737,.038);
        for(let j=0;j<=6;j++)box(pine,a+j*.5,y+.466,z,.061,.88,.061);
        for(let j=1;j<=3;j++)box(pine,x,y+.466,b+j*.5,.061,.88,.061);
      }
    }
    for(const z of [81.15,86.69]){
      box(pine,203.5,y+.012,z,.64,.016,.64,pi/4);
      box(bamboo,203.5,y+.024,z,.4,.012,.4,pi/4);
      box(pine,203.5,y+.035,z,.29,.011,.29,pi/4);
    }
  }
  function frontage(i,y,h){
    wanxinliFrontage(kit,lot,i,y,y+h,(k,x,u,w)=>{
      if(i||k!==2){
        const sill=i?.421:.491,bottom=y+sill,top=y+h-.38;
        box(deep,u,y+sill/2,80.151,w-.24,sill,.216);
        box(wood,u,bottom,80.157,w-.21,.097,.214);
        box(glass,u,(top+bottom)/2,80.215,w-.25,top-bottom,.039);
        for(let j=-2;j<=2;j++){
          const a=u+j*(w-.37)/5;
          box(jade,a,(top+bottom)/2,80.173,.058,top-bottom,.087);
          box(brass,a,y+h-1.019,80.139,(w-.36)/5,.069,.083);
        }
        box(wood,u,top-.012,80.215,w-.24,.192,.157);
        if(k<5)lantern(x+.36,y+h-.79,80.77);
      }
    },east[i]);
  }
  function shell(i,y,r){
    const high=heights[i+1]??14.98,h=high-y,last=i===3;
    const rear=last?211:i>=2?217.23:211,cut=i>=2?89.28:92;
    if(!last)frontage(i,y,h);
    // 外侧砖墙、花格窗和室内木窗台同位。后墙贴在南边界外沿，
    // 客梯和楼梯都朝向 z=88 至 92 的整条公共走廊。
    for(const side of [-1,1]){
      if(last&&side>0)continue;
      const x=side<0?196.121:r-.121,end=side<0?92:cut;
      const count=end===92?4:3,d=(end-80)/count;
      for(let j=0;j<count;j++){
        const z=80+d*(j+.5),height=last?.897:.768;
        box(ivory,x,y+height/2,z,.236,height,d);
        box(pine,x,y+height,z,.255,.095,d);
        if(last)continue;
        box(ivory,x,y+h-.522,z,.242,1.044,d);
        box(ivory,x,y+(h+height-1)/2,z-d/2+.208,.245,h-height-.985,.415);
        box(glass,x,y+(h+height-1)/2,z+.206,.045,h-height-1,d-.389);
        for(let b=-2;b<=2;b++)box(deep,x,y+(h+height-1)/2,z+.21+b*(d-.5)/5,.133,h-height-.984,.056);
        box(wood,x,y+h-1.294,z,.132,.062,d);
        box(brass,x,y+height+.154,z,.15,.056,d);
      }
    }
    const hr=last?.94:h;
    box(ivory,(196+rear)/2,y+hr/2,92.08,rear-196,hr,.16);
    box(jade,(196+rear)/2,y+.293,92.016,rear-196,.541,.065);
    box(pine,(196+rear)/2,y+hr-.077,92.019,rear-196,.131,.19);
    if(i>=2){
      box(ivory,217.122,y+hr/2,90.64,.216,hr,2.72);
      box(pine,217.122,y+hr-.054,90.64,.232,.1,2.72);
      // 茶园保留通往绿线站厅的 1.68 m 开口，门口不设门槛。
      const lengths=last?[[217.23,222.69],[224.37,226.9]]:[[217.23,r]];
      for(const [a,b] of lengths){
        box(ivory,(a+b)/2,y+hr/2,89.156,b-a,hr,.24);
        box(pine,(a+b)/2,y+hr-.074,89.149,b-a,.128,.248);
      }
      if(last){
        slab(222.69,89.28,224.37,89.34,y,.26,stone);
        for(const x of [222.571,224.489])box(pine,x,y+1.63,89.153,.221,3.26,.235);
        plaque('G  南北线   ↑   换乘 R',223.53,y+2.691,89.001,3.25,.584,pine,-1);
        plaque('4F   商街 · 茶园',223.53,y+2.691,89.305,2.83,.583,clay);
      }
    }
    // 首层入门处和每层内侧都能看见楼梯、电梯的实际方向。
    const fascia=last?3.05:2.28,guideZ=i===1?86.96:87.46;
    for(const x of [201.52,205.48])cyl(brass,x,y+(h+fascia)/2,guideZ,.022,h-fascia);
    // 从北门朝南看，东面的电梯在左手边。
    plaque('← 客梯     '+(i+1)+'F  '+titles[i]+'     楼梯 →',203.5,y+fascia,guideZ,4.86,.508,ink,-1);
    sign('← 楼梯     '+(i+1)+'F  '+titles[i]+'     客梯 →',203.5,y+fascia,guideZ+.046,4.78,.434,0,ink,light);
    for(const x of i===1?[198.7,208.3]:[199.56,207.42]){
      for(const s of [-1,1])cyl(brass,x+s*1.794,high-.172,82.929,.024,.34);
      box(deep,x,high-.342,82.929,4.83,.103,.31);
      box(whiteMetal,x,high-.402,82.929,4.58,.039,.202);
    }
    if(i>=2)for(const z of [82.05,85.85,88.29])lantern(211.28,high-.285,z);
    if(last){
      for(const x of [215.48,220.48,224.06]){
        for(const z of [82.14,88.06])cyl(brass,x,high-.116,z,.035,.212);
        box(wood,x,high-.25,85.09,.136,.155,7.3);
        box(light,x,high-.339,85.09,.083,.042,6.87);
      }
    }
  }
  // 梯厅背墙用印坊自印的价目表和套色样张。画框贴墙，梯口留空。
  function gallery(y,printing){
    const menus=[['点 心','鲜虾饺　12','干蒸烧卖　9','流沙包　8'],
      ['早 茶','糯米鸡　10','炸两肠　9','艇仔粥　8'],
      ['茶 位','普洱　4','水仙　4','香片　3']];
    for(let i=0;i<3;i++){
      const x=205.24-i*1.74,c=i===1?clay:pine;
      box(wood,x,y+1.556,91.958,1.41,1.752,.093);
      box(c,x,y+1.556,91.904,1.332,1.665,.038);
      box(paper,x,y+1.556,91.877,1.207,1.529,.031);
      if(!printing){
        sign(menus[i][0],x,y+2.077,91.853,1.151,.355,pi,c,light);
        for(let j=1;j<4;j++)sign(menus[i][j],x,y+2.034-.304*j,91.851,1.061,.242,pi,paper,ink);
      }else{
        mesh(new T.CircleGeometry(.223,18).rotateY(pi),clay,x+.25-i*.25,y+1.923,91.847);
        for(let j=-3;j<=3;j++){
          const u=x+j*.149,h=.224+((i*5+j*2+6)%7)*.087;
          box(j%2?jade:deep,u,y+1.128+h/2,91.844,.147,h,.013);
          for(let k=0;k<3&&k*.133+.16<h;k++)box(paper,u,y+1.252+.133*k,91.834,.073,.041,.008);
        }
        sign(['西关朝市','海湾烟雨','渡口晚照'][i],x,y+.949,91.847,.941,.183,pi,paper,ink);
      }
      box(brass,x,y+2.524,91.807,.811,.078,.204);
      box(light,x,y+2.478,91.784,.755,.031,.138);
    }
  }
  function counter(x,y,z,w,c){
    box(ink,x,y+.09,z,w-.25,.18,.868);
    box(c,x,y+.493,z,w-.108,.69,1.01);
    box(wood,x,y+.844,z,w-.045,.076,1.07);
    box(bamboo,x,y+.91,z,w,.08,1.1);
    for(const s of [-1,1]){
      box(brass,x,y+.807,z+s*.515,w-.092,.047,.041);
      const bays=Math.round(w/.58);
      for(let k=0;k<bays;k++){
        const a=x+(k+.5-bays/2)*(w-.147)/bays;
        box(c===wood?oak:jade,a,y+.456,z+s*.506,(w-.147)/bays-.05,.521,.029);
        box(gold,a,y+.611,z+s*.534,.141,.027,.034);
      }
    }
  }
  function bench(x,y,z,w){
    box(ink,x,y+.071,z,w-.12,.142,.597);
    box(jade,x,y+.487,z,w-.067,.744,.643);
    for(let k=0;k<3;k++){
      const a=x+(k-1)*(w-.096)/3;
      box(pine,a,y+.473,z-.329,(w-.184)/3,.625,.036);
      box(brass,a,y+.697,z-.355,.172,.034,.024);
    }
    box(whiteMetal,x,y+.893,z,w,.084,.714);
    box(whiteMetal,x,y+1.088,z+.325,w,.349,.047);
  }
  function sink(x,y,z){
    box(whiteMetal,x,y+.95,z,1.01,.044,.548);
    box('587776',x,y+.973,z,.919,.013,.471);
    cyl(ink,x-.244,y+.982,z,.054,.009,.054,8);
    cyl(whiteMetal,x+.162,y+1.16,z+.25,.032,.436);
    box(whiteMetal,x+.162,y+1.36,z+.125,.062,.058,.281);
    cyl(whiteMetal,x+.162,y+1.319,z,.034,.086);
    box(ink,x+.162,y+1.147,z+.236,.21,.031,.034);
    // 带箅子的地漏贴地，留出操作水池所需的整条通道。
    box(whiteMetal,x,y+.009,z-.699,.296,.018,.296);
    for(let k=-2;k<=2;k++)box('596663',x+.05*k,y+.02,z-.699,.023,.008,.226);
  }
  function towel(x,y,z,c=linen,front=-1){
    box(c,x,y+.009,z-front*.126,.331,.018,.262);
    box(c,x,y-.15,z,.331,.317,.019);
    for(const v of [.248,.278])box(jade,x,y-v,z+front*.012,.331,.013,.008);
  }
  // 货架背靠楼梯井。较深的下层收大纸包，上半部用浅格放报刊或刚印完的活件。
  function paperRack(y,printing){
    const x=198.5,z=84.62;
    box(wood,x,y+1.075,z+.315,2.826,2.148,.077);
    for(const s of [-1,1])box(wood,x+s*1.384,y+1.074,z,.078,2.148,.71);
    for(const h of [.12,.593,1.046,1.49,2.11])box(oak,x,y+h,z,2.749,.078,.692);
    for(const a of [-.47,.47])box(wood,x+a,y+1.105,z,.062,1.94,.675);
    for(let k=0;k<3;k++)for(let j=0;j<3;j++){
      const u=x+(k-1)*.908,h=y+[.159,.632,1.085][j];
      for(let q=0;q<1+(j+2*k)%3;q++){
        const a=u+(q%2?.02:-.015);
        box(q===1?linen:paper,a,h+.053+.109*q,z,.694,.106,.496);
        box(printing?jade:clay,a-.061,h+.054+.109*q,z,.077,.109,.505);
        box(stone,a+.199,h+.054+.109*q,z,.034,.109,.505);
      }
    }
    for(let k=0;k<3;k++){
      const a=x+(k-1)*.908;
      box(paper,a,y+1.773,z-.122,.65,.488,.05);
      box(wood,a,y+1.583,z-.184,.776,.103,.067);
      if(printing){
        box(k===1?jade:clay,a,y+1.779,z-.151,.54,.382,.012);
        sign(['囍','福','春'][k],a,y+1.807,z-.16,.399,.32,pi,k===1?jade:clay,paper);
      }else{
        sign(['海湾早报','西关街坊','码头商讯'][k],a,y+1.919,z-.151,.603,.143,pi,paper,k?ink:clay);
        box(deep,a+.146,y+1.749,z-.151,.27,.172,.012);
        for(let t=0;t<4;t++)box('726957',a-.134,y+1.808-t*.046,z-.151,.227,.018,.012);
      }
    }
  }
  function cupStack(x,y,z,n){
    for(let j=0;j<n;j++)cyl(porcelain,x,y+.044+j*.054,z,.088,.089,.132,10);
    cyl(jade,x,y+.09+(n-1)*.054,z,.11,.008,.11,10);
  }
  function workLamp(i){
    const y=(heights[i+1]??14.98)-.423;
    for(const x of i===1?[198.7,208.3]:[199.56,207.42])box(light,x,y,82.929,4.51,.012,.19);
  }
  function teapot(x,y,z,c=porcelain){
    cyl(c,x,y+.044,z,.109,.088,.149);
    oval(c,x,y+.139,z,.326,.226,.326,12);
    cyl(jade,x,y+.234,z,.128,.036,.091);
    cyl(gold,x,y+.273,z,.038,.055);
    beam(c,[x-.092,y+.068,z],[x-.198,y+.154,z],.093);
    beam(c,[x-.179,y+.149,z],[x-.243,y+.241,z],.069);
    mesh(new T.TorusGeometry(.077,.017,5,10),c,x+.149,y+.144,z);
  }
  function table(x,y,z){
    cyl(pine,x,y+.047,z,.35,.094,.29);
    cyl(wood,x,y+.405,z,.154,.675,.104);
    cyl(wood,x,y+.745,z,.749,.127,.808,20);
    cyl(bamboo,x,y+.821,z,.719,.028,.719,20);
    for(let i=0;i<4;i++){
      const a=i*pi/2+.38,dx=Math.cos(a),dz=Math.sin(a),sx=x+1.075*dx,sz=z+1.075*dz;
      cyl(wood,sx,y+.256,sz,.169,.493,.123,8);
      cyl(jade,sx,y+.508,sz,.266,.085,.251,12);
    }
  }
  function teaService(x,y,z,k){
    // 同一批茶位里有散客、合桌和还没收的空盅。桌沿不摆满四份一模一样的点心。
    if(k===2){cupStack(x-.41,y+.835,z+.14,3);return;}
    cyl(jade,x,y+.843,z,.265,.016);
    teapot(x,y+.851,z,k===3?clay:porcelain);
    for(let i=0;i<[2,1,0,3,2][k];i++){
      const a=(i===1?2:i===2?3:0)*pi/2+.38+.13*k,dx=Math.cos(a),dz=Math.sin(a);
      const u=x+dx*.489,v=z+dz*.489;
      cyl(porcelain,u,y+.848,v,.106,.027);
      cyl(porcelain,u,y+.898,v,.043,.084,.074);
      cyl(i||k===1?'995426':'d3c4a6',u,y+.941,v,.059,.008);
    }
    if(k===1||k===3){
      cyl(porcelain,x,y+.852,z-.466,.156,.035,.183);
      dumpling(x,y+.87,z-.466,k);
      for(const d of [-1,1])box(oak,x+.245+d*.022,y+.846,z-.438,.017,.019,.32,-.27);
    }
  }
  function dumpling(x,y,z,index){
    const c=index%2?'fff2ce':'eebc84';
    oval(c,x,y+.084,z,.184,.156,.186,8);
    cyl(c,x,y+.147,z,.049,.066,.03,7);
    cyl(clay,x,y+.181,z,.016,.01,.016,6);
  }
  function basket(x,y,z,n,open){
    for(let j=0;j<n;j++){
      const t=y+j*.205;
      cyl(oak,x,t+.098,z,.303,.198,.314,18);
      for(const h of [.034,.186])cyl(bamboo,x,t+h,z,.324,.039,.324,18);
      box(wood,x,t+.098,z-.313,.119,.058,.025);
    }
    const high=y+n*.205;
    if(open){
      cyl(paper,x,high,z,.278,.022);
      for(let k=0;k<4;k++)dumpling(x+(k%2-.5)*.203,high,z+(Math.floor(k/2)-.5)*.204,k);
    }else{
      cyl(bamboo,x,high+.04,z,.328,.087,.256,18);
      for(let i=-2;i<=2;i++)box(oak,x+i*.082,high+.089,z,.022,.018,.475-.057*Math.abs(i));
      box(wood,x,high+.119,z,.182,.048,.042);
    }
  }
  function kitchen(y){
    gallery(y,false);
    counter(199.6,y,82.7,4.8,pine);
    counter(207.4,y,82.7,4.8,wood);
    paperRack(y,false);
    bench(209,y,85.62,2.08);
    sink(208.56,y,85.62);
    towel(209.72,y+.935,85.252);
    // 水池上方的釉砖、挂勺和洗净的蒸盘都在后厨一侧。
    box('e2dfc0',209,y+1.536,85.93,2.04,1.227,.067);
    for(let k=0;k<3;k++)box('b8b496',209,y+1.31+.233*k,85.889,2.02,.012,.012);
    box(brass,209,y+1.868,85.806,1.887,.04,.042);
    for(const a of [208.117,209.883])box(brass,a,y+1.868,85.85,.049,.056,.106);
    for(let k=0;k<3;k++){
      const u=209.18+k*.265;
      cyl(k===1?wood:whiteMetal,u,y+1.676,85.766,.025,.407);
      oval(k===1?oak:whiteMetal,u,y+1.427,85.737,.197,.219,.101);
    }
    for(let j=0;j<4;j++)cyl(whiteMetal,209.318,y+.955+.037*j,85.52,.196,.04,.246);
    plaque('虾饺　烧卖　流沙包',209,y+2.016,85.865,1.915,.262,ink,-1);
    plaque('茶 票 局',199.6,y+.487,82.118,1.722,.404,clay,-1);
    hours(0,'早市',207.4,y+.487,82.137,2.389);
    const top=y+.95;
    for(let q=0;q<3;q++){
      const x=197.72+.621*q;
      box(wood,x,top+.04,82.7,.584,.08,.745);
      for(let j=0;j<3+q;j++){
        const v=top+.122+j*.089;
        box(j%2?paper:ivory,x,v,82.7,.463,.081,.666,j*.048);
        box(j%2?clay:jade,x,v+.004,82.7,.117,.087,.676,j*.048);
      }
    }
    box(deep,200,top+.063,82.7,1.03,.126,.785);
    for(const s of [-1,1])box(brass,200+s*.402,top+.217,82.7,.061,.331,.424);
    part('roll',[200,top+.327,82.7],()=>{
      mesh(new T.CylinderGeometry(.225,.225,.702,20).rotateZ(pi/2),paper,200,top+.327,82.7);
      mesh(new T.CylinderGeometry(.079,.079,.83,12).rotateZ(pi/2),wood,200,top+.327,82.7);
      box(ivory,200,top+.237,82.39,.678,.029,.362,0,0,-.81);
      for(let i=0;i<4;i++)box(i===2?clay:pine,200,top+.178+i*.046,82.315+i*.044,.35,.026,.022,0,0,-.81);
    });
    cyl(jade,201.291,top+.139,82.7,.148,.274,.127);
    for(let i=-2;i<=2;i++)box(i===1?clay:wood,201.291+i*.052,top+.303,82.7,.033,.468,.034,0,-i*.12);
    // 盖章处，旧印色已蹭到桌面。
    box(wood,200.834,top+.026,82.573,.307,.052,.267,.13);
    box(clay,200.834,top+.054,82.573,.281,.009,.239,.13);
    box(oak,200.891,top+.044,82.893,.137,.088,.137,-.16);
    cyl(wood,200.891,top+.156,82.893,.029,.144,.052,8);
    for(const t of [0,.152])box('ba7141',200.65+t,top+.003,82.306,.106,.006,.053,.24+t);
    for(const s of [-1,1]){
      box(ink,207.4+s*.808,top+.031,82.7,.302,.062,.836);
      for(let i=-2;i<=2;i++)box('aba696',207.4+s*.808,top+.073,82.7+i*.164,.255,.021,.081);
    }
    part('breakfast',null,()=>basket(205.827,top,82.7,2,false));
    cyl(ink,207.4,top+.074,82.7,.443,.147,.416);
    cyl(gold,207.4,top+.155,82.7,.418,.032);
    part('steam',[207.4,top+.453,82.7],()=>basket(207.4,top+.171,82.7,3,false));
    // 小木牌随摊档翻面，留在营业时间旁。收档时撤下点心、盖好竹屉。
    service(0,()=>{
      workLamp(0);
      plaque('开 档',205.65,y+.487,82.118,.798,.364,clay,-1);
      basket(208.973,top,82.7,1,true);
    },()=>{
      plaque('收 市',205.65,y+.487,82.118,.798,.364,ink,-1);
      basket(208.973,top,82.7,1,false);
      towel(205.27,top,82.14);
    });
  }
  function workshop(y){
    gallery(y,true);
    const top=y+.95;
    for(const x of [198.7,208.3])counter(x,y,82.7,3.8,wood);
    paperRack(y,true);
    bench(209,y,85.62,2.08);
    sink(209.489,y,85.61);
    towel(208.241,y+.935,85.252,'9fb7a6');
    hours(1,'木版印坊',198.7,y+.468,82.137,2.538);
    const x=198.7;
    box(pine,x,top+.064,82.7,2.15,.128,.933);
    for(const s of [-1,1]){
      box(ink,x+s*.967,top+.568,82.7,.129,1.136,.181);
      box(brass,x+s*.967,top+.188,82.7,.192,.206,.302);
    }
    box(jade,x,top+1.059,82.7,2.228,.159,.258);
    cyl(gold,x,top+.883,82.7,.081,1.02);
    for(let j=0;j<5;j++)cyl(oak,x,top+.53+j*.085,82.7,.097,.028);
    box(ink,x,top+1.348,82.7,1.35,.072,.076);
    box(deep,x,top+.383,82.7,1.712,.125,.744);
    part('press',[x,top+.214,82.7],()=>{
      box(wood,x,top+.188,82.7,1.602,.113,.718);
      box(clay,x,top+.264,82.7,1.475,.046,.631);
      for(let i=-3;i<=3;i++)box(gold,x+i*.195,top+.295,82.7,.057,.024,.452-Math.abs(i)*.044,pi*.25);
    });
    for(const s of [-1,1]){
      const u=208.3+s*1.225;
      box(ink,u,top+.062,82.7,.89,.124,.654);
      box(s===1?clay:jade,u,top+.127,82.7,.777,.018,.528);
      mesh(new T.CylinderGeometry(.093,.093,.55,12).rotateZ(pi/2),coal,u,top+.224,82.743);
      box(oak,u,top+.221,82.511,.075,.065,.43);
      for(let j=0;j<3;j++)cyl(s===1?'ac5940':'427164',u-.28+.119*j,top+.004,82.276+(j%2)*.056,
        j?.024:.049,.008,undefined,7);
    }
    for(let i=0;i<4;i++)box(paper,197.198,top+.025+.05*i,82.7,.564,.05,.735,.043*i);
    box(oak,200.222,top+.029,82.916,.527,.058,.25);
    for(let k=0;k<3;k++)box(ink,200.078+.129*k,top+.069,82.823,.047,.031,.378,.08);
    part('ink',[208.3,top+.233,82.7],()=>{
      cyl(pine,208.3,top+.232,82.7,.231,.46,.297);
      cyl(brass,208.3,top+.459,82.7,.303,.037);
      cyl('1d232f',208.3,top+.482,82.7,.267,.018);
      mesh(new T.TorusGeometry(.292,.017,5,16,pi),ink,208.3,top+.411,82.7);
      for(const k of [-1,1])box(bamboo,208.3+k*.118,top+.585,82.7,.046,.557,.043,0,-k*.206);
    });
    // 高处的晾印绳保留两幅隔夜样张。干透的活件按颜色扎好，送到对面纸架。
    for(const u of [205.44,209.82])cyl(wood,u,y+2.819,85.626,.019,.224);
    beam(wood,[205.44,y+2.71,85.626],[209.82,y+2.71,85.626],.031);
    function print(j){
      const u=205.94+.847*j;
      box(paper,u,y+2.39,85.626,.522,.64,.019);
      box(oak,u,y+2.662,85.611,.046,.127,.061);
      mesh(new T.CircleGeometry(.078,12).rotateY(pi),clay,u-.101,y+2.533,85.611);
      for(const k of [-1,0,1])box(j%2?jade:deep,u+k*.109,y+2.268,85.61,.085,.244-.081*Math.abs(k),.012);
    }
    print(0);print(1);
    service(1,()=>{
      workLamp(1);
      for(let j=2;j<5;j++)print(j);
      plaque('来 稿 登 记',208.3,y+.468,82.118,1.728,.398,pine,-1);
      // 套印中的另一叠纸只压住一角，留出看样的位置。
      box(paper,208.573,y+.949,85.596,.53,.027,.424,-.18);
      box(clay,208.602,y+.965,85.605,.343,.008,.255,-.18);
      box(ink,208.411,y+.987,85.746,.193,.046,.066,-.18);
    },()=>{
      plaque('今 日 封 版',208.3,y+.468,82.118,1.728,.398,ink,-1);
      for(const x of [207.075,209.525]){
        box(linen,x,top+.333,82.7,.882,.041,.719);
        for(const s of [-1,1])box(linen,x+s*.424,top+.214,82.7,.032,.22,.719);
        box(linen,x,top+.214,83.044,.853,.22,.031);
      }
    });
  }
  function dining(y){
    const tables=[[198.5,83.25],[211.68,88.74],[208,83.25],[213.3,83.25],[216.85,83.25]];
    for(const [x,z] of tables)table(x,y,z);
    counter(204.85,y,90.77,2.9,jade);
    teapot(204.057,y+.95,90.77);
    part('pastry',null,()=>basket(204.87,y+.95,90.77,1,false));
    hours(2,'茶市',204.85,y+.49,90.207,2.317);
    // 客梯以东留给收碗、沥水和备茶。收市后擦净桌面，洗过的杯碟留在沥水架上。
    const wash=91.58;
    bench(213.4,y,wash,3.68);
    sink(212.258,y,wash);
    towel(212.978,y+.935,wash-.368);
    for(const s of [-1,1])box(whiteMetal,214.162,y+.957,wash+s*.195,1.643,.044,.052);
    for(let n=0;n<9;n++)box(whiteMetal,213.407+.188*n,y+.992,wash,.032,.029,.491);
    for(let n=0;n<5;n++){
      const a=213.593+n*.188;
      mesh(new T.CylinderGeometry(.154,.19,.069,12).rotateZ(-1.23),porcelain,a,y+1.186,wash);
    }
    for(const x of [212.175,214.624]){
      box(jade,x,y+1.923,91.962,2.268,.913,.095);
      box(oak,x,y+1.522,91.824,2.315,.123,.263);
      for(let k=-2;k<=2;k++){
        const u=x+k*.419;
        box(k%2?oak:wood,u,y+1.929,91.814,.366,.688,.202);
        box(paper,u,y+1.943,91.711,.305,.152,.012);
        box(ink,u,y+1.945,91.696,.114,.039,.024);
      }
    }
    part('plates',[205.74,y+1.17,90.77],()=>{
      for(let k=0;k<6;k++){
        const h=y+.95+k*.074;
        cyl(porcelain,205.74,h+.034,90.77,.194,.068,.325,20);
        cyl(jade,205.74,h+.067,90.77,.323,.012,.324,20);
        cyl(porcelain,205.74,h+.076,90.77,.284,.011,.292,20);
      }
      // 小食跟随整摞碟的局部坐标，收盘时只留下干净的瓷碟。
      part('plateOrder',null,()=>{
        for(let k=0;k<3;k++)dumpling(.136*Math.cos(k*2.094),.225,.136*Math.sin(k*2.094),k);
      });
    });
    const x=214.34,z=87.46;
    part('cart',[x,y+.588,z],()=>{
      for(const s of [-1,1])for(const t of [-1,1]){
        const u=x+s*.703,v=z+t*.352;
        mesh(new T.CylinderGeometry(.121,.121,.076,12).rotateX(pi/2),ink,u,y+.128,v);
        mesh(new T.CylinderGeometry(.064,.064,.085,10).rotateX(pi/2),gold,u,y+.128,v);
        cyl(brass,u,y+.649,v,.034,.903);
      }
      for(const h of [.25,.941]){
        box(wood,x,y+h,z,1.667,.096,.865);
        for(const s of [-1,1])box(gold,x,y+h+.07,z+s*.417,1.676,.126,.038);
      }
      for(const h of [.299,.991]){
        basket(x-.41,y+h,z,h<.5?2:1,false);
        basket(x+.399,y+h,z,1,false);
      }
      box(jade,x+.704,y+1.105,z,.097,.081,.838);
    });
    service(2,()=>{
      workLamp(2);
      tables.forEach(([x,z],k)=>teaService(x,y,z,k));
      cupStack(204.406,y+.95,90.496,3);
      plaque('虾饺皇　豉汁凤爪　叉烧包',204.85,y+2.084,91.97,3.174,.482,clay,-1);
    },()=>{
      plaque('茶市已收',204.85,y+2.084,91.97,3.174,.482,ink,-1);
      towel(204.849,y+.95,90.211);
      for(const x of [214.603,214.909])cupStack(x,y+1.007,wash,5);
    });
  }
  function garden(y){
    const tables=[[198.61,83.35],[213.08,82.47],[216.39,82.47],[219.73,82.47]];
    for(const [x,z] of tables)table(x,y,z);
    box(wood,208.95,y+.257,80.591,25.1,.514,.68);
    box('675140',208.95,y+.524,80.591,24.94,.055,.572);
    for(let j=0;j<8;j++)tree(197.683+j*3.19,y+.55,80.603,1.643+.18*(j%3));
    // 花槽的滴灌管折回茶柜边，阀门从背柜一侧操作。
    box(deep,208.964,y+.442,80.945,25.09,.045,.047);
    for(let k=0;k<8;k++){
      const u=197.683+k*3.19;
      cyl(brass,u,y+.493,80.947,.027,.122,.027,8);
      box(deep,u,y+.549,80.83,.041,.038,.238);
    }
    mesh(new T.TorusGeometry(.091,.016,5,12),clay,221.283,y+.448,81.008);
    box(brass,221.283,y+.448,80.981,.178,.038,.084);
    const back=223.53;
    box(pine,back,y+.834,80.347,4.042,1.668,.078);
    for(const a of [-1.994,-.656,.656,1.994])box(wood,back+a,y+.824,80.628,.057,1.648,.617);
    for(const h of [.121,.651,1.122,1.635])box(oak,back,y+h,80.629,4.057,.072,.652);
    for(let k=0;k<6;k++){
      const u=221.86+.668*k;
      box(k%3?linen:stone,u,y+.355,80.639,.599,.393,.478);
      box(jade,u,y+.337,80.883,.166,.143,.017);
      for(const j of [0,1]){
        const v=y+(j?1.158:.687);
        cyl([clay,pine,'646458'][k%3],u,v+.147,80.655,.173,.294,.189,10);
        cyl(bamboo,u,v+.313,80.655,.195,.042,.195,10);
        box(paper,u,v+.159,80.836,.102,.174,.018);
      }
    }
    counter(224.02,y,82.94,3.84,jade);
    hours(3,'茶园',224.02,y+.486,83.505,2.387,1);
    box(wood,225.147,y+.981,82.941,1.367,.062,.685);
    for(let k=-4;k<=4;k++)box(oak,225.147+.14*k,y+1.021,82.941,.128,.019,.646);
    teapot(225.391,y+1.03,82.94,clay);
    teapot(222.702,y+.95,82.94);
    box(wood,223.53,y+.901,80.932,2.242,.329,.038);
    service(3,()=>{
      workLamp(3);
      tables.forEach(([x,z],k)=>teaService(x,y,z,4-k));
      cupStack(224.815,y+1.03,82.94,3);
      basket(223.324,y+.95,82.94,1,true);
      sign('单丛　龙井　六堡',223.53,y+.901,80.955,2.19,.299,0,pine,paper);
    },()=>{
      towel(223.341,y+.95,83.5,linen,1);
      sign('茶园打烊',223.53,y+.901,80.955,2.19,.299,0,ink,paper);
    });
    part('tea',[224.02,y+1.287,82.94],()=>{
      cyl(pine,224.02,y+1.218,82.94,.238,.535,.271,18);
      cyl(paper,224.02,y+1.252,82.94,.272,.268,.279,18);
      cyl(brass,224.02,y+1.488,82.94,.289,.066,.291,18);
      cyl(jade,224.02,y+1.558,82.94,.286,.088,.243,18);
      cyl(gold,224.02,y+1.625,82.94,.064,.078);
      box(clay,224.02,y+1.255,83.212,.153,.166,.028,0,pi*.25);
    });
    part('pot',[218.9,y+.345,88.26],()=>{
      cyl(clay,218.9,y+.307,88.26,.295,.614,.417,14);
      cyl(brass,218.9,y+.607,88.26,.439,.089,.447,14);
      cyl('684733',218.9,y+.654,88.26,.391,.031);
      for(let j=0;j<9;j++){
        const a=j*2.406;
        mesh(new T.SphereGeometry(1,7,4).scale(.098,.42,.119),j%2?'689659':'99af61',
          218.9+.194*Math.cos(a),y+.904+(j%3)*.077,88.26+.194*Math.sin(a),-a,-.647);
      }
    });
  }
  const uses=[kitchen,workshop,dining,garden];
  heights.forEach((y,i)=>part('f'+(i+1),null,()=>{
    floor(i,y,east[i]);shell(i,y,east[i]);uses[i](y);
  }));
}

// 从首次触发时间还原姿态，避免离开站房或重进一层时把已经摔碎的东西摆回去。
function wanxinliArcadePose(parts,state,now,open){
  for(let i=0;i<4;i++){
    const trading=open[i];
    parts['serving'+i].visible=trading;
    parts['closed'+i].visible=!trading;
  }
  parts.plateOrder.visible=open[2];
  for(const key of ['roll','steam','press','ink','plates','cart','tea','pot']){
    const g=parts[key];
    if(!g)continue;
    const hit=state?.hits?.[key],elapsed=now-hit;
    const origin=g.userData.arcadeOrigin??=g.position.clone();
    g.visible=true;
    g.position.copy(origin);g.rotation.set(0,0,0);
    if(!Number.isFinite(hit)||hit<0||elapsed<0)continue;
    if(elapsed>=.7){g.visible=false;continue;}
    const t=elapsed,u=t/.7;
    if(key==='pot'||key==='cart'){
      // 先绕花盆底边或前轮轴倾覆，再交给通用的碎片效果。
      const cart=key==='cart',h=cart?.588:.345,d=cart?.352:.295;
      const a=u*u*(cart?1.68:1.95);
      g.rotation.x=-a;
      g.position.y+=h*(Math.cos(a)-1)+d*Math.sin(a);
      g.position.z+=-d*(1-Math.cos(a))-h*Math.sin(a)-(cart?.42*u:0);
    }else{
      // 印版先平移滑出压杆。纸卷、墨桶和器皿越过台沿后再下落。
      const direction=key==='tea'?1:-1,drop=Math.max(0,t-.247);
      g.position.z+=direction*(key==='roll'?2.67:2.24)*t;
      g.position.y+=(key==='steam'?1.02:0)*drop-4.905*drop*drop;
      g.rotation.x=direction*(key==='roll'?8.17*t:drop*(key==='plates'?3.56:5.44));
      g.rotation.y=key==='roll'?0:drop*(key==='press'?.36:1.18);
    }
  }
}
