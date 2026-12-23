// 班次按潮湾市时间决定，接水、打字、发言等动作按实际模拟秒推进。
// 名册随楼层的 NPC 数组休眠，不保存会被卸载的室内模型或碰撞体。
const OFFICE3=(()=>{
  'use strict';
  const rosters=new WeakMap();
  const guard=['guard','值班保安','这层我已经巡过了。'];
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
  const point=(x,y,ang=Math.PI/2)=>({x:x*TILE,y:y*TILE,ang});
  const cell=q=>point(q.x+.5,q.y+.5);
  const onBreak=m=>(m>=615 && m<655)||(m>=900 && m<945);
  function stock(plan,b,places,role,dress){
    const {type}=plan.work,level=plan.level;
    const team={members:[],minute:-1,time:0};
    rosters.set(G.npcs,team);
    const lift=plan.elevator?.approach||plan.spawn;
    const door={x:lift.x,y:lift.y,ang:-Math.PI/2};
    const objects=plan.objs,device=plan.workDevice;
    const counter=point(plan.x0+device.x+.5,plan.y0+device.y+.5);
    const used=[];
    // 只选已有碰撞检查且与出口连通的落脚点。面朝目标，留出设备正面。
    function station(kind,index=0){
      const obj=objects.filter(o=>o.kind===kind && !o.broken && !o._hidden && !o.destroyed)[index];
      const aim=obj?point(obj.x+obj.w/2,obj.y+obj.h/2):door;
      const score=p=>distance(p,aim)+(distance(p,counter)<1.7*TILE?3*TILE:0)+
        (used.some(s=>distance(p,s)<.95*TILE)?100*TILE:0);
      const options=places.map(cell).sort((a,b)=>score(a)-score(b));
      const p=options[0]||cell(MAP[0].free[0]);
      p.ang=angle(p,aim);p.ref=obj||null;used.push(p);
      return p;
    }
    function add(job,title,home,seat,identity=level+':'+job){
      const seed=npcHash32(b.id+':office:'+identity);
      const q={x:home.x/TILE-.5,y:home.y/TILE-.5};
      const n=spawnNPC(title[0],q.x,q.y,{seed});
      n.cityHome=q;n.floorRole=title;n.kindName=title[1];
      dress(n,job==='guest'?'desks':type,job!=='clerk1');
      n.post={office:true,job,home,door,seat,ref:home.ref||null,clock:0,task:null};
      team.members.push(n);
      return n;
    }
    const chairs=objects.filter(o=>o.desk!=null && !o.broken && !o._hidden && !o.destroyed);
    function seated(job,title,o,identity){
      const seat={...point(o.seatX,o.seatZ),seed:o.seed,desk:o.desk,obj:o,wreckKey:o.wreckKey};
      const home=point(o.seatX,o.seatZ-.97);
      used.push(home);
      return add(job,title,home,seat,identity);
    }
    if(type==='desks'){
      // 每组六层中，第一层办公区轮到去同组茶水间时，两端共用姓名与外观种子。
      const pantry=b.floors[level+3]?.work?.type==='pantry';
      chairs.forEach((o,i)=>{
        const n=seated('clerk'+i,role,o);
        n.post.breakRoom=pantry && i===0 && chairs.length>1;
      });
      if(!chairs.length)add('admin',role,station('workstation'));
    }else if(type==='meeting'){
      const host=add('lead',role,station('whiteboard'));
      host.post.board=host.post.home.ang;
      chairs.forEach((o,i)=>seated('attendee'+i,['commuter','参会职员','这页的数字还得再核一遍。'],o));
      const table=objects.find(o=>o.kind==='meeting');
      host.post.audience=table?angle(host.post.home,point(table.x+table.w/2,table.y-.19)):host.post.board;
    }else if(type==='pantry'){
      const bar=point(counter.x/TILE,counter.y/TILE-1.12);
      const table=station('table');
      const a=add('coffee',role,table);
      const c=add('guest',['commuter','同事','喝完这杯就回工位。'],station('fridge'),null,(level-3)+':clerk0');
      for(const n of [a,c]){
        n.look.officeCup=true;
        n.post.bar=bar;
      }
    }else if(type==='lobby'){
      const reception=station('reception'),visitor=station('reception');
      reception.ang=angle(reception,visitor);visitor.ang=angle(visitor,reception);
      add('reception',role,reception);
      add('delivery',['courier','快递员','有份文件要签收。'],visitor);
    }else if(type==='archive'){
      add('archive',role,station('files'));
      if(chairs[0])seated('clerk1',['staff','录入员','正在核对借阅记录。'],chairs[0]);
    }else if(type==='data'||type==='mechanical'){
      add('engineer',role,station(type==='data'?'server':'rack')).post.second=station(type==='data'?'server':'tank',type==='data'?1:0);
    }
    const patrol=add('patrol',type==='roof'?role:guard,station('bench'));
    patrol.post.second=station('planter');
    patrol.post.roundTheClock=type==='roof'||type==='lobby';
  }

  function schedule(p,m){
    const night=m<480||m>=1110,lunch=m>=720&&m<780;
    switch(p.job){
      case 'patrol':return night?'rounds':p.roundTheClock?(lunch?'report':'watch'):null;
      case 'engineer':return night?'standby':lunch?'report':m<720?'inspect':'service';
      case 'reception':return night?null:lunch?'report':m>=1050?'close':'welcome';
      case 'delivery':return (m>=540&&m<605)||(m>=855&&m<925)?'deliver':null;
      case 'lead':return night?null:lunch?'rest':m<540?'prepare':m<705?'briefing':
        m>=810&&m<1035?'review':'prepare';
      case 'attendee0':case 'attendee1':
        return m>=540&&m<705?'briefing':m>=810&&m<1035?'review':null;
      case 'guest':return onBreak(m)?'coffee':null;
      case 'coffee':return night?null:lunch?'lunch':m>=1050?'clean':'coffee';
      case 'archive':case 'admin':return night?null:lunch?'rest':m<720?'file':'check';
      default:{
        const early=p.job==='clerk0';
        if(p.job==='clerk2' && m>=735 && m<805)return 'rest';
        if(night || p.breakRoom && onBreak(m) || !early && (m<510||m>=1080))return null;
        if(m>=(early?715:735) && m<(early?765:785))return early?'rest':null;
        return m<540?'mail':m<720?'type':m<1020?'edit':'wrap';
      }
    }
  }
  const replies={rest:'午休呢，等会儿再聊吧。',lunch:'午饭后我习惯喝一杯。',prepare:'把今天的会议资料整理一下。',
    briefing:'先过一下今天的进度。',review:'大家对方案还有什么意见？',clean:'下班前清一下咖啡机。',
    rounds:'夜班巡查，请别在这儿逗留。',close:'今天的访客登记快结束了。',report:'我得先把值班记录传回去。',
    wrap:'保存好文件就下班。',standby:'夜间值守，有异常我会收到通知。'};
  function target(n,p){
    const j=n.post;
    j.x=p.x;j.y=p.y;j.ang=p.ang;j.ref=p.ref||null;
    j.hold=0;j.docked=j.type==='sit' && distance(n,j.seat)<8;
    n.activity=null;n.activityPhase=0;
    n.restT=0;n.path=[];n.pathT=0;
  }
  function refBroken(o){
    if(!o)return false;
    if(o.broken || o._hidden || o.destroyed)return true;
    return !!(o.wreckKey && typeof CITYDAMAGE!=='undefined' && CITYDAMAGE.destroyed?.(o.wreckKey));
  }
  function seatBroken(s){
    if(!s)return true;
    if(s.obj && (s.obj.broken || s.obj._hidden || s.obj.destroyed))return true;
    if(s.wreckKey && typeof CITYDAMAGE!=='undefined' && CITYDAMAGE.destroyed?.(s.wreckKey))return true;
    const objects=CITYGAME.current()?.plan?.objs;
    if(!objects)return false;
    let found=false;
    for(const o of objects){
      if(s.seed!=null && o.seed===s.seed){
        found=true;
        if(o.broken || o._hidden || o.destroyed)return true;
      }
      if(s.desk!=null && o.seed===s.desk && (o.broken || o._hidden || o.destroyed))return true;
    }
    return s.seed!=null && !found;
  }
  function start(n,task,enter){
    const j=n.post;
    if(j.seat && seatBroken(j.seat))j.seat=null;
    j.task=task;j.reply=replies[task];j.gone=false;
    j.undock=!enter && task==='leave' && j.seat && distance(n,j.seat)<8;
    j.returning=false;
    j.type=j.seat && task!=='leave'?'sit':'work';
    j.clock=(n.seed%79)/13;
    j.stage='table';n.cup=false;
    const coffee=task==='coffee'||task==='lunch';
    if(coffee && !G.npcs.some(o=>o!==n && o.post?.stage==='fill')){
      if(j.job==='coffee' && onBreak(Math.floor(DAY3.hour*60)))n.cup=true;
      else j.stage='fill';
    }
    target(n,task==='leave'?j.door:j.stage==='fill'||task==='clean'?j.bar:
      task==='service'?j.second:j.home);
    if(j.job==='lead')j.ang=task==='prepare'?j.board:j.audience;
    if(enter){
      const at=j.type==='sit'?j.seat:j;
      n.seatMix=j.type==='sit'?1:0;j.docked=!!n.seatMix;
      n.x=at.x;n.y=at.y;n.ang=j.ang;n.vx=n.vy=0;
    }
  }
  function sync(dt,enter=false){
    const team=rosters.get(G.npcs);
    if(!team)return;
    team.time+=dt;
    const m=Math.floor(DAY3.hour*60+1e-7);
    for(const n of team.members){
      const j=n.post,index=G.npcs.indexOf(n);
      if(!enter && team.minute===m && !j.gone && !j.recheck)continue;
      if(n.state!=='walk'||n.dead||n.launched||n.burning){j.recheck=true;continue;}
      j.recheck=false;
      const task=schedule(j,m);
      if(!task){
        if(index<0)continue;
        if(enter||j.gone){G.npcs.splice(index,1);j.task=null;j.gone=false;}
        else if(j.task!=='leave')start(n,'leave',false);
        continue;
      }
      if(index<0){
        G.npcs.push(n);
        n.x=j.door.x;n.y=j.door.y;n.seatMix=0;n.vx=n.vy=0;
      }
      if(j.task!==task || j.gone)start(n,task,enter);
    }
    team.minute=m;
  }

  // 正常寻路只走到椅背外的通道，最后一小步贴合椅面。道具被破坏后改站立。
  function dock(n,dt){
    const j=n.post,s=j.seat;
    if(j.undock){
      if(j.returning)j.undock=false;
      else if(n.seatMix>0){
        n.vx=n.vy=0;n.seatMix=Math.max(0,n.seatMix-dt*2.2);return true;
      }else if(n.y>j.home.y+4){
        n.vx=0;n.vy=-45;return true;
      }else j.undock=false;
    }
    if(j.type!=='sit')return false;
    if(seatBroken(s)){
      if(typeof npcLoseSeat==='function')npcLoseSeat(n,false);
      else{j.type='work';j.seat=null;j.docked=false;n.seatMix=0;}
      return false;
    }
    const d=distance(n,s);
    if(j.returning){j.docked=d<8;j.returning=false;n.path=[];}
    if(!j.docked && distance(n,j)>8)return false;
    j.docked=true;
    n.path.length=0;
    if(d>1){
      const k=Math.min(1/dt,42/d);
      n.vx=(s.x-n.x)*k;n.vy=(s.y-n.y)*k;
    }else{
      n.vx=n.vy=0;
      n.seatMix=Math.min(1,(n.seatMix||0)+dt*1.85);
      if(n.seatMix>.6)arrive(n,dt);
    }
    return true;
  }

  function discussion(n,team){
    const people=G.npcs.filter(o=>o.post?.task===n.post.task && !o.dead && o.state==='walk' &&
      (o.post.job==='lead'||o.seatMix>.7));
    const count=people.length;
    if(!count)return;
    const turn=team.time/3.6+(n.post.task==='review'?1:0);
    const speaker=people[Math.floor(turn)%count],next=people[(Math.floor(turn)+1)%count];
    const look=speaker===n?next:speaker;
    if(n!==look && n.attention<.12)npcLook(n,look.x,look.y,n.seatMix?-.12:.23,.5);
    n.activity=n===speaker?'explain':'listen';
    n.activityPhase=turn%1;
  }
  function coffeeBreak(n,dt){
    const j=n.post;
    if(!CITYACT.listIndoor(CITYGAME.current().plan).length){
      if(j.stage==='fill'){j.stage='table';target(n,j.home);}
      n.activity='phoneCheck';n.activityPhase=j.clock%4/4;return;
    }
    j.hold+=dt;
    if(j.stage==='table'){
      if(n.cup){
        n.activity='sip';n.activityPhase=(j.hold%4.5)/4.5;
      }else{n.activity='phoneCheck';n.activityPhase=(j.hold%4)/4;}
      if(j.hold>(!n.cup?1:j.task==='lunch'?13:8) && !G.npcs.some(o=>o!==n && o.post?.stage==='fill')){
        j.stage='fill';n.cup=false;target(n,j.bar);
      }
    }else{
      n.activity='browse';n.activityPhase=Math.min(1,j.hold/2.5);
      if(j.hold>=1.8)n.cup=true;
      if(j.hold>2.5){n.activity='sip';n.activityPhase=(j.hold-2.5)/3;}
      if(j.hold>=5.5){j.stage='table';target(n,j.home);}
    }
  }
  function arrive(n,dt){
    const j=n.post,t=j.task;
    if(t==='leave'){j.gone=true;return;}
    if(n.alarm||n.seesRat&&!n.familiar)return;
    if(j.type==='sit'&&j.seat?.marina&&G.inBuilding?.building?.marina){
      // 同桌两人交错动筷和交谈。候船乘客间歇查看手机、抬头看船期。
      const dining=j.seat.dining,u=(j.clock+(dining&&j.ang<0?6:0))%12;
      if(u<5.5){n.activity=dining?'meal':'phoneCheck';n.activityPhase=u/5.5;}
      else if(u<9.5){n.activity=dining?(j.ang>0?'listen':'explain'):'survey';n.activityPhase=(u-5.5)/4;}
      return;
    }
    if(t==='briefing'||t==='review'){discussion(n,rosters.get(G.npcs));return;}
    if(t==='coffee'||t==='lunch'){coffeeBreak(n,dt);return;}
    if(j.seat && j.type==='sit' && t!=='rest'){
      const u=j.clock%9;
      const typing=t==='edit'?4.6:t==='mail'?2.7:t==='wrap'?3.8:6.8;
      n.activity=u<typing?'typing':'mouse';
      n.activityPhase=u/9;
      return;
    }
    const loop=(id,cycle,duration)=>{
      const u=j.clock%cycle;
      if(u<duration){n.activity=id;n.activityPhase=u/duration;}
    };
    if(j.ref && refBroken(j.ref)){
      if(t==='rounds'||t==='inspect'||t==='service'){
        const other=j.x===j.home.x&&j.y===j.home.y?j.second:j.home;
        if(other && !refBroken(other.ref)){target(n,other);return;}
      }
      loop('survey',6,3);
      return;
    }
    if(t==='rounds'||t==='inspect'||t==='service'){
      j.hold+=dt;
      if(j.hold>(t==='rounds'?4:7))target(n,j.x===j.home.x&&j.y===j.home.y?j.second:j.home);
      else loop(t==='rounds'?'survey':'browse',4,3.5);
    }else if(t==='rest'||t==='report'||t==='standby'||t==='check')loop('phoneCheck',7,4.5);
    else if(t==='watch')loop('survey',6,3);
    else if(t==='welcome')loop('greet',8,2.5);
    else if(t==='deliver')loop('explain',5,2.7);
    else loop('browse',6,3.6);
  }
  return {stock,sync,dock,arrive};
})();
