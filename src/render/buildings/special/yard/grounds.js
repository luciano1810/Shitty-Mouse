function yardGrounds(kit){
  const {PI, amber, apron, asset, at, beam, blue, box, cement, cyl, glass, grade, half, ink, lamp,
    movable, rand, red, shadow, sign, silver, solid, steel, teal, timber, white, yellow}=kit;
  function stock(x,y,z,a,kind){
    at(x,y,z,a,()=>asset(kind==='block'?'blockPallet':kind==='pipe'?'steelPipes':'woodPallet',()=>{
      const w=kind==='block'?1.7:3.455;
      for(const v of [-1,1])box(v*w*.352,.07,0,.168,.144,1.513,timber);
      if(kind==='pipe'){
        box(0,.174,0,w,.085,1.49,shadow);
        for(let j=0;j<3;j++)for(let i=0;i<4-j;i++){
          const yy=.372+j*.27,zz=(i-1.5+j*.5)*.326;
          cyl(0,yy,zz,.16,3.513,steel,0,half,10);
          cyl(0,yy,zz,.126,3.534,ink,0,half,10);
        }
        for(const s of [-1,1])for(const k of [-1,1])
          beam([s*1.189,.228,k*.675],[s*1.189,1.059,k*.278],.052,ink);
      }else if(kind==='block'){
        for(let j=0;j<5;j++)for(let i=-1;i<2;i++)
          for(const s of [-1,1])box(i*.563,.26+j*.236,s*.313,.547,.218,.611,(i+j)%3===0?0xa97b5c:0xc59673);
      }else{
        for(let j=0;j<9;j++)box(0,.191+j*.086,0,w,.074,1.316,j%2?timber:0xd6a267);
        for(const s of [-1,1])box(s*1.014,.54,0,.047,.78,1.333,ink);
      }
      solid(0,0,w,1.449,0,kind==='block'?1.34:.97);
    }));
  }
  function cone(x,z){
    asset('trafficCone',()=>{
      box(x,.046,z,.445,.092,.432,ink);
      cyl(x,.364,z,.176,.599,amber,0,0,8,.19);
      cyl(x,.387,z,.124,.121,white,0,0,8,.759);
      solid(x,z,.309,.313,0,.606);
    });
  }
  function panels(x,z,len,angle){
    const n=Math.ceil(len/3.14),w=len/n;
    at(x,0,z,angle,()=>{
      for(let i=0;i<n;i++)asset('hoarding',()=>{
        const a=w*(i+.5)-len*.5;
        box(a,1.037,0,w,1.98,.094,i%2?blue:0x226382);
        box(a,.171,0,w,.342,.31,cement);
        box(a,1.834,0,w,.16,.106,white);
        box(a,.443,0,w,.067,.107,0x87c4ca);
        box(a-w/2,1.023,0,.121,2.121,.146,silver);
        for(let k=1;k<6;k++)box(a+w*(k/6-.5),1.08,0,.034,1.401,.124,0x376e88);
        solid(a,0,w,.219,.017,1.993);
      });
    });
  }

  function perimeter(){
    panels(96.84,395.25,13.18,0);
    panels(118.505,395.25,10.49,0);
    panels(107,430.75,33.5,0);
    for(const x of [90.25,123.75])panels(x,413,35.5,half);
    asset('siteGate',o=>{
      for(const x of [103.43,110.58,113.24]){
        const h=x>112?2.786:4.9;
        box(x,h/2,395.25,.445,h,.542,blue);
        box(x,.37,395.25,.53,.74,.66,cement);
        solid(x,395.25,.5,.604,0,h);
        lamp(x,h+.061,395.25,.263,.155,.238,0xffb65e);
      }
      box(107,4.426,395.25,7.594,.966,.509,blue);
      box(111.944,2.515,395.25,2.728,.585,.409,teal);
      for(const x of [104.13,109.82,111.941])lamp(x,x<111?3.913:2.202,395.25,1.069,.056,.26,0xffefd1);
      const g=movable(o,0,0,0);
      sign(g,107,4.436,394.988,7.431,.928,'南 港 二 期   •   施 工 现 场','车辆通道    /    限速 5 km/h     •     出场冲洗','#144565');
      sign(g,111.94,2.515,395.038,2.416,.561,'人员入口','佩戴安全帽','#176156');
      sign(g,107,4.436,395.518,7.41,.933,'驶出工地   请慢行','南港工业区    /    西港施工便道','#184860',0);
    });
    // 两个门之间留步行线。岗亭的检视窗与屋檐朝向车辆入口。
    asset('siteBooth',()=>{
      const x=115,z=397.13;
      box(x,1.265,z,2.73,2.52,2.883,white);
      box(x,2.59,z,3.011,.192,3.17,blue);
      box(x,1.446,z,2.77,.929,2.921,glass);
      box(x,.372,z,2.774,.283,2.9,blue);
      for(const s of [-1,1])for(const k of [-1,1])box(x+s*1.354,1.359,z+k*1.37,.113,2.463,.155,blue);
      box(x+.516,1.06,z+1.476,1.028,2.128,.067,blue);
      box(x+.516,1.519,z+1.525,.786,.793,.052,glass);
      box(x+.907,.964,z+1.537,.119,.072,.069,silver);
      lamp(x-.615,2.239,z+1.481,.614,.11,.052,0xffe6aa);
      solid(x,z,2.762,2.904,0,2.56);
    });
    for(const x of [103.94,110.06])for(const z of [396.463,398.46,400.457])cone(x,z);
    for(const x of [112.506,121.85]){
      asset('workLamp',()=>{
        box(x,.276,404,.851,.548,.896,cement);
        cyl(x,2.472,404,.089,4.92,steel);
        for(const s of [-1,1]){
          box(x+s*.315,4.766,404,.543,.401,.37,ink,.298);
          lamp(x+s*.315,4.714,404.18,.452,.279,.076,0xffebbe);
        }
        solid(x,404,.672,.644,0,4.9);
      });
    }
    at(121.399,0,424.91,-half,()=>asset('toolContainer',()=>{
      box(0,1.33,0,6.027,2.58,2.437,0x256079);
      box(0,2.639,0,6.11,.145,2.47,silver);
      for(let j=0;j<26;j++)box(j*.232-2.9,1.343,0,.081,2.389,2.528,blue);
      for(const x of [-3,3]){
        box(x,1.364,0,.111,2.661,2.58,silver);
        for(const s of [-1,1]){
          box(x*1.023,1.372,s*.619,.086,2.4,1.146,blue);
          box(x*1.04,1.395,s*.784,.034,2.2,.069,silver);
        }
      }
      solid(0,0,6.1,2.525,.004,2.655);
    }));
  }
  function driveway(){
    const a=apron,d=a.z1-a.z0,dy=grade-a.start,slant=-Math.atan2(dy,d),len=Math.hypot(d,dy);
    const y=(grade+a.start)*.5,z=(a.z0+a.z1)*.5;
    box((a.x0+a.x1)/2,y-.085,z,a.x1-a.x0,.17,len,0x8a867f,slant);
    box(107,y+.007,z,6.8,.016,len,0x636668,slant);
    box(107,y+.017,z,.079,.014,len,white,slant);
    box(111.93,y+.013,z,1.796,.031,len,0x438073,slant);
    for(const x of [111.11,112.75])box(x,y+.034,z,.09,.015,len,yellow,slant);
    for(const x of [103.71,110.26])box(x,y+.026,z,.101,.025,len,white,slant);
  }
  function yard(){
    box(107,-.0915,413,34,.183,36,0x94897a);
    box(98.5,.009,419,13.103,.018,16.078,0xa8a39a);
    box(107,.005,412.8,5.78,.011,35.6,0x868481);
    box(111.927,.014,399.43,1.8,.027,8.84,0x438073);
    for(const x of [111.11,112.748])box(x,.033,399.45,.092,.015,8.86,yellow);
    for(let i=0;i<7;i++)box(107,.023,402.7+i*.354,5.767,.024,.169,white);
    for(let i=0;i<19;i++)box(107,.018,396.8+1.764*i,.106,.027,.855,white);
    for(const s of [-1,1]){
      const x=107+1.457*s;
      box(x,.035,399.07,1.005,.042,3.948,ink);
      for(let j=0;j<22;j++)box(x,.066,397.26+j*.17,1.019,.049,.088,steel);
      for(let j=0;j<2;j++){
        at(x,.031,405.54+j*15.2,s===1?PI:0,()=>{
          box(0,0,0,.133,.013,1.933,white);
          for(const k of [-1,1])box(k*.172,0,.766,.112,.016,.638,white,0,-k*.58);
        });
      }
    }
    // 运输带切缝与洗车槽后方交错的湿轮印。
    for(let k=0;k<7;k++)box(107,.014,396.17+k*5.418,5.76,.007,.034,shadow);
    for(let j=0;j<2;j++)for(const side of [-1,1]){
      for(let k=0;k<29;k++){
        const a=j*.4+k*.074,x=105.66+2.89*j+.89*side;
        box(x+.21*Math.sin(a),.018,401.48+k*.231,.208,.008,.128,
          k<12?0x6f6c69:0x7b7875,0,.095*Math.cos(a));
      }
    }
    // 压实土、雨水车辙、砂石堆与开挖面。
    for(let i=0;i<199;i++){
      const x=90.563+rand()*32.913,z=395.647+rand()*34.668;
      if(x>104 && x<113 || x<105 && z>410.9 && z<427)continue;
      box(x,.002+rand()*.003,z,.064+rand()*.39,.006,.079+rand()*.362,i%2?0x82786d:0xaa9986,0,rand()*PI);
    }
    for(const x of [115.22,120.31])for(const s of [-1,1])for(let k=0;k<24;k++)
      box(x+s*.981+.219*Math.sin(k*.28),.009,408.875+k*.417,.453,.014,.192,0x786957,0,.214*s);
    box(117.988,.01,407.546,5.269,.019,3.515,0x705341);
    // 截到最后一块固定地面，排除可破坏的石堆、机械和上层楼板。
    kit.parts.treadEnd=kit.parts.solid.reduce((n,p)=>n+(p.g.index?.count??p.g.attributes.position.count),0);
    for(const [x,z,r] of [[121.486,407.586,1.53],[120.169,408.392,1.134],[116.518,407.62,.899],[92.202,398.672,1.263],[92.324,400.17,.91]]){
      asset('gravelPile',()=>{
        cyl(x,.418*r,z,r,.836*r,0x986844,0,0,9,.31);
        for(let i=0;i<19;i++){
          const a=rand()*2*PI,d=r*(.33+.657*rand()),s=.119+rand()*.393;
          box(x+d*Math.sin(a),Math.max(.094,r-d*.95),z+d*Math.cos(a),s,.8*s,s,
            [0xc49b70,0x895e42,0x9f7451,shadow][i%4],rand(),a,rand());
        }
        solid(x,z,r*1.515,r*1.512,0,r*.813);
      });
    }
    for(const [x,z] of [[115.03,406.01],[114.392,407.93],[115.155,409.527],[119.633,409.983],[121.691,409.783]])cone(x,z);
    stock(93.56,0,403.37,0,'pipe');stock(93.56,0,405.29,0,'pipe');
    stock(93.318,0,408.24,0,'timber');stock(101.85,0,407.76,half,'timber');
    stock(121.217,0,397.476,0,'timber');stock(112.78,0,429.221,0,'pipe');
    for(const x of [117.738,119.739,121.744])stock(x,0,429.405,0,'block');
    for(const x of [111.174,121.09,122.245]){
      const z=x<116?415.843:419.567;
      asset('barrel',()=>{
        cyl(x,.474,z,.331,.948,red,0,0,14);
        for(const h of [.069,.34,.671,.935])cyl(x,h,z,.349,.052,h<.15?ink:white,0,0,14);
        solid(x,z,.64,.64,0,.95);
      });
    }
  }
  return {stock,perimeter,driveway,yard};
}
