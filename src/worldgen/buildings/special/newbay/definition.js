function newBayDefinition(FLOOR_H, makeStyle, registerFloors){
  // Keep the north station shaft, ceremonial plaza and the road under R03 clear.
  const bay={id:'xinwancheng',name:'新湾城',kind:'mall',use:'mall',newBay:true,district:'downtown',
    x0:585,y0:203,x1:653,y1:238,w:69,d:36,streetLevel:2,floorCount:7,
    floorHeight:FLOOR_H,height:5*FLOOR_H,baseY:0,landmark:true,entrance:{x:624,y:202,dir:'N'}};
  bay.style={...makeStyle(bay,bay.kind,bay.district,710),facade:'stone'};
  bay.shafts={stairs:[42,23,3,4],elevator:[37,25,3,2]};
  registerFloors(bay,'special','newBay');
  const tenants=[
    ['B2','retail','海风超市'],
    ['B1','retail','湾巷书市'],
    ['1F','lobby','到达花园'],
    ['2F','retail','声光工坊'],
    ['3F','restaurant','夜航食集'],
    ['4F','office','共享办公'],
    ['5F','office','运行中心']
  ];
  bay.floors.forEach((f,i)=>{
    const [label,program,theme]=tenants[i];
    Object.assign(f,{label,program,theme,tenant:theme,y:newBayFrame.heights[i],shops:undefined,
      work:i<5?undefined:{type:i===5?'desks':'meeting',sector:'tech',program,theme,tenant:theme}});
  });
  // B1 还包含南侧车库，其他楼层沿用地上外轮廓。
  bay.floors[1].y1=newBayRoads.basement.garageSouth-1;
  return bay;
}
if(typeof module!=='undefined')module.exports=newBayDefinition;
