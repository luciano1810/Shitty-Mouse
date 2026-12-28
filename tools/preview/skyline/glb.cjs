// One file per parcel. Local origin on grade, unscaled metres. Store placement with the root node.
module.exports=function glb(site,batches,level){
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
  function write(values,index=false){
    const typed=index?new Uint32Array(values):new Float32Array(values);
    const id=gl.bufferViews.push({buffer:0,byteOffset:length,byteLength:typed.byteLength,target:index?34963:34962})-1;
    length+=typed.byteLength;chunks.push(new Uint8Array(typed.buffer));
    const attr={bufferView:id,componentType:index?5125:5126,count:index?typed.length:typed.length/3,type:index?'SCALAR':'VEC3'};
    if(!index){
      attr.min=[Infinity,Infinity,Infinity];attr.max=[-Infinity,-Infinity,-Infinity];
      for(let i=0;i<typed.length;i++){
        const k=i%3;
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
