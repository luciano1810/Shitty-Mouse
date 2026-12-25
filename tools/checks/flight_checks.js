// Editor-only adapter. Set up the same existing passenger in T1 for either
// test scene. Every interaction and steering change then comes from the UI.
(()=>{
  const {inspect,readback}=Tide,t=TIDE_SITE.terminal;
  let gate=null,faults=[],passed=0,training=false,trace=null;
  const fail=(q,label,data)=>{if(q)passed++;else faults.push(label+' '+JSON.stringify(data??'').slice(0,260));};
  function stand(u,v){
    rat.x=(t.x0+u)*TILE;rat.y=(t.y0+v)*TILE;rat.ang=-Math.PI/2;
    rat.vx=rat.vy=0;rat.inv=40;rat.path=[];
    C3.yaw=0;C3.pitch=.36;C3.snap();
  }
  function prepare(n){
    gate=TIDE_T1.gates[n];training=true;trace=null;
    if(!TIDE_FRAME.inside())fail(CITYGAME.enterBuilding(t.id,1),'enter departures');
    rat.inv=40;rat.hidden=rat.cd=0;G.evt=null;G.evtNext=9999;G.evtT=0;
    const s=TIDE_AIRPORT.state();
    fail(!('boarding' in s||'ticket' in s||'screened' in s),'no mouse documents');
    fail(!TIDE_RUNAWAY.active()&&TIDE_STRUCTURE.available(gate.id),'must board docked aircraft');
    fail(!TIDE_RUNAWAY.start(gate),'cannot fly from terminal');
    stand(gate.axis,60.14);
    fail(!TIDE_DECK.use(n?'01':'02'),'other aircraft out of reach');
    for(let i=0;i<45;i++)CONTACT3.move(rat,0,-.037*TILE,11);
    fail(rat.y/TILE-t.y0>59,'closed door blocks walking',rat.y/TILE-t.y0);
    stand(gate.axis,59.73);
  }
  function paper(i){
    const n=gate.id==='01'?0:1;
    const xy=[[n?39.96:8.08,16.32],[28.41,30.34],[gate.x+.89,51.25],[gate.axis+.43,82.08]][i];
    stand(xy[0],xy[1]+.58);
    const p=CITYGAME.current().plan;
    const choice=TIDE_AIRPORT.nearby(p).find(x=>x.ref.service==='leaflet');
    fail(choice,'page in reach at '+i,[xy,gate.id]);
  }
  function cab(){
    const s=TIDE_AIRPORT.state();
    fail(s.decks[gate.id]?.k>.89,'sliding door open');
    stand(gate.axis,59.62);
    for(let i=0;i<99&&rat.y/TILE-t.y0>57.81;i++)CONTACT3.move(rat,0,-.035*TILE,11);
    C3.snap();
    const z=rat.y/TILE-t.y0;
    fail(z<58.42&&z>57&&!TIDE_RUNAWAY.active(),'walk in without departing',[z,s.decks]);
  }
  function checkFlight(safe){
    const a=TIDE_RUNAWAY.state(),c=Casebook.snapshot().challenges.find(q=>q[0]==='crash');
    const log=trace||{};
    fail(log.peak>10&&!log.early,'takeoff before mischief',log);
    fail(log.separation>20,'other traffic yields',log);
    fail(log.jump<2.31,'continuous aircraft movement',log);
    if(safe){
      fail(!G.over&&!a&&!c?.[3]&&G.lives===1&&log.actions===1,'single errant press is recoverable');
      fail(TIDE_STRUCTURE.available(gate.id)&&TIDE_FRAME.inside(),'same door reopened');
    }else{
      fail(a?.hit&&a.pranks===3&&c?.[3]&&G.over&&G.lives===0&&G.deathBy==='airCrash','flight settles after third airborne action');
      const wrecks=TIDE_WRECKAGE.stats();
      fail(wrecks.length===1&&wrecks[0].crater&&wrecks[0].sections===11,'one real crash site');
      fail(TIDE_T1.gates.every(g=>TIDE_STRUCTURE.available(g.id)===(gate.id!==g.id)),'one empty gate');
      fail(G.pursuit.loss===Evidence.report().accounted,'flight ledger');
    }
    console.log('flight trace',gate.id,JSON.stringify(log));
    training=false;
  }
  let tour=null,watch=null;
  const passengers=()=>(G.npcs||[]).filter(n=>n.tripT1);
  function walkSetup(n){
    if(!TIDE_FRAME.inside())fail(CITYGAME.enterBuilding(t.id,1),'enter departures on foot test');
    gate=TIDE_T1.gates[n];
    const lane=TIDE_T1.screening[n?2:0];
    const s=TIDE_AIRPORT.state();
    G.evt=null;G.evtNext=9999;G.evtT=0;PlayInput.clear();
    stand(lane,18.47);rat.inv=0;rat.hidden=0;rat.ang=Math.PI/2;
    C3.yaw=Math.PI;C3.pitch=.211;C3.snap();
    const p=CITYGAME.current().plan;
    fail(!s.seated&&TIDE_STRUCTURE.available(gate.id),'docked before walk',gate.id);
    fail(!['checkin','screen','board'].some(service=>TIDE_AIRPORT.use({airport:true,service,gate:gate.id})),
      'no player check-in, scan or reader action');
    fail(!('ticket' in s||'screened' in s||'boarding' in s),'mouse state has no pass');
    fail(!TIDE_AIRPORT.nearby(p).some(t=>['checkin','screen','board'].includes(t.ref.service)),'no boarding prompt');
    tour={lane,gate:gate.id,maxStep:0,climb:0,walk:0,entrances:[],locations:[],closed:[],ticks:0,last:null};
    if(!watch)watch={last:new Map(),crossed:new Map(),samples:0,jump:0,positions:[],seen:[]};
  }
  // Read the animated leaves directly. Approval in a passenger's state
  // alone would not catch a closed or stuck door being walked through.
  function passage(id,x){
    const room=CITYGAME.current().plan;
    const hall=R3.scene.getObjectByName('白帆机场 T1 / '+room.programLabel);
    const name=id?'登机口 '+id:'安检通道';
    const gate=hall?.children.find(o=>o.name===name&&Math.abs(o.position.x-x)<.01);
    const leaves=gate?.children.filter(o=>o.name==='自动滑门');
    if(leaves?.length!==2)return {width:null,green:false};
    const [left,right]=leaves;
    const width=right.position.x-left.position.x-(id?2.549:2.93)*.5;
    return {z:gate.position.z,width:+width.toFixed(3),green:!!gate.getObjectByName('通行')?.visible};
  }
  // Each leaf travels 25.4% of the frame width. Measure the resulting
  // clear span with 1 mm tolerance, and allow for the inner stiles and bag.
  function clearsDoor(p,reader,center,u){
    const full=2*.254*(reader?2.549:2.93);
    return p.green&&Math.abs(p.width-full)<.001&&Math.abs(u-center)+.34<p.width*.5;
  }
  Tide.clearsDoor=clearsDoor;
  function through(n,id,x,u,v,last){
    const p=passage(id,x),key=id?'reader':'security';
    // 以门模型所在平面截取这一步的轨迹。远处乘客一次低频更新可能已经越过门几厘米。
    const f=(p.z-last.v)/(v-last.v),cross=last.u+(u-last.u)*f;
    const log=watch.crossed.get(n)||{};
    log[key]={...p,x:cross,from:[last.u,last.v],to:[u,v]};
    watch.crossed.set(n,log);
    fail(f>=0&&f<=1&&clearsDoor(p,!!id,x,cross),'NPC clears open '+key,log);
  }
  function walkFrame(result){
    const s=TIDE_AIRPORT.state(),x=rat.x/TILE-t.x0,z=rat.y/TILE-t.y0;
    const q=tour,y=CITYGAME.floorBaseY()+CONTACT3.heightAt(rat.x/TILE,rat.y/TILE);
    const prev=q.last;
    if(!q.meshError){
      try{Tide.jetwayGround?.t1(gate,x,z,prev);}
      catch(e){q.meshError=e.message;fail(false,'T1 treads',[e.message,e.stack]);}
    }
    if(prev){
      const step=Math.hypot(x-prev.x,z-prev.z);
      q.maxStep=Math.max(q.maxStep,step);
      q.climb=Math.max(q.climb,Math.abs(y-prev.y));
      q.walk+=step;
      for(const [v,label,gateId,lane] of [[22.5,'security',null,q.lane],[41.415,'reader',gate.id,gate.x]]){
        if(prev.z<v&&z>=v){
          q.entrances.push(label);
          const p=passage(gateId,lane);
          if(!TIDE_PASSENGERS.request(gateId,lane,v)&&!p.green&&p.width===0)q.closed.push(label);
        }
      }
    }
    const here=s.inCabin?'cabin':s.walkGate?'bridge':'hall';
    if(here!==q.locations.at(-1))q.locations.push(here);
    q.ticks++;q.last={x,y,z};
    result.foot={x,z,y,cabin:s.inCabin,gate:s.walkGate,stage:here};
  }
  const walks=[],trips=[];
  function walkDone(){
    const q=tour;delete q.last;
    Tide.jetwayGround?.t1Done(gate);
    fail(q.walk>82&&q.maxStep<.38&&q.climb<.10,'unbroken walk through '+q.gate,q);
    fail(q.entrances.join()==='security,reader'&&q.closed.length===2,'walk below both closed gates',q);
    fail(q.locations.join()==='hall,bridge,cabin,bridge,hall','forward and reverse thresholds',q);
    fail(!TIDE_AIRPORT.state().luggage?.scan,'no automatic scan');
    walks.push(q);tour=null;
    console.log('T1 walk',JSON.stringify(q));
  }
  function observe(result){
    const rows=[];
    for(const n of passengers()){
      const q=n.tripT1,u=n.x/TILE-t.x0,v=n.y/TILE-t.y0;
      const last=watch.last.get(n);
      if(last){
        const jump=Math.hypot(u-last.u,v-last.v);
        if(watch.jump<jump){watch.jump=jump;watch.positions=[q.gate,q.index,u,v];}
        if(last.v<22.5&&v>=22.5){
          fail(q.ticket===q.gate&&q.screened,'pass issued and screened before crossing');
          through(n,null,q.lane,u,v,last);
        }
        if(last.v<41.415&&v>=41.415){
          fail(q.ticket===q.gate&&q.verified,'pass verified before boarding');
          through(n,q.gate,TIDE_T1.gates.find(g=>g.id===q.gate).x,u,v,last);
        }
      }
      watch.last.set(n,{u,v});
      const state=q.path[q.index]?.[2]||'';
      const status=[q.gate,q.index,+u.toFixed(2),+v.toFixed(2),n.state,q.events.join('/'),+q.wait.toFixed(1),
        n.seatMix>=.98&&!!q.seat?.occupied];
      rows.push(status);
      if(q.wait>.1&&state&&!watch.seen.includes(state))watch.seen.push(state);
    }
    watch.samples++;
    result.queue={rows,seen:watch.seen,ready:rows.length===6&&rows.every(r=>r.at(-1))};
  }
  function queueDone(){
    const rows=passengers(),seats=new Set();
    fail(rows.length===6,'six travelers on two flights',rows.length);
    for(const n of rows){
      const q=n.tripT1,o=q.seat;
      const log={gate:q.gate,ticket:q.ticket,events:q.events,doors:watch.crossed.get(n),seat:o?.plate,index:q.index,
        u:+(n.x/TILE-t.x0).toFixed(2),v:+(n.y/TILE-t.y0).toFixed(2),state:n.state,wait:q.wait,stuck:q.stuck};
      trips.push(log);
      fail(log.doors?.security&&log.doors.reader,'both thresholds crossed on foot',log);
      fail(q.gate===q.ticket&&q.events.join()==='ticket,screen,verified,cabin,sit'&&q.screened&&q.verified&&
        o?.occupied&&o.gate===q.gate&&n.seatMix>.98&&!seats.has(o)&&
        Passengers.riding(n)===TIDE_STRUCTURE.airframe(q.gate)&&n.vehicleSeat.seat===o,'NPC path and assigned seat',log);
      seats.add(o);
    }
    for(const [i,g] of TIDE_T1.gates.entries()){
      const doors=[passage(null,TIDE_T1.screening[i?3:0]),passage(g.id,g.x)];
      fail(doors.every(p=>!p.green&&p.width===0),'doors close behind passengers '+g.id,doors);
    }
    fail(watch.jump<.24,'continuous walking to seats',[watch.jump,watch.positions]);
    fail(['desk','screen','reader'].every(k=>watch.seen.includes(k)),'visible service pauses',watch.seen);
    console.log('T1 queue',JSON.stringify([watch.jump,watch.seen,trips]));
    watch=null;Tide.inspectionCamera=null;
  }
  function travelerView(kind){
    const spots={
      desk:[[11.89,6.62,11.34],[7.5,6,8.65],54],
      screen:[[38.92,6.74,18.37],[42.53,6.34,22.25],57],
      reader:[[47.78,6.46,36.57],[43.88,6.09,40.42],50],
      seats:[[50.55,4.59,75.95],[50.87,4.24,81.15],68]
    };
    const f=spots[kind];
    if(!f){Tide.inspectionCamera=null;return;}
    const [a,b,lens]=f,cam=R3.camera.clone();
    cam.position.set(t.x0+a[0],a[1],t.y0+a[2]);cam.lookAt(t.x0+b[0],b[1],t.y0+b[2]);
    cam.fov=lens;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);Tide.inspectionCamera=cam;
  }
  const handlers={pilotSetup:prepare,paper,cab,finishFlight:checkFlight,walkSetup,walkDone,queueDone,travelerView};
  Tide.inspect=(op,...args)=>{
    if(!handlers[op])return inspect(op,...args);
    try{handlers[op](...args);}catch(e){faults.push(op+' '+String(e)+' '+String(e.stack).slice(0,360));}
  };
  Tide.readback=()=>{
    const result=readback();
    if(tour)walkFrame(result);
    if(watch)observe(result);
    if(walks.length)result.samples.walks=walks;
    if(trips.length)result.samples.travelers=trips;
    if(training){
      const s=TIDE_AIRPORT.state(),a=TIDE_RUNAWAY.state();
      if(a?.pose&&!a.hit){
        trace??={peak:0,jump:0,separation:999,early:false};
        if(!a.airborne&&!a.landed&&a.pranks)trace.early=true;
        if(a.airborne&&a.pranks)trace.actions=a.pranks;
        if(trace.last)trace.jump=Math.max(trace.jump,Math.hypot(a.pose.x-trace.last.x,a.pose.z-trace.last.z,a.pose.height-trace.last.height));
        trace.last={x:a.pose.x,z:a.pose.z,height:a.pose.height};
        trace.peak=Math.max(trace.peak,a.pose.height);
        for(const b of TIDE_AIRFIELD.state().aircraft)if(Math.abs(b.height-a.pose.height)<7){
          const distance=Math.hypot(a.pose.x-b.x,a.pose.z-b.z);
          if(distance<trace.separation){
            trace.separation=distance;
            trace.closest={stage:a.stage,time:+a.time.toFixed(2),other:b.phase};
          }
        }
      }
      result.air={stage:a?.stage||'',time:a?.time||0,age:a?a.time-a.since:0,pages:s.pages.slice(),
        steer:!!a?.turn,go:a?.d||0,speed:a?.v||0,y:a?.pose?.height||0,pranks:a?.pranks||0,
        chosen:a?.chosen??-1,available:TIDE_STRUCTURE.available(gate.id),waiting:!!a?.waiting,
        missing:!!TIDE_DECK.hud()?.missing,reading:TIDE_DECK.hud()?.note?.[0]??'',focus:Interactions.focus?.t?.label||''};
    }
    result.errors.push(...faults);faults=[];result.count+=passed;
    return result;
  };
})();
