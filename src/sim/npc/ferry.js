// 固定班底随船往返。场景建立时按原顺序创建外观，不占用两岸人口名额。
function ferryCrew(deck){
  const {crate:u,post,cabin}=deck;
  const v=.04,walk=4.91,tidy=6.67,back=5.57,delay=.42;
  const ease=CityMath.smooth01;
  const empty=()=>({u:post,v:0,phase:'watch',age:0,away:false,speed:0,spill:0});
  const guard=empty();
  let spillAt=-100,slide=0;
  const crateAngle=()=>guard.spill*1.53;
  function watch(underway,dt,r){
    const g=guard,t=G.t-spillAt;
    if(t>delay+walk+tidy+back){
      if(g.phase!=='watch')Object.assign(guard,empty());
      door(dt,r);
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
    g.away=g.u>post+1.36&&underway;
    g.spill=ease(t/.54)*(1-ease((returnTime+1.55)/1.38));
    door(dt,r);
  }
  function door(dt,r){
    const clear=r&&!r.upper&&Math.abs(r.v)<1.29&&r.u<cabin[1]+.73;
    // Keep the panels clear of a returning mouse's tail until it has
    // left the jamb. The guard still bars entry from the public side.
    slide=clamp(slide+(guard.away||clear?dt:-dt)*3.8,0,1);
  }
  function spill(){
    if(guard.phase!=='watch')return false;
    spillAt=G.t;
    guard.phase='notice';
    return true;
  }
  function sailor(vehicle){
    const worker=spawnNPC('guard',0,0,{seed:npcHash32('tidebay-ferry')});
    Object.assign(worker.look,{top:'uniform',shirt:'#e6f0ea',pants:'#193950',hatKind:'guardcap',
      hat:'#182e48',hatColor:'#182e48',hasUmb:false,prop:'none',pattern:'solid',phone:false,scale:1});
    worker.look.sig=npcLookKey(worker.look);
    Passengers.board(worker,vehicle,guard);
    return worker;
  }
  function duty(worker,wreck){
    const h=guard;
    worker.state=wreck?'panic':h.phase==='tidy'?'watch':Math.abs(h.speed)>.13?'walk':'idle';
    worker.vx=h.speed*TILE;worker.vy=0;worker.lookDown=h.phase==='tidy'?.57:.19;
  }
  return {guard,watch,spill,sailor,duty,crateAngle,open:()=>ease(slide),
    v,delay,walk,tidy,back,reset(){Object.assign(guard,empty());spillAt=-100;slide=0;}};
}

function ferryGuest(vehicle,seat,i){
  const n=spawnNPC(['commuter','tourist','walker','tourist'][i%4],0,0,{seed:npcHash32('vessel-07-'+i)});
  const shirt=['#bb5a38','#1f7476','#b6a070','#3c6091','#efbd56','#864668','#478373','#e4e7d7'][i%8];
  Object.assign(n.look,{shirt,hasUmb:false,bag:false,prop:!seat.sit&&i%2?'bag':'none',
    apron:false,phone:i%3===1,takeaway:seat.sit&&i%5===0,scale:.939+.024*(i%5)});
  n.look.sig=npcLookKey(n.look);n.state='walk';n.vx=n.vy=0;n.seatMix=+seat.sit;
  n.bob=i*1.232;n.ang=Math.PI/2-seat.yaw;n.t=0;n.carries=n.look.takeaway;
  Passengers.board(n,vehicle,seat);
  return n;
}

function updateFerryGuest(n,i,t,dt,r,accident){
  const {seat}=n.vehicleSeat;
  const k=t*(.55+.056*(i%4))+i*4.31;
  const beat=(t+i*5.43)%(13+i%4);
  n.surge=.21*Math.sin(k);
  n.activity=null;
  if(!accident){
    if(n.look.takeaway&&beat<3.7){n.activity='sip';n.activityPhase=beat/3.7;}
    else if(n.look.phone&&beat<6.6){n.activity='phoneCheck';n.activityPhase=beat/6.6;}
    else if(seat.sit&&i%4===2&&beat>7){n.activity='doze';n.activityPhase=(beat-7)/(6+i%4);}
    else if(!seat.sit&&beat>5&&beat<9){n.activity='lookAround';n.activityPhase=(beat-5)/4;}
  }
  const dx=(r?.u??0)-seat.u,dz=(r?.v??0)-seat.v;
  const dist2=r&&Number(r.upper)===seat.level&&!accident?dx*dx+dz*dz:Infinity;
  // 站客在原有占位内收脚侧身，方向取船舱局部坐标。坐客只转头。
  if(!seat.sit){
    const close=dist2<1.56?CityMath.smooth01((1.56-dist2)/1.23):0;
    const amount=close?-.092*close/Math.max(.28,Math.sqrt(dist2)):0;
    const ease=accident?1:1-Math.exp(-dt*(close?9:4));
    n.yieldU=(n.yieldU||0)+(dx*amount-(n.yieldU||0))*ease;
    n.yieldV=(n.yieldV||0)+(dz*amount-(n.yieldV||0))*ease;
  }
  const near=dist2<4.6&&(Math.cos(n.ang)*dx+Math.sin(n.ang)*dz>.2||!seat.sit&&dist2<1.15);
  if(near)n.activity=null;
  n.attention=near?.31:0;
  const angle=near?Math.atan2(dz,dx)-n.ang:.31*Math.sin(k*.71);
  n.gazeOffset=(n.gazeOffset||0)+(clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-1.01,1.01)-
    (n.gazeOffset||0))*(1-Math.exp(-dt*6));
  n.lookDown=near?.56:n.activity==='phoneCheck'?.36:.08+.065*Math.cos(k);
  n.bob+=dt*(1.87+.06*(i%5));
  const state=accident?'panic':'walk';
  n.t=n.state===state?n.t+dt:0;n.state=state;
  return k;
}
