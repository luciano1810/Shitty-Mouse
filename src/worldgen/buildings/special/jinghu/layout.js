// 街层与跨路层各用自己的围护。内部实墙、柱脚、柜台均按相同坐标进入导航和渲染。
function jinghuLayout(p,b,rec){
  const {openRoom,fitRoom,finishPlan}=RoomLayout;
  const l=p.level,park=b.jinghuParking,F=JinghuForm;
  Object.assign(p,{stadium:b.stadium,jinghuParking:park,programLabel:rec.theme,
    directoryLabels:b.floors.map(f=>f.label),surfaceY:b.stadium&&l===3?.018:.012,
    ceilY:p.floorY+rec.height-.24,lanes:new Uint8Array(p.w*p.h),reservedContacts:[],
    fittings:[],posts:[],_featureRooms:[]});
  p.hours=park?[0,1440]:l===1?[360,1320]:[480,1290];
  openRoom(p,b);
  const last=p.storeys-1;
  Object.assign(p.stairs,{first:0,last,rise:l===last?p.floorY-b.floors[l-1].y:rec.height,
    downRise:l?b.floors[l-1].height:undefined});
  if(p.program==='pitch'){
    p.ceiling=false;
    p.stairs.headroom=F.coreHeight;
  }
  if(!park&&!l)p.exit=RoomLayout.roomPoint(p,605-p.x0,455-p.y0,{side:'S'});
  const polygon=l<2?F.lower:l===2?F.outline:F.bowl;
  for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
    const x=p.x0+i,z=p.y0+j;
    const exists=park||JinghuSite.contains(polygon,x+.5,z+.5);
    const wing=l===2&&!park&&x>=640&&x<658&&z>=455&&z<475;
    const reserved=l===2&&!park&&x>=645&&x<649&&z>=435&&z<445;
    const stand=l===3&&!park&&!F.pitch(x+.5,z+.5);
    if(exists&&!wing)p.lanes[j*p.w+i]=1;
    if(!exists||wing||reserved||stand){
      if(p.grid[j][i]!=='X')p.grid[j][i]='#';
      // 看台以弧形挡板限位，地铁口和停车楼门线允许跨越一个格。
      if(stand||reserved||wing&&z===455&&x>=653&&x<656)p.reservedContacts.push([x,z]);
    }
  }
  const prop=(kind,x,z,w=1,d=1,opts={})=>{
    const o=fitRoom(p,kind,x-p.x0,z-p.y0,w,d,opts);
    if(!o)throw Error(b.name+' '+p.label+' 家具重叠 '+kind+' '+x+','+z);
    return o;
  };
  function zone(label,x,z,w,d){
    p._featureRooms.push({feature:true,kind:'hall',label,x:x-p.x0,y:z-p.y0,w,h:d});
  }
  function post(x,z,ang,title,say,staff=false,walk=0){p.posts.push([x,z,ang,title,say,staff,walk]);}
  function fit(type,x,z,w,d,name){
    p.fittings.push({type,x,z,w,d,name});
    for(let i=Math.floor(x-w/2);i<x+w/2;i++)for(let j=Math.floor(z-d/2);j<z+d/2;j++){
      if(p.grid[j-p.y0][i-p.x0]==='X')throw Error('场馆隔墙冲突 '+i+','+j);
      p.grid[j-p.y0][i-p.x0]='#';p.reservedContacts.push([i,j]);
    }
  }
  const half=Math.PI/2;
  if(park){
    if(l===2)p.reservedContacts.push([653,454],[654,454],[655,454]);
    if(l<3){
      zone('车行区',644,460,10,9);
      for(const z of [456,469])for(const x of [641,644,647,650,653]){
        if(z===456&&x===653)continue;
        prop('parkingline',x,z,1,4,{solid:false});
        if((x+z+l)%5)prop('car',x+1,z,2,4);
      }
      prop('locker',656,467);
      prop('bin',641,466);
      if(!l){prop('desk',645,461,2);post(646,460.5,half,'车场值班员','持球票在出口旁的机器抵扣停车费。',true);}
      else post(649,466,0,'车主','我记得车停在靠湖那一排。',false,3);
    }else{
      zone('风机房',644,456,10,15);
      for(const x of [645,650,654])for(const z of [457,464,470])prop('rack',x,z,2,2);
      prop('locker',641,468,2);prop('desk',645,468,2);
      post(649,468,0,'机电工','散场前得把排风开足。',true);
    }
  }else if(l<3){
    const shops=l===0?['球队商店','售票处','会员服务','寄存处']:
      l===1?['主队更衣室','力量训练','体能恢复','客队更衣室']:['队服专卖','饮品站','比赛日餐吧','客队商店'];
    for(let i=0;i<4;i++){
      const x=588+i*10,z=i?426:427;
      zone(shops[i],x,z,9,8);
      fit('back',x+4.5,z+.5,9,.22,shops[i]);
      fit('wall',x+.5,z+4,.2,6);
      fit('wall',x+8.5,z+4,.2,6);
      fit('post',x+.5,z+7.5,.48,.48);
      fit('post',x+8.5,z+7.5,.48,.48);
      const kinds=l===1?['locker','weights','treadmill','locker']:
        l===2?['shelf','fridge','freezer','shelf']:['shelf','desk','cabinet','locker'];
      for(const dx of [1,5])prop(kinds[i],x+dx,z+1,3);
      prop(l===1?'bench':'counter',x+2,z+5,4);
      prop(l===1?'sink':'bin',x+7,z+5);
      if(l===1&&i===1)prop('weights',x+6,z+3);
      post(x+4.5,z+4,half,l===1?'训练员':'店员',[
        '客队的票在另一边取。','今天练完还要去楼下理疗。','中场休息前先把饮料冰上。'][l],true);
      post(x+4,z+8.5,-half,l===1?'队员':'球迷',l===1?'还有一组折返跑。':'走这边，离看台近。',false,2);
    }
    for(const x of [589,598,612,622]){
      fit('post',x+.5,441.5,.55,.55);
      prop('bench',x-1,443,3);
      prop('plantbig',x+2,443);
      post(x+.5,440,Math.PI,l===1?'教练':'观众','等其他人到了再一起走。',false,3);
    }
    if(!l){
      zone('奖杯廊',590,447,11,6);zone('票务大厅',602,444,9,10);zone('球迷服务',613,446,15,8);
      for(const x of [589,594,599]){prop('displayCase',x,448,3);prop('bench',x,451,2);}
      for(const x of [613,620]){
        prop('counter',x,450,5);prop('desk',x,447,2);prop('cabinet',x+3,447,2);
        post(x+2.5,449,half,'服务台职员','失物登记在这边。',true);
      }
      for(const x of [600,610])prop('plantbig',x,453);
    }else if(l===1){
      zone('有氧区',589,446,15,7);zone('拉伸区',610,446,15,7);
      for(const z of [447,451])for(const x of [589,593,597,601,611,615,619,623])
        prop(x<610?'treadmill':'weights',x,z,2);
      for(const x of [589,611])post(x,449,0,'体能教练','慢慢来，先热身。',true,6);
    }else{
      zone('观众环廊',592,437,33,7);zone('东厅',634,436,10,12);
      for(const x of [591,599,613,621,629]){
        prop('counter',x,448,4);prop('fridge',x+4,448);
        for(const dx of [0,3]){
          prop('table',x+dx,452,2);prop('chair',x+dx,453);
        }
        post(x+2,449.5,-half,'餐饮店员','这一份要带去看台。',true);
      }
      for(const z of [431,448]){
        prop('bench',638,z,3);prop('plantbig',637,z);
        post(637, z+2,0,'验票员','停车楼在南边，西边上楼进场。',true);
      }
      post(642,439,Math.PI,'主场球迷','散场还坐镜湖站回去。',false,-5);
      post(649,452,Math.PI,'客队球迷','队友的车停在三楼。',false,-4);
    }
  }else{
    zone('比赛场地',588,429,43,27);
    // 实体碰撞由门框和球网逐条登记，独立损毁键仍绑定标准室内物件。
    function device(key,kind,u,v,y){
      const [x,z]=F.world(u,v);
      const i=Math.floor(x)-p.x0,j=Math.floor(z)-p.y0;
      // 与弧形挡板共格的非实体锚点只登记损毁记录，不改寻路网格。
      p.objs.push(RoomLayout.furnishingRecord(p,kind,i,j,1,1,false,
        {fixture:true,jinghu:key,anchor:{x,z,y,r:1.75}}));
    }
    for(const s of [-1,1]){
      const end=s<0?'W':'E';
      device('goal'+end,'rack',22.95*s,0,.71);
      device('bench'+end,'bench',9.93*s,15.12,.62);
    }
    device('score','tv',-28.85,-.76,.88);
  }
  // 互动设备使用全城统一的台面、库存、冷却和清洁流程。
  p.kit=rec.theme;p.shopDevices=[];
  const devices=park?[
    [['scan',644,461],['air',655,467]], [['air',644,461]], [['scan',649,461]], [['fan',648,464],['test',648,470]]
  ]:[
    [['ticket',596,442],['receipt',612,450],['checkin',619,450]],
    [['pulse',605,447],['sport',617,441],['air',607,451]],
    [['grind',596,448],['shave',604,448],['grill',618,448],['receipt',626,448]], []
  ];
  p.activities=devices[l].map(([theme,x,z])=>({type:'activity',theme,x:x-p.x0,y:z-p.y0,
    w:1,cx:x-p.x0+.5,cy:z-p.y0+.5,rot:0}));
  finishPlan(p);
}
function jinghuStructure(b){
  const floors=b.floors.map((_,l)=>{
    const p=FloorPlans.generate(b,l);
    return floorLayout(p,(i,j)=>p.lanes[j*p.w+i]);
  });
  return {floors,bays:cornerBays({x0:579,z0:420,x1:660,z1:477})};
}
if(typeof module!=='undefined')module.exports=jinghuLayout;
