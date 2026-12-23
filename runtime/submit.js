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
  // Pre-compile every unique unified surface.txt shader variant (opaque, coated,
  // discard, alpha, additive, two-sided, unlit, ocean, and aperture cut) at boot.
  const probes=[
    [0,1,0,0],[0,8,0,0],[0,1,0,.5],[0,8,0,.5],
    [1,1,0,0],[1,8,0,0],[1,15,0,0],[1,1,0,.5],[1,8,0,.5],
    [3,1,0,0],[7,1,0,0],
    [4,1,0,0],[4,8,0,0],[4,15,0,0],[4,1,0,.5],[4,8,0,.5],
    [5,1,0,0],[5,8,0,0],[5,15,0,0],[5,1,0,.5],[5,8,0,.5],
    [0,19,0,0],[16,19,0,0],
    [0,0,1,0],[0,0,1,.5],[1,0,1,0],[1,0,1,.5],[3,0,1,0],[4,0,1,0],[4,0,1,.5],[5,0,1,0],[5,0,1,.5],[7,0,1,0],[9,0,1,0],[13,0,1,0],
    [16,1,0,0],[16,8,0,0],[16,1,0,.5],[16,8,0,.5],[16,0,1,0],[16,0,1,.5],[17,1,0,0],[17,8,0,0],[17,0,1,.5],[20,1,0,0],[20,8,0,0],[20,1,0,.5],[20,8,0,.5],[20,0,1,0],[20,0,1,.5],[20,15,0,0]
  ];
  const entries=[];
  for(const [flags,family,unlit,clip] of probes){
    params.fill(0);
    params[0]=.8;params[1]=.8;params[2]=.8;params[3]=flags&1?.5:1;
    params[8]=.75;params[10]=clip;params[11]=family;params[16]=unlit;
    params[17]=1;params[19]=1;
    const mid=id++;
    __bridge(2,mid,flags,params,(flags&16)?holes:null);
    entries.push({mid,flags,family,unlit,clip});
  }
  globalThis.__tideWarmProbes=entries;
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
    const superMap=new Map();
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
      const gx=Math.floor((min.x+max.x)*.5/(size*4)),gz=Math.floor((min.z+max.z)*.5/(size*4));
      const gkey=gx+':'+gz;
      let grp=superMap.get(gkey);
      if(!grp){grp={bounds:new THREE.Box3(),cells:[]};superMap.set(gkey,grp);}
      grp.bounds.union(c.bounds);
      grp.cells.push(c);
    }
    const groups=superMap.size>=2&&cells.length>=12?Array.from(superMap.values()):null;
    mesh._tideSplit={cells,groups,owners,source:g,p:g.attributes.position.version,c:g.attributes.color.version};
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
    if(cur && now>=cur.born && now-cur.born<.12 && cur.power>power*1.15)return;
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
  const shadowDistances=[23,32,42,60];
  const plane=new THREE.PlaneGeometry(1,1);
  const white=new THREE.Color(1,1,1), black=new THREE.Color(0,0,0);
  const tempMatrix=new THREE.Matrix4(),spos=new THREE.Vector3(),sscale=new THREE.Vector3(),srot=new THREE.Quaternion();
  const knobs=new Float32Array(40);
  let geomSerial=0,materialSerial=0,nodeSerial=0,frame=0,textureSerial=0;
  let strips=null;
  let count=0,lights=[],tri=0,visibleSamples=0,nowCamera,coldVerts=0,coldUploadMs=0;
  let queue=new Float32Array(20*3000);
  const clean=180000;
  function texture(t){
    if(!t?.image || !t.image.width || !t.image.height)return 0;
    if(!t._nativeTex)t._nativeTex={id:++textureSerial,version:-1,last:-999};
    const a=t._nativeTex,img=t.image;
    if(t._released && a.version===t.version){a.last=frame;return a.id;}
    if(a.version!==t.version||a.last<frame-clean){
      const t0=nowCamera?performance.now():0;
      const canvas=typeof __canvas==='function' && img.getContext;
      const data=canvas?img.getContext('2d').getImageData(0,0,img.width,img.height).data:img.data||img.ink;
      if(!data)return 0;
      __bridge(3,a.id,img.width,img.height,data,+t.flipY,+(t.encoding===THREE.sRGBEncoding),canvas||(t.isDataTexture||t.isCanvasTexture)&&t.generateMipmaps?1:0);
      a.version=t.version;
      if(t._releaseCanvas && img.ink && typeof __ink==='function'){
        __ink(-1,img.ink);
        img.ink=0;
        t._released=true;
      }
      if(t0)coldUploadMs+=performance.now()-t0;
    }
    a.last=frame;return a.id;
  }
  function material(m,vertex,order,extra,feather,road){
    const key=order*16+(road?8:0)+(vertex?1:0)+(extra?2:0)+(feather?4:0);
    let entry=key===0?m._tideM0:key===1?m._tideM1:m._tideMats?.get(key);
    if(entry?.last===frame)return entry.id;
    if(!entry){
      const variants=m._tideMats??=new Map();
      entry=variants.get(key);
      if(!entry){entry={id:++materialSerial,last:-999,prev:new Float32Array(40)};variants.set(key,entry);}
      if(key===0)m._tideM0=entry;else if(key===1)m._tideM1=entry;
    }
    else if(entry.fast&&entry.last>=frame-clean){
      const c=m.color||white,glow=m.emissive||black,op=m.opacity??1,ei=m.emissiveIntensity??1,rg=m.roughness??.81;
      const mv=m.version||0,tv=m.map?m.map.version:-1,ev=m.emissiveMap?m.emissiveMap.version:-1;
      const rdc=road?RoadDamage.count:0;
      const mn=m.tidePortal?m.tidePortal.m.n.value:0;
      if(entry.mv===mv&&entry.tv===tv&&entry.ev===ev&&entry.rdc===rdc&&entry.mn===mn&&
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
    // Negative warning.w tags sewer surfaces, independent of the ocean shader.
    if(m.sewerSurface){
      u[23]=m.sewerSurface==='water'?-2:-1;
      u[22]=m.drift||0;
      u[24]=m.flow||0;
    }
    if(m.farFacade)u[22]=1;
    const maskN=mask?mask.m.n.value:0;
    const maskActive=maskN>0;
    if(maskActive)mask.lobby.value.toArray(u,28);
    u[32]=tex;u[33]=emit;u[34]=floor;u[35]=maskN;
    u[36]=order;u[37]=map?.wrapS===THREE.RepeatWrapping?1:0;
    u[38]=+(m.side===THREE.BackSide);u[39]=m.polygonOffset?Math.min(.002,-(m.polygonOffsetFactor||0)*.00021):0;
    const cut=(road||type===19)&&!maskActive&&RoadDamage.count>0;
    if(cut){u[28]=-9999;u[35]=RoadDamage.count*2;}
    const flags=(m.transparent||u[3]<.999||m.blending===THREE.AdditiveBlending?1:0)|
      (m.blending===THREE.AdditiveBlending?2:0)|(m.side!==THREE.FrontSide?4:0)|(m.depthTest===false?8:0)|
      (maskActive||cut?16:0);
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
    }else if(maskActive){
      holes=new Float32Array(4*Math.min(maskN,64));
      for(let i=0;i<holes.length/4;i++)mask.m.vectors[i].toArray(holes,i*4);
      if(!send)for(let i=0;i<holes.length;i++)if(entry.holes?.[i]!==holes[i]){send=true;break;}
    }
    if(send){
      __bridge(2,entry.id,flags,u,holes);
      entry.flags=flags;entry.prev.set(u);entry.holes=cut?holes.slice():holes;
    }
    if(Tide.frameFinishes)Tide.frameFinishes[type]=(Tide.frameFinishes[type]||0)+1;
    if(!Tide.frameFinishes&&!m.uniforms&&!maskActive&&type!==19&&m.sewerSurface!=='water'&&!m.tideSurface?.plan){
      entry.fast=true;
      entry.mv=m.version||0;entry.tv=m.map?m.map.version:-1;entry.ev=m.emissiveMap?m.emissiveMap.version:-1;
      entry.rdc=road?RoadDamage.count:0;entry.mn=maskN;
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
    const key=mode*1024+slot*2+(useColor?1:0);
    let b=key===0?g._tideB0:key===1?g._tideB1:g._tideBuffers?.get(key);
    if(b&&b.last>=frame-clean&&b.from===from&&b.len===len&&!b.dynamic){
      const pos=g.attributes.position;
      if(b.p===pos&&(pos.version??pos.data?.version)===b.pv){
        b.last=frame;return b.id;
      }
    }
    if(!b){
      const dict=g._tideBuffers??=new Map();
      b=dict.get(key);
      if(!b){b={id:++geomSerial,last:-999};dict.set(key,b);}
      if(key===0)g._tideB0=b;else if(key===1)g._tideB1=b;
    }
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
          const k=tip[i];
          const nx=normal.array[i],ny=normal.array[i+1],nz=normal.array[i+2];
          // Project fur flow onto the tangent plane so hairs wrap smoothly around the rump instead of poking radially out.
          const fx=0,fy=-.24,fz=-1;
          const d=fx*nx+fy*ny+fz*nz;
          const tx=fx-d*nx,ty=fy-d*ny,tz=fz-d*nz;
          const tl=Math.hypot(tx,ty,tz)||1;
          const lift=k*.26,lay=k*.78/tl;
          p[i]+=nx*lift+tx*lay+tip[i+1]*.45;
          p[i+1]+=ny*lift+ty*lay;
          p[i+2]+=nz*lift+tz*lay;
        }
      }
      const nArr=unpack(normal,3);
      const hasNormal=!!(nArr&&nArr.length===p.length);
      const dynamic=!!(b.dynamic||same||pv||nv||cv||uvv||
        pos.usage===THREE.DynamicDrawUsage||normal?.usage===THREE.DynamicDrawUsage||color?.usage===THREE.DynamicDrawUsage);
      const t0=nowCamera?performance.now():0;
      __bridge(1,b.id,mode,p,nArr,unpack(color,3),coords,idx?.array||null,from,len,
        idx?.array?.BYTES_PER_ELEMENT||0,+dynamic,a.skinIndex?.array||null,a.skinWeight?.array||null);
      if(t0)coldUploadMs+=performance.now()-t0;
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
  function send(o,g,m,slot,mode,from,len,world,instCount=0,matrices=null,colors=null,channels=3,castOverride=-1){
    if(!m||!m.visible||m.opacity===0||len<(mode?2:3))return;
    const useColor=!!(g.attributes.color && (m.vertexColors||m.isShaderMaterial));
    // Budget cold distant geometry/texture uploads per frame so entering a dense district
    // or whipping the camera never stalls 30-70ms in one frame; objects within 14m always upload immediately.
    if(coldUploadMs>=2.4&&nowCamera&&!Tide.strictVerify&&!o.isSkinnedMesh&&!o.isPoints){
      const gKey=mode*1024+slot*2+(useColor?1:0);
      const gb=gKey===0?g._tideB0:gKey===1?g._tideB1:g._tideBuffers?.get(gKey);
      const coldGeo=!gb||gb.last<frame-clean;
      const tex=m.map;
      const coldTex=!!(tex&&tex.image&&(!tex._nativeTex||tex._nativeTex.version!==tex.version));
      if(coldGeo||coldTex){
        const camP=nowCamera.position;
        const c=o._ws?.center;
        const ox=c?c.x:world.elements[12],oz=c?c.z:world.elements[14];
        const r=o._ws?.radius||(o.isInstancedMesh?16:0);
        const dx=ox-camP.x,dz=oz-camP.z;
        if((r<80&&dx*dx+dz*dz>(14+r)*(14+r))||(coldUploadMs>=4.0&&dx*dx+dz*dz>(22+r)*(22+r)))return;
      }
    }
    const batch=o._tideBatch??=[];
    let e=batch[slot];if(!e)e=batch[slot]={id:++nodeSerial,last:-999};
    const mesh=geometry(g,mode,slot,from,len,useColor);
    const feather=useColor&&!g.attributes.uv&&g.attributes.color.itemSize===4&&!m.map&&m.transparent;
    const road=o.roadSurface??=!!(m.tideSurface?.plan||/^(cityroads:|bay:|cw3:ground)/.test(o.name)||o.parent?.name==='cityroads:base');
    const mat=material(m,useColor,o.renderOrder||0,!!colors,feather,road);
    if(o.isSkinnedMesh&&o.skeleton)skinJobs.push(o,e);
    if(instCount){
      if(o._tideWheels&&o._tideWheelCars>0){
        const version=(o._tideWheelsVer||0);
        if(e.last<frame-clean||e.version!==version||e.instCount!==instCount||e.mesh!==mesh){
          const wc=o._tideWheelCars;
          const wSlice=o._tideWheels.length>wc*16?o._tideWheels.subarray(0,wc*16):o._tideWheels;
          __bridge(14,e.id,mesh,wc,wSlice,instCount);
          e.version=version;e.instCount=instCount;e.mesh=mesh;
        }
      }else if(o._tideTrs){
        const version=(o._tideTrsVer||0)+(o.instanceColor?.version||0)+(g.attributes.aFade?.version||0);
        if(e.last<frame-clean||e.version!==version||e.instCount!==instCount||e.mesh!==mesh){
          const trsSlice=o._tideTrs.length>instCount*9?o._tideTrs.subarray(0,instCount*9):o._tideTrs;
          const colSlice=colors&&colors.length>instCount*channels?colors.subarray(0,instCount*channels):colors;
          const fadeArr=g.attributes.aFade?.array;
          const fadeSlice=fadeArr&&fadeArr.length>instCount?fadeArr.subarray(0,instCount):fadeArr||null;
          __bridge(13,e.id,mesh,instCount,trsSlice,colSlice,channels,fadeSlice);
          e.version=version;e.instCount=instCount;e.mesh=mesh;
        }
      }else{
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
    }
    e.last=frame;
    if(count+20>queue.length){const bigger=new Float32Array(queue.length*2);bigger.set(queue);queue=bigger;}
    let castShadow=castOverride>=0?castOverride:(o.castShadow?1:0);
    if(castShadow&&!instCount&&!o._shadowOnly&&nowCamera&&o._ws){
      const ws=o._ws,camP=nowCamera.position;
      const r=ws.radius,cx=ws.center.x,cy=ws.center.y,cz=ws.center.z;
      const span=Math.min(75,Math.max(0,(cy+r+.5)/Math.max(.10,frustum[28])));
      const maxReach=frustum[30]+r+span;
      const dx=cx-camP.x,dy=cy-camP.y,dz=cz-camP.z;
      if(dx*dx+dy*dy+dz*dz>maxReach*maxReach)castShadow=0;
    }
    const we=world.elements;
    if(!Number.isFinite(we[0]+we[1]+we[2]+we[4]+we[5]+we[6]+we[8]+we[9]+we[10]+we[12]+we[13]+we[14]))return;
    queue[count++]=e.id;queue[count++]=mesh;queue[count++]=mat;
    queue[count++]=castShadow|(instCount?2:0)|(o._shadowOnly?4:0);
    queue.set(we,count);count+=16;
    if(!mode){
      const tCount=len/3*(instCount||1);
      tri+=tCount;
      if(Tide.triSample){
        let tag=o.name||'';
        if(!tag&&o.parent)tag=o.parent.name||(o.parent.parent?.name||'');
        if(!tag)tag=instCount?'instMesh':(o._wbox?'cell':'mesh');
        tag+=(castShadow?':S':'')+(instCount?':I':'');
        const rec=Tide.triSample[tag]||(Tide.triSample[tag]=[0,0]);
        rec[0]+=tCount;rec[1]++;
      }
    }
  }
  function pose(o,e){
    const {bones,boneInverses}=o.skeleton;
    if(!bones.length)return;
    const src=o._tidePoseSrc;
    if(src&&e.pose&&e.poseVer===src._poseVer&&e.poseFrame>=frame-clean)return;
    if(e.pose?.length!==bones.length*16)e.pose=new Float32Array(bones.length*16);
    inverse.copy(o.matrixWorld).invert();
    for(let i=0;i<bones.length;i++){
      tempMatrix.multiplyMatrices(inverse,bones[i].matrixWorld).multiply(boneInverses[i]).multiply(o.bindMatrix);
      tempMatrix.toArray(e.pose,16*i);
    }
    __bridge(10,e.id,e.pose);
    if(src){e.poseVer=src._poseVer;e.poseFrame=frame;}
  }
  function visible(o){
    const g=o.geometry;
    if(!g?.attributes?.position)return false;
    if(o.isInstancedMesh)return o.count>0;
    if(o.frustumCulled===false||o.isPoints)return true;
    if(o._wsStatic&&o._wsG===g&&o._wsV===(o._mwVer||0))return sphereVisible(o._ws,o.castShadow);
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
    if(!o.matrixAutoUpdate)o._wsStatic=true;
    return sphereVisible(ws,o.castShadow);
  }
  function frustumSphere(cx,cy,cz,negR){
    const f=frustum;
    if(f[0]*cx+f[1]*cy+f[2]*cz+f[3]<negR)return false;
    if(f[4]*cx+f[5]*cy+f[6]*cz+f[7]<negR)return false;
    if(f[8]*cx+f[9]*cy+f[10]*cz+f[11]<negR)return false;
    if(f[12]*cx+f[13]*cy+f[14]*cz+f[15]<negR)return false;
    if(f[16]*cx+f[17]*cy+f[18]*cz+f[19]<negR)return false;
    if(f[20]*cx+f[21]*cy+f[22]*cz+f[23]<negR)return false;
    return true;
  }
  function frustumBox(b){
    const f=frustum,mn=b.min,mx=b.max;
    const x0=mn.x,y0=mn.y,z0=mn.z,x1=mx.x,y1=mx.y,z1=mx.z;
    for(let i=0;i<24;i+=4){
      const a=f[i],bb=f[i+1],c=f[i+2];
      if(a*(a>0?x1:x0)+bb*(bb>0?y1:y0)+c*(c>0?z1:z0)+f[i+3]<0)return false;
    }
    return true;
  }
  function sphereVisible(ws,cast){
    const center=ws.center,r=ws.radius;
    if(frustumSphere(center.x,center.y,center.z,-r))return true;
    if(!cast)return false;
    // Include a caster outside the view only when its projected shadow
    // can reach the camera frustum within the selected shadow range.
    const cam=nowCamera.position;
    const span=Math.min(75,Math.max(0,(center.y+r+.5)/Math.max(.10,frustum[28])));
    const maxR=frustum[30]+r+span;
    const dx=center.x-cam.x,dy=center.y-cam.y,dz=center.z-cam.z;
    if(dx*dx+dy*dy+dz*dz>maxR*maxR)return false;
    fall.set(frustum[27],frustum[28],frustum[29]).multiplyScalar(-span);
    castBox.min.copy(center);castBox.max.copy(center);
    castBox.expandByPoint(fall.add(center)).expandByScalar(r);
    return castBox.distanceToPoint(cam)<=frustum[30] && frustumBox(castBox);
  }
  function cellBoxCast(wb,camPos,camX,camY,camZ,shR,shR2,invSunY){
    const mn=wb.min,mx=wb.max;
    const dx=camX<mn.x?mn.x-camX:camX>mx.x?camX-mx.x:0;
    const dy=camY<mn.y?mn.y-camY:camY>mx.y?camY-mx.y:0;
    const dz=camZ<mn.z?mn.z-camZ:camZ>mx.z?camZ-mx.z:0;
    const d2=dx*dx+dy*dy+dz*dz;
    if(d2<=shR2)return 2; // box itself within shadow range (no castBox needed if inView)
    const travel=Math.min(75,Math.max(0,(mx.y+.5)*invSunY));
    const maxD=shR+travel;
    if(d2>maxD*maxD)return 0;
    fall.set(frustum[27]*-travel,frustum[28]*-travel,frustum[29]*-travel);
    castBox.copy(wb).translate(fall).union(wb);
    return castBox.distanceToPoint(camPos)<=shR?1:0;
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
    const mwVer=o._mwVer||0;
    const isRoad=o.roadSurface??=!!(o.material.tideSurface?.plan||/^(cityroads:|bay:|cw3:ground)/.test(o.name)||o.parent?.name==='cityroads:base');
    const camPos=nowCamera.position,camX=camPos.x,camY=camPos.y,camZ=camPos.z;
    const shR=frustum[30],shR2=shR*shR,invSunY=1/Math.max(.10,frustum[28]);
    const castOn=o.castShadow;
    const noBudget=!!Tide.strictVerify;
    const groups=split.groups;
    const gLen=groups?groups.length:1;
    for(let gi=0;gi<gLen;gi++){
      let list;
      if(groups){
        const grp=groups[gi];
        if(dirty){
          const gc=grp.cells;
          for(let j=0;j<gc.length;j++)gc[j].dirty|=dirty;
        }
        let gb=grp._wbox;
        if(!gb||grp._wver!==mwVer){
          gb=grp._wbox||(grp._wbox=new THREE.Box3());
          gb.copy(grp.bounds);
          if(flat)gb.translate(origin);else gb.applyMatrix4(o.matrixWorld);
          grp._wver=mwVer;
        }
        if(!frustumBox(gb)){
          if(!castOn)continue;
          const gcState=cellBoxCast(gb,camPos,camX,camY,camZ,shR,shR2,invSunY);
          if(!gcState)continue;
          if(gcState===2){
            const travel=Math.min(75,Math.max(0,(gb.max.y+.5)*invSunY));
            fall.set(frustum[27]*-travel,frustum[28]*-travel,frustum[29]*-travel);
            castBox.copy(gb).translate(fall).union(gb);
          }
          if(!frustumBox(castBox))continue;
        }
        list=grp.cells;
      }else{
        list=split.cells;
      }
      for(let i=0;i<list.length;i++){
        const c=list[i];
        if(!groups&&dirty)c.dirty|=dirty;
        let wb=c._wbox;
        if(!wb||c._wver!==mwVer){
          wb=c._wbox||(c._wbox=new THREE.Box3());
          wb.copy(c.bounds);
          if(flat)wb.translate(origin);else wb.applyMatrix4(o.matrixWorld);
          c._wver=mwVer;
          c._wcx=(wb.min.x+wb.max.x)*.5;
          c._wcz=(wb.min.z+wb.max.z)*.5;
        }
        const inView=frustumBox(wb);
        let casts=false;
        if(castOn){
          const cs=cellBoxCast(wb,camPos,camX,camY,camZ,shR,shR2,invSunY);
          if(inView){
            casts=cs!==0;
          }else if(cs){
            if(cs===2){
              const travel=Math.min(75,Math.max(0,(wb.max.y+.5)*invSunY));
              fall.set(frustum[27]*-travel,frustum[28]*-travel,frustum[29]*-travel);
              castBox.copy(wb).translate(fall).union(wb);
            }
            casts=frustumBox(castBox);
          }
        }
        if(!inView&&!casts)continue;
        if(!c.g&&!noBudget){
          const dx=c._wcx-camX,dz=c._wcz-camZ,d2=dx*dx+dz*dz;
          if((d2>196&&(coldVerts>=8000||coldUploadMs>=1.6))||(d2>64&&coldUploadMs>=2.6))continue;
          coldVerts+=c.n;
        }
        c.last=frame;c.renderOrder=o.renderOrder;c.castShadow=casts;
        c.roadSurface=isRoad;
        send(c,VISIBILITY3.compact(c,g),o.material,0,0,0,c.count,o.matrixWorld,0,null,null,3,casts?1:0);
      }
    }
  }
  // Mirror Object3D.updateMatrixWorld while submitting. Hidden subtrees pay
  // nothing per descendant. Remember an ancestor's move for their first
  // visible frame and leave precomputed static city transforms untouched.
  function visit(o,update,force,frameMat){
    if(!o.visible){
      if(force)o.matrixWorldNeedsUpdate=true;
      return;
    }
    if(o._cullSphere&&!o._cb3Building?.collapsing&&!force&&!o.matrixWorldNeedsUpdate){
      const cs=frameMat?viewSphere.copy(o._cullSphere).applyMatrix4(frameMat):o._cullSphere;
      if(!sphereVisible(cs,o._cullCast!==false))return;
    }
    if(force||o.matrixWorldNeedsUpdate||(update&&o.matrixAutoUpdate)){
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
    if(!frameMat&&o.userData?.localT1)frameMat=o.matrixWorld;
    if(o.lightBars)collectBars(o);
    if(o.isLight){
      if((o.isPointLight||o.isSpotLight)&&o.intensity>.001){
        const p=o.matrixWorld.elements,c=o.color;
        let power=o.intensity;
        const fixture=o.floorFixture;
        if(fixture){
          if(fixture.owner?.broken||fixture.gate&&!TIDE_STRUCTURE.available(fixture.gate))return;
          const sky=DAY3.view,eye=nowCamera.position;
          const daylight=sky.day*(1-.65*sky.cloud);
          const d2=(p[12]-eye.x)**2+(p[14]-eye.z)**2;
          power*=fixture.outdoor?sky.lamps:1-(Tide.rtLighting?.34:.44)*daylight;
          if(fixture.stripLength){
            const {rows,centers}=TIDE_T1.hallLights;
            if(!Tide.rtLighting){
              // A single finite line per row. Small breaks between diffusers
              // are below the penumbra width at floor height.
              if(!strips){
                const half=fixture.stripLength*.5;
                strips=[p[12]-fixture.x+centers[0]-half,p[13],p[14]-fixture.z,power,
                  ...rows,centers.at(-1)-centers[0]+2*half,fixture.height,TIDE_T1.hall];
              }
              return;
            }
            // Ray tracing uses three quadrature samples along the diffuser.
            // Fade the outer pair into the centre beyond the near field.
            power*=1-THREE.MathUtils.smoothstep(d2,22**2,31**2);
            if(power<=.001)return;
            const side=(1-THREE.MathUtils.smoothstep(d2,10**2,18**2))/3;
            for(const sign of [-1,0,1]){
              const weight=sign?side:1-2*side;
              if(weight<=0)continue;
              const x=p[12]+sign*fixture.stripLength/3;
              lightSources.push(o);
              lights.push([x,p[13],p[14],c.r,c.g,c.b,power*weight,o.distance,x,p[13]-1,p[14],fixture.downBeam]);
            }
            return;
          }
          power*=1-THREE.MathUtils.smoothstep(d2,(o.distance+14)**2,(o.distance+22)**2);
        }else if(o.userData.nightFixture){
          const eye=nowCamera.position;
          const d2=(p[12]-eye.x)**2+(p[13]-eye.y)**2+(p[14]-eye.z)**2;
          power*=(o.userData.nightOnly?DAY3.view.lamps:.52+.48*DAY3.view.lamps)*
            (1-THREE.MathUtils.smoothstep(d2,24**2,36**2));
        }
        if(power<=.001)return;
        let target=o.isSpotLight?o.target.position:null;
        if(o.userData.downBeam){
          target={x:p[12],y:p[13]-1,z:p[14]};
        }
        lightSources.push(o);
        lights.push([p[12],p[13],p[14],c.r,c.g,c.b,power,o.distance||10,
          target?.x??0,target?.y??0,target?.z??0,o.angle||o.userData.downBeam||0]);
      }
    }else if(o.isSprite){
      const m=o.material;
      if(m&&m.visible&&m.opacity>.002){
        spos.setFromMatrixPosition(o.matrixWorld);
        sscale.setFromMatrixScale(o.matrixWorld);
        if(!m.sizeAttenuation)sscale.multiplyScalar(nowCamera.position.distanceTo(spos));
        viewSphere.center.copy(spos);
        viewSphere.radius=Math.max(sscale.x,sscale.y,sscale.z)*.9;
        if(o.frustumCulled===false||frustumSphere(spos.x,spos.y,spos.z,-Math.max(sscale.x,sscale.y,sscale.z)*.9)){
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
      visit(child,force||(update&&child.matrixWorldAutoUpdate),force,frameMat);
    }
  }
  let warmGeoReady=false;
  const warmPlanes=new Float32Array(31);
  // Submit a tiny 1-frame draw batch behind the opaque loading/title UI so Metal/Vulkan
  // compiles every MTLRenderPipelineState (static, instanced, skinned, lines, shadow, depth)
  // before the player enters the house.
  Tide.warmPipelines=(active)=>{
    if(typeof __bridge!=='function')return;
    const probes=globalThis.__tideWarmProbes;
    if(!probes?.length)return;
    if(!active){
      __bridge(5,new Float32Array(0),0,warmPlanes);
      return;
    }
    if(typeof SURFACE3!=='undefined'&&SURFACE3.detail)texture(SURFACE3.detail());
    const G_VC=900100,G_NOVC=900101,G_SKIN=900102,G_LINE=900103,G_VC_NOUV=900104,G_NOVC_NOUV=900105,G_SKIN_NOUV=900106,G_STRIP=900107;
    const idMat=new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
    if(!warmGeoReady){
      warmGeoReady=true;
      const triPos=new Float32Array([-.06,-.06,0, .06,-.06,0, 0,.06,0]);
      const triNor=new Float32Array([0,0,1, 0,0,1, 0,0,1]);
      const triCol=new Float32Array([1,1,1, 1,1,1, 1,1,1]);
      const triUv=new Float32Array([0,0, 1,0, .5,1]);
      const joints=new Uint16Array(12);
      const weights=new Uint8Array([255,0,0,0, 255,0,0,0, 255,0,0,0]);
      const linePos=new Float32Array([-.05,0,0, .05,0,0]);
      const lineNor=new Float32Array([0,0,1, 0,0,1]);
      const lineCol=new Float32Array([1,1,1, 1,1,1]);
      __bridge(1,G_VC,0,triPos,triNor,triCol,triUv,null,0,3,0,0,null,null);
      __bridge(1,G_NOVC,0,triPos,triNor,null,triUv,null,0,3,0,0,null,null);
      __bridge(1,G_SKIN,0,triPos,triNor,triCol,triUv,null,0,3,0,0,joints,weights);
      __bridge(1,G_LINE,1,linePos,lineNor,lineCol,null,null,0,2,0,0,null,null);
      __bridge(1,G_VC_NOUV,0,triPos,triNor,triCol,null,null,0,3,0,0,null,null);
      __bridge(1,G_NOVC_NOUV,0,triPos,triNor,null,null,null,0,3,0,0,null,null);
      __bridge(1,G_SKIN_NOUV,0,triPos,triNor,triCol,null,null,0,3,0,0,joints,weights);
      __bridge(1,G_STRIP,2,linePos,lineNor,lineCol,null,null,0,2,0,0,null,null);
    }
    const items=[];
    let instId=900200;
    const pushBatch=(gid,mid,cast)=>{
      const bid=instId++;
      __bridge(4,bid,gid,1,idMat,null,0,null);
      items.push([bid,gid,mid,cast|2]);
    };
    for(const p of probes){
      // Prewarm core gameplay variants, aperture-cut (TIDE_CUT) facade/breach/road variants,
      // no-UV vertex layouts, ocean, depth-disabled overlays, and additive blast/glow variants
      // so explosions, breaches and street streaming never stall Metal/Vulkan.
      if(p.flags&8){
        items.push([instId++,G_NOVC,p.mid,0]);
        items.push([instId++,G_VC,p.mid,0]);
        continue;
      }
      if(p.family===19){
        items.push([instId++,G_NOVC,p.mid,0]);
        items.push([instId++,G_NOVC_NOUV,p.mid,0]);
        continue;
      }
      if(p.flags&2){
        items.push([instId++,G_VC,p.mid,0]);
        items.push([instId++,G_NOVC,p.mid,0]);
        pushBatch(G_NOVC,p.mid,0);
        continue;
      }
      const isCut=!!(p.flags&16);
      const cast=(p.flags&1)?0:1;
      if(isCut){
        items.push([instId++,G_VC,p.mid,cast]);
        items.push([instId++,G_NOVC,p.mid,cast]);
        items.push([instId++,G_VC_NOUV,p.mid,cast]);
        items.push([instId++,G_NOVC_NOUV,p.mid,cast]);
        if(p.flags===16||p.flags===20){
          pushBatch(G_VC,p.mid,cast);
          pushBatch(G_NOVC,p.mid,cast);
          pushBatch(G_NOVC_NOUV,p.mid,cast);
        }
        continue;
      }
      // Regular Mesh (with/without vertex color and with/without UV) -> compiles depth, shadow & color PSOs.
      items.push([instId++,G_VC,p.mid,cast]);
      items.push([instId++,G_NOVC,p.mid,cast]);
      items.push([instId++,G_VC_NOUV,p.mid,cast]);
      items.push([instId++,G_NOVC_NOUV,p.mid,cast]);
      // MultiMesh instanced variants across VC / NOVC / NOUV.
      pushBatch(G_VC,p.mid,cast);
      pushBatch(G_NOVC,p.mid,cast);
      pushBatch(G_VC_NOUV,p.mid,cast);
      pushBatch(G_NOVC_NOUV,p.mid,cast);
      // Skinned Mesh variants (UV & no-UV) for characters (rat, pedestrians, cats).
      if((p.flags===0||p.flags===4||p.flags===1)&&p.clip===0){
        const sid=instId++;
        __bridge(10,sid,idMat);
        items.push([sid,G_SKIN,p.mid,cast]);
        const sid2=instId++;
        __bridge(10,sid2,idMat);
        items.push([sid2,G_SKIN_NOUV,p.mid,cast]);
      }
    }
    // Line segments & strip variants (rat guard hairs / fur strands / cables).
    const lineProbe=probes.find(p=>p.unlit&&p.flags===1)||probes[0];
    if(lineProbe){
      items.push([instId++,G_LINE,lineProbe.mid,0]);
      items.push([instId++,G_STRIP,lineProbe.mid,0]);
    }
    const q=new Float32Array(items.length*20);
    for(let i=0;i<items.length;i++){
      const o=i*20,it=items[i];
      q[o]=it[0];q[o+1]=it[1];q[o+2]=it[2];q[o+3]=it[3];
      q[o+4]=1;q[o+9]=1;q[o+14]=1;q[o+19]=1;
      // Place directly in front of the warmup camera (at origin looking -Z) inside shadow cascade 0.
      q[o+16]=((i%9)-4)*.05;
      q[o+17]=(Math.floor(i/9)-4)*.04;
      q[o+18]=-2.2;
    }
    __bridge(5,q,q.length,warmPlanes);
  };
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
  // Incremental GPU prewarmer for staged rooms: uploads a few textures/geometries/materials
  // per frame while the player approaches a door so opening the door incurs zero upload stall.
  Tide.createPrewarmer=(root)=>{
    if(!root||typeof __bridge!=='function')return ()=>true;
    const queue=[];
    const seenMat=new Set(),seenGeo=new Set();
    root.traverse(o=>{
      if(!(o.isMesh||o.isLine||o.isSprite)||o.isPoints)return;
      queue.push(o);
    });
    let idx=0;
    const warmMat=(m,useColor,order,extra,feather,road)=>{
      if(!m)return 0;
      let cost=0;
      const un=m.uniforms||{};
      const maps=[m.map||un.uMap?.value,m.emissiveMap,m.normalMap,m.tideSurface?.plan?.tex];
      for(let i=0;i<maps.length;i++){
        const t=maps[i];
        if(t&&(!t._nativeTex||t._nativeTex.version!==t.version)){
          texture(t);cost+=2;
        }
      }
      if(!seenMat.has(m)){
        seenMat.add(m);
        material(m,useColor,order,extra,feather,road);
        cost+=1;
      }
      return cost;
    };
    const warmBatch=(o,g,slot,mesh)=>{
      if(!o.isInstancedMesh||!(o.count>0))return;
      const batch=o._tideBatch??=[];
      let e=batch[slot];if(!e)e=batch[slot]={id:++nodeSerial,last:-999};
      const instCount=o.count;
      const version=(o.instanceMatrix?.version||0)+(o.instanceColor?.version||0)+(g.attributes.aFade?.version||0);
      if(e.last<frame-clean||e.version!==version||e.instCount!==instCount||e.mesh!==mesh){
        const matrices=o.instanceMatrix?.array;
        const colors=o.instanceColor?.array;
        const matSlice=matrices&&matrices.length>instCount*16?matrices.subarray(0,instCount*16):matrices;
        const colSlice=colors&&colors.length>instCount*3?colors.subarray(0,instCount*3):colors||null;
        const fadeArr=g.attributes.aFade?.array;
        const fadeSlice=fadeArr&&fadeArr.length>instCount?fadeArr.subarray(0,instCount):fadeArr||null;
        __bridge(4,e.id,mesh,instCount,matSlice,colSlice,colSlice?3:0,fadeSlice);
        e.version=version;e.instCount=instCount;e.mesh=mesh;
      }
      e.last=frame;
    };
    return (budgetMs=2.2)=>{
      const t0=typeof performance!=='undefined'?performance.now():0;
      let done=0;
      while(idx<queue.length){
        if(done>0 && t0 && (performance.now()-t0)>=budgetMs)break;
        done++;
        const o=queue[idx++];
        const m=o.material;
        if(!m)continue;
        if(o.isSprite){
          warmMat(m,false,o.renderOrder||0,false,false,false);
          continue;
        }
        const g=o.geometry;
        if(!g?.attributes?.position)continue;
        const mode=o.isLineSegments?1:o.isLine?2:0;
        const len=g.index?.count??g.attributes.position.count;
        if(len<(mode?2:3))continue;
        const road=o.roadSurface??=!!(m.tideSurface?.plan||/^(cityroads:|bay:|cw3:ground)/.test(o.name)||o.parent?.name==='cityroads:base');
        const extra=!!o.instanceColor;
        const order=o.renderOrder||0;
        if(Array.isArray(m)&&g.groups?.length){
          const needGeo=!seenGeo.has(g);
          seenGeo.add(g);
          for(let i=0;i<g.groups.length;i++){
            const sub=g.groups[i],sm=m[sub.materialIndex];
            if(!sm||sub.count<3)continue;
            const uc=!!(g.attributes.color&&(sm.vertexColors||sm.isShaderMaterial));
            const feather=uc&&!g.attributes.uv&&g.attributes.color.itemSize===4&&!sm.map&&sm.transparent;
            const mesh=geometry(g,mode,i,sub.start,sub.count,uc);
            warmMat(sm,uc,order,extra,feather,road);
            if(o.isInstancedMesh)warmBatch(o,g,i,mesh);
          }
        }else if(!Array.isArray(m)){
          const uc=!!(g.attributes.color&&(m.vertexColors||m.isShaderMaterial));
          const feather=uc&&!g.attributes.uv&&g.attributes.color.itemSize===4&&!m.map&&m.transparent;
          const mesh=geometry(g,mode,0,0,len,uc);
          seenGeo.add(g);
          warmMat(m,uc,order,extra,feather,road);
          if(o.isInstancedMesh)warmBatch(o,g,0,mesh);
        }
      }
      return idx>=queue.length;
    };
  };
  // Rank by the nearest point of each segment so long runs do not disappear
  // when the camera is far from the midpoint. Keep adjacent floors separate.
  const bars=[];
  function collectBars(group){
    const eye=nowCamera.position,m=group.matrixWorld.elements;
    for(const b of group.lightBars){
      if(b.disabled||b.station?._ruined||b.part?.broken)continue;
      if(b.frontage&&(b.frontage.ruined||b.frontage.collapsing||b.frontage.indoor||DAY3.view.lamps<.01))continue;
      if(b.legacyFloor!=null&&(b.legacyFloor!==G.floor||G.inBuilding||DAY3.view.indoor<.5))continue;
      const y=m[13]+b.y*m[5]+b.x*m[1]+b.z*m[9],h=y-eye.y;
      if(h<-.5||h>b.drop+.95)continue;
      const x=m[12]+b.x*m[0]+b.z*m[8]+b.y*m[4],z=m[14]+b.x*m[2]+b.z*m[10]+b.y*m[6];
      const dx=b.dx*m[0]+b.dz*m[8],dz=b.dx*m[2]+b.dz*m[10];
      const len2=dx*dx+dz*dz;
      if(len2<.0001)continue;
      const t=Math.max(-.5,Math.min(.5,((eye.x-x)*dx+(eye.z-z)*dz)/len2));
      const d2=(eye.x-x-t*dx)**2+(eye.z-z-t*dz)**2+h*h;
      if(d2>=22*22)continue;
      const len=Math.sqrt(len2);
      bars.push({b,x,y,z,dx,dz,len,score:d2/(1+Math.min(len,6)*.14)});
    }
  }
  function submitBars(){
    const sky=DAY3.view,eye=nowCamera.position,result=[];
    const gain=1-.44*sky.day*(1-.65*sky.cloud);
    bars.sort((a,b)=>a.score-b.score);
    const cap=16,cut=Math.min(22**2,bars[cap]?.score??Infinity);
    for(const {b,x,y,z,dx,dz,len,score} of bars.slice(0,cap)){
      const power=(b.frontage?sky.lamps:gain)*b.power*(1-THREE.MathUtils.smoothstep(score,.58*cut,cut));
      if(power<.001)continue;
      if(!Tide.rtLighting){
        result.push([x,y,z,power,dx/len,dz/len,len*.5,b.drop]);
        continue;
      }
      // Equal-length samples conserve flux per metre. Cull distant sections
      // individually on the long mall and platform runs.
      const count=Math.ceil(len/2);
      for(let i=0;i<count;i++){
        const t=(i+.5)/count-.5,sx=x+t*dx,sz=z+t*dz;
        const fade=1-THREE.MathUtils.smoothstep((sx-eye.x)**2+(sz-eye.z)**2,12**2,20**2);
        if(!fade)continue;
        lightSources.push(b);
        lights.push([sx,y,sz,1,.83,.62,power*len/count*.56*fade,Math.max(7,b.drop*1.65),sx,y-1,sz,1.24]);
      }
    }
    return result;
  }
  // Limit only scene lights. Godot manages the independent transient FX pools.
  const lightSources=[],localLimits=[8,12,16,24];
  let retained=new Set();
  function limitLights(focus){
    const budget=localLimits[DAY3.level];
    if(Tide.rtLighting||lights.length<=budget){
      retained.clear();
      return;
    }
    const ranked=lights.map((row,i)=>{
      const source=lightSources[i];
      const d2=(row[0]-focus.x)**2+(row[1]-focus.y)**2+(row[2]-focus.z)**2;
      // Score by distance relative to reach. Keep a margin at the cutoff so
      // camera motion doesn't swap equally useful lights every other frame.
      const reach=Math.min(row[7],15);
      const score=(retained.has(source)?1.24:1)*Math.min(row[6],1.5)/(1+d2/(reach*reach))**2;
      return {row,source,score};
    });
    ranked.sort((a,b)=>b.score-a.score);
    ranked.length=budget;
    retained=new Set(ranked.map(r=>r.source));
    lights=ranked.map(r=>r.row);
  }
  Tide.submit=(scene,cam,sun,hemi,ambient,mood)=>{
    strips=null;bars.length=0;lightSources.length=0;
    const ts0=Tide.benchMode?performance.now():0;
    if(Tide.inspectionCamera&&scene===R3.scene)cam=Tide.inspectionCamera;
    frame++;nowCamera=cam;count=tri=coldVerts=coldUploadMs=0;lights=[];skinJobs.length=0;
    if(Tide.strictVerify)Tide.frameFinishes={};
    else Tide.frameFinishes=null;
    Tide.triSample=(Tide.benchMode&&(frame%45===15))?{}:null;
    cam.updateMatrixWorld();
    view.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    if(scene===R3.scene){
      EncounterView.remember(view,G.t);
      scene.onBeforeRender(R3.renderer,scene,cam);
    }
    const s=DAY3.view,v=cam.matrixWorld.elements;
    for(let i=0;i<6;i++){
      view.planes[i].normal.toArray(frustum,i*4);
      frustum[i*4+3]=view.planes[i].constant;
    }
    frustum[24]=v[12];frustum[25]=v[13];frustum[26]=v[14];
    s.key.toArray(frustum,27);frustum[30]=shadowDistances[DAY3.shadowRange]+2;
    if(scene===R3.scene)CWATER.prepare(cam);
    const tv0=Tide.benchMode?performance.now():0;
    visit(scene,true,false,null);
    const barData=submitBars();
    const sewer=scene===R3.scene && typeof TideSewer!=='undefined' && TideSewer.active();
    if(scene===R3.scene)limitLights(sewer||Tide.inspectionCamera?cam.position:sun?.target.position||cam.position);
    // A joint may belong to a later sibling. Sample only after the final
    // visible transforms are known, including the first frame after a cut.
    const tp0=Tide.benchMode?performance.now():0;
    for(let i=0;i<skinJobs.length;i+=2)pose(skinJobs[i],skinJobs[i+1]);
    const ts1=Tide.benchMode?performance.now():0;
    if(Tide.benchMode&&Tide.prof){
      Tide.prof.add('s.visit',tp0-tv0);
      Tide.prof.add('s.pose',ts1-tp0);
    }
    __bridge(5,queue,count,frustum);
    if(Tide.benchMode){
      const ts2=performance.now();
      Tide.submitTimings=[ts1-ts0,ts2-ts1,coldUploadMs];
      if(Tide.triSample)Tide.lastTriSample=Tide.triSample;
    }
    const env={matrix:v,fov:cam.fov,near:cam.near,far:cam.far,light:sun?.intensity??1.8,
      direct:sun?.color?.toArray()||[1,.92,.75],hemi:hemi?.color?.toArray()||[1,.9,.86],
      horizon:DAY3.horizon.toArray(),top:DAY3.zenith.toArray(),dir:s.key.toArray(),solar:s.sun.toArray(),
      ambient:ambient?.color?.toArray()||[1,.87,.73],fog:scene.fog?.color.toArray()||[.6,.8,.92],density:scene.fog?.density||0,
      day:s.day,lamps:s.lamps,room:s.indoor,cloud:s.cloud,wet:s.wet,flash:s.flash,night:s.night,dusk:s.dusk,
      shake:G.shake,lights,underground:s.underground,heat:Tide.heat,run:rat.sprinting?1:0};
    if(sewer){
      // 排水口附近逐步过渡到轨道照明。
      const blend=TideSewer.lightBlend();
      for(const [key,value] of Object.entries({light:0,day:0,room:1,flash:0,wet:0,density:.094})){
        env[key]+=(value-env[key])*blend;
      }
      for(const [key,value] of Object.entries({ambient:[.26,.42,.49],hemi:[.28,.45,.51],fog:[.045,.105,.12]})){
        for(let i=0;i<3;i++)env[key][i]+=(value[i]-env[key][i])*blend;
      }
      env.underground=true;
    }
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
    if(strips)env.strips=strips;
    if(barData.length)env.bars=barData;
    Tide.lighting=env;
    Tide.view=env;
    Tide.heat=null;
    if(R3.renderer){R3.renderer.info.render.calls=count/20;R3.renderer.info.render.triangles=Math.round(tri);}
  };
})();
