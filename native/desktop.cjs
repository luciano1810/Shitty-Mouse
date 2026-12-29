// Private stdio of the local Godot child. Scripts come from the game's PCK.
// All scene commands carry numbers and byte views, with no JSON geometry.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const clock = require('node:perf_hooks').performance;
const next = setImmediate;
const packet = Buffer.allocUnsafe(256 * 1024);
let end = 4;
function read(size) {
  const buf = Buffer.allocUnsafe(size);
  for (let at = 0; at < size;) {
    const n = fs.readSync(0, buf, at, size-at);
    if (!n) process.exit(0);
    at += n;
  }
  return buf;
}
function request() {
  const size = read(4).readUInt32LE();
  if (size > 32*1024*1024) throw new RangeError('Invalid request');
  return read(size).toString('utf8');
}
function write(buf) {
  for (let at=0; at<buf.length;) at+=fs.writeSync(1, buf, at, buf.length-at);
}
// A single static mesh or texture can span several MiB. Send its original
// views synchronously, so they can be reused immediately after bridge().
function writeViews(views) {
  let first=0;
  while (first<views.length) {
    let n=fs.writevSync(1,first?views.slice(first):views);
    if (!n) throw new Error('Tide pipe closed');
    while (first<views.length && n>=views[first].length) n-=views[first++].length;
    if (n) views[first]=views[first].subarray(n);
  }
}
function flush() {
  if (end === 4) return;
  packet.writeUInt32LE(end-4);
  write(packet.subarray(0,end));
  end=4;
}
// Record = opcode, argument count, and fields. A field is its uint32 byte
// count followed by bytes, or a zero count followed by a little-endian double.
function send(code,args) {
  let size = 2;
  for (let i=0;i<args.length;i++) {
    if (typeof args[i]==='string') args[i]=Buffer.from(args[i]);
    size+=4+(args[i]?.byteLength||8);
  }
  if (end+size>packet.length) flush();
  const views=size+4>packet.length?[]:null;
  let pos=end, start=0;
  packet[pos++]=code;packet[pos++]=args.length;
  for (const field of args) {
    const bytes=field?.byteLength||0;
    pos=packet.writeUInt32LE(bytes,pos);
    if (bytes) {
      const data=new Uint8Array(field.buffer,field.byteOffset,bytes);
      if (views) {
        views.push(packet.subarray(start,pos),data);
        start=pos;
      } else {
        packet.set(data,pos);
        pos+=bytes;
      }
    } else pos=packet.writeDoubleLE(typeof field==='number'?field:0,pos);
  }
  if (views) {
    packet.writeUInt32LE(size);
    if (start<pos) views.push(packet.subarray(start,pos));
    writeViews(views);
  } else {
    end=pos;
  }
}
function bridge(code,...args) {
  if (code===0) return clock.now();
  // Only the active prefix of reusable submission and MultiMesh buffers is meaningful.
  if (code===4 && args[2]>0) {
    const n=args[2], ch=args[5]||3;
    if (args[3]?.length>n*16) args[3]=args[3].subarray(0,n*16);
    if (args[4]?.length>n*ch) args[4]=args[4].subarray(0,n*ch);
    if (args[6]?.length>n) args[6]=args[6].subarray(0,n);
  }
  if (code===13 && args[2]>0) {
    const n=args[2], ch=args[5]||3;
    if (args[3]?.length>n*9) args[3]=args[3].subarray(0,n*9);
    if (args[4]?.length>n*ch) args[4]=args[4].subarray(0,n*ch);
    if (args[6]?.length>n) args[6]=args[6].subarray(0,n);
  }
  if (code===14 && args[2]>0) {
    const cars=args[2];
    if (args[3]?.length>cars*16) args[3]=args[3].subarray(0,cars*16);
  }
  if (code===5) args[0]=args[0].subarray(0,args[1]);
  send(code,args);
  // Let Godot consume the draw list while JS prepares the HUD and physics snapshot.
  if (code===5 || code===8 || code===11) flush();
  if (code===11) return read(1)[0]===1;
}
function boot() {
  const [prefs,width,height,mobile,count]=JSON.parse(request());
  const scripts=Array.from({length:count},()=>[request(),request()]);
  const {createCanvas, GlobalFonts}=require('@napi-rs/canvas');
  GlobalFonts.registerFromPath(path.join(__dirname,'NotoSansCJKsc-Regular.otf'),'Tide CJK');
  // Use the same classic-script global lexical scope as JavaScriptCore.
  for (const key of ['navigator','performance','console']) delete globalThis[key];
  globalThis.__bridge=bridge;
  globalThis.__ink=()=>0;
  globalThis.__canvas=createCanvas;
  for(let i=0;i<count;i++){
    const [filename,source]=scripts[i];
    vm.runInThisContext(source,{filename});
    if (!i) {
      Object.assign(globalThis.Tide,{prefs,mobile});
      Object.assign(globalThis,{innerWidth:width,innerHeight:height});
      globalThis.navigator.platform=process.platform==='win32'?'Win32':'Linux x86_64';
    }
  }
  return globalThis.tideBoot();
}
function run(){
  try {
    const cmd=request();
    let result;
    switch(cmd) {
      case 'boot': result=boot();break;
      case 'prepare': result=globalThis.tidePrepare();break;
      case 'tick': result=globalThis.tideTick(Number(request()),request());break;
      case 'map': result=globalThis.tideMap();break;
      case 'stop': process.exit(0);break;
      default: throw new Error('Invalid host command');
    }
    send(254,[result]);flush();
    next(run);
  } catch (err) {
    send(255,[String(err.stack||err)]);flush();
    process.exit(1);
  }
}
run();
