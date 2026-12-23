// 同一架靠桥航班从推出机位到重新靠桥（或撞击）只由驾驶挑战推进。
function pilotMotion(field,terminal,actions){
  const {world,axis,rw:runway,apronV:apron,survey}=field;
  const {s:zero,t:lane}=survey(...terminal.origin);
  const ease=CityMath.smooth01,PI=Math.PI,quarter=PI/2,skid=1.14;
  const r=field.turn,turn=r*quarter;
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
      return {x,z,yaw:-terminal.yaw-q,height:0,pitch:0,roll:0};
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
    return {x,z,yaw:-terminal.yaw-3*quarter,height:0,pitch:0,roll:0};
  }
  function change(a,stage){
    a.stage=stage;a.since=a.time;a.message='';a.warning=0;
  }
  function approach(v,target,rate){
    return v+clamp(target-v,-rate,rate);
  }
  const takeSpeed=21,maxSpeed=26,lastLift=196,touchdown=328;
  function taxi(a,dt){
    const m=actions.input(),{plan,d}=a;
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
    a.waiting=actions.occupied(a.pose,p,true);
    if(a.waiting){a.v=0;return a.pose;}
    a.d=next;a.offset=off;
    if(next>=plan.end){
      a.turn=false;a.offset=0;change(a,'runway');
      return runwayPose(a.s);
    }
    return p;
  }
  function roll(a,dt){
    const {drive,turn}=actions.input();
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
      actions.airborne(a);
    }
    if(a.s>=touchdown){
      a.s=touchdown;a.airborne=false;a.landed=true;change(a,'landed');
      actions.landed(a);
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
      const p=actions.returnPath(next,zero-a.g.axis+r);
      a.waiting=!!p&&actions.occupied(a.pose,p);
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
    return {x,z,yaw:-terminal.yaw-quarter+q,height:0,pitch:0,roll:0};
  }
  function crashPose(a){
    const t=a.time-a.touch,q=Math.min(1,t/skid),k=ease(t/.44);
    const p=runwayPose(a.s+a.v*skid*q*(1-.5*q),16.7);
    p.crush=k;p.pitch=a.impactPose.pitch*(1-k);p.roll=.084+.055*Math.sin(PI*q);
    p.yaw+=.036*Math.sin(PI*q);
    return p;
  }
  function advance(a,dt){
    a.lean+=(a.pranks-a.lean)*(1-Math.exp(-5*dt));
    let p=a.pose;
    if(a.hit)p=crashPose(a);
    else if(a.stage==='taxi')p=taxi(a,dt);
    else if(['runway','retry'].includes(a.stage))p=roll(a,dt);
    else if(['lift','air','fall'].includes(a.stage))p=fly(a,dt);
    else if(a.landed&&a.stage!=='docking')p=returnTrip(a,dt);
    a.pose=p;
    return p;
  }
  return {route,ground,change,advance,takeSpeed,maxSpeed,lastLift,skid};
}
