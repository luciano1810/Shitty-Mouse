// One cached mesh per kind and projection band. Keep all seven walkable
// surfaces and their spawn extents in the original local coordinates.
const StallModels=(()=>{
  const iron=0x31444d,brass=0xe6ad57,paper=0xffedc5,oak=0x9b603a;
  let mat;
  const mesh=MeshKit.models('微场景 · ',{sides:10,width:8,finishes:true,
    material:()=>mat??=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',true)});

  function create(kind,lod,spilled){
    return mesh(kind+(spilled?'#spill':'')+'#'+lod,(box,cyl,sph,form,coat)=>{
      const pi=Math.PI,near=!lod,detail=lod<2;
      const wood=fn=>coat('wood',fn),cloth=fn=>coat('cloth',fn);
      function turned(c,x,y,z,rows,finish='gloss'){
        coat(finish,()=>form(FORM3.loft('y',rows.map(([v,r])=>[v,r,r]),[20,12,8][lod]),c,x,y,z));
      }
      function rim(c,x,y,z,r,t){
        form(RIG.torusG(r,t,5,near?22:12),c,x,y,z,0,0,pi/2);
      }
      function eased(c,x,y,z,w,h,d,r=.015,finish='metal'){
        if(near)coat(finish,()=>form(FORM3.bevel(w,h,d,r),c,x,y,z));
        else box(c,x,y,z,w,h,d);
      }
      function condiment(x,z,y,c){
        turned(c,x,y,z,[[0,.044],[.113,.048],[.163,.023],[.179,.023]],'glass');
        cyl(paper,x,y+.062,z,.048,.057);
        cyl(iron,x,y+.187,z,.026,.023);
        cyl(0xb63528,x,y+.069,z+.047,.019,.004,0,0,pi/2);
      }
      function cup(x,y,z){
        turned(paper,x,y,z,[[0,.052],[.02,.053],[.159,.071],[.169,.07]],'plastic');
        cyl(iron,x,y+.176,z,.074,.019);
        if(near){
          cyl(0x37847b,x,y+.084,z,.066,.059);
          cyl(brass,x,y+.086,z+.065,.019,.005,0,0,pi/2);
          cyl(iron,x+.021,y+.23,z,.006,.109,0,-.084);
        }
      }
      function canopy(w,d,y,z,col,off,origin=0){
        for(const s of [-1,1])for(const t of [-1,1])
          cyl(iron,origin+(w/2-.06)*s,y/2,z+t*(d/2-.092),.035,y);
        cloth(()=>{
          box(col,origin,y-.04,z,w,.046,d);
          if(!detail){
            box(col,origin,y-.008,z,w,.018,d);
            for(const s of [-1,1])box(off,origin,y-.107,z+s*(d/2-.023),w,.096,.034);
            return;
          }
          const n=near?13:7,a=w/n;
          for(let j=0;j<n;j++){
            const x=origin-w/2+(j+.5)*a,c=j%2?off:col;
            // 让布面顶高匹配原有脚底与物品承载面。侧裙保留条纹节奏。
            box(c,x,y-.009,z,a,.018,d);
            for(const s of [-1,1]){
              const v=z+s*(d/2-.023);
              box(c,x,y-.086,v,a,.156,.036);
              if(near)sph(c,x,y-.155,v,.49*a,.069,.018);
            }
          }
        });
        if(near)for(const s of [-1,1]){
          const v=z+s*(d/2-.1);
          cyl(iron,origin,y-.059,v,.024,w-.075,0,pi/2);
          for(const t of [-1,1]){
            const x=origin+t*(w/2-.06);
            cyl(brass,x,y-.27,v,.043,.06);
            cyl(iron,x-t*.106,y-.162,v,.015,.304,0,-t*.786);
            cyl(iron,x,y-.154,v-.102*s,.016,.302,0,0,-s*.785);
            coat('rubber',()=>cyl(iron,x,.022,v,.056,.044));
          }
          if(s<0){
            box(iron,origin,y-.104,v,w*.49,.044,.087);
            box(0xffe9be,origin,y-.133,v,w*.461,.028,.059);
          }
        }
      }
      function crate(x,z,w,h,d,c){
        wood(()=>{
          box(c,x,h/2,z,w,h,detail?d-.068:d);
          if(!detail)return;
          for(const s of [-1,1]){
            const front=z+s*(d/2-.026);
            for(let k=0;k<4;k++)box(k%2?oak:0xb37749,x,(k+.5)*h/4,front,w-.024,h*.227,.026);
            for(const t of [-1,1])box(0x744126,x+t*(w/2-.058),h/2,front,.087,h,.045);
            if(near)box(0xe3aa6c,x,h/2,front,.072,Math.hypot(w-.23,h-.12),.049,0,Math.atan2(w-.23,h-.12));
          }
        });
      }
      function parcel(x,z,w,h,d){
        box(0xba8651,x,h*.5,z,w,h,d);
        if(!detail)return;
        box(0xe4bd7e,x,h-.003,z,.104,.012,d);
        box(0xe4bd7e,x,h-.075,z+d*.5,.105,.15,.008);
        box(paper,x-.211,h*.56,z+d*.5,.198,.124,.009);
        if(near)for(let j=0;j<7;j++)box(iron,x-.285+j*.022,h*.587,z+d*.5+.006,.008+j%3*.002,.049,.003);
      }
      function stool(x,z,w){
        coat('plastic',()=>{
          eased(0xc1322b,x,.409,z,w,.062,w,.026,'plastic');
          for(const s of [-1,1])for(const t of [-1,1])
            box(0xa32928,x+s*w*.345,.196,z+t*w*.345,.061,.391,.064,t*.097,0,-s*.098);
          if(detail)for(const s of [-1,1]){
            box(0xe04032,x,.284,z+s*w*.355,w*.746,.053,.035);
            box(0x952426,x+s*w*.338,.263,z,.033,.04,w*.76);
          }
        });
      }
      if(kind==='night_stall'){
        canopy(2.76,1.92,1.88,-.05,0xcd3931,paper);
        eased(0x2d7ec2,0,.70,0,1.72,.08,1.08,.026,'plastic');
        for(const s of [-1,1])for(const t of [-1,1])cyl(0x8894a0,s*.78,.35,t*.45,.035,.70);
        stool(-1.05,0,.42);stool(1.05,.1,.4);
        turned(iron,.2,.74,0,[[0,.218],[.043,.213],[.062,.258],[.163,.332],[.19,.339],[.19,.318],[.162,.316]],'metal');
        cyl(spilled?0x553127:0xc73f23,.2,spilled?.885:.916,0,.314,.022);
        if(detail){
          rim(0xad9b85,.2,.931,0,.329,.012);
          for(const s of [-1,1]){
            eased(iron,.2+s*.363,.871,0,.13,.042,.18,.019);
            box(0x957460,.2+s*.389,.896,0,.047,.011,.135);
            box(0xa4bac3,.11,.656,s*.447,1.41,.024,.023);
          }
          if(near){
            condiment(-.668,-.223,.74,0xb03d1d);
            condiment(-.548,-.207,.74,0x673528);
            turned(0xc28442,-.739,.74,-.069,[[0,.054],[.164,.064],[.164,.052],[.047,.047]],'wood');
            wood(()=>{for(let i=0;i<6;i++)cyl(i%2?paper:0xe2aa68,-.76+i*.009,.911,-.072,.005,.281,0,-.17+.068*i);});
            if(spilled)sph(0xb04c26,.473,.744,.335,.219,.007,.139);
          }
          for(let i=0;i<(spilled?1:10);i++){
            const a=i*2.399,r=i%2?.21:.118;
            const x=.2+Math.sin(a)*r,z=Math.cos(a)*r;
            if(spilled)sph(0xdd933c,x,.897,z,.047,.012,.044);
            else if(i%2)sph(i%3?paper:0x75ae56,x,.936,z,.05,.026,.047);
            else box(0xe69643,x,.934,z,.089,.026,.057,a);
          }
          for(const x of [-.646,-.437]){
            turned(paper,x,.74,.175,[[0,.053],[.021,.053],[.067,.092],[.092,.097],[.091,.086],[.046,.065]],'ceramic');
            if(near)rim(0x326590,x,.828,.175,.094,.005);
          }
        }
      }else if(kind==='produce_stall'||kind==='fish_stand'){
        const fish=kind==='fish_stand',w=fish?1.84:1.9,y=fish?.74:.78;
        if(fish)canopy(2.64,1.7,1.82,-.12,0x236095,0xc2e0e2);
        else canopy(2.84,1.84,1.84,-.1,0x257252,0xffcf6c);
        wood(()=>{
          box(fish?0x4b93b8:0xae7645,0,y-.045,0,w,.09,1.04);
          for(const s of [-1,1])box(fish?0x3a708f:0x855a34,s*(w/2-.129),y*.5,0,.12,y,.92);
          if(detail)for(const s of [-1,1]){
            box(fish?0x244e68:oak,0,y-.127,s*.481,w-.203,.117,.052);
            for(let i=-1;i<=1;i++){
              const tag=i*.529;
              box(0xe9c689,tag,y-.124,s*.509,.182,.094,.007);
              if(near){
                box(0x7a3423,tag-.032,y-.116,s*.514,.076,.014,.005);
                box(iron,tag+.035,y-.139,s*.514,.054,.009,.005);
              }
            }
          }
        });
        if(fish){
          eased(0x70b6ce,-1.05,.19,.25,.664,.38,.608,.039,'plastic');
          eased(0xe4eff2,-1.05,.406,.25,.681,.068,.62,.023,'plastic');
          if(detail){
            for(const s of [-1,1]){
              box(iron,-1.05+s*.191,.349,.566,.057,.106,.018);
              box(paper,-1.05+s*.191,.349,.581,.039,.044,.012);
            }
            eased(0x225b80,-1.05,.176,.56,.247,.105,.024,.009,'plastic');
            for(const s of [-1,1])cyl(paper,-1.05+.061*s,.176,.575,.017,.006,0,0,pi/2);
            for(let j=0;j<7;j++)form(FORM3.bevel(.083,.062,.074,.014),0xbfe1e1,.521+.117*(j%3),y+.028,.32-j*.089,.34*j);
          }
          turned(0x357798,0,y,0,[[0,.357],[.027,.392],[.158,.466],[.187,.473]],'plastic');
          cyl(spilled?0x30637c:0x77c9cc,0,spilled?.838:.929,0,spilled?.409:.448,.01);
          if(detail){
            rim(0xb7dbcf,0,.933,0,.455,.017);
            if(spilled)return;
            for(let j=-1;j<=1;j++){
              const x=j*.21,a=j*.257;
              form(FORM3.loft('z',[[-.221,.067,.022],[-.136,.018,.018],[.018,.067,.069],[.106,.052,.051],[.156,.016,.017]],8),
                j?0x455e66:0xe77f3d,x,.939,0,a);
              if(near)for(const s of [-1,1])sph(iron,x+Math.sin(a)*.096+s*.035,.981,.096,.011,.01,.01);
            }
          }
        }else{
          crate(-1.1,.35,.64,.42,.56,0xc79458);
          for(let j=-1;j<=1;j++){
            const x=.589*j,c=[0xe7a830,0x7aaa3c,0xd9482e][j+1];
            if(!detail){if(!spilled||!j)sph(c,x,.89,0,.28,.17,.29);continue;}
            wood(()=>{
              for(const s of [-1,1]){
                box(oak,x,.852,s*.342,.58,.144,.034);
                box(0xcc8b4d,x+s*.273,.852,0,.029,.146,.669);
              }
            });
            for(let i=0;i<(spilled?2:near?12:6);i++){
              const px=x+(i%3-1)*.17,pz=(Math.floor(i/3)-(near?1.5:.5))*(near?.163:.276),h=y+.087;
              sph(i%4?c:[0xf4c462,0x92b948,0xde6034][j+1],px,h,pz,.09,.089,near?.091:.15);
              if(near){
                sph(0x477a38,px+.018,h+.086,pz,.035,.014,.018);
                if(i%3===2)cyl(0x6d5130,px,h+.094,pz,.006,.039,0,.16);
              }
            }
          }
        }
      }else if(kind==='alley_clutter'){
        parcel(-.95,.05,.82,.42,.76);
        canopy(1.54,1.14,1.76,-.1,0x52789c,0x6188a8,.95);
        eased(0xdadbd6,0,.521,0,1.02,.998,.78,.037);
        if(detail){
          for(const s of [-1,1]){
            box(iron,.318*s,.017,0,.129,.034,.674);
            box(0x8b9898,.505*s,.536,-.018,.024,.744,.546);
            for(let i=0;i<7;i++)box(0xbcbfbb,.519*s,.266+i*.092,-.026,.019,.027,.496);
          }
          box(0x526675,.249,.521,.392,.009,.904,.008);
          if(near){
            for(const x of [-.457,.217,.466])for(const y of [.139,.941])cyl(iron,x,y,.392,.012,.012,0,0,pi/2);
            cyl(0x8f9c99,.347,.686,.399,.026,.017,0,0,pi/2);
            cyl(0xc6874a,.366,.632,.399,.029,.018,0,0,pi/2);
          }
        }
        cyl(iron,-.096,.54,.398,.321,.033,0,0,pi/2);
        if(detail){
          rim(0x8e9898,-.096,.54,.414,.32,.014);
          for(let i=0;i<6;i++){
            const a=i*pi/3;
            box(0x697787,-.096+.149*Math.sin(a),.54+.149*Math.cos(a),.416,.066,.26,.009,0,-a);
          }
          for(let j=-5;j<=5;j++)box(0x97a7b4,-.096,.54+.051*j,.423,.59-.012*j*j,.012,.01);
          box(0x284b67,.348,.809,.393,.22,.083,.011);
          if(spilled)for(let j=0;j<4;j++)
            box(0x374857,.297+.031*j,.372+j*.058,.404,.014,.277-j*.036,.015,0,.42);
          for(let j=0;j<7;j++)box(0x80888c,.356,.212+j*.038,.394,.189,.017,.012);
        }
      }else if(kind==='cargo_bay'){
        crate(-.85,0,1.22,.56,1.08,0xb88c56);
        crate(.35,-.1,1.44,1.22,1.2,0x9a7140);
        cloth(()=>form(FORM3.cushion(.76,spilled?.057:.18,.48),spilled?0x94867c:0xc9ced4,-.85,spilled?.589:.65,.1));
        if(spilled&&detail)for(let j=0;j<5;j++)
          sph(0xbab2a5,-.83+.076*j,.57,.37,.134,.023,.143);
        if(detail){
          for(const u of [-.493,.47]){
            box(0x304647,.35+u,.609,.506,.062,1.217,.028);
            box(0x304647,.35+u,1.218,-.1,.062,.009,1.21);
            eased(0x94a3a0,.35+u,.365,.53,.082,.118,.03,.011);
          }
          box(paper,.39,.898,.539,.28,.193,.012);
          for(let i=0;i<9;i++)box(iron,.305+.019*i,.882,.55,i%3?.011:.006,.097,.005);
          box(0xab4733,-.85,spilled?.624:.739,.102,.171,.007,.412);
        }
        box(0xd99e26,.35,1.26,.35,1.46,.08,.14);
        if(detail)for(let j=-4;j<=4;j++)box(iron,.35+j*.15,1.26,.421,.069,.064,.003,0,-.38);
      }else if(kind==='cbd_corner'){
        canopy(2.32,1.44,1.90,0,0x187269,0x34a098);
        box(0x263544,0,.427,0,1.72,.854,.98);
        box(0xf4efe6,0,.885,0,1.78,.07,1.04);
        parcel(-1.05,.1,.76,.46,.72);
        box(0xffe192,0,1.633,.68,1.15,.185,.06);
        if(detail){
          wood(()=>{
            for(let j=-6;j<=6;j++)box(j%2?0xc78347:0xaf683e,j*.122,.472,.494,.108,.71,.022);
          });
          eased(iron,-.36,1.145,-.152,.54,.451,.418,.033);
          box(0xadb5b5,-.36,1.247,.046,.483,.125,.063);
          for(const s of [-1,1])cyl(iron,-.36+.116*s,1.16,.066,.032,.121);
          for(let i=0;i<(spilled?1:3);i++)cup(.123+.196*i,.92,.229);
          if(near){
            turned(0x363634,-.49,1.369,-.171,[[0,.068],[.063,.096],[.153,.096]],'glass');
            cyl(iron,-.49,1.531,-.171,.101,.024);
            for(const x of [-.475,-.245]){
              cyl(brass,x,1.256,.086,.042,.018,0,0,pi/2);
              cyl(paper,x,1.256,.097,.033,.008,0,0,pi/2);
              box(iron,x+.005,1.264,.103,.007,.027,.005,0,-.496);
              box(oak,x+.04,1.126,.119,.098,.023,.071);
            }
            for(let i=0;i<4;i++){
              cyl(paper,.595,.937+i*.021,-.23,.113,.021);
              cyl(0xb18e6a,.595,.94+i*.021,-.23,.1134,.003);
            }
            condiment(.342,-.286,.92,0x603820);
          }
          if(spilled)sph(0x6d3b23,.452,.922,.19,.219,.005,.142);
          for(const s of [-1,1])cyl(oak,s*.231,1.63,.714,.061,.007,0,0,pi/2);
          for(let i=-1;i<=1;i++)box(iron,i*.077,1.637,.714,.025,.1,.007,0,-.24);
        }
      }else{
        cyl(paper,0,.72,0,.78,.08);
        cyl(iron,0,.37,0,.09,.74);
        turned(oak,-.95,0,0,[[0,.316],[.04,.349],[.33,.343],[.385,.353],[.43,.354],[.44,.33]],'wood');
        if(detail){
          for(const y of [.063,.327])rim(iron,-.95,y,0,.344,.012);
          for(let i=0;i<6;i++){
            const a=i*pi/3;
            cyl(iron,Math.sin(a)*.284,.041,Math.cos(a)*.284,.022,.585,-a,0,pi*.5);
          }
          turned(0x385e65,.192,.76,-.34,[[0,.116],[.189,.14],[.196,.141],[.196,.119],[.15,.12]],'metal');
          rim(0xddbb74,.192,.938,-.34,.138,.006);
          if(!spilled)for(let i=-1;i<=1;i++)form(FORM3.bevel(.083,.061,.073,.014),0xbce2e2,.192+i*.064,.946,-.34-i*.037,i*.52);
        }
        cyl(iron,0,1.33,0,.045,1.2);
        const panels=FORM3.loft('y',[[1.811,1.38,1.38],[1.867,1.38,1.38],[1.939,.72,.72],[1.94,.099,.099]],10).toNonIndexed();
        const colors=[];
        for(let j=0;j<panels.attributes.position.count;j++){
          const k=Math.floor(j/6)%2;
          colors.push(1,k?.19:.824,k?.108:.559);
        }
        panels.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
        cloth(()=>form(panels,0xffefc9,0,0,0,pi/2));
        if(detail){cup(-.362,.76,.148);if(!spilled)cup(.266,.76,.177);rim(oak,0,.763,0,.748,.019);}
      }
    });
  }
  function build(kind,spilled=false){
    if(!['night_stall','produce_stall','alley_clutter','cargo_bay','fish_stand','cbd_corner'].includes(kind))kind='plaza_node';
    const main=create(kind,0,spilled);
    main.name='微场景 · '+kind;
    main.geometry.__keep=main.material.__keep=true;
    main.geometry.lods??=[255,74,0].map((pixels,i)=>({pixels,geometry:i?create(kind,i,spilled).geometry:main.geometry}));
    return main;
  }
  function gas(){
    return mesh('夜宵摊红色煤气罐',(box,cyl,sph,form,coat)=>{
      coat('gloss',()=>form(FORM3.loft('y',[[.03,.147,.147],[.071,.195,.195],[.128,.21,.21],
        [.55,.21,.21],[.602,.191,.191],[.654,.112,.112]],16),0xe02828,0,0,0));
      cyl(0xffd23f,0,.36,0,.218,.08);
      cyl(0x2a2f36,0,.68,0,.12,.08);
      cyl(0xd9a840,0,.74,0,.045,.08);
      form(RIG.torusG(.11,.016,6,16),0xad2422,0,.748,0,0,0,Math.PI/2);
    });
  }
  return {build,gas};
})();
