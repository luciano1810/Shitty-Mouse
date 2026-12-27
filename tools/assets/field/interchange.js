// 望潮街换乘。使用站厅公开接口和原步行约束，记录同一趟车从到站到发车的状态。
// views validator-wall validator-bend validator-lane validator-sensor validator-through validator-break=75 validator-flip validator-leave
// views gapsteel-impact=112 gapsteel-aisle gapsteel-platform gapsteel-pile gapsteel-beam gapsteel-side gapsteel-end
// views skydeck-standing skydeck-path skydeck-strike=124 skydeck-crack skydeck-upper skydeck-return
// views interchange-entry interchange-lift interchange-first interchange-second interchange-arc interchange-hall interchange-gates interchange-stairs interchange-platform interchange-approach interchange-arrival interchange-board interchange-going interchange-after
// views interchange-sightline=18
{
  const hub=()=>CITY3D.stationIndex.hubs.get('tide');
  const state=()=>Tide.railState();
  const frame=dt=>BAYRAIL.update(dt,{player:{x:rat.x/TILE,z:rat.y/TILE},paused:false});
  function travel(x,z){
    if(!state())return;
    const n=Math.ceil(Math.hypot(x,z)/.165);
    for(let i=0;i<n&&state();i++){
      rat.vx=x*TILE/(.042*n);
      rat.vy=z*TILE/(.042*n);
      rat.ang=Math.atan2(z,x);
      BAYRAIL.move(rat,.042);
    }
    rat.vx=rat.vy=0;
    frame(1/60);
  }
  function entryWalk(a,b){
    const here=CITY3D.entryLocal(hub(),rat.x/TILE,rat.y/TILE),t=hub(),f=t.facing;
    const u=a-here.a,v=(b-here.b)*t.stairSide;
    travel(u*f.x-v*f.z,u*f.z+v*f.x);
  }
  function moveTo(u,v){
    if(!state())return;
    const s=state(),l=CITY3D.stationIndex.lineOf(s.st);
    for(let i=0;i<92&&['hall','stairs','platform'].includes(s.mode);i++){
      const a=u-s.u,b=v-s.v,r=Math.hypot(a,b);
      if(r<.047)return;
      const f=l.at(s.st.s+s.u),k=Math.min(1,.274/r);
      const before=[s.u,s.v];
      travel((a*f.dx-b*f.dz)*k,(a*f.dz+b*f.dx)*k);
      if(Math.hypot(before[0]-s.u,before[1]-s.v)<.001)break;
    }
  }
  function wait(ready,n=360){
    for(let i=0;i<n&&!ready();i++)frame(.094);
    return ready();
  }
  function choose(first){
    BAYRAIL.interact();
    const s=state();
    note('options',s.options?.map(o=>[o.key,o.to?.id]));
    if(s.mode==='choose'){
      const valid=s.options.filter(o=>o.to&&o.to.id!==s.st.id||o.to&&first);
      const next=first?valid[0]:valid.find(o=>!o.to.island&&o.to.id!==s.st.id);
      if(next)Tide.selectRail(next.key);
      else Tide.selectRail(-1);
    }
    const took=s.mode==='lift';
    if(took)wait(()=>state().mode!=='lift');
    note('chosen',[took,s.mode,s.st.id]);
    return took;
  }
  function eye(a,b,h=.9){
    const p=CITY3D.entryPoint(hub(),a,b);
    return [p.x,(state()?.y??StationEntry.street)+h,p.z];
  }
  function local(u,v,h=.9,y=state().y){
    const st=state().st,p=CITY3D.stationIndex.lineOf(st).at(st.s+u,v);
    return [p.x,y+h,p.z];
  }
  routes.validator=angle=>{
    if(angle==='wall'){
      // Reposition from a fresh run at the previously exposed blue lobby.
      const h=hub(),a=CITY3D.entryPoint(h,1.97,0);
      CITYGAME.goto(a.x-.5,a.z-.5);
      Object.assign(rat,{x:a.x*TILE,y:a.z*TILE,inv:210,vx:0,vy:0});
      if(!BAYRAIL.enter(h))throw Error('lift');
      wait(()=>BAYRAIL.state().lift?.open>.997);
      entryWalk(.21,0);BAYRAIL.interact();
      const blue=state().options.find(o=>o.to?.id==='tide-b');
      Tide.selectRail(blue.key);wait(()=>state().mode!=='lift');
      const q=StationEntry.layout(CITY3D,state().st);
      look(eye(.12*q.face,.21,1.21),eye(2.73*q.face,-.25,1.29),69);
    }
    const s=state(),st=s.st,q=StationEntry.layout(CITY3D,s.st);
    const items=st._parts.filter(o=>o.type==='turnstile');
    if(angle==='bend'){
      entryWalk(2.25*q.face,.02);
      look(eye(2.23*q.face,.87,1.36),eye(2.23*q.face,-2.51,1.23),67);
    }
    if(angle==='lane'){
      if(!q.axial){entryWalk(2.25*q.face,-2.24);entryWalk(0,-2.26);}
      entryWalk(st.door.a*1.041,st.door.b*1.041);
      check(s.mode==='hall','no lobby');
      moveTo(-2.74,-4.6);
      look(local(-3.23,-5.87,1.63),local(-.79,-3.23,.81),67);
    }
    if(angle==='sensor')look(local(-2.05,-4.29,1.45),local(-1.41,-3.62,.77),55);
    if(angle==='through'){
      moveTo(-2.74,-1.72);
      check(s.v> -2.18,'could not go through gap');
      look(local(-2.73,-1.67,.71),local(-2.75,-3.47,.59),78);
    }
    if(angle==='break'){
      moveTo(-1.07,-1.452);
      const item=items[1];check(item&&CITYDAMAGE.damage(item,10000,false,true),'no broken reader');
      look(local(-3.23,-5.87,1.63),local(-.79,-3.23,.81),67);
    }
    if(angle==='flip'){
      moveTo(-1.38,-4.57);
      look(local(-1.91,-4.77,.57),local(-1.18,-2.67,.41),68);
      check(s.v< -4.1,'hidden turnstile at '+s.v);
    }
    if(angle==='leave'){
      look(local(-3.79,-1.62,1.63),local(-1.19,-4.67,.89),73);
      BAYRAIL.reset();return;
    }
    report=()=>note('path',{u:s.u,v:s.v,st:st.id,broken:items.map(o=>!!o.broken)});
  };
  routes.gapsteel=angle=>{
    const st=CITY3D.stationIndex.levels.get('tide'),l=CITY3D.stationIndex.lineOf(st),y=st.hallHeight;
    const at=(u,v,h)=>{const a=l.at(st.s+u,v);return [a.x,h,a.z];};
    if(angle==='impact'){routes.skydeck('standing');routes.skydeck('strike');}
    const [a,b,f]=({
      impact:[[13.4,-27,y+4.9],[1,0,y-4],63],
      aisle:[[22.15,2.5,y-1.63],[1.22,1.58,y-2.6],72],
      platform:[[24.21,-4.58,y-3.8],[.63,1.22,y-5.19],64],
      pile:[[7.1,8.52,4.7],[3.81,.15,.76],65],
      beam:[[-12.45,6.55,2.36],[-6.15,1.7,.58],66],
      side:[[1.2,11.46,7.29],[.15,0,.71],61],
      end:[[3.55,1.99,15.83],[.4,.825,1.35],76]
    })[angle];
    look(at(...a),at(...b),f);
    report=()=>{
      const unsupported=BAYRAIL.passengers().filter(o=>o.visible&&!o.car&&
        Math.abs(o.y-y)<6&&Math.hypot(o.x-st.x,o.z-st.z)<18.5);
      note('left',{floating:unsupported.length,station:BAYRAIL.stationStatus(st.id)});
      check(!unsupported.length&&st._ruined,'suspended passengers');
    };
  };
  routes.skydeck=angle=>{
    const st=CITY3D.stationIndex.levels.get('tide'),p=CITY3D.stationIndex.lineOf(st),h=st.hallHeight;
    const at=(u,v,y)=>{const a=p.at(st.s+u,v);return [a.x,y,a.z];};
    if(angle==='standing'){
      const a=at(3,0,h);
      CITYGAME.goto(a[0],a[2]);Object.assign(rat,{x:a[0]*TILE,y:a[2]*TILE,vx:0,vy:0,inv:210});
    }
    if(angle==='strike'){
      for(const o of st._bearings)if(!o.broken)CITYDAMAGE.damage(o,9999,false,true);
    }
    if(angle==='path'||angle==='crack')look(at(-5.2,18.46,h+6.93),at(0,0,h-1.51),55);
    else if(angle==='upper')look(at(15,22.41,h+14),at(.12,1.41,h-4.12),57);
    else if(angle==='return')look(at(22.07,2.48,h-1.6),at(1.22,1.63,h-2.6),75);
    else look(at(14.26,-27.11,h+4.77),at(1.41,0,h-4),64);
    report=()=>note('skydeck',BAYRAIL.stationStatus(st.id));
  };
  routes.interchange=angle=>{
    if(angle==='sightline'){
      for(const step of ['entry','lift','first','second','arc','hall'])routes.interchange(step);
      const s=state(),row=s.st.gates.find(g=>g.side===s.st.side)||s.st.gates[0];
      const centre=(row.entry+row.exit)/2;
      moveTo(s.u,row.entry);moveTo(row.u-1.22,row.entry);
      look(local(row.u-3.32,centre-.26,1.31),local(row.u,centre,1.74),58);
      report=()=>note('concourse',{station:s.st.id,row});
      return;
    }
    const st=hub(),a=CITY3D.entryPoint(st,2.98,0);
    if(angle==='entry'){
      CITYGAME.goto(a.x-.5,a.z-.5);
      Object.assign(rat,{x:a.x*TILE,y:a.z*TILE,vx:0,vy:0,inv:180});
      check(BAYRAIL.enter(st),'no entrance');frame(.041);
      look(eye(5.78,-.91,1.19),eye(.05,.31,1.26),65);
    }
    const s=state();
    if(!s){note('absent',angle);return;}
    const level=s.st;
    if(angle==='lift'){
      wait(()=>BAYRAIL.state().lift?.open>.997);entryWalk(.26,0);
      look(eye(1.57,.1,1.42),eye(-.82,-.14,1.01),68);
    }
    if(angle==='first'||angle==='second'){
      const ok=choose(angle==='first');
      const q=StationEntry.layout(CITY3D,s.st);
      check(ok,'lift did not move');look(eye(-.25*q.face,.09,1.24),eye(2.59*q.face,.23,.81),73);
    }
    const q=StationEntry.layout(CITY3D,s.st);
    if(angle==='arc'){
      entryWalk(2.28*q.face,.02);
      if(!q.axial)entryWalk(2.25*q.face,-2.24);
      const d=level.door;
      look(eye(s.a,s.b,1.36),eye(d.a,d.b,.82),64);
    }
    if(angle==='hall'){
      const d=level.door;
      if(!q.axial)entryWalk(0,-2.26);
      entryWalk(d.a*1.041,d.b*1.041);
      check(s.mode==='hall','no concourse');
      look(local(s.u,s.v,1.53),local(1.03,.42,1.54),73);
    }
    const v=level.side*RailSection.station.stairV;
    if(angle==='gates'){
      moveTo(s.u,v);moveTo(3.48,v);
      look(local(s.u-2.46,s.v-.34,1.04),local(6.83,v,.81),69);
    }
    if(angle==='stairs'){
      moveTo(10.93,v);
      check(s.mode==='stairs','missed stairs');
      look(local(s.u-.75,s.v,1.68),local(16.93,v,1,level.y+RailSection.station.platformY),66);
    }
    if(angle==='platform'){
      moveTo(16.34,v);moveTo(16.89,s.dir*4.11);moveTo(RailSection.profile.spacing,s.dir*4.11);
      check(s.mode==='platform','no platform');
      look(local(s.u+2.73,s.v+.13,1.44),local(s.u-6,s.dir*2.68,.89),65);
    }
    if(angle==='approach'||angle==='arrival'){
      if(s.mode==='platform'){
        const arrived=angle==='arrival';
        wait(()=>{const a=BAYRAIL.state();return arrived?a.open&&a.remaining>2:!a.open&&a.eta<2.5;},1100);
      }
      look(local(s.u+1.17,s.dir*5,1.27),local(s.u-.24,s.dir*2.03,1.19),71);
    }
    if(angle==='board'||angle==='going'){
      if(s.mode==='platform')moveTo(s.u,s.dir*1.12);
      check(s.mode==='train','not aboard');
      if(s.mode==='train'){
        const car=()=>s.train.cars[Math.round(s.along/RailSection.profile.spacing)+1]||s.train.cars[1];
        const at=(x,y,z)=>new THREE.Vector3(x,y,z).applyEuler(new THREE.Euler(car().rotation.x,car().rotation.y,car().rotation.z,'YXZ')).add(car().position).toArray();
        if(angle==='going'){
          wait(()=>!s.train.open);for(let j=0;j<17;j++)frame(.1);
        }
        look(at(.42,1.64,angle==='going'?-.26:1.08*s.dir),at(2.44,1.59,.081),66);
      }else look(local(s.u+1,s.v,1.56),local(0,.04,1.09),60);
    }
    if(angle==='after'){
      note('last',BAYRAIL.state());
      const target=level;
      BAYRAIL.reset();
      if(target._bearings?.length)for(const o of target._bearings)if(!o.broken)CITYDAMAGE.damage(o,9999,false,true);
      const p=CITY3D.stationIndex.lineOf(target).at(target.s);
      look([p.x+5.43,p.y+3.28,p.z+8.18],[p.x,p.y+1.2,p.z],68);
      report=()=>note('station',BAYRAIL.stationStatus(target.id));
    }else report=()=>note('rail',BAYRAIL.state());
  };
}
