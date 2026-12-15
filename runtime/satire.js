// 现场趣闻只读取已发生的事件。附单是索赔方开出的报价，绝不能进 PURSUIT 账本。
const Satire=(()=>{
  'use strict';
  const quotes={
    cat:['猫咪尊严修复费',800],suit:['西装男心理建设费',1200],
    mop:['拖把报废',35],resign:['保洁员辞职补偿',4500],
    shoes:['受害者新鞋购置费',699],crowd:['围观群众误工费',360],
    lounge:['机场贵宾厅去味服务',12000],meal:['保险公司加班餐费',88],
    expert:['专家鉴定该物体确实为屎',3600],grant:['鼠类行为研究专项经费',50000]
  };
  const excuses=[
    '经鉴定，该事件具有明显的鼠为因素。',
    '事故发生时，地板未佩戴防滑装备。',
    '被保险人未能证明该坨屎属于本年度。',
    '该猫在事故发生前已存在情绪问题。',
    '您投保的是财产保险，尊严不属于财产。',
    '本公司对气味传播范围存在异议。',
    '经现场调查，受损建筑已不存在，无法核实损失。',
    '由于事故现场存在老鼠，本公司拒绝前往事故现场。',
    '本案涉及不可抗鼠力。',
    '本次赔付金额不足以覆盖本次理赔手续费。'
  ];
  const mishaps=new Set(['catSlips','npcSlips','ownerSlips','catTrip','carSlips','carCrashes',
    'catHits','ownerHits','npcHitsMine','broken','wallsBroken','rail','train']);
  const roomCare=new Set(['linenWash','sofaWash','flush']);
  let run;
  function sync(){
    if(run?.owner===G.pursuit)return;
    run={owner:G.pursuit,requests:new Set(),offices:new Map(),hotels:new Map(),crowds:new WeakMap(),
      incident:null,witness:null,alibiUntil:-1,collapsed:false};
  }
  function ask(key){run.requests.add(key);}
  const earn=(id,n)=>Casebook.anecdote(id,n);
  function attachment(){
    sync();
    return Array.from(run.requests,k=>quotes[k]);
  }
  function denial(seed){
    sync();
    const eligible=excuses.filter((line,i)=>{
      if(i===1)return run.requests.has('shoes')||run.requests.has('cat');
      if(i===2||i===5)return run.requests.has('expert');
      if(i===3||i===4)return run.requests.has('cat');
      if(i===6)return run.collapsed;
      return true;
    });
    return eligible[seed%eligible.length];
  }
  function indoors(root,key,at,amount){
    const here=G.inBuilding,b=here?.building;
    if(!b||here.riding||root.scope!==WRECK3.layer()||at?.scope&&at.scope!==root.scope)return;
    if(b.use==='hotel'&&b.landmark&&roomCare.has(key)){
      let found=run.hotels.get(b.id);
      if(!found)run.hotels.set(b.id,found=new Set());
      found.add(key);
      earn('review',found.size);
    }
    if(b.kind==='office'||b.kind==='tower'&&b.use!=='hotel'||b.floors?.[here.level]?.program==='office'){
      const value=(run.offices.get(b.id)||0)+amount;
      run.offices.set(b.id,value);
      if(value>=100000)earn('salary');
    }
    if(b.airport&&here.level===1&&key==='poops'&&Luggage.vip(root.x-b.x0,root.z-b.y0))ask('lounge');
  }
  function nearby(a){
    return a&&a.scope===WRECK3.layer()&&!G.inHole&&!G.inPipe&&
      Math.hypot(rat.x/TILE-a.x,rat.y/TILE-a.z)<=12;
  }
  function watching(a){
    if(!nearby(a))return false;
    const p=C3.screenOf(a.x*TILE,a.z*TILE,a.y+.45);
    return p&&p.z>=-1&&p.z<=1&&p.x>=0&&p.x<=window.innerWidth&&p.y>=0&&p.y<=window.innerHeight;
  }
  function major(root,key,asset,at){
    const car=key==='carCrashes'&&Number.isFinite(asset?.x+asset?.y);
    const a={id:root.id,scope:at?.scope??root.scope,x:car?asset.x/TILE:at?.x??root.x,
      z:car?asset.y/TILE:at?.z??root.z,y:car?(asset.deckY||0):at?.base??at?.y??0,time:G.t};
    run.incident=a;
    run.alibiUntil=G.t+5;
    if(run.witness?.id===root.id)run.witness.time=G.t;
    else if(!run.witness&&watching(a))run.witness=a;
  }
  function bill({root,key,kind,amount,at,asset}){
    if(key==='poops')ask('expert');
    if(key==='catSlips')ask('cat');
    if(key==='npcSlips'||key==='ownerSlips'||key==='catTrip')ask('shoes');
    if(key==='broken'&&kind==='building')run.collapsed=true;
    const loss=G.pursuit.loss;
    if(loss>=150000&&loss-amount<150000){
      ask('meal');
      CITY_NEWS.special('profit');
    }
    if(loss>=1000000&&loss-amount<1000000){
      ask('grant');
      CITY_NEWS.special('influence');
    }
    if(root.kind==='drop'){
      if(root.total>1000000)earn('whale');
      if(G.t-root.born>=15&&mishaps.has(key))earn('late');
    }
    if(G.inBuilding)indoors(root,key,at,amount);
    // A bill belongs to the player already. Never infer a chain from two nearby hits.
    if(key==='carCrashes'||key==='train'||key==='broken'&&kind==='building'||
       root.total>=30000&&root.total-amount<30000){
      major(root,key,asset,at);
    }else if(run.witness?.id===root.id)run.witness.time=G.t;
  }
  function slip({n,p,cleaning}){
    if(cleaning){ask('resign');ask('mop');earn('recursive');}
    const root=Evidence.of(p);
    if(!n||root?.kind!=='drop')return;
    let team=run.crowds.get(root);
    if(!team)run.crowds.set(root,team={people:new WeakSet(),count:0});
    if(team.people.has(n))return;
    team.people.add(n);
    if(++team.count!==3)return;
    if(root.scope==='street'&&root.x>=0&&root.z>=0&&root.x<99&&root.z<94){
      CITY_NEWS.serial(root.title);
    }
    CITY_NEWS.special('skating');
  }
  function emit(kind,data={}){
    if(!G.pursuit||!G3.started||G3.paused||!G.running||G.over)return;
    sync();
    switch(kind){
      case 'bill':bill(data);break;
      case 'drop':{
        const r=Tide.railState();
        if(r?.mode==='train'&&r.train?.line)earn('civil',r.train.line.id);
        break;
      }
      case 'hole':if(G.t<=run.alibiUntil)earn('alibi');break;
      case 'eat':
        if(G.pursuit.level===6)CITY_NEWS.special('snack');
        if(rat.hero==='capybara'&&nearby(run.incident)&&G.t-run.incident.time<=6)earn('calm');
        break;
      case 'catSlip':if(data.p?.fromRat)earn('equal',data.c?.id);break;
      case 'npcSlip':slip(data);break;
      case 'crowd':if(data.count>=3)ask('crowd');break;
      case 'boxRooms':earn('parcel');break;
      case 'agentSlip':earn('winter');break;
      case 'suitSlip':ask('suit');break;
      case 'dirtyMop':ask('mop');CITY_NEWS.special(kind);break;
      case 'mopSlip':ask('mop');ask('resign');earn('recursive');break;
      case 'robot':case 'buffet':case 'wedding':case 'copy':case 'officeChair':
      case 'shopping':case 'vending':case 'escalator':case 'treadmill':case 'turnstile':
      case 'footprints':case 'fanSplat':CITY_NEWS.special(kind);break;
    }
  }
  function update(dt){
    if(!G.pursuit||!G.running||!G3.started||G3.paused||G.over||!dt)return;
    sync();
    const a=run.witness;
    if(!a)return;
    if(!watching(a))run.witness=null;
    else if(G.t-a.time>=4){earn('witness');run.witness=null;}
  }
  return {emit,update,attachment,denial};
})();
