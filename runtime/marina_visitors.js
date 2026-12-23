// 帆影汇 · 只在北翼与花园近景出场的旅客。演员使用市民骨架，
// 不加入 G.npcs、交互候选或接触表，售票、导览与同行逻辑仍由原场景负责。
const TIDE_MARINA_VISITORS=(()=>{
  'use strict';
  const F=TIDE_MARINA_FORM,PI=Math.PI,east=PI/2,west=-east;
  let hall,garden;
  const cafes=new WeakMap();
  function build(shell){
    hall={group:TIDE_KIT.branch(shell,'1F · 北厅来客',0,.065,0),people:[]};
    garden={group:TIDE_KIT.branch(shell,'4F · 花园来客',0,F.storey*3+.012,0),people:[]};
    hall.group.visible=garden.group.visible=false;
    const fixtures=TIDE_MARINA_HALL.fixtures();
    const benches=TIDE_MARINA_GLASSHOUSE.fixtures();
    function add(area,id,x,z,yaw,kind,prop,action,opts={}){
      const seed=npcHash32('marina/visitors/'+id);
      const p={id,x,z,yaw,kind,prop,action,seed,phase:(seed%1979)/100,...opts};
      if(p.tag){
        const list=area===hall?fixtures:benches;
        const item=list.find(q=>q.tag===p.tag&&Math.abs(q.x-x)<=q.w/2+.86&&Math.abs(q.z-z)<=q.d/2);
        p.owner=item?.owner;
      }
      area.people.push(p);
    }
    // 客人站在柜台侧边，问询屏、售货机前留出操作位。中间换乘道及北入口保持畅通。
    add(hall,'info',1283.23,624.17,east,'staff','none','explain',
      {tag:'service',wait:[1283,621.34],uniform:true});
    add(hall,'ask',1286.19,625.51,west+.26,'tourist','bag','listen',
      {tag:'service',wait:[1285.6,627.7]});
    add(hall,'baker',1296.43,624.55,west,'chef','none','greet',
      {tag:'cafe',wait:[1297.35,627.83],uniform:true});
    add(hall,'snack',1293.25,623.64,east-.18,'shopper','shopping','browse',
      {tag:'cafe',wait:[1293.21,627.88]});
    add(hall,'rest',1284.974,631.673,east,'walker','none','phoneCheck',
      {tag:'bench',seat:.495,wait:[1286.1,632.96]});
    add(hall,'paper',1299.18,614.71,east-.12,'commuter','briefcase','browse',
      {tag:'press',wait:[1298.72,619.56]});
    add(hall,'fares',1293.22,617.2,east-.16,'commuter','none','phoneCheck',
      {tag:'rail',wait:[1293.37,620.74]});
    add(hall,'east',1303.45,619.7,0,'shopper','shopping','survey',{end:631.2,speed:1.14});
    add(hall,'west',1278.2,622.3,0,'tourist','camera','survey',{end:632.5,speed:.96});

    add(garden,'flowers',1302.737,630.207,0,'tourist','none','survey',
      {tag:'bench',seat:.537,wait:[1303.92,631.65]});
    add(garden,'reader',1310.673,630.757,0,'commuter','none','phoneCheck',
      {tag:'bench',seat:.537,wait:[1310.9,632.18]});
    add(garden,'path',1307.85,625.2,0,'walker','bag','survey',{end:630.55,speed:.79});
    add(garden,'order',1319.43,640.9,PI,'shopper','shopping','browse',
      {cafe:'bar',wait:[1315.28,641.14]});
    // 庭院南部第一排东桌。两把椅子与桌组共同旋转，桌组损坏后沿南侧空隙离开。
    for(const s of [-1,1]){
      const angle=s*east-.11;
      add(garden,'tea'+s,1322.5+.982*Math.sin(angle),661.5+.982*Math.cos(angle),angle+PI,
        s>0?'walker':'shopper','none',s>0?'sip':'meal',
        {cafe:'table',seat:.528,wait:[1322.5+s*1.1,663.23]});
    }
  }

  // 庭院随楼层载入，可破坏物的生命周期短于建筑外壳。
  function cafeOwners(){
    const plan=CITYGAME.current()?.plan;
    if(!plan||plan.level!==3)return null;
    if(!cafes.has(plan))cafes.set(plan,{
      bar:plan.objs.find(o=>o.gardenRole==='bar'),
      table:plan.objs.find(o=>o.gardenRole==='cafe'&&o.x===F.x0+69&&o.y===F.y0+24)
    });
    return cafes.get(plan);
  }
  function create(area,p){
    const a=p.actor=spawnNPC(p.kind,0,0,{seed:p.seed});
    Object.assign(a.look,{hasUmb:false,prop:p.prop,bag:false,phone:p.action==='phoneCheck',
      takeaway:false,officeCup:p.action==='sip',scale:p.seat?1:Math.min(1.045,a.look.scale)});
    if(p.uniform)Object.assign(a.look,p.kind==='chef'?
      {shirt:'#ffefd1',pants:'#233746',hatKind:'cap',hatColor:'#19716c',apron:true}:
      {shirt:'#156661',pants:'#233746',hatKind:null,accent:'#ecc27b',pattern:'solid'});
    a.look.sig=npcLookKey(a.look);
    a.carries=false;
    p.model=RIGHUMAN.createHuman(a.look);
    if(p.model.group.traverse){
      p.model.group.traverse(ch=>{if(ch.isSkinnedMesh)ch._tidePoseSrc=p.model;});
    }
    p.node=TIDE_KIT.branch(area.group,'帆影汇 · '+a.name,p.x-F.x0,0,p.z-F.y0,p.yaw);
    p.node.add(p.model.group);
    const shade=new TIDE_KIT.Kit(p.node,0);
    shade.ellipse(0,.005,0,.57,.008,.42,0x243638,'shadow');
    shade.finish();
  }
  const smooth=t=>t*t*(3-2*t);
  function hazardAt(x,z,level){
    const tile=CITY3D.TILE||40,px=x*tile,py=z*tile;
    if(G.fires && G.fires.length){
      for(const f of G.fires){
        if(f.sceneryOnly || (typeof TideFire!=='undefined' && !TideFire.local(f)))continue;
        if(Math.hypot(f.x-px,f.y-py)<155+(f.r||18))return {kind:'fire',x:f.x/tile,z:f.y/tile};
      }
    }
    if(G.poops && G.poops.length){
      for(const q of G.poops){
        if(q.debris || q.expired || q.rail || (q.floor||0)!==0 || q.deckY!=null)continue;
        if(level===3 && !G.inBuilding)continue;
        if(Math.hypot(q.x-px,q.y-py)<106)return {kind:'poop',x:q.x/tile,z:q.y/tile};
      }
    }
    return null;
  }
  function pose(p,now,dt,owner,first,level){
    let x=p.x,z=p.z,yaw=p.yaw;
    const haz=hazardAt(p.px??p.x,p.pz??p.z,level);
    const damaged=p.wait&&(!owner||owner.broken||owner._hidden||owner.destroyed||
      (owner.wreckKey&&typeof CITYDAMAGE!=='undefined'&&CITYDAMAGE.destroyed?.(owner.wreckKey)));
    if(p.end){
      // 两头各留一秒转身，起步和停步各用半秒变速。
      const len=p.end-p.z,ramp=.5,travel=len/p.speed+ramp,leg=travel+1;
      const phase=(now+p.phase)%(2*leg),back=phase>=leg,t=phase%leg;
      const u=Math.min(t,travel),d=u<ramp?p.speed*.5*u*u/ramp:
        u>travel-ramp?len-p.speed*.5*(travel-u)**2/ramp:p.speed*(u-.5*ramp);
      z+=back?len-d:d;
      yaw=(back?PI:0)+PI*smooth(Math.max(0,t-travel));
    }else if(damaged || (haz && p.wait)){
      if(p.depart==null||p.depart>now)p.depart=first?now-10:now;
      const dx=p.wait[0]-x,dz=p.wait[1]-z;
      const t=Math.min(1,(now-p.depart)*(haz?1.45:1.03)/Math.max(.1,Math.hypot(dx,dz)));
      x+=dx*t;z+=dz*t;
      yaw=Math.atan2(dx,dz);
    }else p.depart=null;
    // 无预设退避点或仍在危险范围内时，按碰撞探测选择可达的侧退位置（绝不穿柜台/穿墙/穿长椅）。
    const tile=CITY3D.TILE||40;
    const canStand=(tx,tz)=>{
      if(typeof CONTACT3==='undefined' || !CONTACT3.ready)return true;
      return !CONTACT3.blocked(tx*tile,tz*tile,11,0,1.65);
    };
    let pushX=0,pushZ=0;
    if(haz){
      const rx=x-haz.x,rz=z-haz.z,rd=Math.hypot(rx,rz)||1;
      const want=Math.max(0,(haz.kind==='fire'?3.8:2.7)-rd);
      if(want>0){
        const baseA=Math.atan2(rz,rx), distTry=Math.min(2.4,want);
        for(const off of [0,.55,-.55,1.1,-1.1,1.65,-1.65]){
          const a=baseA+off;
          const cx=x+Math.cos(a)*distTry, cz=z+Math.sin(a)*distTry;
          if(canStand(cx,cz)){pushX=cx-x;pushZ=cz-z;break;}
        }
      }
    }
    p.evadeX=(p.evadeX||0)+(pushX-(p.evadeX||0))*Math.min(1,dt*6);
    p.evadeZ=(p.evadeZ||0)+(pushZ-(p.evadeZ||0))*Math.min(1,dt*6);
    if(Math.abs(p.evadeX)+Math.abs(p.evadeZ)>.02){
      const nx=x+p.evadeX, nz=z+p.evadeZ;
      if(canStand(nx,nz)){
        x=nx;z=nz;
        if(haz)yaw=Math.atan2(p.evadeX,p.evadeZ);
      }else{
        p.evadeX*=0.4;p.evadeZ*=0.4;
      }
    }
    const a=p.actor;
    if(haz){
      if(haz.kind==='poop'){
        a.stinkUntil=Math.max(a.stinkUntil||0,now+1.2);
        a.stinkFrom={x:haz.x*tile,y:haz.z*tile};
      }
      if((p.hazSayCd||0)<now){
        p.hazSayCd=now+6;
        a.bubble={txt:haz.kind==='fire'?'着火了！快离开！':'好臭，离远点！',life:2.0,max:2.0};
      }
    }
    const dx=first?0:x-p.px,dz=first?0:z-p.pz,delta=Math.hypot(dx,dz);
    a.x=x*tile;a.y=z*tile;a.ang=east-yaw;
    a.vx=dx*tile/dt;a.vy=dz*tile/dt;
    humanStride(a,delta,dt);
    a.walkSpeed=delta*tile/dt;
    const seated=p.seat&&!damaged&&!haz,moving=a.walkSpeed>4;
    a.seatMix=seated?1:0;
    const rx=rat.x/tile-x,rz=rat.y/tile-z;
    const watch=!haz&&!moving&&rx*rx+rz*rz<5.4&&rx*Math.sin(yaw)+rz*Math.cos(yaw)>0;
    a.state=moving?'walk':watch?'curious':'routine';
    a.attention=watch?.23:0;
    a.lookDown=watch?.72:.103+.068*Math.sin(now*.76+p.phase);
    a.lookAngle=watch?Math.atan2(rz,rx):a.ang+.24*Math.sin(now*.67+p.phase);
    const cue=(now+p.phase)%(8.3+(p.seed%33)*.11);
    a.activity=!watch&&!moving&&!haz&&cue<3.6?(damaged?'survey':p.action):null;
    a.activityPhase=a.activity?cue/3.6:0;
    // 骨架的持杯层只在常规 walk 状态启用，坐姿与步速仍由 seatMix、walkSpeed 控制。
    a.cup=seated&&p.action==='sip';
    if(a.cup&&!watch)a.state='walk';
    p.node.position.set(x-F.x0,0,z-F.y0);
    p.model.group.position.y=seated?p.seat-.495:0;
    p.node.rotation.y=yaw;
    p.px=x;p.pz=z;p.last=now;
    p.model.update(a,dt);
    p.model._poseVer=(p.model._poseVer||0)+1;
  }
  function show(area,near,x,z,now,level){
    if(!near){area.group.visible=false;return;}
    const arriving=!area.group.visible;
    area.group.visible=true;
    const owners=area===garden?cafeOwners():null;
    const strict=typeof Tide!=='undefined'&&!!Tide.strictVerify;
    let budget=strict?3:1,createMs=0;
    for(const p of area.people){
      const dz=z-Math.max(p.z,Math.min(p.end||p.z,z)),d2=(p.x-x)**2+dz*dz;
      if(d2>38*38){if(p.node)p.node.visible=false;continue;}
      if(!p.node){
        if(!strict&&(budget<=0||createMs>=2.0))continue;
        if(strict&&budget<=0)continue;
        const t0=strict?0:performance.now();
        create(area,p);
        if(t0)createMs+=performance.now()-t0;
        budget--;
      }
      const first=arriving||!p.node.visible||p.last==null||now<p.last||now-p.last>.35;
      p.node.visible=true;
      const owner=p.cafe?owners?.[p.cafe]:p.owner;
      if(!first&&now-p.last<(d2<121?.014:d2<484?.04:.09)&&
        !(p.wait&&p.depart==null&&(!owner||owner.broken||owner._hidden)))continue;
      pose(p,now,first?.016:Math.max(.001,now-p.last),owner,first,level);
    }
  }
  function update(live,x,z){
    if(!hall)return;
    const room=G.inBuilding,now=G.t||0;
    const available=!!rat&&(!room||room.id===F.id)&&TIDE_MARINA.open();
    show(hall,available&&live<=0&&Math.abs(x-1290)<52&&Math.abs(z-624)<50&&!BAYRAIL.active(),x,z,now,0);
    show(garden,available&&live===3&&room?.level===3&&Math.abs(x-1312)<50&&Math.abs(z-644)<58,x,z,now,3);
  }
  function stats(){
    function tally(area){
      const seen=area?.group.visible?area.people.filter(p=>p.node?.visible):[];
      return {total:area?.people.length||0,visible:seen.length,seated:seen.filter(p=>p.actor.seatMix).length,
        walking:seen.filter(p=>p.actor.walkSpeed>4).length,waiting:seen.filter(p=>p.depart!=null).length};
    }
    return {hall:tally(hall),garden:tally(garden)};
  }
  return {build,update,stats};
})();
