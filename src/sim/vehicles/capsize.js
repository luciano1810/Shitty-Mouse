// 船身侧翻和沉没均沿原航程演进。声画、定损与结局由事件接收方处理。
function ferryAccident(service,deck,crew,events){
  const {crate:u,cabin,wheel}=deck;
  const {v,guard}=crew, ease=CityMath.smooth01;
  let wreck=null;
  const underway=b=>!wreck&&b.berth<0&&b.f>.006&&b.f<.993;
  const near=r=>!!r&&!r.upper&&Math.hypot(r.u-u,r.v-v)<1.62;
  const inside=r=>!!r&&!r.upper&&r.u<cabin[1]-.04&&Math.abs(r.v)<1.96;
  const atHelm=r=>inside(r)&&r.u<wheel+1.26&&Math.abs(r.v)<1.03;
  function watch(b,dt,r){
    if(!wreck)crew.watch(underway(b),dt,r);
  }
  function knock(b,r){
    if(underway(b)&&near(r)&&!G.over&&events.allowed()&&crew.spill())events.spill();
  }
  function stopPlayer(){
    rat.vx=rat.vy=rat.charge=rat.dashT=0;rat.sprinting=rat.charging=false;
  }
  function use(b,r){
    if(!underway(b)||G.over||!events.allowed()||!r)return;
    if(near(r)){knock(b,r);return;}
    if(!atHelm(r)||!guard.away)return;
    wreck={clock:G.t,t:0,fatal:false,charged:false,splash:0,source:events.helm(b)};
    stopPlayer();
  }
  function evolve(){
    const w=wreck,t=w.t=G.t-w.clock;
    // Glide a little farther along this same stretch of channel. Decelerate
    // to rest without moving to a second model or a predetermined accident.
    const coast=Math.min(1,t/2.24);
    const b=service.sample(service.clock(w.clock)+2.24*coast*(1-.5*coast));
    b.berth=-1;
    const pop=ease(t/1.47),swell=Math.sin(Math.min(1,t/2.6)*Math.PI);
    b.roll=.12*Math.sin(6.6*t)*swell-.17*swell+.96*ease((t-1.45)/3.65);
    b.pitch=.059*swell*Math.sin(t*5.72)-.52*ease((t-1.82)/3.44);
    b.y+=.18*pop*Math.sin(5.7*t)-.14*pop-.89*ease((t-1.36)/2.5)-12.37*ease((t-3.16)/3.41);
    b.throttle=1-coast;
    return b;
  }
  // YXZ，与船体模型一致。按局部 Z、X、Y 的次序作用到脚底。
  function feet(b,r){
    const p=b.pitch,a=b.roll,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
    const u=r.u*Math.cos(p)-deck.y*Math.sin(p),h=r.u*Math.sin(p)+deck.y*Math.cos(p);
    const v=h*Math.sin(a)+r.v*Math.cos(a);
    rat.x=(b.x+c*u+s*v)*TILE;
    rat.y=(b.z-s*u+c*v)*TILE;
    r.y=b.y+h*Math.cos(a)-r.v*Math.sin(a);
  }
  const pulses=[[1.36,4.76,2.91,2.8],[1.68,3.42,2.44,2.1],[2.13,4.1,-1.73,1.6],
    [2.77,3,1.6,1.5],[3.12,.17,1.93,1.52],[3.44,-.6,-1.9,1.9],
    [3.76,-1.4,.32,2.3],[4.17,-2.92,1.18,1.64],[4.58,-4.65,-.19,2.2],[5.31,-4.22,-.55,1.6]];
  function step(b,r){
    const w=wreck,t=w.t;
    while(w.splash<pulses.length&&t>=pulses[w.splash][0]){
      const [,a,c,size]=pulses[w.splash++];
      events.splash(b,a,c,size,w.source,w.splash===1);
    }
    if(!w.fatal&&t>=2.8&&r.y+events.body().height<.055){
      w.fatal=true;G.lives=0;
      stopPlayer();
      events.submerge(w.source);
    }
    if(!w.charged&&w.fatal&&t>=5.94){
      w.charged=true;
      events.loss(b,w.source);
    }
    if(w.charged&&t>=7.27)events.end();
  }
  return {use,evolve,feet,step,underway,watch,knock,inside,atHelm,crew,
    crateAngle:crew.crateAngle,open:crew.open,guard:()=>guard,away:()=>guard.away,
    accident:()=>wreck,active:()=>!!wreck,fatal:()=>!!wreck?.fatal,complete:()=>!!wreck?.charged,
    reset(){crew.reset();wreck=null;}};
}
