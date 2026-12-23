'use strict';
function storyEndings({loadArchive,saveArchive,recentDeedText,style,sync}){
  const {CHAPTERS}=StoryScript;
  // 结局评语严格按本局真实事实账本（facts）动态回收伏笔，绝不写玩家没做过的事！
  function resolveEnding(deathCause){
    const s=sync();
    const arc=loadArchive();
    const ghost=style()==='ghost';
    const speedrun=(deathCause==='shipwreck'||deathCause==='airCrash'||deathCause==='nuclear')&&!s.revealed&&s.highlights.length<2;
    const who=s.revealed?'SHITTY MOUSE':(ghost?'潮湾神秘幽灵':'这只不明老鼠');
    const firstDeed=s.facts.homeMess?'最初那笔 ¥50 老宅地毯清洗费':`最初那笔「${s.firstClaimDesc||'街头事故'}」理赔单`;
    const recap=recentDeedText(2);
    let verdict=null;

    if(deathCause==='shipwreck'){
      const id=speedrun?'speedrun':'shipwreck';
      if(!arc.endings.includes('shipwreck'))arc.endings.push('shipwreck');
      if(speedrun&&!arc.endings.includes('speedrun'))arc.endings.push('speedrun');
      saveArchive();
      verdict=speedrun?{
        id,badge:'隐藏结局 · 越级速通',title:'还没来得及上热搜，船先沉了',
        note:'全城还以为今天只是个平凡的午后，潮湾保险还没来得及开澄清发布会，潮声号就已悄然侧翻。史学家称这为「史上最没有耐心的天灾」。'
      }:{
        id:'shipwreck',badge:'真结局 A · 海神鼠王',title:'海神鼠王',
        note:ghost
          ?`从「${recap||'街头奇案'}」一路演变成潮声号神秘侧翻，船员坚称货箱自己倒了、舵自己转了；潮湾保险将其定性为「海神个人情绪」，宣布全船零赔付。`
          :`海事与保险发布三百页白皮书，盛赞 ${who} 从「${recap||'全城大闹'}」一路完成跨海沉船金融闭环；监控原片显示，它只是想撞翻水果箱顺脚踩偏了船舵。`
      };
    }else if(deathCause==='airCrash'){
      const id=speedrun?'speedrun':'airCrash';
      if(!arc.endings.includes('airCrash'))arc.endings.push('airCrash');
      if(speedrun&&!arc.endings.includes('speedrun'))arc.endings.push('speedrun');
      saveArchive();
      verdict=speedrun?{
        id,badge:'隐藏结局 · 越级速通',title:'专家还没起好外号，飞机先上天了',
        note:'潮湾保险的零赔付纯金印章还擦得锃亮，白帆机场的客机便已被一只连热搜都没上的小鼠开向了云霄。'
      }:{
        id:'airCrash',badge:'真结局 B · 蓝天鼠长',title:'蓝天鼠长',
        note:ghost
          ?'无人驾驶的客机冲出跑道震惊全城；潮湾保险精算师含泪发表终审意见：因无法提供鼠类有效民航驾驶执照复印件，本次航空意外依法零赔付。'
          :`专家曾耗资千万研判 ${who} 在「${recap||'连环大案'}」后驾机飞往避税天堂的航线；黑匣子打捞后全城沉默十分钟——里面只有四声愉快的吱吱叫，和一块奶酪滚下操纵杆的声音。`
      };
    }else if(deathCause==='nuclear'){
      const id=speedrun?'speedrun':'nuclear';
      if(!arc.endings.includes('nuclear'))arc.endings.push('nuclear');
      if(speedrun&&!arc.endings.includes('speedrun'))arc.endings.push('speedrun');
      saveArchive();
      verdict=speedrun?{
        id,badge:'隐藏结局 · 越级速通',title:'还没来得及开新闻发布会，城就没了',
        note:'潮湾市甚至还没来得及搞清楚这只老鼠从哪来，白帆岛便亮起冲天火光。法务部最后一句留言：城市已消失，永久零赔付达成。'
      }:{
        id:'nuclear',badge:'真结局 C · 终极闭环',title:s.facts.homeMess?'五十块批准了':'理赔单终于批了',
        note:`警报拉响后 3 秒，潮湾保险法务部高兴宣布「只要整座城市物理消失即可合法零赔付」。然而在全城多米诺塌成废墟前 0.3 秒，失灵的审单 AI 竟手抖审批通过了${firstDeed}——短信刚亮起，整座城连同纯金印章便一同化为齑粉。`
      };
    }else{
      const ch=CHAPTERS[Math.max(0,Math.min(CHAPTERS.length-1,s.chapter-1))];
      verdict={
        id:'midrun',
        badge:`第 ${s.chapter} / ${CHAPTERS.length} 章 · ${s.revealed?'SHITTY MOUSE':(ghost?'潮湾幽灵':'糊图谜团')}`,
        title:ch.title,
        note:s.revealed
          ?`你在澄清发布会上留下了那句经典的「I AM SHITTY MOUSE.」。虽中途落网，全城仍在追问「${recap||'发布会现场'}」以及${firstDeed}到底赔不赔。`
          :recap
            ?`你的故事止步于此，全城仍在疯传「${recap}」却始终没拍清你的正脸。潮湾保险松了一口气，再次驳回了${firstDeed}。`
            :'客厅电视仍在循环播放《连续七年零鼠患》，潮湾保险的零赔付纯金印章今天又保住了。'
      };
    }

    const coreCount=['shipwreck','airCrash','nuclear'].filter(k=>arc.endings.includes(k)).length;
    s.ending={...verdict,chapter:s.chapter,total:CHAPTERS.length,style:style(),
      revealed:s.revealed,endingsCount:coreCount,endingsTotal:3,
      hasSpeedrun:arc.endings.includes('speedrun'),timeline:s.timeline.slice(-6)};
    return s.ending;
  }
  return {resolveEnding};
}
