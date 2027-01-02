// Character contact checks drive the real game in the disposable field project.
// views pelt-rat=12 pelt-hamster=12 pelt-capybara=12
// views rubblepaw-rat=55 rubblepaw-hamster-rain=47 rubblepaw-capybara=55
// views chairpass-rat=62 chairpass-hamster=58 chairpass-capybara=44 seatslip-table=71
// views tyreline-hamster=56 tyreline-capybara-rain=56
// views botcross-avoid=208 chairhold-fit=87
{
  const round=x=>Math.round(x*10000)/10000;
  const select=(id,x,z,ang)=>{
    Object.assign(rat,{x:x*TILE,y:z*TILE,hero:id,inv:75,hidden:0,ang,vx:0,vy:0,jumpY:0,jumpVy:0,prankLift:0,dashT:0});
    playerSupport();
    ActorModels.preparePlayer();
  };
  // 固定街面和视角，按体型调整距离，保留逆光轮廓与脚下接触面。
  routes.pelt=id=>{
    switchFloor(0);
    const x=1468,z=149,k=id==='hamster'?.67:id==='capybara'?1.34:1;
    CITYGAME.goto(x,z);
    select(id,x,z,.28);
    const y=CITYGAME.groundYAt(rat.x,rat.y);
    look([x+.45*k,y+.355*k,z+.83*k],[x,y+.18*k,z],36);
    report=()=>check(ActorModels.ratGroup()?.userData.hero===id,'wrong coat model');
  };
  const series=marks=>{Tide.fieldShot=marks.includes(frames)?label+'-'+frames:'';};
  const vert=new THREE.Vector3();
  function vertices(root,each){
    root.updateWorldMatrix(true,true);
    root.traverseVisible(m=>{
      if(!m.geometry)return;
      const key=m.userData.sole?'paw':m.name==='rat:tail'?'tail':
        (m.name.endsWith(':coat')||m.name.endsWith(':face')||['nose','ear','jaw'].includes(m.name))?'coat':null;
      if(!key)return;
      const p=m.geometry.attributes.position.array;
      for(let j=0;j<p.length;j+=3)each(vert.fromArray(p,j).applyMatrix4(m.matrixWorld),key);
    });
  }
  function scanFloor(height){
    const min={paw:99,tail:99,coat:99};
    let max=0,count=0;
    function assess(){
      const root=ActorModels.ratGroup();
      if(frames<3||!root.visible)return;
      let low=99;
      vertices(root,(v,k)=>{
        const gap=v.y-height(v.x,v.z);
        min[k]=Math.min(min[k],gap);
        if(k==='paw')low=Math.min(low,gap);
      });
      max=Math.max(max,low);count++;
    }
    function result(){
      note('sole,tail,coat,highest support gap',[count,...Object.values(min).map(round),round(max)]);
      check(count>8&&Math.min(...Object.values(min))>-.001&&max<.026,'ground clearance');
    }
    return {assess,result};
  }
  routes.rubblepaw=id=>{
    switchFloor(0);
    const b=CB3.buildingAt('bld-downtown-019');
    CITYGAME.goto(b.x0-4,b.cz);
    if(!CITYBREACH.ruined(b.id))CITYBREACH.sweep(b.raw);
    const o=PartIndex.query(b.cx,0,b.cz,38,18).find(o=>o.site===b.id&&o.name==='ramp');
    if(!o)throw Error('collapse missing slab');
    const {c,s}=o.solidShape;
    const slope=(x,z)=>rubbleHeight(o,(x-o.x)*s+(z-o.z)*c);
    const at=(u,v,h)=>[o.x+u*c+v*s,rubbleHeight(o,v)+h,o.z-u*s+v*c];
    const start=.53,turn=id==='hamster'?-1:1;
    const [x,y,z]=at(0,start*turn,0);
    select(id,x,z,Math.atan2(-c*turn,-s*turn));
    const stats=scanFloor(slope),k=id==='rat'?1:id==='hamster'?.566:1.23;
    const move=t=>{
      const [x,y,z]=at(0,(start-t*1.09)*turn,0);
      Object.assign(rat,{x:x*TILE,y:z*TILE,vx:-1.16*s*turn*TILE,vy:-1.16*c*turn*TILE,
        jumpY:y-WorldManager.playerBase(),jumpVy:0});
      syncCarSupportAfterMove();
    };
    let on=0;
    move(0);
    drive=t=>{
      series([6,18,35]);
      const p=ActorModels.ratGroup().position,v=(p.x-o.x)*s+(p.z-o.z)*c;
      look(at(1.24*k,v-.54*k*turn,.466*k),at(0,v,.168*k),47);
      if(rat.onPlatform)on++;
    };
    post=()=>{stats.assess();move(Math.min(1,(frames+1)/(Tide.fieldFrames-2)));};
    report=()=>{note('rubble',[on,o.rise,o.d,rat.jumpY]);check(on>32,'no platform');stats.result();};
  };
  routes.chairpass=routes.seatslip=key=>{
    const table=key==='table',id=table?'rat':key;
    if(!G.inBuilding)switchFloor(table?1:0);
    let x,z;
    if(table){x=HX(18);z=HY(13.5);}
    else{
      rat.hero='rat';rat.jumpY=0;
      if(!G.inBuilding){
        search:for(const b of CITY3D.allBuildings){
          if(b.enterable===false||b.infill||b.newBay||b.airport||b.marina||CITYBREACH.ruined(b.id))continue;
          for(let level=0;level<Math.min(b.floors?.length||0,5);level++){
            const p=FloorPlans.generate(b,level);
            if(p.objs.filter(o=>o.kind==='chair'&&o.desk==null).length<3)continue;
            if(CITYGAME.enterBuilding(b.id,level))break search;
          }
        }
      }
      if(!G.inBuilding)throw Error('no room');
      storage={kind:'chairpass'};
      const {plan}=CITYGAME.current();
      const samples=[];
      for(const q of plan.objs){
        if(q.kind!=='chair'||q.broken||q.desk!=null)continue;
        const px=q.centerX??q.x+(q.w||1)*.5,pz=q.centerZ??q.y+(q.h||1)*.5;
        const clearance=CONTACT3.clearance(px,pz);
        samples.push([px,pz,clearance]);
        if(Math.abs(clearance-.4115)>.035)continue;
        Object.assign(rat,{x:px*TILE,y:pz*TILE,ang:Math.PI/2});
        CONTACT3.facing(0);
        if(!CONTACT3.canFit(HERO3.active.body))continue;
        x=px;z=pz;break;
      }
      note('seating',[plan.program,G.inBuilding.id,G.inBuilding.level,samples.slice(0,8)]);
    }
    if(!x)throw Error('no passable chair');
    const k=id==='hamster'?.72:id==='rat'?1:1.25;
    const base=table?FLOOR1_Y:CITYGAME.floorBaseY()+CONTACT3.heightAt(x,z);
    const start=table?-.89:-.739;
    select(id,x-(table?.59:0),z+start,Math.PI/2);
    const entry=rat.y/TILE;
    let limit=9,closest=9,moved=0,under=0,contact=9;
    const along=()=>rat.y/TILE-z;
    const h=table?.639:.4115;
    drive=()=>{
      series([7,20,32,41,50,62]);
      const r=ActorModels.ratGroup().position;
      const eye=[r.x+1.24*k,base+.221*k,r.z+.339*k];
      if(table){eye[0]=x-.23;eye[1]=base+.29;eye[2]=r.z+1.08;}
      look(eye,[r.x,base+.144*k,r.z],48);
    };
    post=()=>{
      if(frames<2)return;
      const rz=along();
      if(Math.abs(rz)<.24)under++;
      let foot=9;
      vertices(ActorModels.ratGroup(),(p,key)=>{
        if(key==='paw')foot=Math.min(foot,p.y-base);
        const u=p.x-x,v=p.z-z;
        if(Math.abs(v)<(table?.408:.222)&&Math.abs(u)<(table?.83:.23))limit=Math.min(limit,base+h-p.y);
        for(const d of [-1,1])for(const e of [-1,1]){
          const half=table?.0305:.0195;
          if(p.y>base+h)continue;
          const diff=Math.max(Math.abs(u-d*(table?.756:.183)),Math.abs(v-e*(table?.351:.179)))-half;
          closest=Math.min(closest,diff);
        }
      });
      contact=Math.min(foot,contact);
      rat.vy=TILE*1.55;
      const before=rat.y;
      CONTACT3.move(rat,0,TILE*.026,11);
      moved+=(rat.y-before)/TILE;
    };
    report=()=>{
      note('gap',{x,z,id,entry,moved,under,limit,closest,contact,stop:along(),fit:CONTACT3.canFit(HERO3.active.body)});
      check(id==='capybara'?along()<-.22&&under<4:along()>.28&&under>10,'narrow opening');
      check(closest>-.002&&limit>-.002&&contact>-.002,'edge clipping');
    };
  };
  routes.tyreline=id=>{
    switchFloor(0);
    const k=id==='hamster'?.73:1.09;
    let pose,at,dir,side;
    search:for(const o of MAP[0].objs){
      const p=o._carPose;
      if(!p||o.broken)continue;
      const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
      at=(u,v,h)=>[p.x+u*c+v*s,p.y+h,p.z-u*s+v*c];
      for(const sign of [-1,1]){
        side=sign*(p.wid*.5+HERO3.get(id).body.waist+.065);
        dir=Math.atan2(c,s);
        let free=true;
        for(const v of [-1.22,-.68,-.04,.68,1.18]){
          const [x,,z]=at(side,v,0);
          Object.assign(rat,{x:x*TILE,y:z*TILE,ang:dir,jumpY:0,hero:id});
          CONTACT3.facing(Math.PI/2-dir);
          if(!CONTACT3.canFit(HERO3.get(id).body)){free=false;break;}
        }
        if(!free)continue;
        pose=p;break search;
      }
    }
    if(!pose)throw Error('parked car');
    const [x,,z]=at(side,-1.28,0);
    select(id,x,z,dir);
    let min=9;
    drive=t=>{
      series([8,23,43]);
      const v=-1.28+t*2.19;
      look(at(side+Math.sign(side)*(1.21*k+.59*t),v+.54,.29*k+.26*t),at(side,v,.178*k),54);
    };
    post=()=>{
      const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
      vertices(ActorModels.ratGroup(),p=>{
        min=Math.min(min,Math.abs((p.x-pose.x)*c-(p.z-pose.z)*s)-pose.wid*.5);
      });
      Object.assign(rat,{vx:2.19*TILE*s,vy:2.19*TILE*c});
      CONTACT3.move(rat,rat.vx/(Tide.fieldFrames-2),rat.vy/(Tide.fieldFrames-2),11);
    };
    report=()=>{
      const distance=Math.hypot(rat.x/TILE-x,rat.y/TILE-z);
      note('body to side',{distance,min,width:pose.wid,side});check(min>=0&&distance>1.61,'car contact');
    };
  };
  routes.botcross=()=>{
    if(!CITYGAME.enterBuilding('bld-downtown-001',0))throw Error('lobby closed');
    select('capybara',555.5,274.83,Math.PI/2);
    const base=CITYGAME.floorBaseY()+CONTACT3.heightAt(555.5,274.83);
    const x=rat.x/TILE,z=rat.y/TILE;
    let samples=0,min=9,count=0,peak=0;
    drive=()=>{
      series([91,128,147,164,181,195]);
      look([x+.33,base+1.91,z-.68],[x,base+.1,z],56);
    };
    post=()=>{
      const b=Pranks.robot();
      if(!b)return;
      samples++;
      let d=9;
      vertices(ActorModels.ratGroup(),p=>{
        if(p.y<base+.027||p.y>base+.166)return;
        d=Math.min(d,Math.hypot(p.x-b.x/TILE,p.z-b.y/TILE)-.319);
      });
      if(d<min){min=d;peak=frames;}
      if(d<-.001)count++;
    };
    report=()=>{note('body vs cleaner',{samples,min,count,peak});check(samples>110&&count===0,'cleaner collision');};
  };
  routes.chairhold=()=>{
    if(!CITYGAME.enterBuilding('bld-downtown-001',0))throw Error('lobby closed');
    const x=555.5,z=275.5;
    select('rat',x,z,Math.PI/2);
    const base=CITYGAME.floorBaseY(),h=base+CONTACT3.heightAt(x,z)+CONTACT3.clearance(x,z);
    ActorModels.player.playOnce('sitUp',1.25);
    let min=9;
    drive=()=>{
      series([6,18,33,51,69]);
      look([x+.37,base+.238,z+.76],[x,base+.195,z],49);
    };
    post=()=>{
      vertices(ActorModels.ratGroup(),p=>{
        if(Math.abs(p.x-x)<.23&&Math.abs(p.z-z)<.222)min=Math.min(min,h-p.y);
      });
    };
    report=()=>{note('headroom',{min,h});check(min>-.001,'pose crosses seat');};
  };
}

// Four ground-level street actors per photograph. Columns visit 12 styles, rows 8 headwear choices.
// views capsule-00=9 capsule-01=9 capsule-02=9 capsule-03=9 capsule-04=9 capsule-05=9 capsule-06=9 capsule-07=9 capsule-08=9 capsule-09=9 capsule-10=9 capsule-11=9 capsule-12=9 capsule-13=9 capsule-14=9 capsule-15=9 capsule-16=9 capsule-17=9 capsule-18=9 capsule-19=9 capsule-20=9 capsule-21=9 capsule-22=9 capsule-23=9
// views clubkit-front=22 clubkit-shoulder=22 clubkit-cuffs=22 clubkit-boots-rain=22 clubkit-frost=22 clubkit-lobby-night=22 clubkit-distance=22 clubkit-proxy=22
{
  const hats=[null,...HAT_KINDS,'beret'];
  const colours=['#99604c','#315463','#cb7154','#b68842','#f0af35','#f2e7db','#173650','#a74a65'];
  const tops=Object.keys(TOP_TYPES);
  const joins=[];
  const area=[1468,149];
  function resetLine(){
    for(const p of joins){
      const i=G.npcs.indexOf(p);
      if(i>=0)G.npcs.splice(i,1);
    }
    joins.length=0;
    switchFloor(0);
    const [x,z]=area;
    CITYGAME.goto(x,z);
    Object.assign(rat,{x:(x-3.5)*TILE,y:(z+.86)*TILE,inv:100,vx:0,vy:0,hidden:0});
    G.evtNext=9999;
  }
  function person(x,z,seed,opts,ang,kind='walker'){
    const n=spawnNPC(kind,x,z,{seed});
    Object.assign(n.look,{hasUmb:false,apron:false,bag:false,phone:false,prop:'none',scale:1},opts);
    Object.assign(n,{x:x*TILE,y:z*TILE,ang,floor:0,vx:0,vy:0,state:'watch',backUntil:G.t+25});
    joins.push(n);G.npcs.push(n);
    return n;
  }
  function standing(n){
    const m=ActorModels.tracked.npcs.get(n);
    if(!m?.group.visible)return null;
    return m;
  }
// views tailoring-locks=14 tailoring-colour=31
  routes.tailoring=angle=>{
    resetLine();
    const [x,z]=area,wide=angle==='colour';
    for(let i=0;i<4;i++){
      const n=person(x+(i-1.5)*.718,z,34233+731*i,wide?{
        ...styles[i],girth:.852+.122*i,pattern:'solid',mask:i===1,bagColor:'#26618d'
      }:{
        hairStyle:['wild','long','bald','mohawk'][i],hatKind:null,hat:null,glasses:i===2,
        top:['suit','sweater','vest','shirt'][i],girth:.857+.131*i,pattern:i===3?'plaid':'solid'
      },1.41+i*.101);
      Object.assign(n,{attention:0,lookBoth:0,lookDown:0,lookAngle:n.ang});
    }
    drive=t=>{
      const d=wide?3.1+Math.max(0,t-.24)*36:2.29;
      if(wide){
        Object.assign(rat,{x:x*TILE,y:(z+d)*TILE});
        Tide.fieldShot=[6,15].includes(frames)?label+'-'+frames:'';
      }
      look([x+.041*d,wide?1.276:1.505,z+d],[x,wide?.938:1.38,z],2*Math.atan((wide?1.42:.892)/d)*180/Math.PI);
    };
    report=()=>{
      const actual=joins.filter(standing).length,hats=R3.scene.getObjectByName('pedHat')?.count;
      note('tailoring',{actual,hats});
      check(wide?!actual&&hats>=4:actual===4,'clothes LOD');
    };
  };
  routes.capsule=no=>{
    resetLine();
    const v=+no,k=Math.floor(v/3),hat=hats[k],x=area[0],z=area[1];
    for(let i=0;i<4;i++){
      const h=v%3*4+i,a=(v*4+i+11)*15331;
      person(x+(i-1.5)*.582,z,a,{
        hairStyle:HAIR_STYLES[h],hatKind:hat,hat:hat?colours[k]:null,hatColor:colours[k],
        top:tops[(h+5*k)%tops.length],pattern:(k+h)%3?'solid':'plaid',girth:.79+.185*i,
        mask:((h+3*k)%11===8),glasses:(h+3*k)%7===1,beard:(h+k)%7===3?'stubble':null
      },Math.PI/2+[.21,-.125,.18,-.27][i]);
    }
    look([x,1.595,z+1.893],[x,1.516,z],43);
    report=()=>{
      const keys=joins.map(n=>standing(n)?.info().lookKey);
      note('capsule',keys);
      check(keys.every(Boolean)&&new Set(keys).size===4,'missing actor');
    };
  };
  const styles=[
    {top:'hoodie',prop:'bag',bag:true,gait:'bouncy',hairStyle:'ponytail',hatKind:'beret',hat:'#dc7071'},
    {top:'raincoat',prop:'deliverybox',hairStyle:'wild',hatKind:'helmet',hat:'#f9bc36'},
    {top:'suit',prop:'briefcase',hairStyle:'curly',hatKind:'guardcap',hat:'#324066'},
    {top:'jacket',hairStyle:'long',hatKind:'hat',hat:'#ddaa67',prop:'camera'}
  ];
  routes.clubkit=angle=>{
    resetLine();
    const [x,z]=area,mid=angle==='distance',far=angle==='proxy',front=angle==='front';
    const frost=angle==='frost',rain=angle==='boots';
    const st=[];
    for(let i=0;i<4;i++){
      const n=person(x+(i-1.5)*.81,z,1674831+1333*i,{...styles[i],girth:.85+.145*i,
        bagColor:'#26618d',beard:null,mask:i===1,pattern:'solid',glasses:i===2},1.22+i*.106);
      st.push(n);
    }
    if(mid||far)Object.assign(rat,{x:x*TILE,y:(z+(mid?10:30))*TILE});
    if(frost)WX.set('snow',{instant:true});
    const cast=ActorModels.tracked.npcs;
    drive=t=>{
      for(const [i,n] of st.entries()){
        if(frost){n.snow=.86;n.lookDown=.28*t;n.lookBoth=.58*Math.sin(t*3);}
        if(rain||angle==='cuffs'){
          n.stepWeight=1;n.walkSpeed=73;n.stepLength=.54;n.stepPhase=t*5.93+.3*i;
          n.vy=73;n.state='walk';
        }
      }
      if(rain||angle==='cuffs'){
        const u=x+(rain?.852:-.829);
        look([u+.42,.228,z+1.21],[u,.244,z],46);
        Tide.fieldShot=[7,15].includes(frames)?label+'-'+frames:'';
      }else if(angle==='shoulder'){
        look([x-.455,1.62,z-1.522],[x-.857,1.24,z],53);
      }else if(mid||far){
        look([x+.39,1.26,z+(mid?8:24)],[x,1,z],mid?38:29);
      }else if(angle==='lobby')look([x+1.64,1.15,z+3.67],[x,.966,z],43);
      else look([x,front?.986:1.685,z+(front?3.53:2.78)],[x,front?.903:1.429,z],front?45:44);
    };
    report=()=>{
      const m=st.map(standing);
      note('clubkit',m.map(o=>[o?.info().lookKey,o?.info().snow]));
      if(!far)check(m.every(Boolean),'lost kit');
      if(frost)check(m.every(o=>o?.info().snow),'no snow on shoulders');
      if(far)check(!m.some(Boolean)&&R3.scene.getObjectByName('pedHat')?.count>=4,'proxy hats absent');
    };
  };
}

// views binding-room=18 binding-print=12 binding-sleeve=11 binding-loose=71 binding-splinters=89 binding-vinylfall=83 fishdock-live=27
{
  routes.binding=(angle,subject)=>{
    if(!G.inBuilding&&!CITYGAME.enterBuilding('arcade-113',0))throw Error('bookshop unavailable');
    storage={kind:subject};
    const plan=CITYGAME.current().plan;
    CITYACT.listIndoor(plan);
    const recs=CITYACT.indoorRecs();
    const record=recs.find(r=>r.variant.key==='vinyl');
    const x=record?.px/TILE,z=record?.py/TILE;
    const s=record?Math.sign(Math.cos(record.rot||0)):1;
    const y=CITYGAME.floorBaseY();
    const sites=plan.objs.filter(o=>o.kind==='bookshelf').map(o=>({
      x:o.centerX??o.x+o.w*.5,z:o.centerZ??o.y+o.h*.5,s:o.flip?-1:1,o
    }));
    const score=b=>Math.hypot(b.x-x,b.z-z);
    const b=sites.sort((a,b)=>score(a)-score(b))[0];
    note('bookshop',{kit:plan.kit,shelves:sites.map(e=>[e.x,e.z,e.s]),x,z,s,recs:recs.map(r=>r.variant.key)});
    if(!record||!b)throw Error('bookshop inventory');
    const pair=Math.abs(b.z-z)<.25&&Math.abs(b.x-x)<2.52;
    if(pair)b.s=s;
    const aim=pair?(x+b.x*2)/3:b.x;
    const right=angle==='sleeve'||angle==='loose'||angle==='vinylfall',dir=right?s:b.s;
    const focus=right?x:b.x,fz=right?z:b.z;
    Object.assign(rat,{x:(focus-.97*dir)*TILE,y:(fz+dir*.86)*TILE,inv:75,vx:0,vy:0,ang:-1.03*dir});
    if(angle==='room'){
      note('original bay windows',plan.windowRows?.map(r=>[r.edge.nx,r.edge.nz,r.panes.length]));
      look([aim+.21*dir,y+1.11,fz+dir*2.55],[aim,y+1.033,fz],64);
    }
    if(angle==='print')look([focus-.53*dir,y+1.255,fz+dir*.98],[focus-.14*dir,y+1.108,fz+dir*.144],48);
    if(angle==='sleeve')look([x+.462*s,y+1.365,z+s*1.453],[x,y+.781,z],55);
    if(angle==='loose'){
      check(CITYACT.debugUse(recs.indexOf(record),'indoor'),'record interaction');
      drive=t=>{
        Tide.fieldShot=[13,21,42].includes(frames)?label+'-'+frames:'';
        look([x+s*.283,y+1.84,z+s*(2.026+t*.744)],[x,y+1.125+.32*Math.sin(t*4),z+s*(.39+.41*t)],61);
      };
    }
    if(angle==='splinters'){
      check(CITYDAMAGE.damage(b.o,999,false,true),'bound volumes break');
      drive=t=>{
        Tide.fieldShot=[6,17,36].includes(frames)?label+'-'+frames:'';
        look([focus+.474*dir,y+1.39,fz+dir*2.825],[focus,y+.912-.806*t,fz+dir*.21],61);
      };
    }
    if(angle==='vinylfall'){
      drive=t=>{
        Tide.fieldShot=[7,18,28,47].includes(frames)?label+'-'+frames:'';
        if(frames===12)check(CITYDAMAGE.damage(record,999,false,true),'album damage');
        const down=Math.min(1,Math.max(0,(t-.26)*2.1));
        look([x+.489*s,y+1.28+down*.617,z+s*(1.435+down*1.038)],[x,y+.771-.623*down,z+s*.389*down],56);
      };
    }
    report=()=>{
      note('book support',{x,z,y,pair,broken:!!b.o.broken,record:!!record.broken});
      if(angle==='vinylfall'){
        const set=R3.scene.getObjectByName('wreck:bound-disc');
        note('album covers',set?.count||0);
        check(record.broken&&set?.count>0,'no bound disc after damage');
      }
      else check(record.group.visible,'music cabinet hidden');
    };
  };
  routes.fishdock=()=>{
    switchFloor(0);
    const r=STREET_SPACE.market,x=r.x1-.82,z=(r.y0+r.y1+1)*.5+3.32;
    CITYGAME.goto(x+1,z);
    rat.inv=75;
    drive=()=>{
      Tide.fieldShot=[8,18].includes(frames)?label+'-'+frames:'';
      if(frames<13)look([x+.92,1.55,z-.138],[x,1.163,z],46);
      else if(frames<22)look([x+1.02,2.124,z-2.08],[x,1.109,z-1.98],52);
      else look([x+2.26,1.675,z-2.64],[x-.14,.994,z-1.086],57);
    };
  };
}

// views watchful-rat=48 auditorium-neighbours=37
{
  routes.watchful=id=>{
    switchFloor(0);
    const o=G.owners.find(n=>n.homeLandlord);
    const x=HX(20),z=HY(12.2)-.51;
    if(!o)throw Error('owner missing');
    Object.assign(rat,{hero:id,x:x*TILE,y:(z+.529)*TILE,inv:90,ang:-Math.PI/2,vx:0,vy:0,jumpY:0,jumpVy:0,hidden:0});
    Object.assign(o,{state:'chase',floor:0,x:x*TILE,y:z*TILE,ang:Math.PI/2,vx:0,vy:0});
    playerSupport();ActorModels.preparePlayer();
    let ok=false,min=99,max=0,had=0,offset=0,peak=null;
    const point=new THREE.Vector3();
    drive=t=>{
      if(frames===8){
        const {started,paused}=G3;
        G3.started=true;G3.paused=false;
        rat.inv=0;ok=Capture.catchOwner(o);
        G3.started=started;G3.paused=paused;
      }
      if(Capture.active()&&G3.paused)Capture.update(1/60);
      const h=ActorModels.tracked.owners.get(o);
      if(h?.joints&&Capture.active()){
        const r=ActorModels.ratGroup().position;
        const [l,u]=[h.joints.leftElbow,h.joints.rightElbow].map(e=>{
          e.updateWorldMatrix(true,false);
          point.set(0,-.30,.07).applyMatrix4(e.matrixWorld);
          return point.distanceTo(r);
        });
        if(frames>28){
          min=Math.min(min,l,u);max=Math.max(max,l,u);had++;
          const gap=Math.hypot(r.x-rat.x/TILE,r.z-rat.y/TILE);
          if(gap>offset){
            offset=gap;
            peak={frame:frames,sim:[rat.x/TILE,rat.y/TILE],hero:[r.x,r.z],owner:[h.group.position.x,h.group.position.z],npc:[o.x/TILE,o.y/TILE]};
          }
        }
      }
      const r=ActorModels.ratGroup().position;
      const head=h?.joints?.head;
      if(!head)return;
      const face=(az,dist=.613)=>{
        head.updateWorldMatrix(true,false);
        const tmp=(x,y,z)=>point.set(x,y,z).applyMatrix4(head.matrixWorld).toArray();
        look(tmp(dist*Math.sin(az),.135,.045+dist*Math.cos(az)),tmp(0,.121,.044),30);
      };
      if(frames<9||frames>=29&&frames<34)face(0);
      else if(frames>=34&&frames<39)face(.765);
      else if(frames>=39&&frames<44)face(1.485);
      else{
        const q=h.group.position;
        const k=Math.atan2(r.x-q.x,r.z-q.z)+1.235;
        const centre=head.localToWorld(point.set(0,.12,0));
        const b=.41*r.y+.59*centre.y;
        const u=.5*(r.x+centre.x),v=.5*(r.z+centre.z);
        look([u+1.654*Math.sin(k),b+.18,v+1.654*Math.cos(k)],[u,b,v],53);
      }
      Tide.fieldShot=[5,15,23,31,36,41].includes(frames)?label+'-'+frames:'';
    };
    report=()=>{
      const caught=Capture.state();
      note('grasp',{id,glasses:Math.abs(o.houseId|0)%4===1,ok,caught,min,max,had,offset,peak,y:ActorModels.ratGroup().position.y});
      check(ok&&had>7&&caught?.by==='owner'&&caught.t>.22&&offset<.183,'missed owner grab');
      Capture.releaseCaptor(o);
      rat.inv=90;rat.hero='rat';ActorModels.preparePlayer();
    };
  };
  routes.auditorium=(angle,subject)=>{
    let row;
    for(const b of CITY3D.allBuildings){
      if(b.use!=='cinema'||b.enterable===false||!b.floors?.length)continue;
      for(let l=0;l<Math.min(4,b.floors.length);l++){
        const p=FloorPlans.generate(b,l);
        if(!p.objs.some(o=>o.kind==='cinemaBank'&&!o.tier&&o.w>=4))continue;
        if(!CITYGAME.enterBuilding(b.id,l))continue;
        row=CITYGAME.current().plan.objs.find(o=>o.kind==='cinemaBank'&&!o.tier&&o.w>=4);
        if(row)break;
      }
      if(row)break;
    }
    if(!row)throw Error('auditorium row unavailable');
    storage={kind:subject};
    const y=CITYGAME.floorBaseY()+.1,x=row.x+row.w*.5,z=row.y+.48;
    const owner={x:x*TILE,y:z*TILE},crowd=[];
    function neighbours(){
    for(let i=0;i<row.w;i++){
      const px=row.x+i+.5;
      const occupant=G.npcs.find(a=>Math.hypot(a.x/TILE-px,a.y/TILE-z)<.423);
      if(occupant){crowd.push(occupant);continue;}
      const n=EventNPCs.spawn(owner,{indoor:true,floor:0,baseKind:'walker',
        look:i%3===0?'elder':i%2?'shopper':'worker',lookOverrides:{scale:[.867,1,1.161,.948,1.035][i%5],prop:'none',hasUmb:false,hatKind:null,hat:null},
        ai:'seated_victim',seated:true,x:(row.x+i+.5)*TILE,y:z*TILE,ang:Math.PI/2,seed:9721+i});
      if(n){n.eventNpc.seatAnchor={row,y};crowd.push(n);}
    }
    }
    Object.assign(rat,{x:(x-2)*TILE,y:(z+1.43)*TILE,vx:0,vy:0,inv:90});
    const seat=row.x+1.6;
    drive=()=>{
      if(frames===8)neighbours();
      Tide.fieldShot=[18,25,31].includes(frames)?label+'-'+frames:'';
      if(frames<20)look([seat+.214,y+.846,z+2.434],[seat,y+.647,z+.13],53);
      else if(frames<28)look([seat+.37,y+.33,z+1.506],[seat,y+.285,z+.26],46);
      else if(frames<34)look([seat-.502,y+1.315,z+1.026],[seat-.086,y+.572,z+.244],54);
      else look([x,y+.714,z+2.127],[x,y+.691,z+.12],78);
    };
    report=()=>{
      const actors=crowd.map(o=>ActorModels.tracked.npcs.get(o));
      note('nearby',G.npcs.filter(a=>Math.abs(a.y/TILE-z)<1.07&&Math.abs(a.x/TILE-x)<3).map(a=>[a.x/TILE,a.y/TILE,a.eventNpc?.ai,a.seatMix,a.kind,a.post?.type]));
      note('crowd',{x,y,z,w:row.w,ids:crowd.map(o=>[o.look.scale,o.seatMix]),actual:actors.filter(a=>a?.group.visible).length});
      check(crowd.length===row.w&&actors.filter(a=>a?.group.visible).length>=3,'crowd missing');
      EventNPCs.clear(owner);
    };
  };
}

// views petsteps-incline=59 petsteps-step-rain=59 hound-incline=52 hound-step-rain=52
{
  const cats=[];
  let owner;
  const height=(x,z)=>CITY3D.walkHeightAt(x,z)??0;
  function site(which){
    switchFloor(0);G.evtNext=900;
    if(owner){
      const i=G.npcs.indexOf(owner);
      if(i>=0)G.npcs.splice(i,1);
    }
    for(const c of cats){
      const i=G.cats.indexOf(c);
      if(i>=0)G.cats.splice(i,1);
    }
    cats.length=0;
    let x=607.3,z=148.8,sign=-1;
    if(which==='step'){
      x=1468;z=149;
      CITYGAME.goto(x,z);
      let best=-1e5;
      // The coast runs north to south. Cross the raised paving instead of running along it.
      for(let k=-48;k<=48;k++){
        const a=1468+k*.041;
        const d=height(a+.034,z)-height(a-.034,z);
        if(Math.abs(d)<.017||Math.abs(d)>.186)continue;
        if(![-1,1].every(u=>Math.abs(height(a+.3,z+u)-height(a+.3,z))<.014&&
            Math.abs(height(a-.3,z+u)-height(a-.3,z))<.014))continue;
        const score=Math.abs(d)-.0003*Math.abs(k);
        if(score>best){x=a;sign=Math.sign(d);best=score;}
      }
      check(best>-10,'no raised curb');
    }
    CITYGAME.goto(x,z);
    rat.x=(x-2.1)*TILE;rat.y=(z-2.8*sign)*TILE;rat.inv=90;
    const across=which==='step';
    const at=(u,v,dy=0)=>across?[x+v*sign,dy,z-u*sign]:[x+u*sign,dy,z+v*sign];
    const h=(v)=>across?height(x+v*sign,z):height(x,z+v*sign);
    note('street',{x,z,sign,rise:h(.65)-h(-.65)});
    return {x,z,sign,at,h,across};
  }
  routes.petsteps=which=>{
    const {x,z,sign,at,h,across}=site(which);
    const ids=which==='step'?['white','fat','gray']:['tabby','black','kitten'];
    const models=ActorModels.tracked.cats;
    for(let i=0;i<3;i++){
      const [px,,pz]=at(i-1,-.46);
      const c=makeCat(ids[i],px,pz,0);
      Object.assign(c,{area:'field',ang:sign*Math.PI/2-(across?Math.PI/2:0),homeZone:'street',cityHome:{x:px,y:pz},
        entries:[],safeX:c.x,safeY:c.y,roamR:6*TILE,patrol:[{x:px,y:pz}],hunt:true,alert:1});
      G.cats.push(c);cats.push(c);
    }
    let shown=0,jump=0,low=999;
    const transform=new THREE.Matrix4(),point=new THREE.Vector3();
    drive=t=>{
      const b=-.59+1.348*t;
      const turn=clamp((t-.62)*3.1,0,1);
      for(const [i,c] of cats.entries()){
        const k=(i-1)*.106+turn*(i===1?1.86:.451);
        const [px,,pz]=at(i-1+.21*turn,b);
        const ang=Math.atan2(sign*Math.cos(k),sign*Math.sin(k))-(across?Math.PI/2:0);
        Object.assign(c,{x:px*TILE,y:pz*TILE,ang,state:'chase',stun:0,
          vx:1.38*TILE*Math.cos(ang),vy:1.38*TILE*Math.sin(ang),alert:1});
        const m=models.get(c);
        if(!m?.group.visible)continue;
        shown++;
        if(frames===9&&m.playOnce('pounce',.825))jump++;
        m.group.updateWorldMatrix(true,true);
        m.group.traverseVisible(legs=>{
          if(!legs.isInstancedMesh||legs.count!==4)return;
          const p=legs.geometry.attributes.position;
          for(let idx=0;idx<4;idx++){
            legs.getMatrixAt(idx,transform);transform.premultiply(legs.matrixWorld);
            for(let j=0;j<p.count;j++){
              point.fromBufferAttribute(p,j).applyMatrix4(transform);
              low=Math.min(low,point.y-height(point.x,point.z));
            }
          }
        });
      }
      Tide.fieldShot=[6,22,34,41,49].includes(frames)?label+'-'+frames:'';
      const y=h(b);
      if(frames<12||frames>=45)look(at(.361,b+2.504,y+.474),at(0,b,y+.342),48);
      else if(frames<29)look(at(.723,b+.907,y+.357),at(0,b,y+.282),47);
      else look(at(1.07,b+1.06,y+.54),at(0,b,y+.337),51);
    };
    report=()=>{note('paws',{ids,jump,shown,low});check(jump===3&&shown>122,'lost cats');};
  };
  routes.hound=which=>{
    const {x,z,sign,at,h,across}=site(which);
    const n=owner=spawnNPC('commuter',x,z,{seed:which==='step'?10311:80321});
    Object.assign(n.look,{scale:1,prop:'none',bag:false,hasUmb:false});
    Object.assign(n,{pet:true,ang:sign*Math.PI/2,x:(x-sign*.3)*TILE,y:(z+sign*.1)*TILE,floor:0,vx:0,vy:0});
    G.npcs.push(n);
    let shown=0,peak=0,roll=0;
    drive=t=>{
      const turn=clamp((t-.681)*3.6,0,1),angle=(sign===1?0:Math.PI)+(across?Math.PI/2:0)+turn*2.016;
      const [cx,,b]=at(0,-.54+1.027*t);
      const sn=Math.sin(angle),cs=Math.cos(angle);
      Object.assign(n,{x:(cx+sn*.62-cs*.3)*TILE,y:(b+cs*.62+sn*.3)*TILE,
        ang:Math.PI/2-angle,travel:t*1.016,stepWeight:1,stepPhase:t*6.28,
        vx:sn*49,vy:cs*49,walkSpeed:49,stepLength:.61,state:'walk'});
      n.dogReact=t>.465&&t<.68?{until:G.t+1,x:(cx+1.12*sn-.13*cs)*TILE,y:(b+1.12*cs+.13*sn)*TILE}:null;
      const m=R3.scene.getObjectByName('pedDog'),tail=R3.scene.getObjectByName('pedDogTail');
      let aimX=cx,aimZ=b,d=1.1;
      for(let i=0;i<(m?.count||0);i++){
        const p=m._tideTrs,q=i*9;
        const dist=Math.hypot(p[q]-cx,p[q+2]-b);
        if(dist>d)continue;
        d=dist;shown++;aimX=p[q];aimZ=p[q+2];
        peak=Math.max(peak,Math.abs(p[q+4]));
        if(tail?._tideTrs)roll=Math.max(roll,Math.abs(tail._tideTrs[q+5]));
      }
      const y=height(aimX,aimZ);
      Tide.fieldShot=[8,18,27,33,42].includes(frames)?label+'-'+frames:'';
      const side=sign*.941,front=sign*(turn>.55?-.358:.287);
      look([aimX+(across?front:side),y+.379,aimZ+(across?-side:front)],[aimX,y+.213,aimZ],49);
    };
    report=()=>{note('hound',{shown,peak,roll});check(shown>21&&peak>.01&&roll>.091,'dog contact');};
  };
}
