// A bounded pool, one site for each destroyed airframe, not one per blast.
// All bodies start in the exact flight pose. Physics and the HUD continue
// to use street coordinates. Only the individual pieces use the impact axes.
const TIDE_WRECKAGE=(()=>{
  'use strict';
  const {Kit,branch,PI}=TIDE_KIT;
  const V=THREE.Vector3,Q=THREE.Quaternion,M=THREE.Matrix4;
  const matrix=new M(),inv=new M(),xyz=new V(),normal=new V(),q=new Q(),axis=new V(),turn=new THREE.Euler();
  const colour=new THREE.Color(),sizes=new V();
  const slots=[],templates=[];
  let truss;
  const hot=new THREE.MeshBasicMaterial({toneMapped:false}),steel=new THREE.MeshStandardMaterial({roughness:.64,metalness:.38});
  const chips=[0xbbc7c3,0xe0e3df,0x35414a,0x14435d,0xd3a469,0x1a2629,0x88979b,0x397982];
  const gravel=[0x353737,0x3f3832,0x7e7465,0x523c31,0x232327];
  const pad=new THREE.CircleGeometry(.5,20).rotateX(-PI/2);
  const shade=new THREE.MeshBasicMaterial({transparent:true,opacity:.245,depthWrite:false,side:THREE.DoubleSide});
  const limit=210;
  let scene,count=0;
  function prepare(parent){
    if(scene)return;
    scene=parent;
    TIDE_IMPACT_SITE.prepare();
    TIDE_BROKEN_JET.prepare();
    const plate=new Kit(new THREE.Group(),0);
    plate.panel([[-.52,0,-.43],[.48,0,-.32],[.49,0,.5],[-.15,0,.42],[-.51,0,.28]],[0,1,0],.12,0xffffff,'metal');
    plate.panel([[-.52,0,-.43],[-.31,.62,-.62],[.35,.26,-.48],[.48,0,-.32]],[0,.5,1],.06,0xffffff,'metal');
    templates.push(plate.finish().children[0].geometry,new THREE.BoxGeometry(),new THREE.DodecahedronGeometry(.61,0));
    // Broken sections of the boarding bridge keep their trusses and floor.
    const frame=new Kit(new THREE.Group(),0);
    frame.box(0,-1.03,0,2.23,.24,5.55,0x304851,'metal');
    for(const s of [-1,1]){
      frame.box(s*1.1,.95,0,.133,.16,5.64,0x889a9e,'metal');
      for(let j=-2;j<=2;j+=2)frame.beam([s*1.1,-1,j-.75],[s*1.1,.94,j+.23],.078,0x536470);
      frame.box(s*1.1,0,-1.61,.057,1.59,1.72,0x465e64,'pane');
    }
    frame.box(-.23,1.04,-.7,2.16,.11,3.78,0x9fadaa,'metal',0,.04,-.11);
    truss=frame.finish();
  }
  function batch(root,geometry,n,material=steel){
    const mesh=new THREE.InstancedMesh(geometry,material,n);
    mesh.frustumCulled=false;mesh.count=0;mesh.castShadow=material===steel;mesh.receiveShadow=material!==shade;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0,colour);root.add(mesh);
    return mesh;
  }
  function allocate(i){
    const root=branch(scene,'事故现场 '+(i+1)),site=TIDE_IMPACT_SITE.make(root);
    const pieces=TIDE_BROKEN_JET.designs.map(d=>{
      const mesh=d.group.clone(true),owner={type:'airframeDebris',core:true,_hidden:true};
      root.add(mesh);
      return {d,mesh,owner,contact:d.box?CONTACT3.trackingPart(owner,...d.box):null,
        v:new V(),spin:new V(),resting:new Q()};
    });
    const fragments=templates.map(g=>batch(root,g,limit));
    const tails=batch(root,templates[1],limit,hot);
    const shadows=batch(root,pad,pieces.length*2,shade);
    const spans=Array.from({length:3},()=>{const m=truss.clone(true);root.add(m);return m;});
    return {root,site,pieces,fragments,tails,shadows,spans,index:i,debris:[],bridge:[]};
  }
  function toWorld(a,v){
    const o=a.root.position;
    return {x:o.x+a.c*v.x+a.s*v.z,y:o.y+v.y,z:o.z-a.s*v.x+a.c*v.z,base:o.y,scope:'street'};
  }
  function prepareBody(a,frame){
    const e=frame.elements;
    a.yaw=Math.atan2(e[8],e[10]);a.c=Math.cos(a.yaw);a.s=Math.sin(a.yaw);
    a.root.position.set(e[12],a.lip.base,e[14]);a.root.rotation.y=a.yaw;a.root.updateMatrix();
    inv.copy(a.root.matrix).invert();
    matrix.multiplyMatrices(inv,frame);q.setFromRotationMatrix(matrix);
    for(const p of a.pieces){
      const {mesh,d}=p;
      mesh.position.copy(d.pivot).applyMatrix4(matrix);
      mesh.quaternion.copy(q);
      p.v.copy(d.velocity);p.spin.copy(d.spin);
      p.bounces=0;p.sleep=false;p.owner._hidden=true;
    }
    for(const m of [...a.fragments,a.tails,a.shadows])m.count=0;
    a.bridge.length=0;
    for(const [j,m] of a.spans.entries()){
      m.visible=j+1<a.links.length;
      if(!m.visible)continue;
      const u=a.links[j],v=a.links[j+1],dx=v.x-u.x,dz=v.z-u.z;
      m.position.set((u.x+v.x)*.5,(u.y+v.y)*.5,(u.z+v.z)*.5).applyMatrix4(inv);
      m.scale.z=Math.hypot(dx,dz)/5.8;
      m.rotation.set(0,Math.atan2(dx,dz)-a.yaw,0,'YXZ');
      a.bridge.push({m,vy:0,bounces:0});
    }
  }
  function throwFragments(a){
    let seed=(Math.abs(a.root.position.x*391+a.root.position.z*261)|0)+1;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const n=[90,134,174,limit][DAY3.fx]||134;
    a.debris.length=0;
    for(let i=0;i<n;i++){
      const stone=i%4===0,kind=stone?2:i%3===1?1:0;
      const t=i*2.399+rand()*.6,dx=Math.cos(t),dz=Math.sin(t),launch=rand();
      const big=!stone&&i%7===1;
      const len=stone?.24+rand()*.79:big?1.6+rand()*1.44:.42+rand()*1.13;
      const v=5+rand()*9+(big?2:0);
      const pos=new V(dx*(stone?3.7:1.36),stone?.33:.65+rand()*2.2,
        stone?dz*4+a.site.crater.position.z:rand()*25-10.8);
      const velocity=new V(dx*v,3.9+launch*11.48,dz*v-a.distance*.49);
      const scale=kind===0?new V(len,.27*len,len*(.45+rand()*.4)):
        kind===1?new V(len,.141,.17):new V(len,len*(.37+rand()*.45),len*.82);
      const palette=stone?gravel:chips;
      a.debris.push({kind,pos,velocity,scale,colour:palette[Math.floor(rand()*palette.length)],
        roll:rand()*PI,spin:4+rand()*9,yaw:t,age:-(i%5)*.071-rand()*.18,bounces:0,
        hot:!stone&&i%3===0&&launch>.34,ground:.035+scale.y*.46});
    }
  }
  function hold(frame,lip,options={}){
    const index=count++,a=slots[index]??=allocate(index);
    a.lip={...lip,base:lip.base??.03,scope:'street'};
    a.skid=options.skid||1.14;
    a.distance=options.distance??Math.min(7.5,Math.max(0,(options.speed||0)*.5));
    a.moving=!!options.skid;
    a.frame=frame.clone();
    a.links=options.links||[];
    a.age=0;a.lastSlide=0;a.nextClank=.29;a.pending=true;a.rest=false;
    a.root.visible=WRECK3.layer()==='street';
    a.site.crater.visible=a.site.track.visible=false;
    a.debris.length=0;
    prepareBody(a,frame);
    return a;
  }
  function ignite(a){
    if(!a.pending)return;
    a.pending=false;
    const hull=TIDE_JET_HAZARD.aircraftHull(a.frame,a.lip.base);
    const centre=xyz.set(a.lip.x,a.lip.base,a.lip.z).applyMatrix4(inv.copy(a.root.matrix).invert());
    a.site.crater.position.set(centre.x*.62,0,centre.z*.64);
    a.site.crater.visible=true;
    a.site.track.position.z=-5.2;
    TIDE_IMPACT_SITE.reveal(a.site,0,0);
    throwFragments(a);
    WRECK3.aircraftBlast(a.lip,hull,a.links,a.moving);
    return hull;
  }
  function rupture(frame,lip,options){return ignite(hold(frame,lip,options));}
  function contact(a,p){
    if(!p.contact)return;
    const world=toWorld(a,p.mesh.position);
    axis.set(0,0,1).applyQuaternion(p.mesh.quaternion);
    const yaw=a.yaw+Math.atan2(axis.x,axis.z);
    if(p.owner._hidden&&!G.inBuilding&&!G.floor&&!a.moving){
      // Do not cage a surviving player under a slab as it settles.
      const x=rat.x/TILE-world.x,z=rat.y/TILE-world.z,c=Math.cos(yaw),s=Math.sin(yaw);
      if(Math.abs(c*x-s*z)<p.d.box[0]/2+.49&&Math.abs(s*x+c*z)<p.d.box[1]/2+.49)return;
    }
    p.owner._hidden=false;
    world.y=a.root.position.y+p.d.box[2]*.51;
    p.contact(world,yaw);
  }
  function integrate(a,p,dt,slide){
    if(p.sleep){
      if(p.owner._hidden&&p.contact)contact(a,p);
      return;
    }
    const {d,mesh,v,spin}=p,at=mesh.position;
    at.x+=v.x*dt;at.z+=v.z*dt-slide*d.drift;
    v.y-=9.81*dt;at.y+=v.y*dt;
    turn.set(spin.x*dt,spin.y*dt,spin.z*dt,'YXZ');
    mesh.quaternion.premultiply(q.setFromEuler(turn)).normalize();
    if(p.bounces)mesh.quaternion.slerp(p.resting,1-Math.exp(-dt*2.9));
    normal.set(0,1,0).applyQuaternion(q.copy(mesh.quaternion).invert());
    let base=0;
    for(const pt of d.support)base=Math.max(base,-normal.dot(pt));
    if(at.y<=base+.02){
      at.y=base+.02;
      if(v.y< -1.6){
        if(p.bounces++===0){
          // A long wing settles on the skin rather than balancing on its tip.
          const yaw=turn.setFromQuaternion(mesh.quaternion,'YXZ').y;
          p.resting.setFromEuler(turn.set(d.pitch,yaw+d.spin.y*.24,d.roll,'YXZ'));
          if(WRECK3.layer()==='street'){
            const hit=toWorld(a,at);hit.y=hit.base+.09;
            WRECK3.plume(hit,'dust',1.19,d.box?2.16:1.41);
            WRECK3.scatter(hit,'fire',9,1.09);
            if(a.age>a.nextClank&&Math.hypot(hit.x-rat.x/TILE,hit.z-rat.y/TILE)<44){
              a.nextClank=a.age+.18;
              AU.playEvent(d.box?'hit':'clank',{what:'metal',x:hit.x*TILE,y:hit.z*TILE,gain:.42});
            }
          }
        }
        v.y=-v.y*(d.box?.2:.31);
        v.x*=.54;v.z*=.54;spin.multiplyScalar(.47);
      }else if(v.y<=0){
        v.y=0;
        const drag=Math.exp(-dt*5);
        v.x*=drag;v.z*=drag;spin.multiplyScalar(drag);
      }
      if(a.age>2.67&&v.lengthSq()<.012&&spin.lengthSq()<.02){
        p.sleep=true;contact(a,p);
      }
    }
  }
  function advanceDebris(a,dt){
    for(const p of a.debris){
      if(p.sleep)continue;
      p.age+=dt;
      if(p.age<0)continue;
      const {pos,velocity:v}=p;
      v.y-=9.81*dt;
      const drag=Math.exp(-dt*.26);
      v.x*=drag;v.z*=drag;
      pos.addScaledVector(v,dt);
      p.roll+=p.spin*dt;
      if(pos.y<=p.ground&&v.y<=0){
        pos.y=p.ground;
        v.y*=-.32;v.x*=.55;v.z*=.55;p.spin*=.41;
        if(++p.bounces>=3||v.y<.74){p.roll=0;p.sleep=true;}
      }
    }
  }
  function put(mesh,p,rotation,scale,tint){
    mesh.setMatrixAt(mesh.count,matrix.compose(p,rotation,scale));
    mesh.setColorAt(mesh.count++,colour.set(tint));
  }
  // Keep the contact patches at long camera distances too, beyond the
  // engine's shadow cascade. Only the pieces near pavement cast these.
  function groundShadows(a){
    const m=a.shadows;
    m.count=0;
    for(const p of a.pieces){
      const {mesh,d}=p,at=mesh.position,wing=Math.abs(d.pivot.x)>7;
      const w=d.box?.[0]??(wing?12.3:1.32),depth=d.box?.[1]??(wing?3.21:1.84);
      const gap=at.y-(d.box?.[2]||1)*.5;
      if(gap>=2.42)continue;
      const scale=p.sleep?1:Math.min(1,1-gap/2.42);
      axis.set(0,0,1).applyQuaternion(mesh.quaternion);
      const yaw=Math.atan2(axis.x,axis.z)-(wing?Math.sign(d.pivot.x)*.34:0);
      q.setFromAxisAngle(normal.set(0,1,0),yaw);
      xyz.set(at.x,.039,at.z);
      put(m,xyz,q,sizes.set(w*1.24*scale,1,depth*1.1*scale),0x10191d);
      xyz.y+=.002;
      put(m,xyz,q,sizes.set(w*.83*scale,1,depth*.93*scale),0x111313);
    }
    if(m.count){m.instanceColor.needsUpdate=true;m.instanceMatrix.needsUpdate=true;}
  }
  function drawDebris(a){
    const list=a.fragments;
    for(const m of [...list,a.tails])m.count=0;
    for(const p of a.debris){
      if(p.age<0)continue;
      q.setFromEuler(turn.set(p.roll*.53,p.yaw,p.roll,'YXZ'));
      put(list[p.kind],p.pos,q,p.scale,p.colour);
      if(p.hot&&!p.bounces&&p.age<1.87){
        const s=Math.min(1,p.age*6,(1.87-p.age)*2),v=p.velocity;
        const len=.136*s;
        xyz.copy(p.pos).addScaledVector(v,-len*.5);
        q.setFromUnitVectors(axis.set(0,0,1),normal.copy(v).normalize());
        put(a.tails,xyz,q,sizes.set(.086*s,.074*s,len*v.length()),p.age<.57?0xffe4a1:0xff7325);
      }
    }
    for(const m of [...list,a.tails])if(m.count){
      m.instanceColor.needsUpdate=true;m.instanceMatrix.needsUpdate=true;
    }
  }
  function step(a,dt){
    a.age+=dt;
    const k=Math.min(1,a.age/a.skid),slide=a.distance*k*(2-k);
    TIDE_IMPACT_SITE.reveal(a.site,a.age,slide);
    for(const p of a.pieces)integrate(a,p,dt,slide-a.lastSlide);
    a.lastSlide=slide;
    for(const b of a.bridge){
      if(b.bounces>=2)continue;
      const m=b.m;
      b.vy-=9.81*dt;m.position.y+=b.vy*dt;
      m.rotation.z+=dt*.47;m.rotation.y+=dt*.13;
      if(m.position.y<1.33){m.position.y=1.33;b.vy*=-.22;b.bounces++;}
    }
    advanceDebris(a,dt);
  }
  function update(dt){
    const outside=WRECK3.layer()==='street';
    for(let i=0;i<count;i++){
      const a=slots[i],o=a.root.position;
      a.root.visible=outside&&Math.hypot(rat.x/TILE-o.x,rat.y/TILE-o.z)<224;
      if(a.pending||!dt)continue;
      if(a.rest){
        a.age+=dt;
        if(a.root.visible)for(const p of a.pieces)if(p.contact&&p.owner._hidden)contact(a,p);
        continue;
      }
      for(let remaining=dt;remaining>1e-7;remaining-=1/90)step(a,Math.min(remaining,1/90));
      if(a.age>5.65){
        a.rest=true;
        for(const p of a.pieces){p.sleep=true;contact(a,p);}
        for(const p of a.debris){p.sleep=true;p.roll=0;p.pos.y=p.ground;}
      }
      groundShadows(a);drawDebris(a);
    }
  }
  function burning(rows){
    if(!count||WRECK3.layer()!=='street')return rows;
    const spots=[];
    for(let i=count-1;i>=0;i--){
      const a=slots[i];
      if(a.pending||a.age>32)continue;
      for(const [j,p] of a.pieces.entries()){
        const fire=p.d.flame;
        if(!fire)continue;
        const strength=Math.min(1,(a.age-.11-.019*j)*3,(32-a.age)*.32);
        if(strength<=0)continue;
        const local=xyz.set(fire[0],fire[1],fire[2]).applyQuaternion(p.mesh.quaternion).add(p.mesh.position);
        const pos=toWorld(a,local);
        if(Math.hypot(pos.x-rat.x/TILE,pos.z-rat.y/TILE)>78)continue;
        // Negative IDs never produce a floating pavement decal.
        spots.push([-(i*32+j+1),pos.x,Math.max(pos.base+.04,pos.y),pos.z,fire[3],strength]);
      }
    }
    return spots.concat(rows).slice(0,24);
  }
  function reset(){
    for(const a of slots){
      a.root.visible=false;
      for(const p of a.pieces)p.owner._hidden=true;
    }
    count=0;
  }
  function markers(){
    const points=[];
    for(let i=0;i<count;i++){
      const a=slots[i],p=toWorld(a,a.pieces[0].mesh.position);
      points.push([p.x,p.z,a.yaw,0,true]);
    }
    return points;
  }
  function stats(){
    return slots.slice(0,count).map(a=>({sections:a.pieces.length,landed:a.pieces.filter(p=>p.sleep).length,
      panels:a.debris.length,settled:a.debris.filter(p=>p.sleep).length,crater:a.site.crater.visible,
      track:a.lastSlide,bridge:a.bridge.length,visible:a.root.visible,age:a.age}));
  }
  return {prepare,hold,ignite,rupture,update,burning,reset,markers,stats};
})();
