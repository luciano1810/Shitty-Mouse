// 在合批缓冲清零前，按实际顶点、实例姿态和原色取出可交给 Jolt 的主要构件。
function placedBuffer(a){
  return a.attr.array.subarray(a.first,a.end);
}
function fragmentBuffer(a){
  return a.held??placedBuffer(a);
}

function fragmentBounds(o){
  const b=o.roomBounds;
  return b?{x0:b.x0,x1:b.x1,z0:b.z0,z1:b.z1,y0:b.low,y1:b.high}:o.box;
}

const extractShards=(()=>{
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
  function extractShards(o,maxParts=5,origin=null,base=0){
    const b=fragmentBounds(o);
    if(!b)return [];
    if(!o.fragments?.length){
      if(!o.solidShape)return [];
      const W=Math.max(.18,b.x1-b.x0),H=Math.max(.18,b.y1-b.y0),D=Math.max(.18,b.z1-b.z0);
      const cx=(b.x0+b.x1)*.5,cz=(b.z0+b.z1)*.5;
      let hex=o.family==='ruin'?'#82786d':'#b89060';
      if(o.group?.traverse){
        o.group.traverse(ch=>{
          if(hex!=='#b89060' || !ch.isMesh)return;
          const ca=ch.geometry?.attributes?.color?.array;
          if(ca && ca.length>=3){ hex=toSrgbHex(ca[0],ca[1],ca[2]); return; }
          if(ch.material?.color?.getHexString)hex='#'+ch.material.color.getHexString();
        });
      }
      const n=Math.min(maxParts,5),out=[];
      for(let i=0;i<n;i++){
        const a=i*2.399;
        out.push([
          round3(cx+Math.cos(a)*W*.22),
          round3(b.y0+H*(.22+.55*(i/n))),
          round3(cz+Math.sin(a)*D*.22),
          round3(clamp(W*.34,.12,.85)),
          round3(clamp(H*.28,.08,.75)),
          round3(clamp(D*.34,.12,.85)),
          hex,round2(a)
        ]);
      }
      return out;
    }
    const W=Math.max(.06,b.x1-b.x0),H=Math.max(.06,b.y1-b.y0),D=Math.max(.06,b.z1-b.z0);
    if(Math.max(W,H,D)>24)return [];
    const midX=(b.x0+b.x1)*.5,midZ=(b.z0+b.z1)*.5,tall=H>1.15*Math.max(W,D);
    const parts=[];
    const instance=new THREE.Matrix4();
    const vertex=new THREE.Vector3();
    const buckets=Array.from({length:6},()=>({
      n:0,x0:Infinity,y0:Infinity,z0:Infinity,x1:-Infinity,y1:-Infinity,z1:-Infinity,r:0,g:0,b:0,c:0
    }));
    function sample(v,color,index){
      const {x,y,z}=v;
      const ny=clamp((y-b.y0)/H,0,.999);
      const slot=tall?Math.floor(ny*4):(ny>.62?(x>=midX?5:4):((x>=midX?1:0)+(z>=midZ?2:0)));
      const bk=buckets[slot];
      bk.x0=Math.min(x,bk.x0);bk.x1=Math.max(x,bk.x1);
      bk.y0=Math.min(y,bk.y0);bk.y1=Math.max(y,bk.y1);
      bk.z0=Math.min(z,bk.z0);bk.z1=Math.max(z,bk.z1);
      bk.n++;
      if(color){
        bk.r+=color.getX(index);bk.g+=color.getY(index);bk.b+=color.getZ(index);bk.c++;
      }
    }
    for(const a of o.fragments){
      const src=placedBuffer(a);
      const itemSize=a.attr.itemSize||3;
      if(a.geometry){
        // 模板按几何索引读取，叠加属于这件家具的实例变换。每个实例最多采样 180 个三角形。
        instance.fromArray(src);
        const {index,attributes}=a.geometry;
        const count=index?index.count:attributes.position.count;
        for(let i=0,step=3*Math.ceil(count/540);i<count-2;i+=step){
          for(let j=0;j<3;j++){
            const id=index?index.array[i+j]:i+j;
            const v=vertex.fromBufferAttribute(attributes.position,id).applyMatrix4(instance);
            sample(v,attributes.color,id);
          }
        }
      }else if(itemSize===16){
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
        const stride=Math.max(1,Math.ceil(src.length/1620));
        for(let offset=a.first;offset<a.end;offset+=3*stride){
          const id=offset/3;
          vertex.fromBufferAttribute(a.attr,id);
          if(vertex.y>-100)sample(vertex,a.color,id);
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
    // 楼内网格相对楼板建模，物理碎片沿用本层世界高度。优先保留撞击处和主要构件。
    for(const p of parts){
      p.cy+=base;
      if(origin)p.vol/=1+.36*Math.hypot(p.cx-origin.x,p.cy-origin.y,p.cz-origin.z);
    }
    parts.sort((u,v)=>v.vol-u.vol);
    return parts.slice(0,maxParts).map(p=>[
      round3(p.cx),round3(p.cy),round3(p.cz),round3(p.sx),round3(p.sy),round3(p.sz),p.hex,round2(p.yaw)
    ]);
  }
  return extractShards;
})();
