// 作业不依赖镜头。卸料时按原车身在场地坐标中的姿态发射，首次接触由外层交给破坏系统。
function worksiteMachines({plan,grade},state,{released,spawn,contact,retire}){
  const loads=[];
  const cycle=3.5;
  const discharge={
    wheelLoader:[0,1.56,-3.23,0,-2.35],excavator:[.22,2.18,4.1,-.9,2.35],
    roadRoller:[0,.36,-2.47,.15,-3.42],dumpTruck:[-3.68,1.77,0,-2.58,.92],
    concreteMixer:[0,1.54,3.72,0,3.61],pumpTruck:[-13,16.38,-.24,1.22,-.45]
  };
  function release(o){
    const [dx,h,dz,vx,vz]=discharge[o.type],side=Math.abs(vz)>=Math.abs(vx);
    const mix=o.type==='concreteMixer'||o.type==='pumpTruck';
    const [x,z]=plan.local(o.x0,o.z0);
    const cause=released(o,mix);
    for(let i=-2;i<=2;i++){
      const load={source:o,cause,mix,r:.17+.024*(i&1),t:0,bounces:0,
        x:x+dx+(side?i*.24:0),y:grade+h+Math.abs(i)*.095,z:z+dz+(side?0:i*.24),
        vx:vx+(side?i*.31:0),vy:mix?-.75:1.64,vz:vz+(side?0:i*.31),rx:0,rz:0};
      loads.push(load);
      spawn(load);
    }
  }
  function advance(dt){
    state.time+=dt;
    if(!state.mast.broken)state.slew=-.021+.143*Math.sin(state.time*.118);
    for(const o of state.vehicles){
      if(o.broken||!o.run)continue;
      const was=o.run;
      o.run=Math.max(0,o.run-dt);
      if(was>2.32&&o.run<=2.32)release(o);
    }
    for(let i=loads.length-1;i>=0;i--){
      const l=loads[i];
      l.t+=dt;l.vy-=9.81*dt;
      l.x+=l.vx*dt;l.y+=l.vy*dt;l.z+=l.vz*dt;
      l.rx+=dt*l.vz/l.r;l.rz-=dt*l.vx/l.r;
      let done=l.t>3.25;
      if(l.y<grade+l.r){
        l.y=grade+l.r;l.vy=Math.abs(l.vy)*.31;l.vx*=.81;l.vz*=.81;
        done=done||l.mix||++l.bounces>3;
      }
      const [x,z]=plan.world(l.x,l.z);
      if(done||contact(l,x,z)){
        retire(l,x,z);
        loads.splice(i,1);
      }
    }
  }
  function reset(){
    state.slew=state.time=0;
    loads.length=0;
    for(const o of state.vehicles)o.run=0;
  }
  return {advance,reset,operate:o=>{o.run=cycle;},pulse:o=>Math.sin(o.run*Math.PI/cycle)};
}
