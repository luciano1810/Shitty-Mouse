// Editor only. Check the submitted meshes independently of the contact
// grid. This also catches a painted line, toe or hinge missing from it.
Tide.checkGround=({move,frame,check,samples})=>{
  const {yard,plant,ports}=TIDE_SITE,fixture=Tide.pavementFixture;
  const names=['feet','skin','tail'],street=(x,z)=>Math.max(CITYGAME.groundYAt(x*TILE,z*TILE),CONTACT3.footing(x,z,0));
  const fixed={
    wash:[...yard.world(105.543,397.26+9*.17),Math.PI-.14,.2505],
    stripe:[...yard.world(111.11,399.1),1.24,.2005],
    slope:[...yard.world(111.11,393.98),Math.PI,.028+(.16-.028)*.99/2.02+.0415],
    plant_walk:[plant.gate[0]-2.22+5*.42,145.6,.08,.049],
    pier_arrow:[...TIDE_FERRY.place(0),1.46,.162]
  };
  const actor=()=>R3.scene.getObjectByName('player:'+rat.hero);
  const find=name=>R3.scene.getObjectByName(name);
  // Small reference patch. Transform the already built faces to world space
  // and intersect upright lines with their planes. No renderer grid lookups.
  function patch(x,z,r){
    const faces=[],a=new THREE.Vector3(),b=a.clone(),c=a.clone(),ab=a.clone(),ac=a.clone();
    function add(node,cap,deep=false){
      if(!node)throw Error('missing walking mesh at '+[x,z]);
      node.updateWorldMatrix(true,deep);
      const collect=m=>{
        if(!m.isMesh||m.isInstancedMesh||!m.visible||m.name==='site:contact-shadow')return;
        const geo=m.geometry,attr=geo.attributes.position,ix=geo.index?.array;
        if(!ix)return;
        if(!deep)m.updateWorldMatrix(false,false);
        for(let i=0;i<ix.length;i+=3){
          a.fromBufferAttribute(attr,ix[i]).applyMatrix4(m.matrixWorld);
          b.fromBufferAttribute(attr,ix[i+1]).applyMatrix4(m.matrixWorld);
          c.fromBufferAttribute(attr,ix[i+2]).applyMatrix4(m.matrixWorld);
          if(Math.max(a.y,b.y,c.y)>cap||Math.min(a.y,b.y,c.y)<.001)continue;
          const x0=Math.min(a.x,b.x,c.x),x1=Math.max(a.x,b.x,c.x);
          const z0=Math.min(a.z,b.z,c.z),z1=Math.max(a.z,b.z,c.z);
          if(x0>x+r||x1<x-r||z0>z+r||z1<z-r)continue;
          ab.subVectors(b,a);ac.subVectors(c,a);
          const n=ab.cross(ac).normalize();
          if(n.y<.53)continue;
          const edges=[a,b,c].map((u,i)=>{
            const v=[b,c,a][i],dx=v.x-u.x,dz=v.z-u.z;
            return [dz,-dx,u.z*dx-u.x*dz];
          });
          faces.push({x0,x1,z0,z1,edges,y:n.dot(a)/n.y,dx:n.x/n.y,dz:n.z/n.y});
        }
      };
      if(deep)node.traverseVisible(collect);
      else for(const m of node.children)collect(m);
    }
    function at(u,v){
      let h=-Infinity;
      for(const t of faces){
        if(u<t.x0||u>t.x1||v<t.z0||v>t.z1)continue;
        if(t.edges.some(([a,b,c])=>a*u+b*v+c< -1e-9))continue;
        h=Math.max(h,t.y-t.dx*u-t.dz*v);
      }
      return h;
    }
    return {add,at,faces};
  }
  function fixedMesh(id){
    const [x,z]=fixed[id],p=patch(x,z,1.6);
    if(id==='plant_walk')p.add(find('白帆核电站'),.13);
    else if(id==='pier_arrow')p.add(find(ports[0].name+' · F'),.21);
    else p.add(SITE3.state().root,.26);
    return p;
  }
  const stat=()=>({poses:0,vertices:0,feet:0,skin:0,tail:0,highestFootGap:0});
  function assess(root,at,result){
    const point=new THREE.Vector3();
    let minFoot=Infinity,soles=0;
    root.updateWorldMatrix(true,true);
    root.traverseVisible(mesh=>{
      if(!mesh.geometry)return;
      const name=mesh.name;
      const key=mesh.userData.sole?'feet':name==='rat:tail'?'tail':
        (name.endsWith(':coat')||name.endsWith(':face')||name==='nose'||name==='jaw')?'skin':null;
      if(!key)return;
      if(key==='feet')soles++;
      // updateWorldMatrix 不会刷新 SkinnedMesh 的逆绑定矩阵。测量当前姿态的皮肤。
      if(mesh.isSkinnedMesh)mesh.bindMatrixInverse.copy(mesh.matrixWorld).invert();
      const pos=mesh.geometry.attributes.position.array;
      for(let j=0;j<pos.length;j+=3){
        point.fromArray(pos,j);
        if(mesh.isSkinnedMesh)mesh.boneTransform(j/3,point);
        point.applyMatrix4(mesh.matrixWorld);
        if(point.y>root.position.y+.25)continue;
        const gap=point.y-at(point.x,point.z);
        if(!Number.isFinite(gap))continue;
        result.vertices++;
        if(key==='feet')minFoot=Math.min(minFoot,gap);
        if(gap< -result[key]){
          result[key]=-gap;
          if(-gap>=(result.worst?.depth||0))result.worst={depth:-gap,key,name,pose:result.poses,x:point.x,y:point.y,z:point.z};
        }
      }
    });
    if(soles!==4||!Number.isFinite(minFoot))throw Error('missing soles '+[soles,root.name,root.position.x,root.position.z]);
    result.poses++;result.highestFootGap=Math.max(minFoot,result.highestFootGap);
  }
  const valid=s=>s.vertices>100&&names.every(k=>s[k]<.001);
  function place(id){
    rat.inv=500;G.evtNext=9999;
    if(!fixed[id]){
      fixture.inspectStreet(id);
      return;
    }
    const [x,z,ang,h]=fixed[id];
    move(x,z);rat.ang=ang;C3.yaw=-ang-Math.PI*.5;C3.pitch=.33;C3.snap();
    const dx=Math.cos(ang),dz=Math.sin(ang);
    frame([x+.21*dx-1.48*dz,h+.42,z+.21*dz+1.48*dx],
      [x-.084*dx,h+.106,z-.084*dz],31);
  }
  function inspect(id){
    const result=stat();
    (samples.footing??={})[id]=result;
    let at=rat.deck?(x,z)=>CR3.deckYAt(rat.deck.h,x,z)??rat.deck.y:street;
    if(id==='road_curb'){
      const audit=fixture.audit();
      samples.pavement=audit;
      check(audit.street>1000&&audit.deck>100&&audit.overpasses>0&&audit.bad===0,'road surfaces and independent layers',audit.samples);
    }
    if(fixed[id]){
      const p=fixedMesh(id),[x,z,,expected]=fixed[id];
      result.top=p.at(x,z);result.sampled=street(x,z);result.expected=expected;
      check(Math.abs(result.top-expected)<.001&&Math.abs(result.sampled-result.top)<.001,'real tread height '+id,result);
      at=p.at;
    }
    if(id==='road_ramp'){
      // 高架坡上，直立靠后爪承重，嗅地时吻部与前爪不能穿过车道。
      const model=playerModel('rat'),body=model.group;
      const {x,z,y}=rat.deck;
      try{
        for(const action of ['sitUp','sniff']){
          const metric=stat();
          model.preview(action);
          for(let i=0;i<38;i++){
            body.position.set(x,y,z);
            body.rotation.set(0,Math.PI/2-rat.ang,0);
            model.update({x:x*TILE,y:z*TILE,ang:rat.ang,vx:0,vy:0},1/32);
            CONTACT3.fitStreet(body,model.feet);
            model.fitTail(CONTACT3.fitTail);
            if(i>=14)assess(body,at,metric);
          }
          samples.footing[action]=metric;
          check(valid(metric)&&metric.highestFootGap<.012,'weight bearing paws on ramp '+action,metric);
        }
      }finally{model.dispose();}
    }
    const root=actor();
    assess(root,at,result);
    check(root.visible&&valid(result)&&result.highestFootGap<.026,'planted feet and body '+id,result);
  }
  function sweep(){
    const save=rat.hero,results=samples.traversal={};
    const line=fixture.roadPoint(CITY3D.roads.find(r=>r.id==='art-core-ns'),72);
    const paths=[[line.x,line.z,line.ang,street,'kerb']];
    for(const id of ['wash','stripe','slope','plant_walk','pier_arrow']){
      const [x,z,ang]=fixed[id],p=fixedMesh(id);
      paths.push([x,z,ang,p.at,id]);
    }
    try{
      for(const id of ['rat','hamster','capybara']){
        rat.hero=id;
        const model=playerModel(id),root=model.group,log=results[id]={};
        try{
          for(const [x,z,heading,at,label] of paths){
            const s=log[label]=stat();
            for(const turn of [0,Math.PI+.41]){
              const ang=heading+turn,dx=Math.cos(ang),dz=Math.sin(ang);
              for(let i=-10;i<=10;i++){
                const u=x+dx*(.039*i+.009),v=z+dz*(.039*i+.009);
                root.position.set(u,street(u,v),v);
                root.rotation.set(0,Math.PI/2-ang,0);
                model.update({x:u*TILE,y:v*TILE,vx:dx*87,vy:dz*87,ang},.021);
                CONTACT3.fitStreet(root,model.feet);model.fitTail?.(CONTACT3.fitTail);
                assess(root,at,s);
              }
            }
            check(s.poses===42&&valid(s),id+' across '+label,s);
          }
        }finally{model.dispose();}
      }
    }finally{rat.hero=save;}
  }
  let ship;
  function transit(r,b){
    const log=samples.onboard??={boarding:stat(),deck:stat(),landing:stat()};
    const onRamp=!r||r.v>TIDE_FERRY.deck.edge-.05;
    const label=onRamp?(b.berth===1?'landing':'boarding'):'deck';
    ship??=find('F · 潮声号');
    const root=actor(),p=patch(root.position.x,root.position.z,1.18);
    const top=TIDE_FERRY.deck.y+b.y+.013;
    p.add(ship,top);
    if(onRamp){
      p.add(ship.getObjectByName('跳板'),top);
      p.add(find(ports[b.berth].name+' · F'),.21);
    }
    assess(root,p.at,log[label]);
  }
  function land(){
    for(const label of ['boarding','deck','landing']){
      const s=samples.onboard?.[label];
      check(s&&valid(s)&&s.poses>=5,'moving tread '+label,s);
    }
  }
  // The bridge is a street model but the hallway is an interior. Read
  // both sets of submitted faces in their active world transforms.
  const sampled=new Set();
  function t1(g,u,v,previous){
    if(!previous||Math.abs(previous.z-v)<.04)return;
    const mark=[20.87,22.5,26,33.33,36.66,40.57,41.4,41.94,42.12,44.4,48.35,
      50.19,50.45,50.7,52.6,56.79,58.86,59.09,60.02,61.7,64.8].find(z=>Math.abs(z-v)<.164);
    if(!mark)return;
    const id=g.id+' / '+mark+' / '+(previous.z<v);
    if(sampled.has(id))return;
    sampled.add(id);
    const r=actor(),room=CITYGAME.current().plan,base=room.floorY;
    const key=g.id+' / 廊桥';
    const t=samples.jetway??={};
    const log=t[g.id]??=stat(),p=patch(r.position.x,r.position.z,1.08);
    if(v<43.45||v>=58.33)p.add(find('白帆机场 T1 / '+room.programLabel),base+.056,true);
    if(v>40.95&&v<62.77)p.add(find(key),base+.056);
    if(Math.abs(v-50.45)<.45&&log.pier==null){
      const top=p.at(room.x0+g.x,room.y0+50.45);
      const delta=top-(base-TIDE_T1.drop*.5);
      log.pier=delta;
      check(delta>.005&&delta<.023,'clear over bridge support '+g.id,delta);
    }
    assess(r,p.at,log);
  }
  function t1Done(g){
    const s=samples.jetway?.[g.id];
    check(s&&s.poses>=29&&valid(s)&&s.pier>.005&&s.pier<.023,'soles on actual gate / sleeve / cabin '+g.id,s);
    if(g.id==='01'){
      const lower=find('候机楼透景 0');
      let top=-Infinity;
      for(const m of lower?.children||[]){
        const vertices=m.geometry?.attributes.position.array;
        if(vertices)for(let j=1;j<vertices.length;j+=3)top=Math.max(top,vertices[j]+m.position.y);
      }
      samples.arrivalsCeiling=top;
      check(top>4&&top<TIDE_SITE.terminal.storey-.27,'arrivals pillars below the departures slab',top);
    }
  }
  return {place,inspect,sweep,transit,land,t1,t1Done};
};
