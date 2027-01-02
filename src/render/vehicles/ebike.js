// 两种涂装共用网格和贴图。车轮和箱盖的变换只属于这一辆车。
const makeEbikeMesh=(()=>{
  const finishes=new Map();
  function panel(brand,id){
    if(!finishes.has(brand)){
      const paint=MobilityModels.model('scooter').material.map(source=>{
        if(source.name!=='enamel')return source;
        const m=copySurface(source);
        m.color.setHex(brand==='yellow'?0xffc61a:0x1e96ff).convertSRGBToLinear();
        m.__keep=true;
        return m;
      });
      finishes.set(brand,paint);
    }
    const part=MobilityModels.mesh(id);
    part.material=finishes.get(brand);
    return part;
  }
  // 小轮径碟刹和后轮电机、保温箱缝边按原转轴局部坐标烘焙，远景仅保留原 GLB。
  const trim=new Map();
  let metal;
  function fittings(parent,id){
    if(!trim.has(id)){
      const pieces=[];
      const add=(g,color,x,y,z,angle=0,kind='metal')=>{
        RIG.addPart(pieces,g,color,x,y,z,0,0,angle);
        pieces.at(-1).finish=SURFACE3.codes[kind];
      };
      if(id==='controls'){
        const {grip,foot}=RoadFleet.dimensions.ebike.saddle;
        const pipe=(c,r,...points)=>add(FORM3.tube(points.map(p=>new THREE.Vector3(...p)),r,6),c,0,0,0);
        const ebony=0x212c32,alloy=0xbcc8c4;
        for(const s of [-1,1]){
          // 车把套、护圈、开关和刹把与骑手的手心使用同一个握距。
          const bar=s*grip.x,h=grip.y-.031,z=grip.z;
          add(RIG.cylG(.033,.033,.144,12),ebony,bar,h,z,Math.PI*.5,'rubber');
          for(const k of [-1,1])add(RIG.cylG(.036,.036,.009,10),alloy,bar+k*.068,h,z,Math.PI*.5);
          for(let k=-3;k<=3;k++)add(RIG.cylG(.034,.034,.006,8),0x415054,bar+k*.015,h,z,Math.PI*.5,'rubber');
          pipe(ebony,.009,[s*.207,h,z],[s*.205,1.12,.594],[s*.278,1.194,.583]);
          add(FORM3.bevel(.136,.084,.035,.014),ebony,s*.298,1.207,.58,s*.16,'plastic');
          add(FORM3.bevel(.115,.063,.01,.004),0xa7c4ce,s*.298,1.207,.561,s*.16,'glass');
          pipe(alloy,.008,[s*.225,h,z+.021],[s*.244,h-.017,z+.077],[s*.354,h-.033,z+.063]);
          pipe(ebony,.006,[s*.221,h-.029,z+.015],[s*.197,.93,.57],[s*.09,.828,.573]);
          add(FORM3.bevel(.047,.019,.026,.006),s>0?0xe76142:0x96b580,s*.225,h+.039,z,0,'plastic');
          // 维持脚踏面的高度。防滑纹在靴底左右露出，银边与搁脚板同宽。
          add(FORM3.bevel(.024,.026,.245,.005),alloy,s*.187,foot.y-.012,foot.z+.085);
          for(let i=0;i<7;i++)add(RIG.boxG(.073,.004,.011),ebony,s*.141,foot.y,foot.z+.023+i*.03,0,'rubber');
          pipe(alloy,.008,[s*.168,.748,.055],[s*.193,.732,-.094],[s*.188,.724,-.276]);
          pipe(ebony,.013,[s*.175,.726,-.322],[s*.186,.68,-.432],[s*.186,.657,-.673]);
          add(FORM3.bevel(.024,.036,.129,.007),0xf5ab54,s*.206,.49,-.11,0,'plastic');
          add(RIG.cylG(.031,.031,.036,8),ebony,s*.086,.251,.64);
          for(let k=0;k<5;k++)add(RIG.cylG(.023,.023,.012,8),alloy,s*.085,.288+.022*k,.634);
        }
        // Steel leg-shield edging loops back under the deck. The carrier
        // bears the insulated box, which keeps its original lid animation.
        for(const s of [-1,1]){
          pipe(0x344a58,.013,[s*.17,.931,.549],[s*.175,.779,.562],
            [s*.166,.559,.52],[s*.167,.4,.402],[s*.174,.316,.266]);
          pipe(0x667d83,.012,[s*.196,.554,-.174],[s*.199,.642,-.312],
            [s*.209,.69,-.505],[s*.209,.69,-.741]);
          add(FORM3.bevel(.028,.056,.134,.009),0xb94329,s*.197,.623,-.699,0,'plastic');
        }
        add(FORM3.bevel(.448,.039,.482,.015),ebony,0,.703,-.537);
        add(FORM3.bevel(.151,.038,.068,.013),ebony,0,1.064,.523,0,'plastic');
        add(FORM3.bevel(.107,.006,.043,.002),0x6b9d9b,0,1.084,.524,0,'glass');
        for(let j=0;j<4;j++)add(RIG.boxG(.012,.002,.011+.003*j),0xd5f3d1,-.029+j*.019,1.088,.524);
      }else if(id==='bag'){
        for(const s of [-1,1]){
          for(const q of [-1,1])add(RIG.cylG(.012,.012,.425,6),0x263039,s*.246,.257,q*.237);
          for(const q of [-1,1]){
            add(RIG.boxG(.013,.296,.031),0x283846,s*.264,.253,q*.198);
            add(FORM3.bevel(.018,.045,.052,.005),0xb1bab3,s*.273,.364,q*.198);
          }
          for(const h of [.114,.39])add(RIG.boxG(.008,.019,.45),0xffe7ad,s*.265,h,0);
          add(RIG.boxG(.041,.42,.016),0x253140,s*.176,.253,-.247);
          add(RIG.boxG(.052,.062,.023),0x788584,s*.176,.374,-.256);
        }
        add(RIG.boxG(.234,.088,.013),0x23303c,0,.278,-.252);
        for(let j=0;j<3;j++)add(RIG.boxG(.034,.042,.01),0xffecba,(j-1)*.061,.278,-.264,-.39);
      }else for(const side of [-1,1]){
        const disc=id==='disc';
        const drum=(c,x,r,w,n)=>add(RIG.cylG(r,r,w,n),c,side*x,0,0,Math.PI/2);
        drum(disc?0xc0c9bf:0x394249,.54,disc?.405:.481,.071,20);
        drum(0x28313b,.59,disc?.248:.388,.061,16);
        drum(0x9caeb4,.68,.148,.16,6);
        for(let j=0;j<8;j++){
          const a=j*Math.PI/4,r=disc?.333:.297;
          add(RIG.cylG(.031,.031,.028,6),disc?0x38474c:0xabb2ac,side*(disc?.577:.62),r*Math.cos(a),r*Math.sin(a),Math.PI/2);
        }
      }
      const g=RIG.bake(pieces);
      g.__keep=true;g.computeBoundingSphere();
      // 远档保留原车轮和保温箱。接地始终读取完整部件，与当前显示档位无关。
      const empty=new THREE.BufferGeometry();
      empty.setAttribute('position',new THREE.BufferAttribute(new Float32Array(0),3));
      empty.setIndex([]);empty.__keep=true;
      g.lods=[{pixels:id==='controls'?203:id==='bag'?75:48,geometry:g},{pixels:0,geometry:empty}];
      trim.set(id,g);
    }
    metal??=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',true);
    metal.__keep=true;
    const piece=new THREE.Mesh(trim.get(id),metal);
    piece.name='scooter:'+id;
    parent.add(piece);
  }
  return function(brand){
    const g=new THREE.Group();
    g.name='外卖电动车 · '+(brand==='yellow'?'黄牌车':'蓝牌车');
    const {axles,R,tire}=RoadFleet.dimensions.ebike;
    const wheels=axles.map(z=>{
      const wheel=MobilityModels.mesh('roadTyre');
      wheel.scale.set(tire,R,R);
      wheel.position.set(0,R,z);
      return wheel;
    });
    const body=panel(brand,'scooter');
    const box=panel(brand,'insulatedBox');
    const lid=panel(brand,'scooterLid');
    box.position.set(0,.72,-.54);
    lid.position.set(0,.5,-.24);
    box.add(lid);
    fittings(body,'controls');
    fittings(box,'bag');
    fittings(wheels[0],'disc');
    fittings(wheels[1],'motor');
    g.add(body,...wheels,box);
    [g.frontWheel,g.rearWheel]=wheels;
    g.lid=lid;
    return g;
  };
})();
