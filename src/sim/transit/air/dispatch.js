// 航班按各自的相位运行。驾驶挑战需要占用跑道时，进近航班复飞，等候航班继续等待。
function runwayDispatch(runway,flights,airTraffic){
  const {survey,north,turn,offset}=runway;
  const dist2=(x,z,p)=>CityMath.dist2(x,z,p.x,p.z);
  function occupied(before,p,entering=false){
    if(!before)return false;
    if(entering){
      const {s,t}=survey(p.x,p.z);
      // A crossing jet may be moving away from this point yet still be
      // ahead on the shared strip. Wait until its whole route is clear.
      if(t<41&&s<=north+turn+4&&airTraffic.some(o=>o.height<10&&
          o.phase!=='复飞'&&o.t<offset+3&&o.t>=-6&&o.s>=-64&&o.s<292))return true;
    }
    return airTraffic.some(other=>other.height<9&&dist2(p.x,p.z,other)<34*34&&
      dist2(before.x,before.z,other)>dist2(p.x,p.z,other));
  }
  function returnPath(after,stopS){
    const p=flights.place(flights.exitTime+after);
    if(p.phase==='通过机坪'&&p.s<=stopS)return null;
    return p;
  }
  return {occupied,returnPath};
}

function flightSlot(flights,index){
  let shift=0,divert=null;
  const epoch=flights.apronTime+index*flights.duration*.5;
  // A player may wait or brake indefinitely. Reserve a moving gap,
  // never a fixed number of seconds from the first cockpit interaction.
  function yieldToPilot(t,dt,pilot){
    const now=t+epoch+shift;
    if(divert){
      if(t>=divert.until){
        shift=flights.rejoin.time-t-epoch;
        divert=null;
      }
      return;
    }
    if(!pilot)return;
    const a=flights.place(now);
    // New inbound flights fly over an occupied strip. Airframes already
    // taxiing finish their turn and defer to a player ahead of them.
    if(a.phase==='进近'&&a.s< -64){
      const end=flights.rejoin;
      divert={from:a,start:t,until:t+(end.s-a.s)/55};
    }else if(a.holding){
      // Keep the queue outside the bend for the entire roll, including a
      // stop and second attempt. It can clear as the player taxis home.
      if(pilot.d>=pilot.plan.two-26&&!pilot.landed)shift-=dt;
      else shift+=flights.release-((now%flights.duration)+flights.duration)%flights.duration;
    }else if(pilot.pose&&!pilot.hit&&a.height<1&&pilot.pose.height<7){
      const dx=pilot.pose.x-a.x,dz=pilot.pose.z-a.z;
      const ahead=-Math.sin(a.yaw)*dx-Math.cos(a.yaw)*dz;
      const sideways=Math.abs(Math.cos(a.yaw)*dx-Math.sin(a.yaw)*dz);
      if(ahead>0&&ahead<36&&sideways<12&&pilot.d>=pilot.plan.back-1&&!pilot.waiting)shift-=dt;
    }
  }
  return {yieldToPilot, time:t=>t+epoch+shift, get diversion(){return divert;},
    reset(){shift=0;divert=null;}};
}
