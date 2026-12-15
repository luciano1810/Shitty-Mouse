// The wheelhouse, crew and cargo all share the moving deck's frame.
const TIDE_CAPSIZE=(()=>{
  'use strict';
  const {Kit,branch,PI}=TIDE_KIT;
  const V=THREE.Vector3,E=THREE.Euler,rot=new E(0,0,0,'YXZ'),temp=new V(),offset=new V();
  const {crate:u,post,cabin,wheel,y:floor}=TIDE_VESSEL.deck;
  const v=.04,walk=4.91,tidy=6.67,back=5.57,delay=.42;
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const empty=()=>({u:post,v:0,phase:'watch',age:0,away:false,speed:0,spill:0});
  let guard=empty(),wreck=null,spillAt=-100,slide=0;
  const crateAngle=()=>guard.spill*1.53;
  const underway=b=>!wreck&&b.berth<0&&b.f>.006&&b.f<.993;
  const near=r=>!!r&&!r.upper&&Math.hypot(r.u-u,r.v-v)<1.62;
  const inside=r=>!!r&&!r.upper&&r.u<cabin[1]-.04&&Math.abs(r.v)<1.96;
  const atHelm=r=>inside(r)&&r.u<wheel+1.26&&Math.abs(r.v)<1.03;
  function watch(b,dt){
    if(wreck||dt<=0)return;
    const g=guard,t=G.t-spillAt;
    if(t>delay+walk+tidy+back){
      if(g.phase!=='watch')guard=empty();
      door(dt);
      return;
    }
    const prev=g.u;
    g.age=t;
    const returnTime=t-delay-walk-tidy;
    g.phase=t<delay?'notice':t<delay+walk?'walk':returnTime<0?'tidy':'return';
    const k=returnTime>=0?1-ease(returnTime/back):ease((t-delay)/walk);
    g.u=post+(u-.96-post)*k;
    // Use the edge of the aisle to pass the mouse. At the stern the
    // worker stands beside the spill, clear of the approach to the box.
    g.v=.575*ease(k/.13);
    g.speed=(g.u-prev)/dt;
    g.away=g.u>post+1.36&&underway(b);
    g.spill=ease(t/.54)*(1-ease((returnTime+1.55)/1.38));
    door(dt);
  }
  function door(dt){
    const r=TIDE_FERRY.passenger();
    const clear=r&&!r.upper&&Math.abs(r.v)<1.29&&r.u<cabin[1]+.73;
    // Keep the panels clear of a returning mouse's tail until it has
    // left the jamb. The guard still bars entry from the public side.
    slide=clamp(slide+(guard.away||clear?dt:-dt)*3.8,0,1);
  }
  function knock(b,r){
    if(!underway(b)||!near(r)||guard.phase!=='watch'||G.over||G3.paused||G3.catchState())return;
    spillAt=G.t;
    guard.phase='notice';
    const now=AU.now();
    AU.noise(now,.28,1760,.112,'bandpass');
    for(let j=0;j<5;j++)AU.tone(now+.04+j*.109,246+61*j,75+29*j,.133,'triangle',.074);
    C3.kick(.17,.15);
  }
  function use(b,r){
    if(!underway(b)||G.over||G3.paused||G3.catchState()||!r)return;
    if(near(r)){knock(b,r);return;}
    if(!atHelm(r)||!guard.away)return;
    const source=Evidence.begin('shipwreck','潮声号 · 驾驶室大乱',null,b);
    Evidence.hop(source,'撞翻甲板货箱，值班船员离岗');
    Evidence.hop(source,'闯入驾驶室捣乱');
    wreck={clock:G.t,t:0,fatal:false,charged:false,splash:0,source};
    rat.vx=rat.vy=rat.charge=rat.dashT=0;rat.sprinting=rat.charging=false;
    AU.tone(AU.now(),187,117,1.46,'triangle',.125);
    AU.tone(AU.now()+.43,254,173,.89,'sine',.084);
    C3.kick(.19,.23);
  }
  function evolve(){
    const w=wreck,t=w.t=G.t-w.clock;
    // Glide a little farther along this same stretch of channel. Decelerate
    // to rest without moving to a second model or a predetermined accident.
    const coast=Math.min(1,t/2.24);
    const b=TIDE_FERRY.sample(TIDE_FERRY.clock(w.clock)+2.24*coast*(1-.5*coast));
    b.berth=-1;
    const pop=ease(t/1.47),swell=Math.sin(Math.min(1,t/2.6)*PI);
    b.roll=.12*Math.sin(6.6*t)*swell-.17*swell+.96*ease((t-1.45)/3.65);
    b.pitch=.059*swell*Math.sin(t*5.72)-.52*ease((t-1.82)/3.44);
    b.y+=.18*pop*Math.sin(5.7*t)-.14*pop-.89*ease((t-1.36)/2.5)-12.37*ease((t-3.16)/3.41);
    b.throttle=1-coast;
    rot.set(b.roll,b.yaw,b.pitch,'YXZ');
    return b;
  }
  function feet(b,r){
    const p=temp.set(r.u,TIDE_FERRY.deck.y,r.v).applyEuler(rot);
    rat.x=(b.x+p.x)*TILE;rat.y=(b.z+p.z)*TILE;r.y=b.y+p.y;
  }
  function step(b,r){
    const w=wreck,t=w.t;
    const pulses=[[1.36,4.76,2.91,2.8],[1.68,3.42,2.44,2.1],[2.13,4.1,-1.73,1.6],
      [2.77,3,1.6,1.5],[3.12,.17,1.93,1.52],[3.44,-.6,-1.9,1.9],
      [3.76,-1.4,.32,2.3],[4.17,-2.92,1.18,1.64],[4.58,-4.65,-.19,2.2],[5.31,-4.22,-.55,1.6]];
    while(w.splash<pulses.length&&t>=pulses[w.splash][0]){
      const [,a,c,size]=pulses[w.splash++];
      const p=offset.set(a*2.43,0,c*1.69).applyAxisAngle(up,b.yaw);
      WRECK3.plume({x:b.x+p.x,z:b.z+p.z,y:.1,base:.055,scope:'street'},'water',1.02,size*1.3);
      AU.noise(AU.now(),.97,990+size*370,.082*size,'lowpass');
      if(w.splash===1){
        C3.kick(.72,.29);Evidence.hop(w.source,'潮声号失去平衡，船身侧翻');
        AU.tone(AU.now(),89,28,1.56,'sine',.147);
      }
    }
    if(!w.fatal&&t>=2.8&&r.y+HERO3.active.body.height<.055){
      w.fatal=true;G.lives=0;
      rat.vx=rat.vy=rat.charge=rat.dashT=0;rat.sprinting=rat.charging=false;
      Evidence.hop(w.source,'随船没入水中');
      AU.duck(2.9,.91);
      AU.noise(AU.now(),2.58,342,.48,'lowpass');
    }
    if(!w.charged&&w.fatal&&t>=5.94){
      w.charged=true;
      Evidence.within(w.source,CITYDAMAGE.record,'ferry',{x:b.x,y:.06,z:b.z,base:0,scope:'street'},false,true,w.source);
      Casebook.event('shipwreck');
    }
    if(w.charged&&t>=7.27)gameOver(false,'shipwreck');
  }
  const up=new V(0,1,0),q=new THREE.Quaternion();
  function hero(group,b){
    if(!wreck)return;
    group.quaternion.premultiply(q.setFromEuler(rot).multiply(new THREE.Quaternion().setFromAxisAngle(up,-b.yaw)));
  }
  const eye=new V(),look=new V(),saved=new THREE.Quaternion();
  function camera(cam,b){
    if(!wreck)return;
    const t=wreck.t,mix=ease(t/1.58),sink=ease((t-2.1)/3.91);
    const yaw=C3.yaw+.83*ease((t-.36)/3.2);
    const dist=(C3.dist+19.8-2.75*sink)*.61/Math.tan(cam.fov*PI/360);
    const a=C3.pitch*.73+.078;
    look.set(b.x,1.91-1.66*sink,b.z);
    eye.set(Math.sin(yaw)*Math.cos(a)*dist,Math.sin(a)*dist,Math.cos(yaw)*Math.cos(a)*dist).add(look);
    saved.copy(cam.quaternion);
    cam.position.lerp(eye,mix);
    cam.lookAt(look);cam.quaternion.slerp(saved,1-mix);cam.updateMatrixWorld(true);
  }
  function build(parent,g){
    const yellow=0xffb821,cream=0xfff3d5,red=0xed5b2d,blue=0x0c3d51;
    // Keep the same visible crew member on this deck. He is not a street
    // NPC and never enters the island's population or the pursuit grid.
    const worker=spawnNPC('guard',0,0,{seed:npcHash32('tidebay-ferry')});
    Object.assign(worker.look,{top:'uniform',shirt:'#e6f0ea',pants:'#193950',hatKind:'guardcap',
      hat:'#182e48',hatColor:'#182e48',hasUmb:false,prop:'none',pattern:'solid',phone:false,scale:1});
    worker.look.sig=npcLookKey(worker.look);
    const sailor=RIGHUMAN.createHuman(worker.look);
    const stance=branch(g,'潮声号 · 值班船员');
    stance.add(sailor.group);
    const shadow=new Kit(stance,0);
    shadow.ellipse(0,.005,0,.54,.009,.49,0x273441,'shadow');shadow.finish();
    const door=branch(g,'驾驶室舱门',cabin[1],floor+.003,0);
    // The two halves slide into the side jambs.
    const halves=[];
    for(const side of [-1,1]){
      const part=branch(door,'移门'),leaf=new Kit(part,0);
      leaf.box(0,.502,0,.069,1,.839,0xebe9da,'metal');
      leaf.box(0,1.43,0,.041,.89,.839,0x85b4b9,'tint');
      leaf.box(.041,.816,-.297*side,.056,.213,.038,blue);
      for(const s of [-1,1])leaf.box(0,1.007,.407*s,.058,1.98,.033,blue);
      leaf.box(0,.317,0,.077,.093,.839,0x128585);leaf.finish();halves.push(part);
    }
    const crate=branch(g,'水果箱',u,floor+.003,v),box=new Kit(crate,0);
    for(const s of [-1,1]){
      box.box(s*.341,.249,0,.065,.48,1.012,0xbd7943,'wood');
      for(let j=0;j<3;j++)box.box(0,.092+j*.157,s*.489,.66,.128,.056,j===1?0xe0a463:0xb76e39,'wood');
      for(const e of [-1,1])box.box(s*.292,.264,e*.439,.066,.536,.069,0xe0aa60,'wood');
    }
    box.box(0,.034,0,.667,.064,.94,0xa26842,'wood');
    box.box(-.379,.263,0,.012,.284,.432,cream);
    box.ellipse(-.398,.255,0,.026,.18,.178,red,'gloss');
    box.ellipse(-.401,.348,-.043,.03,.043,.108,0x448644,'gloss',0,0,.2);box.finish();
    const fruit=[];
    for(let i=0;i<14;i++){
      const item=branch(g,'橘子'),k=new Kit(item,0);
      const r=.081+(i%4)*.006;
      k.ellipse(0,0,0,2*r,1.91*r,r*2,i%3?0xff9522:yellow,'gloss');
      k.ellipse(.035,r*.88,.018,.096,.027,.042,0x479248,'gloss',.2,0,.21);
      k.finish();fruit.push({item,r});
    }
    let prev=0;
    const surface=branch(parent,'潮声号 · 水花与漂浮物');
    const floating=[],spray=[];
    for(let i=0;i<3;i++){
      const f=branch(surface,'漂浮物'),k=new Kit(f,0);
      if(!i){
        for(let j=0;j<28;j++){
          const a=j*PI/14;
          k.box(.45*Math.cos(a),0,.45*Math.sin(a),.178,.152,.114,j%7<2?0xffedcc:red,'rubber',-a);
        }
      }else for(let j=-1;j<=1;j++)k.box(0,0,j*.155,1.27,.067,.143,j?0x996849:0xc59964,'wood');
      k.finish();floating.push(f);
    }
    for(let i=0;i<13;i++){
      const f=branch(surface,'气泡'),k=new Kit(f,0);
      for(let j=0;j<13;j++){
        const a=2.39996*j+2*i,scale=.095+.09*Math.sin(j*7.47+i*3);
        k.ellipse(.38*Math.cos(a),0,.29*Math.sin(a),.12+scale,.078+scale*.22,.07+scale*.6,0xd8fafb,'glass',-a);
      }
      k.finish();spray.push(f);
    }
    return (b,visible)=>{
      surface.visible=visible&&!!wreck;
      if(!visible)return;
      const t=wreck?.t??0,dt=clamp(G.t-prev,0,.05),h=guard;
      prev=G.t;
      for(const [i,leaf] of halves.entries()){
        leaf.position.z=(i?1:-1)*(.421+.425*ease(slide));
        leaf.scale.z=1-.95*ease(slide);
        leaf.visible=slide<1;
      }
      // As the crate rolls over, keep its low corner on deck and the
      // leading rim behind the original contact face, clear of the mouse.
      const tilt=crateAngle();
      crate.rotation.z=tilt;
      crate.position.set(u+.54*Math.sin(tilt)-.37*(1-Math.cos(tilt)),floor+.005+.374*Math.sin(tilt),v);
      for(const [i,{item,r}] of fruit.entries()){
        const angle=1.93*i,shift=.18+.72*(i%5)/4;
        const a=ease((h.age-i*.017)/(.53+.19*(i%4)))*(1-ease((h.age-delay-walk-tidy+1.65-(i%4)*.1)/1.28));
        const x=u+((i%3)-1)*.188,z=v+((i%5)-2)*.174;
        item.position.set(x-a*(.97+shift*1.31),floor+.005+r+(.37+(i%2)*.091)*(1-a)+.28*Math.abs(Math.sin(5.7*a)),
          z*(1-a)+a*Math.sin(angle)*1.32);
        item.rotation.z=a*(4+i*.629);
      }
      worker.state=wreck?'panic':h.phase==='tidy'?'watch':Math.abs(h.speed)>.13?'walk':'idle';
      worker.vx=h.speed*TILE;worker.vy=0;worker.lookDown=h.phase==='tidy'?.57:.19;
      const jump=ease((t-.51)/1.61);
      stance.position.set(h.u,floor+.005+Math.sin(jump*PI)*1.29,h.v-jump*5.14);
      stance.rotation.y=PI*.5-PI*ease((h.age-delay-walk-tidy+.19)/.53)*(1-ease((h.age-delay-walk-tidy-back+.45)/.43))
        +.13*Math.sin(G.t*2.1);
      sailor.update(worker,dt);
      stance.visible=!wreck||jump<1;
      if(!wreck)return;
      surface.position.set(b.x,.073,b.z);surface.rotation.y=b.yaw;
      for(const [i,f] of floating.entries()){
        const age=t-2.67-.47*i;f.visible=age>0;
        if(!f.visible)continue;
        const a=3.82+i*2.63,d=1.57+age*1.28;
        f.position.set(d*Math.cos(a),.061*Math.sin(3.68*t+i)-.128*(1-ease(age/.54)),d*Math.sin(a));
        f.rotation.set(.17*Math.cos(4*t+i),i+age*.53,.12*Math.sin(3.6*t),'YXZ');
      }
      for(const [i,f] of spray.entries()){
        const age=t-1.31-i*.115;
        f.visible=age>0;
        if(!f.visible)continue;
        const a=i*2.4,d=(1.35+.65*Math.sin(i*12.3))*(.2+ease(age/1.6))+.16*age;
        f.position.set(Math.cos(a)*d*4.1,.016*Math.sin(i+t*5.1),Math.sin(a)*d);
        f.rotation.y=a+t*.58;
        f.scale.setScalar((.81+.5*Math.sin(6*t+i))*ease(age/.3)*(1-.85*ease((age-2.12)/3.91)));
      }
    };
  }
  return {use,evolve,feet,step,build,hero,camera,underway,watch,knock,inside,atHelm,crateAngle,
    away:()=>guard.away,guard:()=>guard,active:()=>!!wreck,fatal:()=>!!wreck?.fatal,
    open:()=>ease(slide),complete:()=>!!wreck?.charged,reset(){guard=empty();wreck=null;spillAt=-100;slide=0;}};
})();
