// 岗位和访客使用楼层本身的排班、避让与离岗流程。坐席跟随图纸上的真实椅面。
function tvTowerPeople(plan,place,seatGuest){
  const {cx,cz}=TVTowerPlan,{level,stageCenter}=plan,half=Math.PI/2;
  // 梯口预览沿用下层玩家的平面坐标，只在玩家真正所在楼层避让。
  const here=CITYGAME.current()?.plan===plan;
  const point=(x,z)=>({x:(cx+x)*TILE,y:(cz+z)*TILE});
  const night=m=>m<480?[0,480]:[1260,1440];
  // 交班在入口内侧或梯厅两端进行，不把井道、门线与任务台前当成等候区。
  const gate=level?point(-2.35,4.15):point(7.82,-.53);
  // 取门外半身宽的范围和本层绝对标高，镜头刚刚扫过时也暂缓交接。
  const gx=gate.x/TILE,gz=gate.y/TILE,base=plan.floorY;
  const bounds={x0:gx-.38,x1:gx+.38,z0:gz-.38,z1:gz+.38,top:2};
  gate.shiftVisible=()=>SpawnView.visible(bounds,base);
  function clear(x,z){
    const X=cx+x,Z=cz+z;
    if(!TVTowerPlan.contains(level,X,Z,.4)||plan.loss?.gap(Math.floor(X),Math.floor(Z)))return false;
    if(Math.abs(x)<3.36&&z>-3.3&&z<4.92||!level&&x>7.15&&Math.abs(z+.53)<1.72)return false;
    if(stageCenter&&(
      Math.abs(X-stageCenter.x)<1.43&&Math.abs(Z-stageCenter.z-.45)<1.65||
      Math.abs(X-stageCenter.subX)<1.21&&Math.abs(Z-stageCenter.subZ)<1.62))return false;
    if(plan.activities.some(d=>Math.hypot(X-plan.x0-d.cx,Z-plan.y0-d.cy)<.94))return false;
    return true;
  }
  function post(x,z,ang,kind,title,text,hours=plan.hours,role=kind){
    if(!clear(x,z)||here&&Math.hypot(rat.x/TILE-cx-x,rat.y/TILE-cz-z)<.9)return;
    const n=place(cx+x-plan.x0,cz+z-plan.y0,ang,kind,title,text,role,0,true);
    if(!n)return;
    n.dutyHours=hours;n.shiftDoor=gate;
    if(n.floorRole&&(kind==='staff'||kind==='commuter')){
      Object.assign(n.look,{shirt:role==='host'?'#146765':kind==='staff'?'#2c5964':'#55718f',
        accent:'#f6c478',hat:null,hatKind:null,phone:false});
      if(level===4){
        // 茶艺师和收银员留在水吧内，迎宾与巡桌服务员穿同色制服。
        const top=role==='host'?'uniform':'apron';
        Object.assign(n.look,{top,topLabel:TOP_TYPES[top].label,apron:top==='apron',
          shirt:top==='apron'?'#f0d9af':'#166d66',pants:'#263e47'});
      }
      n.look.sig=npcLookKey(n.look);
    }
    return n;
  }
  // 无固定去处的来客走通用的目的地选择、交谈和避让流程。
  function visit(x,z,ang,kind,title,hours,stops){
    const n=post(x,z,ang,kind,title,null,hours);
    if(!n)return;
    if(stops)walk(n,stops);
    if(!n.post?.points)n.post=null;
  }
  // 走到折点后按停留点的朝向拍照、看屏或问候。回程原路折返，不穿核心筒抄近路。
  function walk(n,stops,homeAction=n?.kind==='tourist'?'photo':'survey'){
    if(!n)return;
    const home={x:n.x,y:n.y,ang:n.ang,wait:4+n.seed%4,action:homeAction};
    const points=[home];
    for(const [x,z,wait=0,ang=0,action='survey'] of stops){
      const p=point(x,z);
      if(!clear(x,z)||CONTACT3.blocked(p.x,p.y,11,0,1.65))break;
      points.push({...p,ang,action,wait});
    }
    if(points.length<2)return;
    for(let i=points.length-2;i>0;i--)points.push({...points[i],wait:0});
    Object.assign(n.post,{type:'stroll',points,index:1,pace:34+n.seed%11});
  }
  function sit(key,kind,title,text,hours,task='rest'){
    const {slot,x,z,ang,dx,dz}=plan.towerSeats[key],obj=plan.slots[slot],table=plan.slots[obj?.tableSlot];
    if(!clear(x-cx,z-cz)||here&&Math.hypot(rat.x/TILE-x,rat.y/TILE-z)<.86||
      G.npcs.some(n=>Math.hypot(n.x/TILE-x,n.y/TILE-z)<.85))return;
    const n=post(x+dx-cx,z+dz-cz,ang,kind,title,text,hours);
    if(!n)return;
    // 家具和座位归属都指向本层实例。损坏后访客改为自由活动，职员在工位边站立。
    if(!obj||npcObjGone(obj)||obj.thrown||npcObjGone(table)){
      if(!n.floorRole)n.post=null;
      return;
    }
    if(!n.floorRole){
      n.look.hand='left';n.look.takeaway=false;
      if(n.look.prop==='umbrella')n.look.prop='none';
    }
    seatGuest(n,{obj,wreckKey:obj.wreckKey,x:x*TILE,y:z*TILE,sip:task==='tea'});
    if(table)n.post.table=table;
    if(task==='edit'||task==='broadcast'){
      n.post.seat.publicSeat=false;
      n.post.task=task;
      if(task==='broadcast')n.post.channel=key==='anchor'?0:1;
      else{
        // 以实际面板上沿和键盘前缘为准。腕心比按键高约三厘米，指尖落在键帽上。
        const mixer=key==='vision'||key==='sound';
        const [keyY,keyReach]=mixer?[1.073,.535]:level===2?[.944,.594]:
          key==='booth'?[.848,.545]:[.856,.534];
        Object.assign(n.post.seat,{keyY,keyReach});
      }
      n.look.phone=false;
      n.look.shirt=key==='anchor'?'#c34330':key==='reporter'?'#14374d':n.look.shirt;
      n.look.sig=npcLookKey(n.look);
    }else if(task==='tea'){
      // 与餐厅共用的坐席动作按朝向正负交替。同桌使用同一相位，避免两人一起听。
      n.post.ang=Math.atan2(Math.sin(ang),Math.cos(ang));
      n.post.clock=obj.tableSlot%11;
      // 茶点沿用可掉落和顺走的食物。入座收好容易穿过椅背或桌面的手袋、雨伞和相机。
      n.carry=['rice','banana','rainbow','cheese'][n.seed%4];
      const colours=key.endsWith('in')?['#457b60','#497399','#92516e']:['#a55939','#bd8742','#656b87'];
      Object.assign(n.look,{shirt:colours[n.seed%colours.length],prop:'none',bag:false,hasUmb:false,mask:false,cupStyle:'tea'});
      n.look.sig=npcLookKey(n.look);
    }
  }
  if(!level){
    const host=post(6.32,-1.99,-.07,'staff','迎宾员','欢迎来中央电视塔。进门左转，绕到南侧就能搭电梯。',plan.hours,'host');
    if(host)host.storyGuide='tower';
    // 接团时走到门外的人行道等车，再沿原路带队入场。门内外始终是同一个人。
    const guide=post(6.64,3.24,-half,'staff','带队讲解员','13 路下车就是东门。观景团跟我来。',[525,1230],'host');
    if(guide){
      const front={...point(8.19,-.5),wait:0};
      const wait={...point(6.64,3.24),wait:8,ang:Math.PI,action:'survey'};
      const stop={...point(10.33,-.5),wait:3,ang:-half,action:'greet',entryDoorId:plan.buildingId};
      Object.assign(guide.post,{type:'stroll',index:1,pace:44,
        points:[wait,front,stop,{...front,entryDoorId:plan.buildingId}]});
    }
    post(1.52,-3.51,-1.2,'staff','接待员','四楼看沙盘，五楼喝茶，六楼是露天观景台。',[455,1330],'host');
    visit(6.72,1.11,Math.PI,'tourist','观光客',[480,1260],
      [[4.3,1.13],[4.3,5.23],[-1.53,5.23,7,-half,'phoneCheck']]);
    visit(-5.58,1.79,Math.PI,'tourist','摄影爱好者',[503,1217],
      [[-5.59,-.24,5,Math.PI,'photo'],[-5.56,-2.13,4,Math.PI,'browse']]);
    visit(-1.03,-6.37,1.12,'shopper','访客',[528,1102]);
    sit('bench0','elder','老观众',null,[519,875]);
    sit('bench1','commuter','等候的记者',null,[848,1240]);
    walk(post(5.48,3.14,-half,'guard','夜班保安','夜间只留演播值班。',night),
      [[4.48,1.68],[4.48,-1.41,6,0],[5.23,-2.01,3,0]]);
    return;
  }
  if(level===1){
    sit('vision','staff','导播','准备切二号机，倒数三秒。',[0,1440],'edit');
    sit('sound','staff','录音师','现场声再推一点。',[455,1340],'edit');
    sit('anchor','commuter','新闻主播','下一条是海湾气象。',[438,1355],'broadcast');
    sit('reporter','commuter','主持人','下一条是港口连线。',m=>m<967?[660,815]:[967,1230],'broadcast');
    sit('newsW1','commuter','责任编辑','资料库那段旧画面已经找到了。',[437,1088],'edit');
    sit('newsE2','commuter','记者','这条稿子还差一个采访。',[524,1268],'edit');
    sit('booth','staff','配音员','请把门关好，我正在录旁白。',[511,1198],'edit');
    post(4.97,-8.39,1.92,'staff','摄像师','一号机负责双人全景。',[420,1351],'technician');
    walk(post(4.45,-1.76,0,'staff','场务','录音间在东侧。',[0,1440],'technician'),
      [[4.51,2.97],[5.55,3.82,6,half,'phoneCheck']]);
    return;
  }
  if(level===2){
    // 东北剪辑台负责日间播出，西北台在晚班接手。换班分开使用两个工作席。
    for(const [i,hours] of [[0,[425,1034]],[1,[501,1260]],[2,m=>m<480?[0,480]:[1050,1440]],[3,[470,1080]]])
      sit('edit'+i,'commuter',i===2?'夜班编辑':'剪辑师','这段海面空镜可以用在片尾。',hours,'edit');
    walk(post(-1.44,-7.72,-half,'staff','资料员','节目母带按播出日期归档。',plan.hours,'technician'),
      [[.12,-7.97,4,-half,'browse'],[2.44,-7.98,5,-half,'browse'],
       [2.44,-5.78],[3.45,-4.47,4,.54,'explain']]);
    walk(post(-1.86,7.89,half,'commuter','制片人','晚报播出前还得再核一遍。',[475,1197]),
      [[2.05,7.89,5,half,'phoneCheck']]);
    return;
  }
  if(level===3){
    post(-5.12,.17,Math.PI,'staff','沙盘讲解员','塔尖亮红灯的那座，就是我们现在所在的电视塔。',plan.hours,'host');
    visit(6.45,1.14,.17,'tourist','游客',[540,1254]);
    visit(-.83,-7.57,-half,'tourist','观景客',[540,1187],
      [[1.71,-7.44,5,-half,'photo'],[3.26,-5.57,3,-.82]]);
    visit(4.53,5.24,.86,'tourist','拍照的游客',[540,1291],
      [[3.92,6.64,7,1.04,'photo']]);
    sit('bench1','elder','休憩的游客',null,[540,961]);
    sit('bench0','shopper','观景客',null,[955,1296]);
    return;
  }
  if(level===4){
    const [open,close]=plan.hours;
    const bar=plan.objs.find(o=>o.fixtureName==='bar');
    // 收银机在吧台北端，泡茶设备在南端。两人的操作范围分开，吧台损坏时统一解除值守。
    const cashier=post(-3.9,-1.29,Math.PI,'staff','收银员','茶点在这里结账，续水可以找巡桌的同事。',[636,close]);
    const brewer=post(-3.9,.61,Math.PI,'staff','茶艺师','这壶乌龙再泡半分钟就好。',[open,1165]);
    // 吧台内部净宽仅 81 厘米，整米寻路格的中心不在通道上。进出时先沿中线走到各自的端口。
    for(const [n,end] of [[cashier,-2.83],[brewer,2.83]]){
      if(!n)continue;
      n.post.fixture=bar;
      n.shiftDoor={...gate,index:0,pace:50,points:[point(-3.9,end),gate]};
      // 只在上岗时绕过柜角，吧台内可直行时用通用岗位的途经点跳过端口。
      const entry={...point(-3.9,end),passRadius:3*TILE,wait:0};
      const home={x:n.x,y:n.y,ang:Math.PI,wait:n===cashier?12:8,action:n===cashier?'greet':'browse'};
      const next=n===cashier?{...point(-3.9,-1.68),ang:Math.PI,wait:4,action:'browse'}:
        {...point(-3.9,.22),ang:0,wait:3,action:'browse'};
      Object.assign(n.post,{type:'stroll',points:[entry,home,next],index:0,pace:42});
    }
    // 迎宾从梯厅一侧走到西窗，巡桌服务员沿北侧过道走向东窗。预留内座起身的空间。
    walk(post(-5.2,3.08,.45,'staff','领位员','两位这边请，靠窗能看到海湾。',plan.hours,'host'),
      [[-5.79,2.94,4,half,'explain'],[-5.86,.61,5,0,'browse']],'greet');
    walk(post(3.85,-4.6,-half,'staff','服务员','要续茶吗？我去取壶热水。',[533,1270],'host'),
      [[-2.28,-4.32,3,Math.PI,'greet'],[3.85,-4.6],[4.18,.1],[5.86,-.42,5,-.87,'explain']],'greet');
    // 六组真实茶桌，错开开门、午茶与晚茶的到离时间。关门后与其他店铺一样正常走离。
    const guests=[
      ['36in',open,859,'elder'],['36out',open,868,'shopper'],['137out',532,945,'tourist'],
      ['88in',604,1095,'shopper'],['88out',627,1071,'commuter'],
      ['-17out',716,1243,'tourist'],['-17in',802,1264,'shopper'],
      ['228out',920,1308,'walker'],['228in',965,close,'elder'],['286in',976,close,'shopper']
    ];
    for(const [key,from,to,kind] of guests)sit('tea'+key,kind,'茶客',null,[from,to],'tea');
    return;
  }
  walk(post(6.64,.94,.14,'guard','露台安全员','拍照时请站在栏杆里面。',[518,1272]),
    [[6.57,-1.58],[5.41,-4.06,5,-.63]]);
  visit(-2.06,6.52,1.86,'tourist','观景客',[540,1245],
    [[.42,6.59,5,half,'photo'],[2.22,6.54,4,1.24,'photo']]);
  sit('bench1','elder','观景客',null,[543,986]);
  visit(-6.71,-.82,-3.01,'tourist','摄影师',[540,1182]);
  visit(-3.81,-5.67,-2.15,'walker','游客',[578,1057]);
}
