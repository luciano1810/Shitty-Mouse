// 商铺及公共服务设备，包括活动点、街铺和放映厅。
const ShopLayout = (() => {
  'use strict';
  const {inRect,entranceCell}=RoomLayout;
  const {furnishing,bayRect,furnishFeatureRoom}=RoomFurnishing;
  const clamp=(v,a,b)=>v<a?a:v>b?b:v;
  // 各类场所独立可用的设备，分布在不同区域。
  const floorKits={
    分区训练馆:'pulse sport bell air',校务厅:'bell chalk copy stamp',普通教室:'chalk bell books copy',美术教室:'paint clay chalk books',
    幼儿活动室:'blocks paint bell books',科学教室:'sample scope chalk bell',阅览教室:'books catalog copy chalk',
    挂号大厅:'ticket report stamp checkin',门诊部:'pulse report gauze sample',住院部:'pulse gauze tray report',
    检验科:'sample scope report gauze',急诊部:'pulse tray gauze report',护理站:'gauze report pulse tray',
    美术展厅:'paint frame clay stamp',自然展厅:'fossil scope sample stamp',音乐展厅:'record vinyl listen bell',
    海图展厅:'exhibit catalog stamp books',城市展厅:'blocks project stamp print',纪念展厅:'frame catalog project stamp',
    早点铺:'flour steam mill brew', 街角书店:'catalog stamp vinyl listen', 鲜花工坊:'spray wrap print stamp',
    茶楼:'mill brew flour steam', 茶楼雅座:'vinyl listen mill brew',
    街坊杂货:'weigh bag print stamp', 冰室:'shave syrup weigh bag', 海景冰室:'shave syrup vinyl listen',
    书屋:'catalog stamp', 唱片行:'vinyl listen', 花店:'spray wrap', 面包房:'flour bake',
    咖啡馆:'grind coffee', 茶室:'mill brew', 生鲜市场:'weigh bag', 便利店:'scan receipt',
    文具店:'print stamp', 裁缝店:'measure sew', 早茶:'flour steam', 面馆:'flour noodles',
    披萨店:'knead bake', 火锅店:'weigh boil', 铁板烧:'weigh grill', 家常菜:'chop grill',
    书香人家:'catalog print', 音乐之家:'vinyl listen', 园艺之家:'spray wrap', 烘焙之家:'knead bake',
    接待厅:'ticket stamp', 酒店大堂:'checkin key', 客房:'grind coffee', 自习室:'catalog print',
    图书馆:'catalog stamp', 博物馆:'exhibit print', 放映厅:'ticket project', 活动室:'vinyl listen',
    诊疗室:'pulse report', 健身房:'pulse sport', 实验教室:'sample scope', 车库:'ticket air',
    天台:'view print', 机电间:'test fan', 机房:'test reboot', 会议室:'print project',
    财务室:'count stamp', 传媒室:'record listen', 设计室:'sample print', 研发室:'test scope',
    档案室:'catalog copy', 文印室:'copy stamp', 茶水间:'grind coffee',
    物流仓:'scan bag', 冷库:'test chill', 质检室:'sample scope', 装配间:'measure drill',
    商场:'scan receipt', 服务大厅:'ticket print'
  };
  const quayKits={
    'arcade-112':['早点铺'],'arcade-113':['街角书店','书香人家'],'arcade-114':['鲜花工坊'],
    'arcade-115':['茶楼','茶楼雅座'],'arcade-116':['街坊杂货'],'arcade-117':['冰室','海景冰室','音乐之家']
  };
  function floorKit(p,mall){
    const quay=quayKits[p.buildingId]?.[p.level];
    if(quay)return quay;
    const t=p.tenant,use=p.use;
    if(mall&&p.program==='retail')return '商场';
    if(mall&&p.program==='restaurant')return '家常菜';
    if(p.work){
      const kit={archive:'档案室',meeting:'会议室',pantry:'茶水间',data:'机房',mechanical:'机电间',roof:'天台',lobby:'接待厅'}[p.work.type];
      if(kit)return kit;
    }
    switch(p.program){
      case 'retail':
        if(use==='cinema')return '放映厅';
        if(/书店|书屋|报刊/.test(t))return '书屋';
        if(/唱片|音像/.test(t))return '唱片行';
        if(/花店|花铺/.test(t))return '花店';
        if(/咖啡/.test(t))return '咖啡馆';
        if(/茶/.test(t))return '茶室';
        if(/烘焙|饼家|面包/.test(t))return '面包房';
        if(/裁缝|服装/.test(t))return '裁缝店';
        if(/文具|印刷/.test(t))return '文具店';
        return /集市|粮油|生鲜|水果/.test(t)?'生鲜市场':'便利店';
      case 'restaurant':
        if(/早茶|早点|点心/.test(t))return '早茶';
        if(/茶/.test(t))return '茶室';
        if(/冰室/.test(t))return '冰室';
        if(/咖啡/.test(t))return '咖啡馆';
        if(/饼家|烘焙|面包/.test(t))return '面包房';
        if(/面馆/.test(t))return '面馆';
        if(/披萨/.test(t))return '披萨店';
        if(/火锅/.test(t))return '火锅店';
        return /铁板/.test(t)?'铁板烧':'家常菜';
      case 'apartment':return ['书香人家','音乐之家','园艺之家','烘焙之家'][p.seed%4];
      case 'lobby':return ({hotel:'酒店大堂',hostel:'酒店大堂',library:'图书馆',museum:'博物馆',
        cinema:'放映厅',school:'自习室',clinic:'诊疗室',hospital:'诊疗室',ferry:'服务大厅'})[use]||'接待厅';
      case 'office':
        if(use==='archive')return '档案室';
        if(use==='finance'||/资本|银行/.test(t))return '财务室';
        if(use==='media'||/传媒/.test(t))return '传媒室';
        if(use==='creative'||/设计/.test(t))return '设计室';
        if(use==='tech'||/科技/.test(t))return '研发室';
        return '文印室';
      case 'industrial':
        if(use==='cold')return '冷库';
        if(/质检/.test(t))return '质检室';
        return use==='factory'||/机修|车间/.test(t)?'装配间':'物流仓';
      case 'club':return ({library:'图书馆',museum:'博物馆',theatre:'放映厅'})[use]||'活动室';
      case 'school':return use==='gym'?'分区训练馆':p.level%2?'实验教室':'自习室';
      default:return ({gym:'健身房',hotel:'客房',medical:'诊疗室',roof:'天台',parking:'车库',
        mechanical:'机电间',data:'机房',observatory:'天台'})[p.program];
    }
  }

  // 在已排好家具的区域优先选靠墙的空格。复用家具的连通检查和正面净空检查。
  function fitActivities(p){
    const kit=p.kit;
    if(!kit||!p._place)return;
    const {w,h,grid,lanes}=p,devices=p.activities=[];
    const prior=[...(p.shopDevices||[]),...(p.workDevice?[p.workDevice]:[])];
    // 公共设施把可捣乱的物件分散到房间内。保留门洞、通道和操作面。
    const spaces=['medical','school'].includes(p.program)?p._rooms:
      p.use==='museum'?p._featureRooms.filter(r=>r.kind==='gallery'):null;
    const spots=[];
    const wall=(x,y)=>grid[y]?.[x]==null||grid[y][x]==='#';
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      if(lanes[y*w+x]||wall(x,y)||grid[y][x]==='X')continue;
      if(!spaces?.some(r=>inRect(x,y,r))&&(p._rooms?.some(r=>inRect(x,y,r))||
        p._featureRooms?.some(r=>r.feature&&!r.shopRoom&&inRect(x,y,r))))continue;
      if(prior.some(d=>Math.hypot(x+.5-(d.cx??d.x+.5),y-d.y)<(d.type==='coffeeCounter'?2.4:1.8)))continue;
      const edge=wall(x,y-1)||wall(x,y+1)?0:wall(x-1,y)||wall(x+1,y)?1:3;
      spots.push({x,y,edge});
    }
    const keys=floorKits[kit].split(' ');
    const south=p.exit?.side!=='N',mirror=(p.seed>>5)&1;
    for(let i=0;i<keys.length;i++){
      const u=[.18,.82,.82,.18][i],v=[.12,.88,.12,.88][i];
      // 大楼层每间各放一件，小楼层把同类设备配对。
      const paired=spaces?.length===2&&['科学教室','门诊部'].includes(kit);
      const target=paired?Math.floor(i/2):i;
      const room=p.shopSuite?(i%2?p.shopSuite.guest:p.shopSuite.service):spaces?.[target];
      const tx=room?room.x+u*(room.w-1):(mirror?1-u:u)*(w-1);
      const ty=room?room.y+v*(room.h-1):(south?v:1-v)*(h-1);
      for(const s of spots)s.cost=s.edge+Math.hypot(s.x-tx,s.y-ty)+(spaces&&room&&!inRect(s.x,s.y,room)?w+h:0);
      spots.sort((a,b)=>a.cost-b.cost);
      for(const {x,y} of spots){
        if(devices.some(d=>Math.hypot(x-d.x,y-d.y)<2))continue;
        const flip=wall(x,y+1)||(!wall(x,y-1)&&y>=h/2);
        const place=f=>p._place('activity',x,y,1,1,{access:[0,f?-1:1],device:{type:'activity',theme:keys[i],flip:f}});
        if(place(flip)||place(!flip))break;
      }
    }
  }

  // 收银台和仓库共用，顾客区按店铺陈列方式分区。
  function fitShopFloor(p,room,left){
    const {put,table,desk}=room,right=1-left;
    switch(p.kit){
      case '书屋':
        for(const x of [0,.5,1])put('bookshelf',x,0,3,1,[0,1]);
        put('bookshelf',left,.58,3);put('armchair',right,.58);
        put('coffee',right,.8);put('plantbig',right,1);
        break;
      case '花店':
        for(const x of [0,1]){
          shopDevice(room,'plantPot',x,.33,false,x?'rose':'daisy');
          put('plantbig',x,0);put('plantlittle',x,.55);put('plantbig',x,1);
          put('shelf',x,.78,2);
        }
        put('sideboard',.5,0,2);
        break;
      case '放映厅':
      case '唱片行':
        put('tv',.5,0,2);put('sofa',.5,.58,3,1,[0,-1],true);
        if(p.kit==='放映厅')put('sofa',.5,.91,3,1,[0,-1],true);
        else{put('shelf',left,.32,3);put('sideboard',right,.32,2);}
        put('plantbig',right,1);
        break;
      case '茶室':case '咖啡馆':case '面包房':
        put('sink',left,0);put(p.kit==='面包房'?'stove':'sideboard',.5,0,2);
        put('cabinet',right,0,2);
        table(left,.55,true);table(right,.64,true);put('plantbig',right,1);
        break;
      case '裁缝店':case '文具店':
        desk(left,0);put(p.kit==='裁缝店'?'wardrobe':'bookshelf',right,0,2);
        put('shelf',right,.5,3);put('bench',left,.76,2);put('boxes',right,1);
        break;
      default:return false;
    }
    return true;
  }

  // 海角站街屋。互动设备和家具一起占格并预留操作面，模型和破坏状态归 CITYACT。
  function shopDevice(room,type,u,v,flip=false,theme){
    const w=type==='coffeeCounter'?2:1;
    room.near(u,v,[{kind:type,x:0,y:0,w,h:1,access:[0,flip?-1:1],device:{type,theme,flip}}]);
  }

  function fitHaijiao(p,room){
    const {put,table,kitchen}=room;
    const device=(...args)=>shopDevice(room,...args);
    const south=[0,1],north=[0,-1];
    switch(p.buildingId){
      case 'arcade-112': // 南门右边取餐，左边等候，后墙留给灶台。
        kitchen(.5,0);
        device('coffeeCounter',.88,1,true,'bao');
        device('deskBell',.64,1,true);
        put('hoststand',.27,1);
        table(.14,.45,true);table(.84,.45,true);
        put('bench',0,1,2,1,north,true);
        break;
      case 'arcade-113': // 北门两侧还书、翻报，南墙整排书架，中间留阅读岛。
        device('newsRack',.72,0);
        device('deskBell',.34,0);
        put('counter',.19,0,2,1,south);
        for(const u of [.04,.42,.94])put('bookshelf',u,1,3,1,north,true);
        put('bookshelf',0,.61,3,1,south);
        put('armchair',.57,.62);put('coffee',.71,.62);put('armchair',.86,.62);
        put('plantbig',1,.62);
        break;
      case 'arcade-114': // 北门花桶分列两边，南侧包花台与工具柜。
        device('plantPot',.18,0,false,'rose');
        device('plantPot',.85,0,false,'daisy');
        device('plantPot',0,.51,false,'daisy');
        device('plantPot',1,.51,false,'rose');
        device('drawerUnit',.77,1,true);
        put('counter',.39,1,3,1,north,true);
        put('shelf',0,.79,2);put('shelf',1,.79,2);
        for(const u of [.14,.88]){put('plantbig',u,.31);put('plantlittle',u,.51);}
        break;
      case 'arcade-115':
        device('coffeeCounter',p.level ? .38 : .88,p.level ? 0 : 1,!p.level,'tea');
        if(!p.level){
          kitchen(.5,0);
          device('deskBell',.32,1,true);
          put('hoststand',.16,1);
          table(.12,.68,true);table(.86,.69,true);
        }else{
          device('newsRack',.97,1,true);
          put('sideboard',.52,0,3);
          table(.13,.76,true);table(.65,.76,true);
          put('bookshelf',.35,.26,2);put('plantbig',0,1);
        }
        break;
      case 'arcade-116': // 进门左手结账，右手售货，两排货架之间留横向通路。
        device('deskBell',.32,1,true);
        device('vendingIndoor',.89,1,true);
        device('powerBank',.7,1,true);
        put('counter',.08,1,2,1,north,true);
        put('fridge',.83,0);put('freezer',1,0);
        for(const y of [.28,.6])for(const x of [.1,.9])put('shelf',x,y,3,1,south);
        put('crate',0,0);
        break;
      case 'arcade-117': // 东门迎宾，楼下制作、楼上海景卡座。
        if(!p.level){
          kitchen(.45,0);
          put('freezer',.7,0);put('hoststand',1,.73);
          device('deskBell',1,.9,true);
          device('coffeeCounter',.65,1,true,'ice');
          table(.08,.75,true);table(.4,.75,true);
          put('counter',.65,.7,2);
        }else{
          device('coffeeCounter',.35,0,false,'ice');
          device('vendingIndoor',.81,0);
          put('freezer',.59,0);put('sideboard',.29,.26,2);
          for(const u of [.07,.46,.88])table(u,.72,true);
          put('sofa',.48,1,3,1,north,true);
          put('plantbig',0,1);put('plantbig',1,1);
        }
        break;
      default:return false;
    }
    return true;
  }

  // 各房型共用米制物件和容量规则。入口一侧优先接待，远离入口的一侧优先静区。
  // 银幕朝北，座席朝南。后排仅抬高座椅底座，两列之间始终留出两米通道。
  function fitAuditorium(p,area,rng){
    const top=p._corridor.walkY2+1,bottom=area.y+area.h-1;
    let left=area.x,right=area.x+area.w;
    for(const r of p._featureRooms){
      if(r.y>=top){
        if(r.x<p.w/2)left=r.x+r.w+1;
        else right=r.x-1;
      }
    }
    const mid=Math.floor((left+right)/2),width=Math.min(5,mid-left-2);
    if(width<2||bottom-top<4)return false;
    const screen=p._place('cinemaScreen',mid-width,bottom,width*2,1,{access:[0,-1]});
    if(!screen)return false;
    for(let y=top;y<bottom;y++)for(const x of [mid-1,mid])p.lanes[y*p.w+x]=1;
    // 音乐厅、望潮剧院给讲台和人物单独留出台口，剧情未开始时同样保留净空。
    const stage=p.level===1&&p.buildingId==='bld-cape-strand-261';
    // 短厅把台口贴近横廊边缘，银幕前留一整格过道，仍能容纳两排和台下观众。
    const compact=stage&&bottom-top<10;
    const first=bottom-(compact?2:3);
    if(stage)p.stageCenter={x:p.x0+mid,z:p.y0+top+(compact?1.35:2)};
    const last=top+(stage?(compact?4:5):0);
    for(let y=first;y>=last;y-=2){
      for(const x of [mid-width-1,mid+1]){
        p._place('cinemaBank',x,y,width,1,{access:[0,1],extra:{tier:(first-y)/2}});
      }
    }
    const foyer=furnishing(p,{...area,h:p._corridor.walkY-area.y},rng);
    foyer.put('counter',.5,.65,3,1,[0,1]);foyer.waiting(0,.8);foyer.waiting(1,.8);
    foyer.put('shelf',.5,0,3);foyer.put('plantbig',0,1);
    for(const r of p._featureRooms)if(r.kind==='stock'){
      const stock=furnishing(p,r,rng);
      stock.put('shelf',.5,0,3);stock.put('boxes',1,1);
    }
    return true;
  }

  // 无双后场首层街铺：沿三面墙成排立面，中部按面积对称排货架、餐桌或试听岛。
  function fitShopFloorGround(p,area,rng,singleBack){
    const f=furnishing(p,area,rng),arrival=entranceCell(p);
    const receive=clamp((arrival.gx-area.x)/Math.max(1,area.w-1),0,1);
    const entry=clamp((arrival.gy-area.y)/Math.max(1,area.h-1),0,1);
    const left=(p.seed>>7)&1,right=1-left;
    const nearWall=entry>.5?1:0,farWall=1-nearWall;
    const farFlip=!!farWall,farAcc=farWall?[0,-1]:[0,1];
    const nearFlip=!!nearWall,nearAcc=nearWall?[0,-1]:[0,1];
    if(singleBack)furnishFeatureRoom(p,singleBack,rng);
    f.put(p.program==='restaurant'?'hoststand':'counter',receive,entry,2,1,nearAcc,nearFlip)||
      f.put('counter',receive,nearWall,2,1,nearAcc,nearFlip);
    if(p.kit!=='花店')f.wallDevice('deskBell',receive,nearWall,nearFlip);
    const isCafe=['茶室','咖啡馆','面包房','冰室'].includes(p.kit);
    if(p.program==='restaurant'||isCafe){
      if(!singleBack||singleBack.kind!=='kitchen')f.kitchen(left,farWall);
      f.put(p.kit==='面包房'?'stove':'sideboard',right,farWall,2,1,farAcc,farFlip);
      f.put('cabinet',.5,farWall,2,1,farAcc,farFlip);
      f.sideRun(0,.5,'sideboard',2);f.sideRun(1,.5,'shelf',2);
      const cols=Math.max(2,Math.floor((area.w-1)/4)),rows=Math.max(2,Math.floor((area.h-2)/4));
      const shared=['火锅店','早茶','茶室'].includes(p.kit);
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const bay=furnishing(p,bayRect(area,i,j,cols,rows),rng);
        if(isCafe&&i===cols-1&&j===0)bay.loungeIsland(.5,.5,false)||bay.table(.5,.5,true);
        else bay.table(.5,.5,shared||(i+j)%2===0);
      }
      f.framedWaiting(1-receive,nearWall,false,nearFlip);
      f.wallDevice('waterDispenser',1-receive,farWall,farFlip);
      return;
    }
    switch(p.kit){
      case '书屋':
        for(const u of [0,.5,1])f.put('bookshelf',u,farWall,3,1,farAcc,farFlip);
        f.sideRun(0,.35,'bookshelf',3);f.sideRun(1,.35,'bookshelf',3);
        f.sideRun(0,.75,'bookshelf',2);f.sideRun(1,.75,'bookshelf',2);
        f.readingNook(right,.5,farFlip);f.table(left,.5,true);
        f.put('bookshelf',left,.32,3,1,[0,1]);
        f.wallConsole(1-receive,nearWall,'bookshelf',2,nearFlip);
        f.wallDevice('newsRack',1-receive,nearWall,nearFlip);
        break;
      case '唱片行':case '放映厅':
        f.put('tv',.5,farWall,2,1,farAcc,farFlip);
        f.wallConsole(left,farWall,'shelf',2,farFlip);
        f.wallConsole(right,farWall,'sideboard',2,farFlip);
        f.sideRun(0,.4,'shelf',3);f.sideRun(1,.4,'shelf',3);
        f.sideRun(0,.8,'shelf',2);f.sideRun(1,.8,'shelf',2);
        f.loungeIsland(.72,.56,area.h>=12)||f.near(.72,.56,[
          {kind:'rug',x:0,y:0,w:3,h:1},{kind:'sofa',x:0,y:1,w:3,h:1,access:[0,-1],extra:{flip:true}}
        ],true,3);
        f.near(.22,.45,[{kind:'shelf',x:0,y:0,w:3,h:1,access:[0,1]}],true,2);
        f.near(.22,.72,[{kind:'shelf',x:0,y:0,w:3,h:1,access:[0,1]}],true,2);
        f.wallDevice('powerBank',1-receive,nearWall,nearFlip);
        break;
      case '花店':
        f.put('sideboard',.5,farWall,3,1,farAcc,farFlip);
        for(const u of [0,1]){
          f.wallDevice('plantPot',u,.25,false,u?'rose':'daisy');
          f.wallDevice('plantPot',u,.65,true,u?'daisy':'rose');
          f.sideRun(u,.45,'shelf',3);
          f.put('plantbig',u,farWall);f.put('plantbig',u,nearWall);
        }
        f.near(.5,.45,[{kind:'counter',x:0,y:0,w:2,h:1},{kind:'plantlittle',x:2,y:0,w:1,h:1}],true,3);
        f.near(.5,.72,[{kind:'table',x:0,y:0,w:2,h:1},{kind:'plantbig',x:2,y:0,w:1,h:1}],true,3);
        break;
      case '裁缝店':case '文具店':{
        const tall=p.kit==='裁缝店'?'wardrobe':'bookshelf';
        f.desk(left,farWall,2);f.put(tall,right,farWall,2,1,farAcc,farFlip);
        f.put(tall,.5,farWall,2,1,farAcc,farFlip);
        f.sideRun(0,.5,'shelf',3);f.sideRun(1,.5,tall,3);
        f.near(.5,.5,[{kind:'counter',x:0,y:0,w:3,h:1,access:[0,1]}],true,3);
        f.framedWaiting(1-receive,nearWall,false,nearFlip);
        f.put('boxes',right,nearWall);
        break;
      }
      default:{
        f.near(left,farWall,['fridge','freezer'].map((kind,x)=>({kind,x,y:0,w:1,h:1,access:farAcc,extra:farFlip?{flip:true}:null})),false,3);
        f.put('shelf',right,farWall,3,1,farAcc,farFlip);
        f.sideRun(0,.5,'shelf',3);f.sideRun(1,.5,'shelf',3);
        const cols=area.w>=14?2:1,span=area.w>=14?3:2;
        for(let y=area.y+2;y<=area.y+area.h-3;y+=3){
          if(cols===2){
            const lx=area.x+2,rx=area.x+area.w-2-span;
            p._place('shelf',lx,y,span,1,{access:[0,1]});
            if(rx>=lx+span+2)p._place('shelf',rx,y,span,1,{access:[0,1]});
          }else p._place('shelf',area.x+Math.floor((area.w-span)/2),y,span,1,{access:[0,1]});
        }
        f.wallDevice('vendingIndoor',1-receive,nearWall,nearFlip);
        f.wallDevice('powerBank',receive,farWall,farFlip);
        f.framedWaiting(1-receive,nearWall,false,nearFlip);
      }
    }
  }

  return {quayKits, floorKit, fitActivities, fitShopFloor, fitShopFloorGround, shopDevice, fitHaijiao, fitAuditorium};
})();
if (typeof module !== 'undefined') module.exports = ShopLayout;
