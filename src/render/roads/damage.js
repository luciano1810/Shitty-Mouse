// 道路材质每处损坏读取两组 vec4，坑壁顶点与角色使用同一沉降曲线。
const RoadRubble=(()=>{
  const {noise,distance,smooth,profile,sites}=RoadCuts;
  const stubs=new Map(),meshes=new Map(),mounts=[],inkSites=new WeakMap();
  // 复用道路批次中的原始三角面。仅在挖坑时取与该坑相交的标线，不再建一张全城贴图。
  function paintAtSite(s,visit){
    const out=[],reach=1.31*s.r+.37;
    visit((g,surface,start,end)=>{
      if(surface!=='mark')return;
      const {min,max}=g.boundingBox;
      if(min.x>s.x+reach||max.x<s.x-reach||min.z>s.z+reach||max.z<s.z-reach)return;
      const v=g.attributes.position.array,colors=g.attributes.color.array,index=g.index.array;
      for(let j=start;j<end;j+=3){
        const a=3*index[j],b=3*index[j+1],c=3*index[j+2];
        if(Math.abs(v[a+1]-s.y)>.4)continue;
        const x=v[a],z=v[a+2];
        if(Math.min(x,v[b],v[c])>s.x+reach||Math.max(x,v[b],v[c])<s.x-reach||
          Math.min(z,v[b+2],v[c+2])>s.z+reach||Math.max(z,v[b+2],v[c+2])<s.z-reach)continue;
        const u=v[b]-x,w=v[b+2]-z,p=v[c]-x,q=v[c+2]-z,det=u*q-p*w;
        if(Math.abs(det)>.00001)out.push({x,z,u,w,p,q,det,c:colors.subarray(a,a+3)});
      }
    });
    return (x,z)=>{
      for(const t of out){
        const a=x-t.x,b=z-t.z,u=(a*t.q-b*t.p)/t.det,v=(b*t.u-a*t.w)/t.det;
        if(u>=0&&v>=0&&u+v<=1)return t.c;
      }
    };
  }
  let holes,packedRevision;
  const stone=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  stone.tideSurface={kind:'asphalt'};
  const concrete=new THREE.MeshLambertMaterial({vertexColors:true,color:0x838486});
  const asphaltTop=new THREE.MeshLambertMaterial({vertexColors:true,color:0x464951});
  const rebarSteel=new THREE.MeshLambertMaterial({vertexColors:true,color:0x464e56});
  concrete.tideSurface={kind:'stone'};asphaltTop.tideSurface={kind:'asphalt'};rebarSteel.tideSurface={kind:'metal'};
  // 首批 64 个向量由原生层走 uniform，超出的断口与建筑破口共用扩展纹理。
  // 仅在断口增删或坑沿发生变化后打包一次，所有道路材质共用这份快照。
  function cuts(){
    if(packedRevision===RoadCuts.edgeRevision)return holes;
    packedRevision=RoadCuts.edgeRevision;
    holes=new Float32Array(8*sites.length);
    let i=0;
    for(const s of sites){
      holes.set([s.x,s.y,s.z,s.r,s.dx,s.dz,s.bridge?s.half:s.front,s.bridge?1:0],i);
      i+=8;
    }
    return holes;
  }
  // A cut only disqualifies occluders near that opening. Include the entire
  // eventual crater while it is still opening, and both axes of a rotated
  // bridge gap. Treat every height in a touched block as potentially open.
  function touches(box){
    const {min,max}=box;
    for(const s of sites){
      if(s.bridge&&!(s.dx*s.dx+s.dz*s.dz>.25))return true;
      const pad=.10+(s.bridge?2.01*(s.r+s.half):1.31*s.r);
      if(s.x+pad>=min.x&&s.x-pad<=max.x&&s.z+pad>=min.z&&s.z-pad<=max.z)return true;
    }
    return false;
  }
  // Use a world-space lattice so adjacent blasts excavate the same surface.
  // Each cell is drawn once, including where two shock fronts meet.
  const pitch=.115,patches=[],cellKey=(i,j)=>i+65536*j;
  function connect(s,t){
    return Math.abs(s.y-t.y)<.4&&Math.hypot(s.x-t.x,s.z-t.z)<1.55*(s.r+t.r)+pitch*3;
  }
  function excavate(group){
    const cells=new Set(),vertices=new Map(),pos=[],colors=[],idx=[];
    // Store the overlapping cuts as consecutive runs, in their original
    // order. Only front and sink change while the surface settles.
    const points={ends:[0],sites:[],distances:[],lifts:[],flights:[]};
    const origin=group[0];
    function point(x,z,lift,tone,red,blue,flight=0){
      const i=points.lifts.length;
      pos.push(x-origin.x,0,z-origin.z);
      colors.push(tone*red,tone,tone*blue);
      for(const s of group){
        if(Math.abs(x-s.x)>1.45*s.r||Math.abs(z-s.z)>1.45*s.r)continue;
        const d=distance(s,x,z);
        if(d<1.23){points.sites.push(s);points.distances.push(d);}
      }
      points.ends.push(points.sites.length);
      points.lifts.push(lift);points.flights.push(flight);
      return i;
    }
    function vertex(i,j){
      const k=cellKey(i,j);
      if(vertices.has(k))return vertices.get(k);
      const x=(i+.44*(noise(i,j)-.5))*pitch,z=(j+.44*(noise(j,i+45)-.5))*pitch;
      let d=1.2;
      for(const s of group)if(Math.abs(x-s.x)<1.4*s.r&&Math.abs(z-s.z)<1.4*s.r)
        d=Math.min(d,distance(s,x,z));
      // 暗色坑底、起伏碎石基层与最外圈黑色沥青按合并后的坑沿分层。
      const grain=noise(i+73,j),r=d+(grain-.5)*.074;
      const edge=smooth((r-.86)/.1),aggregate=smooth((r-.51)/.19)*(1-edge);
      const lift=(grain-.5)*(.047+.081*aggregate+.038*edge)+.014*Math.sin(x*6+z*8);
      const tone=(.019+.039*grain*grain+.121*aggregate*(.46+grain)+.017*edge)*(.83+.17*Math.sin(x*9-z*4));
      const n=point(x,z,lift,tone,1.28-edge*.33,.71+edge*.42);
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
      const inkAt=inkSites.get(s);
      for(let i=0;i<86;i++){
        const rand=k=>noise(i+s.dx,k+s.dz),a=i*2.399+s.dx;
        const u=Math.cos(a),v=Math.sin(a),rim=i<35;
        let r=s.r*(.16+rand(1)*.98);
        if(rim){
          r=s.r;
          for(let j=0;j<4;j++)r+=s.r*(.94-distance(s,s.x+u*r,s.z+v*r))*.62;
        }
        const x=s.x+u*r,z=s.z+v*r,w=rim?.12+.22*rand(2):.035+.12*rand(2);
        const h=w*(.21+rand(3)*.27),tone=.021+.065*rand(4),n=points.lifts.length;
        const flight=rim?0:rand(5)*.44;
        for(let j=0;j<5;j++){
          const angle=a+j*2*Math.PI/5,l=w*(.5+rand(j+7)*.56);
          const dx=Math.sin(angle)*l,dz=Math.cos(angle)*l;
          const ink=rim&&inkAt(x+dx,z+dz);
          const top=point(x+dx,z+dz,h*(.65+rand(18+j)*.7),tone,.96,1.07,flight);
          if(ink)for(let i=0;i<3;i++)colors[3*top+i]=ink[i]*.68;
          point(x+dx*.89,z+dz*.89,-.048,tone*.53,1.23,.78,flight);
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
  // Excavation always emits indexed, non-degenerate triples with packed XYZ.
  // Match THREE.computeVertexNormals face order and round each sum to Float32.
  function patchNormals(g,minY,maxY){
    const p=g.attributes.position.array,index=g.index.array;
    if(!g.attributes.normal)g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(p.length),3));
    const n=g.attributes.normal.array;
    n.fill(0);
    for(let i=0;i<index.length;i+=3){
      const a=3*index[i],b=3*index[i+1],c=3*index[i+2];
      const ux=p[c]-p[b],uy=p[c+1]-p[b+1],uz=p[c+2]-p[b+2];
      const vx=p[a]-p[b],vy=p[a+1]-p[b+1],vz=p[a+2]-p[b+2];
      const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
      n[a]+=x;n[a+1]+=y;n[a+2]+=z;
      n[b]+=x;n[b+1]+=y;n[b+2]+=z;
      n[c]+=x;n[c+1]+=y;n[c+2]+=z;
    }
    // X and Z never move. Mirror computeBoundingSphere with the rounded
    // height range, measuring the radius during the normalisation pass.
    if(!g.boundingSphere)g.computeBoundingSphere();
    const center=g.boundingSphere.center;
    center.y=(minY+maxY)*.5;
    let radius2=0;
    for(let i=0;i<n.length;i+=3){
      const x=n[i],y=n[i+1],z=n[i+2];
      const scale=1/(Math.sqrt(x*x+y*y+z*z)||1);
      n[i]=x*scale;n[i+1]=y*scale;n[i+2]=z*scale;
      const dx=center.x-p[i],dy=center.y-p[i+1],dz=center.z-p[i+2];
      radius2=Math.max(radius2,dx*dx+dy*dy+dz*dz);
    }
    g.boundingSphere.radius=Math.sqrt(radius2);
    g.attributes.normal.needsUpdate=true;
  }
  function deform(patch){
    const g=patch.mesh.geometry,pos=g.attributes.position;
    const {ends,sites,distances,lifts,flights}=patch.points;
    const p=pos.array,baseY=patch.mesh.position.y;
    let minY=Infinity,maxY=-Infinity;
    for(let i=0,k=1;i<lifts.length;i++,k+=3){
      const flight=flights[i];
      let y=Infinity,rise=0,hop=0;
      for(let j=ends[i];j<ends[i+1];j++){
        const s=sites[j],d=distances[j];
        const exposure=smooth((s.front-d+.18)/.22);
        if(exposure<=0)continue;
        y=Math.min(y,profile(s,d));
        rise=Math.max(rise,exposure);
        hop=Math.max(hop,exposure*flight*4*s.sink*(1-s.sink));
      }
      // Hide the unbroken perimeter under the original paving.
      p[k]=rise?y-baseY+lifts[i]*rise+hop-.16*(1-rise):-.18;
      minY=Math.min(minY,p[k]);maxY=Math.max(maxY,p[k]);
    }
    pos.needsUpdate=true;patchNormals(g,minY,maxY);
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
  // 桥面以上的灯臂、牌架不能仅靠道路着色器裁切。记录原安装点和原绘制区间，
  // 同一断口只拆一次；恢复、独立受击和其他静态构件共用既有撤销链。
  function mount(p,owner){
    if(typeof owner==='function'){
      const draw=owner;
      owner=CITYPARTS.current();
      if(owner)draw();
      else owner=CITYPARTS.group('bridgeTrim',o=>{o.noIndex=true;draw();});
    }
    mounts.push({x:p.x,y:p.y,z:p.z,owner});
    return owner;
  }
  function dropStub(group){
    group.removeFromParent();
    for(const m of group.children)m.geometry.dispose();
  }
  function addBridgeStubs(s,level,half,lower){
    const lost=p=>Math.abs(s.y-p.y)<1.9&&RoadCuts.inside(s,p.x,p.z);
    for(const p of mounts)if(!p.owner.broken&&lost(p))CITYPARTS.remove(p.owner);
    // 连续两跨同时断裂时删除落在新洞内的旧断面，也不在已有缺口上悬挂新断面。
    for(const pair of stubs.values())for(let i=pair.length-1;i>=0;i--){
      if(lost(pair[i].position))dropStub(pair.splice(i,1)[0]);
    }
    const pieces=[],depth=lower?.58:RoadDesign.DECK_T;
    stubs.set(s,pieces);
    for(const end of [-1,1]){
      const u=end*(s.r+.008),x=s.x+u*s.dx,z=s.z+u*s.dz,y=level(u);
      if(RoadCuts.gap(x,z,y))continue;
      const group=new THREE.Group(),k=new TIDE_KIT.Kit(group,0);
      group.name='viaduct:stub';
      group.position.set(x,y,z);
      group.rotation.set(0,-Math.atan2(s.dz,s.dx),Math.atan(level(u+.5)-level(u-.5)),'YXZ');
      // 断梁以实际桥面宽度和纵坡建模。底板、腹板、面层分别收边，断裂处露出空腔和折弯的钢筋。
      const width=2*half-.056,n=Math.max(3,Math.round(width/1.44)),bay=width/n;
      const section=(polygon,normal,h,tint)=>k.panel(end<0?polygon.reverse():polygon,normal,h,tint,'stone');
      k.box(end*.12,-depth*.5,0,.256,depth-.055,width,0x353b40);
      for(let i=0;i<n;i++){
        const left=-width/2+bay*i,right=left+bay,mid=left+bay*.5;
        const rand=v=>noise(i+s.x*.75+end*6,s.z+v);
        const a=-end*(.055+.17*rand(2)),b=-end*(.115+.277*rand(3));
        for(const h of [0,1]){
          const top=h===0,level=top?-.051:-depth+.055;
          const tip=top?a:b;
          section([[end*.19,level,left],[tip,level,left],[tip-end*rand(7+h)*.165,level,mid-.09],
            [tip*.56,level,right],[end*.19,level,right]],[0,1,0],top?.093:.104,top?0x44484c:0x93908a);
        }
        const rib=(at,w)=>section([[end*.18,-.086,at],[a,-.086,at],[b,-depth*.47,at],
          [b*.53,-depth+.09,at],[end*.18,-depth+.09,at]],[0,0,1],w,0x827f78);
        rib(left+.12,.239);
        if(i===n-1)rib(right-.111,.221);
        const len=.48+.56*rand(13),height=-depth*.41,sag=.12+.48*rand(14);
        const points=[[end*.04,height,left+.09],[b,height,left+.13],
          [-end*len*.78,height-sag*.28,left+.19],[-end*len,height-sag,left+.11+rand(20)*.31]];
        k.piece(FORM3.tube(points.map(v=>new THREE.Vector3(...v)),.024,5),TIDE_KIT.frame(0,0,0),0x644735,'metal');
      }
      k.finish();R3.scene.add(group);pieces.push(group);
    }
  }
  function clearStubs(s){
    for(const group of stubs.get(s))dropStub(group);
    stubs.delete(s);
  }
  function insert(s,visit){
    if(s.bridge)return;
    inkSites.set(s,paintAtSite(s,visit));
    rebuild(s);
  }
  function settle(){
    for(const patch of patches)if(patch.points)deform(patch);
  }
  function attach(piece){
    const mat=piece.row===1?rebarSteel:piece.row===0?asphaltTop:concrete;
    const m=new THREE.Mesh(piece.row===1?FORM3.section('beam','x'):FORM3.fracture(),mat);
    m.scale.set(piece.w,piece.h,piece.d);
    m.rotation.order='YXZ';
    m.name='viaduct:falling';
    meshes.set(piece,m);
    pose(piece);
    R3.scene.add(m);
  }
  function pose(piece){
    const m=meshes.get(piece);
    m.position.set(piece.x,piece.y,piece.z);
    m.rotation.set(piece.pitch,piece.yaw,piece.roll,'YXZ');
  }
  function remove(piece){
    meshes.get(piece).removeFromParent();
    meshes.delete(piece);
  }
  function reset(){
    for(const patch of [...patches])discard(patch);
    for(const site of stubs.keys())clearStubs(site);
    for(const piece of meshes.keys())remove(piece);
    holes=packedRevision=undefined;
  }
  return {cuts,touches,mount,insert,settle,addBridgeStubs,attach,pose,remove,reset};
})();
