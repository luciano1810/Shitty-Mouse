// 道路材质每处损坏读取两组 vec4，坑壁顶点与角色使用同一沉降曲线。
const RoadRubble=(()=>{
  const {noise,distance,smooth,profile,sites}=RoadCuts;
  const holes=new Float32Array(8*RoadCuts.capacity),stubs=new Map(),meshes=new Map();
  const stone=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  stone.tideSurface={kind:'asphalt'};
  const slab=new THREE.BoxGeometry(1,1,1);
  const concrete=new THREE.MeshLambertMaterial({color:0x63696f});
  const asphaltTop=new THREE.MeshLambertMaterial({color:0x393d44});
  const rebarSteel=new THREE.MeshLambertMaterial({color:0x2d333a});
  function sync(){
    holes.fill(0);
    let i=0;
    for(const s of sites){
      holes.set([s.x,s.y,s.z,s.r,s.dx,s.dz,s.bridge?s.half:s.front,s.bridge?1:0],i);
      i+=8;
    }
  }
  // Use a world-space lattice so adjacent blasts excavate the same surface.
  // Each cell is drawn once, including where two shock fronts meet.
  const pitch=.115,patches=[],cellKey=(i,j)=>i+65536*j;
  function connect(s,t){
    return Math.abs(s.y-t.y)<.4&&Math.hypot(s.x-t.x,s.z-t.z)<1.55*(s.r+t.r)+pitch*3;
  }
  function excavate(group){
    const cells=new Set(),vertices=new Map(),pos=[],colors=[],idx=[],points=[];
    const origin=group[0];
    function point(x,z,lift,tone,red,blue,flight=0){
      const i=points.length;
      pos.push(x-origin.x,0,z-origin.z);
      colors.push(tone*red,tone,tone*blue);
      const fields=[];
      for(const s of group){
        if(Math.abs(x-s.x)>1.45*s.r||Math.abs(z-s.z)>1.45*s.r)continue;
        const d=distance(s,x,z);
        if(d<1.23)fields.push({s,d});
      }
      points.push({fields,lift,flight});
      return i;
    }
    function vertex(i,j){
      const k=cellKey(i,j);
      if(vertices.has(k))return vertices.get(k);
      const x=(i+.44*(noise(i,j)-.5))*pitch,z=(j+.44*(noise(j,i+45)-.5))*pitch;
      let d=1.2;
      for(const s of group)if(Math.abs(x-s.x)<1.4*s.r&&Math.abs(z-s.z)<1.4*s.r)
        d=Math.min(d,distance(s,x,z));
      const grain=noise(i+73,j),edge=smooth((d-.62)/.3);
      const lift=(grain-.5)*(.055+.068*edge)+.018*Math.sin(x*6+z*8);
      const tone=(.018+.053*grain*grain+.017*edge)*(.73+.27*Math.sin(x*9-z*4));
      const n=point(x,z,lift,tone,1.18-edge*.22,.78+edge*.32);
      vertices.set(k,n);return n;
    }
    for(const s of group){
      const r=s.r*1.21+pitch;
      for(let i=Math.floor((s.x-r)/pitch);i<(s.x+r)/pitch;i++)
        for(let j=Math.floor((s.z-r)/pitch);j<(s.z+r)/pitch;j++){
          const k=cellKey(i,j);
          if(cells.has(k)||Math.hypot((i+.5)*pitch-s.x,(j+.5)*pitch-s.z)>r)continue;
          cells.add(k);
          const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i,j+1),d=vertex(i+1,j+1);
          if(noise(i+12,j)>.5)idx.push(a,c,b,b,c,d);
          else idx.push(a,c,d,d,b,a);
        }
      // Torn asphalt plates and smaller loose clasts. Vary thickness and
      // orientation independently of the underlying triangulation.
      for(let i=0;i<86;i++){
        const rand=k=>noise(i+s.dx,k+s.dz),a=i*2.399+s.dx;
        const u=Math.cos(a),v=Math.sin(a),rim=i<35;
        let r=s.r*(.16+rand(1)*.98);
        if(rim){
          r=s.r;
          for(let j=0;j<4;j++)r+=s.r*(.94-distance(s,s.x+u*r,s.z+v*r))*.62;
        }
        const x=s.x+u*r,z=s.z+v*r,w=rim?.12+.22*rand(2):.035+.12*rand(2);
        const h=w*(.28+rand(3)*.37),tone=.018+.086*rand(4),n=points.length;
        const flight=rim?0:rand(5)*.44;
        for(let j=0;j<5;j++){
          const angle=a+j*2*Math.PI/5,l=w*(.5+rand(j+7)*.56);
          const dx=Math.sin(angle)*l,dz=Math.cos(angle)*l;
          point(x+dx,z+dz,h*(.65+rand(18+j)*.7),tone,.96,1.07,flight);
          point(x+dx*.89,z+dz*.89,-.048,tone*.35,1.12,.93,flight);
          const b=n+j*2,c=n+(j+1)%5*2;
          idx.push(b,b+1,c,c,b+1,c+1);
        }
        idx.push(n,n+2,n+4,n,n+4,n+6,n,n+6,n+8);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setIndex(idx);
    const mesh=new THREE.Mesh(g,stone);
    mesh.position.set(origin.x,origin.y,origin.z);mesh.receiveShadow=true;
    mesh.name='破碎路基';R3.scene.add(mesh);
    const patch={group,points,mesh};
    patches.push(patch);deform(patch);
  }
  function deform(patch){
    const g=patch.mesh.geometry,pos=g.attributes.position;
    for(let i=0;i<patch.points.length;i++){
      const {fields,lift,flight}=patch.points[i];
      let y=Infinity,rise=0,hop=0;
      for(const {s,d} of fields){
        const exposure=smooth((s.front-d+.18)/.22);
        if(exposure<=0)continue;
        y=Math.min(y,profile(s,d));
        rise=Math.max(rise,exposure);
        hop=Math.max(hop,exposure*flight*4*s.sink*(1-s.sink));
      }
      // Hide the unbroken perimeter under the original paving.
      pos.setY(i,rise?y-patch.mesh.position.y+lift*rise+hop-.16*(1-rise):-.18);
    }
    pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
    if(patch.group.every(s=>s.age>=.52))patch.points=null;
  }
  function discard(patch){
    patch.mesh.removeFromParent();patch.mesh.geometry.dispose();
    patches.splice(patches.indexOf(patch),1);
  }
  function rebuild(s){
    const group=[s];
    for(const patch of [...patches])if(patch.group.some(t=>connect(s,t))){
      group.push(...patch.group);discard(patch);
    }
    excavate(group);
  }
  // Ragged concrete box-girder cross-sections and twisted protruding rebar
  // positioned just outside the shader aperture so the cut span looks thick and structural.
  function addBridgeStubs(s){
    const pieces=[];
    stubs.set(s,pieces);
    const yaw=-Math.atan2(s.dz,s.dx),width=Math.max(2.4,(s.half-.35)*2);
    for(const end of [-1,1]){
      const group=new THREE.Group();
      group.name='viaduct:stub';
      const u=end*(s.r+.08);
      group.position.set(s.x+u*s.dx,s.y,s.z+u*s.dz);
      group.rotation.y=yaw;
      const cap=new THREE.Mesh(slab,concrete);
      cap.scale.set(.34,.68,width*.96);
      cap.position.set(end*.09,-.36,0);
      group.add(cap);
      const lip=new THREE.Mesh(slab,asphaltTop);
      lip.scale.set(.26,.09,width*.94);
      lip.position.set(end*.04,-.03,0);
      group.add(lip);
      const ribs=Math.max(3,Math.min(7,Math.round(width/1.55)));
      for(let k=0;k<ribs;k++){
        const zOff=((k+.5)/ribs-.5)*width*.88;
        const jag=.24+.32*noise(s.x+k*5,s.z+end*9);
        const tooth=new THREE.Mesh(slab,concrete);
        tooth.scale.set(jag,.48+.18*noise(k,end),.38+.24*noise(end,k));
        tooth.position.set(-end*jag*.42,-.33,zOff);
        tooth.rotation.z=-end*(.08+.16*noise(k+3,s.x));
        group.add(tooth);
        const bar=new THREE.Mesh(slab,rebarSteel);
        const barLen=.58+.62*noise(k*11,s.z+end);
        bar.scale.set(barLen,.038,.038);
        bar.position.set(-end*(barLen*.48+.05),-.18-.28*noise(k+7,end),zOff+.09*(k%2?1:-1));
        bar.rotation.z=-end*(.18+.36*noise(k+19,s.z));
        bar.rotation.y=(noise(k+23,end)-.5)*.38;
        group.add(bar);
      }
      R3.scene.add(group);
      pieces.push(group);
    }
  }
  function clearStubs(s){
    for(const m of stubs.get(s))m.removeFromParent();
    stubs.delete(s);
  }
  function forget(removed){
    if(removed.bridge)return clearStubs(removed);
    const patch=patches.find(p=>p.group.includes(removed));
    if(patch){
      discard(patch);
      const remaining=patch.group.filter(q=>q!==removed);
      if(remaining.length)excavate(remaining);
    }
  }
  function insert(s,removed){
    if(removed)forget(removed);
    if(!s.bridge)rebuild(s);
    sync();
  }
  function settle(){
    for(const patch of patches)if(patch.points)deform(patch);
    sync();
  }
  function attach(piece){
    const mat=piece.row===1?rebarSteel:piece.row===0?asphaltTop:concrete;
    const m=new THREE.Mesh(slab,mat);
    m.scale.set(piece.sx,piece.thick,piece.sz);
    m.rotation.order='YXZ';
    m.name='viaduct:falling';
    meshes.set(piece,m);
    pose(piece);
    R3.scene.add(m);
  }
  function pose(piece){
    const m=meshes.get(piece);
    m.position.set(piece.x,piece.y,piece.z);
    m.rotation.set(piece.pitch,piece.yaw,piece.tilt,'YXZ');
  }
  function remove(piece){
    meshes.get(piece).removeFromParent();
    meshes.delete(piece);
  }
  function reset(){
    for(const patch of [...patches])discard(patch);
    for(const site of stubs.keys())clearStubs(site);
    for(const piece of meshes.keys())remove(piece);
    holes.fill(0);
  }
  return {holes,insert,settle,addBridgeStubs,attach,pose,remove,reset};
})();
