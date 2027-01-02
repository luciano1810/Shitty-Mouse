// 低地板公交。车头 +Z、路缘 -X。车壳留出门洞和通透过道，近景细节跟随同一副车架。
function buildBusGeo(){
  const {len:L,wid:W}=RoadFleet.dimensions.bus;
  const {floor,front,rear,doorWidth,seats,seatTop,driver,reader,dash,poles}=BusCabin;
  const paint=[],trim=[],lights=[],panes=[],leaf=[];
  const white='#ffffff',rubber='#20262f',cream='#eee7d5',steel='#a5b4b4',dark='#30434b';
  const yellow='#f6b939',fabric='#397a84',shell='#224859',safety='#f17b32';
  const {addPart,addSeg,boxG,cylG,torusG,bake}=RIG;
  const box=(set,c,x,y,z,w,h,d)=>addPart(set,boxG(w,h,d),c,x,y,z);
  const bar=(c,a,b,r=.011)=>addSeg(trim,new THREE.Vector3(...a),new THREE.Vector3(...b),r,r,c,7);
  const wheel={rim:'steel',R:.218,tire:.133,track:.466,axles:[-L*.34,L*.26]};
  // 轴间底盘、轮罩及弧形车顶。门槛、过道和立柱都从同一地板标高装配。
  box(trim,rubber,0,.181,0,.774,.083,4.79);
  box(trim,'#435356',0,floor-.039,0,1.037,.078,4.948);
  box(trim,'#667477',0,floor-.004,-.015,.424,.011,4.556);
  for(const side of [-1,1]){
    box(trim,yellow,side*.181,floor+.004,-.097,.009,.003,4.54);
    for(const z of wheel.axles){
      box(trim,dark,side*.39,.345,z,.205,.198,.494);
      const arc=Array.from({length:25},(_,i)=>{
        const a=i*Math.PI/24;
        return new THREE.Vector3(side*.53,.218+.239*Math.sin(a),z+.239*Math.cos(a));
      });
      addPart(trim,FORM3.tube(arc,.016,8),rubber);
    }
  }
  addPart(paint,FORM3.loft('z',[
    [-2.525,.454,.048,0,1.669],[-2.427,.535,.067,0,1.678],
    [2.377,.535,.067,0,1.678],[2.519,.456,.049,0,1.669]
  ],16,.34),white);
  box(trim,cream,0,1.614,0,.993,.025,4.852);
  for(const s of [-1,1]){
    for(const k of [-1,1])addPart(paint,boxG(.113,1.242,.147),white,s*.478,1.038,k*2.447,0,-s*k*.454);
    box(trim,rubber,s*.523,1.584,-.012,.033,.066,4.799);
    box(trim,'#e6ebe4',s*.315,1.582,-.153,.126,.046,4.304);
    for(const z of [-1.688,-.265,1.101])box(lights,'#ffeccc',s*.315,1.552,z,.073,.012,.867);
    // 连续窗槛、分段腰线、上推窗与车身门洞。
    for(let i=0;i<8;i++){
      const z=-2.105+i*.595;
      box(trim,rubber,s*.518,1.21,z-.295,.043,.763,.047);
      if(s<0&&[3,7].includes(i)){
        const at=i===7?front:rear;
        box(trim,yellow,-.411,floor+.003,at,.243,.012,doorWidth+.008);
        for(const d of [-1,1]){
          const end=at+d*(doorWidth*.5+.012);
          box(trim,rubber,-.511,.912,end,.069,1.298,.048);
          bar(yellow,[-.421,.295,end],[-.421,1.548,end],.016);
          for(const h of [.492,1.249])bar(steel,[-.42,h,end],[-.515,h,end]);
        }
        continue;
      }
      const axle=wheel.axles.some(a=>Math.abs(a-z)<.36);
      const bottom=axle?.459:.235;
      box(paint,white,s*.498,(bottom+.867)/2,z,.071,.867-bottom,.598);
      box(trim,cream,s*.538,.72,z,.012,.11,.597);
      box(trim,steel,s*.54,.632,z,.011,.024,.597);
      box(trim,rubber,s*.524,.862,z,.037,.039,.593);
      box(trim,'#bfcfc7',s*.449,.846,z,.126,.039,.587);
      box(panes,'#99d5df',s*.523,1.225,z,.012,.685,.56);
      box(trim,dark,s*.532,1.417,z,.029,.021,.554);
      box(trim,rubber,s*.531,1.498,z+.068,.023,.142,.017);
      if(i===1||i===5)box(trim,safety,s*.417,1.053,z-.272,.026,.148,.03);
    }
    for(const z of [-2.29,-1.143,.032,.904,1.625])box(lights,'#ffbc47',s*.54,.414,z,.014,.046,.083);
    // 两段顶置风道、吊环与扶杆接头。
    bar(yellow,[s*.206,1.509,-2.23],[s*.206,1.509,1.579],.014);
    for(const z of [-1.82,-.63,.56,1.16]){
      box(trim,rubber,s*.206,1.438,z,.014,.136,.023);
      addPart(trim,torusG(.045,.008,5,12),yellow,s*.206,1.338,z,0,Math.PI*.5);
    }
    for(const z of poles){
      bar(yellow,[s*.209,floor,z],[s*.209,1.607,z],.013);
      box(trim,rubber,s*.209,.968,z,.042,.118,.048);
      box(trim,steel,s*.187,.98,z,.012,.038,.029);
    }
  }
  // 一副软包座椅网格，前门验票区与后门之间保留贯通过道。
  const back=FORM3.loft('y',[[0,.146,.032],[.233,.144,.038],[.324,.133,.026],[.354,.114,.02]],12,.43);
  const cushion=FORM3.loft('y',[[0,.122,.138],[.023,.144,.154],[.063,.14,.149],[.078,.126,.129]],16,.41);
  for(const seat of [...seats,driver]){
    const {x,z}=seat,c=seat===driver?'#495565':seat.priority?'#b66338':fabric;
    box(trim,shell,x,.366,z,.174,.205,.133);
    box(trim,shell,x,.469,z,.29,.045,.296);
    addPart(trim,cushion,c,x,seatTop-.078,z+.017);
    addPart(trim,back,shell,x,.51,z-.127,-.137);
    addPart(trim,FORM3.bevel(.243,.242,.041,.017),c,x,.679,z-.121,-.137);
    for(const s of [-1,1]){
      addPart(trim,boxG(.007,.193,.005),seat.priority?'#efc288':'#85b7ae',
        x+s*.092,.679,z-.099,-.137);
      trim.at(-1).finish=SURFACE3.codes.cloth;
    }
    box(trim,rubber,x,.508,z+.156,.231,.01,.012);
    if(seat.priority){
      // 在椅背两面标出爱心，从前门和后门走来都能认出。
      for(const face of [-1,1]){
        const at=z-.146+face*.046;
        addPart(trim,boxG(.068,.068,.009),cream,x,.692,at,-.137,0,Math.PI/4);
        for(const side of [-1,1])
          addPart(trim,cylG(.034,.034,.009,16),cream,x+side*.024,.716,at-.003,Math.PI/2-.137);
      }
    }
    box(trim,steel,x,.848,z-.178,.205,.022,.061);
    bar(steel,[x-.083,.841,z-.177],[x-.083,.886,z-.177]);
    bar(steel,[x+.083,.841,z-.177],[x+.083,.886,z-.177]);
    bar(steel,[x-.083,.886,z-.177],[x+.083,.886,z-.177]);
  }
  // 驾驶台、方向盘、双表、刷卡机、线路屏底座及内后视镜。
  box(trim,dark,dash.x,.588,dash.z,dash.w,.553,dash.d);
  // 驾驶台朝过道的一侧只有一个开门按钮。交互锚点和按钮共用车厢坐标。
  {
    const {x,h,z}=BusCabin.button;
    const span=dash.z-dash.d/2-z;
    box(trim,dark,x+.042,h-.03,z+span/2,.077,.112,span+.035);
    box(trim,rubber,x+.023,h,z,.055,.168,.115);
    box(trim,yellow,x-.009,h,z,.018,.144,.101);
    addPart(trim,cylG(.038,.038,.024,16),'#ec3726',x-.024,h,z,0,0,Math.PI/2);
    for(const side of [-1,1]){
      box(trim,cream,x-.037,h,z+side*.009,.003,.029,.005);
      for(const d of [-1,1])
        addPart(trim,boxG(.003,.016,.005),cream,x-.037,h+d*.006,z+side*.021,side*d*.8);
    }
  }
  box(trim,rubber,driver.x,.887,2.207,.294,.105,.157);
  for(const s of [-1,1]){
    addPart(trim,cylG(.039,.039,.016,12),'#a2c6cb',driver.x+s*.061,.895,2.129,Math.PI/2);
    box(trim,'#ff7841',.244+s*.061,.895,2.119,.004,.051,.006);
  }
  addPart(trim,torusG(.119,.014,6,22),rubber,driver.x,.878,2.024,.951);
  bar(rubber,[driver.x,.878,2.024],[driver.x,.746,2.151],.022);
  box(trim,steel,driver.x,.878,2.024,.227,.032,.024);
  box(trim,'#1a5964',reader.x,.635,reader.z,.117,.74,.138);
  box(trim,'#ffce51',reader.x,.984,reader.z,.139,.159,.154);
  box(trim,rubber,reader.x,1.008,reader.z-.081,.116,.066,.016);
  box(trim,'#8fffd2',reader.x,1.016,reader.z-.093,.077,.023,.01);
  box(trim,rubber,.192,1.358,2.302,.206,.086,.051);
  box(trim,steel,.192,1.358,2.274,.189,.067,.013);
  box(trim,rubber,0,1.503,2.429,.908,.193,.187);
  box(trim,rubber,0,1.495,-2.505,.88,.156,.064);
  const bow=x=>2.527-.138*x*x;
  const windshield=FORM3.loft('x',Array.from({length:21},(_,j)=>{
    const x=(j-10)*.0467;
    return [x,.283,.009,1.129,bow(x)];
  }),12,.19);
  addPart(panes,windshield,'#90c9d8');
  // 低地板车没有长机盖，沿前围向两侧包折到门柱，灯口由前围末端截面裁出。
  const wrap=(x,y)=>.15*x*x+.08*(y-.53)**2;
  const nose=FORM3.loft('z',[[2.367,.519,.305,0,.547],[2.44,.525,.31,0,.547],
    [2.48,.507,.31,0,.547],[.496*L,.48,.303,0,.547]],24,.29);
  const a=nose.attributes.position,outline=[];
  for(let j=0;j<24;j++){
    const i=72+j,x=a.getX(i)/W,y=a.getY(i)/W;
    outline.push([x,y]);
    a.setZ(i,.496*L-W*wrap(x,y));
  }
  nose.setIndex(Array.from(nose.index.array).slice(0,-22*3));
  nose.computeVertexNormals();
  addPart(paint,nose,white);
  vehicleFascia({kind:'bus',body:paint,trim,lights,paint:white,black:rubber,L,W,lightY:.577,detail:true},1,outline,wrap);
  addPart(trim,FORM3.loft('z',[[2.429,.512,.061,0,.343],[2.509,.521,.073,0,.343],
    [2.549,.482,.068,0,.343],[2.57,.331,.059,0,.343]],20,.32),rubber);
  box(trim,cream,0,.344,2.572,.212,.056,.009);
  box(paint,white,0,.547,-2.444,.945,.621,.112);
  addPart(trim,FORM3.bevel(1.016,.135,.123,.035),rubber,0,.343,-2.493);
  box(trim,cream,0,.346,-2.555,.212,.056,.009);
  box(panes,'#90c9d8',0,1.134,-2.508,.927,.565,.018);
  for(const s of [-1,1]){
    box(trim,rubber,s*.488,1.549,2.394,.172,.027,.109);
    box(trim,rubber,s*.553,1.411,2.403,.047,.279,.091);
    box(trim,steel,s*.553,1.421,2.353,.036,.187,.015);
    addPart(trim,FORM3.bevel(.129,.331,.043,.016),rubber,s*.394,.592,-2.509);
    for(const [y,c] of [[.491,'#f4402b'],[.589,'#ffad42'],[.687,'#f4402b']])
      box(lights,c,s*.394,y,-2.534,.089,.074,.018);
    box(lights,'#ff3828',s*.423,1.612,-2.487,.055,.035,.034);
  }
  for(let j=0;j<6;j++)box(trim,rubber,0,.498+j*.047,-2.512,.643,.027,.032);
  box(lights,'#ff3828',0,1.618,-2.507,.365,.036,.028);
  // 俯视可见的双风机组，护网和叶轮都在机罩高度内。
  addPart(trim,FORM3.loft('z',[[-1.325,.352,.041,0,1.773],[-1.21,.399,.082,0,1.806],
    [-.091,.399,.082,0,1.806],[.108,.359,.031,0,1.762]],12,.31),'#d4dbd8');
  for(const z of [-.94,-.368]){
    addPart(trim,cylG(.252,.258,.031,20),rubber,0,1.877,z);
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7;
      addPart(trim,boxG(.086,.009,.182),'#627679',Math.sin(a)*.131,1.895,z+Math.cos(a)*.131,0,a+.46);
    }
    addPart(trim,cylG(.063,.071,.018,12),steel,0,1.9,z);
    for(const x of [-.18,-.09,0,.09,.18])
      box(trim,steel,x,1.905,z,.012,.008,2*Math.sqrt(.25**2-x*x));
  }
  for(const z of [-1.79,.773])box(trim,steel,0,1.748,z,.632,.043,.483);
  // 四折门的每片独立绕铰链转动。门上小窗与车厢玻璃同时保留透视。
  for(const d of [-1,1])box(leaf,rubber,0,.909,d*.061,.024,1.264,.014);
  for(const h of [.303,.856,1.53])box(leaf,rubber,0,h,0,.026,.061,.14);
  box(leaf,yellow,0,.414,0,.027,.043,.126);
  box(leaf,steel,0,1.175,.052,.033,.061,.032);
  for(const part of trim){
    if(part.c===rubber)part.finish=SURFACE3.codes.rubber;
    if(part.c===fabric||part.c===shell||part.c==='#b66338')part.finish=SURFACE3.codes.cloth;
  }
  return {paint:bake(paint),trim:RoadModels.bakeTrim(trim),lights:bake(lights),glass:bake(panes),
    leaf:RoadModels.bakeTrim(leaf),len:L,wid:W,mount:{side:.339,y:.577,nose:2.567},roof:1.91,wheel};
}
