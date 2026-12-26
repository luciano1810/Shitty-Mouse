// 所有场次只读城市日历。RoomShifts 持有场内球员，市民系统负责进出、
// 寻路、避让和受惊。街面看见的同一班球员只更新步幅，不参与街面的交互。
const JinghuMatch=(()=>{
  const radius=.11,formation=[[-20.35,0],[-10.5,.17],[-4.1,-8.3],[-3.8,8.62],[-.49,.09]];
  let players=[],ball=null,round=-1,lastSeen=-1,clock=0,touches=0,home=0,away=0;
  let restart=null,wait=0,cooldown=0,spares=0,playing=false,training=false;
  // 以开局为第 0 天。每七天两次下午场、一次晚场、三次单队训练和一个休整日。
  function schedule(minute=CityTime.minute(),day=CityTime.days){
    const index=day%7;
    const kind=index===6?'rest':index===0||index===3||index===5?'match':'training';
    const start=kind==='rest'?0:kind==='training'?510:index===3?1140:870;
    const end=kind==='rest'?0:start+(kind==='training'?90:105);
    const from=start?start-30:0,to=end?end+15:0;
    const phase=minute<from||minute>=to?'empty':minute<start?'warmup':
      minute>=end?'depart':kind==='training'?'training':minute<start+45?'first':
      minute<start+60?'half':'second';
    return {phase,kind,start,end,from,to,day};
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
      // 门将先到、最后离开。两队分用楼梯和电梯，同一门口错开两分钟。
      const week=Array.from({length:7},(_,day)=>{
        const s=schedule(0,day);
        if(s.kind==='rest'||s.kind==='training'&&team)return [0,0];
        return [s.from+2*role+team,s.end+2*(5-role)+team+1];
      });
      const hours=(minute,day)=>week[day%7];
      players.push({id,team,dir:team?-1:1,role,hours,seed:npcHash32('jinghu-jersey-'+id)});
    }
  }
  function drill(r){
    const a=r*Math.PI*.4+clock*.103;
    return [-5.7-5.4*Math.cos(a),6.75*Math.sin(a)];
  }
  function huddle(p){
    const a=(p.role-2)*.54;
    return [(p.team?9.93:-9.93)+Math.sin(a)*2.32,14.54-1.46*Math.cos(a)];
  }
  function kickoff(p){
    const [x,z]=formation[p.role];
    return [p.dir*x+(p.role===4&&p.dir<0?1.85:0),p.dir*z];
  }
  function warmup(p){
    return [-p.dir*(4.6+p.role*3.2),10.4*Math.sin(clock*.38+p.id*1.69)];
  }
  function station(p,s){
    if(s.phase==='half'||s.phase==='depart')return huddle(p);
    if(s.phase==='warmup')return warmup(p);
    if(s.phase==='training')return drill(p.role);
    return kickoff(p);
  }
  function enter(plan,random,person){
    const s=schedule();
    roster();
    for(const p of players){
      p.dir=(p.team?-1:1)*(s.phase==='second'?-1:1);
      const seen=p.actor&&p.present&&round===s.day;
      const [x,z]=seen?[p.actor.x/TILE,p.actor.y/TILE]:JinghuForm.world(...station(p,s));
      if(!p.actor)p.seed=Math.floor(random()*4294967296);
      const n=p.actor=uniform(person('jogger',{x:x-.5,y:z-.5},()=>p.seed/4294967296),p);
      n.def={...n.def,speed:(p.role?4.32:4.68)*TILE};
      n.dutyHours=p.hours;
      n.shiftDoor=(p.team?plan.elevator:plan.stairs).approach;
      n.post=p.job={type:'play',group:plan.buildingId,x:n.x,y:n.y,ang:n.ang,clock:0,duration:6,
        points:[{x:n.x,y:n.y,wait:0}],index:0,pace:3.5*TILE};
    }
  }
  function gate(p){
    const [x,,u,v]=p.team?JinghuForm.lift:JinghuForm.stairs;
    return JinghuForm.local((x+u)/2,v+.5);
  }
  function activate(s,inside,initial){
    for(const p of players){
      p.dir=(p.team?-1:1)*(s.phase==='second'?-1:1);
      const due=RoomShifts.during(p.hours);
      p.ready=p.leaving=p.inShot=false;
      if(inside){
        p.present=!!p.job&&G.npcs.includes(p.actor);
        // 若门口一时拥挤，排班系统的候补点也设在交通核旁。
        if(!p.present&&p.job){
          const door=p.actor.shiftDoor;
          p.actor.cityHome={x:door.x/TILE+.43+p.role*.31,y:door.y/TILE-.48};
        }
      }else{
        // 市民不在当前活动层时只维护场上的可视位置，绝不改写街面名单。
        if(p.actor&&G.npcs.includes(p.actor)){p.present=false;continue;}
        if(!due&&(initial||!p.present)){p.present=false;continue;}
        if(due&&!p.present){
          const [u,v]=initial?station(p,s):gate(p),[x,z]=JinghuForm.world(u,v);
          if(!p.actor)p.actor=uniform(spawnNPC('jogger',x-.5,z-.5,{seed:p.seed}),p);
          else if(RoomShifts.onDuty(p.actor)){p.actor.x=x*TILE;p.actor.y=z*TILE;}
          p.present=true;
        }
        p.leaving=!due;
      }
      if(!p.present)continue;
      const n=p.actor;
      [p.u,p.v]=JinghuForm.local(n.x/TILE,n.y/TILE);
      p.ready=RoomShifts.onDuty(n)&&(!n.shiftExit||p.leaving);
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
    players=[];ball=restart=null;round=lastSeen=-1;playing=training=false;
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
    }else if(Math.abs(v)>14+radius){
      restart={u,v:Math.sign(v)*13.72};wait=.48;
    }
    if(!restart)return;
    release();ball.du=ball.dv=ball.dy=0;
    ball.u=clamp(u,-22.73,22.73);ball.v=clamp(v,-14.47,14.47);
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
      if(mate===p||mate.team!==p.team||!mate.ready||mate.leaving)continue;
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
  function move(p,x,z,speed,inside,dt,rest=false){
    const n=p.actor;
    // 从西端交通核到场内先绕球网，再沿边线散开。
    if(p.u<-22.8&&x>-22){x=-21.5;z=p.team?3.28:-3.28;}
    const [a,b]=JinghuForm.world(x,z);
    const facing=rest?Math.atan2(14.86-p.v,(p.team?9.93:-9.93)-p.u):
      Math.atan2((ball?.v||0)-p.v,(ball?.u||0)-p.u);
    if(inside){
      if(!n.post)n.post=p.job;
      if(n.post!==p.job)return;
      const q=n.post.points[0],px=a*TILE,py=b*TILE;
      // 直线跑位只更新末端。遇阻后的绕行和恐慌恢复仍交给市民寻路。
      if(n.path.length===1&&n.path[0].x===q.x&&n.path[0].y===q.y){
        n.path[0].x=px;n.path[0].y=py;
      }
      if(!rest&&n.post.pause===q){n.post.pause=null;n.restT=0;}
      q.x=px;q.y=py;n.post.pace=speed*TILE;
      q.wait=rest?1.2+(p.seed%11)*.14:0;
      q.action=p.role%2?'listen':'sip';q.ang=facing-JinghuForm.angle;
      if(Math.hypot(n.vx,n.vy)<12&&!n.seesRat&&!n.attention)n.ang=q.ang;
      return;
    }
    const d=Math.hypot(x-p.u,z-p.v),step=Math.min(d,speed*dt),k=step/(d||1);
    const dx=(a*TILE-n.x)*k,dz=(b*TILE-n.y)*k;
    n.x+=dx;n.y+=dz;n.vx=dx/(dt||1);n.vy=dz/(dt||1);
    n.walkSpeed=Math.hypot(n.vx,n.vy);
    n.ang=step>.001?Math.atan2(dz,dx):facing-JinghuForm.angle;
    humanStride(n,step,dt);
  }
  function run(dt,inside,s){
    const lead=[null,null];
    let closest=null;
    if(ball)for(const p of players){
      if(!p.ready||p.leaving)continue;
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
      if(p.leaving){
        // 远景没有当前楼层的寻路器。走到井口后才卸掉可视角色。
        const [u,v]=gate(p);
        if(Math.hypot(p.u-u,p.v-v)<.22){p.present=false;continue;}
        const aisle=p.team?3.37:-3.37;
        if(p.u>-21.3&&Math.abs(p.v-aisle)>1)move(p,-21.42,aisle,2.7,false,dt);
        else if(p.u>-23.6)move(p,-23.87,aisle,2.7,false,dt);
        else move(p,u,v,1.62,false,dt);
        continue;
      }
      if(s.phase==='warmup'){
        [x,z]=s.kind==='match'&&CityTime.minute()>=s.start-6?kickoff(p):warmup(p);
        speed=3.3;
      }else if(s.phase==='depart'||s.phase==='empty'){
        x=-20.8+1.44*r;z=p.team?3.85:-3.85;speed=2.7;
      }else if(!ball){
        [x,z]=huddle(p);
        move(p,x,z,3.54,inside,dt,true);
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
      move(p,clamp(x,-21.68,21.68),clamp(z,-13.79,13.79),speed,inside,dt);
    }
  }
  const onPitch=()=>G.inBuilding?.id===JinghuSite.stadium&&G.inBuilding.level===3&&!G.inBuilding.riding;
  function update(dt,parts,visible){
    if(!parts?.matchBall)return;
    const inside=onPitch(),s=schedule(),minute=CityTime.minute();
    roster();
    if(round!==s.day){
      round=s.day;home=away=touches=0;release();ball=restart=null;
    }
    const intact=parts.goalE.visible&&parts.goalW.visible;
    const live=s.phase==='first'||s.phase==='second';
    playing=live&&intact;
    training=s.phase==='training'&&intact;
    const panel=live&&!intact?'paused':s.phase==='depart'&&s.kind==='training'?'empty':s.phase;
    jinghuStadiumScore(parts,home,away,panel);
    const active=visible&&(inside||Math.hypot(rat.x/TILE-609.5,rat.y/TILE-442.5)<82);
    if(!playing&&!training){release();ball=restart=null;}
    if(!active){
      parts.matchBall.visible=parts.matchSquad.visible=false;
      // 房间休眠期间只更新回访的排班落点，不移动缓存中的市民。
      for(const p of players){
        if(!RoomShifts.during(p.hours,minute))p.present=false;
        if(!p.job||p.homePhase===s.phase)continue;
        p.homePhase=s.phase;
        p.dir=(p.team?-1:1)*(s.phase==='second'?-1:1);
        const [x,z]=JinghuForm.world(...station(p,s));
        p.actor.cityHome={x:x-.5,y:z-.5};
      }
      takePose();release();lastSeen=-1;
      return;
    }
    const now=1440*s.day+minute;
    const initial=lastSeen<0||Math.abs(now-lastSeen)>2;
    activate(s,inside,initial);
    lastSeen=now;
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
    for(const p of players){
      if(!p.present)continue;
      const n=p.actor,distant=(n.x-rat.x)**2+(n.y-rat.y)**2>(34*TILE)**2;
      p.inShot=!n.dead&&(!inside||distant&&G.npcs.includes(n))&&
        (Tide.strictVerify||CL3.inView(n.x/TILE,n.y/TILE,JinghuForm.grass+.9));
    }
    jinghuStadiumVisitors(parts,players,dt,Tide.strictVerify?players.length:1);
  }
  function stats(){
    const present=onPitch()?players.filter(p=>p.job&&G.npcs.includes(p.actor)):players.filter(p=>p.present);
    return {...schedule(),playing,players:present.length,ball:!!ball,physical:!!ball?.body,home,away};
  }
  return {enter,update,reset,schedule,stats};
})();
