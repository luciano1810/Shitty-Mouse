// 城市日历决定场次，CityTime.elapsed 决定场上进度。RoomShifts 持有场内球员，市民系统负责进出、
// 寻路、避让和受惊。场外镜头复用楼层预览的原班市民，与街面名单隔离。
const JinghuMatch=(()=>{
  const {halfWidth,benchZ}=JinghuForm;
  const radius=.11,formation=[[-20.35,0],[-10.5,.17],[-4.1,-8.3],[-3.8,8.62],[-.49,.09]];
  let players=[],ball=null,round=-1,clock=0,touches=0,home=0,away=0;
  let restart=null,wait=0,cooldown=0,spares=0,playing=false,training=false;
  // 以开局为第 0 天。每七天两次下午场、一次晚场、三次单队训练和一个休整日。
  function calendar(minute,day){
    const index=day%7;
    const kind=index===6?'rest':index===0||index===3||index===5?'match':'training';
    const start=kind==='rest'?0:kind==='training'?510:index===3?1140:870;
    const end=kind==='rest'?0:start+(kind==='training'?90:105);
    const from=start?start-30:0,to=end?end+15:0;
    const phase=minute<from||minute>=to?'empty':minute<start?'warmup':
      minute>=end?'depart':kind==='training'?'training':minute<start+45?'first':
      minute<start+60?'half':'second';
    return {phase,kind,start,end,from,to,day,minute};
  }
  // 以开球为零点，双向映射排班分钟和游戏实际运行秒数。人工调时时反查一次，
  // 其余时间只读同一个开球时间戳，楼层卸载、低帧率和外景都不会暂停或重开。
  function project(t,src,dst){
    let i=1;
    while(i<src.length-1&&t>src[i])i++;
    return dst[i-1]+(t-src[i-1])*(dst[i]-dst[i-1])/(src[i]-src[i-1]);
  }
  function fixtureTime(s,seconds){
    const warm=Math.max(30,30*seconds),half=Math.max(70,45*seconds);
    const pause=Math.max(14,15*seconds),end=2*half+pause,clear=end+Math.max(25,15*seconds);
    // 两端继续采用城市速度，让检票、餐饮等岗位保留开赛前和散场后的准备时间。
    const slots=[s.from-1,s.from,s.start,s.start+45,s.start+60,s.end,s.to,s.to+1];
    const spans=[-warm-seconds,-warm,0,half,half+pause,end,clear,clear+seconds];
    return {day:s.day,clear,at:m=>project(m,slots,spans),minute:t=>project(t,spans,slots)};
  }
  let fixture=null,sample=null,previous=null;
  function schedule(minute,day=CityTime.days){
    if(minute!=null)return calendar(minute,day);
    const {elapsed:now,revision,secondsPerMinute:rate}=CityTime,seconds=rate||1;
    const seek=sample?.revision!==revision,changed=sample?.rate!==rate;
    if(!seek&&!changed&&sample.now===now)return sample.value;
    let value=calendar(CityTime.minute(),day);
    // 调时立即切换至指定时分的日程。自然过午夜保留原比赛日，次晨冲突的训练让场。
    if(seek||fixture&&(day>fixture.day+1||changed&&now<fixture.kickoff))fixture=null;
    if(!fixture&&rate&&!seek&&day>0&&(!sample||sample.day<day)){
      // 长时间不渲染球场，首次回访时上一天仍可能在比赛。
      const yesterday=calendar(0,day-1);
      if(yesterday.kind==='match'){
        const f=fixtureTime(yesterday,seconds),t=(1440+CityTime.hour*60-yesterday.start)*seconds;
        if(t<f.clear)fixture={...f,kickoff:now-t};
      }
    }
    if(fixture&&day>fixture.day&&now-fixture.kickoff>=fixture.clear)fixture=null;
    if(!fixture&&value.kind==='match'&&(rate||value.phase!=='empty')){
      const f=fixtureTime(value,seconds),m=CityTime.hour*60;
      // 自然开局锚定开球时刻。手动调时则反查完整曲线，包括到馆、更衣和赛前热身。
      const t=(!rate||seek&&(sample||m>=value.from-30))?f.at(m):(m-value.start)*seconds;
      fixture={...f,kickoff:now-t};
    }
    if(fixture){
      const m=Math.floor(fixture.minute(now-fixture.kickoff)+1e-7);
      value=calendar(m,fixture.day);
    }
    sample={now,revision,rate,day,value};
    return value;
  }
  // RoomShifts 查询当前民用分钟是否在班次内，将同一场次的窗口平移到该分钟。
  function shift(s,minute,from,to){
    const offset=minute-s.minute;
    return [from+offset,to+offset];
  }
  const rotate=(dx,dz,a)=>{
    const c=Math.cos(a),s=Math.sin(a);
    return [dx*c+dz*s,dz*c-dx*s];
  };
  function uniform(n,p){
    const team=JinghuForm.squads[p.team],role=p.role?'球员':'门将';
    n.kindName=team.name+role;
    n.matchTeam=p.team;n.matchRole=p.role;
    n.carries=false;
    n.ang=p.dir>0?-JinghuForm.angle:Math.PI-JinghuForm.angle;
    n.persona=NPC_PERSONAS.athlete;
    Object.assign(n.look,{top:'jersey',topLabel:'球衣',pattern:'number',patternColor:'#fff5dc',
      shirt:'#'+(p.role?team.shirt:team.keeper),pants:'#'+team.shorts,accent:'#fff5dc',
      prop:'none',phone:false,bag:false,hasUmb:false,apron:false,hatKind:null,hat:null,mask:false});
    n.look.sig=npcLookKey(n.look);
    return n;
  }

  function roster(){
    if(players.length)return;
    for(let id=0;id<10;id++){
      const role=id%5,team=id<5?0:1;
      // 门将先到、最后离开。两队从各自更衣室上场，同一门口错开两分钟。
      const hours=minute=>{
        const s=schedule();
        if(s.kind==='rest'||s.kind==='training'&&team)return [0,0];
        return shift(s,minute,s.from+2*role+team,s.end+2*(5-role)+team+1);
      };
      players.push({id,team,dir:team?-1:1,role,hours,seed:npcHash32('jinghu-player-'+id)});
    }
  }
  function drill(r){
    const a=r*Math.PI*.4+clock*.103;
    return [-5.7-5.4*Math.cos(a),6.75*Math.sin(a)];
  }
  function huddle(p){
    const a=(p.role-2)*.54;
    return [(p.team?9.93:-9.93)+Math.sin(a)*2.32,halfWidth-.23-1.46*Math.cos(a)];
  }
  function kickoff(p){
    const [x,z]=formation[p.role];
    return [p.dir*x+(p.role===4&&p.dir<0?1.85:0),p.dir*z];
  }
  function warmup(p){
    return [-p.dir*(4.6+p.role*3.2),10.4*Math.sin(clock*.38+p.id*1.69)];
  }
  // 开球前留足回位时间。中场后段先易边，球员从休息点实际跑向另一端。
  const changeEnds=s=>s.phase==='half'&&s.minute>=s.start+52;
  const direction=(p,s)=>(p.team?-1:1)*(s.phase==='second'||changeEnds(s)?-1:1);
  function station(p,s){
    if(changeEnds(s)||s.phase==='warmup'&&s.kind==='match'&&s.minute>=s.start-8)return kickoff(p);
    if(s.phase==='half'||s.phase==='depart')return huddle(p);
    if(s.phase==='warmup')return warmup(p);
    if(s.phase==='training')return drill(p.role);
    return kickoff(p);
  }
  // 球衣、外观和门将顺序由球场名单决定。各楼层的出勤窗口错开，换层后按城市时钟恢复。
  function playerAt(person,p,[x,z]){
    return uniform(person('jogger',{x:x-.5,y:z-.5},()=>p.seed/4294967296),p);
  }
  function backstage(plan,person){
    roster();
    const {squadDoor,squadFlight}=JinghuForm,lobby=plan.level===1;
    const site=([x,z])=>({x:x*TILE,y:z*TILE});
    for(const p of players){
      const {team,role}=p,room=plan.teamRooms?.[team];
      const locker=lobby?[squadDoor.x,squadDoor.z-1.14]:[588.55+role*1.06,team?457.37:432.62];
      const n=playerAt(person,p,locker);
      n.post={type:'queue',...site(locker),ang:team?Math.PI/2:-Math.PI/2,clock:0,duration:8};
      const street=site(lobby?[squadDoor.x,squadDoor.z-.46]:squadFlight.door);
      const pitch=site(lobby?squadFlight.entry:room.exit);
      const inbound={...pitch,arrival:street},outbound={...street,arrival:pitch};
      n.dutyHours=minute=>{
        const s=schedule(),inward=s.minute<s.end;
        n.shiftDoor=inward?inbound:outbound;
        if(s.kind==='rest'||s.kind==='training'&&team)return [0,0];
        const first=s.from+2*role+team,last=s.end+2*(5-role)+team+1;
        const door=inward?first-30:last+30;
        if(lobby)return shift(s,minute,door,door+1);
        return inward?shift(s,minute,door+2,first-1):shift(s,minute,last+1,door-1);
      };
    }
  }
  function enter(plan,person){
    const s=schedule();
    roster();
    for(const p of players){
      p.dir=direction(p,s);
      const n=p.actor=playerAt(person,p,JinghuForm.world(...station(p,s)));
      n.def={...n.def,speed:(p.role?4.32:4.68)*TILE};
      n.dutyHours=p.hours;
      const [dx,dz]=JinghuForm.teamFlights[p.team].door;
      const door={x:dx*TILE,y:dz*TILE},gap=p.gap=p.team?4.25:-4.25;
      const at=(u,v)=>{
        const [x,z]=JinghuForm.world(u,v);
        return {x:x*TILE,y:z*TILE};
      };
      n.shiftDoor={...door,index:0,pace:1.9*TILE,points:[at(-21.41,gap),at(-23.52,gap),door]};
      n.post=p.job={type:'play',group:plan.buildingId,x:n.x,y:n.y,ang:n.ang,clock:0,duration:6,
        points:[{x:n.x,y:n.y,wait:0}],index:0,pace:3.5*TILE};
    }
  }
  function activate(s,people){
    for(const p of players){
      p.dir=direction(p,s);
      p.present=!!p.job&&people.includes(p.actor);
      p.ready=false;
      const n=p.actor;
      if(!p.present){
        if(n){
          // 唤醒时五个人的候场位也要满足日常排班的净距，避免被改派到场外空格。
          const [x,z]=JinghuForm.world(-22.52+p.role*.94,p.gap);
          n.cityHome={x:x-.5,y:z-.5};
        }
        continue;
      }
      [p.u,p.v]=JinghuForm.local(n.x/TILE,n.y/TILE);
      p.ready=RoomShifts.onDuty(n)&&!n.shiftExit;
    }
  }
  function release(){
    if(ball?.body){TideDynamics.release(ball.body);ball.body=null;}
  }
  function place(u=0,v=0){
    release();
    ball={u,v,h:0,du:0,dv:0,dy:0,body:null};
    cooldown=.38;
  }
  function reset(){
    release();
    players=[];ball=restart=null;round=-1;playing=training=false;
    fixture=sample=previous=null;
    clock=touches=home=away=wait=cooldown=spares=0;
  }
  // Jolt 的静止体和运动体半径分别为 12/16 米。交接留足余量，
  // 带入真实速度和高度，回到远景时也保留老鼠踢出的方向。
  function takePose(){
    const o=ball?.body;
    if(!o)return;
    if(o.broken||o.gone){
      release();spares++;restart={u:0,v:0};wait=1.35;return;
    }
    if(o.charged>G.t&&ball.charged!==o.charged){
      ball.charged=o.charged;
      cooldown=Math.max(.58,cooldown);
    }
    [ball.u,ball.v]=JinghuForm.local(o.x,o.z);
    [ball.du,ball.dv]=rotate(o.velocity[0],o.velocity[2],-JinghuForm.angle);
    ball.h=Math.max(0,o.y-o.base-radius);
    ball.dy=o.velocity[1];
  }
  function handoff(inside){
    const [x,z]=JinghuForm.world(ball.u,ball.v);
    const d=inside?Math.hypot(x-rat.x/TILE,z-rat.y/TILE):Infinity;
    if(d>11.3){release();return;}
    if(ball.body||d>=9.85||restart)return;
    const base=CITYGAME.floorBaseY();
    const o=TideDynamics.spawn('jinghu/match/'+round+'/'+spares,'ball',x,base+ball.h,z,WorldManager.layer(),base);
    if(!o)return;
    const [dx,dz]=rotate(ball.du,ball.dv,JinghuForm.angle);
    Object.assign(o,{matchBall:true,action:'踢足球',size:[2*radius,2*radius,2*radius],mass:.41,
      y:base+radius+ball.h+.003,velocity:[dx,ball.dy,dz],spin:[dz/radius,0,-dx/radius],awake:true});
    ball.body=o;
  }
  function advance(dt){
    if(ball.body)return;
    const drag=Math.exp(-dt*.38);
    ball.u+=ball.du*dt;ball.v+=ball.dv*dt;
    ball.du*=drag;ball.dv*=drag;
    ball.dy-=9.81*dt;ball.h+=ball.dy*dt;
    if(ball.h<0){ball.h=0;ball.dy=ball.dy<-.72?-ball.dy*.63:0;}
  }
  function lines(inside,s){
    const {u,v,h}=ball;
    if(Math.abs(u)>22+radius){
      if(playing&&Math.abs(v)<1.55-radius&&h+radius*2<2.04){
        const team=(u>0)!==(s.phase==='second')?0:1;
        if(team)away++;else home++;
        restart={u:0,v:0,goal:true};wait=1.15;
        if(inside){
          streetCue('bell',.72);
          const scorer=players.find(p=>p.team===team&&p.role===4&&p.ready);
          if(scorer)scorer.actor.bubble={txt:'进了！',life:1.5,max:1.5};
        }
      }else{restart={u:Math.sign(u)*19.5,v:clamp(v,-6,6)};wait=.66;}
    }else if(Math.abs(v)>halfWidth+radius){
      restart={u,v:Math.sign(v)*(halfWidth-.28)};wait=.48;
    }
    if(!restart)return;
    release();ball.du=ball.dv=ball.dy=0;
    ball.u=clamp(u,-22.73,22.73);ball.v=clamp(v,-halfWidth-.47,halfWidth+.47);
  }
  // 死球后先让门将或最近的队员上前取球，再把球回传到重开位置。
  function returnBall(dt,nearest){
    const q=restart;
    wait-=dt;
    ball.h=Math.max(0,ball.h-3.4*dt);
    if(wait>0||!q.rolling&&wait>-2.2&&(!nearest||nearest.d>1.27))return;
    q.rolling=true;
    const x=q.u-ball.u,z=q.v-ball.v,d=Math.hypot(x,z);
    const speed=Math.min(11,Math.sqrt(d*21));
    if(d<=speed*dt+.015){place(q.u,q.v);restart=null;return;}
    ball.du=x*speed/d;ball.dv=z*speed/d;
    ball.u+=ball.du*dt;ball.v+=ball.dv*dt;
  }
  function kick(p,inside){
    const {u,v}=ball,s=p.dir;
    const shoot=playing&&u*s>9.3&&p.role;
    // 训练按五角形隔人传球。比赛优先向前找正在接应的队友。
    let best=1.2,receiver=null;
    if(!shoot)for(const mate of players){
      if(mate===p||mate.team!==p.team||!mate.ready)continue;
      if(training){
        if(!receiver||mate.role===(p.role+2)%5)receiver=mate;
        continue;
      }
      if(!mate.role)continue;
      const gain=(mate.u-u)*s,d=Math.hypot(mate.u-u,mate.v-v);
      if(gain<1.1||d>18.8)continue;
      const value=gain-.23*d+1.5*Math.sin(touches+mate.id);
      if(value>best){best=value;receiver=mate;}
    }
    touches++;
    const tx=shoot?22.7*s:receiver?receiver.u+(training?0:s*.64):u+s*3.8;
    const tz=shoot?1.69*Math.sin(touches*2.31):receiver?receiver.v:v+1.14*Math.cos(touches);
    const d=Math.hypot(tx-u,tz-v)||1;
    const speed=shoot?14.8:receiver?Math.min(training?9.6:13.5,d*.72+3.3):4.7;
    ball.du=(tx-u)*speed/d;ball.dv=(tz-v)*speed/d;
    ball.dy=shoot?(touches%3===0?3.81:1.94):receiver?.86:.29;
    const o=ball.body;
    if(o){
      const [dx,dz]=rotate(ball.du,ball.dv,JinghuForm.angle);
      TideDynamics.impulse(o,dx-o.velocity[0],ball.dy-o.velocity[1],dz-o.velocity[2],7,false);
      if(inside)AU.emit('hit',{x:o.x*TILE,y:o.z*TILE,gain:shoot?.38:.19,what:'ball'});
    }
    p.actor.ang=Math.atan2(ball.dv,ball.du)-JinghuForm.angle;
    cooldown=shoot?.31:.43;
  }
  function move(p,x,z,speed,rest=false){
    const n=p.actor;
    // 从西端交通核到场内先绕球网，再沿边线散开。
    if(p.u<-21.92){x=-21.35;z=p.gap;}
    const [a,b]=JinghuForm.world(x,z);
    const facing=rest?Math.atan2(benchZ-p.v,(p.team?9.93:-9.93)-p.u):
      Math.atan2((ball?.v||0)-p.v,(ball?.u||0)-p.u);
    if(!n.post)n.post=p.job;
    if(n.post!==p.job)return;
    const q=n.post.points[0],px=a*TILE,py=b*TILE;
    // 直线跑位只更新末端。遇阻后的绕行和恐慌恢复仍交给市民寻路。
    if(p.u>-21.9&&n.path.length===1&&n.path[0].x===q.x&&n.path[0].y===q.y){
      n.path[0].x=px;n.path[0].y=py;
    }
    if(!rest&&n.post.pause===q){n.post.pause=null;n.restT=0;}
    q.x=px;q.y=py;n.post.pace=speed*TILE;
    q.wait=rest?1.2+(p.seed%11)*.14:0;
    q.action=p.role%2?'listen':'sip';q.ang=facing-JinghuForm.angle;
    if(Math.hypot(n.vx,n.vy)<12&&!n.seesRat&&!n.attention)n.ang=q.ang;
  }
  function run(dt,inside,s){
    const lead=[null,null];
    let closest=null;
    if(ball)for(const p of players){
      if(!p.ready)continue;
      p.d=Math.hypot(p.u-ball.u,p.v-ball.v);
      if(!closest||p.d<closest.d)closest=p;
      if(p.role&&(!lead[p.team]||p.d<lead[p.team].d))lead[p.team]=p;
    }
    if(restart)returnBall(dt,closest);
    else if(closest&&cooldown<=0&&ball.h<.47&&closest.d<(closest.role?.64:.94))kick(closest,inside);
    for(const p of players){
      if(!p.ready)continue;
      const dir=p.dir,r=p.role;
      let x,z,speed=2.44;
      if(s.phase==='warmup'||changeEnds(s)){
        [x,z]=station(p,s);
        speed=changeEnds(s)?p.actor.def.speed/TILE:3.3;
      }else if(s.phase==='depart'||s.phase==='empty'){
        x=-20.8+1.44*r;z=p.gap;speed=2.7;
      }else if(!ball){
        [x,z]=huddle(p);
        move(p,x,z,3.54,true);
        continue;
      }else if(restart&&!restart.rolling&&p===closest){
        x=ball.u;z=ball.v;speed=3.3;
      }else if(training){
        [x,z]=p===closest?[ball.u,ball.v]:drill(r);
        speed=2.93;
      }else if(restart?.goal){
        [x,z]=kickoff(p);speed=3.58;
      }else if(!r){
        x=-dir*(20.62-clamp(1.06+dir*ball.u*.079,0,2.15));z=clamp(ball.v*.34,-1.61,1.61);
        speed=3.62;
      }else if(lead[p.team]===p){
        const look=clamp(p.d*.056,.04,.32);
        x=ball.u+ball.du*look;z=ball.v+ball.dv*look;speed=4.16;
      }else{
        const wave=Math.sin(clock*.95+p.id*1.74);
        x=ball.u*.68+dir*[-18,-8.65,1.4,3.75,9.74][r]+wave*1.44;
        z=ball.v*.39+dir*[0,-1,-8.86,8.24,.79][r]+wave*1.63;
      }
      move(p,clamp(x,-21.68,21.68),clamp(z,-halfWidth+.21,halfWidth-.21),speed);
    }
  }
  // 场地预览和开局布置从同一张楼层登记表定位比赛场，地下层不计作看台。
  const pitch={id:JinghuSite.stadium,level:CITY3D.getBuilding(JinghuSite.stadium).floors.findIndex(f=>f.program==='pitch')};
  const onPitch=()=>G.inBuilding?.id===pitch.id&&G.inBuilding.level===pitch.level&&!G.inBuilding.riding;
  function preview(){
    const eye=Tide.inspectionCamera?.position||R3.camera?.position,y=JinghuForm.grass+.9;
    if(!eye||eye.y<JinghuForm.grass-.35||Math.hypot(eye.x-609.5,eye.z-442.5)>82||
       schedule().phase==='empty')return null;
    if(Tide.inspectionCamera||CL3.inView(609.5,442.5,y)||JinghuForm.gates.some(g=>CL3.inView(...g.door,y)))return pitch;
    return null;
  }
  function update(dt,parts,visible){
    if(!parts?.matchBall)return;
    const inside=onPitch(),s=schedule(),minute=CityTime.minute();
    roster();
    if(round!==s.day||previous&&previous.minute>=s.start&&s.minute<s.start){
      round=s.day;home=away=touches=clock=spares=0;
    }
    if(previous?.day!==s.day||previous.phase!==s.phase){release();ball=restart=null;}
    previous=s;
    const intact=parts.goalE.visible&&parts.goalW.visible;
    const live=s.phase==='first'||s.phase==='second';
    playing=live&&intact;
    training=s.phase==='training'&&intact;
    const panel=live&&!intact?'paused':s.phase==='depart'&&s.kind==='training'?'empty':s.phase;
    jinghuStadiumScore(parts,home,away,panel);
    const view=WorldManager.concourse();
    const people=G.inBuilding?.id===pitch.id&&G.inBuilding.level===pitch.level?G.npcs:
      view?.plan.program==='pitch'?view.state.npcs:null;
    if(!playing&&!training){release();ball=restart=null;}
    if(!visible||!people){
      parts.matchBall.visible=false;
      // 房间休眠期间只更新回访的排班落点，不移动缓存中的市民。
      for(const p of players){
        if(!RoomShifts.during(p.hours,minute))p.present=false;
        const dir=direction(p,s);
        if(!p.job||p.homePhase===s.phase&&p.homeDay===s.day&&p.dir===dir)continue;
        p.homeDay=s.day;
        p.homePhase=s.phase;
        p.dir=dir;
        const [x,z]=JinghuForm.world(...station(p,s));
        p.actor.cityHome={x:x-.5,y:z-.5};
      }
      takePose();release();
      return;
    }
    activate(s,people);
    dt=clamp(dt||0,0,.1);
    clock+=dt;cooldown-=dt;
    if(playing||training){
      if(!ball)place(...(training?drill(0):[0,0]));
      takePose();
      if(!restart){
        advance(dt);lines(inside,s);handoff(inside);
        if(restart?.goal)jinghuStadiumScore(parts,home,away,panel);
      }
    }
    run(dt,inside,s);
    parts.matchBall.visible=!!ball&&!ball.body;
    if(parts.matchBall.visible){
      const [x,z]=JinghuForm.world(ball.u,ball.v);
      parts.matchBall.position.set(x,JinghuForm.grass+radius+ball.h,z);
      parts.matchBall.rotation.x+=ball.dv*dt/radius;
      parts.matchBall.rotation.z-=ball.du*dt/radius;
    }
  }
  function stats(){
    const present=onPitch()?players.filter(p=>p.job&&G.npcs.includes(p.actor)):players.filter(p=>p.present);
    return {...schedule(),playing,players:present.length,ball:!!ball,physical:!!ball?.body,home,away,touches};
  }
  return {enter,backstage,update,reset,schedule,shift,stats,preview,pitchLevel:pitch.level};
})();
