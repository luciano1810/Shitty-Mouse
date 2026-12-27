// 原广播塔的地契和东门不变。塔身的检修梯不参与公共楼层编号。
const TVTowerPlan=(()=>{
  const id='bld-downtown-010',cx=727,cz=196,height=199,roofRadius=7.8,flights=28;
  const levels={tip:height,deck:137,tea:141.5,roof:146};
  const heights=[.13,5.4,11.4,levels.deck,levels.tea,levels.roof];
  const floors=[
    ['lobby','接待大厅 · 影像档案',4.91,[480,1320]],
    ['office','演播厅 · 直播导播室',5.65,[0,1440]],
    ['office','剪辑室 · 资料库',4.05,[420,1380]],
    ['observatory','环景廊 · 玻璃栈道',4.06,[540,1320]],
    ['restaurant','云端茶座',4.13,[525,1320]],
    ['roof','露天观景台',3.34,[540,1260]]
  ];
  // 以楼心为原点，随楼层登记到通用散件清单。
  const loose=[
    [['bucket',-4.16,2.78],['carton',-5.65,-3.72]],
    [['carton',-7.52,-1.05],['can',-4.27,7.42],['bottle',7.74,.025]],
    [['carton',-2.25,-8.39],['can',1.94,8.43],['bottle',-7.1,.53]],
    [['can',5.48,-3.4],['carton',-4.6,3.55]],
    [['bottle',-5.56,-2.58],['bucket',-5.49,2.39],['orange',-4.54,-3.38]],
    [['can',-3.57,1.05],['carton',-3.58,-2.27]]
  ];
  const radii=[[9.8,10.8],[9.74,10.74],[9.56,10.56],[9.15,9.15],[9.15,9.15],[roofRadius,roofRadius]];
  // 演播台沿木质裙边升起。角色、台上座位和跟拍镜头都从这张椭圆台面取高。
  const stage={x:cx+3.61,z:cz-5.405,rx:3.16,rz:1.575,h:.258,rim:1.03,bevel:.13};
  function stageRise(x,z){
    const {rx,rz,h,rim,bevel}=stage;
    const r=Math.hypot((x-stage.x)/rx,(z-stage.z)/rz);
    return h*Math.max(0,Math.min(1,(rim-r)/bevel));
  }
  function contains(level,x,z,margin=0){
    const [a,b]=radii[level];
    return ((x-cx)/(a-margin))**2+((z-cz)/(b-margin))**2<=1;
  }
  function contour(level,n=48){
    const [a,b]=radii[level];
    return Array.from({length:n},(_,i)=>{
      const angle=i*2*Math.PI/n;
      return {x:cx+a*Math.cos(angle),z:cz+b*Math.sin(angle)};
    });
  }
  // 外景、楼内和拆墙均使用同一组玻璃弦段。拆墙编号取弦段内侧的楼板格。
  const screens=[];
  function panels(level){
    if(screens[level])return screens[level];
    const points=contour(level,96),out=[];
    for(let i=0;i<points.length;i++){
      if(!level&&(i<2||i>=92))continue;
      const a=points[i],b=points[(i+1)%points.length],dx=b.x-a.x,dz=b.z-a.z;
      const u=(a.x+b.x)/2,v=(a.z+b.z)/2,w=Math.hypot(dx,dz);
      const nx=Math.abs(dz)>=Math.abs(dx)?Math.sign(dz):0,nz=nx?0:-Math.sign(dx);
      let x=Math.floor(u),z=Math.floor(v);
      if(!contains(level,x+.5,z+.5)){x-=nx;z-=nz;}
      out.push({id,x,z,cx:u,cz:v,nx,nz,w:w+.018,yaw:-Math.atan2(dz,dx),lv:level,base:heights[level]});
    }
    return screens[level]=out;
  }
  function nearest(level,x,z){
    let best,d=Infinity;
    for(const p of panels(level)){
      const delta=(x-p.cx)**2+(z-p.cz)**2;
      if(delta<d){d=delta;best=p;}
    }
    return {...best};
  }
  function register(b,registerFloors){
    Object.assign(b,{tvTower:true,liveInterior:true,name:'中央电视塔',landmark:true,floorCount:floors.length,height,
      shafts:{stairs:[10,8,3,6],elevator:[7,12,3,2]}});
    b.style.signText=b.name;
    registerFloors(b,'special','tvTower');
    b.floors.forEach((floor,i)=>{
      const [program,theme,clearance,hours]=floors[i];
      Object.assign(floor,{label:(i+1)+'F',program,theme,tenant:theme,y:heights[i],
        height:clearance,hours,liftStop:true,work:null,
        loose:loose[i].map(([kind,x,z])=>({kind,x:cx+x,z:cz+z}))});
    });
  }
  return {id,cx,cz,height,heights,levels,roofRadius,flights,radii,stage,stageRise,contains,contour,panels,nearest,register};
})();
if(typeof module!=='undefined')module.exports=TVTowerPlan;
