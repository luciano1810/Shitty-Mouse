'use strict';
function storyDialogue({chapters,sync,recentDeedText,speak,style,dirTo,TideBoard}){
  const {RECOGNIZE_LINES,PROTECTED_LINES,DEED_META}=StoryScript;
  const T=TILE;
  function pressDialogues(){
    const s=sync();
    const list=s.highlights.length?s.highlights:Object.keys(s.facts);
    const denier=[];
    const reporters=[];
    for(const k of list.slice(-4)){
      const m=DEED_META[k];
      if(!m)continue;
      denier.push(`各位记者，近期所谓「${m.short}」，经查纯属${m.excuse}！`);
      reporters.push(m.question);
    }
    if(list.length>=2){
      denier.unshift(`所谓「${recentDeedText(2)}」全无关联，潮湾市根本不存在什么涉案老鼠！坚持零赔付！`);
    }else if(list.length===1){
      denier.unshift(`针对近期「${DEED_META[list[0]].short}」，我司郑重声明世上绝无此鼠！`);
    }
    if(s.facts.homeMess){
      denier.push('请把角落那位举发霉地毯的房东先生请出去，那五十块绝不赔！');
    }
    if(!denier.length){
      denier.push('经我司权威认证，近期街头乱象纯属市民集体幻觉，坚持零赔付！');
    }
    if(!reporters.length){
      reporters.push('请问拒赔官，全城监控都拍到事故现场了，贵司真的不赔吗？');
    }
    reporters.push('等等…讲台后面是不是窜上来什么东西了？！');
    return {
      denier,
      reporters,
      hasLandlord:!!s.facts.homeMess,
      protesterName:s.facts.homeMess?'老宅房东':'倒霉车主',
      protesterLines:s.facts.homeMess
        ?['赔我五十块地毯清洗费！！','刚买完防鼠险就出事，你们拿滴管量地毯像话吗？！']
        :['赔我修车和医药费！！',`「${s.firstClaimDesc||'街头事故'}」都上热搜了还敢拒赔？！`],
      protesterRevealLine:s.facts.homeMess
        ?'就是它！！就是它拉在我家地毯上的！！赔我五十块！！'
        :`就是它！！「${s.firstClaimDesc||'街头大案'}」全是它干的！！赔钱！！`
    };
  }

  // 动态生成「只谈论本局真实发生过的事」的街坊八卦气泡
  function buildDynamicGossip(){
    const s=sync();
    const ghost=style()==='ghost';
    const lines=[];
    const deeds=s.highlights.length?s.highlights:Object.keys(s.facts);

    // 1. 先讲玩家真实干过的具体大事（严格不造假！）
    for(const k of deeds.slice(-3)){
      const m=DEED_META[k];
      if(!m)continue;
      if(s.revealed){
        lines.push(`真没想到「${m.short}」真是发布会那只 SHITTY MOUSE 干的！`);
      }else if(ghost){
        lines.push(`邪门了，「${m.short}」连个人影都没拍着，保险还赖说是${m.excuse}！`);
      }else{
        lines.push(`刚刷到糊图！「${m.short}」都闹上热搜了，潮湾保险还嘴硬说是${m.excuse}！`);
      }
    }

    // 2. 再按当前已真正解锁的世界阶段补充带真实相对方位的自然引导（严格检查前置事实，绝不超前剧透！）
    if(s.pressOpen&&!s.revealed){
      const dw=dirTo('press','中央站');
      lines.push(`快！往${dw}海湾中央站 12 米大屏下走，潮湾保险澄清发布会刚开场！`);
      lines.push(`${dw}大屏底下围满记者了，都在逼问「${recentDeedText(2)||'近期怪事'}」怎么赔！`);
    }else if(s.chapter===2){
      const dw=dirTo('commercial','东南边');
      lines.push(`听说${dw}骑楼街市影院和夜市那边人声鼎沸，满街都在刷老城糊图！`);
    }else if(s.facts.cbdAdBought&&!s.ch3AdFlipped){
      const dw=dirTo('board','东边');
      lines.push(`潮湾保险刚花八十万包下${dw}海湾中央站北侧 12 米大屏洗地，南湾酒店和环贸好热闹！`);
    }else if(s.facts.expertsHired&&!s.facts.dinoFossil&&!s.facts.modernArt){
      const dw=dirTo('civic-park','南边');
      lines.push(`听说潮湾保险请了权威专家去${dw}镜湖自然博物馆和雕塑广场开鉴定会辟谣！`);
    }else if(s.facts.groundLockdown&&!s.pressScheduled){
      const dw=dirTo('metro','旁边');
      lines.push(chapters.Chapter45MirrorMetro.groundRoute()?chapters.Chapter45MirrorMetro.groundHint:
        `地面路口全在查猫，大家正往${dw}地铁站入口钻呢！`);
    }else if(s.revealed&&!s.facts.shortSellPanic){
      const dwP=dirTo('industrial','南边'),dwF=dirTo('waterfront','东边');
      lines.push(`发布会那句 I AM SHITTY MOUSE 刷屏了！听说${dwP}南港冷库和${dwF}东埠鱼市都在提防它！`);
    }else if(s.revealed&&!s.protectedActive&&s.facts.shortSellPanic){
      const dw=dirTo('cape-park','南边');
      lines.push(`西装理赔员满街抓 SHITTY MOUSE，听说过桥去${dw}清岬岛湿地全是扛长焦的观鸟老头！`);
    }else if(s.protectedActive&&!s.martialActive){
      const dwL=dirTo('cape-strand','东南边'),dwS=dirTo('sail-city','东边');
      lines.push(`生态局把主角封成一级保护水鼠了！${dwL}青岬灯塔和${dwS}白帆美术馆都在热议！`);
    }else if(s.chapter>=11){
      const dwM=dirTo('marina','东南边'),dwA=dirTo('airport','东边'),dwP=dirTo('plant','东北角');
      lines.push(`完了！${dwM}帆影码头潮声号、${dwA}白帆机场 T1 和${dwP}白帆核电站全拉响最高警报了！`);
      lines.push(`保险总裁雇的坦克连自家大楼都敢轰，快看住${dwM}码头、${dwA}机场和${dwP}核电站红按钮！`);
    }
    return lines;
  }

  // 真实视野目击采样
  function crowdAttractPoint(){
    const s=sync();

    if((s.pressOpen&&!s.revealed)){
      const p=chapters.PressConference.site();
      if(p)return {x:p.x*T,y:(p.z+4.5)*T,radius:65*T,chance:0.42,watch:{x:p.x*T,y:p.z*T},kind:'press'};
    }
    if((s.chapter===3&&!s.ch3AdFlipped)){
      const b=TideBoard.site();
      if(b)return {x:b.watchX*T,y:b.watchZ*T,radius:48*T,chance:0.22,watch:{x:b.x*T,y:b.z*T},kind:'board'};
    }
    if((s.chapter===5&&!s.pressOpen&&Array.isArray(CITY3D.stations))){
      let best=null,bestD=42*T;
      for(const st of CITY3D.stationIndex.entries){
        if(!st.entrance||st._entryRuined)continue;
        const sx=(st.entrance.x+.5)*T,sy=(st.entrance.y+.5)*T;
        const d=Math.hypot(sx-rat.x,sy-rat.y);
        if(d<bestD){bestD=d;best={x:sx,y:sy,radius:42*T,chance:0.24,kind:'metro'};}
      }
      return best;
    }
    return null;
  }

  // 人物 AI 随真实剧情状态演化
  function guideNpc(n,dt){
    const s=sync();
    if(s.interrupted)return false;
    if(!n||n.dead||n.floor!==0||G.inBuilding||n.fromCrowd||n.meeting||n.prankVisitor||n.pressActor)return false;
    if(n.state!=='walk'||n.fear>0.35||n.alarm)return false;
    const now=G.t||0;

    // 1. 远方街坊刷手机八卦气泡：只讲玩家真实干过的事 + 已真实发酵的阶段！
    if((s.rumorChapter>=2&&(!n.bubble||n.bubble.life<=0)&&now>=s.gossipCooldown)){
      const dRat=Math.hypot(n.x-rat.x,n.y-rat.y);
      if(dRat>3.2*T&&dRat<18*T&&Math.random()<dt*0.22){
        const pool=buildDynamicGossip();
        if(pool.length){
          speak(n,pool[Math.floor(Math.random()*pool.length)],3.4);
          s.gossipCooldown=now+4.2;
        }
      }
    }

    // 2. 仅当玩家真在清岬湿地触发一级保护水鼠后，路人才会立正敬礼！
    if(s.protectedActive&&!G.inHole&&!rat.hidden){
      const dRat=Math.hypot(n.x-rat.x,n.y-rat.y);
      if(dRat<7.5*T&&(!n.storySaluteUntil||now>n.storySaluteUntil+14)){
        n.storySaluteUntil=now+3.2;
        n.vx=0;n.vy=0;
        n.ang=Math.atan2(rat.y-n.y,rat.x-n.x);
        speak(n,PROTECTED_LINES[Math.floor(Math.random()*PROTECTED_LINES.length)],3.0);
        return true;
      }
      if(n.storySaluteUntil&&now<n.storySaluteUntil){
        n.vx*=0.7;n.vy*=0.7;
        n.ang=Math.atan2(rat.y-n.y,rat.x-n.x);
        return true;
      }
    }

    // 3. 仅当玩家真在发布会高清亮相后，路人才会一眼认出 SHITTY MOUSE！
    if((s.revealed&&!s.protectedActive)&&!G.inHole&&!rat.hidden){
      const dRat=Math.hypot(n.x-rat.x,n.y-rat.y);
      if(dRat<8.5*T&&(!n.storyRecogAt||now-n.storyRecogAt>16)&&Math.random()<dt*0.9){
        n.storyRecogAt=now;
        n.flash=1;
        n.cameraman=true;
        speak(n,RECOGNIZE_LINES[Math.floor(Math.random()*RECOGNIZE_LINES.length)],2.8);
      }
    }

    // 4. 人群自然动线（发布会开放后：65格内直接汇入现场，更远处也有赶场记者顺着真实方位朝中央站跑去！）
    if((!n.storyDriftAt||now>n.storyDriftAt)&&!n.post){
      n.storyDriftAt=now+6+Math.random()*6;
      const spot=crowdAttractPoint();
      if(spot){
        const dSpot=Math.hypot(n.x-spot.x,n.y-spot.y);
        if(dSpot>5*T&&dSpot<spot.radius&&Math.random()<spot.chance){
          const a=Math.atan2(n.y-spot.y,n.x-spot.x)+(Math.random()-0.5)*0.9;
          const r=(2.5+Math.random()*4.2)*T;
          const tx=spot.x+Math.cos(a)*r,ty=spot.y+Math.sin(a)*r;
          n.post={x:tx,y:ty,ang:spot.watch?Math.atan2(spot.watch.y-ty,spot.watch.x-tx):a+Math.PI,
            type:spot.kind==='press'?'watch':'queue',clock:0,duration:spot.kind==='press'?14:7};
          n.path=[];n.pathT=0;
        }else if(spot.kind==='press'&&dSpot>=spot.radius&&dSpot<280*T&&Math.random()<0.18){
          // 远方街区的「赶场记者」：边朝海湾中央站真实方向迈步，边随口提醒发布会刚开场！
          const dir=Math.atan2(spot.y-n.y,spot.x-n.x);
          const stepD=14*T;
          n.cameraman=true;
          n.post={x:n.x+Math.cos(dir)*stepD,y:n.y+Math.sin(dir)*stepD,ang:dir,type:'queue',clock:0,duration:6};
          n.path=[];n.pathT=0;
          if(((!n.bubble||n.bubble.life<=0)&&now>=s.gossipCooldown)&&Math.hypot(n.x-rat.x,n.y-rat.y)<16*T){
            speak(n,`快！往${dirTo('press','中央站')}中央站大屏下赶，澄清发布会刚开场！`,3.2);
            s.gossipCooldown=now+5.0;
          }
        }
      }
    }

    // 5. 仅当真正进入全城最高戒严后，市民才惊慌喊出三大禁地
    if((s.chapter>=11&&(!n.storyPanicAt||now>n.storyPanicAt))){
      const dRat=Math.hypot(n.x-rat.x,n.y-rat.y);
      if(dRat<16*T&&Math.random()<dt*0.18){
        n.storyPanicAt=now+12;
        const lines=[
          '快封锁帆影码头！别让它上潮声号客轮！',
          '白帆机场 T1 全面戒严！快藏好驾驶舱四张笔记！',
          '白帆岛东北角核电站谁去看住啊！别让它踩红按钮！'
        ];
        speak(n,lines[Math.floor(Math.random()*lines.length)],3.2);
      }
    }
    return false;
  }
  return {pressDialogues, guideNpc};
}
