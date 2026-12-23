function shortAssignments(quests,services){
  const byId=new Map(quests.map(row=>[row[0],row]));
  let recent=[],stamps=0,log=[],shown=0,hidden=false,started=false,guide=[];
  function start(origin){
    started=true;
    const intro=origin==='airport'?'checkin':'taste';
    // 老城开局前 3 步顺滑引导：客厅起手 -> 出门马路让车打滑 -> 探索街区/商场设施
    guide=origin==='airport'?[]:['carslip','cityact'];
    choose(!services.known(intro)?intro:null);
  }
  function choose(id){
    const a=services.area();
    let pickId=id;
    if(!pickId && guide.length){
      while(guide.length){
        const nextId=guide.shift();
        if(nextId!==G.quest?.id && byId.has(nextId)){pickId=nextId;break;}
      }
    }
    let pool=quests.filter(r=>a[r[4]]&&r[0]!==G.quest?.id&&r[0]!=='taste');
    const available=pool.filter(r=>!recent.includes(r[0]));
    if(available.length)pool=available;
    const local=pool.filter(r=>['metro','air','checkin','attic','site','shops','loose'].includes(r[4]));
    if(local.length&&Math.random()<.68)pool=local;
    const fresh=pool.filter(r=>!services.known(r[0]));
    if(fresh.length)pool=fresh;
    const row=byId.get(pickId)||pick(pool);
    G.quest={id:row[0],stage:0,progress:0,done:false};
    recent.push(row[0]);if(recent.length>7)recent.shift();
    G.questHold=0;shown=G.t+6;
  }
  function tick(event,n=1){
    const q=G.quest;
    if(!started||!q||q.done||!G.running||G.over||services.paused()||!services.playing()||n<=0)return;
    const row=byId.get(q.id),stages=row[3],[key,need]=stages[q.stage];
    if(key!==event)return;
    q.progress=Math.min(need,q.progress+n);
    shown=G.t+4;
    if(q.progress<need)return;
    if(q.stage+1<stages.length){q.stage++;q.progress=0;return;}
    q.done=true;G.questHold=3;G.questsDone++;stamps+=row[5];
    log.unshift([row[2],row[5],Math.floor(G.livedTime)]);
    services.stamp(row[0],row[5]);
    services.reward();
  }
  function update(dt){
    if(!started||G.over||!G.running||!G.quest?.done)return;
    G.questHold=Math.max(0,G.questHold-dt);
    if(!G.questHold)choose();
  }
  function offers(){
    if(!started||!services.paused()||G.over)return new Set();
    const a=services.area();
    return new Set(quests.filter(q=>q[0]!==G.quest?.id&&a[q[4]]).map(q=>q[0]));
  }
  function accept(id){
    if(offers().has(id)){guide=[];choose(id);}
  }
  function command(op){
    if(!started||!services.paused()||G.over)return;
    if(op==='swap'){guide=[];choose();}
    if(op==='hide'){hidden=!hidden;shown=G.t+6;services.saveQuiet(hidden);}
  }
  function card(full=false){
    const q=G.quest;
    if(!q||!started||!full&&(hidden||G.t>=shown))return null;
    const [,group,name,steps,,reward]=byId.get(q.id),[,need,text]=steps[q.stage];
    return {group,name,text,need,reward,step:q.stage+1,steps:steps.length,
      progress:q.progress,done:q.done,hidden};
  }
  function reset(){
    recent=[];guide=[];
    started=false;hidden=services.quiet();
    G.quest=null;G.questsDone=stamps=shown=0;log=[];
  }
  return {start,reset,tick,update,command,card,offers,accept,quiet:()=>hidden,summary:()=>({stamps,log,task:card(true),count:G.questsDone||0})};
}
