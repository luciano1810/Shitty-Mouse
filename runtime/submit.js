// CPU scene adapter. Model construction, animation and contacts share one
// transform tree. Godot owns all mesh buffers, instances, shaders, lights and
// render passes. No WebGL context or rendered images cross this boundary.
// Keep the unsplit model for sight rays, interaction and damage. Only the
// render adapter needs spatial ranges. A street full of props must not be
// visible just because one kerb near the camera intersects the frustum.
// Wall breaches and open doorways switch a façade material to the clipped
// (aperture) shader family. Every family combination compiles a new shader
// synchronously on the main thread the first time it appears, which would
// otherwise land in the middle of the first explosion. Build those variants
// once at boot while the loading screen is still up.
(function warmAllShaders(){
  if(typeof __bridge!=='function'||globalThis.__tideWarm)return;
  globalThis.__tideWarm=true;
  const params=new Float32Array(40),holes=new Float32Array(256);
  let id=900000;
  // Pre-compile the exact ~24 unified opaque, alpha, two-sided, coat, unlit, ocean,
  // and aperture breach shader variants at boot so zero Vulkan PSOs compile mid-walk.
  const probes=[
    [0,0,0,0],[0,8,0,0],[1,0,0,0],[1,8,0,0],[4,0,0,0],[4,15,0,0],[5,0,0,0],[5,15,0,0],
    [0,19,0,0],[16,19,0,0],[0,0,1,0],[1,0,1,0],[3,0,1,0],[5,0,1,0],[7,0,1,0],[9,0,1,0],[13,0,1,0],[4,0,1,.5],
    [16,0,0,0],[16,8,0,0],[17,0,0,0],[17,8,0,0],[20,0,0,0],[20,15,0,0]
  ];
  for(const [flags,family,unlit,clip] of probes){
    params.fill(0);
    params[3]=1;params[8]=.75;params[10]=clip;params[11]=family;params[16]=unlit;
    __bridge(2,id++,flags,params,(flags&16)?holes:null);
  }
})();
const VISIBILITY3=(()=>{
  function register(mesh,parts,finish){
    const g=mesh.geometry;
    if(!g.index||g.index.count<12288||parts.size<8)return;
    const buckets=new Map(),owners=new Map(),pos=g.attributes.position.array;
    let indices=0,vertices=0;
    // A balcony may be indexed separately from the wall below it.
    const size=g.index.count>180000?14:23;
    for(const [owner,list] of parts){
      let cell;
      for(const r of list){
        if(r.fin!==finish)continue;
        if(!cell){
          const loc=owner.tile||owner.o||owner;
          const x=Number.isFinite(loc.x)?loc.x:pos[3*r.start];
          const z=Number.isFinite(loc.y)?loc.y:pos[3*r.start+2];
          const key=Math.floor(x/size)+':'+Math.floor(z/size);
          cell=buckets.get(key);
          if(!cell){
            cell={bounds:new THREE.Box3(),runs:[],n:0,count:0,last:0,dirty:0};
            buckets.set(key,cell);
          }
          owners.set(owner,cell);
        }
        // Each primitive is indexed only within its own vertex range.
        const prev=cell.runs.at(-1);
        if(prev&&prev.start+prev.count===r.start&&prev.index+prev.length===r.index){
          prev.count+=r.count;prev.length+=r.length;
        }else cell.runs.push({start:r.start,count:r.count,index:r.index,length:r.length});
        cell.n+=r.count;cell.count+=r.length;
        vertices+=r.count;indices+=r.length;
      }
    }
    // Never drop unowned details if a painter adds decoration outside a range.
    if(indices!==g.index.count||vertices!==g.attributes.position.count||buckets.size<2)return;
    const cells=Array.from(buckets.values());
    for(const c of cells){
      const {min,max}=c.bounds;
      for(const r of c.runs){
        for(let i=r.start*3,end=(r.start+r.count)*3;i<end;i+=3){
          const x=pos[i],y=pos[i+1],z=pos[i+2];
          if(x<min.x)min.x=x;if(x>max.x)max.x=x;
          if(y<min.y)min.y=y;if(y>max.y)max.y=y;
          if(z<min.z)min.z=z;if(z>max.z)max.z=z;
        }
      }
      c.bounds.expandByScalar(.035);
    }
    mesh._tideSplit={cells,owners,source:g,p:g.attributes.position.version,c:g.attributes.color.version};
  }
  function changed(mesh,owner,attr){
    const split=mesh._tideSplit;
    if(!split)return;
    const c=split.owners.get(owner);
    if(!c)return;
    const field=attr==='position'?'p':'c',mask=field==='p'?1:2;
    const version=mesh.geometry.attributes[attr].version;
    if(version!==split[field]+1)for(const other of split.cells)other.dirty|=mask;
    c.dirty|=mask;split[field]=version;
  }
  function compact(c,source){
    const fresh=!c.g;
    if(!fresh&&!c.dirty)return c.g;
    if(fresh){
      const indices=c.n<65535?new Uint16Array(c.count):new Uint32Array(c.count);
      const attributes={};
      for(const k of ['position','normal','color','uv']){
        const n=source.attributes[k].itemSize;
        attributes[k]=new THREE.BufferAttribute(new Float32Array(n*c.n),n);
      }
      c.g={attributes,index:new THREE.BufferAttribute(indices,1)};
    }
    const a=c.g.attributes,idx=c.g.index.array,src=source.index.array;
    let base=0,at=0;
    const keys=fresh?['position','normal','color','uv']:c.dirty===3?['position','color']:c.dirty===2?['color']:['position'];
    for(const r of c.runs){
      for(const k of keys){
        const n=a[k].itemSize,d=source.attributes[k].array;
        a[k].array.set(d.subarray(r.start*n,(r.start+r.count)*n),base*n);
      }
      if(fresh){
        const delta=base-r.start;
        for(let i=r.index,end=i+r.length;i<end;i++)idx[at++]=src[i]+delta;
      }
      base+=r.count;
    }
    // The source's off-map sentinel must not inflate the shadow caster AABB.
    if(fresh||c.dirty&1){
      const p=a.position.array,lo=c.bounds.min;
      for(let i=1;i<p.length;i+=3)if(p[i]===-420){p[i-1]=lo.x;p[i]=lo.y;p[i+1]=lo.z;}
    }
    if(!fresh)for(const k of keys)a[k].needsUpdate=true;
    c.dirty=0;
    return c.g;
  }
  return {register,changed,compact};
})();
const FINISH3={
  reset(){Tide.heat=null;Tide.shockWave=null;},
  init(){},compile(){},
  shimmer(x,y,z,r,power=1){
    if(!R3.camera)return;
    const v=new THREE.Vector3(x,y,z).project(R3.camera);
    if(v.z>0 && v.z<1)Tide.heat=[v.x*.5+.5,.5-v.y*.5,r,power];
  },
  shock(x,y,z,maxR=9,power=3.5){
    if(!R3.camera)return;
    const eye=R3.camera.position;
    if(eye && Math.hypot(eye.x-x,eye.z-z)>68)return;
    const now=typeof G!=='undefined'&&Number.isFinite(G.t)?G.t:0;
    const cur=Tide.shockWave;
    if(cur && now-cur.born<.12 && cur.power>power*1.15)return;
    Tide.shockWave={x,y,z,maxR:Math.max(3.5,maxR),power:Math.max(1,power),born:now,
      dur:Math.min(.64,Math.max(.38,.34+maxR*.015))};
  }
};
Tide.framebuffer=canvas=>({
  domElement:canvas,shadowMap:{},capabilities:{maxTextureSize:8192},
  info:{render:{calls:0,triangles:0}},
  ratio:1,setPixelRatio(v){this.ratio=v;},getPixelRatio(){return this.ratio;},
  setSize(w,h){this.domElement.width=w;this.domElement.height=h;},setClearColor(){}
});
(()=>{
  const view=new THREE.Frustum(),viewSphere=new THREE.Sphere(),clip=new THREE.Matrix4();
  const frustum=new Float32Array(31),worldBox=new THREE.Box3(),castBox=new THREE.Box3();
  const fall=new THREE.Vector3(),origin=new THREE.Vector3(),inverse=new THREE.Matrix4(),skinJobs=[];
  const shadowDistances=[23,32,45,64];
  const plane=new THREE.PlaneGeometry(1,1);
  const white=new THREE.Color(1,1,1), black=new THREE.Color(0,0,0);
  const tempMatrix=new THREE.Matrix4(),spos=new THREE.Vector3(),sscale=new THREE.Vector3(),srot=new THREE.Quaternion();
  const knobs=new Float32Array(40);
  let geomSerial=0,materialSerial=0,nodeSerial=0,frame=0,textureSerial=0;
  let count=0,lights=[],tri=0,visibleSamples=0,nowCamera;
  let queue=new Float32Array(20*3000);
  const clean=180000;
  function texture(t){
    if(!t?.image || !t.image.width || !t.image.height)return 0;
    if(!t._nativeTex)t._nativeTex={id:++textureSerial,version:-1,last:-999};
    const a=t._nativeTex,img=t.image;
    if(a.version!==t.version||a.last<frame-clean){
      const canvas=typeof __canvas==='function' && img.getContext;
      const data=canvas?img.getContext('2d').getImageData(0,0,img.width,img.height).data:img.data||img.ink;
      if(!data)return 0;
      __bridge(3,a.id,img.width,img.height,data,+t.flipY,+(t.encoding===THREE.sRGBEncoding),canvas||t.isDataTexture&&t.generateMipmaps?1:0);
      a.version=t.version;
    }
    a.last=frame;return a.id;
  }
  function material(m,vertex,order,extra,feather,road){
    const variants=m._tideMats??=new Map(), key=order*16+(road?8:0)+(vertex?1:0)+(extra?2:0)+(feather?4:0);
    let entry=variants.get(key);
    if(entry?.last===frame)return entry.id;
    if(!entry){entry={id:++materialSerial,last:-999,prev:new Float32Array(40)};variants.set(key,entry);}
    else if(entry.fast&&entry.last>=frame-clean){
      const c=m.color||white,glow=m.emissive||black,op=m.opacity??1,ei=m.emissiveIntensity??1,rg=m.roughness??.81;
      const mv=m.version||0,tv=m.map?m.map.version:-1,ev=m.emissiveMap?m.emissiveMap.version:-1;
      const rdc=road?RoadDamage.count:0;
      if(entry.mv===mv&&entry.tv===tv&&entry.ev===ev&&entry.rdc===rdc&&
         entry.cr===c.r&&entry.cg===c.g&&entry.cb===c.b&&entry.op===op&&
         entry.er===glow.r&&entry.eg===glow.g&&entry.eb===glow.b&&entry.ei===ei&&entry.rg===rg){
        entry.last=frame;
        return entry.id;
      }
    }
    const un=m.uniforms||{},core=m.tideSurface,mask=m.tidePortal;
    let type=SURFACE3.codes[core?.kind]||0;
    // Asset painters can supply their own finish. Keep legacy solid meshes
    // on the same lighting path, but leave labels, masks and effects alone.
    const solid=m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial;
    if(!type&&solid&&!m.transparent){
      type=m.metalness>=.48?7:m.roughness<=.32?8:20;
    }
    if(core?.plan)type=13;
    if(m.name==='Tide TV')type=14;
    if(un.halfArc)type=15;
    if(un.noiseMap)type=16;
    if(un.gain||un.uColor&&!un.uMap)type=17;
    if(un.smSun&&!un.smSky)type=18;
    // Use the spare emission slot for the shared four-channel detail atlas.
    // Atlas and emission are mutually exclusive, floor codes stay unfiltered.
    const detail=((type>0&&type<=13)||type===24||type===23||type===21)&&!m.emissiveMap;
    const map=m.map||un.uMap?.value,tex=texture(map),floor=texture(core?.plan?.tex);
    const emit=texture(type===19?m.normalMap:detail?SURFACE3.detail():m.emissiveMap);
    const c=m.color||un.uColor?.value||white,glow=m.emissive||black;
    const u=knobs;
    u.fill(0);
    u[0]=c.r;u[1]=c.g;u[2]=c.b;u[3]=un.uOpacity?.value??(un.gain?un.gain.value*.10:m.opacity??1);
    u[4]=glow.r;u[5]=glow.g;u[6]=glow.b;u[7]=m.emissiveIntensity??1;
    u[8]=m.roughness??.81;u[9]=m.metalness??0;u[10]=m.alphaTest||0;u[11]=type;
    u[12]=map?.repeat?.x??1;u[13]=map?.repeat?.y??1;u[14]=map?.offset?.x??0;u[15]=map?.offset?.y??0;
    u[16]=+(m.isMeshBasicMaterial||m.isSpriteMaterial||m.isLineBasicMaterial||m.isPointsMaterial||m.isShaderMaterial||false);
    u[17]=+(vertex||extra);u[18]=+(map?.encoding===THREE.sRGBEncoding);u[19]=+(core?.local??!core);
    if(detail)u[20]=1;
    if(feather)u[21]=1;
    if(un.halfArc){u[20]=un.progress.value;u[21]=un.phase.value;u[22]=un.halfArc.value;u[23]=un.suction.value;}
    if(type===18)u[3]=.64;
    if(core?.plan)core.plan.area.toArray(u,24);
    if(type===19){
      const b=TIDE_FERRY.boat(),dir=b.from?-1:1;
      // The water uses the simulation clock so pause also freezes the sea.
      u[20]=core.patch;u[21]=b.y;u[22]=G.t;
      u[24]=b.x;u[25]=b.z;u[26]=dir*Math.cos(b.yaw);u[27]=-dir*Math.sin(b.yaw);
      if(b.berth<0){
        u[23]=Math.sqrt(Math.max(0,4*b.f*(1-b.f)))*(b.throttle??1);
        const at=b.from*TIDE_FERRY.period*.5+b.elapsed;
        const near=TIDE_FERRY.sample(at-.52),far=TIDE_FERRY.sample(at-1.18);
        u[12]=near.x-b.x;u[13]=near.z-b.z;u[14]=far.x-b.x;u[15]=far.z-b.z;
      }
    }
    if(mask)mask.lobby.value.toArray(u,28);
    u[32]=tex;u[33]=emit;u[34]=floor;u[35]=mask?.m.n.value||0;
    u[36]=order;u[37]=map?.wrapS===THREE.RepeatWrapping?1:0;
    u[38]=+(m.side===THREE.BackSide);u[39]=m.polygonOffset?Math.min(.002,-(m.polygonOffsetFactor||0)*.00021):0;
    const cut=(road||type===19)&&!mask&&RoadDamage.count>0;
    if(cut){u[28]=-9999;u[35]=RoadDamage.count*2;}
    const flags=(m.transparent||u[3]<.999||m.blending===THREE.AdditiveBlending?1:0)|
      (m.blending===THREE.AdditiveBlending?2:0)|(m.side!==THREE.FrontSide?4:0)|(m.depthTest===false?8:0)|
      (mask||cut?16:0);
    let send=entry.last<frame-clean||entry.flags!==flags;
    for(let i=0;i<u.length&&!send;i++){
      if(entry.prev[i]===u[i])continue;
      if(i===3 && type!==15 && u[3]>.005 && u[3]<.995 && Math.abs(entry.prev[3]-u[3])<.0025)continue;
      send=true;
    }
    let holes=null;
    if(cut){
      holes=RoadDamage.holes;
      if(!send)for(let i=0;i<u[35]*4;i++)if(entry.holes?.[i]!==holes[i]){send=true;break;}
    }else if(mask){
      holes=new Float32Array(4*Math.min(mask.m.n.value,64));
      for(let i=0;i<holes.length/4;i++)mask.m.vectors[i].toArray(holes,i*4);
      if(!send)for(let i=0;i<holes.length;i++)if(entry.holes?.[i]!==holes[i]){send=true;break;}
    }
    if(send){
      __bridge(2,entry.id,flags,u,holes);
      entry.flags=flags;entry.prev.set(u);entry.holes=cut?holes.slice():holes;
    }
    if(Tide.frameFinishes)Tide.frameFinishes[type]=(Tide.frameFinishes[type]||0)+1;
    if(!Tide.frameFinishes&&!m.uniforms&&!mask&&type!==19&&!m.tideSurface?.plan){
      entry.fast=true;
      entry.mv=m.version||0;entry.tv=m.map?m.map.version:-1;entry.ev=m.emissiveMap?m.emissiveMap.version:-1;
      entry.rdc=road?RoadDamage.count:0;
      entry.cr=c.r;entry.cg=c.g;entry.cb=c.b;entry.op=m.opacity??1;
      entry.er=glow.r;entry.eg=glow.g;entry.eb=glow.b;entry.ei=m.emissiveIntensity??1;entry.rg=m.roughness??.81;
    }else entry.fast=false;
    entry.last=frame;
    return entry.id;
  }
  function unpack(attr,dims){
    if(!attr)return null;
    if(!attr.isInterleavedBufferAttribute && attr.array instanceof Float32Array && attr.itemSize===dims)return attr.array;
    const values=new Float32Array(dims*attr.count);
    for(let j=0,k=0;j<attr.count;j++){
      values[k++]=attr.getX(j);values[k++]=attr.getY(j);
      if(dims===3)values[k++]=attr.getZ(j);
    }
    return values;
  }
  function geometry(g,mode,slot,from,len,useColor){
    const dict=g._tideBuffers??=new Map();
    const key=mode*1024+slot*2+(useColor?1:0);
    let b=dict.get(key);
    if(!b){b={id:++geomSerial,last:-999};dict.set(key,b);}
    const a=g.attributes;
    const pos=a.position,normal=a.normal,color=useColor?a.color:null,idx=g.index,uv=a.uv;
    const pv=pos.version??pos.data?.version,cv=color?.version??color?.data?.version;
    const uvv=uv?.version??uv?.data?.version,nv=normal?.version??normal?.data?.version,iv=idx?.version;
    const same=b.last>=frame-clean&&b.from===from&&b.len===len&&b.idx===idx&&b.iv===iv&&
      b.normal===normal&&b.p===pos&&b.color===color&&b.uv===uv;
    if(!same||pv!==b.pv||nv!==b.nv||cv!==b.cv||uvv!==b.uvv){
      const attributes=cv!==b.cv||uvv!==b.uvv;
      // The native vertex stream accepts RGB. Preserve the fourth component
      // of non-textured feathered overlays in a reusable auxiliary UV.
      let coords=unpack(uv,2);
      if(!uv&&color?.itemSize===4){
        if(b.fade?.length!==color.count*2)b.fade=new Float32Array(color.count*2);
        coords=b.fade;
        if(!same||cv!==b.cv)for(let i=0;i<color.count;i++)coords[2*i+1]=color.getW(i);
      }
      if(same&&b.dynamic&&mode===0&&!a.tip&&!a.skinIndex&&(!normal||b.hasNormal)){
        __bridge(12,b.id,pv!==b.pv?unpack(pos,3):null,nv!==b.nv?unpack(normal,3):null,
          attributes?unpack(color,3):null,attributes?coords:null);
        b.pv=pv;b.nv=nv;b.cv=cv;b.uvv=uvv;b.last=frame;return b.id;
      }
      if(same&&b.dynamic&&!a.tip&&nv===b.nv&&__bridge(11,b.id,pv!==b.pv?unpack(pos,3):null,
          attributes?unpack(color,3):null,attributes?coords:null)){
        b.pv=pv;b.cv=cv;b.uvv=uvv;b.last=frame;return b.id;
      }
      let p=unpack(pos,3);
      if(a.tip&&normal){
        const tip=a.tip.array;p=p.slice();
        for(let i=0;i<p.length;i+=3){
          const k=tip[i];p[i]+=normal.array[i]*k*.81+tip[i+1];p[i+1]+=normal.array[i+1]*k*.81-.12*k;p[i+2]+=normal.array[i+2]*k*.81-.78*k;
        }
      }
      const nArr=unpack(normal,3);
      const hasNormal=!!(nArr&&nArr.length===p.length);
      const dynamic=!!(b.dynamic||same||pv||nv||cv||uvv||
        pos.usage===THREE.DynamicDrawUsage||normal?.usage===THREE.DynamicDrawUsage||color?.usage===THREE.DynamicDrawUsage);
      __bridge(1,b.id,mode,p,nArr,unpack(color,3),coords,idx?.array||null,from,len,
        idx?.array?.BYTES_PER_ELEMENT||0,+dynamic,a.skinIndex?.array||null,a.skinWeight?.array||null);
      Object.assign(b,{p:pos,pv,color,cv,uv,uvv,normal,nv,idx,iv,len,from,dynamic,hasNormal});
    }
    b.last=frame;return b.id;
  }
  const scratch=new THREE.Matrix4();
  // All part matrices are column-major. The native side converts them to
  // row-major multimesh buffers in one pass per changed batch.
  function points(o,m,a,b){
    const g=o.geometry,attr=g.attributes,p=attr.position.array;
    const ct=b-a;if(ct<1)return;
    const data=o._particles??={matrix:new Float32Array(attr.position.count*16),color:new Float32Array(attr.position.count*4)};
    const rot=nowCamera.matrixWorld.elements,c=attr.aColor?.array||attr.color?.array,opacity=attr.aAlpha?.array;
    for(let i=a;i<b;i++){
      let j=(i-a)*16;
      const sz=attr.aSize?.array?.[i]??m.size??.1,mat=data.matrix;
      for(let col=0;col<3;col++)for(let row=0;row<3;row++)mat[j+4*col+row]=rot[4*col+row]*sz;
      mat[j+12]=p[i*3];mat[j+13]=p[i*3+1];mat[j+14]=p[i*3+2];mat[j+15]=1;
      j=(i-a)*4;
      data.color[j]=c?.[i*3]??1;data.color[j+1]=c?.[i*3+1]??1;data.color[j+2]=c?.[i*3+2]??1;data.color[j+3]=opacity?.[i]??1;
    }
    send(o,plane,m,0,0,0,6,o.matrixWorld,ct,data.matrix,data.color,4);
  }
  function send(o,g,m,slot,mode,from,len,world,instCount=0,matrices=null,colors=null,channels=3){
    if(!m||!m.visible||m.opacity===0||len<(mode?2:3))return;
    const batch=o._tideBatch??=[];
    let e=batch[slot];if(!e)e=batch[slot]={id:++nodeSerial,last:-999};
    const useColor=!!(g.attributes.color && (m.vertexColors||m.isShaderMaterial));
    const mesh=geometry(g,mode,slot,from,len,useColor);
    const feather=useColor&&!g.attributes.uv&&g.attributes.color.itemSize===4&&!m.map&&m.transparent;
    const road=o.roadSurface??=!!(m.tideSurface?.plan||/^(cityroads:|bay:|cw3:ground)/.test(o.name)||o.parent?.name==='cityroads:base');
    const mat=material(m,useColor,o.renderOrder||0,!!colors,feather,road);
    if(o.isSkinnedMesh&&o.skeleton)skinJobs.push(o,e);
    if(instCount){
      const version=(o.instanceMatrix?.version||0)+(o.instanceColor?.version||0)+(g.attributes.aFade?.version||0);
      if(o.isPoints||e.last<frame-clean||e.version!==version||e.instCount!==instCount||e.mesh!==mesh){
        const matSlice=matrices&&matrices.length>instCount*16?matrices.subarray(0,instCount*16):matrices;
        const colSlice=colors&&colors.length>instCount*channels?colors.subarray(0,instCount*channels):colors;
        const fadeArr=g.attributes.aFade?.array;
        const fadeSlice=fadeArr&&fadeArr.length>instCount?fadeArr.subarray(0,instCount):fadeArr||null;
        __bridge(4,e.id,mesh,instCount,matSlice,colSlice,channels,fadeSlice);
        e.version=version;e.instCount=instCount;e.mesh=mesh;
      }
    }
    e.last=frame;
    if(count+20>queue.length){const bigger=new Float32Array(queue.length*2);bigger.set(queue);queue=bigger;}
    queue[count++]=e.id;queue[count++]=mesh;queue[count++]=mat;
    queue[count++]=(o.castShadow?1:0)|(instCount?2:0)|(o._shadowOnly?4:0);
    queue.set(world.elements,count);count+=16;
    if(!mode)tri+=len/3*(instCount||1);
  }
  function pose(o,e){
    const {bones,boneInverses}=o.skeleton;
    if(!bones.length)return;
    if(e.pose?.length!==bones.length*16)e.pose=new Float32Array(bones.length*16);
    inverse.copy(o.matrixWorld).invert();
    for(let i=0;i<bones.length;i++){
      tempMatrix.multiplyMatrices(inverse,bones[i].matrixWorld).multiply(boneInverses[i]).multiply(o.bindMatrix);
      tempMatrix.toArray(e.pose,16*i);
    }
    __bridge(10,e.id,e.pose);
  }
  function visible(o){
    const g=o.geometry;
    if(!g?.attributes?.position)return false;
    if(o.isInstancedMesh)return o.count>0;
    if(o.frustumCulled===false||o.isPoints)return true;
    if(!g.boundingSphere)g.computeBoundingSphere();
    const bs=g.boundingSphere;
    if(!bs)return true;
    const mv=o._mwVer||0;
    let ws=o._ws;
    if(!ws||o._wsG!==g||o._wsV!==mv||o._wsR!==bs.radius){
      ws=o._ws||(o._ws=new THREE.Sphere());
      ws.copy(bs).applyMatrix4(o.matrixWorld);
      o._wsG=g;o._wsV=mv;o._wsR=bs.radius;
    }
    return sphereVisible(ws,o.castShadow);
  }
  function sphereVisible(ws,cast){
    if(view.intersectsSphere(ws))return true;
    if(!cast)return false;
    // Include a caster outside the view only when its projected shadow
    // can reach the camera frustum within the selected shadow range.
    const r=ws.radius,center=ws.center;
    const span=Math.min(150,Math.max(0,(center.y+r+3)/Math.max(.05,frustum[28])));
    fall.set(frustum[27],frustum[28],frustum[29]).multiplyScalar(-span);
    castBox.min.copy(center);castBox.max.copy(center);
    castBox.expandByPoint(fall.add(center)).expandByScalar(r);
    return castBox.distanceToPoint(nowCamera.position)<=frustum[30] && view.intersectsBox(castBox);
  }
  function cells(o){
    const split=o._tideSplit,g=o.geometry;
    // Range notifications identify exactly which cell changed. Untracked
    // writes (for example an entire street light fade) invalidate all cells.
    const pv=g.attributes.position.version,cv=g.attributes.color.version;
    const dirty=(split.p===pv?0:1)|(split.c===cv?0:2);
    split.p=pv;split.c=cv;
    const m=o.matrixWorld.elements;
    const flat=m[0]===1&&m[5]===1&&m[10]===1&&!m[1]&&!m[2]&&!m[4]&&!m[6]&&!m[8]&&!m[9];
    if(flat)origin.set(m[12],m[13],m[14]);
    for(const c of split.cells){
      c.dirty|=dirty;
      worldBox.copy(c.bounds);
      if(flat)worldBox.translate(origin);else worldBox.applyMatrix4(o.matrixWorld);
      if(!view.intersectsBox(worldBox)){
        // A building behind the camera can still cast a shadow in front of it.
        let casts=false;
        if(o.castShadow){
          const travel=Math.min(150,Math.max(0,(worldBox.max.y+3)/Math.max(.05,frustum[28])));
          fall.set(frustum[27],frustum[28],frustum[29]).multiplyScalar(-travel);
          castBox.copy(worldBox).translate(fall).union(worldBox);
          casts=castBox.distanceToPoint(nowCamera.position)<=frustum[30]&&view.intersectsBox(castBox);
        }
        if(!casts)continue;
      }
      c.last=frame;c.renderOrder=o.renderOrder;c.castShadow=o.castShadow;
      c.roadSurface??=!!(o.material.tideSurface?.plan||/^(cityroads:|bay:|cw3:ground)/.test(o.name)||o.parent?.name==='cityroads:base');
      send(c,VISIBILITY3.compact(c,g),o.material,0,0,0,c.count,o.matrixWorld);
    }
  }
  // Mirror Object3D.updateMatrixWorld while submitting. Hidden subtrees pay
  // nothing per descendant. Remember an ancestor's move for their first
  // visible frame and leave precomputed static city transforms untouched.
  function visit(o,update,force){
    if(!o.visible){
      if(force)o.matrixWorldNeedsUpdate=true;
      return;
    }
    if(o._cullSphere&&!o._cb3Building?.collapsing&&!force&&!o.matrixWorldNeedsUpdate&&!sphereVisible(o._cullSphere,o._cullCast!==false)){
      return;
    }
    if(update){
      if(o.matrixAutoUpdate){
        const p=o.position,q=o.quaternion,sc=o.scale,t=o._trs;
        if(!t){
          o.updateMatrix();
          const nt=o._trs=new Float64Array(10);
          nt[0]=p.x;nt[1]=p.y;nt[2]=p.z;nt[3]=q._x;nt[4]=q._y;nt[5]=q._z;nt[6]=q._w;nt[7]=sc.x;nt[8]=sc.y;nt[9]=sc.z;
        }else if(t[0]!==p.x||t[1]!==p.y||t[2]!==p.z||t[3]!==q._x||t[4]!==q._y||t[5]!==q._z||t[6]!==q._w||t[7]!==sc.x||t[8]!==sc.y||t[9]!==sc.z){
          o.updateMatrix();
          t[0]=p.x;t[1]=p.y;t[2]=p.z;t[3]=q._x;t[4]=q._y;t[5]=q._z;t[6]=q._w;t[7]=sc.x;t[8]=sc.y;t[9]=sc.z;
        }
      }
      if(force||o.matrixWorldNeedsUpdate){
        if(o.parent)o.matrixWorld.multiplyMatrices(o.parent.matrixWorld,o.matrix);
        else o.matrixWorld.copy(o.matrix);
        o.matrixWorldNeedsUpdate=false;force=true;
        o._mwVer=(o._mwVer||0)+1;
        if(o.isSkinnedMesh)o.bindMatrixInverse.copy(o.bindMode==='detached'?o.bindMatrix:o.matrixWorld).invert();
      }
    }
    if(o.isLight){
      if((o.isPointLight||o.isSpotLight)&&o.intensity>.001){
        const p=o.matrixWorld.elements,c=o.color;
        let target=o.isSpotLight?o.target.position:null;
        lights.push([p[12],p[13],p[14],c.r,c.g,c.b,o.intensity,o.distance||10,
          target?.x??0,target?.y??0,target?.z??0,o.angle||0]);
      }
    }else if(o.isSprite){
      const m=o.material;
      if(m&&m.visible&&m.opacity>.002){
        spos.setFromMatrixPosition(o.matrixWorld);
        sscale.setFromMatrixScale(o.matrixWorld);
        if(!m.sizeAttenuation)sscale.multiplyScalar(nowCamera.position.distanceTo(spos));
        viewSphere.center.copy(spos);
        viewSphere.radius=Math.max(sscale.x,sscale.y,sscale.z)*.9;
        if(o.frustumCulled===false||view.intersectsSphere(viewSphere)){
          srot.setFromRotationMatrix(nowCamera.matrixWorld);
          tempMatrix.compose(spos,srot,sscale);
          if(m.rotation)tempMatrix.multiply(scratch.makeRotationZ(m.rotation));
          if(o.center)tempMatrix.multiply(scratch.makeTranslation(.5-o.center.x,.5-o.center.y,0));
          send(o,plane,m,0,0,0,6,tempMatrix);
        }
      }
    }else if(o._tideSplit&&o._tideSplit.source===o.geometry&&!Array.isArray(o.material)&&
             !o.geometry.drawRange.start&&o.geometry.drawRange.count>=o.geometry.index.count){
      cells(o);
    }else if((o.isMesh||o.isLine||o.isPoints)&&visible(o)){
      const g=o.geometry,m=o.material;
      if(o.name==='coat:guard-hairs'){
        const quality=nowCamera.isOrthographicCamera?2:Tide.fur??[0,0,1,2][DAY3.level];
        if(!quality)return;
        g.setDrawRange(0,2*Math.floor((quality===2?.50:.19)*g.attributes.position.count));
      }
      const first=g.drawRange.start||0;
      const last=Math.min(g.index?.count??g.attributes.position.count,first+g.drawRange.count);
      const mode=o.isLineSegments?1:o.isLine?2:0;
      if(last>first){
        if(o.isPoints)points(o,m,first,last);
        else if(Array.isArray(m)){
          for(let i=0;i<g.groups.length;i++){
            const sub=g.groups[i],from=Math.max(first,sub.start),to=Math.min(last,sub.start+sub.count);
            send(o,g,m[sub.materialIndex],i,mode,from,to-from,o.matrixWorld,o.isInstancedMesh?o.count:0,o.instanceMatrix?.array,o.instanceColor?.array);
          }
        }else send(o,g,m,0,mode,first,last-first,o.matrixWorld,o.isInstancedMesh?o.count:0,o.instanceMatrix?.array,o.instanceColor?.array);
      }
    }
    const children=o.children;
    for(let i=0;i<children.length;i++){
      const child=children[i];
      visit(child,force||(update&&child.matrixWorldAutoUpdate),force);
    }
  }
  Tide.prewarmGpu=(scene,fx=0,fz=0)=>{
    if(!scene||typeof __bridge!=='function')return;
    if(typeof SURFACE3!=='undefined'&&SURFACE3.detail)texture(SURFACE3.detail());
    const seenMat=new Set(),seenGeo=new Set();
    const hasFocus=Number.isFinite(fx)&&Number.isFinite(fz)&&(fx!==0||fz!==0);
    const warmMat=m=>{
      if(!m||seenMat.has(m))return;
      seenMat.add(m);
      const un=m.uniforms||{};
      texture(m.map||un.uMap?.value);
      texture(m.emissiveMap);
      texture(m.normalMap);
      texture(m.tideSurface?.plan?.tex);
    };
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{
      const m=o.material;
      if(m){
        if(Array.isArray(m))for(let i=0;i<m.length;i++)warmMat(m[i]);
        else warmMat(m);
      }
      if(!(o.isMesh||o.isLine)||o.isPoints)return;
      const g=o.geometry;
      if(!g?.attributes?.position)return;
      if(o._tideSplit&&o._tideSplit.source===g&&!Array.isArray(m)){
        const useColor=!!(g.attributes.color&&(m?.vertexColors||m?.isShaderMaterial));
        for(const c of o._tideSplit.cells){
          if(hasFocus){
            const cx=(c.bounds.min.x+c.bounds.max.x)*.5,cz=(c.bounds.min.z+c.bounds.max.z)*.5;
            if((cx-fx)*(cx-fx)+(cz-fz)*(cz-fz)>210*210)continue;
          }
          const cg=VISIBILITY3.compact(c,g);
          geometry(cg,0,0,0,c.count,useColor);
        }
        return;
      }
      if(seenGeo.has(g))return;
      if(hasFocus&&!o.isInstancedMesh){
        if(!g.boundingSphere)g.computeBoundingSphere();
        const bs=g.boundingSphere;
        if(bs&&bs.radius<120){
          const e=o.matrixWorld.elements;
          const wx=bs.center.x+e[12],wz=bs.center.z+e[14];
          if((wx-fx)*(wx-fx)+(wz-fz)*(wz-fz)>(240+bs.radius)*(240+bs.radius))return;
        }
      }
      seenGeo.add(g);
      const mode=o.isLineSegments?1:o.isLine?2:0;
      const len=g.index?.count??g.attributes.position.count;
      if(len<(mode?2:3))return;
      if(Array.isArray(m)&&g.groups?.length){
        for(let i=0;i<g.groups.length;i++){
          const sub=g.groups[i],sm=m[sub.materialIndex];
          if(!sm||sub.count<3)continue;
          const uc=!!(g.attributes.color&&(sm.vertexColors||sm.isShaderMaterial));
          geometry(g,mode,i,sub.start,sub.count,uc);
        }
      }else{
        const uc=!!(g.attributes.color&&(m?.vertexColors||m?.isShaderMaterial));
        geometry(g,mode,0,0,len,uc);
      }
    });
  };
  Tide.submit=(scene,cam,sun,hemi,ambient,mood)=>{
    if(Tide.inspectionCamera&&scene===R3.scene)cam=Tide.inspectionCamera;
    frame++;nowCamera=cam;count=tri=0;lights=[];skinJobs.length=0;
    if(Tide.readback)Tide.frameFinishes={};
    cam.updateMatrixWorld();
    view.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    if(scene===R3.scene)scene.onBeforeRender(R3.renderer,scene,cam);
    const s=DAY3.view,v=cam.matrixWorld.elements;
    for(let i=0;i<6;i++){
      view.planes[i].normal.toArray(frustum,i*4);
      frustum[i*4+3]=view.planes[i].constant;
    }
    frustum[24]=v[12];frustum[25]=v[13];frustum[26]=v[14];
    s.key.toArray(frustum,27);frustum[30]=shadowDistances[DAY3.shadowRange]+6;
    if(scene===R3.scene)CWATER.prepare(cam);
    visit(scene,true,false);
    // A joint may belong to a later sibling. Sample only after the final
    // visible transforms are known, including the first frame after a cut.
    for(let i=0;i<skinJobs.length;i+=2)pose(skinJobs[i],skinJobs[i+1]);
    __bridge(5,queue,count,frustum);
    const env={matrix:v,fov:cam.fov,near:cam.near,far:cam.far,light:sun?.intensity??1.8,
      direct:sun?.color?.toArray()||[1,.92,.75],hemi:hemi?.color?.toArray()||[1,.9,.86],
      horizon:DAY3.horizon.toArray(),top:DAY3.zenith.toArray(),dir:s.key.toArray(),solar:s.sun.toArray(),
      ambient:ambient?.color?.toArray()||[1,.87,.73],fog:scene.fog?.color.toArray()||[.6,.8,.92],density:scene.fog?.density||0,
      day:s.day,lamps:s.lamps,room:s.indoor,cloud:s.cloud,wet:s.wet,flash:s.flash,night:s.night,dusk:s.dusk,
      shake:G.shake,lights,underground:s.underground,heat:Tide.heat,run:rat.sprinting?1:0};
    const sw=Tide.shockWave;
    if(sw){
      const now=typeof G!=='undefined'&&Number.isFinite(G.t)?G.t:sw.born;
      const age=now-sw.born;
      if(age>=0 && age<sw.dur){
        const u=age/sw.dur,easeOut=1-Math.pow(1-u,3);
        const rad=.45+sw.maxR*easeOut;
        const flash=.42*Math.exp(-age*14)*Math.min(1.4,sw.power*.28);
        const sc=Math.min(.78,Math.max(.24,sw.maxR*.032));
        const str=(1-u*u)*Math.min(1.15,.42+sw.power*.14);
        env.shock=[sw.x,sw.y,sw.z,rad,flash,sc,str];
      }else if(age>=sw.dur)Tide.shockWave=null;
    }
    Tide.lighting=env;
    Tide.heat=null;
    if(R3.renderer){R3.renderer.info.render.calls=count/20;R3.renderer.info.render.triangles=Math.round(tri);}
  };
})();
