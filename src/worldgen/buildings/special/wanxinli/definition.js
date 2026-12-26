// 用原西关街屋的门牌和地契。地面占地不随跨街楼板增大。
function wanxinliDefinition(b,registerFloors,roads){
  // 北门、桥下和南侧连桥的路名同时供站内导引和大地图使用。
  b.approachNames=['seam-h-73','st-west-ns','seam-h-90'].map(id=>roads.find(r=>r.id===id).name);
  const hours=[[360,840],[480,1080],[420,1260],[480,1320],[540,1080],[480,1020]];
  const tenants=[
    ['1F','retail','早市骑楼',.13,210,91],
    ['2F','retail','木版印坊',3.33,210,91],
    ['3F','restaurant','一盅两件',6.53,218,91],
    ['4F','restaurant','站厅商街 · 茶园',10.35,242,116],
    ['5F','retail','候车廊 · 街坊服务',22.35,231,101],
    ['6F','mechanical','钟楼机房',26.6,229,95]
  ];
  Object.assign(b,{name:'湾心里',kind:'mall',use:'mall',landmark:true,wanxinli:true,
    // 两厅门齐平在 z=88，南侧留整条四米横廊；钟楼检修梯在 z=91 出梯。
    floorCount:tenants.length,height:39.44,shafts:{stairs:[1,5,3,3],elevator:[12,6,2,2],service:[31,7,3,4]}});
  // 中庭对准北门和天窗。南翼越过南门街，地面仍属公共道路。
  b.court=[202,82,205,84];
  b.style.signText=b.name;
  registerFloors(b,'special','wanxinli');
  b.floors.forEach((f,i)=>{
    const [label,program,theme,y,x1,y1]=tenants[i];
    Object.assign(f,{label,program,theme,tenant:theme,y,x1,y1,liftStop:i<4,hours:hours[i],work:null,
      height:[3.2,3.2,3.82,4.63,4.25,7.85][i]});
    if(i>=4)Object.assign(f,{x0:217,y0:i===4?81:86});
  });
  // 柜台中心、朝向和开间是陈列、寻路、室内门店标注和互动设备的共同基准。
  b.floors[4].desks=[{x:220.28,seat:220.28},{x:226.57,seat:225.32}];
  // 候车椅倚饼店北墙，正面朝向连廊，不占站厅通道。
  b.floors[3].waiting=[221.69,222.7,223.71,224.72,225.73].map(x=>({x,z:103.19}));
  const half=Math.PI/2;
  function shops(level,rows){
    b.floors[level].shops=rows.map(([kind,name,color,x,z,yaw,width,type,theme])=>
      ({kind,name,color,x,z,yaw,width,type,theme}));
  }
  shops(3,[
    ['mart','里巷便利','216859',231,83.47,0,7.54,'vendingIndoor'],
    ['coffee','榕下咖啡','884a33',238.8,83.47,0,7.52,'coffeeCounter','ice'],
    ['books','南门书局','385069',208.35,106.8,half,6.26,'newsRack'],
    ['bake','金穗饼家','b95138',223.64,106.8,-half,6.26,'deskBell'],
    ['clothes','新裁百货','6b4660',208.35,113.32,half,6.36,'drawerUnit'],
    ['flowers','绿庭花舍','397360',223.64,113.32,-half,6.36,'plantPot','rose']
  ]);
  shops(4,[['travel','远行箱包','865537',219.95,96.10,0,4.88,'powerBank']]);
}
if(typeof module!=='undefined')module.exports=wanxinliDefinition;
