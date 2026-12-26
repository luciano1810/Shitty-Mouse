// views across-home=14 latch-home-night=10 nick-home=22 moveleaf-home=2 sidewall-home=96
// views across-gates=14 latch-gates-night=10 nick-gates=22 moveleaf-gates=2 sidewall-gates=96
// views across-steel=14 latch-steel-night=10 nick-steel=22 moveleaf-steel=2 sidewall-steel=96
// views across-coffee=14 latch-coffee-night=10 nick-coffee=22 moveleaf-coffee=2 sidewall-coffee=96
// views across-mall=14 latch-mall-night=10 nick-mall=22 moveleaf-mall=2 sidewall-mall=96
// views across-hotel=14 latch-hotel-night=10 nick-hotel=22 moveleaf-hotel=2 sidewall-hotel=96
// views across-lattice=14 latch-lattice-night=10 nick-lattice=22 moveleaf-lattice=2 sidewall-lattice=96
// views across-roll=14 latch-roll-night=10 nick-roll=22 moveleaf-roll=2 sidewall-roll=96
// views ruins-start ruins-strike=35 ruins-tilt=73 ruins-land=206 ruins-newdoor reborn-door reborn-check
{
  const types={home:'wood_home',gates:'apt_security',steel:'industrial_steel',coffee:'cafe_french',
    mall:'glass_auto',hotel:'hotel_brass',lattice:'qilou_lattice',roll:'shutter_roll'};
  const catalogue=new Map();
  function gate(key){
    if(catalogue.has(key))return catalogue.get(key);
    const style=types[key],anchor=sampleEntry(style);
    const options=CITY3D.allBuildings.filter(b=>b.entrance&&!b.airport&&!b.newBay&&!b.marina&&
      BuildingDoors.doorSpec(b).style===style&&(CB3.buildingAt(b.id)||CBAY.shellFor(b.id)?.length));
    const score=b=>Math.min(b.path||0,8)+(b.entrance.dir!==anchor.entrance.dir?4:0)+
      (!b.complex&&CB3.buildingAt(b.id)?7:0)+(!b.thin?2:0);
    const b=options.filter(b=>b!==anchor).sort((a,b)=>score(b)-score(a))[0]||anchor;
    const {cx:x,cz:z,nx,nz}=BuildingDoors.threshold(b),{px,pz}=BuildingDoors.mounting(b);
    const pos=(d,u,h)=>[x+nx*d+nz*u,h,z+nz*d-nx*u];
    const visit=(gap=1.32)=>{
      switchFloor(0);
      if(CB3.buildingAt(b.id))CB3.rooftop(b.id);
      const [rx,,rz]=pos(gap,0,0);
      CITYGAME.goto(rx-.5,rz-.5);
      Object.assign(rat,{x:rx*TILE,y:rz*TILE,inv:60,ang:Math.atan2(-nz,-nx),vx:0,vy:0});
      CITYGAME.update(0);
    };
    const owner=()=>[...CONTACT3.nearOwners(x,0,z,1.64,2.3)].find(o=>o.family==='entry'&&o.wreckKey==='door:'+b.id);
    const toggle=()=>{
      const target=CITYGAME.interactables().find(t=>t.kind==='building'&&t.ref.building.id===b.id);
      if(!target||!CITYGAME.useTarget(target))throw Error('cannot open '+b.id);
    };
    const data={b,x,z,nx,nz,px,pz,pos,visit,owner,toggle,style};
    catalogue.set(key,data);
    return data;
  }
  const stepGate=n=>{for(let j=0;j<n;j++)CITYGAME.update(1/60);};
  const gateTrial=(key,subject)=>{
    const {b,x,z,nx,nz,px,pz,pos,visit,owner,toggle,style}=gate(key);
    const extent=Math.max(7,Math.min(14,(b.path||3)+5));
    const frame=()=>R3.scene.getObjectByName('city20:sliding-door');
    const mark=()=>frame()?.getObjectByName('entry-contact');
    const aim=key==='roll'?-.329:Object.keys(types).indexOf(key)%2?-.467:.372;
    const height=key==='roll'?.647:.433;
    const outer=subject==='across',moving=subject==='moveleaf',hole=subject==='sidewall';
    visit(outer?3.02:1.32);
    if(!outer&&CITYGAME.doorState().building!==b.id)throw Error('gate missing '+b.id);
    if(CITYGAME.doorState().target&&!moving){toggle();stepGate(31);}
    if(subject==='nick'||moving){
      const hit={x:px+nz*aim,z:pz-nx*aim,y:height,base:0,scope:'street',dx:-nx,dz:-nz};
      if(!AssetDamage.wound('door:'+b.id)){
        const part=owner();
        if(!part||CITYDAMAGE.damage(part,1,false,true,hit))throw Error('missing moving leaf '+b.id);
        CITYGAME.update(0);
      }
      const node=mark(),dent=AssetDamage.wound('door:'+b.id)?.dent?.entry;
      if(!node?.visible||!dent)throw Error('no chip on '+style);
      const dev=Math.hypot(node.position.x-aim,node.position.y-height);
      note('impact',{style,aim,height,delta:dev,pos:node.position,side:dent.side,slat:dent.strip,finish:dent.finish});
      check(dev<.04,'misplaced chip '+dev);
      check(dent.face===1&&node.scale.x>0,'wrong outward face');
      if(moving)toggle();
      drive=()=>{
        const a=node.rotation.y+(moving?.19:-.28),d=moving?1.53:.64;
        const q=node.position;
        look(pos(q.z+d*Math.cos(a)+.134,q.x+d*Math.sin(a),q.y+.107),pos(q.z+.134,q.x,q.y),moving?46:42);
      };
      drive();
    }else if(hole){
      const {x:u,z:v}=BuildingDoors.threshold(b);
      const dir=(nx?v-b.y0:u-b.x0)>(nx?b.y1-v:b.x1-u)?-1:1;
      let hit=false;
      for(let i=0;i<7&&!hit;i++)hit=CITYBREACH.hit(b,u+(nx?0:dir*3),v+(nx?dir*3:0),12,false,true,0);
      check(!!hit,'wall next to door survived');
      CITYBREACH.update();CITYGAME.update(0);
      const side=(nx?-nx:nz)*dir;
      look(pos(4.73,side*1.57,.96),pos(0,side*1.16,1.24),62);
    }else{
      const start=outer?3.7:extent,end=outer?extent:3.56;
      drive=t=>look(pos(start+(end-start)*t,.29-.74*t,1.37+t*.38),pos(0,0,1.23),outer?77:53);
      drive(0);
    }
    report=()=>{
      const status=CITYGAME.doorState();
      note('gate',{id:b.id,facing:b.entrance.dir,style,k:status.k,panel:!!mark()?.visible,
        shell:!!CB3.buildingAt(b.id)?.shell,preview:status.preview});
      check(status.style===style&&!status.broken,'appearance replaced');
      if(moving)check(status.k>0&&mark().visible,'drifting chip');
      if(hole)check(!status.k&&mark()?.visible,'adjacent damage erased leaf');
    };
  };
// views lane-lattice lane-lamp-night grazed-coffee=128 grazed-hotel=130 grazed-roll=121 slat-hold=131 slat-lift=4 slat-clear=34
// views cuboid-ray cuboid-front
// views cage-sun cage-dim-night cage-rain
// views cage-street cage-water cage-start=5 cage-release=46 cage-after-night=53 cage-refill=12 cage-fall=18 cage-bits=111
  routes.cage=angle=>{
    const {pos,visit,x:px,z:pz}=gate('lattice');
    visit();
    const gap=o=>Math.hypot(o.x/TILE-px,o.y/TILE-pz);
    const p=DistrictPlay.props().filter(o=>o.kind==='fishTank').sort((a,b)=>gap(a)-gap(b))[0];
    const x=p.x/TILE,z=p.y/TILE,y=p.mesh.position.y;
    if(angle==='street')look(pos(9.21,-3.71,2.69),pos(0,0,1.27),78);
    else{
      Object.assign(rat,{x:p.x-.88*TILE,y:p.y+.89*TILE,inv:90,ang:-.64});
      if(angle==='start')check(DistrictPlay.use({ref:p})&&p.spillUntil>G.t,'valve did not open');
      if(angle==='refill')G.t=p.spillUntil+1.35;
      if(angle==='fall')check(p.part&&CITYDAMAGE.damage(p.part,99,true,true),'glass damage');
      if(angle==='dim'||angle==='sun')look([x+1.72,y+1.21,z+2.16],[x,y+1.09,z],46);
      else if(angle==='rain')look([x-1.34,y+1.68,z+1.99],[x,y+.923,z],58);
      else if(['water','refill'].includes(angle))look([x+.69,y+1.03,z+2.65],[x,y+.915,z],52);
      else look([x-1.37,y+1.73,z+3.26],[x,y+(angle==='bits'?.35:.86),z+.37],60);
    }
    report=()=>{
      const fish=p.mesh.fish.map(f=>f.position.y);
      note('valve',{x,y,z,fish,water:p.mesh.water.scale.y,broken:p.part?.broken});
      if(angle==='refill')check(fish.length===5&&fish.every(h=>h>.91&&h<1.46),'fish above water');
      if(angle==='release')check(fish.every(h=>h<.57),'floating fish');
    };
  };
  routes.cuboid=angle=>{
    const {pos,visit,b,x,z,nx,nz}=gate('lattice');
    visit();
    look(angle==='ray'?pos(9.21,-3.71,2.69):pos(4.65,2.83,1.23),pos(0,0,1.27),angle==='ray'?78:62);
    report=()=>{
      const ray=new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(angle==='ray'?.102:0,angle==='ray'?-.20:0),cam);
      ray.far=10;
      const items=[];
      R3.scene.traverseVisible(o=>{if(o.isMesh)items.push(o);});
      const hits=ray.intersectObjects(items,false);
      const seen=new Set(),short=[];
      for(const h of hits){
        const o=h.object;
        if(seen.has(o))continue;
        seen.add(o);
        const a=h.point;
        short.push([o.parent?.name,o.name,h.instanceId,h.distance.toFixed(2),[a.x,a.y,a.z]]);
        if(short.length===9)break;
      }
      note('block',{x,z,nx,nz,hits:short});
    };
  };
  routes.lane=angle=>{
    const {pos,visit,b}=gate('lattice');
    visit();
    look(angle==='lamp'?pos(2.76,.66,1.36):pos(9.21,-3.71,2.69),pos(0,0,1.27),angle==='lamp'?58:78);
    report=()=>check(CITYGAME.doorState().building===b.id,'wrong shop');
  };
  const surface=(key,subject)=>{
    const strip=subject==='slat',id=strip?'roll':key;
    if(key==='hold')CITYGAME.afterReset();
    const {b,px,pz,nx,nz,pos,visit,owner,toggle}=gate(id);
    visit();
    const u=strip?.276:-.467,y=strip?.917:.433;
    const dv=Math.hypot(px-BuildingDoors.threshold(b).cx,pz-BuildingDoors.threshold(b).cz);
    if(!AssetDamage.wound('door:'+b.id)){
      CITYDAMAGE.damage(owner(),1,false,true,{x:px+nz*u,z:pz-nx*u,y,base:0,scope:'street',dx:-nx,dz:-nz});
      CITYGAME.update(0);
    }
    const node=R3.scene.getObjectByName('entry-contact');
    const dent=AssetDamage.wound('door:'+b.id).dent.entry;
    check(strip?dent.strip!=null:key!=='roll'||dent.side===2,'wrong leaf');
    if(key==='lift'||key==='clear'&&!CITYGAME.doorState().target)toggle();
    drive=()=>{
      const q=node.position;
      if(key==='clear')return look(pos(2.58,.84,.8),pos(0,0,1.16),61);
      const d=key==='roll'?.39:.69;
      look(pos(q.z+d+dv,q.x+.13,q.y+.076),pos(q.z+dv,q.x,q.y),49);
    };
    drive();
    report=()=>{
      note('dent',{dent,pos:node.position,visible:node.visible});
      check(node.visible===(key!=='clear'),'rolled past housing');
    };
  };
  routes.grazed=routes.slat=surface;
  for(const key of ['across','latch','nick','moveleaf','sidewall'])routes[key]=gateTrial;
  let group;
  function structural(phase,subject){
    const {b,x,z,nx,nz,pos,visit,owner,style}=gate('gates');
    if(!group)group=[b,gate('home').b,gate('steel').b];
    const newGame=phase==='newdoor'||subject==='reborn';
    if(phase==='newdoor')CITYGAME.afterReset();
    if(newGame||phase==='start'){
      visit();
      if(phase==='start'){
        if(!owner()||!CITYDAMAGE.damage(owner(),999,true,true))throw Error('door did not break');
        CITYGAME.update(0);
      }
      look(phase==='check'?pos(1.77,.38,.19):pos(3.82,.34,1.39),pos(0,0,phase==='check'?.39:1.29),54);
    }else{
      if(phase==='strike'){
        const [u,,v]=pos(8.32,0,0);
        CITYGAME.goto(u-.5,v-.5);
        Object.assign(rat,{x:u*TILE,y:v*TILE,inv:60});
        for(const m of group){
          for(const q of CITYBREACH.bearingStatus(m).zones){
            const [level,address]=q.cells[0].split(':'),[ix,iz]=address.split(',').map(Number);
            CITYBREACH.hit(m,ix,iz,30,true,true,Number(level),true);
          }
        }
        G.t+=.86;CITYDAMAGE.update(.06);
      }
      look(phase==='land'?pos(5.12,2.96,2.39):pos(10.15,5.41,5.51),pos(-1.91,0,phase==='land'?.99:3.71),69);
    }
    report=()=>{
      const door=CITYGAME.doorState();
      const failed=group.map(t=>[t.id,CITYBREACH.ruined(t.id),CITYDAMAGE.destroyed('door:'+t.id)]);
      note('reset',{failed,door,states:CITYBREACH.stats()});
      if(newGame){
        check(failed.every(([,lost,open])=>!lost&&!open),'stale ruin after reload');
        check(door.style===style&&!door.broken&&!door.k&&door.visible&&door.building===b.id,'stale gate');
      }else if(phase==='start')check(door.broken,'unbroken entrance');
      else if(phase==='land')check(failed.every(t=>t[1])&&!CITYBREACH.stats().collapsing,'unfinished fall');
    };
  }
  routes.ruins=routes.reborn=structural;
}
