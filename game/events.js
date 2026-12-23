// 只在抽取时收集现场，桥面、轨交和室内不能借用街道上的目标。
function eventTransit(){
  return !!rat.deck || (typeof newBayRoads!=='undefined'&&newBayRoads.inDriveway()) || (typeof BAYRAIL!=='undefined' && BAYRAIL.active());
}
function eventScene(){
  const transit=eventTransit();
  const nearby=(o,range)=>dist(o.x,o.y,rat.x,rat.y)<range*TILE;
  const local=(o,range)=>!transit && o.floor===G.floor && nearby(o,range);
  const cats=G.cats.filter(c=>local(c,10) && !c.dead && !c.onFire && c.stun<=0 && c.slideT<=0);
  const foods=G.foods.filter(f=>local(f,6) && lineOfSight(rat.x,rat.y,f.x,f.y));
  const walkers=transit || G.floor ? [] : G.npcs.filter(n=>!n.dead && !n.rail && !n.burning &&
    !n.launched && !['downed','slip','rage'].includes(n.state) && nearby(n,7) && lineOfSight(rat.x,rat.y,n.x,n.y));
  const people=walkers.filter(n=>n.carries && !n.dropped);
  const tools=G.items.filter(i=>local(i,8));
  const items=tools.filter(i=>i.cd>1 && i.left!==0);
  const tins=tools.filter(i=>i.id==='can' || i.id==='can2');
  const piles=G.poops.filter(p=>local(p,6) && !p.debris && p.deckY==null && p.grip>0);
  const sources=transit ? [] : SOURCES.filter(s=>local(s,7) && !s.obj?.broken && !s.owner?.broken &&
    (G.inBuilding ? s.buildingId===G.inBuilding.id && s.level===G.inBuilding.level : s.buildingId==null));
  const units=transit ? [] : (G.pursuit?.units || []).filter(u=>local(u,12));
  const fires=G.fires.filter(f=>local(f,9)&&TideFire.local(f));
  const traffic=!transit && !G.inBuilding && !G.floor && typeof CL3!=='undefined' && !!CL3.anyCarNear && CL3.anyCarNear(rat.x/TILE, rat.y/TILE, 14);
  const weather=!transit && !G.inBuilding && !G.floor && weatherOwnsEvents() ? G.weather.type : '';
  const rain=weather==='rain' || weather==='storm';
  const spots=[];
  if (!transit && G.foods.length<80){
    for (let i=0;i<12;i++){
      const a=rat.ang+i*TAU/12;
      const x=rat.x+Math.cos(a)*60, y=rat.y+Math.sin(a)*60;
      if (!isBlockedAt(x,y,12) && lineOfSight(rat.x,rat.y,x,y)) spots.push({x,y});
    }
  }
  return {cats,foods,people,walkers,tools,items,tins,piles,sources,units,fires,traffic,weather,rain,spots};
}

function hasStock(s){ return s.sources.some(src=>src.stock>0); }
function hasSnack(s){ return s.foods.length || s.people.length || hasStock(s); }
function canScatter(s){ return s.spots.length>=2; }
function scatter(s,types){
  for (const type of types){
    const spot=s.spots.splice(Math.floor(Math.random()*s.spots.length),1)[0];
    G.foods.push({...spot,type,floor:G.floor,born:0,pop:0,seed:rnd(0,TAU)});
    ring(spot.x,spot.y,FOOD[type].hex,4,32,.45);
  }
}
function feedGut(amount){ rat.gut=Math.min(CFG.gutMax,rat.gut+amount); }
function refill(amount){ rat.stamina=Math.min(CFG.staminaMax,rat.stamina+amount); }
function conceal(seconds){ rat.hidden=Math.max(rat.hidden,seconds); }
function usePouch(){
  if(rat.hero!=='hamster'||!rat.pouch||rat.gut>=CFG.gutEmpty)return;
  feedGut(rat.pouch);rat.pouch=0;rat.usedPouchUntil=G.t+4;
  addText(rat.x,rat.y-35,'取出存粮','#f1d997',14);
}
function eatIngredient(type,gain){
  if(rat.hero==='hamster'&&!rat.pouch&&rat.gut>=CFG.gutMax*.6){
    rat.pouch=Math.min(gain,CFG.eatGain);
    feedGut(gain-rat.pouch);
    addText(rat.x,rat.y-42,'存粮 +1','#f1d997',14);
  }else feedGut(gain);
  mixFood(type);
  if(FOOD[type]?.energy){
    refill(FOOD[type].energy);
    rat.tired=Math.max(0,rat.tired-.25);
  }
  Casebook.event('taste',type);
  Comedy.emit('eat',{kind:type});
  G.evt?.onEat?.(gain);
  questTick('eat');
  if(BLENDS.includes(pooType()))questTick('recipe');
}
function eventHint(){
  const e=G.evt;
  if(!e)return null;
  const burst=rat.charging&&availablePoopForce()===1&&['gong','chargeback'].includes(e.id);
  const text=e.short||e.label.split(' · ').pop();
  return {text,burst,show:burst||e.dur-G.evtT<3.6};
}
function mixFood(type){
  rat.gutTypes.push(type);
  if (rat.gutTypes.length>2) rat.gutTypes.shift();
}
function stunLocalCats(x,y,range,seconds,except){
  if (eventTransit()) return;
  for (const c of G.cats){
    if (c!==except && !c.dead && c.floor===G.floor && dist(x,y,c.x,c.y)<range*TILE && lineOfSight(x,y,c.x,c.y)){
      c.stun=Math.max(c.stun,seconds);
    }
  }
  ring(x,y,'#ffc976',5,range*TILE,.38);
}
function canFollowLaser(c,x,y){
  return G.pursuit ? CITYCATS.direct(c,x,y,true) : lineOfSight(c.x,c.y,x,y);
}
function lureCats(s,x,y){
  for (const c of s.cats){
    if (!canFollowLaser(c,x,y)) continue;
    Senses.decoy(c);c.state='lured'; c.laser=true; c.lureT=5; c.path=[{x,y}];
  }
  ring(x,y,'#ff6655',5,42,.55);
}

// 倍率只在事件存续时读取，不改角色配置，也不在结束时清掉道具效果。
const EVENTS = [
  {id:'coffee', group:'run', label:'咖啡上头 · 体力恢复翻倍', dur:12, stamina:2},
  {id:'relay', group:'run', label:'接力赛 · 冲刺冷却减半', dur:12, dash:2},
  {id:'rush', group:'run', label:'末班车要走了 · 跑步加速', dur:10, run:1.18},
  {id:'spring', group:'gut', label:'弹簧肚皮 · 蓄力速度翻倍', dur:12, charge:2},
  {id:'skate', group:'run', label:'脚底抹油 · 蓄力时照常跑', dur:12, freeMove:true},
  {id:'buffet', group:'gut', label:'深夜加餐 · 肚子持续补料', dur:10, when:()=>rat.gut<CFG.gutMax-15,
    tick(dt){ if(!G.inHole && !TIDE_RUNAWAY.active() && (typeof G3==='undefined' || !G3.catchState())) feedGut(4.5*dt); }},
  {id:'quiet', group:'sound', label:'铺上隔音棉 · 动静减半', dur:12, noise:.5},
  {id:'echo', group:'sound', label:'空巷回声 · 动静翻倍', dur:9, noise:2},
  {id:'sticky', group:'trap', label:'糯米吃多了 · 新便便更耐踩', dur:14, grip:2},
  {id:'pepper', group:'gut', label:'辣劲上来 · 连拉间隔减半', dur:10, cooldown:2},
  {id:'snore', group:'cat', label:'集体打盹 · 附近的猫睡着了', dur:4,
    when:s=>s.cats.length, apply(s){ for (const c of s.cats) c.stun=this.dur; }},
  {id:'alarm', group:'sound', label:'防盗铃响 · 噪音飙升', dur:6,
    when:s=>s.cats.length && G.noise<55, apply(){ addNoise(46,rat.x,rat.y); }},
  {id:'crumbs', group:'food', label:'纸袋破了 · 路人掉了吃的', dur:6,
    when:s=>s.people.length, apply(s){ npcDropFood(pick(s.people),0); }},
  {id:'magnet', group:'food', label:'一股香味 · 周围食物送到嘴边', dur:5,
    when:s=>s.foods.length, apply(s){
      for (const f of s.foods){ f.x=rat.x; f.y=rat.y; }
    }},
  {id:'stock', group:'loot', label:'夜班补货 · 附近容器各多一份', dur:6,
    when:s=>s.sources.length, apply(s){ for (const src of s.sources) src.stock++; }},
  {id:'search', group:'loot', label:'柜门没锁 · 翻找速度翻倍', dur:14, search:2,
    when:hasStock},
  {id:'repair', group:'loot', label:'维修班到场 · 附近道具冷却清零', dur:5,
    when:s=>s.items.length, apply(s){ for (const i of s.items) i.cd=0; }},
  {id:'mop', group:'trap', label:'保洁突袭 · 附近便便被清走了', dur:5,
    when:s=>s.piles.length, apply(s){
      for (const p of s.piles) G.poops.splice(G.poops.indexOf(p),1);
    }},
  {id:'hide', group:'cat', label:'纸袋扣头 · 猫暂时找不到你', dur:5,
    when:s=>s.cats.length && !rat.hidden, apply(){ rat.hidden=this.dur; }},

  // 冲刺、停步和蓄力会改变下一步选择。
  {id:'coupon',group:'run',label:'免单时段 · 冲刺不耗体力',dur:11,freeDash:true},
  {id:'stride',group:'run',label:'长跑鞋 · 单次冲刺更远',dur:10,dashLength:1.45},
  {id:'vanish',group:'run',label:'钻进影子 · 冲刺后短暂隐身',dur:10,onDash(){ conceal(.85); }},
  {id:'bell',group:'sound',label:'钥匙挂尾巴 · 冲刺噪音增加',dur:10,onDash(){ addNoise(22,rat.x,rat.y); }},
  {id:'battery',group:'run',label:'应急电池 · 停稳一秒回满体力',dur:14,
    tick(){ if (rat.still>=1) rat.stamina=CFG.staminaMax; }},
  {id:'statue',group:'cat',label:'木头鼠 · 站稳不动就能躲藏',dur:12,when:s=>s.cats.length,
    tick(){ if (rat.still>.65) conceal(.15); }},
  {id:'breath',group:'sound',label:'屏住呼吸 · 蓄力能消除噪音',dur:14,
    tick(dt){ if (rat.charging) G.noise=Math.max(0,G.noise-dt*65); }},
  {id:'pulse',group:'cat',label:'地板震颤 · 冲刺震晕身边的猫',dur:12,when:s=>s.cats.length,
    onDash(){ stunLocalCats(rat.x,rat.y,2.5,1); }},
  {id:'trade',group:'gut',label:'以力换粮 · 冲刺给肚子补料',dur:12,onDash(){ feedGut(10); }},
  {id:'runner',group:'run',label:'热身操 · 跑动能消除疲劳',dur:12,when:()=>rat.tired>.08,
    tick(dt){ if (rat.sprinting) rat.tired=Math.max(0,rat.tired-dt*.55); }},

  // 改变落点、滑行和蓄力回报。
  {id:'saver',group:'gut',label:'节粮日 · 每坨用料减半',dur:14,cost:.5},
  {id:'splash',group:'trap',label:'摊大饼 · 新便便铺得更开',dur:12,radius:1.4},
  {id:'cork',group:'gut',label:'软木塞 · 连拉也能夹得住',dur:12,apply(){ rat.slack=0; },onDrop(){ rat.slack=0; }},
  {id:'seat',group:'gut',label:'坐垫加热 · 拉完不再腿软',dur:12,onDrop(){ rat.slipT=0; rat.tired=0; }},
  {id:'chargeback',group:'trap',label:'满蓄奖励 · 蓄满拉完重置冲刺',dur:14,
    onDrop(p){ if (p.runny===1){ rat.dashCd=0; refill(25); } }},
  {id:'gong',group:'sound',label:'闷雷屁 · 蓄满能震晕猫',short:'闷雷屁 · 满蓄震晕猫',dur:14,when:s=>s.cats.length,
    onDrop(p){ if (p.runny===1) stunLocalCats(rat.x,rat.y,5,2.5); }},
  {id:'butter',group:'trap',label:'黄油地板 · 猫滑得更远',dur:14,when:s=>s.cats.length,slide:1.45},
  {id:'rebound',group:'trap',label:'滑倒返利 · 猫踩中就回满体力',short:'滑倒返利 · 猫摔你回体',dur:14,when:s=>s.cats.length,
    onSlip(){ refill(CFG.staminaMax); }},
  {id:'stink',group:'trap',label:'臭气扩散 · 猫踩中会熏晕同伴',dur:15,when:s=>s.cats.length>=2,
    onSlip(c){ stunLocalCats(c.x,c.y,4,2,c); }},
  {id:'carpet',group:'trap',label:'地毯吸水 · 旧便便滑力减弱',dur:6,when:s=>s.piles.some(p=>!p.washed),
    apply(s){ for (const p of s.piles) p.washed=1; }},

  // 食物和容器。奖励都经原有拾取、翻找流程结算。
  {id:'tasting',group:'food',label:'夜市试吃 · 奶酪辣椒掉在附近',dur:8,when:canScatter,
    apply(s){ scatter(s,['cheese','chili']); }},
  {id:'recipe',group:'food',label:'怪味拼盘 · 下一口混入荧光菇',dur:15,when:hasSnack,
    onEat(){ mixFood('glow'); G.evtT=0; G.evt=null; }},
  {id:'dessert',group:'food',label:'加大份 · 吃东西双倍填肚',dur:15,when:hasSnack,onEat(gain){ feedGut(gain); }},
  {id:'mint',group:'food',label:'薄荷糖 · 吃完暂时藏住气味',dur:14,when:hasSnack,onEat(){ conceal(3.5); }},
  {id:'water',group:'food',label:'运动饮料 · 吃一口消除疲劳和松弛',dur:14,when:hasSnack,
    onEat(){ rat.slack=rat.tired=rat.dazed=0; }},
  {id:'cracker',group:'food',label:'脆皮零食 · 每口都咔嚓作响',dur:13,when:hasSnack,onEat(){ addNoise(28,rat.x,rat.y); }},
  {id:'haul',group:'loot',label:'双层抽屉 · 翻找多掉一份',dur:15,when:hasStock,
    onSearch(f){ G.foods.push({...f,type:pick(Object.keys(FOOD)),seed:rnd(0,TAU)}); }},
  {id:'refund',group:'loot',label:'样品柜 · 翻找不扣库存',dur:13,when:hasStock,onSearch(f,src){ src.stock++; }},
  {id:'jack',group:'loot',label:'弹簧柜门 · 开柜会吓住附近的猫',dur:15,when:s=>hasStock(s)&&s.cats.length,
    onSearch(f){ stunLocalCats(f.x,f.y,5,2); }},
  {id:'light',group:'loot',label:'冷柜串味 · 附近容器下一份都是奶',dur:7,when:hasStock,
    apply(s){ for (const src of s.sources) if (src.stock) src.loot[0]='milk'; }},
  {id:'toys',group:'loot',label:'玩具展销 · 家用道具冷却加快',dur:14,when:s=>s.tools.length,itemRate:4},
  {id:'larder',group:'loot',label:'储备粮 · 罐头和饼干盒各加两份',dur:6,when:s=>s.tins.length,
    apply(s){ for (const i of s.tins) i.left=(i.left??3)+2; }},

  // 行人、追捕和现场状况。
  {id:'camera',group:'street',label:'上镜了 · 路人停下来围观',dur:6,when:s=>s.walkers.length>=2,
    apply(){ npcMakeCrowd(rat.x,rat.y,7*TILE,'event',1); }},
  {id:'whistle',group:'street',label:'虚惊一场 · 路人四散躲避',dur:5,when:s=>s.walkers.length,
    apply(s){ for (const n of s.walkers) npcPanic(n,1,false); }},
  {id:'picnic',group:'street',label:'散场派餐 · 路人手上多了食物',dur:8,when:s=>s.walkers.some(n=>!n.carries),
    apply(s){ for (const n of s.walkers) if (!n.carries){ n.carries=true; n.dropped=false; n.carry=pick(Object.keys(FOOD)); } }},
  {id:'traffic',group:'street',label:'夜间限速 · 附近车流减速',dur:11,when:s=>s.traffic,traffic:.45},
  {id:'parade',group:'street',label:'车队留距 · 跟车间隔加大',dur:10,when:s=>s.traffic,spacing:2},
  {id:'zoomies',group:'cat',label:'午夜疯跑 · 猫开始乱窜',dur:4,when:s=>s.cats.length,
    apply(s){ for (const c of s.cats){ c.spicy=false; c.chaos=this.dur; c.ang=rnd(0,TAU); } }},
  {id:'sleepy',group:'cat',label:'睡眼惺忪 · 猫追得更慢',dur:11,when:s=>s.cats.length,catSpeed:.65},
  {id:'laser',group:'cat',label:'声东击西 · 猫奔向你刚才的位置',dur:5,when:s=>s.cats.some(c=>canFollowLaser(c,rat.x,rat.y)),
    apply(s){ lureCats(s,rat.x,rat.y); }},
  {id:'siren',group:'chase',label:'对讲机串线 · 追兵暂停出招',short:'对讲机串线 · 追兵停手',dur:6,when:s=>s.units.length,
    apply(s){ for (const u of s.units){ u.attack=null; u.cooldown=this.dur; } }},
  {id:'strike',group:'chase',label:'换班时间 · 下一批追兵推迟到场',dur:9,when:s=>s.units.length,
    apply(){ G.pursuit.spawnIn+=this.dur; }},
  {id:'sprinkler',group:'fire',label:'喷淋开启 · 附近明火熄灭',dur:6,when:s=>s.fires.length,
    apply(s){ for (const f of s.fires) G.fires.splice(G.fires.indexOf(f),1); }},
  {id:'firebreak',group:'fire',label:'防火毯铺开 · 附近火点暂停蔓延',dur:6,when:s=>s.fires.length,
    apply(s){ for (const f of s.fires) f.spread=this.dur; }},
  {id:'raincoat',group:'weather',label:'雨声掩护 · 跑动时噪音快速消退',dur:12,when:s=>s.rain,
    tick(dt){ if (rat.sprinting) G.noise=Math.max(0,G.noise-30*dt); }},
  {id:'hail',group:'weather',label:'积水四溅 · 冲刺冲走脚边便便',dur:14,when:s=>s.rain && s.piles.length,
    onDash(){
      if (eventTransit()) return;
      for (let i=G.poops.length-1;i>=0;i--){
        const p=G.poops[i];
        if (p.floor===G.floor && !p.debris && p.deckY==null && dist(p.x,p.y,rat.x,rat.y)<2*TILE) G.poops.splice(i,1);
      }
    }},
  {id:'winter',group:'weather',label:'寒潮来袭 · 停步时体力停止恢复',dur:12,when:s=>s.weather==='snow',cold:true},
  {id:'mist',group:'weather',label:'雾里迷路 · 猫看不到就放弃追逐',dur:12,when:s=>s.weather==='fog' && s.cats.length,mist:true},
  {id:'gust',group:'weather',label:'顺风跑 · 沿风向加速',dur:14,when:s=>s.weather==='gale',tailwind:true},
  {id:'ashfall',group:'weather',label:'灰烬盖住污渍 · 旧便便不再打滑',dur:6,when:s=>s.weather==='ash' && s.piles.length,
    apply(s){ for (const p of s.piles) p.grip=0; }}
];

// 俯视版没有独立天气，保留风雨和月光。3D 的天气始终由 WX 管理。
const SKY_EVENTS = [
  {id:'wind', group:'sky', label:'穿堂风 · 灰尘四起', dur:10, apply(){ G.evtWind=1; }},
  {id:'rain', group:'sky', label:'阵雨过境 · 街面降温', dur:12, apply(){ G.evtRain=1; }},
  {id:'moon', group:'sky', label:'云开月明 · 猫看得更远', dur:11, apply(){ G.evtMoon=1; }}
];
function weatherOwnsEvents(){
  return typeof WX !== 'undefined' && !!WX?.update;
}
function activeEvents(scene=eventScene()){
  const pool = weatherOwnsEvents() ? EVENTS : EVENTS.concat(SKY_EVENTS);
  return pool.filter(e=>{
    if (rat.gut<CFG.gutEmpty && (e.group==='trap' || e.onDrop || e.charge || e.cooldown || e.freeMove || e.cost)) return false;
    return !e.when || e.when(scene);
  });
}

// 同一页面再来一局也接着轮换。优先没发生过的，再从最久没见的三项中抽。
const recentEvents = [];
function chooseEvent(scene){
  const eligible = activeEvents(scene);
  const fresh = eligible.filter(e=>!recentEvents.includes(e));
  const pool = fresh.length ? fresh : recentEvents.filter(e=>eligible.includes(e)).slice(0,3);
  const different = pool.filter(e=>e.group!==recentEvents.at(-1)?.group);
  const candidates = different.length ? different : pool;
  const groups = [...new Set(candidates.map(e=>e.group))];
  const group = pick(groups);
  const e = pick(candidates.filter(e=>e.group===group));
  const i = recentEvents.indexOf(e);
  if (i>=0) recentEvents.splice(i,1);
  recentEvents.push(e);
  return e;
}

function updateEvents(dt){
  // The surface crowd and the traffic below share map coordinates only.
  if(typeof newBayRoads!=='undefined'&&newBayRoads.inDriveway()){
    if(G.evt){G.evt=null;G.evtT=0;clearEventState();}
    return;
  }
  if (G.evt){
    G.evtT = Math.max(0,G.evtT-dt);
    if (G.evtT>0) G.evt.tick?.(dt);
    if (!G.evtT){ G.evt=null; clearEventState(); }
    return;
  }
  G.evtNext -= dt;
  if (G.evtNext>0 || G.over || G.inHole || G.inPipe || G.inBuilding?.riding || TIDE_RUNAWAY.active() ||
      (typeof G3!=='undefined' && G3.catchState())) return;
  const scene = eventScene();
  const e = chooseEvent(scene);
  G.evt=e; G.evtT=e.dur; G.evtNext=rnd(11,18);
  e.apply?.(scene);
  // 效果开始时交代一次，避免持续占用快讯栏。
  if (!weatherOwnsEvents()) addText(rat.x,rat.y-52,e.label,'#b8c8d8',12);
}

function clearEventState(){
  if (!weatherOwnsEvents()) G.evtWind=G.evtRain=0;
  G.evtMoon=G.evtQuiet=0;
}
