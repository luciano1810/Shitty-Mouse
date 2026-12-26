// One pass per location. Leave normal simulation, LOD and physical damage enabled.
// views coast-tree=161 coast-tide=86 coast-shore=86 coast-grove=5 coast-corner-night=187
// views coast-cargo=180 coast-gap=388
{
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const slide=(a,b)=>{
    const t=Math.max(0,Math.min(1,(frames-a)/(b-a)));
    return t*t*(3-2*t);
  };
  const fall=o=>Toppling.fallen.find(f=>f.source===o);
  function follow(o){
    const f=fall(o);
    return {type:o.type||o.kind,x:f?.x,z:f?.z,landed:!!f?.landed,dx:f?.dx,dz:f?.dz};
  }
  function avenue(){
    // Use the live, instanced old-town tree batch. Prefer an open stretch of
    // street in front and a clear perpendicular fall path, outside the laundry yard.
    const grid=MAP[0].grid;
    let best;
    for(const o of MAP[0].objs){
      if(o.kind!=='tree'||o.broken||!o.breakable)continue;
      const x=o.x+(o.w||1)/2,z=o.y+(o.h||1)/2;
      if(Math.hypot(x-195,z-344)<18)continue;
      for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const cell=(a,b)=>grid[Math.floor(z+nz*a-nx*b)]?.[Math.floor(x+nx*a+nz*b)];
        let score=0;
        for(let i=1;i<=19;i++){
          if(!SurfaceTiles.exposed.has(cell(i,0)))break;
          score+=i<=7?3:1;
          if(cell(i,0)==='=')score+=.5;
        }
        for(let i=-4;i<=6;i++)if(i&&SurfaceTiles.exposed.has(cell(0,i)))score+=1.8;
        if(!best||score>best.score)best={o,x,z,nx,nz,score};
      }
    }
    if(!best)throw Error('no live avenue trees');
    const {o,x,z,nx,nz}=best;
    const at=(forward,height,side=0)=>[x+nx*forward+nz*side,height,z+nz*forward-nx*side];
    const p=at(0,0,-3.2);
    CITYGAME.goto(p[0]-.5,p[2]-.5);rat.inv=90;
    function path(){
      const u=slide(5,65),v=slide(70,100);
      const d=6.22+58*(1-u)**2;
      const f=fall(o);
      const offset=f?[f.dx*2.06,.63,f.dz*2.06]:[0,2.51,0];
      look(at(d+.81*v,2.37+.425*(d-6.22)+1.16*v,.39),
        mix([x,2.51,z],[x+offset[0],offset[1],z+offset[2]],v),54);
    }
    path();
    drive=()=>{
      const stage=({5:'far',32:'mid',66:'near',99:'fall'})[frames];
      Tide.fieldShot=stage?label+'-'+stage:'';
      if(frames===72)CITYDAMAGE.damage(o,999,false,true);
      path();
    };
    report=()=>{
      note('avenue',{root:[x,z],direction:[nx,nz],...follow(o)});
      check(o.broken&&fall(o)?.landed,'tree did not land');
    };
  }
  function tide(){
    // Southwestern bay of the cat island, away from the ferry apron. Project the
    // surveyed point onto the same rounded outline used by the beach generator.
    const hub=TIDE_SITE.offshore;
    const rim=CITY3D.landforms.find(l=>l.id==='cat-island').points.slice(0,-2);
    let shore;
    for(let i=1;i<rim.length;i++){
      const [x,z]=rim[i-1],[u,v]=rim[i],a=u-x,b=v-z;
      const t=Math.max(0,Math.min(1,((1792-x)*a+(136-z)*b)/(a*a+b*b||1)));
      const p=x+a*t,q=z+b*t,d=Math.hypot(p-1792,q-136);
      if(!shore||d<shore.d)shore={x:p,z:q,d};
    }
    const {x,z}=shore,len=Math.hypot(x-hub.x,z-hub.z);
    const nx=(x-hub.x)/len,nz=(z-hub.z)/len;
    const at=(u,h,v)=>[x+nz*u+nx*v,h,z-nx*u+nz*v];
    const p=at(6.3,0,-6.4),eye=at(4.57,1.42,1.15),aim=at(-.2,.22,-1.17);
    CITYGAME.goto(p[0]-.5,p[2]-.5);rat.inv=90;
    look(eye,aim,56);
    if(view==='grove'){
      report=()=>{
        const m=R3.scene.getObjectByName('coast:pine');
        note('grove',{eye,aim,count:m?.count,levels:m?.geometry.lods.length});
        check(m?.visible&&m.count>0&&m.geometry.lods.length===3,'missing complete shoreline trees');
      };
      return;
    }
    drive=()=>{
      Tide.fieldShot=frames===8?label+'-dry':'';
      if(frames===11)WX.set('rain',{instant:true});
      look(eye,aim,56);
    };
    report=()=>note('tide',{waterline:[x,z],eye,aim,rainFrom:11});
  }
  function corner(){
    // CL3.debug returns rounded anchors. Resolve them to the actual stop
    // collider before applying damage. Choose a signal and stop on the same street.
    const signals=CP3.items.filter(o=>o.type==='trafficlight'&&o.family==='props'&&o.indexed&&!o.broken);
    let best;
    for(const b of CL3.debug().busStops){
      const stop=[...CONTACT3.nearOwners(b.x,-.1,b.z,.26,3)]
        .find(o=>o.family==='life'&&o.type==='busstop'&&!o.broken&&o.poleShape);
      if(!stop)continue;
      for(const light of signals){
        const dx=stop.x-light.x,dz=stop.z-light.z,d=Math.hypot(dx,dz);
        if(d<3.4)continue;
        const face=Math.abs(Math.cos(light.rot||0)*dx-Math.sin(light.rot||0)*dz)/d;
        const vertically=Math.abs((light.gy||0)-(stop.y||0));
        const score=d+9*(1-face)+vertically*5;
        if(!best||score<best.score)best={stop,light,score};
      }
    }
    if(!best)throw Error('no signal and bus stop pair');
    const {light,stop}=best;
    const point=(o,u,h,v)=>{
      const a=o.rot??o.yaw??0,c=Math.cos(a),s=Math.sin(a);
      return [o.x+c*u+s*v,(o.gy??o.y??0)+h,o.z-s*u+c*v];
    };
    const player=point(light,-2,0,1.3);
    CITYGAME.goto(player[0]-.5,player[2]-.5);rat.inv=90;
    function breakPost(o,sign){
      const a=o.rot??o.yaw??0,base=o.gy??o.y??0;
      CITYDAMAGE.damage(o,999,false,true,{x:o.x,z:o.z,y:base+.7,base,
        dx:sign*Math.cos(a),dz:-sign*Math.sin(a)});
    }
    function path(){
      const u=slide(9,59),v=slide(78,108),w=slide(120,153);
      const from=point(light,2.53+2*u,2.72+1.32*u,5.22+.75*u);
      const to=point(stop,-1.14,1.65+w,3.08+w);
      const eye=mix(from,to,v);
      eye[1]+=Math.sin(v*Math.PI)*2.7;
      look(eye,mix(point(light,1.44+.46*u,2.54-2.12*u,0),
        point(stop,-.03-w,1.48-1.28*w,0),v),53);
    }
    path();
    drive=()=>{
      const stage=({7:'signal',39:'tilt',77:'down',116:'stop'})[frames];
      Tide.fieldShot=stage?label+'-'+stage:'';
      if(frames===14)breakPost(light,1);
      if(frames===121)breakPost(stop,-1);
      path();
    };
    report=()=>{
      note('corner',{signal:follow(light),stop:follow(stop)});
      check(fall(light)?.landed&&fall(stop)?.landed,'unsettled signal or bus stop');
    };
  }
  function outstanding(mode){
    // Reuse the exact original location, physics and timing. Do not recapture
    // intact objects, repeat cut-range checks or collect intermediate snapshots.
    const cargo=mode==='cargo',before=cargo?new Set(CITYDAMAGE.parkedWrecks()):null;
    if(cargo)routes.dockyard('cargo');else routes.inletspan('rescue');
    const advance=drive;
    let wreck;
    drive=t=>{
      advance(t);
      Tide.fieldShot='';
      if(cargo&&frames===10)wreck=CITYDAMAGE.parkedWrecks().find(w=>!before.has(w)&&w.kind==='container');
    };
    report=()=>{
      if(cargo){
        const key=wreck?.batch?.key;
        note('container',{key,at:[wreck?.x,wreck?.z],model:wreck?.model?.worksKey});
        check(!!key?.startsWith('yard-container-')&&key===wreck.model.worksKey,'container is using a road vehicle');
      }else{
        const b=CITY3D.bridges.find(o=>o.type==='stayed');
        const hanging=WorldManager.streetActors().npcs.filter(n=>!n.vehicleSeat&&!n.floor&&!n.rail&&!n.deck&&
          !n.launched&&n.deckY==null&&CITY3D.bridgeAt(n.x/TILE,n.y/TILE)===b&&RoadDamage.sea(n.x/TILE,n.y/TILE));
        note('bridge',{hanging:hanging.map(n=>[n.x/TILE,n.y/TILE]),lowerGap:RoadDamage.lowerGaps});
        check(RoadDamage.lowerGaps&&!hanging.length,'grounded walkers on open water');
      }
    };
  }
  routes.coast=view=>{
    if(view==='tree')avenue();
    else if(view==='tide'||view==='shore'||view==='grove')tide();
    else if(view==='corner')corner();
    else outstanding(view);
  };
}
