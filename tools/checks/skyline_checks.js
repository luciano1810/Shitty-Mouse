// This file is appended only to a disposable native test build by check_skyline.py.
(()=>{
  const totals={buildings:0,floors:0,trips:0,fixtures:0,contacts:0,rooms:0,doors:0,
    people:0,active:0,seated:0,working:0,loose:0,activities:0,story:0,damage:0};
  const errors=[];
  let it,count=0,finished=false,status='',shot='',cargo=[];
  function check(ok,label,...detail){
    count++;
    if(!ok)errors.push(status+' / '+label+(detail.length?' '+JSON.stringify(detail):''));
  }
  function inspectRoom(b,p){
    const r=b.floors[p.level],m=p.design,group=CITYGAME.current().built.group;
    check(p.liveInterior&&p.buildingId===b.id&&p.floorY===r.y&&p.program===r.program&&
      p.tenant===r.tenant&&p.design===SkylinePlan.layout(b,p.level),'room programme and elevation');
    check(group?.parent&&group.visible&&Math.abs(group.position.y-p.floorY)<.001,'mounted floor');
    check(p.skyPanels.length&&p.slabs?.length&&m.parts.length&&m.zones.length&&p.rooms.length===m.zones.length,
      'facade, room labels, and camera solids');
    const attrs=new Set();
    group.traverse(node=>{
      if(node.isMesh&&node.geometry?.attributes?.position)attrs.add(node.geometry.attributes.position);
    });
    check(attrs.size>2&&[...attrs].every(a=>a.count>0),'room meshes');
    const marks=group.getObjectByName('ci3:skyline-signs');
    const markCount=m.items.filter(t=>t.type==='core'||t.type==='suite'||t.enclosed).length;
    check(marks?.geometry?.attributes?.position.count===markCount*4&&marks.material.map.image,
      'mounted lift, wing and room signs',markCount);
    const finishes=new Set(group.children.map(n=>n.material?.tideSurface?.kind));
    check(['wood','metal','plaster'].every(t=>finishes.has(t)),'door finish, trim and ceiling materials');
    if(p.skyline==='gate'&&p.level===18){
      check(finishes.has('cloth')&&group.getObjectByName('ci3:skyline-shadows')&&
        group.getObjectByName('skyline:gate:light')?.geometry.attributes.position.count>2000,
        'upholstered bridge lounge, pendant lights and grounded furniture');
    }
    if(!p.level){
      // Survey the actual ground vertices. The coarse city terrain sits above the zero datum.
      const floor=group.getObjectByName('skyline:'+p.skyline+':stone').geometry.attributes.position;
      check(p.surfaceY>RoadDesign.Y_COARSE&&Math.abs(floor.getY(0)-p.surfaceY)<.0001,
        'street lobby finish above terrain',floor.getY(0),p.surfaceY);
    }
    if(p.skyline==='gate'&&[18,19].includes(p.level)){
      // Clearance in the collider alone does not catch an uncut opaque sill on the skybridge.
      const shell=SKYLINE3.walls(b.id);
      for(const q of [-1,1])for(const x of [-.55,0,.55]){
        const ray=new THREE.Raycaster(new THREE.Vector3(p.site.x+x,p.floorY+.15,p.site.z),
          new THREE.Vector3(0,0,q),.03,4.17);
        check(!ray.intersectObjects(shell,false).length,'no visible bridge sill',q,x);
      }
    }
    const owners=new Set(),shapes=new Set();
    for(const bin of CONTACT3.room(p).bins.values())for(const piece of bin){
      shapes.add(piece);
      if(piece.owner)owners.add(piece.owner);
    }
    // Decorative beads and thin floor decals are deliberately ignored by CONTACT3.record.
    // The broad bounds used by floor support only cover objects with a low enough contact.
    const recorded=p.fittings.filter(f=>f.slot!=null&&f.h>=.105&&f.low<=2.75&&
      (Math.max(f.w,f.d)>=.065||f.h-f.low>=.13));
    const physical=new Set(recorded.map(f=>f.slot));
    const supported=new Set(recorded.filter(f=>f.low<.9).map(f=>f.slot));
    const fixtures=p.objs.filter(o=>o.fixtureName);
    const missing=[],absent=[];
    for(const o of fixtures){
      if(!o.wreckKey||!o.breakable||o.family!=='room'||!Array.isArray(o.occupiedCells)||
          o!==p.slots[o.roomSlot]||!o.fragments?.length||
          !o.fragments.every(f=>attrs.has(f.attr)&&f.first>=0&&f.end>f.first&&f.end<=f.attr.array.length))
        missing.push(o.fixtureName+' '+o.kind);
      if(physical.has(o.roomSlot)&&!owners.has(o)||supported.has(o.roomSlot)&&!o.roomBounds)
        absent.push(o.fixtureName+' '+o.kind);
    }
    check(fixtures.length&&new Set(fixtures.map(o=>o.wreckKey)).size===fixtures.length&&!missing.length,
      'rendered, indexed and damageable furniture',missing.slice(0,12));
    check(physical.size&&!absent.length&&[...physical].every(slot=>p.slots[slot]?.fixtureName),
      'live contact owners and bounds',absent.slice(0,12));
    check(shapes.size&&[...shapes].every(q=>Number.isFinite(q.x+q.z+q.low+q.high+q.hw+q.hd)&&q.high>q.low),
      'finite contact shapes');
    check(!CONTACT3.blocked(p.spawn.x,p.spawn.y,.14*TILE,0,.249),'clear floor spawn');
    const props=TideDynamics.nearProps(p.site.x,p.floorY,p.site.z,Math.hypot(p.w,p.h),b.id+':'+p.level);
    check(Array.isArray(r.loose)&&props.length===r.loose.length&&props.every(o=>o.family==='loose'&&o.jolt),
      'floor inventory supplied to native physics',props.length,r.loose?.length);
    cargo=props.map(o=>o.id);
    totals.loose+=cargo.length;totals.rooms+=m.zones.length;totals.contacts+=shapes.size;
    totals.fixtures+=fixtures.length;totals.activities+=p.activities.length;
    totals.story+=m.story?1:0;
    if(p.skyline==='exchange'&&p.level===6){
      for(const type of ['review','studio','chief','booth','vault','wash','kitchen','credenza'])
        check(m.items.some(o=>o.type===type),'asset management department '+type);
      check(m.items.filter(o=>o.enclosed).length===8,'eight enclosed rooms');
      const screens=group.getObjectByName('ci3:skyline-screens')?.geometry;
      const pages=new Set();
      if(screens){
        const uv=screens.attributes.uv;
        for(let j=0;j<uv.count;j+=4)pages.add(uv.getX(j)+','+uv.getY(j));
      }
      const monitors=fixtures.filter(o=>o.fragments.some(f=>f.attr===screens?.attributes.position));
      check(pages.size===6&&monitors.length>=6&&monitors.every(o=>o.kind==='monitor'&&owners.has(o)),
        'six workstation pages bound to their own physical monitors',pages.size,monitors.length);
    }
    if(r.program==='hotel'){
      const expected=p.skyline==='bay'?6:p.skyline==='gate'?p.level===23?2:4:p.level<6?4:p.level<9?3:2;
      check(m.items.filter(o=>o.type==='suite').length===expected,'independent hotel suites',expected);
    }
    if(r.program==='data'||r.program==='mechanical')
      check(m.items.some(o=>o.type===(r.program==='data'?'server':'hvac')),'plant or server equipment');
  }
  // Rebuild a pedestrian map from live contacts, independent of the architectural route drawing.
  // Search each wing separately. A cross-aisle must not allow walking across the gap between towers.
  function checkPassages(p){
    const {site,design}=p,n=p.w*5+1,limit=n*(p.h*5+1),grid=new Int8Array(limit),queue=new Int32Array(limit);
    const index=(x,z)=>Math.round((x-p.x0)*5)+n*Math.round((z-p.y0)*5);
    const loops=[...design.parts.map(part=>part.loop),...design.decks];
    const dirs=[1,-1,n,-n];
    function open(i){
      if(i<=n||i>=limit-n||i%n===0||i%n===n-1)return false;
      if(grid[i])return grid[i]>0;
      const x=p.x0+(i%n)/5,z=p.y0+Math.floor(i/n)/5;
      const block=design.cores.some(o=>{
        const u=x-site.x-o.x,v=z-site.z-o.z;
        return Math.abs(o.c*u+o.s*v)<o.w/2&&Math.abs(o.c*v-o.s*u)<o.d/2;
      });
      const good=!block&&loops.some(poly=>SkylinePlan.contains(poly,x-site.x,z-site.z))&&
        !CONTACT3.roomBlocked(p,x,z,.155);
      grid[i]=good?1:-1;
      return good;
    }
    function flood(x,z){
      const start=index(x,z);
      if(!open(start))return false;
      let size=1;
      queue[0]=start;grid[start]=2;
      for(let j=0;j<size;j++)for(const d of dirs){
        const k=queue[j]+d;
        if(grid[k]!==2&&open(k)){queue[size++]=k;grid[k]=2;}
      }
      return true;
    }
    function reached(x,z,r=.33){
      const i=index(x,z),radius=Math.ceil(r*5);
      for(let v=-radius;v<=radius;v++)for(let u=-radius;u<=radius;u++){
        const j=i+u+n*v;
        if(grid[j]===2&&Math.hypot(p.x0+j%n/5-x,p.y0+Math.floor(j/n)/5-z)<r)return true;
      }
      return false;
    }
    for(const [wing,e] of p.skyElevators.entries()){
      if(wing){
        const linked=p.level<4||p.level===18||p.level===19;
        check(reached(e.landingX,e.landingZ)===linked,'south wing access follows podium and bridges');
      }
      check(flood(e.landingX,e.landingZ),'clear elevator landing',wing);
      const stairs=wing?p.arrivalStairs:p.stairs;
      check(reached(stairs.landingX,stairs.landingZ),'corridor joins lift and stair',wing);
    }
    if(p.exit)check(reached(p.exit.x,p.exit.y),'entrance reaches lift');
    for(const door of design.portals){
      const x=site.x+door.x,z=site.z+door.z;
      check(reached(x+door.s*.45,z-door.c*.45,.41),'public terrace access',x,z);
    }
    for(const m of design.items)if(m.enclosed||m.type==='suite'){
      const x=site.x+m.x+m.c*m.door-m.s*m.d/2,z=site.z+m.z+m.s*m.door+m.c*m.d/2;
      check(!CONTACT3.roomBlocked(p,x,z,.155)&&reached(x+m.s*.26,z-m.c*.26),
        'reachable room door '+m.name,x,z);
      totals.doors++;
    }
  }
  function* damage(b){
    status=b.skyline+' damage + reload';
    CITYGAME.enterBuilding(b.id,0);
    yield;yield;
    const p=CITYGAME.current().plan,fixtures=p.objs.filter(o=>o.fixtureName&&o.roomBounds&&o.breakable&&
      !o.skyStory&&o.fragments?.length&&!o.broken);
    const item=fixtures.find(o=>o.kind==='chair')||fixtures.find(o=>o.kind==='sofa')||fixtures[0];
    if(!item){check(false,'no damageable lobby furniture');return;}
    const {roomSlot,wreckKey}=item,body=item.roomBounds;
    const contacts=()=>CONTACT3.nearOwners((body.x0+body.x1)/2,body.low,(body.z0+body.z1)/2,
      Math.hypot(body.x1-body.x0,body.z1-body.z0)/2+.02,body.high-body.low);
    check(contacts().has(item),'initial physical chair or fixture',item.fixtureName);
    check(CITYDAMAGE.damage(item,99,true,false),'destroy furniture through damage system');
    yield;yield;
    check(item.broken&&item.fragments.every(f=>fragmentBuffer(f).every(v=>v===0))&&!contacts().has(item),
      'lost item removed from both model and contact solver');
    CITYGAME.leaveBuilding();
    CityRooms.invalidate(b.id,0);
    CITYGAME.enterBuilding(b.id,0);
    yield;yield;
    const restored=CITYGAME.current().plan.slots[roomSlot];
    check(restored&&restored!==item&&restored.wreckKey===wreckKey&&restored.broken&&
      CITYDAMAGE.destroyed(wreckKey)&&!contacts().has(restored)&&!restored.fragments?.length,
      'damage persists through complete room rebuild',wreckKey);
    totals.damage++;
  }
  function* view(name,eye,target,fov=58){
    const cam=new THREE.PerspectiveCamera(fov,1.6,.055,1400);
    cam.position.set(...eye);cam.lookAt(...target);cam.updateMatrixWorld(true);
    Tide.inspectionCamera=cam;Tide.editorPreview=true;
    for(let i=0;i<5;i++)yield;
    yield name;
    Tide.inspectionCamera=null;Tide.editorPreview=false;
  }
  function* exterior(b,site,top){
    const {x,z}=site;
    const azimuth={exchange:-1.16,dawn:-2.7,galaxy:2.6,gate:1.31,iron:2.5,civic:-1.08,bay:1.94,marine:-1.25,moon:-2.5}[b.skyline];
    const range=top*1.47;
    // Prefer the approved elevation. If a nearby block hides it, move around the same site.
    let angle=azimuth,best=Infinity;
    for(let i=-12;i<=12;i++){
      const a=azimuth+i*Math.PI/12;
      let score=.13*Math.abs(i);
      for(const other of CITY3D.allBuildings){
        if(other===b)continue;
        const u=other.x0+other.w/2-x,v=other.y0+other.d/2-z;
        const t=(u*Math.sin(a)+v*Math.cos(a))/range;
        if(t<.02||t>1.09)continue;
        const side=Math.abs(u*Math.cos(a)-v*Math.sin(a));
        const overlap=(1-t)*Math.max(site.w,site.d)/2+Math.hypot(other.w,other.d)*.46-side;
        if(overlap>0)score+=Math.max(0,other.height/top-.9*t)*overlap;
      }
      if(score<best){angle=a;best=score;}
    }
    const a=Math.sin(angle),c=Math.cos(angle);
    yield* view(b.skyline+'_exterior',[x+a*range,top*.87,z+c*range],[x,top*.474,z],46);
    check(SKYLINE3.walls(b.id).some(mesh=>mesh.name.endsWith(':glass')&&mesh.geometry._tideB1),
      'visible curtain wall submitted to native renderer');
    if(b.skyline==='exchange')yield* view('exchange_crown',[x-33,top+5,z+25],[x,top-13,z],44);
  }
  function* interior(p){
    const {site,level,skyline}=p,{x,z}=site,y=p.floorY;
    if(skyline==='exchange'&&level===6){
      const m=p.design.items.find(t=>t.type==='studio');
      if(m){
        const point=(u,h,v)=>[x+m.x+m.c*u-m.s*v,y+h,z+m.z+m.c*v+m.s*u];
        yield* view('exchange_F07',point(m.w*.39,2.21,m.d*.40),point(-m.w*.09,1.0,-m.d*.13),77);
        const u=.465+(m.w-1.54)/3;
        yield* view('exchange_F07_desk',point(u-.298,1.497,1.266),point(u-.069,1.01,.527),64);
      }
    }
    const subject=({dawn:[6,'salon'],galaxy:[23,'lab'],civic:[14,'review']})[skyline];
    if(subject&&level===subject[0]){
      const m=p.design.items.find(t=>t.type===subject[1]);
      const point=(u,h,v)=>[x+m.x+m.c*u-m.s*v,y+h,z+m.z+m.c*v+m.s*u];
      yield* view(skyline+'_F'+String(level+1).padStart(2,'0'),
        point(m.w*.364,1.85,m.d*.382),point(-m.w*.1,1.08,-.14*m.d),78);
    }
    if(skyline==='iron'&&level===1)
      yield* view('iron_F02',[x+1.85,y+1.81,z-1.085],[x-.838,y+1.12,z-7.68],76);
    if(skyline==='moon'&&level===2)
      yield* view('moon_F03',[x-1.54,y+1.68,z+.236],[x-4.98,y+1.14,z-4.72],74);
    if(skyline==='gate'&&level===18){
      yield* view('gate_F19',[x-1.45,y+1.88,z+2.48],[x+1.63,y+1.29,z-3.83],80);
      yield* view('gate_F19_detail',[x-.32,y+1.17,z+.52],[x-2.214,y+.924,z-.594],68);
    }
    if(skyline==='bay'&&level===1)
      yield* view('bay_F02',[x+1.57,y+2.05,z-1.04],[x+.26,y+1.06,z-6.11],78);
    if(skyline==='bay'&&level===9){
      const m=p.design.items.find(t=>t.type==='suite');
      const point=(u,h,v)=>[x+m.x+m.c*u-m.s*v,y+h,z+m.z+m.c*v+m.s*u];
      yield* view('bay_F10',point(-.48,1.61,m.d/2-.53),point(-m.w/2+1.87,1.08,-m.d/2+1.38),72);
    }
    if(skyline==='marine'&&level===0)
      yield* view('marine_F01',[x+1.31,y+2.15,z+3.02],[x+5.28,y+1.12,z-.15],74);
  }
  function* route(){
    const options=Tide.skylineSurvey;
    PlayInput.clear();G.evt=null;G.evtNext=999;
    VisualSettings.setHour(12.5);
    const buildings=CITY3D.allBuildings.filter(b=>b.skyline);
    if(options.exits){
      yield* checkSkylineExits(buildings,check,options.capture?view:null,totals,value=>{status=value;});
      return;
    }
    if(options.edges){
      for(const [key,level] of [['galaxy',3],['galaxy',4],['gate',18],['exchange',27]]){
        status=key+' F'+(level+1)+' window and stair edges';yield;
        const b=buildings.find(b=>b.skyline===key);
        check(CITYGAME.enterBuilding(b.id,level),'mount edge sample');
        yield;yield;
        yield* checkSkylineEdges(CITYGAME.current(),check,options.capture?view:null);
        totals.floors++;
        CITYGAME.leaveBuilding();yield;
      }
      return;
    }
    check(buildings.length===9&&new Set(buildings.map(b=>b.skyline)).size===9,'nine independent buildings');
    check(buildings.reduce((n,b)=>n+b.floors.length,0)===240,'240 registered floors');
    let expected=0;
    for(const [key,n] of Object.entries(options.floors)){
      status=key+' facade';yield;
      const b=buildings.find(b=>b.skyline===key);
      check(b&&b.floors.length===n&&b.floorCount===n,'building identity and level count');
      if(!b)continue;
      const root=SKYLINE3.root(b.id),{site}=SkylinePlan.get(b);
      check(root?.parent&&SKYLINE3.walls(b.id).length&&root.getObjectByName('entry-skyline'),'mounted landmark and entrance');
      check(Math.abs(b.height-(key==='bay'||key==='exchange'?3.2*(n-10)+30:3.2*n))<.001,
        'building height',b.height);
      let base=0;
      for(const [i,f] of b.floors.entries()){
        const short=key==='exchange'&&i>=27&&i<37||key==='bay'&&i>=22&&i<32;
        check(Math.abs(f.y-base)<.001&&Math.abs(f.height-(short?3:3.2))<.001,'continuous storey '+(i+1));
        base+=f.height;
      }
      const bounds=new THREE.Box3().setFromObject(root);
      check(bounds.min.x>=b.x0-.01&&bounds.max.x<=b.x1+1.01&&bounds.min.z>=b.y0-.01&&bounds.max.z<=b.y1+1.01&&
        bounds.max.y>=b.height-.08&&Number.isFinite(bounds.max.y),'on original lot with complete roof',bounds.min,bounds.max);
      if(key==='exchange')check(Math.abs(bounds.max.y-146.96)<.05,'crown apex',bounds.max.y);
      if(options.capture&&options.level==null&&!options.tripOnly)yield* exterior(b,site,bounds.max.y);
      if(options.level==null){
        status=key+' street, stairs and lifts';yield;
        checkSkylineTrip(b,check);
        if(G.inBuilding)CITYGAME.leaveBuilding();
        totals.trips++;
        yield;
      }
      totals.buildings++;
      if(options.tripOnly)continue;
      const levels=options.level==null?b.floors.map((_,i)=>i):[options.level];
      expected+=levels.length;
      for(const i of levels){
        status=key+' F'+(i+1)+'/'+n;yield;
        check(CITYGAME.enterBuilding(b.id,i),'enter active floor');
        yield;yield;
        const p=CITYGAME.current()?.plan;
        check(p?.buildingId===b.id&&p?.level===i,'selected floor active');
        if(!p||p.buildingId!==b.id||p.level!==i)continue;
        inspectRoom(b,p);
        checkSkylineTravel(p,check);
        checkPassages(p);
        const people=checkSkylinePeople(p,check);
        for(const name of ['people','active','seated','working'])totals[name]+=people[name];
        checkSkylineStory(p,check);
        totals.floors++;
        yield;
        if(options.capture)yield* interior(p);
        if(key==='exchange'&&i===6){
          const g=CITYGAME.current().built.group.getObjectByName('ci3:skyline-screens')?.geometry;
          const monitors=p.objs.filter(o=>o.fragments?.some(f=>f.attr===g?.attributes.position));
          const [target,adjacent]=monitors;
          if(target&&adjacent){
            const face=o=>o.fragments.find(f=>f.attr===g.attributes.position);
            const left=face(target),right=face(adjacent),original=fragmentBuffer(right).slice();
            check(CITYDAMAGE.damage(target,99,true,false),'destroy selected workstation monitor');
            yield;
            check(target.broken&&fragmentBuffer(left).every(v=>v===0)&&!adjacent.broken&&
              fragmentBuffer(right).every((v,j)=>v===original[j]),'selective screen removal and neighbouring monitor intact');
          }
        }
      }
      if(options.level==null)yield* damage(b);
      CITYGAME.leaveBuilding();
      yield;
    }
    if(!options.tripOnly&&options.level==null&&['iron','bay','gate'].every(k=>options.floors[k])){
      status='roadshow, banquet and boardroom chapters';yield;
      checkSkylineChapters(check);
    }
    status='survey complete';
    check(totals.floors===expected&&totals.buildings===Object.keys(options.floors).length,'all requested floors inspected');
  }
  Tide.inspect=()=>{
    rat.inv=60;cargo=[];
    try{
      it??=route();
      const result=it.next();shot=result.value||'';finished=result.done;
    }catch(e){
      errors.push(status+' / '+e.message+' '+String(e.stack).slice(0,1000));
      finished=true;shot='';
    }
  };
  Tide.readback=()=>({count,errors:errors.splice(0),shot,finished,status,totals,cargo});
})();
