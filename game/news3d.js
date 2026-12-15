/* 潮湾快讯。只接收模拟层已经发生的事，不从播报反推物损。 */
const CITY_NEWS = (function(){
  const headlines = {
    boom:[
      '爆炸震动街区','爆炸现场散落碎片','巨响传来，现场确认发生爆炸','爆炸冲击波扫过街面',
      '爆炸在地面留下焦痕','爆炸现场腾起黑烟','轰鸣过后，现场一片狼藉','爆炸碎片四散，留意落点',
      '一声巨响震动街区','爆炸点附近请绕行','街区传出爆炸声','爆炸冲击波卷起尘土'
    ],
    chain:['爆炸接二连三','前一声没停，下一声又响了','接连发生爆炸','多次爆炸，现场仍有余烟','爆炸声响成一串','爆炸接连震动街区'],
    lightning:['雷电击中地面','闪电在地面留下一圈焦痕','雷声紧跟着白光落下','地面遭雷击，注意落雷预警','闪电落地，碎石飞溅'],
    chaos:['事故密集，理赔热线繁忙','多起险情相继传来','潮湾保险启动集中查勘','查勘员忙着核对现场','报案电话响个不停'],
    poops:['清洁队接到便便订单','地面出现可疑的棕色物体','保洁员申请加班费','现场取样只用了一张纸','保洁队提醒当心脚下'],
    drips:['地上留下点点污渍','清洁队沿着滴痕找到了线索','零星污渍也要逐笔登记'],
    catSlips:['涉事猫否认失足，称正在进行战术滑行','猫爪急刹，没刹住','家猫四脚打滑','猫在便便上滑出漂亮弧线','猫的落脚点选错了'],
    catTrip:['猫称已成功刹车，路人不同意','双方对刹车距离存在较大分歧'],
    skating:['市民自发组建临时花样滑冰队','裁判打出满分，随后也失去平衡'],
    flush:['本次投递已被原路退回','马桶拒绝签收，现已退至门口'],
    sofaWash:['沙发将于彻底晾干后恢复接待','坐垫翻面方案遭保洁否决'],
    tableWash:['整桌撤菜，账单照上','餐桌消毒，筷子先行撤离'],
    linenWash:['被窝发现不明暖源','床单已撤下，证词仍在发酵'],
    caseWash:['行李尚未抵达，气味已提前到港','奶酪出箱，行李留堂'],
    robot:['智能家居首次实现全屋均匀覆盖','扫地机器人坚持称已覆盖每个角落'],
    dirtyMop:['保洁已将一小块污渍拖成一大块'],
    footprints:['寻人启事，失主请沿本人脚印原路返回'],
    fanSplat:['风扇开到三档，墙面换了新色号'],
    wedding:['婚礼合照多出一位，双方亲友都不认识'],
    copy:['公司查获十六份臀印，原件在逃'],
    officeChair:['员工未离开工位，已抵达隔壁部门'],
    shopping:['购物车自行补货，货架表示不便回应'],
    vending:['售货机连出八件，顾客还在找零钱'],
    escalator:['不明物体搭上扶梯，暂时无人认领'],
    treadmill:['猫鼠追逐赛，两位选手共跑出零米'],
    turnstile:['追兵被困旋转门，追捕取得周期性进展'],
    taxiPark:['出租车打滑入库，司机坚称练过'],
    order:['外卖从天而降，收件人坚称没下单'],
    bikeRack:['一声车铃响，整排单车开始鞠躬'],
    bagTrip:['行李抵达转盘，乘客从里面出来了'],
    buffet:['本店今日提前结束自助餐供应','厨师确认这道菜不在菜单上'],
    profit:['潮湾保险宣布本季度利润再创新高'],
    influence:['专家称这只老鼠的经济影响力超过部分上市公司'],
    snack:['全市进入紧急状态，当事鼠正在吃东西'],
    carSlips:['一坨不明物体掌握了早高峰的主动权','轮胎压中便便，车辆打滑','路面打滑，司机忙打方向','车轮失去抓地力','司机申请调取路面录像'],
    carCrashes:['事故车辆确认报废','拖车接到新订单','事故车进入报废清单','维修报价单改成了报废单','车主开始翻保单'],
    catHits:['车辆撞到猫','猫与车发生碰撞','道路上发生撞猫事故'],
    railCat:['列车撞到了追击猫','轨行区发生撞猫事故'],
    railPassenger:['乘客滑落轨道，被列车撞飞','站台乘客滑倒，列车事故已报案'],
    ownerHits:['住户遭遇交通事故','车辆撞到住户','住户在车道上出事了'],
    npcStartles:['路人被吓了一跳','街上传来一声惊呼','路人直呼吓得够呛','目击者表示毫无心理准备'],
    npcSteals:['随身食物不翼而飞','食物失主报了案','路人手里的吃的被抢了','一眨眼，手里的点心没了'],
    npcSlips:['行人踩滑，姿势不详','路人没躲开脚下那一坨','行人滑倒，鞋底留下证据','有人在平地上摔了一跤'],
    npcHitsMine:['行人事故进入理赔流程','行人受波及，已报案','行人事故新增一笔赔付'],
    ownerSlips:['追兵一脚踩空','追捕遇阻，追兵滑倒','追兵没防住脚下的陷阱','追兵滑倒，追捕短暂停顿'],
    broken:['物件损坏，已登记','物损清单又添一笔','现场物件需要更换','查勘员拍下损坏现场','维修队收到新工单'],
    building:['原一楼住户现已获得露天庭院','整栋楼进入定损清单','建筑倒塌，原址只剩废墟'],
    wallsBroken:['墙上多了个大洞','墙体破损，两边通了','墙被撞穿，新增一条近路','施工队赶来补墙','房屋平面图需要重画'],
    rail:['本次延误原因体积小于一个鸡蛋','出轨列车撞坏铁轨，线路停运','列车侧滑脱轨，检修队赶往现场'],
    train:['列车碾过积污打滑出轨','列车打滑脱轨，车厢受损','车轮打滑，出轨列车需要检修'],
    cleanup:['公共设施需要复位','街面设施被碰倒','设施复原费用已入账'],
    escape:['有关部门表示目标仍在掌控范围之外','围捕落空，目标挣脱','追兵眼看着目标溜走','追捕现场上演绝地脱身'],
    fire:['明火开始蔓延','多处火点亮起','火势扩大，当心附近可燃物','查勘员提醒远离明火'],
    crowd:['人群陷入恐慌','街上有人慌忙逃跑','行人四散，路口请慢行'],
    clear:['天空放晴，能见度回升','云层散开，雨具可以收了'],
    rain:['降雨到来，露天火势受抑','雨点落下，路面开始变湿','雨水落下，车轮抓地力下降'],
    storm:['雷暴抵达，注意地面闪光','强降雨伴随雷电','雷云压境，留意落雷点'],
    fog:['雾气漫上街头','能见度下降，留意来车','浓雾笼罩潮湾'],
    snow:['雪花飘落，路面易滑','降雪开始，留意刹车距离','积雪将降低车轮抓地力'],
    ash:['灰烬飘落，注意火势','灰烬随风飘散','空气干燥，明火更容易蔓延'],
    gale:['强风过境，注意下风处','风势增强，火势可能加快蔓延','大风吹过潮湾']
  };
  const lead=new Set(['catSlips','catTrip','flush','sofaWash','tableWash','linenWash','caseWash',
    'robot','buffet','skating','building','rail','escape','carSlips']);
  const onSite=new Set(['flush','sofaWash','tableWash','linenWash','caseWash','buffet','snack','robot',
    'dirtyMop','footprints','fanSplat','wedding','copy','officeChair','shopping','vending','escalator',
    'treadmill','turnstile','taxiPark','order','bikeRack','bagTrip']);
  const updates=['老城区发现一坨不明物体。','已有三名市民前往确认。','三名市民均已滑倒。','专家回应暂不建议第四名市民前往确认。'];
  const bags=new Map(), last=new Map();
  function headline(topic){
    const lines=headlines[topic];
    if(lines.length===1)return lines[0];
    let bag=bags.get(topic);
    if (!bag?.length){
      bag=lines.filter(line=>line!==last.get(topic));
      bags.set(topic,bag);
    }
    const first=lead.has(topic)&&!last.has(topic);
    const line=bag.splice(first?0:Math.floor(Math.random()*bag.length),1)[0];
    last.set(topic,line);
    return line;
  }

  function district(x,z){
    if (TIDE_SITE.airfield(x,z)) return '白帆机场';
    return CITY3D.districtAt(x,z)?.name || '潮湾市';
  }
  function place(x,y,floor){
    if (G.inBuilding) return (G.inBuilding.building?.name || "室内")+' '+(G.inBuilding.level+1)+'层';
    if (floor===1) return '阁楼';
    return district(x/TILE,y/TILE);
  }

  const pending=new Map(), aired=new Map();
  let run, next, weather, escapes, fires, panics, series;
  function syncRun(){
    if (run===G.pursuit) return;
    run=G.pursuit;
    pending.clear(); aired.clear();
    next=0; weather=G.weather.type; escapes=fires=panics=0; series=null;
  }
  // 同类短时间内合并，留出一秒收齐连锁事故。积压的过时消息直接丢弃。
  function queue(topic, priority, fields={}){
    syncRun();
    if (G.t-(aired.get(topic)??-100)<(topic==='boom'?14:21)) return;
    let job=pending.get(topic);
    if (!job || G.t-job.at>16){
      job={topic,priority,at:G.t,count:0,amount:0,where:fields.where,object:fields.object};
      pending.set(topic,job);
    }
    job.priority=Math.max(priority,job.priority);
    job.count++;
    job.amount+=fields.amount||0;
    if (fields.where!==job.where) job.where='潮湾市';
    if (fields.object!==job.object) job.object=null;
    if(onSite.has(topic)||fields.spot){
      const spot=fields.spot||place(rat.x,rat.y,G.floor);
      job.spot=job.spot&&job.spot!==spot?'潮湾市':spot;
    }
    return job;
  }
  function claim(key,kind,amount,label,at,root){
    const topic=kind==='train' && key==='catHits'?'railCat':kind==='train' && key==='npcHitsMine'?'railPassenger':
      key==='broken' && kind==='building'?'building':key;
    if (!headlines[topic]) return;
    const priority=topic==='catTrip'||topic==='building'||topic==='rail'?4:
      amount>=2000||lead.has(topic)?3:amount>=100?2:1;
    let spot=null;
    if(at&&Number.isFinite(at.x+at.z)){
      // Trains and street traffic keep moving while the player is indoors.
      const outside=at.scope==='street'||at.scope==='metro'||kind==='train'||
        ['rail','train','carCrashes','carSlips'].includes(key);
      spot=outside?district(at.x,at.z):place(at.x*TILE,at.z*TILE,G.floor);
    }else if(root?.kind==='drop'&&['catSlips','npcSlips','ownerSlips','poops','carSlips'].includes(key)){
      spot=root.where;
    }
    queue(topic,priority,{amount,spot,object:key==='broken'||key==='carCrashes'?label:null});
  }
  function special(topic,at){
    if(!headlines[topic])return;
    const priority=topic==='snack'||topic==='influence'?5:topic==='footprints'?1:4;
    queue(topic,priority,at?{spot:place(at.x,at.y,at.floor)}:{});
  }
  // Only a confirmed three-person incident gets a four-part retrospective.
  // Store the source title alone so a bulletin never retains a live actor.
  function serial(title){
    syncRun();
    if(!series)series={title,index:0};
  }
  function issuePart(){
    const i=series.index++,text=updates[i];
    const sub='连续报道 '+(i+1)+' / '+updates.length+'  ·  '+series.title;
    CX.news(text,sub,'chaos','#ffb060').topic='serial';
    TideChannel.broadcast('serial',text,sub,'老城区',series.index===updates.length);
    G.pursuit.incidents.push({time:Math.floor(G.livedTime),text,sub});
    next=G.t+4.5;
  }
  function blast(x,y,floor,out,lightning){
    const job=queue(lightning?'lightning':'boom',4,{where:place(x,y,floor)});
    if (!job) return;
    job.cars=(job.cars||0)+out.cars;
    job.damage=(job.damage||0)+out.objs+out.walls;
    job.people=(job.people||0)+out.npcs+out.owners;
    job.cats=(job.cats||0)+out.cats;
  }
  function publish(job){
    const {topic,count,amount,where,object}=job;
    let kind='boom', color='#ffb060', detail=[];
    if (topic==='lightning' || WX.types().includes(topic)){
      kind='weather'; color='#a8d8ff';
    } else if (topic==='chaos' || topic==='fire'){
      kind='chaos'; color='#ff7a5a';
    }
    if (topic==='boom' || topic==='lightning'){
      if (count>1) detail.push(count+(topic==='boom'?'次爆炸':'次雷击'));
      if (job.cars) detail.push('车辆受冲击 '+job.cars+' 车次');
      if (job.damage) detail.push('物损 '+job.damage+' 处');
      if (job.people) detail.push(job.people+' 人受波及');
      if (job.cats) detail.push(job.cats+' 只猫受波及');
    } else if (amount){
      if (object) detail.push(object);
      if (count>1) detail.push('合并 '+count+' 笔');
      detail.push('定损 ¥'+amount.toLocaleString('zh-CN'));
    } else if (topic==='escape') detail.push('本局第 '+escapes+' 次');
    else if (topic==='fire') detail.push('发现 '+job.total+' 处火点');
    const line=headline(topic==='boom' && count>1?'chain':topic);
    const item=CX.news((where?where+' · ':'')+line,detail.join('，'),kind,color);
    item.topic=topic;
    TideChannel.broadcast(topic,line,item.sub,where||job.spot);
    aired.set(topic,G.t);
    next=G.t+6;
  }
  function update(){
    if (!G.pursuit || G.over) return;
    syncRun();
    if (weather!==G.weather.type){
      pending.delete(weather);
      weather=G.weather.type;
      if (headlines[weather]) queue(weather,3);
    }
    if (run.escapes>escapes){ escapes=run.escapes; queue('escape',3); }
    if (G.fires.length>=4 && fires<4){
      const job=queue('fire',3);
      if (job) job.total=G.fires.length;
    }
    fires=G.fires.length;
    if (G.npcPanics>=panics+4){ panics=G.npcPanics; queue('crowd',2); }
    // 轨道、桥面不运行街区的 CX.update，也要让旧快讯按时离开。
    while (G.news.length && G.t-G.news[0].t>=9.5) G.news.shift();
    if (G.t<next || document.body.classList.contains('pursuit-alert')) return;
    if(series&&series.index<updates.length){
      if(!G3.catchState()&&G.t-(G.killfeed?.at(-1)?.t??-100)>=3.6)issuePart();
      return;
    }
    let best;
    for (const [key,job] of pending){
      const age=G.t-job.at;
      if (age>16){ pending.delete(key); continue; }
      if (age<1) continue;
      if (!best || job.priority>best.priority) best=job;
    }
    if (best){ pending.delete(best.topic); publish(best); }
  }
  return {claim,blast,special,serial,alert:()=>queue('chaos',3),update};
})();
