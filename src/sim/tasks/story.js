'use strict';
function storyProgress({DEED_META,districtAt,reached,breaking}){
  const T=TILE;
  let runOwner=null;
  let state=null;
  function freshState(){
    return {
      chapter:1,interrupted:null,
      rumorChapter:0,
      seenScore:0,
      stealthScore:0,
      revealed:false,           // 是否已完成第 6 章发布会高清亮相
      pressScheduled:false,     // 发布会是否已满足前置破坏并进入筹备/召开状态
      pressOpen:false,          // 发布会舞台是否已正式开放（必须经过延迟通告后才搭台！）
      protectedActive:false,    // 只有真去了清岬湿地触发保护事件才会生效！
      martialActive:false,      // 只有真触发重装/大塌楼/高定损才会生效！
      facts:{},                 // 玩家本局真实干过的破坏事实账本（布尔/次数）
      highlights:[],            // 按时间顺序记录的已曝光重大丑闻 key 列表（绝不含未做过的事！）
      firstClaimDesc:'',        // 玩家第一笔真实被拒/出险事件描述（用于结局精准回收伏笔）
      verifiedCount:0,          // 已真实被活人目击或发现的事件总数
      ch1HomeTouched:false,
      ch1Triggered:false,
      ch3AdFlipped:false,
      ch3BoardSeen:false,
      ch5MetroBoarded:null,
      ch5MetroCat:false,
      pending:[],               // 异步传播队列：{at, kind, chapter, key, onFire}
      unseen:[],                // 无人目击的潜伏现场
      gossipCooldown:0,
      homeCuePlayed:false,      // 老宅门外街道轻度声景牵引
      finaleHints:{},           // 三大终局现场 NPC 自曝 Flag 台词（每处最多 1 次）
      pinnedQuestId:'',         // 玩家在任务本中手动锁定的主线任务 ID（锁定后全城持续显示方向标记）
      cinema:null,
      flashAlpha:0,
      ending:null,
      timeline:[]
    };
  }

  function sync(){
    const owner=G.pursuit;
    if(state && runOwner===owner)return state;
    runOwner=owner;
    state=freshState();
    return state;
  }

  function reset(){
    runOwner=G.pursuit;
    state=freshState();
  }
  function style(){
    const s=sync();
    return s.stealthScore>s.seenScore+1?'ghost':'spectacle';
  }

  function inOldHouse(x,y,floor){
    if(floor>1||G.inBuilding)return false;
    const gx=x/T,gy=y/T;
    return gx>=HX(0)&&gx<=HX(HOUSE.iw)&&gy>=HY(0)&&gy<=HY(HOUSE.ih+1);
  }

  function districtOf(x,y){
    const d=districtAt(x/T,y/T);
    return d?.id||d?.kind||'';
  }
  function recordFact(deedKey,isMajor=false){
    const s=sync();
    if(!deedKey||!DEED_META[deedKey])return false;
    const isNew=!s.facts[deedKey];
    s.facts[deedKey]=(s.facts[deedKey]||0)+1;
    if(!s.firstClaimDesc)s.firstClaimDesc=DEED_META[deedKey].short;
    if(isMajor&&!s.highlights.includes(deedKey)){
      s.highlights.push(deedKey);
    }
    return isNew;
  }

  // 把本局真实干过的丑闻拼成自然短语（绝不会编造玩家没干过的事！）
  function speak(actor,txt,dur=2.6){
    if(!actor||!txt)return;
    actor.bubble={txt,life:dur,max:dur};
  }

  // 现场完成和稍后抵达的媒体消息共用一个进度。迟来的消息不能倒退章节。
  function advanceTo(chapter){
    const s=sync();
    if(chapter<=s.chapter||s.interrupted)return;
    s.chapter=chapter;
    reached(chapter);
  }
  function enqueueEvent(opts){
    const s=sync();
    const queued=opts.dedupeKey&&s.pending.find(j=>j.dedupeKey===opts.dedupeKey);
    if(queued){
      // 同一事件可能先由高警戒预告，随后才完成章节目标。沿用原播出时间与唯一播报。
      if(opts.nextChapter)queued.nextChapter=Math.max(queued.nextChapter||0,opts.nextChapter);
      return;
    }
    // 传闻保留事件发生时的章节。只有主线节点可以在媒体确认时推进任务。
    const chapter=opts.nextChapter??s.chapter;
    const now=G.t||0;
    const rumorDelay=opts.rumorDelay??5.0;
    const mediaDelay=opts.mediaDelay??11.0;

    if(opts.immediateBubble&&opts.witness){
      speak(opts.witness,opts.immediateBubble,3.0);
    }

    s.pending.push({
      at:now+rumorDelay,
      kind:'rumor',
      dedupeKey:opts.dedupeKey?opts.dedupeKey+':r':null,
      onFire:()=>{
        s.rumorChapter=Math.max(s.rumorChapter,chapter);
      }
    });

    s.pending.push({
      at:now+mediaDelay,
      kind:'media',
      dedupeKey:opts.dedupeKey||null,
      nextChapter:opts.nextChapter,
      onFire(){
        if(this.nextChapter)advanceTo(this.nextChapter);
        if(opts.onCommit)opts.onCommit(s);
        if(opts.headline){

          s.timeline.push({t:Math.floor(G.livedTime||G.t||0),ch:s.chapter,text:opts.headline});
          breaking(opts.headline,opts.detail||'',{topic:opts.topic||'chaos',where:opts.where||'潮湾市'});
        }
      }
    });
  }
  // 映射玩法事件到真实事实账本 key
  function classifyDeed(kind,x,y,floor){
    const d=districtOf(x,y);
    if(inOldHouse(x,y,floor)){
      if(['poop','eat','prank','ownerSlip','ownerWake'].includes(kind))return {key:'homeMess',major:true};
      return {key:'homeEscape',major:false};
    }
    switch(kind){
      case 'openingBooth': return {key:'openingBooth',major:true};
      case 'eastPlaza': return {key:'eastPlaza',major:true};
      case 'carExplode': case 'carCrash': return {key:'carChaos',major:true};
      case 'airdropHit': return {key:'airdrop',major:true};
      case 'shadowCinema': return {key:'shadowCinema',major:true};
      case 'wedding': return {key:'wedding',major:true};
      case 'copy': return {key:'copier',major:true};
      case 'shopping': case 'vending': case 'officeChair': case 'treadmill':
        return {key:'mall',major:true};
      case 'turnstile':
        return {key:null,major:false};
      case 'liveHijack': return {key:'liveHijack',major:true};
      case 'insSignFlip': return {key:'insSignFlip',major:true};
      case 'dinoFossil': return {key:'dinoFossil',major:true};
      case 'modernArt': return {key:'modernArt',major:true};
      case 'hospitalBed': case 'lakeFountain': case 'goosePatrol':
        return {key:'mirrorChaos',major:true};
      case 'metroExit': case 'metroBusker': case 'metroRushDoor': case 'metroCabinSwing':
        return {key:'metroEscape',major:true};
      case 'cryoFreeze': case 'magnetLift': case 'forkliftDrift': case 'blindboxQC': case 'conveyorRush':
        return {key:'portChaos',major:true};
      case 'fishTankBreak': case 'crabAuction': case 'portFoghorn':
        return {key:'fishMarket',major:true};
      case 'operaGong': case 'saltAvalanche': case 'shrimpBomb':
        return {key:'villageChaos',major:true};
      case 'protectedRat': case 'birdMasters': case 'typhoonWave':
        return {key:'wetlandProtected',major:true};
      case 'morseSOS': case 'vinylSpin':
        return {key:'lighthouseSOS',major:true};
      case 'artSwap': case 'windTunnelBlast': case 'symphonyTuba': case 'cuckooBonk':
        return {key:'artSwap',major:true};
      case 'weatherBalloon':
        return {key:'weatherBalloon',major:true};
      case 'building':
        return {key:'buildingCollapse',major:true};
      default:
        if(d==='industrial'||d==='port')return {key:'portChaos',major:kind==='encounter'||kind==='prank'};
        if(d==='waterfront')return {key:'fishMarket',major:kind==='encounter'||kind==='prank'};
        if(d==='village')return {key:'villageChaos',major:kind==='encounter'||kind==='prank'};
        if(d==='cape-park'||d==='cape-wetland')return {key:'wetlandProtected',major:kind==='encounter'};
        if(d==='cape-village')return {key:'villageChaos',major:kind==='encounter'||kind==='prank'};
        if(d==='sail-city'||d==='sail-north')return {key:'artSwap',major:kind==='encounter'};
        if(d==='civic-park'||d==='mirror')return {key:'mirrorChaos',major:kind==='encounter'};
        if(kind==='encounter'||kind==='prank'||kind==='slip')return {key:'streetChaos',major:kind==='encounter'||kind==='prank'};
        return {key:null,major:false};
    }
  }
  function claimMultiplier(){
    const s=sync();
    if(s.revealed)return 1.25;
    if(s.facts.dinoFossil||s.facts.modernArt)return 1.15;
    return 1.0;
  }

  function startCinema(title,sub,duration=4.6){
    const s=sync();
    s.cinema={title,sub,age:0,duration};
    s.flashAlpha=1.0;
  }

  function cinemaSnapshot(){
    const s=sync();
    if(!s.cinema&&s.flashAlpha<=0.01)return null;
    return {
      title:s.cinema?.title||'',
      sub:s.cinema?.sub||'',
      age:s.cinema?+s.cinema.age.toFixed(3):0,
      duration:s.cinema?s.cinema.duration:0,
      flash:+s.flashAlpha.toFixed(3)
    };
  }

  function stop(chapter,reason){
    const s=sync();
    advanceTo(chapter);
    s.interrupted={chapter,reason};
    s.pending.length=s.unseen.length=0;
    s.pressOpen=s.pressScheduled=false;
    s.cinema=null;s.flashAlpha=0;
    return s;
  }
  function advance(s,dt,now){
    // 1. 执行到点的异步传播事件
    for(let i=s.pending.length-1;i>=0;i--){
      const job=s.pending[i];
      if(now>=job.at){
        s.pending.splice(i,1);
        job.onFire();
      }
    }

    // 2. 电影字幕与闪光衰减
    if(s.cinema){
      s.cinema.age+=dt;
      if(s.cinema.age>=s.cinema.duration)s.cinema=null;
    }
    if(s.flashAlpha>0)s.flashAlpha=Math.max(0,s.flashAlpha-dt*2.4);
  }
  return {reset, sync, recordFact, inOldHouse, style, classifyDeed, advance, advanceTo, stop, enqueueEvent, speak, claimMultiplier, startCinema, cinemaSnapshot};
}
