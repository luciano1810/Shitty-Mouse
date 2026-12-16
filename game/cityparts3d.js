/* 将一次道具生成中的几何区间和碰撞体指向同一个对象。
   完整街区仍按材质合批，只有损毁时才复制命中的片段。 */
const CITYPARTS=(()=>{
  'use strict';
  const bins=new Map(),catalog=new Map();
  const cell=(x,z)=>x+2048*z;
  let current=null,serial=0;
  const searchable=[];
  const pending=new Set(),restore=[],repairs=new WeakMap();
  function asset(type,family='street'){
    return {type,family,fragments:[],broken:false};
  }
  function frame(o,fn,ctx,args){
    const old=current;
    current=o;
    try{return fn.apply(ctx,args);}
    finally{current=old;}
  }
  function group(type,fn,family='bay',scope='street'){
    const o=asset(type,family);
    o.scope=scope;
    frame(o,fn,null,[o]);
    return o;
  }
  function wrap(family,type,fn){
    // 台灯、座椅、窗玻璃等部件跟随外层物件。一部车和旁边另一部车保持独立。
    return function(...args){
      if(current)return fn.apply(this,args);
      return frame(asset(type,family),fn,this,args);
    };
  }
  // 只在作者切换时作记录。三角形属于同一物件时只产生一个连续区间。
  function mark(b,start,owner=current){
    if(b.writing===owner)return;
    const prev=b.cuts?.at(-1);
    if(prev && prev.end==null)prev.end=start;
    b.writing=owner;
    if(owner)(b.cuts??=[]).push({owner,start,end:null});
  }
  function bind(o,attr,first,end){
    if(!o || !attr || end<=first)return;
    const last=o.fragments.at(-1);
    if(last && last.attr===attr && last.end===first)last.end=end;
    else o.fragments.push({attr,first,end});
  }
  function bounds(o,x,y,z,w,h,d){
    if(!o.box)o.box={x0:x-w/2,x1:x+w/2,y0:y,y1:y+h,z0:z-d/2,z1:z+d/2};
    else{
      const b=o.box;
      b.x0=Math.min(b.x0,x-w/2);b.x1=Math.max(b.x1,x+w/2);
      b.y0=Math.min(b.y0,y);b.y1=Math.max(b.y1,y+h);
      b.z0=Math.min(b.z0,z-d/2);b.z1=Math.max(b.z1,z+d/2);
    }
    pending.add(o);
    return o;
  }
  function finish(b,attr){
    if(!b.cuts)return;
    const ar=attr.array;
    for(const cut of b.cuts){
      const {owner:o,start}=cut,end=cut.end??ar.length;
      if(end<=start)continue;
      bind(o,attr,start,end);
      let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
      for(let i=start;i<end;i+=3){
        const x=ar[i],y=ar[i+1],z=ar[i+2];
        x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);
        y1=Math.max(y1,y);z0=Math.min(z0,z);z1=Math.max(z1,z);
      }
      bounds(o,(x0+x1)/2,y0,(z0+z1)/2,x1-x0,y1-y0,z1-z0);
    }
    b.cuts=null;b.writing=null;
  }
  function add(o){
    const b=o.box;
    if(!b || o.indexed || !Number.isFinite(b.x0+b.y0+b.z0+b.x1+b.y1+b.z1))return;
    if(b.y1-b.y0<.09 && b.y1<.18)return; // 地面拼缝和贴花
    o.indexed=true;
    if(o.sourceKind && o.fragments.length)searchable.push(o);
    const name=o.family+'/'+o.type;
    catalog.set(name,(catalog.get(name)||0)+1);
    for(let j=Math.floor(b.z0/6);j<=Math.floor(b.z1/6);j++)
      for(let i=Math.floor(b.x0/6);i<=Math.floor(b.x1/6);i++){
        const key=cell(i,j);
        let bag=bins.get(key);
        if(!bag)bins.set(key,bag=[]);
        bag.push(o);
      }
  }
  function commit(){
    for(const o of pending)add(o);
    pending.clear();
  }
  function query(x,y,z,r,up,scope='street'){
    const result=[],s=++serial;
    for(let j=Math.floor((z-r)/6);j<=Math.floor((z+r)/6);j++)
      for(let i=Math.floor((x-r)/6);i<=Math.floor((x+r)/6);i++){
        const bag=bins.get(cell(i,j));
        if(!bag)continue;
        for(const o of bag){
          if(o.checked===s || o.broken || o._hidden || (o.scope||'street')!==scope)continue;
          o.checked=s;
          const b=o.box;
          if(y>b.y1+.05 || y+up<b.y0)continue;
          const dx=Math.max(0,x-b.x1,b.x0-x),dz=Math.max(0,z-b.z1,b.z0-z);
          if(dx*dx+dz*dz<=r*r)result.push(o);
        }
      }
    return result;
  }
  // 撤销以被改写的范围为单位，不替换缓冲。既不丢失相邻物件动画，也不新增绘制。
  function cut({attr,first,end},temporary=false){
    const data=attr.array;
    if(!temporary){
      const before=data.slice(first,end);
      restore.push(()=>{data.set(before,first);attr.needsUpdate=true;});
    }
    data.fill(0,first,end);
    attr.needsUpdate=true;
  }
  function remove(o,temporary=false){
    if(o.broken)return false;
    const first=restore.length;
    const release=o.beforeBreak?.();
    o.broken=true;
    const group=o.group;
    if(group)group.visible=false;
    if(!temporary)restore.push(()=>{
      o.broken=false;
      release?.();
      if(group && !o._hidden)group.visible=true;
    });
    for(const a of o.fragments||[])cut(a,temporary);
    if(!temporary&&o.family==='props'){
      const rewind=restore.splice(first);
      repairs.set(o,rewind);
      restore.push(()=>{repair(o);o.core=false;});
    }
    return true;
  }
  function repair(o){
    const undo=repairs.get(o);
    if(!undo)return false;
    for(let i=undo.length-1;i>=0;i--)undo[i]();
    repairs.delete(o);
    return true;
  }
  function reset(){
    for(let i=restore.length-1;i>=0;i--)restore[i]();
    restore.length=0;
  }
  return {asset,frame,group,wrap,searchable,bounds,mark,finish,bind,commit,query,cut,remove,repair,reset,
    current:()=>current,counts:()=>Object.fromEntries(catalog)};
})();
