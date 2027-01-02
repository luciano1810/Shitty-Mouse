// 交通专项在原生场景中沿用角色、车辆和损坏系统。镜头标记由检查工程读回。
// views vanroll-bank=129 vanroll-cross-rain=141 vanroll-sweep=76 tracked-crush=75 tracked-shoulder=157 tracked-bank=282 tracked-evasion-rain=473 tracked-reload=568
{
  const V=new THREE.Vector3(),M=new THREE.Matrix4(),K=Math.PI;
  function live(x,z,inv=180){
    Object.assign(rat,{inv,x:x*TILE,y:z*TILE,hidden:0,vx:0,vy:0,dashT:0});
  }
  function snap(times){
    Tide.fieldShot=times.includes(frames)?label+'-'+frames:'';
  }
  function point(g){
    g.updateWorldMatrix(true,true);
    return (u,h,v)=>V.set(u,h,v).applyMatrix4(g.matrixWorld).toArray();
  }
  function parked(x,z,yaw,type='sedan'){
    // 从路网车池中取真实车辆，以现有泊车状态构造指定的交汇工况。
    let car;
    CL3.nearCars(x,z,400,c=>{
      if(!car&&!c.effect&&!c.highway&&!c.ambJob&&!c.fireJob&&!c.drop&&Math.hypot(c.x-x,c.z-z)>9)car=c;
    });
    if(!car)throw Error('no lane vehicle');
    const spec=CL3.vehicleModel(type);
    Object.assign(car,{type,speed:0,x,z,y:VehicleRoad.street(x,z),yaw,scale:1,
      length3:spec.len,width3:spec.wid,height3:spec.roof,steer:0,_paveY:NaN});
    car.effect=TrafficContact.vehicleBody(car,spec);
    car.effect.park={arrived:G.t};
    return car;
  }
  // 在事故起火之后进入现场，直到最后一台板车驶离取景区。
  routes.retrieval=()=>{
    Response3.reset();CITYGAME.goto(160,160);
    // 复用长直道路段，独立观察灭火与救援，避免爆炸炸断试验道路。
    let road;
    CL3.nearCars(160,160,400,c=>{
      const e=c.edge;
      if(!e||c.highway||c.effect||c.y>.3||e.width<5||e.len<38||e.len<=(road?.len||0))return;
      const x=e.midX,z=e.midZ;
      if(!CR3.carriageAt(x,z)||CITY3D.buildingAt(Math.floor(x),Math.floor(z)))return;
      road={x,z,len:e.len,yaw:c.yaw,base:c.y};
    });
    const {x,z,yaw,base}=road||{x:160,z:134.5,yaw:Math.PI/2,base:0};
    const fx=Math.sin(yaw),fz=Math.cos(yaw);
    CITYGAME.goto(x+12,z+12);live(x+12,z+12);
    const player={x:x+12,z:z+12},set=CL3.vehicleModel('pickup');
    let body,attached=0,err=0,haul=0,slide=0,still=0,y0,ended=0,off=0,lifted=false;
    const M=new THREE.Matrix4(),at=(u,h,v)=>[x+fx*u+fz*v,h,z+fz*u-fx*v];
    drive=()=>{
      Tide.fieldShot='';
      if(frames===8){
        body={x:x*TILE,y:z*TILE,w:set.len*TILE,h:set.wid*TILE,kind:'pickup',scale:1,
          wheel:set.wheel,yaw,deckY:base,exploded:true,crashed:true};
        WRECK3.trafficWreck(body);
        TideFire.light({x,z,base,scope:'street'},25,false,0,true);
        CL3.markHazard(x,z,5.2,base);
        Response3.crash(body);
      }
      if(frames>8&&!body.towed){
        for(let j=0;j<10&&!body.towed;j++){
          G.t+=.05;
          CL3.update(.05,cam,{player});
          Response3.update(.05);
          WRECK3.update(.05);
        }
        if(body.exploded&&!body.tow&&body.rest?.roll!==undefined){
          if(y0!=null&&Math.abs(body.rest.y-y0)<.001)still++;
          y0=body.rest.y;
          if(still===3)Tide.fieldShot=label+'-cool';
        }
        const p=body.tow;
        if(p){
          if(!slide&&p.align>.12&&p.align<.9){Tide.fieldShot=label+'-slide';slide=frames;}
          if(p.align===1){
            if(!lifted){lifted=true;Tide.fieldShot=label+'-lift';}
            const d=Math.hypot(p.x-x,p.z-z);
            if(haul<7&&d>=7)Tide.fieldShot=label+'-go';
            haul=Math.max(haul,d);
          }
        }
      }
      if(body?.towed){
        if(!ended)Tide.fieldShot=label+'-empty';
        ended++;
      }
      if(frames<12)look(at(2.1,3.48,3.61),[x,.602,z],58);
      else if(body?.tow&&!body.towed&&haul<7){
        const p=body.tow;
        look([p.x+fz*5.7+fx*2.7,p.y+3.81,p.z-fx*5.7+fz*2.7],[p.x,p.y+.323,p.z],57);
      }else look(at(2.35,6.7,4.56),[x,.663,z],63);
    };
    post=()=>{
      if(!body?.exploded)return;
      const shell=R3.scene.getObjectByName('wreck:cars-pickup-paint-0');
      if(body.towed){
        if(!shell?.visible||!shell.count)off++;
        return;
      }
      const p=body.tow;
      if(!shell?.visible||!p||!shell.count||p.align!==1||haul>7)return;
      let d=Infinity;
      for(let i=0;i<shell.count;i++){
        shell.getMatrixAt(i,M);
        const a=M.elements;
        d=Math.min(d,Math.hypot(a[12]-p.x,a[13]-p.y,a[14]-p.z));
      }
      err=Math.max(err,d);attached++;
    };
    report=()=>{
      note('loaded',{slide,still,attached,err,haul,ended,off,exploded:body?.exploded,towed:body?.towed});
      check(body?.exploded&&still>3&&slide&&attached>2&&err<.001&&haul>7&&body.towed&&off>0,'loaded shell');
    };
  };

  function vanIssue(c,g,n){
    const m=c.roadPose;
    if(n.eventNpc?.platformY==null||c.crashed)return Infinity;
    const p=RigidSupport.local(m,n.x/TILE,n.deckY,n.y/TILE);
    return Math.hypot(p.lx,p.h-c.h/TILE*(.5955+.031/1.66),p.lz+c.w/TILE*.275);
  }
  routes.vanroll=(angle,key)=>{
    const arc=Chapter2Arcade;
    if(arc.van)arc.reset();
    CITYGAME.goto(arc.TEA.x,arc.TEA.z);
    arc.startFromEastPlaza(null);arc.use({kind:'ch2Tea'});
    Stains.add({x:arc.TEA.x*TILE,y:arc.TEA.z*TILE,r:26,type:'banana',slipLife:18,runny:0,smear:0,
      fromRat:true,floor:0,seed:1});
    arc.update(.016);
    const c=arc.van,n=EventNPCs.actors(c)[0],g=R3.scene.getObjectByName('story:ch2_propaganda_van');
    if(angle==='sweep'){
      WorldEncounters.reset();
      const {x,z}=transportAxis(true);
      CITYGAME.goto(x,z);
      live(x-2,z+3.3);
      c.holdT=90;
      let other;
      let diff=0,bad=0,deck=0,turn=0,release=0,hit=false;
      const mount=g.children[1],parts=[];
      for(const o of mount.children)if(!o.userData.effect){o.updateMatrix();parts.push([o,o.matrix.clone()]);}
      drive=()=>{
        snap([5,19,34,47,51,57,70,87]);
        const a=K*.5*Math.min(1,frames/41);
        if(frames<49){
          c.ang=a;c.x=(x-2.15+2.15*Math.sin(a))*TILE;c.y=(z-2.15*Math.cos(a))*TILE;
          c.deckY=CITYGAME.groundYAt(c.x,c.y);
          c.speed=2.15*K*.5*60/41*TILE;
          ScriptedTraffic.place(c,g,1/60);
          const err=vanIssue(c,g,n);
          if(!Number.isFinite(err))bad++;else diff=Math.max(diff,err);
          turn=Math.max(turn,a);
        }
        if(frames===45)other=parked(x+1.07,z+2.929,-K*.5);
        if(frames===49){
          const h=c.deckY;
          c.ratCrash=true;
          Object.assign(c.lane,{x,y:h,z:z+1.14,yaw:0,speed:5.22});
          TrafficContact.finishSlide(c.lane,null,x,h,z,0);
          hit=c.crashed&&c.hitKind==='car';
        }
        if(frames>=49){
          arc.update(1/60);
          if(c.crashed&&n.eventNpc?.platformY==null)release++;
        }
        const pos=point(g);
        for(const [o,m] of parts)for(let i=0;i<16;i++)deck=Math.max(deck,Math.abs(o.matrix.elements[i]-m.elements[i]));
        if(frames<12)look(pos(2.7,2.61,-2.38),pos(.02,1.13,-.52),59);
        else if(frames<27)look(pos(.08,3.13,-3.69),pos(.02,1.41,-.37),56);
        else look([x+2.41,c.deckY+5.69,z-4.14],[x+.93,c.deckY+.86,z],57);
      };
      report=()=>{
        note('broadside',{turn,diff,bad,deck,release,hit,kind:c.hitKind,other:other.effect?.hitKind});
        check(turn>1.53&&!bad&&diff<.001&&deck<.001&&hit&&release>20,'cross traffic mount');
      };
      return;
    }
    const street=angle==='bank';
    const tx=street?554.2:607.3,tz=street?216.5:151.34;
    CITYGAME.goto(tx,tz);
    live(tx+1,tz-4);
    c.holdT=90;
    let slip=0,diff=0,slope=0,roll=0,bad=0,loose=0,card=0;
    const mount=g.children[1],record=[];
    for(const o of mount.children)if(!o.userData.effect){
      o.updateMatrix();record.push([o,o.matrix.clone()]);
    }
    drive=()=>{
      snap([6,29,44,53,61,74,102]);
      // 正常路线为平路。沿真实下穿道的两种坡度移动起点，载具和角色姿态仍由游戏计算。
      if(frames<48){
        const t=frames/47;
        c.x=(tx+(street?1.64*t:0))*TILE;
        c.y=(tz+(street?0:1.63*t))*TILE;
        c.deckY=CITYGAME.groundYAt(c.x,c.y);
        c.ang=street?K-.284*t:K*.5+.439*t;
        ScriptedTraffic.place(c,g,1/60);
        const delta=vanIssue(c,g,n);
        if(!Number.isFinite(delta))bad++;else diff=Math.max(diff,delta);
        slope=Math.max(slope,Math.abs(c.roadPose.slope));roll=Math.max(roll,Math.abs(c.roadPose.roll));
      }
      if(frames===48){
        if(street)arc.use({kind:'ch2Van'});
        else{c.ratCrash=true;crashCar(c,'impact');}
      }
      if(frames>=48){
        arc.update(1/60);
        if(c.crashed&&n.eventNpc?.platformY==null)loose++;
        slip=Math.max(slip,Math.abs(c.rest?.roll||0));
      }
      if(frames===0||frames===41||frames===49||frames===90)note('carrier',
        {n:[n.x/TILE,n.deckY,n.y/TILE],c:[c.x/TILE,c.deckY,c.y/TILE],a:c.ang,mode:c.state,roll:c.rest?.roll,crash:c.crashed});
      const p=point(g);
      for(const [o,a] of record)for(let j=0;j<16;j++)card=Math.max(card,Math.abs(o.matrix.elements[j]-a.elements[j]));
      if(frames<16)look(p(.71,2.07,-2.67),p(0,1.19,-.82),64);
      else if(frames<36)look(p(2.38,2.51,3.32),p(.02,1.52,.13),62);
      else if(frames<48)look(p(-1.51,1.65,-2.93),p(0,1.21,-.68),68);
      else look([tx+3.03,c.deckY+6.73,tz+3.39],[tx,c.deckY+.89,tz],62);
    };
    report=()=>{
      note('anchors',{diff,slope,roll,card,bad,loose,slip,phase:c.state});
      check(diff<.001&&!bad&&slope>.1&&roll>.034&&card<.001&&loose>45,'vehicle mount');
      check(c.crashed&&(!street||slip>1.2),'van collision');
    };
  };
  routes.tracked=(angle,key)=>{
    const p=G.pursuit;
    // 仅挑选镜头和玩家起点，坦克从真实增援选址出发，途中不改位置、朝向或冷却。
    let gate;
    const steps=[[545,216.5,-1,0],[674,216.5,1,0],[607.3,143,0,-1],[609.4,268,0,1]];
    const area=(x,y)=>PATROL_POSTS.walkable(x/TILE,y/TILE)?'street':null;
    search:for(const [a,b,dx,dz] of steps){
      CITYGAME.goto(a+dx*4,b+dz*4);
      for(const d of [2,3,4,5,1,6,7,8])for(const t of [0,.5,-.5,1,-1]){
        const x=a+d*dx+t*dz,z=b+d*dz-t*dx;
        if(!PATROL_POSTS.walkable(x,z))continue;
        live(x,z,0);rat.ang=Math.atan2(-dz,-dx);
        const q=PursuitTank.arrivalTank(p,rat,area);
        if(!q||!newBayRoads.ramp(q.x/TILE,q.y/TILE))continue;
        gate={x,z,dx,dz,start:[q.x/TILE,q.y/TILE]};break search;
      }
    }
    if(!gate)throw Error('no public ramp approach');
    note('gate',gate);
    const {x,z,dx,dz}=gate;
    const step=()=>{G.t+=1/60;PURSUIT.update(1/60,true);CITYDAMAGE.update(1/60);};
    PursuitRegions.record(p,PURSUIT.tiers[5].min,null,false,'broken');p.loss=PURSUIT.tiers[5].min;
    let u;
    for(let j=0;j<240&&!u;j++){step();u=p.units.find(v=>v.role==='tank');}
    if(!u)throw Error('missing tank dispatch '+JSON.stringify([G.running,rat.bayTunnel,p.level,p.units.map(o=>o.role),p.region?.id,G.over]));
    const start={x:u.x/TILE,z:u.y/TILE,a:u.ang};
    let maxSlope=0,dist=0,steer=0,peak=0,risk=0,seen=0,rx=x,rz=z,many=0;
    let leader=0,lastShot=0,shotAt=0,done=0;
    if(angle==='crush'){
      const fx=Math.cos(u.ang),fz=Math.sin(u.ang),cars=[];
      for(const side of [-1,1])cars.push(parked(start.x+fx*5.31+fz*side*.87,start.z+fz*5.31-fx*side*.87,
        K*.5-u.ang,side<0?'taxi':'sedan'));
      let crushed=0,reach=0;
      drive=()=>{
        live(x+dx*5.5,z+dz*5.5,0);rat.dashT=.15;
        const tx=u.x/TILE,tz=u.y/TILE,h=VehicleRoad.street(tx,tz);
        snap([5,24,40,54,69]);
        const n=cars.filter(c=>c.effect?.crashed).length;
        if(n>crushed){
          crushed=n;Tide.fieldShot=label+'-hit'+n;
          note('squeeze',{n,dist:u.trackDist,first:cars[0].effect?.crashed,other:cars[1].effect?.crashed});
        }
        reach=Math.max(reach,u.trackDist||0);
        look([tx+fx*1.37+fz*2.94,h+7.69,tz+fz*1.37-fx*2.94],[tx+fx*1.88,h+.51,tz+fz*1.88],63);
      };
      report=()=>{note('squeeze',{crushed,reach});check(crushed===2&&reach>1.2,'multi-car contact');};
      return;
    }
    const turn=angle!=='bank';
    note('spawn',start);
    function witness(g){
      const bed=g.getObjectByName('tank:suspension'),links=g.getObjectByName('tank:links');
      if(!bed||!bed.visible)return;
      seen++;
      maxSlope=Math.max(maxSlope,Math.abs(bed.rotation.x),Math.abs(bed.rotation.z));
      if(Math.abs(bed.rotation.x)<.02)return;
      const pad=[];
      for(let j=0;j<links.count;j++){
        links.getMatrixAt(j,M);
        if(M.elements[13]>.058||Math.abs(M.elements[14])>1.26)continue;
        V.set(0,.052,0).applyMatrix4(M).applyMatrix4(links.matrixWorld);
        if(!newBayRoads.ramp(V.x,V.z))continue;
        const rise=V.y-VehicleRoad.street(V.x,V.z);
        pad.push(rise);
      }
      if(pad.length>16)peak=Math.max(peak,Math.abs(Math.min(...pad)));
    }
    drive=()=>{
      snap(angle==='reload'?[29,279,302,357,458,584,611,656]:[6,17,41,78,102,124,156,185,197,227,251,275,302,345,403,438]);
      if(u.shots>lastShot){
        lastShot=u.shots;shotAt=frames;Tide.fieldShot=label+'-fire'+u.shots;
      }
      if(shotAt){
        const f=frames-shotAt;
        if(f===5||f===13||f===38)Tide.fieldShot=label+'-recover'+lastShot+'-'+f;
        if(f===53){done++;note('return',{done,recoil:u.recoil,pitch:u.pitchKick});}
      }
      if(!leader&&u.attack?.progress>.52)leader=1;
      else if(leader===1&&lastShot&&frames-shotAt>122)leader=2;
      else if(leader===2&&u.attack?.progress>.49)leader=3;
      const ahead=leader===0?5.3:leader===1?1.2:5.24;
      const off=leader===0?.22:leader===1?9.76:leader===2?-4.22:5.5;
      rx=x+dx*ahead+dz*off;rz=z+dz*ahead-dx*off;
      live(rx,rz,0);
      rat.dashT=.14;
      if(!turn)rat.ang=Math.atan2(-dz,-dx);
      const tx=u.x/TILE,tz=u.y/TILE,h=VehicleRoad.street(tx,tz);
      if(!(frames%31))note('tank',{x:tx,z:tz,h,angle:u.ang,turn:steer,fire:u.shots,p:u.attack?.progress,dead:u.dead,game:G.over});
      dist=Math.max(dist,u.trackDist||0);steer=Math.max(steer,Math.acos(Math.cos(u.ang-start.a)));
      let cars=0;CL3.nearCars(tx,tz,8,c=>{if(c.active&&Math.hypot(c.x-tx,c.z-tz)<8)cars++;});
      if(cars>=2)risk++;
      many=Math.max(many,cars);
      if(angle==='shoulder'){
        const ahead=frames<58?-.62:frames<100?.56:1.19;
        const right=frames<94?-1:1;
        const side=right*(frames<107?2.743:4.171),y=h+(frames<103?.251:.728);
        const l=Math.cos(u.ang),k=Math.sin(u.ang);
        return look([tx+ahead*l+side*k,y,tz+ahead*k-side*l],[tx+.11*l+1.21*right*k,h+.294,tz+.11*k-1.21*right*l],69);
      }
      if(angle==='reload'&&frames>324){
        const yaw=u.ang;
        const lateral=lastShot>=2?5.04:6.39;
        return look([tx+Math.sin(yaw)*lateral+Math.cos(yaw)*2.8,h+2.93,tz-Math.cos(yaw)*lateral+Math.sin(yaw)*2.8],[tx+Math.cos(yaw),h+.914,tz+Math.sin(yaw)],58);
      }
      if(turn&&frames<54){
        const q=frames<26?1.32:-1.02;
        return look([tx+dx*q+dz*2.18,h+.59,tz+dz*q-dx*2.18],[tx+dx*.29+dz*1.24,h+.315,tz+dz*.29-dx*1.24],76);
      }
      if(angle==='reload'&&frames>=170&&frames<=247){
        return look([tx+dx*3.4-dz*1.98,h+1.2,tz+dz*3.4+dx*1.98],[tx,h+.9,tz],76);
      }
      if(turn&&frames>=172&&frames<=278){
        return look([tx+dx*2.79-dz*1.78,h+3.45,tz+dz*2.79+dx*1.78],[tx,h+.732,tz],75);
      }
      if(frames<40)look([tx-4.46,h+5.77,tz+4.12],[tx,h+.87,tz],62);
      else if(frames<127)look([tx+5.3*dx+dz*1.35,h+2.6,tz+5.3*dz-dx*1.35],[tx,h+1,tz],61);
      else if(frames<184)look([tx-3.78*dx-dz*1.8,h+1.78,tz-3.78*dz+dx*1.8],[tx,h+.64,tz],65);
      else look([tx+4.29,h+6.67,tz-3.45],[tx,h+.52,tz],71);
    };
    post=()=>{
      const g=R3.scene.getObjectByName('pursuit-tank');
      if(g?.visible)witness(g);
    };
    report=()=>{
      note('combat',{seen,maxSlope,dist,steer,peak,many,risk,shots:u.shots,done});
      if(angle==='shoulder')check(seen>96&&maxSlope>.048&&dist>2,'moving suspension');
      else check(seen>96&&maxSlope>.048&&dist>2&&steer>.62,'slope chase');
      if(angle==='reload')check(done>=2&&u.shots>=2,'continuous recoil');
    };
  };
}

// views courier-gold=139 courier-azure-rain=146
{
  routes.courier=(angle,key)=>{
    const gold=angle==='gold',x=gold?TIDE_SITE.plant.gate[0]:607.32,z=gold?149.2:148.06;
    CITYGAME.goto(x+2,z+1);
    const eb=DeliveryTraffic.spawn({x:x*TILE,y:z*TILE,yaw:gold?Math.PI/2:0,brand:gold?'yellow':'blue',speed:1.37});
    const {mesh,rider}=eb,v=new THREE.Vector3(),s=RoadFleet.dimensions.ebike.saddle;
    let miss=0,toe=0,heel=0,hands=0,travel=0,ground=0,flat=0,detached=false;
    function inside(part,x,y,z){
      part.updateWorldMatrix(true,false);
      mesh.worldToLocal(v.set(x,y,z).applyMatrix4(part.matrixWorld));
      return v;
    }
    function lens(a,b,fov){
      const at=q=>v.set(...q).applyMatrix4(mesh.matrixWorld).toArray();
      look(at(a),at(b),fov);
    }
    drive=()=>{
      Tide.fieldShot=[7,23,39,56,72,83,98,113].includes(frames)?label+'-'+frames:'';
      mesh.updateWorldMatrix(true,true);
      travel=Math.max(travel,Math.hypot(eb.x/TILE-x,eb.y/TILE-z));
      if(frames===59)check(DeliveryTraffic.use({ref:eb}),'delivery trap');
      if(frames<14)lens([1.47,1.32,1.82],[0,1.03,.069],61);
      else if(frames<30)lens([.7,1.381,.895],[.194,1.045,.519],59);
      else if(frames<46)lens([.713,.509,.033],[.114,.499,.118],57);
      else if(frames<59)lens([.701,1.25,-1.64],[0,.977,-.424],57);
      else{
        const u=eb.x/TILE,w=eb.y/TILE,h=VehicleRoad.street(u,w);
        if(frames<104)look([u+2.1,h+2.46,w+2.18],[u,h+1,w+.16],72);
        else look([u+1.62,h+.57,w-1.46],[u+.36,h+.343,w],58);
      }
    };
    post=()=>{
      const model=ActorModels.tracked.npcs.get(rider);
      if(!eb.crashed&&frames>5&&model?.group.visible){
        const {leftElbow,rightElbow,legs}=model.joints;
        for(const hand of [leftElbow,rightElbow]){
          const p=inside(hand,0,-.3,.07);
          miss=Math.max(miss,Math.hypot(Math.abs(p.x)-s.grip.x,p.y-s.grip.y,p.z-s.grip.z));hands++;
        }
        for(const leg of legs){
          const p=inside(leg.ankle,0,-.085,0);
          toe=Math.max(toe,Math.abs(p.y-s.foot.y));heel=Math.max(heel,Math.abs(p.z-s.foot.z));
        }
      }
      if(eb.crashed&&!DeliveryRide.bike(rider))detached=true;
      if(frames>107&&eb.crashed&&eb.roadPose.roll>1.39){
        let low=Infinity;
        mesh.traverse(o=>{
          if(!o.isMesh)return;
          const a=o.geometry.attributes.position;
          for(let j=0;j<a.count;j++){
            v.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld);
            low=Math.min(low,v.y-VehicleRoad.street(v.x,v.z));
          }
        });
        ground=Math.max(ground,Math.abs(low));flat++;
      }
    };
    report=()=>{
      note('rider',{hands,miss,toe,heel,travel,flat,ground,detached,bank:eb.roadPose.roll});
      check(hands>43&&miss<.021&&toe<.012&&heel<.012,'hand grip or boot');
      check(detached&&flat>5&&ground<.022,'bike ground');
    };
  };
}

// 选择有连续进场空间的实有路段。按路面采样，排除穿越园区的连通线与隧道。
function transportAxis(bend=false){
  let best,score=-Infinity;
  function offer(x,z,yaw,width=3){
    if(!Number.isFinite(x+z+yaw)||!VehicleRoad.carriage(x,z)||Math.abs(VehicleRoad.street(x,z))>.25)return;
    const fx=Math.sin(yaw),fz=Math.cos(yaw);
    let points=width*3;
    for(let i=-30;i<=30;i+=2)for(const s of [-1,1]){
      const a=x+fx*i+fz*s,b=z+fz*i-fx*s;
      const ok=VehicleRoad.carriage(a,b)&&Math.abs(VehicleRoad.street(a,b))<.23;
      points+=ok?1:Math.abs(i)<9?-16:-2;
    }
    if(bend)for(let i=-3;i<=5;i++)for(let j=-3;j<=2;j++){
      if(!VehicleRoad.carriage(x+i,z+j)||isBlockedAt((x+i)*TILE,(z+j)*TILE,13))points-=5;
    }
    CL3.nearCars(x,z,12,o=>{points-=o.effect?120:9;});
    if(points>score){best={x,z,yaw,fx,fz};score=points;}
  }
  const seen=new Set();
  CL3.nearCars(160,160,530,c=>{
    const e=c.edge;
    if(!e||c.highway||seen.has(e)||c.y>.36||e.len<27)return;
    seen.add(e);
    const {x,z,yaw}=LaneGraph.polyAt(e.pts,e.cum,e.len*.5,{});
    offer(x,z,yaw,e.width);
  });
  for(const [a,b] of [[160,160],[607,106],[175,31],[124,124],[761,430],[736,390],[1472,110]]){
    for(const q of CL3.roadAxes(a,b,0,36))offer(q.x,q.z,q.yaw,q.width);
  }
  if(!best)throw Error('missing road network');
  note('road',{...best,score});
  return best;
}

// views weddingtow-clearance=208 retrieval-loadsync=133
{
  // 队列、逐台装载和清空用同一台俯视镜头，交通和服务车辆同步推进。
  routes.weddingtow=()=>{
    const api=WorldEncounters;
    api.reset();Response3.reset();CITYGAME.goto(156,154);
    const x=160,z=134.5,yaw=Math.PI/2,fx=1,fz=0;
    CITYGAME.goto(x,z);
    const e=api.debugSpawn('roving_wedding_convoy',{x:x*TILE,y:z*TILE,baseY:StreetScene.groundAt(x*TILE,z*TILE),yaw});
    if(!e?.mesh)throw Error('no convoy');
    Object.assign(rat,{x:(x+fz*1.48)*TILE,y:(z-fx*1.48)*TILE,inv:180,vx:0,vy:0,dashT:0});
    const lifted=new Set(),slid=new Set(),away=new Set();
    let list,cleared=0,maxErr=0,carry=0,last=0,free=0,cx,cz,base;
    drive=()=>{
      Tide.fieldShot='';
      rat.inv=180;
      if(frames<11){
        cx=e.x/TILE-4.07*fx;cz=e.y/TILE-4.07*fz;base=e.baseY;
        if(frames===5||frames===10)Tide.fieldShot=label+'-line'+frames;
      }
      if(frames===11){
        api.emit('drop',{p:{x:e.x,y:e.y,floor:G.floor,fromRat:true,runny:1}});
        list=e.convoy;
        check(list?.length===3,'missing breakup');
        Object.assign(rat,{x:(cx+3.38*fz)*TILE,y:(cz-3.38*fx)*TILE});
      }
      if(frames===17)Tide.fieldShot=label+'-apart';
      if(frames===20)Object.assign(rat,{x:(cx+fz*16)*TILE,y:(cz-fx*16)*TILE});
      if(list&&frames>19&&cleared<3){
        for(let j=0;j<20&&cleared<3;j++){
          G.t+=.055;
          CL3.update(.055,cam,{player:{x:rat.x/TILE,z:rat.y/TILE}});
          Response3.update(.055);
          for(const v of list)EncounterFleet.place(v);
        }
        cleared=0;
        for(const [i,v] of list.entries()){
          const c=v.towWreck,t=c.tow;
          if(c.towed){cleared++;continue;}
          if(!t)continue;
          carry++;
          maxErr=Math.max(maxErr,v.mesh.position.distanceTo(new THREE.Vector3(t.x,t.y,t.z)));
          if(t.align===1){
            if(!lifted.has(i)){Tide.fieldShot=label+'-load'+i;lifted.add(i);}
            if(Math.hypot(t.x-c.x/TILE,t.z-c.y/TILE)>6&&!away.has(i)){away.add(i);Tide.fieldShot=label+'-haul'+i;}
          }else if(t.align>.1&&t.align<.93&&!slid.has(i)){Tide.fieldShot=label+'-ramp'+i;slid.add(i);}
        }
        if(last!==cleared){last=cleared;Tide.fieldShot=label+'-clear'+cleared;}
      }
      if(cleared===3)free++;
      // 最后一台板车离开后也要移开视线，服务车辆会等到退出视野再回收。
      if(away.size>cleared&&frames>59&&frames%39<14){
        look([cx,base+6.4,cz-17],[cx,base+.15,cz-18],57);
        return;
      }
      const eye=frames<7?9.55:frames<11?5.83:10.93;
      const side=frames<7?.39:frames<11?6.14:3.64;
      look([cx+side*fz,base+eye,cz-side*fx],[cx,base+.38,cz],frames<7?54:frames<11?62:57);
    };
    report=()=>{
      if(cleared<3)note('jam',{stats:Response3.stats(),flatbeds:G.cars.filter(c=>c.kind==='flatbed').map(c=>[c.x/TILE,c.y/TILE,c.lz,c.blockedT,c.crashed,c.reversingOut])});
      note('queue',{x,z,yaw,dispatch:Response3.stats().cleared,cleared,lifted:[...lifted],away:[...away],slid:[...slid],carry,maxErr,free});
      check(cleared===3&&lifted.size===3&&maxErr<.002&&list.every(v=>!v.mesh.visible||!v.mesh.parent),'convoy clearing');
    };
  };
}


// 在行驶中的道路车池切换指定车型，沿用路径、转向、渲染行及事故、消防系统。
// views fleetview-gt=32 fleetview-gt-night=32
// views fleetview-spill=68 fleetview-wipers=33
// views motorpool-saloons=117 motorpool-haul=117 motorpool-svc=146
// views fleetview-city=73 fleetview-outdoors=73 fleetview-city-night=73 fleetview-outdoors-night=73
// views fleetview-saloons=73 fleetview-haul=73 fleetview-svc=91 fleetview-saloons-night=73 fleetview-haul-night=73 fleetview-svc-night=91
{
  routes.fleetview=routes.motorpool=(family,subject)=>{
    const inspect=subject==='fleetview';
    const kinds={
      city:['compact','classic','fastback','wagon'],
      outdoors:['offroad','camper','tipper','refuse'],
      saloons:['sedan','taxi','z4','pickup'],
      haul:['van','truck','container','bus'],
      svc:['fireTruck','ambulance','waterTruck','concreteMixer','fuelTruck']
    }[family];
    const tint={compact:0x39b4ab,classic:0xa92e28,fastback:0x296dba,wagon:0x23665d,
      offroad:0xe39537,camper:0x36a397,tipper:0xe08a1d,refuse:0x379458,
      fireTruck:0xd23227,ambulance:0xf2f2e9,fuelTruck:0xca4429,concreteMixer:0xf08c19,
      waterTruck:0x4c98bb,bus:0x468985,taxi:0xecac35,van:0x7493aa,sedan:0xc59a71,z4:0x456884,container:0x387690,truck:0x4a8195,pickup:0x983524};
    let active=0,c,kind,set,start,meters,diff,cut,stationary,stored,seen;
    const tracked=new Set(),matrix=new THREE.Matrix4();
    CITYGAME.goto(175,31);
    const pack=[];
    function select(name){
      let score=-Infinity;
      c=null;
      CL3.nearCars(rat.x/TILE,rat.y/TILE,920,o=>{
        if(!o.active||o.drop||o.effect||o.highway||o.fireJob||o.ambJob||o.body||tracked.has(o)||o.y<-.1||o.y>.272)return;
        if(o.bus)return;
        let s=Math.min(8,o.speed)*3+(o.edge?.width||2)-Math.hypot(o.x-rat.x/TILE,o.z-rat.y/TILE)*.044;
        CL3.impactCars(o.x,o.y,o.z,10,near=>{if(o!==near)s-=near.effect?72:2;});
        if(s>score){score=s;c=o;}
      });
      if(!c)throw Error('no lane unit '+name);
      kind=name;set=CL3.vehicleModel(kind);tracked.add(c);
      Motorists.clear(c);
      const scale=c.width3/set.wid;
      Object.assign(c,{type:kind,colorHex:tint[kind],length3:set.len*scale,height3:set.roof*scale,scale});
      start=[c.x,c.z];meters=diff=stationary=seen=0;cut=stored=null;
      Object.assign(rat,{x:(c.x+7.8)*TILE,y:(c.z+7.9)*TILE,inv:210,vx:0,vy:0,dashT:0});
    }
    function at(x,y,z){
      const yaw=c.yaw+(c.effect?.skid||0);
      const co=Math.cos(yaw),si=Math.sin(yaw);
      return [c.x+(co*x+si*z)*c.scale,c.y+y*c.scale,c.z+(co*z-si*x)*c.scale];
    }
    function lens(a,b,f){look(at(...a),at(...b),f);}
    if(inspect&&family==='gt'){
      // 在行驶中检查车顶轮廓、左右车门和前后灯，保留正式街景光照。
      const angles=[
        [[-.69,.304,.765],[0,.141,.033],42],
        [[.68,.38,.686],[0,.143,.046],45],
        [[.146,.216,.751],[0,.147,.265],47],
        [[1.256,.162,0],[0,.162,0],34],
        [[.63,.271,-.78],[0,.149,-.043],43],
        [[-.753,.25,-.652],[0,.154,-.046],44]
      ];
      drive=()=>{
        Tide.fieldShot='';
        if(!frames)select('fastback');
        const i=Math.floor(frames/5),view=angles[i];
        if(!view)return;
        lens(view[0].map(x=>x*set.len),view[1].map(x=>x*set.len),view[2]);
        if(frames%5===4)Tide.fieldShot=label+'-'+i;
      };
      return;
    }
    if(inspect&&(family==='spill'||family==='wipers')){
      const wet=family==='spill';
      drive=()=>{
        Tide.fieldShot='';
        if(!frames){
          select(wet?'concreteMixer':'z4');
          if(wet){
            CITYDAMAGE.addCementZone({x:c.x,z:c.z,base:c.y,scope:'street'},4.5,25);
          }else{
            c.colorHex=0xe54838;c.speed=4.8;
            check(TrafficContact.skidTraffic(c,set,true,' '),'启动打滑雨刮');
          }
        }
        const L=set.len;
        if(wet){
          c.speed=c.cruise=0;
          lens(frames<26?[1.04*L,.34*L,.39*L]:frames<47?[-1.12*L,.74*L,-.24*L]:[.67*L,1.34*L,-.58*L],
            [0,.112*L,0],53);
        }else{
          if(frames===8||frames===16||frames===20)note('wipers',{speed:c.speed,slip:c.effect?.slipT,active:R3.scene.getObjectByName('vehicle-wipers')?.visible});
          lens(frames<13?[-.96*L,.27*L,.374*L]:frames<23?[.25*L,.423*L,.567*L]:[.762*L,.297*L,.512*L],
            [0,.225*L,.066*L],frames<13?41:frames<23?35:46);
        }
        if((wet?[22,44,64]:[4,8,12,16,20,22,26,30]).includes(frames))Tide.fieldShot=label+'-'+frames;
      };
      return;
    }
    // 在正常街景光照下对比车头、车尾。独立于后面的爆炸和残骸路线。
    if(inspect){
      drive=()=>{
        Tide.fieldShot='';
        const i=Math.floor(frames/18),f=frames%18;
        if(i>=kinds.length)return;
        if(!f){
          if(kinds[i]==='bus'){
            c=CL3.busNetwork().runs.flatMap(r=>r.cars).find(o=>o.active&&o.bus.inService&&!o.effect&&Math.abs(o.y)<.2);
            kind='bus';set=CL3.vehicleModel(kind);
            CITYGAME.goto(c.x+3,c.z+3);
          }else select(kinds[i]);
        }
        const L=set.len,h=set.roof*.53;
        if(f<6)lens([-.69*L,h+.224*L,.751*L],[0,h-.024*L,.036*L],46);
        else if(f<10)lens([(kind==='bus'?-.74:.77)*L,h+.272*L,-.684*L],[0,h-.02*L,-.045*L],46);
        // 换到车道另一侧，避开行人、公交站顶棚与透视遮挡。
        else if(f<14)lens([.676*L,h+.176*L,.722*L],[0,h-.031*L,.034*L],48);
        else lens([(kind==='bus'?.545:-.667)*L,h+.203*L,-.747*L],[0,h-.028*L,-.037*L],47);
        const angle={5:'front',9:'back',13:'right',17:'rear'}[f];
        if(angle)Tide.fieldShot=label+'-'+kind+'-'+angle;
      };
      return;
    }
    drive=()=>{
      Tide.fieldShot='';
      rat.inv=210;
      const k=Math.floor(frames/29),f=frames%29;
      if(k>=kinds.length)return;
      if(!f)select(kinds[k]);
      const L=set.len,W=set.wid;
      if(!cut&&c.type!==kind)throw Error('lane already retired '+kind);
      const h=set.roof*.5;
      if(!cut)meters=Math.max(meters,Math.hypot(c.x-start[0],c.z-start[1]));
      const issue={5:'front',8:'cab',11:'back',27:'wreck'}[f];
      if(issue)Tide.fieldShot=label+'-'+kind+'-'+issue;
      if(f<6)lens([-.604*L,.522*L,.696*L],[0,h*.99,0],51);
      else if(f<=8){
        const van=kind==='van'||kind==='ambulance',pickup=kind==='pickup';
        const tr=set.wheel.axles.length===3;
        if(kind==='bus')lens([-.671,1.279,1.925],[-.221,1.128,2.084],75);
        else if(kind==='z4')lens([-.523*W,.59*W,-.082*L],[-.117*W,.50*W,.021*L],69);
        else{
          const belt=tr?.62:van?.57:pickup?.564:.518,roof=tr?1.137:van?1.041:pickup?.93:.812;
          const v=tr?.28:van?.102:pickup?.084:.025,target=tr?.322:van?.164:pickup?.154:.061;
          lens([-.497*W,(belt+(roof-belt)*.48)*W,L*v],[-.127*W,(belt+(roof-belt)*.212)*W,L*target],73);
        }
      }
      else if(f<=12)lens([.783*L,.395*L,-.623*L],[0,h,-.069*L],48);
      else{
        if(f===13){
          TrafficContact.crashTraffic(c,set,true,'boom');cut=c.effect;
          if(cut)explodeCar(cut);
        }
        if(f>=14){
          for(let j=0;j<5;j++){G.t+=.048;TideFire.tick(.048);WRECK3.update(.048);}
          if(f===24&&cut?.rest)stored={...cut.rest};
          if(f>=25&&stored)stationary=Math.max(stationary,Math.abs(cut.rest.y-stored.y));
        }
        const p=cut?.rest;
        if(p){
          const a=p.yaw,d=L*c.scale;
          look([p.x+d*(.62*Math.cos(a)+.57*Math.sin(a)),p.y+d*.622,p.z+d*(.57*Math.cos(a)-.62*Math.sin(a))],
            [p.x,p.y+h*.6,p.z],54);
        }
      }
      if(f===28){
        pack.push({kind,meters,seen,diff,stationary,active:c.active,roll:cut?.rest?.roll,
          wreck:!!cut?.exploded,tri:set.bands.map(b=>[b.paintMesh,b.trimMesh,b.lightMesh].reduce((n,m)=>
            n+(m.geometry.index?.count||m.geometry.attributes.position.count)/3,0))});
        note('lane',pack.at(-1));
        active++;
      }
    };
    post=()=>{
      if(!cut?.exploded||frames%29<22)return;
      const shell=R3.scene.getObjectByName('wreck:cars-'+kind+'-paint-0');
      if(!shell?.visible||!cut.rest)return;
      let nearest=Infinity;
      for(let i=0;i<shell.count;i++){
        shell.getMatrixAt(i,matrix);
        const a=matrix.elements,p=cut.rest;
        nearest=Math.min(nearest,Math.hypot(a[12]-p.x,a[13]-p.y,a[14]-p.z));
      }
      if(Number.isFinite(nearest)){diff=Math.max(diff,nearest);seen++;}
    };
    report=()=>{
      check(active===kinds.length&&pack.every(o=>o.wreck&&o.seen>1&&o.meters>.05&&o.meters<10&&o.diff<.01),'traffic motion and blast handover');
    };
  };
}


// 同一批车型的冷却后断面。用桥面事故落地时的正式残骸入口，在道路上排布检查。
// views scrapyard-supported=104
{
  routes.scrapyard=()=>{
    CITYGAME.goto(160,134.5);
    const {x,z,yaw,fx,fz}=transportAxis();
    CITYGAME.goto(x,z);
    Object.assign(rat,{x:(x+4*fz)*TILE,y:(z-4*fx)*TILE,inv:170,vx:0,vy:0});
    const rows=['sedan','taxi','z4','pickup','van','truck','container','bus','fireTruck','ambulance','waterTruck','concreteMixer','fuelTruck']
      .map((kind,i)=>{
        const side=i%2?1:-1,d=5.92*(Math.floor(i*.5)-3),spec=CL3.vehicleModel(kind);
        const px=x+fx*d+fz*side*1.467,pz=z+fz*d-fx*side*1.467;
        const w=WRECK3.parkCarWreck({x:px,z:pz,base:VehicleRoad.street(px,pz),scope:'street',kind,
          len:spec.len,wid:spec.wid,exploded:true,yaw:yaw+(side<0?Math.PI:0)},true);
        return {kind,side,w,initial:0,peak:0,drift:0,submitted:0};
      });
    // 落地后的摆动本身是演出。等摆动自然结束，才开始记录静置漂移。
    for(let j=0;j<12;j++)WRECK3.update(.019);
    for(const row of rows)row.initial=row.w.rest.y;
    const m=new THREE.Matrix4();
    drive=()=>{
      Tide.fieldShot='';
      const j=Math.min(12,Math.floor(frames/8)),row=rows[j],{kind,w,side}=row;
      const {x:a,y:h,z:b,yaw:r}=w.rest;
      if(frames%8===6)Tide.fieldShot=label+'-'+kind;
      const v=w.len*.571,s=side*(j%2?1:-1);
      look([a+Math.cos(r)*s*v+Math.sin(r)*v*.95,h+w.len*.576,b-Math.sin(r)*s*v+Math.cos(r)*v*.95],[a,h+.431,b],54);
    };
    post=()=>{
      const j=Math.min(12,Math.floor(frames/8));
      const row=rows[j],w=row.w;
      if(frames%8<3)return;
      const o=R3.scene.getObjectByName('wreck:cars-'+w.kind+'-paint-0');
      if(!o?.visible||!o.count)return;
      const p=w.rest;
      let error=Infinity;
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,m);
        const a=m.elements;
        error=Math.min(error,Math.hypot(a[12]-p.x,a[13]-p.y,a[14]-p.z));
      }
      row.peak=Math.max(error,row.peak);
      row.drift=Math.max(row.drift,Math.abs(row.initial-p.y));
      row.submitted++;
    };
    report=()=>{
      note('charred',rows.map(({kind,peak,drift,submitted})=>({kind,peak,drift,submitted})));
      check(rows.every(q=>q.submitted>1&&q.peak<.003&&q.drift<.015),'wrecks shift after settling');
    };
  };
}


// views railcar-junction=127 railcar-crumple=122
{
  routes.railcar=mode=>{
    const all=Tide.qaTrains,broken=mode==='crumple';
    const step=(dt,p)=>BAYRAIL.update(dt,{player:{x:p.x,z:p.z},paused:false});
    const v=new THREE.Vector3(),side=new THREE.Vector3();
    function viewModel(g,eye,target,fov){
      g.updateWorldMatrix(true,true);
      const at=q=>v.set(...q).applyMatrix4(g.matrixWorld).toArray();
      look(at(eye),at(target),fov);
    }
    function pin(u,p){
      if(BAYRAIL.active())BAYRAIL.reset(false);
      CITYGAME.goto(p.x+4,p.z+5);
      Object.assign(rat,{x:(p.x+4)*TILE,y:(p.z+5)*TILE,inv:250,vx:0,vy:0});
      if(u.line.underground){
        const h=CITY3D.stationIndex.hubOf(u.line.stations[0]),entry=CITY3D.entryPoint(h,2.1,.13);
        Object.assign(rat,{x:entry.x*TILE,y:entry.z*TILE});
        check(BAYRAIL.enter(h)&&BAYRAIL.active(),'underground concourse');
      }
      step(0,p);
      express=u;
    }
    if(!broken){
      let m,d,maxTurn=0,joinErr=0,panels=0,chair=false;
      const cases=['green','airport','blue'],records=[];
      function arrive(id){
        const line=all.filter(u=>u.line.id===id);
        let t;
        for(let j=0;j<710&&!t;j++){
          t=line.find(u=>u.stop&&u.open&&u.left>2.4);
          if(!t)step(.143,line[0].cars[1].position);
        }
        if(!t)throw Error('no train at platform '+id);
        const c=t.cars[1];pin(t,c.position);
        m=R3.scene.getObjectByName(c.name);d=Math.sign(c.door);
        records.push({id,stop:t.stop.id,open:c.door,initial:t.s});
      }
      arrive(cases[0]);
      drive=()=>{
        Tide.fieldShot='';
        const j=Math.floor(frames/33),f=frames%33;
        if(j<3){
          if(j&&f===0)arrive(cases[j]);
          const t=express,c=t.cars[1],r=records.at(-1),p=c.position;
          const shot={6:'door',10:'seats',14:'handle',19:'closed',23:'moving',27:'nose',30:'window'}[f];
          if(shot)Tide.fieldShot=label+'-'+cases[j]+'-'+shot;
          if(f===16)for(let k=0;k<84&&Math.abs(c.door)>.001;k++)step(.135,p);
          if(f>=20)step(.129,p);
          if(f===19)r.closed=c.door;
          if(f===31)r.travel=Math.abs(t.s-r.initial);
          if(f===24&&j===1){
            const o=c.fittings['seat:1:1'];
            const q={...RailTrain.world(c,2.14,1.028,.754),scope:'cabin',car:c,base:p.y};
            CITYDAMAGE.damage(o,1000,false,true,q);
            chair=o.broken&&!t.cars[0].fittings['seat:1:1'].broken;
          }
          step(0,p);
          if(f<8||f>=16&&f<20)viewModel(m,[.229,1.45,d*2.782],[.133,1.39,0],69);
          else if(f<13||f>27)viewModel(m,[.554,1.314,-.313],[2.439,1.121,.736],65);
          else if(f<16)viewModel(m,[.379,1.616,d*.151],[.874,1.846,d*1.021],71);
          else if(f<25)viewModel(m,[3.05,1.377,.02],[-1.32,1.447,0],71);
          else viewModel(R3.scene.getObjectByName(t.cars[0].name),[5.684,1.543,1.728],[2.46,1.483,0],69);
          return;
        }
        if(frames===99){
          const eligible=()=>all.filter(t=>!t.line.underground&&!t.stop&&t.speed>4&&t.cars[1].position.y>1);
          const turn=t=>Math.abs(Math.sin(t.cars[0].rotation.y-t.cars[1].rotation.y));
          let t;
          for(let i=0;i<218;i++){
            t=eligible().sort((a,b)=>turn(b)-turn(a))[0]||t;
            if(t&&turn(t)>.129)break;
            step(.141,express.cars[1].position);
          }
          if(!t)throw Error('no curved train');
          pin(t,t.cars[1].position);
          m=R3.scene.getObjectByName(t.cars[1].name);
        }
        const [a,b]=express.cars;
        step(.038,b.position);
        const bend=Math.abs(Math.sin(a.rotation.y-b.rotation.y));
        maxTurn=Math.max(maxTurn,bend);
        if([101,106,111,117,122].includes(frames))Tide.fieldShot=label+'-curve'+frames;
        if(frames<104)viewModel(m,[9.11,13.86,-9.68],[.36,1,0],67);
        else if(frames<115)viewModel(m,[3.885,1.58,2.563],[3.572,1.35,.53],57);
        else viewModel(m,[2.534,1.478,0],[7.244,1.39,.073],77);
        const link=m.getObjectByName('rail:bellows');
        if(link?.visible){
          link.updateWorldMatrix(true,false);
          const pos=link.geometry.attributes.position;
          v.fromBufferAttribute(pos,pos.count-4).applyMatrix4(link.matrixWorld);
          const q=RailTrain.world(a,-3.413,.588,-.586);
          joinErr=Math.max(joinErr,v.distanceTo(side.set(q.x,q.y,q.z)));
          panels++;
        }
      };
      report=()=>{
        note('through',{records,maxTurn,joinErr,panels,chair,line:express.line.id});
        check(records.length===3&&records.every(r=>Math.abs(r.open)>.99&&!r.closed&&r.travel>.21),'doors and start');
        check(chair&&maxTurn>.044&&panels>4&&joinErr<.002,'bellows and local seats');
      };
      return;
    }
    if(BAYRAIL.active())BAYRAIL.reset(false);
    let point,span,landed=0,impacted=0;
    for(let i=0;i<780&&!point;i++){
      for(const t of all){
        const l=t.line;
        if(l.underground||t.stop||t.speed<8)continue;
        const s=t.s+24*t.dir;
        if(s<(l.portal||0)+10||s>l.drawEnd-10||l.stations.some(a=>Math.abs(a.s-s)<26))continue;
        const p=l.at(s);
        if(p.y<3.8||[-16,0,16,32].some(d=>{
          const q=l.at(s+d*t.dir);
          return CITY3D.isSea(q.x,q.z)||CITY3D.buildingAt(Math.floor(q.x),Math.floor(q.z));
        }))continue;
        point=p;span=s;pin(t,p);
        break;
      }
      if(!point)step(.135,{x:rat.x/TILE,z:rat.y/TILE});
    }
    if(!point)throw Error('no elevated route');
    const t=express,models=t.cars.map(c=>R3.scene.getObjectByName(c.name));
    const f=point,ux=f.dx,uz=f.dz;
    drive=()=>{
      Tide.fieldShot=[5,12,16,18,23,32,47,79,87,96,103,116].includes(frames)?label+'-'+frames:'';
      rat.inv=150;
      if(frames===7){
        const e=Evidence.begin('impact','炸断高架桥');
        check(Evidence.within(e,()=>BAYTRACK.collapseSpan(t.line,span,6.8,{fromRat:true})),'bridge gap');
      }
      if(frames>=7){
        G.t+=.083;
        step(.083,f);CITYIMPACT.update(.083);WRECK3.update(.083);
      }
      const hit=models.filter(m=>!!m.getObjectByName('rail:shards'));
      impacted=Math.max(impacted,hit.length);
      landed=Math.max(landed,CITYIMPACT.stats().restingTrains);
      if(frames<76||!hit.length){
        look([f.x-uz*24-ux*8,f.y+15,f.z+ux*24-uz*8],[f.x,f.y*.57,f.z],66);
      }else{
        const sideOf=g=>Math.sign(g.getObjectByName('rail:shards').geometry.attributes.position.getZ(0));
        const heightOf=g=>v.set(0,1.82,sideOf(g)*2.12).applyMatrix4(g.matrixWorld).y;
        const m=hit.sort((a,b)=>heightOf(b)-heightOf(a))[0],k=m.name.endsWith(':1')?-1:1;
        const sign=sideOf(m);
        if(frames<83){
          const p=m.position;
          look([p.x+5.03,p.y+9.746,p.z+2.312],[p.x,p.y+.561,p.z],65);
        }else if(frames<92)viewModel(m,[k*1.74,1.913,2.461*sign],[k*2.142,1.764,.86*sign],76);
        else if(frames<101)viewModel(m,[k*.917,1.332,-.113],[2.223*k,1.727,.89*sign],71);
        else if(frames<110)viewModel(m,[.179,1.529,2.65*sign],[.139,1.471,0],64);
        else viewModel(m,[k*2.64,1.557,.141],[1.51*k,1.776,.891*sign],71);
      }
    };
    report=()=>{
      const stats=CITYIMPACT.stats();
      note('impact',{line:t.line.id,span,impacted,landed,derailed:stats.derailed,couplers:stats.couplers});
      // 同一处断桥也可能波及反方向的列车。全场统计可超三节，目标列车逐节检查。
      check(landed>=3&&impacted===models.length&&!BAYTRACK.running(t.line.id),'carriage impact');
    };
  };
}


// views sail-home=158
{
  // 从码头步行上船，船期自然走完两段航程，最后从原舷梯离船。
  routes.sail=()=>{
    const ship=TIDE_FERRY,p=TIDE_SITE.ports[0],deck=ship.deck;
    const i=TIDE_VESSEL.people.findIndex(a=>!a.sit&&!a.level),seat=TIDE_VESSEL.people[i];
    CITYGAME.goto(p.x,p.z);G.t=9;ship.reset();ship.tick(.033);
    Object.assign(rat,{x:p.x*TILE,y:p.z*TILE,vx:0,vy:4*TILE,inv:255,dashT:0});
    ship.move(rat,.033);rat.vy=0;
    let close=0,gap=0,drift=0,steps=0,away=0,off=false;
    const berths=[],shots={5:'foot',11:'board',20:'near',27:'yield',37:'clear',46:'out',55:'turn',
      65:'coast',71:'berth',78:'jetty',91:'depart',106:'homeward',117:'align',123:'dock',131:'cross',140:'lip',150:'ashore'};
    drive=()=>{
      const f=frames;
      Tide.fieldShot=shots[f]?label+'-'+shots[f]:'';
      const dt=f<39?.088:f<70?1.64:f<95?.974:f<123?1.249:.083;
      const n=Math.ceil(dt/.075);
      for(let j=0;j<n;j++){
        G.t+=dt/n;ship.tick(dt/n);
        const r=ship.passenger(),b=ship.boat();
        if(!r)continue;
        if(berths.at(-1)!==b.berth)berths.push(b.berth);
        const s=Math.sin(b.yaw),c=Math.cos(b.yaw);
        if(f<=38||f>=124){
          const u=f>=15&&f<30?-.608:0;
          const v=f<30?-2.456:f<=38?0:f>=124?7.08:0;
          const du=(u-r.u)*n/dt,dv=(v-r.v)*n/dt;
          rat.vx=(du*c+dv*s)*TILE;rat.vy=(-du*s+dv*c)*TILE;
          ship.move(rat,dt/n);rat.vx=rat.vy=0;
          if(!ship.riding()){off=true;break;}
        }
        const pivot=ship.supportAt(rat.x/TILE,rat.y/TILE);
        gap=Math.max(gap,Math.abs(pivot-r.y));
        drift=Math.max(drift,Math.hypot(rat.x/TILE-(b.x+c*r.u+s*r.v),rat.y/TILE-(b.z-s*r.u+c*r.v)));
        if(b.berth<0)away++;
        steps++;
      }
      const b=ship.boat(),r=ship.passenger();
      const c=Math.cos(b.yaw),s=Math.sin(b.yaw);
      const at=(u,y,v)=>[b.x+c*u+s*v,b.y+y,b.z-s*u+c*v];
      const view=(u,h,v,a,y,l,zoom)=>look(at(u,h,v),at(a,y,l),zoom);
      if(f<13)view(-1.44,2.31,6.7,.22,.663,r?.v??3.6,64);
      else if(f<32)view(.531,1.69,-.874,-1.014,1.87,-2.61,68);
      else if(f<40)view(-.09,2.3,1.04,-1.21,2.16,-2.73,67);
      else if(f<54)view(-12.38,6.71,9.48,1,1.76,1.8,66);
      else if(f<69)view(16.27,10.78,-21.64,0,1.93,0,51);
      else if(f<84)view(-6.15,4.96,11,0,1.112,4.25,62);
      else if(f<99)view(16.414,10.674,15.321,0,1.741,0,56);
      else if(f<110)view(-9.87,8.72,-17.58,0,1.26,0,63);
      else if(f<125)view(5.84,4.35,9.63,0,1.41,4.81,62);
      else if(f<144)view(-1.691,2.195,6.561,0,.67,r?.v??6.34,62);
      else view(3.012,1.848,8.81,0,.596,5.345,61);
    };
    post=()=>{
      const guest=R3.scene.getObjectByName('潮声号 · 旅客 '+(i+1));
      if(guest)close=Math.max(close,Math.hypot(guest.position.x-seat.u,guest.position.z-seat.v));
    };
    report=()=>{
      note('voyage',{steps,berths,away,close,gap,drift,off,time:G.t,v:ship.passenger()?.v});
      check(berths.join(',')==='0,-1,1,-1,0'&&away&&off,'return crossing');
      check(close>.035&&close<.097&&gap<.001&&drift<.001,'guest and ramp');
    };
  };
}

// views flare-wheels=92 rollover-viaduct=101
{
  routes.flare=()=>{
    const field=TIDE_AIRFIELD,[x,z]=Runway.axis(19,6);
    CITYGAME.goto(x,z);Object.assign(rat,{x:x*TILE,y:z*TILE,inv:180,vx:0,vy:0,dashT:0});
    const eye={x,z};
    field.reset();
    const timetable=flightSchedule(Runway,TIDE_JET.floor);
    const clock=i=>(timetable.duration-timetable.apronTime-i*timetable.duration*.5+timetable.duration)%timetable.duration;
    const id=clock(0)<clock(1)?0:1;
    let index=0,gear=0,touch=false,front=false,peak=0,main=0,nose=0;
    const samples=[];
    for(let i=0;i<1130;i++){
      field.update(.125,eye,false);
      const p=field.state().aircraft[id];
      if(p?.phase==='进近'&&p.s>=-79&&p.s<0)break;
    }
    const mesh=R3.scene.getObjectByName('白帆航空 / '+(id?'CW 610':'CW 321'));
    const stages=[[-68,'approach'],[-19,'flare'],[16,'low'],[39,'main'],[47,'contact'],[60,'roll'],[74,'nose'],[98,'flat'],[128,'brake'],[174,'taxi']];
    const v=new THREE.Vector3();
    drive=()=>{
      Tide.fieldShot='';
      const now=field.state().aircraft[id];
      const dt=now.s>24&&now.s<110?.036:.087;
      field.update(dt,eye,false);
      const a=field.state().aircraft[id];
      mesh.updateWorldMatrix(true,false);
      const at=(u,h,w)=>v.set(u,h,w).applyMatrix4(mesh.matrixWorld).toArray();
      main=at(2.91,.449-TIDE_JET.floor,2.029)[1]-.449-Runway.H;
      nose=at(0,.304-TIDE_JET.floor,-9.572)[1]-.304-Runway.H;
      if(index<stages.length&&a.s>=stages[index][0]){
        Tide.fieldShot=label+'-'+stages[index++][1];
        samples.push([a.phase,a.s,a.speed,main,nose]);
      }
      if(a.height<.001&&a.phase==='落地减速'&&a.s<200){
        gear++;peak=Math.max(peak,Math.abs(main));
        if(nose>.3)touch=true;
        if(nose<.001)front=true;
      }
      const F=TIDE_JET.floor;
      const view=(u,h,w,o,y,k,fov)=>look(at(u,h-F,w),at(o,y-F,k),fov);
      if(a.s<-48)view(22.814,4.961,-28.613,0,3.688,1.764,58);
      else if(a.s<0)view(13.446,2.651,-12.012,2.698,2.871,-1.461,63);
      else if(a.s<30)view(8.32,1.598,6.184,2.37,1.31,1.478,58);
      else if(a.s<55)view(5.67,.831,3.26,2.961,.65,2.026,49);
      else if(a.s<71)view(9.151,.794,-6.46,2.219,1.154,-3.011,68);
      else if(a.s<115)view(2.923,.575,-10.62,.13,.805,-9.584,53);
      else if(a.s<155)view(17.61,1.371,-8.947,0,2.829,-4.987,61);
      else view(23.63,9.857,-27,0,2.96,0,57);
    };
    report=()=>{
      note('flare',{id,samples,gear,touch,front,peak});
      check(touch&&front&&peak<.003&&gear>9,'main and nose touchdown');
    };
  };
  routes.rollover=()=>{
    const candidates=[];
    CL3.nearCars(160,160,1500,c=>{
      if(!c.effect&&c.highway&&c.y>3.9&&c.speed>7&&c.active&&!CITY3D.isSea(c.x,c.z)){
        candidates.push(c);
      }
    });
    const score=c=>c.y+(c.type==='sedan'?23:c.type==='taxi'?17:c.type==='z4'?13:0);
    candidates.sort((a,b)=>score(b)-score(a));
    let m,type,p0,sign,ang,peak=0,landed=false,removed=false,base;
    const start=CITYIMPACT.stats(),marks=new Set();
    for(const c of candidates){
      const spec=CL3.vehicleModel(c.type);
      const b=TrafficContact.vehicleBody(c,spec);
      for(const side of [1,-1]){
        b.slipAngle=side*.98;b.ratIncidentUntil=G.t+3;
        if(!CITYIMPACT.skid(c,spec,b))continue;
        type=c.type;sign=side;ang=c.yaw;base=c.y;
        m=R3.scene.getObjectByName('impact:'+type);p0=m.position.clone();break;
      }
      if(m)break;
    }
    if(!m)throw Error('no exposed elevated lane '+candidates.length);
    const eye=p=>Object.assign(rat,{x:(p.x-2.51)*TILE,y:(p.z+6.514)*TILE,inv:180,vx:0,vy:0,dashT:0});
    CITYGAME.goto(p0.x,p0.z);eye(p0);
    let p=p0;
    drive=()=>{
      Tide.fieldShot='';
      if(frames>5){
        const dt=landed?.085:.029;
        G.t+=dt;CITYIMPACT.update(dt);WRECK3.update(dt);
      }
      if(m.parent)p=m.position.clone();
      else removed=true;
      const r=Math.abs(m.rotation.z);
      peak=Math.max(peak,r);
      const stats=CITYIMPACT.stats();
      landed=landed||stats.landings>start.landings;
      for(const [ok,name] of [[frames===5,'launch'],[r>.48,'side'],[r>1.425,'tip'],[r>2.67,'inverted'],
        [r>3.66,'spin'],[landed,'hit'],[removed,'scrap'],[frames===88,'rest']]){
        if(!ok||marks.has(name))continue;
        marks.add(name);Tide.fieldShot=label+'-'+name;break;
      }
      const fx=Math.sin(ang),fz=Math.cos(ang),h=landed?5.387:2.45;
      look([p.x+fx*3.6-fz*sign*6.38,p.y+h,p.z+fz*3.6+fx*sign*6.38],[p.x,p.y+.654,p.z],55);
    };
    report=()=>{
      note('spin',{type,peak,landed,removed,marks:[...marks],base,final:p.y});
      check(peak>1.57&&landed&&removed,'overturn and wreck');
    };
  };
}

// views allaboard-jetway=128 allaboard-shades=36 fallout-exposure=79 fallout-first=20
{
  const terminal=TIDE_SITE.terminal;
  const station=(u,v)=>Object.assign(rat,{x:(terminal.x0+u)*TILE,y:(terminal.y0+v)*TILE,
    vx:0,vy:0,ang:-Math.PI/2,dashT:0,inv:230,hidden:0});
  routes.allaboard=angle=>{
    if(!CITYGAME.enterBuilding(terminal.id,1))throw Error('terminal unavailable');
    const {built}=CITYGAME.current(),g=TIDE_T1.gates[0],roster=G.npcs.filter(n=>n.tripT1);
    const head=roster.find(n=>n.tripT1.gate===g.id&&!n.tripT1.previous);
    if(!head)throw Error('no check-in queue');
    const records=[],seen=new Set();
    let maxGap=0,maxRise=0,elapsed=0,seated=0;
    const local=n=>[n.x/TILE-terminal.x0,n.y/TILE-terminal.y0];
    const deck=(u,v)=>TIDE_T1.deck(v,u);
    const at=(u,h,v)=>[terminal.x0+u,terminal.storey+h+deck(u,v),terminal.y0+v];
    function eye(u,h,v,a,y,b,fov){
      station(u+.039,v+.091);
      look(at(u,h,v),at(a,y,b),fov);
    }
    if(angle==='shades'){
      // 只使用机场正常生成的旅客。从过道和靠窗座位观察关闭的遮光板。
      station(g.axis,73.21);
      drive=()=>{
        Tide.fieldShot='';
        if(frames<13){
          look(at(g.axis-.07,1.307,73.62),at(g.axis+1.44,1.208,72.17),64);
          if(frames===11)Tide.fieldShot=label+'-row';
        }else if(frames<26){
          look(at(g.axis+.91,1.19,73.694),at(g.axis+1.502,1.275,73.5),48);
          if(frames===24)Tide.fieldShot=label+'-pull';
        }else look(at(g.axis-.044,1.286,73.68),at(g.axis+.105,1.142,68.79),65);
      };
      report=()=>note('cabin',{gate:g.id,scheduled:roster.filter(n=>n.tripT1?.gate===g.id).length});
      return;
    }
    drive=()=>{
      Tide.fieldShot='';
      const dt=.055;
      if(frames<126){
        for(let j=0;j<12;j++){
          G.t+=dt;elapsed+=dt;
          built.update(dt);
          for(const n of roster)if(n.tripT1){
            const [x0,z0]=local(n);
            TIDE_PASSENGERS.move(n,dt,false);
            const [x1,z1]=local(n);
            if(z0>40){
              maxGap=Math.max(maxGap,Math.hypot(x1-x0,z1-z0));
              maxRise=Math.max(maxRise,Math.abs(deck(x1,z1)-deck(x0,z0)));
            }
          }
        }
      }
      if(frames===126){
        for(const n of roster){
          const q=n.tripT1;
          records.push([q?.gate,q?.seat?.plate,q?.events,q?.index,n.seatMix,local(n)]);
          if(q?.events.join()==='ticket,screen,verified,cabin,sit'&&q.seat?.occupied&&
            n.vehicleSeat?.seat===q.seat&&Passengers.riding(n)===TIDE_STRUCTURE.airframe(q.gate)&&n.seatMix>.98)seated++;
        }
      }
      const [x,z]=local(head);
      const stage=(id,ok)=>{
        if(!ok||seen.has(id)||Tide.fieldShot)return;
        Tide.fieldShot=label+'-'+id;seen.add(id);
      };
      if(frames<3||z<13){
        eye(x+2.418,1.521,z+2.713,x-.39,1.17,z,67);stage('desk',frames>3);
      }else if(z<26){
        eye(x+1.841,1.484,24.831,x,1.236,21.485,63);stage('pass',z>20.65);
      }else if(z<42.42){
        eye(g.x+2.095,1.683,38.245,g.x-.178,1.212,40.218,63);stage('reader',z>39.15);
      }else if(z<56){
        eye(g.x-.881,1.514,z+2.755,x,1.135,z-.273,68);
        stage('slope',z>47);
      }else if(z<61.71){
        eye(g.axis+.531,1.597,61.659,g.axis-2.333,1.083,60.428,66);
        stage('bend',x>g.x+1.122);stage('door',x>g.axis-.59);
      }else if(z<79.62){
        eye(g.axis+.046,1.639,z+3.121,x,1.21,z-.137,72);
        stage('aisle',z>66);stage('cabin',z>75);
      }else{
        const other=TIDE_T1.gates[1];
        const plane=frames<108?g:other;
        eye(plane.axis+.116,1.426,75.226,plane.axis-.014,1.066,80.5,67);
        stage('row',frames>101);stage('second',frames>121);
      }
    };
    report=()=>{
      note('boarding',{elapsed,records,seated,maxGap,maxRise,seen:[...seen]});
      check(seated===roster.length&&maxGap<.14&&maxRise<.08,'gate and passenger seating');
    };
  };
  routes.fallout=angle=>{
    if(!TIDE_FRAME.inside()&&!CITYGAME.enterBuilding(terminal.id,1))throw Error('no terminal');
    const g=TIDE_T1.gates[0],s=TIDE_AIRPORT.state(),room=CITYGAME.current();
    station(g.axis,59.72);Object.assign(s,{pages:[0,1,2,3],pageUntil:0});
    if(!s.decks[g.id]?.open)TIDE_DECK.use(g.id);
    for(let i=0;i<23;i++){G.t+=.052;room.built.update(.052);}
    station(g.axis,57.74);
    if(!TIDE_RUNAWAY.start(g))throw Error('no aircraft access');
    const a=TIDE_RUNAWAY.state();
    const press=i=>{TIDE_RUNAWAY.choose(i-a.chosen);TIDE_RUNAWAY.interact();};
    const advance=dt=>{
      G.t+=dt;
      if(a.pose)TIDE_AIRFIELD.update(dt,a.pose,false);
      TIDE_RUNAWAY.update(dt);
      TIDE_WRECKAGE.update(dt);WRECK3.update(dt);updateFX(dt);
    };
    // 正常面板操作与方向输入，等待当班航班让行，进入已验证的坠机流程。
    for(let j=0;j<1800&&!a.falling;j++){
      if(a.stage==='panel')press(1);
      else if(a.stage==='stand')press(3);
      else if(a.stage==='idle')press(0);
      else if(a.stage==='taxi'){
        PlayInput.key('KeyW',true);PlayInput.key('KeyD',!!a.turn);
      }else if(a.stage==='runway'){
        PlayInput.key('KeyD',false);
        if(a.v>=21.5)press(2);
      }else if(a.stage==='air'&&a.pose.height>9&&a.time-a.beat>.51)press([1,2,0][a.pranks]);
      advance(.074);
    }
    PlayInput.clear();
    if(!a.falling)throw Error('no descent '+[a.stage,a.s,a.v,a.pranks]);
    while(a.dropout-(a.time-a.since)>.29)advance(.039);
    let hit=0;
    const log=[];
    cam.fov=43;cam.updateProjectionMatrix();
    drive=()=>{
      Tide.fieldShot='';
      advance(hit&&frames-hit>19?.063:.019);
      if(a.hit&&!hit)hit=frames;
      if(angle!=='first'&&frames===6)Tide.fieldShot=label+'-before';
      if(hit&&(angle==='first'?frames===hit:[0,2,5,9,16,22,29,38,53,72,89].includes(frames-hit))){
        Tide.fieldShot=label+'-'+(frames-hit);
        log.push([frames-hit,a.time-a.touch,a.stage,G.flash]);
      }
      TIDE_RUNAWAY.camera(cam);cam.updateMatrixWorld(true);
    };
    report=()=>{
      const parts=TIDE_WRECKAGE.stats().at(-1);
      note('breakup',{hit,parts,log});
      if(angle==='first')check(hit&&parts?.sections===11,'missing impact frame');
      else check(hit&&parts?.sections===11&&parts.landed===11,'aircraft wreck and touchdown');
    };
  };
}
