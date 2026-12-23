// 居民的感知、状态和移动由模拟层推进。现场查询及跨系统反馈在这里接线。
const {nearestThreatOwner,ownerAlertFromWitness,ownerPoopKO,ownerSeesRat,ownerSlipCheck,
    ownerTriggerPoopBuried,ownerWalkAlongPath,setOwnerState,updateOwner,wakeOwner}=householdBehavior({
  safety:NpcSafety, stepOnPoop, humanSlipRadius, cleanable, nearestPoop:nearestPoopTo,
  clearPath:npcClearPath,sidewalk:npcNearestSidewalk,restPlace:o=>F3.restPlace(o),
  inSewer:()=>TideSewer.active(), reach:o=>HERO3.catchRange(o,CFG.owner.catchR),
  schedule:DAILY3.ownerTime,routine:DAILY3.ownerStep
},{
  popText,sfx,
  wake(o){
    Assignments.tick('wake',1);
    TideStory.onAction('ownerWake',o.x,o.y,o.floor||0,{wokeOwner:true});
    if(o.houseLabel==='你自己的窝')OpeningScene.onPlayerEvent('ownerWake');
    sfx.ownerWake();
  },
  beginSlip:(o,p)=>Antics.humanSlip(o,p),
  slip:(o,p)=>Comedy.slip(o,p),
  slipped(o,p){
    Assignments.tick('ownerslip',1);
    Evidence.attach(o,p);
    Mischief.beginSlide(o,p);
    return this.claim(p);
  },
  claim:source=>bookIncident('ownerSlips',null,{source}),
  buried:o=>Comedy.emit('buried',{x:o.x,y:o.y,actor:o}),
  slide:(o,x,y)=>Mischief.slideHuman(o,x,y),
  mopped:(o,p)=>Antics.mopped(o,p),
  special:(o,dt)=>Antics.step(o,dt),
  capture:o=>Capture.catchOwner(o),
  lost(){Assignments.tick('escape',1);Casebook.event('lost');},
  footstep(o,speed){
    AU.emit('footstep',{x:o.x,y:o.y,surface:surfaceAt(o.x,o.y,o.floor),speed});
  }
});
