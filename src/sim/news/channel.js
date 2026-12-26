// The downtown screen and indoor TVs share one live Tide Bay News broadcast.
// Its schedule follows simulation time, even when a building is unloaded.
function newsChannel({daily,kindOf,scenes},advertisement){
  const SLOT_SECONDS=10;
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

  let live=null,archive=[],bag=[],lastHeadline='',lastRecap='',slotKey='',slotStory=null;
  function refillBag(){
    bag=Array.from({length:daily.length},(_,i)=>i);
    for(let i=bag.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      const tmp=bag[i];bag[i]=bag[j];bag[j]=tmp;
    }
    // 新局第一轮固定把第 0 条《七年零鼠患》放到栈顶首播，与老宅正对电视出生点完美衔接。
    if(!lastHeadline && !archive.length){
      const idx0=bag.indexOf(0);
      if(idx0>=0){bag.splice(idx0,1);bag.push(0);}
    }else if(bag.length>1 && daily[bag[bag.length-1]][3]===lastHeadline){
      const swap=Math.floor(Math.random()*(bag.length-1));
      const tmp=bag[bag.length-1];bag[bag.length-1]=bag[swap];bag[swap]=tmp;
    }
  }
  function drawDaily(){
    if(!bag.length)refillBag();
    const [tag,kind,scene,headline,detail,place]=daily[bag.pop()];
    lastHeadline=headline;
    return {tag,kind,scene,headline,detail,place,breaking:false};
  }
  function drawRecap(){
    if(archive.length===1){
      lastRecap=archive[0].headline;
      return {...archive[0],tag:'灾情回顾',breaking:false};
    }
    const pool=archive.filter(r=>r.headline!==lastRecap);
    const pick=(pool.length?pool:archive)[Math.floor(Math.random()*(pool.length||archive.length))];
    lastRecap=pick.headline;
    return {...pick,tag:'灾情回顾',breaking:false};
  }
  function reset(){
    live=null;archive=[];
    bag=[];slotKey='';slotStory=null;lastRecap='';lastHeadline='';
  }
  function broadcast(topic,headline,detail,where,finalPart=false){
    if(!G.pursuit||G.over||!headline)return;
    const serial=topic==='serial',kind=kindOf.get(topic)||'city';
    const scene=scenes[topic]||kind;
    // Do not claim that a delayed accident occurred at the player's new position.
    const place=where||(serial?'老城区':kind==='rail'?'轨道交通':topic==='profit'?'潮湾保险':'潮湾市');
    const tag=serial?'连续报道':(topic==='tankDeploy'||topic==='tankFire')?'军事围捕':'突发破坏';
    // 任务弹窗可带下一步操作，转播到街头大屏与电视时只播新闻。
    const directions=/按(?:下|住)?\s*[EeＥ]|[EeＥ]键|快去|马上去|立即冲上|冲上演讲台|前往.{0,10}(?:触发|互动)|[在去].{0,9}拉屎(?:或|触发)/;
    const story={headline:wrap(directions.test(headline)?place+'现场报道':headline),
      detail:caption(detail&&!directions.test(detail)?detail:'潮湾新闻台持续追踪现场进展'),
      kind,scene,place:clip(place,10),tag};
    if(!serial||finalPart){
      // Keep one coherent recap of the four-part serial rather than running
      // the separate installments in reverse chronological order.
      const replay=serial?{...story,headline:'三人接连滑倒，专家劝阻\n第四名市民前往确认',detail:(place||'老城区')+'不明物体追踪报道'}:story;
      archive=archive.filter(r=>r.headline!==replay.headline);
      archive.unshift(replay);
      if(archive.length>8)archive.pop();
    }
    live={story,at:G.t,duration:serial?4.5:9,breaking:true};
    slotKey='';slotStory=null;
  }
  function now(){
    const time=Math.max(0,G.t||0);
    if(live&&time>=live.at&&time<live.at+live.duration){
      return {...live.story,breaking:live.breaking,progress:(time-live.at)/live.duration};
    }
    const ad=advertisement();
    if(ad)return ad;
    const start=live?live.at+live.duration:0;
    const elapsed=Math.max(0,time-start)/SLOT_SECONDS,slot=Math.floor(elapsed),progress=elapsed-slot;
    const key=start+':'+slot;
    if(key!==slotKey || !slotStory){
      slotKey=key;
      const spacing=archive.length>1?3:4;
      slotStory=(archive.length&&slot%spacing===spacing-1)?drawRecap():drawDaily();
    }
    return {...slotStory,progress};
  }
  return {reset,broadcast,now,SLOT_SECONDS,get count(){return daily.length;}};
}
