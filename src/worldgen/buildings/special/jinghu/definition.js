// 沿用原体育馆、公共停车楼和音乐厅的地址键。高架环廊只在室内图纸上扩界。
const JinghuSite=(()=>{
  const stadium='bld-civic-park-128',garage='bld-civic-park-129',music='bld-civic-park-123';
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
    const levels=park?[
      ['parking','P1 · 到达及缴费',0],['parking','P2 · 观众停车',3.2],
      ['parking','P3 · 东厅入口',6.4],['mechanical','通风及配电',9.6]
    ]:[
      ['lobby','南门 · 票务及球队商店',.13],['gym','训练馆 · 球员更衣室',3.30],
      ['retail','观众环廊 · 镜湖站东厅',6.4,659,476],['pitch','足球场 · 看台',11.2,640,464]
    ];
    Object.assign(b,{stadium:!park,jinghuParking:park,name:park?'镜湖足球场停车楼':'镜湖足球场',
      landmark:!park,floorCount:levels.length,height:park?12.8:18.8,
      shafts:park?{stairs:[1,5,2,4],elevator:[15,5,2,2]}:{stairs:[2,21,3,4],elevator:[3,27,2,2]}});
    b.style.signText=b.name;
    registerFloors(b,'special',park?'parkingWing':'stadium');
    b.floors.forEach((f,i)=>{
      const [program,theme,y,x1=b.x1,y1=b.y1]=levels[i];
      Object.assign(f,{label:(i+1)+'F',program,theme,tenant:theme,y,x1,y1,work:null,
        height:(levels[i+1]?.[2]??b.height)-y});
    });
  }
  return {stadium,music,garage,parcels,setback,plots,contains,register};
})();
if(typeof module!=='undefined')module.exports=JinghuSite;
