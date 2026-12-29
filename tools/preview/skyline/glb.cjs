// One file per parcel. Local origin on grade, unscaled metres. Store placement with the root node.
module.exports=function glb(site,batches,level,artwork){
  const node={name:site.name,mesh:0,extras:{id:site.id,centre:[site.x,0,site.z],entrance:site.approach,
    dir:site.dir,width:site.w,depth:site.d,floors:site.floors,roof:site.roof}};
  if(level){
    node.name+=' · '+level.label;
    node.extras.level=level;
  }
  const gl={asset:{version:'2.0',generator:'Tide Bay / Skyline'},scene:0,scenes:[{nodes:[0]}],nodes:[node],
    meshes:[{name:site.name,primitives:[]}],materials:[],buffers:[],bufferViews:[],accessors:[]};
  let length=0;
  const chunks=[];
  function write(values,index=false,size=3){
    const typed=index?new Uint32Array(values):new Float32Array(values);
    const id=gl.bufferViews.push({buffer:0,byteOffset:length,byteLength:typed.byteLength,target:index?34963:34962})-1;
    length+=typed.byteLength;chunks.push(new Uint8Array(typed.buffer));
    const attr={bufferView:id,componentType:index?5125:5126,count:index?typed.length:typed.length/size,type:index?'SCALAR':'VEC'+size};
    if(!index){
      attr.min=Array(size).fill(Infinity);attr.max=Array(size).fill(-Infinity);
      for(let i=0;i<typed.length;i++){
        const k=i%size;
        attr.min[k]=Math.min(attr.min[k],typed[i]);attr.max[k]=Math.max(attr.max[k],typed[i]);
      }
    }
    return gl.accessors.push(attr)-1;
  }
  for(const [name,{p,n,rgb,i}] of Object.entries(batches)){
    const [metallicFactor,roughnessFactor]=({metal:[.35,.42],glass:[.31,.18],light:[.05,.31]})[name]||[0,.81];
    const material=gl.materials.push({name,doubleSided:true,pbrMetallicRoughness:{metallicFactor,roughnessFactor},
      ...(name==='light'?{emissiveFactor:[.17,.105,.045]}:{})})-1;
    gl.meshes[0].primitives.push({material,attributes:{POSITION:write(p),NORMAL:write(n),COLOR_0:write(rgb)},indices:write(i,true)});
  }
  if(artwork){
    const {p,angle,w,h,png}=artwork,x=Math.sin(angle),z=Math.cos(angle);
    const pos=[],normal=[];
    for(const j of [-1,1])for(const k of [-1,1]){
      pos.push(p[0]+k*z*w/2,p[1]+j*h/2,p[2]-k*x*w/2);
      normal.push(x,0,z);
    }
    const material=gl.materials.push({name:'Map',extensions:{KHR_materials_unlit:{}},
      pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0}})-1;
    gl.extensionsUsed=['KHR_materials_unlit'];
    gl.meshes[0].primitives.push({material,attributes:{POSITION:write(pos),NORMAL:write(normal),
      COLOR_0:write(Array(12).fill(1)),TEXCOORD_0:write([0,1,1,1,0,0,1,0],false,2)},indices:write([0,1,2,1,3,2],true)});
    const bufferView=gl.bufferViews.push({buffer:0,byteOffset:length,byteLength:png.length})-1;
    gl.images=[{bufferView,mimeType:'image/png'}];gl.textures=[{source:0}];
    const pad=new Uint8Array((4-png.length%4)%4);
    chunks.push(png,pad);length+=png.length+pad.length;
  }
  gl.buffers.push({byteLength:length});
  const text=new TextEncoder().encode(JSON.stringify(gl)),pad=new Uint8Array((4-text.length%4)%4).fill(32);
  const words=(...xs)=>new Uint8Array(new Uint32Array(xs).buffer);
  const total=28+text.length+pad.length+length;
  const data=new Uint8Array(total);
  let offset=0;
  for(const chunk of [words(0x46546c67,2,total,text.length+pad.length,0x4e4f534a),text,pad,words(length,0x004e4942),...chunks]){
    data.set(chunk,offset);offset+=chunk.length;
  }
  return data;
};
