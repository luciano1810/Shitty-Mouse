const RoadSurface = (() => {
  'use strict';
  const {BANK_LIMIT, PAINT_LIFT} = RoadDesign;
  const {lerp}=CityMath;
  // 城市按真实车道边、路缘和人行道分片。交叉口与门前短路都从同一组平面裁切，
  // 角色取高也用这组平面，避免单格掩码在弯道外角裁掉整段路缘。
  const streetFaces=new Map();
  const faceKey=(x,z)=>Math.floor(x/8)+Math.floor(z/8)*2048;
  const CAR=0,WALK=1,ENTRY=2,RESERVED=3;
  // streetFaces 是施工阶段的裁剪轮廓。取高直接读裁剪后实际提交的三角形，
  // 每个空间格只保存网格引用和索引偏移，和渲染共用同一份 Float32 顶点。
  const streetTops=new Map(),deckTops=new Map(),cutouts=new Map(),lowerSpans=[];
  const TOP_SIZE=2,TOP_STRIDE=8192;
  const topKey=(x,z)=>Math.floor(x/TOP_SIZE)+Math.floor(z/TOP_SIZE)*TOP_STRIDE;
  function indexTriangles({p,n,idx},first,end,road,layer=null){
    const src={p,idx,deck:!!road},landing=road&&(road.landing||road.access);
    const size=layer?1:TOP_SIZE;
    let bins=layer?.bins||streetTops;
    if(road){
      bins=deckTops.get(road.id);
      if(!bins){bins=new Map();deckTops.set(road.id,bins);}
    }
    for(let i=first;i<end;i+=3){
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
      if(n[a+1]<.5)continue; // 挡墙、路缘立面及高架底板
      if(layer){
        const {grade,low,high}=layer;
        // A sloping concourse can have structural supports immediately below
        // it. Select treads relative to their grade at each vertex, not by
        // a single altitude for the whole span.
        const ya=p[a+1]-(grade?grade(p[a],p[a+2]):0);
        const yb=p[b+1]-(grade?grade(p[b],p[b+2]):0);
        const yc=p[c+1]-(grade?grade(p[c],p[c+2]):0);
        if(Math.max(ya,yb,yc)>high||Math.min(ya,yb,yc)<low)continue;
      }
      const lo=landing && Math.min(p[a+1],p[b+1],p[c+1])<=BANK_LIMIT;
      const x0=Math.floor(Math.min(p[a],p[b],p[c])/size),x1=Math.floor(Math.max(p[a],p[b],p[c])/size);
      const z0=Math.floor(Math.min(p[a+2],p[b+2],p[c+2])/size),z1=Math.floor(Math.max(p[a+2],p[b+2],p[c+2])/size);
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
        const key=x+z*TOP_STRIDE;
        let list=bins.get(key);
        if(!list){list=[];bins.set(key,list);}
        list.push(src,i);
        if(lo){
          let base=streetTops.get(key);
          if(!base){base=[];streetTops.set(key,base);}
          base.push(src,i);
        }
      }
    }
  }
  let _locX0=1,_locX1=-1,_locZ0=1,_locZ1=-1,_locN=0,_locCuts=null,_locSpans=null;
  let _locData=new Float64Array(64*16);
  function beginLocalHeight(cx,cz,r){
    if(!streetTops.size){_locX0=1;_locX1=-1;return;}
    if(cx-r>=_locX0&&cx+r<=_locX1&&cz-r>=_locZ0&&cz+r<=_locZ1)return;
    const pad=r+.45;
    const x0=cx-pad,x1=cx+pad,z0=cz-pad,z1=cz+pad;
    _locX0=x0;_locX1=x1;_locZ0=z0;_locZ1=z1;_locN=0;
    const seen=new Set();
    const ix0=Math.floor(x0/TOP_SIZE),ix1=Math.floor(x1/TOP_SIZE);
    const iz0=Math.floor(z0/TOP_SIZE),iz1=Math.floor(z1/TOP_SIZE);
    for(let iz=iz0;iz<=iz1;iz++)for(let ix=ix0;ix<=ix1;ix++){
      const list=streetTops.get(ix+iz*TOP_STRIDE);
      if(!list)continue;
      for(let j=0;j<list.length;j+=2){
        const src=list[j],i=list[j+1];
        const {p,idx,deck}=src;
        const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
        const ax=p[a],az=p[a+2],bx=p[b],bz=p[b+2],cx2=p[c],cz2=p[c+2];
        const mnX=ax<bx?(ax<cx2?ax:cx2):(bx<cx2?bx:cx2);
        const mxX=ax>bx?(ax>cx2?ax:cx2):(bx>cx2?bx:cx2);
        if(mxX<x0||mnX>x1)continue;
        const mnZ=az<bz?(az<cz2?az:cz2):(bz<cz2?bz:cz2);
        const mxZ=az>bz?(az>cz2?az:cz2):(bz>cz2?bz:cz2);
        if(mxZ<z0||mnZ>z1)continue;
        const ux=bx-ax,uz=bz-az,vx=cx2-ax,vz=cz2-az;
        const det=ux*vz-uz*vx;
        if(Math.abs(det)<1e-10)continue;
        if(_locN*16+16>_locData.length){
          const next=new Float64Array(_locData.length*2);next.set(_locData);_locData=next;
        }
        const o=_locN*16;
        _locData[o]=mnX;_locData[o+1]=mxX;_locData[o+2]=mnZ;_locData[o+3]=mxZ;
        _locData[o+4]=ax;_locData[o+5]=p[a+1];_locData[o+6]=az;
        _locData[o+7]=ux;_locData[o+8]=uz;_locData[o+9]=vx;_locData[o+10]=vz;
        _locData[o+11]=1/det;_locData[o+12]=p[b+1]-p[a+1];_locData[o+13]=p[c+1]-p[a+1];
        _locData[o+14]=deck?1:0;
        _locN++;
      }
    }
    _locCuts=null;
    for(let fz=Math.floor(z0/8);fz<=Math.floor(z1/8);fz++)for(let fx=Math.floor(x0/8);fx<=Math.floor(x1/8);fx++){
      const holes=cutouts.get(fx+fz*2048);
      if(holes)for(const f of holes){
        if(f.x1<x0||f.x0>x1||f.z1<z0||f.z0>z1)continue;
        if(!_locCuts)_locCuts=[];
        if(!seen.has(f)){seen.add(f);_locCuts.push(f);}
      }
    }
    _locSpans=null;
    for(let si=0;si<lowerSpans.length;si++){
      const sp=lowerSpans[si];
      if(sp.x1<x0||sp.x0>x1||sp.z1<z0||sp.z0>z1)continue;
      if(!_locSpans)_locSpans=[];
      _locSpans.push(sp);
    }
  }
  function invalidateLocalHeight(){_locX0=1;_locX1=-1;}
  function topAt(bins,x,z,local=false){
    const list=bins?.get(local?Math.floor(x)+Math.floor(z)*TOP_STRIDE:topKey(x,z));
    if(!list)return null;
    let h=null;
    for(let j=0;j<list.length;j+=2){
      const {p,idx,deck}=list[j],i=list[j+1];
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
      const ax=p[a],az=p[a+2],bx=p[b],bz=p[b+2],cx=p[c],cz=p[c+2];
      if((x<ax&&x<bx&&x<cx)||(x>ax&&x>bx&&x>cx)||
         (z<az&&z<bz&&z<cz)||(z>az&&z>bz&&z>cz))continue;
      const dx=x-ax,dz=z-az,ux=bx-ax,uz=bz-az,vx=cx-ax,vz=cz-az;
      const det=ux*vz-uz*vx;
      if(Math.abs(det)<1e-10)continue;
      const u=(dx*vz-dz*vx)/det,v=(dz*ux-dx*uz)/det;
      if(u<-.000001||v<-.000001||u+v>1.000001)continue;
      const y=p[a+1]+(p[b+1]-p[a+1])*u+(p[c+1]-p[a+1])*v;
      if(deck && bins===streetTops && y>BANK_LIMIT+1e-6)continue;
      if(h==null||y>h)h=y;
    }
    return h;
  }
  // 包围盒里的最高点只用于剔除检查，不能将整只角色放到附近最高的台阶上。
  // 喉部和两爪之间的窄钢条不一定穿过任何一个足底采样点。
  function nearTop(bins,x,z,r,size){
    if(!bins)return -Infinity;
    let h=-Infinity;
    const l=x-r,t=z-r,u=x+r,v=z+r;
    for(let iz=Math.floor(t/size);iz<=Math.floor(v/size);iz++)
      for(let ix=Math.floor(l/size);ix<=Math.floor(u/size);ix++){
        const list=bins.get(ix+iz*TOP_STRIDE);
        if(!list)continue;
        for(let j=0;j<list.length;j+=2){
          const {p,idx,deck}=list[j],i=list[j+1];
          const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
          const y=Math.max(p[a+1],p[b+1],p[c+1]);
          if(y<=h||Math.min(p[a],p[b],p[c])>u||Math.max(p[a],p[b],p[c])<l||
             Math.min(p[a+2],p[b+2],p[c+2])>v||Math.max(p[a+2],p[b+2],p[c+2])<t)continue;
          h=Math.max(h,deck&&bins===streetTops?Math.min(y,BANK_LIMIT):y);
        }
      }
    return h;
  }
  // 独立场地保留自己的坐标系。移动甲板只在船内查高，不向船底或岸上投影。
  function walkLayer(grade=null){
    const bins=new Map();
    let bx0=Infinity,bx1=-Infinity,bz0=Infinity,bz1=-Infinity;
    return {
      addTreads(data,low,high,end){
        indexTriangles(data,0,end,null,{bins,low,high,grade});
        const {p,idx}=data;
        for(let i=0;i<end;i++){
          const k=idx[i]*3,x=p[k],z=p[k+2];
          if(x<bx0)bx0=x;if(x>bx1)bx1=x;if(z<bz0)bz0=z;if(z>bz1)bz1=z;
        }
      },
      at:(x,z)=>(x<bx0||x>bx1||z<bz0||z>bz1)?null:topAt(bins,x,z,true),
      peak:(x,z,r)=>(x+r<bx0||x-r>bx1||z+r<bz0||z-r>bz1)?-Infinity:nearTop(bins,x,z,r,1)
    };
  }
  function footprint(points){
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    const planes=[];
    for(let i=0;i<4;i++){
      const a=points[i],b=points[(i+1)%4];
      x0=Math.min(x0,a.x);x1=Math.max(x1,a.x);
      z0=Math.min(z0,a.z);z1=Math.max(z1,a.z);
      const dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz);
      if(n<.00001)continue;
      const c=points[(i+2)%4],sign=((c.x-a.x)*dz-(c.z-a.z)*dx)<0?-1:1;
      const u=sign*dz/n,v=-sign*dx/n;
      planes.push(u,v,-u*a.x-v*a.z);
    }
    return {x0,x1,z0,z1,planes};
  }
  function rectFace(x0,z0,x1,z1){
    return {x0,x1,z0,z1,planes:[1,0,-x0,-1,0,x1,0,1,-z0,0,-1,z1]};
  }
  function indexFace(face,kind,owner,a,b,h=0,overlay=false){
    if(face.planes.length<9)return;
    face.owner=owner;face.kind=kind;face.a=a;face.b=b;face.h=h;
    const pad=kind===CAR ? .75 : 0;
    for(let z=Math.floor((face.z0-pad)/8);z<=Math.floor((face.z1+pad)/8);z++)
      for(let x=Math.floor((face.x0-pad)/8);x<=Math.floor((face.x1+pad)/8);x++){
        const key=x+z*2048;
        if(kind===RESERVED){
          let holes=cutouts.get(key);
          if(!holes){holes=[];cutouts.set(key,holes);}
          holes.push(face);
        }
        if(overlay)continue; // 航站楼的薄漆另行绘制，保留下方连续的沥青
        let list=streetFaces.get(key);
        if(!list){list=[];streetFaces.set(key,list);}
        list.push(face);
      }
  }
  function onFace(f,x,z,pad=0){
    if(x<f.x0-pad||x>f.x1+pad||z<f.z0-pad||z>f.z1+pad)return false;
    const planes=f.planes;
    for(let i=0;i<planes.length;i+=3)if(planes[i]*x+planes[i+1]*z+planes[i+2]<-pad-.00001)return false;
    return true;
  }
  function carriageAt(x,z,self=-2,pad=0){
    if(plaza?.(x,z))return false;
    const list=streetFaces.get(faceKey(x,z));
    if(list)for(const f of list)if(f.kind===CAR&&f.owner!==self&&onFace(f,x,z,pad))return true;
    return false;
  }
  function streetHeight(x,z){
    if(x>=_locX0&&x<=_locX1&&z>=_locZ0&&z<=_locZ1){
      if(_locCuts)for(let ci=0;ci<_locCuts.length;ci++){const f=_locCuts[ci];if(onFace(f,x,z))return f.profile?f.profile(x,z):f.h;}
      let street=null;
      const d=_locData,end=_locN*16;
      for(let o=0;o<end;o+=16){
        if(x<d[o]||x>d[o+1]||z<d[o+2]||z>d[o+3])continue;
        const dx=x-d[o+4],dz=z-d[o+6],inv=d[o+11];
        const u=(dx*d[o+10]-dz*d[o+9])*inv;
        if(u<-.000001||u>1.000001)continue;
        const v=(dz*d[o+7]-dx*d[o+8])*inv;
        if(v<-.000001||u+v>1.000001)continue;
        const y=d[o+5]+d[o+12]*u+d[o+13]*v;
        if(d[o+14]&&y>BANK_LIMIT+1e-6)continue;
        if(street===null||y>street)street=y;
      }
      if(!_locSpans)return street;
      for(let si=0;si<_locSpans.length;si++){
        const span=_locSpans[si];
        if(x<span.x0||x>span.x1||z<span.z0||z>span.z1)continue;
        const {b,step,joint}=span,s=b.along(x,z),off=Math.abs(b.across(x,z));
        if(s<0||s>b.length||off>b.half)continue;
        const lane=b.roadWidth*.5,walk=off>lane;
        if(walk && Math.min(s,b.length-s)<joint)continue;
        const section=Math.floor(s/step);
        const a=Math.min(section*step,b.length-step)-.016,c=a+step+.032;
        let top=lerp(b.height(a),b.height(c),(s-a)/(c-a));
        if(walk)top+=off<lane+.142 ? .113 : .105;
        else if(Math.min(s,b.length-s)>=joint){
          if(Math.abs(off-lane+.16)<.041||Math.abs(off-.095)<.04||
              (b.roadWidth>6&&section%4<2&&Math.abs(off-lane*.52)<.036))top+=PAINT_LIFT;
          for(const station of [b.start,b.end]){
            if(Math.abs(s-station)<.1145)top=Math.max(top,b.height(station)+.004);
          }
        }
        return street==null?top:Math.max(top,street);
      }
      return street;
    }
    const holes=cutouts.get(faceKey(x,z));
    if(holes)for(const f of holes)if(onFace(f,x,z))return f.profile?f.profile(x,z):f.h;
    const street=topAt(streetTops,x,z);
    // CBAY 只画下层车道与桥身慢行道。两端六个节间的步道由本模块
    // 裁剪，横街开口处不能再按整格 bridgeGrid 抬高一层步道。
    for(const span of lowerSpans){
      if(x<span.x0||x>span.x1||z<span.z0||z>span.z1)continue;
      const {b,step,joint}=span,s=b.along(x,z),off=Math.abs(b.across(x,z));
      if(s<0||s>b.length||off>b.half)continue;
      const lane=b.roadWidth*.5,walk=off>lane;
      if(walk && Math.min(s,b.length-s)<joint)continue;
      const section=Math.floor(s/step);
      const a=Math.min(section*step,b.length-step)-.016,c=a+step+.032;
      // 桥由约 1.38 m 一段的直板构成。与桥板共用纵断面端点，
      // 而不是把桥头标高 .041 沿整座桥延伸。
      let top=lerp(b.height(a),b.height(c),(s-a)/(c-a));
      if(walk)top+=off<lane+.142 ? .113 : .105;
      else if(Math.min(s,b.length-s)>=joint){
        if(Math.abs(off-lane+.16)<.041||Math.abs(off-.095)<.04||
            (b.roadWidth>6&&section%4<2&&Math.abs(off-lane*.52)<.036))top+=PAINT_LIFT;
        for(const station of [b.start,b.end]){
          if(Math.abs(s-station)<.1145)top=Math.max(top,b.height(station)+.004);
        }
      }
      return street==null?top:Math.max(top,street);
    }
    return street;
  }

  let plaza;
  function reset(){
    streetFaces.clear();streetTops.clear();deckTops.clear();cutouts.clear();
    lowerSpans.length=0;
    _locCuts=_locSpans=plaza=null;
    invalidateLocalHeight();
  }

  return {CAR, ENTRY, RESERVED, TOP_SIZE, WALK, beginLocalHeight, carriageAt, deckTops, faceKey, footprint, indexFace, invalidateLocalHeight, lowerSpans, nearTop, onFace, rectFace, streetFaces, streetHeight, streetTops, topAt, indexTriangles, walkLayer, reset, start(fn){plaza=fn;}};
})();
