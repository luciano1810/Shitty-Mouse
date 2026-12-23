// Shop coordinates are measured from the centre of the tenancy. +v faces
// the atrium. The same transform places the equipment, fittings and solids.
const BAY_INTERIORS=(()=>{
  const ox=619.464737,oz=221,pi=Math.PI;
  const oak=0xb78359,ash=0xdab990,milk=0xefe8d9,brass=0xc49b60,metal=0x233f45,lamp=0xffe7ad;
  const tenants=[
    [['花屿','F L O R I S T',0x386654,'plantPot','rose'],['潮间咖啡','C O F F E E',0x684438,'coffeeCounter','tea'],
     ['湾城书报','B O O K S',0x3e586d,'newsRack'],['麦穗烘焙','B A K E R Y',0x994c33,'coffeeCounter','bao'],
     ['湾角便利','M I N I   M A R T',0x156451,'vendingIndoor'],['安心药房','P H A R M A C Y',0x357784,'waterDispenser']],
    [['现场录音','S T U D I O',0x503454,'powerBank'],['回声唱片','R E C O R D S',0x2c4757,'newsRack'],
     ['数码工坊','D I G I T A L',0x345978,'powerBank'],['纸上设计','D E S I G N',0x935b43,'drawerUnit'],
     ['限定放映','C I N E M A',0x673959,'vendingIndoor'],['海岸展廊','G A L L E R Y',0x2f615a,'deskBell']],
    [['雪顶甜品','D E S S E R T',0x95524f,'coffeeCounter','ice'],['山岚茶室','T E A',0x486455,'coffeeCounter','tea'],
     ['港湾小馆','B I S T R O',0x345267,'deskBell'],['巷口面馆','N O O D L E S',0x893e2a,'waterDispenser'],
     ['蒸点小厨','D I M   S U M',0x94542e,'coffeeCounter','bao'],['鲜榨果汁','J U I C E',0x527342,'vendingIndoor']]
  ];
  function store(l,i){
    const s=i<3?-1:1, x=ox-s*(i%3===1?25:19), z=oz+8*(1-i%3);
    return {s,x,z,style:tenants[l][i]};
  }
  function devices(plan){
    const l=plan.level-2;
    return tenants[l].map(([, , ,type,theme],i)=>{
      const {s,x,z}=store(l,i),cx=x-s*1.39-plan.x0,cy=z-plan.y0;
      return {x:Math.floor(cx),y:Math.floor(cy),cx,cy,type,theme,rot:s*pi/2};
    });
  }
  function plant(k,x,y,z,size=1){
    k.cyl(x,y+.225*size,z,.23*size,.45*size,milk,'stone',0,0,1.22);
    k.cyl(x,y+.451*size,z,.251*size,.021,0x534338);
    for(let j=0;j<6;j++){
      const a=j*1.047;
      k.ellipse(x+.14*size*Math.sin(a),y+(.7+.07*(j%3))*size,z+.14*size*Math.cos(a),
        .23*size,.65*size,.16*size,[0x57815b,0x82a55a,0x326757][j%3],'stone',a,.42);
    }
  }
  function racks(k,u,y,v,w,seed,type){
    const colors=[0xe6b755,0x9f4133,0xe7e0b9,0x538974,0x52748a,0xde8153];
    const n=type==='cover'?4:7;
    for(let j=0;j<3;j++){
      const h=y+.37*j;
      k.box(u,h,v,w,.044,.33,ash);
      k.box(u,h,v+.158,w,.048,.025,brass);
      for(let a=0;a<n;a++){
        const x=u+w*((a+.5)/n-.5),idx=(a+j*3+seed)%6;
        const c=colors[idx],d=w/n*.83;
        if(type==='cover'){
          k.box(x,h+.164,v,d,.282,.063,c);
          k.box(x,h+.202,v+.034,d*.73,.028,.012,milk);
          k.cyl(x,h+.122,v+.04,.048,.012,metal,'stone',pi/2);
        }else if(type==='bakery'){
          k.ellipse(x,h+.108,v,d,.16,.193,idx%2?0xdfac61:0xb96f36);
        }else{
          const height=.211+.025*(idx%4);
          k.box(x,h+.025+height/2,v,d,height,.172,c);
          k.box(x,h+.15,v+.087,d*.81,.081,.009,milk);
          if(j===1)k.box(x,h+.038+height,v,d*.53,.03,.095,metal);
        }
      }
    }
  }
  function shop(k,l,i,solid){
    const {x,z,s,style:[name,en,c]}=store(l,i),y=l*3.6+(l?0:.038);
    const high=l===2?2.54:3.16;
    const style=l===1||!l&&i===2?'cover':l===2||i===3?'bakery':'box';
    const block=(u,v,w,d,h)=>solid(ox-x-s*v,y+h/2,oz-z+s*u,d,h,w);
    k.at(x,y,z,s*pi/2,()=>{
      k.box(0,.007,0,6.43,.014,8.93,l===1?0x81766c:0xbc9c74);
      k.box(0,high/2,-4.45,6.6,high,.16,metal);
      k.box(0,high-.052,0,6.65,.1,9,milk);
      block(0,-4.45,6.6,.16,high);
      for(const side of [-1,1]){
        k.box(side*3.23,high/2,0,.14,high,9,0xe0d8c9);
        block(side*3.23,0,.14,9,high);
        k.box(side*1.94,high-.12,.2,.1,.036,7.38,lamp,'emit');
        // Recessed retail displays flank the opening. Leave the centre clear
        // from the gallery to the usable machine near the rear counter.
        const u=side*2.29;
        k.box(u,1.05,4.04,1.75,2.1,.086,c);
        k.box(u,.31,4.32,1.75,.61,.57,c);
        k.box(u,.1,4.613,1.75,.083,.036,metal);
        k.box(u,1.989,4.35,1.75,.068,.49,oak);
        k.box(u,1.94,4.37,1.56,.026,.18,lamp,'emit');
        for(const a of [-.84,.84])k.box(u+a,1.11,4.34,.059,2.22,.59,oak);
        if(!l&&i===0){
          for(const a of [-.48,0,.48])plant(k,u+a,.61,4.32,.84);
        }else racks(k,u,.677,4.34,1.61,i+(side+1),style);
        block(u,4.325,1.76,.61,2.21);
        if(l<2){
          k.box(side*1.48,.433,1,.86,.85,3.25,c);
          k.box(side*1.48,.89,1,.92,.068,3.3,ash);
          for(let a=-3;a<=3;a++){
            const f=(a+3+i)%3;
            k.box(side*1.48,1.081,1+a*.396,.46,.31,.28,[milk,brass,metal][f]);
            k.box(side*1.48,1.167,1.146+a*.396,.33,.056,.016,c);
          }
          block(side*1.48,1,.92,3.3,1.24);
        }else{
          k.box(side*1.34,.23,1,.49,.46,.5,oak);
          k.box(side*1.34,.49,1,.58,.085,.58,c);
          k.box(side*1.6,.712,1,.085,.46,.56,c);
          block(side*1.34,1,.63,.6,.94);
        }
      }
      if(l===2){
        k.cyl(0,.42,1,.12,.84,metal);
        k.cyl(0,.87,1,.75,.08,ash);
        block(0,1,1.5,1.5,.91);
        for(const a of [-.38,.38])k.cyl(a,.943,1,.19,.073,milk);
      }
      k.box(0,.53,-2.68,4.23,1.03,1.16,c);
      k.box(0,1.076,-2.68,4.31,.076,1.23,ash);
      block(0,-2.68,4.31,1.23,1.12);
      for(const side of [-1,1]){
        racks(k,side*1.67,1.13,-3.93,1.91,i,style);
        k.box(side*1.6,1.29,-2.46,.59,.35,.071,metal);
        k.box(side*1.6,1.304,-2.417,.49,.23,.025,0x74c9b7,'emit');
      }
      k.box(0,(high+2.1)/2,4.38,6.64,high-2.1,.54,c);
      const top=l===2?2.325:2.61;
      k.box(0,top,4.683,3.38,l===2?.43:.67,.091,metal);
      k.sign(0,top,4.741,3.25,l===2?.397:.604,name,l===2?'':en,0,'#173841','#fff3d5');
      for(const side of [-1,1]){
        k.box(side*2.44,top,4.675,1.26,.033,.036,lamp,'emit');
        k.box(side*1.4,1.067,4.625,.043,2.13,.044,lamp,'emit');
      }
      k.box(0,.012,4.16,2.65,.018,.6,metal);
      k.box(0,.025,4.411,2.62,.012,.043,brass);
    });
    rear(k,l,i,solid);
    if(i%3!==1)return;
    // Both blank party walls on the approach to the middle shop are lined
    // with seats and backlit display cases. End before the stair handrails.
    for(const side of [-1,1]){
      const a=ox-s*19,b=oz-side*4.7;
      k.at(a,y,b,side===1?0:pi,()=>{
        k.box(0,1.21,.047,8.48,2.42,.091,0x966b4a);
        k.box(0,1.37,.107,8.46,1.96,.045,0x374f52);
        for(let n=-3;n<=3;n++){
          k.box(n*1.15,1.37,.155,1.08,1.75,.088,oak);
          const poster=(n+3)%3;
          if(poster===1){
            k.box(n*1.15,1.37,.21,1,1.66,.035,0xe7c986);
            k.cyl(n*1.15,1.576,.235,.351,.029,c,'stone',pi/2);
            for(let j=0;j<3;j++)k.box(n*1.15,1.02-j*.101,.24,.7-j*.12,.045,.018,metal);
          }else racks(k,n*1.15,.93,.302,1.04,n+4,l===1?'cover':style);
        }
        k.box(0,2.38,.26,8.56,.084,.51,ash);
        k.box(0,2.325,.441,8.36,.026,.067,lamp,'emit');
        k.box(0,.32,.24,8.51,.61,.51,c);
        k.box(0,.234,.604,4.7,.39,.38,oak);
        k.box(0,.47,.63,4.81,.088,.5,ash);
        for(const u of [-3.3,3.3])plant(k,u,.621,.29);
      });
      solid(ox-a,y+1.21,oz-b-side*.245,8.5,2.42,.49);
      solid(ox-a,y+.25,oz-b-side*.667,4.81,.5,.435);
    }
  }
  // Fixtures are freestanding on the tenancy side of the rear loop.
  // The opposite side stays clear for walking past the structural columns.
  function rear(k,l,i,solid){
    const {s,x,z,style:[name,,c]}=store(l,i);
    const px=x-s*4.63,y=l*3.6+(l?0:.038);
    const middle=i%3===1;
    k.at(px,y,z,-s*pi/2,()=>{
      k.box(0,.012,.58,5.85,.021,1.31,0xb7a790);
      k.box(0,2.32,.32,5.65,.105,.84,oak);
      k.box(0,2.25,.56,5.25,.024,.086,lamp,'emit');
      if(middle){
        // Slim return lockers leave room to pass behind the centre shop.
        k.box(0,1.05,.115,4.82,2.1,.39,metal);
        for(let j=-3;j<=3;j++)for(let row=0;row<3;row++){
          const u=j*.662,h=.407+row*.648;
          k.box(u,h,.322,.641,.629,.055,row===1?ash:c);
          k.box(u+.21,h,.363,.078,.11,.033,brass);
        }
        solid(ox-px+s*.16,y+1.06,oz-z,.47,2.12,4.82);
      }else{
        const label=['自提柜','试听区','餐具回收'][l];
        k.box(0,.448,.285,4.94,.88,.74,c);
        k.box(0,.913,.285,5.02,.072,.81,ash);
        k.box(0,1.58,.035,4.94,1.29,.16,metal);
        k.sign(0,1.902,.146,3.26,.374,name+'  ·  '+label,'',0,'#203f43');
        for(const a of [-1.42,0,1.42]){
          if(l===2){
            for(let n=0;n<5;n++)k.box(a,.987+n*.043,.343,.87,.036,.456,oak);
            for(let j=-1;j<=1;j++)k.cyl(a+.244*j,1.297,.334,.095,.166,milk);
          }else if(l===1){
            k.box(a,1.31,.22,.843,.57,.115,0x25454f);
            k.box(a,1.32,.286,.74,.48,.022,0x88c4bf,'emit');
            k.cyl(a,1.32,.312,.18,.029,metal,'metal',pi/2);
            k.cyl(a,1.32,.335,.065,.03,brass,'metal',pi/2);
          }else{
            for(let j=-1;j<=1;j++){
              k.box(a+.367*j,1.274,.283,.339,.61,.376,j?ash:oak);
              k.box(a+.367*j,1.31,.482,.158,.075,.018,milk);
            }
          }
        }
        solid(ox-px+s*.29,y+.94,oz-z,.82,1.88,5.02);
        for(const a of [-1,1]){
          plant(k,a*2.83,.015,.438,1.11);
          solid(ox-px+s*.438,y+.46,oz-z-s*a*2.83,.56,.92,.56,0,true);
        }
      }
    });
  }
  function counter(k,u,y,label,food,j,solid){
    const c=(food?[0x9c502f,0x416254,0x2d5867,0x7a562d]:[0x8f4539,0x325a60,0x675b45,0x324365])[j];
    solid(u,y+.535,3.4,4.52,1.07,1.04);
    solid(u,y+1.06,6.69,4.84,2.12,.63);
    k.at(ox-u,y,oz-3.4,0,()=>{
      k.box(0,.5,0,4.46,.98,.96,c);
      k.box(0,1.022,0,4.52,.088,1.04,ash);
      for(let i=-9;i<=9;i++)k.box(i*.226,.536,.49,.086,.79,.04,oak);
      k.box(0,.946,.5,4.4,.045,.046,lamp,'emit');
      k.box(-1.65,1.25,0,.73,.38,.22,metal);
      k.box(-1.65,1.3,.126,.59,.167,.026,0x98d3c4,'emit');
      for(const side of [-1,1])racks(k,side*1.27,.85,-3.29,2.24,j,food?'box':'cover');
      for(let i=0;i<6;i++){
        const x=-.82+.479*i;
        if(food){
          k.cyl(x,1.127,.12,.18,.104,milk);
          k.ellipse(x,1.217,.12,.296,.148,.26,i%2?0xe79b43:0x9aad51);
        }else k.box(x,1.205,.08,.36,.27,.27,[milk,brass,metal][i%3]);
      }
      k.box(0,2.803,-1.47,5.55,.177,4.26,ash);
      k.box(0,2.656,.644,5.48,.511,.122,c);
      k.sign(0,2.65,.722,2.64,.44,label,'',0,food?'#633926':'#26414a');
      k.box(0,2.38,.654,5.48,.03,.117,lamp,'emit');
      for(const x of [-1.77,0,1.77]){
        k.cyl(x,2.52,-.68,.016,.394,metal);
        k.cyl(x,2.269,-.68,.205,.166,brass,'metal',0,0,.45);
        k.cyl(x,2.179,-.68,.171,.024,lamp,'emit');
      }
    });
  }
  function setting(k,x,y,z,i){
    k.cyl(x,y+.983,z,.104,.092,0x2c554a);
    k.ellipse(x,y+1.104,z,.215,.196,.16,0x79a459);
    for(const side of [-1,1]){
      k.cyl(x+side*.475,y+.991,z,.183,.042,milk);
      k.ellipse(x+side*.475,y+1.056,z,.236,.12,.16,i%2?0xde8a37:0xc79149);
      k.cyl(x+side*.32,y+1.075,z+side*.303,.083,.204,i%2?0xdadcca:0x3a6f75);
    }
  }
  // Wall bays face north. Keep the apron in front of the lifts and the
  // garage opening clear. Coordinates are shared by the map, prompts and solids.
  const bays=[
    {level:1,x:604,z:232,key:'readCity',title:'城市漫游',pages:[
      '从西关站换乘南北线往北，一站就到骑楼。','去帆影码头看海，沿海湾线往东埠港方向坐。']},
    {level:1,x:614,z:232,key:'readPhoto',title:'海湾旧影',pages:[
      '这张港口旧照缺了一角，背后印着行李寄存柜的编号 07。','褪色的折页上，海湾中央站还只画了一条线。']},
    {level:1,x:633,z:232,key:'readKitchen',title:'厨房手记',pages:[
      '冰鲜虾配蔬菜，称好后带到三楼备餐台。','焗饭出炉前撒一把海苔碎，楼下干货铺就有。']},
    {level:5,x:611,z:236.45},{level:5,x:627.8,z:236.45}
  ];
  function bayCell(level,x,z){
    return (level===1||level===5)&&bays.some(b=>b.level===level&&
      Math.abs(x-b.x)<2.45&&z<b.z&&z>b.z-1.05);
  }
  function wallBays(k,level){
    for(const b of bays)if(b.level===level)k.at(b.x,0,b.z,pi,()=>{
      const books=!!b.pages,base=books?0x803e32:0x24565d;
      k.box(0,1.21,.165,4.8,2.42,.16,base);
      k.box(0,2.445,.39,4.94,.092,.61,oak);
      k.box(0,2.389,.603,4.72,.028,.083,lamp,'emit');
      for(const s of [-1,1]){
        k.box(s*2.353,1.21,.348,.094,2.42,.51,ash);
        k.box(s*1.409,1.21,.33,.075,2.42,.48,oak);
        k.box(s*1.88,.33,.4,.86,.66,.42,oak);
        k.box(s*1.88,.66,.418,.89,.053,.46,ash);
        if(books)racks(k,s*1.88,.697,.43,.84,s+1,'spines');
        else plant(k,s*1.88,.69,.419,.86);
        k.box(s*1.88,1.926,.39,.86,.058,.44,ash);
      }
      k.box(0,.21,.519,2.73,.42,.59,oak);
      k.box(0,.442,.532,2.79,.114,.62,books?0x426563:0x67938a);
      if(books){
        racks(k,0,.924,.403,2.65,b.x%6,'cover');
        k.sign(0,2.153,.284,2.58,.337,b.title,'',0,'#803e32','#fff1ce',null);
      }else{
        for(let j=-9;j<=9;j++)k.box(j*.14,1.514,.28,.099,1.73,.089,oak);
        for(const s of [-1,0,1])k.box(s*.898,.814,.353,.861,.591,.142,0x416867);
        for(const s of [-1,1])k.box(s*1.297,.663,.563,.086,.34,.507,ash);
        k.sign(0,1.814,.346,2.17,.48,b.x<620?'观车咖啡':'共享办公','4F    NEW BAY CITY',0,'#24565d');
      }
    });
    if(level===5){
      // Illustrated harbour frieze opposite the lift. Mirror local X with
      // the wall so that the stair on the east side points left on arrival.
      k.at(618.25,0,236.45,pi,()=>{
        k.box(0,1.677,.135,8.97,2.26,.091,metal);
        k.box(0,1.677,.19,8.8,2.1,.036,0xeacb96);
        k.cyl(-1.916,2.031,.226,.503,.024,0xe28254,'stone',pi/2);
        for(let i=0;i<24;i++){
          const h=.21+.93*Math.pow(Math.cos(i*1.723),4);
          k.box(-4.14+i*.36,1.063+h/2,.253,.348,h,.026,0x709b98);
        }
        k.box(0,.874,.282,8.8,.494,.033,0x337879);
        for(const s of [-1,1]){
          const u=s*2.64;
          k.box(u,1.687,.307,.095,1.57,.03,metal);
          for(const dir of [-1,1])for(let i=1;i<=4;i++)
            k.beam([u,2.39,.312],[u+dir*i*.42,1.283,.312],.014,metal,'stone',true);
        }
        k.box(0,1.24,.32,8.8,.12,.04,metal);
        for(let i=0;i<13;i++)k.box(i*.63-3.78,.818+.05*(i%3),.331,.36,.031,.017,ash);
        k.box(0,2.88,.308,9.1,.112,.42,oak);
        k.box(0,2.816,.445,8.85,.023,.085,lamp,'emit');
      });
      k.at(623.97,0,236.45,pi,()=>{
        k.box(0,1.67,.161,2.15,2.26,.133,metal);
        k.sign(0,2.252,.241,2.03,.925,'4F','共享办公   /   观车咖啡',0,'#24565d');
        k.sign(0,1.477,.241,2.03,.47,'←  楼梯至 5F 站厅','',0,'#24565d','#fff2cb',null);
        k.sign(0,.928,.241,2.03,.47,'乘客梯至 B2 转中央线','',0,'#24565d','#fff2cb',null);
      });
      for(const x of [610.8,619.4,628]){
        k.box(x,4.05,234.16,8.44,.129,.34,metal);
        k.box(x,3.973,234.16,8.28,.027,.192,lamp,'emit');
      }
    }
    if(level===6)k.at(642,0,228.87,-pi/2,()=>{
      // End wall above the dispatch desks, with the actual stop sequence.
      k.box(0,1.61,.148,6.39,2.16,.108,metal);
      k.sign(0,2.399,.218,6.17,.423,'海湾中央站    /    线路总览','',0,'#18373b');
      for(const [id,y,color] of [['red',1.9,0xe58661],['blue',1.19,0x69b9cf]]){
        const line=CITY3D.railways.find(l=>l.id===id);
        const step=5.08/(line.stations.length-1);
        k.box(.19,y,.231,5.1,.038,.036,color);
        k.sign(-2.821,y,.257,.321,.33,line.code,'',0,'#18373b','#fff3ce',null);
        line.stations.forEach((st,i)=>{
          const x=-2.35+i*step,here=st.id==='central'||st.id==='central-b';
          k.cyl(x,y,.266,here?.107:.065,.04,here?brass:milk,'metal',pi/2);
          k.sign(x,y-.266,.242,step*.979,.193,st.name,'',0,'#18373b',here?'#ffbc54':'#fff3ce',null);
        });
      }
    });
  }
  function common(k){
    // Trim and lighting follow the existing gallery void and avoid the two
    // stair holes. The coloured borders sit outside the walking surface.
    for(const y of [.038,3.6]){
      for(const s of [-1,1]){
        const edge=newBayGallery.offset+newBayGallery.half+.17;
        const width=22.7-edge,x=ox+s*(edge+width/2);
        k.box(x,y+3.12,oz,width,.175,7.91,ash);
        for(let j=-4;j<=4;j++){
          k.box(x,y+3.002,oz+j*.82,width,.11,.129,oak);
          if(j%2===0)k.box(x, y+2.937,oz+j*.82,width-.45,.024,.054,lamp,'emit');
        }
        for(const side of [-1,1]){
          k.box(x,y+.011,oz+side*3.42,width,.013,.134,0x8c7858);
          k.box(x,y+.012,oz+side*3.24,width,.014,.038,0x336961);
        }
      }
      for(let i=0;i<52;i++){
        const a=(i+.5)*pi/26;
        const dx=10.14*Math.cos(a),dz=6.16*Math.sin(a);
        const yaw=Math.atan2(-6.16*Math.cos(a),-10.14*Math.sin(a));
        const length=Math.hypot(10.14*Math.sin(a),6.16*Math.cos(a))*pi/26;
        k.box(ox+dx,y+3.199,oz+dz,length+.03,.14,.243,oak,'stone',yaw);
        k.box(ox+dx,y+3.119,oz+dz,length,.021,.116,lamp,'emit',yaw);
      }
    }
    // Street-level waiting area and the landing by the south arcade.
    for(const x of [610.8,628.2]){
      k.box(x,.047,234.5,.112,.012,6.67,brass);
      for(const dx of [-.46,.46])k.box(x+dx,3.134,234.5,.095,.06,6.49,lamp,'emit');
    }
    // Baffle ceiling below the elevated structure. Keep the rail bed,
    // bearings and service shaft intact, with open stair headroom below.
    slabPanels3(ox-23.825,209.88,ox+23.825,223.12,[[627.91,215.26,630.39,217.74]],
      (l,t,r,b)=>k.box((l+r)/2,9.846,(t+b)/2,r-l,.064,b-t,0xe0d1b7));
    for(const z of [210.61,212.05,214.75,218.25,220.95,222.34]){
      k.box(ox,9.766,z,47.24,.1,.235,oak);
      k.box(ox,9.71,z,46.95,.019,.12,lamp,'emit');
    }
    for(const [i,u] of [-9,-4.5,0,4.5,9].entries()){
      const x=ox-u;
      setting(k,x,7.2,210.7,i);
      k.cyl(x,9.65,210.7,.021,.345,metal);
      k.cyl(x,9.413,210.7,.303,.158,brass,'metal',0,0,.46);
      k.cyl(x,9.326,210.7,.279,.028,lamp,'emit');
    }
    for(const y of [11.355,16.25]){
      const top=y===11.355?15.46:19.12;
      for(const [i,u] of [-19,-13,8,14,20].entries()){
        setting(k,ox-u,y,226.2,i);
        k.cyl(ox-u,top-.496,226.2,.016,1.01,metal);
        k.cyl(ox-u,top-1.058,226.2,.269,.186,0x336064,'metal',0,0,.52);
        k.cyl(ox-u,top-1.16,226.2,.24,.026,lamp,'emit');
      }
      for(const x of [605,635]){
        k.box(x>630?635.4:x,y+.013,230.78,x>630?10.6:11.4,.021,3.51,0x7b8581);
        for(const offset of [-.29,.29]){
          k.box(x,top-.032,230.6+offset,10.86,.073,.149,metal);
          k.box(x,top-.075,230.6+offset,10.7,.024,.084,lamp,'emit');
        }
        for(const u of [-4.83,0,4.83])k.box(x+u,top+.244,230.6,.03,.57,.64,metal);
      }
    }
  }
  return {shop,store,devices,counter,common,bays,bayCell,wallBays};
})();
