// Two aperture vectors per site. Geometry, feet and traffic share the same footprint.
const RoadDamage=(()=>{
  const sites=[],falling=[],holes=new Float32Array(256);
  const stone=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  stone.tideSurface={kind:'asphalt'};
  const slab=new THREE.BoxGeometry(1,1,1),concrete=new THREE.MeshLambertMaterial({color:0x54555a});
  function sync(){
    let i=0;
    for(const s of sites){
      holes.set([s.x,s.y,s.z,s.r,s.dx,s.dz,s.bridge?s.half:s.front,s.bridge?1:0],i);
      i+=8;
    }
  }
  // Use a world-space lattice so adjacent blasts excavate the same surface.
  // Each cell is drawn once, including where two shock fronts meet.
  const pitch=.115,patches=[],cellKey=(i,j)=>i+65536*j;
  const clamp01=x=>Math.min(1,Math.max(0,x));
  function smooth(x){
    x=clamp01(x);return x*x*(3-2*x);
  }
  function noise(i,j){
    const f=Math.sin(i*34.57+j*17.71)*43758.5453;
    return f-Math.floor(f);
  }
  // Same fractured outline as the road and ocean cutout in surface.txt.
  function distance(s,x,z){
    const u=(x-s.x)/s.r,v=(z-s.z)/s.r;
    return Math.hypot(u,v)+.093*Math.sin(6*u+3*v+s.dx)+.066*Math.sin(11*v-5*u+s.dz)
      +.035*Math.sin(22*u+19*v+s.dx);
  }
  function profile(s,d){
    // A shallow, uneven bed of fines, then the steeper exposed road base.
    const q=d/s.front;
    return s.y-s.depth*s.sink*(1-.18*smooth((q-.26)/.48)-.82*smooth((q-.56)/.43));
  }
  function height(x,z,y){
    if(y==null)return y;
    let h=y;
    for(const s of sites){
      if(s.bridge||Math.abs(y-s.y)>.4||Math.abs(x-s.x)>1.2*s.r||Math.abs(z-s.z)>1.2*s.r)continue;
      const d=distance(s,x,z);
      if(d<s.front)h=Math.min(h,profile(s,d));
    }
    return h;
  }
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
  function inside(s,x,z){
    const u=x-s.x,v=z-s.z;
    return Math.abs(u*s.dx+v*s.dz)<s.r&&Math.abs(v*s.dx-u*s.dz)<s.half;
  }
  function gap(x,z,y){
    for(const s of sites)if(s.bridge&&Math.abs(y-s.y)<1.9){
      if(inside(s,x,z))return s;
    }
    return null;
  }
  function blast(p,r,power){
    if(p.scope!=='street'||r<1.6||power<.65||!window.CR3||!R3.scene)return;
    const {x,z,base}=p,b=CITY3D.bridgeAt(x,z),a=b?.along(x,z);
    let s;
    if(b&&a>b.start&&a<b.end){
      const upper=Math.abs(base-b.roadY(a))<1.2,y=upper?b.roadY(a):b.height(a);
      if(Math.abs(base-y)>1.3||gap(x,z,y))return;
      s={...b.point(a),y,dx:b.dx,dz:b.dz,half:b.half+.35,r:Math.min(6,2+r*.65),bridge:true};
      for(let i=0;i<6;i++){
        const m=new THREE.Mesh(slab,concrete),u=((i%3)-1)*s.r*2/3,v=(i<3?-1:1)*s.half/2;
        m.scale.set(s.r*.65,.53,s.half*.98);
        m.position.set(s.x+u*s.dx-v*s.dz,y-.29,s.z+u*s.dz+v*s.dx);
        m.rotation.order='YXZ';m.rotation.y=-Math.atan2(s.dz,s.dx);
        R3.scene.add(m);falling.push({m,t:-.09*(i%3),spin:(i%2?1:-1)*(.45+.12*i)});
      }
      if(!upper&&!G.floor&&!G.inBuilding&&!rat.deck&&!BAYRAIL.active()&&inside(s,rat.x/TILE,rat.y/TILE)){
        const edge=b.point(a+Math.sign(b.along(rat.x/TILE,rat.y/TILE)-a||1)*(s.r+.65),b.across(rat.x/TILE,rat.y/TILE));
        rat.x=edge.x*TILE;rat.y=edge.z*TILE;
      }
    }else{
      if(!CR3.carriageAt(x,z)&&MAP[0].grid[Math.floor(z)]?.[Math.floor(x)]!=='=')return;
      const y=CR3.rawPaving(x,z)??0;
      if(Math.abs(base-y)>1.1)return;
      const radius=Math.min(3.35,Math.max(1.12,r*(.36+.09*power)));
      s={x,y,z,dx:noise(x,z)*6.28,dz:noise(z,x)*6.28,r:radius,
        depth:Math.min(.91,radius*.29),age:0,front:.2,sink:.04};
    }
    sites.push(s);
    if(sites.length>32){
      const removed=sites.shift(),patch=patches.find(p=>p.group.includes(removed));
      if(patch){
        discard(patch);
        const remaining=patch.group.filter(q=>q!==removed);
        if(remaining.length)excavate(remaining);
      }
    }
    if(!s.bridge)rebuild(s);
    sync();
    WRECK3.scatter(p,'stone',s.bridge?38:17,1.5);
    WRECK3.plume(p,'dust',2,s.bridge?2.6:1.3);
  }
  function update(dt){
    let changed=false;
    if(dt>0)for(const s of sites)if(!s.bridge&&s.age<.52){
      s.age=Math.min(.52,s.age+dt);
      // Fast excavation under the expanding fireball, slower settling behind it.
      s.front=1-.8*(1-clamp01(s.age/.34))**3;
      s.sink=.04+.96*smooth(s.age/.52);
      changed=true;
    }
    if(changed){
      for(const patch of patches)if(patch.points)deform(patch);
      sync();
    }
    for(let i=falling.length-1;i>=0;i--){
      const f=falling[i];f.t+=dt;
      if(f.t<=0)continue;
      f.m.position.y-=9.8*f.t*dt;f.m.rotation.z+=dt*f.spin;f.m.rotation.x+=dt*f.spin*.6;
      if(f.m.position.y< -3||f.t>2.8){f.m.removeFromParent();falling.splice(i,1);}
    }
  }
  function reset(){
    for(const patch of [...patches])discard(patch);
    sites.length=0;
    for(const f of falling)f.m.removeFromParent();
    falling.length=0;
  }
  return {blast,height,gap,update,reset,holes,get count(){return sites.length;}};
})();
