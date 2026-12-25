const Senses=pursuitSenses({
  playerSurface:WorldManager.playerSurface,sameLevel:(a,s,r)=>NpcSafety.sameLevel(a,s,r),
  started:()=>G3.started,sewer:()=>TideSewer.active(),rail:()=>BAYRAIL.active(),
  capturing:()=>Capture.active(),earlyGrace:()=>TideStory.isEarlyQuestGrace(),
  route:NpcSafety.route,forbidden:(x,y)=>CITYCATS.forbidden(x,y),chasing:c=>CITYCATS.chasing(c),
  lured:()=>Assignments.tick('lure'),forget:c=>Evidence.attach(c,null),
  lost:()=>Casebook.event('lost')
});
