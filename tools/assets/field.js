// Loaded only by the disposable Godot project. Each label can be captured
// independently. Street, combat, old town and rooms use the live world.
(()=>{
  const cam=new THREE.PerspectiveCamera(42,1.6,.018,680);
  const draw=SceneSubmit.draw,weather=WX3.update,scar=BuildingCuts.scar;
  let stage,view,label,mark,block,broken,tank,peak=0,frames=0,reported=false;
  const errors=[],marks=[];
  BuildingCuts.scar=(...args)=>{
    const m=scar(...args);marks.push(m);return m;
  };
  WX3.update=(dt,s)=>{
    if(stage||!label)return weather(dt,s);
    const real=WX3.camera(),p=real.position.clone(),q=real.quaternion.clone();
    real.position.copy(cam.position);real.quaternion.copy(cam.quaternion);
    try{return weather(dt,s);}
    finally{real.position.copy(p);real.quaternion.copy(q);real.updateMatrixWorld(true);}
  };
  function look(eye,aim,fov=42){
    cam.fov=fov;
    cam.updateProjectionMatrix();
    cam.position.set(...eye);cam.lookAt(...aim);cam.updateMatrixWorld(true);
  }
  // 专项路线只装入隔离副本。统一在正常渲染之前驱动相机，记录最后一帧的实际对象。
  const routes={};
  let drive,report,post;
  const note=(what,data)=>console.log('[review] '+label+' '+what+' '+JSON.stringify(data));
  const check=(ok,why)=>{if(!ok)errors.push(label+' '+why);};
  // field-routes
  function oldWall(){
    if(!mark){
      const grid=MAP[0].grid,spot=OpeningScene.BOOTH;
      const walls=[];
      for(let z=Math.floor(spot.z)-24;z<spot.z+24;z++)for(let x=Math.floor(spot.x)-24;x<spot.x+24;x++){
        if(grid[z]?.[x]!=='#')continue;
        if(![-1,0,1].every(j=>grid[z]?.[x+j]==='#'&&SurfaceTiles.exposed.has(grid[z+1]?.[x+j])&&
            SurfaceTiles.exposed.has(grid[z+2]?.[x+j])))continue;
        walls.push({x,z,d:Math.hypot(spot.x-x,spot.z-z)});
      }
      const {x,z}=walls.sort((a,b)=>a.d-b.d)[0];
      CITYGAME.goto(x,z+2);
      W3.blast(x+.5,z+1.11,.42,1.4,G.t);
      mark=marks.find(m=>m.tile&&m.tile.x===x&&m.tile.y===z);
      console.log('[field] wall '+JSON.stringify([x,z,mark?.x,mark?.y,mark?.z,mark?.tile.d]));
    }
    const {x,y,z}=mark;
    look(view==='edge'?[x+1.6,y+.09,z+.26]:view==='mid'?[x-.5,y+.4,z+3.36]:[x-.24,y+.09,z+1.25],[x,y,z]);
  }
  let impactMark;
  function impact(){
    const x=20,z=19;
    if(!impactMark){
      CITYGAME.goto(x,z+2);
      damageWall(x,z,1,false,true);
      impactMark=marks.find(m=>m.tile?.x===x&&m.tile?.y===z);
    }
    if(!impactMark)throw Error('no contact on partition');
    const p=impactMark,tx=p.x,ty=p.y,tz=p.z;
    if(view==='spread'||view==='dry'||view==='wood')damageWall(x,z,2,false,true);
    if(view==='gone'||view==='clear'||view==='exit')damageWall(x,z,8,false,true);
    if(view==='angle')return look([tx+1.07,ty+.12,tz+.42],[tx,ty,tz],35);
    look(view==='side'||view==='graze'?[tx+1.14,ty+.16,tz+.266]:[tx+.12,ty+.038,tz+1.05],[tx,ty,tz]);
    console.log('[field] strike '+[tx,ty,tz,p.tile.decals?.length,p.tile.decals?.[0]?.radius]);
  }
  function condenser(){
    const candidates=PartIndex.query(203,.32,344,12,1).filter(o=>{
      const b=o.box;
      return o.family==='park'&&Math.abs(b.y0-.15)<.002&&Math.abs(b.y1-.67)<.002&&
        Math.abs(b.x1-b.x0-.62)<.001;
    });
    const fan=candidates.sort((a,b)=>a.box.z0-b.box.z0)[0],b=fan.box;
    const x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2;
    const part=fan.fragments.find(f=>f.attr.itemSize===16);
    const n=Math.sign(part.attr.array[part.first+10]);
    CITYGAME.goto(x,z+n);
    const d=view==='far'?7:view==='mid'?3.4:1.2;
    // Look along the strip under the clothes line, not through a shirt.
    if(view==='overlook')return look([x+3.77,7.89,z+n*2.06],[x,.46,z],32);
    if(d>2)look([x+d*.69,.94,z+n*d*.71],[x,.49,z],36);
    else look([x+.417*d,.48+d*.26,z+n*d],[x,.382,z]);
    console.log('[field] outside fan '+[x,z,n]);
  }
  function litter(){
    const items=PartIndex.query(196,.27,344,60,1).filter(o=>o.family==='park'&&o.type==='bin');
    let target;
    for(const o of items){
      const b=o.box,x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2;
      for(const s of [1,-1]){
        const a=x+.43,c=z+1.42*s;
        if(CONTACT3.blocked(a*TILE,c*TILE,15,0,1.3))continue;
        if(!CONTACT3.sight(a*TILE,c*TILE,(x+.11)*TILE,(z+.5*s)*TILE))continue;
        target={x,z,s};break;
      }
      if(target)break;
    }
    const {x,z,s}=target;
    CITYGAME.goto(x,z+s);
    const d=view==='far'?7:view==='mid'?3:1.55;
    look([x+.33*d,.53+.36*d,z+s*d],[x,.47,z]);
    console.log('[field] bin '+[x,z,s]);
  }
  function housekeeping(place){
    if(place==='home')CITYGAME.goto(HX(18),HY(12));
    else{
      const id={shop:'bld-commercial-061',flat:'bld-residential-west-083',office:'bld-downtown-019'}[place];
      if(!CITYGAME.enterBuilding(id,1))throw Error('unavailable floor '+id);
    }
    Pranks.update(.016);
    const root=R3.scene.getObjectByName('潮湾现场'),robots=root.children.filter(c=>c.name.startsWith('保洁机'));
    const bot=Pranks.robot();
    console.log('[field] '+label+' '+CITYGAME.current()?.plan.program+' robots='+robots.length+
      ' '+robots.map(m=>m.name)+' visible='+!!bot+' route='+bot?.path.length);
    if(!bot&&!robots.length)throw Error('empty room '+label);
    const body=bot?.body||robots[0],v=body.getWorldPosition(new THREE.Vector3());
    if(!bot){rat.x=v.x*TILE;rat.y=v.z*TILE;Pranks.update(.016);}
    const {x,y,z}=body.getWorldPosition(v);
    const d=view==='mid'?2.1:view==='far'?4.24:1;
    const angle=bot?.angle||0;
    let a=angle+.82;
    for(let i=0;i<12;i++){
      const b=angle+.82+i*.524;
      if(CONTACT3.sight(x*TILE,z*TILE,(x+1.05*d*Math.cos(b))*TILE,(z+1.05*d*Math.sin(b))*TILE)){a=b;break;}
    }
    look([x+1.017*d*Math.cos(a),y+.572*d,z+1.017*d*Math.sin(a)],[x,y+.095,z]);
  }
  function residence(){
    if(!block){block=CB3.buildingAt('bld-residential-west-083');CB3.rooftop(block.id);}
    const {x0,cz:z,raw}=block,j=Math.floor(z);
    if(['break','inside','corner'].includes(view)&&!broken){
      rat.inv=60;rat.x=(x0-1.1)*TILE;rat.y=(j+.5)*TILE;rat.hero='capybara';
      for(const a of [j,j-1])for(let i=0;i<8;i++)if(CITYBREACH.hit(raw,raw.x0,a,8,false,true,1))break;
      CITYBREACH.update();broken=true;
    }
    if(view==='pane'){
      const {position:p,normal:n}=block.shell.getObjectByName('cb3-windows:'+block.id).geometry.attributes;
      let best=Infinity,at;
      for(let i=0;i<p.count;i+=4){
        if(n.getX(i)>-.99)continue;
        const center=new THREE.Vector3().fromBufferAttribute(p,i).lerp(new THREE.Vector3().fromBufferAttribute(p,i+2),.5);
        const d=Math.abs(center.z-z)+Math.abs(center.y-4.7)*4;
        if(d<best){best=d;at=center;}
      }
      return look([x0-2.76,at.y+.04,at.z+.3],at.toArray());
    }
    if(view==='inside')return look([x0+.17,4.48,j+.11],[x0+3.46,4.11,j+.64],61);
    if(view==='corner')return look([x0+1.18,4.56,j-.51],[x0+3.26,4.02,j+2.58],72);
    if(view==='break')return look([x0-3.8,4.29,j+1.49],[x0+.82,4.81,j]);
    const eye={front:[x0-2.6,4.66,z],edge:[x0-1.75,4.67,z+1.69],mid:[x0-24,13,z+14],far:[x0-83,54,z+56]};
    look(eye[view]||[x0-5.5,3.72,z+2.52],[x0,4.72,z]);
  }
  function street(){
    const panes=[];
    for(const b of CITY3D.infill.concat(CITY3D.fringe.lots)){
      for(const {mesh,m} of CBAY.shellFor(b.id)||[]){
        if(!mesh?.name.startsWith('bay:street-pane:'))continue;
        const x=m[12],y=m[13],z=m[14],nx=Math.sign(m[8]),nz=Math.sign(m[10]);
        const distance=Math.hypot(x+nx*2-148,z+nz*2-21.5);
        if(view==='market'){
          if(!b.marketShop||y>3||b.dir!==({1:'E','-1':'W'}[nx]||{1:'S','-1':'N'}[nz]))continue;
        }else if(y<3||y>6)continue;
        panes.push({b,x,y,z,nx,nz,distance});
      }
    }
    panes.sort((a,b)=>a.distance-b.distance);
    const {b,x,y,z,nx,nz}=panes[0];
    CITYGAME.goto(x+2*nx,z+2*nz);
    function damage(p){
      const {b,x,z,nx,nz}=p;
      const tx=nx?(nx<0?b.x0:b.x1):Math.floor(x),tz=nz?(nz<0?b.y0:b.y1):Math.floor(z);
      for(let i=0;i<8;i++)if(CITYBREACH.hit(b,tx,tz,8,false,true,1))return true;
      return false;
    }
    console.log('[field] '+label+' '+JSON.stringify([b.id,x,y,z,nx,nz,b.height,panes.length]));
    if(view==='corner'){
      rat.inv=60;rat.hero='capybara';
      const u=nx?(nx<0?b.x0:b.x1):(x-b.x0<b.x1-x?b.x0:b.x1);
      const v=nz?(nz<0?b.y0:b.y1):(z-b.y0<b.y1-z?b.y0:b.y1);
      const sx=u===b.x0?-1:1,sz=v===b.y0?-1:1;
      const a=damage({b,x:u-sx,z:v,nx:0,nz:sz}),c=damage({b,x:u,z:v-sz,nx:sx,nz:0});
      if(!a||!c)throw Error('street corner damage '+a+' '+c);
      CITYBREACH.update();
      return look([u+.5+sx*4.2,4.66,v+.5+sz*4.2],[u+.5,y,v+.5],54);
    }
    if(['damage','crossfire','section','crowd','rubble'].includes(view)){
      rat.inv=60;rat.hero='capybara';
      const seen=new Set();
      for(const p of panes){
        if(seen.has(p.b.id))continue;
        if(damage(p))seen.add(p.b.id);
        if(view==='damage'||view==='section'||seen.size>=5)break;
      }
      CITYBREACH.update();console.log('[field] new holes '+Array.from(seen));
    }
    const pos=(d,t,h)=>[x+nx*d+nz*t,h,z+nz*d-nx*t];
    const eye={near:pos(2.83,.72,y-.21),mid:pos(5.21,2.84,3.39),far:pos(14,11,b.height+10),
      market:pos(3.25,-1.83,1.25),rain:pos(3.86,-1.94,3.11),night:pos(4,1.63,3.39),
      rubble:pos(4.07,1.89,4.85),section:pos(2.85,-.71,4.41),crowd:pos(6,4.05,5.89),
      damage:pos(3.26,1.21,4.61),crossfire:pos(8.77,7.89,b.height+5)};
    look(eye[view],[x,y,z],view==='mid'?59:47);
  }
  function washing(){
    CITYGAME.goto(195,343);
    const rails=PartIndex.query(195,2.3,344,9,1).filter(o=>{
      const b=o.box;
      return o.family==='park'&&b.y0>2.2&&b.y1<2.41&&Math.max(b.x1-b.x0,b.z1-b.z0)>1.9;
    });
    const b=rails.sort((a,b)=>a.box.z0-b.box.z0)[0].box;
    const x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2;
    const d=view==='mid'?4.6:view==='far'?10:2.05;
    const eye=b.x1-b.x0>2?[x-d*.38,2.11+Math.max(0,d-3)*.49,z-d]:[x-d,2.02,z-d*.31];
    look(eye,[x,1.99,z]);
    console.log('[field] linen '+JSON.stringify([x,z,eye]));
  }
  let park,parkBike,stagedWreck;
  let rack;
  function rackShot(){
    const {rng}=streetCatalog(CITY3D);
    if(!rack)rack=CP3.interactables().map(a=>a.owner).find(o=>o.type==='bikeRack'&&rng(o.seed,2)>.45&&
      CONTACT3.sight(o.x*TILE,o.z*TILE,(o.x+2*Math.sin(o.rot||0))*TILE,(o.z+2*Math.cos(o.rot||0))*TILE));
    const {x,gy,z,rot=0}=rack;
    const at=(a,b,c)=>[x+a*Math.cos(rot)+c*Math.sin(rot),gy+b,z-a*Math.sin(rot)+c*Math.cos(rot)];
    const [u,,v]=at(1.59,0,.75);
    CITYGAME.goto(u,v);
    if(['trip','spill','reset'].includes(view)){
      if(view==='trip'){
        const a=CP3.interactables().find(r=>r.owner===rack);
        if(!a)throw Error('missing rack anchor');
        Commute.ringRack(a);
      }
      G.t+=view==='trip'?.28:view==='spill'?1:8.5;
      Commute.update(1/60);
      const bikes=R3.scene.getObjectByName('路边趣事')?.children.find(g=>g.userData.support);
      if(!bikes?.visible)throw Error('missing row');
      const errors=[];
      for(const m of bikes.children){
        const pos=m.geometry.attributes.position;
        let y=Infinity;
        for(let i=0;i<pos.count;i++)y=Math.min(y,pos.getY(i)*Math.cos(m.rotation.z)+pos.getX(i)*Math.sin(m.rotation.z));
        errors.push(Math.abs(y+m.position.y));
      }
      console.log('[field] '+label+' gap='+Math.max(...errors)+' tilt='+bikes.children[4].rotation.z);
      if(Math.max(...errors)>.003)throw Error('rack floating');
    }
    if(view==='far')return look(at(1.49,7.83,-15.05),at(0,.5,0),23);
    const d=view==='close'?2.12:view==='row'?4.36:3.69;
    look(at(d*.32,d*.558,-d),at(0,.489,view==='close'?-.28:.38),43);
  }
  function garden(){
    if(!park){
      const all=PartIndex.query(286,0,172,304,3).filter(o=>o.family==='park');
      const center=o=>[(o.box.x0+o.box.x1)/2,(o.box.z0+o.box.z1)/2];
      let best=-1e6;
      const hedges=all.filter(o=>o.type==='hedgeSeg'),cycles=all.filter(o=>o.type==='bike');
      const boxes=all.filter(o=>o.type==='fixture'&&Math.abs(o.box.y1-.18)<.006&&o.box.y0===0);
      console.log('[field] hedge, bike '+[hedges.length,cycles.length,boxes.length]);
      for(const hedge of hedges){
        const b=hedge.box,w=b.x1-b.x0,d=b.z1-b.z0;
        if(Math.max(w,d)<3||b.y1>1.45)continue;
        const [x,z]=center(hedge),along=w>d;
        for(const bike of cycles){
          const [u,v]=center(bike),side=along?v-z:u-x,offset=along?u-x:v-z;
          if(Math.abs(side)<.37||Math.abs(side)>4.9||Math.abs(offset)>Math.max(w,d)*.53)continue;
          const sign=Math.sign(side),nx=along?0:sign,nz=along?sign:0;
          const score=-Math.abs(Math.abs(side)-1.1)-Math.abs(offset)*.36
            +((bike.box.x1-bike.box.x0>bike.box.z1-bike.box.z0)===along?4:0)
            +(CONTACT3.sight(u*TILE,v*TILE,(u+nx*3)*TILE,(v+nz*3)*TILE)?8:0);
          if(score<=best)continue;
          best=score;park={u,v,nx,nz};parkBike=bike;
        }
      }
      if(!park){
        const [u,v]=center(cycles[0]);
        park={u,v,nx:0,nz:1};parkBike=cycles[0];
      }
      console.log('[field] park '+JSON.stringify(park));
    }
    const {u,v,nx,nz}=park;
    CITYGAME.goto(u+2*nx,v+2*nz);
    if(label.startsWith('bike-')){
      if(view==='row')return look([u+.28,1.57,v-3.67],[u,.64,v],39);
      if(view==='mid')return look([u+3.54,1.24,v-1.8],[u,.64,v],38);
      if(view==='far')return look([u+5.8,6.84,v-5.14],[u,.64,v],41);
      if(view==='bar')return look([u-1.29,1.29,v-1.05],[u-.37,.797,v],37);
      if(view==='tread')return look([u+.99,.456,v-1.17],[u+.24,.428,v],39);
      return look([u-.87,.917,v-2.36],[u,.57,v],36);
    }
    const distance=view==='far'?14:view==='mid'?5.17:2.25;
    if(['broken','loose','settle','rest','scatter','settled','sleep','stop'].includes(view)&&!parkBike.broken)CITYDAMAGE.damage(parkBike,1000,false,true);
    if(view==='scatter'||view==='settled')return look([u+1.35,view==='scatter'?4.9:10.7,v-2.14],[u,.19,v],60);
    if(view==='rest')return look([u+.69,1.68,v-2.91],[u,.26,v]);
    if(['loose','settle'].includes(view))return look([u+nx*3.85+nz*.52,2.17,v+nz*3.85-nx*.52],[u,.41,v]);
    look([u+nx*distance+nz*.64,.23+(distance>3?.89:.38)*distance,v+nz*distance-nx*.64],[u,.58,v]);
  }
  function planter(){
    // Production setback strips. Long shallow fixture with a raised flower crown.
    const all=PartIndex.query(260,0,172,340,2);
    const choices=all.filter(o=>{
      const b=o.box,w=b.x1-b.x0,d=b.z1-b.z0;
      return o.type==='fixture'&&o.family==='park'&&b.y0<.01&&b.y1>.335&&b.y1<.56&&
        Math.max(w,d)>3.1&&Math.min(w,d)>.54&&Math.min(w,d)<.69;
    });
    let best=-1e5,shot;
    for(const o of choices){
      const b=o.box,x=(b.x0+b.x1)*.5,z=(b.z0+b.z1)*.5,horizontal=b.x1-b.x0>b.z1-b.z0;
      for(const s of [-1,1]){
        const nx=horizontal?0:s,nz=horizontal?s:0;
        const dist=2.04;
        const eye=[x+nx*dist+nz*.812,1.01,z+nz*dist-nx*.812];
        const score=(CONTACT3.sight(eye[0]*TILE,eye[2]*TILE,x*TILE,z*TILE)?10:0)+
          (CONTACT3.blocked(eye[0]*TILE,eye[2]*TILE,12,0,1.15)?0:4)-Math.abs(x-180)*.001;
        if(score>best){best=score;shot={x,z,eye};}
      }
    }
    console.log('[field] flower strips '+choices.length+' '+JSON.stringify(shot));
    if(!shot)throw Error('no strip');
    CITYGAME.goto(shot.x,shot.z);look(shot.eye,[shot.x,.409,shot.z]);
  }
  function boothShot(){
    const {x,z}=OpeningScene.BOOTH;
    CITYGAME.goto(x,z-1.42);
    Object.assign(rat,{x:x*TILE,y:(z-1.42)*TILE,inv:60});
    if(view==='restored')OpeningScene.reset();
    OpeningScene.update(1/60);
    if(view==='fly'){
      const hit=OpeningScene.offer();
      if(!hit||!OpeningScene.use(hit))throw Error('booth use');
      G.t+=.18;
      OpeningScene.update(1/60);
    }
    if(view==='land'){G.t+=3.6;OpeningScene.update(1/60);}
    const g=R3.scene.getObjectByName('story:opening_booth');
    if(!g?.visible)throw Error('missing booth');
    const angle={rear:[-1.27,.91,.366],crowd:[1.97,1.27,-3.31],brand:[-.91,.72,-1.24],
      fly:[-2.24,1.99,-2.61],land:[-1.54,3.12,-1.77],restored:[-.08,1.48,-2.37]};
    const [u,h,v]=angle[view];
    if(view==='rear'){
      // 后方紧贴老城围墙。在独立展示场景查看刚生成的同一副支架。
      stage=new THREE.Scene();
      const board=g.getObjectByName('story:opening_easel').clone();
      board.position.set(0,0,0);
      const ground=new THREE.Mesh(RIG.boxG(8,.1,8),new THREE.MeshLambertMaterial({color:0x667a80}));
      ground.position.y=-.051;
      stage.add(board,ground);
      return look([.96,1.01,1.92],[0,.64,.09],46);
    }
    const near=view==='brand';
    look([x+u,h,z+v],[x-(near?1.10:.44),view==='land'?.22:.72,z-(view==='land'?.61:0)],near?53:48);
  }
  let special;
  function campaignPrint(){
    const events={
      gym:['street_treadmill_demo',0,.95,0,2.98],deal:['roving_armored_cash',0,1.64,-.88,3.46,Math.PI/2],
      tea:['street_bubble_tea_line',0,.71,0,2.24],movie:['time_night_square_projector',0,1.56,0,3.96],
      lease:['roving_lion_dance',1.65,1.15,0,3.12],cafe:['indoor_office_coffee_flood',0,.89,.35,1.76],
      entry:['roving_street_sweeper',1.45,1.36,0,1.63],photo:['street_photobooth',0,1.3,.58,3.17],
      cotton:['street_cotton_candy',0,.82,0,2.58],steam:['street_manhole_steam',0,.94,-.95,3.89],
      cash:['time_morning_jianbing',0,1.04,0,2.27],sing:['street_karaoke_booth',0,1.81,.67,1.89],
      seat:['street_massage_chair',0,1.21,0,2.28]};
    const used=view.endsWith('used');
    const [id,u,h,v,d,yaw=0]=events[view.replace(/used$/,'')];
    if(!used){
      WorldEncounters.reset();
      let x=150.5,z=21.5,baseY;
      if(view==='cafe'){
        if(!CITYGAME.enterBuilding('bld-downtown-019',1))throw Error('no office');
        const floor=CITYGAME.current().plan;
        const f=floor.lift;
        x=f.x;z=f.z+f.deep+1;
        baseY=CITYGAME.floorBaseY();
      }
      else CITYGAME.goto(x,z+1.23);
      Object.assign(rat,{x:x*TILE,y:(z+1.23)*TILE,dashT:0,inv:60});
      special=WorldEncounters.debugSpawn(id,{x:x*TILE,y:z*TILE,baseY:baseY??CITYGAME.groundYAt(x*TILE,z*TILE),yaw:0});
    }
    if(!special?.mesh||special.id!==id)throw Error('missing encounter '+id);
    if(used){
      const hit=WorldEncounters.offer();
      if(hit?.ref!==special||!WorldEncounters.use(hit))throw Error('unavailable '+id);
      for(let i=0;i<43;i++){G.t+=1/60;WorldEncounters.update(1/60);}
    }
    const mesh=special.mesh;
    mesh.updateMatrixWorld(true);
    const at=(a,b,c)=>mesh.localToWorld(new THREE.Vector3(a,b,c)).toArray();
    let printed=0;
    mesh.traverse(m=>{
      if(!m.name?.startsWith('奇遇牌面'))return;
      const q=m.geometry.parameters,tex=m.material.map.image;
      if(Math.abs(tex.width/tex.height*q.height/q.width-1)>.012)throw Error('ratio '+id);
      printed++;
    });
    if(!printed)throw Error('missing printed face '+id);
    if(used&&(special.part?.broken||!mesh.parent||!mesh.visible))throw Error('lost '+id);
    if(view==='gymused'&&mesh.board.rotation.y<3)throw Error('missing terms');
    if(view==='movieused'&&!mesh.blackOut.visible)throw Error('projector still lit');
    console.log('[field] '+id+' faces='+printed+' disrupted='+special.disrupted);
    if(view==='cafe')return look(at(-.41,1.31,1.69),at(0,.883,.38),53);
    if(view==='entry')return look(at(1.918,1.717,1.145),at(1.45,1.52,0),41);
    if(view==='cash')return look(at(-.19,1.73,1.94),at(0,1.14,0),48);
    if(view==='lease')return look(at(2.45,1.47,2.29),at(1.65,1.14,0),57);
    if(id==='street_treadmill_demo')return look(at(-.68,1.19,1.088),at(.01,.97,0),79);
    if(id==='time_night_square_projector')return look(at(.47,1.85,3.23),at(0,1.54,0),45);
    const ang=yaw+(view==='tea'?-.3:.21);
    look(at(u+d*Math.sin(ang),h+.18*d,v+d*Math.cos(ang)),at(u,h,v),47);
  }
  function campaign(){
    const arc=Chapter2Arcade;
    if(!arc.van){
      CITYGAME.goto(arc.TEA.x,arc.TEA.z);
      arc.startFromEastPlaza(null);arc.use({kind:'ch2Tea'});
      Stains.add({x:arc.TEA.x*TILE,y:arc.TEA.z*TILE,r:26,type:'banana',slipLife:18,runny:0,smear:0,
        fromRat:true,floor:0,seed:1});
      arc.update(.016);
    }
    const car=arc.van;
    if(!car)throw Error('missing campaign car');
    if(view==='run'||view==='cross'||view==='board')for(let i=0;i<45;i++)arc.update(1/60);
    if(view==='turn'){
      const a=car.ang;
      let i=0;
      while(++i<=600&&!car.crashed&&Math.cos(car.ang-a)>.917)arc.update(1/60);
      console.log('[field] turn steps='+i+' delta='+Math.acos(Math.cos(car.ang-a)));
      if(i>600||car.crashed)throw Error('missing turn');
    }
    const x=car.x/TILE,z=car.y/TILE;
    CITYGAME.goto(x-1,z+2.71);
    if(view==='broken'){
      arc.use({kind:'ch2Van'});
      for(let i=0;i<77;i++)arc.update(1/60);
    }
    if(['bed','cross','turn','release','board','tail'].includes(view)){
      const n=EventNPCs.actors(car)[0];
      const root=R3.scene.getObjectByName('story:ch2_propaganda_van');
      root.updateMatrixWorld(true);
      const local=root.worldToLocal(new THREE.Vector3(n.x/TILE,n.deckY,n.y/TILE));
      const offset=Math.hypot(local.x,local.y-car.h/TILE*(.5955+.031/1.66),local.z+car.w/TILE*.275);
      console.log('[field] '+label+' offset='+offset+' '+JSON.stringify(local));
      if(!(offset<.002))throw Error('broadcast anchor drift');
      const at=(a,b,c)=>root.localToWorld(new THREE.Vector3(a,b,c)).toArray();
      if(view==='tail')return look(at(.38,1.47,-3.65),at(0,1.04,-1.79),45);
      if(view==='board')return look(at(2.87,1.28,-1.45),at(0,1.04,-.95),42);
      if(view==='bed')return look(at(.71,2.49,-2.78),at(0,local.y+.21,local.z),50);
      if(view==='cross')return look(at(4.32,.36,-1.9),at(0,1.47,-.22),47);
      if(view==='turn')return look(at(-3.53,2.73,3.97),at(0,1.19,0),49);
      if(!arc.use({kind:'ch2Van'}))throw Error('sabotage missed');
      for(let i=0;i<10;i++)arc.update(1/60);
      if(!n.eventNpc?.disrupted&&n.eventNpc?.ai!=='native')throw Error('host not released');
      return look([x+3,4.32,z+5.76],[x,1,z],57);
    }
    const d=view==='far'?21:view==='mid'?10.8:4.43;
    const cx=car.x/TILE,cz=car.y/TILE;
    if(view==='broken')return look([cx+2.55,1.69,cz+5.1],[cx,1.27,cz]);
    const side=view==='side';
    look([cx+(side?-.55:d),view==='rain'?.37:view==='mid'?3.3:1.69,cz+(side?2.94:2.19)],
      [cx+.17,1.21,cz],side?68:50);
  }
  function battle(){
    const x=TIDE_SITE.plant.gate[0],z=149.2;
    if(stagedWreck){stagedWreck.removeFromParent();stagedWreck=null;}
    if(view==='wreck'||view==='cars'){
      CITYGAME.goto(x+3,z);
      const y=CITYGAME.groundYAt(x*TILE,z*TILE);
      if(view==='wreck'){
        const model=PURSUIT_ART.create({role:'tank'});
        model.group.position.set(x,y,z);R3.scene.add(model.group);
        model.update({dead:true},.016);stagedWreck=model.group;
        look([x+4.88,y+3.81,z+6.82],[x-.35,y+1,z+.22]);
      }else{
        const wreck=WRECK3.parkCarWreck({x,z,base:y,scope:'street',kind:'sedan',len:4.4,wid:1.9,yaw:0,exploded:true},true);
        console.log('[field] wreck '+JSON.stringify(wreck.rest));
        look([x-3.7,y+2.45,z+4.42],[x,y+.68,z]);
      }
      return;
    }
    const p=G.pursuit;
    const advance=(stop,n)=>{
      for(let j=0;j<n&&!stop();j++){
        G.t+=.025;PURSUIT.update(.025,true);CITYDAMAGE.update(.025);
      }
    };
    if(!tank||tank.dead&&view==='blast'){
      CITYGAME.goto(x+7,z);
      Object.assign(rat,{inv:0,hidden:0,dashT:0,x:(x+8)*TILE,y:z*TILE});
      PursuitRegions.record(p,PURSUIT.tiers[5].min,null,false,'broken');
      p.loss=PURSUIT.tiers[5].min;
      advance(()=>tank=p.units.find(u=>u.role==='tank'),150);
      if(!tank)throw Error('dispatch failed');
      p.units=[tank];
      // Line up the initial run on the straight road. Movement, braking,
      // turret, muzzle, shell and impact are all stepped by the live AI.
      Object.assign(tank,{x:(x-9)*TILE,y:z*TILE,ang:0,turretAng:0,vx:0,vy:0,cooldown:1.98});
    }
    if(view==='turn'||view==='disabled'||view==='blast'||view==='settle'){
      rat.y=(z+9)*TILE;
      advance(()=>Math.abs(tank.ang)>.48&&tank.trackDist>1,93);
      if(view!=='turn'&&!tank.dead){
        const base=CITYGAME.groundYAt(tank.x,tank.y)??0;
        const at={x:tank.x/TILE,z:tank.y/TILE,base,scope:'street'};
        const count=()=>R3.scene.children.filter(c=>c.name==='tank:wreck').length;
        const n=count();
        if(PursuitTank.blast({...at,base:base+4},3)||PursuitTank.blast({...at,x:at.x+4},3)||
           PursuitTank.blast({...at,scope:'metro'},3))throw Error('blast outside tank surface');
        rat.inv=60;
        if(view==='blast'){
          const hit=CX.blast(tank.x+1.8*TILE,tank.y,0,{from:'car',R:3*TILE,base});
          if(hit.tanks!==1)throw Error('vehicle blast');
        }else{
          // 使用真实发射、飞行、命中和爆炸链，仅指定近距离目标。
          const yaw=tank.turretAng??tank.ang;
          PursuitTank.fireTankShell(tank,{x:tank.x+3.9*TILE*Math.cos(yaw),y:tank.y+3.9*TILE*Math.sin(yaw)});
          advance(()=>!tank.shell,22);
        }
        advance(()=>!p.units.includes(tank),4);
        if(!tank.dead||p.units.includes(tank)||count()!==n+1||PursuitTank.blast(at,3))
          throw Error('blast wreck mismatch '+[tank.dead,count(),n]);
      }

    }
    if(view==='sight')advance(()=>tank.attack?.progress>.72,300);
    if(view==='kick'){
      advance(()=>tank.attack?.progress>.77,240);
      rat.y=(z+6)*TILE;
      advance(()=>tank.shots,80);
      if(!tank.shots||tank.dead)throw Error('missing live shot');
    }
    if(view==='rise')advance(()=>tank.pitchKick<.64,9);
    if(view==='fall')advance(()=>tank.pitchKick<.18,11);
    if(view==='level')advance(()=>!tank.recoil,27);
    if(view==='roll')advance(()=>tank.trackDist>.36,30);
    if(view==='run')advance(()=>tank.trackDist>3.3,62);
    if(view==='aim')advance(()=>tank.attack?.progress>.45,210);
    if(['fire','flight','impact'].includes(view)){
      advance(()=>tank.attack?.progress>.58||tank.shell||tank.shots,200);
      rat.y=(z+6)*TILE;
      if(view!=='impact'||!tank.shots)advance(()=>tank.shell,95);
      if(view==='flight')advance(()=>!tank.shell||tank.shell.t>tank.shell.dur*.41,20);
      if(view==='impact')advance(()=>!tank.shell,40);
    }
    const tx=tank.x/TILE,tz=tank.y/TILE;
    console.log('[field] '+label+' '+JSON.stringify({tx,tz,track:tank.trackDist,angle:tank.turretAng,
      phase:tank.attack?.phase,progress:tank.attack?.progress,shots:tank.shots,flash:tank.muzzleT,shell:tank.shell?.t}));
    if(['sight','kick','rise','fall','level'].includes(view)){
      console.log('[field] suspension '+label+' '+[tank.recoil,tank.pitchKick,tank.dead||false]);
      const base=CITYGAME.groundYAt(tank.x,tank.y)??0;
      look([tx+.62,base+2.46,tz-6.71],[tx+1.31,base+1.15,tz],43);
    }
    else if(view==='turn')look([tx+4.29,1.12,tz+7.65],[tx,1.21,tz],48);
    else if(view==='settle')look([tx+4.46,3.79,tz+6.8],[tx,1,tz],54);
    else if(view==='aim'||view==='flight')look([tx+4,6.7,tz+13.6],[tx+4,1.1,tz]);
    else if(view==='impact')look([x+5,3.67,z+7.76],[x+8,.63,z]);
    else look([tx+(view==='fire'?4.17:5.16),view==='roll'?1.09:2.69,tz+7.25],[tx+1.27,1.11,tz]);
  }
  function showcase(key){
    if(['shards','action','piece'].includes(view))return missionShot(key);
    const angle={
      hotpot:[1.11,3.12,2.56,1],hotel:[.44,3.07,2.57,.96],theatre:[.86,2.41,2.58,.98],
      projector:[-1.21,1.68,1.21,1.22],archive:[1.39,1.48,3.44,.98],wetland:[-1.14,1.69,-.14,1.04],
      concert:[1.17,1.81,1.77,1.01],museum:[1.7,1.91,3.49,1.372],crab:[1.14,1.78,3.28,1.22],
      cryo:[1.42,1.71,4.05,1]
    }[key];
    const [x,y,z,h]=angle,d=view==='mid'?2.87:view==='far'?7.4:1;
    const origin=key==='wetland'?1.04:['museum','concert','archive'].includes(key)?-.52:0;
    if(view==='onsite'||view==='used'||view==='board')return missionShot(key,[x,y,z],[0,h,origin]);
    stage=new THREE.Scene();
    const floor=new THREE.Mesh(new THREE.BoxGeometry(50,.12,50),new THREE.MeshLambertMaterial({color:0x657276}));
    const model=StoryExhibits.build(key);
    floor.position.y=-.065;stage.add(floor,model);
    if(view==='band'||view==='tiny'){
      const g=model.geometry;
      if(!g.boundingSphere)g.computeBoundingSphere();
      const {center,radius}=g.boundingSphere;
      // Set a reproducible projected diameter for the complete group.
      const distance=innerHeight/Math.tan(21*Math.PI/180)*radius/(view==='band'?206:69);
      const eye=new THREE.Vector3(x,y-h,z-origin).setLength(distance).add(center);
      look(eye.toArray(),center.toArray());
      const lod=ModelProjection.level(g.lods,cam,center.x,center.y,center.z,radius);
      if(lod!==(view==='band'?1:2))throw Error('unexpected detail band '+lod);
      console.log('[field] '+label+' LOD'+lod);
      return;
    }
    look([x*d,h+(y-h)*d,origin+(z-origin)*d],[0,h,origin]);
  }
  let storage;
  function fixtureRoom(kind){
    const group=kind==='files'?'downtown':'residential';
    const blocks=CITY3D.allBuildings.filter(b=>b.id.includes(group)&&b.enterable!==false&&b.floors?.length>1);
    if(kind==='locker')blocks.unshift(CITY3D.getBuilding(TIDE_MARINA_FORM.id));
    let best;
    for(const b of blocks.slice(0,18)){
      const level=b.marina?0:1,plan=FloorPlans.generate(b,level);
      for(const [slot,o] of plan.objs.entries()){
        if(o.kind!==kind)continue;
        const x=o.centerX??o.x+o.w/2,z=o.centerZ??o.y+o.h/2;
        const s=o.front||(o.flip?-1:1);
        let room=0;
        for(let j=1;j<5;j++){
          if(![0,-.42,.42].every(t=>!/[#X]/.test(plan.grid[Math.floor(z+s*j-plan.y0)]?.[Math.floor(x+t-plan.x0)]??'#')))break;
          room=j;
        }
        if(!best||room>best.room)best={x,z,s,id:b.id,level,slot,room};
      }
      if(best?.room>=3)break;
    }
    if(!best)throw Error('missing '+kind);
    const {x,z,s,id,level,slot,room}=best;
    if(!CITYGAME.enterBuilding(id,level))throw Error('not accessible '+id);
    const o=CITYGAME.current().plan.objs[slot];
    if(o?.kind!==kind)throw Error('template slot '+kind);
    const y=CITYGAME.floorBaseY(),d=Math.max(1.53,Math.min(3,room+.2));
    rat.x=(x-.58)*TILE;rat.y=(z+s*1.15)*TILE;rat.inv=60;
    console.log('[field] '+label+' '+JSON.stringify(best)+' '+o.kind+' parts='+o.fragments?.length);
    storage={o,x,y,z,s,d,kind};
  }
  function storageShot(kind){
    if(!storage||storage.kind!==kind||!G.inBuilding)fixtureRoom(kind);
    const {o,x,y,z,s,d}=storage;
    if(view==='impact'||view==='rest'){
      if(!o.broken&&!CITYDAMAGE.damage(o,1000,false,true))throw Error('damage '+kind);
      look([x+.34,y+1.19,z+d*s],[x,y+.89,z],64);
    }else if(kind==='wardrobe')look([x+.36,y+.81,z+1.87*s],[x,y+.99,z],67);
    else look([x-.25,y+1.23,z+d*s],[x,y+.94,z],62);
  }
  function pileShot(){
    if(!G.inBuilding&&!CITYGAME.enterBuilding(TIDE_MARINA_FORM.id,0))throw Error('bag hall');
    const fixtures=CITYGAME.current().plan.objs.filter(o=>o.ferryLocker).sort((a,b)=>a.x-b.x);
    if(fixtures.length<3)throw Error('lockers '+fixtures.length);
    const x=fixtures.reduce((a,o)=>a+o.x+o.w*.5,0)/fixtures.length,z=fixtures[0].y+.5;
    const base=CITYGAME.floorBaseY()+(CITYGAME.current().plan.surfaceY||0);
    rat.x=(x+2)*TILE;rat.y=(z-1.7)*TILE;rat.inv=30;
    if(view==='spill'){
      for(const o of fixtures)if(!o.broken&&!CITYDAMAGE.damage(o,1000,false,true))throw Error('unbroken '+o.kind);
      console.log('[field] row '+fixtures.map(o=>o.kind+' '+o.broken));
    }
    const ground=view==='sleep';
    look([x-.52,base+(ground?.41:1.8),z-4.05],[x,base+(ground?.22:.87),z],72);
  }
  function laneShot(){
    if(!CITYGAME.current()?.plan?.airport&&!CITYGAME.enterBuilding(TIDE_SITE.terminal.id,1))throw Error('no terminal');
    const p=CITYGAME.current().plan;
    const lanes=p.objs.filter(o=>o.terminal==='tray').sort((a,b)=>a.x-b.x);
    const o=lanes[1],x=o.x+o.w/2,z=o.y+o.h/2,y=CITYGAME.floorBaseY()+(p.surfaceY||0);
    Object.assign(rat,{x:(x-2.5)*TILE,y:(z-2.3)*TILE,vx:0,vy:0,inv:90});
    if(view==='scan'){
      if(!TIDE_AIRPORT.use({airport:true,owner:o,service:'tray'}))throw Error('no scan');
      G.t+=.45;
    }
    if(view==='impact'||view==='second'){
      const n=lanes[view==='impact'?1:2];
      if(!CITYDAMAGE.damage(n,1000,false,true)||!n.broken)throw Error('scan damage '+view);
      if(lanes[0].broken||lanes.at(-1).broken)throw Error('unrelated scanner lost');
    }
    console.log('[field] '+label+' '+lanes.map(o=>o.broken?'x':'o').join('')+' '+[x,y,z]);
    if(view==='scan')return look([x-1.41,y+2.62,z-2.08],[x-.35,y+2.69,z-.93],52);
    if(view==='line')return look([x-2.53,y+.459,z-2.68],[x-2.44,y+.64,z+1.1],66);
    if(view==='mouth')return look([x-.24,y+1.153,z-2.896],[x,y+1.29,z-1.125],45);
    const width=(lanes[2].x-o.x)*.5;
    if(view==='clear')return look([x+width+.47,y+2.78,z+5.32],[x+width,y+.927,z],73);
    look([x+.33,y+1.81,z-4.51],[x+width*.68,y+1.01,z],77);
  }
  function passageShot(t){
    const {x,z}=newBayFrame;
    if(view==='zoom'){
      const u=t<.4?t/.4:t<.6?1:1-(t-.6)/.4;
      const d=47+144*u;
      const tele=Math.max(0,1-Math.abs(t-.5)*10);
      look([x+d*.56,6+d*.43,z+d*.84],[x,7,z],49-34*tele);
      return;
    }
    const path=newBayRoads.routes[view==='east'||view==='west'?'st-n7':'st-n9'];
    const seq=['east','south'].includes(view)?path.slice().reverse():path;
    const dist=view==='south'?28:view==='north'?42:36;
    function at(u){
      let left=u;
      for(let i=1;i<seq.length;i++){
        const [a,b,h]=seq[i-1],[c,d,j]=seq[i];
        const span=Math.hypot(c-a,d-b);
        if(left<=span){
          const k=left/span;
          return [a+(c-a)*k,h+(j-h)*k+1.213,b+(d-b)*k];
        }
        left-=span;
      }
      throw Error('end of road');
    }
    const u=-2+(t<=.5?t:1-t)*2*(dist+2);
    const eye=at(u),aim=at(u+(t<=.5?3.7:-3.7));
    look(eye,aim,69);
    const surface=newBayRoads.grade(eye[0],eye[2]);
    if(surface!=null&&u>=0&&Math.abs(surface+1.213-eye[1])>.06)throw Error('grade '+view+' '+u);
  }
  function site(subject){
    if(subject==='packaged'&&view==='bands'){
      for(const key of ['juice','milk','oats']){
        const {lods}=MarketModels.model(key).geometry;
        if(lods.length!==2||lods[0].pixels!==56||lods[1].pixels!==0||
            lods[1].geometry.index.count!==36)throw Error('duplicate packaging geometry '+key);
      }
    }
    const t1=subject==='security',ferry=subject==='waiting',floor=t1?1:ferry||subject==='produce'?0:1;
    const id=t1?TIDE_SITE.terminal.id:ferry?TIDE_MARINA_FORM.id:'xinwancheng';
    if(!CITYGAME.enterBuilding(id,floor))throw Error('no entry '+id);
    const p=CITYGAME.current().plan;
    const o=t1?p.objs.find(o=>o.terminal==='tray'):ferry?p.objs.find(o=>o.marinaService==='wait'):null;
    const x=o?o.x+o.w/2:newBayFrame.x-(subject==='produce'?16.6:10.8),z=o?o.y+o.h/2:225;
    const y=CITYGAME.floorBaseY()+(p.surfaceY||0);
    const d=view==='mid'?1.58:view==='far'?2.69:view==='bands'?1.935:1;
    rat.x=(x-.78)*TILE;rat.y=(z+(t1?-2.9:ferry?-1.32:1.18))*TILE;rat.inv=60;
    if((view==='broken'||view==='strike')&&!CITYDAMAGE.damage(o,1000,false,true))throw Error('breakage '+subject);
    if(t1&&view==='strike')look([x-.86,y+.94,z-3.47],[x,y+1.07,z],58);
    else if(t1)look([x-1.16*d,y+1.29+.33*d,z-4.01*d],[x,y+1.21,z-.51],49);
    else if(ferry)look([x+1.49*d,y+.76+.58*d,z-2.63*d],[x,y+.463,z],53);
    else if(subject==='produce')look([x-.63*d,y+.86+.12*d,z+1.42*d],[x,y+.68,z+.34],56);
    else look([x+1.27*d,y+.74+.31*d,z+1.58*d],[x,y+.68,z+.4],51);
  }
  function skyline(){
    const b=CB3.buildingAt('bld-downtown-019'),x=b.cx,z=b.cz;
    if(view==='bays'||view==='profile'||view==='blocks'){
      const t=observed=CB3.buildingAt('bld-residential-west-084');
      const d=view==='bays'?64:view==='blocks'?135:358;
      CITYGAME.goto(t.cx-d*.72,t.cz+d*.48);
      console.log('[field] profile '+JSON.stringify(FacadeLayout.windowProfile(t)));
      return look([t.cx-d*.81,d*.57,t.cz+d*.48],[t.cx,6,t.cz],view==='profile'?9:32);
    }
    const d=view==='mid'?112:315;
    const eye=[x-d*.64,d*.51,z+d*.77];
    if(view==='damage'){
      const nearby=CITY3D.allBuildings.filter(q=>!q.airport&&!q.marina&&!q.infill&&q.floorCount>1&&CB3.buildingAt(q.id))
        .sort((a,b)=>Math.hypot(a.x0-x,a.y0-z)-Math.hypot(b.x0-x,b.y0-z)).slice(0,5);
      let holes=0;
      for(const q of nearby){
        CB3.rooftop(q.id);
        const j=Math.floor((q.y0+q.y1)*.5);
        for(const u of [-1,0,1])for(let hit=0;hit<8;hit++)
          if(CITYBREACH.hit(q,q.x0,j+u,8,false,true,1)){holes++;break;}
      }
      CITYBREACH.update();console.log('[field] district holes='+holes);
      if(!holes)throw Error('no damage');
      const q=nearby[0],j=Math.floor((q.y0+q.y1)*.5);
      return look([q.x0-5.81,4.27,j+2.86],[q.x0,4.51,j+.5],62);
    }
    look(eye,[x,7,z],view==='mid'?43:26);
  }
  // Real floors and street shots. Only the inspection camera moves between distances.
  let officeRoom,breached=false,observed,cornerHit=false;
  let plots={},rideTo;
  function roofPlot(subject){
    const garden=subject==='terrace';
    if(!plots[subject]){
      const all=CITY3D.allBuildings.map(raw=>CB3.buildingAt(raw.id)).filter(b=>b?.tiers?.length&&
        !b.raw.complex&&!b.replaced&&!b.ruined&&!b.wantHelipad&&b.floorCount>1&&
        (garden?b.style.roof==='garden':b.raw.core?.stairs&&!['garden','saw','tank'].includes(b.style.roof)&&!b.highrise));
      for(const b of all){
        const bb=FacadeShape.polyBBox(b.tiers.at(-1).poly);
        if(Math.min(bb.w,bb.d)<9||Math.max(bb.w,bb.d)>26)continue;
        const r=CB3.rooftop(b.id);
        if(!r)continue;
        const door=r.items.find(item=>item.kind==='hatch'&&item.w===.65);
        if(!garden&&!door)continue;
        plots[subject]={b,r,bb,door};break;
      }
    }
    const {b,r,bb,door}=plots[subject];
    observed=b;
    const x=(bb.x0+bb.x1)*.5,z=(bb.z0+bb.z1)*.5,y=r.base;
    CITYGAME.goto(x,z);
    console.log('[field] '+label+' roof '+b.id+' '+[bb.w,bb.d,y]);
    const d=view==='mid'?62:view==='far'?160:Math.max(bb.w,bb.d);
    if(view==='band'||view==='tiny'||view==='deck'){
      const scale=view==='deck'?Math.max(bb.w,bb.d):view==='band'?137:338;
      return look([x+.44*scale,y+.924*scale,z+.866*scale],[x,y+.63,z],view==='deck'?47:view==='tiny'?8:15);
    }
    if(view==='equipment'){
      const p=r.items.find(item=>item.kind==='fan'&&item.top>y+.77);
      if(!p)throw Error('no fan '+b.id);
      return look([p.x+1.08,p.top+1.12,p.z+1.67],[p.x,p.top-.35,p.z],52);
    }
    if(garden){
      if(view==='path')return look([x+.19,y+.54,z-2.87],[x+.51,y+.26,z+.78],59);
      if(view==='tree'){
        const p=r.items.find(item=>item.kind==='food');
        return look([p.x+1.771,y+1.24,p.z+2.19],[p.x,y+1.26,p.z],61);
      }
      if(view==='chair')return look([x+.21,y+.81,z-.62],[x+1.7,y+.48,z+1.05],51);
    }else if(!['mid','far','whole'].includes(view)){
      const s=door.z<z?1:-1;
      return look([door.x+1.03,y+1.66,door.z+s*2.93],[door.x,y+1.28,door.z-s*.58],54);
    }
    look([x+d*.29,y+d*.82,z+d*.79],[x,y+.35,z],view==='far'?16:view==='mid'?26:51);
  }
  function liftTrip(){
    if(view==='track'||view==='chase'){
      if(!CITYGAME.enterBuilding('bld-downtown-019',1))throw Error('no elevator');
      const f=CITYGAME.current().plan.lift;
      Object.assign(rat,{x:f.x*TILE,y:(f.front+.31)*TILE,vx:0,vy:0,inv:90});
      if(!CITYGAME.useLift())throw Error('no pickup');
      for(let i=0;i<230&&CITYGAME.liftState()?.open!==1;i++)CITYGAME.updateVertical(1/60);
      rat.y=f.z*TILE;
      const target=Math.min(4,CITYGAME.current().building.floors.length-1);
      if(!CITYGAME.enterFloor(target))throw Error('cannot board');
      for(let i=0;i<56;i++)CITYGAME.updateVertical(1/60);
    }
    if(view==='call'){
      if(!CITYGAME.enterBuilding('bld-downtown-019',1))throw Error('missing lift');
      const floor=CITYGAME.current(),f=floor.plan.lift;
      rideTo=Math.min(4,floor.building.floors.length-1);
      Object.assign(rat,{x:f.x*TILE,y:(f.front+.33)*TILE,vx:0,vy:0,inv:60});
      if(!CITYGAME.useLift())throw Error('call button');
    }
    const g=CITYGAME.current().plan.lift;
    const step=()=>{G.t+=1/60;CITYGAME.updateVertical(1/60);};
    const state=()=>CITYGAME.liftState();
    function until(ready){
      for(let i=0;i<420;i++){
        if(ready())return;
        step();
      }
      throw Error(label+' timed out '+JSON.stringify(state()));
    }
    if(view==='admit')until(()=>state().open===1);
    if(view==='shut'){
      rat.x=g.x*TILE;rat.y=g.z*TILE;
      if(!CITYGAME.enterFloor(rideTo))throw Error('ride '+JSON.stringify(state()));
      until(()=>state().open<.53);
    }
    if(view==='travel'){
      until(()=>state().phase==='move');
      for(let i=0;i<23;i++)step();
    }
    if(view==='arrive')until(()=>state().phase==='open'&&state().open>.43);
    if(view==='exit')until(()=>!CITYGAME.isRiding());
    const rig=CITYGAME.elevatorRig(),y=CITYGAME.floorBaseY();
    console.log('[field] '+label+' car='+rig.group.position.y+' player='+y+' '+JSON.stringify(state()));
    if(Math.abs(rig.group.position.y-y)>.001)throw Error('lift misalignment');
    if(view==='exit'&&CITYGAME.current().level!==rideTo)throw Error('arrival floor');
    if(['call','admit','exit'].includes(view))return look([g.x+.12,y+1.328,g.front+2.35],[g.x,y+1.19,g.front],62);
    look([g.x-g.inner*.47,y+.72,g.rear+.23],[g.x+.19,y+.9,g.front],78);
  }
  let climbTarget;
  function stairTrip(){
    if(view==='toe'){
      if(!CITYGAME.enterBuilding('bld-downtown-019',1))throw Error('stairs');
      const f=CITYGAME.current().plan.flight;
      Object.assign(rat,{x:(f.x-f.mid)*TILE,y:(f.front-.02)*TILE,vx:0,vy:-80,inv:60});
      climbTarget=CITYGAME.current().level+1;
      if(!CITYGAME.climbFloor(climbTarget))throw Error('failed to board stairs');
    }
    const f=CITYGAME.current().plan.flight;
    function walk(x,y,go){
      rat.vx=x*2*TILE;rat.vy=y*2*TILE;
      for(let i=0;i<340;i++){
        if(go())return;
        G.t+=1/60;CITYGAME.moveVertical(1/60);CITYGAME.updateVertical(1/60);
      }
      throw Error('missed stair turn '+label);
    }
    if(view==='turn')walk(0,-1,()=>rat.y/TILE<=f.turn-.219);
    if(view==='across')walk(1,0,()=>rat.x/TILE>=f.x+f.mid);
    if(view==='end')walk(0,1,()=>CITYGAME.current().level===climbTarget);
    const y=CITYGAME.floorBaseY(),x=rat.x/TILE,z=rat.y/TILE;
    console.log('[field] '+label+' stairs '+[x,y,z,CITYGAME.current().level]);
    if(['toe','end'].includes(view))return look([x+.17,y+.68,z+1.19],[x,y+.17,z-.26],62);
    look([x+(view==='turn'?.11:-.11),y+.89,f.turn+.69],[x,y+.15,z],62);
  }
  function crownShot(subject){
    const design=subject.startsWith('crown')?Number(subject.slice(5)):null;
    const kind=({beacon:'landmark',pad:'helipad',spirecap:'spire',hotelcap:'hotel'})[subject]||'office';
    const blocks=CITY3D.allBuildings.map(q=>CB3.buildingAt(q.id))
      .filter(b=>b?.farCap&&skylineFeature(b)===kind&&(design===null||b.crownDesign===design))
      .sort((a,b)=>b.height-a.height);
    if(!blocks.length)throw Error('no building for '+subject+' out of '+CITY3D.allBuildings.map(q=>CB3.buildingAt(q.id))
      .filter(b=>b?.farCap&&skylineFeature(b)===kind).length);
    const b=observed=blocks[0],top=b.tiers[b.tiers.length-1];
    if(!['mid','far'].includes(view))CB3.rooftop(b.id);
    const d=view==='far'?317:view==='mid'?112:Math.max(24,Math.max(b.w,b.d)*1.22);
    if(design!==null||subject.endsWith('cap')){
      const bb=FacadeShape.polyBBox(top.poly),cx=(bb.x0+bb.x1)/2,cz=(bb.z0+bb.z1)/2;
      const width=Math.max(bb.w,bb.d,kind==='spire'?44:16);
      const aim=top.y1+(kind==='spire'?9:2);
      return look([cx-d*.63,aim+d*.42,cz+d*.77],[cx,aim,cz],Math.atan(width*.57/d)*360/Math.PI);
    }
    const pitch=kind==='helipad'?.74:.36;
    look([b.cx-d*.63,top.y1+d*pitch,b.cz+d*.77],[b.cx,top.y1+1,b.cz],view==='far'?16:view==='mid'?27:51);
  }
  function paneShot(){
    const upper=view==='upper'||view==='stack';
    const b=observed=upper?CITY3D.allBuildings.map(q=>CB3.buildingAt(q.id)).find(t=>
      t?.cat==='residential'&&t.raw.floors?.length>=5&&t.style.window!=='ribbon'&&!t.raw.complex&&!t.replaced):
      CB3.buildingAt('bld-residential-west-083');
    CB3.rooftop(b.id);
    const {x0,cz}=b;
    const [d,t,h]=({upper:[3.46,-.82,11.1],stack:[12,2.6,10.6],sill:[2.44,-.27,4.64],detail:[2.27,.38,4.78],oblique:[2.8,3.02,4.1],mid:[36,9,10],far:[91,38,26]})[view]||[7.2,.4,4.15];
    const {position:p,normal:n}=b.shell.getObjectByName('cb3-windows:'+b.id).geometry.attributes;
    let best=Infinity,target;
    for(let i=0;i<p.count;i+=4){
      if(n.getX(i)>-.99)continue;
      const v=new THREE.Vector3().fromBufferAttribute(p,i).lerp(new THREE.Vector3().fromBufferAttribute(p,i+2),.5);
      const delta=Math.abs(v.z-cz)+Math.abs(v.y-(upper?11.1:4.7))*4;
      if(delta<best){best=delta;target=v;}
    }
    CITYGAME.goto(target.x-1,target.z);
    look([target.x-d,h,target.z+t],target.toArray(),view==='detail'?48:54);
  }
  function suiteShot(subject){
    const programs={conference:['meeting','office'],casebag:['hotel'],valve:['mechanical','industrial']}[subject];
    const kind=({films:'cinemaBank',care:'ivStand',workfloor:'workstation',desk:'reception',
      conference:'meeting',casebag:'luggage',valve:'pipe'})[subject];
    let found;
    if(kind){
      const places=CITY3D.allBuildings.filter(b=>b.floors?.length&&b.enterable!==false&&!b.infill&&
        (programs?b.floors.some(f=>programs.includes(f.program)):subject==='films'?b.use==='cinema':subject==='care'?['clinic','hospital','health'].includes(b.use)||b.kind==='hospital':
        b.id.includes('commercial')||b.id.includes('downtown')));
      for(const b of places) {
        for(let l=subject==='workfloor'?1:0;l<Math.min(programs?Infinity:5,b.floors.length);l++){
          if(programs&&!programs.includes(b.floors[l].program))continue;
          const p=FloorPlans.generate(b,l);
          const objs=p.objs.filter(o=>o.kind===kind);
          for(const o of objs){
            const x=o.x+(o.w||1)*.5,z=o.y+(o.h||1)*.5,s=programs?1:o.front||1;
            let room=0;
            for(let k=1;k<=4;k++){
              if(![0,.28,-.28].every(i=>!/[#V]/.test(p.grid[Math.floor(z+s*k-p.y0)]?.[Math.floor(x+i-p.x0)]??'#')))break;
              room=k;
            }
            if(!found||found.room<room)found={id:b.id,l,x,z,s,room,tier:o.tier||0,w:o.w,h:o.h};
          }
          if(found?.room>=3)break;
        }
        if(found?.room>=3)break;
      }
      if(!found)throw Error('no room '+kind);
    }else found={id:'bld-downtown-019',l:1};
    if(!CITYGAME.enterBuilding(found.id,found.l))throw Error('room '+found.id);
    const p=CITYGAME.current().plan,y=CITYGAME.floorBaseY();
    console.log('[field] '+label+' '+JSON.stringify(found)+' '+p.program);
    rat.inv=60;
    if(subject==='landing'){
      const f=p.flight;
      look([f.x-.18,y+1.04,f.front+(view==='step'?.22:1.95)],[f.x-f.mid,y+1.03,f.turn+.35],68);
    }else if(subject==='cab'){
      const f=p.lift;
      if(view==='hall')CITYGAME.elevatorRig().setDoor(1,true);
      look([f.x,y+1.24,f.z+f.deep+(view==='hall'?1.87:-.16)],[f.x+.04,y+1.24,f.z-f.deep],view==='hall'?56:79);
    }else{
      const {x,z,room,s,tier}=found;
      const d=Math.min(Math.max(1.45,room+.14),view==='detail'?1.5:3.51);
      const h=subject==='films'?.1+.12*tier:0;
      if(['care','films'].includes(subject)&&['wide','impact','after','rear'].includes(view)){
        const o=p.objs.find(q=>q.kind===kind&&q.x+(q.w||1)/2===x&&q.y+(q.h||1)/2===z);
        if(['impact','after'].includes(view)&&!o.broken&&!CITYDAMAGE.damage(o,1000,false,true))throw Error('cannot damage '+kind);
        if(view==='after'&&!o.broken)throw Error('restored too soon '+kind);
        const gap=subject==='films'?Math.min(room+.45,2.63):1.98;
        look([x-.56,y+1.41,z+(view==='rear'?-1:1)*s*gap],[x,y+h+(subject==='films'?.55:.96),z],66);
      }else if(subject==='workfloor'&&['aisle','station'].includes(view)){
        if(view==='station')return look([x+.377,y+1.277,z+s*1.158],[x,y+.907,z],62);
        look([x-.448,y+1.65,z+s*d],[x,y+.916,z],72);
      }else if(subject==='conference'){
        const close=view==='detail';
        look(close?[x-.32,y+1.32,z+.55]:[x-.58,y+2.02,z+1.8],
             [x-(close?.21:0),y+.79,z],close?53:58);
      }else if(subject==='casebag'){
        const close=view==='detail';
        look(close?[x+.48,y+.159,z+.579]:[x+.346,y+.577,z+.972],
             [x+(close?.115:0),y+(close?.134:.314),z+(close?.13:0)],close?39:45);
      }else if(subject==='valve'){
        const close=view==='detail',dx=x-p.x0<p.w/2?1:-1;
        look(close?[x+dx*.413,y+1.04,z+.31]:[x+dx*1.31,y+1.214,z+.63],
             [x,y+(close?.537:.37),z],close?47:60);
      }else if(subject==='desk'&&view==='detail')
        look([x+1.28,y+.92,z+.962],[x+.68,y+.76,z+.29],66);
      else if(subject==='care')
        look([x+.363,y+1.44,z+(view==='detail'?.93:1.34)],[x+.089,y+1.35,z],view==='detail'?46:68);
      else look([x-.23*d,y+h+1.35+d*.066,z+s*d],[x,y+h+(subject==='films'?.62:1.08),z],view==='detail'?47:62);
    }
  }
  let stand;
  function standShot(){
    if(!stand){
      const candidates=PartIndex.query(519,0,294,176,4).filter(o=>o.type==='kiosk'&&o.family==='park'&&o.standView);
      const score=({standView:v})=>Math.hypot(v.x-519,v.z-294);
      stand=candidates.sort((a,b)=>score(a)-score(b))[0];
    }
    const {x,z,nx,nz}=stand.standView;
    const d=view==='back'?-3.52:view==='mid'?8:view==='far'?16:view==='shelf'?1.82:view==='broken'?6:3.99;
    const u=view==='shelf'?.08:d*.28;
    CITYGAME.goto(x+nx*2,z+nz*2);
    if(view==='broken'||view==='panel')CITYDAMAGE.damage(stand,1000,false,true);
    if(view==='broken')look([x+1.65,4.19,z-4.29],[x,.54,z],59);
    else look([x+nx*d+nz*u,1.37+Math.abs(d)*.162,z+nz*d-nx*u],[x,1.36,z],47);
    console.log('[field] '+label+' '+JSON.stringify(stand.standView)+' broken='+!!stand.broken);
  }
  let lot;
  function parkedShot(){
    if(!lot){
      const candidates=[];
      R3.scene.traverse(o=>{
        if(o.name!=='cw3:sedan:trim'||!o.geometry.lods)return;
        const pose=new THREE.Matrix4();
        for(let i=0;i<o.count;i++){
          o.getMatrixAt(i,pose);
          const a=pose.elements;
          if(a[5]<1.1)continue;
          candidates.push({x:a[12],y:a[13],z:a[14],dir:Math.atan2(a[8],a[10]),o});
        }
      });
      lot=candidates.sort((a,b)=>Math.hypot(a.x-550,a.z-270)-Math.hypot(b.x-550,b.z-270))[0];
    }
    const {x,y,z,dir,o}=lot;
    const d=view==='mid'?22:view==='far'?52:view==='tiny'?88:5.2;
    if(view==='tiny'){
      look([x+13,85,z+41],[x,.57,z],49);return;
    }
    const from=dir+.43;
    look([x+d*Math.sin(from),y+.75+d*.42,z+d*Math.cos(from)],[x,y+.62,z],47);
    console.log('[field] '+label+' '+[x,z,dir]+' bands='+o.geometry.lods.map(b=>b.geometry.index.count/3));
  }
  function exposedOffice(){
    if(!officeRoom){
      const blocks=CITY3D.allBuildings.filter(b=>/commercial|downtown/.test(b.id)&&!b.infill&&b.floors?.length>1&&CB3.buildingAt(b.id));
      for(const b of blocks){
        const p=FloorPlans.generate(b,1);
        const desks=p.objs.filter(o=>o.kind==='workstation'&&o.y>=p.y0+2&&o.y<p.y0+p.h-3).sort((a,b)=>a.x-b.x);
        if(desks.length&&desks[0].x-p.x0<5){
          officeRoom={b:CB3.buildingAt(b.id),j:desks[0].y,x:desks[0].x+1};
          break;
        }
      }
    }
    const {b,j,x}=officeRoom;
    observed=b;
    const u=b.x0;
    if(view==='corner'||view==='tiers'){
      const v=b.raw.y0;
      rat.inv=60;rat.x=(u-1.36)*TILE;rat.y=(v+1.7)*TILE;rat.hero='capybara';
      CB3.rooftop(b.id);
      // 同一次支撑破坏自动向上传播。单独拍 tiers 时也从二层同一转角开始。
      if(!cornerHit){
        const hits=[];
        for(const [x,z] of [[u,v+1],[u+1,v],[u,v+2]]){
          for(let i=0;i<8;i++)if(CITYBREACH.hit(b.raw,x,z,8,false,true,1)){hits.push([x,z]);break;}
        }
        CITYBREACH.update();
        console.log('[field] corner '+b.id+' hits='+JSON.stringify(hits));
        if(hits.length<2)throw Error('missing corner damage');
        cornerHit=true;
      }
      return look([u-5.7,6.64,v-4.8],[u+1,5.5,v+1],54);
    }
    rat.inv=60;rat.x=(u-1.36)*TILE;rat.y=(j+.5)*TILE;rat.hero='capybara';
    CB3.rooftop(b.id);
    if(!breached){
      let holes=0;
      for(const off of [-1,0,1,4,5])for(let i=0;i<8;i++)
        if(CITYBREACH.hit(b.raw,u,j+off,8,false,true,1)){holes++;break;}
      CITYBREACH.update();breached=true;

      console.log('[field] office '+b.id+' openings='+holes+' desk='+[x-u,j]);
      if(holes<2)throw Error('office openings '+holes);
    }
    if(view==='standoff')return look([u-7.3,7.12,j-15.2],[u,4.73,j+1],52);
    if(view==='street')return look([u-7,5.44,j+17.4],[u,4.77,j+1.5],48);
    const d=view==='inside'?-.17:view==='mid'?13:view==='far'?39:3.09;
    look([u-d,4.52+d*.1,j+.53+d*.11],[x,4.06,j+.51],58);
  }
  let entryShot;
  const lostEntries=new Set();
  const doorStyles={timber:'wood_home',hotelgate:'hotel_brass',steel:'industrial_steel',roller:'shutter_roll',bistro:'cafe_french'};
  function sampleEntry(style){
    const options=CITY3D.allBuildings.filter(b=>b.entrance&&BuildingDoors.doorSpec(b).style===style&&
      (CB3.buildingAt(b.id)||CBAY.shellFor(b.id)?.length)&&!b.airport&&!b.newBay&&!b.marina);
    return options.find(b=>CB3.buildingAt(b.id)&&!b.complex&&b.path>=3)||options[0];
  }
  function entryView(subject){
    if(subject==='nest'){
      const attic=view==='loft'||view==='upper',vertical=view==='hall'||view==='cross',at=view==='through';
      const hand=['manual','edge','pass','shut','upper','cross','through','sweep'].includes(view);
      switchFloor(attic?1:0);
      const x=HX(vertical?12.5:19),z=HY(vertical?12:15.5),base=attic?FLOOR1_Y:0;
      const gap=hand||view==='approach'?1.19:3.4;
      rat.x=(vertical?x+gap:x)*TILE;rat.y=(vertical?z:z-gap)*TILE;rat.inv=60;
      rat.vx=rat.vy=0;
      rat.ang=vertical?Math.PI:Math.PI/2;
      const d=HomeDoors.levels[G.floor].find(o=>o.x===x&&o.z===z);
      const want=hand&&view!=='shut'?1:0;
      if(hand){
        // Exercise the E registry, including targeting and the prompt. Reopening/closing
        // must work even when each view is invoked in its own fresh scene.
        function press(){
          const t=Interactions.scan();
          if(t?.t.kind!=='homeDoor'||t.t.ref!==d||!t.reach)throw Error('door prompt '+t?.t.kind);
          const before=d.target;
          Interactions.use();
          if(before===d.target)throw Error('ignored key');
          for(let i=0;i<28;i++)HomeDoors.advance(1/60);
        }
        if(view==='shut'&&!d.target)press();
        if(d.target!==want)press();
        if(at||view==='pass'){
          rat.y=(z+(at?0:.91))*TILE;
          if(at&&HomeDoors.offer()?.ref===d)throw Error('unsafe close');
        }
        if(view==='edge'||view==='sweep')rat.y=(z-3.4)*TILE;
      }
      const contacts=[];
      HomeDoors.collect(contacts,x-.1,z-.1,x+.1,z+.1,0,.26,G.floor);
      if(view!=='broken'&&contacts.length!==(want?0:2))throw Error('contact mismatch '+contacts.length);
      if(view==='broken'){
        for(let i=0;i<8&&MAP[0].grid[HY(15)][HX(17)]==='#';i++)damageWall(HX(17),HY(15),5,false,true);
        W3.invalidateWalls();
      }
      const eye=vertical?[x+3.34,1.12,z+.27]:[x+.33,base+1.19,z-3.35];
      look(eye,[x,base+1.19,z],54);
      if(view==='edge')look([x-1.64,.29,z-1.82],[x+.92,.69,z],54);
      entryShot={x,z,base,want};
      return;
    }
    switchFloor(0);
    if(view==='renew'&&lostEntries.size){
      for(const id of lostEntries)if(!CITYDAMAGE.destroyed('door:'+id))throw Error('premature reset '+id);
      CITYGAME.afterReset();
      for(const id of lostEntries)if(CITYDAMAGE.destroyed('door:'+id))throw Error('stale door '+id);
      console.log('[field] reset entries '+lostEntries.size);
      lostEntries.clear();
    }
    const small=subject==='rowdoor';
    const b=doorStyles[subject]?sampleEntry(doorStyles[subject]):small?CITY3D.infill.concat(CITY3D.fringe.lots).find(b=>b.marketShop&&CBAY.shellFor(b.id)?.length) :
      CB3.buildingAt(subject==='mallgate'?'bld-downtown-019':'bld-residential-west-083').raw;
    if(!b)throw Error('no entry for '+subject);
    if(CB3.buildingAt(b.id))CB3.rooftop(b.id);
    const {cx:x,cz:z,nx,nz}=BuildingDoors.threshold(b);
    const pos=(d,t,h)=>[x+nx*d+nz*t,h,z+nz*d-nx*t];
    const track=['before','half','after','shut','breach','settled'].includes(view);
    const marking=['abrasion','hinge','vacant','grain','pivot','oblique'].includes(view);
    const gap=['back','recede','retreat'].includes(view)?8.4:track||marking||view==='open'||view==='strike'?1.36:3.25;
    const [rx,,rz]=pos(gap,0,0);
    CITYGAME.goto(rx-.5,rz-.5);
    rat.x=rx*TILE;rat.y=rz*TILE;rat.inv=60;rat.ang=Math.atan2(-nz,-nx);
    CITYGAME.update(0);
    if(track){
      const toggle=()=>{
        const target=CITYGAME.interactables().find(t=>t.kind==='building'&&t.ref.building.id===b.id);
        if(!target||!CITYGAME.useTarget(target))throw Error('toggle '+b.id);
      };
      const desired=view==='after'||view==='half';
      const step=n=>{for(let i=0;i<n;i++)CITYGAME.update(1/60);};
      if(view==='shut'&&!CITYGAME.doorState().target){toggle();step(30);}
      if(!!CITYGAME.doorState().target!==desired)toggle();
      if(view!=='half')step(30);
      if(view==='breach'||view==='settled'){
        const {x:tx,z:tz}=BuildingDoors.threshold(b);
        const sign=(nx?tz-b.y0:tx-b.x0)>=(nx?b.y1-tz:b.x1-tx)?-1:1;
        let hit=false;
        for(let i=0;i<8&&!hit;i++)hit=CITYBREACH.hit(b,tx+(nx?0:sign*3),tz+(nx?sign*3:0),8,false,true,0);
        if(!hit)throw Error('wall intact '+b.id);
        CITYBREACH.update();CITYGAME.update(0);
      }
    }
    if(view==='open'){
      const target=CITYGAME.interactables().find(t=>t.kind==='building'&&t.ref.building.id===b.id);
      if(!target||!CITYGAME.useTarget(target))throw Error('missing interaction '+b.id);
      for(let i=0;i<26;i++)CITYGAME.update(1/60);
    }
    if(view==='recede'||view==='retreat'||view==='lost'){
      const at=pos(1.24,0,0);
      rat.x=at[0]*TILE;rat.y=at[2]*TILE;
      CITYGAME.update(0);
      if(!CITYGAME.doorState().broken){
        const o=[...CONTACT3.nearOwners(x,0,z,.8,2.3)].find(o=>o.family==='entry');
        if(!o||!CITYDAMAGE.damage(o,1000,false,true))throw Error('door damage '+b.id);
      }
      if(view==='lost'){
        lostEntries.add(b.id);
        CITYGAME.goto(rx+27,rz+31);
        CITYGAME.update(0);
        CITYGAME.goto(rx-.5,rz-.5);
      }
      rat.x=rx*TILE;rat.y=rz*TILE;
      CITYGAME.update(0);
      if(!CITYDAMAGE.destroyed('door:'+b.id))throw Error('restored door '+b.id);
    }
    if(marking){
      const rig=R3.scene.getObjectByName('city20:sliding-door');
      if(view==='abrasion'||view==='grain'||view==='oblique'&&!AssetDamage.wound('door:'+b.id)){
        const obj=[...CONTACT3.nearOwners(x,0,z,.8,2.3)].find(o=>o.family==='entry');
        if(!obj||CITYDAMAGE.damage(obj,1,false,true))throw Error('initial dent');
        CITYGAME.update(0);
      }
      if(view==='hinge'||view==='pivot'||view==='oblique'){
        const target=CITYGAME.interactables().find(t=>t.kind==='building'&&t.ref.building.id===b.id);
        if(!target||!CITYGAME.useTarget(target))throw Error('marked leaf');
        if(view==='hinge')for(let i=0;i<7;i++)CITYGAME.update(1/60);
      }
      if(view==='vacant'){
        const obj=[...CONTACT3.nearOwners(x,0,z,1.3,2.3)].find(o=>o.family==='entry');
        if(!obj||!CITYDAMAGE.damage(obj,1000,false,true))throw Error('remove leaf');
        CITYGAME.update(0);
      }
      const mark=rig.getObjectByName('entry-contact');
      if(!mark||mark.visible===(view==='vacant'))throw Error('leaf mark '+view);
      entryShot={b};
      if(view==='pivot'||view==='grain'||view==='oblique'){
        entryShot.follow=()=>{
          const q=mark.position;
          if(view==='oblique')return look(pos(q.z+.854,q.x+.031,q.y+.176),pos(q.z,q.x,q.y),42);
          const a=mark.rotation.y+(view==='pivot'?.28:-.12),d=view==='pivot'?.98:.66;
          look(pos(q.z+d*Math.cos(a),q.x+d*Math.sin(a),q.y+.115),pos(q.z,q.x,q.y),49);
        };
        return entryShot.follow();
      }
      const q=mark.position,aim=pos(q.z,q.x,q.y);
      console.log('[field] contact '+label+' '+mark.visible+' '+JSON.stringify(q));
      if(view==='vacant')return look(pos(2,.08,.76),[x,.64,z],54);
      if(view==='hinge')return look(pos(1.76,subject==='mallgate'?.13:-.88,1.09),aim,44);
      return look(pos(q.z+.62,q.x+.095,q.y+.064),aim,38);
    }
    if(view==='strike'||view==='splinter'){
      const rig=R3.scene.getObjectByName('city20:sliding-door');
      if(!rig?.visible)throw Error('missing live door');
      const owner=[...CONTACT3.nearOwners(x,0,z,.8,2.3)].find(o=>o.family==='entry');
      if(!owner||!CITYDAMAGE.damage(owner,1000,false,true))throw Error('door hit');
    }
    const distance=view==='mid'?110:view==='far'||view==='retreat'?281:0;
    const [bx,by,bz]=pos(distance,0,1.3);
    // 街屋只有一套静态入口，改变实际相机距离。普通楼另用投影选档对照结构。
    if(small&&distance){
      const range=view==='mid'?16:23;
      entryShot={b};
      return look(pos(range,.47,view==='mid'?1.22:2.85),[x,1.26,z],view==='mid'?13:9);
    }
    entryShot={b,lodEye:distance?new THREE.Vector3(bx,by,bz):null};
    if(view==='splinter')look(pos(1.71,-.48,.57),[x,.53,z],58);
    else if(track)look(pos(4.6,-.77,.45),[x,1.24,z],61);
    else if(subject==='bistro')look(pos(2.24,-.46,1.24),[x,1.28,z],66);
    else if(view==='detail'&&subject==='steel')look(pos(1.62,.38,.49),[x,.43,z],38);
    else if(view==='detail')look(pos(1.79,.32,1.11),[x,1.06,z],41);
    else look(pos(view==='street'?9.46:3.42,.47,1.22),[x,1.26,z],52);
  }
  function entryReport(){
    const {b,x,z,base}=entryShot;
    if(b){
      const door=CITYGAME.doorState(),building=CB3.buildingAt(b.id);
      const style=BuildingDoors.doorSpec(b).style;
      console.log('[field] '+label+' '+b.id+' '+style+' lod='+(building?._farActive?2:building?.lod)+' '+JSON.stringify(door));
      if(entryShot.lodEye&&((view==='mid'&&building?.lod!==1)||(view==='far'&&!building?._farActive)||
        !building?.entryInstance?.visible))errors.push('entry LOD '+label);
      if(!building&&!CBAY.shellFor(b.id)?.length)errors.push('street shell '+label);
      if(['abrasion','hinge','vacant','grain','pivot','oblique'].includes(view)){
        const mark=R3.scene.getObjectByName('entry-contact');
        if(!mark||mark.visible===(view==='vacant'))errors.push('mark remained '+label);
      }
      if(view==='lost'&&(!door.broken||door.building!==b.id||door.k!==1))errors.push('lost opening '+label);
      if(view==='renew'&&(door.broken||door.building!==b.id||door.k||!door.visible||door.style!==style))errors.push('missing reset '+label);
      if(['near','open'].includes(view)&&(door.style!==style||!door.visible))errors.push('wrong live door '+label);
      if(['after','open'].includes(view)&&door.k<.98)errors.push('closed '+label);
      if(['before','shut','breach','settled'].includes(view)&&(door.k||door.broken))errors.push('unexpected open '+label);
      if((view==='breach'||view==='settled')&&door.preview!==b.id)errors.push('no damaged preview '+label);
      if(view==='half'&&!(door.k>.01&&door.k<.99))errors.push('no transition '+label);
      return;
    }
    const doors=[];
    R3.scene.traverse(o=>{if(o.name.startsWith('home-door-'))doors.push(o);});
    const leaf=doors.find(o=>o.position.x===x&&o.position.y===base&&o.position.z===z);
    const open=leaf?.children[2].position.x;
    console.log('[field] '+label+' '+doors.length+' door frames, visible='+leaf?.visible+' offset='+open);
    if(doors.length!==12||!leaf||leaf.visible===(view==='broken')||Math.abs(open-(.5+entryShot.want))>.001||leaf.children[2].visible===!!entryShot.want)
      errors.push('home door '+label);
  }
  function checkPrint(root){
    if(!root)throw Error('unmounted ad');
    let faces=0;
    root.traverse(o=>{
      const g=o.geometry?.parameters,im=o.material?.map?.image;
      if(!o.isMesh||o.geometry.type!=='PlaneGeometry'||!im?.width||!g?.height)return;
      const aspect=g.width*o.scale.x/(g.height*o.scale.y),printed=im.width/im.height;
      if(Math.abs(1-printed/aspect)>.006)throw Error('stretched ad '+[root.name,aspect,printed]);
      faces++;
    });
    if(!faces)throw Error('missing print '+root.name);
    console.log('[field] '+label+' checked '+faces+' ad faces');
  }
  let lakeSeat;
  function shoreShot(){
    const {x:cx,z:cz}=TIDE_SITE.wetlandSite;
    if(!lakeSeat){
      const near=PartIndex.query(cx,0,cz,160,4).filter(o=>o.shoreView);
      const dist=o=>Math.hypot(o.shoreView.x-cx,o.shoreView.z-cz);
      lakeSeat=near.sort((a,b)=>dist(a)-dist(b))[0];
    }
    const {x,z,dx,dz}=lakeSeat.shoreView;
    const at=(s,d,h)=>[x+dx*s-dz*d,h,z+dz*s+dx*d];
    CITYGAME.goto(x-dz*1.2,z+dx*1.2);
    const blocked=height=>CONTACT3.blocked(x*TILE,z*TILE,3,0,height);
    if(!blocked(1.42)||blocked(.26))throw Error('seat clearance');
    if(view==='broken'){
      if(!CITYDAMAGE.damage(lakeSeat,1000,false,true)||blocked(1.42))throw Error('bench break');
    }
    if(view==='leaves')look(at(2.93,1.21,2.16),at(-.53,-1.24,2.68),64);
    else if(view==='boards')look(at(1.51,1.51,.88),at(.54,0,.52),49);
    else if(view==='bank')look(at(8.73,11.4,3.13),at(0,-1,2.15),39);
    else if(view==='water')look(at(-1.2,4.4,.22),at(.3,3.2,.14),58);
    else if(view==='walk')look(at(6.7,2.3,1.6),at(0,0,1.51),55);
    else if(view==='far')look(at(12,27,10),at(0,0,1.6),47);
    else look(at(-1.33,2.08,1.12),at(0,0,.54),45);
  }
  function adShot(){
    if(['urban','factory','vertical','reverse'].includes(view)){
      const neon=['vertical','reverse'].includes(view),side=view==='reverse'?-1:1;
      const it=CP3.items.find(it=>neon?it.type==='neonSign':
        it.type==='billboard'&&(it.kind==='industrial')===(view==='factory'));
      if(!it)throw Error('no ad '+view);
      const {x,z,gy,rot}=it,h=gy+(neon?1.8:4.30),d=side*(neon?3.11:3.24);
      const u=Math.sin(rot||0),v=Math.cos(rot||0);
      CITYGAME.goto(x+u*2,z+v*2);
      look([x+u*d,h,z+v*d],[x,h,z],neon?51:55);
      return;
    }
    if(view==='shop'||view==='blade'){
      const b=observed=CITY3D.allBuildings.map(q=>CB3.buildingAt(q.id)).find(t=>{
        if(!t?.vsignSlot||!t.entranceEdge||t.raw.complex||!(t.front?.shop||t.isHotel)||t.front.dock||t.front.house)return false;
        CB3.rooftop(t.id);
        return !!t.bladeView||view==='shop';
      });
      if(!b)throw Error('missing street shop');
      const e=b.entranceEdge,{x,z,left,right}=b.front;
      const u=(left>=right?-1:1)*(Math.max(left,right)-.62);
      const point=(d,s,h)=>[x+e.nx*d+e.dx*s/e.len,h,z+e.nz*d+e.dz*s/e.len];
      if(view==='shop')look(point(5.6,.8,2.92),point(0,0,2.93),46);
      else {
        const {cx,cy,cz,tx,tz}=b.bladeView;
        look([cx+e.nx*.86-tx*Math.sign(u)*3.54,cy+.25,cz+e.nz*.86-tz*Math.sign(u)*3.54],[cx,cy,cz],49);
      }
      return;
    }
    if(view.startsWith('roof')){
      const b=observed=CB3.buildingAt('bld-downtown-043');
      CB3.rooftop(b.id);
      if(!b.hasBillboard)throw Error('missing roof ad');
      const t=b.tiers.at(-1),box=FacadeShape.polyBBox(t.poly),n=b.entranceEdge;
      const half=(Math.abs(n.nx)>.5?box.w:box.d)*.5-.72;
      const x=(box.x0+box.x1)*.5+n.nx*half,z=(box.z0+box.z1)*.5+n.nz*half;
      const d=view==='roofback'?-6.8:6.8;
      look([x+n.nx*d,t.y1+3.62,z+n.nz*d],[x,t.y1+2.81,z],46);
      return;
    }
    let root;
    if(view==='tea'){
      const ch=Chapter2Arcade;
      CITYGAME.goto(ch.TEA.x,ch.TEA.z);
      ch.startFromEastPlaza(null);ch.update(1/60);
      root=R3.scene.getObjectByName('story:ch2_tea_booth');
    }else{
      const ch=Chapter3CBD,p=TideBoard.site();
      TideStory.state.chapter=3;
      if(view==='ribbon'){
        CITYGAME.goto(p.watchX,p.watchZ+1);
        ch.update(1/60);
        root=R3.scene.getObjectByName('story:ch3_jumbotron_ceremony');
      }else{
        ch.update(1/60);
        if(!ch.ribbonDone)ch.use({kind:'ch3Ribbon'});
        const site=ch.SITES[view];
        if(!CITYGAME.enterBuilding(site.id,1))throw Error('no scene '+view);
        ch.update(1/60);
        root=R3.scene.getObjectByName('story:ch3_indoor_'+view);
      }
    }
    checkPrint(root);
    const {x,y,z}=root.position;
    if(view==='tea')return look([x-2.42,y+2.16,z+.32],[x+.65,y+2.34,z],43);
    look([x+.56,y+2.02,z+2.65],[x,y+(view==='ribbon'?2.12:1.9),z-1.53],44);
  }
  function boardShot(){
    const ch=Chapter910SailFinale;
    let root,d=4.19;
    if(view==='press'){
      TideStory.openPressNow();
      const p=PressConference.site();
      CITYGAME.goto(p.x,p.z+3.6);PressConference.update(.016);
      root=R3.scene.getObjectByName('story:press_conference');
      d=3.35;
    }else{
      Object.assign(TideStory.state,{chapter:10,ch3AdFlipped:true});
      ch.update(1/60);
      if(view==='armor'||view==='wreck'){
        CITYGAME.goto(1197,334);rat.inv=60;ch.update(1/60);
        root=R3.scene.getObjectByName('story:ch9_riot_tank');d=8.2;
        if(view==='wreck'){
          const hit=CX.blast(1197*TILE,327*TILE,0,{from:'car',R:2*TILE,base:root.position.y});
          if(!hit.tanks||!ch.tankWrecked||!root.getObjectByName('tank:wreck'))throw Error('story tank');
        }
      }else{
        if(!CITYGAME.enterBuilding(ch.sites[view].id,1))throw Error('missing '+view);
        ch.update(1/60);
        root=R3.scene.getObjectByName('story:ch9_indoor_'+view);
        if(view==='starbank'&&ch.tankWrecked){
          const p=ch.activeMarker();rat.x=p.x*TILE;rat.y=p.z*TILE;
          if(!ch.use(ch.offer())||!ch.tankDone)throw Error('broadcast wreck');
        }
      }
    }
    if(!root)throw Error('missing board '+view);
    checkPrint(root);
    const {x,y,z}=root.position;
    look([x+.64,y+2.37,z+d],[x,y+(view==='press'?1.38:1.87),z-.72],46);
  }
  function landlordShot(){
    const o=G.owners.find(n=>n.homeLandlord),x=HX(19),z=HY(15.5);
    const d=HomeDoors.levels[0].find(t=>t.x===x&&t.z===z);
    if(!o||!HomeDoors.supported(d))throw Error('missing landlord or doorway');
    Object.assign(rat,{inv:60,x:(x+.71)*TILE,y:(z-2.49)*TILE,vx:0,vy:0});
    Object.assign(o,{state:'patrol',floor:0,x:(x-.5)*TILE,y:(z-1.26)*TILE,ang:Math.PI/2,vx:0,vy:0});
    if(view==='parallel'){
      o.path=[{x:(x+.7)*TILE,y:o.y}];
      ownerWalkAlongPath(o,1/60,CFG.owner.patrolSpeed);
      if(d.target)throw Error('parallel walking opened a door');
    }else{
      o.path=NpcSafety.route(o,o.x,(z+1.49)*TILE);
      if(!o.path.length)throw Error('door route blocked');
      for(let j=0;j<(view==='opening'?7:205);j++){
        ownerWalkAlongPath(o,1/60,CFG.owner.patrolSpeed);
        HomeDoors.advance(1/60);
        if(o.y/TILE>=z+.86)break;
      }
      if(!d.target||view==='through'&&(o.y/TILE<z+.65||d.k!==1))
        throw Error('landlord blocked '+JSON.stringify([o.x/TILE-x,o.y/TILE-z,d.k,o.path]));
    }
    console.log('[field] '+label+' '+[o.x/TILE-x,o.y/TILE-z,d.k]);
    look([x+.22,1.26,z+3.09],[x-.17,1.22,z-.73],58);
  }
  function apronShot(){
    const hubs=CITY3D.stationIndex.hubs;
    const hub=hubs.get(view==='broken'?'docks':'tide');
    const a=view==='lobby'?3.11:view==='edge'?4.37:3.82;
    const b=view==='guide'?0:view==='side'?2.84:-.57;
    const xyz=(a,b,y)=>{const p=CITY3D.entryPoint(hub,a,b);return [p.x,y,p.z];};
    const [x,,z]=xyz(a,b,0);
    CITYGAME.goto(x-.5,z-.5);
    Object.assign(rat,{inv:60,x:x*TILE,y:z*TILE,vx:0,vy:0,ang:Math.atan2(-hub.facing.z,-hub.facing.x)});
    if(view==='edge'){
      let samples=0;
      for(const h of hubs.values())for(const u of [1.72,2.6,3.27,3.5,4.4])for(const v of [-1.1,0,.32,2.22,3.17]){
        const p=CITY3D.entryPoint(h,u,v),y=streetGround(p.x*TILE,p.z*TILE);
        if(!(y>=StationEntry.apronY(u,v)-.0001))throw Error('sunken paving '+[h.id,u,v,y]);
        samples++;
      }
      console.log('[field] platform samples '+samples);
    }
    if(view==='broken'){
      for(const col of hub._entryBearings)CITYDAMAGE.damage(col,10000,false,true);
      if(!hub._entryRuined||playerGround()>=StationEntry.street)throw Error('ghost paving '+playerGround());
      return look(xyz(8.14,-3.49,2.35),xyz(2.51,.28,.72),54);
    }
    if(view==='lobby'&&(!BAYRAIL.enter(hub)||!BAYRAIL.active()))throw Error('station control');
    if(Math.abs(playerGround()-StationEntry.apronY(a,b))>.001)throw Error('platform height '+playerGround());
    console.log('[field] '+label+' base='+playerGround()+' transit='+BAYRAIL.active());
    look(xyz(a+1.68,b-.64,.56),xyz(a-.31,b,.27),46);
  }
  function premiereShot(){
    const site=StoryRoutes.starlight;
    const tick=()=>{G.t+=1/60;StoryKit.update(1/60);};
    if(!G.inBuilding){
      if(!CITYGAME.enterBuilding(site.id,site.targetLevel??1))throw Error('cinema');
      tick();
    }
    const {plan}=CITYGAME.current();
    const {screenX:x,screenZ:z,projX,projZ,movieW,movieH}=StoryVenue.auditorium(plan);
    const y=CITYGAME.floorBaseY();
    const g=R3.scene.getObjectByName('story:ch2_indoor_cinema_hall');
    const screen=g?.children.find(o=>o.material?.map?.image?.width===1920);
    if(!screen||Math.abs(movieW/movieH-2.4)>.0001)throw Error('movie aspect');
    const screenTime={moon:1,banner:7,venues:13}[view];
    Object.assign(rat,{x:(projX+.11)*TILE,y:(projZ+1.46)*TILE,vx:0,vy:0,inv:50});
    if(screenTime)G.t=Math.ceil(G.t/18)*18+screenTime;
    if(view==='jump'){
      for(let j=0;j<9;j++){rat.jumpY=.41;tick();}
      if(!Chapter2Arcade.cinDone||!g.getObjectByName('cinema:popcorn').visible)throw Error('no premiere');
    }
    if(view==='ticker'){
      rat.jumpY=0;G.t+=5.16;
      if(!Chapter2Arcade.cinDone)throw Error('need jump');
    }
    tick();
    console.log('[field] '+label+' '+[movieW,movieH,projZ,z,Chapter2Arcade.cinDone]);
    if(view==='beam')return look([projX+2.36,y+1.98,projZ-1.15],[x,y+1.2,projZ+2.48],66);
    if(view==='jump')return look([x+.98,y+1.76,z-5.21],[x,y+1.33,z],48);
    return look([x,y+1.41,z-3.74],[x,y+1.38,z],53);
  }
  function missionShot(key,eye,aim){
    const mirror=Chapter45MirrorMetro,port=Chapter78PortCape;
    const step=()=>StoryKit.update(1/60);
    const go=site=>{
      if(!CITYGAME.enterBuilding(site.id,site.targetLevel??1))throw Error('missing '+site.id);
      step();
    };
    const at=(x,z)=>Object.assign(rat,{inv:60,x:x*TILE,y:z*TILE,vx:0,vy:0});
    const use=ch=>{const t=ch.offer();if(!t||!ch.use(t))throw Error('missing interaction '+key);step();};
    let ch;
    if(key==='projector'){
      ch=Chapter2Arcade;
      go(StoryRoutes.starlight);
    }else if(['art','starbank','gate'].includes(key)){
      ch=Chapter910SailFinale;
      Object.assign(TideStory.state,{chapter:10,ch3AdFlipped:true});step();
      go(ch.sites[key]);
    }else if(mirror.SITES[key]){
      ch=mirror;
      Object.assign(TideStory.state,{chapter:4,ch3AdFlipped:true});step();
      go(mirror.SITES[key]);
    }else{
      ch=port;
      Object.assign(TideStory.state,{chapter:7,revealed:true,ch3AdFlipped:true});step();
      if(port.port[key])go(port.port[key]);
      else{
        for(const site of [port.port.crab,port.port.cryo]){
          if(port.activeStage!==1)break;
          go(site);
          const t=port.activeMarker();
          if(t){at(t.x,t.z);use(port);}
          CITYGAME.leaveBuilding();step();
        }
        if(!port.wetlandDone){
          const {x,z}=port.wetlandSite;
          CITYGAME.goto(x,z);at(x,z+1.34);step();
          if(key!=='wetland')use(port);
        }
        if(key!=='wetland')go(port.cape[key]);
      }
    }
    const mesh=R3.scene.getObjectByName('story:exhibit:'+key);
    if(!mesh)throw Error('missing equipment '+key);
    mesh.updateWorldMatrix(true,false);
    const point=p=>mesh.localToWorld(new THREE.Vector3(...p)).toArray();
    const [x,y,z]=point([0,0,0]);
    at(x+.71,z+1.32);
    if(view==='action'||view==='shards'||view==='piece'){
      const target=mesh.parent;
      if(view==='shards'||view==='piece'){
        const obj=CITYPARTS.dynamicSolids().find(o=>o.group===target);
        if(!obj||!CITYDAMAGE.damage(obj,10000,false,true)||!obj.broken||target.visible)
          throw Error('equipment break '+key);
        return look([x+.546,y+2.326,z+1.9],[x,y+.35,z-.27],79);
      }
      const fx=target.children.find(o=>o.isGroup&&o.children.length>=12);
      G.t+=.07;
      use(ch);
      G.t+=.36;
      step();
      console.log('[field] '+label+' event '+[!!target.parent,fx?.visible,fx?.children.length,fx?.parent===R3.scene]);
      if(!fx?.visible||(!target.parent&&fx.parent!==R3.scene))throw Error('event left the room '+key);
      return look([x+.65,y+2.341,z+2.719],[x,y+1.406,z-.145],62);
    }
    if(view==='board'){
      checkPrint(mesh.parent);
      if(key==='museum')return look(point([1.29,1.95,2.74]),point([0,1.62,-.68]),53);
      const d=key==='wetland'?4.2:key==='concert'?3.43:3.85;
      look(point([.36,2.14,d]),point([0,key==='wetland'?1.27:1.62,-.48]),45);
    }else look(point(eye),point(aim),48);
    console.log('[field] scene '+key+' '+[x,y,z]+' '+ch.offer()?.kind);
    if(view==='used')use(ch);
  }
  function setbackShot(){
    for(const raw of CITY3D.allBuildings){
      const b=CB3.buildingAt(raw.id);
      if(!b||b.replaced||b.tiers.length<2||b.kind==='parking'||raw.complex||!raw.core)continue;
      const edge=b.tiers[0].y1,bb=FacadeShape.polyBBox(b.tiers[1].poly);
      const shafts={...raw.core};
      LANDING3.layout(shafts);
      const holes=verticalOpenings(shafts,true).map(([l,t,r,d])=>[
        Math.max(l,bb.x0+.32),Math.max(t,bb.z0+.32),Math.min(r,bb.x1-.32),Math.min(d,bb.z1-.32)
      ]).filter(([l,t,r,d])=>r-l>.6&&d-t>.95);
      if(!holes.length)continue;
      CITYGAME.goto(b.x0-1,b.cz);
      CB3.rooftop(b.id);
      const wall=b.shell.getObjectByName('cb3-wall:'+b.id);
      if(view==='edge'){
        const [l,t,r,d]=holes[0],x=(l+r)/2,z=(t+d)/2;
        const ray=new THREE.Raycaster(new THREE.Vector3(x,edge-.098,z),new THREE.Vector3(0,0,1),0,d-z+.3);
        const side=ray.intersectObject(wall,false)[0];
        if(!side||Math.abs(side.point.z-d)>.15)throw Error('missing shaft lining');
        console.log('[field] slab side '+b.id+' '+[x,edge-.098,side.point.z]);
        return look([x-.28,edge+.38,z-.29],[x+.02,edge-.12,d],64);
      }
      function sealed(x,z,y){
        const ray=new THREE.Raycaster(new THREE.Vector3(x,y+.21,z),new THREE.Vector3(0,-1,0),0,.24);
        return !!ray.intersectObject(wall,false).length;
      }
      for(const [l,t,r,d] of holes){
        if(sealed((l+r)/2,(t+d)/2,edge))throw Error('sealed setback shaft '+b.id);
      }
      if(!sealed(b.cx,b.cz,edge)||!sealed(b.cx,b.cz,b.height)||!sealed(b.x0+.52,b.cz,edge))throw Error('missing slab '+b.id);
      console.log('[field] setback '+b.id+' y='+edge+' holes='+holes.length);
      const [l,t,r,d]=holes[0],x=(l+r)/2,z=(t+d)/2;
      return look([x+.48,edge+1.67,d+1.29],[x,edge-.22,z],62);
    }
    throw Error('no shaft extending through setback');
  }
  function galleryShot(){
    const id='bld-downtown-019',b=CB3.buildingAt(id);
    if(!b?.raw.complex)throw Error('missing shopping gallery');
    const deck=2,level=({lower:1,high:3,tile:3,corner:1,split:1,caploss:1,loss:3,below:0,return:2,over:3,far:0})[view]??deck;
    if(!CITYGAME.enterBuilding(id,level))throw Error('cannot enter gallery');
    const {plan:p,built}=CITYGAME.current(),a=p.atrium;
    const x=Math.floor(b.cx)+.5,z=p.y0+a.y+a.h+1.5,y=deck*FloorPlans.FLOOR_H;
    rat.inv=60;
    if(['corner','split','loss','caploss'].includes(view)){
      if(view==='split'||view==='caploss'){
        const corner=CITYBREACH.bearingStatus(b.raw).zones.find(q=>q.id==='se');
        for(const key of corner.cells){
          const [u,v]=key.split(':')[1].split(',').map(Number);
          CITYBREACH.hit(b.raw,u,v,30,true,true,deck,true);
        }
        G.t+=1.8;
        CITYBREACH.update();
      }
      const removed=b.raw.floors.map((_,i)=>BuildingDamage.floor(id,i)?.removed||0);
      console.log('[field] '+label+' floors='+removed);
      if(view!=='corner'&&(!removed[deck]||!removed[deck+1]||removed[1]||CITYBREACH.ruined(id)))
        throw Error('missing partial gallery collapse');
      const u=b.cx+a.w/2,v=b.cz+a.h/2;
      if(view==='caploss'){
        const roof=built.group.userData.gallery.slabs[a.levels];
        if(!roof||!p.sectionCuts.some(c=>[...c.meshes||[]].some(m=>m.parent===roof)))
          throw Error('floating roof slab');
      }
      if(view==='loss')return look([u-2.9,y+4.91,v-1.82],[u+1.18,y+.35,v+1.03],64);
      return look([u-3.16,y-1.39,v-3.74],[u+.8,y+1.25,v+.81],68);
    }
    if(view.startsWith('sign')){
      const directory=built.group.getObjectByName('ci3:store-directory').geometry.attributes;
      for(let i=0;i<a.stores.length;i++){
        const n=i*4,pt=k=>new THREE.Vector3().fromBufferAttribute(directory.position,n+k);
        const ratio=pt(0).distanceTo(pt(1))/pt(0).distanceTo(pt(2));
        const paper=2*Math.abs(directory.uv.getX(n+1)-directory.uv.getX(n))/(directory.uv.getY(n+2)-directory.uv.getY(n));
        if(Math.abs(ratio-paper)>.001)throw Error('stretched directory '+i);
        console.log('[field] '+label+' sign '+i+' '+[ratio,paper]);
      }
      const s=a.stores[Number(view.slice(4))],u=p.x0+s.x+.5,v=p.y0+s.y+.5;
      return look([u+4.1*s.ix,y+1.75,v+4.1*s.iy],[u,y+2.18,v],42);
    }
    if(view==='tile'){
      const shared=built.group.getObjectByName('ci3:shell:floor').material;
      const gallery=built.group.userData.gallery;
      for(const part of gallery.levels)if(part&&part.getObjectByName(part.name+':floor').material!==shared)
        throw Error('unshared gallery floor');
      return look([x-1.52,y+4.24,z-4.75],[x,y+.21,z-.89],55);
    }
    const whole=view==='whole'||view==='over';
    if(!whole&&!BuildingDamage.missing(id,deck,x,z)){
      if(!CITYDAMAGE.addFloorBreach(id,deck,x,z,1.58,false,false))throw Error('missing gallery breach');
      CITYBREACH.update();
    }
    const f=BuildingDamage.floor(id,deck),slab=b.shell?.getObjectByName('cb3-wall:'+id);
    if(!whole){
      if(!f?.gap(x,z)||!f.viewCuts?.every(c=>c.meshes?.has(slab)))throw Error('intact facade slab');
      const gal=built.group.userData.gallery;
      for(const part of [gal.slabs[deck],gal.levels[deck]]){
        if(part&&!p.sectionCuts?.some(c=>[...c.meshes||[]].some(m=>m.parent===part)))
          throw Error('uncut balcony '+part.name);
      }
    }
    console.log('[field] '+label+' deck='+level+' gap='+f?.removed+' roomCuts='+p.sectionCuts?.length+' shellCuts='+f?.viewCuts?.length+' size='+[a.w,a.h,x,y,z]);
    if(view==='high'||view==='over')return look([x-1.52,y+4.24,z-4.75],[x,y+.21,z-.89],55);
    if(view==='lower')return look([x-1.03,y-2.1,z-1.98],[x,y,z],60);
    if(view==='below'||view==='far')return look([x+1.75,y-4.57,z-4.72],[x,y,z-1.32],52);
    if(view==='return')return look([x+1.46,y+.61,z+1.95],[x,y-.28,z-.2],67);
    look([x-1.62,y+2.41,z+2.46],[x,y-.14,z-.23],63);
  }
  function collapseShot(){
    const b=CB3.buildingAt('bld-downtown-019');
    const {cx:x,cz:z}=b;
    CITYGAME.goto(b.x0-4,z);
    rat.inv=60;
    const street=['strike','chain','finish'].includes(view);
    const group=CITY3D.allBuildings.filter(t=>CB3.buildingAt(t.id)&&!t.infill&&t.id.includes('downtown'))
      .sort((a,c)=>Math.hypot(a.x0-b.x0,a.y0-b.raw.y0)-Math.hypot(c.x0-b.x0,c.y0-b.raw.y0)).slice(0,street?5:3);
    if(view==='restore')CITYBREACH.reset();
    else if(view!=='intact'){
      for(const t of group){
        if(CITYBREACH.ruined(t.id))continue;
        for(const zone of CITYBREACH.bearingStatus(t).zones){
          const [level,cell]=zone.cells[0].split(':');
          const [u,v]=cell.split(',').map(Number);
          CITYBREACH.hit(t,u,v,30,true,true,Number(level),true);
        }
      }
      G.t+=.72;CITYDAMAGE.update(.05);
    }
    if(view==='strike')Tide.checkFallen=group;
    else for(const t of group)if(!!CITYBREACH.ruined(t.id)!==!['intact','restore'].includes(view))
      throw Error('wrong ruin state '+t.id);
    console.log('[field] '+label+' '+group.map(o=>o.id)+' '+JSON.stringify(CITYBREACH.stats()));
    observed=b;
    if(street)return look([b.x0-8.8,7.55,z+18],[x,view==='finish'?1.1:8,z],61);
    // 高于相邻楼顶，同一机位对比倾斜、落稳、复原。
    look([x-46,119,z+59],[x,3,z],36);
  }

  let birdView;
  function birdShot(subject){
    const gull=subject==='gull',pigeon=subject==='pigeon';
    let p;
    if(gull){
      if(DistrictPlay.activeEvent()?.id!=='seagull_raid'){
        // 用正常的活动净空和地块筛选，避免把餐桌硬塞进货柜。
        for(const [x,z] of [[950,360],[940,350],[960,210],[971,317],[948,419]]){
          CITYGAME.goto(x,z);
          p=DistrictPlay.debugSpawn('waterfront','seagull_raid');
          if(p)break;
        }
      }else p=DistrictPlay.activeEvent();
    }else p=DistrictPlay.props().find(o=>o.kind===(pigeon?'pigeons':'birdStation'));
    if(!p?.mesh)throw Error('missing '+subject);
    const x=p.x/TILE,z=p.y/TILE;
    CITYGAME.goto(x,z);
    Object.assign(rat,{x:p.x,y:p.y,inv:60,vx:0,vy:0});
    if(view==='lift'||view==='raid'||(view==='return'&&pigeon&&!p.flyUntil)){
      const hit=DistrictPlay.offer();
      if(hit?.ref!==p||!DistrictPlay.use(hit))throw Error('missing event '+subject+' '+hit?.ref?.kind);
    }
    if(view==='return'){
      const until=pigeon?p.flyUntil:p.activeUntil;
      if(!until)throw Error('takeoff required');
      G.t=until+.1;
    }
    if(view==='far')rat.x+=33*TILE;
    DistrictPlay.update(1/60);
    const bird=gull?p.mesh.gulls[0]:p.mesh.birds[0];
    console.log('[field] '+label+' '+[x,z]+' coarse='+!!p.mesh.coarse);
    birdView={bird,p,gull,pigeon};
  }
  function frameBird(){
    const {bird,p,gull,pigeon}=birdView;
    p.mesh.updateMatrixWorld(true);
    const {x,y,z}=p.mesh.position;
    if(view==='site'||view==='far'||view==='mid'){
      if(!gull&&!pigeon&&view!=='site'){
        const d=view==='far'?33:9;
        return look([x+d*.36,y+d*.74,z+d*.91],[x,y+.75,z],view==='far'?13:42);
      }
      const d=view==='far'?33:view==='mid'?9.5:3.62;
      return look([x+d*.41,y+d*.56,z+d],[x,y+(pigeon?.18:.91),z],view==='far'?12:45);
    }
    if(view==='lunch')return look([x+.85,y+1.58,z+1.28],[x,y+.83,z],43);
    const h=pigeon||gull?.156:.693;
    const d=pigeon?.61:gull?.89:1.89;
    const v=view==='lift'?1.52:1;
    const at=(a,b,c)=>bird.localToWorld(new THREE.Vector3(a,b,c)).toArray();
    if(pigeon&&view==='return'){
      const other=p.mesh.birds[5];
      const pos=other.getWorldPosition(new THREE.Vector3());
      return look([pos.x-.35,pos.y+.4,pos.z+.38],[pos.x,pos.y+.105,pos.z],53);
    }
    if(!gull&&!pigeon&&['rest','close'].includes(view))return look(at(-1.25,1.11,1.72),at(0,.706,.034),46);
    look(at(.78*d*v,h+.28*d,.69*d*v),at(0,h,.031),47);
    if(!frames&&!bird.visible)errors.push('invisible '+label);
  }
  let streetPet,passer,parkedCar;
  function streetMotion(subject){
    if(subject==='tumble'){
      if(!passer){
        CITYGAME.goto(1468,149);
        passer=spawnNPC('staff',1468,149,{seed:347});
        Object.assign(passer,{x:1468*TILE,y:149*TILE,ang:Math.PI/2,floor:0});
        G.npcs.push(passer);
      }
      if(view==='fallen')beginHumanSlip(passer,2.56,53,0);
      for(let i=0;i<({fallen:40,rise:88,up:45}[view]||0);i++){
        G.t+=1/60;
        if(passer.state==='slip'){
          passer.t+=1/60;tickSlip(passer,1/60,false,passer.x,passer.y);
        }
        ActorModels.tracked.npcs.get(passer)?.update(passer,1/60);
      }
      console.log('[field] '+label+' '+passer.state+' '+passer.getUp);
      const x=passer.x/TILE,z=passer.y/TILE;
      rat.x=(x-2)*TILE;rat.y=(z-1.2)*TILE;rat.inv=60;
      return look([x+2.24,1.24,z+.89],[x,view==='fallen'?.246:.84,z],57);
    }
    if(subject==='hunt'){
      if(!streetPet){
        CITYGAME.goto(1468,149);
        streetPet=makeCat('orange',1468,149,0);
        Object.assign(streetPet,{area:'field',homeZone:'street',cityHome:{x:1468,y:149},entries:[],
          safeX:streetPet.x,safeY:streetPet.y,roamR:6*TILE,patrol:[{x:1468,y:149}],hunt:true});
        G.cats.push(streetPet);
      }
      const c=streetPet;
      rat.x=1471*TILE;rat.y=(view==='bend'?151:149)*TILE;rat.inv=0;rat.hidden=0;
      if(view==='skid')Object.assign(c,{slideT:.74,slideVX:104,slideVY:42,stun:0});
      else Object.assign(c,{state:'chase',lost:0,alert:1});
      for(let i=0;i<(view==='rest'?0:view==='skid'?13:12);i++){
        G.t+=1/60;
        updateCat(c,1/60);
        if(!Number.isFinite(c.x+c.y)){
          Object.assign(c,{x:1468*TILE,y:149*TILE,vx:0,vy:0});
          throw Error('cat motion '+[i,c.state,c.def?.speed,c.def?.patrol,G.mess,c.safeX,c.safeY]);
        }
        ActorModels.tracked.cats.get(c)?.update(c,1/60);
      }
      const x=c.x/TILE,z=c.y/TILE,y=CITYGAME.groundYAt(c.x,c.y);
      console.log('[field] '+label+' '+[x,y,z,c.state,c.slideT,c.def.speed,G.mess,G.cats.includes(c)]);
      return look([x+.857,y+.477,z+1.037],[x,y+.242,z],49);
    }
    if(subject==='rounds'){
      CITYGAME.goto(HX(18),HY(12));rat.inv=60;
      Pranks.update(.016);
      const r=Pranks.robot();
      if(!r)throw Error('cleaner absent');
      let travel=0;
      for(let j=0;j<({first:154,corner:303,loop:1390}[view]||0);j++){
        const a=r.x,b=r.y;G.t+=1/60;Pranks.update(1/60);
        travel+=Math.hypot(a-r.x,b-r.y)/TILE;
      }
      const {x,y,z}=r.body.getWorldPosition(new THREE.Vector3());
      console.log('[field] '+label+' cleaned='+travel+' index='+r.index+' point='+[x,y,z]);
      if(travel<.51)throw Error('blocked route');
      look([x-.132,y+.923,z+.715],[x,y+.069,z],51);return;
    }
    if(!parkedCar){
      parkedCar=PartIndex.query(550,0,270,297,8).filter(o=>o.vehiclePose&&o.type==='parkedcar'&&!o.broken)
        .sort((a,b)=>Math.hypot(a.vehiclePose.x-550,a.vehiclePose.z-270)-Math.hypot(b.vehiclePose.x-550,b.vehiclePose.z-270))[0];
      if(!parkedCar)throw Error('parking lot car');
    }
    const {x,y,z,yaw}=parkedCar.vehiclePose;
    CITYGAME.goto(x+2,z+2);rat.inv=90;
    if((view==='ignition'||view==='chips')&&!CITYDAMAGE.damage(parkedCar,10000,false,true))throw Error('car damage');
    if(['scrap','detail','blast'].includes(view)){
      const w=CITYDAMAGE.parkedWrecks().find(o=>Math.hypot(o.x-x,o.z-z)<.3);
      if(!parkedCar.broken||!w)throw Error('no wreck');
      if(view==='blast'){
        CITYDAMAGE.heatCars({x,z,base:y,scope:w.scope},.35,true,4);
        for(let j=0;j<130&&!w.exploded;j++){
          G.t+=.025;
          CITYDAMAGE.update(.025);
        }
        if(!w.exploded)throw Error('delayed explosion missing');
      }
    }
    const d=view==='street'?12.1:view==='low'?4.71:5.59;
    console.log('[field] '+label+' lot='+[x,y,z,parkedCar.broken,CITYDAMAGE.parkedWrecks().length]);
    look([x+Math.sin(yaw+.146)*d,y+(view==='low'?1.45:3.67),z+Math.cos(yaw+.146)*d],[x,y+.631,z],55);
  }
  function homeGoods(subject){
    const gear=subject==='gear',snack=subject==='plate';
    const o=gear?G.items.find(q=>q.id===view&&!q.city):!snack&&(view==='atticChest'?MAP.attic:MAP.ground).objs.find(q=>q.kind===view);
    if(!o&&!snack)throw Error('missing '+label);
    const floor=gear?o.floor:view==='atticChest'?1:0;
    switchFloor(floor);
    const x=snack?HX(17):gear?o.x/TILE:o.x+o.w/2;
    const z=snack?HY(5):gear?o.y/TILE:o.y+o.h/2;
    Object.assign(rat,{x:(x+1.63)*TILE,y:(z+.844)*TILE,inv:60,vx:0,vy:0,ang:0});
    const base=floor?FLOOR1_Y:0;
    if(snack){
      const recipes={fruit:['banana','durian','chili','fish'],drink:['milk','soda','coffee','ice'],deli:['rainbow','cheese','glow','rice']};
      const top=ActorModels.itemLift.get(G.items.find(o=>o.id==='pot'&&!o.city));
      if(!(top>.91&&top<.96))throw Error('island worktop '+top);
      if(Tide.testFoods)for(const f of Tide.testFoods)ItemStore.take(f,G.foods);
      Tide.testFoods=[];
      for(const [i,type] of recipes[view].entries()){
        const prop=ItemStore.dropFood({type,x:(x-.654+i*.332)*TILE,y:(z-.285)*TILE,deckY:top,floor:0});
        prop.pop=1;prop.born=5;Tide.testFoods.push(prop);
      }
      const b=z-.285;
      console.log('[field] '+label+' island='+top);
      return look([x-.15,top+.624,b-.61],[x-.15,top+.068,b],54);
    }
    if(!gear){
      const [dx,h,d,y]=({fridge:[-.726,1.328,2.85,1.08],island:[.73,1.46,-2.03,.647],tub:[1.512,1.63,1.847,.43],
        sink:[-.383,1.267,1.272,.794],atticChest:[-.716,1.096,-1.38,.312],counter:[-.824,1.264,1.96,.897]})[view];
      return look([x+dx,h+base,z+d],[x,base+y,z],65);
    }
    if(view==='fan'&&(MAP[0].grid[o.ty]?.[o.tx]==='#'||ActorModels.itemLift.get(o)>.1))throw Error('fan placement');
    const [dx,h,d,y]=({box:[1.056,.704,.112,.275],
      can2:[.18,.336+(ActorModels.itemLift.get(o)??base)-base,.544,.084+(ActorModels.itemLift.get(o)??base)-base],toy:[.11,.24,.441,.071],can:[.142,.267,.512,.088],boots:[.4,.418,.649,.173],bucket:[-.37,.624,.784,.165],
      slipper:[.082,.325,.41,.06],yarn:[-.203,.253,.39,.109],fan:[-.981,.903,.783,.685],lamp2:[-.22,.455,.81,.275],
      clock:[-.437,.573,.740,.263],box2:[.69,.71,.99,.282],pfan:[-.362,1.433,2.85,1.435],bell:[-.18,2.119,.564,2.111],
      fan2:[-.971,1.33,1.337,2.269],pot:[.4,1.438,.602,1.07],remote:[.114,.857,.434,.61]})[view];
    look([x+dx,h+base,z+d],[x,base+y,z],58);
  }
  let express,sideDoor;
  function harborShot(subject){
    rat.inv=90;
    const {yard,plant,ports}=TIDE_SITE;
    if(subject==='vessel'){
      const m=TIDE_FERRY,p=ports[0];
      if(view==='dock'||!m.riding()){
        CITYGAME.goto(p.x,p.z);G.t=10;m.reset();m.tick(.033);
        Object.assign(rat,{x:p.x*TILE,y:p.z*TILE,vx:0,vy:4*TILE});
        if(view!=='dock')m.move(rat,.033);
      }
      const moment={console:.07,spume:6.07,surf:5.62,buoy:5.89,raft:6.02,rainfall:6.31,bridge:.05,wake:2.17,rim:4.1,ring:5.74,drift:6.27,helm:.03,heel:1.43,down:3.27,keel:3.86,founder:4.79,foam:6.17}[view];
      if(moment){
        const incident=TIDE_CAPSIZE,passenger=m.passenger();
        if(!passenger)throw Error('no passenger');
        const tick=dt=>{G.t+=dt;m.tick(dt);if(incident.active())WRECK3.update(dt);};
        if(!incident.active()){
          Object.assign(rat,{vx:0,vy:0});
          Object.assign(passenger,{u:m.deck.crate-1,v:0});
          G.t=34;tick(.02);m.interact();
          for(let j=0;j<122;j++)tick(1/60);
          if(!incident.away())throw Error('guard at door');
          Object.assign(passenger,{u:m.deck.wheel+.57,v:0});tick(.02);m.interact();
          if(!incident.active())throw Error('helm inactive');
        }
        const accident=incident.accident();
        for(let j=0;j<390&&accident.t<moment;j++)tick(1/60);
        const b=m.boat(),c=Math.cos(b.yaw),s=Math.sin(b.yaw);
        const at=(u,y,v)=>[b.x+c*u+s*v,y,b.z-s*u+c*v];
        console.log('[field] '+label+' time='+accident.t+' heel='+b.roll+' y='+b.y+' splash='+accident.splash+' fatal='+accident.fatal+' charged='+accident.charged);
        if(view==='foam'&&(!accident.charged||accident.splash!==10||b.y>-12))throw Error('incomplete sinking');
        if(['console','spume','surf','bridge','ring','drift','buoy','raft','rainfall'].includes(view)){
          Tide.followFerry=()=>{
            const vessel=m.boat();
            const p=(u,y,v)=>[vessel.x+c*u+s*v,y,vessel.z-s*u+c*v];
            if(view==='console')return look(p(-9.18,2.39,-.07),p(-10.82,1.96,0),66);
            if(view==='surf')return look(p(2.39,1.91,-5.46),p(1.1,.06,-2.73),59);
            if(view==='bridge')return look(p(-8.98,2.24,.43),p(-10.43,1.83,0),60);
            if(view==='rainfall')return look(p(-6.01,3.15,-8.7),p(-2,.02,-1),58);
            if(view==='raft'||view==='spume'){
              const d=1.57+(incident.accident().t-2.67-.47)*1.28,a=3.82+2.63;
              return look(p(d*Math.cos(a)+.22,1.51,d*Math.sin(a)-1.58),p(d*Math.cos(a),.11,d*Math.sin(a)),46);
            }
            if(view==='drift')return look(p(-4.3,5.06,-10.78),p(0,0,0),60);
            const radius=1.57+(incident.accident().t-2.67)*1.28;
            const a=3.82,u=radius*Math.cos(a),v=radius*Math.sin(a);
            look(p(u+.51,.94,v-1.36),p(u,.1,v),44);
          };
          return Tide.followFerry();
        }
        if(view==='rim')return look(at(-17.7,1.41,-11.5),at(-8.98,.91,-2.11),46);
        if(view==='helm')return look(at(-7.93,2.51,.6),at(-10.53,1.84,-.29),70);
        if(view==='keel')return look(at(-16.21,1.03,-10.86),at(-8.27,1.19,-2.48),43);
        if(view==='foam')return look(at(-4.72,5.94,-9.1),at(0,0,0),61);
        return look(at(-12.72,view==='founder'?8.72:5.47,-23),at(0,1.58,0),49);
      }
      const b=m.boat(),c=Math.cos(b.yaw),s=Math.sin(b.yaw);
      const pos=(u,y,v)=>[b.x+c*u+s*v,b.y+y,b.z-s*u+c*v];
      const views={
        dock:[[4.9,3.2,9.7],[0,1.23,4.35],58],
        join:[[.83,1.48,7.47],[0,1.13,3.33],64],
        cabin:[[-8.07,2.43,1.25],[-10.35,2.21,-.37],71],
        aisle:[[.79,2.32,.11],[5,2.02,-.087],69],
        upper:[[7.45,5.32,-.66],[-2.5,4.95,.13],58],
        outside:[[-27,2.6,-9],[-4,1.5,.7],52]};
      const [a,d,f]=views[view];
      console.log('[field] '+label+' boarding='+m.riding()+' gangway='+m.status().gangway);
      return look(pos(...a),pos(...d),f);
    }
    if(subject==='electric'){
      const [x,z]=view==='rotor'?plant.rotors[0]:view==='panel'?plant.console:plant.valves[0];
      CITYGAME.goto(x-1.3,z);
      return look(view==='back'?[x+2.23,1.49,z-.74]:[x-2.31,1.59,z+1.32],[x,1.21,z],64);
    }
    if(subject==='works'){
      CITYGAME.goto(yard.pedestrian.x,yard.pedestrian.z);
      SITE3.visible({x:yard.pedestrian.x,z:yard.pedestrian.z});
      const machines=SITE3.state().vehicles;
      const o=machines.find(o=>o.type===({mixer:'concreteMixer',tipper:'dumpTruck',roller:'roadRoller',
        pump:'pumpTruck',shovel:'excavator'}[view]||'wheelLoader'));
      console.log('[field] machinery '+machines.map(o=>o.type));
      if(!o)throw Error('no wheel loader');
      const x=o.x0,z=o.z0;
      CITYGAME.goto(x+2,z+1);
      const side=view==='rear'?-1:1;
      const d=4.76;
      if(view==='scoop'||view==='motor'){
        // o.group 只包含翻斗臂，不能当成车体原点。
        const at=(u,h,v)=>[x+v,h,z-u];
        if(view==='scoop'){
          const lift=(u,h,v)=>{
            const p=o.group.localToWorld(new THREE.Vector3(u,h,v));
            return [p.x,p.y,p.z];
          };
          const [bx,by,bz]=lift(0,-1,2.536);
          if(by<.42||by>2.12||bx<x+2||Math.abs(bz-z)>.01)throw Error('loader tool misaligned '+[bx,by,bz]);
          console.log('[field] bucket '+[x,z,bx,by,bz]);
          return look(lift(2.294,.447,4.99),lift(0,-.874,2.43),63);
        }
        return look(at(-2.81,1.94,-1.87),at(-.45,1.48,-1.48),63);
      }
      if(view!=='wide'&&view!=='rear')return look([x-d,3.47,z+d*.71],[x,1.34,z],76);
      if(view==='wide')return look([x+13,12,z+14],[x,2,z],57);
      return look([x+3.6*side,2.07,z+4.72*side],[x,1.236,z],53);
    }
    if(subject==='span'){
      const {x,z,y}=CITY3D.highways.flatMap(h=>h.piers||[]).find(p=>p.y>=4.8&&!CITY3D.isSea(p.x,p.z));
      CITYGAME.goto(x+3,z+1);
      if(view==='foot')return look([x+1.71,.41,z+2.6],[x,1,z],57);
      if(view==='deck')return look([x+3.15,y+5.86,z+2.83],[x-2,y+.287,z],66);
      return look([x+1.4,y-2.87,z+2.93],[x,y-.66,z],73);
    }
    if(subject==='railcar'){
      const trains=Tide.qaTrains;
      if(!express||view==='doors')express=trains.find(t=>!t.line.underground&&t.stop&&t.open&&t.cars[1].position.y>1)||
        trains.find(t=>!t.line.underground&&t.cars[1].position.y>1);
      const car=express.cars[1],p=car.position;
      const advance=()=>BAYRAIL.update(.12,{player:{x:p.x,z:p.z},paused:false});
      if(view==='doors')for(let i=0;i<580&&!express.open;i++)advance();
      if(view==='doors'||!sideDoor)sideDoor=Math.sign(car.door)||-1;
      if(view==='shut')for(let i=0;i<100&&Math.abs(car.door)>.01;i++)advance();
      if(view==='moving')for(let i=0;i<36;i++)advance();
      if(view==='line'){
        const x=p.x,z=p.z;
        for(let i=0;i<330&&Math.hypot(p.x-x,p.z-z)<118;i++)advance();
      }
      CITYGAME.goto(p.x,p.z);rat.inv=90;
      rat.x=p.x*TILE;rat.y=p.z*TILE;
      if(view==='sleepers')for(let i=0;i<9;i++)advance();
      const at=(x,y,z)=>new THREE.Vector3(x,y,z).applyEuler(new THREE.Euler(car.rotation.x,car.rotation.y,car.rotation.z,'YXZ')).add(p).toArray();
      console.log('[field] '+label+' train='+[express.line.id,express.stop?.id,car.door,express.speed,p.x,p.y,p.z]);
      if(view==='inside')return look(at(2.88,1.62,.18),at(-1.22,1.46,0),69);
      if(view==='gap')return look(at(.33,1.051,1.56*sideDoor),at(0,.64,.937*sideDoor),68);
      if(view==='line')return look(at(19.03,19.5,-29.2),at(0,1.3,0),61);
      if(view==='moving')return look(at(5.32,1.66,7.43),at(-.92,1.32,0),59);
      if(view==='sleepers')return look(at(7.98,.67,1.761),at(7,.088,.213),64);
      if(view==='joint')return look(at(3.78,1.44,2.66),at(3.88,1.26,.31),59);
      return look(at(.67,1.53,3.36*sideDoor),at(0,1.522,0),67);
    }
    const g=TIDE_T1.gates[0];
    const at=(u,y,v)=>{const [x,z]=TIDE_SITE.world(g.axis+u,v);return [x,y,z];};
    const views={
      airside:[[74,31,8],[0,5,69],61],
      apron:[[16,7,48],[0,5,66],64],
      inlet:[[5.94,2.23,62.98],[4.745,2.59,67.035],59],
      strut:[[-2.8,.475,61],[0,1.06,59],68],
      bridge:[[13,4.17,50],[g.x-g.axis,5.8,51],57],
      broken:[[16,7,48],[0,5,66],64],
      row:[[.07,4.59,75.95],[.37,4.24,81.15],68],
      cockpit:[[.31,4.44,62],[.07,4.24,58.96],73],
      entry:[[g.x-g.axis,6.11,47],[g.x-g.axis,6.08,54],71]};
    const [a,d,f]=views[view];
    if(['entry','row','cockpit'].includes(view)){
      if(!CITYGAME.enterBuilding(TIDE_SITE.terminal.id,1))throw Error('jetway');
      const s=TIDE_AIRPORT.state();
      s.pages=[0,1,2,3];s.decks[g.id]={open:true,k:1,when:-10};
      const local=([x,y,z])=>[TIDE_SITE.terminal.x0+g.axis+x,y,TIDE_SITE.terminal.y0+z];
      const [x,,z]=local(a);rat.x=x*TILE;rat.y=(z-.65)*TILE;
      return look(local(a),local(d),f);
    }else{
      const [x,,z]=at(11,0,61);
      CITYGAME.goto(x,z);
      if(view==='broken'){
        const [plane,other]=TIDE_JET.parked;
        CITYDAMAGE.damage(plane.owner,10000,false,true);
        if(!plane.owner.broken||other.owner.broken)throw Error('lost neighbour');
      }
    }
    look(at(...a),at(...d),f);
  }
  let kiosk;
  function marketShot(action){
    const kind=Object.keys(StreetStalls.definitions)[Number(view)];
    const ecology=TideStreetEcology;
    if(!kiosk||kiosk.kind!==kind||kiosk.gone||action==='fresh'){
      kiosk=null;
      CITYGAME.goto(178,165);
      G.t+=.51;ecology.update(1/60);
      // 搜索原生成器的实际落点，保留选址、朝向、平台与散件。
      const hash=CityMath.gridNoise;
      find:for(let gz=1;gz<CITY3D.ROWS/16;gz++)for(let gx=1;gx<CITY3D.COLS/16;gx++){
        const x=gx*16+Math.floor(hash(gx,gz)*12)+2,z=gz*16+Math.floor(hash(gx+19,gz-31)*12)+2;
        const region=StreetStalls.districts[CITY3D.districtAt(x,z)?.id];
        if(!region||region.pool[Math.floor(hash(gx*11,gz*17)*region.pool.length)]!==kind||
          hash(gx*3+7,gz*5-11)>(region.step<=16?.88:region.step<=18?.72:.52))continue;
        if(!['y','c','z','g'].includes(MAP[0].grid[z]?.[x]))continue;
        rat.x=x*TILE;rat.y=z*TILE;rat.inv=60;
        G.t+=.5;ecology.update(1/60);
        for(const o of ecology.activeVignettes().values()){
          if(o.kind!==kind||o.broken||o.disturbed)continue;
          const a=o.yaw;
          if(!CONTACT3.sight(o.x,o.y,(o.wx+Math.sin(a)*3.23)*TILE,(o.wz+Math.cos(a)*3.23)*TILE))continue;
          kiosk=o;break find;
        }
      }
      if(!kiosk)throw Error('no live stall '+kind);
      CITYGAME.goto(kiosk.wx+1,kiosk.wz);
    }
    const v=kiosk;
    const at=(u,h,w)=>[v.wx+u*Math.cos(v.yaw)+w*Math.sin(v.yaw),v.baseY+h,v.wz-u*Math.sin(v.yaw)+w*Math.cos(v.yaw)];
    const [x,,z]=at(-1.61,0,1.24);
    rat.x=x*TILE;rat.y=z*TILE;
    G.t+=.5;ecology.update(1/60);
    if(action==='spill'){
      const original=v.counter.geometry;
      if(!ecology.use({ref:v})||!v.disturbed||v.counter.geometry===original)throw Error('no spill '+kind);
      if(!v.platforms.length||v.counter.geometry.lods.length!==3)throw Error('lost platforms or LODs');
    }else if(action==='broken'){
      if(!CITYDAMAGE.damage(v.partRef,1000,false,true)||!v.broken||v.platforms.length||v.group.visible)throw Error('stand damage '+kind);
    }
    console.log('[field] '+label+' '+kind+' '+[v.wx,v.wz,v.disturbed,v.broken,v.platforms.length]);
    if(action==='food'&&kind==='cargo_bay')return look(at(-1.177,1.373,.924),at(-.78,.654,.04),48);
    if(action==='food'&&kind==='alley_clutter')return look(at(-.61,.83,1.524),at(-.09,.48,.26),51);
    if(action==='food')return look(at(.4,1.257,1.163),at(0,.862,0),57);
    look(at(.921,1.249,3.34),at(0,.935,0),51);
  }
  function heroShot(id){
    if(id!==rat.hero||ActorModels.ratGroup()?.userData.hero!==id){
      rat.hero=id;
      ActorModels.preparePlayer();
    }
    if(['toe','turn','across','end'].includes(view))return stairTrip();
    if(view==='door'){
      CITYGAME.goto(HX(19),HY(14));
      const previous=view;
      view='through';entryView('nest');view=previous;entryShot=null;
      const x=rat.x/TILE,z=rat.y/TILE;
      return look([x+.39,.29,z+.94],[x,.175,z],55);
    }
    if(view==='run'){
      CITYGAME.goto(1468,149);
      if(walker)walker.x-=TILE*8;
      G.evt=null;G.evtNext=9999;G.evtT=0;
      Object.assign(rat,{x:1468*TILE,y:149*TILE,inv:45,ang:0,vx:129,vy:0,jumpY:0,jumpVy:0,stamina:100});
    }
    if(view==='rise'&&!tryJump())throw Error('jump unavailable');
    for(let j=0;j<({rise:6,arc:8,fall:8,land:35,turning:3,stop:11}[view]||0);j++){
      if(view==='turning'||view==='stop')rat.ang=Math.min(2.8,rat.ang+.217);
      if(view==='stop')rat.vx=rat.vy=0;
      else{rat.vx=129*Math.cos(rat.ang);rat.vy=129*Math.sin(rat.ang);}
      rat.x+=rat.vx/60;rat.y+=rat.vy/60;
      updateJump(1/60);
    }
    const x=rat.x/TILE,z=rat.y/TILE,y=CITYGAME.groundYAt(rat.x,rat.y)+rat.jumpY;
    console.log('[field] '+label+' jump='+rat.jumpY+' at='+[x,y,z]);
    if(view==='arc'&&rat.jumpY<.23||view==='land'&&rat.jumpY>.07)throw Error('jump position');
    look([x+(view==='stop'?-.66:.34),y+.343,z+1.18],[x,y+.193,z],43);
  }
  let walker;
  function walkShot(){
    const x=1468,z=149;
    if(!walker){
      CITYGAME.goto(x,z);
      rat.inv=60;rat.x=(x-2.6)*TILE;
      walker=spawnNPC('commuter',x,z,{seed:83177});
      Object.assign(walker,{pet:true,floor:0,ang:Math.PI/2,x:x*TILE,y:z*TILE,vx:0,vy:0});
      G.npcs.push(walker);
    }
    const n=walker,s=n.look.scale||1;
    const m=({rest:0,left:.077,right:.329,heel:.526,portrait:0,coat:0}[view]||0);
    n.y=(z+m)*TILE;n.travel=m;n.stepWeight=m?1:0;
    n.stepPhase=4*m;n.vy=m?59:0;
    const a=x+.3*s,b=z+m-.62*s;
    if(view==='portrait')return look([x+.371,1.57*s,z+.672],[x,1.527*s,z+.01],45);
    if(view==='coat')return look([x-.77,1.15,z+2.33],[x,.92,z],56);
    if(view==='heel')return look([a+1.69,.69,b+.75],[a-.25,.665,b+.29],61);
    look([a+.77,.272,b+.338],[a,.206,b],43);
  }
  function rampShot(){
    const b=CB3.buildingAt('bld-downtown-019');
    CITYGAME.goto(b.x0-4,b.cz);
    rat.inv=60;
    if(CITYBREACH.isCollapsing(b.id))throw Error('select ramp after collapse-finish or in a fresh scene');
    if(!CITYBREACH.ruined(b.id))CITYBREACH.sweep(b.raw);
    const o=PartIndex.query(b.cx,0,b.cz,38,18).find(o=>o.site===b.id&&o.name==='ramp');
    if(!o)throw Error('no ramp');
    const {c,s}=o.solidShape;
    const at=(u,v,h)=>[o.x+u*c+v*s,rubbleHeight(o,v)+h,o.z-u*s+v*c];
    look(view==='top'?at(.22,.35,3.21):at(1.05,1.39,view==='edge'?.66:1.13),at(0,0,0),53);
  }
  let eb;
  function deliveryShot(){
    const x=TIDE_SITE.plant.gate[0],z=149.2;
    if(!eb||eb.crashed){
      CITYGAME.goto(x+2,z+1);
      eb=DeliveryTraffic.spawn({x:x*TILE,y:z*TILE,yaw:Math.PI/2,brand:'blue',speed:.32});
    }
    const point=(...p)=>eb.mesh.localToWorld(new THREE.Vector3(...p)).toArray();
    if(view==='spill'&&!DeliveryTraffic.use({ref:eb}))throw Error('rider fall');
    if(view==='hub')look(point(.71,.37,.75),point(0,.24,.64),50);
    else if(view==='box')look(point(.66,1.56,-1.51),point(0,1.09,-.54),49);
    else if(view==='spill')look(point(2.12,1.58,-2.61),point(0,.4,0),62);
    else look(point(2.41,1.17,1.42),point(0,.88,0),51);
  }
  Tide.inspect=(name,count,px,py,pz)=>{
    Tide.fieldFrames=count;
    try{
      const [subject,angle,sky]=name.split('-');
      if(subject==='oldrowcut'){
        routes.oldrow(angle,'camera');
        Tide.redraw=true;
        return;
      }
      if(name==='routebudget'){
        console.log('[field] '+label+' total peak='+peak+' frame='+frames);
        return;
      }
      if(name==='passageframe'){
        passageShot(px);Tide.redraw=true;return;
      }
      if(name==='sweepframe'){
        const {x,z}=entryShot;
        // 实际机位从室内一侧掠过门框内沿，再从另一侧回看门边收口。
        const a=(px-.5)*2.38;
        look([x+.925-1.06*Math.cos(a),.43+.31*px,z+1.06*Math.sin(a)],[x+1,.72,z],50);
        Tide.redraw=true;
        return;
      }
      if(name==='cycleField'){
        const h=py;
        return look([px-h*.046*Math.sin(count),h,pz+h*.046*Math.cos(count)],[px,0,pz],44);
      }
      if(name==='pieceEye'){
        cam.position.set(px,py,pz);return;
      }
      if(name==='pieceFocus'){
        return look(cam.position.toArray(),[px,py,pz],57);
      }
      if(name==='propPart'){
        const d=Math.max(.5,Math.min(1.36,count*1.31));
        return look([px+.37*d,py+.84*d,pz+.566*d],[px,py,pz],54);
      }
      if(name==='autoPart')return look([px+.81,py+1.84,pz+1.64],[px,py,pz],56);
      if(name==='wheelview')return look([px-.352,py+.807,pz-.732],[px,py,pz],49);
      if(name==='cyclepiece')return look([px+.28,py+1.04,pz+.54],[px,py,pz],54);
      if(name==='panelview'){
        return look([px+.67,py+.78,pz+.75],[px,py,pz],49);
      }
      if(name==='follow'){
        const s=storage.s;
        return look([px+.43,py+1.45,pz+.82*s],[px,py,pz],50);
      }
      if(TIDE_FERRY.riding()&&subject!=='vessel'&&subject!=='crossing')TIDE_FERRY.reset();
      if(G.inBuilding&&storage?.kind!==subject&&!['premiere','bags','cases','riding','stair','topwalk','topride','hamster','capybara'].includes(subject)){CITYGAME.leaveBuilding();storage=null;}
      if(G.inBuilding&&(angle==='toe'||name==='riding-call'||name==='topwalk-rise'||name==='topride-call'))CITYGAME.leaveBuilding();
      Tide.followFerry=null;birdView=null;observed=null;entryShot=null;label=name;view=angle;stage=null;frames=peak=0;reported=false;
      Tide.editorPreview=true;Tide.inspectionCamera=cam;Tide.redraw=true;
      VisualSettings.setHour((sky||view)==='night'?21.35:10.7);
      WX.set((sky||view)==='rain'?'rain':'clear',{instant:true});
      drive=report=post=null;
      Tide.fieldShot='';Tide.fieldDone=false;
      // The moving train and district event routes also have fixed-camera views.
      // Dispatch by view so a still does not start a multi-frame interaction.
      if(subject==='railcar'&&!['junction','crumple'].includes(view))harborShot(subject);
      else if(subject==='district'&&['mid','far','night','rain','damage','profile','blocks','bays'].includes(view))skyline();
      else if(routes[subject])routes[subject](view,subject,sky);
      else if(['files','locker','cabinet','wardrobe'].includes(subject))storageShot(subject);
      else if(subject==='premiere')premiereShot();
      else if(subject==='bags'||subject==='cases')pileShot();
      else if(['security','waiting','produce','packaged'].includes(subject))site(subject);
      else if(doorStyles[subject]||['nest','entry','rowdoor','mallgate'].includes(subject))entryView(subject);
      else if(['landing','cab','films','care','desk','workfloor','conference','casebag','valve'].includes(subject))suiteShot(subject);
      else if(['lantern','beacon','pad','spirecap','hotelcap','crown0','crown1','crown2','crown3'].includes(subject))crownShot(subject);
      else if(subject==='mishap'){
        const x=1468,z=149;
        CITYGAME.goto(x,z);
        Object.assign(rat,{x:x*TILE,y:z*TILE,inv:0,dashT:0,hidden:0});
        look([x-1.16,.62,z+1.32],[x,.21,z],46);
        if(view==='player'){
          CX.blast(rat.x+TILE,rat.y,0,{from:'car',source:{ratCrash:true},R:3*TILE,base:WorldManager.playerBase()});
          console.log('[field] ratCrash distance=1m radius=3m '+JSON.stringify({over:G.over,by:G.deathBy,lives:G.lives}));
          if(!G.over||G.deathBy!=='explosion'||G.lives!==0)throw Error('own explosion ignored');
        }
      }
      else if(subject==='shore')shoreShot();
      else if(subject==='ad')adShot();
      else if(subject==='bill')boardShot();
      else if(subject==='apron')apronShot();
      else if(subject==='landlord')landlordShot();
      else if(['pigeon','gull','egret'].includes(subject))birdShot(subject);
      else if(subject==='ramp')rampShot();
      else if(subject==='setback')setbackShot();
      else if(subject==='gallery')galleryShot();
      else if(subject==='collapse')collapseShot();
      else if(subject==='walkpet')walkShot();
      else if(['span','electric','works','vessel','jet'].includes(subject))harborShot(subject);
      else if(['gear','fixture','plate'].includes(subject))homeGoods(subject);
      else if(['tumble','hunt','rounds','auto'].includes(subject))streetMotion(subject);
      else if(subject==='market')marketShot(sky);
      else if(['rat','hamster','capybara'].includes(subject))heroShot(subject);
      else if(subject==='delivery')deliveryShot();
      else if(subject==='lot')parkedShot();
      else if(subject==='news')standShot();
      else if(subject==='lane')laneShot();
      else if(subject==='central'){
        const {x,z,heights}=newBayFrame;
        const h=heights[5]+1.39;
        CITYGAME.goto(x,z+24);
        if(view==='train')look([x+23,h,z+1.3],[x+15,h-.13,z+1.45],68);
        else if(view==='track')look([x-26,h,z-3.6],[x+6,h-.385,z-.54],64);
        else look([x-4,h,z+4.391],[x-1,h+.07,z+7.6],69);
      }
      else if(subject==='route'){
        CITYGAME.goto(619,244);passageShot(0);
      }
      else if(subject==='arcades'){
        const d=view==='front'?48:view==='far'?151:78;
        if(['detail','rain','night'].includes(view))
          look([newBayFrame.x+27.3,6.7,newBayFrame.z+28.7],[newBayFrame.x+20,5.14,newBayFrame.z+17.4],44);
        else look([newBayFrame.x+.56*d,6+.43*d,newBayFrame.z+.84*d],[newBayFrame.x,7,newBayFrame.z],view==='far'?38:51);
      }
      else if(subject==='roomglass')paneShot();
      else if(subject==='exposed')exposedOffice();
      else if(subject==='impact')impact();
      else if(subject==='fan')condenser();
      else if(subject==='bin')litter();
      else if(subject==='street')street();
      else if(subject==='linen')washing();
      else if(subject==='flower')planter();
      else if(subject==='terrace'||subject==='service')roofPlot(subject);
      else if(subject==='riding')liftTrip();
      else if(subject==='stair')stairTrip();
      else if(subject==='van')campaign();
      else if(subject==='booth')boothShot();
      else if(subject==='print')campaignPrint();
      else if(subject==='garden'||subject==='bike')garden();
      else if(subject==='rack')rackShot();
      else if(subject==='wall')oldWall();
      else if(subject==='house')residence();
      else if(subject==='bay'){
        const {x,z}=newBayTree;look([x+97,49,z+117],[x,5,z]);
      }else if(subject==='tank')battle();
      else if(['home','shop','flat','office'].includes(subject))housekeeping(subject);
      else showcase(subject);
    }catch(e){errors.push(label+' '+e.message+' '+e.stack);}
  };
  SceneSubmit.draw=(...args)=>{
    if(!label)return draw(...args);
    if(stage){
      draw(stage,cam);
      const night=view==='night',rain=view==='rain';
      Object.assign(Tide.lighting,{dir:[-.76,.48,.43],light:night?.12:rain?.87:1.95,
        day:night?0:1,night:night?1:0,cloud:rain?1:0,wet:rain?1:0,flash:0,room:rain?0:.68,
        ambient:night?[.2,.32,.47]:[.84,.73,.6],hemi:night?[.19,.32,.56]:[.86,.89,.97],
        lights:night?[[1,1.55,1,.97,.73,.45,1.35,3,0,0,0,0]]:[]});
    }else{
      if(label==='riding-track'||label==='riding-chase'){
        const g=CITYGAME.current().plan.lift;
        const base=CITYGAME.floorBaseY(),rig=CITYGAME.elevatorRig();
        if(Math.abs(rig.group.position.y-base)>.001)errors.push('lost car '+base);
        if(label==='riding-track')look([g.x-g.inner*.47,base+.72,g.rear+.23],[g.x+.19,base+.9,g.front],78);
        else{
          cam.position.copy(R3.camera.position);cam.quaternion.copy(R3.camera.quaternion);
          cam.updateMatrixWorld(true);
        }
        if(frames===0||frames===Tide.fieldFrames-1)console.log('[field] '+label+' '+base+' cam='+cam.position.y+' '+CITYGAME.liftState().phase);
      }
      if(drive)drive(Math.min(1,frames/Math.max(1,Tide.fieldFrames-2)));
      if(birdView)frameBird();
      Tide.followFerry?.();
      entryShot?.follow?.();
      if(entryShot?.lodEye)CB3.update(0,entryShot.lodEye,{player:entryShot.lodEye});
      if(observed||label.startsWith('house'))CB3.update(0,cam.position,{player:cam.position});
      draw(...args);
      post?.();
      if(label.startsWith('railcar-')&&frames===3){
        const car=express.cars[1],model=R3.scene.getObjectByName(car.name);
        const m=model?.matrixWorld.elements;
        console.log('[field] '+label+' model='+[model?.name,model?.visible,model?.parent?.visible,m?.[12],m?.[13],m?.[14]]+' player='+[rat.x/TILE,rat.y/TILE]);
        if(!model?.visible||!model.parent.visible)errors.push('missing carriage '+label);
      }
      if(label.startsWith('walkpet-')&&frames===3){
        const dogs=['pedDog','pedDogFront','pedDogHind'].map(k=>R3.scene.getObjectByName(k)?.count);
        console.log('[field] '+label+' instances '+dogs);
        if(!dogs[0]||dogs[1]!==dogs[0]*2||dogs[2]!==dogs[1])errors.push('dog missing '+dogs);
      }
      if(label.startsWith('van-')){
        const root=R3.scene.getObjectByName('story:ch2_propaganda_van');
        if(!root?.visible||!root.matrixWorld.elements.every(Number.isFinite))errors.push(label+' invalid vehicle pose');
        if(!frames)console.log('[field] '+label+' '+Chapter2Arcade.van.state+' '+JSON.stringify(root?.position));
      }
      if(label.startsWith('route-')){
        const shell=R3.scene.getObjectByName('新湾城 · 远景围护');
        const liner=R3.scene.getObjectByName('新湾城 · 隧道内衬');
        if(label==='route-zoom'){
          const dist=Math.hypot(cam.position.x-newBayFrame.x,cam.position.z-newBayFrame.z);
          if(!shell?.parent?.visible)errors.push('inactive mall '+dist);
          if(dist>183&&cam.fov<17&&shell.visible)errors.push('telephoto lost facade');
          if(dist>183&&cam.fov>47&&!shell.visible)errors.push('wide shell absent');
        }else if(!liner?.visible)errors.push('hidden liner '+label);
      }
      if(label==='arcades-far'){
        const group=R3.scene.getObjectByName('新湾城 · 远景围护');
        const names=Object.keys(Tide.triSample||{}).filter(k=>k.includes('远景围护'));
        if(!frames||frames===Tide.fieldFrames-1)
          console.log('[field] outline '+JSON.stringify([group?.visible,group?.parent?.visible,group?.parent?.parent?.visible,names]));
        if(frames===Tide.fieldFrames-1&&!names.length)errors.push('missing far mall');
      }
      if(label.startsWith('lot-')&&frames===Tide.fieldFrames-1){
        const mesh=lot.o;
        console.log('[field] '+label+' visible='+mesh.parent.visible+' instance bands='+mesh._lodBands?.map(b=>b.count));
      }
      if(label==='wall-front'&&!frames){
        const m=mark.tile.mesh;
        const hits=new THREE.Raycaster(cam.position,cam.getWorldDirection(new THREE.Vector3()),0,2).intersectObject(m);
        console.log('[field] scar host '+JSON.stringify([m.material.tideSurface?.kind,m.material.tidePortal?.cuts.size,
          hits[0]?.point,mark.meshes?.size,m.material._tideMats?.size,mark.tile.dead]));
      }
    }
    if(label==='wardrobe-before'&&frames===Tide.fieldFrames-1){
      const ray=new THREE.Raycaster(cam.position,cam.getWorldDirection(new THREE.Vector3()),0,3);
      const hits=ray.intersectObject(CITYGAME.current().built.group,true);
      const names=new Set(hits.map(h=>h.object.name+' '+h.distance.toFixed(2)));
      console.log('[field] wardrobe sight '+[...names].slice(0,8));
      let drawn=0,total=0;
      CITYGAME.current().built.group.traverse(m=>{
        if(!m.isInstancedMesh||!storage.o.fragments.some(f=>f.attr===m.instanceMatrix))return;
        total++;
        if(m._tideBatch?.some(b=>b?.last>=0))drawn++;
      });
      console.log('[field] wardrobe batches '+drawn+'/'+total);
      if(!drawn)errors.push('no wardrobe batches');
    }
    if(label==='house-pane'&&!frames)console.log('[field] sash '+block.lod+' '+block.shell.children.map(m=>m.name+':'+m.count).join(' '));
    const {triangles,calls}=R3.renderer.info.render;
    frames++;peak=Math.max(peak,triangles);
    if(frames>=Tide.fieldFrames&&!reported){
      reported=true;
      if(label.startsWith('collapse-')){
        const counts=CITYBREACH.stats();
        if(label==='collapse-strike'&&Tide.checkFallen.some(t=>!CITYBREACH.ruined(t.id)))
          errors.push('pending buildings did not fall');
        const near=CITY3D.allBuildings.map(q=>CB3.buildingAt(q.id)).filter(t=>t?.lod===0&&t.group.visible&&t.chunk.visible);
        console.log('[field] '+label+' end '+JSON.stringify(counts)+' near='+near.length+' shells='+near.reduce((n,t)=>n+t.shellTriangles,0));
        if(label==='collapse-finish'&&counts.collapsing)errors.push('collapse still in progress');
      }
      report?.();
      if(entryShot)entryReport();
      if(observed){
        const key=observed.id;
        if(label.startsWith('district-profile')&&!observed._farActive)errors.push('inactive skyline '+key);
        console.log('[field] '+label+' '+key+' lod='+(observed._farActive?2:observed.lod));
        if(label.startsWith('exposed')&&view!=='far'){
          const group=R3.scene.getObjectByName('wreck:room:'+key+':1');
          if(!group?.getObjectByName('ci3:own-furniture'))errors.push('missing dedicated furniture '+label);
          if(view==='tiers'){
            for(const level of [1,2]){
              const floor=BuildingDamage.floor(key,level);
              const room=R3.scene.getObjectByName('wreck:room:'+key+':'+level);
              console.log('[field] level '+level+' removed='+floor?.removed+' view='+!!room);
              if(!floor?.removed||!room?.getObjectByName('ci3:furniture-group'))errors.push('missing exposed floor '+level);
            }
          }
        }
      }
      if(/^tank-(sight|kick|rise|fall|level)$/.test(label)){
        const vehicle=R3.scene.getObjectByName('pursuit-tank');
        const gear=vehicle?.getObjectByName('tank:running-gear');
        const tube=vehicle?.getObjectByName('tank:barrel');
        if(!gear?.visible||!vehicle?.visible||gear.getObjectByName('tank:idlers')?.count!==4||
            !gear.getObjectByName('tank:rollers')||!gear.getObjectByName('tank:links')||
            gear.position.y||gear.rotation.x||gear.rotation.z||!tube||
            Math.abs(tube.position.z+.56*(tank.recoil||0)**2)>.002)
          errors.push('suspension displacement '+label+' '+tube?.position.z+' recoil '+tank.recoil);
        if(view==='sight'&&!vehicle?.getObjectByName('tank:laser')?.visible)errors.push('missing beam');
      }
      if(label==='tank-turn'&&!R3.scene.getObjectByName('pursuit-tank')?.visible)
        errors.push('active tank missing in turn');
      const family={};
      for(const [tag,[num,n]] of Object.entries(Tide.triSample||{})){
        const names=tag.replace(/^city20:outdoor\//,'').split('/');
        const group=names[0].split(':')[0].replace(/-?\d+,?\d*$/,'');
        const k=group+(tag.endsWith(':I')?':I':'');
        const p=family[k]??=[0,0];
        p[0]+=num;p[1]+=n;
      }
      note('groups',Object.entries(family).sort((a,b)=>b[1][0]-a[1][0]).slice(0,15));
      const top=Object.entries(Tide.triSample||{}).sort((a,b)=>b[1][0]-a[1][0]).slice(0,6);
      console.log('[budget] '+label+' '+calls+' '+triangles+' peak='+peak+' '+JSON.stringify(top));
    }
  };
  Tide.readback=()=>({count:frames,shot:Tide.fieldShot,done:Tide.fieldDone,errors:errors.splice(0)});
})();
