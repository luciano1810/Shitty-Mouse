// Local airport challenge. The hero, camera, damage and map use the same
// moving frame up to impact. The report opens after the fireball clears.
const TIDE_RUNAWAY=(()=>{
  const {Kit,branch,PI}=TIDE_KIT,{world,axis,terminal:t,runway}=TIDE_SITE;
  const V=THREE.Vector3,model=new Map(),quarter=PI/2,base=TIDE_JET.floor;
  const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
  const floor=.03,pre=1.58,skid=1.14,cutoff=6.45;
  const apron=TIDE_SITE.local(...runway.apron[0])[1];
  const {s:zero,t:lane}=TIDE_SITE.survey(...t.origin);
  const r=16,turn=r*quarter;
  const aim=new V(),eye=new V(),seat=new V(),look=new THREE.Quaternion(),cameraMatrix=new THREE.Matrix4();
  let ride=null;
  function build(parent){
    for(const g of TIDE_T1.gates){
      const hull=branch(parent,g.flight+' / 客机'),k=new Kit(hull,0);
      TIDE_JET.airframe(k,g.id==='01'?0x19787e:0x14435d);
      k.finish();
      const shadow=branch(parent,g.flight+' / 投影'),sh=new Kit(shadow,0);
      sh.ellipse(0,0,0,5.9,.013,32,0x162735,'shadow');
      sh.ellipse(0,.005,2.45,27.9,.012,5.45,0x162735,'shadow');sh.finish();
      hull.visible=shadow.visible=false;
      model.set(g.id,{hull,shadow});
    }
  }
  function reset(){
    if(ride)TIDE_STRUCTURE.dock(ride.g.id);
    ride=null;
    for(const m of model.values())m.hull.visible=m.shadow.visible=false;
  }
  // d measures actual travel. Forward motion requires the player's input.
  // Each bend is tangent to the two adjoining centre lines.
  function route(g){
    const cross=zero-runway.links[0],exit=g.axis-r;
    const back=apron-69-r+turn,one=back+cross-exit-r,two=one+turn+lane-apron-2*r;
    return {cross,exit,back,one,two,end:two+turn,start:runway.links[0]+r};
  }
  function ground(g,plan,d,offset=0){
    const {exit,cross,back,one,two}=plan;
    function at(u,v,q){
      const [x,z]=world(u+Math.cos(q)*offset,v+Math.sin(q)*offset);
      return {x,z,yaw:-t.yaw-q,height:0,pitch:0,roll:0};
    }
    if(d<back-turn)return at(g.axis,69+d,0);
    if(d<back){
      const q=(d-back+turn)/r;
      return at(exit+r*Math.cos(q),apron-r+r*Math.sin(q),q);
    }
    if(d<one)return at(exit+d-back,apron,quarter);
    if(d<one+turn){
      const q=(d-one)/r;
      return at(cross+r*(Math.sin(q)-1),apron+r-r*Math.cos(q),quarter+q);
    }
    if(d<two)return at(cross,apron+r+d-one-turn,PI);
    const q=Math.min(quarter,(d-two)/r);
    return at(cross-r+r*Math.cos(q),lane-r+r*Math.sin(q),PI+q);
  }
  function runwayPose(s,side=0){
    const [x,z]=axis(s,side);
    return {x,z,yaw:-t.yaw-3*quarter,height:0,pitch:0,roll:0};
  }
  function change(a,stage){
    a.stage=stage;a.since=a.time;a.message='';a.warning=0;
  }
  function warn(a,text){
    a.message=text;a.warning=a.time+1.35;
    AU.tone(AU.now(),201,139,.15,'triangle',.04);
  }
  function start(g){
    if(ride||!g||!model.has(g.id)||!TIDE_DECK.ready(g)||G.over||G3.paused||CITYUI.isOpen())return false;
    const plan=route(g);
    ride={g,m:model.get(g.id),plan,time:0,since:0,stage:'panel',pranks:0,lean:0,beat:-1,
      d:0,s:plan.start,v:0,offset:0,chosen:0,lastKey:-1,press:-1,lights:0,source:{ratCrash:true},
      local:new V(rat.x/TILE-t.x0-g.axis,0,rat.y/TILE-t.y0-69),y:base};
    rat.charging=false;rat.charge=rat.dashT=rat.vx=rat.vy=0;rat.pushed=null;rat.sprinting=false;
    G3.clearInput();
    return true;
  }
  function detach(a){
    if(!TIDE_STRUCTURE.depart(a.g.id))return false;
    const s=TIDE_AIRPORT.state();
    s.seated=s.rest=null;s.seat=s.inCabin=s.walkGate='';
    CITYGAME.leaveBuilding({curb:true});
    TIDE_FRAME.transfer(rat,false);
    TideDynamics.invalidate();Tide.damageSerial++;
    a.m.hull.visible=a.m.shadow.visible=true;
    a.pose=ground(a.g,a.plan,0);
    change(a,'bridge');return true;
  }
  function redock(a){
    a.m.hull.visible=a.m.shadow.visible=false;
    TIDE_STRUCTURE.dock(a.g.id);
    const s=TIDE_AIRPORT.state();
    s.walkGate=s.inCabin=a.g.id;
    s.decks[a.g.id].open=true;
    ride=null;G3.clearInput();
    Casebook.event('airborne',null);
    if(CITYGAME.enterBuilding(t.id,1)){
      rat.x=(t.x0+a.g.axis+a.local.x)*TILE;rat.y=(t.y0+69+a.local.z)*TILE;
      rat.ang=PI/2;C3.yaw=PI;C3.pitch=.27;C3.snap();
      UI3.toast(a.landed?'平安靠桥，回到了客舱':'廊桥已重新接好','good');
    }
    rat.inv=Math.max(rat.inv,1);
    TideDynamics.invalidate();Tide.damageSerial++;
  }
  function canLeave(a){
    return a.stage==='panel'||(a.d===0&&['stand','idle','taxi'].includes(a.stage));
  }
  function leave(){
    const a=ride;
    if(!a||!canLeave(a))return;
    if(a.stage==='panel'){ride=null;G3.clearInput();return;}
    change(a,'docking');
  }
  function choose(delta){
    const a=ride;
    if(!a||a.hit||a.falling||a.landed)return;
    a.chosen=(a.chosen+delta+4)%4;sfx.click();
  }
  function interact(){
    const a=ride;
    if(!a||a.hit||G.over||G3.paused||CITYUI.isOpen()||a.falling||a.landed||a.time-a.press<.26)return;
    a.press=a.time;
    const id=a.chosen;
    TIDE_AIRPORT.state().pageUntil=0;
    if(a.stage==='air'&&a.airborne&&a.pose.height>.65){
      if(a.time-a.beat<.44||a.lastKey===id){warn(a,'按键卡住了');return;}
      a.lastKey=id;a.beat=a.time;a.pranks++;a.message='';
      C3.kick(.11*a.pranks,.13);AU.playEvent('jump',auXY());
      Casebook.event('mischief',a.pranks);
      if(a.pranks===3){
        a.falling=true;a.fallFrom={...a.pose};a.dropStart=a.s;
        a.dropout=1.68+.035*a.pose.height;
        a.plan.rush=a.v;change(a,'fall');
        Evidence.hop(a.source,'空中捣乱，客机失控');
        AU.tone(AU.now(),465,63,a.dropout,'triangle',.07);
        AU.noise(AU.now(),a.dropout,1380,.08);
      }
      return;
    }
    // There is deliberately no "next key" prompt. Unknown or early
    // presses never queue up, accelerate the jet or count as air mischief.
    if(a.stage==='panel'&&id===1){
      if(!TIDE_STRUCTURE.available(a.g.id)){leave();return;}
      change(a,'pull');AU.playEvent('door',auXY());
    }else if(a.stage==='stand'&&id===3){
      change(a,'power');
      AU.noise(AU.now(),1.82,471,.073,'lowpass');
      AU.tone(AU.now(),42,127,1.58,'triangle',.065);
    }else if(a.stage==='idle'&&id===0){
      change(a,'taxi');
    }else if(a.stage==='runway'&&id===2&&a.v>=takeSpeed&&a.s<=lastLift){
      a.launch=a.s;a.launchSpeed=a.v;change(a,'lift');
      AU.noise(AU.now(),2.42,823,.085,'lowpass');
      AU.tone(AU.now(),85,167,2.3,'triangle',.065);
    }else{
      warn(a,a.stage==='runway'&&id===2?'速度条还没变绿':'没有反应');return;
    }
    a.lights|=1<<id;
    AU.tone(AU.now(),555,762,.116,'triangle',.052);
  }
  function approach(v,target,rate){
    return v+clamp(target-v,-rate,rate);
  }
  const takeSpeed=21,maxSpeed=26,lastLift=196,touchdown=328;
  function taxi(a,dt){
    const m=G3.flightInput(),{plan,d}=a;
    const bend=d<plan.one+turn?plan.one:plan.two;
    const remaining=bend-d,corner=remaining<=.01&&d<plan.end;
    const wheel=m.turn>.38;
    const cap=d<plan.back?10.8:corner?10.2:Math.min(18,10+Math.max(0,remaining)*.43);
    a.turn=remaining<19&&d>=plan.back;
    // Stop before a bend if the player hasn't applied steering. A second
    // straight and a second bend still require control all the way to the runway.
    const rolling=m.drive>.08&&(!corner||wheel);
    const braking=m.drive<-.08;
    const speed=rolling?Math.min(cap*m.drive,!wheel&&remaining>0?Math.sqrt(28*remaining):cap):0;
    a.v=approach(a.v,speed,(braking?22:rolling?8:12)*dt);
    let next=Math.min(d+a.v*dt,plan.end);
    if(!wheel&&next>bend&&d<=bend){next=bend;a.v=0;}
    if(!wheel&&corner){next=d;a.v=0;}
    const steer=a.turn||d<plan.back?0:m.turn;
    const off=clamp(a.offset+steer*a.v*dt*.175,-2.85,2.85)*Math.exp(-(a.turn?3.8:.98)*dt);
    const p=ground(a.g,plan,next,off);
    a.waiting=TIDE_AIRFIELD.occupied(a.pose,p,true);
    if(a.waiting){a.v=0;return a.pose;}
    a.d=next;a.offset=off;
    if(next>=plan.end){
      a.turn=false;a.offset=0;change(a,'runway');
      return runwayPose(a.s);
    }
    return p;
  }
  function roll(a,dt){
    const {drive,turn}=G3.flightInput();
    // Missing the lift window gives a controlled stop and a fresh run.
    // No amount of ground input can start the fatal path.
    if(a.stage==='retry'){
      if(a.v>0)a.v=Math.max(0,a.v-12*dt);
      else a.v=Math.max(-16,a.v-9*dt);
      a.s+=a.v*dt;
      if(a.s<=a.plan.start){a.s=a.plan.start;a.v=0;change(a,'runway');}
    }else{
      a.v=approach(a.v,maxSpeed*Math.max(0,drive),(drive>0?7.4:drive<0?21:10)*dt);
      a.s+=a.v*dt;
      a.offset=clamp(a.offset+turn*dt*a.v*.146,-2.68,2.68);
      if(a.s>lastLift)change(a,'retry');
    }
    a.offset*=Math.exp(-dt*1.24);
    return runwayPose(a.s,a.offset);
  }
  function fly(a,dt){
    const age=a.time-a.since;
    if(a.falling){
      const u=Math.min(1,age/a.dropout),last=a.fallFrom;
      a.s+=a.v*dt;
      const p=runwayPose(a.s,16.7*ease(u));
      p.yaw-=Math.atan(16.7*6*u*(1-u)/(a.v*a.dropout));
      p.height=last.height*(1-u*u)+3.3*Math.sin(PI*u);
      p.pitch=last.pitch-(.265+last.pitch)*ease(u);
      p.roll=last.roll*(1-u)-.466*Math.sin(PI*u)+.084*u;
      if(u>=1){a.touch=a.time;a.impactPose=p;}
      return p;
    }
    a.v=approach(a.v,26,dt*4);
    a.s+=a.v*dt;
    const rise=clamp((a.s-a.launch)/77,0,1),land=clamp((touchdown-a.s)/84,0,1);
    const p=runwayPose(a.s,a.offset*(1-ease(rise)));
    p.height=26*ease(rise)*ease(land);
    p.pitch=.234*ease(rise*4.8)*(1-ease(rise))-.154*Math.sin(PI*land);
    p.roll=(.031*Math.sin(a.time*1.4)+.126*a.lean*Math.sin(a.time*3.7))*ease(rise*3)*ease(land*1.6);
    if(!a.airborne&&p.height>.65){
      a.airborne=true;change(a,'air');
      Evidence.begin('runaway',a.g.flight+' · 驾驶舱捣乱',a.source);
      Evidence.hop(a.source,'客机离地');Casebook.event('airborne',a.g.id);
    }
    if(a.s>=touchdown){
      a.s=touchdown;a.airborne=false;a.landed=true;change(a,'landed');
      Casebook.event('airborne',null);
      AU.playEvent('door',auXY());C3.kick(.15,.12);
      return runwayPose(touchdown);
    }
    return p;
  }
  function returnTrip(a,dt){
    // Rejoin the same taxiway curve as arriving traffic. No fatal timeout.
    if(a.stage==='landed'){
      a.v=Math.sqrt(Math.max(100,26*26-10*(a.s-touchdown)));
      a.s+=a.v*dt;
      if(a.s>=386){
        a.s=386;a.homeTime=0;change(a,'home');
      }
      return runwayPose(a.s);
    }
    if(a.stage==='home'){
      const next=a.homeTime+dt*2.24;
      const p=TIDE_AIRFIELD.returnPath(next,zero-a.g.axis+r);
      a.waiting=!!p&&TIDE_AIRFIELD.occupied(a.pose,p);
      if(a.waiting)return a.pose;
      a.homeTime=next;
      if(p)return p;
      a.inward=0;change(a,'park');
    }
    const remaining=turn+apron-r-69-a.inward;
    a.v=Math.min(13.84,Math.sqrt(Math.max(.04,11.6*remaining)));
    a.inward+=dt*a.v;
    const q=Math.min(quarter,a.inward/r);
    const [x,z]=world(a.g.axis-r+Math.sin(q)*r,apron-r+r*Math.cos(q)-Math.max(0,a.inward-turn));
    if(a.inward>=turn+apron-r-69){change(a,'docking');return ground(a.g,a.plan,0);}
    return {x,z,yaw:-t.yaw-quarter+q,height:0,pitch:0,roll:0};
  }
  function crashPose(a){
    const t=a.time-a.touch,q=Math.min(1,t/skid),k=ease(t/.44);
    const p=runwayPose(a.s+a.v*skid*q*(1-.5*q),16.7);
    p.crush=k;p.pitch=a.impactPose.pitch*(1-k);p.roll=.084+.055*Math.sin(PI*q);
    p.yaw+=.036*Math.sin(PI*q);
    return p;
  }
  function point(p){
    return {x:p.x,z:p.z,y:1.03,base:floor,scope:'street',dx:-Math.sin(p.yaw),dz:-Math.cos(p.yaw)};
  }
  function impact(a,p){
    if(a.hit||!a.airborne)return;
    a.hit=true;a.stage='crash';
    // A fatal hit cannot be cancelled by a dash, catch invulnerability or
    // pausing. The single blast owns the nearby damage as well as its effects.
    G.lives=0;
    const at=point(p);
    at.x+=at.dx*7.8;at.z+=at.dz*7.8;
    a.blast=new V(at.x,2.1,at.z);
    at.fromRat=true;
    Evidence.within(a.source,()=>{
      CITYDAMAGE.record('aircraft',at,false,true,a.source);
      Evidence.hop(a.source,'坠地爆炸');
      // Same detonation as a stand accident. Freeze the ignition point in
      // street coordinates while the wreck slides past it.
      TIDE_WRECKAGE.rupture(a.m.hull.matrix,at,{skid,distance:a.plan.rush*skid*.5});
      a.m.hull.visible=a.m.shadow.visible=false;
      CX.blast(at.x*TILE,at.z*TILE,0,{R:8.4*TILE,power:2.05,from:'aircraft',source:a.source});
    });
    AU.duck(.78,.62);
    C3.kick(1.4,.47);
    Casebook.event('crash',a.g.id);
  }
  function update(dt){
    const a=ride;
    if(!a||G.over||dt<=0||CITYUI.isOpen())return;
    a.time+=dt;rat.inv=Math.max(rat.inv,.8);rat.vx=rat.vy=0;rat.pushed=null;
    const {m,g}=a;
    if(a.stage==='panel')return;
    const age=a.time-a.since;
    if(a.stage==='pull'){
      if(age<pre)return;
      if(!detach(a)){ride=null;return;}
    }
    if(a.stage==='bridge'){
      TIDE_STRUCTURE.retract(g.id,ease((a.time-a.since)/1.78));
      if(a.time-a.since>=1.78){change(a,'stand');sfx.click();}
    }else if(a.stage==='docking'){
      TIDE_STRUCTURE.retract(g.id,1-ease(age/1.79));
      if(age>=1.79){redock(a);return;}
    }else if(a.stage==='power'&&age>=1.52){
      change(a,'idle');
    }
    a.lean+=(a.pranks-a.lean)*(1-Math.exp(-5*dt));
    let p=a.pose;
    if(a.hit)p=crashPose(a);
    else if(a.stage==='taxi')p=taxi(a,dt);
    else if(['runway','retry'].includes(a.stage))p=roll(a,dt);
    else if(['lift','air','fall'].includes(a.stage))p=fly(a,dt);
    else if(a.landed&&a.stage!=='docking')p=returnTrip(a,dt);
    a.pose=p;
    const fall=a.touch==null?-Infinity:a.time-a.touch;
    if(a.falling&&!a.hush&&age>=a.dropout-.6){a.hush=true;AU.duck(.5,.95);}
    const k=p.crush||0;
    const y=base+floor*ease(a.d)+p.height+2.029*Math.sin(p.pitch)-2.05*k;
    const bob=Math.sin(31*a.time)*.013*ease(a.v/16)*(1-k);
    m.hull.position.set(p.x,y+bob,p.z);
    m.hull.rotation.set(p.pitch,p.yaw,p.roll,'YXZ');
    m.hull.updateMatrix();
    if(fall>=0)impact(a,p);
    m.shadow.position.set(p.x,.064,p.z);m.shadow.rotation.y=p.yaw;
    m.shadow.scale.set(1-.018*p.height-.58*k,1,1-.018*p.height);
    if(fall>=0&&fall<skid&&a.time>=(a.nextSpark||0)){
      a.nextSpark=a.time+.13;
      const at=point(p);
      const side=a.skidSide=-(a.skidSide||1);
      const scrape={...at,x:at.x+3.74*side*at.dz,z:at.z-3.74*side*at.dx,y:.19};
      WRECK3.plume(scrape,'dust',1.1,1.58);WRECK3.scatter(scrape,'fire',12,1.86);
      Evidence.within(a.source,()=>CITYDAMAGE.area(at,3.55,true,{cars:false}));
    }
    seat.copy(a.local).applyMatrix4(m.hull.matrix);
    rat.x=seat.x*TILE;rat.y=seat.z*TILE;rat.ang=-quarter-p.yaw;
    a.y=Math.max(.01,seat.y);
    if(fall>=0){
      if(fall>=skid&&a.stage==='crash'){
        a.stage='burning';
        WRECK3.scar(point(p),'metal');
      }
      if(fall>=cutoff&&!G.over){
        a.stage='over';
        gameOver(false,'airCrash');
      }
    }
  }
  function hero(group){
    if(ride?.hit)group.visible=false;
  }
  // Pull out of the window first. Stopped aircraft hold their camera, and
  // all following positions come from the actual moving frame.
  function camera(cam){
    const a=ride;if(!a||a.stage==='panel')return;
    const dt=a.time-a.since,age=a.touch==null?-2:a.time-a.touch;
    const enter=a.stage==='pull'?ease((dt-.07)/.65):1;
    if(a.stage==='pull'){
      const k=ease((dt-.53)/(pre-.53));
      eye.set(t.x0+a.g.axis-26.04*k,base+2.16+12.54*k,t.y0+58.67-2.88*k);
      aim.set(t.x0+a.g.axis,base+.69,t.y0+56.75+12.25*k);
    }else{
      const p=a.pose,spin=ease(a.d/a.plan.back);
      const air=ease((p.height||0)/11);
      const reveal=ease((age-.78)/3.91);
      const angle=-2.04+1.81*spin-.36*air-.85*ease((age+.8)/2)-.59*reveal;
      const length=29.2+10.6*spin+2.3*air;
      const e=p.yaw+angle,h=base+p.height*.86;
      eye.set(p.x+Math.sin(e)*length,h+14.7+4.9*spin-8.1*air,p.z+Math.cos(e)*length);
      aim.set(p.x-6*spin*Math.sin(p.yaw),h+.56,p.z-6*spin*Math.cos(p.yaw));
      if(a.blast){
        const focus=.5*ease(age/.36);
        const dx=(a.blast.x-p.x)*focus,dz=(a.blast.z-p.z)*focus;
        aim.x+=dx;aim.z+=dz;aim.y+=2.55*ease(age/1.2);
        eye.x+=dx;eye.z+=dz;
        const rise=ease((age+.02)/.55);
        aim.y+=5.6*rise-6.9*reveal;
        eye.y+=23.4*reveal;
        eye.x+=Math.sin(e)*15*rise;eye.z+=Math.cos(e)*15*rise;
        eye.y+=7.5*rise+.7*Math.sin(54*age)*Math.max(0,1-age/.65);
      }else if(!Tide.reducedMotion){
        const beat=clamp((a.time-a.beat)/.32,0,1);
        eye.y+=.38*Math.sin(2*PI*beat)*(1-beat);
      }
    }
    look.setFromRotationMatrix(cameraMatrix.lookAt(eye,aim,cam.up));
    cam.position.lerp(eye,enter);cam.quaternion.slerp(look,enter);
  }
  const labels={panel:'停靠中',pull:'舱门关闭',bridge:'廊桥收回中',stand:'已脱桥',power:'启动中',idle:'动力就绪',
    taxi:'滑行',runway:'跑道',retry:'滑跑中止',lift:'抬头',air:'已离地',fall:'失控',crash:'坠地',burning:'坠毁',
    landed:'平安着陆',home:'返回机坪',park:'进入机位',docking:'廊桥接驳中',over:'坠毁'};
  function status(){return labels[ride?.stage]||'';}
  function hud(){
    const a=ride;if(!a)return null;
    let line='';
    if(a.warning>a.time)line=a.message;
    else if(a.waiting)line='等待前机通过';
    else if(a.stage==='taxi'){
      const distance=Math.ceil(a.plan.end-a.d);
      line=a.turn?'右弯   →   '+distance+' m':(a.d<a.plan.back?'推出机位':'距跑道')+'   '+distance+' m';
    }else if(a.stage==='runway')line='滑跑余量   '+Math.max(0,Math.round(lastLift-a.s))+' m';
    else if(a.stage==='retry')line='返回起点';
    else if(a.stage==='air')line=a.pranks?'摇晃   '+a.pranks+' / 3':'平稳飞行';
    else if(a.stage==='home'||a.stage==='park')line='地勤接管';
    return {name:a.g.flight,stage:a.stage,state:status(),keys:TIDE_DECK.keys,chosen:a.chosen,
      lit:a.lights,blink:a.time-a.press<.22,wrong:a.warning>a.time,hint:line,exit:canLeave(a),hit:!!a.hit,
      air:a.airborne||!!a.falling,alt:Math.max(0,Math.round(a.pose?.height||0)),
      speed:Math.abs(a.pose?.speed||a.v),top:maxSpeed,green:takeSpeed/maxSpeed};
  }
  function markers(){
    const list=TIDE_WRECKAGE.markers();
    for(const m of model.values())if(m.hull.visible){
      const pos=m.hull.position;
      list.push([pos.x,pos.z,m.hull.rotation.y,Math.max(0,pos.y-base)]);
    }
    return list;
  }
  return {build,reset,start,update,camera,hero,markers,choose,interact,leave,hud,status,
    active:()=>!!ride,state:()=>ride,fatal:()=>!!ride?.hit};
})();
