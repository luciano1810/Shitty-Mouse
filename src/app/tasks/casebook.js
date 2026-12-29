const Casebook=(()=>{
  const challenges=DistrictChallenges;
  const achievements=createAchievements(QUESTS,challenges,CITY3D.railways.length,Object.keys(CATS).length);
  const {book,save}=caseArchive(achievements,QUESTS,challenges);
  let run;
  function reset(){
    run=challengeRun(DistrictGoals);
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
    if(!isMallHub(here?.building)||here.riding||rat.stairway)return;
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
  function outside(b){if(isMallHub(b)&&cleared(b.id)>=2)complete('mall');}
  function catSlip(chased){
    if(!chased||G.floor>1||G.inBuilding||BAYRAIL.active()||rat.x>=99*TILE||rat.y>=94*TILE)return;
    if(!run.hide&&!run.done.has('old'))tell('尾巴差一点','钻进鼠洞');
    run.hide=true;
  }
  function stepRail(r){
    const train=r?.mode==='train'&&r.train;
    const cat=train&&METRO_CATS.visible().find(c=>c.hunt&&!c.dead&&c.stepOn?.train===train);
    if(train&&r.st.hubId){
      TideStory.onAction('metroBoard',rat.x,rat.y,0,{hubId:r.st.hubId,hasCat:!!cat,camera:true});
    }else if(r?.mode==='platform'&&r.st.hubId){
      TideStory.onAction('metroExit',rat.x,rat.y,0,{hubId:r.st.hubId,camera:true});
    }
    if(run.done.has('rail'))return;
    if(r?.mode==='train'){
      if(!run.ride||run.ride.train!==r.train)run.ride={train:r.train,from:r.st.hubId,cat:null};
      if(cat&&!run.ride.cat){run.ride.cat=cat;tell('差一站','换站下车，甩开追猫');}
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
      Assignments.tick('combo');
      if(root.kind==='drop')award('triple');
    }
    if(isMallHub(G.inBuilding?.building)&&root.scope===WorldManager.layer()&&(!at?.scope||at.scope===root.scope))mall(2);
    if(k==='broken'||k==='wallsBroken'){
      if(root.kind==='machine'&&root.count>=2)complete('site');
    }
    if(G.pursuit.peak===6)award('max');
  }
  function collision(root){
    if(root.kind!=='cart'&&root.kind!=='kick')return;
    Assignments.tick('domino');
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
      case 'seated':Assignments.tick('seat');if(run.airport)complete('airport');break;
      case 'slam':run.slam=Math.max(run.slam,value);break;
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
        if(Tide.railState()?.mode==='train')Assignments.tick('cabinDrop');
        if(BLENDS.includes(value)){
          run.mix.add(value);Assignments.tick('mixDrop');if(run.mix.size>=2)award('spice');
        }
        break;
      case 'lost':
        Assignments.tick('lose');if(++run.losses>=3)award('ghost');break;
      case 'rebel':
        Assignments.tick('rebel');if(G.pursuit.escapes>=3)award('brush');
        if(rat.usedPouchUntil>=G.t)award('reserve');
        break;
      default:{
        const goal=run.district.advance(id,value);
        if(!goal)return;
        if(goal.hint)tell(challenges.find(row=>row[0]===goal.id)[1],goal.hint);
        else complete(goal.id);
      }
    }
  }
  function region(r){
    const x=rat.x/TILE,z=rat.y/TILE;
    if(r)return 'rail';
    if(isMallHub(G.inBuilding?.building))return 'mall';
    if(G.inBuilding?.building?.district==='commercial'&&(G.inBuilding.building.name==='星光影城'||G.inBuilding.building.use==='cinema'))return 'commercial';
    if(TIDE_RUNAWAY.active())return 'crash';
    if(TIDE_FERRY.riding())return 'shipwreck';
    if(G.inBuilding?.building?.airport)return run.done.has('airport')||rat.y/TILE-TIDE_SITE.terminal.y0>55?'crash':'airport';
    if(G.inBuilding||rat.deck)return null;
    if(TIDE_DISTRICT.near())return 'plant';
    if(CITY3D.worksite.contains(x,z,2))return 'site';
    if(x>0&&z>0&&x<99&&z<94)return 'old';
    const d=CITY3D.districtAt(x,z)?.id;
    return ChallengeDistricts[d]||null;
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
    best('slam','最长连弹',run.slam,who);
    best('escape','脱身次数',G.pursuit.escapes,who);
    save();
  }
  function take(id){
    const pair=achievements.byId.get(id)?.pair;
    if(pair&&run&&!run.taskIds.has(pair.quest)&&!book().unlocked.includes(id))Assignments.accept(pair.quest);
  }
  function mark(id){markChallenge(id,run,cleared);}
  function flavors(){
    return Object.entries(RECIPES).map(([id,keys])=>{
      const p=POO[id];
      return [keys.map(k=>FOOD[k].name).join(' + '),p.name,Math.ceil(p.smell*1.6),
        Math.ceil(p.slip/11),Math.ceil(p.life/8),p.effect||(p.chaos?'失控':p.glow?'发光':p.sticky?'黏脚':'—')];
    });
  }
  function snapshot(){
    const b=book(),a=Assignments.summary(),current=G3.started||G.over?run:null;
    const storyJournal=TideStory.storyJournal();
    const goals=run?.district.values;
    const status={plant:TIDE_DISTRICT.summary(),mall:Math.min(2,cleared(run?.lastMall))+' / 2 层',old:run?.hide?'去钻洞':'等追猫',
      crash:TIDE_DECK.summary(),
      shipwreck:'帆影码头 · 潮声号',
      commercial:(goals?.commercialCinema?'银幕 ✓ ':'去影院 ')+'· '+Math.min(3,goals?.commercialChain||0)+'/3',
      west:(goals?.westSoak?'洒水 ✓ ':'洒水 ')+(goals?.westEvent?'奇遇 ✓ ':'奇遇 ')+(goals?.westSoak&&goals?.westEvent?'去钻洞':''),
      downtown:(goals?.downtownLive?'直播 ✓ ':'直播 ')+(goals?.downtownArt?'雕塑 ✓ ':'雕塑 ')+(goals?.downtownEvent?'奇遇 ✓':'奇遇'),
      banyan:(goals?.banyanEvent?'奇遇 ✓ ':'奇遇 ')+(goals?.banyanDunk?'暴扣 ✓ ':'暴扣 ')+(goals?.banyanFlour?'面粉 ✓':'面粉'),
      mirror:(goals?.mirrorFossil?'化石 ✓ ':'化石 ')+(goals?.mirrorTrick?'机关 ✓ ':'机关 ')+(goals?.mirrorEvent?'奇遇 ✓':'奇遇'),
      industrial:(goals?.indDevice?'机关 ✓ ':'机关 ')+(goals?.indCryo?'急冻 ✓ ':'急冻 ')+(goals?.indEvent?'奇遇 ✓':'奇遇'),
      waterfront:(goals?.wfTank?'鱼缸 ✓ ':'鱼缸 ')+(goals?.wfHorn?'雾笛 ✓ ':'雾笛 ')+(goals?.wfEvent?'奇遇 ✓':'奇遇'),
      village:(goals?.villageGong?'大锣 ✓ ':'大锣 ')+(goals?.villageTrap?'陷阱 ✓ ':'陷阱 ')+(goals?.villageEvent?'奇遇 ✓':'奇遇'),
      cape:(goals?.capeBird?'伪装 ✓ ':'伪装 ')+(goals?.capeWave?'造浪 ✓ ':'造浪 ')+(goals?.capeEvent?'奇遇 ✓':'奇遇'),
      strand:(goals?.strandMorse?'电报 ✓ ':'电报 ')+(goals?.strandVinyl?'搓碟 ✓ ':'搓碟 ')+(goals?.strandEvent?'奇遇 ✓':'奇遇'),
      sailNorth:(goals?.sailNorthBalloon?'气球 ✓ ':'气球 ')+(goals?.sailNorthTrick?'船长 ✓ ':'船长 ')+(goals?.sailNorthEvent?'奇遇 ✓':'奇遇'),
      sailCity:(goals?.sailCityWind?'狂风 ✓ ':'狂风 ')+(goals?.sailCityTrick?'花钟 ✓ ':'花钟 ')+(goals?.sailCityEvent?'奇遇 ✓':'奇遇'),
      site:'操作机械',rail:run?.ride?.cat?'换站脱身':'带猫上车',airport:run?.airport?'去就座':'推行李车'};
    return {...a,slam:current?.slam||0,food:flavors(),history:b,total:QUESTS.length,catalog:QUESTS.map(([id,group,name,steps,,reward])=>
        [group,name,steps.map(s=>s[2]).join(' → '),reward,b.known.includes(id)]),
      region:run?.region||'',newBadges:current?.newBadges.map(id=>achievements.byId.get(id).name)||[],newBest:current?.newBest||[],
      challenges:challenges.map(([id,name,hint])=>[id,name,hint,run?.done.has(id)||false,b.districts.includes(id),status[id]]),
      badges:achievements.rows(b,current,Assignments.offers()),
      storyJournal,story:storyJournal.quests,pinnedStory:TideStory.state.pinnedQuestId,storyChapter:TideStory.chapter,
      completed:run?.done.size||0,report:Evidence.report()};
  }
  return {reset,finish,stamp,mark,take,medal,bill,collision,catSlip,outside,event,update,snapshot,anecdote,known:id=>book().known.includes(id),
    banner:()=>run?.banner||null};
})();
