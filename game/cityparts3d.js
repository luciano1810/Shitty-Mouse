/* 将一次道具生成中的几何区间和碰撞体指向同一个对象。
   完整街区仍按材质合批，损毁前支持半损弯曲凹陷并提取原网格真实子构件抛射。 */
const CITYPARTS=(()=>{
  'use strict';
  const bins=new Map(),catalog=new Map();
  const cell=(x,z)=>x+2048*z;
  let current=null,serial=0;
  const searchable=[];
  const pending=new Set(),restore=[],repairs=new WeakMap();
  const clamp=(v,a,b)=>v<a?a:(v>b?b:v);
  const round3=v=>Math.round(v*1000)/1000;
  const round2=v=>Math.round(v*100)/100;
  function toSrgbHex(r,g,b){
    const ch=x=>{
      const v=clamp(x,0,1);
      const s=v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055;
      return Math.round(clamp(s,0,1)*255).toString(16).padStart(2,'0');
    };
    return '#'+ch(r)+ch(g)+ch(b);
  }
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
  function bind(o,attr,first,end,colorAttr=null){
    if(!o || !attr || end<=first)return;
    const last=o.fragments.at(-1);
    if(last && last.attr===attr && last.end===first){
      last.end=end;
      if(colorAttr && !last.color)last.color=colorAttr;
    }else o.fragments.push({attr,first,end,color:colorAttr||null,orig:null});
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
  function finish(b,attr,colorAttr=null){
    if(!b.cuts)return;
    const ar=attr.array;
    for(const cut of b.cuts){
      const {owner:o,start}=cut,end=cut.end??ar.length;
      if(end<=start)continue;
      bind(o,attr,start,end,colorAttr);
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
  // 首次半损变形或移除前只拷贝一次原始几何快照，确保清障车修复与重开局完全无损还原。
  function ensureSaved(o,temporary=false){
    const list=o?.fragments;
    if(!list?.length)return false;
    for(const a of list)if(!a.orig)a.orig=a.attr.array.slice(a.first,a.end);
    if(temporary || o._savedOrig)return true;
    o._savedOrig=true;
    const undo=()=>{
      for(const a of list)if(a.orig){
        a.attr.array.set(a.orig,a.first);
        a.attr.needsUpdate=true;
        a.orig=null;
      }
      o._savedOrig=false;
      o._dented=0;
    };
    if(o.family==='props'){
      let bag=repairs.get(o);
      if(!bag){bag=[];repairs.set(o,bag);restore.push(()=>{repair(o);o.core=false;});}
      bag.push(undo);
    }else restore.push(undo);
    return true;
  }
  // 高耐久物件半损态：底座锚定地面，上部随冲击方向发生弯曲、局部瘪陷与微下沉。
  function deform(o,dx=1,dz=0,severity=.5,temporary=false){
    if(!o || o.broken || !o.box || !o.fragments?.length)return false;
    const b=o.box,H=Math.max(.18,b.y1-b.y0),cx=(b.x0+b.x1)*.5,cz=(b.z0+b.z1)*.5;
    if(H<.2 || Math.max(b.x1-b.x0,b.z1-b.z0)>18)return false;
    const len=Math.hypot(dx,dz);
    const ux=len>.001?dx/len:1,uz=len>.001?dz/len:0;
    const sev=clamp(severity,.18,.95);
    if(o._dented && sev<=o._dented+.04)return false;
    ensureSaved(o,temporary);
    o._dented=sev;
    const maxBend=sev*Math.min(.36,H*.21);
    const buckle=sev*Math.min(.095,Math.min(b.x1-b.x0,b.z1-b.z0,H)*.16);
    for(const a of o.fragments){
      const src=a.orig,dst=a.attr.array,itemSize=a.attr.itemSize||3;
      if(!src)continue;
      if(itemSize===16){
        for(let off=0;off<src.length;off+=16){
          const base=a.first+off;
          for(let k=0;k<16;k++)dst[base+k]=src[off+k];
          const hy=Math.hypot(src[off+4],src[off+5],src[off+6]);
          const hx=Math.hypot(src[off],src[off+1],src[off+2]);
          const hz=Math.hypot(src[off+8],src[off+9],src[off+10]);
          if(hy<.06 && Math.max(hx,hz)>1.1)continue; // 保留贴地光斑不悬空
          const h=clamp((src[off+13]-b.y0)/H,0,1);
          const shift=maxBend*h*h+buckle*Math.sin(h*Math.PI);
          const tilt=maxBend*1.55*h/H;
          dst[base+4]=src[off+4]+ux*hy*tilt;
          dst[base+6]=src[off+6]+uz*hy*tilt;
          dst[base+12]=src[off+12]+ux*shift;
          dst[base+13]=src[off+13]-.45*shift*shift/H;
          dst[base+14]=src[off+14]+uz*shift;
        }
      }else{
        for(let off=0;off+2<src.length;off+=3){
          const x=src[off],y=src[off+1],z=src[off+2];
          const h=clamp((y-b.y0)/H,0,1);
          const facing=(x-cx)*ux+(z-cz)*uz;
          const dent=facing<0?buckle*Math.sin(h*Math.PI)*.85:buckle*Math.sin(h*Math.PI)*.35;
          const shift=maxBend*h*h+dent;
          const base=a.first+off;
          dst[base]=x+ux*shift;
          dst[base+1]=y-.45*shift*shift/H;
          dst[base+2]=z+uz*shift;
        }
      }
      a.attr.needsUpdate=true;
    }
    return true;
  }
  // 损毁清零前从原网格提取 2–6 块真实子构件（位置、真实长宽高、顶点/实例原色与朝向）供物理刚体飞散。
  function extractShards(o,maxParts=5){
    if(!o || !o.box || !o.fragments?.length)return [];
    const b=o.box,W=Math.max(.06,b.x1-b.x0),H=Math.max(.06,b.y1-b.y0),D=Math.max(.06,b.z1-b.z0);
    if(Math.max(W,H,D)>24)return [];
    const midX=(b.x0+b.x1)*.5,midZ=(b.z0+b.z1)*.5,tall=H>1.15*Math.max(W,D);
    const parts=[];
    const buckets=Array.from({length:6},()=>({
      n:0,x0:Infinity,y0:Infinity,z0:Infinity,x1:-Infinity,y1:-Infinity,z1:-Infinity,r:0,g:0,b:0,c:0
    }));
    for(const a of o.fragments){
      const src=a.orig||a.attr.array.subarray(a.first,a.end);
      const itemSize=a.attr.itemSize||3;
      if(!src?.length)continue;
      if(itemSize===16){
        const colArr=a.color?.array;
        for(let off=0;off+15<src.length;off+=16){
          const lx=Math.hypot(src[off],src[off+1],src[off+2]);
          const ly=Math.hypot(src[off+4],src[off+5],src[off+6]);
          const lz=Math.hypot(src[off+8],src[off+9],src[off+10]);
          if(Math.min(lx,ly,lz)<.014 || (ly<.055 && Math.max(lx,lz)>1.1))continue;
          const idx=((a.first+off)/16)|0;
          const hex=colArr && idx*3+2<colArr.length
            ?toSrgbHex(colArr[idx*3],colArr[idx*3+1],colArr[idx*3+2]):'';
          const sx=clamp(lx,.035,2.4),sy=clamp(ly,.028,2.4),sz=clamp(lz,.035,2.4);
          parts.push({cx:src[off+12],cy:src[off+13],cz:src[off+14],sx,sy,sz,
            hex,yaw:Math.atan2(-src[off+2],src[off]),vol:sx*sy+sy*sz+sx*sz});
        }
      }else{
        const colArr=a.color?.itemSize>=3?a.color.array:null;
        const triMode=src.length%9===0;
        const step=(triMode?9:3)*Math.max(1,Math.floor(src.length/1620));
        for(let off=0;off+2<src.length;off+=step){
          let mx=src[off],my=src[off+1],mz=src[off+2];
          if(triMode && off+8<src.length){
            mx=(src[off]+src[off+3]+src[off+6])/3;
            my=(src[off+1]+src[off+4]+src[off+7])/3;
            mz=(src[off+2]+src[off+5]+src[off+8])/3;
          }
          if(!Number.isFinite(mx+my+mz) || my<-100)continue;
          const ny=clamp((my-b.y0)/H,0,.999);
          const slot=tall?Math.min(3,(ny*4)|0):(ny>.62?(mx>=midX?5:4):((mx>=midX?1:0)+(mz>=midZ?2:0)));
          const bk=buckets[slot];
          const span=triMode && off+8<src.length?9:3;
          for(let k=0;k<span;k+=3){
            const vx=src[off+k],vy=src[off+k+1],vz=src[off+k+2];
            if(vx<bk.x0)bk.x0=vx;if(vx>bk.x1)bk.x1=vx;
            if(vy<bk.y0)bk.y0=vy;if(vy>bk.y1)bk.y1=vy;
            if(vz<bk.z0)bk.z0=vz;if(vz>bk.z1)bk.z1=vz;
          }
          bk.n++;
          const cIdx=a.first+off;
          if(colArr && cIdx+2<colArr.length){
            bk.r+=colArr[cIdx];bk.g+=colArr[cIdx+1];bk.b+=colArr[cIdx+2];bk.c++;
          }
        }
      }
    }
    for(const bk of buckets){
      if(!bk.n)continue;
      const sx=clamp(bk.x1-bk.x0,.038,2.2),sy=clamp(bk.y1-bk.y0,.028,2.2),sz=clamp(bk.z1-bk.z0,.038,2.2);
      const hex=bk.c?toSrgbHex(bk.r/bk.c,bk.g/bk.c,bk.b/bk.c):'';
      parts.push({cx:(bk.x0+bk.x1)*.5,cy:(bk.y0+bk.y1)*.5,cz:(bk.z0+bk.z1)*.5,
        sx,sy,sz,hex,yaw:0,vol:sx*sy+sy*sz+sx*sz});
    }
    parts.sort((u,v)=>v.vol-u.vol);
    return parts.slice(0,maxParts).map(p=>[
      round3(p.cx),round3(p.cy),round3(p.cz),round3(p.sx),round3(p.sy),round3(p.sz),p.hex,round2(p.yaw)
    ]);
  }
  // 撤销以被改写的范围为单位，不替换缓冲。既不丢失相邻物件动画，也不新增绘制。
  function cut(a,o,temporary=false){
    ensureSaved(o,temporary);
    a.attr.array.fill(0,a.first,a.end);
    a.attr.needsUpdate=true;
  }
  function remove(o,temporary=false){
    if(o.broken)return false;
    ensureSaved(o,temporary);
    const release=o.beforeBreak?.();
    o.broken=true;
    const group=o.group;
    if(group)group.visible=false;
    if(!temporary){
      const undoState=()=>{
        o.broken=false;
        release?.();
        if(group && !o._hidden)group.visible=true;
      };
      if(o.family==='props'){
        let bag=repairs.get(o);
        if(!bag){bag=[];repairs.set(o,bag);restore.push(()=>{repair(o);o.core=false;});}
        bag.push(undoState);
      }else restore.push(undoState);
    }
    for(const a of o.fragments||[])cut(a,o,temporary);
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
  return {asset,frame,group,wrap,searchable,bounds,mark,finish,bind,commit,query,deform,extractShards,cut,remove,repair,reset,
    current:()=>current,counts:()=>Object.fromEntries(catalog)};
})();
