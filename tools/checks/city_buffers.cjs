// Exactness checks for the CPU optimizations exercised by profile_city.py.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=name=>fs.readFileSync(path.resolve(__dirname,'../..',name),'utf8');

function checkWarmViews(){
  const script=source('src/render/submit/pipelines.js');
  const shapes=new Map();
  let batch;
  const context={SURFACE3:{detail:()=>0},__bridge(code,...args){
    if(code===1)shapes.set(args[0],args[2]);
    if(code===5)batch=args;
  }};
  const warm=vm.runInNewContext(script+'\nshaderPipelines(()=>{})',context);
  for(const [innerWidth,innerHeight] of [[1360,850],[1920,1080],[1024,768],[900,900],[900,1600],[3440,1440],[5120,1080]]){
    Object.assign(context,{innerWidth,innerHeight});
    warm(true);
    const [q,length,planes]=batch;
    assert.equal(q.length,length);
    assert.ok(length>340*20);
    for(let i=0;i<length;i+=20){
      const pos=shapes.get(q[i+1]);
      for(let j=0;j<pos.length;j+=3){
        const x=q[i+16]+q[i+4]*pos[j],y=q[i+17]+q[i+9]*pos[j+1],z=q[i+18]+q[i+14]*pos[j+2];
        const half=-z*Math.tan(Math.PI/6);
        assert.ok(Math.abs(y)<half&&Math.abs(x)<half*innerWidth/innerHeight,'offscreen warmup probe '+i/20);
        if((q[i+3]&3)===3)assert.ok(Math.hypot(x,y,z)<planes[30],'outside shadow range');
      }
    }
    warm(false);
    assert.equal(batch[1],0);
  }
}

function checkPipe(){
  const chunks=[];
  let calls=0;
  // Force partial writes on the packet length, record header and byte views.
  function writevSync(fd,views){
    assert.equal(fd,1);
    let left=[1,2,7,13,4096,65537][Math.min(5,calls++)],written=0;
    for(const view of views){
      const n=Math.min(view.byteLength,left);
      chunks.push(Buffer.from(view.subarray(0,n)));
      written+=n;
      if(!(left-=n))break;
    }
    return written;
  }
  const pipe={writevSync,writeSync:(fd,b,at,n)=>writevSync(fd,[b.subarray(at,at+n)])};
  const host=source('native/desktop.cjs');
  const {bridge,flush}=vm.runInNewContext(host.slice(0,host.lastIndexOf('run();'))+'({bridge,flush})',
    {Buffer,setImmediate,require:name=>name==='node:fs'?pipe:require(name)});
  const array=Float32Array.from({length:180008},(_,i)=>i*.03125);
  const pixels=Uint8Array.from({length:700000},(_,i)=>i%241);
  const records=[[2,1.5,null,'潮'],[1,42,0,array.subarray(7,180001),array.subarray(13,91),null,-5],
    [3,7,128,128,pixels.subarray(19)],[4,9,1,2,array,null,3,pixels],[5,array,17,null]];
  // Reference encoding doesn't depend on how writes are divided into packets.
  const reference=[];
  for(const [code,...args] of records){
    if(code===1)calls=0;
    bridge(code,...args);
    if(code===4){args[3]=array.subarray(0,32);args[6]=pixels.subarray(0,2);}
    if(code===5)args[0]=array.subarray(0,17);
    reference.push(Buffer.from([code,args.length]));
    for(let arg of args){
      if(typeof arg==='string')arg=Buffer.from(arg);
      const size=Buffer.alloc(4);
      if(arg?.byteLength){
        size.writeUInt32LE(arg.byteLength);
        reference.push(size,Buffer.from(arg.buffer,arg.byteOffset,arg.byteLength));
      }else{
        const value=Buffer.alloc(8);
        value.writeDoubleLE(arg??0);
        reference.push(size,value);
      }
    }
  }
  flush();
  const out=Buffer.concat(chunks),bytes=[];
  for(let at=0;at<out.length;){
    const n=out.readUInt32LE(at);
    at+=4;
    assert(n>0&&at+n<=out.length);
    bytes.push(out.subarray(at,at+n));
    at+=n;
  }
  assert(Buffer.concat(bytes).equals(Buffer.concat(reference)),'Non-identical binary scene records');
}

const ctx=vm.createContext({});
for(const file of ['vendor/three.min.js','src/core/math.js','src/sim/roads/damage.js','src/render/submit/lod.js',
  'src/render/roads/damage.js','src/render/visibility.js','src/worldgen/parts.js',
  'src/render/kit.js','src/render/submit/profiles.js','src/render/submit/buffers.js','src/render/submit/visibility.js']){
  vm.runInContext(source(file),ctx,{filename:file});
}
const {THREE,RoadCuts:cuts,RoadRubble:rubble,PartIndex:parts,actorVisibility}=vm.runInContext(
  '({THREE,RoadCuts,RoadRubble,PartIndex,actorVisibility})',ctx);
const {scene}=ctx.R3={scene:new THREE.Scene()};

function checkRings(){
  const form=vm.runInContext(source('src/render/form.js')+'\nFORM3',ctx);
  const points=[new THREE.Vector3(0,0,0),new THREE.Vector3(0,2,0)];
  const paint=(i,cx,cy)=>[i,cx,cy];
  const loft=()=>form.loft('y',[[0,2,1],[1,1,3]],4,.8,paint);
  const tube=()=>form.tube(points,.2,4,true);
  const a=loft(),b=tube();
  assert.equal(a.index.count,36);
  assert.equal(b.index.count,24);
  assert.deepEqual([...a.index.array.slice(24)],[8,10,9,8,11,10,12,13,14,12,14,15]);
  assert.deepEqual([...a.index.array.slice(0,24)],[...b.index.array]);
  assert.deepEqual([...a.attributes.uv.array.slice(0,16)],[...b.attributes.uv.array]);
  assert.deepEqual([...a.attributes.uv.array.slice(16,20)],[1,.5,.5,1]);
  for(const [g,build] of [[a,loft],[b,tube]]){
    const indices=[...g.index.array],uv=[...g.attributes.uv.array];
    g.index.setX(0,17);
    g.attributes.uv.setXY(0,-1,-1);
    const fresh=build();
    assert.deepEqual([...fresh.index.array],indices);
    assert.deepEqual([...fresh.attributes.uv.array],uv);
  }
  b.reshape(points,2);
  assert.notEqual(b.attributes.position.getX(0),tube().attributes.position.getX(0));
  const wide=form.tube(Array.from({length:512},(_,i)=>new THREE.Vector3(i,0,0)),.1,128);
  assert.equal(wide.index.array.BYTES_PER_ELEMENT,4);
  assert(wide.index.array.includes(65535));
}

function checkCraters(){
  const bridge={x:-50,z:20,y:14,bridge:true,dx:.8,dz:.6,r:3,half:4};
  const box=(x,z,w=.02)=>new THREE.Box3(new THREE.Vector3(x,0,z),new THREE.Vector3(x+w,3,z+w));
  const corner=box(-50+.8*2.99+.6*3.99,20+.6*2.99-.8*3.99);
  assert(!rubble.touches(corner));
  cuts.insert(bridge);
  assert(rubble.touches(corner),'rotated gap extends beyond its long axis');
  assert(!rubble.touches(box(700,300,52)),'unrelated street walls remain available');
  assert.equal(cuts.gap(-49,21,14),bridge);
  assert.equal(cuts.height(-50,20,14),14);
  assert(!cuts.near(-50,20,20));
  for(const [x,z,r] of [[-4.1,10.6,2],[-5,12,1.5],[80,-90,1.1]]){
    const crater=cuts.crater(x,0,z,r,1.3);
    cuts.insert(crater);
    rubble.insert(crater,()=>{});
  }
  assert.equal(scene.children.length,2);
  assert(rubble.touches(box(80+1.19*1.1,-90)),'cover the final crater even while it grows');
  assert(!rubble.touches(box(40,5)),'a gap between separate craters stays intact');
  const reference=new THREE.BufferGeometry();
  for(let i=0;i<36;i++){
    const old=rubble.cuts(),front=cuts.edgeRevision,revision=cuts.revision;
    cuts.settle(1/60);
    rubble.settle();
    assert.equal(old===rubble.cuts(),front===cuts.edgeRevision);
    if(i===25)assert(front===cuts.edgeRevision&&revision!==cuts.revision);
    for(const {geometry:g} of scene.children){
      reference.setAttribute('position',g.attributes.position);
      reference.setIndex(g.index);
      reference.deleteAttribute('normal');
      reference.computeVertexNormals();
      const bytes=geo=>Buffer.from(geo.attributes.normal.array.buffer);
      assert(bytes(g).equals(bytes(reference)),'Crater normal mismatch in frame '+i);
      reference.computeBoundingSphere();
      assert(g.boundingSphere.equals(reference.boundingSphere),'Crater bounds mismatch in frame '+i);
    }
    for(let step=-70;step<=70;step++){
      const x=-5+step*.09,z=11+Math.cos(step);
      let y=0,site=null;
      for(const cut of cuts.sites)if(!cut.bridge){
        const d=cuts.distance(cut,x,z);
        if(d<cut.front){
          y=Math.min(y,cuts.profile(cut,d));
          site??=cut;
        }
      }
      assert.equal(cuts.height(x,z,0),y);
      assert.equal(cuts.craterAt(x,z,0),site);
      const nearby=cuts.sites.some(c=>!c.bridge&&Math.abs(x-c.x)<1.2*c.r+1&&Math.abs(z-c.z)<1.2*c.r+1);
      assert.equal(cuts.near(x,z,1),nearby);
    }
  }
  cuts.reset();rubble.reset();
  assert.equal(cuts.gap(-49,21,14),null);
  assert.equal(cuts.craterAt(-5,12,0),null);
  assert.equal(rubble.cuts().length,0);
  assert(!rubble.touches(corner)&&!rubble.touches(box(80,-90)));
  assert.equal(scene.children.length,0);
}

function checkIndex(){
  const all=[];
  for(let i=0;i<50;i++){
    const o=parts.asset('prop',i%3?'dynamic':'street');
    parts.bounds(o,i-20,0,i%5,9,2,6);
    all.push(o);
  }
  parts.commit();
  function match(){
    for(let x=-27;x<35;x+=2){
      const get=dynamic=>parts.collect(x,-3,x+5,6,'street',o=>o.family==='dynamic',[],dynamic);
      assert.deepEqual(get(true),get(false));
    }
  }
  match();
  all[5]._hidden=true;all[11].broken=true;
  for(let i=0;i<all.length;i+=2)parts.unindex(all[i]);
  match();
  for(const o of all)parts.unindex(o);
  match();
}

function checkCamera(){
  const cam=new THREE.PerspectiveCamera(60,1,.2,50);
  const inView=actorVisibility(1,()=>cam,()=>0);
  for(let step=0;step<10;step++){
    cam.rotation.y+=.32;
    cam.updateMatrixWorld();
    for(const fov of [60,30,85]){
      cam.fov=fov;cam.updateProjectionMatrix();
      const frustum=new THREE.Frustum().setFromProjectionMatrix(
        new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      for(let i=-20;i<=20;i++){
        const point=new THREE.Vector3(i,.24,-8);
        assert.equal(inView(i,-8),frustum.intersectsSphere(new THREE.Sphere(point,.85)));
      }
    }
  }
}

function checkInstances(){
  const projection=vm.runInContext('ModelProjection',ctx);
  ctx.innerHeight=850;
  const cam=new THREE.PerspectiveCamera(60,1,.2,500);
  const shape=new THREE.BoxGeometry();
  shape.computeBoundingSphere();
  shape.lods=[{pixels:40,geometry:shape},{pixels:0,geometry:new THREE.BoxGeometry()}];
  const make=()=>new THREE.InstancedMesh(shape,new THREE.MeshBasicMaterial(),6);
  const cached=make(),direct=make();
  direct.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  function sample(mesh,indoor=false){
    const out=[];
    const submit=(o,g,rows=o)=>out.push([g===shape,Array.from(rows.instanceMatrix.array.subarray(0,16*rows.count))]);
    // The caster at x=-1 projects into the view. A wall hides the far
    // side of the room, even for objects inside the camera frustum.
    const visible=(sphere,cast)=>sphere.center.x>=(cast?-1:0)&&(!indoor||sphere.center.x<2);
    projection.draw(mesh,cam,submit,visible,indoor?null:x=>x>=0);
    const main=out.length;
    projection.visibleInstances(mesh,submit,visible);
    return {out,main};
  }
  for(const cast of [false,true])for(const count of [4,5,1,6,4,5]){
    for(const mesh of [cached,direct]){
      mesh.castShadow=cast;
      mesh.count=count;
      for(let i=0;i<6;i++)mesh.setMatrixAt(i,new THREE.Matrix4().makeTranslation(i-2,0,-(i+1)*10));
      mesh.instanceMatrix.needsUpdate=true;
    }
    for(let step=0;step<4;step++){
      for(const mesh of [cached,direct]){
        if(step===1||step===2){
          mesh.setMatrixAt(1,step===1?new THREE.Matrix4().makeScale(0,0,0):new THREE.Matrix4().makeTranslation(3,0,-6));
          mesh.instanceMatrix.needsUpdate=true;
        }
        mesh.position.x=step===3?-1:0;
        mesh.updateMatrixWorld(true);
      }
      const result=sample(cached);
      assert.deepEqual(result,sample(direct));
      assert.deepEqual(sample(cached,true),sample(direct,true));
      if(!step){
        const shown=result.out.slice(0,result.main).reduce((n,[,data])=>n+data.length/16,0);
        assert.equal(shown,count>4?count-(cast?1:2):count);
      }
    }
  }
}

function checkSkylineRows(){
  const projection=vm.runInContext('ModelProjection',ctx),eye=new THREE.PerspectiveCamera();
  const g=new THREE.BoxGeometry(),m=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial(),9);
  g.computeBoundingSphere();g.lods=[{pixels:0,geometry:g}];
  const world=new THREE.Matrix4();
  let calls=0;
  const read=m.getMatrixAt.bind(m);
  m.getMatrixAt=(i,result)=>{calls++;read(i,result);};
  function check(expected){
    let count=0;
    projection.draw(m,eye,(_,g,b=m)=>count+=b.count,()=>true,()=>true);
    assert.equal(count,expected);
    for(let i=0;i<m.count;i++){
      read(i,world);
      const values=m._lodBounds.rows,k=i*4;
      if(!world.elements[0]){assert.equal(values[k+3],-1);continue;}
      const sphere=g.boundingSphere.clone().applyMatrix4(world.premultiply(m.matrixWorld));
      assert.deepEqual(Array.from(values.subarray(k,k+4)),[...sphere.center.toArray(),sphere.radius]);
    }
  }
  const at=i=>new THREE.Matrix4().makeTranslation(i,i+.2,i+.4);
  const off=new THREE.Matrix4().makeScale(0,0,0);
  for(let i=0;i<9;i++)m.setMatrixAt(i,at(i));
  m.instanceMatrix.needsUpdate=true;
  check(9);assert.equal(calls,9);
  projection.setStaticMatrix(m,3,off);check(8);assert.equal(calls,10);
  projection.setStaticMatrix(m,3,at(31));check(9);assert.equal(calls,11);
  m.setMatrixAt(7,off);m.instanceMatrix.needsUpdate=true;
  projection.setStaticMatrix(m,3,at(32));check(8);assert.equal(calls,20);
  m.position.y=5;m.updateMatrixWorld(true);
  projection.setStaticMatrix(m,4,at(5));check(8);
  m.count=5;projection.setStaticMatrix(m,6,off);check(5);
  m.count=9;check(7);
}

function checkStopColors(){
  const box=()=>new THREE.BoxGeometry(),tex=()=>new THREE.Texture();
  const write=vm.runInNewContext(source('src/render/roads/furniture.js')+'\nstreetFurniture',{
    THREE,StreetCapacity:{MAX_STOPS:3,MAX_BENCH:1,MAX_CARS:1,PED_CAPACITY:1,WALK_Y:.1},
    StreetMesh:{PI:Math.PI,boxGeo:box,cylGeo:box,mergeGeos:box,busSignTexture:tex,radialTex:tex},
    busStationBoards:()=>()=>{},SURFACE3:{apply(){}}
  });
  const stops=[0,1,2].map(i=>({x:i,z:i*2,arrival:0}));
  const scene={meshes:{pedGeo:{bench:box()}},group:new THREE.Group(),benches:[],sites:{busStops:stops},simTime:0};
  const update=write(scene,{streetFurniture(){}});
  const {busSignMesh:sign,busPoolMesh:pool}=scene.meshes;
  const color=new THREE.Color();
  function same(i,active){
    for(const mesh of [sign,pool]){
      mesh.getColorAt(i,color);
      assert.equal(color.getHex(),active?0x8fffe0:mesh===sign?0xffd68a:0x5a8aa8);
    }
  }
  update(true);same(1,false);
  stops[1].arrival=.2;update(false);same(1,true);
  const version=sign.instanceColor.version,glow=pool.instanceMatrix.version;
  stops[1].arrival=.9;update(false);same(1,true);
  assert.equal(sign.instanceColor.version,version);
  assert(pool.instanceMatrix.version>glow);
  stops[0].broken=true;update(false);same(0,true);same(1,false);
  stops[0].broken=false;update(false);same(0,false);same(1,true);
  stops[1].arrival=0;
  for(let i=0;i<8;i++)update(false);
  same(1,false);
}

function checkParkStreams(){
  // Keep both views live until the bridge runs. A shared scratch for color
  // and normal would silently replace one of them during argument evaluation.
  const test=vm.createContext({CITYPARTS:{wrap:(_,__,fn)=>fn,finish(){}},TAU:2*Math.PI});
  for(const file of ['vendor/three.min.js','src/core/math.js','src/render/kit.js',
    'src/render/surfaces.js','src/render/parks/kit.js','src/render/submit/buffers.js'])
    vm.runInContext(source(file),test,{filename:file});
  const {Buf,F32}=vm.runInContext('({Buf:parkKit(()=>{}, {}, {}).Buf,F32:Float32Array})',test);
  const b=new Buf(false,true),n=9000;
  b.i=n*3;b.count=3;
  b.p=new F32(b.i);b.n=new F32(b.i);b.c=new F32(b.i);
  b.index.set([0,1,2]);b.finish=new Uint8Array(n).fill(20);
  for(let i=0;i<n;i++){
    b.n.set([i%12<4?-0:0,1,0],3*i);
    b.c.set([.1,Math.floor(i/6)/n,.8],3*i);
  }
  const expected=[b.n.slice(),b.c.slice()];
  const g=b.geo(true),{normal,color}=g.attributes;
  assert(normal._parkRuns&&color._parkRuns);
  assert.equal(g.attributes.uv.array.BYTES_PER_ELEMENT,1);
  assert.equal(g.attributes.uv.normalized,false);
  // Reuse the builder on a non-repeating block before touching the first one.
  b.i=n*3;b.count=3;
  for(let j=0;j<b.i;j++)b.n[j]=b.c[j]=j;
  const other=b.geo(true);
  assert(!other.attributes.normal._parkRuns&&!other.attributes.color._parkRuns);
  const seen=[];
  const bytes=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength);
  test.__bridge=(code,id,mode,p,nor,col,uv)=>{
    assert.equal(code,1);
    assert(bytes(nor).equals(bytes(expected[0])));
    assert(bytes(col).equals(bytes(expected[1])));
    assert.equal(uv.length,n*2);
    seen.push(id);
  };
  const {geometry}=test.sceneBuffers({track:(_,entry)=>entry});
  geometry(g,0,0,0,3,true);
  assert(normal._parkRuns&&color._parkRuns);
  const live=color.array;
  assert.equal(live,color.array);
  assert(bytes(live).equals(bytes(expected[1])));
  live[7]=expected[1][7]=.875;
  color.needsUpdate=true;
  geometry(g,0,0,0,3,true);
  assert.equal(seen.length,2);
  assert(!color._parkRuns&&normal._parkRuns);
  assert(bytes(normal.array).equals(bytes(expected[0])));
}

function checkStreetWalls(){
  const vis=vm.runInContext('VISIBILITY3',ctx),eye=new THREE.PerspectiveCamera();
  const view=new THREE.Frustum();view.planes[5].setComponents(0,0,-1,-.1);
  const box=(z,y0,y1,x=0)=>new THREE.Box3(new THREE.Vector3(x-1,y0,-z-.5),new THREE.Vector3(x+1,y1,-z));
  const low=box(10,-2,1),high=box(24,-.5,6),target=box(40,-2,6);
  const check=(a,b,focal=800)=>{
    vis.beginFrame(eye,view,focal);
    vis.wall(a);vis.wall(b);
    return vis.streetCovered(target,eye);
  };
  assert(!check(low,high,0)); // Full detail keeps the original nearest-wall test.
  assert(check(low,high)&&check(high,low));
  assert(!vis.streetCovered(box(15,-1,3),eye)); // Target in front of the second wall.
  assert(!vis.streetCovered(box(40,-2,11),eye)); // Rooftop still visible.
  assert(!check(low,box(24,-.5,6,1))); // A column on the left is uncovered.
  assert(!check(box(10,-2,-.3),high)); // A real vertical gap is never bridged.
  vis.beginFrame(eye,view,800);vis.wall(low);
  assert(!vis.streetCovered(target,eye)); // No stale wall after damage.

  // Only the opt-in scenery pass may omit a tiny strip of a distant object.
  // A low wall covering empty sky, an open plaza and a tall skyline stay visible.
  const ledge=box(30,-2,.61),far=box(400,-2,10);
  const behind=(focal,wall,target,enabled=true)=>{
    vis.beginFrame(eye,view,focal);
    vis.wall(wall);
    return vis.streetCovered(target,eye,enabled);
  };
  assert(behind(800,ledge,far));
  assert(!behind(800,ledge,far,false));
  assert(!behind(0,ledge,far));
  assert(!behind(3200,ledge,far));
  assert(!behind(800,ledge,box(130,-1,3)));
  assert(!behind(800,ledge,box(400,-2,28)));
  assert(!behind(800,ledge,box(400,-2,2,25)));
  assert(!behind(800,box(30,-3,-1),far));
  vis.beginFrame(eye,view,800);
  assert(!vis.streetCovered(far,eye,true));
}

function checkBayCover(){
  const visible=[],layers=[];
  let pierced=false;
  const place=new THREE.Box3(new THREE.Vector3(51,0,-32),new THREE.Vector3(56,4,-31));
  const wall=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),1);
  const matrix=new THREE.Matrix4().makeTranslation(54,2,-31.5);
  wall.setMatrixAt(0,matrix);
  const it={m:matrix.elements,index:0};
  wall.setColorAt(0,new THREE.Color(1,1,1));
  const beams={matrices:wall.instanceMatrix,colors:wall.instanceColor};
  const chunk={mesh:wall,walls:[{it,box:place}],bounds:place,staticBox:true,beams};
  const post=new THREE.Mesh();
  const none=()=>{};
  const camera=new THREE.PerspectiveCamera(),view={intersectsBox:()=>true};
  const fake={THREE,Tide:{},DAY3:{view:{lamps:0}},tenementShells:()=>({}),waterfrontEdges:()=>({}),
    BuildingCuts:{pierced:()=>pierced},seaCrossings:none,streetTenements:none,accessGantries:none,
    VISIBILITY3:{distant:()=>true,covered(box){visible.push(box);return layers.length>0;},wall(box){layers.push(box);}},
    bayParts(root,chunks){
      root.add(wall,post);
      chunks.push({mesh:post,bounds:place.clone()},chunk);
      return {luminous:new THREE.MeshBasicMaterial()};
    }};
  const build=vm.runInNewContext(source('src/render/world/bay.js')+'\nbayScene',fake);
  const city=build({beacons:[]},{railway:none}),group=city.build(),scene=new THREE.Scene();
  scene.add(group);
  function check(expect,cut=null){
    visible.length=0;layers.length=0;
    city.cull(view,camera,cut);
    assert.equal(layers.length,+expect);
    assert(wall.visible&&visible.length===2);
    assert.equal(post.visible,!!fake.Tide.fullDetail||!expect);
  }
  check(true);check(false,box=>box===place);
  check(true,()=>false);assert.equal(wall._uncutView,camera);
  check(false,()=>true);assert.equal(wall._uncutView,null);
  pierced=true;check(false);assert.equal(wall._farBeams,null);pierced=false;
  check(true);assert.equal(wall._farBeams,beams);
  it.broken=true;check(false);it.broken=false;
  wall.material.opacity=0;check(false);wall.material.opacity=1;
  scene.visible=false;check(false);scene.visible=true;
  wall.instanceMatrix.array[12]++;check(false);
  wall.setMatrixAt(0,matrix);wall.instanceMatrix.needsUpdate=true;
  check(true,()=>false);assert.equal(wall._uncutView,null);
  assert.equal(chunk.beams,null);assert.equal(wall._farBeams,null);
  city.update(0,{wave:1});check(false);city.update(0,{});
  camera.position.y=4;check(false);camera.position.y=1;
  fake.Tide.fullDetail=true;
  check(true);check(false,()=>false);
}

function checkBeamProjection(){
  const beam=vm.runInContext(source('src/render/world/bay-parts.js')+'\nbayBeamLod',ctx);
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),36);
  const items=[];
  for(let i=0;i<mesh.count;i++){
    const m=new THREE.Matrix4().makeRotationY(i/10);
    const scale=i%6===0?[2,4,.08]:i%6===1?[.08,.09,7]:[.06,.05,.52];
    m.scale(new THREE.Vector3(...scale)).setPosition(i,i*.1,i*.2);
    mesh.setMatrixAt(i,m);
    mesh.setColorAt(i,new THREE.Color(i/100,.5,1));
    items.push({it:{index:i}});
  }
  const copy=beam(mesh,[items[10]]);
  const order=Array.from({length:mesh.count},(_,i)=>i).filter(i=>i%6<2||i===10);
  assert.equal(copy.count,order.length);
  for(const attr of ['instanceMatrix','instanceColor']){
    const {array,itemSize}=mesh[attr];
    const expected=order.flatMap(i=>Array.from(array.slice(i*itemSize,(i+1)*itemSize)));
    assert.deepEqual(Array.from(copy[attr].array),expected);
    assert.notEqual(copy[attr].array.buffer,array.buffer);
  }
  assert.equal(beam(mesh,items),null);
  mesh.count=20;
  assert.equal(beam(mesh),null);
  mesh.count=36;
  mesh.instanceColor.needsUpdate=true;
  assert.equal(beam(mesh),null);
}

function checkParkDistance(){
  const vis=vm.runInContext('VISIBILITY3',ctx),eye=new THREE.PerspectiveCamera(),slot={};
  const box=new THREE.Box3(new THREE.Vector3(120,-1,-10),new THREE.Vector3(400,4,10));
  const far=(x,f=800,cam=eye)=>{
    eye.position.x=120-x;
    vis.beginFrame(eye,null,f);
    return !!vis.distant(box,cam,slot,5,35);
  };
  assert(!far(150)&&far(170)&&far(150)&&!far(135)&&!far(150));
  assert(!far(109,250)&&!far(200,1600)&&!far(300,0)&&!far(300,800,eye.clone()));
  box.max.y=18;
  assert(!far(300)&&far(500));

  const g=new THREE.BufferGeometry();
  // One tiny triangle, one wide panel, one long thin rail, one degenerate face.
  g.setAttribute('position',new THREE.Float32BufferAttribute(
    [0,0,0, .6,0,0, .5,.04,0, 0,.3,0, 2,0,0],3));
  g.setAttribute('uv',new THREE.Uint8BufferAttribute([8,1,9,0,10,6,11,0,12,0],2));
  for(const name of ['normal','color'])
    g.setAttribute(name,new THREE.Float32BufferAttribute(Array.from({length:15},(_,i)=>i*.03-.12),3));
  g.setIndex([0,1,2, 1,3,0, 0,4,2, 1,1,1]);
  const saved=g.index.array.slice();
  const calls=[];
  ctx.__bridge=(op,id,mode,...data)=>{
    assert.equal(op,1);assert.equal(mode,0);
    calls.push(data.map(a=>ArrayBuffer.isView(a)?Array.from(a):a));
  };
  const {parkBuffer}=ctx.sceneBuffers({track:(_,e)=>e}),build=ctx.parkProjection();
  const lod=parkBuffer(g,build);
  assert.equal(lod.count,6);
  assert.deepEqual(calls[0].slice(4),[[0,1,2,2,3,4],0,6,4,0,null,null,null]);
  for(const [i,name] of ['position','normal','color','uv'].entries()){
    const attr=g.attributes[name],d=attr.itemSize;
    assert.deepEqual(calls[0][i],[1,3,0,4,2].flatMap(r=>Array.from(attr.array.slice(r*d,r*d+d))));
  }
  assert.deepEqual(g.index.array,saved);
  assert(ctx.parkUnchanged(lod,g));
  const uv=g.attributes.uv;
  g.setAttribute('uv',uv.clone());
  assert(!ctx.parkUnchanged(lod,g));
  g.setAttribute('uv',uv);
  g.attributes.color.needsUpdate=true;
  assert(!ctx.parkUnchanged(lod,g));
  assert.equal(parkBuffer(g,build),null);
  const other=g.clone();
  other.setIndex([0,1,2]);assert.equal(parkBuffer(other,build),null);
  other.setIndex([1,3,0]);assert.equal(parkBuffer(other,build),null);
  assert.equal(calls.length,1);
  delete ctx.__bridge;
}

function checkSharedShapes(){
  const packets=[];
  ctx.__bridge=(code,id,mode,p)=>{packets.push([code,id,code===1?p[0]:mode[0]]);};
  const {geometry}=ctx.sceneBuffers({track:(_,entry)=>entry});
  const g=new THREE.BoxGeometry(),p=g.attributes.position;
  const original=p.getX(0);
  function draw(pass,n=g.index.count){return geometry(g,0,0,0,n,false,pass);}
  const id=draw(1);
  assert.equal(draw(1),id);
  draw(1,6);              // A different range is always a different upload.
  draw(1);
  p.setX(0,3);p.needsUpdate=true;
  draw();                 // Prewarming is not part of the previous scene walk.
  p.setX(0,4);p.needsUpdate=true;
  draw(2);
  p.setX(0,5);p.needsUpdate=true;
  draw(2);                // A dynamic stream must not hit the static cache.
  assert.deepEqual(packets,[
    [1,id,original],[1,id,original],[1,id,original],[1,id,3],[12,id,4],[12,id,5]
  ]);
  delete ctx.__bridge;
}

function checkPackedUV(){
  const bytes=vm.runInContext('Uint8Array',ctx);
  const packets=[];
  ctx.__bridge=(code,...fields)=>{
    // The next upload may reuse its scratch, so take ownership here.
    const uv=fields[code===1?5:code===11?3:4];
    packets.push([code,uv&&Array.from(uv)]);
    return false; // Force the full fallback after opcode 11.
  };
  const {geometry}=ctx.sceneBuffers({track:(_,entry)=>entry});
  function mesh(values,normalized=false){
    const g=new THREE.BufferGeometry();
    const pos=new THREE.Float32BufferAttribute(new Float32Array(values.length/2*3),3);
    pos.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position',pos);
    g.setAttribute('uv',new THREE.BufferAttribute(new bytes(values),2,normalized));
    return g;
  }
  const large=mesh([0,0,1,0,20,0,24,0,25,0,255,0]);
  const small=mesh([28,0,7,0,4,0]);
  function upload(g,mode=0){geometry(g,mode,0,0,g.attributes.position.count,false);}
  upload(large);
  upload(small);
  upload(small);
  small.attributes.position.needsUpdate=true;
  upload(small);
  small.attributes.uv.setX(1,23);
  small.attributes.uv.needsUpdate=true;
  upload(small);
  upload(large,1);
  large.attributes.position.needsUpdate=true;
  upload(large,1);
  upload(mesh([255,0,0,255,255,255],true));
  const original=Array.from(large.attributes.uv.array);
  assert.deepEqual(packets,[
    [1,original],[1,[28,0,7,0,4,0]],[12,null],[12,[28,0,23,0,4,0]],
    [1,original],[11,null],[1,original],[1,[1,0,0,1,1,1]]
  ]);
  delete ctx.__bridge;
}

function checkLevelScratch(){
  const {MeshKit,ProfileLevels}=vm.runInContext('({MeshKit,ProfileLevels})',ctx);
  const box=new THREE.BoxGeometry(1,2,3);
  const packed=parts=>{
    const g=MeshKit.bake(parts,()=>new THREE.Color(),0);
    ProfileLevels.attach(g,parts,'skin');
    return g;
  };
  const large=packed([{g:new THREE.SphereGeometry(2,32,20)}]);
  const first=large.lods[1].geometry;
  const saved=first.index.array.slice();
  // The leading box has no ring. After a larger round mesh it must still
  // use the original vertices, with no stale shifts or destination IDs.
  const small=packed([{g:box},{g:new THREE.SphereGeometry(1,12,8)}]);
  const far=small.lods[2].geometry;
  for(let i=0;i<box.index.count;i++){
    const a=far.index.getX(i),b=box.index.getX(i);
    for(const get of ['getX','getY','getZ'])
      assert.equal(far.attributes.position[get](a),box.attributes.position[get](b));
  }
  large.lods[2].geometry;
  assert.deepEqual(first.index.array,saved);
  small.attributes.position.setX(box.index.getX(0),7);
  small.attributes.position.needsUpdate=true;
  assert.equal(small.lods[2].geometry.attributes.position.getX(far.index.getX(0)),7);
}

checkWarmViews();
checkPipe();
checkRings();
checkCraters();
checkIndex();
checkCamera();
checkInstances();
checkSkylineRows();
checkStopColors();
checkParkStreams();
checkParkDistance();
checkBeamProjection();
checkStreetWalls();
checkBayCover();
checkSharedShapes();
checkPackedUV();
checkLevelScratch();
console.log('City buffers, crater normals, spatial index, camera and instance probes passed.');
