/* 潮湾快讯。只接收模拟层已经发生的事，不从播报反推物损。 */
function bulletinDesk({headlines,onSite,updates},{district,channel,captured,now}){
  const bags=new Map(), last=new Map();
  function headline(topic){
    const lines=headlines[topic];
    if(lines.length===1)return lines[0];
    let bag=bags.get(topic);
    if (!bag?.length){
      bag=lines.filter(line=>line!==last.get(topic));
      bags.set(topic,bag);
    }
    const line=bag.splice(Math.floor(Math.random()*bag.length),1)[0];
    last.set(topic,line);
    return line;
  }
  function place(x,y,floor){
    if (G.inBuilding) return (G.inBuilding.building?.name || "室内")+' '+(G.inBuilding.level+1)+'层';
    if (floor===1) return '阁楼';
    return district(x/TILE,y/TILE);
  }

  // 只有大型破坏才会打断日常荒诞新闻、触发实时突发播报。
  const MAJOR_CLAIM_TOPICS=new Set(['building','stationCollapse','rail','train','carCrashes']);
  const MAJOR_BROKEN_KINDS=new Set([
    'building','stationCollapse','stationEntryCollapse','ferry','aircraft','tower',
    'jetbridge','hangarRoof','viaductSpan','viaductPier','crane','towerCrane','buildTowerCrane',
    'miniCrane','buildMiniCrane','yacht','barge','fishing','excavator','pumpTruck','reachStacker',
    'concreteMixer','wheelLoader','dumpTruck','roadRoller','forklift','transformer','server',
    'escalator','carousel','conveyor','stationPier','stationColumn','stationCanopy',
    'platformKiosk','beacon','tug','tractor','beltLoader','boxcar','railCar'
  ]);
  const MAJOR_SPECIAL_TOPICS=new Set([
    'tankDeploy','tankFire','profit','influence','snack',
    'zeroDaysReset','geigerPanic','craneSwing','typhoonWave',
    'saltAvalanche','cryoFreeze','magnetLift','liveHijack'
  ]);

  const pending=new Map(), aired=new Map();
  let next=0,fires=0,series=null;
  const duration=9.5;
  function reset(){
    G.news.length=0;
    channel.reset();
    pending.clear();aired.clear();bags.clear();last.clear();
    next=0; fires=0; series=null;
  }
  function banner(text,sub,kind,color){
    const item={t:G.t,born:now(),text,sub,kind,color};
    G.news.push(item);
    if(G.news.length>3)G.news.shift();
    return item;
  }
  function current(){
    const item=G.news.at(-1);
    if(item&&G.t-item.t<duration)return item;
  }
  function snapshot(){
    const item=current();
    return item?[item.text,item.sub,item.kind,item.topic||'',G.t-item.t,
      !!(item.follow&&(!item.canFollow||item.canFollow()))]:null;
  }
  function follow(){
    const item=current();
    if(item?.follow&&(!item.canFollow||item.canFollow()))item.follow(item);
  }
  // 同类短时间内合并，留出一秒收齐连锁事故。积压的过时消息直接丢弃。
  function queue(topic, priority, fields={}){
    if (G.t-(aired.get(topic)??-100)<(topic==='boom'?14:21)) return;
    let job=pending.get(topic);
    if (!job || G.t-job.at>16){
      job={topic,priority,at:G.t,count:0,amount:0,where:fields.where,object:fields.object};
      pending.set(topic,job);
    }
    job.priority=Math.max(priority,job.priority);
    job.count++;
    job.amount+=fields.amount||0;
    if (fields.where!==job.where) job.where='潮湾市';
    if (fields.object!==job.object) job.object=null;
    if(onSite.has(topic)||fields.spot){
      const spot=fields.spot||place(rat.x,rat.y,G.floor);
      job.spot=job.spot&&job.spot!==spot?'潮湾市':spot;
    }
    return job;
  }
  function claim(key,kind,amount,label,at){
    const topic=key==='broken' && kind==='building'?'building':
      (kind==='stationCollapse'||kind==='stationEntryCollapse')?'stationCollapse':key;
    const majorBroken=topic==='broken' && ((amount||0)>=20000 || MAJOR_BROKEN_KINDS.has(kind));
    if (!MAJOR_CLAIM_TOPICS.has(topic) && !majorBroken) return;
    if (!headlines[topic]) return;
    const priority=topic==='building'||topic==='stationCollapse'||topic==='rail'||topic==='train'?5:4;
    let spot=null;
    if(at&&Number.isFinite(at.x+at.z)){
      // Trains and street traffic keep moving while the player is indoors.
      const outside=at.scope==='street'||at.scope==='metro'||kind==='train'||
        ['rail','train','carCrashes'].includes(key);
      spot=outside?district(at.x,at.z):place(at.x*TILE,at.z*TILE,G.floor);
    }
    queue(topic,priority,{amount,spot,object:key==='broken'||key==='carCrashes'?label:null});
  }
  function special(topic,at){
    if(!MAJOR_SPECIAL_TOPICS.has(topic)||!headlines[topic])return;
    const priority=topic==='snack'||topic==='influence'||topic==='tankDeploy'||topic==='tankFire'?5:4;
    queue(topic,priority,at?{spot:place(at.x,at.y,at.floor)}:{});
  }
  // Only a confirmed three-person incident gets a four-part retrospective.
  // Store the source title alone so a bulletin never retains a live actor.
  function serial(title,where){
    if(!series)series={title,where:where||'老城区',index:0};
  }
  function issuePart(){
    const i=series.index++,text=(i===0?series.where:'')+updates[i];
    const sub='连续报道 '+(i+1)+' / '+updates.length+'  ·  '+series.title;
    banner(text,sub,'chaos','#ffb060').topic='serial';
    channel.broadcast('serial',text,sub,series.where,series.index===updates.length);
    G.pursuit.incidents.push({time:Math.floor(G.livedTime),text,sub});
    next=G.t+4.5;
  }
  function blast(x,y,floor,out,lightning){
    if (lightning && !(out.cars>0 || (out.objs||0)+(out.walls||0)>=2)) return;
    const job=queue(lightning?'lightning':'boom',5,{where:place(x,y,floor)});
    if (!job) return;
    job.cars=(job.cars||0)+out.cars;
    job.damage=(job.damage||0)+out.objs+out.walls;
    job.people=(job.people||0)+out.npcs+out.owners;
    job.cats=(job.cats||0)+out.cats;
  }
  function publish(job){
    const {topic,count,amount,where,object}=job;
    let kind='boom', color='#ffb060', detail=[];
    if (topic==='chaos' || topic==='fire' || topic==='tankDeploy' || topic==='tankFire'){
      kind='chaos'; color='#ff7a5a';
    }
    if (topic==='boom' || topic==='lightning'){
      if (count>1) detail.push(count+(topic==='boom'?'次爆炸':'次雷击'));
      if (job.cars) detail.push('车辆受冲击 '+job.cars+' 车次');
      if (job.damage) detail.push('物损 '+job.damage+' 处');
      if (job.people) detail.push(job.people+' 人受波及');
      if (job.cats) detail.push(job.cats+' 只猫受波及');
    } else if (amount){
      if (object) detail.push(object);
      if (count>1) detail.push('合并 '+count+' 笔');
      detail.push('定损 ¥'+amount.toLocaleString('zh-CN'));
    } else if (topic==='fire') detail.push('发现 '+job.total+' 处火点');
    const line=headline(topic==='boom' && count>1?'chain':topic);
    const item=banner((where?where+' · ':'')+line,detail.join('，'),kind,color);
    item.topic=topic;
    channel.broadcast(topic,line,item.sub,where||job.spot);
    aired.set(topic,G.t);
    next=G.t+6;
  }
  function breaking(headline, sub='', opts={}){
    if(!headline)return null;
    const topic=opts.topic || 'breaking';
    const kind=opts.kind || (topic==='tankDeploy' || topic==='tankFire' ? 'chaos' : 'boom');
    const color=opts.color || (kind==='chaos' ? '#ff7a5a' : '#ffb060');
    const prev=G.news.at(-1);
    const keepFollow=!opts.follow && prev?.follow && G.t-prev.t<.25;
    const detail=keepFollow ? (sub ? sub+' · 点按切换跟随' : '点按新闻横幅切换跟随视角') : (sub || '');
    const item=banner(headline,detail,kind,color);
    item.topic=topic;
    if (opts.follow){ item.follow=opts.follow; if (opts.canFollow) item.canFollow=opts.canFollow; }
    else if (keepFollow){ item.follow=prev.follow; if (prev.canFollow) item.canFollow=prev.canFollow; }
    channel.broadcast(topic,headline,detail,opts.where||'');
    aired.set(topic,G.t);
    next=Math.max(next,G.t+4.5);
    return item;
  }
  function update(){
    if (!G.pursuit || G.over) return;
    if (G.fires.length>=6 && fires<6){
      const job=queue('fire',4);
      if (job) job.total=G.fires.length;
    }
    fires=G.fires.length;
    // 频道按模拟时间推进。横幅沿用墙钟寿命，低帧率和长暂停后首帧清理。
    if(G.news.length){
      const cutoff=now()-duration*1000;
      while(G.news.length&&(G.news[0].born<=cutoff||G.t-G.news[0].t>=duration))G.news.shift();
    }
    if (G.t<next) return;
    if(series&&series.index<updates.length){
      if(!captured()&&G.t-(G.killfeed?.at(-1)?.t??-100)>=3.6)issuePart();
      return;
    }
    let best;
    for (const [key,job] of pending){
      const age=G.t-job.at;
      if (age>16){ pending.delete(key); continue; }
      if (age<1) continue;
      if (!best || job.priority>best.priority) best=job;
    }
    if (best){ pending.delete(best.topic); publish(best); }
  }
  return {reset,snapshot,follow,banner,claim,blast,special,serial,breaking,alert:()=>queue('chaos',3),update};
}
