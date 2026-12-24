// 每个部件只解码一次。碰撞和碎片始终引用最高精度的原件，距离只影响本帧提交。
function modelLibrary(library){
  const models=new Map();
  let slots;
  function texture(encoded,color){
    const {width,height}=library;
    const t=new THREE.Texture({width,height,png:decodeBase64(encoded)});
    t.flipY=false;
    t.encoding=color?THREE.sRGBEncoding:THREE.LinearEncoding;
    t.needsUpdate=true;
    return t;
  }
  function materials(){
    const map=texture(library.color,true),packed=texture(library.surface,false);
    return library.slots.map(s=>{
      const m=new THREE.MeshStandardMaterial({map,roughness:s.rough,metalness:s.metal,vertexColors:true});
      m.name=s.name;
      m.color.fromArray(s.color);
      if(s.glow)m.emissive.fromArray(s.glow);
      m.tideSurface={kind:'atlas',packed,normal:s.normal,rough:1,ao:s.ao,family:SURFACE3.codes[s.finish]||0,local:true};
      m.__keep=true;
      return m;
    });
  }
  function decode({vertices:n,groups,data}){
    const bytes=decodeBase64(data);
    const view=new DataView(bytes.buffer);
    const position=new Float32Array(n*3),normal=new Float32Array(n*3),color=new Float32Array(n*3);
    const uv=new Float32Array(n*2),tangent=new Float32Array(n*4);
    for(let i=0,at=0;i<n;i++,at+=20){
      for(let j=0;j<3;j++){
        position[i*3+j]=view.getInt16(at+j*2,true)/4096;
        normal[i*3+j]=view.getInt8(at+6+j)/127;
        color[i*3+j]=bytes[at+17+j]/255;
      }
      for(let j=0;j<4;j++)tangent[i*4+j]=view.getInt8(at+9+j)/127;
      uv[2*i]=view.getUint16(at+13,true)/65535;
      uv[2*i+1]=view.getUint16(at+15,true)/65535;
    }
    const index=new Uint16Array(bytes.buffer,n*20);
    const g=MeshKit.geometry({position,normal,color,uv,index,box:true});
    g.__keep=true;
    g.setAttribute('tangent',new THREE.BufferAttribute(tangent,4));
    for(const [slot,start,count] of groups)g.addGroup(start,count,slot);
    return g;
  }
  function model(id){
    if(models.has(id))return models.get(id);
    slots??=materials();
    const {levels,boxes,piece,pivot}=library.models[id];
    const geometry=decode(levels[0]);
    geometry.name=id;
    geometry.lods=levels.map((level,i)=>({pixels:level.pixels,geometry:i?decode(level):geometry}));
    const item={name:id,geometry,material:slots,piece,pivot,boxes,castShadow:true,receiveShadow:true};
    models.set(id,item);
    return item;
  }
  // 染色时只复制本件用到的材质，原图集和几何仍共用。
  function mesh(id,customize){
    const result=modelMesh(model(id));
    if(customize){
      const {groups}=result.geometry;
      result.material=result.material.slice();
      for(const {materialIndex:i} of groups){
        const m=result.material[i]=copySurface(result.material[i]);
        customize(m,i===groups[0].materialIndex);
      }
    }
    return result;
  }
  return {model,mesh};
}

function copySurface(source){
  const m=source.clone();
  m.tideSurface=source.tideSurface;
  return m;
}

function modelMesh({geometry,material,name,castShadow,receiveShadow}){
  const m=new THREE.Mesh(geometry,material);
  m.name=name;
  m.castShadow=castShadow;
  m.receiveShadow=receiveShadow;
  return m;
}

const MobilityModels=modelLibrary(mobilityLibrary);
const KerbModels=modelLibrary(kerbLibrary);
const FrontageModels=modelLibrary(frontageLibrary);
const UniformModels=modelLibrary(uniformLibrary);
const LivingModels=modelLibrary(livingLibrary);
const MarketModels=modelLibrary(marketLibrary);
const FancyRatModels=modelLibrary(fancyRatLibrary);
