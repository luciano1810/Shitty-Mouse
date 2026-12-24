const Senses=pursuitSenses({
  started:()=>G3.started,sewer:()=>TideSewer.active(),rail:()=>BAYRAIL.active(),
  capturing:()=>Capture.active(),earlyGrace:()=>TideStory.isEarlyQuestGrace(),
  forbidden:(x,y)=>CITYCATS.forbidden(x,y),chasing:c=>CITYCATS.chasing(c),
  lured:()=>Assignments.tick('lure'),forget:c=>Evidence.attach(c,null),
  lost:()=>Casebook.event('lost')
});
