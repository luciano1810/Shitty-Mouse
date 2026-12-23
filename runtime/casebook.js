// District challenges are automatic and independent of the rotating short assignment.
// Use stable IDs and plain summaries only. No simulation objects go into user preferences.
const Casebook=(()=>{
  const key='tide.casebook.v1';
  const challenges=[
    ['old','老城 · 尾巴差一点','让追来的猫滑倒，再钻进鼠洞'],
    ['mall','商场 · 跨层作案','同一商场两层各翻出食物并闯祸，再离开'],
    ['rail','轨交 · 差一站','带猫上车，换站下车后甩开它'],
    ['site','南港 · 开工了','操作机械，让它引发连续物损'],
    ['airport','白帆 · 行李先走','用行李车撞坏设施，再进客舱就座'],
    ['crash','白帆 · 鼠机失控','在 T1 和客机找齐飞行笔记，自己飞上天，再捣乱'],
    ['plant','核电站 · 毁掉整个城市','咬断 01 号冷却线并咬破 02 号冷却管，糊住叶轮引开值班员，再短路主控踩下红钮逃出南门'],
    ['shipwreck','帆影 · 同舟共沉','乘上潮声号，在甲板闯祸引开船员，再溜进驾驶室捣乱'],
    ['commercial','骑楼 · 巨幕首映','在骑楼影院或露天银幕投出巨幕鼠影，并在夜市引发 3 人连环中招'],
    ['west','西关 · 社区公敌','用菜园洒水器淋湿追兵或猫，搅乱 1 场社区奇遇，再钻进西关鼠洞'],
    ['downtown','新城 · 黄金时段','抢镜电视台直播车、在雕塑台完成当代艺术，并搅乱 1 场 CBD 奇遇'],
    ['banyan','榕荫 · 棋王退场','搅乱 1 场榕荫奇遇、用篮球砸中猫或追兵，并引爆 1 次面粉袋白雾'],
    ['mirror','镜湖 · 文明游园','冒充 1 次博物馆化石、用医院推床或喷泉整蛊追兵/猫，并搅乱 1 场镜湖奇遇'],
    ['industrial','南港 · 质检合格','用传送带或电磁吸盘整蛊追兵/猫、拧爆 1 次冷库急冻阀，并搅乱 1 场工业区奇遇'],
    ['waterfront','东埠 · 鲜味风暴','解放 1 次活鱼缸、拉响远洋雾笛或香槟救生圈整蛊追兵/猫，并搅乱 1 场东埠奇遇'],
    ['village','鹭湾 · 渔村霸主','敲响鹭湾戏台大锣、用大渔网或盐山雪崩整蛊追兵/猫，并搅乱 1 场渔村奇遇'],
    ['cape','清岬 · 珍稀物种','完成观鸟站一级保护水鼠伪装、启动海洋研究院十级造浪池，并搅乱 1 场湿地奇遇'],
    ['strand','望潮 · 荒诞假期','用灯塔发报机发假 SOS、用黑胶大转盘甩飞追兵/猫，并搅乱 1 场望潮奇遇'],
    ['sailNorth','白帆北 · 实习船长','放飞北角灯塔探空气球、启动救生艇滑坡或踢翻钓鱼佬鱼桶，并搅乱 1 场白帆北奇遇'],
    ['sailCity','白帆中心 · 阳春白雪','启动帆船会馆 12 级测风风机、用布谷鸟花钟或指挥台整蛊追兵/猫，并搅乱 1 场白帆中心奇遇']
  ];
  const isMall=b=>!!(b&&(b.complex||(b.kind==='mall'&&(b.district==='commercial'||b.district==='cape-strand')&&b.floorCount>=4)));
  const achievements=createAchievements(QUESTS,challenges);
  let data,run;
  function book(){
    if(data)return data;
    let raw;
    try{raw=JSON.parse(localStorage.getItem(key));}catch(_){}
    const integer=v=>Number.isSafeInteger(v)&&v>=0?v:0;
    const valid=(rows,list)=>Array.isArray(rows)?[...new Set(rows.filter(id=>list.some(r=>r[0]===id)))]:[];
    const best={};
    for(const id of ['loss','drop','chain','longest','escape','paid']){
      const v=raw?.best?.[id];
      best[id]={value:integer(v?.value),note:typeof v?.note==='string'?v.note.slice(0,54):''};
    }
    if(!raw)for(const entry of loadScores()){
      if(entry.s>best.loss.value)best.loss={value:entry.s,note:'往期案件'};
      if(entry.payout>best.paid.value)best.paid={value:entry.payout,note:'往期案件'};
    }
    const known=valid(raw?.known,QUESTS);
    const unlocked=Array.isArray(raw?.unlocked)?[...new Set(raw.unlocked.filter(id=>achievements.byId.has(id)))]:[];
    data={best,rounds:integer(raw?.rounds),tasks:Math.max(integer(raw?.tasks),known.length),stamps:integer(raw?.stamps),
      breeds:valid(raw?.breeds,Object.entries(CATS)),lines:valid(raw?.lines,CITY3D.railways.map(l=>[l.id])),
      known,unlocked,districts:valid(raw?.districts,challenges)};
    if(achievements.collect(data,null).length)save();
    return data;
  }
  function save(){localStorage.setItem(key,JSON.stringify(book()));}
  function reset(){
    run={done:new Set(),taskIds:new Set(),medalStart:0,medalUntil:0,longestDrop:0,mix:new Set(),tastes:new Set(),shops:new Map(),lastMall:null,airport:false,pranks:0,airborne:null,
      ride:null,hide:false,losses:0,banner:null,newBadges:[],newBest:[],completed:false,
      commercialCinema:false,commercialChain:0,westSoak:false,westEvent:false,westHole:false,
      downtownLive:false,downtownArt:false,downtownEvent:false,
      banyanEvent:false,banyanDunk:false,banyanFlour:false,
      mirrorFossil:false,mirrorTrick:false,mirrorEvent:false,
      indDevice:false,indCryo:false,indEvent:false,
      wfTank:false,wfHorn:false,wfEvent:false,
      villageGong:false,villageTrap:false,villageEvent:false,
      capeBird:false,capeWave:false,capeEvent:false,
      strandMorse:false,strandVinyl:false,strandEvent:false,
      sailNorthBalloon:false,sailNorthTrick:false,sailNorthEvent:false,
      sailCityWind:false,sailCityTrick:false,sailCityEvent:false,
      region:null,longest:0,anecdotes:{}};
    Assignments.reset();Evidence.reset();
  }
  function tell(title,text){
    if(Assignments.quiet())return;
    run.banner={title,text,until:G.t+3};
  }
  // Merge simultaneous unlocks into one short notice, preserving the task/challenge
  // banner. The report retains every unlock even with HUD hints muted.
  function announce(ids){
    if(!ids.length)return;
    if(run.medalUntil<=G.t)run.medalStart=run.newBadges.length;
    run.newBadges.push(...ids);
    run.medalUntil=Assignments.quiet()?0:G.t+3;
  }
  function medal(){
    if(!run||G.t>=run.medalUntil||Assignments.quiet())return null;
    const count=run.newBadges.length-run.medalStart;
    return achievements.byId.get(run.newBadges.at(-1)).name+(count>1?'  +'+(count-1):'');
  }
  function award(id){
    if(!achievements.unlock(book(),id))return;
    announce([id]);save();
  }
  function anecdote(id,value=1){
    if(!run||run.completed||G.over||!G3.started||!G.running)return;
    const badge=achievements.byId.get(id);
    if(badge?.group!=='奇闻轶事')return;
    if(id==='civil'||id==='equal'){
      const b=book(),seen=id==='civil'?b.lines:b.breeds;
      if(seen.includes(value))return;
      const valid=id==='civil'?CITY3D.railways.some(l=>l.id===value):Object.prototype.hasOwnProperty.call(CATS,value);
      if(!valid)return;
      seen.push(value);
      if(seen.length>=badge.goal)award(id);
      else save();
    }else if(value>(run.anecdotes[id]||0)){
      run.anecdotes[id]=value;
      if(value>=badge.goal)award(id);
    }
  }
  function recordMilestones(b){
    announce(achievements.collect(b,run));
    save();
  }
  function stamp(id,n){
    const b=book();
    b.tasks++;b.stamps+=n;
    run.taskIds.add(id);
    if(!b.known.includes(id))b.known.push(id);
    recordMilestones(b);
  }
  function complete(id){
    if(!run||run.done.has(id)||G.over)return;
    run.done.add(id);
    const b=book(),item=challenges.find(r=>r[0]===id);
    if(!b.districts.includes(id))b.districts.push(id);
    b.stamps+=3;
    recordMilestones(b);
    tell('地区挑战完成',item[1]+'   印章 +3');sfx.quest();
  }
  function shopProgress(id){
    if(!run.shops.has(id))run.shops.set(id,new Map());
    return run.shops.get(id);
  }
  function mall(action){
    const here=G.inBuilding;
    if(!isMall(here?.building)||here.riding||rat.stairway)return;
    run.lastMall=here.id;
    const floors=shopProgress(here.id),flags=floors.get(here.level)||0;
    if(flags&action)return;
    floors.set(here.level,flags|action);
    if(flags&&!run.done.has('mall')){
      const ready=cleared(here.id);
      tell('跨层作案 · '+(here.level+1)+'F',ready>=2?'离开商场':'已完成 1 / 2 层');
    }
  }
  function cleared(id){return [...(run?.shops.get(id)?.values()||[])].filter(n=>n===3).length;}
  function outside(b){if(isMall(b)&&cleared(b.id)>=2)complete('mall');}
  function catSlip(chased){
    if(!chased||G.floor>1||G.inBuilding||BAYRAIL.active()||rat.x>=99*TILE||rat.y>=94*TILE)return;
    if(!run.hide&&!run.done.has('old'))tell('尾巴差一点','钻进鼠洞');
    run.hide=true;
  }
  function stepRail(r){
    if(typeof TideStory!=='undefined'){
      if(r?.mode==='train'&&r.st?.hubId){
        const hasCat=typeof METRO_CATS!=='undefined'&&METRO_CATS.visible().some(c=>c.hunt&&!c.dead&&c.stepOn?.train===r.train);
        TideStory.onAction('metroBoard',rat.x,rat.y,0,{hubId:r.st.hubId,hasCat,camera:true});
      }else if(r?.mode==='platform'&&r.st?.hubId){
        TideStory.onAction('metroExit',rat.x,rat.y,0,{hubId:r.st.hubId,camera:true});
      }
    }
    if(run.done.has('rail'))return;
    if(r?.mode==='train'){
      if(!run.ride||run.ride.train!==r.train)run.ride={train:r.train,from:r.st.hubId,cat:null};
      if(!run.ride.cat){
        const cat=METRO_CATS.visible().find(c=>c.hunt&&!c.dead&&c.stepOn?.train===r.train);
        if(cat){run.ride.cat=cat;tell('差一站','换站下车，甩开追猫');}
      }
    }else if(run.ride){
      const ride=run.ride;
      if(!ride.cat||r?.mode==='track'||r?.st?.hubId===ride.from){run.ride=null;return;}
      const c=ride.cat;
      if(!r||r.mode==='platform')ride.off=true;
      if(!ride.off||Capture.active())return;
      if(c.dead||rat.hidden>0||Math.hypot(c.x-rat.x,c.y-rat.y)>5*TILE||c.railCar&&!ride.train.open)complete('rail');
    }
  }
  function bill(root,k,kind,at){
    if(!run||run.completed)return;
    run.longest=Math.max(run.longest,root.count);
    if(root.kind==='drop')run.longestDrop=Math.max(run.longestDrop,root.count);
    if(root.count===3){
      questTick('combo');
      if(root.kind==='drop')award('triple');
    }
    if(isMall(G.inBuilding?.building)&&root.scope===WRECK3.layer()&&(!at?.scope||at.scope===root.scope))mall(2);
    if(k==='broken'||k==='wallsBroken'){
      if(root.kind==='machine'&&root.count>=2)complete('site');
    }
    if(G.pursuit.peak===6)award('max');
  }
  function collision(root){
    if(root.kind!=='cart'&&root.kind!=='kick')return;
    questTick('domino');
    if(root.heavy&&rat.hero==='capybara')award('ram');
    if(root.airportCart&&G.inBuilding?.building?.airport&&!run.airport){
      run.airport=true;tell('行李先走','登机就座');
    }
  }
  function event(id,value,extra){
    if(!run||G.over||!G3.started)return;
    switch(id){
      case 'cityWave':if(TIDE_DISTRICT.done())complete('plant');break;
      case 'plantStep':if(value)tell('毁掉整个城市',value);break;
      case 'shipwreck':if(TIDE_CAPSIZE.complete()&&TIDE_CAPSIZE.fatal())complete('shipwreck');break;
      case 'hole':if(run.hide)complete('old');break;
      case 'find':if(value.buildingId===G.inBuilding?.id)mall(1);break;
      case 'seated':questTick('seat');if(run.airport)complete('airport');break;
      case 'mischief':run.pranks=value;break;
      case 'airborne':run.airborne=value;run.pranks=0;break;
      case 'crash':
        if(value&&run.airborne===value&&run.pranks===3)complete('crash');
        run.airborne=null;break;
      case 'taste':
        if(['fish','coffee','rice'].includes(value)){run.tastes.add(value);if(run.tastes.size===3)award('menu');}
        break;
      case 'drop':
        if(TIDE_DISTRICT.near()){
          const step=TIDE_DISTRICT.drop(extra);
          if(step)tell('毁掉整个城市',step);
        }
        if(Tide.railState()?.mode==='train')questTick('cabinDrop');
        if(BLENDS.includes(value)){
          run.mix.add(value);questTick('mixDrop');if(run.mix.size>=2)award('spice');
        }
        break;
      case 'lost':
        questTick('lose');if(++run.losses>=3)award('ghost');break;
      case 'commercialCinema':
        if(!run.commercialCinema){
          run.commercialCinema=true;
          if(run.commercialChain>=3)complete('commercial');
          else tell('骑楼 · 巨幕首映','去夜市引发 3 人连环中招');
        }
        break;
      case 'commercialChain':
        run.commercialChain=Math.max(run.commercialChain,value||0);
        if(run.commercialCinema&&run.commercialChain>=3)complete('commercial');
        else if(run.commercialChain>=3&&!run.done.has('commercial'))tell('骑楼 · 巨幕首映','去星光影城或露天影院投出巨幕鼠影');
        break;
      case 'westSoak':
        if(!run.westSoak){
          run.westSoak=true;
          if(run.westEvent&&run.westHole)complete('west');
          else tell('西关 · 社区公敌',run.westEvent?'钻进西关鼠洞脱身':'再搅乱 1 场社区奇遇');
        }
        break;
      case 'westEvent':
        if(!run.westEvent){
          run.westEvent=true;
          if(run.westSoak&&run.westHole)complete('west');
          else tell('西关 · 社区公敌',run.westSoak?'钻进西关鼠洞脱身':'用菜园洒水器淋湿追兵或猫');
        }
        break;
      case 'westHole':
        if(run.westSoak&&run.westEvent){run.westHole=true;complete('west');}
        break;
      case 'downtownLive':
        if(!run.downtownLive){
          run.downtownLive=true;
          if(run.downtownArt&&run.downtownEvent)complete('downtown');
          else tell('新城 · 黄金时段',run.downtownArt?'再去搅乱 1 场 CBD 奇遇':'去雕塑台完成当代艺术');
        }
        break;
      case 'downtownArt':
        if(!run.downtownArt){
          run.downtownArt=true;
          if(run.downtownLive&&run.downtownEvent)complete('downtown');
          else tell('新城 · 黄金时段',run.downtownLive?'再去搅乱 1 场 CBD 奇遇':'去直播车抢镜');
        }
        break;
      case 'downtownEvent':
        if(!run.downtownEvent){
          run.downtownEvent=true;
          if(run.downtownLive&&run.downtownArt)complete('downtown');
          else tell('新城 · 黄金时段',run.downtownLive?'去雕塑台完成当代艺术':'去直播车抢镜');
        }
        break;
      case 'banyanEvent':
        if(!run.banyanEvent){
          run.banyanEvent=true;
          if(run.banyanDunk&&run.banyanFlour)complete('banyan');
          else tell('榕荫 · 棋王退场',run.banyanDunk?'去街铺引爆面粉袋':'去篮球场砸中猫或追兵');
        }
        break;
      case 'banyanDunk':
        if(!run.banyanDunk){
          run.banyanDunk=true;
          if(run.banyanEvent&&run.banyanFlour)complete('banyan');
          else tell('榕荫 · 棋王退场',run.banyanFlour?'再去搅乱 1 场榕荫奇遇':'去街铺引爆面粉袋');
        }
        break;
      case 'banyanFlour':
        if(!run.banyanFlour){
          run.banyanFlour=true;
          if(run.banyanEvent&&run.banyanDunk)complete('banyan');
          else tell('榕荫 · 棋王退场',run.banyanDunk?'再去搅乱 1 场榕荫奇遇':'去篮球场砸中猫或追兵');
        }
        break;
      case 'mirrorFossil':
        if(!run.mirrorFossil){
          run.mirrorFossil=true;
          if(run.mirrorTrick&&run.mirrorEvent)complete('mirror');
          else tell('镜湖 · 文明游园',run.mirrorTrick?'再去搅乱 1 场镜湖奇遇':'用医院推床或音乐喷泉整蛊猫/追兵');
        }
        break;
      case 'mirrorTrick':
        if(!run.mirrorTrick){
          run.mirrorTrick=true;
          if(run.mirrorFossil&&run.mirrorEvent)complete('mirror');
          else tell('镜湖 · 文明游园',run.mirrorFossil?'再去搅乱 1 场镜湖奇遇':'去自然博物馆冒充化石');
        }
        break;
      case 'mirrorEvent':
        if(!run.mirrorEvent){
          run.mirrorEvent=true;
          if(run.mirrorFossil&&run.mirrorTrick)complete('mirror');
          else tell('镜湖 · 文明游园',run.mirrorFossil?'用推床或喷泉整蛊追兵/猫':'去自然博物馆冒充化石');
        }
        break;
      case 'indDevice':
        if(!run.indDevice){
          run.indDevice=true;
          if(run.indCryo&&run.indEvent)complete('industrial');
          else tell('南港 · 质检合格',run.indCryo?'再去搅乱 1 场工业区奇遇':'去冷库拧爆急冻阀');
        }
        break;
      case 'indCryo':
        if(!run.indCryo){
          run.indCryo=true;
          if(run.indDevice&&run.indEvent)complete('industrial');
          else tell('南港 · 质检合格',run.indDevice?'再去搅乱 1 场工业区奇遇':'用传送带或电磁吸盘整蛊猫/追兵');
        }
        break;
      case 'indEvent':
        if(!run.indEvent){
          run.indEvent=true;
          if(run.indDevice&&run.indCryo)complete('industrial');
          else tell('南港 · 质检合格',run.indDevice?'去冷库拧爆急冻阀':'用传送带或电磁吸盘整蛊猫/追兵');
        }
        break;
      case 'wfTank':
        if(!run.wfTank){
          run.wfTank=true;
          if(run.wfHorn&&run.wfEvent)complete('waterfront');
          else tell('东埠 · 鲜味风暴',run.wfHorn?'再去搅乱 1 场东埠奇遇':'拉响远洋雾笛或用香槟救生圈');
        }
        break;
      case 'wfHorn':
        if(!run.wfHorn){
          run.wfHorn=true;
          if(run.wfTank&&run.wfEvent)complete('waterfront');
          else tell('东埠 · 鲜味风暴',run.wfTank?'再去搅乱 1 场东埠奇遇':'去鱼市解放活鱼缸');
        }
        break;
      case 'wfEvent':
        if(!run.wfEvent){
          run.wfEvent=true;
          if(run.wfTank&&run.wfHorn)complete('waterfront');
          else tell('东埠 · 鲜味风暴',run.wfTank?'拉响远洋雾笛或用香槟救生圈':'去鱼市解放活鱼缸');
        }
        break;
      case 'villageGong':
        if(!run.villageGong){
          run.villageGong=true;
          if(run.villageTrap&&run.villageEvent)complete('village');
          else tell('鹭湾 · 渔村霸主',run.villageTrap?'再去搅乱 1 场渔村奇遇':'用大渔网或盐山雪崩整蛊追兵/猫');
        }
        break;
      case 'villageTrap':
        if(!run.villageTrap){
          run.villageTrap=true;
          if(run.villageGong&&run.villageEvent)complete('village');
          else tell('鹭湾 · 渔村霸主',run.villageGong?'再去搅乱 1 场渔村奇遇':'去鹭湾戏台敲响大锣');
        }
        break;
      case 'villageEvent':
        if(!run.villageEvent){
          run.villageEvent=true;
          if(run.villageGong&&run.villageTrap)complete('village');
          else tell('鹭湾 · 渔村霸主',run.villageGong?'用大渔网或盐山雪崩整蛊追兵/猫':'去鹭湾戏台敲响大锣');
        }
        break;
      case 'capeBird':
        if(!run.capeBird){
          run.capeBird=true;
          if(run.capeWave&&run.capeEvent)complete('cape');
          else tell('清岬 · 珍稀物种',run.capeWave?'再去搅乱 1 场湿地奇遇':'去海洋研究院启动十级造浪池');
        }
        break;
      case 'capeWave':
        if(!run.capeWave){
          run.capeWave=true;
          if(run.capeBird&&run.capeEvent)complete('cape');
          else tell('清岬 · 珍稀物种',run.capeBird?'再去搅乱 1 场湿地奇遇':'去观鸟站伪装保护水鼠');
        }
        break;
      case 'capeEvent':
        if(!run.capeEvent){
          run.capeEvent=true;
          if(run.capeBird&&run.capeWave)complete('cape');
          else tell('清岬 · 珍稀物种',run.capeBird?'去海洋研究院启动十级造浪池':'去观鸟站伪装保护水鼠');
        }
        break;
      case 'strandMorse':
        if(!run.strandMorse){
          run.strandMorse=true;
          if(run.strandVinyl&&run.strandEvent)complete('strand');
          else tell('望潮 · 荒诞假期',run.strandVinyl?'再去搅乱 1 场望潮奇遇':'去潮声唱片用黑胶转盘甩飞追兵/猫');
        }
        break;
      case 'strandVinyl':
        if(!run.strandVinyl){
          run.strandVinyl=true;
          if(run.strandMorse&&run.strandEvent)complete('strand');
          else tell('望潮 · 荒诞假期',run.strandMorse?'再去搅乱 1 场望潮奇遇':'去青岬灯塔发假 SOS 广播');
        }
        break;
      case 'strandEvent':
        if(!run.strandEvent){
          run.strandEvent=true;
          if(run.strandMorse&&run.strandVinyl)complete('strand');
          else tell('望潮 · 荒诞假期',run.strandMorse?'去潮声唱片用黑胶转盘甩飞追兵/猫':'去青岬灯塔发假 SOS 广播');
        }
        break;
      case 'sailNorthBalloon':
        if(!run.sailNorthBalloon){
          run.sailNorthBalloon=true;
          if(run.sailNorthTrick&&run.sailNorthEvent)complete('sailNorth');
          else tell('白帆北 · 实习船长',run.sailNorthTrick?'再去搅乱 1 场白帆北奇遇':'去船长之家放救生艇或踢翻钓鱼桶');
        }
        break;
      case 'sailNorthTrick':
        if(!run.sailNorthTrick){
          run.sailNorthTrick=true;
          if(run.sailNorthBalloon&&run.sailNorthEvent)complete('sailNorth');
          else tell('白帆北 · 实习船长',run.sailNorthBalloon?'再去搅乱 1 场白帆北奇遇':'去北角灯塔放飞气象气球');
        }
        break;
      case 'sailNorthEvent':
        if(!run.sailNorthEvent){
          run.sailNorthEvent=true;
          if(run.sailNorthBalloon&&run.sailNorthTrick)complete('sailNorth');
          else tell('白帆北 · 实习船长',run.sailNorthBalloon?'去船长之家放救生艇或踢翻钓鱼桶':'去北角灯塔放飞气象气球');
        }
        break;
      case 'sailCityWind':
        if(!run.sailCityWind){
          run.sailCityWind=true;
          if(run.sailCityTrick&&run.sailCityEvent)complete('sailCity');
          else tell('白帆中心 · 阳春白雪',run.sailCityTrick?'再去搅乱 1 场白帆中心奇遇':'用布谷鸟花钟或交响指挥台整蛊追兵/猫');
        }
        break;
      case 'sailCityTrick':
        if(!run.sailCityTrick){
          run.sailCityTrick=true;
          if(run.sailCityWind&&run.sailCityEvent)complete('sailCity');
          else tell('白帆中心 · 阳春白雪',run.sailCityWind?'再去搅乱 1 场白帆中心奇遇':'去帆船会馆启动 12 级测风风机');
        }
        break;
      case 'sailCityEvent':
        if(!run.sailCityEvent){
          run.sailCityEvent=true;
          if(run.sailCityWind&&run.sailCityTrick)complete('sailCity');
          else tell('白帆中心 · 阳春白雪',run.sailCityWind?'用布谷鸟花钟或交响指挥台整蛊追兵/猫':'去帆船会馆启动 12 级测风风机');
        }
        break;
      case 'rebel':
        questTick('rebel');if(G.pursuit.escapes>=3)award('brush');
        if(rat.usedPouchUntil>=G.t)award('reserve');
        break;
    }
  }
  function region(r){
    const x=rat.x/TILE,z=rat.y/TILE;
    if(r)return 'rail';
    if(isMall(G.inBuilding?.building))return 'mall';
    if(G.inBuilding?.building?.district==='commercial'&&(G.inBuilding.building.name==='星光影城'||G.inBuilding.building.use==='cinema'))return 'commercial';
    if(TIDE_RUNAWAY.active())return 'crash';
    if(TIDE_FERRY.riding())return 'shipwreck';
    if(G.inBuilding?.building?.airport)return run.done.has('airport')||rat.y/TILE-TIDE_SITE.terminal.y0>55?'crash':'airport';
    if(G.inBuilding||rat.deck)return null;
    if(TIDE_DISTRICT.near())return 'plant';
    if(CITY3D.worksite.contains(x,z,2))return 'site';
    if(x>0&&z>0&&x<99&&z<94)return 'old';
    const d=CITY3D.districtAt(x,z)?.id;
    if(d==='commercial')return 'commercial';
    if(d==='residential-west')return 'west';
    if(d==='downtown')return 'downtown';
    if(d==='residential-mid')return 'banyan';
    if(d==='civic-park')return 'mirror';
    if(d==='industrial')return 'industrial';
    if(d==='waterfront')return 'waterfront';
    if(d==='cape-village')return 'village';
    if(d==='cape-park')return 'cape';
    if(d==='cape-strand')return 'strand';
    if(d==='sail-north')return 'sailNorth';
    if(d==='sail-city')return 'sailCity';
    return null;
  }
  function update(dt){
    if(!run||!G3.started||G.over||G3.paused)return;
    Assignments.update(dt);
    const r=Tide.railState();
    stepRail(r);
    run.region=region(r);
    if(Assignments.quiet()){run.banner=null;run.medalUntil=0;}
    else if(run.banner?.until<=G.t)run.banner=null;
  }
  function finish(entry){
    if(run.completed)return;
    run.completed=true;
    const b=book(),r=Evidence.report();
    b.rounds++;
    function best(id,name,value,note){
      if(value>b.best[id].value){b.best[id]={value,note};run.newBest.push(name);}
    }
    const who=HERO3.active.name;
    best('loss','最高定损',entry.s,who);
    best('paid','最高实赔',entry.payout,who);
    best('drop','最贵的一坨',r.bestDrop?.total||0,r.bestDrop?.where);
    best('chain','最大连锁',r.best?.total||0,r.best?.where);
    best('longest','最长连锁',run.longest>1?run.longest:0,who);
    best('escape','脱身次数',G.pursuit.escapes,who);
    save();
  }
  function take(id){
    const pair=achievements.byId.get(id)?.pair;
    if(pair&&run&&!run.taskIds.has(pair.quest)&&!book().unlocked.includes(id))Assignments.accept(pair.quest);
  }
  function mark(id){
    if(!G3.paused||G.over)return;
    const x=rat.x/TILE,z=rat.y/TILE,p=CITYGAME.current()?.plan;
    const nearest=rows=>rows.sort((a,b)=>Math.hypot(a[0]-x,a[1]-z)-Math.hypot(b[0]-x,b[1]-z))[0];
    let target;
    if(id==='plant'){
      target=TIDE_DISTRICT.target();
    }else if(id==='shipwreck'){
      if(TIDE_FERRY.riding()){UI3.toast('先看看驾驶室门口是谁在值班','info');return;}
      target=[...TIDE_FERRY.place(0),'帆影码头 · 潮声号'];
    }else if(id==='old'){
      target=nearest(MAP.ground.objs.filter(o=>o.kind==='hole').map(o=>[o.x+.5,o.y+.5,'鼠洞']));
    }else if(id==='rail'){
      target=nearest(CITY3D.stations.filter(st=>st.lines.some(k=>{
        const line=CITY3D.railways.find(r=>r.id===k);return line&&!BAYTRACK.fault(line);
      })).map(st=>[st.entrance.x+.5,st.entrance.y+.5,st.name]));
    }else if(id==='site'){
      const g=CITY3D.worksite.pedestrian;
      target=[g.x,g.z,CITY3D.worksite.name];
    }else if(id==='commercial'||id==='west'||id==='downtown'||id==='banyan'||id==='mirror'||id==='industrial'||id==='waterfront'||id==='village'||id==='cape'||id==='strand'||id==='sailNorth'||id==='sailCity'){
      target=typeof DistrictPlay!=='undefined'?DistrictPlay.target(id):null;
    }else if(id==='mall'){
      if(isMall(G.inBuilding?.building)){
        if(cleared(p.buildingId)>=2&&p.level===0){
          const b=G.inBuilding.building;
          target=[b.entrance.x+.5,b.entrance.y+.5,'商场出口',p.buildingId,0];
        }else if(!(run.shops.get(p.buildingId)?.get(p.level)&1)){
          target=nearest(SOURCES.filter(s=>s.buildingId===p.buildingId&&s.level===p.level&&s.stock)
            .map(s=>[s.x/TILE,s.y/TILE,s.label,s.buildingId,s.level]));
        }
        if(!target&&p.elevator)target=[p.x0+p.elevator.gx+.5,p.y0+p.elevator.gy+.5,'商场电梯',p.buildingId,p.level];
      }
      if(!target)target=nearest(CITY3D.allBuildings.filter(b=>isMall(b)&&b.entrance&&!CITYBREACH.ruined(b.id))
        .map(b=>[b.entrance.x+.5,b.entrance.y+.5,b.name]));
    }else if(p?.airport&&TIDE_T1.gates.some(g=>TIDE_STRUCTURE.available(g.id))){
      const s=TIDE_AIRPORT.state();
      const cart=id==='airport'&&!run.airport&&p.objs.some(o=>o.service==='cart'&&!o.broken);
      const open=TIDE_T1.gates.filter(g=>TIDE_STRUCTURE.available(g.id));
      const g=open.find(q=>q.id===s.walkGate)||open.sort((a,b)=>
        Math.abs(a.x+p.x0-rat.x/TILE)-Math.abs(b.x+p.x0-rat.x/TILE))[0];
      if(cart)target=nearest(p.objs.filter(o=>o.service==='cart'&&!o.broken&&!o._hidden)
        .map(o=>[o.x+o.w*.5,o.y+o.h*.5,'行李车',p.buildingId,p.level]));
      else if(!p.level&&p.elevator)target=[p.x0+p.elevator.gx+.5,p.y0+p.elevator.gy+.5,'电梯',p.buildingId,p.level];
      else if(s.walkGate!==g.id)target=[p.x0+g.x,p.y0+42.5,g.id+' 号廊桥',p.buildingId,p.level];
      else if(id==='crash')target=TIDE_DECK.target(g,p);
      else target=nearest(p.objs.filter(o=>o.service==='seat'&&!o.broken&&!o._hidden&&o.gate===g.id&&!o.occupied)
        .map(o=>[o.x+o.w*.5,o.y+o.h*.5,'客舱',p.buildingId,p.level]));
    }else if(TIDE_T1.gates.some(g=>TIDE_STRUCTURE.available(g.id))){
      target=[...TIDE_SITE.terminal.entrance,'白帆机场'];
    }
    if(!target){UI3.toast('暂无可用目标','warn');return;}
    CITYUI.setWaypoint(...target);
  }
  function flavors(){
    return Object.entries(RECIPES).map(([id,keys])=>{
      const p=POO[id];
      return [keys.map(k=>FOOD[k].name).join(' + '),p.name,Math.ceil(p.smell*1.6),
        Math.ceil(p.slip/11),Math.ceil(p.life/8),p.effect||(p.chaos?'失控':p.glow?'发光':p.sticky?'黏脚':'—')];
    });
  }
  function snapshot(){
    const b=book(),a=Assignments.summary(),current=G3.started||G.over?run:null;
    const status={plant:TIDE_DISTRICT.summary(),mall:Math.min(2,cleared(run?.lastMall))+' / 2 层',old:run?.hide?'去钻洞':'等追猫',
      crash:TIDE_DECK.summary(),
      shipwreck:'帆影码头 · 潮声号',
      commercial:(run?.commercialCinema?'银幕 ✓ ':'去影院 ')+'· '+Math.min(3,run?.commercialChain||0)+'/3',
      west:(run?.westSoak?'洒水 ✓ ':'洒水 ')+(run?.westEvent?'奇遇 ✓ ':'奇遇 ')+(run?.westSoak&&run?.westEvent?'去钻洞':''),
      downtown:(run?.downtownLive?'直播 ✓ ':'直播 ')+(run?.downtownArt?'雕塑 ✓ ':'雕塑 ')+(run?.downtownEvent?'奇遇 ✓':'奇遇'),
      banyan:(run?.banyanEvent?'奇遇 ✓ ':'奇遇 ')+(run?.banyanDunk?'暴扣 ✓ ':'暴扣 ')+(run?.banyanFlour?'面粉 ✓':'面粉'),
      mirror:(run?.mirrorFossil?'化石 ✓ ':'化石 ')+(run?.mirrorTrick?'机关 ✓ ':'机关 ')+(run?.mirrorEvent?'奇遇 ✓':'奇遇'),
      industrial:(run?.indDevice?'机关 ✓ ':'机关 ')+(run?.indCryo?'急冻 ✓ ':'急冻 ')+(run?.indEvent?'奇遇 ✓':'奇遇'),
      waterfront:(run?.wfTank?'鱼缸 ✓ ':'鱼缸 ')+(run?.wfHorn?'雾笛 ✓ ':'雾笛 ')+(run?.wfEvent?'奇遇 ✓':'奇遇'),
      village:(run?.villageGong?'大锣 ✓ ':'大锣 ')+(run?.villageTrap?'陷阱 ✓ ':'陷阱 ')+(run?.villageEvent?'奇遇 ✓':'奇遇'),
      cape:(run?.capeBird?'伪装 ✓ ':'伪装 ')+(run?.capeWave?'造浪 ✓ ':'造浪 ')+(run?.capeEvent?'奇遇 ✓':'奇遇'),
      strand:(run?.strandMorse?'电报 ✓ ':'电报 ')+(run?.strandVinyl?'搓碟 ✓ ':'搓碟 ')+(run?.strandEvent?'奇遇 ✓':'奇遇'),
      sailNorth:(run?.sailNorthBalloon?'气球 ✓ ':'气球 ')+(run?.sailNorthTrick?'船长 ✓ ':'船长 ')+(run?.sailNorthEvent?'奇遇 ✓':'奇遇'),
      sailCity:(run?.sailCityWind?'狂风 ✓ ':'狂风 ')+(run?.sailCityTrick?'花钟 ✓ ':'花钟 ')+(run?.sailCityEvent?'奇遇 ✓':'奇遇'),
      site:'操作机械',rail:run?.ride?.cat?'换站脱身':'带猫上车',airport:run?.airport?'去就座':'推行李车'};
    return {...a,food:flavors(),history:b,total:QUESTS.length,catalog:QUESTS.map(([id,group,name,steps,,reward])=>
        [group,name,steps.map(s=>s[2]).join(' → '),reward,b.known.includes(id)]),
      region:run?.region||'',newBadges:current?.newBadges.map(id=>achievements.byId.get(id).name)||[],newBest:current?.newBest||[],
      challenges:challenges.map(([id,name,hint])=>[id,name,hint,run?.done.has(id)||false,b.districts.includes(id),status[id]]),
      badges:achievements.rows(b,current,Assignments.offers()),
      storyJournal:typeof TideStory!=='undefined'&&TideStory.storyJournal?TideStory.storyJournal():null,
      story:typeof TideStory!=='undefined'&&TideStory.questList?TideStory.questList():[],
      pinnedStory:typeof TideStory!=='undefined'?(TideStory.state?.pinnedQuestId||''):'',
      storyChapter:typeof TideStory!=='undefined'?(TideStory.chapter||1):1,
      completed:run?.done.size||0,report:Evidence.report()};
  }
  return {reset,finish,stamp,mark,take,medal,bill,collision,catSlip,outside,event,update,snapshot,anecdote,known:id=>book().known.includes(id),
    banner:()=>run?.banner||null};
})();
