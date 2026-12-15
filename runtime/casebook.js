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
    ['plant','核电站 · 毁掉整个城市','在值班室和汽机大厅各拉一坨，再从南门跑出去'],
    ['shipwreck','帆影 · 同舟共沉','乘上潮声号，在甲板闯祸引开船员，再溜进驾驶室捣乱']
  ];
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
    if(!here?.building?.complex||here.riding||rat.stairway)return;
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
  function outside(b){if(b?.complex&&cleared(b.id)>=2)complete('mall');}
  function catSlip(chased){
    if(!chased||G.floor>1||G.inBuilding||BAYRAIL.active()||rat.x>=99*TILE||rat.y>=94*TILE)return;
    if(!run.hide&&!run.done.has('old'))tell('尾巴差一点','钻进鼠洞');
    run.hide=true;
  }
  function stepRail(r){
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
      if(!ride.off||G3.catchState())return;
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
    if(G.inBuilding?.building?.complex&&root.scope===WRECK3.layer()&&(!at?.scope||at.scope===root.scope))mall(2);
    if(k==='broken'||k==='wallsBroken'){
      if(root.kind==='machine'&&root.count>=2)complete('site');
    }
    if(G.pursuit.level===6)award('max');
  }
  function collision(root){
    if(root.kind!=='cart'&&root.kind!=='kick')return;
    questTick('domino');
    if(root.heavy&&rat.hero==='capybara')award('ram');
    if(root.airportCart&&G.inBuilding?.building?.airport&&!run.airport){
      run.airport=true;tell('行李先走','登机就座');
    }
  }
  function event(id,value){
    if(!run||G.over||!G3.started)return;
    switch(id){
      case 'cityWave':if(TIDE_DISTRICT.done())complete('plant');break;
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
          const step=TIDE_DISTRICT.drop();
          if(step)tell('毁掉整个城市',step);
        }
        if(Tide.railState()?.mode==='train')questTick('cabinDrop');
        if(BLENDS.includes(value)){
          run.mix.add(value);questTick('mixDrop');if(run.mix.size>=2)award('spice');
        }
        break;
      case 'lost':
        questTick('lose');if(++run.losses>=3)award('ghost');break;
      case 'rebel':
        questTick('rebel');if(G.pursuit.escapes>=3)award('brush');
        if(rat.usedPouchUntil>=G.t)award('reserve');
        break;
    }
  }
  function region(r){
    const x=rat.x/TILE,z=rat.y/TILE;
    if(r)return 'rail';
    if(G.inBuilding?.building?.complex)return 'mall';
    if(TIDE_RUNAWAY.active())return 'crash';
    if(TIDE_FERRY.riding())return 'shipwreck';
    if(G.inBuilding?.building?.airport)return run.done.has('airport')||rat.y/TILE-TIDE_SITE.terminal.y0>55?'crash':'airport';
    if(G.inBuilding||rat.deck)return null;
    if(TIDE_DISTRICT.near())return 'plant';
    if(CITY3D.worksite.contains(x,z,2))return 'site';
    if(x>0&&z>0&&x<99&&z<94)return 'old';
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
    }else if(id==='mall'){
      if(G.inBuilding?.building?.complex){
        if(cleared(p.buildingId)>=2&&p.level===0){
          const b=G.inBuilding.building;
          target=[b.entrance.x+.5,b.entrance.y+.5,'商场出口',p.buildingId,0];
        }else if(!(run.shops.get(p.buildingId)?.get(p.level)&1)){
          target=nearest(SOURCES.filter(s=>s.buildingId===p.buildingId&&s.level===p.level&&s.stock)
            .map(s=>[s.x/TILE,s.y/TILE,s.label,s.buildingId,s.level]));
        }
        if(!target&&p.elevator)target=[p.x0+p.elevator.gx+.5,p.y0+p.elevator.gy+.5,'商场电梯',p.buildingId,p.level];
      }
      if(!target)target=nearest(CITY3D.allBuildings.filter(b=>b.complex&&b.entrance&&!CITYBREACH.ruined(b.id))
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
      site:'操作机械',rail:run?.ride?.cat?'换站脱身':'带猫上车',airport:run?.airport?'去就座':'推行李车'};
    return {...a,food:flavors(),history:b,total:QUESTS.length,catalog:QUESTS.map(([id,group,name,steps,,reward])=>
        [group,name,steps.map(s=>s[2]).join(' → '),reward,b.known.includes(id)]),
      region:run?.region||'',newBadges:current?.newBadges.map(id=>achievements.byId.get(id).name)||[],newBest:current?.newBest||[],
      challenges:challenges.map(([id,name,hint])=>[id,name,hint,run?.done.has(id)||false,b.districts.includes(id),status[id]]),
      badges:achievements.rows(b,current,Assignments.offers()),
      completed:run?.done.size||0,report:Evidence.report()};
  }
  return {reset,finish,stamp,mark,take,medal,bill,collision,catSlip,outside,event,update,snapshot,anecdote,known:id=>book().known.includes(id),
    banner:()=>run?.banner||null};
})();
