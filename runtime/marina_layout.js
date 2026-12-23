// 帆影汇。局部坐标以裙楼西北角为原点，x 向东，z 向海，每格一米。
// 商场、露台和办公层共用同一对井道。店面、通道和玻璃隔墙均从本层平面生成。
const TIDE_MARINA_LAYOUT=(()=>{
  'use strict';
  const garden=typeof TIDE_MARINA_GARDEN!=='undefined'?TIDE_MARINA_GARDEN:require('./marina_garden.js');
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
  const brass=0xc69b66, metal=0x2e4049, timber=0x815b43, warm=0xffe4b4, blue=0xb2dce9;
  const shopBays=l=>l===2?[
    [[0,11],[12,21],[47,57],[58,75]],
    [[0,16],[17,33],[42,57],[58,75]]
  ]:[
    [[0,11],[12,21],[42,52],[53,63],[64,75]],
    l?[[0,11],[12,21],[22,33],[42,52],[53,63],[64,75]]:[[0,11],[12,21],[22,33]]
  ];

  function layout(p,b,point,fit,entranceInfo){
    const {w,h,level:l}=p, mall=l<levels;
    p.marina=true;
    p.storey=b.floorHeight||3.2;
    p.floorY=l*p.storey;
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
      garden.plan({put,zone,plaque});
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

  function floorColor(p,x,z,finish){
    if(p.level>=levels&&!inOffice(p.level,x+.5,z+.5))return finish==='.'?0xb78f68:0xb4b3a9;
    if(finish==='r')return (x+z)%2?0x667781:0x63757d;
    if(finish==='.')return (x+z)%2?0xc89b6c:0xc1976e;
    if(Math.abs(x-avenue)<=2)return 0xe3d9c3;
    return (x+z)%2?0xcfc8b9:0xd2cbbb;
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
  function face(p,dst,poly,y,color,up,surface){
    const col=new THREE.Color(color).convertSRGBToLinear();
    function vertex(v){
      dst.pos.push(p.x0+v[0],y,p.y0+v[1]);
      dst.nor.push(0,up?1:-1,0);
      dst.col.push(col.r,col.g,col.b);
      dst.uv.push(surface||0,0);
    }
    for(let i=2;i<poly.length;i++){
      vertex(poly[0]);vertex(poly[up?i:i-1]);vertex(poly[up?i-1:i]);
    }
  }
  function sideFaces(p,dst,poly,low,high,color,surface){
    const col=new THREE.Color(color).convertSRGBToLinear();
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length];
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      if(len<1e-6)continue;
      const nx=dz/len,nz=-dx/len;
      function vertex(pt,y){
        dst.pos.push(p.x0+pt[0],y,p.y0+pt[1]);
        dst.nor.push(nx,0,nz);
        dst.col.push(col.r,col.g,col.b);
        dst.uv.push(surface||0,0);
      }
      vertex(a,low);vertex(a,high);vertex(b,low);
      vertex(b,low);vertex(a,high);vertex(b,high);
    }
  }
  function trimTile(p,b,x,z,color){
    const cut=clipRect(edges(form(p.level),setback(p.level)),x,z,x+1,z+1);
    if(!cut)return false;
    if(cut.length){
      face(p,b.b.floor,cut,p.surfaceY,color,true);
      b.tris+=cut.length-2;
    }
    return true;
  }

  function local(p,batch){
    return (c,x,y,z,w,h,d,fin,ry,rx,rz)=>
      batch.box(c,w,h,d,p.x0+x,y,p.y0+z,fin,ry,rx,rz);
  }
  // 同一组碰撞与破坏记录拥有整件设施，包括表面的小屏、读卡器和金属支架。
  // 用本次入场复制的房间对象，避免把已拆除的设备从模板重新画回去。
  function transitFixtures(p,batch){
    const box=local(p,batch),navy=0x213f51,teal=0x185356,shell=0xe8decb;
    for(const o of p.objs){
      if(!o.fixture||!o.marinaService||o.broken)continue;
      const x=o.x-p.x0+o.w/2,z=o.y-p.y0+o.h/2;
      const part=(c,u,y,v,w,h,d,mat,rx)=>box(c,x+u,p.surfaceY+y,z+v,w,h,d,mat,0,rx);
      o.fragments=[];
      batch.collider=o;
      window.CONTACT3?.resetParts(o);
      try{
        if(o.marinaService==='wait'){
          // 联排座沿整根横梁固定，中央一席用黄铜扶手标出优先座。
          part(metal,0,.303,.05,3.78,.095,.115,'metal');
          for(const u of [-1.48,1.48]){
            part(metal,u,.16,.05,.105,.312,.115,'metal');
            part(metal,u,.032,.025,.194,.061,.68,'metal');
          }
          for(let i=0;i<o.seats;i++){
            const u=(i-2)*.756,c=i===2?0x96683a:i%2?navy:teal;
            part(c,u,.419,-.038,.697,.123,.522,'fabric');
            part(c,u,.683,.239,.697,.518,.119,'fabric',.164);
            part(i===2?brass:0x789594,u,.919,.278,.668,.047,.12,'metal',.164);
          }
          for(const u of [-1.89,-.378,.378,1.89]){
            part(metal,u,.478,.114,.041,.319,.055,'metal');
            part(Math.abs(u)<1?brass:metal,u,.635,-.035,.065,.055,.394,'metal');
          }
        }else if(o.stationKiosk){
          const line=o.railCode==='A'?0x7056a6:0xa24039;
          part(metal,0,.081,0,.869,.162,.673,'metal');
          part(navy,0,.891,0,.844,1.49,.571,'gloss');
          part(shell,0,1.422,.265,.786,.824,.099,'gloss');
          part(0x14242c,0,1.473,.321,.665,.501,.042,'gloss');
          part(0x8ac3cc,0,1.471,.347,.603,.437,.014,'emit');
          part(line,0,1.589,.357,.602,.034,.011,'gloss');
          for(let i=0;i<3;i++)part(0x1b4956,-.164+i*.157,1.363,.356,.107,.084,.012,'gloss');
          part(line,0,1.854,0,.844,.108,.571,'gloss');
          part(metal,0,1.017,.324,.811,.088,.24,'metal');
          part(0x14242c,.225,1.091,.338,.196,.113,.153,'gloss');
          part(0x8ae1af,.225,1.1,.417,.147,.023,.011,'emit');
          part(0x0c242b,-.095,.793,.288,.461,.126,.052,'gloss');
          part(brass,-.095,.724,.342,.48,.033,.145,'metal');
        }else{
          const tint=o.marinaService==='ticket'?teal:navy;
          part(metal,0,.084,0,2.75,.168,.683,'metal');
          part(tint,0,.505,0,2.894,.817,.74,'gloss');
          part(brass,0,.816,-.388,2.914,.064,.047,'metal');
          part(shell,0,.954,0,2.984,.097,.93,'stone');
          for(let i=0;i<7;i++)part(timber,-1.34+i*.109,.466,-.382,.071,.56,.052,'wood');
          // 值机屏朝向柜员，面向旅客的是验票提示和读卡器。
          part(metal,.67,1.132,.069,.081,.281,.105,'metal');
          part(metal,.67,1.381,.037,.724,.418,.067,'metal');
          part(0x92c5ce,.67,1.38,.076,.653,.349,.017,'emit');
          part(0x152f34,.67,1.38,-.005,.582,.232,.022,'gloss');
          part(0xacdeb9,.67,1.38,-.022,.414,.056,.015,'emit');
          part(metal,-.392,1.076,-.215,.295,.147,.281,'metal');
          part(0xb6e5ce,-.392,1.152,-.215,.225,.012,.194,'emit');
          part(shell,-1.038,1.115,.112,.407,.224,.342,'gloss');
          part(metal,-1.038,1.23,.112,.269,.021,.055,'metal');
        }
      }finally{batch.collider=null;}
      window.CONTACT3?.room(p).object(o);
    }
  }
  function rail(p,batch,well,y){
    const {x,y:z,w,h}=well,box=local(p,batch);
    for(const side of [-1,1])for(const vertical of [false,true]){
      if(!vertical&&side===-1&&well===entryWell)continue;
      const n=vertical?h:w,cx=x+w/2+(vertical?side*w/2:0),cz=z+h/2+(vertical?0:side*h/2);
      function bar(c,u,v,len,dh,d,mat){
        box(c,cx+(vertical?0:u),y+v,cz+(vertical?u:0),vertical?d:len,dh,vertical?len:d,mat);
      }
      bar(blue,0,.555,n,1.01,.052,'glass');
      bar(metal,0,.065,n,.105,.125,'metal');
      bar(brass,0,1.085,n,.069,.101,'metal');
      const count=Math.ceil(n/2);
      for(let i=0;i<count;i++)bar(metal,n*(i/count-.5),.561,.032,1.03,.08,'metal');
      bar(timber,0,-.117,n,.25,.095,'wood');
      bar(warm,0,-.205,n,.034,.109,'emit');
    }
  }
  function shell(p,batch,recordPanel){
    const bounds=edges(p.level,.025),verticalTrim=.065,detail=local(p,batch);
    const ceiling=p.storey-.23;
    for(const line of p.partitions){
      const {x,z,n,vertical:v,material,openings}=line;
      const axis=(v?x:z)+.5,base=v?z:x;
      const limit=span(bounds,v,axis,base,base+n,verticalTrim);
      if(!limit)continue;
      const box=(c,u,y,len,h,d,fin)=>batch.box(c,v?d:len,h,v?len:d,
        p.x0+(v?axis:u),y,p.y0+(v?u:axis),fin);
      for(let i=0;i<n;i++){
        const a=Math.max(base+i,limit[0]),b=Math.min(base+i+1,limit[1]);
        if(b-a<.004||openings.some(([s,w])=>i>=s&&i<s+w))continue;
        const tx=p.x0+x+(v?0:i),tz=p.y0+z+(v?i:0),u=(a+b)/2,w=b-a;
        batch.partition=recordPanel(p,tx,tz,false);
        if(material==='stone'){
          box(p.work?0xccc8bd:0xe1d6c3,u,ceiling/2,w,ceiling,.118,'plaster');
          box(0x6a6159,u,.078,w,.14,.131,'stone');
        }else{
          const top=material==='shop'?2.23:2.4;
          box(blue,u,(top+.111)/2,w,top-.111,.048,'glass');
          box(metal,u,.065,w,.126,.123,'metal');
          box(p.work?0x4d656e:0x473c35,u,(top+ceiling)/2,w,ceiling-top,.118,'metal');
          if(i%2===0||i===n-1)box(metal,a+.019,top/2,.038,top,.088,'metal');
          box(p.work?0xcddeeb:brass,u,1.14,w,.024,.061,p.work?'glass':'metal');
        }
        TIDE_MARINA_MARKET.partition(p,batch,detail,v,axis,u,w,material==='shop');
        batch.partition=null;
      }
      // 留足门净宽。门楣只占上方，侧收边在洞口之外。
      for(const [i,w] of openings){
        const a=base+i,b=a+w,top=material==='shop'?2.23:2.34;
        box(material==='stone'?0xe1d6c3:metal,(a+b)*.5,(top+ceiling)/2,
          w,ceiling-top,.134,material==='stone'?'plaster':'metal');
        for(const u of [a-.031,b+.031])box(brass,u,top/2,.061,top,.142,'metal');
      }
    }
    if(p.level===1||p.level===2)rail(p,batch,hearth,0);
    if(p.level===1)rail(p,batch,entryWell,0);
  }

  // 双层门厅与中庭开洞贯穿板厚。真实天花的相机遮挡也沿弧边裁切，
  // 这样走到退台角部看海，不会被矩形包围盒提前推回室内。
  function slab(p,batch,level,verticalOpenings){
    const y=(level-p.level)*p.storey,active=level===p.level+1;
    const low=y-.23,high=y+(level?.008:.015),h=high-low;
    const {x0,y0}=p,bounds=edges(form(Math.min(level,4)),setback(level));
    const holes=level?verticalOpenings(p,level<p.storeys):[];
    const cut=({x,y,w,h})=>holes.push([x0+x,y0+y,x0+x+w,y0+y+h]);
    if(level===1)cut(entryWell);
    if(level===1||level===2)cut(hearth);
    const tone=p.work?0xd8dcdb:0xddd6c5;
    slabPanels3(x0,y0,x0+p.w,y0+p.h,holes,(left,top,right,bottom)=>{
      const l=left-x0,t=top-y0,r=right-x0,b=bottom-y0;
      const poly=clipRect(bounds,l,t,r,b);
      if(!poly){
        batch.box(tone,r-l,h,b-t,x0+(r+l)/2,(high+low)/2,y0+(b+t)/2,'plaster');
        if(active)p.slabs.push(slabBox3(left,top,right,bottom,p.floorY+low,p.floorY+high));
        return;
      }
      if(!poly.length)return;
      const surface=SURFACE3.codes.plaster;
      face(p,batch.b.rough,poly,low,tone,false,surface);
      face(p,batch.b.rough,poly,high,tone,true,surface);
      sideFaces(p,batch.b.rough,poly,low,high,tone,surface);
      batch.tris+=2*(poly.length-2)+2*poly.length;
      if(active)for(let a=t;a<b;a+=1){
        const end=Math.min(a+1,b),u=span(bounds,false,(a+end)/2,l,r);
        if(u)p.slabs.push(slabBox3(x0+u[0],y0+a,x0+u[1],y0+end,p.floorY+low,p.floorY+high));
      }
    });
  }
  function shopTrims(p,b,l,y,distant){
    const box=local(p,b);
    let n=0;
    for(const [side,units] of shopBays(l).entries()){
      const sign=side?-1:1,z=side?29.5:9.5;
      for(const [left,right] of units){
        const w=right-left,cx=left+w/2,ink=palette[(n+l*2)%palette.length];
        n++;
        TIDE_MARINA_MARKET.frontage(box,l,n-1,left,right,z,sign,y,ink,distant);
        // 隔层仍沿原铺位分隔，只保留从中庭可见的门楣、橱窗和台面。
        box(ink,cx,y+2.568,z+sign*.128,w,.637,.218,'gloss');
        box(brass,cx,y+2.847,z+sign*.222,w,.043,.074,'metal');
        box(warm,cx,y+2.231,z+sign*.203,w,.036,.1,'emit');
        if(distant){
          const door=w>=14?5:3,span=(w-door)*.5;
          for(const k of [-1,1]){
            const x=cx+k*(door+span)/2;
            box(blue,x,y+1.153,z,span,2.125,.045,'glass');
            box(metal,x,y+.434,z-sign*.982,span-.3,.802,.61,'gloss');
            box(k===1?0x967250:ink,x,y+1.066,z-sign*.99,span*.65,.43,.45);
          }
          box(warm,cx,y+2.539,z+sign*.24,2.49,.093,.012,'emit');
        }else{
          for(const k of [-1,1]){
            const x=cx+k*(w-.72)/2;
            for(let i=0;i<4;i++)box(timber,x-k*.123*i,y+2.568,z+sign*.252,
              .073,.582,.06,'wood');
          }
        }
      }
    }
  }
  // 船帆群用成对曲线分片，避免把大块不透明吊顶挡在挑空中央。
  // 所有吊索和灯面合入同一批。最低点仍在首层公共空间之上。
  function sails(p,b,y){
    const top=y-.246,box=local(p,b);
    const strips=18;
    for(let i=0;i<5;i++){
      const t=(i-2)*.43,cx=49.5+Math.sin(t)*4.15,cz=19.5+Math.cos(t*2.2)*1.55;
      const mid=top-1.87-i*.75;
      function at(k){
        const u=k/strips,v=u-.5;
        return [cx+v*1.52,mid+1.1*v+.63*(.25-v*v)*2.6,cz+v*3.05];
      }
      for(let j=0;j<strips;j++){
        const [x,h,z]=at(j),[x1,h1,z1]=at(j+1);
        const w=.105+1.17*Math.sin(Math.PI*(j+.5)/strips);
        const edge=Math.hypot(x1-x,z1-z),length=Math.hypot(edge,h1-h);
        const yaw=Math.atan2(x1-x,z1-z),pitch=-Math.atan2(h1-h,edge);
        const nx=(z1-z)/edge,nz=-(x1-x)/edge;
        const ox=(x+x1)/2,oy=(h+h1)/2,oz=(z+z1)/2;
        box(i%2?0xffe3ad:0xb8dfdd,ox,oy,oz,w,.026,length+.009,'emit',yaw,pitch);
        for(const k of [-1,1])box(brass,ox+k*nx*w*.5,oy,oz+k*nz*w*.5,
          .051,.052,length+.043,'metal',yaw,pitch);
      }
      for(const j of [0,strips]){
        const [x,h,z]=at(j);
        b.cyl(brass,.015,top-h,p.x0+x,(top+h)/2,p.y0+z,'metal',6);
      }
    }
    for(let i=0;i<7;i++){
      box(timber,49.5,top-.023,15.04+i*1.48,12.96,.074,.118,'wood');
      box(warm,49.5,top-.067,15.04+i*1.48,12.55,.018,.054,'emit');
    }
  }
  function* atrium(p,group,owned,{Batch,finishBatch,mallFountain,verticalOpenings}){
    const g=new THREE.Group(),layers=[],slabs=[];
    g.name='ci3:marina-gallery';
    group.add(g);
    group.userData.gallery={group:g,levels:layers,slabs:slabs};
    for(let l=0;l<=levels;l++){
      if(l===p.level)continue;
      if(l!==p.level+1){
        const sb=new Batch();
        slab(p,sb,l,verticalOpenings);
        slabs[l]=finishBatch(sb,'ci3:marina-slab-'+l,owned);
        g.add(slabs[l]);
      }
      if(l<levels){
        const b=new Batch(),y=(l-p.level)*p.storey;
        shopTrims(p,b,l,y,true);
        if(l)rail(p,b,hearth,y);
        if(l===1)rail(p,b,entryWell,y);
        layers[l]=finishBatch(b,'ci3:marina-near-'+l,owned);
        g.add(layers[l]);
      }
      yield;
    }
    const b=new Batch();
    if(!CITYDAMAGE.destroyed(p.buildingId+':pool')){
      const pool=p.objs.find(o=>o.fixture&&o.kind==='fountain');
      if(pool){
        pool.fragments=[];b.collider=pool;
        window.CONTACT3?.resetParts(pool);
      }
      mallFountain({atrium:{w:basin.w+2,h:basin.h}},p.x0+basin.x+basin.w/2,
        p.y0+basin.y+basin.h/2,-p.floorY,g,b,owned);
      if(pool){
        b.collider=null;
        window.CONTACT3?.room(p).object(pool);
      }
    }
    sails(p,b,(levels-p.level)*p.storey);
    yield;
    TIDE_MARINA_MARKET.gallery(p,b,local(p,b));
    g.add(finishBatch(b,'ci3:marina-sails',owned));
    yield;
  }

  function ceiling(p,b,emit){
    const draw=b&&local(p,b);
    function box(c,x,y,z,w,h,d,finish){
      if(draw)draw(c,x,y,z,w,h,d,finish);
      if(emit&&finish==='emit')emit(x,y-h/2,z,w,d,d===.049?.48:.92);
    }
    const top=p.storey-.23,officeFloor=!!p.work;
    const core=(x,z)=>x>21&&x<32&&z>=7&&z<=13.5;
    function panel(x,z,w,d,c){
      if(emit)return emit(x,top-.022,z,w,d,w>d?1.32:.79);
      b.plane(metal,w+.09,d+.095,p.x0+x,top-.01,p.y0+z,Math.PI/2,0,'metal');
      b.plane(c,w,d,p.x0+x,top-.022,p.y0+z,Math.PI/2,0,'emit');
    }
    if(officeFloor){
      // 会议室与工区使用条形吊顶，连廊留出单独的灯槽。
      for(const z of [7.7,11.6,14.05,22.4,26.1,29.7]){
        for(let x=11.5;x<59;x+=4.3){
          if(core(x,z)||!inOffice(p.level,x-1.2,z,.42)||!inOffice(p.level,x+1.2,z,.42))continue;
          panel(x,z,2.18,.324,0xf6f5eb);
        }
      }
      for(const z of [16.28,19.71]){
        box(timber,34.5,top-.061,z,51.65,.115,.204,'wood');
        box(warm,34.5,top-.124,z,51.55,.015,.08,'emit');
      }
      // 局部木格栅强调接待厅，立面方向朝电梯厅。
      for(let x=32.08;x<34.9;x+=.245)
        box(timber,x,top-.089,10.5,.117,.168,5.1,'wood');
      return;
    }
    for(const g of p.gates){
      const v=g.face===1?1:-1,width=g.right-g.left,cx=g.left+width/2;
      for(const offset of [-.27,.27]){
        const x=cx+width*offset;
        panel(x,g.front+.5-v*2.29,1.44,.153,warm);
        const z=g.front+.5-v*5.89;
        if(inside(p.level,x-1,z,.32)&&inside(p.level,x+1,z,.32))
          panel(x,z,1.44,.153,0xffefd1);
      }
    }
    for(const z of [11.36,27.6]){
      for(const [a,c] of [[.38,21.5],[31.55,41.9],[42.1,74.62]]){
        const length=c-a;
        box(timber,(a+c)/2,top-.044,z,length,.082,.51,'wood');
        for(const side of [-1,1])
          box(warm,(a+c)/2,top-.093,z+side*.154,length,.014,.049,'emit');
      }
      if(z>20)panel(26.4,z,8.72,.15,warm);
    }
    for(const x of [3.5,9.6,15.5,20.3,26.8,32.2,37.5,59.4,65.5,71.7]){
      for(const z of [15.22,19.5,23.74])panel(x,z,2.23,.247,0xffe6bf);
    }
    for(const x of [24,29.6])panel(x,4.5,2.51,.412,0xf7f5ec);
    // 北门的二层通高处没有一楼吊顶，灯带放在上方整块的板底。
    for(const x of [34.66,40.34]){
      for(const z of [4.97,34.02])box(warm,x,top-.025,z,.074,.048,9.78,'emit');
    }
    for(const x of [35.92,37.5,39.08]){
      if(p.level)panel(x,4.81,.18,8.36,0xffecd0);
      panel(x,34.18,.18,8.36,0xffecd0);
    }
    if(!p.level){
      // 横向木肋随临海弧窗缩短，灯带照亮排椅与寄存通道。给船期屏单留一跨。
      for(const [z,end] of [[29.45,72.8],[31.94,72.8],[34.88,70],[37.42,60.5]]){
        const span=end-41.6,cx=(41.6+end)/2;
        for(const s of [-1,1])box(timber,cx,top-.073,z+s*.158,span,.137,.116,'wood');
        box(warm,cx,top-.047,z,span-.08,.075,.062,'emit');
      }
    }else if(p.level===2){
      for(const x of [41.8,43.36,44.92])panel(x,5.02,.164,8.24,0xe5f8ff);
    }
  }

  function paving(p,b){
    const y=p.surfaceY+.0025,box=local(p,b);
    function strip(c,x,z,w,d,h=y,finish='metal'){
      b.plane(c,w,d,p.x0+x,h,p.y0+z,-Math.PI/2,0,finish);
    }
    if(p.atrium){
      for(const a of [-1,1]){
        // 通往站厅与码头的铜线沿门厅两侧贯通，中间不布置家具。
        for(const k of [2.67,2.8])strip(brass,37.5+a*k,19.5,.033,38.86);
        strip(brass,49.5,19.5+a*5.92,13.86,.053);
        strip(brass,49.5+a*6.9,19.5,.053,11.79);
      }
      for(const g of p.gates){
        const cx=g.cx+.5,z=g.front+.5+g.face*.183;
        strip(metal,cx,z,g.door-.057,.28);
        strip(brass,cx,z,g.door-.059,.049,y+.002);
      }
      for(const e of p.entrances){
        if(e.inside)continue;
        const sign=e.side==='N'?1:-1,cz=sign===1?1.065:p.h-1.065;
        strip(0x435558,37.5,cz,4.05,1.63,y,'rubber');
        for(let i=-5;i<=5;i++)strip(0x687478,37.5,cz+i*.135,4.01,.023,y+.002);
        for(const k of [-1,1])strip(brass,37.5+k*2.02,cz,.025,1.61,y+.002);
      }
      const z0=15.24;
      strip(0x876840,28.9,z0,11.45,.092);
      for(const x of [23.5,29.5]){
        strip(0x876840,x,14.48,.088,1.43,y+.001);
        for(const k of [-1,1])box(brass,x+k*.15,y+.003,13.85,.436,.002,.07,'metal',-k*.74);
      }
      if(p.level===0||p.level===2){
        // 北翼的四条嵌线在相同的横坐标续接，轨道标色导向电梯，绿色指向登船口。
        // 全部是贴地饰面，避免在主通道生成额外踏面或碰撞。
        const red=0xa24039,violet=0x7056a6,green=0x208472;
        const run=p.level===2?15.24:37.08;
        strip(0xb98650,37.5,run/2,.118,run,y+.001);
        for(const [dx,c] of [[-.32,red],[-.19,violet],[.22,green]]){
          const end=c===green&&!p.level?run:15.24+dx;
          strip(c,37.5+dx,end/2,.048,end,y+.002);
          if(c!==green||p.level===2){
            const length=37.5+dx-23.5;
            strip(c,23.5+length/2,15.24+dx,length,.048,y+.0023);
          }
        }
        for(const z of p.level===2?[1.7,6.5,11.3]:[1.7,6.5,11.3,19.2,24,28.8,33.6]){
          for(const d of [-1,1]){
            box(metal,38.26+d*.11,y+.003,z-.115,.074,.002,.318,'metal',-d*.763);
            box(metal,36.66+d*.11,y+.003,z+.115,.074,.002,.318,'metal',d*.763);
          }
        }
        if(!p.level){
          strip(green,44.91,27.72,14.38,.073,y+.002);
          for(const x of [44.5,49.5]){
            strip(green,x,28.64,.073,1.84,y+.002);
            strip(0xbe8b42,x,29.61,2.58,.089,y+.003);
          }
        }
      }
    }else{
      for(const z of [16.34,19.69])strip(brass,34.53,z,51.43,.042);
      if(p.terrace){
        for(const x of [8.09,60.91])strip(brass,x,18.5,.125,2.957);
        for(const z of [5.09,32.91])strip(brass,37.5,z,2.957,.125);
        for(const z of [15.7,21.34])strip(0x62594e,67.9,z,13.47,.046);
        for(const x of [34.63,40.37])strip(0x62594e,x,35.96,.05,5.74);
      }
    }
  }

  const dirTexCache=new Map();
  // 每层只生成一张中文字牌贴图。面板和悬杆进入普通材质合批，文字共用一个网格。
  function directory(p,group,batch,owned,makeCanvas){
    const list=p.directory.concat([
      {x:33.79,z:14.79,nx:1,nz:0,title:'电梯　·　楼梯　↑',sub:'LIFTS   /   STAIRS',
        color:0x25475b,width:2.865,y:2.445},
      {x:23.5,z:13.103,nx:0,nz:1,title:(p.level+1)+'F　帆影汇',sub:'MARINA   /   LIFTS',
        color:0x21494a,width:2.41,y:2.684,height:.429}
    ]);
    const box=local(p,batch),slotW=1024,slotH=128,effW=1018,effH=124;
    const width=slotW*2,height=Math.ceil(list.length/2)*slotH;
    const positions=[],uv=[],index=[];
    let map=dirTexCache.get(p.level);
    let g=null;
    if(!map){
      const canvas=makeCanvas(width,height);
      g=canvas.getContext('2d');
      if(!g)return;
      g.textAlign='center';g.textBaseline='middle';
      map=new THREE.CanvasTexture(canvas);
      map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
      dirTexCache.set(p.level,map);
    }
    for(const [i,item] of list.entries()){
      const {x,z,nx,nz,title,sub,color,width:w,y,height:h=.575}=item;
      const u=i%2*slotW,v=Math.floor(i/2)*slotH;
      if(g){
        // 按实际牌面宽高比预缩放横轴，避免不同宽度的路牌共用定宽贴图时字体被拉扁。
        const ratio=w/h,sx=(effW/effH)/ratio,halfW=ratio*effH*.5;
        const textMax=Math.max(120,halfW*2-56);
        g.save();
        g.beginPath();g.rect(u,v,slotW,slotH);g.clip();
        g.fillStyle='#'+color.toString(16).padStart(6,'0');
        g.fillRect(u,v,slotW,slotH);
        g.translate(u+slotW*.5,v+slotH*.5);
        g.scale(sx,1);
        g.fillStyle='#e1b97b';
        g.fillRect(-halfW+14,-53,4,106);g.fillRect(halfW-18,-53,4,106);
        g.fillStyle='#fff3d3';
        g.font='bold 51px "PingFang SC","Microsoft YaHei",sans-serif';
        g.fillText(title,0,-20,textMax);
        g.fillStyle='#f2d2a0';
        g.font='500 25px "PingFang SC",sans-serif';
        g.fillText(sub,0,32,textMax);
        g.restore();
      }
      const start=positions.length/3;
      for(const b of [-1,1])for(const a of [-1,1]){
        positions.push(p.x0+x+a*nz*w*.5,y+b*h*.5,p.y0+z-a*nx*w*.5);
        uv.push((u+slotW*.5+a*effW*.5)/width,1-(v+slotH*.5-b*effH*.5)/height);
      }
      index.push(start,start+1,start+2,start+1,start+3,start+2);
      const bx=x-nx*.038,bz=z-nz*.038;
      box(metal,bx,y,bz,nx?.066:w+.05,h+.038,nx?w+.05:.066,'metal');
      const top=p.storey-.23,length=top-(y+h/2);
      for(const k of [-1,1])box(brass,bx+nz*k*w*.32,top-length*.5,bz-nx*k*w*.32,
        .026,length,.026,'metal');
    }
    const mat=new THREE.MeshBasicMaterial({map,toneMapped:false}),geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(index);
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name='ci3:marina-directory';group.add(mesh);
    owned.mats.push(mat);owned.geos.push(geo);
  }

  function* fitOut(p,group,batch,owned,helpers){
    // 本层天花板统一并入本层主体网格，爬梯切换目标层简模时不会透视消失。
    slab(p,batch,p.level+1,helpers.verticalOpenings);
    if(p.atrium){
      yield* atrium(p,group,owned,helpers);
      shopTrims(p,batch,p.level,0,false);
      yield;
    }
    ceiling(p,batch);
    paving(p,batch);
    if(p.level===0||p.level===2){
      transitFixtures(p,batch);
      TIDE_MARINA_FERRY.attach(group,p);
    }
    if(p.level===3)garden.attach(p);
    yield;
    directory(p,group,batch,owned,helpers.makeCanvas);
  }
  // Group adjacent panels and linear strips. Upper offices are set back
  // from the terrace, and the north light well spans two storeys.
  function lighting(p,put){
    ceiling(p,null,(x,y,z,w,d,power)=>{
      put(x,z,y-.055,5.6,power,null,null,false,w>=d?w:0,d>w?d:0);
    });
    if(p.work){
      if(p.terrace)for(const o of p.objs){
        // Garden posts, cafe parasols and planters carry their own luminaires.
        const h={light:2.37,cafe:2.70,bar:2.02,tree:.42,seat:.42}[o.gardenRole];
        if(!h)continue;
        const x=o.x-p.x0+o.w/2,z=o.y-p.y0+o.h/2;
        if(h<1&&(x<8||x>60||z<33))continue;
        if(o.gardenRole==='bar'){
          for(const offset of [-1.884,0,1.884])put(x+offset,z+.392,h,4.2,.38,null,o,true);
        }else put(x,z+(o.gardenRole==='seat'?.25:0),h,h<1?3.2:5.6,h<1?.18:.62,null,o,true);
      }
    }
  }
  return {layout,shell,fitOut,floorColor,trimTile,isVoid,lighting};
})();
if(typeof module!=='undefined')module.exports=TIDE_MARINA_LAYOUT;
