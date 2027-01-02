// Shared mesh assembly. Buildings, props and rigs still decide how to split
// materials and which gameplay owner controls each contiguous vertex range.
const MeshKit=(()=>{
  'use strict';
  const piece=new THREE.Box3();
  const floats=(data,size)=>new THREE.BufferAttribute(
    data instanceof Float32Array?data:new Float32Array(data),size);
  function geometry({position,normal,uv,color,channels=3,index,box=false,sphere=true}){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',floats(position,3));
    if(normal)g.setAttribute('normal',floats(normal,3));
    if(uv)g.setAttribute('uv',floats(uv,2));
    if(color)g.setAttribute('color',floats(color,channels));
    if(index)g.setIndex(ArrayBuffer.isView(index)?new THREE.BufferAttribute(index,1):index);
    // 新建的 position 已是连续的 Float32 三元组。包围盒和包围球共用一次范围扫描，
    // 再按距盒心最远的实际顶点取半径，保留原来的投影分档和裁剪边界。
    if(sphere||box){
      const xyz=g.attributes.position.array;
      const bounds=piece.setFromArray(xyz);
      if(box)g.boundingBox=bounds.clone();
      if(sphere){
        const ball=g.boundingSphere=new THREE.Sphere();
        const center=bounds.getCenter(ball.center);
        let r2=0;
        for(let i=0;i<xyz.length;i+=3){
          const dx=center.x-xyz[i],dy=center.y-xyz[i+1],dz=center.z-xyz[i+2];
          r2=Math.max(r2,dx*dx+dy*dy+dz*dz);
        }
        ball.radius=Math.sqrt(r2);
      }
    }
    return g;
  }
  function indices(list,count){
    return count>65535?new Uint32Array(list):new Uint16Array(list);
  }
  // Expand indexed inputs in face order. Never weld duplicated UV seams.
  function merge(list,{withUV=false,withColor=false,dispose=false}={}){
    let count=0;
    for(const g of list)count+=g.index?g.index.count:g.attributes.position.count;
    const position=new Float32Array(count*3),normal=new Float32Array(count*3);
    const uv=withUV?new Float32Array(count*2):null;
    const color=withColor?new Float32Array(count*3):null;
    let base=0;
    for(const source of list){
      const g=source.index?source.toNonIndexed():source,a=g.attributes;
      position.set(a.position.array,base*3);
      if(a.normal)normal.set(a.normal.array,base*3);
      if(uv&&a.uv)uv.set(a.uv.array,base*2);
      if(color&&a.color)color.set(a.color.array,base*3);
      base+=a.position.count;
      if(dispose)source.dispose();
    }
    return geometry({position,normal,uv,color});
  }
  const normalMatrix=new THREE.Matrix3(),tint=new THREE.Color();
  // tint is authored sRGB unless linear conversion is requested. 'paint'
  // ignores source vertex colors; 'keep' preserves them; 'multiply' tints them.
  function append({pos,nor,col,uv},geo,matrix,paint,{linear=false,mode='keep',surface=0,shade=false,uvRect=null,groundY=null}={}){
    const {position,normal,color,uv:tex}=geo.attributes;
    const src=position.array,n=normal?.array,colors=color?.array,coords=tex?.array;
    const idx=geo.index?.array,count=geo.index?geo.index.count:position.count;
    const m=matrix.elements,b=normalMatrix.getNormalMatrix(matrix).elements;
    if(Array.isArray(paint))tint.fromArray(paint);
    else tint.set(paint??0xffffff);
    if(linear)tint.convertSRGBToLinear();
    const u0=uvRect?uvRect[0]:0,v0=uvRect?uvRect[1]:0;
    const du=uvRect?uvRect[2]-u0:1,dv=uvRect?uvRect[3]-v0:1;
    for(let i=0;i<count;i++){
      const j=idx?idx[i]:i,k=3*j,x=src[k],y=src[k+1],z=src[k+2];
      const height=m[1]*x+m[5]*y+m[9]*z+m[13];
      pos.push(m[0]*x+m[4]*y+m[8]*z+m[12],height,m[2]*x+m[6]*y+m[10]*z+m[14]);
      let up=1;
      if(n){
        const a=n[k],d=n[k+1],e=n[k+2];
        const nx=b[0]*a+b[3]*d+b[6]*e,ny=b[1]*a+b[4]*d+b[7]*e,nz=b[2]*a+b[5]*d+b[8]*e;
        const scale=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
        up=ny*scale;
        nor.push(nx*scale,up,nz*scale);
      }else nor.push(0,1,0);
      if(uv){
        if(surface)uv.push(surface,0);
        else if(coords)uv.push(u0+coords[j*2]*du,v0+coords[j*2+1]*dv);
        else uv.push(0,0);
      }
      // 室内以层底为零点。街具贴近道路时按各自灯座或树根的标高压暗。
      const factor=groundY!=null?1-.09*Math.max(0,-up)-.16*Math.max(0,1-Math.abs(height-groundY)*5)
        :shade&&n?1-.105*Math.max(0,-up)-.13*Math.max(0,1-Math.abs(height)*5):1;
      if(colors&&mode!=='paint'){
        const c=j*color.itemSize;
        if(mode==='multiply')col.push(tint.r*colors[c]*factor,tint.g*colors[c+1]*factor,tint.b*colors[c+2]*factor);
        else col.push(colors[c],colors[c+1],colors[c+2]);
      }else{
        col.push(tint.r*factor,tint.g*factor,tint.b*factor);
      }
    }
    return count;
  }

  // Every caller has a separate cache, even when two domains use the same key.
  function models(prefix,{sides=12,width=9,height=6,mount,baked,material,finishes}={}){
    const cache=new Map();
    return (key,build)=>{
      if(!cache.has(key)){
        const parts=[];
        const box=(c,x,y,z,w,h,d,ry=0,rz=0,rx=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,rz);
        const cyl=(c,x,y,z,r,h,ry=0,rz=0,rx=0)=>RIG.addPart(parts,RIG.cylG(r,r,h,sides),c,x,y,z,rx,ry,rz);
        const sph=(c,x,y,z,rx,ry,rz)=>RIG.addPart(parts,RIG.sphG(1,width,height),c,x,y,z,0,0,0,rx,ry,rz);
        const form=(geo,c,x,y,z,ry=0,rz=0,rx=0)=>RIG.addPart(parts,geo,c,x,y,z,rx,ry,rz);
        // Give each recipe explicit material regions without changing its
        // matrix order, shared geometry cache, or number of draw calls.
        const coat=(name,paint,nearOnly=false)=>{
          const from=parts.length;
          paint();
          for(let i=from;i<parts.length;i++){
            parts[i].finish=SURFACE3.codes[name];
            if(nearOnly)parts[i].nearOnly=true;
          }
        };
        if(finishes){
          const tinted=(make,name)=>(...a)=>coat(name,()=>make(...a));
          build(tinted(box,'matte'),tinted(cyl,'metal'),tinted(sph,'matte'),form,coat);
          for(const p of parts)p.finish??=SURFACE3.codes.matte;
        }else build(box,cyl,sph,form,coat);
        const geometry=RIG.bake(parts);
        if(baked)baked(geometry,parts);
        cache.set(key,new THREE.Mesh(geometry,material?material():new THREE.MeshLambertMaterial({vertexColors:true})));
      }
      const mesh=cache.get(key).clone();
      mesh.name=prefix+key;
      if(mount)mount(mesh);
      return mesh;
    };
  }
  // Indexed meshes retain per-vertex color and optional finish in UV.x.
  function bake(parts,colorOf,matte){
    // 保留索引和顶点色渐变，按传入次序写入，便于关联关节。
    let vertices=0,indices=0,hasFinish=false,effectUV=false;
    for(let pi=0;pi<parts.length;pi++){
      const part=parts[pi],g=part.g;
      vertices+=g.attributes.position.count;
      indices+=g.index?g.index.count:g.attributes.position.count;
      if(part.finish!=null)hasFinish=true;
      if(g.userData?.effectUV)effectUV=true;
    }
    const pos=new Float32Array(vertices*3),nor=new Float32Array(vertices*3);
    const col=new Float32Array(vertices*3);
    const finishes=(hasFinish||effectUV)?new Float32Array(vertices*2):null;
    const index=vertices>=65535?new Uint32Array(indices):new Uint16Array(indices);
    let base=0,at=0;
    for(let pi=0;pi<parts.length;pi++){
      const part=parts[pi],geo=part.g,attrs=geo.attributes;
      const pa=attrs.position,na=attrs.normal,ca=attrs.color;
      const pCount=pa.count,pArr=pa.array,nArr=na?na.array:null,cArr=ca?ca.array:null;
      const cStride=ca?ca.itemSize:0;
      const c=colorOf(part.c,'#808080'),cr=c.r,cg=c.g,cb=c.b;
      // Finish IDs own UV.x in mixed batches. Only tagged single-material
      // streams carry full effect coordinates through the indexed bake.
      if(!hasFinish&&geo.userData?.effectUV){
        finishes.set(attrs.uv.array,base*2);
      }else if(hasFinish){
        const id=part.finish??matte;
        for(let i=base,end=base+pCount;i<end;i++)finishes[i*2]=id;
      }
      const pm=part.m;
      if(pm){
        const e=pm.elements;
        const m0=e[0],m1=e[1],m2=e[2],m4=e[4],m5=e[5],m6=e[6],m8=e[8],m9=e[9],m10=e[10],m12=e[12],m13=e[13],m14=e[14];
        normalMatrix.getNormalMatrix(pm);
        const ne=normalMatrix.elements;
        const n0=ne[0],n1=ne[1],n2=ne[2],n3=ne[3],n4=ne[4],n5=ne[5],n6=ne[6],n7=ne[7],n8=ne[8];
        for(let i=0,j=0,k=base*3;i<pCount;i++,j+=3,k+=3){
          const px=pArr[j],py=pArr[j+1],pz=pArr[j+2];
          pos[k]=m0*px+m4*py+m8*pz+m12;
          pos[k+1]=m1*px+m5*py+m9*pz+m13;
          pos[k+2]=m2*px+m6*py+m10*pz+m14;
          if(nArr){
            const nx=nArr[j],ny=nArr[j+1],nz=nArr[j+2];
            let rx=n0*nx+n3*ny+n6*nz,ry=n1*nx+n4*ny+n7*nz,rz=n2*nx+n5*ny+n8*nz;
            const rl=1/(Math.sqrt(rx*rx+ry*ry+rz*rz)||1);
            nor[k]=rx*rl;nor[k+1]=ry*rl;nor[k+2]=rz*rl;
          }else nor[k+1]=1;
        }
      }else{
        for(let i=0,j=0,k=base*3;i<pCount;i++,j+=3,k+=3){
          pos[k]=pArr[j];pos[k+1]=pArr[j+1];pos[k+2]=pArr[j+2];
          if(nArr){nor[k]=nArr[j];nor[k+1]=nArr[j+1];nor[k+2]=nArr[j+2];}
          else nor[k+1]=1;
        }
      }
      for(let i=0,k=base*3;i<pCount;i++,k+=3){
        if(cArr){
          const ci=i*cStride;
          col[k]=cr*cArr[ci];col[k+1]=cg*cArr[ci+1];col[k+2]=cb*cArr[ci+2];
        }else{
          col[k]=cr;col[k+1]=cg;col[k+2]=cb;
        }
      }
      if(geo.index){
        const iArr=geo.index.array,iLen=geo.index.count;
        for(let i=0;i<iLen;i++)index[at++]=base+iArr[i];
      }else{
        for(let i=0;i<pCount;i++)index[at++]=base+i;
      }
      base+=pCount;
    }
    return geometry({position:pos,normal:nor,color:col,uv:finishes,index});
  }
  // r149 的 InstancedMesh 只在几何上提供边界。实例共享顶点，每一个实例还有自己的局部变换。
  const basis=new THREE.Matrix4(),instance=new THREE.Matrix4();
  function bounds(root,out,space=null,includeHidden=false){
    out.makeEmpty();
    function visit(mesh){
      if(!mesh.isMesh)return;
      const g=mesh.geometry;
      if(!g.boundingBox)g.computeBoundingBox();
      if(space)basis.multiplyMatrices(space,mesh.matrixWorld);
      else basis.copy(mesh.matrixWorld);
      if(mesh.isInstancedMesh){
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,instance);
          out.union(piece.copy(g.boundingBox).applyMatrix4(instance.premultiply(basis)));
        }
      }else out.union(piece.copy(g.boundingBox).applyMatrix4(basis));
    }
    if(includeHidden)root.traverse(visit);
    else root.traverseVisible(visit);
    return out;
  }
  function bindOwners(parts,mesh){
    const {position,color}=mesh.attributes;
    let start=0;
    for(const part of parts){
      const end=start+part.g.attributes.position.count*3;
      if(part.owner)CITYPARTS.bind(part.owner,position,start,end,color);
      start=end;
    }
  }
  // 只校正表演网格相对于自身地板的高度，不移动碰撞或交互锚点。
  // 非对称物体翻倒时用支撑点而不是包围盒，静止后重用高度。
  const soles=new WeakMap();
  function rest(mesh,floor=0){
    const geometry=mesh.geometry;
    if(!geometry)return;
    mesh.updateMatrix();
    const m=mesh.matrix.elements,x=m[1],y=m[5],z=m[9];
    let contact=soles.get(mesh);
    if(!contact||contact.geometry!==geometry||
        Math.abs(x-contact.x)+Math.abs(y-contact.y)+Math.abs(z-contact.z)>.0002){
      const p=geometry.attributes.position.array;
      let min=Infinity;
      for(let i=0;i<p.length;i+=3)min=Math.min(min,x*p[i]+y*p[i+1]+z*p[i+2]);
      if(!Number.isFinite(min))return;
      contact={geometry,x,y,z,min};
      soles.set(mesh,contact);
    }
    mesh.position.y=floor-contact.min;
  }
  return {rest,geometry,indices,merge,append,models,bake,bounds,bindOwners};
})();
if(typeof module!=='undefined')module.exports=MeshKit;
