// Loaded only in the temporary editor project created by check_gameplay.py.
(()=>{
  let errors=[],seen=[],trainCat=false,first,cart,push,repairItem;
  function check(ok,name,detail=''){
    if(ok)seen.push(name);
    else errors.push(name+' '+(typeof detail==='string'?detail:JSON.stringify(detail)));
  }
  const badge=id=>Casebook.snapshot().badges.find(r=>r.id===id);
  const district=id=>Casebook.snapshot().challenges.find(c=>c[0]===id)[3];
  const task=id=>{G.quest={id,stage:0,progress:0,done:false};G.questHold=0;};
  const clean=()=>{rat.inv=30;rat.hidden=rat.dashT=rat.cd=rat.slack=0;G.evt=null;G.evtNext=999;G.evtT=0;};
  const move=(x,z)=>{rat.x=x*TILE;rat.y=z*TILE;rat.vx=rat.vy=0;rat.path=[];};
  const target=(p,u,v)=>{move(p.x0+u,p.y0+v);C3.snap();};
  function correctLedger(){
    const p=G.pursuit;
    return p.loss===Evidence.report().accounted&&p.loss===Object.values(p.ledger).reduce((a,b)=>a+b.amount,0);
  }
  function finish(n){
    if(n){
      let delta=n-G.pursuit.loss;
      for(const [key,k] of [['broken','building'],['carCrashes'],['wallsBroken'],['carSlips'],['poops'],['drips']]){
        const [unit]=VALUATION3.quote(key,k);
        for(let i=0;i<Math.floor(delta/unit);i++)PURSUIT.record(key,k);
        delta%=unit;
      }
      // Passing the payout boundary also bills the adjusters' overtime meal.
      const [meal,label]=Satire.priceOf('meal');
      const expected=n>=150000?meal:0;
      check((G.pursuit.ledger.satire?.lines[label]?.amount||0)===expected&&G.pursuit.loss===n+expected,
        'setup ledger and threshold surcharge',G.pursuit.loss);
    }
    check(correctLedger(),'all records balance');
    gameOver('cat');
    const c=Tide.conclusion;
    check(c.entry.s===c.report.items.reduce((sum,r)=>sum+r.amount,0),'report sum');
    check(c.entry.payout===Math.round(c.entry.s*c.entry.rate/100),'original payment');
    check(n===150000?c.entry.rate===0:n===149950?c.entry.rate>=2&&c.entry.rate<=20:true,'unchanged settlement');
    check(!G.quest||!Assignments.card(true)||G.quest.progress===Assignments.card(true).progress,'last task retained');
    check(Casebook.snapshot().history.rounds===c.result.list.length,'one close per round');
  }
  function post(o,service,gate=''){
    const s=TIDE_AIRPORT.state();
    s.cooldown=0;
    return TIDE_AIRPORT.use({airport:true,owner:o,service,gate});
  }
  function food(){
    clean();
    check(G.quest.id==='taste'&&G.quest.stage===0,'home introduction');
    eatIngredient('cheese',CFG.eatGain);
    check(G.quest.stage===1,'eat stage');
    check(!badge('first').unlocked&&!badge('ten').value,'unfinished task grants nothing');
  }
  function chain(){
    const p=G.poops.find(v=>v.fromRat);
    check(p&&G.quest.done&&G.questsDone===1&&G.pursuit.loss===50,'real drop completes introduction');
    if(!p)return;
    check(badge('first').fresh&&badge('ten').value===1&&badge('catalog').value===1,'first stamp and collection counts');
    const root=Evidence.of(p),car={x:p.x+6*TILE,y:p.y,dir:0,speed:90};
    carSlip(car,p);
    const amount=Evidence.within(car,()=>PURSUIT.record('carCrashes',null,{asset:car}));
    const slip=VALUATION3.quote('carSlips')[0],price=VALUATION3.quote('carCrashes',null,car)[0];
    const unit=VALUATION3.quote('broken','vending')[0],total=50+price+unit;
    check(amount===price-slip&&root.total===50+price,'deduct previously charged slip',amount);
    check(PURSUIT.record('carCrashes',null,{asset:car,source:car})===0,'duplicate write-off ignored');
    Evidence.within(car,()=>PURSUIT.record('broken','vending',{indirect:true}));
    check(root.count===4&&root.total===total&&root.steps.map(s=>s.amount).join(',')===[50,slip,amount,unit].join(','),'causal itemization',root);
    PURSUIT.record('poops');
    check(Evidence.report().bestDrop===root&&root.total===total&&correctLedger(),'unrelated incident excluded');
    check(Casebook.snapshot().history.unlocked.includes('triple'),'three-step achievement');
    const stains=[];
    for(const type of ['milk','chili','cheese','glow','milk']){
      eatIngredient(type,CFG.eatGain);stains.push(pooType());
    }
    check(stains.join(',')==='milk,chilmilk,chili,glow,glowmilk','two-ingredient mix',stains);
    const a={type:'milk',life:0,grip:2},b={type:'glow',life:0,grip:2};
    ageStain(a,12);ageStain(b,12);
    check(!a.grip&&b.grip>0&&b.fresh>0,'stain lifetimes');
    G.evt=EVENTS.find(e=>e.id==='gong');G.evtT=G.evt.dur;rat.charging=true;
    check(eventHint().burst&&eventHint().show,'event visual cue');
    rat.charging=false;
  }
  function flavors(){
    clean();
    for(const [id,ingredients] of Object.entries(RECIPES)){
      rat.gutTypes=[...ingredients];check(pooType()===id,'recipe '+id);
      rat.gutTypes.reverse();check(pooType()===id,'reverse recipe '+id);
    }
    rat.stamina=0;rat.tired=.54;
    eatIngredient('coffee',2);
    check(rat.stamina===36&&rat.tired<.3,'coffee restores stamina');
    eatIngredient('fish',2);eatIngredient('rice',2);
    check(pooType()==='fishrice'&&POO.fishrice.sticky&&POO.fishrice.smell>POO.rice.smell,'rice and fish');
    check(Casebook.snapshot().history.unlocked.includes('menu'),'all three ingredients');
    for(const type of ['fish','rice','coffee']){
      let vertices=0,ok=true;
      FoodModel.createFood(type).traverse(o=>{
        if(!o.geometry)return;
        vertices+=o.geometry.attributes.position.count;
        for(const a of Object.values(o.geometry.attributes))if(!a.array.every(Number.isFinite))ok=false;
      });
      check(ok&&vertices>0,type+' 3D model');
    }
    rat.gutTypes=['cheese'];
  }
  function senses(){
    clean();rat.inv=0;
    const testCat=()=>({x:rat.x-7,y:rat.y,ang:0,def:CATS.orange,floor:0,seed:2,idx:9812,path:[],hunt:true,
      state:'patrol',stun:0,chaos:0,slideT:0,slideHits:0,vx:0,vy:0,alert:0});
    const c=testCat(),x=rat.x;
    check(Senses.cat(c,7,.016),'line of sight');
    c.state='chase';rat.hidden=10;rat.x+=35;
    check(!Senses.cat(c,42,.016)&&c.state==='search'&&c.path.every(p=>p.x!==rat.x),'search last position');
    G.t+=5;Senses.cat(c,42,.016);
    check(c.state==='patrol','resume patrol after search');
    rat.x=x;
    const a=testCat();Senses.noise(rat.x,rat.y,20);
    Senses.cat(a,7,.016);check(a.state==='search','hearing investigation');
    rat.hidden=0;task('lure');c.state='chase';
    lureCats({cats:[c]},rat.x,rat.y);
    check(c.state==='lured'&&G.quest.done,'decoy diverts pursuit');
    const hunter={...testCat(),role:'broom'};
    check(Senses.human(hunter,7,.016),'human sight');
    hunter.state='chase';rat.hidden=2;Senses.human(hunter,7,.02,true);
    check(hunter.state==='search','human investigation');rat.hidden=0;
    const pile={x,y:rat.y,type:'chilmilk',r:44,runny:.6,grip:2,fromRat:true,smear:0,seed:1,floor:0,fresh:1};
    Evidence.begin('drop','sample',pile);G.poops.push(pile);
    c.state='chase';task('slip');
    check(Senses.sniff(c)===pile,'scent');
    startSlide(c,pile,0);check(c.chaos>2&&G.quest.done,'chili mix slip');
    check(!district('old'),'requires hole');
    const link=badge('link.old');
    check(link.value===1&&link.pair.taskDone&&!link.pair.challengeDone&&!link.unlocked,'short task before challenge');
    const hole=MAP.ground.objs.find(o=>o.kind==='hole');
    check(!!hole,'old town holes');
    if(hole){
      move(hole.x+.5,hole.y+.5);PlayInput.clear();clean();C3.snap();
      check(Burrow.focus()?.ref===hole,'reachable mouse hole');
    }
  }
  function hidden(){
    check(G.inHole&&G.holeSaves===1&&district('old'),'quiet stop in old town');
    check(badge('district.old').fresh&&badge('link.old').fresh&&badge('link.old').value===2,'district and link awarded together');
    const before=Casebook.snapshot().history.stamps;
    Casebook.event('hole');
    check(Casebook.snapshot().history.stamps===before,'repeated challenge event is idempotent');
    rat.inv=0;
    check(!Senses.sees({x:rat.x+3,y:rat.y,floor:G.floor},3),'burrow breaks line of sight');
    check(!Capture.catchCat(makeCat('orange',rat.x/TILE+.18,rat.y/TILE,G.floor))&&!Capture.state(),'cannot grab burrowed hero');
    clean();
  }
  function catalog(){
    const before=G.pursuit.loss,n=G.questsDone;
    check(QUESTS.length===new Set(QUESTS.map(r=>r[0])).size,'stable task IDs');
    for(const [id,,,stages] of QUESTS){
      task(id);
      for(const [event,needed] of stages){
        const stage=G.quest.stage;
        Assignments.tick('not-a-goal');
        check(G.quest.progress===0&&G.quest.stage===stage,'filter '+id);
        Assignments.tick(event,needed);
      }
      check(G.quest.done,'completion '+id);
      Assignments.tick(stages.at(-1)[0],20);
    }
    check(G.questsDone===n+QUESTS.length&&before===G.pursuit.loss,'one reward per task, no extra loss');
    const id=G.quest.id;
    Assignments.update(3.1);
    check(G.quest.id!==id&&!G.quest.done,'next task');
    const b=Casebook.snapshot();
    check(b.history.known.length===QUESTS.length&&b.history.unlocked.includes('ten'),'task collection');
    check(b.badges.filter(r=>r.group==='短任务').every(r=>r.unlocked&&r.value===r.goal),'all task milestones');
    check(b.history.stamps===b.stamps+3*b.completed&&b.history.tasks===b.count,'achievements never inflate stamps');
    check(!badge('link.crash').unlocked&&badge('link.crash').value===1,'check-in task alone cannot award crash link');
    check(b.newBadges.length===new Set(b.newBadges).size&&b.newBadges.filter(name=>name===badge('first').name).length===1,
      'repeat tasks do not duplicate awards');
    const rules=createAchievements(QUESTS,b.challenges,CITY3D.railways.length,Object.keys(CATS).length);
    const prior={tasks:QUESTS.length,known:QUESTS.map(r=>r[0]),districts:b.challenges.map(c=>c[0]),unlocked:[]};
    rules.collect(prior,null);
    check(prior.unlocked.includes('districts')&&!prior.unlocked.includes('sprint')&&!prior.unlocked.includes('tour'),
      'lifetime archive does not imply single-run accomplishments');
    for(const [id,row] of rules.byId){
      if(!row.pair)continue;
      const {quest,district}=row.pair;
      const r={taskIds:new Set(),done:new Set([district])};
      check(!rules.collect(prior,r).includes(id)&&!prior.unlocked.includes(id),'no lifetime shortcut '+id);
      r.taskIds.add(quest);
      check(rules.collect(prior,r).includes(id)&&!rules.collect(prior,r).length,'challenge first and deduplication '+id);
    }
  }
  function sprayStart(gut){
    clean();stopSpray();G.hitStop=0;
    G.cars=[];G.foods=[];G.poops.length=0;
    Object.assign(rat,{gut,gutTypes:['cheese'],slipT:0,tired:0,ang:0,sprinting:false,pouch:0});
    move(15,23.5);C3.snap();
  }
  function sprayWall(){
    sprayStart(95);
    move(HX(2.8),HY(7.1));rat.ang=Math.PI;C3.snap();
  }
  function sprayVerify(wall){
    const first=G.poops[0],spots=G.poops.filter(p=>p.trail);
    check(!rat.spray&&first?.runny===1,'spray completed');
    check(spots.length>0&&spots.every(p=>Evidence.of(p)===Evidence.of(first)),'one origin per trail');
    check(G.pursuit.ledger.poops.count===G.total&&correctLedger(),'only one cleaning fee per release');
    if(wall){
      check(rat.x/TILE>HX(1)&&rat.x/TILE<HX(2.7),'solid wall stops forward motion',rat.x/TILE);
      check(spots.length<9&&spots.every(p=>p.x/TILE>HX(1)),'trail clipped by wall',spots.length);
    }else{
      check(Math.abs(rat.x/TILE-19)<.13&&Math.abs(rat.y/TILE-23.5)<.13,'four tiles forward',[rat.x/TILE,rat.y/TILE]);
      check(spots.length>=9&&spots.every((p,i)=>p.x>(i?spots[i-1]:first).x),'continuous rear trail',spots.length);
    }
  }
  function caught(n){
    clean();rat.inv=0;rat.gut=n;rat.slack=.91;rat.leakCd=0;
    Capture.catchCat(makeCat('orange',rat.x/TILE+.18,rat.y/TILE,G.floor));check(!!Capture.state(),'catch');
    check(!!Capture.state()&&Tide.struggle[1].includes('无法挣脱')===(rat.gut<=0),'catch eligibility');
  }
  function mall(){
    clean();
    const b=CITY3D.allBuildings.find(b=>b.complex&&b.floors.length>1&&b.entrance&&!CITYBREACH.ruined(b.id));
    check(!!b,'mall exists');
    if(!b)return;
    for(const lv of [1,0]){
      check(CITYGAME.enterBuilding(b.id,lv),'mall floor '+lv);
      const rooms=SOURCES.filter(s=>s.buildingId===b.id&&s.level===lv&&s.stock);
      check(rooms.length>0,'food source '+lv);
      const src=rooms[0];
      if(src){
        const pos=nearestFreeSpot(src.x,src.y,0);
        rat.x=pos.x;rat.y=pos.y;
        const count=src.stock;
        for(let i=0;i<8&&src.stock===count;i++)finishSearch(src);
        check(src.stock<count,'real floor search '+lv);
      }
      rat.cd=0;rat.gut=90;
      check(doPoop(0),'floor cleaning charge '+lv);
      const status=Casebook.snapshot().challenges.find(c=>c[0]==='mall')[5];
      check(status===(2-lv)+' / 2 层','floor progress '+lv,status);
      check(!district('mall'),'no credit before leaving '+lv);
    }
    // Let one floor reach the actual Jolt scene before leaving it.
    task('cart');C3.snap();
  }
  function mallExit(){
    const ground=CITYGAME.current().built,g=CITYGAME.current().plan.lift,dt=1/60;
    move(g.x+.036,g.front+.42);rat.ang=-Math.PI/2;
    check(!CITYGAME.enterFloor(1)&&CITYGAME.useLift(),'lift requires physical boarding');
    for(let i=0;i<110;i++)CITYGAME.updateVertical(dt);
    for(let i=0;i<100&&rat.y/TILE>g.z+.04;i++)CONTACT3.move(rat,0,-.04*TILE,11);
    check(CITYGAME.liftState().canChoose,'walk inside lift',CITYGAME.liftState());
    const x=rat.x,y=rat.y;
    for(const lv of [1,0]){
      check(CITYGAME.enterFloor(lv),'lift selects '+lv);
      let last=CITYGAME.floorBaseY(),delta=0,mid=false;
      for(let i=0;i<180&&CITYGAME.isRiding();i++){
        CITYGAME.updateVertical(dt);
        const h=CITYGAME.floorBaseY();delta=Math.max(delta,Math.abs(h-last));last=h;
        if(h>1&&h<2)mid=true;
      }
      check(G.inBuilding?.level===lv&&mid&&delta<.26&&rat.x===x&&rat.y===y,'continuous lift '+lv,[last,delta,rat.x-x,rat.y-y]);
    }
    check(CITYGAME.current().built===ground&&!ground.group.getObjectByName('ci3:lift-shell').visible,
      'lift reuses the ground floor without a closed landing across the open car');
    const b=CITYGAME.current().building,dir=b.entrance.dir,d=CITYGAME.doorState().inside;
    const nx=(dir==='E')-(dir==='W'),nz=(dir==='S')-(dir==='N');
    move(d.x+.5,d.y+.5);rat.ang=Math.atan2(nz,nx);
    CITYGAME.update(dt);CITYGAME.openLobbyDoor();
    for(let i=0;i<45;i++)CITYGAME.update(dt);
    let maxStep=0;
    for(let i=0;i<50&&G.inBuilding;i++){
      const x0=rat.x,y0=rat.y;
      CONTACT3.move(rat,.04*TILE*nx,.04*TILE*nz,11);CITYGAME.update(dt);
      maxStep=Math.max(maxStep,Math.hypot(rat.x-x0,rat.y-y0)/TILE);
    }
    check(!G.inBuilding&&maxStep<.09,'walk out through opening',[dir,d,CITYGAME.doorState(),maxStep,rat.x/TILE,rat.y/TILE]);
    check(district('mall'),'different floors, one store');
    CITYGAME.goto(21,14);
  }
  function site(){
    clean();
    const list=SITE3.state().vehicles,o=list.find(o=>o.type==='wheelLoader');
    check(!!o&&list.length>=6,'worksite fleet');
    if(!o)return;
    CITYGAME.goto(o.x0+1.5,o.z0-.5);
    move(o.chassis.x1+.66,o.z0);
    check(SITE3.operate(o),'start loader');
    check(!SITE3.operate(o),'no duplicate activation');
    const root=Evidence.of(o);
    for(let i=0;i<210;i++)SITE3.advance(1/60);
    check(root?.count>=2&&district('site'),'load strikes two assets',root);
    check(badge('link.site').value===1&&badge('link.site').pair.challengeDone,'previous run task cannot count');
    task('machines');Assignments.tick('machine');Assignments.tick('machine');
    check(badge('link.site').fresh,'challenge before assignment also awards link');
    check(correctLedger(),'worksite balance');
  }
  const accidents=nativeAccidents(check,move);
  function response(render){
    clean();
    repairItem=CP3.items.find(o=>o.family==='props'&&/^(bench|lamp|trafficlight|hydrant|planter)$/i.test(o.type)
      &&o.fragments?.length&&o.box&&o.indexed&&!o.broken&&!o._hidden&&!o.wreckKey&&!o.core);
    check(!!repairItem,'street repair target');
    if(!repairItem)return;
    const o=repairItem;
    CITYGAME.goto(o.x+3,o.z+1);
    check(CITYDAMAGE.damage(o,99,false,true),'break street fixture');
    const loss=G.pursuit.loss;
    move(o.x,o.z);
    G.t+=9;Response3.update(.016);
    const crew=R3.scene.getObjectByName('市政工人');
    check(crew?.visible&&Response3.stats().workers===1,'maintenance worker on site');
    G.t+=19;Response3.update(.016);
    check(o.broken,'defer repair while occupied');
    move(o.x+5,o.z+3);G.t+=2;Response3.update(.016);
    check(!o.broken&&Response3.stats().fixed>0,'geometry restored',Response3.stats());
    check(loss===G.pursuit.loss,'no duplicate payment for repairs');
    // 保持工人在视野内，修完街具后继续步行，离开视野才回收。
    const inView=CL3.inView;
    try{
      CL3.inView=()=>true;
      G.t+=5;Response3.update(.016);
      const start=crew.position.clone();
      for(let i=0;i<30;i++){G.t+=1/60;Response3.update(1/60);}
      check(Response3.stats().walkingAway===1&&crew.visible&&crew.position.distanceTo(start)>.1,
        'on-foot worker stays in the scene after the job finishes');
      CL3.inView=()=>false;
      Response3.update(.016);
      check(!crew.visible&&!Response3.stats().walkingAway,'offscreen worker released');
    }finally{CL3.inView=inView;}

    // 实际路段上的事故。道路车辆、消防车和清障车必须按相同时间步推进。
    Response3.reset();
    let road;
    CL3.nearCars(160,160,400,c=>{
      const e=c.edge;
      if(!e||c.highway||c.effect||c.y>.3||e.width<5||e.len<38||e.len<=(road?.len||0))return;
      const x=e.midX,z=e.midZ;
      if(!CR3.carriageAt(x,z)||CITY3D.buildingAt(Math.floor(x),Math.floor(z)))return;
      road={x,z,len:e.len,yaw:c.yaw,base:c.y};
    });
    check(!!road,'connected street for the fire engine');
    if(!road)return;
    const {x,z,yaw,base}=road;
    CITYGAME.goto(x+12,z+12);
    const car={x:x*TILE,y:z*TILE,w:3.8*TILE,h:1.65*TILE,yaw,deckY:base,exploded:true,crashed:true};
    const civilian=G.npcs.find(n=>!n.dead&&!n.rail&&!n.burning&&!n.launched&&!n.floor);
    if(civilian){civilian.x=car.x;civilian.y=car.y;civilian.state='walk';}
    const fire=TideFire.light({x,z,base,scope:'street'},25,false,0,true);
    const upper=TideFire.light({x,z,base:base+6,scope:'street'},25,false,0,true);
    CL3.markHazard(x,z,5.2,base);
    Response3.crash(car);
    const blocked=[];Response3.blocks(blocked);
    check(blocked.length>0,'traffic closure');
    const dt=.05,player={x:rat.x/TILE,z:rat.y/TILE};
    let spraying=false,wet=false,moved=false,early=false;
    for(let i=0;i<1600&&!car.towed;i++){
      G.t+=dt;
      CL3.update(dt,null,{player});
      Response3.update(dt);
      const engine=Response3.stats().fireTrucks[0];
      if(engine?.state==='spraying')spraying=true;
      if(spraying&&fire?.life===0&&upper?.life>0)wet=true;
      if(car.tow){
        if(!wet)early=true;
        if(car.tow.align===1&&Math.hypot(car.tow.x-x,car.tow.z-z)>8)moved=true;
      }
    }
    if(civilian)check(Response3.stats().evacuated>0,'evacuation');
    check(spraying&&wet,'hose douses only crash level',{road,spraying,wet});
    check(!early,'delayed collection');
    check(moved,'wreck travels with truck',{road,service:Response3.stats()});
    check(car.towed,'wreck removal');
    // 沿用已验证能停靠的事故路段。路网和救援同步运动，避免把交通冻结在板车进场路线上。
    Response3.reset();
    const wreck=interruptedLoad(road,player);
    if(render&&wreck)accidents.loaded(wreck);
    else Response3.reset();
  }
  function interruptedLoad({x,z,yaw,base},player){
    const car=WRECK3.parkCarWreck({parkedWreck:true,kind:'sedan',scope:'street',
      x,z,y:base,base,yaw,len:3.8,wid:1.65,crashed:true});
    Response3.obstruction({...car,wreck:car});
    const step=()=>{G.t+=1/60;CL3.update(1/60,null,{player});Response3.update(1/60);};
    // 从视野外驶入并靠停，不能直接跳过进场路段。
    for(let i=0;i<60*80&&!Tide.crewAt(car);i++)step();
    for(let i=0;i<225;i++)step();
    const worker=Tide.crewAt(car);
    check(!!worker&&!car.tow,'crew reaches the wreck before loading',Response3.stats());
    if(!worker)return;
    const trap={x:worker.x,y:worker.y,type:'normal',r:24,grip:2,floor:0,fromRat:true,fresh:1};
    const upper={...trap,deckY:6},before=G.npcSlips||0;
    G.poops.push(upper);
    step();
    check(!Response3.stats().slipping&&upper.grip===2,'crew ignores elevated stain');
    G.poops.push(trap);
    const random=Math.random;
    try{Math.random=()=>.12;step();}finally{Math.random=random;}
    check(Response3.stats().slipping===1&&G.npcSlips===before+1&&trap.grip===1&&trap.smear>0,
      'crew uses pedestrian slip, grip and scoring',[worker.state,worker.x-trap.x,worker.y-trap.y,trap.grip]);
    for(let i=0;i<90;i++)step();
    check(!car.tow&&Response3.stats().slipping===1,'loading suspended during fall');
    trap.expired=true;
    for(let i=0;i<420&&car.tow?.align!==1;i++)step();
    check(car.tow?.align===1&&!Response3.stats().slipping&&trap.grip===1,'worker recovers and resumes once');
    G.poops=G.poops.filter(q=>q!==trap&&q!==upper);
    return car.tow?.align===1?car:null;
  }
  function roadDamage(){
    const grid=MAP[0].grid;
    let p;
    for(let z=1;z<94&&!p;z++)for(let x=1;x<99;x++)if(grid[z][x]==='='){p={x:x+.5,z:z+.5};break;}
    check(!!p,'old street found');
    if(!p)return;
    CITYGAME.goto(p.x,p.z);
    const at={...p,y:.4,base:0,scope:'street'};
    RoadDamage.reset();
    check(CR3.pavingYAt(p.x,p.z)==null,'flat road before detonation');
    move(p.x+7,p.z+2);
    CITYDAMAGE.detonate(at,4,1.6,{ratCrash:false});
    const start=RoadDamage.height(p.x,p.z,0);
    RoadDamage.update(.19);
    const mid=RoadDamage.height(p.x,p.z,0);
    RoadDamage.update(.35);
    const bottom=CR3.pavingYAt(p.x,p.z);
    check(start>-.08&&mid<start&&bottom<mid&&RoadDamage.count===1,'single expanding crater per blast');
    check(bottom<-.5&&CITYGAME.groundYAt(p.x*TILE,p.z*TILE)<-.5,'crater support');
    check(Math.abs(RoadDamage.height(p.x+.32,p.z,0)-bottom)<.045,'broad crater bed');
    RoadDamage.blast({...at,x:p.x+.18},4.3,1.7);
    RoadDamage.update(.6);
    check(RoadDamage.count===2&&CR3.pavingYAt(p.x,p.z)<bottom,'overlapping explosions deepen the bed');
    const b=CITY3D.bridges[0],a=(b.start+b.end)/2,q=b.point(a),y=b.height(a);
    RoadDamage.blast({...q,y:y+.4,base:y,scope:'street'},4,1.6);
    check(!!RoadDamage.gap(q.x,q.z,y)&&!RoadDamage.gap(q.x,q.z,b.roadY(a)),'bridge layer isolated');
    RoadDamage.update(.4);
    RoadDamage.reset();
    check(!RoadDamage.gap(q.x,q.z,y)&&CR3.pavingYAt(p.x,p.z)==null,'road reset');
    move(p.x,p.z);
    WRECK3.carBlast(at,4.3);
    RoadDamage.blast(at,4,1.6);
    rat.inv=10;
    C3.snap();
  }
  function clearRoadFire(){
    TideFire.douse(rat.x/TILE,0,rat.y/TILE,7,'street');
    C3.snap();
  }
  function section(){
    const id='bld-commercial-061',b=CITY3D.getBuilding(id);
    check(CITYGAME.enterBuilding(id,1),'enter workshop above the damaged bay');
    const corner=CITYBREACH.bearingStatus(b).zones.find(z=>z.id==='se');
    const safe=MAP[0].free.find(p=>p.x<b.x0+9&&p.y<b.y0+10);
    move(safe.x+.5,safe.y+.5);playerSupport();rat.jumpY=rat.jumpVy=0;
    for(const cell of corner.cells){
      const [tx,tz]=cell.split(':')[1].split(',').map(Number);
      CITYBREACH.hit(b,tx,tz,99,false,true,0,true);
    }
    G.t+=1.1;CITYBREACH.update();
    StructuralFalls.update();
    check(G.inBuilding?.level===1&&!CITYBREACH.ruined(id)&&CITYUI.room().damage?.length,'keep the supported part of the workshop');
    move(b.x1-3.5,b.y1-3.5);
    const height=CITYGAME.floorBaseY();
    StructuralFalls.update();
    check(G.inBuilding?.level===0&&Math.abs(rat.jumpY-height)<.05,'fall one storey inside the damaged workshop');
    check(CITYGAME.current().plan.sectionCuts?.length&&correctLedger(),'visible ceiling opening and accounted loss');
    const cam=new THREE.PerspectiveCamera(73,1.6,.045,1600);
    cam.position.set(b.x1-2,1.13,b.y1-2);
    cam.lookAt(new THREE.Vector3(b.x0+10,2.9,b.y0+12));cam.updateMatrixWorld(true);
    Tide.inspectionCamera=cam;Tide.editorPreview=true;
  }
  function collapse(){
    Tide.inspectionCamera=null;Tide.editorPreview=false;
    CITYGAME.leaveBuilding();
    rat.jumpY=rat.jumpVy=0;
    const b=CITY3D.allBuildings.find(o=>!o.complex&&!o.airport&&o.floors?.length>1&&o.entrance&&o.x1-o.x0>=7&&!CITYBREACH.ruined(o.id));
    check(b&&CITYGAME.enterBuilding(b.id,1),'second floor in a building');
    const x=rat.x,y=rat.y,top=CITYGAME.floorBaseY();
    // 完整坍塌校验必须击穿承重区。高层非承重墙破口本身不应掀掉整栋楼。
    for(const zone of CITYBREACH.bearingStatus(b).zones){
      const [tx,tz]=zone.cells[0].split(':')[1].split(',').map(Number);
      CITYBREACH.hit(b,tx,tz,99,false,true,0,true);
    }
    CITYBREACH.update();
    check(!CITYBREACH.ruined(b.id)&&!!G.inBuilding,'floor remains during the collapse warning');
    G.t+=.8;CITYBREACH.update();
    check(CITYBREACH.ruined(b.id)&&!G.inBuilding&&G.fall?.height===top,'floor removed beneath hero');
    let last=top,delta=0,mid=false;
    for(let i=0;i<200&&G.fall;i++){
      updateFall(1/60);const h=G.fall?.height||0;
      delta=Math.max(delta,Math.abs(h-last));last=h;if(h>1&&h<2)mid=true;
    }
    check(!G.fall&&mid&&delta<.32&&x===rat.x&&y===rat.y,'fall in place',[top,delta,x-rat.x,y-rat.y]);
  }
  // 实例外墙按街区共用材质，单个批次可以同时有数十个空间断面。
  // 用第 77 个洞对准取样点，检验实际着色器和复位路径，避免仅检查 JS 中的计数。
  let wall;
  function cutWall(close){
    if(close){BuildingCuts.release(wall.cuts);return;}
    const x=rat.x/TILE,z=rat.y/TILE,y=250;
    const plane=new THREE.PlaneGeometry(12,8);
    const front=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({color:0xff1818}));
    const back=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({color:0x15ff20}));
    front.position.set(x,y,z);back.position.set(x,y,z-.3);
    R3.add(front);R3.add(back);
    const cuts=[];
    function cut(i,j){
      const aperture=BuildingCuts.box(x+i,z,y+j-.36,y+j+.36,.72,.5);
      cuts.push(aperture);BuildingCuts.aperture(front,aperture);
    }
    for(let i=-5;i<=5;i++)for(let j=-3;j<=3;j++)if(i||j)cut(i,j);
    cut(0,0);
    wall={cuts};
    const cam=new THREE.PerspectiveCamera(60,1.6,.045,1600);
    cam.position.set(x,y,z+7.3);cam.lookAt(x,y,z);cam.updateMatrixWorld(true);
    Tide.inspectionCamera=cam;Tide.editorPreview=true;
  }
  function ruins(){
    const b=CITY3D.getBuilding('bld-commercial-061'),x=(b.x0+b.x1+1)/2,z=(b.y0+b.y1+1)/2;
    CITYBREACH.sweep(b);
    CITYGAME.goto(x-1,z);
    clean();
    const pieces=CITYPARTS.query(x,0,z,20,9).filter(o=>o.site===b.id);
    const beam=pieces.find(o=>o.name==='lintel'),ramp=pieces.find(o=>o.name==='ramp');
    move(beam.x,beam.z);
    check(CONTACT3.canFit(HERO3.get('rat').body)&&!CONTACT3.canFit(HERO3.get('capybara').body),'physical clearance below the slab');
    move(ramp.x,ramp.z);
    rat.jumpY=ramp.top*.5;rat.jumpVy=0;
    syncCarSupportAfterMove();
    check(rat.onPlatform&&Math.abs(rat.jumpY-ramp.top*.5)<.06,'supported partway up the ramp');
    const cam=new THREE.PerspectiveCamera(61,1.6,.045,1600);
    cam.position.set(x+2,4.3,z+10.5);
    cam.lookAt(new THREE.Vector3(x-1,.7,z+.93));cam.updateMatrixWorld(true);
    Tide.inspectionCamera=cam;Tide.editorPreview=true;
  }
  let pursuer=null,rideSlip=false,boardedStation=false;
  const railTrace=[];
  Tide.testStreetCat=()=>{
    // A real pursuer already on the approach, not an invented station resident.
    const cat=makeCat('orange',rat.x/TILE+.16,rat.y/TILE+.09,0);
    cat.homeZone='street';cat.hunt=true;cat.state='chase';
    cat.safeX=cat.x;cat.safeY=cat.y;
    G.cats.push(cat);pursuer=cat;
  };
  function rail(){
    clean();rat.inv=420;
    trainCat=false;task('citytrip');
    const before=G.questsDone;
    const result=Tide.railExercise('green');
    check(result.ok,'board, transfer and exit',result.detail);
    check(G.questsDone>before&&Assignments.summary().log.some(entry=>entry[0]==='搭个便车'),'trip quest');
    check(boardedStation&&trainCat&&rideSlip&&district('rail'),'escape same cat at next stop',
      [result.detail,boardedStation,trainCat,rideSlip,pursuer?.state,pursuer?.stepOn?.mode,district('rail'),railTrace.slice(0,35)]);
    pursuer=null;
    METRO_CATS.clear();clean();
    const airportLink=Tide.railExercise('terminal');
    check(airportLink.ok,'airport platform in both directions',airportLink.detail);
    METRO_CATS.clear();clean();
  }
  Tide.testRailStep=dt=>{
    const r=Tide.railState();
    if(!r){Casebook.update(dt);return;}
    G.t+=dt;
    METRO_CATS.update(dt);
    if(pursuer?.rail)boardedStation=true;
    if(pursuer&&!district('rail')){
      const frame=[r.mode,pursuer.stepOn?.mode,pursuer.hunt?'hunt':'lost',pursuer.waiting?'wait':'',rideSlip?'slip':''].join('/');
      if(frame!==railTrace.at(-1))railTrace.push(frame);
    }
    if(pursuer&&r.mode==='train'&&pursuer.stepOn?.train===r.train){
      trainCat=true;
      if(!rideSlip&&r.train.open&&r.train.stop?.hubId!==r.st.hubId){
        rat.gut=CFG.gutMax;rat.cd=0;rat.gutTypes=['rice'];
        rideSlip=doPoop(.75);
      }
    }
    Casebook.update(dt);
  };
  function airport(){
    const here=[rat.x/TILE,rat.y/TILE];
    if(!first)first=here;
    const [x,z]=TIDE_FRAME.spawn();
    check(Math.hypot(here[0]-x,here[1]-z)<2.6,'T1 origin',here);
    check(Math.hypot(first[0]-here[0],first[1]-here[1])<.15,'consistent retry origin',here);
  }
  function releaseCart(){
    clean();task('cart');
    check(CITYGAME.enterBuilding(TIDE_SITE.terminal.id,1),'departures');
    const p=CITYGAME.current().plan,o=p.objs.find(o=>o.service==='cart'&&o.x-p.x0===51&&o.y-p.y0===6)||
      p.objs.find(o=>o.service==='cart');
    move(o.x+1.35,o.y+.41);rat.ang=Math.PI;C3.snap();
    check(post(o,'cart')&&o.broken,'release luggage cart');
    const scene=TideDynamics.snapshot();
    cart=TideDynamics.target()?.ref;
    check(cart?.airportCart&&scene.dynamic.some(a=>a[1]==='trolley'),'cart target',{near:scene.dynamic.map(a=>a.slice(0,6)),mouse:[rat.x/TILE,rat.y/TILE],base:scene.base});
    if(!cart)return;
    TideDynamics.kick(cart);
    push=Evidence.of(cart);
    check(push?.airportCart&&push.heavy&&G.quest.stage===1,'cart push starts chain');
    TideDynamics.invalidate();
  }
  function impact(){
    if(!cart)return;
    TideDynamics.invalidate();
    const scene=TideDynamics.snapshot();
    check(scene.solids?.some(a=>a[8]>0&&a[8]!==cart.id),'exported airport fixtures');
    // All contact data here comes from the native Jolt world.
    check(push?.count>0&&G.quest.done,'cart impact and physical quest',[push,cart.x,cart.y,cart.z,cart.lastImpact,cart.velocity]);
    check(!district('airport'),'airport challenge also requires seat');
    check(correctLedger(),'cart balance');
  }
  let gate;
  function board(n){
    gate=TIDE_T1.gates[n].id;
    clean();
    if(!TIDE_FRAME.inside()||G.inBuilding.level!==1)check(CITYGAME.enterBuilding(TIDE_SITE.terminal.id,1),'re-enter departures');
    const p=CITYGAME.current().plan,s=TIDE_AIRPORT.state(),g=TIDE_T1.gates[n],q=g.id;
    check(!s.seated,'empty seat');
    check(!('ticket' in s||'screened' in s||'boarding' in s),'no mouse credentials');
    task('checkin');
    target(p,g.x,40.32);TIDE_AIRPORT.step(0);
    check(!post(null,'board',q)&&!s.walkGate,'reader cannot board mouse');
    target(p,g.x,43.5);TIDE_AIRPORT.step(0);
    check(s.walkGate===q&&!s.inCabin&&!G.quest.done,'bridge only '+q);
    target(p,g.axis,60.5);TIDE_AIRPORT.step(0);
    check(s.inCabin===q&&G.quest.done,'boarding '+q);
    const seat=p.objs.find(o=>o.service==='seat'&&o.gate===q&&!o.broken&&!o.occupied);
    target(p,g.axis,seat.y+.5-p.y0);
    check(TIDE_AIRPORT.nearby(p).some(t=>t.ref.owner===seat),'seat within reach');
    task('seat');
    check(post(seat,'seat',q)&&s.seated?.self===seat&&G.quest.done,'take seat');
    check(district('airport')===!!push,'airport challenge requires an earlier luggage cart collision');
  }
  function unseat(){
    const s=TIDE_AIRPORT.state();
    check(TIDE_FRAME.inside()&&!s.seated&&G.inBuilding.level===1,'leave seat in place');
    clean();
  }
  let tracked=null;
  function trackFlight(){
    check(TIDE_AIRPORT.state().pages.length===4,'four distinct flight notes');
    check(!district('crash')&&!TIDE_RUNAWAY.active(),'on foot, no premature crash');
    check(!badge('district.crash').unlocked&&badge('link.crash').value===1,'no premature aircraft medals');
    tracked={count:0,last:null,peak:0,step:0,view:0,min:Infinity,loss:G.pursuit.loss};
  }
  function fly(){
    if(!tracked)return;
    const a=TIDE_RUNAWAY.state(),local=TIDE_FRAME.inside();
    const xy=local?TIDE_FRAME.at(rat.x/TILE,rat.y/TILE):[rat.x/TILE,rat.y/TILE];
    const pos=new THREE.Vector3(xy[0],a?.y??ActorModels.ratPose().y,xy[1]);
    const cam=local?TIDE_FRAME.camera(R3.camera.position):R3.camera.position.clone();
    if(tracked.last){
      tracked.step=Math.max(tracked.step,pos.distanceTo(tracked.last));
      tracked.view=Math.max(tracked.view,cam.distanceTo(tracked.cam));
    }
    tracked.last=pos;tracked.cam=cam;tracked.count++;
    if(!a)return;
    if(a.hit&&G.lives>0)tracked.alive=true;
    if(CX.lastBlast?.from==='aircraft')tracked.exploded=true;
    if(!a.hit&&district('crash'))tracked.early=true;
    if(!a.pose||a.hit)return;
    tracked.peak=Math.max(tracked.peak,a.pose.height);
    for(const b of TIDE_AIRFIELD.state().aircraft){
      if(Math.abs(b.height-a.pose.height)<7)
        tracked.min=Math.min(tracked.min,Math.hypot(b.x-a.pose.x,b.z-a.pose.z));
    }
  }
  function land(){
    if(!tracked){check(false,'no ride observed');return;}
    const markers=TIDE_RUNAWAY.markers();
    const w=TIDE_WRECKAGE.stats()[0];
    check(w&&w.crater&&w.track>5&&w.sections===11&&w.landed===w.sections,'runway trench and all sections on ground',w);
    check(w&&w.panels>=90&&w.settled===w.panels&&w.age>5.6,'debris survives the fireball',w);
    console.log('runway remains',JSON.stringify(w));
    check(!tracked.early&&district('crash')&&tracked.peak>10,'airborne, impact then credit',tracked);
    check(badge('district.crash').fresh&&badge('link.crash').fresh,'crash and one-way ticket on fatal impact');
    check(!push||badge('tour').fresh&&badge('link.airport').fresh&&badge('link.rail').fresh,'metro, luggage and tour achievements');
    check(G.over&&G.lives===0&&!tracked.alive&&tracked.exploded&&G.deathBy==='airCrash'&&Tide.conclusion?.entry.k==='airCrash',
      'one fatal aircraft explosion',tracked);
    check(!G.inBuilding&&tracked.step<2.31,'continuous world-space motion up to impact',tracked);
    check(tracked.view<7&&tracked.min>20,'continuous camera, other aircraft separation',tracked);
    check(markers.length===1&&markers[0][4]===true&&TIDE_T1.gates.every(g=>TIDE_STRUCTURE.available(g.id)===(g.id!==gate)),'only the departed aircraft leaves a wreck');
    check(correctLedger()&&G.pursuit.loss>tracked.loss&&Evidence.report().chains.some(c=>c.kind==='runaway'&&c.steps.filter(s=>s.label==='客机损坏').length===1),'one balanced aircraft incident',Evidence.report().chains.map(c=>[c.kind,c.count]));
    check(Tide.conclusion?.entry.s===G.pursuit.loss&&Tide.conclusion?.report.items.reduce((a,r)=>a+r.amount,0)===G.pursuit.loss,
      'crash result includes damage before closing');
    const before=G.pursuit.loss;
    for(let i=0;i<3;i++)TIDE_RUNAWAY.update(.03);
    check(before===G.pursuit.loss,'impact only once');
    tracked=null;
  }
  function verifyRestart(){
    check(TIDE_WRECKAGE.stats().length===0,'retry clears wrecks and pavement damage');
    check(!TIDE_RUNAWAY.active()&&!TIDE_RUNAWAY.markers().length&&TIDE_T1.gates.every(g=>TIDE_STRUCTURE.available(g.id)),
      'retry restores both stands');
    check(!district('crash')&&Casebook.snapshot().history.districts.includes('crash'),'retry separates challenge and history');
    check(!Casebook.snapshot().newBadges.length&&badge('link.crash').unlocked&&!badge('link.crash').fresh,'no re-award after restart');
    check(!badge('link.plant').value&&!Casebook.medal(),'unsolved pair and HUD reset');
  }
  function stash(){
    clean();rat.gut=CFG.gutMax*.7;eatIngredient('cheese',CFG.eatGain);
    check(rat.pouch===CFG.eatGain,'hamster stores food');rat.gut=0;usePouch();
    check(!rat.pouch&&rat.gut===CFG.eatGain,'one automatic refill');
  }
  let picture=null;
  const control=C3.update;
  C3.update=function(dt){
    control(dt);
    if(!picture)return;
    const {x,z,q,y,lift}=picture;
    R3.camera.position.set(x+.56*q,y+.43*q,z+.83*q);
    R3.camera.lookAt(x,y+lift,z);R3.camera.updateMatrixWorld();
  };
  function inspectFX(id){
    if(id==='done'){picture=null;return;}
    clean();
    let [x,z]=TIDE_SITE.world(id==='road'?75:id==='pile'?47:15,92);
    const air=id==='engine';
    if(air)[x,z]=TIDE_SITE.world(TIDE_T1.gates[0].axis,70);
    const obj={x,z,base:.03,y:.05,scope:'street',dx:1,dz:0};
    VisualSettings.setHour(id==='pile'?21:14);
    move(x+4.46,z+2.72);
    rat.inv=120;G.shake=G.shakeT=0;
    const q=air?36:id==='road'?11:6.9;
    picture={x,z,q,y:.16,lift:air?4.56:id==='road'?1.82:1.17};
    if(id==='pile'){
      addFire(x*TILE,z*TILE,0,23);
      addFire((x+1.05)*TILE,(z+.14)*TILE,0,19);
    }else if(id==='road'){
      WRECK3.carBlast(obj);
      WRECK3.scatter(obj,'metal',18,1.73);
      WRECK3.scatter(obj,'fire',30,1.9);
      WRECK3.plume(obj,'fire',1.68,1.95);
      CX.blast(x*TILE,z*TILE,0,{R:128,power:1.45,ignite:true,from:'car',source:{ratCrash:true}});
    }else if(id==='wreck'){
      WRECK3.plume({...obj,y:.44},'wreck',10,1.5);
      WRECK3.plume({...obj,y:.24,x:x+2.1},'fire',2.65,1.1);
    }else if(air){
      // 从真实进气口触发机坪事故，走吸入、工作人员判定和廊桥破坏的同一条路径。
      const ship=TIDE_JET.parked[0],mouths=[];
      JetGeometry.collect(mouths,ship.matrix,null,ship.owner);
      const at=mouths[1];
      const staff=spawnNPC('guard',Math.floor(at.x),Math.floor(at.z));
      Object.assign(staff,{airportStaff:true,x:at.x*TILE,y:at.z*TILE});
      G.npcs.push(staff);
      for(let i=0;i<16&&!staff.dead;i++)TIDE_JET_HAZARD.update(1/60);
      check(staff.deathKind==='engine'&&ship.owner.broken,'apron staff impact ruptures the assigned jet');
    }
  }

  function revisit(n){
    const w=TIDE_WRECKAGE.stats()[0];
    if(n===0){
      check(w?.crater&&w.sections===11&&w.landed===11&&w.bridge===3&&w.settled===w.panels,'apron has a broken jet, bridge and surface',w);
      console.log('apron remains',JSON.stringify(w));
      move(21,14);
    }else if(n===1){
      check(w&&!w.visible,'distant debris culled',w);
      move(picture.x+4.46,picture.z+2.72);
      picture.q=44;picture.lift=2.9;
    }else check(w?.visible&&w.crater&&w.landed===11&&w.settled===w.panels,'revisit restores wreck without second explosion',w);
  }
  let barrels;
  function drum(n){
    if(!n){
      clean();
      barrels=TideDynamics.nearProps(15,.015,20.6,2.6,'street').filter(o=>o.kind==='drum');
      check(barrels.length===2,'courtyard oil drums');
      if(barrels.length!==2)return;
      const first=barrels[0];
      Evidence.begin('kick','滚动油桶',first);
      check(Evidence.within(first,CITYDAMAGE.damage,first,99,false,true),'direct drum hit');
      check(!barrels[1].broken,'delayed ignition');
      return;
    }
    if(barrels.length!==2)return;
    const origin=Evidence.of(barrels[0]);
    check(barrels[1].broken&&origin?.count>=2,'staggered damage returns to original carrier',origin);
    check(G.fires.some(f=>Evidence.of(f)===origin),'fire inherits source');
    check(correctLedger(),'fire damage balance');
  }
  function streetBins(){
    const old=MAP[0].objs.filter(o=>['trash','dumpster','bin'].includes(o.kind)&&!o.broken);
    const fixed=CITYPARTS.searchable;
    const props=CP3.items.filter(o=>o.type==='trash');
    const indexed=new Map();
    for(const s of SOURCES){
      const o=s.owner||s.obj;
      if(o)indexed.set(o,(indexed.get(o)||0)+1);
    }
    check(old.length&&old.every(o=>indexed.get(o)===1),'one source per old town bin',old.length);
    check(old.filter(o=>o.kind==='trash').every(o=>OldFixtures.anim(o)?.kind==='lid'),'street lids');
    check(props.length&&props.every(o=>o.fragments?.length&&indexed.get(o)===1),'street bin meshes and sources',props.length);
    check(fixed.length&&fixed.every(o=>o.fragments.length&&indexed.get(o)===1),'park and terminal bin meshes and sources',fixed.length);
    check(!SOURCES.some(s=>s.key==='outdoorBin'&&!s.obj),'no detached bin target');
    for(const o of [old.find(o=>o.kind==='trash'),fixed.find(o=>o.family==='park'),props[0]]){
      const s=SOURCES.find(s=>o&&(s.owner===o||s.obj===o));
      if(!s){check(false,'missing street bin sample',o?.type);continue;}
      const b=sourceBox(s);
      move(s.x/TILE,s.y/TILE);
      check(b&&interactables().some(t=>t.ref===s),'bin in interaction list',s.key);
    }
  }
  function downtown(close){
    if(!close)streetBins();
    const b=TideBoard.site();
    clean();move(close?b.x-3.5:b.watchX,close?b.z+12:b.watchZ);
    C3.yaw=Math.atan2(rat.x/TILE-b.x,rat.y/TILE-b.z);C3.pitch=.2;C3.snap();
    if(close){
      const carrier={x:rat.x,y:rat.y,floor:0};
      Evidence.begin('drop','第 1 坨 · 香蕉',carrier);
      PURSUIT.record('carCrashes','taxi',{source:carrier});
    }
    check(correctLedger(),'broadcast setup balances');
  }
  function venue(name){
    clean();
    const [id,level,devices]={
      lobby:['南湾酒店',0,['wedding']],restaurant:['南湾酒店',1,['buffet']],gym:['南湾酒店',2,['gym']],
      offices:['环贸中心',1,['copy']],arcade:['中城购物中心',0,['cart','door','belt']],
      shopping:['中城购物中心',1,['cart']],bags:[TIDE_SITE.terminal.id,0,[]]
    }[name];
    const place=CITY3D.allBuildings.find(o=>o.name===id||o.id===id);
    check(place&&CITYGAME.enterBuilding(place.id,level),'visit '+name);
    const p=CITYGAME.current().plan;
    if(name==='bags'){
      move(p.x0+TIDE_T1.baggage,p.y0+TIDE_T1.feeds[0]);C3.snap();
      const bag=TIDE_AIRPORT.nearby(p).find(t=>t.ref.service==='hideInBag');
      check(bag&&TIDE_AIRPORT.use(bag.ref),'board bag at carousel');
      return;
    }
    Pranks.update(1/60);
    const found=new Map();
    for(const tile of MAP[0].free){
      move(tile.x+.5,tile.y+.5);
      if(CONTACT3.blocked(rat.x,rat.y,9,0))continue;
      const choice=Pranks.offer();
      if(choice)found.set(choice.ref.key,choice);
    }
    for(const key of devices)check(found.has(key),name+' walkable interaction '+key,Array.from(found.keys()));
    const best=found.get(devices[0]);
    if(!best){target(p,3,3);return;}
    if(name==='lobby'||name==='offices'){C3.pitch=.43;C3.yaw=0;}
    move(best.x/TILE,best.y/TILE);C3.snap();
    check(Pranks.use(best),name+' action');
    if(best.ref.rider)check(Pranks.use(Pranks.offer()),'jump off immediately');
  }
  function delivered(){
    const s=TIDE_AIRPORT.state().luggage;
    check(!s?.ride&&Math.abs(rat.y/TILE-TIDE_SITE.terminal.y0-TIDE_T1.feeds[1])<.2,'T1 transfer with collision',s?.z);
    check(correctLedger(),'venue records balance');
  }
  function bayTreeJump(){
    const {x,z,seatTop}=newBayTree;
    move(x,z+6.13);rat.ang=-Math.PI/2;
    rat.jumpVy=rat.jumpY=0;rat.onCar=rat.onPlatform=false;
    check(tryJump(),'jump in atrium');
    for(let i=0;i<56;i++){
      updateJump(1/60);
      if(i<34)CONTACT3.move(rat,0,-2,11);
      syncCarSupportAfterMove();
    }
    const p=CITYGAME.current().plan;
    check(rat.onPlatform&&rat.y/TILE<z+4.7&&Math.abs(rat.jumpY+p.surfaceY-seatTop)<.01,
      'land on tree bench',[rat.y/TILE,rat.jumpY,rat.onPlatform]);
  }
  function walkBay(dx,dz,n){
    const dt=.025;
    rat.ang=Math.atan2(dz,dx);
    let maxStep=0;
    for(let j=0;j<n;j++){
      const x=rat.x,z=rat.y,h=Tide.railState()?.y??CITYGAME.floorBaseY();
      rat.vx=dx*2*TILE;rat.vy=dz*2*TILE;
      if(!BAYRAIL.move(rat,dt)&&!CITYGAME.moveVertical(dt))
        CONTACT3.move(rat,rat.vx*dt,rat.vy*dt,11);
      maxStep=Math.max(maxStep,Math.hypot((rat.x-x)/TILE,(rat.y-z)/TILE,(Tide.railState()?.y??CITYGAME.floorBaseY())-h));
    }
    rat.vx=rat.vy=0;
    return maxStep;
  }
  function bayDoorViews(){
    const yaw=C3.yaw,pitch=C3.pitch,zoom=C3.dist,shake=G.shake;
    const step=()=>{C3.update(.025);C3.finishFrame();};
    Tide.inspectionCamera=null;Tide.editorPreview=false;
    G.shake=0;
    // 从站内、室内两侧看同一门洞。每步 5cm，停步后也观察到阻尼结束。
    for(const [level,angle,tilt,distance] of [
      [6,Math.PI,-.30,2.45],[6,Math.PI-.35,.42,2.45],[6,0,.42,3.6],[0,Math.PI,.42,2.45]
    ]){
      BAYRAIL.reset(false);
      CITYGAME.enterBuilding('xinwancheng',level);
      const gate=StationEntry.bayDoor(level?'central':'central-b');
      move(gate.x,gate.z+.88);rat.jumpY=rat.jumpVy=0;
      C3.yaw=angle;C3.pitch=tilt;C3.setZoom(distance);C3.snap();
      for(let i=0;i<50;i++)step();
      const eye=C3.camera.position.clone(),rotation=C3.camera.quaternion.clone();
      const model=CITYGAME.current().built.group,people=G.npcs;
      let turn=0,stride=0;
      for(const dir of [-1,1]){
        for(let i=0;i<76;i++){
          if(i<44)walkBay(0,dir,1);
          if(i<44&&(BAYRAIL.active()||WorldManager.concourse()))WorldManager.update();
          step();
          stride=Math.max(stride,eye.distanceTo(C3.camera.position));
          eye.copy(C3.camera.position);
          turn=Math.max(turn,rotation.angleTo(C3.camera.quaternion));
        }
        check(dir<0?Tide.railState()?.mode==='hall':G.inBuilding?.level===level,
          'cross central passage',[level,dir,rat.x/TILE,rat.y/TILE]);
        const preview=WorldManager.concourse();
        check(dir<0?preview?.room?.built.group===model&&model.parent&&model.visible&&preview.state.npcs===people:
          !preview&&CITYGAME.current()?.built.group===model&&G.npcs===people,
          'keep central room and occupants across passage',[level,dir]);
      }
      check(stride<.18&&turn<.055,'continuous central passage camera',{level,angle,tilt,distance,stride,turn});
      CITYGAME.leaveBuilding();
    }
    C3.yaw=yaw;C3.pitch=pitch;C3.setZoom(zoom);G.shake=shake;
  }
  function newBay(){
    clean();rat.inv=420;VisualSettings.setHour(13);
    const b=CITY3D.getBuilding('xinwancheng');
    check(b?.floors.length===7,'seven commercial floors');
    CITYUI.showFloorPicker(b,2,()=>{});
    const labels=CITYUI.floorPicker().floors.filter(f=>f[3]).map(f=>[f[1],f[3]]);
    CITYUI.close();
    check(labels.length===3&&labels[0][1].includes('R')&&labels[2][1].includes('B'),'compact transfer hints',labels);
    const use=key=>{
      const t=CITYGAME.interactables().find(a=>a.ref?.newBay===key);
      check(t&&Interactions.reachable(t)&&CITYGAME.useTarget(t),'interact '+key);
    };
    CITYGAME.goto(b.entrance.x,b.entrance.y);
    function cross(x,z,dir,inside){
      move(x,z);rat.ang=dir*Math.PI/2;CITYGAME.update(1/60);
      let delta=0;
      for(let i=0;i<23;i++){
        const y=rat.y;
        CONTACT3.move(rat,0,dir*2,11);CITYGAME.update(1/60);
        delta=Math.max(delta,Math.abs(rat.y-y));
      }
      check(!!G.inBuilding===inside&&delta<2.1&&dir*(rat.y/TILE-z)>1.08&&Math.abs(rat.x/TILE-x)<.08,
        'walk through arcade',[x,z,dir,rat.x/TILE,rat.y/TILE,delta]);
    }
    const {edges,paths}=CL3.bayTraffic();
    const lanes=edges.filter(e=>newBayRoads.routes[e.roadId]);
    for(const road of ['st-n7','st-n9','bay-park']){
      const pts=lanes.filter(e=>e.roadId===road).flatMap(e=>[...e.laneF.pts,...e.laneB.pts])
        .filter(q=>road==='bay-park'||newBayRoads.replaced(road,q.x,q.z));
      const bad=pts.find(q=>!(newBayRoads.project(q.x,q.z)?.d<1.8));
      check(pts.length>1&&!bad,'lane alignment '+road,bad);
    }
    const walks=paths.filter(p=>p.roadId.startsWith('bay-walk-'));
    const samples=walks.flatMap(p=>p.pts);
    const badFoot=samples.find(q=>newBayRoads.noFoot(q.x,q.z)||CITY3D.buildingAt(Math.floor(q.x),Math.floor(q.z)));
    check(walks.length===newBayRoads.walks.length&&!badFoot,'pedestrian routes outside portals and buildings',badFoot);
    const solid=(x,z,r=8)=>CONTACT3.blocked(x*TILE,z*TILE,r,0,.3);
    const obstacles=samples.filter(q=>newBayRoads.plaza(q.x,q.z)&&solid(q.x,q.z));
    check(!obstacles.length,'public footways clear of walls, planters and railings',obstacles);
    const leak=newBayFrontage.panels.find(q=>!solid(q.x,q.z,1));
    check(!leak,'continuous street contact at the curved plinth',leak);
    // The two wings are wound in opposite directions. Probe the same strip
    // of pavement just outside each face, including partially occupied cells.
    const ghost=newBayFrontage.panels.find(({x,z,d,yaw},i)=>{
      if(Math.abs(x-newBayFrame.x)<(z<221?10:8))return false; // projecting doorway piers
      const step=(i<newBayFrontage.segments?1:-1)*(d/2+.38);
      return solid(x+step*Math.sin(yaw),z+step*Math.cos(yaw),5);
    });
    check(!ghost,'clear pavement along both curved wings',ghost);
    for(const [x,z] of [[586.5,228.5],[592,203.55],[652.6,213.55],[607.46,242.1],[657.8,225.1]])
      check(!solid(x,z),'no leftover plot or furniture collision',[x,z]);
    const missing=[...newBayGardens.north,...newBayGardens.beds].find(([x,z])=>!solid(x,z));
    check(!missing,'seating and tree wells have solid bases',missing);
    move(656,212.8);rat.ang=Math.PI/2;
    for(let i=0;i<94;i++)CONTACT3.move(rat,0,3,11);
    check(!rat.bayTunnel&&rat.y/TILE>219.75&&CITYGAME.ratGroundY()>=0,'walk over east ramp roof',[rat.x/TILE,rat.y/TILE]);
    const covered=newBayRoads.project(656,216.5);
    check(!covered.ramp&&covered.y< -3&&newBayRoads.ramp(659,216.5)&&solid(newBayRoads.eastMouth-.1,216.5),
      'sloping east lane below deck, parapet at the open end',covered);
    check(!CITY3D.intersections.some(q=>q.roads.includes('st-n7')&&q.roads.includes('st-n9')),'retired surface crossing');
    move(544.98,216.5);
    for(let i=0;i<245;i++)CONTACT3.move(rat,4,0,11);
    check(rat.bayTunnel&&CITYGAME.ratGroundY()< -3.52,'walk down ramp',[rat.x/TILE,CITYGAME.ratGroundY()]);
    move(598,198);
    check(CITYGAME.ratGroundY()< -3.5&&CITYGAME.groundYAt(599*TILE,198*TILE)>=0,'separate street pedestrians from tunnel');
    const pursuit=G.pursuit,officer={role:'police',x:rat.x,y:rat.y,borderUntil:G.t+5};
    pursuit.map=MAP[0];pursuit.units.push(officer);
    rat.inv=0;
    check(!PATROL3.sees(officer)&&!Capture.catchPursuer(officer),'no street grab through tunnel ceiling');
    const loss=pursuit.loss;
    PURSUIT.update(1/60,true);
    check(!pursuit.map&&!pursuit.units.length&&!Capture.state()&&pursuit.loss===loss,'clear pending street attacks');
    rat.inv=420;
    G.evtNext=0;updateEvents(.1);
    check(!G.evt&&!eventScene().walkers.length,'tunnel excludes random events');
    G.evtNext=999;
    move(611,241);
    CITYGAME.update(1/60);WorldManager.refreshConcourse();
    const drive=CITYGAME.previewPlan();
    check(drive?.level===1&&drive.newBay,'B1 visible from the approach road');
    for(let i=0;i<25;i++){CONTACT3.move(rat,4,0,11);CITYGAME.update(1/60);}
    check(G.inBuilding?.level===1,'driveway to B1',rat.x/TILE);
    check(CITYGAME.current().plan===drive,'retain the garage across the driveway');
    CITYGAME.leaveBuilding();
    PURSUIT.update(1/60,true);
    check(!rat.bayTunnel&&pursuit.map===MAP[0]&&PURSUIT.eligible(officer),'street patrol resumes outside');
    const screen=TideBoard.frame();
    for(const [z,dir,xs] of [[203,1,[612.6,616.5,619.5,624.5,626.3]],[239,-1,[614.6,617,619.5,622,624.3]]]){
      move(619.5,z-12*dir);CITYGAME.update(1/60);WorldManager.refreshConcourse();
      const lobby=CITYGAME.previewPlan(),view=WorldManager.concourse();
      const customer=view?.state.npcs.find(n=>n.shop&&n.kind==='shopper');
      check(lobby?.level===2&&lobby.newBay&&view?.plan===lobby&&customer,'live shops visible from square',z);
      const machine=CITYACT.listIndoor(lobby).find(t=>t.ref?.variant?.shop)?.ref;
      move(619.5,z-dir);CITYGAME.update(1/60);
      for(const x of [xs[0]-1.2,xs.at(-1)+1.2])
        check(CONTACT3.blocked(x*TILE,(z-dir*.38)*TILE,6,0,.3),'solid porch pier',[x,z]);
      for(const x of xs){
        cross(x,z-dir*.5,dir,true);
        check(CITYGAME.current().plan===lobby&&G.npcs.includes(customer)&&machine&&
          CITYACT.listIndoor(lobby).some(t=>t.ref===machine),'keep room, customer and machine when entering',[x,z]);
        const indoor=TideBoard.frame();
        check(indoor&&screen&&indoor.x===screen.x&&indoor.y===screen.y&&indoor.z===screen.z,'continuous plaza screen',[x,z]);
        cross(x,z+dir*.5,-dir,false);
        check(CITYGAME.previewPlan()===lobby&&WorldManager.concourse()?.state.npcs.includes(customer),
          'keep the same room and customer when looking back',[x,z]);
      }
    }
    cross(624.5,202.5,1,true);
    for(const side of [-1,1])for(const [dir,to] of [[1,3],[1,4],[-1,3],[-1,2]]){
      const x=newBayTree.x+side*newBayGallery.offset+.63*dir;
      move(x,dir>0?216.8:225.2);
      rat.vy=dir*2.4*TILE;
      for(let i=0;i<73;i++){
        CITYGAME.moveVertical(.05);
        if(i===30)check(CITYGAME.onStairs()&&rat.vy*dir>0&&Math.abs(rat.x/TILE-x)<.01,'stair gait',[side,dir,to]);
      }
      check(G.inBuilding?.level===to&&!CITYGAME.onStairs(),'gallery stairs',[side,dir,to]);
    }
    CITYGAME.enterBuilding(b.id,4);
    move(newBayTree.x,227.7);rat.ang=-Math.PI/2;rat.jumpY=rat.jumpVy=0;
    for(let i=0;i<22;i++)CONTACT3.move(rat,0,-3,11);
    check(rat.y/TILE>226.4,'glass blocks walking');
    check(tryJump(),'jump over glass');
    let worst=0;
    for(let i=0;i<108;i++){
      const y=CITYGAME.floorBaseY()+rat.jumpY;
      updateJump(1/60);
      if(i>=13&&i<36)CONTACT3.move(rat,0,-4,11);
      CITYGAME.dropFloor();
      syncCarSupportAfterMove();
      worst=Math.max(worst,Math.abs(CITYGAME.floorBaseY()+rat.jumpY-y));
    }
    check(G.inBuilding.level===2&&rat.onPlatform&&worst<.38,'fall through both atrium openings',
      [G.inBuilding.level,rat.y/TILE,rat.jumpY,worst]);
    check(G.inBuilding?.level===2,'north lobby');
    bayTreeJump();
    for(let i=0;i<65;i++){
      updateJump(1/60);CONTACT3.move(rat,0,2,11);syncCarSupportAfterMove();
    }
    check(rat.jumpY===0&&!rat.onCar&&rat.y/TILE>227,'walk off tree bench',[rat.jumpY,rat.y/TILE]);
    const flight=CITYGAME.current().plan.flight;
    move(flight.x-(flight.center+flight.lane)/2,flight.front-.02);
    rat.vy=-2*TILE;
    check(CITYGAME.climbFloor(3),'enter return stair');
    for(let i=0;i<20;i++){
      CITYGAME.moveVertical(.025);
      const tail={x:rat.x/TILE,z:rat.y/TILE,y:0};
      CITYGAME.stairTail(tail,.02);
      check(Number.isFinite(tail.y)&&tail.y>=CITYGAME.floorBaseY(),'tail follows stair tread',tail);
    }
    rat.vy=2*TILE;
    for(let i=0;i<26&&CITYGAME.onStairs();i++)CITYGAME.moveVertical(.025);
    check(!CITYGAME.onStairs()&&G.inBuilding.level===2,'return to 1F landing');
    for(const [route,path] of Object.entries(newBayRoads.routes)){
      check(path.every(([x,z,y])=>Math.abs(newBayRoads.grade(x,z)-y)<.02),'road grade '+route);
    }
    for(const lv of [2,1,0,3,4,5,6]){
      check(CITYGAME.enterBuilding(b.id,lv),'visit '+lv);
      const {plan:p,built,grid:{free}}=CITYGAME.current();
      check(p.floorY===CITYGAME.floorBaseY()&&built.group.userData.plan===p,'rendered '+p.label);
      check(built.group.userData.lights.some(l=>l.userData.castPoolShadow&&l.userData.downBeam<1&&
        l.intensity>0&&l.position.y>1.6)&&built.group.lightBars?.some(l=>l.color&&l.power>0),
        'accent and indirect lighting '+p.label);
      if(lv===2)for(const side of [-1,1]){
        const x=newBayTree.x+side*newBayGallery.offset;
        check(CONTACT3.roomBlocked(p,x,217.19,.045)&&[-1.26,-1,0,1,1.26].every(u=>
          !CONTACT3.roomBlocked(p,x+u,222.4,.09)),'solid first step, open space below upper treads',side);
      }
      if(lv===4||lv===5){
        for(const [x,z] of newBayShops.suites[lv]){
          check(!CONTACT3.roomBlocked(p,x,z,.074)&&CONTACT3.roomBlocked(p,x+(lv===5?2.39:1.56)*.293,z,.074),
            'clear below table between supports',[x,z]);
        }
        if(lv===5){
          check(p.objs.filter(o=>o.bayChair&&o.desk!=null).length===4,'office seats paired with desks');
          const {x,z}=p.copyStation;
          check(!CONTACT3.blocked(x*TILE,z*TILE,.37*TILE,0,.55)&&
            [-1,1].every(s=>CONTACT3.roomBlocked(p,x+s,z,.055)),'copy alcove clear between cabinets');
        }
      }
      if(lv>=2&&lv<=4){
        const south=newBayShops.south[lv];
        check(south.length===(lv===2?4:7)&&south.every(b=>{
          const edge=b.z-b.depth;
          return CONTACT3.roomBlocked(p,b.x,edge+.055,.03)&&!CONTACT3.roomBlocked(p,b.x,edge-.145,.09)&&
            built.group.lightBars.some(l=>Math.abs(l.x-b.x)<.01&&Math.abs(l.z-b.z+.899)<.01);
        }),'lit south wall fittings with clear fronts '+p.label);
        if(lv>2){
          let obstacle;
          for(let x=605;x<=634&&!obstacle;x+=.25)for(const z of [233.7,234.5,235.3]){
            if(CONTACT3.blocked(x*TILE,z*TILE,.16*TILE,0,.3)){obstacle=[x,z];break;}
          }
          check(!obstacle,'south walk past lift and stairs '+p.label,obstacle);
        }
        check(!G.owners.length,'no residents '+p.label);
        const staff=G.npcs.filter(n=>n.shop&&n.kind!=='shopper'),customers=G.npcs.filter(n=>n.shop&&n.kind==='shopper');
        check(staff.length===6&&customers.length===6,'staff and shoppers '+p.label,[staff.map(n=>n.shop),customers.map(n=>n.shop)]);
        if(lv>2){
          const gap=newBayShell.edges.find(e=>!CONTACT3.roomBlocked(p,e.x,e.z,.035));
          check(!gap,'continuous gallery wall '+p.label,gap);
        }
        const rear=newBayShops.store(lv-2,2);
        move(rear.x-rear.s*6.14,rear.z);
        rat.ang=Math.PI;
        use(['pickup','audition','tray'][lv-2]);
        const devices=CITYACT.listIndoor(p);
        const stores=devices.filter(t=>t.ref?.variant?.shop);
        check(stores.length===6&&p.shopDevices.every(d=>stores.some(t=>
          t.ref.type===d.type&&Math.abs(t.x/TILE-p.x0-d.cx)<.01&&Math.abs(t.y/TILE-p.y0-d.cy)<.01)),
          'six fitted shops '+p.label,stores.length);
      }
      if(lv===1){
        check(G.npcs.every(n=>n.y/TILE<232)&&CONTACT3.aiBlocked(623,241,0),'keep customers off B1 driveway');
        move(623.5,241);rat.ang=-Math.PI/2;
        check(!WorldEncounters.debugSpawn('indoor_egg_rush'),'no random sales crowd on garage crossing');
        for(let i=0;i<105;i++)CONTACT3.move(rat,0,-4,11);
        check(rat.y/TILE<230.85&&CITYGAME.useLift(),'parking aisle to lift',rat.y/TILE);
      }
      for(const bay of newBayShops.bays)if(bay.level===lv){
        move(bay.x,bay.z-1.55);rat.ang=Math.PI/2;
        if(bay.pages){
          for(const page of [1,0]){
            use(bay.key);
            check(G.newBay?.[bay.key]===page,'turn page '+bay.title);
          }
        }else use('pause');
        for(let i=0;i<21;i++)CONTACT3.move(rat,0,2,11);
        const distance=bay.z-rat.y/TILE;
        check(Math.abs(distance-HERO3.active.body.front-.845)<.035,'touch seat edge '+bay.x,distance);
      }
      if(lv===6){
        move(newBayTree.x+3.02,225.88);use('departures');
        move(newBayTree.x-3.14,225.74);use('pause');
      }
      const order=lv===1?[3,0,2,1]:lv===6?[2,0,1]:null;
      for(const a of order?order.map(i=>p.bayPoints[i]):p.bayPoints){
        const x=p.x0+a.gx,z=p.y0+a.gz+a.front;
        check(p.objs[a.slot].bayKey===a.key&&free.some(f=>f.x===Math.floor(x)&&f.y===Math.floor(z)),'reachable '+a.label);
        if(!a.key||a.key==='exit'||a.key==='southExit'||a.key.endsWith('Hall'))continue;
        move(x,z);use(a.key);
      }
      if(lv===0||lv===6){
        move(623.5,231.45);
        const dx=lv?-1:1;
        walkBay(dx,0,lv?81:220);
        const stride=walkBay(0,-1,lv?171:260);
        check(Tide.railState()?.mode==='hall'&&stride<.081&&rat.y/TILE<(lv?223.5:219.5),
          'walk '+p.label+' → hall',[rat.x/TILE,rat.y/TILE,stride,BAYRAIL.state()]);
        if(!Tide.railState())continue;
        const s=Tide.railState(),saved={...s},X=rat.x,Z=rat.y;
        const line=CITY3D.railways.find(l=>l.id===s.st.lineId);
        for(const side of [-1,1]){
          const u=[-15,-6,5,15].find(u=>{
            const q=line.at(s.st.s+u,side*3.81);
            return !BAYTRACK.trainAt(q.x,q.z,q.y+.0265,HERO3.active.body.waist,true);
          });
          if(u==null)continue; // An occupied track is meant to remain blocked.
          const p=line.at(s.st.s+u,side*3.36);
          Object.assign(s,{mode:'platform',u,v:side*3.36,dir:side,y:p.y+RailSection.profile.platform,grace:Infinity});
          move(p.x,p.z);rat.jumpY=0;
          rat.vx=-p.dz*side*2*TILE;rat.vy=p.dx*side*2*TILE;
          BAYRAIL.move(rat,.04);
          check(s.mode==='track'&&s.y<p.y+.2,'step off '+s.st.id+' '+side,s.mode);
          for(let j=0;j<75;j++){
            const a=line.at(s.mileage),b=BAYTRACK.walk(s,a.dx,a.dz,.2);
            checkPoint(b,s);
          }
          function checkPoint(b,s){
            if(!Number.isFinite(b.y)||Math.abs(s.offset)>RailSection.spread(line,s.mileage)+RailSection.profile.trackEdge+.001)
              throw Error('track approach discontinuity');
          }
          Object.assign(s,saved);move(X/TILE,Z/TILE);rat.jumpY=0;
        }
        const back=walkBay(0,1,lv?171:260);
        check(G.inBuilding?.level===lv&&back<.081&&Math.abs(rat.y/TILE-231.45)<.16,'walk hall → '+p.label,[rat.x/TILE,rat.y/TILE,back]);
        if(lv===6&&G.inBuilding){
          const s=p.flight;
          move(s.x+s.mid,s.front+.7);walkBay(0,-1,85);
          check(CITYGAME.onStairs()&&rat.y/TILE<s.turn,'down from 5F',[rat.x/TILE,rat.y/TILE]);
          walkBay(-1,0,34);walkBay(0,1,97);
          check(!CITYGAME.onStairs()&&G.inBuilding?.level===5,'walk to 4F landing',[rat.x/TILE,rat.y/TILE]);
        }
      }
    }
    check(G.newBay?.steps[0]===5&&G.newBay?.steps[1]===4&&G.newBay?.steps[2]===3&&G.newBay?.steps[3]===5,'all four new bay errands',G.newBay?.steps);
    CITYGAME.enterBuilding(b.id,6);
    const g=CITYGAME.current().plan.lift;
    const shell=CITYGAME.current().built.group.parent.parent.getObjectByName('海湾中央站 · 新湾城');
    shell.updateMatrixWorld(true);
    const through=(x,y,z,length)=>new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(0,1,0),0,length)
      .intersectObject(shell,true).map(hit=>+hit.point.y.toFixed(3));
    for(const dx of [-1.17,0,1.17]){
      const blocked=through(g.x+dx,-7.14,g.z,25.97);
      check(!blocked.length,'clear lift shaft '+dx,blocked.slice(0,12));
    }
    for(const x of [627.75,629.25]){
      const blocked=through(x,-7.14,228.8,25.94);
      check(!blocked.length,'clear stairwell '+x,blocked.slice(0,12));
    }
    for(const x of [601,619,637]){
      check(through(x,8.1,235.8,2.1).length>0,'3F closed ceiling '+x);
      check(through(x,1.1,236.9,2.6).length>0,'2F solid floor '+x);
      check(through(x,12,234.6,3.6).length>0,'4F closed soffit '+x);
    }
    for(const side of [-1,1])for(const lane of [-.88,.88]){
      const x=newBayTree.x+side*newBayGallery.offset+lane;
      for(const base of [0,3.6]){
        const hits=through(x,base+2.22,221,2.47);
        check(!hits.length,'clear stair headroom',[x,base,hits]);
      }
    }
    move(g.x,g.front+.42);
    check(CITYGAME.useLift(),'call commercial lift');
    for(let i=0;i<50;i++)CITYGAME.updateVertical(.05);
    move(g.x,g.z);
    check(CITYGAME.enterFloor(0),'select B2');
    for(let i=0;i<65;i++)CITYGAME.updateVertical(.05);
    check(G.inBuilding?.level===0&&CITYGAME.floorBaseY()===-7.2,'B2 below street');
    rat.ang=Math.PI/2;
    for(let i=0;i<46;i++)CONTACT3.move(rat,0,3,11);
    check(rat.y/TILE>232.3&&rat.y/TILE<232.6,'B2 step out to open lobby',rat.y/TILE);
    rat.ang=-Math.PI/2;
    for(let i=0;i<46;i++)CONTACT3.move(rat,0,-3,11);
    check(CITYGAME.enterFloor(2),'select street');
    for(let i=0;i<60;i++)CITYGAME.updateVertical(.05);
    check(G.inBuilding?.level===2&&CITYGAME.floorBaseY()===0,'return to street level');
    cross(619.5,238.5,1,false);
    cross(619.5,239.5,-1,true);
    check(G.inBuilding?.level===2,'south entrance');
    CITYGAME.leaveBuilding();
    for(const mode of ['bayNorthLift','bayNorthStairs','newBay','newBayHall']){
      const result=Tide.railExercise(mode);
      check(result.ok,mode,result.detail);
    }
    bayDoorViews();
    CITYGAME.goto(634,195);rat.ang=Math.PI/2;C3.snap();
  }
  function bayHallView(view){
    clean();
    BAYRAIL.reset(false);
    CITYGAME.enterBuilding('xinwancheng',6);
    if(view==='towardHall'){
      move(newBayTree.x,226.6);rat.ang=-Math.PI/2;C3.yaw=0;C3.pitch=-.30;C3.snap();return;
    }
    move(newBayTree.x,225.3);walkBay(0,-1,44);
    check(Tide.railState()?.mode==='hall','5F station view');
    const s=Tide.railState();
    if(view==='towardMall'||view==='officeBefore'||view==='officeAfter'){
      if(view==='towardMall')walkBay(0,-1,23);
      else walkBay(0,1,view==='officeBefore'?20:34);
      rat.ang=Math.PI/2;C3.yaw=Math.PI-.16;C3.pitch=view==='towardMall'?-.30:.04;C3.snap();return;
    }
    s.u=view==='lift'?s.st.bayU-5.7:view==='platform'?-4.6:2.33;
    if(view==='fare')s.u=s.st.hallLeft+4.2;
    s.v=view==='platform'?2.24:0;
    if(view==='platform')s.mode='platform';
    const line=CITY3D.railways.find(l=>l.id===s.st.lineId),p=line.at(s.st.s+s.u,s.v);
    if(view==='platform')s.y=p.y+RailSection.profile.platform;
    move(p.x,p.z);rat.ang=view?0:Math.PI;C3.yaw=view?-Math.PI/2:Math.PI/2;C3.pitch=.22;C3.snap();
    if(view==='fare'){
      const cam=new THREE.PerspectiveCamera(58,1.6,.045,1600);
      cam.position.set(p.x+1.5,s.y+1.76,p.z-.35);
      cam.lookAt(p.x-4,s.y+2.02,p.z);cam.updateMatrixWorld(true);
      Tide.inspectionCamera=cam;Tide.editorPreview=true;
    }
  }
  function bayOverview(view){
    clean();
    if(G.inBuilding)CITYGAME.leaveBuilding();
    CITYGAME.goto(624,197);
    if(view==='insideNorth'){
      Tide.inspectionCamera=null;Tide.editorPreview=false;
      CITYGAME.enterBuilding('xinwancheng',2);
      move(624.5,204.15);rat.ang=-Math.PI/2;C3.yaw=0;C3.pitch=.18;C3.snap();return;
    }
    if(view==='bench'){
      Tide.inspectionCamera=null;Tide.editorPreview=false;
      CITYGAME.enterBuilding('xinwancheng',2);
      bayTreeJump();C3.yaw=.86;C3.pitch=.32;C3.snap();return;
    }
    if(view.startsWith('rail')){
      const low=view.includes('Blue'),dir=view.endsWith('Out')?1:-1;
      const line=CITY3D.railways.find(l=>l.stations.some(s=>s.id===(low?'central-b':'central')));
      const stop=line.stations.find(s=>s.hubId==='central');
      const point=d=>line.at(stop.s+d*dir,dir*(1.36+RailSection.spread(line,stop.s+d*dir)));
      const a=point(view==='railRedIn'?27:13),b=point(view==='railRedIn'?50:34),cam=new THREE.PerspectiveCamera(69,1.6,.045,1600);
      cam.position.set(a.x,a.y+1.42,a.z);cam.lookAt(new THREE.Vector3(b.x,b.y+.46,b.z));cam.updateMatrixWorld(true);
      Tide.inspectionCamera=cam;Tide.editorPreview=true;return;
    }
    const views={
      exterior:[654,54,134,619,9,220,36,65],
      front:[620,34,151,619,10,220,45,46],
      angle:[645,38,181,619,9,221,68],
      city:[600,62,153,619,10,220,43,52],
      aerial:[619.5,109,213,619.5,6,220,38],
      north:[620,28,185,619,10,218,76],
      atrium:[625,2.1,211,618,3.8,222,73],
      forecourt:[629,9.3,187.5,621,1.2,198.5,72],
      northGarden:[601,5.9,188.1,613,2.3,198.7,65],
      southWalk:[604,3.6,246.5,621,1.5,241.6,69],
      eastWalk:[655.85,3.3,211,656,1.12,220,73],
      busWalk:[650,2.2,198.1,660,1.35,199.3,68],
      entryNorth:[620,1.12,198,620,1.3,206,76],
      entrySouth:[619.5,1.24,246,619.5,1.28,235,74],
      marketSteps:[634.5,-5.67,232.95,634.5,-7.05,226.9,74],
      stairsDown:[634.5,-5.91,228.1,634.5,-10,220.5,66],
      stairsUp:[634.5,-9.91,217.1,634.5,-8.8,223.5,71],
      centralTurn:[625.6,-9.98,206.96,619,-9.51,207.43,75],
      marketLobby:[623.5,-6.45,230.5,624,-6.11,236,72],
      upperDoor:[619.4,17.48,229.6,619.4,17.4,223,71],
      officeStair:[629,17.5,232.6,628.8,15.5,228,70],
      reading:[614,-2.31,227.32,614,-2.37,232,69],
      lounge:[622,12.79,230.76,621.72,12.93,236.45,81],
      lineBoard:[637.42,17.61,228.96,642,17.78,228.86,67],
      officeEdge:[617,12.72,234.2,629,13.4,233.2,70],
      market:[606,-5.84,230.8,609.5,-5.97,226.5,65],
      produce:[596,-5.7,220,616,-6,222,77],
      books:[616,-2.12,229.8,608,-2.2,225.5,78],
      lobby:[619.6,1.53,236,622,1.46,221,76],
      shops:[606,1.5,221.6,594,1.36,221,75],
      rear:[591,8.49,216,595.75,8.52,212.6,79],
      atriumSteps:[609,8.36,226.49,606.9,6.75,220,79],
      southWall:[614,4.13,233.8,621,5.1,238.6,83],
      southTea:[623.4,8.44,233.95,619.76,8.49,237.54,78],
      gallery:[617,5.16,228,606,5.1,220,74],
      dining:[614.5,8.43,214.35,629,8.53,209.8,72],
      restaurant:[615.33,8.21,213.89,617.42,7.96,211.79,61],
      cafe:[612.43,12.51,228.31,609.62,12.42,225.8,61],
      copyBay:[604.26,12.56,228.24,604.51,12.44,224.72,65],
      garden:[612.76,1.31,214.27,620.35,3.19,221.29,74],
      sculpture:[625.52,4.94,214.68,616.89,5.17,210.53,68],
      foyer:[619.38,1.38,237.51,613.91,1.28,233.08,70],
      kitchen:[631.2,8.47,212.33,638,8.57,213,72],
      office:[614,13.01,229,603,12.76,230,73],
      dispatch:[630.9,17.8,229.5,640,17.6,230,77],
      studio:[634,5.11,227.6,631.5,4.95,231.5,66],
      south:[619,36,286,619,10,222,46,51.5],
      westRamp:[543,7,216.5,564,-1.4,216.5,61],
      eastRamp:[675,6,216.5,656,-1.4,216.5,60],
      northRamp:[607.3,6,140,607.3,-1.4,163,60],
      southRamp:[609.4,6,270,608.6,-1.4,250,60],
      parking:[614,-2.10,241,638,-2.25,241,77],
      liftLobby:[623.5,-2,243,623.5,-2,228,65],
      tunnel:[556,-.75,216.5,573,-2.77,216,65],
      bend:[570,-2.28,216.5,577,-2.32,207,72],
      exit:[624.5,1.1,209,624.5,2.2,202,75]
    };
    if(view==='basement'||view==='basementSide'){
      Tide.inspectionCamera=null;Tide.editorPreview=false;
      CITYGAME.enterBuilding('xinwancheng',0);
      const g=CITYGAME.current().plan.lift;
      move(g.x,g.front+.45);CITYGAME.useLift();
      for(let i=0;i<55;i++)CITYGAME.updateVertical(.05);
      move(g.x,g.z);rat.ang=Math.PI/2;
      for(let i=0;i<30;i++)CONTACT3.move(rat,0,3,11);
      if(view==='basementSide'){rat.ang=0;C3.yaw=-Math.PI/2;C3.pitch=.23;C3.snap();return;}
      C3.yaw=Math.PI;C3.pitch=.22;C3.snap();return;
    }
    const level={restaurant:4,cafe:5,copyBay:5,garden:2,sculpture:3,foyer:2,rear:4,atriumSteps:4,southWall:3,southTea:4,marketLobby:0,marketSteps:0,upperDoor:6,officeStair:6,officeEdge:5,reading:1,lounge:5,lineBoard:6,market:0,produce:0,books:1,lobby:2,shops:2,gallery:3,studio:3,dining:4,kitchen:4,office:5,dispatch:6}[view];
    if(level!=null){
      CITYGAME.enterBuilding('xinwancheng',level);
      move(views[view][0],views[view][2]);
    }
    if(view==='board'){
      Tide.inspectionCamera=null;Tide.editorPreview=false;
      move(624.5,197.6);rat.ang=-Math.PI/2;C3.yaw=0;C3.pitch=.42;C3.snap();return;
    }
    if(view==='parking'||view==='liftLobby'){CITYGAME.enterBuilding('xinwancheng',1);move(623.5,241);}
    const [x,y,z,a,b,c,f,near=.08]=views[view];
    const cam=new THREE.PerspectiveCamera(f,1.6,near,1600);
    cam.position.set(x,y,z);cam.lookAt(new THREE.Vector3(a,b,c));cam.updateMatrixWorld(true);
    Tide.inspectionCamera=cam;Tide.editorPreview=true;
  }
  function bayDamage(verify){
    const b=CITY3D.getBuilding('xinwancheng');
    if(verify===true){check(CITYBREACH.ruined(b.id),'bearing collapse');return;}
    if(verify==='wing'){
      const frame=BuildingDamage.states.get(b.id).structure;
      const [market,garage,lobby,retail,dining,office,control]=frame.floors;
      check(lobby.removed&&retail.removed&&dining.removed&&!office.removed&&!control.removed,
        'north wing stops at the stepped office setback');
      check(!market.removed&&!garage.removed&&!lobby.exposed(585,203),'curved corner and separate basement supports');
      check(!lobby.gap(591,218)&&lobby.exposed(591,218)&&lobby.gap(600,218),'only the supported B1 span drops');
      check(!lobby.lost(607,218)&&!dining.lost(607,218),'gallery landing retained');
      CITYGAME.enterBuilding(b.id,2);
      move(591.5,218.5);rat.jumpY=rat.jumpVy=0;
      check(!StructuralFalls.player()&&G.inBuilding.level===2,'grade at the west facade');
      move(600.5,218.5);
      check(StructuralFalls.player()&&G.inBuilding.level===1&&rat.jumpY>3.4,'fall to the basement only above its actual footprint');
      rat.jumpY=rat.jumpVy=0;
      for(const lv of [0,6]){
        CITYGAME.enterBuilding(b.id,lv);
        move(lv?newBayTree.x:newBayMarketSteps.x,lv?225.3:229.2);
        walkBay(0,-1,48);
        check(Tide.railState()?.st.id===(lv?'central':'central-b'),'independent station passage after collapse '+lv);
        walkBay(0,1,48);
        check(G.inBuilding?.level===lv,'passage back to intact core '+lv);
      }
      CITYGAME.leaveBuilding();
      CITYGAME.goto(624,196);
      for(const x of [592,646])for(const z of [203,238])CITYBREACH.hit(b,x,z,100,true,false);
      check(CITYBREACH.bearingStatus(b).broken===4,'four bearing zones');
      return;
    }
    Tide.inspectionCamera=null;Tide.editorPreview=false;
    CITYGAME.goto(624,196);
    CITYGAME.enterBuilding(b.id,2);
    const lobby=CITYGAME.current().plan;
    const lost=lobby.bayPoints.find(a=>a.key==='lost'),desk=lobby.objs[lost.slot];
    move(lobby.x0+lost.gx,lobby.y0+lost.gz+lost.front);
    const service=()=>CITYGAME.interactables().find(t=>t.ref?.newBay==='lost');
    const target=service();
    check(target?.ref.fixture===desk&&!CITYGAME.current().citySources.some(s=>s.obj===desk),
      'lost property shares one counter with the active floor');
    check(CITYDAMAGE.damage(desk,99)&&!service()&&!CITYGAME.useTarget(target),
      'a destroyed counter cancels the service, including the pending action');
    CITYGAME.leaveBuilding();
    CITYGAME.enterBuilding(b.id,2);
    move(lobby.x0+lost.gx,lobby.y0+lost.gz+lost.front);
    check(!service()&&CITYGAME.current().plan.objs[lost.slot].broken&&!lobby.template.objs[lost.slot].broken,
      'service damage survives re-entry without changing the floor template');
    CITYGAME.leaveBuilding();
    CITYGAME.goto(624,196);
    check(CITYBREACH.hit(b,635,203,100,true,false)&&CITYBREACH.open(b.id,0,635,203),'local breach');
    const face=newBayFrontage.panels.find(q=>q.z<202&&Math.abs(q.x-635.5)<.32);
    check(face&&![...CONTACT3.nearOwners(face.x,.15,face.z,.1,.2)].some(o=>o.bayWall),
      'breach releases projected street wall',face);
    check(!CITYBREACH.ruined(b.id),'local damage preserves building');
    for(const x of [591,592,593])CITYBREACH.hit(b,x,203,100,true,false);
  }
  const tests={...accidents.tests,newBay,bayHallView,bayOverview,bayDamage,roadDamage,clearRoadFire,downtown,venue,delivered,sprayStart,sprayWall,sprayVerify,drum,revisit,inspectFX,chain,catalog,senses,hidden,food,caught,clean,finish,mall,mallExit,site,response,rail,airport,releaseCart,impact,
    board,unseat,stash,flavors,section,collapse,ruins,cutWall,trackFlight,fly,land,verifyRestart};
  Tide.inspect=(id,a)=>{
    try{tests[id](a);}
    catch(e){errors.push(id+' '+e.message+' '+String(e.stack).slice(0,650));}
  };
  Tide.readback=()=>{
    if(tracked)fly();
    const result={errors,count:seen.length,recovery:accidents.recoveryPhase(),cart_id:cart?.id||0,hero:rat.hero,loss:G.pursuit?.loss||0,gut:rat.gut,
      drops:G.total,spray:!!rat.spray,cd:rat.cd,
      slam:rat.slam?.chain||0,aim:!!rat.slam?.mark,jumpVy:rat.jumpVy,
      quest:G.quest?.id||'',hide:G.inHole,entries:G.holeSaves,caught:!!Capture.state(),escapes:G.pursuit?.escapes||0,work:Response3.stats(),
      correct:!G.pursuit||correctLedger(),pouch:rat.pouch||0,
      stage:TIDE_RUNAWAY.state()?.stage||'',airY:TIDE_RUNAWAY.state()?.pose?.height||0,
      crash:!!G.pursuit&&district('crash')};
    errors=[];return result;
  };
})();
