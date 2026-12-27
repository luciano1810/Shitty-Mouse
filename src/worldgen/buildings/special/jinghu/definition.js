// 沿用原体育馆、公共停车楼和音乐厅的地址键。高架环廊只在室内图纸上扩界。
const JinghuSite=(()=>{
  const stadium='bld-civic-park-128',garage='bld-civic-park-129',music='bld-civic-park-123';
  const link={x0:653,x1:656,z:455,level:2,stadiumLevel:3,deck:.55};
  const parcels={
    [music]:[758,392,30,20,773,391,'N',3],
    [stadium]:[579,420,54,40,605,456,'S',2],
    [garage]:[640,455,18,20,639,464,'W',2]
  };
  const setback={
    'bld-civic-park-130':[578,381,19,17,587,398,'S',2,'civic-park'],
    'infill-0470':[559,384,15,13,566,397,'S',2,'civic-park'],
    'infill-0368':[677,403,14,14,683,402,'N',2,'civic-park'],
    'infill-0393':[676,385,14,14,682,384,'N',2,'civic-park']
  };
  // 网球场及绿地贴环湖步道外缘。南广场的铺装和街具由城市园林登记。
  // 南广场先保留矩形集散区，再沿斜街合并范围内的可用边角。
  const forecourt={x0:580,y0:462,x1:627,y1:482};
  const plots=[['tennis',653,406,666,415],['pocketpark',649,416,656,423],
    ['plaza',583,467,619,482,'镜湖足球场南广场'],['pocketpark',790,395,798,407]];
  function contains(poly,x,z){
    let inside=false;
    for(let i=0,k=poly.length-1;i<poly.length;k=i++){
      const [a,b]=poly[i],[c,d]=poly[k];
      if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
    }
    return inside;
  }
  function register(b,registerFloors){
    const [x0,y0,w,d,x,y,dir,span]=parcels[b.id];
    Object.assign(b,{x0,y0,w,d,x1:x0+w-1,y1:y0+d-1,jinghu:true,entrance:{x,y,dir},dir,span});
    if(b.id===music){
      musicHallDefinition(b,registerFloors);
      // 永久敞开的三个门廊也走首层门槛和预加载。每米各有一个可穿过的单元。
      b.passages=[];
      for(const z of [401,402])for(const x of [758,787]){
        const nx=x===758?-1:1;
        b.passages.push({id:b.id,x,z,nx,nz:0,cx:x+.5+nx*.5,cz:z+.5});
      }
      for(const x of [772,773])b.passages.push({id:b.id,x,z:411,nx:0,nz:1,cx:x+.5,cz:412});
      return;
    }
    const park=b.id===garage;
    if(!park){
      const gate=JinghuForm.busDoor;
      b.passages=[];
      // 南门中央保留可破坏的玻璃门，两侧敞开供比赛散场，沿用门廊门槛。
      for(const x of [604,606])b.passages.push({id:b.id,x,z:455,nx:0,nz:1,cx:x+.5,cz:456});
      const team=JinghuForm.squadDoor;
      for(let x=team.left;x<team.right;x++)
        b.passages.push({id:b.id,x,z:team.z-1,nx:0,nz:1,cx:x+.5,cz:team.z});
      for(let z=gate.z0;z<gate.z1;z++)
        b.passages.push({id:b.id,x:gate.x-1,z,nx:1,nz:0,cx:gate.x,cz:z+.5});
    }
    const levels=park?[
      ['parking','P1 · 到达及缴费',0],['parking','P2 · 观众停车',3.2],
      ['parking','P3 · 东厅入口',6.4],['mechanical','通风及配电',9.6]
    ]:[
      ['gym','地下练球馆 · 青训中心',-5.55],
      ['lobby','南门 · 票务及球队商店',.13],['gym','体能训练 · 运动康复',3.30],
      ['retail','A–D 看台环廊 · 镜湖站东厅',6.4,659,476],['pitch','比赛场 · 分区看台',11.2,640,464]
    ];
    // 与广播塔共用楼层散件库存。小件放在业务区，不在通道和球场随机抽取。
    const loose=park?[
      [['cone',643.67,460.75],['carton',647.61,461.61]],
      [['cone',652.57,460.63],['bottle',656.42,468.58]],
      [['cone',651.67,460.69],['cone',652.66,460.69]],
      [['crate',647.74,468.57],['bucket',654.33,469.37]]
    ]:[
      [['ball',596.82,443.62],['ball',617.22,436.85],['bottle',589.43,445.7]],
      [['carton',588.62,433.8],['bottle',624.63,449.62],['carton',619.78,446.74]],
      [['bottle',593.49,443.5],['ball',625.66,451.49],['bottle',609.8,432.8]],
      [['bottle',592.57,434.6],['bottle',594.38,457.6],['can',619.27,450.82],['carton',603.76,456.2]],
      []
    ];
    const shaft=([x,z,u,v])=>[x-x0,z-y0,u-x,v-z];
    Object.assign(b,{stadium:!park,jinghuParking:park,name:park?'镜湖足球场停车楼':'镜湖足球场',
      landmark:!park,streetLevel:park?0:1,floorCount:levels.length,height:park?12.8:18.8,
      shafts:park?{stairs:[1,5,2,4],elevator:[15,5,2,2]}:{stairs:shaft(JinghuForm.stairs),elevator:shaft(JinghuForm.lift)}});
    b.style.signText=b.name;
    registerFloors(b,'special',park?'parkingWing':'stadium');
    b.floors.forEach((f,i)=>{
      const [program,theme,y,x1=b.x1,y1=b.y1]=levels[i];
      Object.assign(f,{label:i<b.streetLevel?'B1':(i+1-b.streetLevel)+'F',program,theme,tenant:theme,y,x1,y1,work:null,
        height:(levels[i+1]?.[2]??b.height)-y,loose:loose[i].map(([kind,x,z])=>({kind,x,z}))});
    });
  }
  return {stadium,music,garage,link,parcels,setback,forecourt,plots,contains,register};
})();
if(typeof module!=='undefined')module.exports=JinghuSite;
