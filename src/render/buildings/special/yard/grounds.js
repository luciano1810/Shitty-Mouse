function yardGrounds(kit){
  const {PI, amber, apron, asset, at, beam, blue, box, cement, cyl, glass, grade, half, ink, lamp,
    movable, put, rand, red, shadow, sign, silver, solid, steel, teal, timber, white, yellow}=kit;
  // Flat markings keep their original upper surface and tread height.
  const floorFace=new THREE.PlaneGeometry(1,1).rotateX(-half);
  const face=new THREE.PlaneGeometry(1,1);
  const mark=(x,y,z,w,d,c,a=0)=>put(floorFace,c,x,y,z,w,1,d,0,a);
  const label=(x,y,z,w,h,c,a=0)=>put(face,c,x,y,z,w,h,1,0,a);
  const arrow=new THREE.BufferGeometry();
  arrow.setAttribute('position',new THREE.Float32BufferAttribute([
    -.5,0,0, .5,0,0, 0,.5,0, -.15,0,0, -.15,-.5,0, .15,-.5,0, .15,0,0
  ],3));
  arrow.setIndex([0,1,2,3,4,5,3,5,6]);
  arrow.computeVertexNormals();
  // Inside and outside of a seamless tube. Reverse winding for the bore.
  const shell=new THREE.CylinderGeometry(.16,.16,3.513,10,1,true).rotateZ(half);
  const bore=new THREE.CylinderGeometry(.131,.131,3.513,10,1,true).rotateZ(half);
  const boreIndex=bore.index.array;
  for(let i=0;i<boreIndex.length;i+=3){
    const a=boreIndex[i];boreIndex[i]=boreIndex[i+1];boreIndex[i+1]=a;
  }
  const normals=bore.attributes.normal.array;
  for(let i=0;i<normals.length;i++)normals[i]*=-1;
  const lip=new THREE.RingGeometry(.131,.16,10);
  function stock(x,y,z,a,kind){
    at(x,y,z,a,()=>asset(kind==='block'?'blockPallet':kind==='pipe'?'steelPipes':'woodPallet',()=>{
      const w=kind==='block'?1.7:3.455;
      for(const v of [-1,1])box(v*w*.352,.07,0,.168,.144,1.513,timber);
      if(kind==='pipe'){
        box(0,.174,0,w,.085,1.49,timber);
        for(let j=0;j<3;j++)for(let i=0;i<4-j;i++){
          const yy=.372+j*.27,zz=(i-1.5+j*.5)*.326;
          const offset=.032*Math.sin(i*5.32+j*7+z);
          put(shell,steel,offset,yy,zz);
          put(bore,ink,offset,yy,zz);
          for(const side of [-1,1])
            put(lip,(i+j)%4===1?amber:silver,offset+side*1.7565,yy,zz,1,1,1,0,side*half);
        }
        for(const s of [-1,1]){
          const u=s*1.189;
          box(u,1.077,0,.064,.034,.43,teal);
          for(const k of [-1,1]){
            beam([u,.202,k*.694],[u,1.074,k*.201],.062,teal);
            box(u,.252,k*.68,.104,.101,.051,silver);
            box(u,.136,k*.599,.221,.077,.251,timber);
          }
        }
      }else if(kind==='block'){
        for(let j=0;j<5;j++)for(let i=-1;i<2;i++)
          for(const s of [-1,1])box(i*.563,.26+j*.236,s*.313,.547,.218,.611,(i+j)%3===0?0xa97b5c:0xc59673);
        for(const side of [-1,1]){
          const u=side*.536;
          box(u,1.324,0,.061,.023,1.269,teal);
          for(const v of [-1,1])box(u,.728,v*.625,.061,1.186,.02,teal);
          box(0,.154,side*.568,1.705,.041,.172,timber);
        }
        const stamp=x<119?amber:blue;
        label(.108,.74,-.63,.564,.317,white,PI);
        label(.298,.74,-.634,.134,.27,stamp,PI);
        if(x<119){
          for(const u of [-.057,.093])put(arrow,ink,u,.759,-.635,.121,.177,1,0,PI);
          label(.018,.636,-.635,.287,.019,ink,PI);
        }else if(x<121){
          for(let j=0;j<9;j++)label(-.121+.034*j,.745,-.635,j%3?.012:.027,.185,ink,PI);
        }else{
          for(let j=0;j<3;j++)label(.012,.826-j*.078,-.634,.29-.04*j,.027,ink,PI);
        }
      }else{
        for(let j=0;j<9;j++){
          const shift=.026*Math.sin(j*5.175+z);
          box(shift,.191+j*.086,0,w,.074,1.316,j%2?timber:0xd6a267);
          for(const end of [-1,1])for(let m=-1;m<=1;m++)
            label(shift+end*(w*.5+.002),.191+j*.086,m*.331,.013,.073,0x755035,end*half);
        }
        for(const u of [-1.014,1.014])box(u,.932,0,.047,.021,1.333,ink);
        for(const s of [-1,1])box(s*1.014,.54,0,.047,.78,1.333,ink);
      }
      solid(0,0,w,1.449,0,kind==='block'?1.34:.97);
    }));
  }
  const collar=[.307,.478].map(h=>{
    const r=.181-(h-.106)*.238;
    return [h,new THREE.CylinderGeometry(r-.0198,r,.083,8,1,true)];
  });
  const opening=new THREE.CircleGeometry(.025,8).rotateX(-half);
  function cone(x,z){
    asset('trafficCone',()=>{
      box(x,.046,z,.445,.092,.432,ink);
      cyl(x,.364,z,.176,.599,amber,0,0,8,.19);
      box(x,.097,z,.389,.039,.385,amber);
      for(const [h,g] of collar)put(g,white,x,h,z);
      cyl(x,.665,z,.04,.021,amber,0,0,8);
      put(opening,ink,x,.678,z);
      solid(x,z,.309,.313,0,.606);
    });
  }
  const sheet=new THREE.BoxGeometry(1,1,1);
  // Select by normal instead of depending on primitive face order.
  const kept=[];
  for(let i=0;i<sheet.index.count;i+=3){
    const ids=sheet.index.array;
    if(Math.abs(sheet.attributes.normal.array[3*ids[i]+1])<.5)kept.push(ids[i],ids[i+1],ids[i+2]);
  }
  sheet.setIndex(kept);
  function panels(x,z,len,angle){
    const n=Math.ceil(len/3.14),w=len/n;
    at(x,0,z,angle,()=>{
      for(let i=0;i<n;i++)asset('hoarding',()=>{
        const a=w*(i+.5)-len*.5;
        // Base hides the bottom edge, folded cap hides the upper edge.
        put(sheet,i%2?blue:0x226382,a,1.037,0,w,1.98,.094);
        box(a,.171,0,w,.342,.31,cement);
        for(const side of [-1,1]){
          label(a,1.834,side*.051,w,.16,white,side>0?0:PI);
          label(a,.443,side*.051,w,.067,0x87c4ca,side>0?0:PI);
        }
        box(a,2.022,0,w,.078,.182,steel);
        kit.cover(a,.171,0,w-.006,.332,.299);
        box(a-w/2,.326,0,.203,.239,.365,steel);
        box(a-w/2,1.023,0,.121,2.121,.146,silver);
        for(let k=1;k<6;k++)put(sheet,0x376e88,a+w*(k/6-.5),1.14,0,.034,1.69,.124);
        kit.cover(a,1.037,0,w-.008,1.965,.08);
        kit.cover(a-w/2,1.023,0,.116,2.107,.14);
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
        put(sheet,blue,x,h/2,395.25,.445,h,.542);
        box(x,.37,395.25,.53,.74,.66,cement);
        kit.cover(x,h*.5,395.25,.433,h-.024,.525);
        solid(x,395.25,.5,.604,0,h);
        box(x,h-.035,395.25,.562,.098,.663,ink);
        box(x,h+.031,395.25,.358,.053,.336,silver);
        lamp(x,h+.126,395.25,.263,.155,.238,0xffb65e);
        box(x,h+.215,395.25,.323,.035,.31,ink);
        for(const side of [-1,1]){
          box(x+side*.204,(h+.63)/2,395.25,.064,h-.72,.591,steel);
          box(x,.914,395.25+side*.286,.432,.829,.062,ink);
          for(let j=0;j<3;j++)box(x,.69+.242*j,395.25+side*.321,.406,.103,.018,yellow,0,0,.27);
          box(x,1.635,395.25+side*.278,.111,.419,.022,teal);
          lamp(x,1.747,395.25+side*.297,.077,.139,.019,0x7de7b4);
        }
      }
      box(107,4.426,395.25,7.594,.966,.509,blue);
      box(111.944,2.515,395.25,2.728,.585,.409,teal);
      kit.cover(107,4.426,395.25,7.566,.943,.481);
      kit.cover(111.944,2.515,395.25,2.704,.556,.385);
      for(const x of [104.13,109.82,111.941])lamp(x,x<111?3.913:2.202,395.25,1.069,.056,.26,0xffefd1);
      for(const [x,h,w] of [[107,4.91,7.57],[111.94,2.812,2.64]]){
        box(x,h,395.25,w,.092,.824,ink);
        box(x,h+.064,395.25,w+.06,.047,.87,silver);
        for(const side of [-1,1]){
          const u=x+side*(w*.5-.294);
          box(u,h-.096,395.25,.132,.16,.806,steel);
          box(x,h-.056,395.25+side*.393,w,.037,.047,amber);
        }
      }
      for(const x of [103.45,110.56]){
        const u=x<107?1:-1;
        beam([x,3.27,395.25],[x+u*.89,3.961,395.25],.115,steel);
        box(x+u*.245,3.467,395.25,.136,.369,.415,blue);
      }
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
      box(x,.093,z,2.816,.171,2.983,ink);
      box(x,2.701,z,3.077,.058,3.223,silver);
      box(x,2.47,z,2.964,.081,3.094,ink);
      for(const side of [-1,1]){
        const edge=x+side*1.409;
        for(const h of [.982,1.912]){
          box(edge,h,z,.092,.082,2.757,ink);
          box(x,h,z+side*1.478,2.71,.082,.057,ink);
        }
        for(const d of [-.71,0,.71])box(edge,1.446,z+d,.073,.873,.046,steel);
        box(edge,1.706,z,.069,.04,2.699,ink);
        box(edge,.914,z,.264,.061,2.73,silver);
        box(edge,2.054,z,.452,.069,2.874,blue,0,0,-side*.154);
        for(const d of [-1.19,1.19])beam([edge,1.827,z+d],[edge+side*.191,2.013,z+d],.041,silver);
        for(const d of [-.91,-.461,0,.461,.91])box(x+side*1.37,.635,z+d,.041,.48,.027,steel);
        for(const d of [-.77,-.059,.978])box(x+d,1.443,z+side*1.481,.042,.889,.061,steel);
      }
      box(x-.726,.912,z+1.512,1.31,.073,.221,silver);
      box(x+.516,1.088,z+1.466,1.104,2.176,.071,ink);
      box(x,.372,z,2.774,.283,2.9,blue);
      for(const s of [-1,1])for(const k of [-1,1])box(x+s*1.354,1.359,z+k*1.37,.113,2.463,.155,blue);
      box(x+.516,1.06,z+1.485,1.028,2.128,.067,blue);
      box(x+.516,1.519,z+1.525,.786,.793,.052,glass);
      box(x+.914,.995,z+1.562,.045,.044,.072,silver);
      box(x+.516,.083,z+1.598,1.17,.151,.345,steel);
      for(let j=0;j<4;j++)box(x+.516,.326+j*.075,z+1.52,.624,.037,.042,ink,-.26);
      for(const h of [.288,1.872])box(x+.036,h,z+1.537,.053,.161,.049,silver);
      box(x+.908,.997,z+1.549,.064,.218,.043,ink);
      box(x+.815,.995,z+1.589,.202,.038,.043,silver);
      box(x-.615,2.239,z+1.463,.762,.186,.088,ink);
      lamp(x-.615,2.239,z+1.52,.614,.11,.052,0xffe6aa);
      kit.cover(x,1.265,z,2.7,2.49,2.85);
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
      for(const side of [-1,1]){
        box(0,.137,side*1.228,6.031,.167,.144,ink);
        box(0,2.542,side*1.228,6.031,.115,.144,steel);
        box(-1.795,1.738,side*1.284,1.751,.605,.054,white);
        // First-aid placard on the ribbed side wall.
        for(const [w,h] of [[.116,.421],[.421,.116]])
          label(-2.314,1.738,side*(w>.2?1.317:1.316),w,h,teal,side<0?PI:0);
        put(arrow,teal,-1.502,1.738,side*1.317,.338,.832,1,0,side<0?PI:0,side*half);
        for(const u of [-2.814,2.814])for(const h of [.16,2.548]){
          box(u,h,side*1.264,.284,.216,.114,amber);
          label(u,h,side*1.325,.122,.074,ink,side<0?PI:0);
        }
      }
      for(const x of [-3,3]){
        box(x,1.364,0,.111,2.661,2.58,silver);
        for(const s of [-1,1]){
          box(x*1.023,1.372,s*.619,.086,2.4,1.146,blue);
          const side=Math.sign(x);
          for(const h of [.302,1.365,2.431])box(side*3.13,h,s*.62,.053,.079,1.127,steel);
          for(const h of [.473,1.363,2.227]){
            box(side*3.143,h,s*1.139,.082,.138,.251,silver);
            cyl(side*3.194,h,s*1.188,.039,.183,ink);
          }
          for(const d of [.267,.946]){
            cyl(side*3.176,1.366,s*d,.034,2.264,silver);
            for(const h of [.334,1.33,2.399])box(side*3.177,h,s*d,.11,.091,.122,ink);
            box(side*3.217,.911,s*(d+.119),.057,.051,.294,silver);
            box(side*3.218,.911,s*(d+.216),.069,.069,.104,amber);
          }
          box(side*3.134,1.855,s*.61,.032,.297,.399,s===1?yellow:white);
          if(s>0){
            label(side*3.154,1.895,s*.61,.042,.139,ink,side*half);
            label(side*3.154,1.764,s*.61,.046,.045,ink,side*half);
          }else{
            for(let j=0;j<4;j++)label(side*3.154,1.855,-.739+j*.085,.046,.177,j===0?red:steel,side*half);
          }
        }
      }
      kit.cover(0,1.33,0,6,2.55,2.404);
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
        mark(x+.21*Math.sin(a),.022,401.48+k*.231,.208,.128,
          k<12?0x6f6c69:0x7b7875,.095*Math.cos(a));
      }
    }
    // 压实土、雨水车辙、砂石堆与开挖面。
    for(let i=0;i<199;i++){
      const x=90.563+rand()*32.913,z=395.647+rand()*34.668;
      if(x>104 && x<113 || x<105 && z>410.9 && z<427)continue;
      mark(x,.005+rand()*.003,z,.064+rand()*.39,.079+rand()*.362,i%2?0x82786d:0xaa9986,rand()*PI);
    }
    for(const x of [115.22,120.31])for(const s of [-1,1])for(let k=0;k<24;k++)
      mark(x+s*.981+.219*Math.sin(k*.28),.016,408.875+k*.417,.453,.192,0x786957,.214*s);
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
