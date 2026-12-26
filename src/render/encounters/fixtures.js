const DistrictModels = (() => {
  'use strict';
  const P=Math.PI, TAU2=TAU;
  const {makeArticulatedBird} = EncounterBirds;
  function makePigeonFlockMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 广场鸽群';
    g.birds=[];
    for(let i=0;i<7;i++){
      const p=makeArticulatedBird('pigeon');
      const a=i/7*TAU2,rad=.45+(i%3)*.32;
      p.position.set(Math.cos(a)*rad,0,Math.sin(a)*rad);
      p.rotation.y=P/2-a;
      g.birds.push(p);
      g.add(p);
    }
    g.drop=encounterPart('鸽群空投',(box,cyl,sph)=>{
      sph(0xf6f6f0,0,0,0,.23,.32,.23);
      sph(0x77664e,0,-.14,0,.26,.2,.26);
    });
    g.drop.visible=false;
    g.add(g.drop);
    return g;
  }

  function makeTeapotMesh(){
    const g=new THREE.Group();
    const table=encounterPart('茶盘与盖碗',(box,cyl,sph,form,coat)=>{
      const {pad,lathe}=EncounterCraft(box,cyl,sph,form,coat);
      coat('wood',()=>{
        pad(0x62422f,0,.378,0,.78,.066,.557);
        for(const s of [-1,1]){
          for(const j of [-1,1])pad(0x72462a,s*.316,.176,j*.219,.069,.352,.069);
          box(0x98603c,s*.317,.114,0,.043,.05,.458);
        }
        for(let j=-4;j<=4;j++)box(0xa8784d,0,.417,j*.054,.663,.017,.044);
      });
      coat('ceramic',()=>{
        for(const z of [-.108,.109]){
          lathe(0xe1dbc2,-.247,.423,z,[[0,.041],[.029,.058],[.087,.069]]);
          cyl(0x793a1c,-.247,.512,z,.058,.007);
        }
      });
    });
    const pot=encounterPart('功夫茶壶',(box,cyl,sph,form,coat)=>{
      const {lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('ceramic',()=>{
        lathe(0x954628,.047,.424,0,[[0,.077],[.036,.117],[.113,.131],[.187,.103],[.199,.066]],16);
        lathe(0x753924,.047,.617,0,[[0,.077],[.014,.085],[.035,.028],[.063,.023]]);
        wire(0x914028,[.053,.033,.023,.029],[[.132,.512,0],[.203,.523,0],[.246,.589,0],[.292,.614,0]],'ceramic',false);
        wire(0x713421,.019,[[-.014,.573,0],[-.108,.621,0],[-.156,.553,0],[-.139,.502,0],[-.062,.49,0]],'ceramic',false);
      });
    });
    const hand=new THREE.Group();
    pot.position.set(-.09,-.51,0);
    hand.add(pot);hand.position.set(.09,.51,0);
    g.pot=pot;g.hand=hand;
    g.add(table,hand);
    return g;
  }

  function makePollenPotMesh(){
    return encounterPart('花粉花架',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('wood',()=>{
        for(const s of [-1,1])for(const j of [-1,1])box(0x75432c,s*.429,.211,j*.188,.051,.422,.046);
        for(const y of [.104,.403])pad(0x97653d,0,y,0,.942,.069,.474);
      });
      for(let i=-1;i<=1;i++){
        const x=i*.309;
        coat('ceramic',()=>lathe(i?0xa65e43:0x6b8984,x,.438,0,[[0,.086],[.164,.135],[.18,.148],[.224,.147]],12));
        cyl(0x45352a,x,.666,0,.124,.009);
        for(let j=0;j<5;j++){
          const a=2.399*j+i,u=x+.106*Math.sin(a),v=.132*Math.cos(a),y=.773+.077*Math.sin(j*1.2);
          wire(0x547e3c,[.012,.033,.007],[[x,.661,0],[u,.711,v],[u+.03,y,v]],'foliage',false);
          if(j%2)continue;
          for(let k=0;k<5;k++){
            const b=k*TAU2/5;
            sph([0xd95f49,0xf2b742,0xe9e9ce][i+1],u+.034*Math.cos(b),y+.036*Math.sin(b),v,.033,.033,.026);
          }
          sph(0xab6b35,u,y,v+.022,.024,.024,.016);
        }
      }
    });
  }

  const projectorBeam=StreetModels.cone(1.75,5.6,0xfff0b2,.18);
  function makeProjectorMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 放映机';
    const body=encounterPart('放映机台',(box,cyl,sph,form,coat)=>{
      const {pad,grille,lathe}=EncounterCraft(box,cyl,sph,form,coat);
      lathe(0x3b4854,0,0,0,[[0,.253],[.061,.264],[.181,.117],[.851,.074],[1.087,.2]]);
      pad(0x2d3e4e,0,1.21,0,.469,.338,.619);
      lathe(0x334247,0,1.238,.279,[[0,.117],[.057,.094],[.126,.133],[.159,.128]],16,0,0,P/2);
      cyl(0xffdc80,0,1.238,.44,.096,.015,0,0,P/2);
      for(const z of [-.148,.164]){
        cyl(0x9aa1a0,0,1.474,z,.162,.071,0,P/2);
        cyl(0x293443,0,1.474,z,.128,.08,0,P/2);
        cyl(0xb3b7af,0,1.474,z,.038,.112,0,P/2);
        for(let j=0;j<4;j++)box(0x9da5a4,0,1.474,z,.086,.023,.267,0,0,j*P/4);
      }
      grille(0,1.21,-.31,.312,.222,6);
    });
    g.add(body);
    // 透光放映光锥 + 巨幕皮影画框
    const beam=projectorBeam();
    beam.position.set(0,1.65,3.1);
    beam.rotation.x=-P/2+.12;
    g.add(beam);
    const screen=encounterPart('银幕背板',(box,cyl,sph,form,coat)=>{
      const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0x2e414d,0,2.2,5.81,4.593,2.801,.142);
      coat('cloth',()=>pad(0xe9e0c5,0,2.2,5.675,4.277,2.469,.047));
      for(const s of [-1,1]){
        const x=s*2.131;
        cyl(0x434f59,x,1.71,5.81,.044,3.422);
        pad(0x374955,x,.065,5.612,.289,.131,.588);
        wire(0x5a6664,.031,[[x,.042,5.435],[x,.943,5.768]],'metal',false);
        for(let j=0;j<4;j++)box(0x6b7c76,s*2.205,1.064+.651*j,5.719,.078,.029,.027);
      }
    });
    g.add(screen);
    // 巨型皮影鼠剪影（触发时亮出）
    const shadow=encounterPart('巨幕皮影鼠',(box,cyl,sph,form,coat)=>{
      const {wire}=EncounterCraft(box,cyl,sph,form,coat);
      const dark=0x35313a;
      sph(dark,-.181,.091,0,.839,.524,.026);
      sph(dark,.543,.273,0,.531,.468,.033);
      sph(dark,1.009,.128,0,.232,.176,.024);
      sph(dark,.388,.69,0,.223,.209,.017);
      sph(dark,.799,.7,0,.192,.184,.015);
      sph(0xffe194,.79,.366,-.028,.053,.061,.011);
      for(const x of [-.621,.421])sph(dark,x,-.371,0,.232,.096,.039);
      wire(dark,[.068,.053,.037,.021],[[0,.017,0],[-1.147,.01,0],[-1.551,.175,0],[-1.683,.649,0]],'matte',false);
    });
    EncounterPrint(screen,3.731,.336,0,3.093,5.642,'#3e4c54','#ffd789','海风露天电影社 · 周末放映',P);
    shadow.position.set(0,1.914,5.598);
    shadow.visible=false;
    g.shadowRat=shadow;
    g.beam=beam;
    g.add(shadow);
    return g;
  }

  function makeShutterMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 骑楼卷帘门';
    const frame=encounterPart('卷帘门框',(box,cyl,sph,form,coat)=>{
      const {pad,grille,controls}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        for(const s of [-1,1]){
          pad(0x494f51,s*1.152,1.444,0,.158,2.89,.221);
          box(0x27363a,s*1.089,1.436,.114,.033,2.814,.042);
          pad(0x707e79,s*1.17,.067,0,.195,.133,.246);
        }
        pad(0x8b745c,0,2.852,0,2.524,.311,.339);
      });
      controls(1.263,1.051,.107,.151,.256);
      for(const s of [-1,1])grille(s*.996,2.854,.173,.239,.168,4);
    });
    const blade=encounterPart('卷帘门叶',(box,cyl,sph,form,coat)=>{
      const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        for(let i=-8;i<=8;i++)pad(i%2?0x84968e:0x7b8d8a,0,i*.142,0,2.134,.139,.076);
        pad(0x384749,0,-1.212,0,2.132,.05,.096);
      });
      wire(0x384946,.014,[[-.117,-.985,.032],[-.109,-.985,.093],[.109,-.985,.093],[.117,-.985,.032]]);
    });
    blade.position.set(0,2.35,0);
    blade.scale.y=.25;
    g.blade=blade;
    g.add(frame);g.add(blade);
    return g;
  }

  function durian(){
    return encounterPart('带刺榴莲',(box,cyl,sph,form,coat)=>{
      const {wire,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('rough',()=>sph(0x94a040,0,0,0,.169,.178,.163));
      wire(0x7a582f,[.022,.014,.017],[[0,.148,0],[.026,.189,0],[.027,.23,.003]],'wood',false);
      fine('rough',()=>{
        const thorn=RIG.cylG(.002,.034,.059,5);
        for(let i=0;i<53;i++){
          const a=i*2.4,b=Math.acos(1-(i+.6)/27);
          form(thorn,i%3===0?0x87913d:0xc6bd58,
            .178*Math.sin(b)*Math.cos(a),.179*Math.cos(b),-.171*Math.sin(b)*Math.sin(a),a,-b);
        }
      });
    });
  }
  function makeDurianRackMesh(){
    const g=new THREE.Group();
    const rack=encounterPart('榴莲果架',(box,cyl,sph,form,coat)=>{
      const {crate,pad}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1]){
        for(const j of [-1,1])pad(0x765037,s*.51,.381,j*.24,.075,.759,.074);
        box(0x915333,0,.307,s*.241,1.073,.091,.057);
      }
      crate(0,.661,0,1.272,.207,.751,0xb67743,true);
      crate(-.185,.021,0,.779,.324,.388,0x33685b);
      pad(0x863e2e,0,.667,.397,.647,.194,.041);
    });
    EncounterPrint(rack,.615,.162,0,.669,.423,'#a33c31','#fff1ba','阿梅 · 熟果');
    const fruit=new THREE.Group();
    for(let i=0;i<5;i++){
      const ball=durian();
      ball.position.set((i<3?i-1:i-3.5)*.397,.867,i<3?-.154:.146);
      ball.rotation.z=i*.26-.472;
      fruit.add(ball);
    }
    g.fruit=fruit;g.add(rack,fruit);
    return g;
  }

  function makeSprinklerMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 菜园洒水器';
    const base=encounterPart('洒水底座',(box,cyl,sph,form,coat)=>{
      const {lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
      lathe(0x497454,0,0,0,[[0,.302],[.065,.307],[.122,.214],[.145,.11]]);
      lathe(0xc9994e,0,.094,0,[[0,.081],[.221,.055],[.315,.054],[.342,.102],[.407,.107]]);
      cyl(0x405651,0,.499,0,.088,.067);
      cyl(0x9d6444,.122,.248,0,.062,.207,0,P/2);
      cyl(0xbb4535,.202,.244,0,.113,.03,0,P/2);
      wire(0x375244,.034,[[0,.097,0],[-.19,.171,0],[-.471,.038,.109],[-.632,.038,.311],[-.422,.038,.423],[.014,.038,.434]],'rubber',false);
      coat('rough',()=>lathe(0xdb702b,.649,.019,.337,[[0,.022],[.134,.093],[.272,.113],[.318,.042]],11));
      for(let j=0;j<6;j++){
        const a=j*2.4;
        wire(0x4e803c,[.021,.046,.01],[[.649,.283,.337],[.64+.071*Math.cos(a),.401,.33+.063*Math.sin(a)],[.65+.162*Math.cos(a),.512+.042*Math.sin(a),.34+.115*Math.sin(a)]],'foliage',false);
      }
    });
    const arm=encounterPart('洒水喷臂',(box,cyl,sph,form,coat)=>{
      const {lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1]){
        wire(0xcea158,.038,[[0,.55,0],[s*.279,.55,0],[s*.328,.581,s*.064]],'metal',false);
        lathe(0x47646a,s*.313,.57,.052*s,[[0,.057],[.043,.072],[.103,.053]],10,0,-s*.873,s*.26);
      }
      cyl(0xb7833f,0,.558,0,.07,.073);
    });
    const sprays=encounterPart('旋转洒水弧线',(box,cyl,sph,form,coat)=>{
      const {wire}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1])for(let j=0;j<3;j++){
        const w=(.072+j*.117)*s,r=1.28+j*.44;
        wire(j===0?0x89c9d6:0xa3dbe2,[.018,.019,.012,.005],[[s*.39,.626,s*.092],[s*.81,.911,w],[s*r*.84,1.06-j*.026,w*1.67],[s*r,.811,w*1.91]],'water',false);
        for(let k=0;k<4;k++)sph(0x95d9df,s*r*(1.023+k*.062),.754-.162*k,w*(1.81+.22*k),.016,.032,.015);
      }
    });
    sprays.visible=false;
    g.solidRoot=base;g.sprays=sprays;arm.add(sprays);
    g.arm=arm;
    g.add(base);g.add(arm);
    return g;
  }

  function makeSeesawMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 翘翘板';
    const stand=encounterPart('翘翘板支座',(box,cyl,sph,form,coat)=>{
      const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1]){
        const z=s*.258;
        wire(0x3b6f93,.049,[[-.283,.081,z],[-.07,.687,z],[0,.738,z],[.078,.685,z],[.283,.081,z]],'metal',false);
        pad(0x244157,0,.078,z,.749,.135,.166);
        cyl(0xf6c768,0,.72,z,.127,.081,0,0,P/2);
        cyl(0x44535c,0,.72,z,.057,.104,0,0,P/2);
      }
      cyl(0x758188,0,.719,0,.07,.559,0,0,P/2);
    });
    const plank=encounterPart('翘翘板梁',(box,cyl,sph,form,coat)=>{
      const {pad,wire,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('wood',()=>pad(0xd89446,0,0,0,2.814,.116,.403));
      for(const s of [-1,1]){
        coat('plastic',()=>pad(s<0?0xed6951:0x4f9c90,s*1.176,.108,0,.453,.098,.464));
        wire(0x4f6468,.026,[[s*.859,.046,-.133],[s*.828,.314,-.13],[s*.824,.352,-.079],[s*.824,.352,.079],[s*.828,.314,.13],[s*.859,.046,.133]],'metal',false);
        coat('rubber',()=>{
          cyl(0x283c41,s*.824,.352,0,.033,.143,0,0,P/2);
          cyl(0x334145,s*1.221,-.119,0,.084,.132);
        });
        fine('metal',()=>{for(const j of [-1,1])cyl(0xe6dbbd,s*1.051,.159,j*.176,.011,.021);});
      }
    });
    plank.position.set(0,.72,0);
    plank.rotation.z=.22;
    g.plank=plank;
    g.add(stand);g.add(plank);
    return g;
  }

  function makeTrashStationMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 四色垃圾分类亭';
    const colors=[0x2c74c9,0x3fa35b,0xd44545,0x646c75];
    g.bins=[];
    for(let i=0;i<4;i++){
      const bin=encounterPart('分类桶_'+i,(box,cyl,sph,form,coat)=>{
        const {pad,wire,wheel}=EncounterCraft(box,cyl,sph,form,coat);
        const c=colors[i];
        const shell=FORM3.loft('y',[[.035,.18,.167],[.162,.187,.182],[.777,.226,.226],[.809,.237,.233]],12,.21);
        coat('plastic',()=>{
          form(shell,c,0,0,0);
          pad(0x26383f,0,.819,0,.482,.059,.477);
          pad(c,0,.856,-.012,.452,.057,.443);
          pad(0x223137,0,.888,.04,.253,.027,.148);
        });
        for(const s of [-1,1])wheel(.176*s,.068,-.137,.068,.052);
        wire(0x253a3e,.016,[[-.173,.809,-.215],[-.156,.873,-.267],[.156,.873,-.267],[.173,.809,-.215]]);
        pad(0xd5dcc6,0,.571,.211,.167,.153,.018,0,0,.067);
        for(let j=-1;j<=1;j++)box(c,j*.041,.582,.224,.024,.078,.012,0,j*.33);
        box(0x384348,0,.129,.202,.162,.028,.072);
      });
      bin.position.set((i-1.5)*.56,0,0);
      g.bins.push(bin);
      g.add(bin);
    }
    const sign=encounterPart('分类牌',(box,cyl,sph,form,coat)=>{
      const {pad}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1]){
        pad(0x495958,s*1.099,.869,-.483,.081,1.738,.087);
        pad(0x4b5853,s*1.099,.068,-.483,.24,.136,.261);
      }
      pad(0x274740,0,1.369,-.442,2.346,.367,.093);
      coat('metal',()=>pad(0x517569,0,1.724,-.104,2.551,.081,1.067,0,0,.096));
      for(let i=0;i<4;i++)pad(colors[i],(i-1.5)*.562,1.239,-.382,.507,.037,.027);
    });
    EncounterPrint(sign,2.062,.179,0,1.419,-.393,'#24423c','#ebebc7','可回收  ·  厨余  ·  有害  ·  其他');
    g.add(sign);
    return g;
  }

  function makeSewerGrateMesh(){
    return encounterPart('下水道鼠洞',(box,cyl,sph,form,coat)=>{
      const {pad,lathe}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        pad(0x525a59,0,.026,0,.933,.047,.73);
        pad(0x1a292b,0,.053,0,.778,.019,.554);
        for(let i=-4;i<=4;i++)pad(0x65706f,i*.082,.068,0,.033,.029,.572);
        for(const s of [-1,1]){
          box(0x414b4d,0,.083,s*.188,.764,.018,.023);
          for(const j of [-1,1])cyl(0xa09c81,s*.413,.052,j*.308,.026,.017);
        }
        lathe(0x4d5b5c,0,.126,-.489,[[0,.28],[.186,.28],[.206,.315],[.273,.314]],18,0,0,P/2);
        cyl(0x1a282b,0,.126,-.214,.241,.012,0,0,P/2);
        for(let i=0;i<=6;i++){
          const a=i*.512;
          cyl(0x9d997b,.28*Math.cos(a),.125+.28*Math.sin(a),-.214,.019,.021,0,0,P/2);
        }
      });
    });
  }

  const makeNewsVanTrim=StreetModels.trim((rig,glow)=>{
    for(const s of [-1,1])RIG.addPart(rig,RIG.boxG(.03,.24,3.4),'#d93838',s*.86,.86,-.72);
    // 车顶转播设备架 + 抛物面卫星锅 + 馈源高频头 + 红闪直播灯
    RIG.addPart(rig,FORM3.bevel(1.22,.06,2.3,.015),'#353d47',0,1.82,-.92);
    RIG.addPart(rig,RIG.cylG(.06,.08,.48,10),'#4b5563',0,2.06,-1.15);
    RIG.addPart(rig,RIG.sphCapG(.52,18,8,1.05),'#d4dde6',0,2.45,-1.15,-2.35,0,0);
    RIG.addPart(rig,RIG.cylG(.04,.04,.24,8),'#28303a',0,2.38,-1.02,.7,0,0);
    RIG.addPart(glow,RIG.cylG(.05,.05,.09,8),'#ff3428',0,2.44,-.92);
  });
  function makeNewsVanMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 潮湾直播车';
    const van=new THREE.Group();
    van.name='潮湾直播车车身';
    const base=StreetModels.vehicle('van','#f2f6fa',{len:4.05,wid:1.72});
    base.position.z=-.72;
    van.add(base);
    van.add(makeNewsVanTrim());
    for(const s of [-1,1])EncounterPrint(van,2.196,.287,s*.883,.871,-.877,'#ab2b31','#fff2d8','潮湾一线  •  现场直击',s*P/2);
    const cam=encounterPart('直播摄像机',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire,controls}=EncounterCraft(box,cyl,sph,form,coat);
      cyl(0x313d42,0,.846,0,.038,.571);
      for(let j=0;j<3;j++){
        const a=j*2*P/3,x=.361*Math.sin(a),z=.361*Math.cos(a);
        wire(0x566672,[.019,.021,.032,.028],[[x,.038,z],[x*.632,.341,z*.632],[x*.58,.382,z*.58],[0,.963,0]],'metal',false);
        cyl(0x222c2e,x,.025,z,.033,.051);
        wire(0x3e4a4c,.011,[[x*.779,.214,z*.779],[0,.339,0]]);
      }
      cyl(0x3d4b51,0,1.094,0,.094,.088);
      pad(0x31414a,0,1.243,0,.247,.239,.434);
      lathe(0x232a30,0,1.242,.19,[[0,.105],[.123,.09],[.136,.117],[.194,.12]],16,0,0,P/2);
      coat('glass',()=>cyl(0x465e70,0,1.242,.389,.089,.012,0,0,P/2));
      cyl(0x253340,0,1.245,.397,.065,.009,0,0,P/2);
      controls(.076,1.253,-.225,.164,.132);
      wire(0x212932,.018,[[0,1.352,-.139],[0,1.432,-.117],[0,1.432,.098],[0,1.332,.118]]);
      pad(0xe05043,0,1.391,.163,.059,.042,.043);
      cyl(0x374042,-.154,1.362,.09,.041,.245,0,0,P/2);
      wire(0x2e3234,.021,[[.068,1.144,0],[.251,1.051,-.22],[.273,1.084,-.37]],'rubber',false);
    });
    cam.position.set(-.45,0,2.05);
    cam.rotation.y=-.5;
    g.cam=cam;
    g.solidRoot=van;
    g.add(van,cam);
    return g;
  }

  function makeArtPedestalMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 抽象雕塑台';
    const base=encounterPart('美术馆底座',(box,cyl,sph,form,coat)=>{
      const {pad}=EncounterCraft(box,cyl,sph,form,coat);
      coat('stone',()=>{
        pad(0xa4a49d,0,.076,0,1.558,.152,1.544);
        pad(0xd2c4aa,0,.397,0,1.317,.521,1.325);
        pad(0xe6d8bd,0,.709,0,1.46,.099,1.451);
      });
      pad(0x27414a,0,.419,.682,.648,.199,.044);
      cyl(0x766548,0,.774,0,.321,.06);
    });
    const art=encounterPart('抽象金属雕塑',(box,cyl,sph,form,coat)=>{
      const {wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        wire(0xa78651,[.104,.141,.097,.122,.091,.051],[[0,.785,0],[-.238,1.117,0],[-.394,1.56,.064],[-.12,1.931,.203],[.274,2.028,.147],[.467,1.742,.131]],'metal',false);
        wire(0x3e8783,[.127,.18,.164,.068],[[0,.791,0],[.329,1.206,-.065],[.245,1.511,-.162],[-.119,1.765,.21]],'metal',false);
        wire(0xcd5840,[.048,.121,.088,.052],[[.291,1.129,-.01],[-.171,1.314,.121],[.054,1.661,.012],[.329,1.464,-.102]],'metal',false);
        sph(0xe9b75c,.234,1.612,-.032,.148,.156,.151);
      });
    });
    EncounterPrint(base,.608,.168,0,.419,.709,'#2c4349','#f6e6bd','潮汐 · 07');
    g.art=art;g.add(base,art);
    return g;
  }

  function makeInsSignMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 保险霓虹牌';
    const frame=encounterPart('霓虹牌架',(box,cyl,sph,form,coat)=>{
      const {pad,wire,grille}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        for(const s of [-1,1]){
          pad(0x36444b,s*1.113,.99,0,.083,1.974,.128);
          pad(0x5f6765,s*1.113,.06,0,.305,.116,.606);
          wire(0x3f4a4d,.028,[[s*1.113,.087,-.252],[s*1.113,.551,0],[s*1.113,.087,.252]]);
        }
        pad(0x253441,0,1.728,0,2.594,.931,.197);
        for(const s of [-1,1])box(0xb49b69,0,1.726+s*.424,.102,2.51,.023,.03);
        for(let i=-8;i<=8;i++)for(const s of [-1,1])cyl(0xf5dc94,i*.149,1.72+s*.382,.109,.018,.036,0,0,P/2);
      });
      grille(0,1.728,-.12,.87,.463,8);
      wire(0x263432,.014,[[.31,1.58,-.117],[.583,1.367,-.135],[.854,1.199,-.13],[1.111,1.321,-.078],[1.111,.077,-.061]],'rubber');
    });
    const good=EncounterPrint(g,2.38,.701,0,1.72,.113,'#157660','#ffefbb','潮湾保险 · 零拒赔');
    const bad=EncounterPrint(g,2.38,.701,0,1.72,.113,'#ae2a27','#ffdd6d','潮湾保险 · 绝不赔付');
    bad.visible=false;
    g.good=good;g.bad=bad;
    g.add(frame);
    return g;
  }

  function makeBasketballMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 街头篮球';
    const ball=encounterPart('橙色篮球',(box,cyl,sph,form,coat)=>{
      const {wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('rubber',()=>{
        sph(0xcb5b27,0,0,0,.217,.217,.217);
        for(let i=0;i<4;i++){
          const seam=[];
          for(let j=0;j<=26;j++){
            const a=j*P/13;
            const h=i<2?0:.49+.211*Math.sin(a*2);
            const x=.214*Math.cos(h)*Math.cos(a),y=.214*Math.cos(h)*Math.sin(a);
            seam.push(i===0?[x,y,0]:i===1?[0,y,x]:[x,y,(i===2?1:-1)*.214*Math.sin(h)]);
          }
          wire(0x4e3125,.009,seam,'rubber');
        }
      });
    });
    ball.position.y=.221;
    g.ball=ball;g.add(ball);
    return g;
  }

  function makeFlourSackMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 面粉袋堆';
    const sacks=encounterPart('鼓囊面粉袋',(box,cyl,sph,form,coat)=>{
      const {pad,fine}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1])box(0x8f603d,s*.392,.051,0,.125,.102,.766);
      for(let i=-2;i<=2;i++)box(0xae7745,0,.119,i*.161,1.239,.063,.148);
      coat('cloth',()=>{
        for(let i=0;i<3;i++){
          const x=i===2?0:i*.57-.282,z=i===2?-.037:.015,y=i===2?.649:.149;
          const sack=FORM3.loft('y',[[0,.207,.189],[.074,.29,.234],[.241,.292,.258],[.424,.257,.197],[.509,.244,.056],[.548,.253,.018]],14,.587);
          form(sack,[0xd8c7a4,0xcfbfa1,0xdfd4b9][i],x,y,z);
          fine('cloth',()=>{
            for(const j of [-1,1])box(0x9a4f39,x+j*.167,y+.214,z+.252,.029,.176,.012);
            pad(0x994a39,x,y+.229,z+.259,.227,.133,.016);
            for(let j=-1;j<2;j++)box(0xf2ddb0,x+.043*j,y+.23,z+.268,.013,.089,.013,0,-j*.5);
            for(let j=-4;j<=4;j++)box(0x806a4b,x+j*.052,y+.526,z+.034,.028,.012,.009);
          });
        }
      });
    });
    g.sacks=sacks;g.add(sacks);
    return g;
  }

  function makeMazeDecoyMesh(){
    const model=encounterPart('迷宫大奶酪',(box,cyl,sph,form,coat)=>{
      const {lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
      // 托盘内端贴合石台顶面，外端靠独立短柱承托。石台局部受损后托盘仍有落地支撑。
      lathe(0x83583c,0,0,.308,[[0,.058],[.051,.058],[.073,.041],[.455,.041],[.477,.058],[.5,.058]],10);
      cyl(0x98743d,0,.105,.308,.046,.026);
      lathe(0x425352,0,0,0,[[.491,.306],[.5,.352],[.527,.36],[.53,.313]],16);
      coat('ceramic',()=>{
        lathe(0xe6a634,0,.529,0,[[0,.253],[.029,.29],[.202,.291],[.234,.257]],16);
        for(let i=0;i<7;i++){
          const a=i*2.42,r=.037+i%3*.012;
          cyl(0xb46b2d,.282*Math.sin(a),.595+.066*(i%2),.282*Math.cos(a),r,.021,a,0,P/2);
          if(i<4)cyl(0xb86e31,.137*Math.sin(a),.765,.137*Math.cos(a),r,.007);
        }
      });
      wire(0xa7702f,[.077,.069,.05],[[0,.625,0],[.253,.691,.05],[.394,.768,.12]],'metal',false);
      cyl(0x34383c,.401,.772,.122,.039,.02,0,-1.04);
    });
    const g=new THREE.Group();
    model.scale.set(.75,1,.75);
    model.position.z=.44;
    g.add(model);g.decoy=model;
    return g;
  }

  // ---- ⑥ 镜湖公园常驻模型 ----
  function makeDinoFossilMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 化石展台';
    const ped=encounterPart('博物馆展台',(box,cyl,sph,form,coat)=>{
      const {pad}=EncounterCraft(box,cyl,sph,form,coat);
      coat('stone',()=>{
        pad(0x7c8079,0,.052,0,2.212,.105,1.269);
        pad(0xc5b594,0,.437,0,1.999,.682,1.114);
        pad(0x756a58,0,.77,0,2.111,.049,1.216);
      });
      pad(0x3b4f4c,0,.427,.571,1.059,.31,.048);
      for(const s of [-1,1])for(let i=0;i<6;i++)box(0x897a62,s*(.654+i*.051),.431,.557,.021,.37,.032);
    });
    const bones=encounterPart('恐龙骨架',(box,cyl,sph,form,coat)=>{
      const {pad,wire,fine}=EncounterCraft(box,cyl,sph,form,coat);
      const bone=0xc5b692,brown=0x796849;
      wire(bone,[.024,.046,.078,.088,.048,.068],[[-1.124,1.077,-.107],[-.824,1.107,-.016],[-.296,1.338,0],[.351,1.429,0],[.596,1.582,0],[.722,1.583,0]],'rough',false);
      for(let i=0;i<8;i++){
        const x=-.397+i*.113,y=1.368+.017*i,r=.151+.096*Math.sin(i*.373);
        cyl(brown,x,y,0,.071,.048,.013,P/2+.142);
        for(const s of [-1,1])wire(bone,[.031,.022,.016],[[x,y,0],[x-.052,y-.113,s*r],[x-.054,y-.283,s*r*.58]],'rough',i%2===1);
      }
      for(const s of [-1,1]){
        wire(bone,[.066,.057,.044,.029],[[-.239,1.341,.073*s],[-.076+.14*s,1.12,.229*s],[-.213+.14*s,.848,.225*s],[-.081+.14*s,.807,.225*s]],'rough',false);
        wire(bone,[.04,.032,.019],[[.356,1.429,.074*s],[.297,1.221,.206*s],[.44,1.142,.21*s]],'rough',false);
        sph(bone,-.064+.14*s,.817,.226*s,.111,.031,.077);
      }
      sph(bone,.761,1.608,0,.184,.161,.152);
      for(const s of [-1,1])sph(0x4d493c,.813,1.643,s*.121,.063,.066,.042);
      pad(bone,.948,1.566,0,.293,.089,.213,0,-.134);
      pad(bone,.923,1.453,0,.267,.042,.169,0,-.183);
      fine('matte',()=>{
        for(let i=0;i<5;i++)for(const s of [-1,1])cyl(0xeadfc5,.854+i*.052,1.508-i*.009,s*.08,.014,.061);
      });
      cyl(0x544d3d,.274,1.107,0,.022,.632);
    });
    const monument=encounterPart('白垩纪鼠标牌',(box,cyl,sph,form,coat)=>{
      const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      cyl(0xb79049,-.527,1.326,-.367,.023,1.106);
      pad(0x743d2e,-.527,1.879,-.367,1.104,.283,.053);
      sph(0x774832,-.027,.962,.379,.197,.133,.094);
      sph(0x724532,.143,.973,.381,.104,.099,.08);
      sph(0xc1846a,.144,1.045,.392,.046,.043,.044);
      sph(0x242321,.177,.995,.45,.016,.018,.016);
      wire(0x865a47,.014,[[-.211,.949,.373],[-.312,.821,.402],[-.416,.808,.52]],'rough',false);
      cyl(0xb38a4b,0,.81,.391,.22,.053);
    });
    EncounterPrint(ped,1.011,.256,0,.423,.6,'#345149','#f5d393','海湾自然博物馆');
    EncounterPrint(monument,1.068,.242,-.527,1.879,-.334,'#a44337','#ffdd7d','白垩纪巨鼠');
    monument.visible=false;
    g.monument=monument;g.add(ped,bones,monument);
    return g;
  }

  function makeHospitalBedMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 医院推床';
    const bed=encounterPart('急诊推床',(box,cyl,sph,form,coat)=>{
      const {pad,wire,wheel}=EncounterCraft(box,cyl,sph,form,coat);
      const chrome=0x889da6;
      coat('cloth',()=>{
        pad(0xa2bec0,0,.628,0,1.857,.169,.792);
        pad(0xdcd7c2,-.654,.783,0,.395,.135,.642,0,-.106);
        pad(0x628b8d,.463,.714,0,.588,.066,.805);
        box(0x9eb9b5,.322,.746,0,.069,.015,.788);
      });
      coat('metal',()=>{
        pad(0x53646d,0,.535,0,1.921,.089,.839);
        box(chrome,0,.268,0,1.61,.044,.601);
        for(const s of [-1,1]){
          const z=s*.428;
          wire(chrome,.024,[[-.491,.516,z],[-.491,.827,z],[-.446,.879,z],[.63,.879,z],[.691,.828,z],[.691,.526,z]],'metal',false);
          for(let j=0;j<4;j++)box(chrome,-.317+j*.271,.695,z,.018,.311,.024);
          for(const j of [-1,1]){
            const x=.746*j;
            cyl(chrome,x,.372,z*.79,.034,.317);
            wheel(x,.122,z*.79,.122,.065,true);
            wire(0x687681,.026,[[x-.026,.13,z*.657],[x,.274,z*.757],[x+.071,.29,z*.761]]);
          }
          box(0x577981,0,.409,z*.625,.739,.076,.064,0,-.294*s);
        }
        wire(chrome,.032,[[-.941,.544,-.37],[-.971,1.044,-.37],[-.965,1.076,-.315],[-.965,1.076,.315],[-.971,1.044,.37],[-.941,.544,.37]],'metal',false);
      });
      pad(0x8fabb0,-.952,.784,0,.066,.376,.69);
      for(const [w,h] of [[.163,.056],[.059,.155]])box(0xbe473f,-.99,.81,0,.016,h,w);
    });
    g.bed=bed;g.add(bed);
    return g;
  }

  function makeFountainValveMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 音乐喷泉阀';
    const valve=encounterPart('喷泉控制阀',(box,cyl,sph,form,coat)=>{
      const {wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        wire(0x4b6e71,.078,[[0,.234,.42],[0,.65,.507],[0,.941,.508],[0,.941,.641]],'metal',false);
        cyl(0x91754a,0,.943,.624,.109,.183,0,0,P/2);
        cyl(0xbba768,0,.943,.762,.059,.193,0,0,P/2);
        const rim=[];
        for(let j=0;j<=20;j++)rim.push([Math.sin(j*P/10)*.212,.943+Math.cos(j*P/10)*.212,.781]);
        wire(0xb84034,.027,rim,'metal',false);
        for(let i=0;i<3;i++)box(0xb84535,0,.943,.781,.4,.032,.031,0,i*P/3);
        for(const s of [-1,1])cyl(0xac9064,0,.637+s*.064,.5,.101,.044);
      });
    });
    const jets=new THREE.Group();
    for(let i=0;i<5;i++){
      const a=i/5*TAU2;
      const jet=encounterPart('彩虹水柱_'+i,(box,cyl,sph,form,coat)=>{
        const {wire,fine}=EncounterCraft(box,cyl,sph,form,coat);
        const k=i%2?0x63d2dd:0x98dfec;
        wire(k,[.085,.072,.069,.05,.028,.012],[[0,.299,0],[.091,1.612,0],[.294,2.918,0],[.486,3.634,0],[.76,3.897,0],[1.001,3.819,0]],'water',false);
        fine('water',()=>{
          for(let j=0;j<13;j++){
            const a=j*.075;
            sph(k,1.055+.478*a,3.756-2.851*a*a,.171*Math.sin(j)*a,.036,.07+.034*Math.sin(j),.041);
          }
        });
      });
      jet.rotation.y=-a;
      jet.position.set(Math.cos(a)*.8,0,Math.sin(a)*.8);
      jets.add(jet);
    }
    jets.visible=false;
    g.jets=jets;g.add(valve,jets);
    return g;
  }

  function makeQuietBoardMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 图书馆分贝屏';
    const post=encounterPart('分贝监测柱',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,grille,fine}=EncounterCraft(box,cyl,sph,form,coat);
      lathe(0x40505a,0,0,0,[[0,.226],[.099,.229],[.15,.099],[1.566,.079]]);
      pad(0x233543,0,1.78,0,1.31,.767,.22);
      for(const s of [-1,1]){
        box(0xb5b9a4,0,1.778+s*.311,.109,1.185,.026,.03);
        fine('metal',()=>cyl(0x939c89,.61*s,1.767,.111,.016,.043,0,0,P/2));
      }
      grille(0,1.844,-.121,.705,.423,7);
      lathe(0x52625f,0,1.283,.086,[[0,.051],[.087,.071],[.137,.08]],12,0,0,P/2);
      sph(0x283337,0,1.283,.249,.076,.082,.06);
    });
    const calm=EncounterPrint(g,1.155,.511,0,1.78,.123,'#236057','#b7eac6','安静  28 dB');
    const loud=EncounterPrint(g,1.155,.511,0,1.78,.123,'#9f3635','#ffeb90','超标  999 dB');
    loud.visible=false;
    g.calm=calm;g.loud=loud;g.add(post);
    return g;
  }

  // ---- ⑦ 南港工业区 & 工地常驻模型 ----
  function makeConveyorMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 物流传送带';
    const frame=encounterPart('滚筒传送带',(box,cyl,sph,form,coat)=>{
      const {pad,grille,controls}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        for(const s of [-1,1]){
          for(const j of [-1,1]){
            pad(0x465760,j*1.419,.257,s*.441,.096,.479,.077);
            pad(0x253338,j*1.419,.036,s*.441,.203,.066,.144);
          }
          pad(0x3d5463,0,.472,s*.521,3.542,.205,.084);
          for(let i=0;i<9;i++)box(0xcc9b47,i*.38-1.541,.486,s*.565,.11,.09,.013,0,-.378);
          pad(0x495b66,1.508,.935,s*.53,.64,.837,.171);
          pad(0xd9993c,-1.691,.741,s*.517,.162,.456,.178);
        }
        for(let i=0;i<22;i++)cyl(i%3===0?0x889699:0x778484,i*.152-1.586,.552,0,.072,1.045,0,0,P/2);
        pad(0x364148,1.486,1.372,0,.696,.236,1.31);
        pad(0xbe8736,1.417,1.207,0,.373,.095,.447);
        cyl(0xd19a45,-1.699,.845,0,.056,1.084,0,0,P/2);
      });
      controls(1.474,.984,.631,.401,.29);
      grille(1.474,.721,.628,.436,.133,4);
    });
    const parcel=encounterPart('加急快递包裹',(box,cyl,sph,form,coat)=>{
      const {pad}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0xae804e,0,.151,0,.432,.302,.342);
      box(0xe2b86d,0,.153,0,.091,.309,.348);
      box(0xf3e6c5,.092,.308,0,.109,.012,.185);
      for(let i=0;i<4;i++)box(0x383734,.091,.315,.011+.013*i,.087,.006,.007);
      box(0xf2e5c8,-.054,.154,.177,.213,.157,.018);
      for(let i=0;i<5;i++)box(0x4f4537,.018-i*.032,.129,.189,.013,.087,.009);
    });
    parcel.position.set(.58,.625,.012);
    g.parcel=parcel;g.frame=frame;g.add(frame,parcel);
    return g;
  }

  function makeMagnetCraneMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 电磁吸盘';
    const sw=encounterPart('通电脚踏',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0x354651,0,.081,0,.731,.162,.703);
      lathe(0xc79a47,0,.159,0,[[0,.284],[.06,.291],[.081,.246]]);
      cyl(0xd34c3b,0,.26,0,.199,.107);
      for(let i=-1;i<=1;i++)box(0x9e4232,0,.315,i*.071,.269,.018,.019);
      pad(0x41525b,0,.081,-.805,.621,.162,.258);
      pad(0xaf7731,0,2.768,-.811,.237,5.422,.198);
      pad(0x455258,0,5.519,-.398,.322,.209,1.144);
      wire(0x505657,.049,[[0,4.814,-.737],[0,5.466,-.074]],'metal',false);
      wire(0x3e4751,.033,[[0,.145,-.184],[0,.145,-.392],[0,.17,-.691],[0,5.507,-.691],[0,5.59,0]],'rubber',false);
    });
    const disc=encounterPart('工业电磁铁',(box,cyl,sph,form,coat)=>{
      const {lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        lathe(0xc3872e,0,0,0,[[-.14,.854],[-.119,.948],[.114,.945],[.178,.701],[.219,.56]],24);
        cyl(0x2a373c,0,-.166,0,.846,.079);
        cyl(0x555e5d,0,.241,0,.323,.097);
        for(let j=0;j<14;j++){
          const a=TAU2*j/14;
          box(0x394245,.94*Math.sin(a),.004,.94*Math.cos(a),.154,.204,.032,a,.33);
          cyl(0x675a44,.711*Math.sin(a),.165,.711*Math.cos(a),.046,.042);
        }
        for(let j=0;j<3;j++){
          const x=Math.cos(j*TAU2/3),z=Math.sin(j*TAU2/3);
          wire(0x3c4a4f,.022,[[x*.506,.165,z*.506],[0,.796,0]],'metal',false);
        }
        cyl(0x5d7074,0,.743,0,.116,.164);
      });
    });
    const rope=encounterPart('升降吸盘吊缆',(box,cyl)=>{cyl(0x484d52,0,.5,0,.036,1);});
    rope.position.y=4.177;rope.scale.y=1.36;
    disc.position.set(0,3.4,0);
    g.disc=disc;g.rope=rope;g.add(sw,disc,rope);
    return g;
  }

  function makeCryoValveMesh(){
    return encounterPart('冷库液氮阀',(box,cyl,sph,form,coat)=>{
      const {lathe,wire,controls}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        lathe(0x8da6b0,0,0,0,[[.03,.328],[.117,.371],[1.252,.371],[1.426,.323],[1.511,.151]],18);
        for(const y of [.077,.348,1.282])cyl(0x50646e,0,y,0,.392,.062);
        lathe(0x4b7c94,0,1.503,0,[[0,.127],[.037,.14],[.156,.114]]);
        wire(0x6c7875,.034,[[-.246,.811,.207],[-.302,1.52,.197],[-.23,1.592,.042],[0,1.59,0]],'metal',false);
        cyl(0x876a48,0,.965,.391,.068,.248,0,0,P/2);
        const circle=[];
        for(let j=0;j<=16;j++)circle.push([.183*Math.sin(j*P/8),.965+.183*Math.cos(j*P/8),.524]);
        wire(0xcd4939,.023,circle,'metal',false);
        for(let i=0;i<3;i++)box(0xcb4b3b,0,.965,.524,.353,.029,.02,0,i*P/3);
        cyl(0xbcbba8,.193,1.426,.274,.114,.078,0,0,P/2);
        cyl(0xd8d4b7,.193,1.426,.316,.086,.013,0,0,P/2);
        box(0xa24335,.21,1.459,.324,.011,.069,.013,0,-.51);
      });
      controls(0,.622,.373,.301,.198);
    });
  }

  function makeWetConcreteMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 湿水泥坪';
    const slab=encounterPart('湿水泥地',(box,cyl,sph,form,coat)=>{
      const {pad,cone,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('stone',()=>pad(0x8c9190,0,.033,0,3.602,.065,2.812));
      for(const s of [-1,1]){
        box(0x87603f,s*1.811,.063,0,.049,.121,2.864);
        box(0x8e6445,0,.063,s*1.428,3.662,.122,.049);
        for(const j of [-1,1])cone(s*1.816,0,1.425*j,.678,0xd78728);
      }
      fine('gloss',()=>{
        for(let i=0;i<9;i++){
          const x=1.195*Math.sin(i*2.4),z=(i-4)*.268;
          sph(i%3?0x969c9b:0x7d8584,x,.065,z,.169+.231*(.5+.5*Math.cos(i)),.005,.023+.02*Math.sin(i*.61));
        }
      });
    });
    const statue=encounterPart('永久鼠雕塑',(box,cyl,sph,form,coat)=>{
      const {wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('stone',()=>{
        form(FORM3.loft('x',[[-.311,.069,.076],[-.201,.199,.202],[.013,.198,.163],[.192,.16,.156],[.351,.121,.116],[.443,.051,.053]],14),0x7a8284,0,.197,0);
        for(const s of [-1,1]){
          sph(0x737a79,.173,.359,.109*s,.091,.093,.05);
          sph(0x455257,.304,.246,.131*s,.026,.028,.019);
          for(const j of [-1,1])sph(0x737a76,.191*j,.036,.143*s,.077,.047,.06);
        }
        sph(0x505f63,.42,.206,0,.044,.044,.046);
        wire(0x6f7775,[.039,.025,.018,.009],[[-.188,.158,0],[-.431,.039,.042],[-.588,.024,-.091],[-.685,.021,-.25]],'stone',false);
        for(let i=0;i<8;i++){
          const x=.471-.197*i,z=.544+.058*(i%2)-.057*Math.cos(i*1.1);
          sph(0x677172,x,-.001,z,.047,.01,.059);
          for(let j=-1;j<=1;j++)sph(0x6a7371,x+.033*j,-.001,z+.069,.012,.009,.017);
        }
      });
    });
    statue.position.y=.065;
    statue.visible=false;
    g.statue=statue;g.add(slab,statue);
    return g;
  }

  function makePortaPottyMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 移动厕所';
    const cabin=encounterPart('蓝棚移动厕所',(box,cyl,sph,form,coat)=>{
      const {pad,wire,grille}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0x354b56,0,.083,0,1.178,.166,1.179);
      coat('plastic',()=>{
        pad(0x3c7e9e,0,1.195,-.033,1.162,2.13,1.099);
        for(const s of [-1,1]){
          pad(0x518ba3,s*.502,1.177,.493,.125,2.099,.134);
          for(let i=-2;i<=2;i++)pad(0x417290,s*.577,1.084,i*.186,.031,1.648,.049);
          for(let i=0;i<4;i++)box(0x244856,s*.582,2.002+i*.05,0,.015,.024,.634);
        }
        pad(0x226084,0,1.159,.548,.909,1.977,.069);
        for(const y of [.699,1.655])pad(0x376f89,0,y,.583,.77,.743,.035);
        pad(0xc7d0bf,0,2.283,0,1.209,.137,1.217);
      });
      pad(0x324047,.337,1.11,.603,.143,.137,.032);
      pad(0xc54238,.337,1.122,.628,.104,.068,.026);
      wire(0x354048,.022,[[.338,.998,.591],[.338,.981,.68],[.338,.784,.68],[.338,.759,.591]],'metal',false);
      for(const y of [.391,1.128,1.822])cyl(0x92a6a6,-.453,y,.592,.024,.118);
      grille(0,2.066,.608,.475,.107,3);
    });
    EncounterPrint(cabin,.391,.153,0,1.742,.608,'#154655','#c9e2dd','流动公厕');
    g.add(cabin);
    return g;
  }

  function makeCraneCtrlMesh(){
    return encounterPart('塔吊操控箱',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,grille,controls}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        pad(0x354048,0,.076,0,.801,.144,.593);
        pad(0xcf9136,0,.692,0,.722,1.111,.555);
        pad(0xe1aa3c,0,1.191,0,.772,.098,.605);
      });
      controls(0,.965,.289,.586,.324);
      grille(0,.379,.286,.472,.201,5);
      for(const s of [-1,1]){
        lathe(0x354452,.146*s,1.238,0,[[0,.079],[.047,.064],[.088,.026]]);
        cyl(0x474d52,.162*s,1.356,0,.016,.211,0,-s*.456);
        sph(s<0?0xce4d40:0x4b9874,.207*s,1.446,0,.053,.058,.053);
      }
      for(let j=-2;j<=2;j++)box(0x3d4747,j*.119,.653,.284,.063,.087,.021,0,-.472);
    });
  }

  function makeSiteMegaphoneMesh(){
    return encounterPart('工地大喇叭',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire,hoop,controls}=EncounterCraft(box,cyl,sph,form,coat);
      lathe(0x576266,0,0,0,[[0,.207],[.063,.225],[.179,.088],[2.079,.056]]);
      for(const s of [-1,1]){
        lathe(0xe7b750,0,1.946,0,[[0,.092],[.157,.116],[.248,.194],[.32,.263],[.353,.277]],16,0,0,s*P/2);
        cyl(0x644931,0,1.946,s*.359,.236,.016,0,0,P/2);
        cyl(0xd6a744,0,1.946,s*.387,.077,.087,0,0,P/2);
        hoop(0xe9ba56,0,1.946,s*.366,.246,.012);
      }
      pad(0x913a2f,0,.879,.111,.263,.342,.146);
      controls(0,.887,.192,.202,.215);
      wire(0x31363b,.014,[[.048,.841,.184],[.19,.653,.074],[.162,1.61,0],[.052,1.916,.042]],'rubber');
    });
  }

  // ---- ⑧ 东埠港常驻模型 ----
  // Two shared species serve the tank and the existing splash effect.
  function marketFish(i){
    const orange=i%2,fin=orange?0xe05225:0x4e849b;
    return encounterPart(orange?'金鲫':'银鲈',(box,cyl,sph,form)=>{
      const body=FORM3.loft('x',[[-.131,.014,.009],[-.084,.042,.034],[-.028,.067,.054],
        [.049,.073,.061],[.106,.048,.041],[.142,.014,.017]],10);
      body.streetFar=FORM3.loft('x',[[-.13,.009,.009],[-.028,.067,.054],[.049,.073,.061],
        [.106,.048,.041],[.14,.014,.017]],8);
      form(body,orange?0xf59739:0xb4d7df,0,0,0);
      const tail=FORM3.loft('x',[[-.187,.055,.009],[-.158,.041,.007],[-.12,.013,.009]],6);
      const dorsal=FORM3.loft('x',[[-.084,.002,.006],[-.056,.023,.008],[.052,.006,.004]],5);
      // 降级时保留鳍的薄边与尾尖，鱼市冰台也使用这套剪影。
      tail.streetFar=FORM3.loft('x',[[-.187,.052,.009],[-.12,.013,.009]],4);
      dorsal.streetFar=FORM3.loft('x',[[-.074,.016,.007],[.045,.004,.004]],4);
      form(tail,fin,0,.004,0);
      form(dorsal,fin,.007,.066,0);
      for(const s of [-1,1]){
        sph(0xffe9b4,.084,.019,s*.047,.021,.023,.009);
        sph(0x163840,.09,.022,s*.055,.013,.014,.007);
        sph(fin,-.026,-.014,s*.054,.04,.017,.009);
        if(!orange)for(let n=0;n<3;n++)sph(0x5b8e9a,.019-.032*n,.019,s*(.056-n*.005),.006,.028,.006);
      }
    });
  }
  let waterShell,windowShell;
  function makeFishTankMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 发光活鱼缸';
    // Keep the original 1.9 x .95 footprint, valve reach and 1.62 m rim.
    const stand=encounterPart('鱼缸底座',(box,cyl,sph,form,coat)=>{
      coat('metal',()=>{
        box(0x15404d,0,.441,0,1.814,.552,.86);
        box(0x25606a,0,.19,0,1.898,.103,.95);
        for(const s of [-1,1]){
          box(0x31898b,s*.427,.45,.435,.797,.409,.019);
          box(0x173d49,s*.427,.45,-.434,.797,.404,.019);
          for(let i=0;i<5;i++)box(0x173442,s*.437,.287+i*.037,.45,.538,.018,.017);
          box(0xfacc7e,s*.423,.558,.454,.243,.047,.028);
        }
      });
      coat('metal',()=>{
        for(const x of [-.72,.72])for(const z of [-.363,.363]){
          cyl(0x9cafab,x,.142,z,.044,.109);
          cyl(0x1d3034,x,.079,z,.079,.094,0,0,P/2);
          cyl(0xc7c2a6,x,.079,z,.038,.105,0,0,P/2);
        }
        for(const h of [.733,1.582]){
          for(const s of [-1,1]){
            box(0x315666,0,h,.442*s,1.90,.076,.066);
            box(0x315666,s*.913,h,0,.073,.076,.819);
            box(h<1?0xd09343:0x9fd8db,0,h+.012,.469*s,1.75,.014,.011);
          }
        }
        for(const x of [-.884,.884])for(const z of [-.411,.411]){
          box(0x203f4e,x,1.16,z,.062,.834,.069);
          box(0xa5c3c3,x,1.16,z*1.071,.019,.794,.01);
        }
        // Aerator, scalloped gravel bed, brass drain cock and intake guard.
        box(0x142f40,-.735,1.148,-.293,.147,.723,.109);
        for(let j=0;j<7;j++)box(0xb5d9d5,-.735,.882+j*.044,-.231,.092,.012,.021);
        cyl(0x788d8f,.905,.492,0,.093,.117,0,P/2);
        cyl(0xc73d29,.985,.492,0,.122,.07,0,P/2);
        cyl(0xd6a853,.918,.382,0,.061,.171);
        box(0x284449,0,.747,0,1.815,.075,.817);
      });
      for(let k=0;k<23;k++){
        const x=-.755+k%8*.211,z=-.255+Math.floor(k/8)*.264;
        sph([0xd3b97f,0x867c68,0xe8ddbd,0x6f8a77][k%4],x,.801+.007*Math.sin(k),z,.136,.035,.118);
      }
      for(let i=0;i<12;i++){
        const green=[0x2d9073,0x74b248,0x438235][i%3];
        box(green,i<6?-.566+.055*(i%3):.59+.052*(i%3),.945,-.234+.093*(i%5),
          .034,.238+.074*(i%3),.024,0,Math.sin(i*4)*.49);
      }
    });
    waterShell??=encounterGlass(1.733,1,.804,0x127b93,.183);
    windowShell??=encounterGlass(1.777,.797,.844,0x7cbac6,.08);
    const glazing=windowShell.clone(),water=g.water=waterShell.clone();
    glazing.position.y=1.161;
    glazing.renderOrder=3;
    water.renderOrder=2;
    water.scale.y=.688;
    water.position.y=.784+water.scale.y/2;
    g.stand=g.solidRoot=stand;
    g.userData.shardStyle="aquarium";
    g.add(stand,glazing,water);
    g.fish=Array.from({length:5},(_,i)=>{
      const f=marketFish(i);
      f.position.set((i-2)*.292,1.081+i%2*.186,(i%3-1)*.147);
      g.add(f);return f;
    });
    return g;
  }
  function swimTank(g,t,remaining){
    const spill=remaining>0,elapsed=6-remaining;
    const level=spill?Math.max(.05,1-elapsed*1.86):Math.min(1,.05-remaining*1.16);
    g.water.scale.y=.688*level;
    g.water.position.y=.784+g.water.scale.y*.5;
    for(const [i,f] of g.fish.entries()){
      const phase=t*3+i;
      f.visible=!g.coarse&&(spill||level>.81);
      if(!f.visible)continue;
      if(spill){
        // Leave through the top before dropping outside the front glass.
        const u=Math.min(1,elapsed*1.55);
        f.position.set(Math.sin(t*5+i)*1.39*u+(1-u)*(i-2)*.292,
          .12+1.09*(1-u)+4.16*u*(1-u)+Math.abs(Math.sin(t*16+i))*.28,
          .16+u*(.69+.124*i));
        f.rotation.set(.85*u*Math.sin(phase),Math.cos(t*5+i)<0?P:0,.65*Math.sin(t*15+i));
      }else{
        f.position.set((i-2)*.292+Math.sin(phase)*.076,1.083+i%2*.186+.049*Math.sin(phase*.86),
          (i%3-1)*.145+.037*Math.sin(phase*.77));
        f.rotation.set(0,(i%2?P:0)+Math.sin(t*4+i)*.21,.063*Math.cos(phase));
      }
    }
  }

  function buoy(){
    return encounterPart('分色救生圈',(box,cyl,sph,form,coat)=>{
      const {hoop}=EncounterCraft(box,cyl,sph,form,coat);
      hoop(0xe66732,0,0,0,.261,.084,false,'rubber');
      for(let i=0;i<4;i++)hoop(0xf0d9af,0,0,0,.261,.088,false,'cloth',i*P/2-.225,i*P/2+.225);
      hoop(0xb2986a,0,0,0,.362,.011,false,'cloth');
      for(let j=0;j<4;j++)box(0xf0d9af,.34*Math.cos(j*P/2),.34*Math.sin(j*P/2),0,.067,.04,.022,0,j*P/2);
    });
  }
  function makeChampagnePierMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 香槟塔与救生圈';
    const tower=encounterPart('香槟塔',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire,trestle,bottle}=EncounterCraft(box,cyl,sph,form,coat);
      trestle(0,.84,0,1.097,.791);
      coat('cloth',()=>{
        pad(0xe7debc,0,.863,0,1.141,.064,.833);
        for(const s of [-1,1])pad(0xd9cdaa,0,.685,s*.394,1.113,.367,.047);
      });
      for(let j=0;j<3;j++){
        const n=3-j;
        for(let k=0;k<n*n;k++){
          const x=(k%n-(n-1)*.5)*.197-.085,z=(Math.floor(k/n)-(n-1)*.5)*.195;
          const y=.895+.181*j;
          coat('glass',()=>lathe(0xbdd2c7,x,y,z,[[0,.066],[.014,.062],[.026,.014],[.099,.013],[.151,.091],[.181,.098]],10));
          cyl(0xe5b34e,x,y+.181,z,.079,.004);
        }
      }
      bottle(.391,.896,.048,0x215841,.424);
      wire(0x675237,.022,[[-.39,.84,0],[-.665,.896,0],[-.673,.937,0]],'metal',false);
    });
    const ring=buoy();
    ring.position.set(-.67,.656,.011);
    g.ring=ring;g.tower=tower;g.add(tower,ring);
    return g;
  }

  function makeFoghornMesh(){
    return encounterPart('远洋黄铜雾笛',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire,hoop,grille}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0x465765,0,.385,0,.726,.77,.668);
      pad(0x29383d,0,.788,0,.802,.087,.718);
      grille(0,.372,.341,.492,.329,6);
      lathe(0xbc8e46,0,.833,0,[[0,.206],[.076,.213],[.09,.119],[.426,.117],[.501,.169]]);
      wire(0x9b7039,.079,[[0,1.25,0],[0,1.521,0],[0,1.536,-.209]],'metal',false);
      lathe(0xc99d56,0,1.548,-.231,[[0,.121],[.171,.081],[.376,.123],[.542,.246],[.628,.334]],18,0,0,P/2);
      hoop(0xe3b971,0,1.548,.398,.328,.026);
      cyl(0x69472c,0,1.548,.402,.292,.013,0,0,P/2);
      cyl(0x332a24,0,1.548,.412,.187,.011,0,0,P/2);
      cyl(0xac8347,0,1.548,.447,.071,.146,0,0,P/2);
      wire(0x545e58,.022,[[-.293,.764,0],[-.431,1.084,0]],'metal',false);
      sph(0xb34731,-.431,1.084,0,.067,.072,.067);
    });
  }

  // ---- ⑨ 鹭湾渔村常驻模型 ----
  function makeOperaGongMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 戏台大铜锣';
    const stand=encounterPart('戏台锣架',(box,cyl,sph,form,coat)=>{
      const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('wood',()=>{
        for(const s of [-1,1]){
          pad(0x92392e,s*.928,.998,0,.141,1.999,.132);
          pad(0x643826,s*.928,.083,0,.286,.162,.721);
          for(const y of [.23,1.782,2.016])pad(0xc49238,s*.928,y,0,.158,.055,.149);
          wire(0x8f3827,.054,[[s*.932,1.514,0],[s*.643,1.957,0]],'wood',false);
        }
        pad(0x9d4030,0,1.98,0,2.243,.162,.151);
        pad(0xbc8743,0,2.076,0,2.294,.041,.187);
      });
      cyl(0x693d26,.831,.891,.11,.029,.667,0,.276);
      sph(0x852c26,.742,1.216,.108,.083,.088,.092);
    });
    const gong=encounterPart('大铜锣',(box,cyl,sph,form,coat)=>{
      const {lathe,wire,hoop}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        lathe(0xb8873f,0,-.791,-.046,[[0,.611],[.05,.626],[.083,.567]],28,0,0,P/2);
        hoop(0x915d32,0,-.791,.031,.545,.018);
        hoop(0xe2b54d,0,-.791,.033,.401,.009);
        lathe(0xd7a44b,0,-.791,.033,[[0,.291],[.036,.197],[.081,.097]],18,0,0,P/2);
      });
      for(const s of [-1,1])wire(0x6f2b21,.016,[[s*.249,0,0],[s*.183,-.211,0]],'cloth',false);
    });
    gong.position.y=1.945;
    g.gong=gong;g.add(stand,gong);
    return g;
  }

  function makeSaltPileMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 晒盐盐山';
    const pile=encounterPart('巨型白盐山',(box,cyl,sph,form,coat)=>{
      const {fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('rough',()=>{
        const mount=FORM3.loft('y',[[0,1.214,1.033],[.122,1.157,.977],[.372,.948,.865,.069,.042],[1.109,.431,.362,.159,.05],[1.391,.152,.126,.175,.117]],16);
        form(mount,0xdecfb8,0,0,0);
        for(let i=0;i<17;i++){
          const a=i*2.4,r=.68+.147*Math.sin(.98*i),h=.272+.074*Math.sin(i);
          const sz=i%3*.05+.193;
          sph([0xc2baae,0xe0d4be,0xcecbba][i%3],r*Math.sin(a),h,r*Math.cos(a),sz,h,sz);
        }
        fine('rough',()=>{
          for(let i=0;i<32;i++){
            const a=i*2.4,k=(i%9)/12+.052,r=1.049*(1-k);
            box(0xeee3cb,r*Math.cos(a)+.13*k,k*1.48+.011,r*.952*Math.sin(a),.102,.067,.083,a,a,.367);
          }
        });
      });
    });
    const shovel=encounterPart('盐场铲',(box,cyl,sph,form,coat)=>{
      const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0x667981,.881,.169,.582,.287,.319,.064,0,-.43);
      wire(0x724d36,.031,[[.923,.248,.586],[1.296,1.173,.585]],'wood',false);
      wire(0x42535a,.023,[[1.296,1.164,.585],[1.279,1.319,.585],[1.437,1.254,.585],[1.296,1.164,.585]],'metal',false);
    });
    g.pile=pile;g.add(pile,shovel);
    return g;
  }

  function makeFishNetTrapMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 弹力大渔网';
    const net=encounterPart('地面渔网',(box,cyl,sph,form,coat)=>{
      const {hoop}=EncounterCraft(box,cyl,sph,form,coat);
      hoop(0x916a43,0,.039,0,1.566,.028,true,'cloth');
      for(let j=-6;j<=6;j++){
        const x=j*.216,r=Math.sqrt(1.563**2-x*x);
        box(0x886341,x,.034,0,.017,.019,r*2);
        box(0xbd9662,0,.039,x,r*2,.018,.018);
      }
      for(let j=0;j<12;j++){
        const a=j*P/6;
        cyl(j%2?0xad4d34:0xd9c096,1.552*Math.cos(a),.044,1.552*Math.sin(a),.063,.075);
      }
    });
    const post=encounterPart('渔网拉绳桩',(box,cyl,sph,form,coat)=>{
      const {lathe,hoop}=EncounterCraft(box,cyl,sph,form,coat);
      lathe(0x8b5431,1.548,0,0,[[0,.124],[.054,.142],[.072,.101],[.52,.094],[.563,.111]]);
      for(let i=0;i<4;i++)hoop(i%2?0x6d4b2f:0xb68c58,1.548,.306+.047*i,0,.113,.022,true,'cloth');
      cyl(0xaf4831,1.546,.506,0,.113,.08);
    });
    const bag=encounterPart('吊起渔网兜',(box,cyl,sph,form,coat)=>{
      const {wire,hoop}=EncounterCraft(box,cyl,sph,form,coat);
      // 绳网在吊点下改变半径，透孔保留被兜住的人物和背景。
      const bands=[[-.585,.071],[-1.07,.422],[-1.516,.741],[-2.001,.798],[-2.411,.543],[-2.56,.196]];
      for(let j=0;j<17;j++){
        const a=j*TAU2/17;
        wire(0xa58358,.022,bands.map(([y,r],i)=>[Math.sin(a+i*.196)*r,y,Math.cos(a+i*.196)*r]),'cloth',false);
      }
      for(const [y,r] of bands)hoop(0x92613d,0,y,0,r,.022,true,'cloth');
      wire(0x714537,.039,[[0,0,0],[0,-.59,0]],'cloth',false);
    });
    const frame=encounterPart('渔网吊杆',(box,cyl,sph,form,coat)=>{
      const {wire,hoop}=EncounterCraft(box,cyl,sph,form,coat);
      wire(0x774f31,.051,[[1.564,.519,0],[1.604,3.189,0],[.072,3.241,0],[0,3.141,0]],'wood',false);
      wire(0x875a39,.031,[[.843,3.174,0],[1.596,2.305,0]],'wood',false);
      hoop(0x8f7954,.034,3.17,0,.074,.018);
    });
    g.add(frame);
    bag.position.y=3.128;
    bag.visible=false;
    g.net=net;g.solidRoot=post;g.bag=bag;g.add(net,post,bag);
    return g;
  }

  // ---- ⑩ 清岬湿地常驻模型（含精细可动白鹭群） ----
  function makeBirdStationMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 观鸟站保护动物木桩';
    const scope=EncounterBirds.scope(true);
    scope.position.set(-1.6,.011,.2);g.add(scope);
    const deck=encounterPart('湿地观鸟台',(box,cyl,sph,form,coat)=>{
      coat('wood',()=>{
        form(FORM3.loft('y',[[0,.46,.46],[.156,.408,.416],[.72,.392,.403],[.76,.412,.415]],13),0x86563b,0,0,0);
        for(const s of [-1,1])box(0x64472e,1.4+s*.448,.44,-.5,.077,.88,.079);
        box(0x794c30,1.4,.95,-.5,1.2,.58,.08);
      });
      for(const r of [.391,.321,.27,.176,.141,.073])cyl(Math.round(r*100)%2?0xbe8451:0xd59860,
        0,.762+(.4-r)*.012,0,r,.004);
      box(0x225c52,1.4,.95,-.5,1.136,.518,.093);
      for(const s of [-1,1]){
        sph(0xffd374,1.2,1.02,-.5+s*.048,.128,.128,.012);
        for(let i=0;i<3;i++)box(0x8fd5bb,1.39,.824+i*.045,-.5+s*.052,.8-i*.127,.018,.008);
        for(let i=0;i<2;i++)for(const d of [-1,1])
          box(0xe1eee2,1.55+i*.145+.055*d,1.018+i*.071,-.5+s*.052,.134,.025,.008,0,d*.41);
      }
    });
    const badge=encounterPart('一级保护水鼠标牌',(box,cyl,sph)=>{
      box(0xffcd42,0,1.55,0,1.45,.42,.08);
      box(0x235c50,0,1.55,0,1.394,.36,.092);
      for(const s of [-1,1]){
        sph(0xffdc87,0,1.55,s*.051,.184,.12,.024);
        for(const d of [-1,1]){
          sph(0xffdc87,d*.102,1.647,s*.051,.059,.058,.026);
          sph(0x243942,d*.057,1.57,s*.078,.014,.019,.006);
          for(const r of [0,.1,.2])box(0xffcd42,d*(.31+r),1.55,s*.054,.048,.202-r*.52,.012,0,d*.31);
        }
        sph(0xa44539,0,1.5,s*.076,.032,.022,.013);
      }
    });
    badge.visible=false;
    g.birds=[];
    for(let i=0;i<3;i++){
      const egret=makeArticulatedBird('egret');
      const a=i/3*TAU2;
      egret.position.set(Math.cos(a)*1.9,0,Math.sin(a)*1.9);
      egret.rotation.y=a+1.1;
      g.birds.push(egret);g.add(egret);
    }
    g.badge=badge;g.add(deck,badge);
    return g;
  }

  const waveGlass=StreetModels.template(()=>encounterGlass(2.656,.593,1.162,0x8dd9dd,.21));
  function makeWaveTankMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 海洋造浪实验池';
    const tank=encounterPart('透明造浪池',(box,cyl,sph,form,coat)=>{
      const {pad,grille,controls,fine}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0x30495a,0,.263,0,2.802,.521,1.298);
      pad(0x5c7d86,0,.534,0,2.835,.072,1.309);
      for(const s of [-1,1]){
        for(const j of [-1,1])pad(0x3d5761,1.342*s,.891,.58*j,.072,.748,.078);
        pad(0x689598,0,1.216,.588*s,2.754,.053,.067);
        pad(0x537983,1.345*s,1.22,0,.081,.054,1.17);
        grille(s*.917,.279,.649,.551,.217,6);
      }
      controls(.059,.285,.657,.441,.291);
      pad(0x4c555b,1.438,.673,0,.164,.42,.377);
      cyl(0xc64230,1.486,.893,0,.123,.079);
      coat('water',()=>pad(0x3e929f,0,.745,0,2.633,.332,1.131));
      fine('gloss',()=>{
        for(let i=0;i<11;i++)sph(0x81c5c7,1.071*Math.sin(i*2.38),.916,.421*Math.sin(.79*i),.09+.071*Math.cos(i),.009,.021);
      });
    });
    const wave=encounterPart('十级巨浪',(box,cyl,sph,form,coat)=>{
      const {wire,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('water',()=>{
        for(let i=0;i<8;i++){
          const x=(i-3.5)*.302,h=1+.103*Math.sin(i*1.2);
          wire(i%2?0x4ea2af:0x4094ac,[.257,.328,.295,.208,.087],[[x,.773,-.031],[x,1.068,-.19],[x,1.548*h,-.218],[x,1.779*h,.096],[x,1.599*h,.309]],'water',false);
          sph(0xc8e3de,x+.03,1.878*h,.188,.248,.149,.227);
          fine('water',()=>{
            for(let j=0;j<4;j++)sph(0xb8dfdf,x+.16*Math.sin(i+j),1.824*h+.297*Math.sin(i*.641+j),.326+j*.144,.067,.071,.083);
          });
        }
      });
    });
    wave.visible=false;
    const glass=waveGlass();
    glass.position.set(0,.873,0);
    g.wave=wave;g.add(tank,wave,glass);
    return g;
  }

  function makeReedBounceMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 弹簧芦苇荡';
    const reeds=encounterPart('弹性芦苇丛',(box,cyl,sph,form,coat)=>{
      const {lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('foliage',()=>{
        lathe(0x68733e,0,0,0,[[0,1.044],[.082,1.068],[.163,.938]],16);
        for(let i=0;i<12;i++){
          const a=i*2.402,r=.328+i%4*.183,x=r*Math.sin(a),z=r*Math.cos(a),h=1.072+.224*Math.sin(i*1.99);
          wire(0x6f8d42,[.022,.018,.011],[[x,.081,z],[x,h*.639,z],[x*1.15,h,z*1.15]],'foliage',false);
          lathe(i%2?0xcdad70:0x9a7247,x*1.15,h-.073,z*1.15,[[0,.023],[.033,.047],[.261,.041],[.284,.022]],8);
          for(const j of [-1,1]){
            const u=x+j*.212*Math.cos(a),v=z+j*.171*Math.sin(a);
            wire(i%2?0x5b843e:0x879842,[.014,.045,.024,.004],[[x,.089,z],[x,.492,z],[u,.784,v],[u*1.11,h*.764,v*1.11]],'foliage',j<0);
          }
        }
      });
    });
    g.reeds=reeds;g.add(reeds);
    return g;
  }

  // ---- ⑪ 望潮街常驻模型 ----
  const morseBeam=StreetModels.cone(3.2,14,0xffe985,.24);
  function makeMorseKeyMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 灯塔摩斯发报机';
    const boxM=encounterPart('黄铜电报箱',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire,hoop,grille,controls}=EncounterCraft(box,cyl,sph,form,coat);
      coat('wood',()=>{
        pad(0x6c4329,0,.47,0,.751,.811,.548);
        pad(0x9d6c45,0,.878,0,.839,.075,.648);
        pad(0x6c4e32,0,.077,0,.829,.146,.626);
      });
      pad(0x334449,0,.421,.276,.647,.549,.036);
      grille(0,.551,.306,.457,.179,7);
      controls(0,.277,.301,.293,.184);
      lathe(0x9e804a,-.189,.917,.043,[[0,.132],[.037,.145],[.089,.097]]);
      coat('glass',()=>lathe(0xe8ad52,-.189,1.001,.039,[[0,.091],[.161,.084],[.202,.051],[.225,.011]]));
      hoop(0xb3965f,-.189,1.144,.039,.093,.01,true);
      pad(0xa07e48,.162,.937,.023,.311,.039,.443);
      for(const s of [-1,1])box(0x665745,.166+s*.082,1.02,-.041,.022,.135,.083);
      cyl(0x948055,.17,1.078,-.036,.037,.239,0,P/2);
      pad(0xb28c51,.167,1.077,.035,.05,.031,.367,0,0,.079);
      cyl(0x82372e,.167,1.102,.203,.08,.075);
      wire(0x3d3531,.011,[[-.22,1,-.107],[-.206,.958,-.211],[.059,.943,-.263],[.161,.979,-.138]],'rubber');
    });
    const beam=morseBeam();
    beam.position.set(0,8.5,0);
    beam.rotation.z=P/2;
    beam.visible=false;
    g.beam=beam;g.add(boxM,beam);
    return g;
  }

  function makeVinylDeckMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 3米黑胶唱盘';
    const plinth=encounterPart('唱机底座',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire,grille}=EncounterCraft(box,cyl,sph,form,coat);
      coat('wood',()=>{
        pad(0x6b412e,0,.168,0,3.361,.327,3.334);
        pad(0x875838,0,.332,0,3.282,.079,3.247);
      });
      pad(0x373c41,0,.362,0,3.193,.069,3.161);
      for(const s of [-1,1])grille(.967*s,.202,1.674,.846,.159,5);
      lathe(0x697576,1.306,.389,-1.081,[[0,.148],[.068,.155],[.116,.096],[.282,.079],[.312,.119]]);
      wire(0xabb0a7,.034,[[1.306,.695,-1.237],[1.306,.695,-1.081],[1.207,.649,-.336],[1.021,.557,-.053]],'metal',false);
      pad(0xd8b658,1,.547,0,.101,.075,.144,.376);
      pad(0x8b7348,1.384,.419,1.041,.276,.058,.853);
      for(let i=0;i<3;i++)cyl(i===1?0xbc5535:0x484239,1.38,.464,.818+i*.229,.07,.067);
    });
    const disc=encounterPart('巨型黑胶唱片',(box,cyl,sph,form,coat)=>{
      const {hoop,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('rubber',()=>{
        cyl(0x20252b,0,.435,0,1.491,.089);
        cyl(0x30373c,0,.483,0,1.432,.012);
        fine('gloss',()=>{
          for(const r of [.53,.698,.784,1.106,1.232,1.333])hoop(0x1c2229,0,.491,0,r,.008,true,'gloss',0,TAU2,true);
          for(let i=0;i<3;i++)hoop(0x788386,0,.496,0,.988+i*.021,.007,true,'gloss',1.17,1.41,true);
        });
      });
      cyl(0xb64b37,0,.495,0,.42,.037);
      cyl(0xf2c06a,0,.514,0,.198,.014);
      cyl(0xc1bdb2,0,.575,0,.046,.16);
      box(0xffe6bc,.211,.523,0,.196,.013,.065);
    });
    g.disc=disc;g.add(plinth,disc);
    return g;
  }

  function makeSailWindmillMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 海风大风车';
    const post=encounterPart('风车木塔',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,hoop}=EncounterCraft(box,cyl,sph,form,coat);
      coat('wood',()=>{
        lathe(0x825538,0,0,0,[[0,.363],[.267,.319],[2.456,.196],[3.316,.206]],10);
        for(const y of [.388,2.545,2.891,3.242])cyl(0x3b4852,0,y,0,y<1?.337:.226,.083);
      });
      cyl(0x38444b,0,3.05,.245,.146,.431,0,0,P/2);
      cyl(0xe3af51,0,3.05,.468,.112,.055,0,0,P/2);
      pad(0x6e3528,0,.765,.317,.215,.268,.195);
      for(let j=0;j<3;j++)hoop(0xb3966a,0,.612+j*.052,0,.311,.023,true,'cloth');
    });
    const rotor=new THREE.Group();
    rotor.position.set(0,3.05,.25);
    for(let i=0;i<4;i++){
      const blade=encounterPart('帆布叶片_'+i,(box,cyl,sph,form,coat)=>{
        const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
        const c=[0xcf6c52,0x4591a5,0xe8b354,0x699276][i];
        coat('wood',()=>pad(0x7b5b3e,0,.846,0,.061,1.701,.061));
        coat('cloth',()=>{
          const panel=FORM3.loft('y',[[.277,.065,.015,.066,0],[.518,.178,.026,.17,0],[1.193,.246,.047,.231,.011],[1.615,.261,.019,.239,.021]],8,.281);
          form(panel,c,0,0,0);
          box(0xffedc0,.241,1.488,.053,.474,.086,.021);
        });
        for(const y of [.514,1.211,1.607])wire(0x695644,.014,[[0,y,0],[y<1?.334:.481,y,.018]],'wood');
      });
      blade.rotation.z=i*P/2;
      rotor.add(blade);
    }
    g.rotor=rotor;g.add(post,rotor);
    return g;
  }

  // ---- ⑫ 白帆北常驻模型 ----
  function makeLifeboatSledMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 教学救生艇';
    const ramp=encounterPart('救生艇斜架',(box,cyl,sph,form,coat)=>{
      const {pad}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1]){
        pad(0x435b65,s*.598,.276,0,.095,.127,2.69,0,0,.151);
        for(const j of [-1,1]){
          const y=.254-j*.141;
          pad(0x68747a,s*.594,y/2,j*1.117,.118,y,.123);
          pad(0x354248,s*.594,.031,j*1.117,.221,.061,.188);
        }
      }
      for(let i=-2;i<=2;i++)cyl(0x7a8584,0,.289-i*.09,i*.562,.071,1.298,0,P/2);
      pad(0xc25336,0,.442,-1.264,.249,.281,.185);
    });
    const boat=encounterPart('橙色充气救生艇',(box,cyl,sph,form,coat)=>{
      const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('rubber',()=>{
        const hull=FORM3.loft('z',[[-1.211,.512,.068],[-1.019,.592,.087],[.608,.61,.097],[1.137,.328,.082],[1.299,.051,.069]],12,.211);
        form(hull,0x323f40,0,.125,0);
        for(const s of [-1,1]){
          wire(0xe6662e,[.159,.192,.186,.186,.139],[[.581*s,.191,-1.17],[.591*s,.192,-.884],[.598*s,.191,.611],[.409*s,.221,1.084],[0,.247,1.284]],'rubber',false);
          for(const j of [-1,1])cyl(0xcbc3a6,s*.594,.19,j*.633,.194,.127,0,0,P/2);
          wire(0x473c2e,.016,[[.591*s,.359,-.894],[.693*s,.332,-.612],[.739*s,.251,.024],[.691*s,.334,.632],[.495*s,.372,.964]],'cloth');
          pad(0xb9a47c,0,.286,s*.411,.937,.072,.228);
        }
      });
      pad(0x4e5959,0,.252,-1.143,.991,.207,.089);
    });
    boat.position.y=.345;boat.rotation.x=.149;
    g.boat=boat;g.add(ramp,boat);
    return g;
  }

  function makeWeatherBalloonMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 气象探空气球';
    const anchor=encounterPart('气球锚桩',(box,cyl,sph,form,coat)=>{
      const {lathe,hoop,controls}=EncounterCraft(box,cyl,sph,form,coat);
      lathe(0x314454,0,0,0,[[0,.272],[.097,.29],[.166,.185],[.604,.177],[.691,.218]]);
      controls(0,.442,.199,.235,.236);
      cyl(0xb98142,0,.704,0,.104,.106);
      hoop(0x354147,0,.741,0,.108,.022);
    });
    const sphere=new THREE.Group();
    sphere.add(encounterPart('白色探空气球',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire,controls}=EncounterCraft(box,cyl,sph,form,coat);
      coat('cloth',()=>{
        lathe(0xe3dccc,0,2.066,0,[[0,.029],[.212,.176],[.369,.47],[.591,.756],[.948,.907],[1.356,.878],[1.73,.657],[1.929,.333],[1.985,.052]],22);
        lathe(0xc98841,0,2.084,0,[[0,.051],[.173,.167],[.224,.222]]);
        for(let i=0;i<6;i++){
          const a=TAU2*i/6,x=Math.cos(a),z=Math.sin(a);
          wire(0xc2bda9,.009,[[.474*x,2.435,.474*z],[.765*x,2.657,.765*z],[.916*x,3.014,.916*z],[.883*x,3.422,.883*z],[.668*x,3.796,.668*z],[.335*x,3.995,.335*z]],'cloth');
        }
      });
      wire(0x785f42,.014,[[0,.579,0],[0,2.091,0]],'cloth',false);
      pad(0xeac16b,0,1.801,0,1.338,.477,.061);
      pad(0x475559,0,1.27,0,.266,.249,.213);
      controls(0,1.26,.113,.203,.197);
      for(const s of [-1,1])wire(0xa3815b,.01,[[.601*s,1.994,0],[0,2.205,0]],'cloth',false);
    }));
    EncounterPrint(sphere,1.269,.412,0,1.803,.033,'#cf9338','#302d2b','鼠鼠气象台');
    g.solidRoot=anchor;g.sphere=sphere;g.add(anchor,sphere);
    return g;
  }

  function makeAnglerBucketMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 钓鱼佬鱼桶';
    const stool=encounterPart('钓鱼马扎与鱼竿架',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire,trestle}=EncounterCraft(box,cyl,sph,form,coat);
      trestle(0,.37,0,.477,.456);
      coat('cloth',()=>pad(0x527255,0,.376,0,.462,.06,.471));
      wire(0x6c5945,[.031,.028,.018,.012],[[.23,.526,.057],[.25,.786,.901],[.29,1.096,1.842],[.293,1.131,2.041]],'wood',false);
      wire(0x5a6466,.017,[[.251,0,.895],[.249,.733,.88],[.183,.833,.87]],'metal',false);
      cyl(0x344451,.25,.562,.391,.061,.082,0,P/2);
      wire(0x96926e,.004,[[.29,1.137,2.026],[.32,.209,2.163]],'cloth');
      lathe(0xe8a041,.319,.119,2.16,[[0,.014],[.053,.026],[.117,.013]],8);
    });
    const bucket=encounterPart('唯一小鱼桶',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire,hoop}=EncounterCraft(box,cyl,sph,form,coat);
      coat('plastic',()=>{
        lathe(0x3b7395,0,0,0,[[0,.204],[.031,.216],[.434,.244],[.479,.259],[.506,.254]],16);
        hoop(0xa5bcb3,0,.466,0,.249,.012,true);
        for(const s of [-1,1])cyl(0x38474a,.251*s,.406,0,.036,.039,0,P/2);
        wire(0x4a5656,.011,[[-.251,.412,0],[-.243,.349,.163],[0,.288,.278],[.243,.349,.163],[.251,.412,0]]);
        pad(0xefe2af,0,.249,.228,.137,.135,.013,0,0,.067);
      });
      cyl(0x68a6b4,0,.509,0,.22,.006);
    });
    bucket.position.set(.86,0,.35);
    const fish=marketFish(0);
    fish.position.set(.86,.471,.35);
    g.fish=fish;g.bucket=bucket;g.add(stool,bucket,fish);
    return g;
  }

  // ---- ⑬ 白帆中心常驻模型 ----
  function makeWindTunnelMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 12级测风鼓风机';
    const housing=encounterPart('测风涡轮机壳',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire,hoop,grille,controls}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0x30414c,0,.181,0,1.476,.34,1.253);
      for(const s of [-1,1]){
        pad(0x4d6770,.52*s,.434,0,.193,.364,1.007);
        grille(.479*s,.191,.632,.396,.201,6);
      }
      lathe(0x336888,0,1.25,-.591,[[0,.809],[.096,.87],[.147,.819],[.972,.823],[1.094,.846]],20,0,0,P/2);
      cyl(0x283e48,0,1.25,.526,.756,.048,0,0,P/2);
      hoop(0x629aa8,0,1.25,.578,.791,.061);
      for(const r of [.293,.494,.689])hoop(0x849d9b,0,1.25,.702,r,.011,false,'metal',0,TAU2,true);
      for(let j=0;j<5;j++)box(0x627478,0,1.25,.711,1.57,.018,.019,0,j*P/5);
      cyl(0xb18547,0,1.25,.606,.119,.207,0,0,P/2);
      for(let i=0;i<6;i++)wire(0x49565d,.012,[[.779*Math.cos(i),1.25+.779*Math.sin(i),.602],[.762*Math.cos(i),1.25+.762*Math.sin(i),.711]]);
      pad(0x445760,.778,.556,.414,.277,.344,.237);
      controls(.78,.564,.548,.196,.231);
    });
    const blades=new THREE.Group();
    blades.position.set(0,1.25,.58);
    for(let i=0;i<4;i++){
      const bl=encounterPart('涡轮桨叶',(box,cyl,sph,form,coat)=>{
        const blade=FORM3.loft('y',[[.027,.053,.025],[.167,.076,.046,-.017,0],[.437,.154,.059,.033,0],[.663,.146,.032,.143,.011],[.687,.092,.024,.177,.014]],8,.417);
        form(blade,0xe7ac46,0,0,0);
        box(0xc96b34,.049,.456,.057,.152,.038,.012,0,-.214);
      });
      bl.rotation.z=i*P/2;
      blades.add(bl);
    }
    g.blades=blades;g.add(housing,blades);
    return g;
  }

  function makeConductorMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 智能交响指挥台';
    const stand=encounterPart('交响指挥台',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('wood',()=>{
        pad(0x764826,0,.127,0,1.467,.241,1.164);
        pad(0x9a6d43,0,.248,0,1.495,.055,1.207);
      });
      pad(0x963c37,0,.278,0,1.347,.014,1.061);
      lathe(0x3a4041,0,.278,.325,[[0,.168],[.063,.129],[.091,.061],[.797,.033]]);
      pad(0x25313c,0,1.163,.347,.822,.497,.063,0,0,-.264);
      for(const s of [-1,1]){
        pad(0xe3d9b9,.181*s,1.172,.394,.349,.403,.026,0,0,-.264);
        fine('matte',()=>{
          for(let j=-7;j<=7;j++){
            const y=j*.018+(j<0?-.027:.023);
            if(j===0||Math.abs(j)>5)continue;
            box(0x786954,.181*s,1.171+y,.414-.267*y,.264,.005,.005);
          }
        });
      }
      wire(0x987941,.019,[[0,1.192,.331],[0,1.408,.202],[0,1.41,.117]],'metal',false);
    });
    const baton=encounterPart('金指挥棒',(box,cyl,sph,form,coat)=>{
      const {wire}=EncounterCraft(box,cyl,sph,form,coat);
      wire(0xe6b961,[.026,.022,.007],[[0,-.055,0],[0,.112,0],[0,.527,0]],'wood',false);
      cyl(0x644031,0,.015,0,.033,.14);
    });
    baton.position.set(0,1.41,.134);
    g.baton=baton;g.add(stand,baton);
    return g;
  }

  function makeCuckooClockMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 3米布谷鸟花钟';
    const house=encounterPart('复古花钟塔',(box,cyl,sph,form,coat)=>{
      const {pad,hoop}=EncounterCraft(box,cyl,sph,form,coat);
      coat('wood',()=>{
        pad(0x925731,0,1.292,0,1.257,2.553,.941);
        pad(0x5e4230,0,.103,0,1.407,.204,1.076);
        pad(0x684329,0,1.814,0,1.323,.079,1.062);
        for(const s of [-1,1]){
          pad(0x7b4930,s*.548,1.321,.478,.103,2.237,.128);
          pad(0x973c2c,.388*s,2.704,0,.941,.16,1.195,0,-s*.428);
          box(0xbe8947,s*.395,2.719,.609,.883,.033,.053,0,-s*.428);
          box(0x513624,s*.357,2.236,.473,.074,.506,.119);
        }
        pad(0x49352b,0,2.211,.482,.654,.491,.027);
        pad(0x704427,0,1.971,.569,.781,.106,.303);
      });
      cyl(0xd9cda3,0,1.252,.506,.444,.073,0,0,P/2);
      hoop(0xad8038,0,1.251,.544,.456,.038);
      for(let i=0;i<12;i++){
        const a=i*P/6;
        box(0x5d3d26,.363*Math.cos(a),1.252+.363*Math.sin(a),.554,.078,.021,.018,0,a);
      }
      box(0x322d27,0,1.407,.568,.037,.338,.029);
      box(0x312e27,.116,1.25,.569,.259,.04,.031);
      cyl(0xb17d31,0,1.25,.593,.047,.027,0,0,P/2);
      pad(0x392c26,0,.502,.475,.607,.437,.039);
      for(const s of [-1,1]){
        for(let i=0;i<5;i++)sph(0xdaa866,.443*s+.047*Math.sin(i*1.256),.548+.046*Math.cos(i*1.256),.506,.037,.034,.019);
        sph(0x863325,.443*s,.548,.524,.035,.038,.012);
      }
    });
    const bird=makeArticulatedBird('pigeon');
    bird.scale.setScalar(1.9);
    bird.position.set(0,2.05,.25);
    bird.visible=false;
    const weight=encounterPart('花钟钟摆',(box,cyl)=>{
      cyl(0x916f3e,0,-.138,0,.019,.278);
      cyl(0xcf9c43,0,-.276,0,.109,.066,0,0,P/2);
      cyl(0x87622f,0,-.276,.036,.052,.023,0,0,P/2);
    });
    weight.position.set(0,.717,.533);
    g.weight=weight;g.cuckoo=bird;g.add(house,bird,weight);
    return g;
  }

  // ---- ⑭ 白帆核电站非致命常驻模型 ----
  function makeHazmatRackMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 防化服充气架';
    const rack=encounterPart('防化服更衣架',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire,hoop}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1]){
        pad(0x34434c,.723*s,.043,0,.227,.079,.518);
        cyl(0x667680,.735*s,.795,0,.034,1.479);
      }
      box(0x435359,0,1.511,0,1.548,.074,.079);
      lathe(0xb74733,.929,0,0,[[0,.159],[.097,.17],[.681,.17],[.748,.127],[.771,.058]]);
      cyl(0x5b6567,.929,.813,0,.05,.148);
      wire(0x27363b,.021,[[.929,.856,0],[.829,.913,0],[.776,1.395,0],[.499,1.462,0]],'rubber',false);
      for(const s of [-1,1])hoop(0x505e59,.345*s,1.461,0,.064,.012);
    });
    const suit=encounterPart('明黄防化服',(box,cyl,sph,form,coat)=>{
      const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1]){
        const x=.349*s,c=0xdaa72f;
        coat('cloth',()=>{
          form(FORM3.loft('y',[[.624,.173,.144],[.807,.169,.128],[1.07,.207,.136],[1.159,.172,.139],[1.222,.116,.105]],10,.698),c,x,0,0);
          sph(0xe1b13a,x,1.254,0,.161,.18,.153);
          for(const j of [-1,1]){
            const u=x+j*.089;
            wire(c,[.097,.082,.069],[[u,.718,0],[u,.442,.028],[u,.212,.025]],'cloth',false);
            pad(0x394644,u,.171,.065,.148,.157,.228);
            wire(c,[.074,.081,.067],[[x+.142*j,1.114,0],[x+.216*j,.961,0],[x+.235*j,.758,.057]],'cloth',false);
            pad(0x434b4c,x+.239*j,.707,.073,.113,.154,.131,0,.163*j);
            box(0xded3a5,u,.302,.103,.123,.051,.019);
          }
          pad(0x3c4643,x,1.254,.131,.267,.192,.079);
          pad(0x496773,x,1.267,.172,.198,.105,.018);
          for(const j of [-1,1])cyl(0x263737,x+j*.071,1.179,.191,.034,.065,0,0,P/2);
          box(0x5f5638,x,.927,.141,.019,.401,.018);
          box(0x393f40,x,.784,.125,.328,.047,.033);
        });
      }
    });
    g.suit=suit;g.add(rack,suit);
    return g;
  }

  function makeGlowMicrowaveMesh(){
    const g=new THREE.Group();
    const oven=encounterPart('核能荧光微波炉',(box,cyl,sph,form,coat)=>{
      const {pad,wire,grille,controls}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0x54636c,0,.438,0,.962,.793,.662);
      pad(0x39454b,0,.071,0,.976,.127,.698);
      grille(0,.346,.333,.733,.339,8);
      pad(0x9ba5a2,0,.835,0,1.013,.045,.731);
      pad(0xb5bbb2,0,1.097,0,.887,.473,.572);
      pad(0x35433f,-.076,1.104,.289,.633,.357,.021);
      controls(.311,1.098,.303,.157,.307);
      wire(0x6a706d,.017,[[.212,1.247,.307],[.212,1.23,.374],[.212,.967,.374],[.212,.951,.307]],'metal',false);
      cyl(0xc3cdc2,-.071,.961,.273,.183,.032);
      for(const s of [-1,1])cyl(0xd49f44,.309,1.1+s*.119,.316,.023,.026,0,0,P/2);
    });
    const cheese=encounterPart('荧光奶酪',(box,cyl,sph,form,coat)=>{
      const {lathe,pad}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0x599953,-.084,1.114,.302,.494,.241,.013);
      lathe(0xb6dc4e,-.071,.975,.342,[[0,.102],[.039,.134],[.128,.099]],11);
      for(let j=0;j<3;j++)cyl(0x648c35,-.124+.061*j,1.03+.026*(j%2),.449,.019,.022,0,0,P/2);
    });
    g.cheese=cheese;g.add(oven,cheese);
    return g;
  }

  return {buoy, durian, makeAnglerBucketMesh, makeArtPedestalMesh, makeBasketballMesh, makeBirdStationMesh, makeChampagnePierMesh, makeConductorMesh, makeConveyorMesh, makeCraneCtrlMesh, makeCryoValveMesh, makeCuckooClockMesh, makeDinoFossilMesh, makeDurianRackMesh, makeFishNetTrapMesh, marketFish, swimTank, makeFishTankMesh, makeFlourSackMesh, makeFoghornMesh, makeFountainValveMesh, makeGlowMicrowaveMesh, makeHazmatRackMesh, makeHospitalBedMesh, makeInsSignMesh, makeLifeboatSledMesh, makeMagnetCraneMesh, makeMazeDecoyMesh, makeMorseKeyMesh, makeNewsVanMesh, makeOperaGongMesh, makePigeonFlockMesh, makePollenPotMesh, makePortaPottyMesh, makeProjectorMesh, makeQuietBoardMesh, makeReedBounceMesh, makeSailWindmillMesh, makeSaltPileMesh, makeSeesawMesh, makeSewerGrateMesh, makeShutterMesh, makeSiteMegaphoneMesh, makeSprinklerMesh, makeTeapotMesh, makeTrashStationMesh, makeVinylDeckMesh, makeWaveTankMesh, makeWeatherBalloonMesh, makeWetConcreteMesh, makeWindTunnelMesh};
})();
