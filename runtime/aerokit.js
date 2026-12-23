// Instanced primitives are authored once, then cut into bounded ArrayMesh
// batches. Every breakable retains only its own vertex ranges and colliders.
const TIDE_KIT=(()=>{
  const V=THREE.Vector3,Q=THREE.Quaternion,M=THREE.Matrix4,PI=Math.PI;
  const unit=new THREE.BoxGeometry(1,1,1),ball=new THREE.SphereGeometry(.5,10,7);
  const tube=new THREE.CylinderGeometry(.5,.5,1,10);
  const detail=new THREE.CylinderGeometry(.5,.5,1,20);
  const worldUp=new V(0,1,0),square=new THREE.PlaneGeometry(1,1);
  const mat=new Map(),labels=new Map(),corners=new Map();
  // Keep the original transparent glass and lights separate. A painted
  // fuselage, its dark opaque windows and undercarriage can share one pass.
  const hardParts=new Set(['metal','gloss','matte','rubber','skin','pane']);
  function makeMaterial(kind){
    if(mat.has(kind))return mat.get(kind);
    const twoSided=(kind==='glass'||kind==='tint'||kind==='shadow');
    const common={vertexColors:true,side:twoSided?THREE.DoubleSide:THREE.FrontSide};
    let m;
    if(kind==='emit')m=new THREE.MeshBasicMaterial({...common,toneMapped:false});
    else if(kind==='glass')m=new THREE.MeshStandardMaterial({...common,metalness:.19,roughness:.1,
      opacity:.235,transparent:true,depthWrite:false});
    else if(kind==='tint')m=new THREE.MeshStandardMaterial({...common,metalness:.25,roughness:.15,
      opacity:.56,transparent:true,depthWrite:false});
    else if(kind==='shadow')m=new THREE.MeshBasicMaterial({...common,transparent:true,
      opacity:.32,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
    else m=new THREE.MeshStandardMaterial({...common,metalness:.005,roughness:kind==='stone'?.55:.84});
    if(!['shadow','emit'].includes(kind))m.tideSurface={kind:kind==='tint'?'glass':kind,
      local:kind==='mixedProp'||kind==='cloth'||kind==='wood'};
    m.name='T1 '+kind;m.__keep=true;mat.set(kind,m);
    return m;
  }
  function branch(parent,name,x=0,y=0,z=0,yaw=0){
    const g=new THREE.Group();g.name=name;g.position.set(x,y,z);g.rotation.y=yaw;
    parent.add(g);return g;
  }
  function signMaterial(title,sub,bg,fg,ratio,accent){
    const key=[title,sub,bg,fg,ratio,accent].join('|');
    if(labels.has(key))return labels.get(key);
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(128,Math.min(1024,Math.round(ratio*164)));
    canvas.height=Math.round(canvas.width/ratio);
    const w=canvas.width,h=canvas.height,c=canvas.getContext('2d');
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    if(accent){c.fillStyle=accent;c.fillRect(0,0,w,h*.047);}
    c.textAlign='center';c.textBaseline='middle';
    const type=(text,size,y,col)=>{
      c.font='650 '+Math.floor(size*h)+'px "PingFang SC", sans-serif';
      c.fillStyle=col;c.fillText(text,w/2,h*y,w*.94);
    };
    type(title,sub?.45:.64,sub?.35:.495,fg);
    if(sub)type(sub,.232,.766,'#d3e7ef');
    const tex=new THREE.CanvasTexture(canvas);tex.encoding=THREE.sRGBEncoding;
    const m=new THREE.MeshBasicMaterial({map:tex,toneMapped:false,side:THREE.DoubleSide});
    m.__keep=true;labels.set(key,m);return m;
  }
  function frame(x,y,z,yaw=0,pitch=0,roll=0){
    return new M().makeRotationFromEuler(new THREE.Euler(pitch,yaw,roll,'YXZ')).setPosition(x,y,z);
  }
  class Kit{
    constructor(parent,cell=28){
      this.root=parent;this.cell=cell;this.matrix=new M();this.groups=new Map();this.owner=null;
    }
    at(x,y,z,yaw,fn,pitch=0,roll=0){
      const m=this.matrix;this.matrix=m.clone().multiply(frame(x,y,z,yaw,pitch,roll));
      fn(this);this.matrix=m;
    }
    object(o,fn){
      const prev=this.owner;this.owner=o;
      if(!o.fragments)o.fragments=[];
      fn(this);this.owner=prev;
    }
    piece(geo,m,color,kind='stone'){
      m.premultiply(this.matrix);
      const e=m.elements;
      const finish=hardParts.has(kind)?SURFACE3.codes[kind==='pane'?'glass':kind]:undefined;
      if(finish!==undefined)kind='mixedProp';
      const key=kind+'|'+(this.cell?Math.floor(e[12]/this.cell)+','+Math.floor(e[14]/this.cell):'0');
      if(!this.groups.has(key))this.groups.set(key,{kind,list:[]});
      this.groups.get(key).list.push({g:geo,m,c:color,owner:this.owner,finish});
    }
    box(x,y,z,w,h,d,c,kind,yaw=0,pitch=0,roll=0){
      if(w<=0||h<=0||d<=0)return;
      this.piece(unit,frame(x,y,z,yaw,pitch,roll).scale(new V(w,h,d)),c,kind);
    }
    cyl(x,y,z,r,h,c,kind='metal',pitch=0,roll=0,top=1){
      let shape=r>=.9?detail:tube;
      if(top!==1){
        if(!corners.has(top))corners.set(top,new THREE.CylinderGeometry(.5*top,.5,1,16));
        shape=corners.get(top);
      }
      this.piece(shape,frame(x,y,z,0,pitch,roll).scale(new V(2*r,h,2*r)),c,kind);
    }
    ellipse(x,y,z,w,h,d,c,kind,yaw=0,pitch=0,roll=0){
      this.piece(ball,frame(x,y,z,yaw,pitch,roll).scale(new V(w,h,d)),c,kind);
    }
    beam(a,b,r,c,kind='metal',square=false){
      const v=new V(...b).sub(new V(...a)),length=v.length();
      if(length<.0001)return;
      const q=new Q().setFromUnitVectors(worldUp,v.normalize());
      this.piece(square?unit:tube,new M().compose(new V(...a).lerp(new V(...b),.5),q,new V(r*2,length,r*2)),c,kind);
    }
    // A polygonal panel with finite thickness, e.g. swept wings and fins.
    panel(coords,normal,thickness,c,kind='gloss'){
      const positions=[],index=[],n=coords.length;
      for(const s of [-.5,.5])for(const p of coords)
        positions.push(...p.map((v,i)=>v+s*normal[i]*thickness));
      for(let i=1;i<n-1;i++)index.push(0,i+1,i,n,n+i,n+i+1);
      // Separate the rim normals from the broad faces so a narrow edge
      // cannot pull a highlight across an entire cockpit pane or tail fin.
      for(let i=0;i<n;i++){
        const j=(i+1)%n,b=positions.length/3;
        for(const v of [i,j,n+i,n+j])positions.push(positions[3*v],positions[3*v+1],positions[3*v+2]);
        index.push(b,b+1,b+2,b+1,b+3,b+2);
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      g.setIndex(index);g.computeVertexNormals();
      this.piece(g,new M(),c,kind);
    }
    sign(x,y,z,w,h,title,sub='',yaw=PI,bg='#102f3d',fg='#f9e3a4',accent='#f3b74a',pitch=0){
      const m=signMaterial(title,sub,bg,fg,Math.round(w/h*10)/10,accent);
      const label=new THREE.Mesh(square,m);
      label.matrixAutoUpdate=false;
      label.matrix.copy(this.matrix).multiply(frame(x,y,z,yaw,pitch)).scale(new V(w,h,1));
      label.matrixWorldNeedsUpdate=true;label.name=title;label.castShadow=false;
      if(this.owner){
        if(!this.owner.group)this.owner.group=branch(this.root,'T1 / '+title);
        this.owner.group.add(label);
      }else this.root.add(label);
      if(this.readableBack){
        // Two outward faces keep the lettering readable from both approaches.
        const rear=label.clone();
        rear.matrix.multiply(new M().makeTranslation(0,0,-.016)).multiply(new M().makeRotationY(PI));
        rear.matrixWorldNeedsUpdate=true;
        label.parent.add(rear);
      }
      return label;
    }
    finish(walk=null,low=.005,high=.21){
      for(const {kind,list} of this.groups.values()){
        if(!list.length)continue;
        const geometry=RIG.bake(list),mesh=new THREE.Mesh(geometry,makeMaterial(kind));
        if(walk&&kind!=='shadow'&&kind!=='glass'&&kind!=='tint')walk.addTreads(geometry,low,high);
        mesh.castShadow=!['glass','tint','emit','shadow'].includes(kind);
        mesh.receiveShadow=true;mesh.name='T1 / '+kind;
        mesh._kitBaked=true;mesh.matrixAutoUpdate=false;mesh.updateMatrix();
        const attr=geometry.attributes.position;
        let start=0;
        for(const p of list){
          const end=start+p.g.attributes.position.count*3;
          if(p.owner)CITYPARTS.bind(p.owner,attr,start,end,geometry.attributes.color);
          start=end;
        }
        this.root.add(mesh);
      }
      this.groups.clear();
      return this.root;
    }
  }
  return {Kit,branch,frame,PI};
})();
