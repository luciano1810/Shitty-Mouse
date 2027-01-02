// 外壳常驻城市。楼层在靠近入口、换层或破墙时由同一份图纸生成，离开缓存后释放。
const SKYLINE3=(()=>{
  const models=new Map(),materials=new Map();
  function material(kind){
    if(materials.has(kind))return materials.get(kind);
    const glass=kind==='glass'||kind==='warmPane'||kind==='coolPane',partition=kind==='partition',lamp=kind==='light';
    const m=new THREE.MeshStandardMaterial({vertexColors:true,side:glass?THREE.FrontSide:THREE.DoubleSide,
      roughness:glass?.24:kind==='metal'?.44:.79,metalness:kind==='metal'?.29:.025,
      transparent:partition,opacity:partition?.35:1,depthWrite:!partition});
    if(lamp||glass)m.emissive.setHex(lamp?0xffd09a:kind==='warmPane'?0xffbf79:kind==='coolPane'?0x879ed4:0x70543a);
    if(lamp||glass)m.emissiveIntensity=lamp?.2:0;
    if(glass)SURFACE3.apply(m,'glass').tideSurface.curtainWall=true;
    if(!lamp&&!glass&&!partition)SURFACE3.apply(m,kind==='leaf'?'foliage':kind,true);
    m.__keep=true;
    materials.set(kind,m);
    return m;
  }
  function draw(group,batches,site,owned,plan,preview=false,exposure=null){
    for(const [kind,b] of Object.entries(batches)){
      const g=new THREE.BufferGeometry();
      for(let i=0;i<b.p.length;i+=3){
        b.p[i]+=site.x;b.p[i+2]+=site.z;
        // Lift the street lobby and its floor finishes above the terrain mesh.
        if(plan?.surfaceY)b.p[i+1]=SkylinePlan.finishY(plan,b.p[i+1]);
      }
      if(exposure&&kind!=='light'&&kind!=='leaf'){
        const glass=material(kind).tideSurface?.curtainWall;
        StreetExposure.bucket(exposure,b.p,b.n,b.rgb,glass?.53:.88);
      }
      for(const [name,values] of [['position',b.p],['normal',b.n],['color',b.rgb]])
        g.setAttribute(name,new THREE.Float32BufferAttribute(values,3));
      // The draft emits window quads bottom-left, top-left, top-right, bottom-right.
      // Derive a stable blind position per pane. Leave caps and railings unmarked.
      if(material(kind).tideSurface?.curtainWall){
        const uv=new Float32Array(b.p.length/3*2);
        for(let j=0;j<b.i.length;){
          const first=b.i[j],start=j;
          while(j<b.i.length&&b.i[j]===first)j+=3;
          if(j-start!==6)continue;
          const q=first*3;
          if(b.p[q+4]-b.p[q+1]<.7||Math.abs(b.n[q+1])>.38)continue;
          const seed=1+Math.floor(hash(first,site.floors+17)*7);
          uv.set([seed,0,seed,1,seed+.5,1,seed+.5,0],first*2);
        }
        g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      }
      g.setIndex(b.i);
      if(owned)owned.geos.push(g);
      const mesh=new THREE.Mesh(g,material(kind));
      mesh.name='skyline:'+site.key+':'+kind;
      mesh.receiveShadow=true;mesh.castShadow=kind!=='partition'&&kind!=='light';
      if(!owned)mesh.userData.buildingShell=true;
      group.add(mesh);
      if(plan)for(const {owner,start,end} of b.ranges||[]){
        const o=plan.slots[owner];
        if(o.broken)g.attributes.position.array.fill(0,start,end);
        else if(!preview){
          PartIndex.bind(o,g.attributes.position,start,end,g.attributes.color);
          o.fragments.at(-1).normal=g.attributes.normal;
        }
      }
    }
  }
  // 在裁切深度内的竖梃和窗板共用损伤格，独立柱、门架及室外设施保留自身碰撞。
  function framePanel(f,panels){
    if(f.type!=='frame'||f.round||Math.max(f.w,f.d)>1.1)return null;
    let best=null,distance=Infinity;
    for(const q of panels){
      const x=f.x-q.cx,z=f.z-q.cz,u=x*q.dx+z*q.dz,v=x*q.nx+z*q.nz;
      if(Math.abs(u)>q.half||v<-.28||v>.55||Math.abs(v)>=distance)continue;
      best=q;distance=Math.abs(v);
    }
    return best;
  }
  // Fold a narrow sill from each existing shop-height pane. Using the actual
  // endpoints preserves tapered towers, curved lobbies and cut-out entrances.
  function glazingStops(k,key){
    const widths={exchange:.047,dawn:.031,galaxy:.036,iron:.052,civic:.044,
      bay:.039,gate:.046,marine:.034,moon:.037};
    const depth=widths[key]??.035;
    for(const name of ['glass','warmPane','coolPane']){
      const batch=k.batches[name];
      if(!batch)continue;
      const {p,n,i}=batch;
      for(let j=0;j<i.length;){
        const start=j,first=i[j],a=3*first;
        while(j<i.length&&i[j]===first)j+=3;
        if(j-start!==6||p[a+1]>10||p[a+4]-p[a+1]<.85||Math.abs(n[a+1])>.28)continue;
        const end=a+9;
        if(Math.abs(p[a+1]-p[end+1])>.02||Math.hypot(p[a]-p[end],p[a+2]-p[end+2])<.45)continue;
        const at=(q,h,t)=>[p[q]+n[a]*t,p[q+1]+h,p[q+2]+n[a+2]*t];
        k.face(0x283c43,[at(a,0,depth),at(a,.031,depth),at(end,.031,depth),at(end,0,depth)],'metal');
        k.face(0x98abae,[at(a,.031,depth),at(a,.047,0),at(end,.047,0),at(end,.031,depth)],'metal');
      }
    }
  }
  function build(b){
    const {site,plans,frames}=SkylinePlan.get(b),{id}=b;
    const group=new THREE.Group();
    group.name='skyline:'+id;
    const strips=[],tubes=[];
    const k=SkylineDraft.model(THREE,site,{shell:true,
      soffit:(a,b,tint)=>strips.push({a,b,tint}),sconce:(p,tint)=>tubes.push({p,tint}),
      openings:(f,part)=>
      f===0||plans[f].decks.length||part.open.length?SkylinePlan.openings(SkylinePlan.layout(b,f),part):[]});
    SkylineDraft.facades[site.key](k,site);
    SkylineDraft.street(k,site,SkylineDraft.layout);
    glazingStops(k,site.key);
    draw(group,k.batches,site,null,null,false,StreetExposure.survey(CITY3D,b));
    // The wall frame supplies both end points in lot coordinates. The
    // shared light batch owns visibility and the day/night dimmer.
    const lamps=group.children.find(m=>m.material===materials.get('light'));
    if(lamps){
      const circuit={get gain(){
        return CITYBREACH.isCollapsing(id)||CITYBREACH.ruined(id)?0:lamps.material.emissiveIntensity;
      }};
      for(const {a,b,tint} of strips){
        const bar=LIGHT3.bar(lamps,site.x+.5*(a[0]+b[0]),a[1],site.z+.5*(a[2]+b[2]),
          b[0]-a[0],b[2]-a[2],3.68,null,null,4.23);
        bar.color=tint;bar.circuit=circuit;
      }
      for(const {p,tint} of tubes){
        const light=LIGHT3.fixture(lamps,site.x+p[0],p[1],site.z+p[2],.53,2.93);
        light.color.setHex(tint);
        light.userData.circuit=circuit;
      }
    }
    models.set(id,{group,walls:group.children.slice()});
    BreachTrim.shell(b,true,group);
    const spec=EntryPanels.model(b),door=new THREE.Group();
    door.name='entry-skyline';
    const leaf=new THREE.Mesh(spec.geometry,spec.material);
    leaf.userData.buildingShell=true;
    door.add(leaf);
    for(const {source,matrix} of spec.markings){
      const mark=new THREE.Mesh(source.geometry,source.material);
      mark.applyMatrix4(matrix);
      door.add(mark);
    }
    const {px,pz,nx,nz}=BuildingDoors.mounting(b);
    door.position.set(px,0,pz);door.rotation.y=Math.atan2(nx,nz);
    group.add(door);
    const facade=SkylinePlan.panels(b,0);
    for(const q of facade){
      const panel={bayWall:q,get broken(){return BuildingDamage.ruined(id)||BuildingDamage.open(id,0,q.x,q.z);}};
      CONTACT3.cityPart(q.cx,q.cz,q.w,.125,0,3.04,q.yaw,false,panel);
    }
    for(const f of frames[0]){
      const q=framePanel(f,facade);
      const owner={bayWall:q,get broken(){return BuildingDamage.ruined(id)||!!q&&BuildingDamage.open(id,0,q.x,q.z);}};
      CONTACT3.cityPart(f.x,f.z,f.w,f.d,f.low,f.h-f.low,f.yaw,f.round,owner);
    }
    return group;
  }
  // 每片楼板按轮廓三角化。露台与房间叠合的部分同样要让出井道。
  function floorMesh(p,preview){
    const {site,design}=p,k=SkylineDraft.model(THREE,site,{});
    const high=p.ceilY-p.floorY,hotel=['gate','bay','moon'].includes(site.key);
    function plate(loop,y,holes,color,upper){
      const outer=loop.map(([x,z])=>new THREE.Vector2(x,z));
      const inner=[];
      // The two rectangular slots share an edge. Ear clipping needs one opening per core.
      const cuts=[];
      for(const [l,t,r,b] of holes){
        const hit=cuts.find(([x,z,u,v])=>l<=u+.001&&r>=x-.001&&t<=v+.001&&b>=z-.001);
        if(hit){
          hit[0]=Math.min(hit[0],l);hit[1]=Math.min(hit[1],t);
          hit[2]=Math.max(hit[2],r);hit[3]=Math.max(hit[3],b);
        }else cuts.push([l,t,r,b]);
      }
      for(const [l,t,r,b] of cuts){
        if(!SkylinePlan.contains(loop,(l+r)/2-site.x,(t+b)/2-site.z))continue;
        inner.push([[l,t],[l,b],[r,b],[r,t]].map(([x,z])=>new THREE.Vector2(x-site.x,z-site.z)));
      }
      const faces=THREE.ShapeUtils.triangulateShape(outer,inner);
      const pts=[outer,...inner].flat().map(q=>[q.x,y,q.y]);
      for(const [a,b,c] of faces)k.face(color,[pts[a],pts[upper?c:b],pts[upper?b:c]],upper?'stone':'plaster');
    }
    function cuts(loop,z){
      const out=[];
      for(let j=0,i=loop.length-1;j<loop.length;i=j++){
        const [a,b]=loop[i],[c,d]=loop[j];
        if((b>z)!==(d>z))out.push(a+(c-a)*(z-b)/(d-b));
      }
      return out.sort((a,b)=>a-b);
    }
    for(const deck of design.decks)plate(deck,-.034,p.skyOpenings,0x96785d,true);
    for(const {loop,head,name} of design.parts){
      plate(loop,0,p.skyOpenings,name==='bridge'?0xd8c6aa:hotel?0xe3d6be:0xd7d7ca,true);
      plate(head,high,p.skyCeilingOpenings,0xe6e3db,false);
      if(preview)continue;
      const zs=head.map(q=>q[1]),bottom=Math.min(...zs),top=Math.max(...zs);
      for(let z=bottom;z<top;z+=.32){
        const end=Math.min(z+.32,top),span=cuts(head,(z+end)/2);
        for(let j=1;j<span.length;j+=2)slabPanels3(site.x+span[j-1],site.z+z,site.x+span[j],site.z+end,
          p.skyCeilingOpenings,(l,t,r,b)=>p.slabs.push(slabBox3(l,t,r,b,p.ceilY,p.ceilY+.15)));
      }
      // 与图纸相同的分格，接缝在真实井道边缘终止。
      for(const axis of [0,1]){
        const poly=axis?loop:loop.map(([x,z])=>[z,x]);
        const pitch=hotel&&p.program==='hotel'?(axis?.54:3.68):1.52;
        for(let a=-12.84;a<13;a+=pitch){
          const span=cuts(poly,a);
          for(let i=1;i<span.length;i+=2){
            const u=span[i-1],v=span[i];
            const [x0,z0,x1,z1]=axis?[u,a-.0085,v,a+.0085]:[a-.0085,u,a+.0085,v];
            slabPanels3(x0+site.x,z0+site.z,x1+site.x,z1+site.z,p.skyOpenings,(l,t,r,b)=>
              k.face(hotel?0xcbbca7:0xc1c2b8,[[l,t],[l,b],[r,b],[r,t]].map(([x,z])=>[x-site.x,.001,z-site.z])));
          }
        }
      }
    }
    const plaques=skylineFinishes(k,p,CI3.lightLayout(p));
    return {batches:k.batches,plaques};
  }
  function room(group,p,owned,preview=false){
    const h=p.ceilY-p.floorY;
    if(!preview)for(const o of p.slots)if(o.fixtureName)o.fragments=[];
    const {batches,plaques}=floorMesh(p,preview);
    draw(group,batches,p.site,owned,p,preview);
    skylineSigns(group,p,owned,plaques,preview);
    const displays=[];
    draw(group,skylineFixtures(p,THREE,displays),p.site,owned,p,preview);
    skylineScreens(group,p,owned,displays,preview);
    skylineShadows(group,p,owned,preview);
    if(preview)return;
    skylineChairSetup(p);
    for(const q of p.skyPanels){
      const panel=PartIndex.recordPanel(p,q.x,q.z,true,BuildingDamage.open(p.buildingId,p.level,q.x,q.z));
      CONTACT3.wall(p,q.cx,h/2,q.cz,q.w,h,.125,q.yaw,panel);
    }
    for(const o of p.slots)if(o.fixtureName)CONTACT3.resetParts(o);
    for(const f of p.fittings){
      const q=framePanel(f,p.skyPanels);
      if(q)CONTACT3.wall(p,f.x,(f.low+f.h)/2,f.z,f.w,f.h-f.low,f.d,f.yaw,p.panels.get(q.x+','+q.z));
      else if(f.slot==null)CONTACT3.bayFixture(p,f.x,f.z,f.w,f.d,f.low,f.h,f.yaw,f.round,
        f.type==='rail'?{parapet:true}:null);
      else{
        const o=p.slots[f.slot];
        if(!o.broken)CONTACT3.record(o,f.x,f.z,f.w,f.d,f.low,f.h,f.yaw,f.round);
      }
    }
    const layer=CONTACT3.room(p);
    for(const o of p.slots)if(o.fixtureName&&!o.broken)layer.object(o);
  }
  function update(){
    for(const [id,m] of models)m.group.visible=!CITYBREACH.ruined(id);
    const dusk=DAY3.view?.lamps||0;
    if(materials.has('glass'))materials.get('glass').emissiveIntensity=.23*dusk;
    for(const name of ['warmPane','coolPane'])if(materials.has(name))materials.get(name).emissiveIntensity=.57*dusk;
    if(materials.has('light'))materials.get('light').emissiveIntensity=.62+.63*dusk;
  }
  return {build,room,update,root:id=>models.get(id)?.group,walls:id=>models.get(id)?.walls||[]};
})();
