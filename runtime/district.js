// An ordinary regional challenge. Only successful player actions on the
// two room floors count. No quest props, accept command or minigame.
const TIDE_DISTRICT=(()=>{
  'use strict';
  const {rooms,gate}=TIDE_SITE.plant;
  let phase,visited,previous,started,blocks,broken,total,completed,legacy,show,cause;
  let queue=[],falling=[],bursts=[],cursor=0,serial=0,nextSound=0,shock=0,fatal=false,yardHit=false;
  function reset(){
    for(const item of falling)restore(item);
    queue=[];falling=[];bursts=[];cursor=serial=nextSound=shock=0;
    fatal=yardHit=false;
    phase='ready';visited=[false,false];previous=null;started=0;
    blocks=[];broken=total=completed=0;legacy=false;show=cause=null;
  }
  const near=()=>!G.inBuilding&&!G.floor&&!G.inPipe&&!rat.deck&&TIDE_SITE.plantZone(rat.x/TILE,rat.y/TILE);
  const target=()=>{
    const room=rooms[visited.findIndex(v=>!v)];
    return room?[room[0],room[1],'白帆核电站 · '+room[2]]:[gate[0],gate[1]+3,'白帆核电站 · 南门'];
  };
  function drop(){
    if(!near()||G3.catchState()||phase==='wave'||phase==='done'||BAYRAIL.active())return null;
    const x=rat.x/TILE,z=rat.y/TILE;
    const i=rooms.findIndex(([u,v,_,w,d])=>Math.abs(x-u)<w*.5&&Math.abs(z-v)<d*.5);
    if(i<0||visited[i])return null;
    visited[i]=true;
    phase=visited.every(Boolean)?'escape':'inside';
    previous=[x,z];
    return phase==='escape'?'两处都闯了祸 · 从南门跑出去':rooms[i][2]+'  1 / 2';
  }
  function exitGate(){
    if(!near()||G3.catchState()){previous=null;return;}
    const x=rat.x/TILE,z=rat.y/TILE,prev=previous;
    previous=[x,z];
    if(!prev)return;
    const threshold=gate[1]+1.4;
    // Intersect the player's actual movement segment with the gate.
    if(prev[1]>threshold||z<=threshold||Math.hypot(x-prev[0],z-prev[1])>3)return;
    const t=(threshold-prev[1])/(z-prev[1]);
    if(Math.abs(prev[0]+(x-prev[0])*t-gate[0])<3.95)startWave();
  }
  // One continuous front. Its clock also drives the depth shader and the
  // camera so the visible edge and the first moving facade always agree.
  const origin=[gate[0]+8,111],ignition=1.02,opening=7.1,westCut=13.38,returnAt=19.86;
  const ease=n=>n<=0?0:n>=1?1:n*n*(3-2*n);
  // Spend the most screen time in the occupied streets, cross water quickly.
  const track=[[ignition,0],[5.38,201],[7.2,553],[12.6,980],[13.88,1231],[17.94,1482],[19.32,1690]];
  function front(age){
    for(let j=1;j<track.length;j++){
      const [at,r]=track[j];
      if(age>at)continue;
      const [last,base]=track[j-1];
      return base+(r-base)*(age-last)/(at-last);
    }
    return track.at(-1)[1]+(age-track.at(-1)[0])*150;
  }
  const cues=[
    [.65,rooms[1],5,8],[ignition,origin,6,25],
    [1.22,TIDE_SITE.plant.domes[0],8,13],[1.38,TIDE_SITE.plant.towers[0],8,16],
    [1.52,TIDE_SITE.plant.domes[1],7,12],[1.68,TIDE_SITE.plant.towers[1],10,17],
    [1.83,rooms[0],3,9],[2.07,[gate[0]-26,104],2,11]
  ];
  function plot(b){
    const x=b.airport?b.cx:(b.x0+b.x1+1)*.5,z=b.airport?b.cy:(b.y0+b.y1+1)*.5;
    const w=b.w||b.x1-b.x0+1,d=b.d||b.y1-b.y0+1;
    const height=b.height||b.floorCount*3||8;
    // First contact is at the closest facade, not the middle of the lot.
    const range=Math.hypot(Math.max(0,Math.abs(x-origin[0])-w*.5),Math.max(0,Math.abs(z-origin[1])-d*.5));
    return {x,z,b,range,height,size:Math.min(19,Math.max(6,Math.sqrt(w*d)*.61+height*.13))};
  }
  function startWave(){
    const all=new Map(CITY3D.districts.map(d=>[d.id,{d,left:0,done:false}]));
    for(const b of CITY3D.allBuildings){
      const p=plot(b);
      p.block=all.get(b.district)||all.get(CITY3D.districtAt(p.x,p.z)?.id)||all.get('oldtown');
      p.block.left++;
      queue.push(p);
    }
    queue.sort((a,b)=>a.range-b.range);
    blocks=[...all.values()].filter(q=>q.left||q.d.id==='oldtown');
    total=queue.length;
    cause=Evidence.begin('cityWave','白帆核电站 · 全城连锁爆炸',null,{x:origin[0],z:origin[1]});
    Evidence.hop(cause,'值班室和汽机大厅都闯了祸');
    phase='wave';started=G.t;
    rat.dashT=0;rat.charging=false;rat.vx=rat.vy=0;
    rat.inv=Math.max(2,rat.inv);
    sfx.warn();
    show={x:origin[0],z:origin[1],u:0,age:0,name:TIDE_SITE.plant.name,opening:true,last:0};
  }
  function burst(x,z,y,size,main=false,lot=null){
    bursts.push({x,z,y,size,born:G.t,seed:++serial,lot});
    if(main||G.t>=nextSound){
      nextSound=G.t+(lot?.48:.34);
      shock=G.t;
      sfx.blast({power:main?2:lot?.66:1.06,noGlass:true,noChain:!main});
      if(main)sfx.thunder();
    }
  }
  function account(p){
    broken++;p.block.left--;
  }
  function hit(p){
    if(CITYBREACH.ruined(p.b.id)){account(p);return;}
    const dir=Math.atan2(p.z-origin[1],p.x-origin[0]);
    const duration=.76+Math.min(.91,p.height*.012)+.14*(.5+.5*Math.sin(p.x*7+p.z));
    // Model both kinds of building. The small houses are instances scattered
    // across several mesh batches, the larger blocks have one group per lot.
    const shell=CB3.buildingAt(p.b.id)?.group,rows=CBAY.shellFor(p.b.id);
    falling.push({p,shell,rows,born:G.t,dir,duration,moved:false});
    if(Math.hypot(show.x-p.x,show.z-p.z)<248)
      burst(p.x,p.z,Math.min(10,p.height*.39),p.size,false,[p.b.w,p.b.d,p.height,duration]);
  }
  const pivot=new THREE.Matrix4(),tilt=new THREE.Matrix4(),axis=new THREE.Vector3(),fall=new THREE.Matrix4();
  function restore({shell,rows,moved}){
    if(!moved)return;
    if(shell){shell.matrix.identity();shell.matrixWorldNeedsUpdate=true;}
    if(rows)CBAY.moveShell(rows,null);
  }
  function settle(){
    for(let i=falling.length-1;i>=0;i--){
      const item=falling[i],{p,shell,rows,dir,born,duration}=item;
      const u=(G.t-born)/duration;
      if(u<1){
        if((!rows&&!shell)||Math.abs(show.x-p.x)>362||Math.abs(show.z-p.z)>420)continue;
        // First lean away from the front, then lose height at the base.
        // Keep the floor spacing and the roof line intact as they descend.
        const f=u*u,lean=ease(u*1.23)*Math.min(.41,12/p.height);
        axis.set(Math.sin(dir),0,-Math.cos(dir));
        tilt.makeRotationAxis(axis,lean);
        fall.makeTranslation(p.x,-p.height*f*.98,p.z).multiply(tilt)
          .multiply(pivot.makeTranslation(-p.x,0,-p.z));
        if(shell){shell.matrix.copy(fall);shell.matrixWorldNeedsUpdate=true;}
        if(rows)CBAY.moveShell(rows,fall);
        item.moved=true;
        continue;
      }
      if(shell){shell.matrix.identity();shell.matrixWorldNeedsUpdate=true;}
      Evidence.within(cause,CITYBREACH.sweep,p.b);
      if(CITYBREACH.ruined(p.b.id))account(p);
      falling.splice(i,1);
    }
  }
  function oldTown(){
    if(legacy)return;
    legacy=true;
    let removed=0;
    for(const f of [0,1]){
      const grid=MAP[f]?.grid;
      if(!grid)continue;
      for(let j=0;j<CITY3D.LEGACY.h;j++)for(let i=0;i<CITY3D.LEGACY.w;i++){
        if(grid[j]?.[i]!=='#')continue;
        grid[j][i]=f?'*':'x';removed++;
        if(G.wallHp)delete G.wallHp[f*ROWS*COLS+j*COLS+i];
      }
      CITYDAMAGE.dirtyFloor(f);
    }
    // No unbounded debris or per-wall sound effects at a distance.
    G.wallsBroken=(G.wallsBroken||0)+removed;
    W3.invalidateWalls();TideDynamics.invalidate();CITYUI.invalidateDamage();
  }
  function focus(age){
    show.last=show.age;show.age=age;
    show.opening=age<opening;show.ending=age>=returnAt;
    if(show.opening||show.ending){
      show.x=origin[0];show.z=origin[1];
      show.name=TIDE_SITE.plant.name;
      show.u=show.ending?Math.min(1,(age-returnAt)/1.9):age/opening;
      return;
    }
    if(age<westCut){
      const u=(age-opening)/(westCut-opening);
      show.u=u;show.x=811-263*u;show.z=135+8*u;
    }else{
      const u=(age-westCut)/(returnAt-westCut);
      show.u=u;show.x=204-122*u;show.z=184-15*u;
    }
    show.name=CITY3D.districtAt(show.x,show.z)?.name||'潮湾市';
  }
  function tick(dt){
    if(phase==='escape'&&dt>0)exitGate();
    if(phase!=='wave'||dt<=0)return;
    rat.inv=Math.max(2,rat.inv);
    const age=G.t-started,radius=front(age);
    focus(age);
    bursts=bursts.filter(b=>G.t-b.born<4.5);
    for(const [at,[x,z],y,size] of cues){
      if(show.last<at&&age>=at)burst(x,z,y,size,at===ignition);
    }
    if(!fatal&&radius>=Math.hypot(rat.x/TILE-origin[0],rat.y/TILE-origin[1])){
      fatal=true;G.lives=0;
      rat.charge=rat.dashT=rat.vx=rat.vy=0;
      rat.charging=rat.sprinting=false;
      Evidence.hop(cause,'冲击波越过南门');
      AU.duck(.51,.58);
    }
    while(cursor<queue.length&&queue[cursor].range<=radius)hit(queue[cursor++]);
    settle();
    const tower=TIDE_SITE.yard.tower;
    if(!yardHit&&radius>=Math.hypot(origin[0]-tower.x,origin[1]-tower.z)){
      yardHit=true;
      Evidence.within(cause,SITE3.sweep);
    }
    if(!legacy&&radius>=Math.hypot(origin[0]-51,origin[1]-56))oldTown();
    for(const q of blocks){
      if(q.done||q.left||q.d.id==='oldtown'&&!legacy||q.d.id==='industrial'&&!yardHit)continue;
      q.done=true;completed++;
    }
    if(!show.ending||show.u<1||broken!==total||!legacy||!yardHit||completed!==blocks.length)return;
    phase='done';
    Casebook.event('cityWave');
    gameOver(false,'nuclear');
  }
  function fx(){
    if(phase!=='wave'&&phase!=='done')return null;
    const nearby=bursts.filter(b=>Math.hypot(b.x-show.x,b.z-show.z)<226);
    const hits=nearby.map(b=>[b.x,b.z,b.y,b.size,G.t-b.born,b.seed,b.lot]);
    return {age:show.age-ignition,x:origin[0],z:origin[1],front:Math.max(0,front(show.age)),
      opening:show.opening,ending:show.ending,hits};
  }
  function summary(){
    if(phase==='done')return '全城已损毁';
    if(phase==='escape')return '跑出南门';
    if(phase==='wave')return completed+' / '+blocks.length+' 区';
    return visited.filter(Boolean).length+' / 2 处';
  }
  const gone=()=>phase==='done'||phase==='wave'&&G.t-started>=2.97;
  function status(){
    return {phase,visited,target:target(),legacy,gone:gone(),count:broken,total,completed,regions:blocks.length,
      districts:blocks.filter(q=>q.done).map(q=>[q.d.labelX,q.d.labelY,q.d.name])};
  }
  function hud(){
    return phase==='wave'?{kind:'wave',title:show.name,fatal,regions:blocks.length,text:summary()+'  ·  '+broken+' / '+total+' 栋',
      progress:broken/Math.max(total,1)}:null;
  }
  function camera(cam){
    if(!show)return;
    const {x,z,age,u}=show;
    // Stay in a single take from intact roofs through the flash, the
    // neighbouring blocks and the rolling crown. Allow for the user's FOV.
    const lens=.52/Math.tan(cam.fov*Math.PI/360);
    const kick=shock>0?Math.max(0,1-(G.t-shock)*2.9):0;
    if(show.ending){
      const a=-.21-.12*u,dist=(178+6*u)*lens;
      cam.position.set(x-19+Math.sin(a)*dist,61+4*u,z+Math.cos(a)*dist);
      cam.lookAt(x-19,49,z);
    }else if(show.opening){
      const pull=ease((age-.88)/3.72),arc=ease(age/opening);
      const a=.39-.58*arc,dist=(87+64*pull+8*arc)*lens;
      const target=x-6-13*pull;
      cam.position.set(target+Math.sin(a)*dist,34+4*arc,z+Math.cos(a)*dist);
      cam.lookAt(target,16+29*pull+3*arc,z);
    }else{
      if(age<westCut){
        // Look down the row of towers with the smaller shops in front.
        cam.position.set(x-28+44*u,78-26*u,z-(162-22*u)*lens);
        cam.lookAt(x,33-7*u,z);
      }else{
        // Now low enough to see windows, awnings and separate roof ridges.
        cam.position.set(x-54+32*u,38-13*u,z+(91-17*u)*lens);
        cam.lookAt(x,13-6*u,z);
      }
    }
    const shake=kick*(age<1.31?1.38:.5);
    cam.position.x+=shake*Math.sin(age*49);
    cam.position.y+=shake*Math.sin(age*41);
    cam.updateMatrixWorld(true);
  }
  reset();
  return {tick,reset,drop,status,hud,summary,target,near,camera,gone,fx,active:()=>phase==='wave',
    fatal:()=>fatal,done:()=>phase==='done',show:()=>show};
})();
