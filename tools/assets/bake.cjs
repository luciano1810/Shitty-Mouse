// Compile the project's flat, metre-scale GLB library. No glTF parser ships in the game.
'use strict';
const fs=require('node:fs');
const {contactLight}=require('./contact-light.cjs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {PNG}=require('pngjs');
const {isDeepStrictEqual}=require('node:util');
const THREE=require('../../vendor/three.min.js');
const root=path.resolve(__dirname,'../..');
const {readFileSync:read}=fs;
const enc=bytes=>bytes.toString('base64');
function load(file){
  const bytes=read(file);
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(4),2);
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const end=20+bytes.readUInt32LE(12);
  const doc=JSON.parse(bytes.toString('utf8',20,end));
  const bin=bytes.subarray(end+8);
  assert.equal(bytes.toString('ascii',end+4,end+7),'BIN');
  assert.equal(doc.buffers.length,1);
  const view=i=>{
    const {byteOffset=0,byteLength}=doc.bufferViews[i];
    return bin.subarray(byteOffset,byteOffset+byteLength);
  };
  function attribute(i){
    const {bufferView,componentType,count,byteOffset=0,type,normalized}=doc.accessors[i];
    const size={VEC3:3,VEC2:2,VEC4:4,SCALAR:1}[type];
    const ArrayType={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[componentType];
    const data=view(bufferView),step=size*ArrayType.BYTES_PER_ELEMENT;
    const stride=doc.bufferViews[bufferView].byteStride||step;
    assert(!normalized&&stride===step,`${file}: export separate uncompressed vertex streams`);
    assert(count*step+byteOffset<=data.length);
    return new THREE.BufferAttribute(new ArrayType(data.buffer,data.byteOffset+byteOffset,count*size),size);
  }
  const image=i=>{
    const source=doc.images[doc.textures[i].source];
    assert.equal(source.mimeType,'image/png');
    return view(source.bufferView);
  };
  return {doc,attribute,image};
}

// All material slots in one library reference the same atlas. RGB is sRGB only
// on the color page. Keep the second page byte-linear, including its alpha.
// 原有 GLB 能覆盖同一页上的多种表面。材质槽提供跨库的响应族，
// 仍然以原页法线、粗糙度、AO 和该槽的金属度为准。新资源可在 extras 指定。
const finishes={
  atelier:{'satin alloy':'metal',stoneware:'stone','oiled oak':'wood',canvas:'cloth'},
  frontage:{joinery:'wood',enamel:'metal','tintable grip':'metal'},
  kerb:{oak:'wood',iron:'metal',bark:'wood'},
  living:{'oiled ash':'wood','herringbone weave':'cloth',porcelain:'ceramic',
    'nickel and brass':'metal','moulded case':'plastic','desk display':'glass'},
  market:{'pool enamel':'gloss','printed paper':'matte','bottle glaze':'glass','opal lamp':'ceramic'},
  mobility:{wheels:'rubber',enamel:'gloss',trim:'metal',light:'glass'},
  uniform:{dye:'cloth',coating:'plastic',trim:'metal'}
};
const responses=new Set(['wood','metal','glass','gloss','stone','plaster','plastic','rubber',
  'ceramic','matte','cloth','fur']);
function pages({doc,image},name){
  const refs=doc.materials.map(m=>{
    const p=m.pbrMetallicRoughness;
    const maps=[p.baseColorTexture,m.normalTexture,p.metallicRoughnessTexture,m.occlusionTexture];
    for(const map of maps)assert(!(map.texCoord||map.extensions),'Use UV0 with the transform applied');
    return maps.map(t=>t.index);
  });
  for(const row of refs)assert.deepEqual(row,refs[0],'One shared atlas per library');
  const [color,normal,metalRough,occlusion]=refs[0].map(image);
  const {width,height}=PNG.sync.read(color);
  const channels=[normal,metalRough,occlusion].map(png=>{
    const page=PNG.sync.read(png);
    assert(page.width===width&&page.height===height);
    return page.data;
  });
  const [n,rm,ao]=channels;
  const data=Buffer.alloc(4*width*height);
  for(let i=0;i<data.length;i+=4){
    data[i]=n[i];data[i+1]=n[i+1];data[i+2]=rm[i+1];data[i+3]=ao[i];
    assert.equal(rm[i+2],255,'Metalness is a scalar per slot');
  }
  const slots=doc.materials.map(m=>{
    const {baseColorFactor=[1,1,1,1],metallicFactor=1,roughnessFactor=1}=m.pbrMetallicRoughness;
    assert(!m.emissiveTexture&&(!m.alphaMode||m.alphaMode==='OPAQUE')&&baseColorFactor[3]===1);
    const finish=m.extras?.finish??finishes[name]?.[m.name]??'matte';
    assert(responses.has(finish),m.name+': unknown surface '+finish);
    // 共图集的轮毂与橡胶在三档上都有独立的粗糙度区间。金属度用作轮毂上限。
    const metal=name==='mobility'&&m.name==='wheels'?.58:metallicFactor;
    return {name:m.name,finish,color:baseColorFactor.slice(0,3),metal,rough:roughnessFactor,
      glow:m.emissiveFactor,normal:m.normalTexture.scale??1,ao:m.occlusionTexture.strength??1};
  });
  return {width,height,color:enc(color),surface:enc(PNG.sync.write({data,width,height})),slots};
}

// Each vertex occupies 20 bytes. Positions use 1/4096 m increments, UVs retain
// all 16 bits and both normal and tangent are signed (including handedness).
function geometry(mesh,attribute){
  const groups=[],streams=[],indices=[];
  let vertices=0;
  for(const p of mesh.primitives){
    assert((p.mode??4)===4&&!p.targets&&p.indices!=null,p.name);
    const g=new THREE.BufferGeometry();
    const a=p.attributes;
    for(const [name,src] of [['position',a.POSITION],['normal',a.NORMAL],['uv',a.TEXCOORD_0]])
      g.setAttribute(name,attribute(src));
    g.setIndex(attribute(p.indices));
    if(a.TANGENT!=null)g.setAttribute('tangent',attribute(a.TANGENT));
    else g.computeTangents();
    const tint=a.COLOR_0==null?null:attribute(a.COLOR_0);
    const {position,normal,tangent,uv}=g.attributes;
    const count=position.count;
    assert(normal.count===count&&uv.count===count&&tangent.count===count);
    const b=Buffer.alloc(count*20);
    for(let i=0;i<count;i++){
      const at=i*20;
      for(let k=0;k<3;k++){
        const v=position.array[i*3+k],n=normal.array[i*3+k],color=tint?tint.array[i*tint.itemSize+k]:1;
        assert(Number.isFinite(v+n+color)&&color>=0&&color<=1);
        b.writeInt16LE(Math.round(v*4096),at+2*k);
        b.writeInt8(Math.round(n*127),at+6+k);
        b[at+17+k]=Math.round(color*255);
      }
      for(let k=0;k<4;k++)b.writeInt8(Math.round(tangent.array[4*i+k]*127),at+9+k);
      assert(Math.hypot(b.readInt8(at+9),b.readInt8(at+10),b.readInt8(at+11))>=125,`${mesh.name}: invalid UV tangent`);
      for(let k=0;k<2;k++){
        const v=uv.array[i*2+k];
        assert(v>=0&&v<=1);
        b.writeUInt16LE(Math.round(v*65535),at+13+2*k);
      }
    }
    assert(g.index.count%3===0);
    groups.push([p.material,indices.length,g.index.count]);
    for(const index of g.index.array){
      assert(index<count);
      indices.push(index+vertices);
    }
    streams.push(b);
    vertices+=count;
  }
  assert(vertices<=65535);
  const index=Buffer.alloc(2*indices.length);
  indices.forEach((v,i)=>index.writeUInt16LE(v,i*2));
  return {vertices,groups,data:enc(Buffer.concat([...streams,index]))};
}

function compile(name){
  const file=load(path.join(root,'assets/source',name+'.glb'));
  const {doc,attribute}=file;
  const {unit,up,forward}=doc.asset.extras;
  assert(unit==='m'&&up==='+Y'&&forward==='+Z');
  const models={};
  for(const n of doc.nodes){
    assert(!n.translation&&!n.rotation&&!n.scale&&!n.matrix&&!n.skin,`${n.name}: bake transforms into the mesh`);
    const {model,lod,pixels,pivot,boxes=[],piece}=n.extras;
    const item=models[model]??={pivot,boxes,piece,levels:[]};
    assert(model&&pivot&&piece&&Number.isInteger(lod)&&pixels>=0&&!item.levels[lod],n.name);
    for(const box of boxes){
      const shape=box.length===6||box.length===7&&box[6]==='disc'&&box[3]===box[5];
      assert(shape&&box.slice(0,6).every(Number.isFinite)&&box.slice(3,6).every(a=>a>0),n.name);
    }
    assert.deepEqual(item.boxes,boxes,n.name);
    item.levels[lod]={pixels,...geometry(doc.meshes[n.mesh],attribute)};
  }
  for(const [id,m] of Object.entries(models)){
    assert(m.levels.length>=2&&m.levels.length<=4&&m.levels.at(-1).pixels===0,id);
    for(const [i,level] of m.levels.entries()){
      assert(i===0||m.levels[i-1].pixels>level.pixels,id);
      assert.deepEqual(level.groups.map(g=>g[0]),m.levels[0].groups.map(g=>g[0]),id);
    }
    // 相邻档完全一致时使用较低的像素下限。避免重复编码、解码和拆分实例批次。
    for(let i=m.levels.length-1;i>0&&m.levels.length>2;i--){
      const a=m.levels[i-1],b=m.levels[i];
      if(a.vertices===b.vertices&&a.data===b.data&&isDeepStrictEqual(a.groups,b.groups))
        m.levels.splice(i-1,1);
    }
    for(const level of m.levels)contactLight(name,id,level);
    console.log(id,m.levels.map(l=>l.groups.reduce((s,g)=>s+g[2],0)/3).join(' / '),'triangles');
  }
  const atlas=pages(file,name),used=new Set();
  for(const mesh of Object.values(models))
    for(const [slot] of mesh.levels[0].groups)used.add(slot);
  // 保持原始顺序。未装配的源文件材质不进入成品，所有精度档同步映射。
  const indices=new Map();
  atlas.slots=atlas.slots.filter((_,i)=>{
    if(!used.has(i))return false;
    indices.set(i,indices.size);
    return true;
  });
  assert.equal(indices.size,used.size,'Missing slot in '+name);
  for(const mesh of Object.values(models))
    for(const level of mesh.levels)
      for(const g of level.groups)g[0]=indices.get(g[0]);
  const resource={unit,up,forward,...atlas,models};
  const destination=path.join(root,'src/render/data',name+'.js');
  const output=`// Baked from assets/source/${name}.glb with tools/assets/bake.cjs\nconst ${name}Library=`+
    JSON.stringify(resource,null,2)+';\n';
  if(process.argv.includes('--check'))assert(read(destination,'utf8')===output,'Rebake '+destination);
  else if(!fs.existsSync(destination)||read(destination,'utf8')!==output)fs.writeFileSync(destination,output);
  console.log(name,resource.width+'x'+resource.height,Math.ceil(output.length/1024)+' KiB');
}
for(const f of fs.readdirSync(path.join(root,'assets/source')).sort()){
  if(/^[a-z][A-Za-z0-9]+\.glb$/.test(f))compile(f.slice(0,-4));
}
