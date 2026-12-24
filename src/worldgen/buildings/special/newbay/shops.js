// 商铺、设备和沿墙书报亭共用开间及朝向。
const newBayShops=(()=>{
  const {x:ox,z:oz}=newBayFrame,pi=Math.PI;
  const tenants=[
    [['花屿','F L O R I S T',0x386654,'plantPot','rose'],['潮间咖啡','C O F F E E',0x684438,'coffeeCounter','tea'],
     ['湾城书报','B O O K S',0x3e586d,'newsRack'],['麦穗烘焙','B A K E R Y',0x994c33,'coffeeCounter','bao'],
     ['湾角便利','M I N I   M A R T',0x156451,'vendingIndoor'],['安心药房','P H A R M A C Y',0x357784,'waterDispenser']],
    [['现场录音','S T U D I O',0x503454,'powerBank'],['回声唱片','R E C O R D S',0x2c4757,'newsRack'],
     ['数码工坊','D I G I T A L',0x345978,'powerBank'],['纸上设计','D E S I G N',0x935b43,'drawerUnit'],
     ['限定放映','C I N E M A',0x673959,'vendingIndoor'],['海岸展廊','G A L L E R Y',0x2f615a,'deskBell']],
    [['雪顶甜品','D E S S E R T',0x95524f,'coffeeCounter','ice'],['山岚茶室','T E A',0x486455,'coffeeCounter','tea'],
     ['港湾小馆','B I S T R O',0x345267,'deskBell'],['巷口面馆','N O O D L E S',0x893e2a,'waterDispenser'],
     ['蒸点小厨','D I M   S U M',0x94542e,'coffeeCounter','bao'],['鲜榨果汁','J U I C E',0x527342,'vendingIndoor']]
  ];
  function store(l,i){
    const s=i<3?-1:1, x=ox-s*(i%3===1?25:19), z=oz+8*(1-i%3);
    return {s,x,z,style:tenants[l][i],market:l===0&&i===4};
  }
  function devices(plan){
    const l=plan.level-2;
    return tenants[l].map(([, , ,type,theme],i)=>{
      const {s,x,z}=store(l,i),cx=x-s*1.39-plan.x0,cy=z-plan.y0;
      return {x:Math.floor(cx),y:Math.floor(cy),cx,cy,type,theme,rot:s*pi/2};
    });
  }
  // Wall bays face north. Keep the apron in front of the lifts and the
  // garage opening clear. Coordinates are shared by the map, prompts and solids.
  const bays=[
    {level:1,x:604,z:232,key:'readCity',title:'城市漫游',pages:[
      '从西关站换乘南北线往北，一站就到骑楼。','去帆影码头看海，沿海湾线往东埠港方向坐。']},
    {level:1,x:614,z:232,key:'readPhoto',title:'海湾旧影',pages:[
      '这张港口旧照缺了一角，背后印着行李寄存柜的编号 07。','褪色的折页上，海湾中央站还只画了一条线。']},
    {level:1,x:633,z:232,key:'readKitchen',title:'厨房手记',pages:[
      '冰鲜虾配蔬菜，称好后带到三楼备餐台。','焗饭出炉前撒一把海苔碎，楼下干货铺就有。']},
    {level:5,x:611,z:236.45},{level:5,x:627.8,z:236.45}
  ];
  function bayCell(level,x,z){
    return (level===1||level===5)&&bays.some(b=>b.level===level&&
      Math.abs(x-b.x)<2.45&&z<b.z&&z>b.z-1.05);
  }
  return {store,devices,bays,bayCell};
})();
if(typeof module!=='undefined')module.exports=newBayShops;
