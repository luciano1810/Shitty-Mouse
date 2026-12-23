// Use two persistent mixer voices. Their pitch follows the moving hull or
// wheels, and their gain follows the ambient slider, pause and the actual ride.
let rideNoise=false;
function transportSound(live){
  const {ferry,flight}=AU.scene;
  let pitch=0,hum=0,rush=0,cutoff=300;
  if(live&&ferry.riding()){
    const b=ferry.boat(),speed=b.berth<0?Math.sin(Math.PI*b.f)*(b.throttle??1):0;
    const afloat=clamp(1+b.y*.5,0,1);
    pitch=43+26*speed+Math.sin(G.t*11)*1.4;
    hum=(.029+.042*speed)*afloat;
    rush=(.048+.119*speed)*afloat;cutoff=1320+speed*580;
  }else if(live&&flight.active()){
    const a=flight.state();
    if((a.lights&8)&&!a.hit&&a.stage!=='docking'){
      const speed=clamp(Math.abs(a.v)/26,0,1);
      const start=a.stage==='power'?clamp((a.time-a.since)/1.52,0,1):1;
      pitch=42+37*start+speed*60;
      hum=start*(.027+.036*speed);
      rush=(.087+speed*.18)*start;cutoff=710+speed*1550;
    }
  }
  if(hum||rush){
    __bridge(6,-301,0,3,0,0,pitch,pitch,hum,0,0,0,0,0);
    __bridge(6,-302,5,3,0,0,85,85,rush,0,0,0,cutoff,62);
    rideNoise=true;
  }else if(rideNoise){
    __bridge(6,-301,-1);__bridge(6,-302,-1);rideNoise=false;
  }
}
