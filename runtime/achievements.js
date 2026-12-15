// Stable IDs are the only part saved. Lifetime milestones can be reconstructed from an
// older casebook. The two halves of a paired achievement must come from the same run.
function createAchievements(quests,challenges){
  const list=[],byId=new Map();
  function add(group,id,name,hint,goal=1,read=null){
    const item={group,id,name,hint,goal,read};
    list.push(item);byId.set(id,item);
    return item;
  }
  const task=(...args)=>add('短任务',...args);
  const collection=(id,name,hint,match)=>{
    const ids=quests.filter(match).map(q=>q[0]);
    task(id,name,hint,ids.length,b=>ids.filter(k=>b.known.includes(k)).length);
  };
  task('first','开张大吉','完成首个短任务',1,b=>b.tasks);
  task('ten','盖章上瘾','累计完成 10 个短任务',10,b=>b.tasks);
  task('variety','花样百出','完成 12 种不同的短任务',12,b=>b.known.length);
  task('sprint','一气呵成','一局完成 5 种不同的短任务',5,(_,r)=>r?.taskIds.size||0);
  collection('belly','铁胃','集齐「肚子」类短任务',q=>q[1]==='肚子');
  collection('cats','逗猫高手','集齐「家猫」类短任务',q=>q[1]==='家猫');
  collection('hard','专挑难的','集齐所有奖励 3 印章的短任务',q=>q[5]===3);
  task('catalog','全能惯犯','完成全部短任务',quests.length,b=>b.known.length);

  // Short titles and the two checklist labels come from the playable catalog.
  const pairs={
    old:['钻洞能手','slip','溜之乎也'],
    mall:['逐层扫荡','citysearch','空柜大盗'],
    rail:['甩掉尾巴','citytrip','逃票搭档'],
    site:['拆迁队长','machines','连拆带搬'],
    airport:['行李失控','seat','轻装登机'],
    crash:['天降大祸','checkin','单程票'],
    plant:['全城停摆','combo','一城一单']
  };
  const names=new Map(challenges.map(([id,title])=>[id,title.split(' · ').at(-1)]));
  for(const [id,name] of names){
    add('地区挑战','district.'+id,pairs[id]?.[0]||name,'完成「'+name+'」',1,b=>Number(b.districts.includes(id)));
  }
  add('地区挑战','districts','潮湾熟客','完成全部地区挑战',challenges.length,b=>b.districts.length);
  for(const [district,[,quest,title]] of Object.entries(pairs)){
    const q=quests.find(row=>row[0]===quest);
    if(!names.has(district)||!q)continue;
    const link=add('同局联动','link.'+district,title,q[2]+' ＋ '+names.get(district),2,(_,r)=>
      Number(!!r?.taskIds.has(quest))+Number(!!r?.done.has(district)));
    link.pair={quest,district,taskName:q[2],challengeName:names.get(district)};
  }
  add('同局联动','tour','赶场能手','一局完成 3 项地区挑战',3,(_,r)=>r?.done.size||0);

  // Skill unlocks are driven by their original gameplay events.
  const milestones=list.slice();
  const skill=(...args)=>add('拿手好戏',...args);
  skill('triple','一坨三单','一坨产生三笔定损',3,(_,r)=>r?.longestDrop||0);
  skill('spice','怪味大师','一局拉出两种混合口味',2,(_,r)=>r?.mix.size||0);
  skill('ghost','藏身专家','一局让追兵搜索落空 3 次',3,(_,r)=>r?.losses||0);
  skill('reserve','留了一口','金丝熊用颊囊补给逃生');
  skill('ram','重货快递','卡皮巴拉用重物撞坏设施');
  skill('brush','全身而退','一局挣脱 3 次',3,(_,r)=>r?G.pursuit?.escapes||0:0);
  skill('max','全城围捕','达到六级追击',6,(_,r)=>r?G.pursuit?.level||0:0);
  skill('menu','换换口味','一局吃到咸鱼、咖啡豆和糯米团',3,(_,r)=>r?.tastes.size||0);

  // A partial collection of breeds or lines survives a restart. Every other
  // condition is tied to one event, one source, or one building in this case.
  const anecdote=(id,name,hint,goal=1,read=(_,r)=>r?.anecdotes?.[id]||0)=>
    add('奇闻轶事',id,name,hint,goal,read);
  anecdote('alibi','不是我','大事故后 5 秒内钻进鼠洞');
  anecdote('recursive','禁止套娃','保洁员在自己正清理的污迹上滑倒');
  anecdote('late','让子弹飞一会儿','一坨落地 15 秒后仍能引发事故');
  anecdote('parcel','物流奇迹','让装着猫的纸箱跨越两个房间');
  anecdote('civil','文明乘车','每条线车厢里各留一坨，可跨局',CITY3D.railways.length,b=>b.lines?.length||0);
  anecdote('review','五星好评','同一地标酒店弄脏床、沙发和马桶',3);
  anecdote('salary','带薪拉屎','一局在同一办公楼定损 10 万元');
  anecdote('equal','一视同仁','让每个品种的猫都滑倒过，可跨局',Object.keys(CATS).length,b=>b.breeds?.length||0);
  anecdote('whale','金融巨鳄','单独一坨的累计定损超过 100 万元');
  anecdote('calm','情绪稳定','卡皮巴拉在大事故旁 6 秒内进食');
  anecdote('witness','目击证鼠','近看自己引发的大事故，余波后再看 4 秒');
  milestones.push(byId.get('civil'),byId.get('equal'));
  anecdote('winter','保险业寒冬','让理赔员本人也需要理赔');

  function unlock(b,id){
    if(!byId.has(id)||b.unlocked.includes(id))return false;
    b.unlocked.push(id);
    return true;
  }
  function collect(b,run){
    const added=[];
    for(const item of milestones){
      if(!b.unlocked.includes(item.id)&&item.read(b,run)>=item.goal&&unlock(b,item.id))added.push(item.id);
    }
    return added;
  }
  function rows(b,run,offers){
    return list.map(({group,id,name,hint,goal,read,pair})=>{
      const unlocked=b.unlocked.includes(id);
      const row={group,id,name,hint,goal,unlocked,fresh:!!run?.newBadges.includes(id),
        value:unlocked?goal:Math.min(goal,read?.(b,run)||0)};
      if(pair){
        const taskDone=unlocked||!!run?.taskIds.has(pair.quest);
        const challengeDone=unlocked||!!run?.done.has(pair.district);
        row.pair={taskName:pair.taskName,challengeName:pair.challengeName,taskDone,challengeDone,
          canAccept:!taskDone&&offers.has(pair.quest),active:!!run&&!taskDone&&G.quest?.id===pair.quest};
      }
      return row;
    });
  }
  return {byId,collect,unlock,rows};
}
