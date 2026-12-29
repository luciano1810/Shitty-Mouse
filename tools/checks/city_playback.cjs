// Temporary, local spill file for visual comparisons on RAM-limited renderers.
// The input always comes from this run of the same project. Never time replay.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');

function writeAll(fd,view) {
  let pos=0;
  while(pos<view.byteLength){
    const n=fs.writeSync(fd,view,pos,view.byteLength-pos);
    if(!n)throw Error('Short city playback write');
    pos+=n;
  }
}

function record(dir) {
  const data=fs.openSync(path.join(dir,'responses'),'wx');
  const index=fs.openSync(path.join(dir,'index'),'wx');
  let offset=0,acknowledge=[];
  return {
    write(view){writeAll(data,view);offset+=view.byteLength;},
    ack(byte){
      // A synchronous geometry patch can fall back to a full replacement.
      acknowledge.push([offset,byte]);
      return byte===1;
    },
    end(cmd){
      writeAll(index,Buffer.from(JSON.stringify({cmd,offset,acknowledge})+'\n'));
      acknowledge=[];
    }
  };
}

function replay(dir,request,read) {
  const data=fs.openSync(path.join(dir,'responses'),'r');
  const index=fs.readFileSync(path.join(dir,'index'),'utf8').trim().split('\n').map(s=>JSON.parse(s));
  let offset=0;
  for(const entry of index){
    entry.start=offset;
    assert(entry.offset>offset);
    offset=entry.offset;
  }
  assert.equal(offset,fs.fstatSync(data).size,'Incomplete city playback');
  // The window may request the map while the headless host is still loading.
  const maps=index.filter(e=>e.cmd==='map'),frames=index.filter(e=>e.cmd!=='map');
  const chunk=Buffer.allocUnsafe(1024*1024);
  function copyTo(end){
    while(offset<end){
      const n=fs.readSync(data,chunk,0,Math.min(chunk.length,end-offset),offset);
      assert(n>0,'Missing city playback data');
      writeAll(1,chunk.subarray(0,n));
      offset+=n;
    }
  }
  let pos=0;
  for(;;){
    const cmd=request();
    if(cmd==='stop')return;
    const entry=cmd==='map'?maps.shift():frames[pos++];
    assert.equal(entry?.cmd,cmd,'Different host requests at command '+pos);
    // Drain the live input so neither end of the full-duplex pipe stalls.
    if(cmd==='boot'){
      const count=JSON.parse(request())[4];
      for(let i=0;i<count;i++){request();request();}
    }else if(cmd==='tick'){
      request();request();
    }
    offset=entry.start;
    for(const [end,byte] of entry.acknowledge){
      assert(end>offset&&end<=entry.offset);
      copyTo(end);
      assert.equal(read(1)[0],byte,'Different native geometry update at byte '+offset);
    }
    copyTo(entry.offset);
  }
}

module.exports={record,replay};
