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
  const clean=()=>{rat.inv=30;rat.hidden=rat.dashT=rat.cd=rat.slack=0;G.evt=null;G.evtNext=999;G.evtT=0;clearEventState();};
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
      check(G.pursuit.loss===n,'setup ledger',G.pursuit.loss);
    }
    check(correctLedger(),'all records balance');
    gameOver(false,'cat');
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
    const unit=Math.round(VALUATION3.quote('broken','vending')[0]*.3),total=50+price+unit;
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
      A3.createFood(type).traverse(o=>{
        if(!o.geometry)return;
        vertices+=o.geometry.attributes.position.count;
        for(const a of Object.values(o.geometry.attributes))if(!a.array.every(Number.isFinite))ok=false;
      });
      check(ok&&vertices>0,type+' 3D model');
    }
    rat.gutTypes=['cheese'];
  }
  function pipeStart(pair){
    const o=MAP[G.floor].objs.find(o=>o.kind==='pipe'&&o.pair===pair);
    clean();move(o.x+.5,o.y+.95);G3.clearInput();
    rat.ang=-Math.PI/2;C3.yaw=0;C3.pitch=.36;C3.snap();
    check(!!pipeRoute(o),'open pipe '+pair,{floor:G.floor,x:o.x,y:o.y});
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
      move(hole.x+.5,hole.y+.5);G3.clearInput();clean();C3.snap();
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
    check(!G3.catchCat(null)&&!G3.catchState(),'cannot grab burrowed hero');
    clean();
  }
  function catalog(){
    const before=G.pursuit.loss,n=G.questsDone;
    check(QUESTS.length===new Set(QUESTS.map(r=>r[0])).size,'stable task IDs');
    for(const [id,,,stages] of QUESTS){
      task(id);
      for(const [event,needed] of stages){
        const stage=G.quest.stage;
        questTick('not-a-goal');
        check(G.quest.progress===0&&G.quest.stage===stage,'filter '+id);
        questTick(event,needed);
      }
      check(G.quest.done,'completion '+id);
      questTick(stages.at(-1)[0],20);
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
    const rules=createAchievements(QUESTS,b.challenges);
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
    G3.catchCat(null);check(!!G3.catchState(),'catch');
    check(!!G3.catchState()&&Tide.struggle[1].includes('无法挣脱')===(rat.gut<=0),'catch eligibility');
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
    const g=CITYGAME.current().plan.lift,dt=1/60;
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
    for(let i=0;i<210;i++)SITE3.update(1/60,{x:o.x0,z:o.z0});
    check(root?.count>=2&&district('site'),'load strikes two assets',root);
    check(badge('link.site').value===1&&badge('link.site').pair.challengeDone,'previous run task cannot count');
    task('machines');questTick('machine');questTick('machine');
    check(badge('link.site').fresh,'challenge before assignment also awards link');
    check(correctLedger(),'worksite balance');
  }
  function response(){
    clean();
    repairItem=CP3._debug.items.find(o=>o.family==='props'&&/^(bench|lamp|trafficlight|hydrant|planter)$/i.test(o.type)
      &&o.fragments?.length&&o.box&&o.indexed&&!o.broken&&!o._hidden&&!o.wreckKey&&!o.core);
    check(!!repairItem,'street repair target');
    if(!repairItem)return;
    const o=repairItem;
    CITYGAME.goto(o.x+3,o.z+1);
    check(CITYDAMAGE.damage(o,99,false,true),'break street fixture');
    const car={x:(o.x+1)*TILE,y:(o.z+1)*TILE,exploded:true,vx:30,vy:0};
    const civilian=G.npcs.find(n=>!n.dead&&!n.rail&&!n.burning&&!n.launched);
    if(civilian){
      civilian.x=car.x;civilian.y=car.y;civilian.state='walk';
    }
    Response3.crash(car);
    const fire=TideFire.light({x:car.x/TILE,z:car.y/TILE,base:0,scope:'street'},25,false,0,true);
    const upper=TideFire.light({x:car.x/TILE,z:car.y/TILE,base:6,scope:'street'},25,false,0,true);
    const blocked=[];Response3.blocks(blocked);
    check(blocked.length>0,'traffic closure');
    const loss=G.pursuit.loss;
    G.t+=2;Response3.update(.016);
    if(civilian)check(Response3.stats().evacuated>0,'evacuation');
    G.t+=6;Response3.update(.016);
    check(fire?.life===0&&upper?.life>0,'hose douses only crash level');
    G.t+=7;Response3.update(.016);check(!car.towed&&!car.tow,'delayed collection');
    move(o.x,o.z);
    G.t+=13;Response3.update(.016);
    check(o.broken,'defer repair while occupied');
    if(civilian){civilian.x=(o.x+6)*TILE;civilian.y=(o.z+3)*TILE;}
    move(o.x+5,o.z+3);G.t+=2;Response3.update(.016);
    check(!o.broken&&Response3.stats().fixed>0,'geometry restored',Response3.stats());
    check(loss===G.pursuit.loss,'no duplicate payment for repairs');
    G.t+=5;Response3.update(.016);
    check(!car.towed&&car.tow?.lift>0&&Math.hypot(car.tow.x,car.tow.z)>5,'wreck travels with truck');
    G.t+=5;Response3.update(.016);check(car.towed,'wreck removal');
  }
  function roadDamage(){
    const grid=MAP[0].grid;
    let p;
    for(let z=1;z<94&&!p;z++)for(let x=1;x<99;x++)if(grid[z][x]==='='){p={x:x+.5,z:z+.5};break;}
    check(!!p,'old street found');
    if(!p)return;
    CITYGAME.goto(p.x,p.z);
    const car={x:(p.x-1.52)*TILE,y:p.z*TILE,exploded:true,vx:0,vy:20};
    const trap={x:p.x*TILE,y:p.z*TILE,type:'normal',r:24,grip:2,floor:0,fromRat:true,fresh:1};
    const upper={...trap,deckY:6},before=G.npcSlips||0;
    Response3.crash(car);
    const step=()=>{G.t+=1/60;Response3.update(1/60);};
    G.t+=23;G.poops.push(upper);
    step();
    check(!Response3.stats().slipping&&upper.grip===2,'crew ignores elevated stain');
    G.poops.push(trap);
    const random=Math.random;
    try{Math.random=()=>.12;step();}finally{Math.random=random;}
    check(Response3.stats().slipping===1&&G.npcSlips===before+1&&trap.grip===1&&trap.smear>0,
      'crew uses pedestrian slip, grip and scoring');
    for(let i=0;i<90;i++)step();
    check(!car.tow&&Response3.stats().slipping===1,'loading suspended during fall');
    trap.expired=true;
    for(let i=0;i<420;i++)step();
    check(car.tow?.lift>0&&!Response3.stats().slipping&&trap.grip===1,'worker recovers and resumes once');
    G.poops=G.poops.filter(q=>q!==trap&&q!==upper);
    Response3.reset();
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
  function collapse(){
    const b=CITY3D.allBuildings.find(o=>!o.complex&&!o.airport&&o.floors?.length>1&&o.entrance&&o.x1-o.x0>=7&&!CITYBREACH.ruined(o.id));
    check(b&&CITYGAME.enterBuilding(b.id,1),'second floor in a building');
    const x=rat.x,y=rat.y,top=CITYGAME.floorBaseY();
    for(let j=0;j<6&&!CITYBREACH.ruined(b.id);j++)CITYBREACH.hit(b,b.x0+1+j,b.y0,99,false,true,1,true);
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
    const pos=new THREE.Vector3(xy[0],a?.y||0,xy[1]);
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
    DAY3.setHour(id==='pile'?21:14);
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
      const ship=TIDE_JET.parked[0],at=new THREE.Vector3(4.745,-1.349,-1.965).applyMatrix4(ship.matrix);
      TIDE_JET_HAZARD.wreckAircraft({owner:ship.owner,frame:ship.matrix},{...obj,x:at.x,y:at.y,z:at.z});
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
    const props=CP3._debug.items.filter(o=>o.type==='trash');
    const indexed=new Map();
    for(const s of SOURCES){
      const o=s.owner||s.obj;
      if(o)indexed.set(o,(indexed.get(o)||0)+1);
    }
    check(old.length&&old.every(o=>indexed.get(o)===1),'one source per old town bin',old.length);
    check(old.filter(o=>o.kind==='trash').every(o=>P3.anim(o)?.kind==='lid'),'street lids');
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
  const tests={roadDamage,clearRoadFire,downtown,venue,delivered,sprayStart,sprayWall,sprayVerify,drum,revisit,inspectFX,chain,catalog,senses,hidden,food,caught,clean,finish,mall,mallExit,site,response,rail,airport,releaseCart,impact,
    board,unseat,stash,flavors,pipeStart,collapse,trackFlight,fly,land,verifyRestart};
  Tide.inspect=(id,a)=>{
    try{tests[id](a);}
    catch(e){errors.push(id+' '+e.message+' '+String(e.stack).slice(0,650));}
  };
  Tide.readback=()=>{
    if(tracked)fly();
    const result={errors,count:seen.length,cart_id:cart?.id||0,hero:rat.hero,loss:G.pursuit?.loss||0,gut:rat.gut,
      drops:G.total,spray:!!rat.spray,cd:rat.cd,
      quest:G.quest?.id||'',hide:G.inHole,entries:G.holeSaves,caught:!!G3.catchState(),escapes:G.pursuit?.escapes||0,work:Response3.stats(),
      correct:!G.pursuit||correctLedger(),pouch:rat.pouch||0,pipe:!!G.inPipe,y:G3.ratPose()?.y||0,
      stage:TIDE_RUNAWAY.state()?.stage||'',airY:TIDE_RUNAWAY.state()?.pose?.height||0,
      crash:!!G.pursuit&&district('crash')};
    errors=[];return result;
  };
})();
