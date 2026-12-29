// Loaded by the portable *test* host. Hash what each draw uses instead of
// resource allocation order. The same geometry can already be resident on
// one side of a comparison and be uploaded at the last moment on the other.
'use strict';
const {createHash}=require('node:crypto');
const {appendFileSync}=require('node:fs');
const hash=()=>createHash('sha256');
const meshes=new Map(),paints=new Map(),batches=new Map(),bones=new Map();
let draws=[],textures=hash(),frames=0;

function digest(code,args){
  const h=hash().update(String(code));
  for(const value of args){
    if(ArrayBuffer.isView(value)&&value.byteLength){
      h.update('b'+value.byteLength+':').update(value);
    }else{
      const number=Buffer.allocUnsafe(8);
      number.writeDoubleLE(typeof value==='number'?value:0);
      h.update('n').update(number);
    }
  }
  return h.digest();
}

function required(store,id){
  const value=store.get(id);
  if(!value)throw new Error('Missing scene resource '+id);
  return value;
}

function operation(code,args){
  const id=args[0];
  switch(code){
    case 1:meshes.set(id,digest(code,args.slice(1)));break;
    case 2:paints.set(id,digest(code,args.slice(1)));break;
    case 3:textures.update(digest(code,args));break;
    case 4:case 13:case 14:
      // Mesh content is checked at draw time, after any dynamic patches.
      batches.set(id,digest(code,args.slice(2)));
      break;
    case 10:bones.set(id,digest(code,args.slice(1)));break;
    case 11:case 12:
      meshes.set(id,digest(code,[required(meshes,id),...args.slice(1)]));
      break;
    case 5:{
      const [queue,count,frustum]=args;
      if(count%20||count!==queue.length)throw new Error('Invalid submission');
      const buffer=queue.slice(),geometry=hash(),materials=hash(),instances=hash(),skeleton=hash();
      for(let i=0;i<count;i+=20){
        const node=buffer[i];
        geometry.update(required(meshes,buffer[i+1]));
        materials.update(required(paints,buffer[i+2]));
        if(buffer[i+3]&2)instances.update(required(batches,node));
        if(bones.has(node))skeleton.update(bones.get(node));
        // Keep node IDs, flags and transforms in their original order.
        buffer[i+1]=buffer[i+2]=0;
      }
      draws.push({count:count/20,layout:digest(5,[buffer,frustum]).toString('hex'),
        geometry:geometry.digest('hex'),materials:materials.digest('hex'),
        instances:instances.digest('hex'),skeleton:skeleton.digest('hex')});
      break;
    }
  }
}

function tick(result){
  const data=JSON.parse(result);
  // Count every tick, including entry into the world. Ignore wall-clock
  // counters and asynchronous resource retirement.
  const state=hash().update(JSON.stringify([data.time,data.mode,data.quality,data.scale,
    data.weather,data.env,data.physics,data.hud,data.check?.seed,data.check?.damage,
    data.check?.benchDist,data.check?.loss])).digest('hex');
  appendFileSync('city_trace.jsonl',JSON.stringify({tick:frames++,state,draws,
    textures:textures.digest('hex')})+'\n');
  textures=hash();draws=[];
}
module.exports={operation,tick};
