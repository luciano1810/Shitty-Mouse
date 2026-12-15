// The downtown screen only receives bulletins which actually went to air.
// Its schedule follows simulation time, even when the building is unloaded.
const TideChannel=(()=>{
  'use strict';
  const daily=[
    ['城市生活','city','潮湾天气预报','局部地面湿滑，局部地面很难形容','潮湾市'],
    ['出行指南','rail','先下后上，先看脚下','请勿将个人作品留在车厢内','轨道交通'],
    ['宠物课堂','cat','纸箱打包前，请先数猫','包裹发出后，猫可能拒绝签收','老城区'],
    ['消费提示','food','自助餐的正确打开方式','吃多少拿多少，拿多少别掉多少','商业街'],
    ['交通广播','car','如何判断前车正在打滑','它的司机正从侧窗看路','潮湾市'],
    ['机场服务','air','请到转盘领取本人行李','如本人就是行李，请自行下车','白帆机场'],
    ['公益广告','person','围观也请保持安全距离','给下一位围观者留出刹车空间','潮湾市'],
    ['理赔讲堂','city','投保前先问清楚','您的尊严是否在承保范围内','潮湾保险']
  ];
  const categories={
    car:['carSlips','carCrashes','taxiPark','bikeRack'],
    cat:['catSlips','catHits','catTrip','treadmill'],
    person:['npcSlips','ownerSlips','npcHitsMine','ownerHits','npcSteals','npcStartles','escape','crowd','skating','serial',
      'wedding','officeChair','turnstile','dirtyMop','footprints'],
    rail:['rail','train','railCat','railPassenger'],
    air:['caseWash','bagTrip'],
    food:['buffet','tableWash','snack','poops','drips','flush','robot','vending','shopping','order']
  };
  const kindOf=new Map();
  for(const [kind,names] of Object.entries(categories))for(const name of names)kindOf.set(name,kind);
  const clip=(s,n)=>s.length<=n?s:s.slice(0,n-1)+'…';
  function caption(detail){
    if(detail.length<=21)return detail;
    // Keep the final amount intact. Drop the object name before dropping
    // the count. A shortened vehicle price can look like a different bill.
    const parts=detail.split('，');
    if(parts.at(-1).startsWith('定损 ¥')){
      while(parts.length>1&&parts.join('，').length>21)parts.shift();
      return parts.join('，');
    }
    const end=detail.lastIndexOf('，',20);
    return end>0?detail.slice(0,end)+'…':clip(detail,21);
  }
  function wrap(s){
    if(s.length<=12)return s;
    if(s.length<=18){
      const split=s.search(/[，。！？”]/)+1;
      if(split>=5&&split<=s.length-4)return s.slice(0,split)+'\n'+s.slice(split);
      return s;
    }
    const min=Math.max(s.length-18,Math.floor(s.length/3)),max=Math.min(18,s.length-4);
    let at=max;
    for(let i=max;i>=min;i--)if('，。！？、'.includes(s[i-1])){at=i;break;}
    return s.slice(0,at)+'\n'+clip(s.slice(at),18);
  }

  let owner,live,archive;
  function sync(){
    if(archive&&owner===G.pursuit)return;
    owner=G.pursuit;live=null;archive=[];
  }
  function broadcast(topic,headline,detail,where,finalPart=false){
    sync();
    if(!owner||G.over||!headline)return;
    const serial=topic==='serial',kind=kindOf.get(topic)||'city';
    const weather=WX.types().includes(topic);
    // Do not claim that a delayed accident occurred at the player's new position.
    const place=where||(serial?'老城区':kind==='rail'?'轨道交通':topic==='profit'?'潮湾保险':'潮湾市');
    const story={headline:wrap(headline),detail:caption(detail||(weather?'出行前请留意天气变化':'潮湾新闻台持续关注')),
      kind,place:clip(place,10),tag:serial?'连续报道':weather?'天气快报':'现场快讯'};
    if(!weather&&(!serial||finalPart)){
      // Keep one coherent recap of the four-part serial rather than running
      // the separate installments in reverse chronological order.
      const replay=serial?{...story,headline:'三人接连滑倒，专家劝阻\n第四名市民前往确认',detail:'老城区不明物体追踪报道'}:story;
      archive=archive.filter(r=>r.headline!==replay.headline);
      archive.unshift(replay);
      if(archive.length>10)archive.pop();
    }
    if(!weather||!live||G.t>=live.at+live.duration){
      live={story,at:G.t,duration:serial?4.5:6,breaking:!weather};
    }
  }
  function now(){
    sync();
    const time=Math.max(0,G.t||0);
    if(live&&time>=live.at&&time<live.at+live.duration){
      return {...live.story,breaking:live.breaking,progress:(time-live.at)/live.duration};
    }
    // A closed-form playlist avoids ticking a distant sign or advancing a
    // queue once per frame when the player returns after a long absence.
    const start=live?live.at+live.duration:0;
    const elapsed=Math.max(0,time-start)/6,slot=Math.floor(elapsed),progress=elapsed-slot;
    const spacing=archive.length>1?2:3;
    if(archive.length&&slot%spacing===spacing-1){
      const index=(Math.floor(slot/spacing)+1)%archive.length;
      return {...archive[index],tag:'本局回顾',breaking:false,progress};
    }
    const skipped=archive.length?Math.floor(slot/spacing):0;
    const [tag,kind,headline,detail,place]=daily[(Math.floor(start/6)+slot-skipped)%daily.length];
    return {tag,headline,detail,place,kind,breaking:false,progress};
  }
  return {broadcast,now};
})();
