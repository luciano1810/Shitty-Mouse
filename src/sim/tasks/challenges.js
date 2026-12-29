// 同一事件最多记一次，次数型目标取单次事件达到的最大值。
function districtProgress(goals){
  const events=new Map();
  for(const [id,steps] of Object.entries(goals)){
    for(const step of steps)events.set(step.key,{id,step,steps});
  }
  const values=Object.create(null);
  const missing=step=>(values[step.key]||0)<(step.count||1);
  function advance(key,value){
    const goal=events.get(key);
    if(!goal)return;
    const {id,step,steps}=goal;
    if(!missing(step)||step.last&&steps.find(missing)!==step)return;
    values[key]=step.count?Math.max(values[key]||0,value||0):1;
    if(missing(step))return;
    const next=steps.find(missing);
    return {id,hint:next?.after?.[key]||next?.hint};
  }
  return {advance,values};
}

function challengeRun(goals){
  return {done:new Set(),taskIds:new Set(),medalStart:0,medalUntil:0,longestDrop:0,mix:new Set(),tastes:new Set(),shops:new Map(),lastMall:null,airport:false,pranks:0,airborne:null,
    ride:null,hide:false,losses:0,banner:null,newBadges:[],newBest:[],completed:false,
    district:districtProgress(goals),region:null,longest:0,slam:0,anecdotes:{}};
}
