// Real world routes. Every owner comes from a live batch, including the broken cases.
// views yardwall-fan0 yardwall-fan0-cut=105 yardwall-fan1 yardwall-fan1-cut=105 yardwall-fan2 yardwall-fan2-cut=105 yardwall-fan3 yardwall-fan3-cut=105 yardwall-rack0 yardwall-rack0-cut=105 yardwall-rack1 yardwall-rack1-cut=105 yardwall-rack2 yardwall-rack2-cut=105 yardwall-rack3 yardwall-rack3-cut=105 yardwall-pipe0 yardwall-pipe0-cut=105 yardwall-pipe1 yardwall-pipe1-cut=105 yardwall-rail0 yardwall-rail0-cut=105 yardwall-rail1 yardwall-rail1-cut=105 yardwall-rail1-return yardwall-rail2 yardwall-rail2-cut=105 yardwall-rail3 yardwall-rail3-cut=105
// views yardwall-fan0-side yardwall-fan0-night yardwall-fan0-rain yardwall-rack0-side yardwall-rack0-night yardwall-rack0-rain
// views yardwall-fan0-mid yardwall-fan0-far yardwall-rack0-mid yardwall-rack0-far
{
  let backlot;
  function mapFittings(){
    const g=R3.scene.getObjectByName('facade');
    const {meshes,ranges}=g.userData;
    const parts={fan:[],pipe:[],rail:[],rack:[]};
    const devices=[['fan',AtelierModels.model('condenser').geometry],['pipe',AtelierModels.model('spout').geometry]];
    function pick(kind,t,x,z){
      const dx=x-t.x-.5,dz=z-t.y-.5,axis=Math.abs(dx)>Math.abs(dz);
      const nx=axis?Math.sign(dx):0,nz=axis?0:Math.sign(dz),j=axis?(dx>0?2:3):(dz>0?0:1);
      const gap=Array.from({length:6},(_,i)=>MAP[0].grid[t.y+nz*(i+1)]?.[t.x+nx*(i+1)]).filter(ch=>SurfaceTiles.exposed.has(ch)).length;
      const weight=gap+(t.fragments?.length===1?1:0);
      (parts[kind][j]??=[]).push({t,nx,nz,weight});
    }
    for(const [key,items] of ranges){
      const t=key.ov?key.tile:key;
      if(!t||t.dead||MAP[0].grid[t.y]?.[t.x]!=='#'||CITY3D.buildingAt(t.x,t.y))continue;
      if(!key.ov)for(const a of t.fragments||[]){
        const kind=devices.find(q=>q[1]===a.geometry)?.[0];
        if(kind)pick(kind,t,a.attr.array[a.first+12],a.attr.array[a.first+14]);
      }
      const f=items.find(q=>q.fin==='cloth'&&q.count===72);
      if(f){
        const a=meshes.cloth.geometry.attributes.position;
        pick(key.ov?'rail':'rack',t,a.getX(f.start+4),a.getZ(f.start+4));
      }
    }
    note('available',Object.fromEntries(Object.entries(parts).map(([k,list])=>[k,list.map(p=>p.length)])));
    const used=new Set(),picks={};
    for(const [kind,list] of Object.entries(parts))for(const [i,set] of list.entries()){
      const p=set?.sort((a,b)=>b.weight-a.weight).find(v=>!used.has(v.t));
      if(p){used.add(p.t);picks[kind+i]=p;}
    }
    return {picks,ranges,meshes};
  }
  routes.yardwall=(a,k,sky)=>{
    backlot??=mapFittings();
    const {picks,ranges,meshes}=backlot,p=picks[a];
    if(!p)throw Error('no outdoor attachment '+a);
    const {t,nx,nz}=p,x=t.x+.5+nx*.5,z=t.y+.5+nz*.5;
    const stand=a==='rail1'?4.87:2;
    CITYGAME.goto(t.x+nx*stand,t.y+nz*stand);rat.inv=90;
    const fan=a.startsWith('fan'),pipe=a.startsWith('pipe'),rack=a.startsWith('rack');
    const pos=(u,y,v)=>[x+nz*u+nx*v,y,z-nx*u+nz*v];
    const aim=pos(fan?-.024:pipe?-.38:0,fan?1.659:pipe?1.26:2.021,fan?.1:pipe?.04:.301);
    if(sky==='side')look(pos(1.07,fan?1.595:2.22,.42),aim,43);
    else if(sky==='mid'||sky==='far'){
      const d=sky==='mid'?3.65:9.61;look(pos(.2*d,1.39,d),aim,36);
    }else look(pos(fan?.58:-.427,fan?1.555:1.96,fan?1.35:pipe?2.85:rack?1.308:1.51),aim,fan?46:pipe?54:45);
    const cut=sky==='cut';
    if(cut)damageWall(t.x,t.y,8,false,true);
    report=()=>{
      const batches=[...ranges].filter(([q])=>q===t||q.tile===t).flatMap(([q,list])=>list);
      const active=batches.filter(q=>meshes[q.fin].geometry.attributes.position.getY(q.start)>-100).length;
      const mounts=(t.fragments||[]).filter(q=>q.attr.array[q.first+15]>.5).length;
      note('attachment',{tile:[t.x,t.y],normal:[nx,nz],active,total:batches.length,mounts,cut:!!t.dead});
      check(cut?t.dead&&!active&&!mounts:!t.dead&&active>0&&(!(fan||pipe)||mounts>0),'wall attribution');
    };
  };
}

// views washcourt-full washcourt-strip=68 washcourt-pole=152 washcourt-grille washcourt-lost=121
// views microbasin-pipe microbasin-spray=41 microbasin-rim=12 microbasin-cap microbasin-edge
{
  let rig,unit,basin;
  const middle=(b,k)=>(b[k+'0']+b[k+'1'])/2;
  const size=(b,k)=>b[k+'1']-b[k+'0'];
  function washcourt(){
    const set=PartIndex.query(195,0,344,11,4).filter(o=>o.family==='park'&&o.type==='fixture');
    const first=set.filter(({box:b,beforeBreak})=>beforeBreak&&b.y0>2.2&&b.y1<2.41&&
      Math.max(size(b,'x'),size(b,'z'))>1.9).sort((a,b)=>a.box.z0-b.box.z0)[0].box;
    const along=size(first,'x')>1.9?'x':'z',side=along==='x'?'z':'x';
    const lines=set.filter(({box:b,beforeBreak})=>beforeBreak&&b.y0>2.16&&
      Math.abs(middle(b,along)-middle(first,along))<.05&&Math.abs(middle(b,side)-middle(first,side))<1.05);
    const b=lines.sort((a,b)=>b.box.y1-a.box.y1)[1].box;
    const x=middle(b,'x'),z=middle(b,'z');
    const local=PartIndex.query(x,0,z,size(b,along)/2+1,4).filter(o=>o.family==='park'&&o.type==='fixture'&&
      Math.abs(middle(o.box,side)-middle(b,side))<.57&&
      Math.abs(middle(o.box,along)-middle(b,along))<size(b,along)/2+.1);
    const poles=local.filter(o=>o.beforeBreak&&o.box.y1>2.46);
    const clothing=local.filter(o=>o.box.y0>1.45&&o.box.y0<1.89&&o.box.y1>2.17);
    return {lines,poles,clothing,x,z,along,side,len:size(b,along)};
  }
  routes.washcourt=a=>{
    if(a==='grille'||a==='lost'){
      if(!unit){
        const set=PartIndex.query(201,0,344,16,1).filter(o=>o.family==='park'&&o.type==='fixture');
        const shell=set.find(o=>o.fragments.some(f=>f.geometry===AtelierModels.model('condenser').geometry));
        const b=shell.box,x=middle(b,'x'),z=middle(b,'z');
        const foot=set.find(o=>o.beforeBreak&&o.box.y1<.15&&Math.abs(middle(o.box,'x')-x)<.01&&Math.abs(middle(o.box,'z')-z)<.01);
        const m=shell.fragments.find(f=>f.attr.itemSize===16);
        unit={x,z,shell,foot,nx:Math.round(m.attr.array[m.first+8]),nz:Math.round(m.attr.array[m.first+10])};
      }
      const {x,z,nx,nz,shell,foot}=unit;
      CITYGAME.goto(x+nx*2,z+nz*2);
      look([x+nx*1.18+nz*.64,.41,z+nz*1.18-nx*.64],[x,.363,z],44);
      if(a==='lost')CITYDAMAGE.damage(foot,1000,false,true);
      report=()=>{
        note('foot',{x,z,nx,nz,foot:foot?.broken,body:shell.broken});
        check(foot&&shell.broken===foot.broken&&shell.broken===(a==='lost'),'footing retained');
      };
      return;
    }
    const {x,z,len,along,poles,lines,clothing}=rig??=washcourt();
    CITYGAME.goto(x,z+2.1);rat.inv=90;
    const d=Math.max(4,len*.629);
    const pos=(u,h,v)=>along==='x'?[x+u,h,z+v]:[x+v,h,z+u];
    look(pos(-.24*d,4.84,-d),[x,1.51,z],52);
    if(a==='strip'||a==='pole')CITYDAMAGE.damage(a==='strip'?lines[0]:poles[0],1000,false,true);
    report=()=>{
      const remain=set=>set.filter(o=>!o.broken).length;
      note('washing',{x,z,along,lines:remain(lines),poles:remain(poles),clothing:remain(clothing),total:clothing.length});
      check(remain(poles)===(a==='pole'?1:2)&&remain(lines)===({full:3,strip:2,pole:0})[a]&&
        clothing.length>=6&&remain(clothing)*3===clothing.length*remain(lines),'floating washing');
    };
  };
  routes.microbasin=a=>{
    if(!basin){
      Encounters.reset();
      DistrictPlay.update(1/60);
      basin=DistrictPlay.props().filter(p=>p.kind==='lakeFountain').sort((a,b)=>a.mesh.jets.scale.x-b.mesh.jets.scale.x)[0];
    }
    const p=basin,x=p.x/TILE,z=p.y/TILE;
    if(a==='pipe')CITYGAME.goto(x-.5,z+1);
    if(a==='spray'){
      rat.x=(x+.5)*TILE;rat.y=(z+1.2)*TILE;rat.inv=100;
      const offer=DistrictPlay.offer();
      if(offer?.ref===p)DistrictPlay.use(offer);
    }
    if(a==='cap'||a==='edge'){
      if(a==='cap')CITYGAME.goto(x-.5,z+1);
      else {
        const full=DistrictPlay.props().find(o=>o.kind==='lakeFountain'&&o.mesh.jets.scale.x===1);
        const u=full.x/TILE,w=full.y/TILE;
        CITYGAME.goto(u,w+2);
        return look([u+1.69,.768,w+1.55],[u+.69,.476,w+.97],40);
      }
      return look([x+.79,1.286,z+1.45],[x,.51,z+.255],45);
    }
    const side=a==='rim';
    look(a==='pipe'?[x+1.02,.995,z+1.859]:side?[x+.38,2.67,z+1.227]:[x+2.95,2.66,z+4.55],
      [x,a==='pipe'?.724:side?.51:1.79,z+(a==='pipe'?.359:0)],a==='pipe'?46:side?38:52);
    report=()=>{
      const jets=p.mesh.jets;
      note('mini',{x,z,scale:jets.scale.x,visible:jets.visible,base:p.baseY,rot:jets.rotation.y});
      check(jets.scale.x<.6&&(a==='pipe'||jets.visible),'tiny fountain');
    };
  };
}

// views gardenvalve-bed=42 gardenvalve-bedleaf gardenvalve-plot gardenvalve-top gardenvalve-rotor=46 gardenvalve-leaf gardenvalve-night gardenvalve-rain gardenvalve-mid gardenvalve-far gardenvalve-hit=81
// views inletbank-still=64
// views inletbank-seat inletbank-rise=52 inletbank-plan inletbank-side inletbank-tip=44 inletbank-open
{
  let angler,sprinkler;
  function activeProp(kind){
    DistrictPlay.update(1/60);
    return DistrictPlay.props().find(p=>p.kind===kind);
  }
  function aimProp(p){
    const x=p.x/TILE,z=p.y/TILE;
    for(const d of [1.41,1.22,.92])for(let j=0;j<8;j++){
      const a=j*Math.PI/4,rx=x+Math.sin(a)*d,rz=z+Math.cos(a)*d;
      if(isBlockedAt(rx*TILE,rz*TILE,9))continue;
      Object.assign(rat,{x:rx*TILE,y:rz*TILE,vx:0,vy:0,inv:90});
      const hit=DistrictPlay.offer();
      if(hit?.ref===p)return DistrictPlay.use(hit);
    }
    return false;
  }
  routes.inletbank=a=>{
    const seat=a==='seat'||a==='rise'||a==='still';if(a==='rise')a='tip';
    const p=angler??=activeProp('anglerBucket');
    const x=p.x/TILE,z=p.y/TILE;
    if(a!=='tip')CITYGAME.goto(x+.5,z+1);
    if(a==='plan'){
      const grid=Array.from({length:15},(_,j)=>Array.from({length:15},(_,i)=>{
        const x=1280+i,z=141+j;
        return CITY3D.isSea(x,z)?'W':isBlockedAt(x*TILE,z*TILE,10)?'X':MAP[0].grid[z][x];
      }).join(''));
      note('bank',{grid,props:PartIndex.query(x,0,z,6,2.3).filter(o=>/tree|lamp|bench|bin|rail|fence/.test(o.type)).map(o=>[o.type,middleSite(o.box,'x'),middleSite(o.box,'z')])});
      return look([x+.02,14.82,z+1.78],[x,0,z],57);
    }
    function middleSite(b,k){return +((b[k+'0']+b[k+'1'])/2).toFixed(2);}
    const aim=()=>look(seat?[x-.749,1.04,z-2.57]:a==='open'?[x-2.88,1.76,z+2.53]:[x-2.13,1.39,z-1.35],seat?[x+.206,.698,z+.05]:[x+.35,.425,z-.65],50);
    aim();let triggered;
    drive=()=>{
      if(a==='tip'&&frames===9)triggered=aimProp(p);
    };
    report=()=>{
      const b=p.mesh.bucket,w=b.getWorldPosition(new THREE.Vector3());
      const n=p.npcs[0],anchor=n.eventNpc?.seatAnchor;
      note('bucket',{x,z,triggered,angle:b.rotation.z,at:w.toArray(),occupant:[n.x/TILE,n.y/TILE,n.seatMix],support:anchor?.y,base:p.baseY});
      if(a==='tip')check(triggered&&b.rotation.z<-1.4,'bucket did not tip');
    };
  };
  routes.gardenvalve=a=>{
    a=({bed:'rotor',bedleaf:'leaf',plot:'far'})[a]||a;
    const p=sprinkler??=activeProp('sprinkler'),x=p.x/TILE,z=p.y/TILE;
    const positions={top:[.31,3.91,1.14],rotor:[1.641,1.74,2.051],leaf:[1.108,.619,1.323],mid:[3.97,2.97,5.3],far:[-4.7,20.9,-9.3]};
    const [dx,h,dz]=positions[a]||[1.57,1.234,1.577];
    CITYGAME.goto(x+.6,z+1.3);rat.inv=90;
    look([x+dx,h,z+dz],[x+(a==='leaf'?.732:0),a==='leaf'?.33:.53,z+(a==='leaf'?.391:0)],a==='leaf'?40:54);
    let trigger;
    drive=()=>{
      Tide.fieldShot=a==='rotor'&&frames===7?label+'-rest':'';
      if(a==='rotor'&&frames===11)trigger=aimProp(p);
      if(a==='hit'&&frames===2)CITYDAMAGE.damage(p.part,1000,false,true);
    };
    report=()=>{
      const sites=PlotSurface.sprinklerSites(CITY3D);
      const stations=DistrictPlay.props().filter(q=>q.kind==='sprinkler');
      const posts=stations.map(o=>PartIndex.query(o.x/TILE,1.25,o.y/TILE,.05,.31)
        .filter(f=>f.family==='park'&&f.type==='fixture').length);
      note('irrigation',{x,z,stations:stations.length,posts,spraying:p.mesh.sprays.visible,trigger,broken:p.part?.broken});
      check(sites.length===stations.length&&posts.every(v=>v===0),'scarecrow overlap');
      if(a==='rotor')check(trigger&&p.mesh.sprays.visible,'missing spray');
      if(a==='hit')check(p.part.broken,'fixture not broken');
    };
  };
}

// views paving-cross=212 paving-center-rain=217 paving-curb=230 paving-crust-night paving-pavement
// views paving-bars=76 paving-lane-rain=78 paving-edge=84 paving-wrap paving-dusk-night
// views inletspan-rescue=388 inletspan-rim inletspan-panorama
// views inletspan-arc-rain inletspan-clear=383 inletspan-jaw inletspan-field
// views inletspan-pile inletspan-arch-rain inletspan-strait-night inletspan-under inletspan-side=155 inletspan-web inletspan-wide
// views flyseat-cap flyseat-settle=278 flyseat-span
// views flyseat-shoe flyseat-break=126 flyseat-fall
{
  let choices;
  function paintedSites(){
    const sites={};
    CR3.visitTops((g,surface,start,end)=>{
      if(surface!=='mark'||sites.bars&&sites.edge&&sites.lane)return;
      const v=g.attributes.position.array,color=g.attributes.color.array,ix=g.index.array;
      for(let i=start;i<end;i+=3){
        const a=3*ix[i],b=3*ix[i+1],c=3*ix[i+2];
        const x=(v[b]+v[c])*.5,z=(v[b+2]+v[c+2])*.5;
        if(v[a+1]>.22||x<20||z<20||!CR3.carriageAt(x,z)||CITY3D.bridgeAt(x,z))continue;
        const bar=Math.abs(color[a]-.56)<.001&&Math.abs(color[a+1]-.555)<.001;
        if(!bar&&color[a+2]>color[a]*.6)continue;
        const l=Math.hypot(v[b]-v[a],v[b+2]-v[a+2]),m=Math.hypot(v[c]-v[a],v[c+2]-v[a+2]);
        const d=l>m?b:c,len=Math.max(l,m);
        if(len<.4||len>12)continue;
        const dx=(v[d]-v[a])/len,dz=(v[d+2]-v[a+2])/len;
        const type=!bar?'lane':[-1,1].every(side=>CR3.carriageAt(x+dz*side*1.1,z-dx*side*1.1))?'bars':'edge';
        if(sites[type]||Object.values(sites).some(p=>Math.hypot(p.x-x,p.z-z)<38))continue;
        if(CR3.overheadBlocked(x,z,0,6,3)||CITY3D.buildingAt(x,z))continue;
        sites[type]={x,z,dx,dz,y:CR3.rawPaving(x,z)??0};
      }
    });
    note('paint',sites);return sites;
  }
  routes.paving=mode=>{
    const clean=({cross:'bars',center:'lane',curb:'edge',crust:'dusk',pavement:'wrap'})[mode];
    if(clean)mode=clean;
    choices??=paintedSites();
    const site=choices[mode]||choices.edge;
    if(!site)throw Error('no live lane marking '+mode);
    const {x,z,dx,dz,y}=site;
    const at=(u,v,h)=>[x+dx*u-dz*v,y+h,z+dz*u+dx*v];
    const wide=mode==='wrap',close=mode==='dusk';
    const eye=wide?at(4.61,.87,13.34):close?at(2.42,.16,.87):at(3.16,.65,3.56);
    CITYGAME.goto(x+dx*5,z+dz*5);rat.inv=90;
    look(eye,at(0,0,-.06),wide?59:53);
    if(wide||close)return;
    drive=()=>{
      Tide.fieldShot=!clean&&frames===5?label+'-whole':'';
      if(frames===7)RoadDamage.blast({x,y,z,base:y,scope:'street'},3.45,1);
      if(mode==='edge'&&frames===22){
        const [a,b,c]=at(-1.6,.45,0);
        RoadDamage.blast({x:a,y:b,z:c,base:b,scope:'street'},2.62,1.22);
      }
    };
    report=()=>{
      const floor=CR3.pavingYAt(x,z),site=RoadCuts.craterAt(x,z,y);
      note('surface',{x,z,y,floor,depth:site?.depth,sink:site?.sink});
      check(site?.sink===1&&floor<y-.15,'no settled crater');
    };
  };
  routes.inletspan=mode=>{
    const fresh=['rescue','rim','panorama','arc','clear','jaw','field'].includes(mode);
    if(fresh)mode=({rescue:'side',rim:'web',panorama:'wide',arc:'arch',clear:'side',jaw:'web',field:'wide'})[mode];
    const type=mode==='arch'?'arch':mode==='strait'?'viaduct':'stayed';
    const b=CITY3D.bridges.find(o=>o.type===type);
    const center=b.length*(type==='stayed'?.355:type==='arch'&&!fresh?.238:.5);
    const at=(s,o,y)=>{
      const p=b.point(center+s,o);
      return [p.x,y,p.z];
    };
    const side=-Math.sign(b.railOffset),left=side*(b.half+.55),base=b.height(center),top=b.roadY(center);
    const [x,,z]=at(19,side*(b.half-1),base);
    CITYGAME.goto(x-.5,z-.5);rat.inv=90;
    if(mode==='pile')look(at(-4.53,left+side*4.24,1.29),at(0,left,1.34),46);
    if(mode==='arch')look(at(-9.02,left+side*12.4,1.16),at(5,left*.45,4.39),55);
    if(mode==='strait')look(at(18,left+side*36,8.05),at(0,left*.15,5.24),50);
    if(mode==='under')look(at(-9.61,-.46,.34),at(4,.51,1.57),56);
    if(mode==='web'){
      const rear=R3.scene.children.filter(m=>m.name==='viaduct:stub'&&Math.abs(b.across(m.position.x,m.position.z))<.1&&m.position.y>base+1.92)
        .map(m=>b.along(m.position.x,m.position.z)-center).find(u=>u<0&&u>-27)??-10.2;
      look(at(rear+3.35,2.77*side,b.roadY(center+rear)-.91),at(rear,1.76*side,b.roadY(center+rear)-.36),47);
    }
    if(mode==='wide')look(at(-15,left+side*43,21.4),at(1,.26,8.6),54);
    if(mode!=='side')return;
    const rec=CBAY.seaBridges.find(o=>o.bridge===b),t=rec.towers.find(o=>Math.abs(center-o.bridgeS)<1);
    look(at(-4.87,left+side*17.24,6.471),at(0,side*3,5.84),55);
    drive=()=>{
      Tide.fieldShot=frames===6?label+'-whole':frames===42?label+'-drop':'';
      if(frames===8)CITYDAMAGE.damage(t,10000,false,true);
    };
    report=()=>{
      const ends=R3.scene.children.filter(m=>m.name==='viaduct:stub'&&
        Math.abs(b.along(m.position.x,m.position.z)-center)<17&&Math.abs(b.across(m.position.x,m.position.z))<.5)
        .map(m=>[b.along(m.position.x,m.position.z)-center,m.position.y,m.children.length]);
      const hanging=WorldManager.streetActors().npcs.filter(n=>!n.vehicleSeat&&!n.floor&&!n.rail&&!n.deck&&!n.launched&&n.deckY==null&&
        CITY3D.bridgeAt(n.x/TILE,n.y/TILE)===b&&RoadDamage.sea(n.x/TILE,n.y/TILE)).map(n=>[n.x/TILE,n.y/TILE]);
      note('stubs',{ends,base,top,collapsed:rec.collapsed,hanging});
      check(!hanging.length,'unseated actors on open water');
      check(rec.collapsed&&ends.length>=2&&ends.every(v=>Math.abs(v[0])>10.1),'mid-gap face');
      check(R3.scene.children.filter(m=>m.name==='viaduct:stub').every(m=>
        new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).y<3.2),'oversize stub');
    };
  };
  routes.flyseat=mode=>{
    mode=({cap:'shoe',settle:'break',span:'fall'})[mode]||mode;
    const h=CITY3D.highways.find(r=>!r.access&&!r.crossing&&r.piers.some(p=>p.y>5.7&&!RoadDesign.protectedApron(r,p.x,p.z)));
    const p=h.piers.find(q=>q.y>5.7&&!RoadDesign.protectedApron(h,q.x,q.z));
    const {x,z,y,angle}=p,tx=Math.cos(angle),tz=Math.sin(angle),arm=Math.min(p.span*.5-.65,h.width*.5-.69);
    const at=(s,o,h)=>[x+tx*s-tz*o,y+h,z+tz*s+tx*o];
    const [u,,v]=at(-13.03,0,0);
    CITYGAME.goto(u-.5,v-.5);rat.inv=90;
    if(mode==='shoe')return look(at(2.15,arm+.419,-1.47),at(.18,arm,-.86),40);
    if(mode==='fall')return look(at(2.38,-1.04,.411),at(6.3,.08,-.31),52);
    const pier=PartIndex.query(x,0,z,1,y).find(o=>o.type==='viaductPier'&&o.highwayId===h.id);
    look(at(-2.57,16.32,-1.16),at(0,1,-2.3),53);
    drive=()=>{
      Tide.fieldShot=frames===6?label+'-whole':frames===37?label+'-drop':'';
      if(frames===8)CITYDAMAGE.damage(pier,10000,false,true);
    };
    report=()=>{
      const gap=RoadCuts.gap(x,z,y);
      note('pier',{x,z,y,id:h.id,cut:gap?.r,broken:pier?.broken});
      check(gap?.elevated&&pier.broken,'viaduct support remained');
    };
  };
}

// views swaptrack-pocket lineplant-rupture=222
// views swaptrack-blade swaptrack-frog swaptrack-flight=72 swaptrack-curve-night
// views lineplant-mast lineplant-insulator-rain lineplant-edge=175 lineplant-deck=301 lineplant-gap lineplant-distance
{
  let turn,equipment;
  function turnout(){
    for(const line of CITY3D.railways){
      if(line.underground)continue;
      for(const dir of [1,-1]){
        const st=line.stations.at(dir===1?0:-1),s=st.s+dir*28;
        if(s<line.portal||s>line.drawEnd||line.at(s).y<2.63||RailSection.spread(line,s))continue;
        return {line,dir,st,s};
      }
    }
    throw Error('no open turnout');
  }
  const local=(line,s,o,h)=>{
    const p=line.at(s,o);
    return [p.x,p.y+h,p.z];
  };
  routes.swaptrack=mode=>{
    const {line,dir,st,s}=turn??=turnout();
    const at=(u,v,h)=>local(line,s+u*dir,dir*v,h),[x,,z]=at(-14,0,0);
    CITYGAME.goto(x-.5,z-.5);rat.inv=90;
    if(mode==='pocket'){
      for(let i=0;i<200&&BAYRAIL.trains().some(t=>t.line===line.id&&Math.abs(t.s-s)<15);i++)
        BAYRAIL.update(.15,{player:{x,z},paused:false});
      return look(at(-4.1,-2.57,1.63),at(-7.86,-1.81,.039),53);
    }
    if(mode==='blade')return look(at(-5.42,-2.59,.79),at(-7.81,-1.84,.057),49);
    if(mode==='frog')return look(at(2.63,.09,.857),at(.316,.314,.038),58);
    if(mode==='curve')return look(at(12.7,-8.54,13.41),at(0,0,.5),56);
    look(at(7.27,6.25,7.48),at(.33,-.12,.704),56);
    const current=()=>BAYRAIL.trains().find(t=>t.line===line.id&&t.dir===dir&&Math.abs(t.s-st.s)<67);
    const advance=step=>BAYRAIL.update(step,{player:{x,z},paused:false});
    for(let j=0;j<218&&!(current()?.stop||current()&&Math.abs(current().s-st.s)<6);j++)advance(.15);
    for(let j=0;j<80&&current()&&Math.abs(current().s-st.s)<14;j++)advance(.15);
    const progress=[];
    drive=()=>{
      const t=current();
      if(!t)return;
      const d=(t.s-st.s)*dir;
      const cut=[16,24,32,42].find(dp=>d>=dp&&!progress.some(p=>p.cut===dp));
      if(cut){
        const off=RailSection.pathOffset({dir,leg:{turn:true,st}},t.s);
        progress.push({cut,d,speed:t.speed,off});Tide.fieldShot=label+'-'+cut;
      }else Tide.fieldShot='';
      if(d<43)advance(.016);
    };
    report=()=>{
      note('crossing',{line:line.id,st:st.id,dir,s,progress});
      check(progress.length===4&&progress[0].off*progress[3].off<0,'turnout not traversed');
    };
  };
  function mast(){
    for(const line of CITY3D.railways){
      if(line.underground)continue;
      for(let s=3;s<line.drawEnd-40;s+=18.5){
        if(s<Math.max(80,(line.portal||0)+25)||line.stations.some(st=>Math.abs(st.s-s)<44))continue;
        const p=line.at(s);
        if(p.y<5.64||CITY3D.bridgeAt(p.x,p.z)||line.byGroundStation(s))continue;
        return {line,s,side:Math.floor(s/18.5)%2?1:-1};
      }
    }
    throw Error('no exposed mast');
  }
  routes.lineplant=mode=>{
    const {line,s,side}=equipment??=mast();
    const at=(u,v,h)=>local(line,s+u,v*side,h);
    const [x,y,z]=at(0,0,0);
    const single=mode==='rupture';
    if(single)mode='deck';
    if(mode==='mast'||single)CITYGAME.goto(x,z);
    rat.inv=90;
    if(mode==='insulator')return look(at(-1.01,2.1,3.13),at(0,1.39,3.5),47);
    function gapView(){
      const gap=BAYTRACK.gapAt(line,s);
      const [x,y,z]=local(line,gap?.hi??s+6,0,0);
      return look(at((gap?.hi??s+6)-s-3.6,1.33,-.54),[x,y-.23,z],53);
    }
    if(mode==='gap')return gapView();
    if(mode==='distance')return look(at(-15.7,25.11,8.57),[x,y,z],53);
    const full=mode==='deck';
    look(full?at(-7.11,13.2,2.06):at(-4.43,5.27,2.37),full?[x,y,z]:at(0,1.19,1.667),56);
    if(mode==='mast')return;
    drive=()=>{
      if(single&&frames===Tide.fieldFrames-5)gapView();
      Tide.fieldShot=full&&!single&&frames===26?label+'-drop':'';
      if(frames===5){
        const p=line.at(s,full?0:2.79*side);
        BAYTRACK.blastAt({...p,base:p.y,scope:'street'},full?3.66:2.71,full?1.36:1.02,false);
      }
    };
    report=()=>{
      const stats=BAYTRACK.stats();
      note('track',{line:line.id,s,side,x,y,z,stats});
      check(full?BAYTRACK.gapAt(line,s):stats.edgeBreaches>0,'missing damaged rail');
    };
  };
}

// views dockyard-hoist dockyard-cargo=180 dockyard-crane=184 dockyard-loader dockyard-rails dockyard-lift=164 dockyard-bay=153
// views northplant-wire=108 northplant-pipe=114 northplant-disc=167
{
  const centers=(o,k)=>(o.box[k+'0']+o.box[k+'1'])*.5;
  const dockPlots={};
  function dockPlot(kind,need){
    const list=CITY3D.fillers.filter(f=>kind.includes(f.kind)&&!f.under)
      .sort((a,b)=>b.w*b.h-a.w*a.h);
    for(const f of list){
      const x=f.x0+f.w*.5,z=f.y0+f.h*.5;
      const parts=PartIndex.query(x,0,z,Math.hypot(f.w,f.h)*.5,15).filter(o=>o.family==='works'&&
        Math.abs(centers(o,'x')-x)<=f.w*.5&&Math.abs(centers(o,'z')-z)<=f.h*.5);
      if(!need.every(t=>parts.some(o=>o.type===t)))continue;
      const lng=f.w>=f.h?'x':'z',sh=lng==='x'?'z':'x';
      const L=Math.max(f.w,f.h),S=Math.min(f.w,f.h);
      const point=(u,v,h)=>[f.x0+(lng==='x'?u:v),h,f.y0+(lng==='x'?v:u)];
      const u=o=>centers(o,lng)-(lng==='x'?f.x0:f.y0),v=o=>centers(o,sh)-(sh==='x'?f.x0:f.y0);
      return {x,z,L,S,parts,u,v,point};
    }
    throw Error('no actual '+need.join('/'));
  }
  routes.dockyard=a=>{
    const zone=a==='lift'||a==='bay'?'loader':a==='loader'||a==='rails'?a+'Outside':'yard';
    const need=zone==='loader'?['forklift']:a==='loader'?['reachStacker']:a==='rails'?['pipeRack']:['gantry','container'];
    const {x,z,L,S,parts,u,v,point}=dockPlots[zone]??=dockPlot(zone==='loader'?['loading']:['openstorage','containeryard'],need);
    const [px,,pz]=point(L-.85,.73,0);
    CITYGAME.goto(px-.5,pz-.5);rat.inv=90;
    const byType=t=>parts.filter(o=>o.type===t);
    const crane=byType('gantry')[0];
    const cargo=byType('container').sort((i,j)=>u(i)-u(j)||v(i)-v(j));
    let victim,linked=[],survivors=[];
    if(a==='hoist'){
      const high=crane.box.y1-.5;
      look(point(L*.52+3.54,S*.52,high-.657),point(L*.52,S*.36,high-.714),47);
    }
    if(a==='cargo'){
      const first=cargo.find(o=>o.beforeBreak&&o.box.y0<.3)??cargo[0];
      const stack=cargo.filter(o=>Math.abs(u(first)-u(o))<.02&&Math.abs(v(first)-v(o))<.02).sort((i,j)=>i.box.y0-j.box.y0);
      victim=stack[stack.length>=3?1:0];linked=stack.filter(o=>o.box.y0>victim.box.y0);
      survivors=[crane,...cargo.filter(o=>o!==victim&&!linked.includes(o))];
      look(point(u(first)+6.23,v(first)-8.076,4.28),point(u(first),v(first),3.46),54);
    }
    if(a==='crane'){
      victim=crane;survivors=cargo.filter(o=>!o.broken);
      look(point(L*.56+9.337,-11.4,9.27),point(L*.52,S*.5,3.51),54);
    }
    if(a==='loader'||a==='rails'){
      const o=byType(need[0])[0];
      look(point(u(o)+(a==='loader'?4.18:2.36),v(o)-(a==='loader'?5.97:1.56),a==='loader'?3.82:1.63),
        point(u(o),v(o),a==='loader'?1.49:.67),54);
    }
    if(a==='lift'){
      victim=byType('forklift')[0];survivors=parts.filter(o=>o.type==='fixture'&&o.box.y0>.81);
      look(point(u(victim)+2.557,v(victim)-3.182,1.19),point(u(victim),v(victim),1.056),53);
    }
    if(a==='bay'){
      const screens=byType('fixture').filter(o=>Math.abs(o.box.y0-.9)<.044&&o.box.y1>2.84);
      victim=screens[Math.floor(screens.length/2)];survivors=screens.filter(o=>o!==victim);
      look(point(u(victim)+.484,v(victim)-6.761,1.91),point(u(victim)-.238,v(victim),2.29),58);
    }
    if(victim)drive=()=>{
      Tide.fieldShot=frames===6?label+'-whole':'';
      if(frames===10)CITYDAMAGE.damage(victim,10000,false,true);
    };
    report=()=>{
      note('worksite',{x,z,L,S,type:victim?.type,cut:victim?.broken,cargo:cargo.length,linked:linked.length,survivors:survivors.length,
        retained:survivors.filter(o=>!o.broken).length});
      if(victim)check(victim.broken&&linked.every(o=>o.broken)&&survivors.every(o=>!o.broken),'worksite ownership');
    };
  };
  routes.northplant=a=>{
    const {valves,rotors}=TIDE_SITE.plant,disc=a==='disc',i=a==='wire'?0:1;
    const [x,z]=disc?rotors[0]:valves[i];
    const act=i=>{
      if(TIDE_DISTRICT.plant().valves[i])return;
      const [x,z]=valves[i];
      CITYGAME.goto(x-1.98,z+.48);
      TIDE_DISTRICT.use({plant:true,action:'valve',index:i});
    };
    if(disc){
      act(0);act(1);CITYGAME.goto(x+1.178,z-.72);
      look([x+1.674,2.492,z+1.842],[x,1.68,z],55);
    }else{
      CITYGAME.goto(x-1.968,z+.706);
      look([x-1.756,.728,z+(i?-.753:.5)],[x-.561,.326,z],47);
    }
    rat.inv=90;
    drive=()=>{
      Tide.fieldShot=frames===5?label+'-whole':'';
      if(frames===9){
        if(disc)TIDE_DISTRICT.drop();else act(i);
      }
    };
    report=()=>{
      const {valves,rotors,phase}=TIDE_DISTRICT.plant();
      note('plant',{x,z,valves,rotors,phase,player:[rat.x/TILE,rat.y/TILE]});
      check(disc?rotors[0]&&!rotors[1]:valves[i],'plant state did not change');
    };
  };
}
