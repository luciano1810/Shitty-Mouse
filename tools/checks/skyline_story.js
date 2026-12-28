// 每层已完成装载。检查库存指向的是否是眼前这批物件，尤其是第二个梯厅和三处常设剧情设备。
function checkSkylineStory(p,check){
  const b=CITY3D.getBuilding(p.buildingId),rec=b.floors[p.level];
  const expect=(ok,label)=>check(!!ok,p.skyline+' F'+(p.level+1)+' '+label);
  const targets=CITYACT.listIndoor(p).map(t=>t.ref);
  const panels=type=>targets.filter(r=>r.type===type);
  const lifts=panels('elevatorButton'),doors=panels('doorButton'),devices=panels('activity');
  expect(lifts.length===p.design.cores.length&&doors.length===(p.exit?1:0),'every door and lift panel registered');
  for(const g of p.skyLifts){
    const button=LANDING3.world(g,g.x+(g.half+g.gap)*.5,g.z+1.11);
    expect(lifts.some(r=>r.resident&&r.mounted&&Math.hypot(r.px/TILE-button.x,r.py/TILE-button.z)<.001),
      'button matches rotated lift');
  }
  if(p.exit){
    const {px,pz,nx,nz}=BuildingDoors.mounting(b);
    expect(doors.some(r=>r.resident&&r.mounted&&
      Math.hypot(r.px/TILE-px-1.7*nz+.08*nx,r.py/TILE-pz+1.7*nx+.08*nz)<.001),'lobby button position');
  }
  expect(targets.length===lifts.length+doors.length+devices.length,'no additional randomly mounted devices');
  expect(devices.length&&devices.length===p.activities.length&&new Set(devices).size===devices.length,
    'resident activities and individual inventory keys');
  for(const r of devices){
    const o=r.host;
    expect(r.resident&&o&&!o.broken&&!o.skyStory&&o===p.slots[o.roomSlot]&&r.variant?.effect&&
      p.activities.some(d=>d.fixtureName===o.fixtureName&&d.theme===r.variant.key&&
        Math.hypot(p.x0+d.cx-r.px/TILE,p.y0+d.cy-r.py/TILE)<.001),'bound activity '+r.name);
  }
  const lm=IndoorActivities.detectLandmark({building:b,level:p.level,plan:p});
  if(lm)expect(lm.fixture&&p.slots[lm.slot]?.wreckKey===lm.fixture,'landmark tied to existing furniture');
  const sources=CITYGAME.current().citySources;
  expect(sources.every(s=>s.obj===p.slots[s.slot]&&s.wreckKey===s.obj.wreckKey&&!s.obj.skyStory&&ItemStore.registered(s)),
    'searchable containers belong to this room');
  expect(rec.loose?.length,'loose items in this room');
  for(const [i,m] of p.design.items.entries()){
    if(['suite','wash','shower','kitchen'].includes(m.type)){
      expect(p.objs.some(o=>o.skyItem===i&&o.kind==='sink'&&o.breakable),'sink at '+m.name+' #'+i);
    }
  }
  const story=p.objs.filter(o=>o.skyStory);
  if(!p.design.story){
    expect(story.length===0&&!p.stageCenter,'no story duplicates on other floors');
    return;
  }
  const site=({iron:Chapter3CBD.SITES.finance,bay:Chapter3CBD.SITES.hotel,gate:Chapter910SailFinale.sites.gate})[p.skyline];
  const pos=StoryRoutes.position(site);
  expect(story.length===(p.skyline==='gate'?1:2)&&site.id===p.buildingId&&site.targetLevel===p.level,
    'one physical set of story equipment');
  expect(StoryRoutes.mainReady(site)&&(!site.copier||StoryRoutes.copyReady(site)),'story route available');
  for(const o of story){
    const m=p.design.items[o.skyItem];
    expect(o.kind===m.type&&o.wreckKey===StoryRoutes.equipmentKey(site,o.skyStory)&&
      !CITYPARTS.dynamicSolids().some(q=>q.wreckKey===o.wreckKey),'shared story damage key '+o.kind);
    const x=o.skyStory==='main'?pos.x:o.skyStory==='copier'?pos.subX:o.centerX;
    const z=o.skyStory==='main'?pos.z:o.skyStory==='copier'?pos.subZ:o.centerZ;
    expect(Math.abs(x-p.site.x-m.x)<=m.w/2&&Math.abs(z-p.site.z-m.z)<=m.d/2&&
      CONTACT3.nearOwners(x,.32,z,.12,1.25).has(o),'real geometry at target '+o.kind);
    if(o.skyStory!=='glasses')expect(skylineInteractionSpot(site,o.skyStory,x,z),'visible unblocked approach to '+o.kind);
  }
}

// 与按 E 的扫描范围相同。保留墙体、设备、玻璃和门洞碰撞，只移动角色，不临时清空任何碰撞层。
function skylineInteractionSpot(site,name,x,z){
  for(const d of [1.61,1.39,1.15,.94])for(let j=0;j<16;j++){
    const a=j*Math.PI/8,px=(x+Math.sin(a)*d)*TILE,py=(z+Math.cos(a)*d)*TILE;
    if(CONTACT3.blocked(px,py,11,0,.34))continue;
    const {x:rx,y:ry}=rat;
    rat.x=px;rat.y=py;
    const clear=StoryKit.equipmentInSight(site,name,x*TILE,z*TILE,1.4);
    rat.x=rx;rat.y=ry;
    if(clear)return {x:px,y:py,ang:-Math.PI/2-a};
  }
}

// 在逐层验收之后实际推进主线，用正式交互注册表执行任务。测试只在一次性验收进程中运行。
function checkSkylineChapters(check){
  const ch=Chapter3CBD,last=Chapter910SailFinale;
  const tick=()=>StoryKit.update(.033);
  TideStory.state.chapter=3;
  CITYGAME.goto(ch.PLAZA.x,ch.PLAZA.z);
  tick();
  check(ch.use(ch.offer()),'activate city investor roadshow and banquet');
  function visit(site,kind,names,done){
    check(StoryRoutes.mainReady(site),'street-to-stage access '+kind);
    const enter=()=>{check(CITYGAME.enterBuilding(site.id,1),'enter '+kind);tick();};
    const leave=()=>{CITYGAME.leaveBuilding();tick();};
    enter();
    const cast=G.npcs.filter(n=>names.includes(n.name)&&n.eventNpc);
    check(cast.length===names.length&&names.every(name=>cast.some(n=>n.name===name))&&
      cast.every(n=>n.eventNpc.roster===G.npcs&&EventNPCs.actors(n.eventNpc.owner).includes(n)&&
        !CONTACT3.blocked(n.x,n.y,.29*TILE,0,1.65)),'event actors in real room '+kind,cast.map(n=>n.name));
    const food=G.foods.find(f=>f.type==='durian');
    if(site!==last.sites.gate)check(food&&ItemStore.take(food),'take banquet or roadshow food '+kind);
    leave();
    enter();
    check(cast.every(n=>G.npcs.includes(n))&&G.npcs.filter(n=>names.includes(n.name)).length===names.length,
      'same cast after return '+kind);
    if(food)check(!G.foods.includes(food),'taken food stays gone '+kind);
    const {x,z,subX,subZ}=StoryRoutes.position(site);
    const focus=(name,u,v)=>{
      const spot=skylineInteractionSpot(site,name,u,v);
      if(!spot)return;
      Object.assign(rat,spot,{vx:0,vy:0});
      const hit=Interactions.scan();
      return hit?.reach&&hit.t.kind===kind?hit.t:null;
    };
    if(site.copier)check(focus('copier',subX,subZ)?.copier,'finance alternate copier reachable');
    const t=focus('main',x,z);
    check(t&&!t.copier,'correct E prompt at '+kind);
    if(t)Interactions.use();
    const broken=StoryRoutes.equipmentKey(site,'main');
    check(done()&&CITYDAMAGE.destroyed(broken)&&!TideStory.state.interrupted,'complete and damage '+kind);
    if(site===ch.SITES.hotel)check(CITYDAMAGE.destroyed(StoryRoutes.equipmentKey(site,'glasses')),'champagne tower falls with cake');
    leave();
    enter();
    check(!CITYGAME.current().plan.objs.some(o=>o.wreckKey===broken&&!o.broken)&&
      !CONTACT3.nearOwners(x,.32,z,.12,1.25).has(CITYGAME.current().plan.objs.find(o=>o.wreckKey===broken)),
      'no restored mesh or collider after return '+kind);
    leave();
  }
  visit(ch.SITES.finance,'ch3Finance',['首席分析师','路演保安'],()=>ch.financeDone);
  visit(ch.SITES.hotel,'ch3Hotel',['保险高管新郎','新娘'],()=>ch.hotelDone);
  Object.assign(TideStory.state,{chapter:10,ch3AdFlipped:true});
  last.update(.033);
  visit(last.sites.gate,'ch9Board',['潮湾保险董事长','法务总监','董事长亲卫','董事长亲卫'],()=>last.boardDone);
}
