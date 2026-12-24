'use strict';
// 章节行为按现场目击、传闻和媒体发布的先后顺序推进，任务本只读取结果。
function createStory({chapters,StoryKit,StoryRoutes,archive,TideBoard,BAYRAIL,CITYUI,UI3,breaking,Senses}){
  const {loadArchive,saveArchive,reached}=archive;
  const {DEED_META,CHAPTERS}=StoryScript;
  const {reset,sync,recordFact,inOldHouse,style,classifyDeed,advance,stop,enqueueEvent,
    speak,claimMultiplier,startCinema,cinemaSnapshot}=storyProgress({DEED_META,districtAt:CITY3D.districtAt,reached,breaking});
  const {mapNote,storyJournal,questList}=storyJournalView({
    chapters,StoryRoutes,sync,recentDeedText,style,inOldHouse,dirPhrase,TideBoard
  });
  const {pressDialogues,guideNpc}=storyDialogue({chapters,sync,recentDeedText,speak,style,dirTo,TideBoard});
  const {resolveEnding}=storyEndings({loadArchive,saveArchive,recentDeedText,style,sync});
  const {evaluateCausalBeats}=storyHeadlines({chapters,StoryRoutes,checkPressConferenceEligibility,enqueueEvent,recentDeedText,sync});
  const T=TILE;

  // 发布会召开的硬性因果门槛：没有前面真实破坏、定损和至少 2 起不同丑闻，潮湾保险绝不会搭台开发布会！
  const PRESS_MIN_LOSS=60000;
  const PRESS_MIN_SCANDALS=2;
  function interrupt(chapter,reason){
    unpin(stop(chapter,reason));
    UI3.toast('本局主线中断 · '+reason+'。可继续自由探索，下局重新挑战。','warn',6);
  }
  // 根据玩家当前位置计算到目标地标的真实中文方位词（零箭头，全靠路人嘴里自然带出方向）
  function dirPhrase(tx,tz){
    if(!Number.isFinite(tx+tz))return '前边';
    const dx=tx-rat.x/T,dz=tz-rat.y/T;
    const dist=Math.hypot(dx,dz);
    if(dist<22)return '就在眼前';
    if(dist<50)return '前面不远';
    // 地图坐标：+X 为东，-X 为西，+Z 为南，-Z 为北
    const ang=Math.atan2(dz,dx);
    const oct=Math.round(ang/(Math.PI/4));
    const names={'0':'东边','1':'东南边','2':'南边','3':'西南边','4':'西边','-4':'西边','-3':'西北边','-2':'北边','-1':'东北边'};
    return names[String(oct)]||'那边';
  }

  function landmarkCoords(key){

    if(key==='press'){
      const p=chapters.PressConference.site();
      if(p)return [p.x,p.z];
    }
    if(key==='board'){
      const b=TideBoard.site();
      if(b)return [b.watchX,b.watchZ];
    }
    if(key==='marina'&&CITY3D.site?.marina)return [CITY3D.site.marina.axis,CITY3D.site.marina.y0];
    if(key==='airport'&&CITY3D.site?.terminal)return [CITY3D.site.terminal.x0,CITY3D.site.terminal.y0];
    if(key==='plant'&&CITY3D.site?.plant?.gate)return [CITY3D.site.plant.gate[0],CITY3D.site.plant.gate[1]];
    if((key==='metro'&&Array.isArray(CITY3D.stations))){
      let best=null,bestD=1e9;
      for(const st of CITY3D.stations){
        if(!st?.entrance)continue;
        const d=Math.hypot(st.entrance.x-rat.x/T,st.entrance.y-rat.y/T);
        if(d<bestD){bestD=d;best=[st.entrance.x,st.entrance.y];}
      }
      return best;
    }
    const dist=CITY3D.districts?.find(d=>(d.id||d.kind)===key);
    if(dist)return [(dist.x0+dist.x1)*0.5,(dist.y0+dist.y1)*0.5];
    return null;
  }

  function dirTo(key,fallback='那边'){
    const pt=landmarkCoords(key);
    return pt?dirPhrase(pt[0],pt[1]):fallback;
  }
  function recentDeedText(limit=2){
    const s=sync();
    const list=s.highlights.length?s.highlights:Object.keys(s.facts);
    if(!list.length)return '';
    return list.slice(-limit).map(k=>DEED_META[k]?.short).filter(Boolean).join('与');
  }

  // 供发布会舞台直接读取「本局真实台词」，保证台上狡辩与台下提问 100% 对应玩家真实战绩！
  function sampleWitnesses(x,y,floor,meta={}){
    const out={count:0,camera:!!meta.camera,owner:null,npc:null};

    const rad=(meta.radius||15)*T;
    if(!G.inBuilding&&floor===0&&Array.isArray(G.owners)){
      for(const o of G.owners){
        if(!o||o.dead||o.floor!==floor)continue;
        if(o.state==='sleep'&&!meta.wokeOwner)continue;
        const d=Math.hypot(o.x-x,o.y-y);
        if(d<rad&&(!meta.needSight||lineOfSight(o.x,o.y,x,y))){
          out.count++;if(!out.owner)out.owner=o;
        }
      }
    }
    if(Array.isArray(G.npcs)){
      for(const n of G.npcs){
        if(!n||n.dead||n.floor!==floor)continue;
        const d=Math.hypot(n.x-x,n.y-y);
        if(d>rad)continue;
        const sees=(d>2.4*T)?Senses.sees(n,d,true):
          (lineOfSight(n.x,n.y,x,y));
        if(sees||d<3.2*T){
          out.count++;
          if(n.cameraman||n.photoT>0||n.state==='watch')out.camera=true;
          if(!out.npc)out.npc=n;
        }
      }
    }
    return out;
  }
  // 检查是否满足「召开澄清新闻发布会」的严格现实前提条件！
  // 必须同时满足：1. 尚未公开亮相  2. 真实定损 >= PRESS_MIN_LOSS (¥60,000)  3. 至少有 2 起不同真实丑闻曝光
  function checkPressConferenceEligibility(w){
    const s=sync();
    if(s.revealed||s.pressScheduled)return;
    // 主线推进中（第 1～5 章尚未全部走完时）：绝不因路上炸车/蹭闸机定损破六万就越级跳过整段剧情，严格等到第 5 章坐地铁冲回海湾中央站后再开第 6 章发布会！
    const earlierNotDone=(!chapters.OpeningScene.plazaKnocked)
      ||(!chapters.Chapter2Arcade.cinDone)
      ||(chapters.Chapter3CBD.stage<4)
      ||(chapters.Chapter45MirrorMetro.stage<4);
    if(earlierNotDone)return;
    const loss=G.pursuit?G.pursuit.loss:0;
    const scandals=s.highlights.length;
    if(loss<PRESS_MIN_LOSS||scandals<PRESS_MIN_SCANDALS)return;

    s.pressScheduled=true;
    const summary=recentDeedText(2)||'多起离奇事故';
    enqueueEvent({
      dedupeKey:'open_press',
      chapter:6,
      witness:w?.npc||null,
      rumorDelay:4.0,
      mediaDelay:9.5,
      where:'海湾中央站',
      topic:'influence',
      headline:`舆论彻底失控！潮湾保险宣布召开澄清发布会`,
      get detail(){return `针对「${summary}」引发的退保潮，将于海湾中央站北侧大屏下直播辟谣。${StoryRoutes.trips.press.text}。`;},
      onCommit:stObj=>{
        stObj.pressOpen=true;
        if(stObj.chapter<6)stObj.chapter=6;
      }
    });
  }

  function pushNews(headline,detail='',dur=6.5,where='潮湾市',topic='influence'){
    const s=sync();
    if(!headline)return;
    s.timeline.push({t:Math.floor(((G.livedTime||G.t))||0),ch:s.chapter,text:headline});
    breaking(headline,detail,{topic,where});
  }

  // 第 5 章地铁突围回到海湾中央站后合法直接开启第 6 章澄清发布会舞台
  function openPressNow(){
    const s=sync();
    if(s.interrupted)return;
    if(s.revealed)return;
    s.pressScheduled=true;
    s.pressOpen=true;
    if(s.chapter<6)s.chapter=6;
    if(s.mediaChapter<6)s.mediaChapter=6;
    const summary=recentDeedText(2)||'连环丑闻';
    pushNews('突发直播：潮湾保险在中央站北侧 12 米大屏下召开最终澄清发布会！',
      `针对「${summary}」引发全城退保潮，首席拒赔官正坚持零赔付！立即冲上红毯演讲台抢麦亮相！`,7.2,'海湾中央站','influence');
  }
  function onAction(kind,x,y,floor=0,meta={}){
    const s=sync();
    if(s.interrupted)return;
    if(G.over)return;
    const px=Number.isFinite(x)?x:(rat.x);
    const py=Number.isFinite(y)?y:(rat.y);

    // 特殊：第 6 章发布会抢话筒（前提：发布会必须真的已经开放！）
    if(kind==='pressReveal'){
      if(!s.pressOpen||s.revealed)return;
      s.revealed=true;
      s.seenScore+=6;
      const arc=loadArchive();
      arc.pressReveals++;
      if(7>arc.bestChapter)arc.bestChapter=7;
      saveArchive();
      const protestDetail=s.facts.homeMess
        ?'首席拒赔官当场滑倒晕厥，老宅房东台下高喊赔我五十块'
        :`首席拒赔官当场滑倒晕厥，台下苦主高喊「${s.firstClaimDesc||'街头大案'}」赔钱`;
      enqueueEvent({
        dedupeKey:'press_revealed',
        chapter:7,
        rumorDelay:2.2,
        mediaDelay:3.0,
        where:'海湾中央站',
        topic:'liveHijack',
        headline:'全城直播炸锅！I AM SHITTY MOUSE！真凶冲上发布会抢话筒',
        get detail(){return protestDetail+' · '+StoryRoutes.trips.docks.text+'，开启第 7 章！';}
      });
      return;
    }

    // 特殊：地铁乘车与换站（站在站台上绝不穿透到通用事件里疯狂刷屏或跳章！）
    if(kind==='metroBoard'){
      if(meta.hubId){
        s.ch5MetroBoarded=meta.hubId;
        if(meta.hasCat)s.ch5MetroCat=true;
      }
      return;
    }
    if(kind==='metroExit'){
      if(meta.hubId&&s.ch5MetroBoarded&&s.ch5MetroBoarded!==meta.hubId){
        s.ch5MetroBoarded='';
        s.postMetroGuideUntil=(G.t||0)+45;
        s.seenScore+=1;
        s.verifiedCount++;
        recordFact('metroEscape',false);
        evaluateCausalBeats('metroExit','metroEscape',px,py,{count:2,camera:true},style());
      }
      return;
    }

    // 特殊：第 3 章抬头看 12 米大屏
    if(kind==='watchBoard'){
      if(s.chapter>=3&&s.ch3AdFlipped&&!s.ch3BoardSeen)s.ch3BoardSeen=true;
      return;
    }

    const w=sampleWitnesses(px,py,floor,meta);
    const witnessed=w.count>0||w.camera||!!meta.forcedWitness;
    const {key:deedKey,major}=classifyDeed(kind,px,py,floor);

    // 1. 老宅内部：如果房东还在睡且无人看见，只记下老宅脏了但绝不改电视、不推进剧情！
    if(inOldHouse(px,py,floor)){
      if(['poop','eat','prank'].includes(kind)){
        s.ch1HomeTouched=true;
        recordFact('homeMess',false); // 先记事实，但未目击不入 highlights！
      }
      if(!witnessed){
        if(s.unseen.length<24)s.unseen.push({x:px,y:py,floor,kind,deedKey:deedKey||'homeMess',major:true,at:G.t||0,home:true});
        return;
      }
      s.seenScore++;
      s.verifiedCount++;
      if(s.ch1HomeTouched||kind==='ownerSlip'||kind==='poop')recordFact('homeMess',true);
      else recordFact('homeEscape',false);
      evaluateCausalBeats(kind,s.facts.homeMess?'homeMess':'homeEscape',px,py,w,'spectacle');
      return;
    }

    // 2. 街头无人目击：潜伏起来，等后来路人路过或踩中再触发暗影怪谈线！
    if(!witnessed){
      if(s.unseen.length<24)s.unseen.push({x:px,y:py,floor,kind,deedKey,major,at:G.t||0});
      return;
    }

    s.seenScore+=(w.camera?2:1);
    s.verifiedCount++;
    if(deedKey)recordFact(deedKey,major);
    evaluateCausalBeats(kind,deedKey,px,py,w,'spectacle');
  }

  // 无人目击现场后来被路人/房东发现或踩中（暗影怪谈分支）
  function onDiscover(kind,x,y,actor,deedKeyOverride=null,majorOverride=false){
    const s=sync();
    if(s.interrupted)return;
    if(G.over)return;
    s.stealthScore+=2;
    s.verifiedCount++;
    const cls=deedKeyOverride?{key:deedKeyOverride,major:majorOverride}:classifyDeed(kind,x,y,0);
    if(cls.key)recordFact(cls.key,cls.major);
    const w={count:1,camera:false,owner:actor?.houseLabel?actor:null,npc:actor?.houseLabel?null:actor};
    evaluateCausalBeats(kind,cls.key,x,y,w,'ghost');
  }

  function update(dt){
    const s=sync();
    if(s.interrupted)return;
    const now=G.t||0;
    advance(s,dt,now);
    // 3. 第 1 章细微场景牵引：在老宅客厅逛了一会或碰过屋里东西后，南门外传来一声轻脆的街面喇叭与叫卖，自然把视线带向门外老街
    if((!s.homeCuePlayed&&s.chapter===1&&!G.inBuilding&&G.floor===0)&&inOldHouse(rat.x,rat.y,0)){
      if((s.ch1HomeTouched&&now>=5.5)||now>=11.5){
        s.homeCuePlayed=true;
        {
          const t0=AU.now();
          AU.tone(t0,440,432,0.14,'triangle',0.025);
          AU.tone(t0+0.18,554,548,0.18,'triangle',0.022);
        }
        {
          addText(HX(18.5)*T,HY(15.2)*T,'门外老街传来喧闹与早点香味…','#f6dfa2',13);
        }
      }
    }

    // 3b. 第 1 章：走出老宅进入老街并进入路人视线
    if((!s.ch1Triggered&&!G.inBuilding&&G.floor===0)){
      if(!inOldHouse(rat.x,rat.y,0)){
        const w=sampleWitnesses(rat.x,rat.y,0,{radius:14});
        if(w.count>0){
          s.seenScore+=1;
          s.verifiedCount++;
          recordFact(s.ch1HomeTouched?'homeMess':'homeEscape',s.ch1HomeTouched);
          evaluateCausalBeats('streetSpot',s.ch1HomeTouched?'homeMess':'homeEscape',rat.x,rat.y,w,'spectacle');
        }
      }
    }

    // 3c. 三大终局现场「黑色幽默自曝 Flag」细微引导（零教程弹窗，纯现场值班员吐槽）
    if(!G.over){
      const rx=rat.x/T,rz=rat.y/T;
      // 帆影码头 · 潮声号
      if(!s.finaleHints.marina){
        const mp=landmarkCoords('marina');
        if((mp&&Math.hypot(rx-mp[0],rz-mp[1])<26)){
          s.finaleHints.marina=true;
          addText(rat.x,rat.y-42,'船员嘟囔：甲板那几个水果箱可别再翻了，一翻我就得离开驾驶室去收拾…','#ffe4a3',14);
        }
      }
      // 白帆机场 T1
      if(!s.finaleHints.airport){
        const inT1=G.inBuilding?.id==='sail-airport';
        const ap=landmarkCoords('airport');
        if((inT1||(ap&&Math.hypot(rx-ap[0],rz-ap[1])<22))){
          s.finaleHints.airport=true;
          addText(rat.x,rat.y-42,'地勤叹气：机长又把四张起飞笔记落在这层和客舱里了，千万别让人捡走…','#ffe4a3',14);
        }
      }
      // 白帆核电站
      if(!s.finaleHints.plant){
        const pp=landmarkCoords('plant');
        if((pp&&Math.hypot(rx-pp[0],rz-pp[1])<34)){
          s.finaleHints.plant=true;
          addText(rat.x,rat.y-42,'值班员广播：只要外面两根冷却管和汽机大厅转轮不出事，我绝不离开红按钮总控台一步！','#ffd296',14);
        }
      }
    }

    // 4. 定期复核发布会门槛（例如玩家刚靠连锁定损冲破 ¥60,000 且已有 ≥2 起真实丑闻）
    if(!s.pressScheduled&&!s.revealed&&G.pursuit&&G.pursuit.loss>=PRESS_MIN_LOSS&&s.highlights.length>=PRESS_MIN_SCANDALS){
      checkPressConferenceEligibility(null);
    }

    // 5. 潜伏现场被后来路人或醒来房东发现（暗影怪谈线）
    if(s.unseen.length){
      for(let i=s.unseen.length-1;i>=0;i--){
        const u=s.unseen[i];
        if(now-u.at>90){s.unseen.splice(i,1);continue;}
        if(now-u.at<1.6)continue;
        let finder=null;
        if(u.home&&Array.isArray(G.owners)){
          for(const o of G.owners){
            if(!o||o.dead||o.state==='sleep')continue;
            if(Math.hypot(o.x-u.x,o.y-u.y)<9*T){finder=o;break;}
          }
        }
        if(!finder&&Array.isArray(G.npcs)){
          for(const n of G.npcs){
            if(!n||n.dead||n.floor!==u.floor)continue;
            if(Math.hypot(n.x-u.x,n.y-u.y)<7.5*T){finder=n;break;}
          }
        }
        if(finder){
          s.unseen.splice(i,1);
          onDiscover(u.kind,u.x,u.y,finder,u.deedKey,u.major);
        }
      }
    }
  }

  // 人物自然流向热点：严格只在对应事件真实发生后才形成人流！
  function cbdAdBroadcast(){
    const s=sync();
    if(s.interrupted)return null;
    if(s.facts.cbdAdBought&&!s.ch3AdFlipped){
      const t=Math.max(0,(G.t)||0);
      return {tag:'形象广告',kind:'city',scene:'ins_trophy',
        headline:'潮湾保险八十万大屏剪彩\n零拒赔守护每寸安宁',
        detail:StoryRoutes.trips.central.text+'，围观剪彩 · 绝无鼠患',
        place:'潮湾保险',breaking:false,progress:(t%10)/10};
    }
    return null;
  }
  // 开局出门做主线引导期（第 1 章 / 第 2 章前半段，且追击 <= 2 级）：降低街猫追击概率，避免刚出门还没玩主线就被猫秒抓
  function isEarlyQuestGrace(){
    if(sync().interrupted)return false;
    if(!G.running||G.over||G.inBuilding||G.floor!==0)return false;
    const lv=G.pursuit?G.pursuit.level:0;
    if(lv>2)return false;
    if(chapters.Chapter2Arcade.stage>=3)return false;
    const s=sync();
    if(s.chapter<=1)return true;
    if((chapters.OpeningScene.fleeActive||!chapters.OpeningScene.plazaKnocked))return true;
    if(chapters.Chapter2Arcade.stage>=1&&chapters.Chapter2Arcade.stage<=2)return true;
    return false;
  }
  // 只撤销自己放置的目的地，途中玩家手动重标或改选短任务时保留新标记。
  function unpin(s){
    if(s.destination&&s.destination===CITYUI.getWaypoint())CITYUI.clearWaypoint();
    s.pinnedQuestId='';s.destination=null;
  }
  function pointTo(s,q){
    s.destination=CITYUI.setWaypoint(q.x,q.z,q.label);
  }
  function pinQuest(id){
    const s=sync(),same=s.pinnedQuestId===id;
    unpin(s);
    if(!id||same)return null;
    const q=questList().find(item=>item.id===id);
    if(!q)return null;
    s.pinnedQuestId=q.id;
    pointTo(s,q);
    return q;
  }
  function refreshPin(){
    const s=sync();
    if(!s.pinnedQuestId)return;
    const q=questList().find(item=>item.id===s.pinnedQuestId);
    if(!q){unpin(s);return;}
    const p=s.destination;
    if(p&&p===CITYUI.getWaypoint()&&q.label!==p.name)pointTo(s,q);
  }

  // 统一主线标点：若玩家在任务本锁定了某个主线任务，室外全城持续显示该锁定方向标记；未锁定时按近景感知距离自动显示/隐藏
  function activeMarker(){
    if(!G.running||G.over||G.inHole)return null;
    const s=sync();
    if(s.interrupted)return null;
    // 1. 室内优先给出当前所在剧情楼层的电梯/目标标点
    if(G.inBuilding)return StoryKit.activeMarker();
    // 2. 室外若玩家在「主线任务」面板手动锁定了某个任务，全城无视距离持续锁定方向标点（完成后自动解锁）！
    if(s.pinnedQuestId&&G.floor===0){
      const q=questList().find(item=>item.id===s.pinnedQuestId);
      if(q){
        return {x:q.x,z:q.z,y:q.y||2.6,label:q.label,maxDist:9999,pinned:true,destroy:!!q.destroy};
      }
    }
    const marker=StoryKit.activeMarker();
    if(marker)return marker;
    if(G.floor!==0)return null;
    const opening=chapters.OpeningScene.activeMarker();
    if(opening)return opening;
    const inRail=BAYRAIL.active();
    if(s.pressOpen&&!s.revealed){
      const p=chapters.PressConference.site();
      const maxR=inRail?9999:((s.postMetroGuideUntil||0)>(G.t||0)?165:45);
      if(p&&(inRail||Math.hypot(p.podiumX-rat.x/T,p.podiumZ-rat.y/T)<=maxR))return {x:p.podiumX,z:p.podiumZ,y:2.6,label:'澄清发布会话筒',maxDist:maxR};
    }
    if(s.chapter===3&&s.facts.cbdAdBought&&!s.ch3AdFlipped){
      const b=TideBoard.site();
      const maxR=inRail?9999:((s.postMetroGuideUntil||0)>(G.t||0)?165:45);
      if(b&&(inRail||Math.hypot(b.watchX-rat.x/T,b.watchZ-rat.y/T)<=maxR))return {x:b.watchX,z:b.watchZ,y:3.6,label:'12米大屏',maxDist:maxR};
    }
    return null;
  }

  return {
    reset,sync,update,onAction,onDiscover,guideNpc,
    cbdAdBroadcast,claimMultiplier,pressDialogues,dirPhrase,dirTo,
    startCinema,cinemaSnapshot,mapNote,resolveEnding,isEarlyQuestGrace,activeMarker,
    storyJournal,questList,pinQuest,refreshPin,interrupt,
    openPressNow,pushNews,
    PRESS_MIN_LOSS,PRESS_MIN_SCANDALS,
    get state(){return sync();},
    get chapter(){return sync().chapter;},
    get revealed(){return sync().revealed;},
    get pressOpen(){return sync().pressOpen;},
    get protectedActive(){return sync().protectedActive;},
    get style(){return style();},
    CHAPTERS
  };
}
