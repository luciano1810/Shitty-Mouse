// 街层与跨路层各用自己的围护。内部实墙、柱脚、柜台均按相同坐标进入导航和渲染。
function jinghuLayout(p,b,rec){
  const {openRoom,fitRoom,finishPlan}=RoomLayout;
  const park=b.jinghuParking,F=JinghuForm,l=p.level-b.streetLevel;
  Object.assign(p,{stadium:b.stadium,jinghuParking:park,streetLevel:b.streetLevel,programLabel:rec.theme,
    directoryLabels:b.floors.map(f=>f.label),surfaceY:b.stadium&&l===3?.018:.012,
    ceilY:p.floorY+rec.height-.24,lanes:new Uint8Array(p.w*p.h),reservedContacts:[],
    fittings:[],posts:[],_featureRooms:[]});
  if(l===JinghuSite.link.level)p.adjoining=park?JinghuSite.stadium:JinghuSite.garage;
  // 训练馆与停车楼二层共用上方的跨路厚板，灯箱和吊杆以真实板底为准。
  if(l+1===JinghuSite.link.level)p.ceilY=b.floors[p.level+1].y+.012-JinghuSite.link.deck;
  p.hours=park?[0,1440]:l===1?[360,1320]:l<0?[480,1200]:[480,1290];
  p.shopDevices=[];
  openRoom(p,b);
  const last=p.storeys-1;
  Object.assign(p.stairs,{first:0,last,rise:p.level===last?p.floorY-b.floors[p.level-1].y:rec.height,
    downRise:p.level?b.floors[p.level-1].height:undefined});
  if(p.program==='pitch'){
    p.ceiling=false;
    p.stairs.headroom=F.coreHeight;
    p.stepLimit=.24;
  }
  if(!park&&!l){
    const {x,z0,z1}=F.busDoor;
    p.exit=RoomLayout.roomPoint(p,605-p.x0,455-p.y0,{side:'S'});
    p.sideExit=RoomLayout.roomPoint(p,x-1-p.x0,z0-p.y0,{side:'E',h:z1-z0});
  }
  if(b.stadium){
    // 只在真正能登梯的层登记导航连线。中间层保留楼板洞口和围栏。
    const flights=F.expressFlights.concat(F.gates,F.teamFlights);
    if(p.level===F.expressFlights[0].lower){
      p.entryDeck=b.floors[F.expressFlights[0].upper].y+p.surfaceY;
    }
    const active=flights.filter(g=>p.level===g.lower||p.level===(g.upper??g.lower+1));
    if(active.length)p.galleryFlights=active;
    p.galleryVoids=F.expressFlights.filter(g=>p.level>g.lower&&p.level<=g.upper).map(g=>g.cut(p.level));
  }
  const polygon=l<2?F.lower:l===2?F.outline:F.bowl;
  for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
    const x=p.x0+i,z=p.y0+j;
    const exists=park||JinghuSite.contains(polygon,x+.5,z+.5);
    const wing=l===2&&!park&&x>=640&&x<658&&z>=455&&z<475;
    const reserved=l===2&&!park&&x>=645&&x<649&&z>=435&&z<445;
    const flight=p.galleryFlights?.some(g=>(!g.cut||g.lower===p.level)&&g.inside(x+.5,z+.5,.075))||
      p.galleryVoids?.some(([a,b,c,d])=>x+.5>=a-.075&&x+.5<=c+.075&&z+.5>=b-.075&&z+.5<=d+.075);
    const stand=l===3&&!park&&!F.pitch(x+.5,z+.5);
    if(exists&&!wing)p.lanes[j*p.w+i]=1;
    if(!exists||wing||reserved||stand||flight){
      if(p.grid[j][i]!=='X')p.grid[j][i]='#';
      // 看台以弧形挡板限位，地铁口和停车楼门线允许跨越一个格。
      if(stand||flight||reserved||wing&&z===455&&x>=653&&x<656)p.reservedContacts.push([x,z]);
    }
  }
  const prop=(kind,x,z,w=1,d=1,opts={})=>{
    if(p.stadium&&kind==='bench')opts={sportsBench:true,...opts};
    if(p.stadium&&(kind==='weights'||kind==='treadmill'))opts={sportsGym:true,programFixture:'strength',...opts};
    const o=fitRoom(p,kind,x-p.x0,z-p.y0,w,d,opts);
    if(!o)throw Error(b.name+' '+p.label+' 家具重叠 '+kind+' '+x+','+z);
    return o;
  };
  function zone(label,x,z,w,d){
    p._featureRooms.push({feature:true,kind:'hall',label,x:x-p.x0,y:z-p.y0,w,h:d});
  }
  function post(x,z,ang,title,say,staff=false,walk=0){p.posts.push([x,z,ang,title,say,staff,walk]);}
  function fit(type,x,z,w,d){
    p.fittings.push({type,x,z,w,d});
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
    // 标识与房间门洞坐标一起登记，绝不由后墙固定外推一段距离。
    p.wayfinding=[];
    const sign=(name,x,z,width=3,yaw=0,back)=>p.wayfinding.push({name,x,z,width,yaw,back});
    const across=(x,u,z,type='wall')=>fit(type,(x+u)/2,z,u-x,.18);
    const along=(x,z,v)=>fit('wall',x,(z+v)/2,.18,v-z);
    function bay(name,x,z,w,front,north=false){
      zone(name,x,z,w,front-z+1);
      const entry=(north?z:front)+.5;
      across(x+.4,x+w-.4,(north?front:z)+.5,'back');
      for(const end of [x+.5,x+w-.5]){
        along(end,z+.5,front+.5);
        fit('post',end,entry,.38,.44);
      }
      sign(name,x+w/2,entry+(north?-.28:.28),Math.min(w-1,3.62),north?Math.PI:0);
    }
    function store(name,x,z,front){
      bay(name,x,z,10,front);
      const goods=(team,product)=>({store:name,teamShop:{team:F.squads[team],product}});
      prop('shelf',x+1,z+1,3,1,goods(0,'shirt'));
      prop('shelf',x+6,z+1,3,1,goods(1,'shirt'));
      prop('counter',x+3,front-2,4,1,goods(0,'checkout'));
      for(const i of [1,8])prop('displayCase',x+i,z+4,1,1,
        {showcase:{ix:0,iy:1,name:'运动装备',side:i===1?-1:1}});
      post(x+5,front-2.65,half,'队服店员','蓝色是镜湖队，红色是南港队。',true);
      post(x+2.5,z+2.94,-half,'球迷','今年的队徽是刺绣的。',false,3);
    }
    function seats(x,z,flip=false){
      prop('bench',x,z,3,1,{flip});prop('plantbig',x+3,z);
    }
    function machine(type,x,z,rot=0){
      p.shopDevices.push({type,x:x-p.x0,y:z-p.y0,cx:x-p.x0+.5,cy:z-p.y0+.5,rot});
    }
    // 洗手台和厕位都从侧面进入，走廊上看不到厕位。隔间向内开口。
    function toilets(x,z){
      bay('洗手间',x,z,6,z+7,true);
      across(x+.5,x+3.8,z+.5);
      across(x+.5,x+3.48,z+3.5);
      // 隔间前留出横通道，整格寻路和实际净宽都能到达两个厕位。
      along(x+2.5,z+5.05,z+7.5);
      for(const a of [x+1,x+3])prop('toilet',a,z+6,1,1,{flip:true});
      for(const a of [x+1,x+2])prop('sink',a,z+1);
    }
    if(l<0){
      zone('青训练球馆',598,427,18,24);
      jinghuPracticeLayout(p,prop,fit);
      bay('战术教室',586,428,10,435);
      prop('whiteboard',589,429,4);
      for(const z of [431,433])for(const x of [588,592])prop('bench',x,z,3,1,{flip:true});
      post(590,430.5,half,'青训教练','分组练习先从边路接应开始。',true,2);
      zone('替补休息区',587,444,9,8);
      across(586.5,596.5,452.5,'back');along(586.5,444.5,452.5);
      along(596.5,447.5,452.5);
      // 教室、预备区与两侧场门共用十字通路，西梯出来不必钻过替补席。
      seats(590,445);seats(590,449,true);
      prop('locker',587,448,2);prop('locker',587,449,2,1,{flip:true});
      machine('waterDispenser',588,451,Math.PI);
      machine('fireCabinet',596,431,half);
      p.programFixture='strength';
      prop('locker',587,445,2);prop('sink',589,451);prop('bin',594,451);
      bay('器材借还',618,425,9,434);
      prop('locker',619,426,3);prop('locker',623,426,3);
      prop('bench',620,429,4);prop('desk',620,432,4);prop('bin',625,432);
      post(623,431.5,half,'器材员','训练结束把背心和球还到这里。',true);
      for(const z of [443,448])for(const x of [620,625])prop('weights',x,z,2);
      zone('青训理疗',620,436,10,5);
      across(621.5,629.5,436.5,'back');along(629.5,436.5,440.5);
      prop('bed',622,437,2,2);prop('bed',625,437,2,2);
      prop('cabinet',628,437);prop('sink',628,439);
      sign('青训理疗',625,440,3.2);
      zone('力量热身区',618,442,11,10);
      for(const x of [617,623])seats(x,453,true);
      for(const x of [620,625])prop('bench',x,445,2,1,{sportsBench:'locker'});
      machine('waterDispenser',625,430,-half);
      sign('替补休息区',591,443,3,Math.PI);
      zone('青训器材库',601,424,13,3);
      for(const x of [602,607,612])prop('locker',x,424,3);
      post(610.7,425.85,-half,'助理教练','背心按颜色分好再发。',true);
      post(605,436.5,0,'青训队员','脚背压住球。',false,3);
      post(605,444,Math.PI,'青训队员','再来一组折返。',false,4);
      post(619,440,Math.PI,'助教','上场前先热身。',true);
      sign('练球馆     01   ↑',593,439.5,3.25,-half,'楼梯    客梯  ↑');
      sign('力量热身区',623,442,3,Math.PI);
    }else if(!l){
      // 从三道南门能直接看见问询岛。两座直达梯分居左右，东西门之间保持贯通。
      zone('南门票厅',598,444,15,11);
      for(const [x,name,job,text] of [[592,'现场票务','售票员','左边的直达梯上楼，A 区向北，D 区向南。'],
        [615,'行李寄存','寄存员','散场后凭手牌领回行李。']]){
        const west=x<605;
        prop('reception',x,450,4,1,{service:name});
        prop(west?'cabinet':'locker',x,447,4);
        if(!west)prop('locker',x,446,4,1,{flip:true});
        post(x+2,449.25,half,job,text,true);
        sign(name,x+2,451.14,3.2,0,'南门  ↑');
        post(x+1,452.44,-half,'观众','朋友已经上楼了。',false,1.6);
      }
      p.programFixture='broadcast';
      prop('reception',603,442,5,1,{programFixture:p.programFixture});
      sign('综合服务   /   广播',605.5,443.22,4.14,0,'南门出口   ↑');
      post(605.5,441.24,half,'值班调度','广播寻人请在这里登记。两边的楼梯直达看台环廊。',true);
      // 票厅西侧是导览和商品，东侧集中寄存、等候、会员业务。
      store('球队商店',587,427,435);
      zone('队史长廊',599,425,19,10);
      for(const [x,z] of [[600,425],[605,425],[610,424],[615,424]]){
        prop('displayCase',x,z+1,3,1,{honours:true});
        prop('bench',x,z+5,3,1,{flip:true});
      }
      for(const x of [599,614])prop('plantbig',x,433);
      sign('镜湖队史展',607.5,433.5,3.8);
      post(600,428.5,-half,'球迷','那件十号球衣是我爸小时候看的。',false,10);
      bay('会员与失物招领',619,423,8,433);
      prop('cabinet',620,424,3);prop('locker',624,424,2);
      prop('desk',621,427,3);prop('reception',621,431,4);
      post(623,430.3,half,'会员专员','补卡请带证件。',true);
      zone('参观集合',585,437,7,5);
      prop('desk',586,439,3,1,{service:'球场参观'});
      post(587.5,438.42,half,'球场导览员','西侧客梯上四楼，沿金色地线到球门后。',true);
      sign('球场参观  ·  报到',587.5,440.46,3.6);
      seats(591,439);
      const {x:teamX,z:teamZ}=F.squadDoor;
      zone('球队报到',587,442,5,12);
      along(teamX-2,442.5,teamZ+.05);along(teamX+2,442.5,teamZ+.31);
      across(teamX-2,teamX+2,442.5,'back');
      sign('球员  ·  赛务   ↑',teamX,452.52,2.85,0,'球队出口  ↑');
      post(588.11,452.91,0,'球队安保','这里是球队专梯。观众请从东面的南门进入。',true);
      zone('团体取票',592,441,6,6);
      prop('reception',592,443,4,1,{service:'现场票务'});
      post(594,442.24,half,'团体票务员','团体票凭预约码领取。',true);
      sign('团体取票',594,444.08,3);
      zone('东门等候区',621,441,9,9);
      for(const x of [621,626]){
        seats(x,443);seats(x,447,true);
        prop('table',x+1,445,2);
      }
      toilets(624,450);
      machine('vendingIndoor',620,450,Math.PI);
      machine('powerBank',622,450,Math.PI);
      machine('newsRack',597,431,half);
      machine('fireCabinet',618,427,-half);
      sign('东门等候区',625.5,442,2.98,Math.PI);
      post(621.5,441.2,0,'球迷','我在公交口等你。',false,4);
      prop('bin',629,441);prop('bin',587,436);
      for(const x of [593,617])prop('plantbig',x,453);
    }else if(l===1){
      // 环形热身动线绕过挑空井。折返跑道的起终线外保留减速区。
      p.runningDeck=[607,438.2];
      p.programFixture='strength';
      zone('临窗有氧区',586,426,26,9);
      for(let i=0;i<8;i++){
        const x=587+i*3,z=429-Math.floor(i/3);
        prop('treadmill',x,z,1,2);
        if(!(i%2))prop('bench',x,z+4,2,1,{flip:true});
      }
      sign('有氧训练',597,433.88,3.6);
      bay('运动康复',613,423,14,434);
      for(const x of [615,620]){prop('bed',x,425,2,2);prop('cabinet',x,428,2);}
      along(618.5,423.5,428.4);along(623.5,423.5,428.4);
      for(const x of [615,620])prop('chair',x+2,426);
      machine('waterDispenser',625,431,-half);
      machine('powerBank',612,431,-half);
      machine('vendingIndoor',612,433,-half);
      prop('sink',625,425);prop('desk',617,432,4);prop('chair',618,431);
      post(620.5,431.4,half,'康复师','受伤后先来这里评估。',true);
      zone('折返跑道',587,436,40,4);
      post(590,437.5,0,'体能教练','膝盖放松，保持步频。',true,12);
      post(611,439.37,0,'跑者','再跑两趟。',false,13);
      zone('自由力量',586,442,12,10);
      for(const z of [443,448])for(const x of [586,591,595])prop('weights',x,z,2);
      for(const x of [586,591,595])prop('bench',x,445,2,1,{sportsBench:'locker'});
      for(const x of [587,593,614,619])seats(x,452,true);
      for(const x of [595,599,603])prop('locker',x,425,3);
      post(596.5,446.65,Math.PI,'力量教练','还剩两组，先放下小重量的。',true,-6);
      sign('自由力量',592,441.69,3.2,Math.PI);
      zone('体测与补给',603,444,5,8);
      prop('desk',604,446,3);prop('locker',604,449,3,1,{flip:true});
      post(605.5,445.34,-half,'体测员','先测静息心率，再去热身。',true);
      machine('waterDispenser',604,448,half);
      sign('运动体测',605.5,443.9,2.74,Math.PI);
      zone('团体拉伸',613,443,11,8);
      for(const z of [444,447,450])for(const x of [614,618,622])prop('rug',x,z,2,1,{solid:false,color:0x317977});
      bay('训练更衣',625,443,6,452,true);
      prop('locker',626,451,4,1,{flip:true});
      prop('bench',627,448,2,1,{sportsBench:'locker'});
      prop('sink',626,445);along(628.5,445.5,446.5);
      post(613.8,446.6,0,'团课教练','肩膀放松，左右换边。',true,9);
      sign('团体拉伸',619,442,3.2,Math.PI);
      // 球队专梯穿过训练层，两侧及端头全高封闭，健身区没有通往楼梯的开口。
      const [a,t,c,d]=F.squadFlight.cut(p.level);
      for(const x of [a,c])along(x,t,d);
      for(const z of [t,d])across(a,c,z);
    }else{
      // 两室与专梯由贯通的内廊相连，外圈全高围合。裁判室与队医室都向内廊开门。
      p.teamRooms=[];
      for(const team of [0,1]){
        const g=F.teamFlights[team],s=team?1:-1,x=587,z=team?450:430;
        const name=team?'客队更衣室':'主队更衣室',front=team?450.5:438.5,back=team?459.34:430.5;
        const [a,b]=g.entry,mouth=b+s*.275;
        const near=b-s*.75,far=b+s*1.3,lo=Math.min(near,far),hi=Math.max(near,far);
        const endWall=a-g.rail-.28;
        zone(name,x,z,10,team?10:9);
        const door=[595.05,front];
        const approach=[F.squadFlight.door,[F.squadDoor.x,440.81],[door[0],440.81],door];
        const tunnel=[door,[594.68,mouth],[588.5,mouth],[a,mouth],g.entry];
        p.teamRooms.push({name,team,x,z,front,door,exit:g.entry,approach,tunnel});
        across(x+.5,x+9.5,back,'back');
        across(x+.5,593.91,front);across(596.19,596.5,front);
        along(596.5,Math.min(front,back),Math.max(front,back));
        // 折墙遮住换装区，门外是球队内廊，队员由另一端直接登场。
        along(593.5,Math.min(front,front+3.64*s),Math.max(front,front+3.64*s));
        along(x+.5,Math.min(front,back),lo);along(x+.5,hi,Math.max(front,back));
        across(endWall,x+.5,far);across(a+g.rail,x+.5,near);
        along(endWall,lo-.04,hi+.04);
        prop('locker',588,team?458:431,5,1,{teamRack:F.squads[team],flip:!!team});
        prop('locker',588,team?451:437,4,1,{teamRack:F.squads[team],flip:!team});
        prop('bench',589,team?453:435,3,1,{sportsBench:'locker'});
        prop('sink',595,team?458:431);
        post(591,team?455.3:434.27,-s*half,'队务','队服按号码放好了，球员从内侧登场。',true);
        sign(name,door[0],front-s*.24,2.43,team?Math.PI:0,'球队出口');
        machine('waterDispenser',595,team?455:433,-half);
        sign(team?'客队登场':'主队登场',x+.77,mouth,2.22,half);
      }
      zone('观众环廊',598,438,34,5);zone('东厅',634,435,18,19);
      for(const x of [587.5,596.5])along(x,438.5,450.5);
      for(const z of [442.5,445.5,448.5])across(591.5,594.5,z);
      along(591.5,442.5,448.5);
      for(const z of [442.5,445.5]){
        along(594.5,z,z+.48);along(594.5,z+2.52,z+3);
      }
      zone('裁判室',591,442,4,3);
      prop('desk',592,443,2);
      post(592.84,444.61,-half,'记录员','名单确认完就送去技术台。',true);
      sign('裁判室',594.64,444,1.82,half);
      zone('队医室',591,445,4,4);
      prop('bed',592,446,2,2);
      sign('队医室',594.64,447,1.82,half);
      sign('← 主队    客队 →',592.43,440.81,3.48,-half,'球队专梯  ↑');
      // 两组双面服务岛夹出中央集散口。北廊看菜单，南廊取餐，东西两端始终连通。
      for(const [x,name] of [[601,'饮品站'],[615,'比赛日餐吧']]){
        bay(name,x,431,12,437);
        prop('fridge',x+1,432,2);prop('freezer',x+8,432,2);
        prop('counter',x+4,435,4,1,{store:name});
        post(x+6,434.36,half,'餐饮店员','中场前来取餐，背面的北廊也通看台。',true);
        prop('bin',x+10,436);
      }
      // 北窗的纪念品展台与南窗休息座都退到环道之外。
      zone('球迷留影',602,424,14,4);
      for(const x of [602,607,612])prop('displayCase',x,425,3,1,{honours:true});
      post(606.24,427.3,-half,'主场球迷','这座杯是我们第一次夺冠拿到的。',false,5);
      zone('球迷餐座',614,443,10,9);
      for(const x of [614,620]){
        for(const z of [443,449]){
          prop('bench',x,z,3);prop('table',x,z+1,3);
          prop('bench',x,z+2,3,1,{flip:true});
        }
      }
      toilets(624,444);
      zone('家庭服务',603,444,5,8);
      prop('reception',604,447,3);
      prop('locker',604,449,3,1,{flip:true});
      post(605.5,446.31,half,'亲子服务员','走散的小朋友可以在这里等家长。',true);
      sign('家庭服务',605.5,445,2.92,Math.PI);
      for(const x of [604,610,616])seats(x,457,true);
      machine('waterDispenser',628,434,half);
      machine('vendingIndoor',628,436,half);
      machine('powerBank',628,453,half);
      machine('newsRack',633,433,half);
      // 东厅先分地铁和停车楼，检票分南北两组，不占据换乘通道。
      bay('急救站',637,425,8,430);
      prop('bed',638,426,2,2);prop('cabinet',641,426,2);
      prop('desk',641,429,2);
      post(642,428.4,half,'急救员','扭伤先别下楼，来这边休息。',true);
      for(const z of [433,445]){
        prop('reception',635,z,4,1,{service:'现场票务'});
        sign(z===433?'A  B   北看台':'C  D   南看台',637,z+1.1,3.68);
        post(637,z-.68,half,'验票员','沿地面色带去对应看台，停车楼在南边。',true);
      }
      seats(639,448);seats(644,433);seats(650,442);seats(651,447,true);
      zone('赛事服务',634,450,7,5);
      prop('reception',635,453,5);sign('赛事服务',637.5,451.9,3.5,Math.PI);
      post(637,452.3,half,'赛事专员','A、B 在北面，C、D 在南面。',true);
      post(642,439,Math.PI,'主场球迷','散场还坐镜湖站回去。',false,-5);
      post(649,452,Math.PI,'客队球迷','队友的车停在三楼。',false,-4);
    }
  }else{
    zone('比赛场地',588,442-F.halfWidth,43,2*F.halfWidth);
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
      device('bench'+end,'bench',9.93*s,F.benchZ,.62);
    }
    device('score','tv',-28.85,-.76,.88);
  }
  // 互动设备使用全城统一的台面、库存、冷却和清洁流程。
  p.kit=rec.theme;
  const devices=park?[
    [['scan',644,461],['air',655,467]], [['air',644,461]], [['scan',649,461]], [['fan',648,464],['test',648,470]]
  ]:[
    [['sport',592,435],['pulse',618,446],['air',623,448]],
    [['ticket',596,450],['receipt',614,450],['checkin',620,431]],
    [['pulse',623,432],['sport',597,448],['air',623,441]],
    [['grind',603,435],['shave',609,435],['grill',617,435],['receipt',623,435]], []
  ];
  p.activities=devices[p.level].map(([theme,x,z])=>({type:'activity',theme,x:x-p.x0,y:z-p.y0,
    w:1,cx:x-p.x0+.5,cy:z-p.y0+.5,rot:0}));
  finishPlan(p);
}
function jinghuStructure(b){
  const floors=b.floors.map((_,l)=>{
    const p=FloorPlans.generate(b,l);
    return floorLayout(p,(i,j)=>{
      const x=p.x0+i+.5,z=p.y0+j+.5;
      return p.lanes[j*p.w+i]&&!p.galleryVoids.some(([a,b,c,d])=>x>=a&&x<=c&&z>=b&&z<=d)&&
        !p.galleryFlights?.some(g=>!g.cut&&g.lower<l&&g.inside(x,z));
    });
  });
  return {floors,bays:cornerBays({x0:579,z0:420,x1:660,z1:477})};
}
if(typeof module!=='undefined')module.exports=jinghuLayout;

// B1 训练场。整米格只为布置、寻路占位，实走和损毁以各网段、球架和训练器材为准。
function jinghuPracticeLayout(p,prop,fit){
  const court=p.practiceCourt={x:607,z:439,w:13.4,d:19,clearW:17.5,clearD:24,gateZ:439.5};
  const {x,z,gateZ}=court;
  function piece(kind,practice,i,j,w,d,extra){
    prop(kind,i,j,w,d,{fixture:true,bypassTile:true,practice,...extra});
    for(let a=i;a<i+w;a++)for(let b=j;b<j+d;b++)p.reservedContacts.push([a,b]);
  }
  for(const side of [-1,1]){
    piece('net','goal',x-2,z+(side<0?-11:9),4,2,{side});
    piece('net','end',x-9,z+(side<0?-12:11),18,1,{side});
    for(const [from,to] of [[z-12,gateZ-1.5],[gateZ+1.5,z+12]]){
      // 端线各占一排，边网仍延伸至两角，门内三格完整留空。
      const a=Math.max(from,z-11),b=Math.min(to,z+11);
      piece('net','side',x+(side<0?-9:8),a,1,b-a,{side,from,to});
    }
  }
  for(let i=0;i<6;i++){
    const u=x+3.17+.474*(i%2),v=z-6.482+i*1.444;
    piece('cone','cone',Math.floor(u),Math.floor(v),1,1,{u,v});
  }
  piece('ball','balls',x-8,z-6,1,2,{});
}
