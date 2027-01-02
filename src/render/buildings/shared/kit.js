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
  const hardParts=new Set(['metal','gloss','matte','rubber','skin','pane','ceramic','plastic']);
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
    const w=clamp(Math.round(ratio*164),128,1024),h=Math.round(w/ratio);
    const canvas=inkCanvas(w,h),c=canvas.getContext('2d');
    if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h);}
    if(accent){c.fillStyle=accent;c.fillRect(0,0,w,h*.047);}
    c.textAlign='center';c.textBaseline='middle';
    const type=(text,size,y,col)=>{
      c.font='650 '+Math.floor(size*h)+'px "PingFang SC", sans-serif';
      const tw=c.measureText(text).width;
      if(tw>w*.94)c.font='650 '+Math.floor(size*h*w*.94/tw)+'px "PingFang SC", sans-serif';
      c.fillStyle=col;c.fillText(text,w/2,h*y);
    };
    type(title,sub?.45:.64,sub?.35:.495,fg);
    if(sub)type(sub,.232,.766,'#d3e7ef');
    const tex=new THREE.CanvasTexture(canvas);tex.encoding=THREE.sRGBEncoding;
    const m=new THREE.MeshBasicMaterial({map:tex,toneMapped:false,side:THREE.DoubleSide,transparent:bg==null,depthWrite:bg!=null});
    m.__keep=true;labels.set(key,m);return m;
  }
  function frame(x,y,z,yaw=0,pitch=0,roll=0){
    return new M().makeRotationFromEuler(new THREE.Euler(pitch,yaw,roll,'YXZ')).setPosition(x,y,z);
  }
  // 大型场馆原先一次提交整栋楼的栏杆、园林和楼板。按实际零件的
  // 空间范围装配，弯曲前已使用世界坐标的构件不能只看变换矩阵的原点。
  // 每个原件只烘焙一次。切口、拾取与损毁在分区之后绑定。
  function sections(parts){
    const draws=[];
    let indices=0;
    for(const {g} of parts)indices+=g.index?.count??g.attributes.position.count;
    if(indices<45000||parts.length<24)return [{list:parts}];
    const main=[],fine=[],space=new THREE.Box3(),point=new V(),scale=new V();
    let micro=0;
    for(const p of parts){
      const {g,m}=p;
      if(!g.boundingBox)g.computeBoundingBox();
      space.copy(g.boundingBox).applyMatrix4(m);
      p.center=space.getCenter(new V());
      // 斜放的栏杆用本地横截面估算粗细，不能把两端的水平间距算成直径。
      g.boundingBox.getSize(point).multiply(scale.setFromMatrixScale(m));
      const {x,y,z}=point,max=Math.max(x,y,z);
      const breadth=Math.max(Math.min(x,y),Math.min(Math.max(x,y),z));
      if(max<.285||breadth<.115&&max<6.6){
        p.breadth=breadth;
        fine.push(p);
        micro+=g.index?.count??g.attributes.position.count;
      }else main.push(p);
    }
    function split(list,size,slender){
      if(!list.length)return;
      if(size>64500&&list.length>24){
        space.makeEmpty();
        for(const p of list)space.expandByPoint(p.center);
        space.getSize(point);
        point.y*=2.4;
        const axis=point.x>=point.z?(point.x>=point.y?'x':'y'):(point.z>=point.y?'z':'y');
        if(point[axis]>8){
          const edge=(space.min[axis]+space.max[axis])*.5;
          const left=[],right=[];
          let first=0;
          for(const p of list){
            if(p.center[axis]<edge){
              left.push(p);first+=p.g.index?.count??p.g.attributes.position.count;
            }else right.push(p);
          }
          if(first>=6400&&size-first>=6400){
            split(left,first,slender);split(right,size-first,slender);
            return;
          }
        }
      }
      draws.push({list,slender});
    }
    if(micro>=9100&&indices-micro>=5400){
      split(main,indices-micro,false);split(fine,micro,true);
    }else split(parts,indices,micro===indices);
    return draws;
  }
  class Kit{
    constructor(parent,cell=28,structure=false){
      this.structure=structure;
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
      // Mill exposed rails, caps and furniture edges inside the existing
      // envelope. Load-bearing floors and walk surfaces retain flat corners.
      const span=Math.max(w,d),narrow=Math.min(w,d);
      const board=kind==='wood' && h>=.032 && h<=.145 && narrow>=.082 && span>=.48 && span<3.6;
      const rail=kind==='metal' && h>=.047 && h<=.13 && narrow>=.047 && narrow<=.16 && span>=.84 && span<=4.6;
      const lip=(kind==='ceramic'||kind==='plastic'||kind==='gloss') && h>=.08 &&
        h<.92 && narrow>=.14 && span>=.28 && span<=1.6;
      const transform=frame(x,y,z,yaw,pitch,roll);
      if(board||rail||lip){
        this.piece(FORM3.bevel(w,h,d,rail ? .008 : board ? .011 : .019),transform,c,kind);
      }else this.piece(unit,transform.scale(new V(w,h,d)),c,kind);
    }
    section(profile,axis,x,y,z,w,h,d,c,kind='metal',yaw=0,pitch=0,roll=0){
      this.piece(FORM3.section(profile,axis),frame(x,y,z,yaw,pitch,roll).scale(new V(w,h,d)),c,kind);
    }
    pad(x,y,z,w,h,d,c,pitch=0){
      this.piece(FORM3.cushion(w,h,d),frame(x,y,z,0,pitch),c,'cloth');
    }
    glass(x,y,z,w,h,c,yaw=0){
      this.piece(square,frame(x,y,z,yaw).scale(new V(w,h,1)),c,'glass');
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
    panel(coords,normal,thickness,c,kind='gloss',rimMask=null,tones=null){
      const positions=[],index=[],n=coords.length;
      for(const s of [-.5,.5])for(const p of coords)
        positions.push(...p.map((v,i)=>v+s*normal[i]*thickness));
      for(let i=1;i<n-1;i++)index.push(0,i+1,i,n,n+i,n+i+1);
      // Separate the rim normals from the broad faces so a narrow edge
      // cannot pull a highlight across an entire cockpit pane or tail fin.
      for(let i=0;i<n;i++){
        if(rimMask!==null&&!(rimMask&(1<<i)))continue;
        const j=(i+1)%n,b=positions.length/3;
        for(const v of [i,j,n+i,n+j])positions.push(positions[3*v],positions[3*v+1],positions[3*v+2]);
        index.push(b,b+1,b+2,b+1,b+3,b+2);
      }
      // Optional linear dye factors follow the corners on both faces. The
      // cut edges receive their own finish, separate from the broad normals.
      const g=MeshKit.geometry({position:positions,index,sphere:false});
      if(tones){
        const rgb=[];
        for(const s of [.83,1])for(const v of tones)rgb.push(s*v,s*v,s*v);
        while(rgb.length<positions.length)rgb.push(.74,.74,.74);
        g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
      }
      g.computeVertexNormals();
      this.piece(g,new M(),c,kind);
    }
    sign(x,y,z,w,h,title,sub='',yaw=PI,bg='#102f3d',fg='#f9e3a4',accent='#f3b74a',pitch=0){
      const m=signMaterial(title,sub,bg,fg,Math.round(w/h*1000)/1000,accent);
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
      for(const group of this.groups.values()){
        const {kind}=group;
        const batches=this.structure&&!['glass','tint','shadow','emit'].includes(kind)?
          sections(group.list):[group];
        for(const {list,slender} of batches)this.mount(list,kind,slender,walk,low,high);
      }
      this.groups.clear();
      return this.root;
    }
    mount(list,kind,slender,walk,low,high){
      if(!list.length)return;
      const geometry=RIG.bake(list),mesh=new THREE.Mesh(geometry,makeMaterial(kind));
      if(walk&&kind!=='shadow'&&kind!=='glass'&&kind!=='tint')walk.addTreads(geometry,low,high);
      mesh.castShadow=!['glass','tint','emit','shadow'].includes(kind);
      mesh.receiveShadow=true;mesh.name='T1 / '+kind;
      mesh._kitBaked=true;mesh.matrixAutoUpdate=false;mesh.updateMatrix();
      MeshKit.bindOwners(list,geometry);
      if(this.structure&&mesh.castShadow)ProfileLevels.attach(geometry,list);
      if(kind==='glass'||kind==='tint')for(const part of list){
        const owner=part.owner;
        if(owner?.family==='curtain'||owner?.pane){
          mesh._facadePane=true;
          BuildingCuts.bindPane(owner,mesh,part.m);
        }
        if(owner?.type==='glass'&&['station','marina','city'].includes(owner.family))mesh._facadePane=true;
      }
      if(slender){
        let width=0;
        for(const p of list)width+=p.breadth*(p.g.index?.count??p.g.attributes.position.count);
        mesh._fineHardware=Math.max(.026,Math.min(.115,width/geometry.index.count));
      }
      this.root.add(mesh);
    }
  }
  return {Kit,branch,frame,PI};
})();
