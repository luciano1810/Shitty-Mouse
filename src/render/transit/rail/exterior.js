// 站房外衣只借用实测站位。不另建轨道、楼梯、轿厢或地面。
const StationExterior=(()=>{
  const enabled=(city,hub)=>!!StationDraft.themes[hub.id]&&city.catalog.byId.get(hub.buildingId)?.production==='standard';
  const empty=()=>{};
  function site(city,hub){
    const {platforms,levels,lineOf}=city.stationIndex;
    const stops=platforms(hub),{id,name,shaft,facing,stairSide}=hub;
    const lines=stops.flatMap(st=>st.platforms.map(key=>{
      const t=levels.get(key);
      return {code:t.code,color:lineOf(t).color,y:t.y};
    }));
    return {...StationDraft.themes[id],id,name,shaft,facing,stairSide,lines,x:0,z:0,
      levels:hub.accessLevels.filter(l=>l.y>=0).map(l=>l.y),apron:StationEntry.apron,track:stops.find(t=>!t.underground)};
  }
  function material(env,kind){
    const cache=env.stationSurfaces??={};
    if(cache[kind])return cache[kind];
    const options={side:THREE.DoubleSide,vertexColors:true};
    if(kind==='light'){
      const m=new THREE.MeshBasicMaterial({...options,toneMapped:false});
      m.color=env.luminous.color;
      return cache[kind]=m;
    }
    // 釉面和窗面写入深度，背后另有连续的不透光梯井内衬。
    const m=new THREE.MeshStandardMaterial({...options,metalness:kind==='metal'?.32:.05,
      roughness:kind==='glass'?.24:kind==='metal'?.48:.83});
    if(kind!=='glass')SURFACE3.apply(m,kind==='leaf'?'foliage':kind,true);
    return cache[kind]=m;
  }
  // 指针和钟楼共用破坏记录。只旋转四个小网格，站房本身保持静态。
  function clockHand(mesh,{p,normal,gear,owner}){
    const pivot=new THREE.Vector3(...p),axis=new THREE.Vector3(...normal).normalize();
    const offset=new THREE.Vector3(),period=gear==='minute'?60:720;
    return {mesh,owner,gear,pivot,axis,set(minute){
      mesh.matrix.makeRotationAxis(axis,-2*Math.PI*(minute%period)/period);
      offset.copy(pivot).applyMatrix4(mesh.matrix);
      mesh.matrix.setPosition(offset.subVectors(pivot,offset));
      mesh.matrixWorldNeedsUpdate=true;
    }};
  }
  function draw(env,s,live){
    const {batches,signs,diagram,pointers}=StationDraft.model(THREE,s,SkylineDraft.model,StationDraft.platform,StationDraft.entry,live);
    for(const [kind,b] of Object.entries(batches)){
      const g=MeshKit.geometry({position:b.p,normal:b.n,color:b.rgb,index:b.i,box:true});
      CITYPARTS.finish({cuts:b.ranges},g.attributes.position,g.attributes.color);
      const pointer=pointers[kind];
      const mesh=new THREE.Mesh(g,material(env,pointer?'metal':kind));
      mesh.name='station:'+s.id+':'+(live.platform?'platform':'entry')+':'+kind;
      mesh._tideBox=true;mesh.castShadow=mesh.receiveShadow=kind!=='light';
      mesh.matrixAutoUpdate=false;
      env.root.add(mesh);
      if(pointer)(env.stationHands??=[]).push(clockHand(mesh,pointer));
      env.chunks.push({mesh,bounds:g.boundingBox.clone().expandByScalar(pointer?1.48:.08)});
    }
    function mount({p,angle,w,h,owner},paint){
      const dx=Math.sin(angle),dz=Math.cos(angle);
      const point={x:p[0]-.038*dx,y:p[1],z:p[2]-.038*dz};
      CITYPARTS.frame(owner,()=>env.panel(paint,'',point,dx,dz,w,h,'#192f36'));
    }
    for(const sign of signs)mount(sign,(g,w,h)=>StationDraft.label(g,s,w,h,sign.plaque));
    if(diagram)mount(diagram,(g,w,h)=>StationDiagram.paint(g,StationDiagram.network(env.city.stationIndex),s.id,w,h));
  }
  // 在门厅坐标登记同一实体。街面用世界坐标，切入门厅后脚底按铺面标高计算。
  function entrance(env,hub,part,faces){
    const s=site(env.city,hub),owners=new Map(),{facing:f,stairSide:k}=hub;
    s.faces=faces;
    s.pavingLift=StationEntry.apronTop(hub)-StationEntry.street;
    const front=hub._frontSpace=env.localSpace();
    const well=hub._wellSpace=env.localSpace();
    const point=(a,b)=>env.city.entryPoint(hub,a,b);
    const angle=Math.atan2(f.z,f.x);
    function contact(owner,a,b,d,w,low,high,yaw=0){
      const p=point(a,b);
      CITYPARTS.frame(owner,()=>env.solid(p.x,p.z,d,high-low,w,low,k*yaw-angle));
      well.box(a,b,d,w,low,high,false,owner,yaw);
      if(low<2&&high>StationEntry.street)
        front.box(a,b,d,w,low-StationEntry.apronTop(hub),high-StationEntry.apronTop(hub),false,owner,yaw);
    }
    const live={
      owner:hub._entryPanels,
      use(key,d=0,j=0){
        const id=key+','+d+','+j;
        if(!owners.has(id)){
          let o;
          if(key==='post'){
            const [a,b]=s.id==='old'?(d<0?[.08,-1.41]:[1.9,3.75]):[4.14,d<0?-1.858:3.445];
            const p=point(a,b);
            o=part('stationColumn',empty,true,{...p,y:1.5});
            o.feet=[{...p,r:.15}];
          }else{
            const type=key==='sign'||key==='map'?'stationSign':key==='roof'||key==='canopy'?'stationCanopy':
              key==='bench'?'bench':'stationWall';
            o=part(type,empty);
          }
          owners.set(id,o);
        }
        return this.owner=owners.get(id);
      },
      box(...args){contact(this.owner,...args);},
      // 两端点沿站房外轮廓取样，弧形转角不可用整块包围盒代替。
      edge(x,z,u,v,width,low,high){
        this.box((z+v)/2,(x+u)/2,Math.hypot(u-x,v-z),width,low,high,-Math.atan2(u-x,v-z));
      }
    };
    return {well,contact,use:live.use.bind(live),draw:()=>draw(env,s,live)};
  }
  function platform(env,hub,st,part,piers,windows,rims){
    const s=site(env.city,hub),rail=env.city.stationIndex.lineOf(st);
    const {half}=env.city.railSection,{lo,hi}=StationEntry.layout(env.city,st);
    const {side,atGrade,y,exitOffset,exitDistance}=st;
    s.track={half,lo,hi,side,atGrade,y,exitOffset,exitDistance,
      samples:Array.from({length:4*half+1},(_,i)=>{
        const p=rail.at(st.s+i*.5-half);
        return [p.x,p.z,p.dx,p.dz,p.y];
      }),
      piers:piers.map(({o,support})=>({u:support.s-st.s,offset:support.offset||0,owner:o}))};
    const owners=new Map();
    draw(env,s,{platform:true,owner:st._shellPanels,
      foot(u,v,w,d,base,h){
        const p=rail.at(st.s+u,v);
        CITYPARTS.frame(this.owner,()=>env.solid(p.x,p.z,w,h,d,p.y+base,Math.atan2(-p.dz,p.dx)));
      },
      use(key,d=0,u=0){
        if(key==='support')return this.owner=s.track.piers.find(q=>q.u===d).owner;
        if(key==='window'){
          const wall=windows.get(d+','+Math.floor((u+half)/4));
          if(wall)return this.owner=wall;
        }
        if(key==='hall'){
          const wall=rims.find(q=>q.side===d&&u>=q.a&&u<=q.b);
          if(wall)return this.owner=wall.o;
        }
        const id=key+','+d+','+(key==='window'?Math.floor(u/4):u);
        if(!owners.has(id))owners.set(id,part(key==='roof'?'stationCanopy':key==='sign'?'stationSign':'stationWall',empty));
        return this.owner=owners.get(id);
      }
    });
  }
  return {enabled,entrance,platform};
})();
