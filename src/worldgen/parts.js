// 归属和米制空间索引。合批按连续顶点区间绑定原对象，动态物品只更新所占网格。
const PartIndex = (() => {
  'use strict';
  const bins=new Map(),dynamicBins=new Map(),catalog=new Map();
  const cell=(x,z)=>x+2048*z;
  let current=null,serial=0;
  const searchable=[];
  const pending=new Set();
  function asset(type,family='street'){
    return {type,family,fragments:[],broken:false};
  }
  function recordPanel(plan,tx,tz,outer,broken=false){
    const key=tx+','+tz;
    // 相交的两段隔墙可能共用一格，所有压条和玻璃都要归到这同一块墙板。
    let panel=plan.panels.get(key);
    if(!panel){
      panel={panel:true,tx,tz,outer,broken,fragments:[]};
      plan.panels.set(key,panel);
    }
    return panel;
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
  function bind(o,attr,first,end,colorAttr=null,geometry=null){
    if(!o || !attr || end<=first)return;
    const last=o.fragments.at(-1);
    if(last && last.attr===attr && last.end===first && !geometry){
      last.end=end;
      if(colorAttr && !last.color)last.color=colorAttr;
    }else{
      const range={attr,first,end,color:colorAttr,orig:null};
      if(geometry)range.geometry=geometry;
      o.fragments.push(range);
    }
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
  function add(o){
    const b=o.indexBounds||o.box;
    if(!b || o.indexed || o.noIndex || !Number.isFinite(b.x0+b.y0+b.z0+b.x1+b.y1+b.z1))return;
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
        // Actor probes only need registered groups. Keep damage queries on the full list.
        if(o.family==='dynamic'){
          let groups=dynamicBins.get(key);
          if(!groups)dynamicBins.set(key,groups=[]);
          groups.push(o);
        }
      }
  }
  function attach(o,body){
    o.solidShape=body;
    o.box={x0:body.x0,x1:body.x1,z0:body.z0,z1:body.z1,y0:body.low,y1:body.high};
    // 圆柱接触半径可能超出模型一侧。索引覆盖所有子件，伤害距离仍按原实体测量。
    if(o.pieces){
      const b=o.indexBounds={...o.box};
      for(const p of o.contacts){
        b.x0=Math.min(b.x0,p.x0);b.x1=Math.max(b.x1,p.x1);
        b.z0=Math.min(b.z0,p.z0);b.z1=Math.max(b.z1,p.z1);
      }
    }
    add(o);
  }
  function unindex(o){
    if(!o || !o.indexed || !o.box)return;
    const b=o.indexBounds||o.box;
    for(let j=Math.floor(b.z0/6);j<=Math.floor(b.z1/6);j++)
      for(let i=Math.floor(b.x0/6);i<=Math.floor(b.x1/6);i++){
        const k=cell(i,j),bag=bins.get(k);
        const idx=bag.indexOf(o);
        bag.splice(idx,1);
        if(!bag.length)bins.delete(k);
        if(o.family==='dynamic'){
          const groups=dynamicBins.get(k);
          groups.splice(groups.indexOf(o),1);
          if(!groups.length)dynamicBins.delete(k);
        }
      }
    const name=o.family+'/'+o.type;
    const count=catalog.get(name)-1;
    if(count)catalog.set(name,count);
    else catalog.delete(name);
    o.indexed=false;
  }
  function commit(){
    for(const o of pending)add(o);
    pending.clear();
  }
  function collect(x0,z0,x1,z1,scope,include,result,dynamicOnly=false){
    const index=dynamicOnly?dynamicBins:bins;
    const s=++serial;
    for(let j=Math.floor(z0/6);j<=Math.floor(z1/6);j++)
      for(let i=Math.floor(x0/6);i<=Math.floor(x1/6);i++){
        const bag=index.get(cell(i,j));
        if(!bag)continue;
        for(const o of bag){
          if(o.checked===s || o.broken || o._hidden || (o.scope||'street')!==scope)continue;
          o.checked=s;
          if(include(o))result.push(o);
        }
      }
    return result;
  }
  function query(x,y,z,r,up,scope='street'){
    return collect(x-r,z-r,x+r,z+r,scope,o=>{
      const b=o.box;
      if(y>b.y1+.05 || y+up<b.y0)return false;
      const dx=Math.max(0,x-b.x1,b.x0-x),dz=Math.max(0,z-b.z1,b.z0-z);
      const distance=o.solidShape?ContactMath.distanceSq(o.solidShape,x,z):dx*dx+dz*dz;
      return distance<=r*r;
    },[]);
  }

  return {asset, recordPanel, frame, group, wrap, searchable, bounds, mark, bind, commit, query, collect, attach, unindex, current:()=>current, counts:()=>Object.fromEntries(catalog)};
})();
