/* 地面接触。渲染前记录零件的变换，合批、LOD 和镜头隐藏不改变碰撞。
   世界单位为格，只有与模拟层相接的函数使用像素。每个楼层独立索引。
   门洞、浅水、楼梯、电梯及切换楼层仍由原地图与交通模块定义。 */
const CONTACT3 = (function(){
  'use strict';
  const unit=40, stride=4096, skin=.0025;
  // 主角的实测尺寸由 HERO3 管理，换角后地面、交通与车辆立即使用同一套数据。
  const key=(x,z)=>x+z*stride;
  const min=Math.min,max=Math.max,abs=Math.abs,clamp=(t,a,b)=>min(b,max(a,t));
  const passage=new Set(['hole','pipe','elevator','manhole','railEntrance']);
  const floorCover=new Set(['rug','bathmat','mat','carpet','papers']);
  const pieces=new WeakMap(), rooms=new WeakMap(), retained=new WeakSet();
  let activeRoom=null, activePlan=null, old=[null,null], visibleYaw=null;
  const tileBox={x:0,z:0,hw:.5,hd:.5,c:1,s:0,low:0,high:3,disc:false,owner:null,tile:true};
  // 住宅预留整格的隔断两侧可贴墙而行。门洞及十字相接处保留原本的分区。
  const full={w:1,d:1},across={w:1,d:.209},along={w:.209,d:1};
  function partition(i,j){
    const x=i-HOUSE.dx,z=j-HOUSE.dy;
    if(x<=0 || x>=25 || z<=0 || z>15)return full;
    if(x===12)return z===8||z===15 ? full:along;
    return z===8||z===15 ? across:full;
  }
  // 查询室内某格朝 (dx,dz) 方向紧邻实体墙面的准确贴合点，避免薄隔断墙或空洞处插座悬空。
  function wallFace(i,j,dx,dz,floor=G.floor){
    const cx=i+.5,cz=j+.5,pad=.011;
    if(!G.inBuilding){
      const wi=i+dx,wj=j+dz;
      if(MAP[floor]?.grid?.[wj]?.[wi]!=='#')return null;
      const m=partition(wi,wj),half=dx?m.w*.5:m.d*.5;
      return {x:wi+.5-dx*(half+pad),z:wj+.5-dz*(half+pad)};
    }
    if(!activeRoom)return null;
    candidates.length=0;stamp++;
    activeRoom.collect(min(cx,cx+dx)-.15,min(cz,cz+dz)-.15,max(cx,cx+dx)+.15,max(cz,cz+dz)+.15,.14,.36);
    let best=Infinity;
    for(let k=0;k<candidates.length;k++){
      const b=candidates[k];
      if(b.disc||b.owner?.broken||b.owner?._hidden||b.owner?.cameraOnly)continue;
      if(b.high<1.5||b.low>.14||min(abs(b.c),abs(b.s))>.05)continue;
      if(dx?(b.z0>cz-.14||b.z1<cz+.14):(b.x0>cx-.14||b.x1<cx+.14))continue;
      const face=dx>0?b.x0-cx:dx<0?cx-b.x1:dz>0?b.z0-cz:cz-b.z1;
      if(face>=.35&&face<=1.05&&face<best)best=face;
    }
    return best<Infinity?{x:cx+dx*(best-pad),z:cz+dz*(best-pad)}:null;
  }
  function atTile(i,j,floor){
    const m=G.inBuilding ? full:partition(i,j);
    tileBox.x=i+.5;tileBox.z=j+.5;tileBox.hw=m.w/2;tileBox.hd=m.d/2;
    tileBox.high=G.inBuilding?3.2:floor===1?2.45:2.70;
    return tileBox;
  }
  const point={x:0,z:0},hit={x:0,z:0,depth:0,shape:null};
  const candidates=[], bounds=new WeakMap();
  const sliders=[], liftDoors=[], parked=[], serviceBoxes=[];
  let carCount=0, serviceCount=0, ignoreService=false, ignoreCar=null;
  // 旋转沿 Three.js 的正 Y 轴。宽、深、中心均是建模阶段的值，不取投影后的外包矩形。
  function shape(owner,x,z,w,d,low,high,yaw,disc){
    const c=Math.cos(yaw||0),s=Math.sin(yaw||0),hw=w*.5,hd=d*.5;
    const dx=disc?hw:abs(c)*hw+abs(s)*hd,dz=disc?hw:abs(s)*hw+abs(c)*hd;
    return {x,z,hw,hd,c,s,low,high,disc,owner,x0:x-dx,x1:x+dx,z0:z-dz,z1:z+dz,seen:0};
  }
  let stamp=0;
  class Layer {
    constructor(){
      this.bins=new Map();this.cells=new Map();this.nav=new Set();this.ownedNav=new Map();this.covers=new Map();this.count=0;
    }
    add(b){
      if(!isFinite(b.x+b.z+b.hw+b.hd+b.high+b.low) || b.hw<=0 || b.hd<=0)return;
      // 2×2 格分桶，长围栏也能由中间的桶检出。
      for(let j=Math.floor(b.z0/2);j<=Math.floor(b.z1/2);j++)
        for(let i=Math.floor(b.x0/2);i<=Math.floor(b.x1/2);i++){
          const id=key(i,j);
          let bin=this.bins.get(id);
          if(!bin)this.bins.set(id,bin=[]);
          bin.push(b);
        }
      this.count++;
      // AI 只关心格心能否站住。可破坏物、门和临时道具由实时局部探针处理。
      if(b.low<.53 && b.high>.29 && (!b.owner || this===city || this===street)){
        for(let j=Math.floor(b.z0-.25);j<=Math.floor(b.z1+.25);j++)
          for(let i=Math.floor(b.x0-.25);i<=Math.floor(b.x1+.25);i++)
            if(distanceSq(b,i+.5,j+.5)<.245*.245){
              const id=key(i,j);
              if(!b.owner)this.nav.add(id);
              else{
                const other=this.ownedNav.get(id);
                if(!other)this.ownedNav.set(id,[b.owner]);
                else if(!other.includes(b.owner))other.push(b.owner);
              }
            }
      }
    }
    obstructed(id){
      return this.nav.has(id)||this.ownedNav.get(id)?.some(active);
    }
    // 延迟创建的街头道具有独立生命周期。该方法只移除具名物件，不改静态导航。
    release(b){
      if(!b.owner)return;
      let found=false;
      for(let j=Math.floor(b.z0/2);j<=Math.floor(b.z1/2);j++)
        for(let i=Math.floor(b.x0/2);i<=Math.floor(b.x1/2);i++){
          const id=key(i,j),bin=this.bins.get(id),pos=bin?.indexOf(b)??-1;
          if(pos<0)continue;
          bin.splice(pos,1);found=true;
          if(!bin.length)this.bins.delete(id);
        }
      if(found)this.count--;
    }
    collect(x0,z0,x1,z1,low,high){
      for(let j=Math.floor(z0/2);j<=Math.floor(z1/2);j++)
        for(let i=Math.floor(x0/2);i<=Math.floor(x1/2);i++){
          const bin=this.bins.get(key(i,j));
          if(!bin)continue;
          for(const b of bin){
            if(b.seen===stamp)continue;
            b.seen=stamp;
            if(b.low>=high||b.high<=low||x1<b.x0||x0>b.x1||z1<b.z0||z0>b.z1)continue;
            const o=b.owner;
            if(o && !active(o))continue;
            if(b.hinge){
              const p=b.hinge;
              b.c=Math.cos(p.pivot.rotation.y);b.s=Math.sin(p.pivot.rotation.y);
              b.x=b.ax+b.c*p.du+b.s*p.dv;b.z=b.az-b.s*p.du+b.c*p.dv;
            }
            candidates.push(b);
          }
        }
    }
    // 只覆盖已有模型的 X 格。没建成功或无对应模型仍走原格子。
    object(o,source=o,ox=0,oz=0,flip=false){
      if(!o||passage.has(o.kind))return;
      const parts=pieces.get(source);
      if(!parts?.length)return;
      if(floorCover.has(o.kind)){
        // 地垫、纸张只抬高脚底，不拦路。按格检索，再检查实际边缘。
        for(const p of parts){
          if(p.high>.06)continue;
          const b=shape(o,p.x+ox,p.z+oz,p.w,p.d,p.low,p.high,p.yaw,p.disc);
          for(let j=Math.floor(b.z0);j<=Math.floor(b.z1);j++)
            for(let i=Math.floor(b.x0);i<=Math.floor(b.x1);i++){
              const id=key(i,j);
              let bin=this.covers.get(id);
              if(!bin)this.covers.set(id,bin=[]);
              bin.push(b);
            }
        }
        return;
      }
      let count=0;
      const rect={x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity,high:0};
      for(const p of parts){
        // 仅静态座椅、电视等反向模板使用。中心、朝向与渲染实例共用绕 Y 轴的半圈旋转。
        const b=flip?shape(o,ox-p.x,oz-p.z,p.w,p.d,p.low,p.high,p.yaw+Math.PI,p.disc):
          shape(o,p.x+ox,p.z+oz,p.w,p.d,p.low,p.high,p.yaw,p.disc);
        rect.x0=min(rect.x0,b.x0);rect.x1=max(rect.x1,b.x1);
        rect.z0=min(rect.z0,b.z0);rect.z1=max(rect.z1,b.z1);rect.high=max(rect.high,b.high);
        if(p.pivot){
          b.hinge=p;
          b.ax=ox+p.pivot.position.x;b.az=oz+p.pivot.position.z;
          const swept=Math.hypot(abs(p.du)+b.hw,abs(p.dv)+b.hd);
          b.x0=b.ax-swept;b.x1=b.ax+swept;b.z0=b.az-swept;b.z1=b.az+swept;
        }
        this.add(b);
        if(b.low<.9 && b.high>.10)count++;
      }
      if(count)bounds.set(o,rect);
      if(count && o.solid!==false && !floorCover.has(o.kind)){
        for(let j=o.y;j<o.y+(o.h||1);j++)for(let i=o.x;i<o.x+(o.w||1);i++)this.cells.set(key(i,j),o);
      }
    }
  }
  const city=new Layer(), retired=new WeakSet();
  function active(o){
    return !(retired.has(o) || o._hidden || o.pivot?.visible===false || (o.toppled&&!fixtures.has(o)) ||
      ((o.broken || o.thrown) && !retained.has(o)));
  }
  // 远处人群重新布置时长椅也会重建。只替换这些实例，不重建城区。
  let street=null,benchesRef=null,stopRef=null,benchCount=0;
  function streetFurniture(benches,parts,stops,maxBenches,maxStops,ground){
    if(benchesRef===benches && benchCount===benches.length && stopRef===stops)return;
    benchesRef=benches;benchCount=benches.length;stopRef=stops;street=new Layer();
    function tag(o,type){
      o.family='life';o.type=type;
      o.wreckKey=type+':'+o.x.toFixed(3)+':'+o.z.toFixed(3);
      o.broken=CITYDAMAGE.destroyed(o.wreckKey);
    }
    for(let i=0;i<Math.min(benches.length,maxBenches);i++){
      const a=benches[i],yaw=a.yaw||0,c=Math.cos(yaw),s=Math.sin(yaw);
      tag(a,'bench');
      for(const p of parts){
        if(p.h<.023)continue;
        const y=(a.y??.15)+p.y;
        street.add(shape(a,a.x+c*p.x+s*p.z,a.z-s*p.x+c*p.z,p.w,p.d,
          y-p.h/2,y+p.h/2,yaw,false));
      }
    }
    for(let i=0;i<Math.min(stops.length,maxStops);i++){
      const p=stops[i],y=p.y||ground;
      tag(p,'busstop');
      street.add(shape(p,p.x,p.z,.124,.124,y,y+.173,0,true));
      street.add(shape(p,p.x,p.z,.084,.084,y+.173,y+2.55,0,true));
      street.add(shape(p,p.x,p.z,.62,.062,y+2.15,y+2.53,p.yaw,false));
    }
  }
  function room(plan){
    let r=rooms.get(plan);
    if(!r){r=new Layer();rooms.set(plan,r);}
    return r;
  }
  function local(floor){return G.inBuilding?activeRoom:old[floor];}
  function bindLegacy(){
    old=[new Layer(),new Layer()];
    for(let f=0;f<2;f++){
      for(const o of MAP[f].objs){
        if(o.kind==='tree'||o.kind==='lamp'){
          const tree=o.kind==='tree',s=tree ? .86+hash3((o.x|0)+3,(o.y|0)+9)*.30:1;
          const x=o.x+(o.w||1)/2,z=o.y+(o.h||1)/2;
          record(o,x,z,(tree?.302:.34)*s,0,0,(tree?.19:.221)*s,0,true);
          record(o,x,z,(tree?.219:.13)*s,0,(tree?.19:.221)*s,(tree?3.46:4.2)*s,0,true);
        }
        old[f].object(o);
      }
    }
  }
  function setRoom(plan){
    activePlan=plan;
    activeRoom=plan?room(plan):null;
  }
  function record(owner,x,z,w,d,low,high,yaw=0,disc=false){
    if(!owner || typeof owner!=='object' || passage.has(owner.kind) || high<=.008 || low>2.75 || !(w>0))return;
    if(disc)d=w;
    if(!(d>0))return;
    // 忽略薄贴纸、阴影和不构成轮廓的零碎装饰。
    if(!floorCover.has(owner.kind) && (high<.105 || (max(w,d)<.065 && high-low<.13)))return;
    let list=pieces.get(owner);
    if(!list)pieces.set(owner,list=[]);
    list.push({x,z,w,d,low,high,yaw,disc});
  }
  // 模型坐标的变换矩阵和几何半径。侧放的筒按实际水平投影处理。
  function capture(owner,m,rad=0){
    if(!owner || typeof owner!=='object')return;
    const e=m.elements, k=rad||.5;
    const hy=abs(e[1])*k+abs(e[5])*.5+abs(e[9])*k;
    if(e[13]-hy>2.75)return;
    const tilted=abs(e[1])+abs(e[9])>1e-5;
    if(tilted){
      // 斜梁、楼梯扶手按高度分段，斜梁下方仍允许钻行。
      const wx=(abs(e[0])+abs(e[8]))*k*2+abs(e[4]);
      const wz=(abs(e[2])+abs(e[10]))*k*2+abs(e[6]);
      const axis=abs(e[1])>abs(e[9])?0:8;
      const a=abs(e[axis+1])>abs(e[5])?axis:4;
      const n=rad?1:min(24,Math.ceil(min(abs(e[a+1]),Math.hypot(e[a],e[a+2]))/.12))||1;
      const cut=1-1/n,reach=hy-abs(e[a+1])*cut*.5;
      for(let i=0;i<n;i++){
        const t=(i+.5)/n-.5,y=e[13]+t*e[a+1];
        record(owner,e[12]+t*e[a],e[14]+t*e[a+2],wx-abs(e[a])*cut,wz-abs(e[a+2])*cut,y-reach,y+reach);
      }
      return;
    }
    const w=Math.hypot(e[0],e[2])*k*2, d=Math.hypot(e[8],e[10])*k*2;
    record(owner,e[12],e[14],w,d,e[13]-hy,e[13]+hy,Math.atan2(-e[2],e[0]),!!rad && abs(w-d)<.02);
  }
  function hinge(owner,pivot){
    const box=new THREE.Box3();
    for(const mesh of pivot.children){
      if(!mesh.isMesh)continue;
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      box.union(mesh.geometry.boundingBox);
    }
    if(box.isEmpty())return;
    const du=(box.min.x+box.max.x)/2,dv=(box.min.z+box.max.z)/2;
    let list=pieces.get(owner);
    if(!list)pieces.set(owner,list=[]);
    list.push({x:pivot.position.x+du,z:pivot.position.z+dv,w:box.max.x-box.min.x,
      d:box.max.z-box.min.z,low:pivot.position.y+box.min.y,high:pivot.position.y+box.max.y,
      pivot,du,dv,yaw:0,disc:false});
  }
  const contactParts=new WeakMap(),tools=[];
  // 机械臂工具头的位置每帧改变，不写入静态导航格。
  function trackingPart(owner,w,d,h){
    const b=shape(owner,0,0,w,d,0,h,0,false);
    tools.push(b);
    const list=contactParts.get(owner)||[];
    list.push(b);contactParts.set(owner,list);
    return (p,angle)=>{
      b.x=p.x;b.z=p.z;b.c=Math.cos(angle);b.s=Math.sin(angle);
      b.low=p.y-h*.5;b.high=p.y+h*.5;
    };
  }
  function cityPart(x,z,w,d,low,h,yaw=0,disc=false,owner=null){
    // 与可走的铺面、马路标线、雨棚及纯装饰分离。远景中不登记小五金。
    if((low>1.98 && !['site','curtain','terminal'].includes(owner?.family)) || low+h<.155 || h<.026 || min(w,d)<.022 || (h<.19 && min(w,d)>1.25) ||
      (h<.115 && max(w,d)<.15) || max(w,d)>55)return;
    owner=owner||CITYPARTS.current();
    const part=shape(owner,x,z,w,d,low,low+h,yaw,disc);
    if(owner){
      let list=contactParts.get(owner);
      if(!list)contactParts.set(owner,list=[]);
      list.push(part);
    }
    city.add(part);
  }
  // 街头摊位靠近后才实例化，室内附属物可独立于房间重建。按记录解绑，
  // 让同一街坊反复进入、房间切换和调试预览都不会遗留上一批碰撞。
  const outdoorFixtures=new Layer(), indoorFixtures=new WeakMap(), fixtures=new WeakMap();
  function releaseFixture(rec){
    const existing=fixtures.get(rec);
    if(!existing)return;
    for(const b of existing.shapes)existing.layer.release(b);
    fixtures.delete(rec);
  }
  function fixture(rec,parts,plan){
    releaseFixture(rec);
    if(passage.has(rec.type)||rec.type==='stairs'||rec.type==='doorButton'||rec.type==='elevatorButton')return;
    if(rec.indoor&&!plan)return;
    if(rec.indoor&&!indoorFixtures.has(plan))indoorFixtures.set(plan,new Layer());
    const layer=rec.indoor ? indoorFixtures.get(plan):outdoorFixtures;
    const shapes=[],partsLocal=[],c=Math.cos(rec.rot),s=Math.sin(rec.rot),base=rec.indoor?0:rec.baseY;
    for(const kit of parts){
      for(const p of pieces.get(kit)||[]){
        const b=shape(rec,rec.px/unit+c*p.x+s*p.z,rec.py/unit-s*p.x+c*p.z,
          p.w,p.d,p.low+base,p.high+base,p.yaw+rec.rot,p.disc);
        layer.add(b);shapes.push(b);partsLocal.push(p);
      }
    }
    if(shapes.length)fixtures.set(rec,{layer,shapes,partsLocal,base,moving:false});
  }
  // 仅在摊位、单车和路障发生动画时更新分桶。倒地后的姿态保持到恢复结束。
  const pivotWorld=new THREE.Matrix4();
  function syncFixture(rec,restOnFloor=false){
    const f=fixtures.get(rec),pivot=rec.pivot;
    if(!f || !pivot || !rec.group)return;
    const moving=pivot.rotation.x!==0 || pivot.rotation.y!==0 || pivot.rotation.z!==0 ||
      pivot.position.lengthSq()>0;
    if(!moving&&!f.moving)return;
    f.moving=moving;
    rec.group.updateMatrix();pivot.updateMatrix();
    const e=pivotWorld.multiplyMatrices(rec.group.matrix,pivot.matrix).elements;
    let floor=Infinity;
    for(let i=0;i<f.shapes.length;i++){
      const b=f.shapes[i],p=f.partsLocal[i];
      f.layer.release(b);
      const y=(p.low+p.high)/2;
      project(b,e,e[0]*p.x+e[4]*y+e[8]*p.z+e[12],
        e[1]*p.x+e[5]*y+e[9]*p.z+e[13]-(rec.indoor?rec.baseY:0),
        e[2]*p.x+e[6]*y+e[10]*p.z+e[14],p.w/2,(p.high-p.low)/2,p.d/2,Math.cos(p.yaw),Math.sin(p.yaw));
      b.disc=p.disc && abs(e[4])+abs(e[6])<.001;
      floor=min(floor,b.low);
    }
    const lift=moving && (restOnFloor || floor<f.base) ? f.base-floor:0;
    pivot.position.y+=lift;
    for(const b of f.shapes){
      const rx=abs(b.c)*b.hw+abs(b.s)*b.hd,rz=abs(b.s)*b.hw+abs(b.c)*b.hd;
      b.x0=b.x-rx;b.x1=b.x+rx;b.z0=b.z-rz;b.z1=b.z+rz;
      b.low+=lift;b.high+=lift;
      f.layer.add(b);
    }
  }
  function updateBox(list,i,x,z,w,d,yaw,low,high){
    const b=list[i]||(list[i]={});
    b.x=x;b.z=z;b.hw=w*.5;b.hd=d*.5;b.low=low;b.high=high;
    b.c=Math.cos(yaw);b.s=Math.sin(yaw);
    return b;
  }
  let marinaLeaves=[];
  let lobby=null;
  const gates=new Set(),landings=new Set();
  // 不篡改源地图的墙格。只有当前正在使用的门、破口、其门外一格可穿越。
  function threshold(plan,openings){
    lobby=plan?room(plan):null;
    gates.clear();landings.clear();
    for(const h of openings||[]){
      gates.add(key(h.x,h.z));
      landings.add(key(h.x+h.nx,h.z+h.nz));
    }
  }
  function door(rig){
    if(!rig?.group.visible){sliders.length=0;return;}
    const group=rig.group,yaw=group.rotation.y,s=Math.sin(yaw),c=Math.cos(yaw);
    let i=0;
    for(const sign of [-1,1]){
      const off=sign*(rig.W/2-.05);
      updateBox(sliders,i++,group.position.x+c*off,group.position.z-s*off,.10,.12,yaw,0,2.36);
    }
    const frame=i;
    if(rig.colliders){
      for(let k=0;k<rig.colliders.length;k++){
        const col=rig.colliders[k];
        if(!col||!col.visible||col.high-col.low<.04)continue;
        updateBox(sliders,i++,group.position.x+c*col.lx+s*col.lz,group.position.z-s*col.lx+c*col.lz,
          col.w,col.d,yaw+(col.dyaw||0),col.low,col.high);
      }
    }else{
      for(const leaf of [rig.left,rig.right]){
        if(!leaf?.visible)continue;
        const off=leaf.position.x;
        updateBox(sliders,i++,group.position.x+c*off+.035*s,group.position.z-s*off+.035*c,
          rig.W*.47,.055,yaw,.04,2.26);
      }
    }
    for(let j=0;j<i;j++)sliders[j].owner=j<frame?null:rig.leafOwner;
    sliders.length=i;
  }
  const CAR_SAFE_SPEED=2.2;
  function carUnderClearance(wid,scale=1,exploded=false){
    if(exploded)return .06;
    return clamp(wid*scale*.22,.28,.34);
  }
  function carBeltHeight(kind,wid,scale=1,exploded=false){
    const w=wid*scale;
    if(exploded)return max(.34,w*.38);
    if(kind==='bus')return 1.76*scale;
    if(kind==='z4')return w*.43;
    if(kind==='truck'||kind==='container'||kind==='fuelTruck'||kind==='concreteMixer'||kind==='waterTruck'||kind==='fireTruck')return w*.62;
    if(kind==='van'||kind==='ambulance')return w*.57;
    if(kind==='pickup')return w*.564;
    return w*.518;
  }
  function carCabinSpan(kind,len,wid,scale=1){
    const L=len*scale,W=wid*scale;
    if(kind==='bus')return {back:-.49*L,front:.49*L,topBack:-.48*L,topFront:.48*L,halfW:.48*W,cargo:false};
    if(kind==='z4')return {back:-.32*L,front:.14*L,topBack:-.22*L,topFront:.04*L,halfW:.40*W,cargo:false};
    if(kind==='truck'||kind==='container'||kind==='fuelTruck'||kind==='concreteMixer'||kind==='waterTruck'||kind==='fireTruck')
      return {back:.157*L,front:.458*L,topBack:.165*L,topFront:.421*L,halfW:.443*W,cargo:true,cargoBack:-.48*L,cargoFront:.14*L};
    if(kind==='pickup')return {back:-.086*L,front:.312*L,topBack:-.059*L,topFront:.184*L,halfW:.39*W,cargo:false};
    if(kind==='van'||kind==='ambulance')return {back:-.453*L,front:.355*L,topBack:-.434*L,topFront:.266*L,halfW:.422*W,cargo:false};
    return {back:-.34*L,front:.273*L,topBack:-.211*L,topFront:.145*L,halfW:.369*W,cargo:false};
  }
  function carSurfaceHeight(kind,len,wid,roof,scale=1,lx=0,lz=0,exploded=false){
    const L=len*scale,W=wid*scale;
    const rawRoof=(roof||(typeof A3!=='undefined'&&A3.carHeight?A3.carHeight(kind,wid):wid*.812))*scale;
    if(exploded)return max(.36,rawRoof*.63+.04);
    if(kind==='bus')return rawRoof;
    const belt=carBeltHeight(kind,wid,scale,false);
    const sp=carCabinSpan(kind,len,wid,scale);
    const ax=abs(lx);
    if(sp.cargo){
      if(lz<=sp.cargoFront && lz>=sp.cargoBack)return rawRoof;
      if(lz>sp.cargoFront && lz<=sp.front)return min(rawRoof,1.14*W);
      return belt;
    }
    const hoodY=lz>sp.front ? belt-max(0,(lz/L-.255)*.098)*W : belt;
    if(lz<=sp.back || lz>=sp.front)return hoodY;
    let tZ=1;
    if(lz<sp.topBack && sp.topBack>sp.back)tZ=(lz-sp.back)/(sp.topBack-sp.back);
    else if(lz>sp.topFront && sp.front>sp.topFront)tZ=(sp.front-lz)/(sp.front-sp.topFront);
    const edgeW=W*.475;
    const tX=ax<=sp.halfW?1:clamp((edgeW-ax)/max(.04,edgeW-sp.halfW),0,1);
    const k=clamp(tZ*tX,0,1);
    return belt+(rawRoof-belt)*k;
  }
  function carWheelSpec(wid,len,wheel,scale=1){
    if(wheel)return {axles:wheel.axles,R:wheel.R*scale,tire:wheel.tire*scale,track:wheel.track*scale,scale};
    const w=wid*scale,l=len*scale;
    return {axles:[-.308*l,.308*l],R:w*.171,tire:w*.125,track:w*.435,scale:1};
  }
  function car(car,mesh,yaw){
    if(!car.effect?.crashed && car.speed>CAR_SAFE_SPEED)return;
    if(abs(car.x-rat.x/unit)>36 || abs(car.z-rat.y/unit)>36)return;
    const sc=car.scale||1,W=mesh.wid*sc,L=mesh.len*sc,roof=(mesh.roof||1.32)*sc;
    const exploded=!!car.effect?.exploded;
    if(exploded){
      const b=updateBox(parked,carCount++,car.x,car.z,W,L,yaw,car.y+.05,car.y+max(.36,roof*.63));
      b.carRef=car;
      return;
    }
    const underY=carUnderClearance(mesh.wid,sc,false);
    const beltY=carBeltHeight(car.type,mesh.wid,sc,false);
    const c=Math.cos(yaw),s=Math.sin(yaw);
    // 车底留出花枝鼠/金丝熊可钻行的净空，卡皮巴拉（身高 0.448m）会被底盘挡住。
    const lowBody=updateBox(parked,carCount++,car.x,car.z,W,L,yaw,car.y+underY,car.y+min(roof,beltY));
    lowBody.carRef=car;
    if(car.type!=='bus' && roof>beltY+.05){
      const sp=carCabinSpan(car.type,mesh.len,mesh.wid,sc);
      if(sp.cargo){
        const cLen=sp.cargoFront-sp.cargoBack,cMid=(sp.cargoFront+sp.cargoBack)*.5;
        const cb=updateBox(parked,carCount++,car.x+s*cMid,car.z+c*cMid,W*.95,cLen,yaw,car.y+beltY,car.y+roof);
        cb.carRef=car;
        const fLen=sp.front-sp.back,fMid=(sp.front+sp.back)*.5;
        const fb=updateBox(parked,carCount++,car.x+s*fMid,car.z+c*fMid,W*.9,fLen,yaw,car.y+beltY,car.y+min(roof,1.14*W));
        fb.carRef=car;
      }else{
        const cLen=sp.front-sp.back,cMid=(sp.front+sp.back)*.5;
        const cb=updateBox(parked,carCount++,car.x+s*cMid,car.z+c*cMid,W*.86,cLen,yaw,car.y+beltY,car.y+roof);
        cb.carRef=car;
      }
    }
    // 单独登记车轮：静止/低速车辆的车轮实心阻挡，轴间车底仍可穿行。
    const ws=carWheelSpec(mesh.wid,mesh.len,mesh.wheel,sc);
    for(const a of ws.axles){
      const az=a*(ws.scale||1);
      for(const side of [-1,1]){
        const ax=side*ws.track;
        const wb=updateBox(parked,carCount++,car.x+c*ax+s*az,car.z-s*ax+c*az,ws.tire,ws.R*2,yaw,car.y,car.y+ws.R*2);
        wb.carRef=car;wb.wheel=true;
      }
    }
  }
  const wrecks=[],gear=[];
  let gearCount=0,gearList=null,cover=null;
  function beginItems(){
    gearCount=0;gearList=G.items;
    if(cover && (!rat.hidden||!gearList.includes(cover)||!Burrow.enteringBox(cover)&&Math.hypot(rat.x-cover.x,rat.y-cover.y)>.64*unit))cover=null;
  }
  function item(o,solids,base){
    if(!solids?.length)return;
    const x=o.x/unit,z=o.y/unit,y=G.inBuilding?0:o.floor===1?base-FLOOR1_Y:base;
    const yaw=o.ang==null?0:Math.PI/2-o.ang,c=Math.cos(yaw),s=Math.sin(yaw);
    for(const p of solids){
      const b=updateBox(gear,gearCount++,x+p.x*c+p.z*s,z-p.x*s+p.z*c,p.w,p.d,
        yaw+p.yaw,p.low+y,p.high+y);
      b.owner=o;b.disc=p.disc;
    }
  }
  // 主动钻箱是特例。身体完全离开后马上恢复箱子的碰撞。
  function inCover(){
    return !!(cover && rat.hidden>0 && cover.floor===G.floor && gearList===G.items &&
      Math.hypot(rat.x-cover.x,rat.y-cover.y)<.34*unit);
  }
  // 翻倒后按实例矩阵投影零件的三条轴。合并的外框仅用于粗筛、稳定落地和阻墙。
  const debris=new Map();
  function project(b,e,x,y,z,w,h,d,c,s){
    const ux=(e[0]*c-e[8]*s)*w,uz=(e[2]*c-e[10]*s)*w;
    const vx=e[4]*h,vz=e[6]*h;
    const wx=(e[0]*s+e[8]*c)*d,wz=(e[2]*s+e[10]*c)*d;
    const u=ux*ux+uz*uz,v=vx*vx+vz*vz,t=wx*wx+wz*wz;
    const r=1/Math.sqrt(max(1e-15,u,v,t));
    b.c=(u>=v&&u>=t ? ux : v>=t ? vx : wx)*r;
    b.s=-(u>=v&&u>=t ? uz : v>=t ? vz : wz)*r;
    b.hw=abs(ux*b.c-uz*b.s)+abs(vx*b.c-vz*b.s)+abs(wx*b.c-wz*b.s);
    b.hd=abs(ux*b.s+uz*b.c)+abs(vx*b.s+vz*b.c)+abs(wx*b.s+wz*b.c);
    const hy=abs(e[1]*c-e[9]*s)*w+abs(e[5])*h+abs(e[1]*s+e[9]*c)*d;
    b.x=x;b.z=z;b.low=y-hy;b.high=y+hy;
  }
  function stopAtWalls(it,b,rx,rz){
    // 地图在室内切换时临时替换，不能拿室内墙去推动街面的物件。
    if(G.inBuilding || b.low>=3 || !MAP[b.floor])return;
    let best=0,nx=0,nz=0;
    for(let j=Math.floor(b.z-rz);j<=Math.floor(b.z+rz);j++){
      for(let i=Math.floor(b.x-rx);i<=Math.floor(b.x+rx);i++){
        const ch=cell(i,j,b.floor);
        if(ch!=='#' && ch!=='V')continue;
        const dx=b.x-i-.5,dz=b.z-j-.5;
        const u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c;
        const {hw,hd}=atTile(i,j,b.floor);
        const a=rx+hw-abs(dx),d=rz+hd-abs(dz);
        const p=b.hw+hw*abs(b.c)+hd*abs(b.s)-abs(u);
        const q=b.hd+hd*abs(b.c)+hw*abs(b.s)-abs(v);
        const depth=min(a,d,p,q);
        if(depth<=best)continue;
        best=depth;
        if(depth===a){nx=dx<0?-1:1;nz=0;}
        else if(depth===d){nx=0;nz=dz<0?-1:1;}
        else if(depth===p){nx=u<0?-b.c:b.c;nz=u<0?b.s:-b.s;}
        else{nx=v<0?-b.s:b.s;nz=v<0?-b.c:b.c;}
      }
    }
    if(!best)return false;
    b.x=it.x+=nx*(best+skin);b.z=it.z+=nz*(best+skin);
    const speed=min(0,it.vx*nx+it.vz*nz)*1.22;
    it.vx-=speed*nx;it.vz-=speed*nz;
    return true;
  }
  function movable(it,m){
    const tpl=it.C0.tpl,e=m.elements,a=tpl.half;
    let b=debris.get(it);
    if(!b){
      const parts=[];
      for(const p of pieces.get(tpl.collider)||[]){
        const h=(p.high-p.low)/2;
        parts.push({x0:p.x-tpl.cx,y0:p.low+h-tpl.cy,z0:p.z-tpl.cz,
          w:p.w/2,h,d:p.d/2,cos:Math.cos(p.yaw),sin:Math.sin(p.yaw),round:p.disc});
      }
      b={parts,floor:it.baseY>=2.9?1:0};
      b.dynamicDebris=true;
      for(const p of parts)p.dynamicDebris=true;
      debris.set(it,b);
    }
    const y=it.y-it.baseY;
    project(b,e,it.x,y,it.z,a.x,a.y,a.z,1,0);
    const rx=abs(b.c)*b.hw+abs(b.s)*b.hd,rz=abs(b.c)*b.hd+abs(b.s)*b.hw;
    if(it.mode!=='sway' && !it.jolt)for(let pass=0;pass<3;pass++)if(!stopAtWalls(it,b,rx,rz))break;
    e[12]=b.x;e[14]=b.z;
    b.x0=b.x-rx;b.x1=b.x+rx;b.z0=b.z-rz;b.z1=b.z+rz;
    for(const p of b.parts){
      const u=p.x0,v=p.y0,w=p.z0;
      project(p,e,b.x+e[0]*u+e[4]*v+e[8]*w,y+e[1]*u+e[5]*v+e[9]*w,
        b.z+e[2]*u+e[6]*v+e[10]*w,p.w,p.h,p.d,p.cos,p.sin);
      p.disc=p.round && abs(e[4])+abs(e[6])<.01;
    }
  }
  // The same surfaces supply a local Jolt collision island. Retain table
  // tops and chair legs separately, and never put a wall over a passable gap.
  function physicalScene(x,z,r,base,register,movers){
    const scenery=[],f=G.floor,up=G.inBuilding || f ? base:0;
    const metro=typeof BAYRAIL!=='undefined'&&BAYRAIL.active();
    if(!metro && !rat.deck){
      for(let j=Math.floor(z-r);j<=Math.floor(z+r);j++)for(let i=Math.floor(x-r);i<=Math.floor(x+r);i++){
        const tile=cell(i,j,f);
        if((tile!=='#'&&tile!=='V'&&tile!=='X')||!solidTile(i,j,f))continue;
        const b=atTile(i,j,f);
        scenery.push([b.x,up+b.high*.5,b.z,b.hw*2,b.high,b.hd*2,0,0,tile==='#'?register(null,i,j):0]);
      }
      near(x-r,z-r,x+r,z+r,base-up-.5,base-up+3.6,f);
      const ranked=[];
      for(const b of candidates){
        if(b.dynamicDebris||b.owner?.jolt||b.kinetic)continue;
        const w=b.hw*2,d=b.hd*2,h=b.high-b.low,y=up+(b.high+b.low)*.5;
        if(!(w>.012 && d>.012 && h>.014) || y+h*.5<base+.018 || !Number.isFinite(w+d+y))continue;
        if(w*d>25 && h<.18)continue;
        const yaw=Math.atan2(b.s||0,b.c??1);
        // Include the contact patch around projected moving bodies, even
        // when an impact carries them beyond the player's camera.
        let score=distanceSq(b,x,z);
        for(const m of movers){
          score=Math.min(score,distanceSq(b,m[0],m[1]),distanceSq(b,m[2],m[3]));
          if(score<.01)break;
        }
        if(score>15.21)continue;
        ranked.push({score,values:[b.x,y,b.z,w,h,d,yaw,b.disc?1:0,b.owner?register(b.owner):0]});
      }
      if(ranked.length>378)ranked.sort((a,b)=>a.score-b.score);
      for(let i=0;i<ranked.length&&(i<378||ranked[i].score<1.5);i++)scenery.push(ranked[i].values);
    }
    return scenery;
  }
  function near(x0,z0,x1,z1,low,high,floor=G.floor){
    candidates.length=0;stamp++;
    if(window.TideDynamics && floor===G.floor)
      TideDynamics.colliders(candidates,x0,z0,x1,z1,low,high);
    local(floor)?.collect(x0,z0,x1,z1,low,high);
    if(!floor&&(!G.inBuilding||activePlan?.marina))for(const b of marinaLeaves){
      if(active(b.owner)&&b.high>low&&b.low<high&&b.x>=x0-1.22&&b.x<=x1+1.22&&
         b.z>=z0-1.22&&b.z<=z1+1.22)candidates.push(b);
    }
    if(!floor && !G.inBuilding?.level){
      for(const b of sliders)if(abs(b.x-x0)<x1-x0+1 && abs(b.z-z0)<z1-z0+1)candidates.push(b);
      if(!G.inBuilding && lobby)lobby.collect(x0,z0,x1,z1,low,high);
    }
    if(G.inBuilding){
      indoorFixtures.get(activePlan)?.collect(x0,z0,x1,z1,low,high);
      const g=activePlan?.lift;
      if(g && activePlan.aperture<1 && low<2.26 && high>0 &&
         x0<g.x+g.gap && x1>g.x-g.gap && z0<g.door+.022 && z1>g.door-.022){
        const {center,width}=LANDING3.panels(g,activePlan.aperture);
        for(let i=0;i<2;i++)candidates.push(updateBox(liftDoors,i,g.x+(2*i-1)*center,
          g.door,width,.044,0,0,2.26));
      }
    }
    if(gearList===G.items)for(let i=0;i<gearCount;i++){
      const b=gear[i];
      if(b.owner.broken || b.owner.floor!==floor || b.high<=low || b.low>=high ||
        b.x<x0-.46 || b.x>x1+.46 || b.z<z0-.46 || b.z>z1+.46)continue;
      if(cover===b.owner && rat.hidden>0)continue;
      candidates.push(b);
    }
    if(!G.inBuilding)for(const b of debris.values()){
      if(b.floor!==floor || b.high<=low || b.low>=high || b.x0>x1 || b.x1<x0 || b.z0>z1 || b.z1<z0)continue;
      if(!b.parts.length)candidates.push(b);
      else for(const p of b.parts)if(p.high>low && p.low<high)candidates.push(p);
    }
    let n=0;
    if(!G.inBuilding && !floor){
      city.collect(x0,z0,x1,z1,low,high);
      for(const b of tools){
        const r=b.hw+b.hd;
        if(b.high>low && b.low<high && b.x>=x0-r && b.x<=x1+r && b.z>=z0-r && b.z<=z1+r &&
          active(b.owner))candidates.push(b);
      }
      outdoorFixtures.collect(x0,z0,x1,z1,low,high);
      street?.collect(x0,z0,x1,z1,low,high);
      for(let i=0;i<carCount;i++){
        const b=parked[i];
        if(ignoreCar && b.carRef===ignoreCar)continue;
        if(b.high>low && b.low<high && b.x>=x0-b.hd && b.x<=x1+b.hd &&
           b.z>=z0-b.hd && b.z<=z1+b.hd)candidates.push(b);
      }
      if(!ignoreService)for(let i=0;i<serviceCount;i++){
        const b=serviceBoxes[i];
        const r=b.hw+b.hd;
        if(b.high>low && b.low<high && b.x>=x0-r && b.x<=x1+r &&
           b.z>=z0-r && b.z<=z1+r)candidates.push(b);
      }
      for(const c of G.cars||[]){
        if(ignoreCar && c===ignoreCar)continue;
        if(!c._storyCar && ((!c.crashed && (c.speed>10||c.park&&c.park.arrived==null)) || c.launched?.z>.29))continue;
        const x=c.x/unit,z=c.y/unit;
        if(x<x0-3||x>x1+3||z<z0-3||z>z1+3)continue;
        const y=terrain(x,z,0)+(c.launched?.z||0);
        const b=updateBox(wrecks,n++,x,z,c.h/unit,c.w/unit,carYaw(c),y+.055,y+A3.carHeight(c.kind,c.h/unit));
        b.owner=c._storyCar?{_carPose:true}:null;
        b.carRef=c;
        candidates.push(b);
      }
    }
    if(typeof CITYDAMAGE!=='undefined' && CITYDAMAGE.parkedWrecks && typeof WRECK3!=='undefined'){
      const list=CITYDAMAGE.parkedWrecks();
      if(list.length){
        const sc=WRECK3.layer();
        for(const w of list){
          if(w.towed || (w.tow && w.tow.lift>.35) || w.scope!==sc)continue;
          if(w.x<x0-3||w.x>x1+3||w.z<z0-3||w.z>z1+3)continue;
          const y=w.base??0,h=w.wid*(w.exploded?.58:.82);
          if(y+h<=low || y>=high)continue;
          const b=updateBox(wrecks,n++,w.x,w.z,w.wid,w.len,w.yaw,y+.05,y+h);
          b.owner=w;
          candidates.push(b);
        }
      }
    }
    // 全部动态独立 3D 道具模型（开局摊位/东广场查勘台/第二章/发布会/微场景/地标/奇遇）统一接入实心碰撞与冲撞破坏！
    if(typeof CITYPARTS!=='undefined' && CITYPARTS.dynamicSolids){
      const dlist=CITYPARTS.dynamicSolids();
      if(dlist.length){
        const sc=typeof WRECK3!=='undefined'&&WRECK3.layer?WRECK3.layer():'street';
        for(const o of dlist){
          if(!o || o.broken || !o.solid || !o.box || (o.scope||'street')!==sc)continue;
          if(o.group && (!o.group.visible || !o.group.parent))continue;
          const bb=o.box;
          if(bb.x1<x0 || bb.x0>x1 || bb.z1<z0 || bb.z0>z1)continue;
          if(bb.y1<=low || bb.y0>=high)continue;
          const b=updateBox(wrecks,n++,(bb.x0+bb.x1)*.5,(bb.z0+bb.z1)*.5,
            Math.max(.22,bb.x1-bb.x0),Math.max(.22,bb.z1-bb.z0),0,bb.y0,bb.y1);
          b.owner=o;
          candidates.push(b);
        }
      }
    }
  }
  function footing(x,z,f){
    if(!G.inBuilding&&rat.bayTunnel)return 0;
    const bin=local(f)?.covers.get(key(Math.floor(x),Math.floor(z)));
    let lift=G.inBuilding&&!G.inBuilding.riding ? activePlan?.surfaceY||0:0;
    if(G.inBuilding&&!G.inBuilding.riding&&activePlan?.airport){
      const u=x-activePlan.x0,v=z-activePlan.y0;
      lift+=TIDE_T1.tread(activePlan,u,v);
    }
    const g=G.inBuilding && activePlan?.lift;
    if(g && !CITYGAME.onStairs() && x>g.left && x<g.right && z>g.rear && z<g.front)
      lift=Math.max(lift,.020);
    const mat=G.inBuilding && !activePlan?.airport && activePlan?.exit;
    if(mat && !G.inBuilding.riding && abs(x-mat.x)<.625 && abs(z-mat.y)<.39)
      lift=max(lift,abs(x-mat.x)<.525 && abs(z-mat.y)<.30 ? .03:.028);
    if(bin)for(const b of bin){
      if(active(b.owner) && b.high>lift && !distanceSq(b,x,z))lift=b.high;
    }
    return lift;
  }
  function touches(o,x,y,z,r,up){
    // 屋檐、树冠和灯臂不能把远下方的整块地面都变成冲撞目标。
    const list=contactParts.get(o);
    if(list?.length)return list.some(b=>b.low<y+up && b.high>y-.08 && distanceSq(b,x,z)<=r*r);
    if(o.feet?.length)return o.feet.some(b=>Math.hypot(x-b.x,z-b.z)<=r+b.r);
    return true;
  }
  function nearOwners(x,y,z,r,up,f=G.floor){
    near(x-r,z-r,x+r,z+r,y,y+up,f);
    const out=new Set();
    for(const b of candidates)if(b.owner && active(b.owner) && distanceSq(b,x,z)<=r*r)out.add(b.owner);
    return out;
  }
  function terrain(x,z,f){
    const cover=footing(x,z,f);
    if(f||G.inBuilding||!window.CITYGAME)return cover;
    const ground=CITYGAME.groundYAt(x*unit,z*unit);
    return cover ? max(cover,ground):ground;
  }
  function cell(x,z,f){
    if(!G.inBuilding && (x<0||z<0))return (!f && typeof CITY3D!=='undefined' && CITY3D.fringe)?CITY3D.fringe.cell(x,z):'#';
    return MAP[f].grid[z]?.[x]??'#';
  }
  function solidTile(x,z,f){
    if(!f&&activePlan?.newBay&&activePlan.level===1&&x===612&&z>=239&&z<=242)return false;
    if(!f&&G.inBuilding&&activePlan?.marina&&TIDE_MARINA.aperture(x,z,activePlan.level))return false;
    if(!f&&G.inBuilding&&activePlan?.airport){
      const u=x-activePlan.x0,v=z-activePlan.y0;
      if((u===-1&&v>=19&&v<=21)||(v===-1&&u===26&&!activePlan.level))return false;
      if(activePlan.level&&v===TIDE_T1.ramp.toe-1&&TIDE_T1.rampGate(u+.5))return false;
      if(u===68&&activePlan.level&&v>=17&&v<=19)return !BAYRAIL.terminalOpen(v+.5);
      if((u===-1||u===68||v===-1||v===42)&&TIDE_AIRPORT.aperture(u+.5,v+.5,activePlan.level))return false;
    }
    if(!f && lobby && (gates.has(key(x,z)) || G.inBuilding && landings.has(key(x,z))))return false;
    const ch=cell(x,z,f);
    if(!BLOCK.has(ch))return false;
    // The T1 perimeter is made of oriented, removable panes. Square map
    // cells reserve it for traffic but must never form a second solid wall.
    if(!f&&!G.inBuilding&&ch==='#'){
      const b=window.CITY3D?.buildingAt(x,z);
      if(b?.airport||b?.marina)return false;
    }
    // 地面站引道的 V 用于阻止街上行人出生在轨道内。贴墙、梁下和镜头查真实构件。
    if(ch==='V' && !f && !G.inBuilding && window.CITY3D?.railBedAt?.(x,z))return false;
    const layer=local(f);
    const obj=layer?.cells.get(key(x,z));
    if(ch==='X' && obj)return false;
    if(ch==='#' && (obj===true||obj?.ranges))return false;
    return true;
  }
  function distanceSq(b,x,z){
    const dx=x-b.x,dz=z-b.z;
    if(b.disc){const d=max(0,Math.sqrt(dx*dx+dz*dz)-b.hw);return d*d;}
    const a=max(0,abs(dx*b.c-dz*b.s)-b.hw),v=max(0,abs(dx*b.s+dz*b.c)-b.hd);
    return a*a+v*v;
  }
  function contact(b,x,z,r){
    const dx=x-b.x,dz=z-b.z;
    let u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c,depth;
    if(b.disc){
      const d2=u*u+v*v;
      if(d2>=(r+b.hw)*(r+b.hw))return;
      const len=Math.sqrt(d2);
      depth=r+b.hw-len;
      if(len<1e-7){u=1;v=0;}else{u/=len;v/=len;}
    }else{
      const du=u-clamp(u,-b.hw,b.hw),dv=v-clamp(v,-b.hd,b.hd);
      const d2=du*du+dv*dv;
      if(d2>=r*r)return;
      if(d2>1e-14){
        const len=Math.sqrt(d2);
        depth=r-len;u=du/len;v=dv/len;
      }else if(b.hw-abs(u)<b.hd-abs(v)){
        depth=r+b.hw-abs(u);u=u<0?-1:1;v=0;
      }else{
        depth=r+b.hd-abs(v);u=0;v=v<0?-1:1;
      }
    }
    if(depth<=hit.depth)return;
    hit.x=u*b.c+v*b.s;hit.z=v*b.c-u*b.s;
    hit.depth=depth;hit.shape=b;
    if(b.tile){hit.tx=b.owner?.tx??Math.floor(b.x);hit.tz=b.owner?.tz??Math.floor(b.z);}
  }
  function probe(x,z,r,f,low,high,mantle=0){
    for(let j=Math.floor(z-r);j<=Math.floor(z+r);j++)for(let i=Math.floor(x-r);i<=Math.floor(x+r);i++){
      if(!solidTile(i,j,f))continue;
      // 薄墙天台的矮墙正好在地图边界，跳过墙顶后鼻尖可以先探出地图。
      if(mantle && activePlan?.program==='roof' && activePlan.meta.thinWalls &&
         (i<activePlan.x0 || i>activePlan.x1 || j<activePlan.y0 || j>activePlan.y1))continue;
      contact(atTile(i,j,f),x,z,r);
    }
    for(let i=0;i<candidates.length;i++){
      const b=candidates[i];
      const effLow=(mantle && (b.owner?.parapet || b.carRef || b.owner?._carPose || b.owner?.vehiclePose || b.owner?.parkedWreck)) ? low+mantle : low;
      if(b.low<high && b.high>effLow && !b.owner?.cameraOnly)contact(b,x,z,r);
    }
  }
  function serviceVehicle(x,z,y,wid,len,yaw,roof=2.3){
    if(abs(x-rat.x/unit)>36 || abs(z-rat.y/unit)>36)return;
    const b=updateBox(serviceBoxes,serviceCount++,x,z,wid,len,yaw,y+.18,y+roof);
    b.serviceRef=true;
  }
  function vehicleBlocked(px,py,r,height=1.8,selfCar=null){
    ignoreService=true;
    ignoreCar=selfCar;
    try{ return blocked(px,py,r,0,height); }
    finally{ ignoreService=false; ignoreCar=null; }
  }
  function blocked(px,py,r,f=G.floor,height=.34){
    const x=px/unit,z=py/unit,radius=max(.0001,r/unit),y=terrain(x,z,f);
    const mouse=HERO3.active.body;
    const low=y+(height<=.34 || height===mouse.height ? mouse.step:.098);
    near(x-radius,z-radius,x+radius,z+radius,low,y+height,f);
    hit.depth=0;probe(x,z,radius,f,low,y+height);
    return hit.depth>0;
  }
  function restrictedFootway(x,z,f){
    if(f||typeof newBayRoads==='undefined'||x<543||x>676||z<141||z>270)return false;
    if(G.inBuilding)return activePlan?.newBay&&!newBayRoads.customers(activePlan.level,x,z);
    return newBayRoads.ramp(x,z,.4);
  }
  function aiBlocked(x,z,f){
    if(restrictedFootway(x+.5,z+.5,f))return true;
    const id=key(x,z);
    return local(f)?.nav.has(id)||(!G.inBuilding&&!f&&
      (city.obstructed(id)||street?.obstructed(id)||window.CITY3D?.stationApproachAt(x,z)));
  }
  // 从门外布置首层时仍在街道碰撞层，只查指定房间的实物。
  function roomBlocked(plan,x,z,r){
    candidates.length=0;stamp++;
    room(plan).collect(x-r,z-r,x+r,z+r,.07,.34);
    return candidates.some(b=>!b.owner?.cameraOnly && distanceSq(b,x,z)<r*r);
  }
  function body(x,z,dx,dz,f,low,high,mouse=HERO3.active.body,mantle=0){
    // 鼻、颈、胸腹、后胯的重叠圆。尾巴是柔性附件，不能把角色钉在墙角。
    probe(x+dx*mouse.head,z+dz*mouse.head,mouse.snout,f,low,high,mantle);
    probe(x+dx*mouse.neck,z+dz*mouse.neck,mouse.shoulder,f,low,high,mantle);
    probe(x,z,mouse.waist,f,low,high,mantle);
    probe(x-dx*mouse.hip,z-dz*mouse.hip,mouse.rump,f,low,high,mantle);
  }
  // 只对实际在场的角色做接触。行人按双脚站距留出空间，躲藏和扑抓演出除外。
  const actors=[];
  function actorBodies(x,z,dx,dz,f){
    if(rat.hidden>0 || G.inPipe || G.inHole || rat.deck)return;
    const x0=x+min(dx,0)-1,x1=x+max(dx,0)+1,z0=z+min(dz,0)-1,z1=z+max(dz,0)+1;
    let n=0;
    for(const list of [G.npcs,G.owners,G.cats,G.pursuit?.units]){
      if(!list || (list===G.cats && rat.dashT>0 && G.pursuit))continue;
      if(list===G.pursuit?.units && G.pursuit.map!==MAP[f])continue;
      for(const o of list){
        if(o.altitude || (o.engaged && o.duty && (rat.inv>0 || rat.dashT>0)))continue;
        if(o.dead||o.launched||o.rail||o.deckY!=null||o.state==='sleep'||o.state==='downed'||
          o.state==='slip'||(o.floor||0)!==f)continue;
        const u=o.x/unit,v=o.y/unit;
        if(o.role==='tank'){
          if(u<x0-3.5||u>x1+3.5||v<z0-3.5||v>z1+3.5)continue;
          const base=terrain(u,v,f);
          const b=updateBox(actors,n++,u,v,3.3,4.9,Math.PI/2-(o.ang||0),base,base+2.25);
          b.disc=false;b.owner=o;
          candidates.push(b);
          continue;
        }
        if(u<x0||u>x1||v<z0||v>z1)continue;
        const cat=list===G.cats;
        // 只有正在追击的猫会拦路，巡逻、打滑和眩晕的猫都让玩家通过。
        if(cat && G.pursuit && (rat.inv>0 || !CITYCATS.chasing(o)))continue;
        const r=cat?.116:clamp(.19*(o.look?.scale||1),.14,.215);
        const base=terrain(u,v,f);
        const b=updateBox(actors,n++,u,v,2*r,2*r,0,base,base+(cat?.38:o.role==='dog'?.66:1.64));
        b.disc=true;b.owner=o;
        candidates.push(b);
      }
    }
  }
  // 暂停时只探测候选轮廓。即使换角失败也不移动角色、不挤开路人或门扇。
  function canFit(mouse){
    if(G.inPipe || G.inHole || G.inBuilding?.riding || rat.stairway || inCover())return false;
    const a=rat.ang||0;
    if(typeof BAYRAIL!=='undefined' && BAYRAIL.active()){
      const frame=BAYRAIL.contactFrame();
      if(!frame)return false;
      const {space,u,v,c,s}=frame;
      const bearing=Math.atan2(s,c);
      return space.fits(u,v,a-bearing,mouse) &&
        (visibleYaw==null || space.fits(u,v,visibleYaw-bearing,mouse));
    }
    // CITYDECK 在道路两边各留了 .56 格护栏净距，足够放下三只角色。
    if(rat.deck)return mouse.reach<=CITYDECK.margin;
    const x=rat.x/unit,z=rat.y/unit,f=G.inBuilding?0:G.floor;
    const y=terrain(x,z,f),low=y+mouse.step,high=y+mouse.height,r=mouse.reach+.015;
    near(x-r,z-r,x+r,z+r,low,high,f);
    actorBodies(x,z,0,0,f);
    hit.depth=0;
    body(x,z,Math.cos(a),Math.sin(a),f,low,high,mouse);
    if(visibleYaw!=null)body(x,z,Math.cos(visibleYaw),Math.sin(visibleYaw),f,low,high,mouse);
    return hit.depth===0;
  }
  function resolve(o,r,fromX=o.x,fromZ=o.y,entering=null){
    const player=o===rat,mouse=HERO3.active.body;
    const f=G.inBuilding?0:(player?G.floor:(o.floor===1?1:0));
    const dx=(o.x-fromX)/unit,dz=(o.y-fromZ)/unit;
    let x=fromX/unit,z=fromZ/unit;
    if(player&&!f&&!G.inBuilding&&!o.deck&&!G.inPipe&&!BAYRAIL.active()&&
       newBayRoads.move(o,x,z,dx,dz))return;
    if(!player&&restrictedFootway(x+dx,z+dz,f)&&!restrictedFootway(x,z,f)){
      o.x=fromX;o.y=fromZ;o.vx=o.vy=0;
      if(o.path)o.path.length=0;
      return;
    }
    const scale=player?1:clamp(o.look?.scale||1,.7,1.25);
    const cat=!player && (o.role==='dog' || o.def?.eye!=null || o.stray!=null);
    const catSize=o.role==='dog'?1.46:(o.id||o.idx)==='fat'?1.14:(o.id||o.idx)==='kitten'?.82:1;
    const radius=player ? mouse.waist : cat ? .153*catSize : Math.max(.256,r/unit)*scale;
    const height=player ? mouse.height : cat ? .441*catSize : 1.69*scale;
    const trackVelocity=player ? Math.hypot(o.vx,o.vy)>18 :
      cat && !o.slideT && !o.stun && Math.hypot(o.vx,o.vy)>14;
    const a=trackVelocity?Math.atan2(o.vy,o.vx):(o.ang||0);
    const ux=Math.cos(a),uz=Math.sin(a);
    const vis=player && visibleYaw!=null && Math.cos(a-visibleYaw)<.99;
    const vx=vis?Math.cos(visibleYaw):0,vz=vis?Math.sin(visibleYaw):0;
    // 最大步长小于最小圆半径。每一步只沿法向退出，保留切向位移。
    const steps=max(1,Math.ceil(Math.hypot(dx,dz)/(player ? min(.078,mouse.snout*.87):radius*.62)));
    const pad=max(.56,player?mouse.reach+.13:radius+.22);
    const maxY=player?max(12,(o.siteY||0)+(o.jumpY||0)+2):12;
    near(x+min(dx,0)-pad,z+min(dz,0)-pad,x+max(dx,0)+pad,z+max(dz,0)+pad,-1,maxY,f);
    if(player)actorBodies(x,z,dx,dz,f);
    else if(!f && !G.inBuilding && G.pursuit?.units?.length && o.role!=='tank'){
      let tn=0;
      for(const u of G.pursuit.units){
        if(u.role!=='tank' || u.dead)continue;
        const ux=u.x/unit,uz=u.y/unit;
        if(abs(ux-x)>5 || abs(uz-z)>5)continue;
        const base=terrain(ux,uz,0);
        const b=updateBox(actors,tn++,ux,uz,3.3,4.9,Math.PI/2-(u.ang||0),base,base+2.25);
        b.disc=false;b.owner=u;
        candidates.push(b);
      }
    }
    if(entering)for(let i=candidates.length-1;i>=0;i--){
      if(candidates[i].owner===entering)candidates.splice(i,1);
    }
    // 坐下和起身时只有本人能进入自己的座椅，其他人和玩家仍碰撞。
    const seat=o.post?.seat;
    if(seat && G.inBuilding){
      for(let i=candidates.length-1;i>=0;i--){
        const owner=candidates[i].owner;
        if(owner&&owner.seed===seat.seed&&(owner.kind==='chair'||seat.marina&&(owner.marinaService==='wait'||owner.kind==='diningtable')))candidates.splice(i,1);
      }
    }
    for(let i=0;i<steps;i++){
      const prevX=x,prevZ=z;
      x+=dx/steps;z+=dz/steps;
      const base=(player ? o.siteY : null)??terrain(x,z,f);
      const y=base+(player?(o.jumpY||0):0),low=y+(player?mouse.step:.098),high=y+height;
      const mantle=(player && (o.jumpY||0)>.14) ? .14 : 0;
      for(let pass=0;pass<8;pass++){
        hit.depth=0;
        if(player){
          body(x,z,ux,uz,f,low,high,mouse,mantle);
          if(vis)body(x,z,vx,vz,f,low,high,mouse,mantle);
        }else if(cat){
          probe(x+ux*.27*catSize,z+uz*.27*catSize,radius*.88,f,low,high);
          probe(x+ux*.13*catSize,z+uz*.13*catSize,radius,f,low,high);
          probe(x,z,radius,f,low,high);
          probe(x-ux*.16*catSize,z-uz*.16*catSize,radius,f,low,high);
        }else probe(x,z,radius,f,low,high);
        if(!hit.depth)break;
        if(pass===7){x=prevX;z=prevZ;break;}
        x+=hit.x*(hit.depth+skin);z+=hit.z*(hit.depth+skin);
      }
    }
    if(!f&&!G.inBuilding&&!o.deck&&RoadDamage.count){
      const b=CITY3D.bridgeAt(x,z);
      if(b&&RoadDamage.gap(x,z,b.height(b.along(x,z)))){x=fromX/unit;z=fromZ/unit;}
    }
    o.x=x*unit;o.y=z*unit;
  }
  function move(o,dx,dz,r,entering){
    const x=o.x,z=o.y;o.x+=dx;o.y+=dz;resolve(o,r,x,z,entering);
  }

  // 把交互动作叠加的探身、起跳、转头限制在当前可用空间里。
  // 只修正模型根节点，不把演出时的偏移写回游戏坐标。
  function fitPose(root){
    if(!old[0] || G.inPipe || G.inHole || G.inBuilding?.riding || rat.stairway || rat.deck ||
       inCover() || (typeof BAYRAIL!=='undefined' && BAYRAIL.active()) ||
       (typeof TideSewer!=='undefined' && TideSewer.active()))return;
    const mouse=HERO3.active.body;
    const p=root.position,ox=rat.x/unit,oz=rat.y/unit;
    const dx=p.x-ox,dz=p.z-oz,len=Math.hypot(dx,dz);
    if(len>1.25)return;
    const pitch=root.rotation.x;
    if(len<1e-5 && abs(pitch)<=.07)return;
    const f=G.floor,base=G.inBuilding?CITYGAME.floorBaseY():f===1?FLOOR1_Y:0;
    const lift=terrain(ox,oz,f);
    p.y=max(p.y,base+lift+max(0,abs(pitch)-.07)*mouse.reach*.46);
    const y=p.y-base,low=y+mouse.step,high=y+mouse.height;
    near(min(ox,p.x)-.53,min(oz,p.z)-.53,max(ox,p.x)+.53,max(oz,p.z)+.53,low,high,f);
    const a=root.rotation.y,ux=Math.sin(a),uz=Math.cos(a),n=max(1,Math.ceil(len/min(.075,mouse.snout*.87)));
    let x=ox,z=oz;
    for(let i=0;i<n;i++){
      const px=x,pz=z;
      x+=dx/n;z+=dz/n;
      for(let j=0;j<5;j++){
        hit.depth=0;body(x,z,ux,uz,f,low,high);
        if(!hit.depth)break;
        if(hit.depth>.18 || j===4){x=px;z=pz;break;}
        x+=hit.x*(hit.depth+skin);z+=hit.z*(hit.depth+skin);
      }
    }
    p.x=x;p.z=z;
  }

  // 只沿角色正在走的那一层取高。高架跨越地面道路时不允许两层互吸。
  function streetSupport(x,z,deck){
    if(G.inBuilding)return CITYGAME.floorBaseY()+terrain(x,z,0);
    if(!deck&&typeof TIDE_FERRY!=='undefined'){
      const y=TIDE_FERRY.supportAt(x,z);
      if(y!=null)return y;
    }
    if(!deck)return terrain(x,z,0);
    if(deck.roof)return deck.y;
    const top=window.CR3?.deckYAt?.(deck.h,x,z);
    if(top!=null)return top;
    if(deck.y<=CITYDECK.bankLimit)return terrain(x,z,0);
    return deck.y;
  }
  // 从脚掌网格取最低点、趾尖、足跟及两侧的支撑点。缓存局部空间的顶点，
  // 动画、角色切换、缩放与转向后再投影到世界，抬起的爪子不被拉回地面。
  const solesCache=new WeakMap(),sample=new THREE.Vector3();
  function solePoints(mesh){
    let points=solesCache.get(mesh);
    if(points)return points;
    const vertices=mesh.geometry.attributes.position.array,ids=new Set();
    for(let j=-1;j<8;j++){
      const u=j<0?0:Math.cos(j*Math.PI/4),v=j<0?0:Math.sin(j*Math.PI/4);
      let low=Infinity,index=0;
      for(let i=0;i<vertices.length;i+=3){
        const d=vertices[i+1]-u*vertices[i]-v*vertices[i+2];
        if(d<low){low=d;index=i;}
      }
      ids.add(index);
    }
    points=Array.from(ids,i=>new THREE.Vector3().fromArray(vertices,i));
    solesCache.set(mesh,points);
    return points;
  }
  // 同一套约束处理侧身、抬头、俯冲和站立。先按世界 Y 剔除足够高的顶点，
  // 对台阶旁的趾尖、腹部与吻部再用其实际 XZ 查高。翻身时不能只取局部底面。
  // Per-call 4mm height cache on gently cambered roads (disabled on soles and
  // ramps/curbs where edge-low>=1.2cm so steep ramp clearance stays exact).
  const liftHeightCache=new Map();
  function cachedSupport(x,z,deck){
    const key=(Math.round(x*250)+524288)*1048576+(Math.round(z*250)+524288);
    let h=liftHeightCache.get(key);
    if(h===undefined){h=streetSupport(x,z,deck);liftHeightCache.set(key,h);}
    return h;
  }
  function requiredLift(mesh,center,deck,ceiling,pad,minimum,flat,useCache){
    mesh.updateWorldMatrix(true,false);
    const e=mesh.matrixWorld.elements,g=mesh.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    const box=g.boundingBox;
    if(box){
      const cx=(box.min.x+box.max.x)*.5,cy=(box.min.y+box.max.y)*.5,cz=(box.min.z+box.max.z)*.5;
      const hx=(box.max.x-box.min.x)*.5,hy=(box.max.y-box.min.y)*.5,hz=(box.max.z-box.min.z)*.5;
      const minY=e[1]*cx+e[5]*cy+e[9]*cz+e[13]-(abs(e[1])*hx+abs(e[5])*hy+abs(e[9])*hz);
      if(minY+minimum>=ceiling+pad)return minimum;
    }
    const a=g.attributes.position.array;
    let lift=minimum;
    if(flat){
      const limit=center+pad;
      for(let i=0;i<a.length;i+=3){
        const y=e[1]*a[i]+e[5]*a[i+1]+e[9]*a[i+2]+e[13];
        if(y+lift<limit)lift=limit-y;
      }
      return lift;
    }
    for(let i=0;i<a.length;i+=3){
      const u=a[i],v=a[i+1],w=a[i+2];
      const y=e[1]*u+e[5]*v+e[9]*w+e[13];
      if(y+lift>=ceiling+pad)continue;
      const x=e[0]*u+e[4]*v+e[8]*w+e[12];
      const z=e[2]*u+e[6]*v+e[10]*w+e[14];
      const h=useCache?cachedSupport(x,z,deck):streetSupport(x,z,deck);
      if(abs(h-center)<=.4)lift=max(lift,h+pad-y);
    }
    return lift;
  }
  const footRest=new Float64Array(4),correction=new Float64Array(4);
  const footInverse=new THREE.Matrix4();
  const supportFeet=Array.from({length:4},()=>new THREE.Vector3());
  function aboveYard(){
    return rat.siteY!=null&&(typeof SITE3==='undefined'||SITE3.elevated());
  }
  function fitStreet(root,feet){
    const floating=typeof TIDE_FERRY!=='undefined'&&TIDE_FERRY.riding();
    if(!old[0] || !feet || (G.inBuilding&&(!activePlan?.airport||G.inBuilding.riding||CITYGAME.onStairs())) ||
       G.floor || G.inPipe || G.inHole || G.pipe ||
       G.fall || rat.stairway || rat.jetLift || aboveYard() || rat.hidden>0 || inCover() ||
       (floating&&TIDE_CAPSIZE.active()) || (typeof BAYRAIL!=='undefined'&&BAYRAIL.active()) ||
       (typeof TideSewer!=='undefined'&&TideSewer.active()))return;
    const p=root.position,deck=rat.deck,body=HERO3.active.body;
    const {soles,anchors,shell}=feet;
    if(!deck&&!G.inBuilding&&!floating)window.CR3?.beginLocalHeight?.(p.x,p.z,1.35);
    const center=streetSupport(p.x,p.z,deck);
    if(abs(center-p.y)>.4)return;
    root.updateMatrix();
    const m=root.matrix.elements,yaw=Math.atan2(m[8],m[10]),sx=Math.sin(yaw),cz=Math.cos(yaw);
    let low=center,high=center;
    // 足底接触面高度由整只脚最高的实铺点决定，而非角色中心所在的一米格。
    for(let i=0;i<4;i++){
      const mesh=soles[i],points=solePoints(mesh);
      mesh.updateWorldMatrix(true,false);
      let y=-Infinity,u=0,v=0;
      footRest[i]=Infinity;
      for(const q of points){
        sample.copy(q).applyMatrix4(mesh.matrixWorld);
        footRest[i]=min(footRest[i],sample.y-p.y);
        const x=sample.x-p.x,z=sample.z-p.z;
        u+=x*cz-z*sx;v+=x*sx+z*cz;
        const h=streetSupport(sample.x,sample.z,deck);
        if(abs(h-center)>.4)continue;
        low=min(low,h);high=max(high,h);y=max(y,h);
      }
      supportFeet[i].set(u/points.length,Number.isFinite(y)?y:center,v/points.length);
    }
    const front=body.front*.92,back=body.back*.86;
    const nose=streetSupport(p.x+front*sx,p.z+front*cz,deck);
    const rump=streetSupport(p.x-back*sx,p.z-back*cz,deck);
    const side=body.waist*.84;
    const left=streetSupport(p.x-side*cz,p.z+side*sx,deck);
    const right=streetSupport(p.x+side*cz,p.z-side*sx,deck);
    let edge=max(nose,rump,left,right,high);
    // 跑动时头、臀可能越出静态轮廓。额外探查外圈，只用于决定是否精查，
    // 不用外圈高度直接抬高身体，避免还没靠近台阶就悬空。
    const pose=anchors[0].parent;
    const action=abs(pose.rotation.x)>.10||abs(pose.rotation.z)>.10||
      abs(root.rotation.z)>.10||abs(root.rotation.x)>.10;
    const extra=action?.115:.067;
    for(let i=-1;i<=1;i++){
      const u=i*(body.waist+extra);
      for(let j=-1;j<=1;j++){
        if(!i&&!j)continue;
        const v=j<0?-body.back-extra:j>0?body.front+extra:0;
        const h=streetSupport(p.x+u*cz+v*sx,p.z-u*sx+v*cz,deck);
        if(abs(h-center)<=.4)edge=max(edge,h);
      }
    }
    const radius=body.reach+extra;
    if(G.inBuilding)edge=max(edge,CITYGAME.floorBaseY()+
      TIDE_T1.peak(activePlan,p.x-activePlan.x0,p.z-activePlan.y0,radius));
    else if(floating)edge=max(edge,TIDE_FERRY.ceiling(p.x,p.z,radius));
    else{
      edge=max(edge,window.CR3?.walkCeiling?.(p.x,p.z,radius,deck)??-Infinity);
      if(!deck){
        if(typeof SITE3!=='undefined')edge=max(edge,SITE3.pavingPeak(p.x,p.z,radius));
        if(typeof TIDE_ISLES!=='undefined')edge=max(edge,TIDE_ISLES.peak(p.x,p.z,radius));
      }
    }
    const flat=high-low<.0005&&edge<center+.0005&&low>center-.0005;
    if(flat&&!action&&min(...footRest)+p.y>=center+.001)return;
    if(!flat){
      const [fl,fr,bl,br]=supportFeet;
      const along=max(.14*body.scale,fl.z+fr.z-bl.z-br.z);
      const across=max(.1*body.scale,fr.x+br.x-fl.x-bl.x);
      let rise=(fl.y+fr.y-bl.y-br.y)/along;
      if(nose>center+body.step*.7 && nose-center<.4)rise=max(rise,(nose-center-body.step*.7)/front);
      if(rump>center+body.step*.45 && rump-center<.4)rise=min(rise,-(rump-center-body.step*.45)/back);
      const pitch=-Math.atan(clamp(rise,-.56,.56));
      let cross=(fr.y+br.y-fl.y-bl.y)/across;
      if(left>center+body.step*.45 && left-center<.4)cross=min(cross,-(left-center-body.step*.45)/side);
      if(right>center+body.step*.45 && right-center<.4)cross=max(cross,(right-center-body.step*.45)/side);
      const roll=Math.atan(clamp(cross,-.36,.36));
      root.rotateX(pitch);root.rotateZ(roll);
    }
    // 旋转会移动脚掌在坡道上的投影。再取一次高度，只补实际不足的间隙。
    const useCache=!flat && (edge-low)<.012;
    if(useCache)liftHeightCache.clear();
    const planted=!action&&abs(p.y-center)<.004;
    let lift=planted?-body.step*.28:0;
    const ceiling=max(high,edge)+.006;
    for(let i=0;i<4;i++){
      correction[i]=requiredLift(soles[i],center,deck,ceiling,.0015,-.055,flat,useCache);
      lift=max(lift,correction[i]);
    }
    for(const part of shell){
      const clearance=max(.003,(part.userData.furLength||0)*1.08);
      lift=requiredLift(part,center,deck,ceiling,clearance,lift,flat,useCache);
    }
    p.y+=lift;
    if(!planted)return;
    // 肩和髋可在毛皮内小幅滑动。沿世界竖直方向伸腿，让低侧的着地爪也能
    // 落在真实踏面上。保留奔跑、进食等动作中原本抬起的脚掌。
    footInverse.copy(anchors[0].parent.matrixWorld).invert();
    const e=footInverse.elements;
    for(let i=0;i<4;i++){
      if(footRest[i]>.018||!Number.isFinite(correction[i]))continue;
      const reach=clamp(lift-correction[i]-max(0,footRest[i]-.0015),0,body.step*.44);
      anchors[i].position.addScaledVector(sample.set(e[4],e[5],e[6]),-reach);
    }
  }

  // 射线和旋转包围盒的三轴区间相交。镜头留出近平面厚度，支持跨越矮物。
  function ray(b,x,y,z,dx,dy,dz,pad){
    let lo=0,hi=1;
    if(b.disc){
      const u=x-b.x,v=z-b.z,r=b.hw+pad;
      const a=dx*dx+dz*dz,beta=u*dx+v*dz,c=u*u+v*v-r*r;
      if(a<1e-10){if(c>0)return Infinity;}
      else{
        const d=beta*beta-a*c;
        if(d<0)return Infinity;
        lo=max(lo,(-beta-Math.sqrt(d))/a);hi=min(hi,(-beta+Math.sqrt(d))/a);
        if(lo>hi)return Infinity;
      }
    }
    for(let i=b.disc?2:0;i<3;i++){
      const v=i===0?(x-b.x)*b.c-(z-b.z)*b.s:i===1?(x-b.x)*b.s+(z-b.z)*b.c:y;
      const dv=i===0?dx*b.c-dz*b.s:i===1?dx*b.s+dz*b.c:dy;
      const a=(i===0?-b.hw:i===1?-b.hd:b.low)-pad;
      const e=(i===0?b.hw:i===1?b.hd:b.high)+pad;
      if(abs(dv)<1e-8){if(v<a||v>e)return Infinity;continue;}
      let t0=(a-v)/dv,t1=(e-v)/dv;
      if(t0>t1){const t=t0;t0=t1;t1=t;}
      lo=max(lo,t0);hi=min(hi,t1);
      if(lo>hi)return Infinity;
    }
    return hi>0?lo:Infinity;
  }
  // 车站和车厢以沿线里程为局部 X，本地 Z 是线路法向；与桥下街面互不干扰。
  // 共用地面接触算法，不在世界分桶中反复挪动列车几何。
  function localSpace(){
    const list=[],p={x:0,z:0},slice={c:1,s:0};
    function box(x,z,w,d,low,high,disc=false,owner=CITYPARTS.current()){
      list.push(shape(owner,x,z,w,d,low,high,0,disc));
    }
    // 沿局部 X 的实心构件。两端标高以各自脚下的站台为基准，h 是竖直厚度。
    // 在中心记录上下沿，查询时再按坡度换算，避免把斜梁的外包框整块封死。
    function span(x0,x1,z,d,y0,y1,h,walkFrom){
      const y=(y0+y1)*.5;
      const b=shape(CITYPARTS.current(),(x0+x1)*.5,z,x1-x0,d,y-h*.5,y+h*.5,0,false);
      b.grade=(y1-y0)/(x1-x0);
      b.walkFrom=walkFrom;
      list.push(b);
    }
    function probeLocal(x,z,r,y0,y1,footX){
      for(const b of list){
        if(x<b.x0-r || x>b.x1+r || z<b.z0-r || z>b.z1+r || b.owner?.broken)continue;
        // 从梯脚正面走上踏步时，鼻尖先于脚跨过边沿。侧梁、尾巴和镜头仍按实体检测。
        if(b.walkFrom!==undefined && (b.walkFrom<0?footX<=b.walkFrom:footX>=b.walkFrom))continue;
        if(!b.grade){
          if(b.low<y1 && b.high>y0)contact(b,x,z,r);
          continue;
        }
        // 仅取穿过当前身体高度区间的那段梁，沿斜梁下缘也能贴边滑行。
        const a=b.x+(y0-b.high)/b.grade,e=b.x+(y1-b.low)/b.grade;
        const left=max(b.x0,min(a,e)),right=min(b.x1,max(a,e));
        if(left>=right)continue;
        slice.x=(left+right)*.5;slice.hw=(right-left)*.5;slice.z=b.z;slice.hd=b.hd;
        contact(slice,x,z,r);
      }
    }
    function fits(x,z,angle,mouse=HERO3.active.body){
      const a=Math.cos(angle),s=Math.sin(angle);
      hit.depth=0;
      probeLocal(x+mouse.head*a,z+mouse.head*s,mouse.snout,mouse.step,mouse.height,x);
      probeLocal(x+mouse.neck*a,z+mouse.neck*s,mouse.shoulder,mouse.step,mouse.height,x);
      probeLocal(x,z,mouse.waist,mouse.step,mouse.height,x);
      probeLocal(x-mouse.hip*a,z-mouse.hip*s,mouse.rump,mouse.step,mouse.height,x);
      return hit.depth===0;
    }
    function clip(x,z,angle){
      for(let i=0;i<6;i++){
        if(fits(x,z,angle))break;
        x+=hit.x*(hit.depth+skin);z+=hit.z*(hit.depth+skin);
      }
      p.x=x;p.z=z;return p;
    }
    function bendLocal(x,z,r,h){
      hit.depth=0;probeLocal(x,z,r,h-r,h+r);
      p.x=x+hit.x*hit.depth;p.z=z+hit.z*hit.depth;
      return p;
    }
    function blocked(x,z,r,h){
      hit.depth=0;probeLocal(x,z,r,.094,h);
      return hit.depth>0;
    }
    function limit(x,z,dx,dz,vertical,origin=.185,pad=.061){
      let fraction=1;
      const x0=x+min(dx,0)-pad,x1=x+max(dx,0)+pad,z0=z+min(dz,0)-pad,z1=z+max(dz,0)+pad;
      for(const b of list){
        if(x1<b.x0 || x0>b.x1 || z1<b.z0 || z0>b.z1 || b.owner?.broken)continue;
        // 将射线投到与梁同坡的坐标系里，水平构件的投影保持不变。
        const grade=b.grade||0;
        const t=ray(b,x,origin-grade*(x-b.x),z,dx,vertical-origin-grade*dx,dz,pad);
        if(t>0 && t<fraction)fraction=t;
      }
      return fraction;
    }
    return {box,span,clip,fits,bend:bendLocal,blocked,limit};
  }
  // 鼠能钻过的桌面、椅面和矮架下沿。相机必须在净空以内跟随。
  // 跳到车顶/桌面之上时，下方物体不再算头顶净空。
  function clearance(x,z){
    if(!old[0] || rat.deck || rat.stairway || G.inBuilding?.riding ||
        (typeof BAYRAIL!=='undefined' && BAYRAIL.active()))return Infinity;
    const base=terrain(x,z,G.floor),curY=base+(rat.jumpY||0);
    const mouse=HERO3.active.body,r=mouse.waist+.036;
    const minCeil=curY+mouse.height-.03;
    near(x-r,z-r,x+r,z+r,minCeil,curY+1.08);
    let top=Infinity;
    for(const b of candidates){
      if(b.low<minCeil || max(b.hw,b.hd)<.118 || distanceSq(b,x,z)>r*r)continue;
      top=min(top,b.low-base);
    }
    return top;
  }
  // 井内镜头也要避开两侧的楼板。这里用绝对高度，登梯时脚下高度在不断变化。
  function slabFraction(boxes,from,to,pad){
    if(!boxes?.length)return 1;
    let first=1;
    const low=min(from.y,to.y)-pad,high=max(from.y,to.y)+pad;
    for(const b of boxes){
      if(b.low>high || b.high<low)continue;
      const d=ray(b,from.x,from.y,from.z,to.x-from.x,to.y-from.y,to.z-from.z,pad);
      if(d>0 && d<first)first=d;
    }
    return first;
  }
  function cameraFraction(from,to,base,pad){
    if(rat.bayTunnel&&!G.inBuilding){
      for(let i=1;i<=24;i++){
        const t=i/24,x=from.x+(to.x-from.x)*t,z=from.z+(to.z-from.z)*t;
        const p=newBayRoads.project(x,z);
        if(!p||p.d>2.54||!p.ramp&&from.y+(to.y-from.y)*t>p.y+3.08)return (i-1)/24;
      }
      return 1;
    }
    if(activePlan?.airport&&G.inBuilding)base=CITYGAME.floorBaseY();
    if(rat.deck || (typeof BAYRAIL!=='undefined' && BAYRAIL.active()))return 1;
    let earliest=1;
    if(G.inBuilding){
      earliest=slabFraction(activePlan?.slabs,from,to,pad);
      if(G.inBuilding.riding)
        return min(earliest,slabFraction(CITYGAME.stairPlan()?.slabs,from,to,pad));
    }else if(typeof W3!=='undefined' && max(from.y,to.y)+pad+.036>=W3.wallHeight){
      earliest=slabFraction(W3.slabs,from,to,pad+.036);
    }
    if(rat.stairway||G.inPipe&&G.pipe.height>1.75)return earliest;
    const x=from.x,y=from.y-base,z=from.z,dx=to.x-x,dy=to.y-from.y,dz=to.z-z;
    near(min(x,to.x)-pad,min(z,to.z)-pad,max(x,to.x)+pad,max(z,to.z)+pad,
      min(y,to.y-base)-pad,max(y,to.y-base)+pad);
    // 墙体相交测试也使用与脚下相同的厚度，包含震屏后的最后一段镜头。
    for(let j=Math.floor(min(z,to.z)-pad);j<=Math.floor(max(z,to.z)+pad);j++){
      for(let i=Math.floor(min(x,to.x)-pad);i<=Math.floor(max(x,to.x)+pad);i++){
        if(!solidTile(i,j,G.floor))continue;
        const ch=cell(i,j,G.floor);
        if(ch!=='#' && ch!=='V')continue;
        const t=ray(atTile(i,j,G.floor),x,y,z,dx,dy,dz,pad);
        if(t>0 && t<earliest)earliest=t;
      }
    }
    for(const b of candidates){
      if(b.high<.28)continue;
      const t=ray(b,x,y,z,dx,dy,dz,pad);
      if(t>0 && t<earliest)earliest=t;
    }
    return earliest;
  }
  // 尾巴在碰墙和桌腿时沿表面弯折。一次查询给整条尾巴复用。
  function tailSpace(x,z){
    if(!old[0]||rat.deck||(typeof BAYRAIL!=='undefined' && BAYRAIL.active()))return false;
    const base=terrain(x,z,G.floor);
    near(x-1,z-1,x+1,z+1,base+.01,base+.66);
    return true;
  }
  function bend(x,z,r,y){
    hit.depth=0;probe(x,z,r,G.floor,y-r,y+r);
    point.x=x+hit.x*hit.depth;point.z=z+hit.z*hit.depth;
    return point;
  }
  // 同一个尾链约束用于鼠、猫。先把关节转换到世界坐标，约束长度，
  // 再将余量转给表面切线。求解完回写局部坐标，绝不拉动躯干。
  const step=new THREE.Vector3(),origin=new THREE.Vector3(),last=new THREE.Vector3(),inverse=new THREE.Matrix4();
  // 沿尾链预读路缘，最后几节先抬起，避免台阶的高度差全压到一段尾骨上。
  // 路缘可以斜穿格子，也可能正好落在格子中部。
  const tailSupport=new Float32Array(64);
  function tailFloor(x,z,r,deck){
    // 相邻关节的间隙、斜穿尾管的路缘都要覆盖。四个偏移点的凸包包含尾管截面。
    const d=r*Math.SQRT2;
    let h=max(streetSupport(x,z,deck),streetSupport(x-d,z,deck),streetSupport(x+d,z,deck),
      streetSupport(x,z-d,deck),streetSupport(x,z+d,deck));
    if(rat.onCar && rat.carTopY>0 && !deck && typeof CITYPLAY!=='undefined' && CITYPLAY.carSupportAt){
      const sup=CITYPLAY.carSupportAt(x,z,h,rat.jumpY||0,0,rat.rideCar);
      if(sup && sup.absTop>h)h=sup.absTop;
    }
    return h+r;
  }
  function supportChain(nodes,matrix,radii,size,thickness,spacing,deck){
    let above=-Infinity;
    for(let i=nodes.length-1;i>=0;i--){
      sample.copy(nodes[i]).applyMatrix4(matrix);
      const x=sample.x,z=sample.z,r=radii[i]*thickness*size+.004;
      above=tailSupport[i]=max(tailFloor(x,z,r,deck),above-spacing*.73);
    }
  }
  function fitTail(root,parent,nodes,radii,skin,thickness,spacing){
    const frame=typeof BAYRAIL!=='undefined' && BAYRAIL.contactFrame?.(root.position);
    const stairs=(rat.stairway || G.inBuilding && CITYGAME.onStairs()) &&
      Math.hypot(root.position.x-rat.x/unit,root.position.z-rat.y/unit)<.24;
    const hero=!!root.userData.hero,deck=hero&&rat.deck;
    const floating=hero&&typeof TIDE_FERRY!=='undefined'&&TIDE_FERRY.riding();
    if(floating&&TIDE_CAPSIZE.active())return;
    if(!stairs&&!frame&&!deck&&!floating&&!tailSpace(root.position.x,root.position.z))return;
    const outdoor=hero&&!frame&&!stairs&&(!G.inBuilding||activePlan?.airport&&!G.inBuilding.riding)&&!G.floor&&!G.pipe&&!G.fall&&!rat.jetLift&&!aboveYard()&&
      !G.inHole&&!G.inPipe&&nodes.length<=tailSupport.length;
    parent.updateWorldMatrix(true,false);
    inverse.copy(parent.matrixWorld).invert();
    const base=G.inBuilding?CITYGAME.floorBaseY():G.floor===1?FLOOR1_Y:0;
    const size=root.scale.x,maxStep=spacing*size;
    if(outdoor){
      if(!deck&&!G.inBuilding&&!floating)window.CR3?.beginLocalHeight?.(root.position.x,root.position.z,1.35);
      supportChain(nodes,parent.matrixWorld,radii,size,thickness,maxStep,deck);
    }
    let changed=false;
    for(let i=0;i<nodes.length;i++){
      origin.copy(nodes[i]).applyMatrix4(parent.matrixWorld);
      const rawX=origin.x,rawZ=origin.z;
      if(i){
        step.subVectors(origin,last);
        const d=step.length();
        if(d>maxStep){
          origin.copy(last).addScaledVector(step,maxStep/d);changed=true;
        }
      }
      const r=radii[i]*thickness*size+.002;
      // 尾尖比关节间距细，先从上一节做短步扫掠，以免落到薄栏另一侧。
      const dist=i ? Math.hypot(origin.x-last.x,origin.z-last.z) : 0;
      const n=max(1,Math.ceil(dist/max(.009,r+.004)));
      if(n>1){step.subVectors(origin,last).multiplyScalar(1/n);origin.copy(last);}
      for(let k1=1;k1<=n;k1++){
        if(n>1)origin.add(step);
        if(stairs){
          if(rat.stairway)OLDSTAIRS3.tail(origin,r);
          else CITYGAME.stairTail(origin,r);
          changed=true;
          continue;
        }
        let floor=frame?frame.y+.003+r:outdoor?tailSupport[i]:base+terrain(origin.x,origin.z,G.floor)+r+.002;
        if(outdoor&&(abs(origin.x-rawX)+abs(origin.z-rawZ)>.001))
          floor=max(floor,tailFloor(origin.x,origin.z,r+.002,deck));
        if(origin.y<floor){origin.y=floor;changed=true;}
        if(deck||floating)continue;
        const bx=origin.x,bz=origin.z;
        for(let pass=0;pass<3;pass++){
          let dx,dz;
          if(frame){
            const {u,v,c,s,space}=frame;
            const a=origin.x-root.position.x,b=origin.z-root.position.z;
            const x=u+a*c+b*s,z=v+b*c-a*s;
            const q=space.bend(x,z,r,origin.y-frame.y+(frame.lift||0));
            dx=(q.x-x)*c-(q.z-z)*s;dz=(q.x-x)*s+(q.z-z)*c;
          }else{
            const q=bend(origin.x,origin.z,r,origin.y-base);
            dx=q.x-origin.x;dz=q.z-origin.z;
          }
          if(!dx && !dz)break;
          origin.x+=dx;origin.z+=dz;
          if(!pass && i && k1===n && last.distanceToSquared(origin)<maxStep*maxStep*.28){
            const k=.68*maxStep/max(.00001,Math.hypot(dx,dz));
            origin.x+=dz*k;origin.z-=dx*k;
          }
          changed=true;
        }
        if(outdoor&&(abs(origin.x-bx)+abs(origin.z-bz)>.001))
          origin.y=max(origin.y,tailFloor(origin.x,origin.z,r+.002,deck));
      }
      last.copy(origin);nodes[i].copy(origin).applyMatrix4(inverse);
    }
    if(changed)skin.reshape(nodes,thickness);
  }
  function carYaw(o){
    return (o.turnYaw ?? (Math.PI/2-(o.dir||0)*Math.PI/2))+(o.slipT>0?Math.sin((o.slipSpin||0)*1.6)*.28:0);
  }
  function carHit(dx,dz,len,wid,yaw,pad){
    const s=Math.sin(yaw),c=Math.cos(yaw);
    const u=max(0,abs(dx*s+dz*c)-len*.5),v=max(0,abs(dx*c-dz*s)-wid*.5);
    return u*u+v*v<=pad*pad;
  }
  // 旧城与曲线路网共用相对运动检测。上一帧位置只用于短距离运动，
  // 换楼、重生、回收车辆等位置跳变不连成一条跨地图的路径。
  const previous=new WeakMap();
  function remember(o,x,y,yaw=0){
    let p=previous.get(o);
    if(!p)previous.set(o,p={});
    p.x=x;p.y=y;p.yaw=yaw;p.t=G.t;
  }
  function carActor(car,a,x,y,len,wid,yaw,pad){
    const dx=a.x-x,dz=a.y-y,range=(len+wid)*.5+pad+unit*4;
    if(abs(dx)>range||abs(dz)>range)return false;
    const old=previous.get(car),actor=previous.get(a);
    const from=old && G.t-old.t<=.13 && Math.hypot(old.x-x,old.y-y)<unit*3;
    const moved=actor && G.t-actor.t<.08 && Math.hypot(actor.x-a.x,actor.y-a.y)<unit*2;
    const mx=(from?old.x-x:0)-(moved?actor.x-a.x:0);
    const mz=(from?old.y-y:0)-(moved?actor.y-a.y:0);
    const turn=from?Math.atan2(Math.sin(old.yaw-yaw),Math.cos(old.yaw-yaw)):0;
    const steps=Math.ceil((Math.hypot(mx,mz)+abs(turn)*len*.5)/(.104*unit));
    const player=a===rat,cat=!player && a.def?.eye!=null,mouse=HERO3.active.body;
    const ux=Math.cos(a.ang||0)*unit,uz=Math.sin(a.ang||0)*unit;
    const s=cat ? (a.id==='fat'?1.14:a.id==='kitten'?.82:1) : 1;
    for(let i=0;i<=steps;i++){
      const t=steps?i/steps:0,cx=dx-t*mx,cz=dz-t*mz,rot=yaw+turn*t;
      if(player){
        if(carHit(cx,cz,len,wid,rot,unit*mouse.waist) ||
           carHit(cx+mouse.neck*ux,cz+mouse.neck*uz,len,wid,rot,unit*mouse.shoulder) ||
           carHit(cx+mouse.head*ux,cz+mouse.head*uz,len,wid,rot,unit*mouse.snout) ||
           carHit(cx-mouse.hip*ux,cz-mouse.hip*uz,len,wid,rot,unit*mouse.rump))return true;
      }else if(cat){
        // 猫奔跑时前爪和后腿会伸出躯干，给车身接触留约 2.4 像素余量。
        const r=.206*unit*s,head=.265*s,back=.158*s;
        if(carHit(cx,cz,len,wid,rot,r) ||
           carHit(cx+head*ux,cz+head*uz,len,wid,rot,r*.846) ||
           carHit(cx-back*ux,cz-back*uz,len,wid,rot,r*.875))return true;
      }else if(carHit(cx,cz,len,wid,rot,pad))return true;
    }
    return false;
  }
  // 花枝鼠/金丝熊钻到车下时，只有真实轮胎扫掠到躯干才会碾压致死，轴间底盘安全。
  function carWheelHit(car,a,x,y,len,wid,yaw,wheel,scale=1){
    const dx=a.x-x,dz=a.y-y,range=(len+wid)*.5+unit*4;
    if(abs(dx)>range||abs(dz)>range)return false;
    const old=previous.get(car),actor=previous.get(a);
    const from=old && G.t-old.t<=.13 && Math.hypot(old.x-x,old.y-y)<unit*3;
    const moved=actor && G.t-actor.t<.08 && Math.hypot(actor.x-a.x,actor.y-a.y)<unit*2;
    const mx=(from?old.x-x:0)-(moved?actor.x-a.x:0);
    const mz=(from?old.y-y:0)-(moved?actor.y-a.y:0);
    const turn=from?Math.atan2(Math.sin(old.yaw-yaw),Math.cos(old.yaw-yaw)):0;
    const steps=Math.ceil((Math.hypot(mx,mz)+abs(turn)*len*.5)/(.09*unit));
    const mouse=HERO3.active.body;
    const ux=Math.cos(a.ang||0)*unit,uz=Math.sin(a.ang||0)*unit;
    const ws=carWheelSpec(wid/unit,len/unit,wheel,wheel?scale:1);
    const hw=ws.tire*unit*.55,hl=ws.R*unit*.92,track=ws.track*unit,axScale=(ws.scale||1)*unit;
    const pts=[
      [0,0,unit*mouse.waist],
      [mouse.neck*ux,mouse.neck*uz,unit*mouse.shoulder],
      [mouse.head*ux,mouse.head*uz,unit*mouse.snout],
      [-mouse.hip*ux,-mouse.hip*uz,unit*mouse.rump]
    ];
    for(let i=0;i<=steps;i++){
      const t=steps?i/steps:0,cx=dx-t*mx,cz=dz-t*mz,rot=yaw+turn*t;
      const s=Math.sin(rot),c=Math.cos(rot);
      for(let p=0;p<pts.length;p++){
        const px=cx+pts[p][0],pz=cz+pts[p][1],r=pts[p][2];
        const lx=px*c-pz*s,lz=px*s+pz*c;
        for(let ai=0;ai<ws.axles.length;ai++){
          const az=ws.axles[ai]*axScale;
          const dzW=max(0,abs(lz-az)-hl);
          if(dzW>r)continue;
          const dxW=max(0,abs(abs(lx)-track)-hw);
          if(dxW*dxW+dzW*dzW<=r*r)return true;
        }
      }
    }
    return false;
  }
  function floorKind(x,z,ch){
    if(ch!=='X')return ch;
    return local(G.floor)?.cells.get(key(x,z))?.floorCh||ch;
  }
  // 冲刺只在身体前侧接触到相应实体时破坏，防止隔桌、隔墙打掉相邻物体。
  function smash(){
    if(rat.hero!=='capybara' && typeof CITYPLAY!=='undefined' && CITYPLAY.underCar?.()){
      if(CITYPLAY.sabotageUnderCar?.()){
        rat.smashCool=.42;rat.dashT=0;
        return;
      }
    }
    const x=rat.x/unit,z=rat.y/unit,a=Math.hypot(rat.vx,rat.vy)>20?Math.atan2(rat.vy,rat.vx):rat.ang;
    const dx=Math.cos(a),dz=Math.sin(a);
    let contact=null;
    if(!rat.deck && !BAYRAIL.active()){
      const y=terrain(x,z,G.floor),mouse=HERO3.active.body,r=mouse.reach+.062;
      near(x-r,z-r,x+r,z+r,y+mouse.step,y+mouse.height);
      hit.depth=0;
      body(x+dx*.052,z+dz*.052,dx,dz,G.floor,y+mouse.step,y+mouse.height);
      if(hit.depth && hit.x*dx+hit.z*dz<-.06)
        contact={tile:hit.shape.tile,tx:hit.tx,tz:hit.tz,owner:hit.shape.owner};
    }
    if(contact?.owner?.family==='loose'){
      TideDynamics.kick(contact.owner);rat.smashCool=.35;rat.dashT=0;
      return;
    }
    if(!CITYDAMAGE.strike(x,z,dx,dz,contact))return;
    rat.smashCool=.35;
    rat.dashT=0;rat.vx*=-.45;rat.vy*=-.45;
  }
  function airClear(x,z){
    const y=terrain(x,z,0),r=.55;
    near(x-r,z-r,x+r,z+r,y+2.72,y+3.65,0);
    for(const b of candidates){
      if(!b.owner?.cameraOnly && b.low<y+3.65 && b.high>y+2.72 && distanceSq(b,x,z)<r*r)return false;
    }
    return true;
  }
  // 探照灯从机腹投到主角身上。矮栏可越过，顶棚、墙体和树冠都能遮挡。
  function overheadClear(x,z,height,tx,tz){
    const y=terrain(x,z,0)+height,ty=terrain(tx,tz,0)+.16;
    const dx=tx-x,dz=tz-z,steps=Math.ceil(Math.hypot(dx,dz)*3);
    for(let i=1;i<steps;i++){
      const a=Math.floor(x+dx*i/steps),b=Math.floor(z+dz*i/steps);
      if(solidTile(a,b,0) && ray(atTile(a,b,0),x,y,z,dx,ty-y,dz,.012)<.999)return false;
    }
    near(min(x,tx),min(z,tz),max(x,tx),max(z,tz),ty,y,0);
    for(const b of candidates){
      if(b.owner?.cameraOnly)continue;
      const t=ray(b,x,y,z,dx,ty-y,dz,.012);
      if(t>.001 && t<.999)return false;
    }
    return true;
  }
  function sight(x0,z0,x1,z1,ignore=null){
    x0/=unit;z0/=unit;x1/=unit;z1/=unit;
    const dx=x1-x0,dz=z1-z0,steps=Math.ceil(Math.hypot(dx,dz)*3);
    const y0=terrain(x0,z0,G.floor)+.28, y1=terrain(x1,z1,G.floor)+.28, dy=y1-y0;
    for(let i=1;i<steps;i++){
      const u=Math.floor(x0+dx*i/steps),v=Math.floor(z0+dz*i/steps);
      if(!solidTile(u,v,G.floor))continue;
      if(ray(atTile(u,v,G.floor),x0,y0,z0,dx,dy,dz,.001)<.999)return false;
    }
    near(min(x0,x1),min(z0,z1),max(x0,x1),max(z0,z1),min(y0,y1)-.01,max(y0,y1)+.01);
    for(const b of candidates){
      if(ignore&&b.owner===ignore)continue;
      const t=ray(b,x0,y0,z0,dx,dy,dz,.002);
      if(t>.001 && t<.999)return false;
    }
    return true;
  }
  function wall(plan,x,y,z,w,h,d,yaw,panel){
    const layer=room(plan);
    const b=shape(panel||null,x,z,w,d,y-h/2,y+h/2,yaw,false);
    b.tile=!!panel&&panel.portal==null&&!panel.bypassTile;
    if(panel && (!panel.outer || panel.parapet) && Number.isFinite(panel.tx+panel.tz))layer.cells.set(key(panel.tx,panel.tz),panel);
    layer.add(b);
    const i=Math.floor(x),j=Math.floor(z);
    const gx=i-plan.x0,gz=j-plan.y0;
    if(gx>0 && gz>0 && gz<plan.h-1 && gx<plan.w-1 &&
        plan.grid[gz][gx]==='#' && y-h/2<.14 && y+h/2>.28)layer.cells.set(key(i,j),panel||true);
  }
  function breach(i,j){
    if(!G.inBuilding){
      if(typeof W3!=='undefined')W3.invalidateWalls();
      return;
    }
    const panel=activeRoom?.cells.get(key(i,j));
    if(!panel?.ranges)return;
    panel.broken=true;
    for(const {positions,start,end} of panel.ranges){
      // 只把对应三角形退化为同一个点，保持周围的位置和索引完整。
      positions.array.fill(0,start,end);
      positions.needsUpdate=true;
    }
  }
  function stats(){
    return {city:city.count,street:street?.count||0,ground:old[0]?.count||0,attic:old[1]?.count||0,
      fixtures:outdoorFixtures.count,indoorFixtures:indoorFixtures.get(activePlan)?.count||0,
      room:activeRoom?.count||0,movable:debris.size,layer:activePlan?.level??null};
  }
  return {physicalScene,get mouse(){return HERO3.active.body;},canFit,nearOwners,touches,cityPart,trackingPart,streetFurniture,record,capture,fixture,releaseFixture,syncFixture,hinge,bindLegacy,room,setRoom,blocked,resolve,move,aiBlocked,
    active,partition,wallFace,fitPose,fitStreet,clearance,cameraFraction,carYaw,carHit,carWheelHit,carSurfaceHeight,carUnderClearance,carBeltHeight,carWheelSpec,CAR_SAFE_SPEED,remember,carActor,fitTail,floorKind,stats,smash,sight,airClear,overheadClear,wall,breach,roomBlocked,
    bayFixture(plan,x,z,w,d,low,high,yaw,disc,owner=null){
      room(plan).add(shape(owner,x,z,w,d,low,high,yaw,disc));
    },
    beginRoom(plan){
      rooms.delete(plan);
      const next=room(plan);
      // 井道占位格仍保留给寻路和布置家具。实走按门扇、门框和扶手的形状碰撞。
      for(const core of [plan.elevator,plan.stairs,plan.arrivalStairs]){
        if(!core)continue;
        for(let i=0;i<core.w;i++)for(let j=0;j<core.h;j++)
          next.cells.set(key(plan.x0+core.gx+i,plan.y0+core.gy+j),true);
      }
      // Furniture occupies tiles for routing, but the player touches the
      // actual seat edge and shelving, including the gap above the cushions.
      if(plan.newBay)for(const b of BAY_INTERIORS.bays)if(b.level===plan.level){
        const j=Math.floor(b.z-.8);
        for(let i=Math.floor(b.x-2.45);i<=b.x+2.45;i++)
          if(BAY_INTERIORS.bayCell(plan.level,i+.5,j+.5))next.cells.set(key(i,j),true);
      }
      // The metre grid is for planning. The gallery has its own curved
      // lining, shop fittings and balustrades at their actual coordinates.
      if(plan.bayReserved)for(const [x,z] of plan.bayReserved)next.cells.set(key(x,z),true);
      if(plan===activePlan)activeRoom=next;
      return next;
    },
    resetParts(o){pieces.delete(o);},
    marinas(leaves){marinaLeaves=leaves;},
    threshold,door,car,beginCars(){carCount=0;},serviceVehicle,beginService(){serviceCount=0;},vehicleBlocked,beginItems,item,inCover,hideIn(box){cover=box;},
    heightAt(x,z){return terrain(x,z,G.floor);},
    bounds(o){return bounds.get(o);},
    sourceBox(o){
      const b=bounds.get(o);
      return b?{x0:b.x0*unit,y0:b.z0*unit,x1:b.x1*unit,y1:b.z1*unit}:null;
    },
    get ready(){return !!old[0];},
    facing(yaw){visibleYaw=Number.isFinite(yaw)?Math.PI/2-yaw:null;},
    localSpace,footing,movable,removeMovable(it){debris.delete(it);},
    keepShell(o){retained.add(o);},
    remove(o){retired.add(o);},
    clearLegacy(){
      old=[null,null];visibleYaw=null;carCount=serviceCount=sliders.length=gearCount=gear.length=0;
      debris.clear();cover=gearList=null;setRoom(null);
    }
  };
})();
window.CONTACT3=CONTACT3;
