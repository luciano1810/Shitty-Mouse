// Street service works on existing wrecks and removable street fixtures only.
// Stop points use the same world height as trafficGap, including flyovers.
const Response3=(()=>{
  const jobs=[],crews=[];
  const repairable=/^(streetlamp|trafficlight|wayfinding|crosswalkSign|parkingMeter|busStop|taxiStand|gardenLamp|lotLamp|cornerLamp|bench|trashBin|bollard|streetBin|planter|hydrant|lamp|signpost)$/i;
  let cleared=0,fixed=0,evacuated=0,skiddedEngines=0,skiddedTrucks=0,explodedResponse=0;
  function reset(){
    for(const c of crews)c.group.visible=false;
    jobs.length=0;cleared=fixed=evacuated=skiddedEngines=skiddedTrucks=explodedResponse=0;
  }
  function outdoor(){
    return !G.inBuilding&&!G.floor&&!G.inPipe&&!BAYRAIL.active();
  }
  const hasFire=(x,z,base)=>G.fires.some(f=>f.scope==='street'&&Math.abs(f.base-base)<.86&&
    f.life>0&&Math.hypot(f.x/TILE-x,f.y/TILE-z)<3.1);
  function escalateFire(j){
    j.fire=true;j.at=G.t;j.clearAt=j.at+39;j.end=Math.max(j.end,j.clearAt+1);
    j.safe=j.wet=false;j.engineSkid=null;j.enginePrevZ=null;j.truckSkid=null;j.truckPrevZ=null;
    for(const c of j.cars)c.tow=null;
  }
  function dispatch(x,z,base,road,car=null,prop=null,fire=false){
    if(TIDE_SITE.sanctuary(x,z))return;
    if(!Number.isFinite(x+z+base)||G.over||!G3.started)return;
    let j=jobs.find(a=>G.t-a.at<5&&Math.abs(a.base-base)<.46&&Math.hypot(x-a.x,z-a.z)<(road?2.32:1.49));
    if(!j){
      if(jobs.length>=24)return;
      j={x,z,base,road:false,fire:false,at:G.t,clearAt:0,fixAt:0,end:0,cars:[],props:[],scared:new WeakSet(),next:0};
      jobs.push(j);
    }
    if(road){
      const needsFire=!!(fire||car?.burning>0||car?.exploded||hasFire(x,z,base));
      if(!j.road){
        j.at=G.t;
        j.yaw=(car&&Math.hypot(car.vx||0,car.vy||0)>1)?Math.atan2(car.vx,car.vy):(car?.yaw??0);
        j.fire=needsFire;
        j.clearAt=j.at+(j.fire?39:25);j.road=true;j.swept=false;
      }else if(needsFire&&!j.fire){
        escalateFire(j);
      }
      if(car){car.responding=true;j.cars.push(car);}
    }
    if(prop){
      j.props.push(prop);j.fixAt=G.t+26;
    }
    j.end=Math.max(j.clearAt+1,j.fixAt+8,G.t+8);
  }
  function crash(c){dispatch(c.x/TILE,c.y/TILE,c.deckY||0,true,c,null,!!(c.burning>0||c.exploded));}
  function fixture(o,p){
    if(o.family!=='props'||!o.box||!o.indexed||!repairable.test(o.type)||!o.fragments?.length||o._hidden||o.wreckKey||o.core)return;
    dispatch(p.x,p.z,p.base||0,false,null,o);
  }
  function obstruction(p){
    if(p.scope==='street'&&!G.inBuilding&&!G.floor)
      return dispatch(p.x,p.z,p.base||0,true,p.wreck,null,!!(p.fire||p.wreck?.exploded));
  }
  function blocks(users){
    for(const j of jobs){
      if(!j.road||j.clearAt<G.t-1.7)continue;
      users.push({x:j.x*TILE,y:j.z*TILE,height:j.base,radius:1.34*TILE,vx:0,vy:0});
    }
  }
  function evacuate(j){
    if(j.base>.6||G.t>j.at+5.5||G.t<j.next)return;
    j.next=G.t+.44;
    const x=j.x*TILE,y=j.z*TILE,r=j.road?4.1:2.08;
    for(const n of G.npcs){
      if(n.floor||n.rail||n.dead||n.burning||n.launched||j.scared.has(n)||
        ['slip','downed','rage','flee'].includes(n.state)||dist(x,y,n.x,n.y)>r*TILE)continue;
      if(!lineOfSight(n.x,n.y,x,y))continue;
      j.scared.add(n);npcPanic(n,2,false,{x,y});evacuated++;
    }
  }
  function removeWrecks(j){
    for(const c of j.cars){
      if(c.burning>0&&!c.exploded&&!c.lost&&G.t-j.at<45)continue;
      c.towed=true;cleared++;
    }
    j.cars=j.cars.filter(c=>!c.towed);
    if(j.cars.length){j.clearAt=G.t+1;j.end=Math.max(j.end,G.t+3);return;}
    j.swept=true;
    // Keep fresh playable traps and do not touch evidence belonging to another floor.
    for(let i=G.poops.length-1;i>=0;i--){
      const p=G.poops[i];
      if(p.floor||Math.abs((p.deckY||0)-j.base)>.45||p.grip>0&&p.fresh>0)continue;
      if(Math.hypot(p.x/TILE-j.x,p.y/TILE-j.z)<2.6)G.poops.splice(i,1);
    }
  }
  function repair(j){
    // Do not trap a body inside the part that is about to be restored.
    for(let i=j.props.length-1;i>=0;i--){
      const o=j.props[i],b=o.box;
      const inside=a=>!a.dead&&!a.floor&&!a.rail&&Math.abs((a.deckY||0)-j.base)<.65&&
        a.x/TILE>b.x0-.55&&a.x/TILE<b.x1+.55&&a.y/TILE>b.z0-.55&&a.y/TILE<b.z1+.55;
      if(inside(rat)||G.npcs.some(inside)||G.cats.some(inside)||G.owners.some(inside)||G.pursuit?.units?.some(inside))continue;
      if(CITYPARTS.repair(o)){
        // One original asset per round. Replacements cannot be farmed for claims.
        o.core=true;fixed++;TideDynamics.invalidate();
        if(/^trafficlight$/i.test(o.type) && typeof CL3!=='undefined' && CL3.restoreSignal){
          CL3.restoreSignal((b.x0+b.x1)/2,(b.z0+b.z1)/2,15);
        }
      }
      j.props.splice(i,1);
    }
    if(j.props.length){j.fixAt=G.t+1;j.end=Math.max(j.end,j.fixAt+8);}
  }
  const ramp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{const u=ramp(t);return u*u*(3-2*u);};
  const engineLocalZ=t=>-5.6-31*(1-ease((t-1)/5)+ease((t-12)/5));
  const truckLocalZ=(t,arriveT,leaveT)=>3.4+31*(1-ease((t-arriveT)/6)+ease((t-leaveT)/9));
  function jobWorld(j,lx,lz){
    const yaw=j.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw);
    return {x:j.x+lx*c+lz*s,z:j.z-lx*s+lz*c};
  }
  function explodeServiceVehicle(j,sk,label,radiusTiles,power){
    if(sk.exploded)return;
    sk.exploded=true;sk.burning=0;
    explodedResponse++;
    const ep=sk.endPos||jobWorld(j,sk.side*3.5,sk.lz+(sk.isTruck?-4.2:4.2));
    const wx=ep.x*TILE,wy=ep.z*TILE;
    Evidence.within(sk,()=>{
      G.carExplodes=(G.carExplodes||0)+1;
      questTick('carexplode',1);
      const gain=CFG.car.explodeScore||2200;
      if(!G.pursuit)G.score+=gain;
      popText(wx,wy-54,label+'！','#ff6e42',32);
      burst(wx,wy,36,'#ffd070',400);
      burst(wx,wy,24,'#ff6a30',310);
      ring(wx,wy,'#ffb060',12,Math.round(radiusTiles*TILE*1.12),.8);
      sfx.carExplode();
      G.shake=Math.max(G.shake,1.85);G.shakeT=.28;
      G.flash=Math.max(G.flash,.36);
      addNoise(70,wx,wy);
      if(typeof CX!=='undefined' && CX.blast){
        CX.blast(wx,wy,0,{R:Math.round(radiusTiles*TILE),power,ignite:true,from:'car',source:sk,base:j.base});
      }else if(typeof TideFire!=='undefined'){
        TideFire.light({x:ep.x,z:ep.z,base:j.base,scope:'street'},24,sk.ratCrash);
      }
    });
  }
  function tickSkidBurn(j,sk,dt,label,burnLabel,radiusTiles,power){
    if(!sk || sk.exploded)return;
    if(!(sk.burning>0))return;
    sk.burning-=dt;
    if(sk.burning<0.95 && !sk.warned){
      sk.warned=true;
      const ep=sk.endPos||jobWorld(j,sk.side*3.5,sk.lz+(sk.isTruck?-4.2:4.2));
      if(typeof WRECK3!=='undefined'){
        WRECK3.scatter({x:ep.x,z:ep.z,base:j.base,y:j.base+.52,scope:'street'},'fire',14,1.3);
      }
      addText(ep.x*TILE,ep.z*TILE-56,burnLabel,'#ff8c3a',15);
    }
    if(sk.burning<=0)explodeServiceVehicle(j,sk,label,radiusTiles,power);
  }
  function stepEngine(j,dt){
    if(!j.road||!j.fire)return;
    const t=G.t-j.at;
    if(j.engineSkid){
      const sk=j.engineSkid;
      sk.t+=dt;
      if(sk.t>=1.05&&!sk.stopped){
        sk.stopped=true;
        const ep=sk.endPos=jobWorld(j,sk.side*3.4,sk.lz+4.2);
        sfx.carCrash();
        // 消防车甩尾撞停后非常容易起火并爆炸
        sk.burning=sk.chili?rnd(1.0,1.45):rnd(1.45,2.1);
        addText(ep.x*TILE,ep.z*TILE-62,'消防车起火！要炸了！','#ff8a3a',16);
        if(typeof WRECK3!=='undefined'){
          WRECK3.plume({x:ep.x,z:ep.z,base:j.base,y:j.base+.45,scope:'street'},'fire',1.65,1.45);
          WRECK3.scatter({x:ep.x,z:ep.z,base:j.base,y:j.base+.45,scope:'street'},'fire',14,1.3);
        }
        if(typeof TideFire!=='undefined'){
          Evidence.within(sk,()=>TideFire.light({x:ep.x,z:ep.z,base:j.base,scope:'street'},20,sk.ratCrash));
        }
      }
      tickSkidBurn(j,sk,dt,'消防车爆炸','消防车马上要炸了！',6.2,1.95);
      return;
    }
    if(t<1||j.wet||t>=17)return;
    const curZ=engineLocalZ(Math.min(t,6.5));
    const prevZ=j.enginePrevZ??-36.6;
    j.enginePrevZ=curZ;
    if(!G.poops?.length)return;
    const zMin=Math.min(prevZ,curZ)-2.6,zMax=Math.max(prevZ,curZ)+2.6;
    const yaw=j.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw);
    const street=typeof CR3!=='undefined'&&CR3.rawPaving?(CR3.rawPaving(j.x,j.z)??0):0;
    const elevated=j.base>street+1.1;
    for(const p of G.poops){
      if(!p||p.debris||p.expired||p.flat||p.leak||(p.grip??0)<=0||p.floor!==0||p.rail)continue;
      if(G.pursuit&&!p.fromRat)continue;
      if(elevated?(p.deckY==null||Math.abs(p.deckY-j.base)>.46):(p.deckY!=null))continue;
      const dx=p.x/TILE-j.x,dz=p.y/TILE-j.z;
      const lx=dx*c-dz*s,lz=dx*s+dz*c;
      const pr=typeof poopRadius3==='function'?poopRadius3(p):(p.r||24)/TILE;
      // 消防车更宽的压屎判定，更容易打滑甩尾
      if(Math.abs(lx)>1.55+pr||lz<zMin-pr||lz>zMax+pr)continue;
      // 消防车压到屎：打滑甩尾偏离灭火位置，无法喷水熄灭火势，撞停后起火爆炸
      p.flat=true;p.slipChance=0;p.grip=0;p.r*=.66;
      p.smear=clamp((p.smear||0)+.35,0,1);
      const hitLz=clamp(lz,Math.min(prevZ,curZ),Math.max(prevZ,curZ));
      const wp=jobWorld(j,0,hitLz);
      const side=Math.random()<.5?-1:1;
      const chili=p.type==='chili'||p.type==='chilmilk'||p.type==='hotfish';
      const sk=j.engineSkid={
        kind:'fireTruck',at:G.t,t:0,lz:hitLz,side,
        spinYaw:1.75+Math.random()*.8,
        x:wp.x*TILE,y:wp.z*TILE,deckY:j.base,
        chili,stopped:false,burning:0,exploded:false,ratCrash:!!p.fromRat
      };
      skiddedEngines++;
      const root=Evidence.of(p)||Evidence.active||Evidence.begin('drop','消防车打滑',p,{x:wp.x,z:wp.z});
      Evidence.attach(sk,root);
      Evidence.within(root,()=>{
        G.carSlips=(G.carSlips||0)+1;
        questTick('carslip',1);
        const runnyK=.45+(p.runny||0)*1.25;
        const gain=Math.round(CFG.car.slipScore*runnyK*1.35);
        const fee=bookIncident('carSlips',gain,null,{asset:sk,source:p,at:{x:wp.x,z:wp.z,base:j.base}});
        popText(wp.x*TILE,wp.z*TILE-48,'消防车打滑 '+fee,'#ff9a6a',26);
        addText(wp.x*TILE,wp.z*TILE-74,chili?'消防车踩辣屎甩尾！没法灭火了！':'消防车打滑甩尾！没法灭火了！','#ffcf7a',16);
        ring(p.x,p.y,'#ffe0a0',8,120,.55);
        burst(p.x,p.y,14,'#e8d0a0',260);
        sfx.carSkid();
        G.shake=Math.max(G.shake,.85);G.shakeT=.16;
        addNoise(28,wp.x*TILE,wp.z*TILE);
        if(typeof WRECK3!=='undefined'){
          WRECK3.scatter({x:wp.x,z:wp.z,base:j.base,y:j.base+.45,scope:'street'},chili?'fire':'dust',14,1.35);
        }
      });
      break;
    }
  }
  // 道路救援平板拖车（板车）同样受路面屎堆影响：极易打滑甩尾、丢下事故车，并很快液压油起火爆炸。
  function stepTruck(j,dt){
    if(!j.road)return;
    const t=G.t-j.at;
    const needFire=!!j.fire;
    const arriveT=needFire?13:1,leaveT=needFire?30:16,endT=needFire?39:25;
    if(j.truckSkid){
      const sk=j.truckSkid;
      sk.t+=dt;
      if(sk.t>=1.05&&!sk.stopped){
        sk.stopped=true;
        const ep=sk.endPos=jobWorld(j,sk.side*3.6,sk.lz-4.2);
        sfx.carCrash();
        sk.burning=sk.chili?rnd(1.0,1.45):rnd(1.4,2.0);
        addText(ep.x*TILE,ep.z*TILE-62,'板车液压油起火！要炸了！','#ff8a3a',16);
        if(typeof WRECK3!=='undefined'){
          WRECK3.plume({x:ep.x,z:ep.z,base:j.base,y:j.base+.45,scope:'street'},'fire',1.65,1.45);
          WRECK3.scatter({x:ep.x,z:ep.z,base:j.base,y:j.base+.45,scope:'street'},'fire',14,1.3);
        }
        if(typeof TideFire!=='undefined'){
          Evidence.within(sk,()=>TideFire.light({x:ep.x,z:ep.z,base:j.base,scope:'street'},20,sk.ratCrash));
        }
      }
      tickSkidBurn(j,sk,dt,'板车爆炸','板车马上要炸了！',6.0,1.9);
      return;
    }
    if(t<arriveT||t>=endT)return;
    const curZ=truckLocalZ(t,arriveT,leaveT);
    const prevZ=j.truckPrevZ??curZ;
    j.truckPrevZ=curZ;
    if(!G.poops?.length||Math.abs(curZ-prevZ)<.02)return;
    const zMin=Math.min(prevZ,curZ)-3.0,zMax=Math.max(prevZ,curZ)+3.0;
    const yaw=j.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw);
    const street=typeof CR3!=='undefined'&&CR3.rawPaving?(CR3.rawPaving(j.x,j.z)??0):0;
    const elevated=j.base>street+1.1;
    for(const p of G.poops){
      if(!p||p.debris||p.expired||p.flat||p.leak||(p.grip??0)<=0||p.floor!==0||p.rail)continue;
      if(G.pursuit&&!p.fromRat)continue;
      if(elevated?(p.deckY==null||Math.abs(p.deckY-j.base)>.46):(p.deckY!=null))continue;
      const dx=p.x/TILE-j.x,dz=p.y/TILE-j.z;
      const lx=dx*c-dz*s,lz=dx*s+dz*c;
      const pr=typeof poopRadius3==='function'?poopRadius3(p):(p.r||24)/TILE;
      if(Math.abs(lx)>1.55+pr||lz<zMin-pr||lz>zMax+pr)continue;
      p.flat=true;p.slipChance=0;p.grip=0;p.r*=.66;
      p.smear=clamp((p.smear||0)+.35,0,1);
      const hitLz=clamp(lz,Math.min(prevZ,curZ),Math.max(prevZ,curZ));
      const wp=jobWorld(j,0,hitLz);
      const side=Math.random()<.5?-1:1;
      const chili=p.type==='chili'||p.type==='chilmilk'||p.type==='hotfish';
      for(const car of j.cars)car.tow=null;
      const sk=j.truckSkid={
        kind:'flatbed',isTruck:true,at:G.t,t:0,lz:hitLz,side,
        spinYaw:1.75+Math.random()*.8,
        x:wp.x*TILE,y:wp.z*TILE,deckY:j.base,
        chili,stopped:false,burning:0,exploded:false,ratCrash:!!p.fromRat
      };
      skiddedTrucks++;
      const root=Evidence.of(p)||Evidence.active||Evidence.begin('drop','板车打滑',p,{x:wp.x,z:wp.z});
      Evidence.attach(sk,root);
      Evidence.within(root,()=>{
        G.carSlips=(G.carSlips||0)+1;
        questTick('carslip',1);
        const runnyK=.45+(p.runny||0)*1.25;
        const gain=Math.round(CFG.car.slipScore*runnyK*1.35);
        const fee=bookIncident('carSlips',gain,null,{asset:sk,source:p,at:{x:wp.x,z:wp.z,base:j.base}});
        popText(wp.x*TILE,wp.z*TILE-48,'板车打滑 '+fee,'#ff9a6a',26);
        addText(wp.x*TILE,wp.z*TILE-74,'救援板车打滑甩尾！车拖不走了！','#ffcf7a',16);
        ring(p.x,p.y,'#ffe0a0',8,120,.55);
        burst(p.x,p.y,14,'#e8d0a0',260);
        sfx.carSkid();
        G.shake=Math.max(G.shake,.85);G.shakeT=.16;
        addNoise(28,wp.x*TILE,wp.z*TILE);
        if(typeof WRECK3!=='undefined'){
          WRECK3.scatter({x:wp.x,z:wp.z,base:j.base,y:j.base+.45,scope:'street'},chili?'fire':'dust',14,1.35);
        }
      });
      break;
    }
  }
  function vehicle(fire){
    const group=new THREE.Group(),parts=[],color=fire?0xd82e22:0xe59218;
    const box=(x,y,z,w,h,d,c)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z);
    if(fire){
      box(0,.46,0,1.82,.28,4.35,0x303641);
      box(0,1.05,1.27,1.92,1.14,1.67,color);
      box(0,1.68,1.27,1.87,.64,1.58,0x263f52);
      box(0,2.05,1.27,1.95,.14,1.71,0xf4eddb);
      box(0,.86,2.12,1.04,.34,.08,0x343d49);
      box(0,.57,2.18,1.97,.16,.12,0xbcc7c8);
      box(0,1,-.9,1.88,1.55,2.59,color);
      for(const k of [-1,1]){
        box(k*.76,.91,2.14,.3,.19,.09,0xfff2bd);
        box(k*.96,1.23,1.28,.04,.13,1.68,0xffefb4);
        for(const z of [-1.41,1.42]){
          box(k*.9,.39,z,.31,.76,.76,0x20252c);
          box(k*1.07,.39,z,.05,.36,.36,0x939fa5);
        }
        for(let n=0;n<6;n++)box(k*.95,.87+n*.135,-.93,.04,.105,2.19,0xc7cdcc);
        box(k*.31,1.87,-.95,.065,.09,2.45,0xdde0dc);
      }
      for(let n=0;n<9;n++)box(0,1.88,-2+n*.26,.62,.07,.06,0xc6d2d2);
      box(0,2.22,.55,.23,.74,.23,0x566673);
      box(0,2.53,1,.2,.2,1.14,0xb72e21);
    }else{
      // 道路救援平板拖车（板车）：前置驾驶室 + 加长低平板托盘 + 绞盘龙门 + 尾板斜坡
      box(0,.46,-.25,1.88,.26,6.1,0x303641);
      box(0,1.05,2.15,1.96,1.14,1.62,color);
      box(0,1.68,2.15,1.91,.64,1.52,0x263f52);
      box(0,2.05,2.15,1.99,.14,1.65,0xf4eddb);
      box(0,.86,2.98,1.04,.34,.08,0x343d49);
      box(0,.57,3.04,2.0,.16,.12,0xbcc7c8);
      // 平板托架与防滑钢板纹路
      box(0,.66,-1.18,2.22,.16,4.68,0x48505a);
      for(let n=0;n<7;n++)box(0,.75,-3.2+n*.66,2.02,.03,.24,n%2?0x5c6670:0x3c434c);
      // 尾部低倾斜登车斜板
      RIG.addPart(parts,RIG.boxG(2.14,.11,1.05),0x5a636d,0,.44,-3.96,.38,0,0);
      // 驾驶室后龙门架与电动绞盘
      box(0,2.08,1.22,1.84,.16,.18,color);
      box(0,.96,1.02,.76,.34,.36,0x2b3138);
      for(const k of [-1,1]){
        box(k*.78,.91,2.99,.3,.19,.09,0xfff2bd);
        box(k*.98,1.23,2.15,.04,.13,1.62,0xffefb4);
        box(k*1.08,.76,-1.18,.08,.18,4.68,color);
        box(k*.82,1.38,1.22,.14,1.32,.16,0x343a40);
        for(const z of [-2.25,-1.25,2.18]){
          box(k*.92,.39,z,.31,.76,.76,0x20252c);
          box(k*1.09,.39,z,.05,.36,.36,0x939fa5);
        }
      }
    }
    const beacon=new THREE.Mesh(RIG.boxG(1.27,.19,.32),new THREE.MeshBasicMaterial({color:fire?0xff3825:0xffbf27}));
    beacon.position.set(0,2.22,fire?1.54:2.35);
    group.add(new THREE.Mesh(RIG.bake(parts),new THREE.MeshLambertMaterial({vertexColors:true})),beacon);
    return {group,beacon};
  }
  function makeCrew(index){
    const group=new THREE.Group(),barrier=new THREE.Group();
    group.name='市政抢修';group.add(barrier);R3.scene.add(group);
    const worker=A3.createHuman({seed:413+index,shirt:'#de6726',accent:'#ffdc40',pants:'#264059',
      hat:'#edaa2d',top:'reflective',hairStyle:'short'},{});
    group.add(worker.group);
    const pieces=[],lights=[];
    for(const side of [-1,1]){
      const z=1.73*side;
      for(const x of [-.74,.74]){
        RIG.addPart(pieces,RIG.boxG(.32,.066,.32),0x333c4d,x,.034,z);
        RIG.addPart(pieces,RIG.cylG(.048,.133,.47,10),0xf17328,x,.279,z);
        RIG.addPart(pieces,RIG.cylG(.07,.087,.086,10),0xffedcb,x,.362,z);
      }
      for(let i=-3;i<=3;i++)
        RIG.addPart(pieces,RIG.boxG(.222,.128,.053),i%2?0xffbd33:0x26333a,i*.22,.407,z);
      RIG.addPart(lights,RIG.boxG(.118,.096,.083),0xffac26,0,.548,z);
    }
    const lamp=new THREE.Mesh(RIG.bake(lights),new THREE.MeshBasicMaterial({vertexColors:true}));
    barrier.add(new THREE.Mesh(RIG.bake(pieces),new THREE.MeshLambertMaterial({vertexColors:true})),lamp);
    const engine=vehicle(true),truck=vehicle(false);
    const water=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),new THREE.MeshBasicMaterial({color:0xbdeaff}),32);
    water.frustumCulled=false;
    group.add(engine.group,truck.group,water);
    return {group,barrier,worker,lamp,engine,truck,water,matrix:new THREE.Matrix4()};
  }
  // The actor belongs to the job, not the pooled model. Pausing the work
  // clock also holds the truck, barriers and repair deadline during a fall.
  function stepWorker(j,dt){
    const t=G.t-j.at,start=j.road?(j.fire?18:6):2,leave=j.road?(j.fire?26:14):j.fixAt-j.at;
    if(t<=start||t>=leave+4){j.worker=null;return;}
    const yaw=j.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw);
    const walk=1-ease((t-start)/4)+ease((t-leave)/4);
    const side=j.road?1.52:.86,along=walk*(j.road?5:9);
    const x=(j.x+c*side+s*along)*TILE,y=(j.z-s*side+c*along)*TILE;
    if(!j.worker){
      const n=spawnNPC('walker',x/TILE-.5,y/TILE-.5,{seed:413});
      // Deck traffic uses absolute heights. Street stains below it have no deckY.
      const street=CR3.rawPaving(j.x,j.z)??0;
      j.worker=Object.assign(n,{x,y,serviceCrew:true,persona:NPC_PERSONAS.clean,
        carries:false,look:{top:'reflective'},deckY:j.base>street+1.1?j.base:null});
    }
    const n=j.worker;
    if(n.state==='slip'||n.recovering){
      j.at+=dt;j.end+=dt;
      if(j.clearAt)j.clearAt+=dt;
      if(j.fixAt)j.fixAt+=dt;
      if(n.state==='slip'){
        n.t+=dt;
        npcSlide(n,dt,n.x,n.y);
        if(n.t>=n.slipT){
          n.state='walk';n.t=n.slipT=0;n.recovering=true;
        }
        return;
      }
      const d=Math.hypot(x-n.x,y-n.y),k=Math.min(1,dt*65/Math.max(.01,d));
      n.ang=Math.atan2(y-n.y,x-n.x);
      n.vx=(x-n.x)*k/dt;n.vy=(y-n.y)*k/dt;
      n.x+=n.vx*dt;n.y+=n.vy*dt;
      n.recovering=d>1;
    }else{
      n.x=x;n.y=y;n.state=walk>0?'walk':'mop';
      n.ang=(t>=leave?Math.PI/2:walk>0?-Math.PI/2:Math.PI)-yaw;
      n.vx=Math.cos(n.ang)*(walk>0?48:0);n.vy=Math.sin(n.ang)*(walk>0?48:0);
    }
    npcSlipCheck(n,dt);
  }
  function draw(j,i,dt){
    const c=crews[i]??=makeCrew(i),t=G.t-j.at;
    c.group.position.set(j.x,j.base+.017,j.z);
    c.group.rotation.y=j.yaw||0;
    c.group.visible=true;
    const {engine,truck,water,worker,barrier}=c;
    const needFire=j.road&&j.fire;
    if(j.engineSkid){
      const sk=j.engineSkid,u=ease(sk.t/1.25);
      engine.group.visible=needFire&&!sk.exploded&&t<26;
      engine.group.position.set(sk.side*3.4*u,0,sk.lz+4.2*u);
      engine.group.rotation.set(0,sk.side*sk.spinYaw*u,-sk.side*.08*Math.sin(u*Math.PI));
    }else{
      engine.group.visible=needFire&&t<17;
      engine.group.position.set(0,0,engineLocalZ(t));
      engine.group.rotation.set(0,0,0);
    }
    engine.beacon.visible=!j.engineSkid?.exploded && t*4%1<.58;
    const arriveT=needFire?13:1,leaveT=needFire?30:16,endT=needFire?39:25;
    if(j.truckSkid){
      const sk=j.truckSkid,u=ease(sk.t/1.25);
      truck.group.visible=j.road&&!sk.exploded&&t<endT;
      truck.group.position.set(sk.side*3.6*u,0,sk.lz-4.2*u);
      truck.group.rotation.set(0,sk.side*sk.spinYaw*u,-sk.side*.09*Math.sin(u*Math.PI));
    }else{
      truck.group.visible=j.road&&t>=arriveT&&t<endT;
      truck.group.position.set(0,0,truckLocalZ(t,arriveT,leaveT));
      truck.group.rotation.set(0,0,0);
    }
    truck.beacon.visible=!j.truckSkid?.exploded && t*3%1<.62;
    water.visible=needFire&&!j.engineSkid&&t>=6&&t<12;
    if(water.visible){
      for(let k=0;k<32;k++){
        const u=(k/32+t*1.7)%1,r=.08+.075*u;
        c.matrix.makeScale(r,r,r*1.6);
        c.matrix.setPosition(u*(Math.sin(t*3)*.6+.13*Math.sin(k*8)),2.53+.84*u-3.18*u*u,-4.03+4.1*u);
        water.setMatrixAt(k,c.matrix);
      }
      water.instanceMatrix.needsUpdate=true;
    }
    const n=j.worker;
    worker.group.visible=!!n;
    const barStart=needFire?19:7,barEnd=needFire?30:16;
    barrier.visible=j.road&&t>barStart&&t<barEnd;
    barrier.scale.setScalar(Math.min(ease(t-barStart),ease(barEnd-t)));
    c.lamp.visible=(t*2)%1<.57;
    if(!worker.group.visible)return;
    const yaw=j.yaw||0,dx=n.x/TILE-j.x,dz=n.y/TILE-j.z;
    const ground=n.deckY??CITY3D.walkHeightAt(n.x/TILE,n.y/TILE)??j.base;
    worker.group.position.set(dx*Math.cos(yaw)-dz*Math.sin(yaw),ground-j.base,dx*Math.sin(yaw)+dz*Math.cos(yaw));
    worker.group.rotation.y=Math.PI/2-n.ang-yaw;
    worker.update(n,dt);
  }
  function service(j,dt){
    const t=G.t-j.at;
    const activeFire=hasFire(j.x,j.z,j.base)||j.cars.some(c=>c.burning>0||c.exploded);
    stepTruck(j,dt);
    if(!j.fire){
      // 无火小事故（打滑抛锚等）直接由平板拖车清场；若中途突发二次起火或爆炸（且板车未在燃烧倒计时中），升级呼叫消防车。
      if(t<16&&activeFire&&(!j.truckSkid||j.truckSkid.exploded)){escalateFire(j);return;}
      if(!j.truckSkid && t>=11){
        const load=ease((t-11)/4),d=1.9*load+31*ease((t-16)/9);
        for(const c of j.cars)c.tow={x:d*Math.sin(j.yaw),z:d*Math.cos(j.yaw),lift:.68*load,yaw:j.yaw,align:load};
      }
      if(!j.truckSkid && G.t>=j.clearAt)removeWrecks(j);
      return;
    }
    stepEngine(j,dt);
    if(!j.engineSkid){
      if(t>=6.5&&!j.wet){
        j.wet=true;TideFire.douse(j.x,j.base,j.z,2.3,'street');
      }
      if(t>=10&&!j.safe){
        j.safe=true;TideFire.douse(j.x,j.base,j.z,5,'street');
      }
      if(t>=12&&t<30&&hasFire(j.x,j.z,j.base)){
        escalateFire(j);
        return;
      }
    }
    if(!j.truckSkid && t>=24){
      const load=ease((t-24)/4),d=1.9*load+31*ease((t-30)/9);
      for(const c of j.cars)c.tow={x:d*Math.sin(j.yaw),z:d*Math.cos(j.yaw),lift:.68*load,yaw:j.yaw,align:load};
    }
    if(!j.truckSkid && G.t>=j.clearAt)removeWrecks(j);
  }
  function update(dt){
    let count=0;
    if(outdoor()&&!G.over&&G3.started){
      for(let i=jobs.length-1;i>=0;i--){
        const j=jobs[i],d=Math.hypot(j.x-rat.x/TILE,j.z-rat.y/TILE);
        if(j.road&&RoadDamage.gap(j.x,j.z,j.base)){
          for(const car of j.cars)car.responding=false;
          jobs.splice(i,1);continue;
        }
        if(dt>0){
          if(d<26)evacuate(j);
          if(d<40||j.worker)stepWorker(j,dt);
          if(j.road&&!j.swept)service(j,dt);
          if(j.props.length&&G.t>=j.fixAt&&j.worker?.state!=='slip'&&!j.worker?.recovering)repair(j);
          if(j.end<=G.t){jobs.splice(i,1);continue;}
        }
        if(d<40&&G.t>j.at+1&&count<6){
          draw(j,count++,dt);
        }
      }
    }
    for(let i=count;i<crews.length;i++)crews[i].group.visible=false;
  }
  return {reset,crash,fixture,obstruction,blocks,update,stats:()=>({jobs:jobs.length,cleared,fixed,evacuated,skiddedEngines,skiddedTrucks,explodedResponse,
    fireJobs:jobs.filter(j=>j.road&&j.fire).length,
    flatbedJobs:jobs.filter(j=>j.road&&!j.fire).length,
    engineSkids:jobs.filter(j=>!!j.engineSkid).length,
    truckSkids:jobs.filter(j=>!!j.truckSkid).length,
    slipping:jobs.filter(j=>j.worker?.state==='slip').length})};
})();
