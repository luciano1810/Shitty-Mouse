// 帆影汇。局部坐标以裙楼西北角为原点，x 向东，z 向海，每格一米。
// 商场、露台和办公层共用同一对井道。店面、通道和玻璃隔墙均从本层平面生成。
const TIDE_MARINA_LAYOUT = (() => {
  'use strict';
  const office={l:8,t:5,r:61,b:33}, avenue=37, levels=3;
  const form=l=>l===3?2:l, setback=l=>l===3?.14:0;
  const inside=(l,x,z,d=0)=>TIDE_MARINA_FORM.inside(form(l),x,z,d+setback(l));
  const inOffice=(l,x,z,d=0)=>TIDE_MARINA_FORM.inside(l,x,z,d);
  const entryWell={x:35,y:0,w:5,h:7};
  const isVoid=(l,x,z)=>l===1&&x>=entryWell.x&&x<entryWell.x+entryWell.w&&z<entryWell.h;
  const hearth={x:43,y:14,w:13,h:11};
  const basin={x:46,y:17,w:7,h:5};
  const themes=[
    ['海湾鲜市','报刊书局','航旅箱包','港口药房','帆影烘焙','潮湾手信','花屿香氛','白帆茶室'],
    ['浪尖运动装备','海岸服饰','远足户外','电光数码','风物书局','船木家居','岛上灯饰','儿童天地','海风香氛','跑步工坊','生活杂货'],
    ['码头面馆','早茶铺','渔市小厨','海湾冰室','港式烧味','白帆酒家','船坞披萨','望海餐厅']
  ];
  const palette=[0x224f50,0x8f4331,0x25445d,0x886336,0x4f5b40,0x6f3744];
  const metal=0x2e4049;
  const shopBays=l=>l===2?[
    [[0,11],[12,21],[47,57],[58,75]],
    [[0,16],[17,33],[42,57],[58,75]]
  ]:[
    [[0,11],[12,21],[42,52],[53,63],[64,75]],
    l?[[0,11],[12,21],[22,33],[42,52],[53,63],[64,75]]:[[0,11],[12,21],[22,33]]
  ];

  function layout(p,b){
    const {roomPoint:point,fitRoom:fit,entranceInfo,finishPlan}=RoomLayout;
    const {w,h,level:l}=p, mall=l<levels;
    p.marina=true;
    p.storey=b.floorHeight;
    p.ceilY=p.floorY+p.storey-.23;
    p.programLabel=b.floors[l].theme||p.programLabel;
    p.meta={thinWalls:true,marina:true,seed:p.seed};
    p.lanes=new Uint8Array(w*h);
    p._corridor={y0:13,y1:17,walkY:14,walkY2:15};
    p._featureRooms=[];
    p.finishes=[];
    p.entrances=[];
    p.partitions=[];
    p.directory=[];
    p.gates=[];
    p.grid=Array.from({length:h},(_,z)=>Array.from({length:w},(_,x)=>{
      if(!inside(l,x+.5,z+.5,.18)||isVoid(l,x,z))return '#';
      // 沿弧形玻璃留净空，避免通用室内售货机算法把曲线误判成一面平墙。
      if(!inside(l,x+.5,z+.5,1.4))p.lanes[z*w+x]=1;
      if(mall)return ',';
      if(!inOffice(l,x+.5,z+.5)){
        p.lanes[z*w+x]=1;
        return 'c';
      }
      if(l===3&&!inOffice(l,x+.5,z+.5,1))return '#';
      return 'r';
    }));
    const e=p.entrance=entranceInfo(p,b);
    e.insideX=avenue;e.insideY=0;
    function lane(x,z,width,depth){
      for(let j=Math.max(0,z);j<Math.min(h,z+depth);j++)
        p.lanes.fill(1,j*w+Math.max(0,x),j*w+Math.min(w,x+width));
    }
    function entrance(side,role){
      const z=side==='N'?0:h-1;
      const {width,inside}=TIDE_MARINA_FORM.gates.find(g=>g.level===l&&g.role===role);
      const door=point(p,avenue,z,{side,role,width,inside:!!inside,w:1,h:1});
      p.entrances.push(door);
      return door;
    }
    if(!l){p.exit=entrance('N','main');p.sideExit=entrance('S','pier');}
    if(l===2)p.exit=entrance('N','bridge');
    function zone(label,x,y,w,h,finish,kind='marina'){
      const r={label,name:label,x,y,w,h,kind,feature:true,finish};
      p._featureRooms.push(r);
      return r;
    }
    function put(kind,x,z,width=1,depth=1,attrs={}){
      // 大开间端部随船首的弧度退让，家具不得从弧墙或露台栏杆伸出去。
      const onDeck=l===3&&!inOffice(l,x+width*.5,z+depth*.5);
      for(const u of [x+.06,x+width-.06])for(const v of [z+.06,z+depth-.06]){
        if(!inside(l,u,v,.11)||(!mall&&!onDeck&&!inOffice(l,u,v,l===3?.98:.11)))return null;
      }
      const o=fit(p,kind,x,z,width,depth,{front:1,...attrs});
      if(!o)throw Error('帆影汇 F'+(l+1)+' '+kind+' 占位冲突 '+[x,z,width,depth]);
      return o;
    }
    for(const k of ['elevator','stairs']){
      const q=b.core[k];
      p[k]={...q,front:'S',name:k.toUpperCase(),rise:p.storey};
      put(k,q.gx,q.gy,q.w,q.h,{core:true});
      lane(q.gx-1,q.gy+q.h,q.w+2,3);
    }
    // 空缺区只登记一扇门。整段玻璃在物理层仍按一米分格，可单独击碎。
    function wall(x,z,n,vertical,material='stone',openings=[]){
      const line={x,z,n,vertical,material,openings};
      p.partitions.push(line);
      for(let i=0;i<n;i++){
        if(openings.some(([start,count])=>i>=start&&i<start+count))continue;
        const gx=x+(vertical?0:i),gy=z+(vertical?i:0);
        if(p.grid[gy][gx]==='X')throw Error('帆影汇 隔墙与家具相交 '+[l,gx,gy]);
        p.grid[gy][gx]='#';
      }
      for(const [start,count] of openings){
        const gx=x+(vertical?0:start),gy=z+(vertical?start:0);
        const d=point(p,gx,gy,{w:vertical?1:count,h:vertical?count:1,axis:vertical?'z':'x'});
        p.doors.push(d);
        lane(gx-(vertical?1:0),gy-(vertical?0:1),d.w+(vertical?2:0),d.h+(vertical?0:2));
      }
    }
    const plaque=(x,z,nx,nz,title,sub,color=metal,width=3.6,y=2.47)=>
      p.directory.push({x,z,nx,nz,title,sub,color,width,y});
    const tools={p,l,put,zone,lane,wall,plaque,point};
    if(mall)retail(tools);else workplace(tools);
    if(l===0)ferryHall(tools);
    if(l===2)stationHall(tools);
    // 每层只登记前十八个可搜寻容器。各店首件商品优先，其次是候船厅三组寄存柜。
    const priority=o=>o.store?2:o.ferryLocker?1:0;
    p.objs.sort((a,b)=>priority(b)-priority(a));
    finishPlan(p);
  }

  function retail({p,l,put,zone,lane,wall,plaque}){
    const food=l===2;
    lane(34,0,7,p.h);
    lane(0,10,p.w,3);lane(0,26,p.w,3);
    lane(19,13,16,4);lane(40,13,20,13);
    const a=p.atrium={...hearth,levels,stores:[]};
    if(l){
      for(let z=a.y;z<a.y+a.h;z++)p.grid[z].fill('#',a.x,a.x+a.w);
    }else put('fountain',basin.x,basin.y,basin.w,basin.h,{fixture:true});
    p.shops=themes[l].slice();
    const bays=shopBays(l);
    // 北、南各一条内街。商铺入口对着环廊，端部玻璃通向海景。
    let index=0;
    for(const [side,units] of bays.entries()){
      const face=side?-1:1,front=side?29:9;
      const dividers=new Set();
      for(const [left,right] of units){
        if(left>0)dividers.add(left-1);
        if(right<p.w)dividers.add(right);
      }
      for(const x of dividers)wall(x,side?29:0,10,true);
      for(const [left,right] of units){
        const n=index++,name=p.shops[n],width=right-left;
        const cx=Math.floor((left+right-1)/2),door=width>=14?5:3;
        const ink=palette[(n+l*2)%palette.length];
        wall(left,front,width,false,'shop',[[cx-left-(door>>1),door]]);
        zone(name,left,side?30:0,width,9,food?(n%2?'.':','):n%3===2?'r':'.');
        p.gates.push({left,right,front,cx,door,face,ink});
        plaque(cx+.5,front+.5+face*.304,0,face,name,
          (l+1)+'F   /   '+String(n+1).padStart(2,'0')+'     '+(food?'DINING':'SHOP'),ink,Math.min(width-.65,door+1.35));
        const merch=(kind,x,row,w=1,d=1,extra={})=>put(kind,x,
          front-face*row-(face>0?d-1:0),w,d,{flip:face<0,front:face,...extra});
        const goods=food?['hoststand','counter','minibar','hoststand']:
          l?['weights','counter','locker','counter','shelf','counter','shelf','counter','minibar','locker','shelf']:
            ['freezer','shelf','luggage','counter','counter','shelf','planter','minibar'];
        const anchor=goods[n%goods.length];
        const ax=left?left+1:food&&side?2:3,az=front-face*4;
        const stock=merch(anchor,ax,4,anchor==='planter'?1:2,1,{store:name});
        if(stock)a.stores.push({name,x:ax,y:az,ix:0,iy:face,span:Math.floor(width/2),kind:anchor});
        if(food){
          // 门边迎宾，邻窗布厨房和取餐柜，餐桌之间保留双向通道。
          merch('planter',left+1,1);
          merch('diningtable',right-3,2,2,2);
          merch('diningtable',right-3,5,2,2);
          if(width>=14){
            merch('diningtable',left+4,3,2,2);
            merch('diningtable',right-7,5,2,2);
          }
          merch('sink',left+1,8);merch('stove',left+2,8);
          merch('counter',left+3,8,2);
          merch(n%2?'freezer':'fridge',left+5,8);
          merch('planter',right-2,8);
          // 东端弧窗前留一整格绕到餐桌背面。
          merch('hoststand',right===p.w?right-5:right-2,1);
        }else{
          for(const side of [-1,1])merch('cabinet',side<0?left+1:right-2,1,1,1,
            {showcase:{name,ix:0,iy:face,side}});
          const sports=l===1&&(n===0||n===2||n===9);
          const books=name.includes('书局');
          merch(sports?'treadmill':books?'bookshelf':n%3?'shelf':'counter2',right-3,4,2,sports?2:1);
          merch(sports?'locker':books?'bookshelf':n%2?'cabinet':'shelf',left+1,7,2);
          merch(n%3===0?'planter':books?'armchair':'counter',right-3,7,2);
          if(width>9)merch(sports?'bench':books?'bookshelf':n%2?'sideboard':'boxes',cx,8,2);
        }
      }
    }
    // 洗手间的入口向东，不借道楼梯或电梯，隔间口朝南。
    wall(33,0,8,true,'stone',[[3,3]]);
    wall(22,7,11,false);
    for(const x of [24,27,30])wall(x,0,3,true);
    for(const x of [23,26,29,31])put('toilet',x,1);
    for(const x of [23,26,29])put('sink',x,6,2,1,{flip:true});
    put('bin',32,6);
    zone('洗手间',22,0,11,7,',','bath');
    plaque(33.61,4.5,1,0,'洗手间','RESTROOMS',metal,2.9);
    // 总服务台朝向楼梯和电梯，换乘咨询队列避开南北主轴。
    zone(l===0?'旅客服务':l===1?'家居展厅':'美食广场',17,17,15,8,',');
    put(l===0?'reception':l===1?'counter':'hoststand',22,20,5,1,l?{front:-1}:{front:-1,marinaService:'rail'});
    put('planter',20,20);put('planter',28,20);
    put('bench',22,23,3);put('bench',26,23,3);
    put('planter',17,23);put('planter',31,23);
    put(l===0?'locker':l===1?'sideboard':'minibar',13,18,3);
    put('planter',14,21);
    // 两端留有完整海景，三层各用不同的家具和活动区。
    zone(['旅客休憩区','亲子阅读区','海景茶座'][l],1,13,11,13,l===1?'r':'.');
    zone(['行李等候区','体验工坊','临海餐座'][l],60,13,14,13,food?'.':',');
    for(const x of [2,8,61,69]){
      put('planter',x,14);put('planter',x+2,24);
      if(food){
        put('diningtable',x,16,2,2);put('diningtable',x,21,2,2);
      }else if(!l){
        for(const z of [16,20,22])put('bench',x,z,3,1,{flip:z===20});
      }else{
        put(x<12?'bookshelf':'workstation',x,16,3,1,{front:1});
        put('sofa',x,22,3,1,{flip:true});put('coffee',x+1,20);
      }
    }
    if(l===0){put('luggage',66,20);put('luggage',67,20);}
    if(l===1){put('toybox',5,20);put('armchair',6,17);}
    if(l===2){put('planter',66,19);put('planter',6,19);}
    // 标牌正对来客。向北接轨道站厅，向南经候船厅直达登船口。
    plaque(37.5,11.6,0,-1,l===2?'美食广场　·　观海餐座':l===1?'购物廊　·　亲子阅读':'轮渡候船厅　↑　登船口',
      l?'1F  FERRY    /    LIFTS  ↗':'FERRY   /   BOARDING',0x1a5a58,5.1);
    plaque(37.5,27.4,0,1,l===1?'电梯　↖　轨道站厅':'海湾线　·　机场快线　↑',
      l===1?'3F  R  /  A     1F  FERRY':'R   METRO    /    A   AIRPORT EXPRESS',0x244461,5.1);
    plaque(24.5,18.5,0,-1,['旅客服务','生活展厅','美食广场'][l],['INFORMATION','LIVING','FOOD HALL'][l],metal,3.6);
  }

  function ferryHall({p,put,zone,lane,plaque}){
    // 中庭南岸整段不设店面、隔断或门。先经过售检票处，再沿七米主轴登船。
    lane(41,26,34,13);
    zone('轮渡售检票',41,26,12,8,',');
    zone('行李寄存',41,34,12,5,'.');
    zone('轮渡候船厅',53,26,22,13,'r');
    p.ferryDesks=[];
    for(const [kind,label,x] of [['ticket','轮渡售票',43],['check','旅客检票',48]]){
      put('counter',x,31,3,1,{front:-1,flip:true,fixture:true,marinaService:kind});
      p.ferryDesks.push({kind,label,x:x+1.5,z:31.5,staffX:x+1.5,staffZ:32.5});
      plaque(x+1.5,32.98,0,-1,label,kind==='ticket'?'01    TICKETS':'02    CHECK-IN',0x195254,2.86,2.28);
    }
    for(const x of [43,46,49])put('locker',x,36,2,1,{front:-1,flip:true,ferryLocker:true});
    plaque(47,35.88,0,-1,'自助行李寄存','BAGGAGE LOCKERS',metal,4.12);
    // 每组五席，靠弧窗逐排退后，排间净留两米，首排前留出双向通行空间。
    for(const z of [30,33,36])for(const x of [54,60,66]){
      if(z===36&&x===66)continue;
      put('bench',x,z,4,1,{front:-1,flip:true,fixture:true,marinaService:'wait',seats:5});
    }
    plaque(61.5,28.65,0,-1,'轮渡候船厅','FERRY LOUNGE',0x195254,5.1);
    plaque(42,27.55,0,-1,'←　售检票　·　候船','TICKETS   /   FERRY LOUNGE',0x195254,4.2);
    plaque(37.5,35.55,0,-1,'↑　帆影码头　登船口','BOARDING    /    PIER',0x195254,4.25);
    plaque(37.5,35.69,0,1,'↑　轨道站厅　·　商场','R   METRO    /    A   AIRPORT EXPRESS',0x244461,4.25);
  }

  function stationHall({p,put,zone,lane,plaque}){
    // 东侧餐厅退界五米。自助导乘和等候区让开进站主轴及洗手间入口。
    zone('帆影码头站 · 轨道站厅',34,0,12,10,',');
    lane(34,0,12,10);
    for(const [x,railCode,railDir,title,sub] of [
      [42,'R',-1,'海角','HAIJIAO'],[43,'R',1,'望潮街','WANGCHAO ST'],[44,'A',1,'白帆机场','AIRPORT']
    ]){
      put('kiosk',x,1,1,1,{fixture:true,stationKiosk:true,marinaService:'rail',railCode,railDir});
      p.directory.push({x:x+.5,z:2.21,nx:0,nz:1,title:railCode+'  '+title,sub,
        color:railCode==='A'?0x7056a6:0xa24039,width:.924,y:2.027,height:.245});
    }
    put('bench',42,7,3,1,{flip:true,front:-1});
    plaque(43.5,2.21,0,1,'轨道乘车指南','R   /   A     INFORMATION',0x244461,3.58);
    plaque(37.5,3.7,0,1,'↑　帆影码头站　轨道站厅','R   METRO    /    A   AIRPORT EXPRESS',0x244461,5.46);
    plaque(37.5,3.56,0,-1,'换乘轮渡　↗　电梯下至 1F','1F   FERRY    /    LIFTS',0x195254,5.46);
  }

  function workplace({p,l,put,zone,lane,wall,plaque,point}){
    const conference=l===4;
    // 4F 的低区屋面是真正可走的环形露台。5F 在同一幕墙处止步。
    if(!conference){
      p.terrace=[
        ['N',36,3],['S',36,3],['W',17,3],['E',17,3]
      ];
      for(const [side,start,count] of p.terrace){
        const vertical=side==='E'||side==='W';
        const x=vertical?(side==='E'?office.r-1:office.l):start;
        const z=vertical?start:(side==='N'?office.t:office.b-1);
        const d=point(p,x,z,{w:vertical?1:count,h:vertical?count:1,side,terrace:true});
        p.doors.push(d);
        for(let i=0;i<count;i++)p.grid[z+(vertical?i:0)][x+(vertical?0:i)]='r';
      }
      MarinaGardenPlan.plan({put,zone,plaque});
    }
    lane(8,16,53,4);lane(34,5,7,28);
    lane(20,13,14,3);
    lane(60,16,15,5);lane(34,32,7,7);
    // 以电梯前室和横向办公廊为骨架。南北两排部门的入口宽两至三米。
    wall(20,6,10,true);
    wall(9,15,11,false,'glass',[[4,3]]);
    wall(41,6,10,true);wall(51,6,10,true);
    wall(42,15,9,false,'glass',[[3,3]]);
    wall(52,15,8,false,'stone',[[3,2]]);
    wall(31,20,12,true);
    wall(9,20,22,false,'glass',[[4,3],[15,3]]);
    wall(41,20,12,true);wall(51,20,12,true);
    wall(42,20,9,false,'glass',[[3,3]]);
    wall(52,20,8,false,'glass',[[3,2]]);
    if(!conference)wall(20,21,11,true,'glass',[[4,3]]);
    for(const x of [54,57])wall(x,6,3,true);
    for(const x of [53,56,58])put('toilet',x,conference&&x===58?8:7);
    for(const x of [52,57])put('sink',x,13,2,1,{flip:true});
    zone('洗手间',52,6,8,9,',','bath');
    zone('接待厅',21,6,20,10,',');
    zone('茶水间',52,21,8,11,',','pantry');
    zone(conference?'董事会议室':'运营办公室',9,21,22,11,'r');
    zone(conference?'签约室':'航线调度',9,6,11,9,'r');
    zone(conference?'贵宾休息室':'档案室',42,6,9,9,'.');
    zone(conference?'远程会议室':'项目室',42,21,9,11,'r');
    put('reception',32,11,2);
    put('planter',32,8);put('planter',39,10);
    put('bench',22,6,3);put('planter',27,6);
    put('planter',32,24);put('sofa',32,28,2);put('coffee',33,30);
    put('planter',39,30);put('planter',39,22);
    // 与 OFFICE3 的座位和起身点共用米制坐标，椅后预留一整行。
    function desk(x,z,staffed){
      const d=put('workstation',x,z,2,1,{front:-1});
      if(!d)return;
      const seat=put('chair',x,z-1);
      if(!seat)return;
      Object.assign(seat,{seatX:d.x+1,seatZ:d.y-.19});
      if(staffed)seat.desk=d.seed;
      lane(x,z-2,2,1);
    }
    function table(x,z,width,staffed){
      const d=put('meeting',x,z,width,2,{front:-1});
      if(!d)return;
      for(let i=0;i<width;i+=2){
        const seat=put('chair',x+i,z-1);
        if(!seat)continue;
        Object.assign(seat,{seatX:d.x+i+.5,seatZ:d.y-.19});
        if(staffed&&i<4)seat.desk=d.seed;
        put('chair',x+i,z+2,1,1,{flip:true});
      }
      lane(x,z-2,width,1);
    }
    if(conference){
      // 第一张会议桌是主持人与参会者共同的目标。
      table(15,25,9,true);
      put('whiteboard',18,30,4,1,{flip:true});
      put('tv',11,25,2);put('sideboard',26,24,3);
      put('planter',10,22);put('planter',29,30);
      put('sofa',26,29,3,1,{flip:true});
      table(12,9,5,false);
      put('bookshelf',10,6,3);put('sideboard',16,6,3);
      put('planter',10,13);put('planter',18,13);
      put('sofa',44,7,4);put('coffee',45,9,2);
      put('armchair',43,10,1,1,{flip:true});put('armchair',48,10,1,1,{flip:true});
      put('minibar',43,13,2);put('planter',49,13);
    }else{
      for(const z of [24,29])for(const x of [10,14,17,22,25,28])desk(x,z,z===24);
      for(const x of [10,16,23,28])put('files',x,31,2,1,{front:-1});
      put('whiteboard',13,6,3);put('planter',10,6);
      for(const x of [10,14,17])desk(x,11,false);
      put('bookshelf',10,13,2);put('planter',18,13);
      for(const x of [43,48])for(const z of [7,10,13])put('files',x,z,2);
    }
    table(44,25,5,false);
    put('tv',45,30,3,1,{flip:true});put('planter',42,22);put('planter',50,29);
    // 退台一层窗线内收。冰箱沿西墙转向，保留整排水槽后的检修通道。
    put('fridge',52,conference?30:28);put('sink',53,30,2,1,{flip:true});
    put('counter',55,30,2,1,{flip:true});put('bin',58,27);
    put('diningtable',53,23,2,2);put('diningtable',57,23,2,2);
    put('planter',52,27);
    p.workDevice={type:conference?'waterDispenser':'drawerUnit',x:57,y:28,rot:Math.PI};
    lane(56,26,3,3);
    plaque(19.5,20.38,0,-1,conference?'董事会议室':'港务运营部',
      conference?'BOARDROOM':'OPERATIONS',0x264755,4.2);
    plaque(14.5,15.62,0,1,conference?'签约室':'航线调度',
      conference?'CONTRACTS':'ROUTE PLANNING',metal,3.1);
    plaque(46.5,15.62,0,1,conference?'贵宾休息室':'档案室',
      conference?'LOUNGE':'ARCHIVES',metal,3.1);
    plaque(46.5,20.38,0,-1,conference?'远程会议室':'项目室',
      conference?'CONFERENCE':'PROJECTS',metal,3.1);
    plaque(56,20.38,0,-1,'茶水间','PANTRY',metal,2.7);
    plaque(56,15.62,0,1,'洗手间','RESTROOMS',metal,2.7);
  }
  // 外墙、踏面和顶板共享同一批凸边。绝大多数方格完整，只有靠海的一圈
  // 需要逐边裁切；门窗及室内隔墙也用同一组有向距离求交。
  const outlines=new Map();
  function edges(level,inset=0){
    const key=level+'|'+inset;
    if(outlines.has(key))return outlines.get(key);
    const pts=TIDE_MARINA_FORM.contour(level),out=[];
    let a=pts.at(-1);
    for(const b of pts){
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      if(len>1e-6){
        const x=-dz/len,z=dx/len;
        out.push({x,z,k:x*a[0]+z*a[1]+inset});
      }
      a=b;
    }
    outlines.set(key,out);
    return out;
  }
  // 返回 null 表示整块都在室内，[] 表示整块在室外。
  function clipRect(bounds,l,t,r,b){
    let poly=null;
    for(const {x,z,k} of bounds){
      const min=x*(x<0?r:l)+z*(z<0?b:t);
      if(min>=k-1e-7)continue;
      if(x*(x<0?l:r)+z*(z<0?t:b)<=k+1e-7)return [];
      const src=poly||[[l,t],[r,t],[r,b],[l,b]];
      poly=[];
      let prev=src.at(-1),d=x*prev[0]+z*prev[1]-k;
      for(const v of src){
        const next=x*v[0]+z*v[1]-k;
        if((d<0)!==(next<0)){
          const f=d/(d-next);
          poly.push([prev[0]+(v[0]-prev[0])*f,prev[1]+(v[1]-prev[1])*f]);
        }
        if(next>=0)poly.push(v);
        prev=v;d=next;
      }
      if(poly.length<3)return [];
    }
    return poly;
  }
  function span(bounds,vertical,across,start,end,radius=0){
    for(const {x,z,k} of bounds){
      const a=vertical?z:x,b=vertical?x:z,d=k-b*across+Math.abs(b)*radius;
      if(Math.abs(a)<1e-7){if(d>1e-7)return null;}
      else if(a>0)start=Math.max(start,d/a);
      else end=Math.min(end,d/a);
      if(end-start<.002)return null;
    }
    return [start,end];
  }

  return {layout, isVoid, avenue, basin, clipRect, edges, entryWell, form, hearth, inOffice, inside, levels, metal, palette, setback, shopBays, span};
})();
if (typeof module !== 'undefined') module.exports = TIDE_MARINA_LAYOUT;
