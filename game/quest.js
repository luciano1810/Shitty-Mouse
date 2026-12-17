// 短任务可以换题。地区挑战始终并行，换题、翻页、存档都不改理赔账本。
const QUESTS = [
  // id、类别、案名、各阶段 [实际触发事件、次数、提示]、适用环境、印章数。
  ['taste','肚子','第一张账单',[['eat',1,'吃一口食物'],['poop',1,'拉一坨']], 'home',1],
  ['poop','肚子','勤快的住客',[['poop',4,'拉 4 坨']], 'any',1],
  ['runny','肚子','蓄势待发',[['runny',2,'蓄力拉 2 坨稀的']], 'any',1],
  ['recipe','肚子','怪味拼盘',[['recipe',1,'吃出一种混合口味'],['mixDrop',1,'拉一坨混合口味']], 'food',2],
  ['drip','肚子','一路留痕',[['drip',5,'漏 5 滴']], 'walk',2],
  ['chain','家猫','趁猫没站稳',[['chain',1,'趁猫滑倒再拉一坨']], 'cats',2],
  ['slip','家猫','脚下一滑',[['slip',1,'让猫滑倒']], 'cats',1],
  ['chaos','家猫','辣到炸毛',[['chaos',1,'让猫踩到辣椒便便']], 'cats',2],
  ['catcar','家猫','追尾巴',[['catcar',1,'把猫引到车流中被撞']], 'road',3],
  ['lose','家猫','转角之后',[['lose',1,'甩开追兵']], 'cats',2],
  ['lure','家猫','声东击西',[['lure',1,'用声响引开追猫']], 'cats',2],
  ['carslip','车流','轮胎失控',[['carslip',1,'让一辆车打滑']], 'road',2],
  ['carcrash','车流','报废单',[['carcrash',1,'引发一次车辆报废']], 'road',2],
  ['carover','车流','沿线施工',[['carover',3,'在车道上留 3 坨']], 'road',1],
  ['terrace','车流','天降横祸',[['terrace',1,'从二楼露台拉到路上']], 'attic',2],
  ['npcsteal','路人','顺手牵食',[['npcsteal',2,'从人手里抢食 2 次']], 'people',2],
  ['npcscream','路人','吓一大跳',[['npcscream',3,'吓到路人 3 次']], 'people',1],
  ['npcslip','路人','小心地滑',[['npcslip',1,'让一名路人滑倒']], 'people',1],
  ['crowd','路人','上镜时刻',[['crowd',1,'引来 3 人围观']], 'street',2],
  ['npcroad','路人','突发路况',[['npcroad',1,'引发一宗行人交通事故']], 'road',3],
  ['wake','住户','扰人清梦',[['wake',1,'吵醒一名住户']], 'sleep',1],
  ['ownerslip','住户','扫把失灵',[['ownerslip',1,'让住户或追兵踩滑']], 'owner',2],
  ['ownercar','住户','追过界了',[['ownercar',1,'让追出门的住户被车撞']], 'oldRoad',3],
  ['escape','住户','溜之大吉',[['escape',1,'甩开住户']], 'host',2],
  ['rebel','生存','最后一口',[['rebel',1,'被抓后挣脱']], 'any',2],
  ['cityact','街区','碰什么都响',[['cityact',2,'使用 2 次街区或室内设施']], 'city',1],
  ['citysearch','街区','搜刮柜台',[['citysearch',2,'在街区或楼内翻出 2 份食物']], 'shops',1],
  ['citytrip','轨交','搭个便车',[['citytrip',1,'乘列车，在另一站下车']], 'metro',1],
  ['commuter','轨交','车厢派对',[['cabinDrop',1,'在车厢内拉一坨'],['citytrip',1,'在另一站下车']], 'metro',2],
  ['cart','物理','借力打力',[['kick',1,'推动一辆车或踢开杂物'],['domino',1,'用滚动物件撞坏设施']], 'loose',2],
  ['machines','工地','开工大吉',[['machine',2,'在工地操作 2 次机械']], 'site',2],
  ['checkin','机场','第一次出远门',[['jetway',1,'走进廊桥'],['board',1,'沿廊桥走进停靠的客机']], 'checkin',2],
  ['seat','机场','靠窗的位置',[['seat',1,'找个空座位坐下']], 'air',2],
  ['combo','理赔','一石三鸟',[['combo',1,'一宗事故产生 3 笔定损']], 'any',3]
];

const Assignments=(()=>{
  const byId=new Map(QUESTS.map(row=>[row[0],row]));
  let recent=[],stamps=0,log=[],shown=0,hidden=false,started=false,guide=[];
  function area(){
    const here=G.inBuilding,rail=Tide.railState(),x=rat.x/TILE,z=rat.y/TILE;
    const street=!here&&!G.floor&&!rail&&!rat.deck&&!G.inPipe;
    const home=street&&x<99&&z<94&&x>=0&&z>=0;
    const walk=!rail&&!G.inPipe&&!here?.riding&&!rat.deck;
    const [ax,az]=TIDE_SITE.terminal.entrance;
    const airport=here?.building?.airport||street&&Math.hypot(x-ax,z-az)<58;
    const air=airport&&TIDE_T1.gates.some(g=>TIDE_STRUCTURE.available(g.id));
    const shops=walk&&!G.floor&&SOURCES.some(a=>a.city&&a.stock>0&&(!here?!a.buildingId:a.buildingId===here.id&&a.level===here.level));
    const owner=G.pursuit.level>=2&&walk,host=owner&&G.owners.some(o=>!o.dead&&o.floor===G.floor&&dist(rat.x,rat.y,o.x,o.y)<26*TILE);
    const metro=rail?(!rail.train?.disabled&&CITY3D.railways.some(l=>!BAYTRACK.fault(l))):
      street&&CITY3D.stations.some(st=>Math.hypot(st.entrance.x-x,st.entrance.y-z)<22);
    return {any:true,home,walk,metro,air,checkin:air&&!TIDE_AIRPORT.state().walkGate,shops,
      food:walk&&!air,road:street||!!rat.deck,oldRoad:home&&host,host,owner,
      attic:!here&&G.floor===1,street,cats:walk,sleep:host&&G.owners.some(o=>o.state==='sleep'),
      people:!!rail||!G.floor&&G.npcs.some(n=>!n.dead),city:walk&&!home&&!G.floor&&!air,
      site:street&&CITY3D.worksite.contains(x,z,3)&&SITE3.state().vehicles.some(o=>!o.broken),
      loose:walk&&TideDynamics.hasTargets()};
  }
  function start(origin){
    started=true;
    const intro=origin==='airport'?'checkin':'taste';
    // 老城开局前 3 步顺滑引导：客厅起手 -> 出门马路让车打滑 -> 探索街区/商场设施
    guide=origin==='airport'?[]:['carslip','cityact'];
    choose(!Casebook.known(intro)?intro:null);
  }
  function choose(id){
    const a=area();
    let pickId=id;
    if(!pickId && guide.length){
      while(guide.length){
        const nextId=guide.shift();
        if(nextId!==G.quest?.id && byId.has(nextId)){pickId=nextId;break;}
      }
    }
    let pool=QUESTS.filter(r=>a[r[4]]&&r[0]!==G.quest?.id&&r[0]!=='taste');
    const available=pool.filter(r=>!recent.includes(r[0]));
    if(available.length)pool=available;
    const local=pool.filter(r=>['metro','air','checkin','attic','site','shops','loose'].includes(r[4]));
    if(local.length&&Math.random()<.68)pool=local;
    const fresh=pool.filter(r=>!Casebook.known(r[0]));
    if(fresh.length)pool=fresh;
    const row=byId.get(pickId)||pick(pool);
    G.quest={id:row[0],stage:0,progress:0,done:false};
    recent.push(row[0]);if(recent.length>7)recent.shift();
    G.questHold=0;shown=G.t+6;
  }
  function tick(event,n=1){
    const q=G.quest;
    if(!started||!q||q.done||!G.running||G.over||G3.paused||!G3.started||n<=0)return;
    const row=byId.get(q.id),stages=row[3],[key,need]=stages[q.stage];
    if(key!==event)return;
    q.progress=Math.min(need,q.progress+n);
    shown=G.t+4;
    if(q.progress<need)return;
    if(q.stage+1<stages.length){q.stage++;q.progress=0;return;}
    q.done=true;G.questHold=3;G.questsDone++;stamps+=row[5];
    log.unshift([row[2],row[5],Math.floor(G.livedTime)]);
    Casebook.stamp(row[0],row[5]);
    sfx.quest();
  }
  function update(dt){
    if(!started||G.over||!G.running||!G.quest?.done)return;
    G.questHold=Math.max(0,G.questHold-dt);
    if(!G.questHold)choose();
  }
  function offers(){
    if(!started||!G3.paused||G.over)return new Set();
    const a=area();
    return new Set(QUESTS.filter(q=>q[0]!==G.quest?.id&&a[q[4]]).map(q=>q[0]));
  }
  function accept(id){
    if(offers().has(id)){guide=[];choose(id);}
  }
  function command(op){
    if(!started||!G3.paused||G.over)return;
    if(op==='swap'){guide=[];choose();}
    if(op==='hide'){hidden=!hidden;shown=G.t+6;localStorage.setItem('tide.quietTasks',hidden?'1':'0');}
  }
  function card(full=false){
    const q=G.quest;
    if(!q||!started||!full&&(hidden||G.t>=shown))return null;
    const [,group,name,steps,,reward]=byId.get(q.id),[,need,text]=steps[q.stage];
    return {group,name,text,need,reward,step:q.stage+1,steps:steps.length,
      progress:q.progress,done:q.done,hidden};
  }
  function reset(){
    recent=[];guide=[];
    started=false;hidden=localStorage.getItem('tide.quietTasks')==='1';
    G.quest=null;G.questsDone=stamps=shown=0;log=[];
  }
  return {start,reset,tick,update,command,card,offers,accept,quiet:()=>hidden,summary:()=>({stamps,log,task:card(true),count:G.questsDone||0})};
})();
function questTick(id,amount){Assignments.tick(id,amount);}
